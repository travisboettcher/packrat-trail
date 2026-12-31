"""Packrat Trail: the web app. The game is open to anyone who can reach it; the grown-ups' pages need a sign-in from the proxy in front."""

import os
import re
from pathlib import Path
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

from trail import zoo
from trail.content import ANIMALS, PLACES, POWERS
from trail.game import SLOTS, Game, NotNow
from trail.store import Store

STATIC = Path(__file__).parent.parent / "static"
MAX_BODY = 400_000
WIDE, TALL = 44, 40  # a drawing's squares

Animal = Annotated[str, Field(pattern="^(" + "|".join(ANIMALS) + ")$")]
Place = Annotated[str, Field(pattern="^(" + "|".join(PLACES) + ")$")]
Square = Annotated[int, Field(ge=0, le=zoo.COLS)]


class Look(BaseModel):
    look: int


class Help(BaseModel):
    fact: str


class Flight(BaseModel):
    place: Place
    proof: str


class Who(BaseModel):
    animal: Animal


class Hatch(BaseModel):
    name: str = Field(max_length=60)
    head: Animal
    body: Animal
    tail: Animal
    power: Annotated[str, Field(pattern="^(" + "|".join(POWERS) + ")$")]
    art: dict[Literal["head", "body", "tail"], dict[str, str]] = {}

    @field_validator("art")
    @classmethod
    def only_pixels(cls, art):
        for pixels in art.values():
            for spot, color in pixels.items():
                m = re.fullmatch(r"(\d{1,2}),(\d{1,2})", spot)
                if not m or int(m[1]) >= WIDE or int(m[2]) >= TALL or not re.fullmatch(r"#[0-9A-Fa-f]{6}", color):
                    raise ValueError("not a drawing")
        return art


class Partner(BaseModel):
    creature: int


class Pen(BaseModel):
    x: Square
    y: Square
    w: Annotated[int, Field(ge=1, le=zoo.COLS)]
    h: Annotated[int, Field(ge=1, le=zoo.ROWS)]
    t: Literal["ice", "mountain", "brush", "grass", "desert", "lake", "jungle"]
    who: str | None = None


class Building(BaseModel):
    x: Square
    y: Square
    t: Literal["food", "shop", "wc", "tree"]


class Layout(BaseModel):
    pens: list[Pen] = Field(max_length=60)
    builds: list[Building] = Field(max_length=200)
    path: list[tuple[Square, Square]] = Field(max_length=200)
    price: Literal[1, 2, 3, 4]


class Review(BaseModel):
    ref: str
    status: Literal["approved", "out", "proposed"]


class StartOver(BaseModel):
    sure: Literal[True]


def create_app(store: Store, game: Game | None = None, parent_open: bool = False) -> FastAPI:
    game = game or Game(store)
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @app.middleware("http")
    async def house_rules(request: Request, call_next):
        path = request.url.path
        # Traefik asks for the sign-in on /parent and /api/parent, spelled just so. Refuse those paths spelled any other way.
        grown_up = path.startswith(("/parent", "/api/parent"))
        if grown_up and not parent_open and (not request.headers.get("x-authentik-username") or b"%" in request.scope.get("raw_path", b"")):
            return JSONResponse({"detail": "This page is for grown-ups. Sign in first."}, 403)
        if request.method not in ("GET", "HEAD"):
            if request.headers.get("sec-fetch-site", "same-origin") != "same-origin":
                return JSONResponse({"detail": "Refused: sent from another site"}, 403)
            if not request.headers.get("content-length", "").isdigit() or int(request.headers["content-length"]) > MAX_BODY:
                return JSONResponse({"detail": "That is too big to save."}, 413)
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store" if path.startswith("/api") else "no-cache"
        response.headers["Content-Security-Policy"] = "default-src 'self'; img-src 'self' data:"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "no-referrer"
        return response

    @app.exception_handler(NotNow)
    async def not_now(request: Request, e: NotNow):
        return JSONResponse({"detail": str(e)}, 409)

    @app.get("/healthz")
    def healthz():
        return {"ok": True}

    @app.get("/api/game")
    def look_in():
        return game.look_in()

    @app.post("/api/expedition/start")
    def start():
        return game.start()

    @app.post("/api/expedition/look")
    def look(body: Look):
        return game.look(body.look)

    @app.post("/api/expedition/help")
    def field_notes(body: Help):
        return game.help(body.fact)

    @app.post("/api/expedition/fly")
    def fly(body: Flight):
        return game.fly(body.place, body.proof)

    @app.post("/api/expedition/cross")
    def cross(body: Who):
        return game.cross(body.animal)

    @app.post("/api/expedition/ability")
    def ability():
        return game.ability()

    @app.post("/api/expedition/accuse")
    def accuse(body: Who):
        return game.accuse(body.animal)

    @app.post("/api/creatures")
    def hatch(body: Hatch):
        return game.hatch(body.name, {s: getattr(body, s) for s in SLOTS}, body.power, body.art)

    @app.post("/api/partner")
    def partner(body: Partner):
        return game.choose_partner(body.creature)

    @app.post("/api/zoo/layout")
    def layout(body: Layout):
        plan = body.model_dump()
        price = plan.pop("price")
        return game.lay_out({**plan, "path": [list(p) for p in plan["path"]]}, price)

    @app.post("/api/zoo/open")
    def open_zoo():
        return game.open_zoo()

    @app.get("/api/parent/overview")
    def overview():
        return game.overview()

    @app.post("/api/parent/review")
    def review(body: Review):
        game.review(body.ref, body.status)
        return game.overview()

    @app.post("/api/parent/start-over")
    def start_over(body: StartOver):
        return {"copy": store.start_over(), **game.overview()}

    @app.get("/parent")
    def parent_page():
        return FileResponse(STATIC / "parent.html")

    @app.get("/api/{path:path}")
    def nothing(path: str):
        raise HTTPException(404)

    app.mount("/", StaticFiles(directory=STATIC, html=True))
    return app


def from_env() -> FastAPI:
    # PARENT_OPEN=1 skips the sign-in check, for running it on your own computer.
    return create_app(Store(Path(os.environ.get("DATA_DIR", "/data"))), parent_open=os.environ.get("PARENT_OPEN") == "1")
