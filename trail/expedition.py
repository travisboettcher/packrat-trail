"""Builds an expedition: a trail through places whose facts are due for practice, and the animal at the end of it."""

import random
from datetime import date

from trail import srs
from trail.content import ANIMALS, FACTS, PLACES, TREASURES

LOOK, FLIGHT, FAST_FLIGHT, WRONG_NAME = 1, 3, 1, 1  # hours of daylight
SCOUTING = 3  # expeditions that find out what the player already knows
PIN_COUNT = 7


def score(p: dict, today: date) -> int:
    """How much a fact wants to be asked: due ones first, the longest overdue most, then new ones, then practice."""
    if srs.is_due(p, today):
        return 100 + min(50, (today - date.fromisoformat(p["due"])).days)
    if not srs.seen(p):
        return 20
    return 1


def pins(answer: str, here: str, facts: list[str], rng: random.Random) -> list[str]:
    """The places on the map: the right one, where the player is, and others for which none of these clues is true."""
    also = {p for f in facts for p in FACTS[f]["also"]}
    others = [p for p in PLACES if p not in also | {answer, here}]
    chosen = [answer, here, *rng.sample(others, min(PIN_COUNT - 2, len(others)))]
    return sorted(chosen, key=list(PLACES).index)


def build(approved: set[str], animals: set[str], progress: dict[str, dict], found: list[str], last: list[str],
          number: int, today: date, rng: random.Random) -> dict:  # fmt: skip
    by_place: dict[str, list[tuple[float, str]]] = {}
    for f in approved:
        worth = score(progress.get(f) or srs.new(), today) + rng.random()
        by_place.setdefault(FACTS[f]["place"], []).append((worth, f))
    trail = {p: sorted(fs, reverse=True)[:2] for p, fs in by_place.items() if len(fs) >= 2}

    def all_new(place):
        return not any(srs.seen(progress.get(f) or srs.new()) for _, f in trail[place])

    hops: list[str] = []
    for _ in range(2 if number < SCOUTING else 3):
        # Places from the last trip wait, unless something there is due. After the scouting trips, at most one stop is all new.
        options = [p for p in trail if p not in hops and (p not in last or trail[p][0][0] >= 100)] or [p for p in trail if p not in hops]
        if number >= SCOUTING and any(all_new(p) for p in hops):
            options = [p for p in options if not all_new(p)] or options
        if options:
            hops.append(max(options, key=lambda p: sum(worth for worth, _ in trail[p]) + rng.random() * 5))
    rng.shuffle(hops)
    places = [rng.choice([p for p in PLACES if p not in hops]), *hops]

    missing = [a for a in ANIMALS if a in animals and a not in found]
    culprit = rng.choice(missing or [a for a in ANIMALS if a in animals])
    suspects = [culprit, *rng.sample([a for a in ANIMALS if a in animals and a != culprit], 5)]
    rng.shuffle(suspects)
    # The best thief clue waits at the end, so it can always be worked out there.
    traits = ["cover", "food", "home"][: len(hops)] + ["known"]

    stops = []
    for i, place in enumerate(places):
        a, thief = ANIMALS[culprit], traits[i]
        text = f"It told me it comes from {a['home']}." if thief == "home" else a["clues"][thief][1]
        looks = [{"kind": "thief", "trait": thief, "text": text}]
        facts = [f for _, f in trail[places[i + 1]]] if i < len(hops) else []
        for f in facts:
            clues = FACTS[f]["clues"]
            looks.append({"kind": "fact", "fact": f, "text": clues[(progress.get(f) or srs.new())["asked"] % len(clues)]})
        rng.shuffle(looks)
        stops.append({"place": place, "looks": looks, "seen": [], "pins": pins(places[i + 1], place, facts, rng) if facts else []})
    return {
        "number": number, "treasure": TREASURES[number % len(TREASURES)], "culprit": culprit, "suspects": suspects, "crossed": [],
        "hours": 12 if len(hops) < 3 else 15, "started": False, "stop": 0, "stops": stops, "order": [], "helped": [], "answers": {},
        "trips": [], "free_looks": 0, "fast_flight": False, "ability_used": False, "miss": None, "message": "", "won": None,
    }  # fmt: skip
