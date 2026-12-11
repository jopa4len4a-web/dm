"""Платежи: перевод по реквизитам, CryptoBot, xRocket. Всё настраивается из админки."""
import asyncio, logging, math, secrets, time
from typing import Optional
import httpx
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from core import auth, db, get_setting, set_setting, credit, notify, admin_chat_ids, require_admin

log = logging.getLogger("payments")
router = APIRouter(prefix="/api")

DEFAULTS = {
    "units_per_rub": "1", "pay_min": "100", "pay_max": "100000", "pay_ttl_min": "30",
    "transfer_enabled": "1",
    "transfer_note": "Переведите точную сумму и укажите комментарий, если банк это позволяет.",
    "cryptobot_enabled": "0", "cryptobot_token": "", "cryptobot_testnet": "0",
    "xrocket_enabled": "0", "xrocket_key": "", "xrocket_asset": "USDT", "xrocket_rub_rate": "95",
}
SECRETS = {"cryptobot_token", "xrocket_key"}
FLAGS = {"transfer_enabled", "cryptobot_enabled", "cryptobot_testnet", "xrocket_enabled"}
NUMBERS = {"units_per_rub": (0.01, 1e6), "pay_min": (1, 1e7), "pay_max": (1, 1e7),
           "pay_ttl_min": (5, 1440), "xrocket_rub_rate": (0.0001, 1e7)}
OPEN = ("pending", "review")


def cfg(k):
    return get_setting(k, DEFAULTS[k])


def on(k):
    return cfg(k) == "1"


def num(k):
    try:
        return float(cfg(k))
    except ValueError:
        return float(DEFAULTS[k])


def ttl():
    return int(num("pay_ttl_min")) * 60


# ───────────── провайдеры ─────────────
async def cb_call(method, params=None, post=False):
    token = cfg("cryptobot_token")
    if not token:
        raise RuntimeError("Токен CryptoBot не задан")
    base = "https://testnet-pay.crypt.bot" if on("cryptobot_testnet") else "https://pay.crypt.bot"
    h = {"Crypto-Pay-API-Token": token}
    async with httpx.AsyncClient(timeout=15) as cl:
        if post:
            r = await cl.post(f"{base}/api/{method}", json=params or {}, headers=h)
        else:
            r = await cl.get(f"{base}/api/{method}", params=params, headers=h)
    j = r.json()
    if not j.get("ok"):
        raise RuntimeError(str(j.get("error") or j))
    return j["result"]


async def xr_call(path, body=None):
    key = cfg("xrocket_key")
    if not key:
        raise RuntimeError("API-ключ xRocket не задан")
    h = {"Rocket-Pay-Key": key, "Content-Type": "application/json"}
    async with httpx.AsyncClient(timeout=15) as cl:
        r = await (cl.post("https://pay.xrocket.tg" + path, json=body, headers=h) if body is not None
                   else cl.get("https://pay.xrocket.tg" + path, headers=h))
    try:
        j = r.json()
    except Exception:
        raise RuntimeError(f"HTTP {r.status_code}")
    if not j.get("success"):
        raise RuntimeError(str(j.get("message") or j.get("errors") or j))
    return j.get("data")


async def provider_status(dep):
    try:
        if dep["method"] == "cryptobot":
            res = await cb_call("getInvoices", {"invoice_ids": dep["ext_id"]})
            items = res.get("items") if isinstance(res, dict) else res
            return items[0]["status"] if items else None
        if dep["method"] == "xrocket":
            return (await xr_call(f"/tg-invoices/{dep['ext_id']}")).get("status")
    except Exception as e:
        log.warning("status check failed for %s: %s", dep["id"], e)
    return None


# ───────────── зачисление (идемпотентно) ─────────────
def finalize(dep_id, actor=0, statuses=OPEN):
    ph = ",".join("?" * len(statuses))
    with db() as c:
        r = c.execute("SELECT * FROM deposits WHERE id=?", (dep_id,)).fetchone()
        if not r:
            return None
        cur = c.execute(f"UPDATE deposits SET status='paid',updated_at=?,handled_by=? WHERE id=? AND status IN ({ph})",
                        (int(time.time()), actor, dep_id, *statuses))
        if cur.rowcount != 1:
            return None
        credit(c, r["tg_id"], r["units"], "balance", f"deposit:{dep_id}", actor)
        return dict(r)


def fmt(n):
    return f"{int(n):,}".replace(",", " ")


async def sync_deposit(dep):
    st = await provider_status(dep)
    if st == "paid":
        r = finalize(dep["id"])
        if r:
            await notify(r["tg_id"], f"✅ Баланс пополнен на {fmt(r['units'])}")
    elif st == "expired":
        with db() as c:
            c.execute("UPDATE deposits SET status='expired',updated_at=? WHERE id=? AND status='pending'",
                      (int(time.time()), dep["id"]))


async def poller():
    """Фоновая сверка криптоплатежей с провайдерами + истечение непромаркированных переводов."""
    while True:
        try:
            now = int(time.time())
            with db() as c:
                c.execute("UPDATE deposits SET status='expired',updated_at=? WHERE status='pending' AND method='transfer' AND created_at<?",
                          (now, now - ttl()))
                rows = [dict(x) for x in c.execute(
                    "SELECT * FROM deposits WHERE status='pending' AND method IN ('cryptobot','xrocket') AND created_at>?",
                    (now - 86400,))]
            for d in rows:
                await sync_deposit(d)
        except Exception:
            log.exception("poller error")
        await asyncio.sleep(15)


# ───────────── пользовательское API ─────────────
def active_requisites():
    with db() as c:
        return [dict(x) for x in c.execute("SELECT * FROM requisites WHERE active=1")]


def view(r):
    d = {k: r[k] for k in ("id", "method", "amount", "units", "pay_amount", "pay_asset", "status", "code", "pay_url", "note", "created_at")}
    d["expires_at"] = r["created_at"] + ttl()
    if r["method"] == "transfer" and r["requisite_id"] and r["status"] in OPEN:
        with db() as c:
            q = c.execute("SELECT title,bank,details,holder FROM requisites WHERE id=?", (r["requisite_id"],)).fetchone()
        d["requisite"] = dict(q) if q else None
    return d


@router.get("/pay/methods")
def methods(uid: int = Depends(auth)):
    m = []
    if on("transfer_enabled") and active_requisites():
        m.append("transfer")
    if on("cryptobot_enabled") and cfg("cryptobot_token"):
        m.append("cryptobot")
    if on("xrocket_enabled") and cfg("xrocket_key"):
        m.append("xrocket")
    return {"methods": m, "min": int(num("pay_min")), "max": int(num("pay_max")),
            "units_per_rub": num("units_per_rub"), "ttl_min": ttl() // 60, "note": cfg("transfer_note")}


class DepositIn(BaseModel):
    method: str
    amount: int


@router.post("/pay/deposit")
async def create_deposit(data: DepositIn, uid: int = Depends(auth)):
    if data.method not in ("transfer", "cryptobot", "xrocket") or not on(f"{data.method}_enabled"):
        raise HTTPException(400, "Способ оплаты недоступен")
    if not int(num("pay_min")) <= data.amount <= int(num("pay_max")):
        raise HTTPException(400, f"Сумма от {fmt(num('pay_min'))} до {fmt(num('pay_max'))} ₽")
    with db() as c:
        n = c.execute("SELECT COUNT(*) n FROM deposits WHERE tg_id=? AND status IN ('pending','review')", (uid,)).fetchone()["n"]
    if n >= 5:
        raise HTTPException(429, "Слишком много незавершённых пополнений")
    did, now = secrets.token_urlsafe(8), int(time.time())
    units = int(round(data.amount * num("units_per_rub")))
    code = "DM" + str(secrets.randbelow(900000) + 100000)
    ext = url = req_id = None
    pay_amount, asset = float(data.amount), "RUB"
    desc = f"Пополнение DurakMaster {code}"
    if data.method == "transfer":
        reqs = active_requisites()
        if not reqs:
            raise HTTPException(503, "Реквизиты временно недоступны")
        req_id = secrets.choice(reqs)["id"]
    else:
        try:
            if data.method == "cryptobot":
                res = await cb_call("createInvoice", {"currency_type": "fiat", "fiat": "RUB", "amount": f"{data.amount:.2f}",
                                    "description": desc, "payload": did, "expires_in": ttl(),
                                    "allow_comments": False, "allow_anonymous": False}, post=True)
                ext, url = str(res["invoice_id"]), res.get("bot_invoice_url") or res.get("mini_app_invoice_url")
            else:
                asset = cfg("xrocket_asset")
                pay_amount = math.ceil(data.amount / num("xrocket_rub_rate") * 100) / 100
                d = await xr_call("/tg-invoices", {"amount": pay_amount, "currency": asset, "description": desc,
                                                   "payload": did, "numPayments": 1, "expiredIn": ttl()})
                ext, url = str(d["id"]), d["link"]
        except Exception as e:
            log.warning("invoice create failed: %s", e)
            raise HTTPException(502, f"Не удалось создать счёт: {str(e)[:120]}")
    with db() as c:
        c.execute("""INSERT INTO deposits(id,tg_id,method,amount,units,pay_amount,pay_asset,status,code,
                     requisite_id,ext_id,pay_url,created_at,updated_at) VALUES(?,?,?,?,?,?,?,'pending',?,?,?,?,?,?)""",
                  (did, uid, data.method, data.amount, units, pay_amount, asset, code, req_id, ext, url, now, now))
        r = c.execute("SELECT * FROM deposits WHERE id=?", (did,)).fetchone()
    return view(r)


@router.get("/pay/deposits")
def my_deposits(uid: int = Depends(auth)):
    with db() as c:
        rows = c.execute("SELECT * FROM deposits WHERE tg_id=? ORDER BY created_at DESC LIMIT 30", (uid,)).fetchall()
    return [view(r) for r in rows]


class SentIn(BaseModel):
    sender: str = ""


@router.post("/pay/deposits/{did}/sent")
async def mark_sent(did: str, data: SentIn, uid: int = Depends(auth)):
    with db() as c:
        cur = c.execute("UPDATE deposits SET status='review',note=?,updated_at=? WHERE id=? AND tg_id=? AND method='transfer' AND status='pending'",
                        (data.sender.strip()[:120], int(time.time()), did, uid))
        r = c.execute("SELECT * FROM deposits WHERE id=? AND tg_id=?", (did, uid)).fetchone()
    if cur.rowcount != 1 or not r:
        raise HTTPException(409, "Заявка уже отправлена или истекла")
    for a in admin_chat_ids():
        await notify(a, f"💳 Новый перевод на проверку: {fmt(r['amount'])} ₽, код {r['code']}. Откройте админку DurakMaster.")
    return view(r)


@router.post("/pay/deposits/{did}/check")
async def check_deposit(did: str, uid: int = Depends(auth)):
    with db() as c:
        r = c.execute("SELECT * FROM deposits WHERE id=? AND tg_id=?", (did, uid)).fetchone()
    if not r:
        raise HTTPException(404, "Not found")
    if r["method"] != "transfer" and r["status"] == "pending":
        await sync_deposit(dict(r))
        with db() as c:
            r = c.execute("SELECT * FROM deposits WHERE id=?", (did,)).fetchone()
    return view(r)


# ───────────── админ: настройки API ─────────────
@router.get("/admin/pay/config")
def get_config(uid: int = Depends(auth)):
    require_admin(uid)
    out, sec = {}, {}
    for k in DEFAULTS:
        v = cfg(k)
        if k in SECRETS:
            sec[k] = {"set": bool(v), "hint": "••••" + v[-4:] if len(v) > 8 else "••••"}
        else:
            out[k] = v
    return {"cfg": out, "secrets": sec}


@router.post("/admin/pay/config")
def save_config(data: dict, uid: int = Depends(auth)):
    require_admin(uid)
    clean = {}
    for k, v in data.items():
        if k not in DEFAULTS:
            raise HTTPException(400, f"Неизвестная настройка: {k}")
        if k in FLAGS:
            v = "1" if v in (True, 1, "1", "true") else "0"
        else:
            v = str(v).strip()
            if k in SECRETS:
                if v == "":
                    continue
                if v == "__clear__":
                    v = ""
            elif k in NUMBERS:
                lo, hi = NUMBERS[k]
                try:
                    f = float(v.replace(",", "."))
                except ValueError:
                    raise HTTPException(400, f"{k}: нужно число")
                if not lo <= f <= hi:
                    raise HTTPException(400, f"{k}: допустимо от {lo} до {hi}")
                v = str(f)
            elif k == "xrocket_asset":
                v = v.upper()[:12]
                if not v:
                    raise HTTPException(400, "Укажите валюту xRocket")
            else:
                v = v[:500]
        clean[k] = v
    lo = float(clean.get("pay_min", cfg("pay_min")))
    hi = float(clean.get("pay_max", cfg("pay_max")))
    if lo > hi:
        raise HTTPException(400, "Минимум больше максимума")
    for k, v in clean.items():
        set_setting(k, v)
    return {"ok": True}


@router.post("/admin/pay/test/{provider}")
async def test_provider(provider: str, uid: int = Depends(auth)):
    require_admin(uid)
    try:
        if provider == "cryptobot":
            r = await cb_call("getMe")
            return {"ok": True, "info": f"CryptoBot подключён: {r.get('name', 'OK')}"}
        if provider == "xrocket":
            d = await xr_call("/app/info")
            return {"ok": True, "info": f"xRocket подключён: {(d or {}).get('name', 'OK')}"}
    except Exception as e:
        return {"ok": False, "info": str(e)[:160]}
    raise HTTPException(404, "Unknown provider")


# ───────────── админ: реквизиты ─────────────
class RequisiteIn(BaseModel):
    id: Optional[int] = None
    title: str
    bank: str = ""
    details: str
    holder: str = ""
    active: bool = True


@router.get("/admin/requisites")
def list_requisites(uid: int = Depends(auth)):
    require_admin(uid)
    with db() as c:
        return [dict(x) for x in c.execute("SELECT * FROM requisites ORDER BY id DESC")]


@router.post("/admin/requisites")
def save_requisite(d: RequisiteIn, uid: int = Depends(auth)):
    require_admin(uid)
    t, b, det, h = d.title.strip()[:60], d.bank.strip()[:60], d.details.strip()[:120], d.holder.strip()[:80]
    if not t or not det:
        raise HTTPException(400, "Укажите название и номер/реквизиты")
    with db() as c:
        if d.id:
            c.execute("UPDATE requisites SET title=?,bank=?,details=?,holder=?,active=? WHERE id=?", (t, b, det, h, int(d.active), d.id))
        else:
            c.execute("INSERT INTO requisites(title,bank,details,holder,active,created_at) VALUES(?,?,?,?,?,?)",
                      (t, b, det, h, int(d.active), int(time.time())))
    return {"ok": True}


@router.delete("/admin/requisites/{rid}")
def delete_requisite(rid: int, uid: int = Depends(auth)):
    require_admin(uid)
    with db() as c:
        c.execute("DELETE FROM requisites WHERE id=?", (rid,))
    return {"ok": True}


# ───────────── админ: платежи ─────────────
@router.get("/admin/deposits")
def admin_deposits(status: str = "review", uid: int = Depends(auth)):
    require_admin(uid)
    where = "WHERE d.status='review'" if status == "review" else ""
    with db() as c:
        rows = c.execute(f"""SELECT d.*,u.username,u.first_name FROM deposits d LEFT JOIN users u ON u.tg_id=d.tg_id
                             {where} ORDER BY d.created_at DESC LIMIT 100""").fetchall()
    return [dict(r) for r in rows]


@router.get("/admin/pay/stats")
def pay_stats(uid: int = Depends(auth)):
    require_admin(uid)
    day = int(time.time()) - 86400
    with db() as c:
        review = c.execute("SELECT COUNT(*) n FROM deposits WHERE status='review'").fetchone()["n"]
        total = c.execute("SELECT COALESCE(SUM(amount),0) s FROM deposits WHERE status='paid'").fetchone()["s"]
        today = c.execute("SELECT COALESCE(SUM(amount),0) s FROM deposits WHERE status='paid' AND updated_at>?", (day,)).fetchone()["s"]
    return {"review": review, "total": total, "today": today}


class ResolveIn(BaseModel):
    status: str


@router.post("/admin/deposits/{did}/resolve")
async def resolve_deposit(did: str, data: ResolveIn, uid: int = Depends(auth)):
    require_admin(uid)
    with db() as c:
        r = c.execute("SELECT * FROM deposits WHERE id=?", (did,)).fetchone()
    if not r:
        raise HTTPException(404, "Not found")
    if r["method"] != "transfer":
        raise HTTPException(400, "Криптоплатежи зачисляются автоматически")
    if data.status == "approved":
        dep = finalize(did, uid, ("pending", "review", "expired"))
        if not dep:
            raise HTTPException(409, "Платёж уже обработан")
        await notify(dep["tg_id"], f"✅ Баланс пополнен на {fmt(dep['units'])}")
    elif data.status == "rejected":
        with db() as c:
            cur = c.execute("UPDATE deposits SET status='rejected',updated_at=?,handled_by=? WHERE id=? AND status IN ('pending','review','expired')",
                            (int(time.time()), uid, did))
        if cur.rowcount != 1:
            raise HTTPException(409, "Платёж уже обработан")
        await notify(r["tg_id"], f"❌ Пополнение {r['code']} отклонено. Если это ошибка — напишите в поддержку.")
    else:
        raise HTTPException(400, "Invalid status")
    return {"ok": True}
