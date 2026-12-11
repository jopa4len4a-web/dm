"""Вывод средств: CryptoBot (transfer) и xRocket (app/transfer) через API.

Правила:
  • вывод открыт, только если сумма оплаченных пополнений ≥ withdraw_min_deposit (по умолчанию 200 ₽);
  • при создании заявки средства списываются с баланса (резерв), при отказе/ошибке — возвращаются;
  • выплата идемпотентна: id заявки передаётся провайдеру как spend_id / transferId,
    поэтому повтор после сетевого сбоя не заплатит дважды;
  • ручное подтверждение админом или автовыплата до лимита (настраивается в админке).
"""
import logging, math, secrets, time
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
import payments
from payments import cfg, num, on, fmt
from core import auth, db, credit, notify, admin_chat_ids, require_admin

log = logging.getLogger("withdrawals")
router = APIRouter(prefix="/api")

# Регистрируем настройки вывода в общем конфиге платежей (один эндпоинт и одна вкладка в админке).
payments.DEFAULTS.update({
    "withdraw_enabled": "1", "withdraw_min_deposit": "200", "withdraw_min_rub": "100", "withdraw_max_rub": "50000",
    "withdraw_fee_pct": "0", "withdraw_auto": "0", "withdraw_auto_max_rub": "1000",
    "cryptobot_withdraw": "1", "xrocket_withdraw": "1", "cryptobot_asset": "USDT", "cryptobot_rub_rate": "95",
})
payments.FLAGS.update({"withdraw_enabled", "withdraw_auto", "cryptobot_withdraw", "xrocket_withdraw"})
payments.NUMBERS.update({
    "withdraw_min_deposit": (0, 1e7), "withdraw_min_rub": (1, 1e7), "withdraw_max_rub": (1, 1e7),
    "withdraw_fee_pct": (0, 50), "withdraw_auto_max_rub": (0, 1e7), "cryptobot_rub_rate": (0.0001, 1e7),
})

with db() as _c:
    _c.execute("""CREATE TABLE IF NOT EXISTS withdrawals(
      id TEXT PRIMARY KEY, tg_id INTEGER, method TEXT, units INTEGER, rub REAL, pay_amount REAL,
      pay_asset TEXT, status TEXT DEFAULT 'pending', ext_id TEXT, error TEXT,
      created_at INTEGER, updated_at INTEGER, handled_by INTEGER)""")
    _c.execute("CREATE INDEX IF NOT EXISTS idx_wd_user ON withdrawals(tg_id, created_at)")
    _c.execute("CREATE INDEX IF NOT EXISTS idx_wd_status ON withdrawals(status)")

OPEN = ("pending", "processing")
NAMES = {"cryptobot": "CryptoBot", "xrocket": "xRocket"}


def ready(method):
    if method == "cryptobot":
        return on("cryptobot_withdraw") and bool(cfg("cryptobot_token"))
    if method == "xrocket":
        return on("xrocket_withdraw") and bool(cfg("xrocket_key"))
    return False


def asset_rate(method):
    if method == "cryptobot":
        return cfg("cryptobot_asset").upper(), num("cryptobot_rub_rate")
    return cfg("xrocket_asset").upper(), num("xrocket_rub_rate")


def quote(method, units):
    rub = units / num("units_per_rub")
    net = rub * (1 - num("withdraw_fee_pct") / 100)
    asset, rate = asset_rate(method)
    return rub, math.floor(net / rate * 100) / 100, asset


def view(w):
    keys = ("id", "method", "units", "rub", "pay_amount", "pay_asset", "status", "error", "created_at")
    return {k: w[k] for k in keys}


# ───────────── выплата ─────────────
def uncertain(e: Exception) -> bool:
    """True, если неясно, прошёл ли перевод (таймаут, сеть, мусорный ответ). Отказ API = определённый."""
    return not isinstance(e, RuntimeError) or str(e).startswith("HTTP ")


def refund_units(c, w, reason):
    credit(c, w["tg_id"], w["units"], "balance", reason, 0)


async def execute(wid, actor=0):
    with db() as c:
        cur = c.execute("UPDATE withdrawals SET status='processing',updated_at=?,handled_by=? WHERE id=? AND status IN ('pending','processing')",
                        (int(time.time()), actor, wid))
        if cur.rowcount != 1:
            return None
        w = dict(c.execute("SELECT * FROM withdrawals WHERE id=?", (wid,)).fetchone())
    try:
        if w["method"] == "cryptobot":
            amount = ("%.8f" % w["pay_amount"]).rstrip("0").rstrip(".")
            res = await payments.cb_call("transfer", {"user_id": w["tg_id"], "asset": w["pay_asset"], "amount": amount,
                                         "spend_id": w["id"], "comment": "Вывод DurakMaster"}, post=True)
            ext = str((res or {}).get("transfer_id", ""))
        else:
            d = await payments.xr_call("/app/transfer", {"tgUserId": w["tg_id"], "currency": w["pay_asset"],
                                       "amount": w["pay_amount"], "transferId": w["id"], "description": "Вывод DurakMaster"})
            ext = str((d or {}).get("id", ""))
    except Exception as e:
        msg = str(e)[:200]
        if uncertain(e):
            log.warning("withdraw %s uncertain: %s", wid, msg)
            with db() as c:
                c.execute("UPDATE withdrawals SET error=?,updated_at=? WHERE id=?", ("Требует проверки: " + msg, int(time.time()), wid))
            for a in admin_chat_ids():
                await notify(a, f"⚠️ Вывод {wid} не подтверждён провайдером ({msg}). Повторите выплату в админке — двойной перевод исключён.")
            return w
        with db() as c:
            cur = c.execute("UPDATE withdrawals SET status='failed',error=?,updated_at=? WHERE id=? AND status='processing'",
                            (msg, int(time.time()), wid))
            if cur.rowcount == 1:
                refund_units(c, w, f"withdraw_failed:{wid}")
        hint = " Откройте бота и нажмите Start, затем повторите заявку." if "user" in msg.lower() else ""
        await notify(w["tg_id"], f"❌ Вывод не выполнен, средства возвращены на баланс.{hint}")
        return {**w, "status": "failed", "error": msg}
    with db() as c:
        c.execute("UPDATE withdrawals SET status='paid',ext_id=?,error=NULL,updated_at=? WHERE id=? AND status='processing'",
                  (ext, int(time.time()), wid))
    await notify(w["tg_id"], f"✅ Выплата {w['pay_amount']} {w['pay_asset']} отправлена в {NAMES[w['method']]}.")
    return {**w, "status": "paid"}


def reject(wid, actor, status, only_uid=None):
    q = "UPDATE withdrawals SET status=?,updated_at=?,handled_by=? WHERE id=? AND status='pending'"
    args = [status, int(time.time()), actor, wid]
    if only_uid:
        q += " AND tg_id=?"
        args.append(only_uid)
    with db() as c:
        w = c.execute("SELECT * FROM withdrawals WHERE id=?", (wid,)).fetchone()
        if not w or c.execute(q, args).rowcount != 1:
            return None
        refund_units(c, w, f"withdraw_{status}:{wid}")
    return dict(w)


# ───────────── игрок ─────────────
@router.get("/pay/withdraw/info")
def info(uid: int = Depends(auth)):
    with db() as c:
        dep = c.execute("SELECT COALESCE(SUM(amount),0) s FROM deposits WHERE tg_id=? AND status='paid'", (uid,)).fetchone()["s"]
        bal = c.execute("SELECT balance FROM users WHERE tg_id=?", (uid,)).fetchone()["balance"]
        n = c.execute("SELECT COUNT(*) n FROM withdrawals WHERE tg_id=? AND status IN ('pending','processing')", (uid,)).fetchone()["n"]
    req = int(num("withdraw_min_deposit"))
    ms = [{"id": m, "asset": asset_rate(m)[0], "rate": asset_rate(m)[1]} for m in ("cryptobot", "xrocket") if ready(m)]
    return {"enabled": on("withdraw_enabled"), "methods": ms, "balance": bal, "deposited": dep, "required": req,
            "eligible": dep >= req, "open": n > 0, "min_rub": num("withdraw_min_rub"), "max_rub": num("withdraw_max_rub"),
            "fee_pct": num("withdraw_fee_pct"), "units_per_rub": num("units_per_rub")}


class WithdrawIn(BaseModel):
    method: str
    amount: int


@router.post("/pay/withdraw")
async def create_withdrawal(data: WithdrawIn, uid: int = Depends(auth)):
    if not on("withdraw_enabled"):
        raise HTTPException(503, "Вывод временно недоступен")
    if data.method not in NAMES or not ready(data.method):
        raise HTTPException(400, "Способ вывода недоступен")
    rub, pay, asset = quote(data.method, data.amount)
    if data.amount <= 0 or not num("withdraw_min_rub") <= rub <= num("withdraw_max_rub"):
        raise HTTPException(400, f"Сумма вывода от {fmt(num('withdraw_min_rub'))} до {fmt(num('withdraw_max_rub'))} ₽")
    if pay <= 0:
        raise HTTPException(400, "Слишком маленькая сумма")
    wid, now = secrets.token_urlsafe(8), int(time.time())
    req = int(num("withdraw_min_deposit"))
    with db() as c:
        c.execute("BEGIN IMMEDIATE")  # сериализуем параллельные запросы одного игрока
        dep = c.execute("SELECT COALESCE(SUM(amount),0) s FROM deposits WHERE tg_id=? AND status='paid'", (uid,)).fetchone()["s"]
        if dep < req:
            raise HTTPException(403, f"Вывод доступен после пополнения на {fmt(req)} ₽ (внесено {fmt(dep)} ₽)")
        if c.execute("SELECT COUNT(*) n FROM withdrawals WHERE tg_id=? AND status IN ('pending','processing')", (uid,)).fetchone()["n"]:
            raise HTTPException(409, "У вас уже есть активная заявка на вывод")
        if c.execute("UPDATE users SET balance=balance-? WHERE tg_id=? AND balance>=?", (data.amount, uid, data.amount)).rowcount != 1:
            raise HTTPException(400, "Недостаточно средств на балансе")
        c.execute("INSERT INTO ledger(tg_id,amount,bucket,reason,actor,created_at) VALUES(?,?,?,?,?,?)",
                  (uid, -data.amount, "balance", f"withdraw:{wid}", uid, now))
        c.execute("INSERT INTO withdrawals(id,tg_id,method,units,rub,pay_amount,pay_asset,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,'pending',?,?)",
                  (wid, uid, data.method, data.amount, rub, pay, asset, now, now))
    if on("withdraw_auto") and rub <= num("withdraw_auto_max_rub"):
        await execute(wid, 0)
    else:
        for a in admin_chat_ids():
            await notify(a, f"💸 Новая заявка на вывод: {fmt(rub)} ₽ → {pay} {asset} ({NAMES[data.method]}). Откройте админку.")
    with db() as c:
        return view(c.execute("SELECT * FROM withdrawals WHERE id=?", (wid,)).fetchone())


@router.get("/pay/withdrawals")
def my_withdrawals(uid: int = Depends(auth)):
    with db() as c:
        rows = c.execute("SELECT * FROM withdrawals WHERE tg_id=? ORDER BY created_at DESC LIMIT 30", (uid,)).fetchall()
    return [view(r) for r in rows]


@router.post("/pay/withdrawals/{wid}/cancel")
def cancel_withdrawal(wid: str, uid: int = Depends(auth)):
    if not reject(wid, uid, "cancelled", only_uid=uid):
        raise HTTPException(409, "Заявку уже нельзя отменить")
    with db() as c:
        return view(c.execute("SELECT * FROM withdrawals WHERE id=?", (wid,)).fetchone())


# ───────────── админ ─────────────
@router.get("/admin/withdrawals")
def admin_list(status: str = "pending", uid: int = Depends(auth)):
    require_admin(uid)
    where = "WHERE w.status IN ('pending','processing')" if status == "pending" else ""
    day = int(time.time()) - 86400
    with db() as c:
        rows = c.execute(f"""SELECT w.*,u.username,u.first_name FROM withdrawals w LEFT JOIN users u ON u.tg_id=w.tg_id
                             {where} ORDER BY w.created_at DESC LIMIT 100""").fetchall()
        queue = c.execute("SELECT COUNT(*) n FROM withdrawals WHERE status IN ('pending','processing')").fetchone()["n"]
        total = c.execute("SELECT COALESCE(SUM(rub),0) s FROM withdrawals WHERE status='paid'").fetchone()["s"]
        today = c.execute("SELECT COALESCE(SUM(rub),0) s FROM withdrawals WHERE status='paid' AND updated_at>?", (day,)).fetchone()["s"]
    return {"items": [dict(r) for r in rows], "stats": {"queue": queue, "total": total, "today": today}}


class ResolveIn(BaseModel):
    status: str


@router.post("/admin/withdrawals/{wid}/resolve")
async def admin_resolve(wid: str, data: ResolveIn, uid: int = Depends(auth)):
    require_admin(uid)
    if data.status == "approved":
        w = await execute(wid, uid)
        if not w:
            raise HTTPException(409, "Заявка уже обработана")
        return {"ok": w["status"] == "paid", "status": w["status"], "error": w.get("error")}
    if data.status == "rejected":
        w = reject(wid, uid, "rejected")
        if not w:
            raise HTTPException(409, "Отклонить можно только заявку на проверке")
        await notify(w["tg_id"], "❌ Заявка на вывод отклонена, средства возвращены на баланс.")
        return {"ok": True, "status": "rejected"}
    raise HTTPException(400, "Invalid status")


@router.get("/admin/withdraw/balances")
async def provider_balances(uid: int = Depends(auth)):
    """Балансы приложений у провайдеров — чтобы админ видел, хватит ли средств на выплаты (best effort)."""
    require_admin(uid)
    out = {"cryptobot": None, "xrocket": None}
    try:
        res = await payments.cb_call("getBalance")
        out["cryptobot"] = [{"asset": b.get("currency_code"), "amount": b.get("available")} for b in res if float(b.get("available") or 0) > 0]
    except Exception:
        pass
    try:
        d = await payments.xr_call("/app/info")
        out["xrocket"] = [{"asset": b.get("currency"), "amount": b.get("balance")} for b in ((d or {}).get("balances") or []) if float(b.get("balance") or 0) > 0]
    except Exception:
        pass
    return out
