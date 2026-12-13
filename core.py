"""Общее ядро: конфиг, БД, авторизация Telegram, права администратора."""
import os, json, hmac, hashlib, sqlite3, time
from typing import Optional
from urllib.parse import parse_qsl
import httpx
from fastapi import Header, HTTPException

APP_NAME = "DurakMaster"
DB = os.getenv("DATABASE_PATH", "durakmaster.db")
BOT_TOKEN = os.getenv("BOT_TOKEN", "")
WEBAPP_URL = os.getenv("WEBAPP_URL", "https://hhhzcgex.bothost.tech")
ADMIN_IDS = {int(x) for x in os.getenv("ADMIN_IDS", "").split(",") if x.strip().isdigit()}
# Админы по @username (без @, регистр не важен). Имя берётся из подписанных Telegram данных.
ADMIN_USERNAMES = {x.strip().lstrip("@").lower() for x in os.getenv("ADMIN_USERNAMES", "ownerparadoxy").split(",") if x.strip()}
# Демо-вход без Telegram. В проде ДОЛЖЕН быть выключен (иначе любой может представиться админом).
ALLOW_DEMO = os.getenv("ALLOW_DEMO_AUTH", "0") == "1"


def db():
    con = sqlite3.connect(DB, timeout=15)
    con.row_factory = sqlite3.Row
    return con


def init_db():
    with db() as c:
        c.execute("PRAGMA journal_mode=WAL")
        c.executescript("""
        CREATE TABLE IF NOT EXISTS users(
          tg_id INTEGER PRIMARY KEY, username TEXT, first_name TEXT, lang TEXT DEFAULT 'ru',
          balance INTEGER DEFAULT 1000, bonus_balance INTEGER DEFAULT 0,
          referrer INTEGER, created_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS lobbies(
          id TEXT PRIMARY KEY, owner INTEGER, title TEXT, rules TEXT, deck INTEGER,
          max_players INTEGER, private INTEGER DEFAULT 0, status TEXT DEFAULT 'waiting',
          created_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS seats(
          lobby_id TEXT, tg_id INTEGER, seat INTEGER, PRIMARY KEY(lobby_id,tg_id)
        );
        CREATE TABLE IF NOT EXISTS games(
          id TEXT PRIMARY KEY, lobby_id TEXT, state TEXT, updated_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS requests(
          id TEXT PRIMARY KEY, tg_id INTEGER, kind TEXT, amount INTEGER, note TEXT,
          status TEXT DEFAULT 'pending', created_at INTEGER, handled_by INTEGER
        );
        CREATE TABLE IF NOT EXISTS ledger(
          id INTEGER PRIMARY KEY AUTOINCREMENT, tg_id INTEGER, amount INTEGER,
          bucket TEXT, reason TEXT, actor INTEGER, created_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
        CREATE TABLE IF NOT EXISTS referrals(
          id INTEGER PRIMARY KEY AUTOINCREMENT, inviter INTEGER, invited INTEGER UNIQUE,
          created_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS friend_requests(
          id INTEGER PRIMARY KEY AUTOINCREMENT, sender INTEGER NOT NULL, receiver INTEGER NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending', created_at INTEGER NOT NULL,
          UNIQUE(sender,receiver), CHECK(sender <> receiver)
        );
        CREATE INDEX IF NOT EXISTS idx_friend_requests_receiver ON friend_requests(receiver,status);
        CREATE TABLE IF NOT EXISTS friendships(
          user_low INTEGER NOT NULL, user_high INTEGER NOT NULL, created_at INTEGER NOT NULL,
          PRIMARY KEY(user_low,user_high), CHECK(user_low < user_high)
        );
        CREATE TABLE IF NOT EXISTS lobby_invites(
          lobby_id TEXT NOT NULL, inviter INTEGER NOT NULL, invitee INTEGER NOT NULL,
          status TEXT NOT NULL DEFAULT 'pending', created_at INTEGER NOT NULL,
          PRIMARY KEY(lobby_id,invitee)
        );
        CREATE TABLE IF NOT EXISTS requisites(
          id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, bank TEXT, details TEXT,
          holder TEXT, active INTEGER DEFAULT 1, created_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS deposits(
          id TEXT PRIMARY KEY, tg_id INTEGER, method TEXT, amount INTEGER, units INTEGER,
          pay_amount REAL, pay_asset TEXT, status TEXT DEFAULT 'pending', code TEXT,
          requisite_id INTEGER, ext_id TEXT, pay_url TEXT, note TEXT,
          created_at INTEGER, updated_at INTEGER, handled_by INTEGER
        );
        CREATE INDEX IF NOT EXISTS idx_dep_user ON deposits(tg_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_dep_status ON deposits(status, method);
        """)
        defaults = {
            "maintenance": "0", "referral_bonus": "100", "daily_bonus": "25",
            "max_players_default": "2", "welcome_text": "Добро пожаловать в DurakMaster",
        }
        for k, v in defaults.items():
            c.execute("INSERT OR IGNORE INTO settings(key,value) VALUES(?,?)", (k, v))


init_db()


def get_setting(key, default=""):
    with db() as c:
        row = c.execute("SELECT value FROM settings WHERE key=?", (key,)).fetchone()
        return row["value"] if row else default


def set_setting(key, value):
    with db() as c:
        c.execute("INSERT OR REPLACE INTO settings(key,value) VALUES(?,?)", (key, value))


def credit(c, tg_id, amount, bucket, reason, actor=0):
    """Изменить баланс и записать в журнал. Вызывать внутри открытой транзакции."""
    col = "balance" if bucket == "balance" else "bonus_balance"
    c.execute(f"UPDATE users SET {col}=MAX(0,{col}+?) WHERE tg_id=?", (amount, tg_id))
    c.execute("INSERT INTO ledger(tg_id,amount,bucket,reason,actor,created_at) VALUES(?,?,?,?,?,?)",
              (tg_id, amount, bucket, reason, actor, int(time.time())))


def verify_init_data(init_data: str):
    if not BOT_TOKEN:
        return None
    data = dict(parse_qsl(init_data, keep_blank_values=True))
    received = data.pop("hash", None)
    if not received:
        return None
    check = chr(10).join(f"{k}={v}" for k, v in sorted(data.items()))
    secret = hmac.new(b"WebAppData", BOT_TOKEN.encode(), hashlib.sha256).digest()
    calculated = hmac.new(secret, check.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(calculated, received):
        return None
    if int(time.time()) - int(data.get("auth_date", "0")) > 86400:
        return None
    try:
        return json.loads(data["user"])
    except Exception:
        return None


def ensure_user(tg_id, username="", first_name="", lang="ru", referrer=None):
    with db() as c:
        c.execute("""INSERT OR IGNORE INTO users(tg_id,username,first_name,lang,referrer,created_at)
                     VALUES(?,?,?,?,?,?)""", (tg_id, username, first_name, lang, referrer, int(time.time())))
        c.execute("UPDATE users SET username=?,first_name=? WHERE tg_id=?", (username, first_name, tg_id))
        if referrer and referrer != tg_id:
            exists = c.execute("SELECT 1 FROM referrals WHERE invited=?", (tg_id,)).fetchone()
            inviter = c.execute("SELECT 1 FROM users WHERE tg_id=?", (referrer,)).fetchone()
            if not exists and inviter:
                c.execute("INSERT INTO referrals(inviter,invited,created_at) VALUES(?,?,?)", (referrer, tg_id, int(time.time())))
                bonus = int(get_setting("referral_bonus", "100"))
                credit(c, referrer, bonus, "bonus", "referral", 0)


def current_user(x_telegram_init_data: Optional[str], x_demo_user: Optional[str]):
    if x_telegram_init_data:
        u = verify_init_data(x_telegram_init_data)
        if u:
            ensure_user(int(u["id"]), u.get("username", ""), u.get("first_name", ""), u.get("language_code", "ru"))
            return int(u["id"])
    if ALLOW_DEMO and x_demo_user and x_demo_user.isdigit():
        uid = int(x_demo_user)
        ensure_user(uid, "demo_user", "Demo", "ru")
        return uid
    raise HTTPException(401, "Telegram authorization required")


def auth(x_telegram_init_data: Optional[str] = Header(None), x_demo_user: Optional[str] = Header(None)):
    return current_user(x_telegram_init_data, x_demo_user)


def is_admin(uid: int) -> bool:
    if uid in ADMIN_IDS:
        return True
    with db() as c:
        r = c.execute("SELECT username FROM users WHERE tg_id=?", (uid,)).fetchone()
    return bool(r and (r["username"] or "").lower() in ADMIN_USERNAMES)


def require_admin(uid: int):
    if not is_admin(uid):
        raise HTTPException(403, "Admin only")


def admin_chat_ids():
    ids = set(ADMIN_IDS)
    if ADMIN_USERNAMES:
        q = ",".join("?" * len(ADMIN_USERNAMES))
        with db() as c:
            for r in c.execute(f"SELECT tg_id FROM users WHERE lower(username) IN ({q})", tuple(ADMIN_USERNAMES)):
                ids.add(r["tg_id"])
    return ids


async def notify(chat_id: int, text: str):
    if not BOT_TOKEN:
        return
    try:
        async with httpx.AsyncClient(timeout=10) as cl:
            await cl.post(f"https://api.telegram.org/bot{BOT_TOKEN}/sendMessage", json={"chat_id": chat_id, "text": text})
    except Exception:
        pass
