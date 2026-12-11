import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
import game, payments, withdrawals
from core import APP_NAME


@asynccontextmanager
async def lifespan(_):
    tasks = [asyncio.create_task(payments.poller())]
    if game.BOT:
        tasks.append(asyncio.create_task(game.DP.start_polling(game.BOT)))
    yield
    for t in tasks:
        t.cancel()
    if game.BOT:
        await game.BOT.session.close()


app = FastAPI(title=APP_NAME, lifespan=lifespan)
for r in (game.router, payments.router, withdrawals.router):
    app.include_router(r)


@app.get("/")
def index():
    return FileResponse("index.html")


# Раздаём ТОЛЬКО папку static (БД и исходники наружу не отдаются).
app.mount("/static", StaticFiles(directory="static"), name="static")
