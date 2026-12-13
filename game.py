"""Игровая часть: профиль, друзья, лобби, базовая админка и Telegram-бот."""
import asyncio, json, os, secrets, time
from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from pydantic import BaseModel
from aiogram import Bot, Dispatcher
from aiogram.types import Message, WebAppInfo, InlineKeyboardMarkup, InlineKeyboardButton
from aiogram.filters import CommandStart
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from core import APP_NAME, BOT_TOKEN, WEBAPP_URL, ALLOW_DEMO, db, ensure_user, get_setting, set_setting, auth, is_admin, require_admin, notify
from durak_engine import new_game, apply_action, public_state

router = APIRouter()
BOT = Bot(BOT_TOKEN, default=DefaultBotProperties(parse_mode=ParseMode.HTML)) if BOT_TOKEN else None
DP = Dispatcher()


def user_row(uid):
    with db() as c:
        r = c.execute("SELECT * FROM users WHERE tg_id=?", (uid,)).fetchone()
        if not r:
            raise HTTPException(404, "User not found")
        return dict(r)


class LobbyCreate(BaseModel):
    title: str = "Новый стол"
    rules: str = "throw_in"
    deck: int = 36
    max_players: int = 2
    private: bool = False


class SettingUpdate(BaseModel):
    key: str
    value: str


@router.get("/api/config")
def config():
    return {"name": APP_NAME, "webapp_url": WEBAPP_URL, "demo_mode": ALLOW_DEMO,
            "welcome_text": get_setting("welcome_text", "Играй с друзьями. Без ставок и платежей.")}


@router.get("/api/me")
def me(uid: int = Depends(auth)):
    u = user_row(uid)
    with db() as c:
        refs = c.execute("SELECT COUNT(*) n FROM referrals WHERE inviter=?", (uid,)).fetchone()["n"]
    return {"id": uid, "username": u["username"], "first_name": u["first_name"], "lang": u["lang"],
            "referrals": refs, "is_admin": is_admin(uid),
            "referral_link": f"https://t.me/{os.getenv('BOT_USERNAME', 'DurakMasterGame')}?start={uid}"}


@router.post("/api/profile/lang")
def set_lang(data: dict, uid: int = Depends(auth)):
    lang = data.get("lang", "ru")
    if lang not in ("ru", "en"):
        raise HTTPException(400, "Unsupported language")
    with db() as c:
        c.execute("UPDATE users SET lang=? WHERE tg_id=?", (lang, uid))
    return {"ok": True}


# ── друзья ──
class FriendRequestIn(BaseModel):
    username: str


@router.get("/api/friends")
def friends(uid: int = Depends(auth)):
    with db() as c:
        accepted = c.execute("""SELECT u.tg_id,u.username,u.first_name,f.created_at
            FROM friendships f JOIN users u ON u.tg_id=CASE WHEN f.user_low=? THEN f.user_high ELSE f.user_low END
            WHERE f.user_low=? OR f.user_high=? ORDER BY lower(COALESCE(u.first_name,u.username,''))""",
            (uid, uid, uid)).fetchall()
        incoming = c.execute("""SELECT r.sender AS tg_id,u.username,u.first_name,r.created_at
            FROM friend_requests r JOIN users u ON u.tg_id=r.sender
            WHERE r.receiver=? AND r.status='pending' ORDER BY r.created_at DESC""", (uid,)).fetchall()
        outgoing = c.execute("""SELECT r.receiver AS tg_id,u.username,u.first_name,r.created_at
            FROM friend_requests r JOIN users u ON u.tg_id=r.receiver
            WHERE r.sender=? AND r.status='pending' ORDER BY r.created_at DESC""", (uid,)).fetchall()
    return {"friends":[dict(x) for x in accepted],
            "incoming":[dict(x) for x in incoming],
            "outgoing":[dict(x) for x in outgoing]}


@router.post("/api/friends/request")
async def add_friend(data: FriendRequestIn, uid: int = Depends(auth)):
    username = data.username.strip().lstrip("@")[:64]
    if not username or not username.replace("_","").isalnum():
        raise HTTPException(400, "Укажите корректный Telegram username")
    with db() as c:
        target = c.execute("SELECT tg_id,username FROM users WHERE lower(username)=lower(?)", (username,)).fetchone()
        if not target:
            raise HTTPException(404, "Игрок не найден. Он должен хотя бы один раз открыть игру.")
        fid = int(target["tg_id"])
        if fid == uid:
            raise HTTPException(400, "Нельзя добавить самого себя")
        low, high = sorted((uid, fid))
        if c.execute("SELECT 1 FROM friendships WHERE user_low=? AND user_high=?", (low,high)).fetchone():
            raise HTTPException(409, "Этот игрок уже у вас в друзьях")
        reverse = c.execute("SELECT id FROM friend_requests WHERE sender=? AND receiver=? AND status='pending'", (fid,uid)).fetchone()
        if reverse:
            raise HTTPException(409, "Этот игрок уже отправил вам заявку — примите её во вкладке входящих")
        existing = c.execute("SELECT id FROM friend_requests WHERE sender=? AND receiver=? AND status='pending'", (uid,fid)).fetchone()
        if existing:
            raise HTTPException(409, "Заявка уже отправлена")
        c.execute("INSERT INTO friend_requests(sender,receiver,status,created_at) VALUES(?,?,'pending',?)", (uid,fid,int(time.time())))
    await notify(fid, "Вам отправили заявку в друзья в DurakMaster. Откройте игру, чтобы принять её.")
    return {"ok":True}


@router.post("/api/friends/{friend_id}/accept")
def accept_friend(friend_id: int, uid: int = Depends(auth)):
    low, high = sorted((uid, friend_id))
    with db() as c:
        req = c.execute("SELECT id FROM friend_requests WHERE sender=? AND receiver=? AND status='pending'", (friend_id,uid)).fetchone()
        if not req:
            raise HTTPException(404, "Заявка не найдена")
        c.execute("INSERT OR IGNORE INTO friendships(user_low,user_high,created_at) VALUES(?,?,?)", (low,high,int(time.time())))
        c.execute("UPDATE friend_requests SET status='accepted' WHERE id=?", (req["id"],))
        c.execute("UPDATE friend_requests SET status='accepted' WHERE sender=? AND receiver=? AND status='pending'", (uid,friend_id))
    return {"ok":True}


@router.delete("/api/friends/{friend_id}")
def remove_friend(friend_id: int, uid: int = Depends(auth)):
    low, high = sorted((uid,friend_id))
    with db() as c:
        c.execute("DELETE FROM friendships WHERE user_low=? AND user_high=?", (low,high))
        c.execute("DELETE FROM friend_requests WHERE (sender=? AND receiver=?) OR (sender=? AND receiver=?)", (uid,friend_id,friend_id,uid))
    return {"ok":True}


@router.post("/api/lobbies/{lid}/invite/{friend_id}")
async def invite_friend(lid: str, friend_id: int, uid: int = Depends(auth)):
    with db() as c:
        lobby = c.execute("SELECT * FROM lobbies WHERE id=?", (lid,)).fetchone()
        if not lobby or lobby["status"] != "waiting":
            raise HTTPException(404, "Стол недоступен")
        if not c.execute("SELECT 1 FROM seats WHERE lobby_id=? AND tg_id=?", (lid,uid)).fetchone():
            raise HTTPException(403, "Сначала войдите за этот стол")
        low, high = sorted((uid,friend_id))
        if not c.execute("SELECT 1 FROM friendships WHERE user_low=? AND user_high=?", (low,high)).fetchone():
            raise HTTPException(403, "Приглашать можно только друзей")
        if c.execute("SELECT 1 FROM seats WHERE lobby_id=? AND tg_id=?", (lid,friend_id)).fetchone():
            raise HTTPException(409, "Друг уже за этим столом")
        count = c.execute("SELECT COUNT(*) n FROM seats WHERE lobby_id=?", (lid,)).fetchone()["n"]
        if count >= lobby["max_players"]:
            raise HTTPException(409, "За столом нет свободных мест")
        c.execute("""INSERT INTO lobby_invites(lobby_id,inviter,invitee,status,created_at)
                     VALUES(?,?,?,'pending',?) ON CONFLICT(lobby_id,invitee)
                     DO UPDATE SET inviter=excluded.inviter,status='pending',created_at=excluded.created_at""",
                  (lid,uid,friend_id,int(time.time())))
        friend = c.execute("SELECT username,first_name FROM users WHERE tg_id=?", (friend_id,)).fetchone()
    link = f"{WEBAPP_URL}?lobby={lid}"
    await notify(friend_id, f"Вас пригласили за стол «{lobby['title']}» в DurakMaster. Откройте игру: {link}")
    return {"ok":True,"invitee":friend_id}


# ── лобби ──
@router.get("/api/lobbies")
def lobbies(uid: int = Depends(auth)):
    with db() as c:
        rows = c.execute("""SELECT l.*,COUNT(s.tg_id) players FROM lobbies l
          LEFT JOIN seats s ON s.lobby_id=l.id WHERE l.status='waiting' AND l.private=0
          GROUP BY l.id ORDER BY l.created_at DESC""").fetchall()
    return [dict(r) for r in rows]


@router.post("/api/lobbies")
def create_lobby(data: LobbyCreate, uid: int = Depends(auth)):
    if data.deck not in (36, 52):
        raise HTTPException(400, "Deck must be 36 or 52")
    if data.rules not in ("throw_in", "transfer"):
        raise HTTPException(400, "Invalid rules")
    if data.max_players not in (2, 3, 4, 5, 6):
        raise HTTPException(400, "Invalid player count")
    if data.rules == "transfer" and data.max_players < 3:
        raise HTTPException(400, "Переводной дурак требует минимум трёх игроков")
    lid = secrets.token_urlsafe(6)
    with db() as c:
        c.execute("INSERT INTO lobbies VALUES(?,?,?,?,?,?,?,?,?)",
                  (lid, uid, data.title[:40], data.rules, data.deck, data.max_players, int(data.private), "waiting", int(time.time())))
        c.execute("INSERT INTO seats VALUES(?,?,?)", (lid, uid, 0))
    return {"ok": True, "id": lid}


@router.post("/api/lobbies/{lid}/join")
def join_lobby(lid: str, uid: int = Depends(auth)):
    with db() as c:
        c.execute("BEGIN IMMEDIATE")
        l = c.execute("SELECT * FROM lobbies WHERE id=?", (lid,)).fetchone()
        if not l:
            raise HTTPException(404, "Lobby unavailable")
        already = c.execute("SELECT 1 FROM seats WHERE lobby_id=? AND tg_id=?", (lid,uid)).fetchone()
        n = c.execute("SELECT COUNT(*) n FROM seats WHERE lobby_id=?", (lid,)).fetchone()["n"]
        if already:
            return {"ok": True, "players": n, "started": l["status"] in ("playing", "finished"), "already_joined": True}
        if l["status"] != "waiting":
            raise HTTPException(409, "Партия уже началась или завершена")
        if l["private"] and uid != l["owner"]:
            invite = c.execute("SELECT 1 FROM lobby_invites WHERE lobby_id=? AND invitee=? AND status='pending'", (lid,uid)).fetchone()
            if not invite:
                raise HTTPException(403, "Это приватный стол. Попросите друга прислать приглашение.")
        if n >= l["max_players"]:
            raise HTTPException(409, "Table is full")
        c.execute("INSERT INTO seats VALUES(?,?,?)", (lid, uid, n))
        c.execute("UPDATE lobby_invites SET status='joined' WHERE lobby_id=? AND invitee=?", (lid,uid))
        n += 1
        started = n >= l["max_players"]
        if started:
            c.execute("UPDATE lobbies SET status='playing' WHERE id=?", (lid,))
            players = [r["tg_id"] for r in c.execute("SELECT tg_id FROM seats WHERE lobby_id=? ORDER BY seat", (lid,)).fetchall()]
            state = new_game(dict(l), players)
            c.execute("DELETE FROM games WHERE lobby_id=?", (lid,))
            c.execute("INSERT INTO games VALUES(?,?,?,?)", (secrets.token_urlsafe(8), lid, json.dumps(state, ensure_ascii=False), int(time.time())))
    return {"ok": True, "players": n, "started": started}


@router.get("/api/game/{lid}/state")
def game_state(lid: str, uid: int = Depends(auth)):
    with db() as c:
        row = c.execute("SELECT g.state,l.status FROM games g JOIN lobbies l ON l.id=g.lobby_id WHERE g.lobby_id=?", (lid,)).fetchone()
        member = c.execute("SELECT 1 FROM seats WHERE lobby_id=? AND tg_id=?", (lid,uid)).fetchone()
        if not member:
            raise HTTPException(403, "Вы не участник этого стола")
        if not row or row["status"] not in ("playing", "finished"):
            raise HTTPException(409, "Ожидаем игроков за столом")
        state = json.loads(row["state"])
    view = public_state(state, uid)
    with db() as c:
        rows = c.execute("""SELECT s.tg_id,u.username,u.first_name FROM seats s
            JOIN users u ON u.tg_id=s.tg_id WHERE s.lobby_id=?""", (lid,)).fetchall()
    profiles = {int(r["tg_id"]): (r["first_name"] or r["username"] or "Игрок") for r in rows}
    for player in view["players"]:
        player["name"] = profiles.get(int(player["id"]), "Игрок")
    return view


@router.post("/api/game/{lid}/action")
def game_action(lid: str, data: dict, uid: int = Depends(auth)):
    with db() as c:
        c.execute("BEGIN IMMEDIATE")
        row = c.execute("SELECT state FROM games WHERE lobby_id=?", (lid,)).fetchone()
        member = c.execute("SELECT 1 FROM seats WHERE lobby_id=? AND tg_id=?", (lid,uid)).fetchone()
        if not member:
            raise HTTPException(403, "Вы не участник этого стола")
        if not row:
            raise HTTPException(409, "Партия ещё не началась")
        state = json.loads(row["state"])
        try:
            apply_action(state, uid, data.get("action", ""), data.get("card"), data.get("target"))
        except ValueError as exc:
            raise HTTPException(400, str(exc))
        c.execute("UPDATE games SET state=?,updated_at=? WHERE lobby_id=?", (json.dumps(state, ensure_ascii=False), int(time.time()), lid))
        if state.get("status") == "finished":
            c.execute("UPDATE lobbies SET status='finished' WHERE id=?", (lid,))
    return public_state(state, uid)


@router.get("/api/lobbies/{lid}")
def lobby_detail(lid: str, uid: int = Depends(auth)):
    with db() as c:
        l = c.execute("SELECT * FROM lobbies WHERE id=?", (lid,)).fetchone()
        if not l:
            raise HTTPException(404, "Not found")
        seats = c.execute("SELECT s.seat,u.tg_id,u.username,u.first_name FROM seats s JOIN users u ON u.tg_id=s.tg_id WHERE s.lobby_id=? ORDER BY s.seat", (lid,)).fetchall()
    return {"lobby": dict(l), "players": [dict(x) for x in seats]}


@router.post("/api/queue/join")
def queue_join(uid: int = Depends(auth)):
    with db() as c:
        row = c.execute("""SELECT l.id FROM lobbies l LEFT JOIN seats s ON s.lobby_id=l.id
          WHERE l.status='waiting' AND l.private=0 AND l.max_players=2
          GROUP BY l.id HAVING COUNT(s.tg_id)=1 ORDER BY l.created_at LIMIT 1""").fetchone()
    if row:
        result = join_lobby(row["id"], uid)
        result["id"] = row["id"]
        return result
    lid = secrets.token_urlsafe(6)
    with db() as c:
        c.execute("INSERT INTO lobbies VALUES(?,?,?,?,?,?,?,?,?)", (lid, uid, "Быстрая игра", "throw_in", 36, 2, 0, "waiting", int(time.time())))
        c.execute("INSERT INTO seats VALUES(?,?,?)", (lid, uid, 0))
    return {"ok": True, "waiting": True, "id": lid}


# ── базовая админка ──
SETTING_KEYS = ("maintenance", "welcome_text")


def audit_admin(uid: int, action: str, target: str, details: str = ""):
    with db() as c:
        c.execute("INSERT INTO admin_audit(admin_id,action,target,details,created_at) VALUES(?,?,?,?,?)",
                  (uid, action, str(target), details[:500], int(time.time())))


@router.get("/api/admin/overview")
def admin_overview(uid: int = Depends(auth)):
    require_admin(uid)
    with db() as c:
        users = c.execute("SELECT COUNT(*) n FROM users").fetchone()["n"]
        waiting = c.execute("SELECT COUNT(*) n FROM lobbies WHERE status='waiting'").fetchone()["n"]
        playing = c.execute("SELECT COUNT(*) n FROM lobbies WHERE status='playing'").fetchone()["n"]
        finished = c.execute("SELECT COUNT(*) n FROM lobbies WHERE status='finished'").fetchone()["n"]
        games = c.execute("SELECT COUNT(*) n FROM games").fetchone()["n"]
    return {"users": users, "waiting_lobbies": waiting, "playing_lobbies": playing,
            "finished_lobbies": finished, "games": games}


@router.get("/api/admin/settings")
def admin_get_settings(uid: int = Depends(auth)):
    require_admin(uid)
    return {k: get_setting(k) for k in SETTING_KEYS}


@router.post("/api/admin/settings")
def admin_setting(data: SettingUpdate, uid: int = Depends(auth)):
    require_admin(uid)
    if data.key not in SETTING_KEYS:
        raise HTTPException(400, "Setting not allowed")
    set_setting(data.key, data.value[:500])
    return {"ok": True}


@router.get("/api/admin/users")
def admin_users(q: str = "", uid: int = Depends(auth)):
    require_admin(uid)
    with db() as c:
        rows = c.execute("""SELECT tg_id,username,first_name,created_at,is_banned,ban_reason,banned_at
            FROM users WHERE CAST(tg_id AS TEXT) LIKE ? OR username LIKE ?
            ORDER BY created_at DESC LIMIT 100""", (f"%{q}%", f"%{q}%")).fetchall()
    return [dict(r) for r in rows]


@router.post("/api/admin/users/{target_id}/ban")
def admin_ban_user(target_id: int, data: dict, uid: int = Depends(auth)):
    require_admin(uid)
    if target_id == uid or is_admin(target_id):
        raise HTTPException(400, "Нельзя заблокировать администратора")
    reason = str(data.get("reason", "")).strip()[:250]
    with db() as c:
        target = c.execute("SELECT tg_id FROM users WHERE tg_id=?", (target_id,)).fetchone()
        if not target:
            raise HTTPException(404, "Игрок не найден")
        c.execute("UPDATE users SET is_banned=1,ban_reason=?,banned_at=? WHERE tg_id=?",
                  (reason, int(time.time()), target_id))
    audit_admin(uid, "user_ban", target_id, reason)
    return {"ok": True, "banned": True}


@router.post("/api/admin/users/{target_id}/unban")
def admin_unban_user(target_id: int, uid: int = Depends(auth)):
    require_admin(uid)
    with db() as c:
        target = c.execute("SELECT tg_id FROM users WHERE tg_id=?", (target_id,)).fetchone()
        if not target:
            raise HTTPException(404, "Игрок не найден")
        c.execute("UPDATE users SET is_banned=0,ban_reason='',banned_at=NULL WHERE tg_id=?", (target_id,))
    audit_admin(uid, "user_unban", target_id)
    return {"ok": True, "banned": False}


@router.get("/api/admin/audit")
def admin_audit(uid: int = Depends(auth)):
    require_admin(uid)
    with db() as c:
        rows = c.execute("""SELECT admin_id,action,target,details,created_at
            FROM admin_audit ORDER BY id DESC LIMIT 100""").fetchall()
    return [dict(r) for r in rows]


@router.get("/api/admin/lobbies")
def admin_lobbies(uid: int = Depends(auth)):
    require_admin(uid)
    with db() as c:
        rows = c.execute("""SELECT l.id,l.title,l.rules,l.deck,l.max_players,l.private,l.status,l.created_at,
            COUNT(s.tg_id) AS players FROM lobbies l
            LEFT JOIN seats s ON s.lobby_id=l.id
            GROUP BY l.id ORDER BY l.created_at DESC LIMIT 100""").fetchall()
    return [dict(r) for r in rows]


@router.post("/api/admin/lobbies/{lid}/close")
def admin_close_lobby(lid: str, uid: int = Depends(auth)):
    require_admin(uid)
    with db() as c:
        lobby = c.execute("SELECT status FROM lobbies WHERE id=?", (lid,)).fetchone()
        if not lobby:
            raise HTTPException(404, "Стол не найден")
        if lobby["status"] != "waiting":
            raise HTTPException(409, "Можно закрыть только ожидающий стол")
        c.execute("UPDATE lobbies SET status='cancelled' WHERE id=?", (lid,))
    audit_admin(uid, "lobby_close", lid)
    return {"ok": True}


@router.websocket("/ws/lobby/{lid}")
async def lobby_ws(ws: WebSocket, lid: str):
    await ws.accept()
    try:
        while True:
            await ws.send_json({"type": "refresh", "lobby_id": lid, "server_time": int(time.time())})
            await asyncio.sleep(1.5)
    except WebSocketDisconnect:
        pass


@DP.message(CommandStart())
async def start(message: Message):
    payload = (message.text or "").split(maxsplit=1)
    ref = int(payload[1]) if len(payload) > 1 and payload[1].isdigit() else None
    u = message.from_user
    ensure_user(u.id, u.username or "", u.first_name or "", u.language_code or "ru", ref)
    kb = InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="Открыть игру", web_app=WebAppInfo(url=WEBAPP_URL))]])
    await message.answer("Добро пожаловать в <b>DurakMaster</b>.", reply_markup=kb)
