"""The zoo's rules: what fits where, what it costs, and what happens on an opening day."""

import math
from collections import deque

COLS, ROWS, GATE = 20, 10, (9, 9)
POND = [(15, 1, 4, 2), (16, 3, 2, 1)]
HABITATS = {"ice": 2, "mountain": 1, "brush": 1, "grass": 1, "desert": 1, "lake": 2, "jungle": 1}  # coins a square
BUILDINGS = {"food": (12, 2), "shop": (16, 2), "wc": (10, 2), "tree": (2, 1)}  # coins, squares wide
START = {
    "pens": [{"x": 4, "y": 2, "w": 4, "h": 3, "t": "mountain", "who": "redpanda"}],
    "builds": [{"x": x, "y": y, "t": "tree"} for x, y in ((1, 1), (12, 1), (2, 7))],
    "path": [[9, 9], [9, 8], [9, 7], [9, 6], [9, 5], [8, 5], [7, 5], [6, 5], [5, 5]],
}


class NotAllowed(Exception):
    pass


def value(layout: dict) -> int:
    """What everything standing in the zoo cost. Taking something away gives all of it back."""
    return (sum(HABITATS[p["t"]] * p["w"] * p["h"] for p in layout["pens"])
            + sum(BUILDINGS[b["t"]][0] for b in layout["builds"]) + len(layout["path"]))  # fmt: skip


def _box(o: dict) -> tuple[int, int, int, int]:
    size = BUILDINGS[o["t"]][1] if o["t"] in BUILDINGS else None
    return o["x"], o["y"], size or o["w"], size or o["h"]


def check(layout: dict, residents: dict[str, dict]) -> None:
    """Refuses a layout the game wouldn't let the player build. `residents` maps who may live here to their body's animal."""
    used = {(x + i, y + j) for x, y, w, h in POND for i in range(w) for j in range(h)}
    for o in [*layout["pens"], *layout["builds"], *({"x": x, "y": y, "w": 1, "h": 1, "t": "path"} for x, y in layout["path"])]:
        x, y, w, h = _box(o)
        squares = {(x + i, y + j) for i in range(w) for j in range(h)}
        if x < 0 or y < 0 or x + w > COLS or y + h > ROWS:
            raise NotAllowed("That is outside the zoo.")
        if squares & used:
            raise NotAllowed("Two things can't share a square.")
        used |= squares
    if list(GATE) not in [list(p) for p in layout["path"]]:
        raise NotAllowed("The gate has to stay open to visitors.")
    homes = [p["who"] for p in layout["pens"] if p.get("who")]
    if len(homes) != len(set(homes)):
        raise NotAllowed("Nobody can live in two places.")
    for pen in layout["pens"]:
        if pen["w"] < 2 or pen["h"] < 2:
            raise NotAllowed("A habitat is at least 2 squares each way.")
        if not pen.get("who"):
            continue
        body = residents.get(pen["who"])
        if body is None:
            raise NotAllowed("You haven't found that animal yet.")
        if body["habitat"] != pen["t"] or pen["w"] * pen["h"] < body["room"]:
            raise NotAllowed("That habitat doesn't suit them.")


def _paths_from(path: set, start: tuple) -> dict:
    came = {start: None} if start in path else {}
    queue = deque(came)
    while queue:
        x, y = queue.popleft()
        for step in ((x, y - 1), (x + 1, y), (x, y + 1), (x - 1, y)):
            if step in path and step not in came:
                came[step] = (x, y)
                queue.append(step)
    return came


def _walk(path: set, a: tuple, b: tuple) -> list:
    came, steps, at = _paths_from(path, a), [], b
    while at is not None:
        steps.append(at)
        at = came[at]
    return steps[::-1]


def open_day(layout: dict, price: int, names: dict[str, str], stages: dict[str, int]) -> dict:
    """One opening day. Families only see what a path reaches. `stages` holds the made-up creatures."""
    path = {tuple(p) for p in layout["path"]}
    reach = _paths_from(path, GATE)

    def door(o):
        x, y, w, h = _box(o)
        edge = [s for i in range(w) for s in ((x + i, y - 1), (x + i, y + h))] + [s for j in range(h) for s in ((x - 1, y + j), (x + w, y + j))]
        return next((s for s in edge if s in reach), None)

    homes = [p for p in layout["pens"] if p.get("who")]
    on_show = [p for p in homes if door(p)]
    has = {t: any(b["t"] == t and door(b) for b in layout["builds"]) for t in BUILDINGS}
    trees = sum(b["t"] == "tree" for b in layout["builds"])
    draw = sum(5 + 2 * stages[p["who"]] if p["who"] in stages else 4 for p in on_show) + min(3, trees // 3)
    keep = {1: 1, 2: 0.8, 3: 0.5, 4: 0.25}[price] * (1 if has["wc"] else 0.8)
    families = math.floor(draw * keep + 0.5) if on_show else 0
    tickets, food, toys = families * price, math.ceil(families / 2) if has["food"] else 0, math.ceil(families / 3) if has["shop"] else 0
    feed = min(len(homes) * 2, tickets + food + toys)

    said = []
    star = next((p["who"] for p in on_show if p["who"] in stages), None)
    if star:
        said.append(f"“{names[star]} was the best part. I have never seen one before!”")
    hidden = next((p["who"] for p in homes if not door(p)), None)
    if hidden:
        said.append(f"“We wanted to see {names[hidden]}, but no path goes there.”")
    if not homes:
        said.append("“Where are all the animals?”")
    if families and not has["food"]:
        said.append("“We went home early. There was nothing to eat.”")
    if families and not has["wc"]:
        said.append("“We had to leave. There were no restrooms!”")
    if price > 2:
        said.append("“That ticket cost a lot for a small zoo.”")
    if families and has["food"] and has["wc"]:
        said.append("“What a great day out!”")

    doors = [door(o) for o in [*on_show, *(b for b in layout["builds"] if b["t"] != "tree" and door(b))]]
    walkers = []
    for i in range(min(10, families)):
        at, steps = GATE, [GATE] * (i * 3 + 1)
        for to in [*(doors[(i + j) % len(doors)] for j in range(min(3, len(doors)))), GATE]:
            steps += _walk(path, at, to)[1:]
            if to != GATE:
                steps += [to] * 4
            at = to
        walkers.append(steps)
    return {"families": families, "tickets": tickets, "food": food, "toys": toys, "feed": feed, "earned": tickets + food + toys - feed,
            "said": said[:3], "walkers": walkers}  # fmt: skip
