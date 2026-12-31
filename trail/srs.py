"""When a fact comes back: the gap grows each time the player uses it unaided, and shrinks after a miss."""

from datetime import date, timedelta

GAPS = {0: 0, 1: 1, 2: 3, 3: 7, 4: 14, 5: 30, 6: 90}  # days until a fact at this stage is due
DONE = 7  # still right after the three-month gap
TWO_WEEKS = 4  # the stage that counts towards the explorer level
STUCK_AFTER = 3


def new() -> dict:
    return {"stage": 0, "due": None, "right": 0, "wrong": 0, "helped": 0, "misses": 0, "streak": 0, "last_right": None, "asked": 0}


def seen(p: dict) -> bool:
    return p["right"] + p["wrong"] + p["helped"] > 0


def is_due(p: dict, today: date) -> bool:
    return p["due"] is not None and date.fromisoformat(p["due"]) <= today


def answer(p: dict, result: str, today: date, scouting: bool = False) -> dict:
    """The fact's record after it was used: "right" unaided, "helped" by the field notes, or "wrong".

    While scouting (the first expeditions), a fact the player already knew skips ahead, to spare the drilling."""
    p, first, early = dict(p), not seen(p), p["due"] is not None and not is_due(p, today)
    if result == "right":
        p["right"] += 1
        p["streak"] += 1
        p["last_right"] = today.isoformat()
        if p["streak"] >= 2:
            p["misses"] = 0
        if early or p["stage"] == DONE:
            return p  # practice before it was due shows nothing about the gap
        p["stage"] = TWO_WEEKS if first and scouting else p["stage"] + 1
        gap = GAPS.get(p["stage"])
    elif result == "helped":
        p["helped"] += 1
        p["streak"] = 0
        if early or p["stage"] == DONE:
            return p
        gap = 1
    elif result == "wrong":
        p["wrong"] += 1
        p["misses"] += 1
        p["streak"] = 0
        p["stage"] = max(0, p["stage"] - (2 if p["stage"] >= TWO_WEEKS else 1))
        gap = 1
    else:
        raise ValueError(result)
    p["due"] = (today + timedelta(days=gap)).isoformat() if gap is not None else None
    return p


def label(p: dict) -> str:
    if not seen(p):
        return "New"
    if p["misses"] >= STUCK_AFTER:
        return "Stuck"
    return "Known" if p["stage"] >= TWO_WEEKS else "Growing"


def level(progress: dict[str, dict]) -> int:
    return 1 + sum(p["stage"] >= TWO_WEEKS for p in progress.values()) // 3
