"""The game itself: every rule is decided here, and the answers never leave the server until they are earned."""

import random
import re
from collections.abc import Callable
from datetime import date, datetime

from trail import expedition, srs, zoo
from trail.content import ANIMALS, FACTS, HELPS, PLACES, POWERS, STARTERS, also_true, fingerprint, item
from trail.store import Store

HATCH, FIND, FIND_GRAND, DAYS_PER_TRIP = 15, 30, 60, 2  # coins, coins, coins, opening days
EVOLVE = {2: 40, 3: 120, 4: 300}  # stage: the experience a creature needs to reach it
XP_TRIP, XP_GRAND, XP_CLUE = 10, 20, 5  # for finishing an expedition or a grand one, and for each clue known without help
MAX_CREATURES = 60
SLOTS = ("head", "body", "tail")
NEED_PLACES, NEED_ANIMALS = 5, 6
TIPS = {
    "Countries and continents": "Find it together on a globe or wall map, and have them say what is next to it on each side.",
    "Rivers, seas and land": "Trace it with a finger on a map, from where it starts to where it ends.",
    "Farms, goods and trade": "Look for it on a label at the grocery store and ask where it came from.",
    "People and history": "Look at a photo of it together, and have them tell you the story back.",
    "Animals and homes": "Look up a short video of the animal in the wild, then find its home on the map.",
    "Hemispheres and climate": "Shine a flashlight on a globe as the sun, and find the equator together.",
}


class NotNow(Exception):
    """Something the rules don't allow at the moment. The message is written for the player."""


def fresh() -> dict:
    return {"coins": 60, "found": list(STARTERS), "visited": [], "creatures": [], "next_creature": 1, "partner": None, "trips": 0, "last": [],
            "zoo": zoo.START, "price": 2, "days": 2, "day": 1, "expedition": None}  # fmt: skip


class Game:
    def __init__(self, store: Store, today: Callable[[], date] = date.today, rng: random.Random | None = None):
        self.store, self.today, self.rng = store, today, rng or random.Random()

    # What a grown-up has approved

    def approved(self) -> tuple[set[str], set[str]]:
        ok = {r for r, v in self.store.reviews().items() if v["status"] == "approved" and item(r) and v["fingerprint"] == fingerprint(r)}
        return {r for r in ok if r in FACTS}, {r.removeprefix("animal:") for r in ok if r.startswith("animal:")}

    def readiness(self) -> dict:
        facts, animals = self.approved()
        places = sum(sum(FACTS[f]["place"] == p for f in facts) >= 2 for p in PLACES)
        starters = sum(a in animals for a in STARTERS)
        return {"places": places, "need_places": NEED_PLACES, "animals": len(animals), "need_animals": NEED_ANIMALS,
                "starters": starters, "need_starters": len(STARTERS),
                "ready": places >= NEED_PLACES and len(animals) >= NEED_ANIMALS and starters == len(STARTERS)}  # fmt: skip

    def review(self, ref: str, status: str) -> None:
        if item(ref) is None:
            raise NotNow("There is no such fact.")
        with self.store.change():
            self.store.review(ref, status, fingerprint(ref), datetime.now().isoformat(timespec="seconds"))
            state = self.store.game()
            trip = state and state["expedition"]
            if status == "approved" or not trip or trip["won"]:
                return
            used = {look.get("fact") for stop in trip["stops"] for look in stop["looks"]} | {f"animal:{a}" for a in trip["suspects"]}
            if ref in used:  # never finish a trail that leans on it
                state["expedition"] = None
                self.store.save_game(state)

    # The game

    def _act(self, change: Callable[[dict], dict | None]) -> dict:
        with self.store.change():
            state = self._load()
            extra = change(state) or {}
            self.store.save_game(state)
        return {**self.view(state), **extra}

    def _load(self) -> dict:
        state = self.store.game() or fresh()
        for c in state["creatures"]:  # from before there was experience: the partner gets some for the trips they have shared
            c.setdefault("xp", min(100, 20 * state["trips"]) if c["id"] == state["partner"] else 0)
        return state

    def look_in(self) -> dict:
        return self.view(self._load())

    def powers(self, state: dict) -> list[str]:
        return [p for p, place in POWERS.items() if place is None or place in state["visited"]]

    def view(self, state: dict) -> dict:
        """What the browser may know. It never says who did it, where the trail goes, or which facts are due."""
        progress, (_, animals) = self.store.progress(), self.approved()
        cards = []
        for a in ANIMALS.values():
            card = {k: a[k] for k in ("id", "kind", "short", "habitat", "need", "room", "moves")}
            card["found"] = a["id"] in state["found"]
            told = a["id"] in animals
            if not told and not card["found"]:  # nobody has checked it, so it can't turn up yet
                continue
            card.update({"usable": told and card["found"], "home": a["home"] if told and card["found"] else "",
                         "food": a["food"] if told and card["found"] else "", "real": a["real"] if told else ["", "", ""]})  # fmt: skip
            cards.append(card)
        return {
            "ready": self.readiness(), "level": srs.level(progress), "coins": state["coins"], "trips": state["trips"], "animals": cards,
            "powers": self.powers(state), "power_places": {p: PLACES[w]["name"] for p, w in POWERS.items() if w},
            "partner": state["partner"], "creatures": [{**c, "next": EVOLVE.get(c["stage"] + 1)} for c in state["creatures"]],
            "zoo": {**state["zoo"], "price": state["price"], "days": state["days"], "day": state["day"]},
            "places": self._passport(state, progress), "expedition": self._trip_view(state),
        }  # fmt: skip

    def _passport(self, state: dict, progress: dict[str, dict]) -> dict:
        """The places explored so far, and for each the facts that have been used rightly there. Only counts what can turn up."""
        facts, _ = self.approved()
        open_places = {p for p in PLACES if sum(FACTS[f]["place"] == p for f in facts) >= 2} | set(state["visited"])
        seen = []
        for p in state["visited"]:
            mine = [f for f in FACTS if f in facts and FACTS[f]["place"] == p]
            known = [FACTS[f]["fact"] for f in mine if (progress.get(f) or srs.new())["right"]]
            seen.append({**{k: PLACES[p][k] for k in ("id", "name", "city", "art")}, "facts": known, "of": len(mine)})
        return {"seen": seen, "of": len(open_places)}

    def _train(self, state: dict, trip: dict) -> dict | None:
        """The partner who came along gains experience, and evolves when it has enough: one stage at most each expedition."""
        partner = next((c for c in state["creatures"] if c["id"] == state["partner"]), None)
        if not partner:
            return None
        knew = sum(result == "right" for result in trip["answers"].values())
        base = XP_GRAND if trip.get("grand") else XP_TRIP
        partner["xp"] += base + XP_CLUE * knew
        evolved = partner["xp"] >= EVOLVE.get(partner["stage"] + 1, float("inf"))
        partner["stage"] += evolved
        return {"id": partner["id"], "xp": base + XP_CLUE * knew, "base": base, "knew": knew, "evolved": evolved}

    # Expeditions

    def _trip(self, state: dict) -> dict:
        trip = state["expedition"]
        if not trip or not trip["started"] or trip["won"]:
            raise NotNow("Start an expedition first.")
        return trip

    def start(self) -> dict:
        def change(state):
            if state["expedition"] and not state["expedition"]["won"]:
                state["expedition"]["started"] = True
                return
            if not self.readiness()["ready"]:
                raise NotNow("A grown-up needs to check some facts first.")
            facts, animals = self.approved()
            progress = self.store.progress()
            trip = expedition.build(facts, animals, progress, state["found"], state["last"], state["trips"], self.today(), self.rng)
            for stop in trip["stops"]:
                for look in stop["looks"]:
                    if look["kind"] == "fact":
                        record = progress.get(look["fact"]) or srs.new()
                        self.store.set_progress(look["fact"], {**record, "asked": record["asked"] + 1})
            state["expedition"] = trip

        return self._act(change)

    def look(self, n: int) -> dict:
        def change(state):
            trip = self._trip(state)
            stop = trip["stops"][trip["stop"]]
            if not 0 <= n < len(stop["looks"]) or n in stop["seen"]:
                raise NotNow("You have already looked there.")
            if trip["free_looks"]:
                trip["free_looks"] -= 1
            elif trip["hours"] < expedition.LOOK and trip["stop"] < len(trip["stops"]) - 1:
                raise NotNow("It is too dark to look around now.")
            else:
                trip["hours"] = max(0, trip["hours"] - expedition.LOOK)
            stop["seen"].append(n)
            trip["order"].append([trip["stop"], n])

        return self._act(change)

    def _seen_facts(self, trip: dict) -> list[str]:
        stop = trip["stops"][trip["stop"]]
        return [stop["looks"][n]["fact"] for n in stop["seen"] if stop["looks"][n]["kind"] == "fact"]

    def help(self, fact: str) -> dict:
        def change(state):
            trip = self._trip(state)
            if fact not in self._seen_facts(trip):
                raise NotNow("You don't have that clue yet.")
            if fact not in trip["helped"]:
                trip["helped"].append(fact)

        return self._act(change)

    def fly(self, place: str, proof: str) -> dict:
        def change(state):
            trip = self._trip(state)
            stop = trip["stops"][trip["stop"]]
            if place not in stop["pins"] or place == stop["place"]:
                raise NotNow("Pick a place on the map.")
            if proof != "hunch" and proof not in self._seen_facts(trip):
                raise NotNow("Pick the clue that proves it.")
            hours = expedition.FAST_FLIGHT if trip["fast_flight"] else expedition.FLIGHT
            trip.update(hours=max(0, trip["hours"] - hours), fast_flight=False, miss=None)
            right = place == trip["stops"][trip["stop"] + 1]["place"]
            if proof != "hunch" and proof not in trip["answers"]:  # only the first try with a clue shows what was known
                result = "wrong" if not right else "helped" if proof in trip["helped"] else "right"
                self._answer(state, proof, result, place)
                trip["answers"][proof] = result
            if right:
                trip["trips"].append({"place": place, "proof": proof})
                trip["stop"] += 1
            else:
                trip["miss"] = {"place": place, "proof": proof, "hours": hours}

        return self._act(change)

    def _answer(self, state: dict, fact: str, result: str, chose: str) -> None:
        record = self.store.progress().get(fact) or srs.new()
        clue = FACTS[fact]["clues"][(record["asked"] - 1) % len(FACTS[fact]["clues"])]
        self.store.set_progress(fact, srs.answer(record, result, self.today(), scouting=state["trips"] < expedition.SCOUTING))
        self.store.add_answer(fact, self.today().isoformat(), result, chose, clue)

    def cross(self, animal: str) -> dict:
        def change(state):
            trip = self._trip(state)
            if animal not in trip["suspects"]:
                raise NotNow("They are not a suspect.")
            trip["crossed"] = [a for a in trip["crossed"] if a != animal] if animal in trip["crossed"] else [*trip["crossed"], animal]

        return self._act(change)

    def ability(self) -> dict:
        def change(state):
            trip = self._trip(state)
            partner = next((c for c in state["creatures"] if c["id"] == state["partner"]), None)
            if not partner or trip["ability_used"] >= partner["stage"]:
                raise NotNow("Your partner is resting.")
            helps = HELPS[partner["power"]]
            if helps == "fly" and trip["fast_flight"]:
                raise NotNow("Your next flight is already a fast one.")
            trip["ability_used"] += 1
            if helps == "time":
                trip["hours"] += 2
            elif helps == "look":
                trip["free_looks"] += 2
            else:
                trip["fast_flight"] = True

        return self._act(change)

    def accuse(self, animal: str) -> dict:
        def change(state):
            trip = self._trip(state)
            if trip["stop"] < len(trip["stops"]) - 1:
                raise NotNow("You can name the thief once you catch up with them.")
            if animal not in trip["suspects"]:
                raise NotNow("They are not a suspect.")
            if animal != trip["culprit"]:
                trip["hours"] = max(0, trip["hours"] - expedition.WRONG_NAME)
                trip["crossed"] = [*{*trip["crossed"], animal}]
                trip["message"] = f"{ANIMALS[animal]['name']} was at the bakery all day and has photos to prove it. Check your clues and try again."
                return
            is_new = animal not in state["found"]
            powers = self.powers(state)
            bonus = trip["hours"] * 2
            if is_new:
                state["found"].append(animal)
            state["visited"] = [*dict.fromkeys([*state["visited"], *(s["place"] for s in trip["stops"])])]
            find = FIND_GRAND if trip.get("grand") else FIND
            state["coins"] += find + bonus
            state["days"] += DAYS_PER_TRIP
            state["trips"] += 1
            state["last"] = [s["place"] for s in trip["stops"][1:]]
            grew = self._train(state, trip)
            trip["won"] = {"is_new": is_new, "coins": find + bonus, "find": find, "bonus": bonus, "days": DAYS_PER_TRIP, "grew": grew,
                           "powers": [p for p in self.powers(state) if p not in powers], "facts": self._used(trip)}  # fmt: skip

        return self._act(change)

    def _used(self, trip: dict) -> list[dict]:
        progress, out = self.store.progress(), []
        for fact, result in trip["answers"].items():
            due = progress[fact]["due"]
            days = (date.fromisoformat(due) - self.today()).days if due else None
            out.append({"fact": FACTS[fact]["fact"], "result": result, "days": days})
        return out

    def _trip_view(self, state: dict) -> dict | None:
        trip = state["expedition"]
        if not trip:
            return None
        here = trip["stops"][trip["stop"]]
        place = PLACES[here["place"]]
        end = trip["stop"] == len(trip["stops"]) - 1
        looks = [{"place": place["spots"][n]["place"], "who": place["spots"][n]["who"], "seen": n in here["seen"]} for n in range(len(here["looks"]))]
        notes, evidence = [], []
        for s, n in reversed(trip["order"]):
            stop = trip["stops"][s]
            look = stop["looks"][n]
            notes.append({"who": PLACES[stop["place"]]["spots"][n]["who"], "text": look["text"], "stop": s})
            if look["kind"] == "thief":
                a = ANIMALS[trip["culprit"]]
                evidence.insert(0, f"it comes from {a['home']}" if look["trait"] == "home" else a["clues"][look["trait"]][0])
        facts = self._seen_facts(trip)
        partner = next((c for c in state["creatures"] if c["id"] == state["partner"]), None)
        view = {
            "number": trip["number"], "treasure": trip["treasure"], "started": trip["started"], "hours": trip["hours"], "stop": trip["stop"],
            "stops": len(trip["stops"]), "end": end, "place": {k: place[k] for k in ("id", "name", "city", "art")}, "looks": looks, "notes": notes,
            "evidence": evidence, "free_looks": trip["free_looks"], "fast_flight": trip["fast_flight"], "helps_left": max(0, partner["stage"] - trip["ability_used"]) if partner else 0, "grand": trip.get("grand", False),
            "message": trip["message"], "crossed": trip["crossed"], "won": None, "miss": None,
            "pins": [{k: PLACES[p][k] for k in ("id", "name", "x", "y", "lx", "ly")} for p in here["pins"]],
            "proofs": [{"id": f, "short": FACTS[f]["short"], "help": FACTS[f]["help"] if f in trip["helped"] else None} for f in facts],
            "suspects": [{k: ANIMALS[a][k] for k in ("id", "name", "kind", "cover", "food", "home", "known")} for a in trip["suspects"]],
        }  # fmt: skip
        if trip["miss"]:
            miss = trip["miss"]
            why = "You had a hunch, and hunches miss sometimes. A clue in your notebook can point the way."
            view["miss"] = {"place": PLACES[miss["place"]]["name"], "hours": miss["hours"], "hunch": miss["proof"] == "hunch",
                            "why": why if miss["proof"] == "hunch" else FACTS[miss["proof"]]["wrong"]}  # fmt: skip
        if trip["won"]:
            view["won"] = {**trip["won"], "animal": trip["culprit"], "name": ANIMALS[trip["culprit"]]["name"]}
        return view

    # The creature lab

    def hatch(self, name: str, parts: dict, power: str, art: dict) -> dict:
        def change(state):
            _, animals = self.approved()
            clean = " ".join(name.split())
            if not clean:
                raise NotNow("Every creature needs a name.")
            if any(parts[s] not in state["found"] or parts[s] not in animals for s in SLOTS) or power not in self.powers(state):
                raise NotNow("You haven't found that part yet.")
            if state["coins"] < HATCH:
                raise NotNow("Finish an expedition to earn more coins.")
            if len(state["creatures"]) >= MAX_CREATURES:
                raise NotNow("The lab is full of creatures!")
            state["coins"] -= HATCH
            creature = {"id": state["next_creature"], "name": clean[:16], **{s: parts[s] for s in SLOTS}, "power": power,
                        "art": {s: a for s, a in art.items() if a}, "hatched": self.today().isoformat(), "stage": 1, "xp": 0}  # fmt: skip
            state["creatures"].append(creature)
            state["next_creature"] += 1
            state["partner"] = state["partner"] or creature["id"]
            return {"hatched": creature["id"]}

        return self._act(change)

    def choose_partner(self, creature: int) -> dict:
        def change(state):
            if not any(c["id"] == creature for c in state["creatures"]):
                raise NotNow("There is no such creature.")
            state["partner"] = creature

        return self._act(change)

    # The zoo

    def _residents(self, state: dict) -> dict[str, dict]:
        return {**{a: ANIMALS[a] for a in state["found"]}, **{f"m{c['id']}": ANIMALS[c["body"]] for c in state["creatures"]}}

    def lay_out(self, layout: dict, price: int) -> dict:
        def change(state):
            try:
                zoo.check(layout, self._residents(state))
            except zoo.NotAllowed as e:
                raise NotNow(str(e)) from e
            cost = zoo.value(layout) - zoo.value(state["zoo"])
            if cost > state["coins"]:
                raise NotNow(f"That costs {cost} coins and you have {state['coins']}.")
            state.update(coins=state["coins"] - cost, zoo=layout, price=price)

        return self._act(change)

    def open_zoo(self) -> dict:
        def change(state):
            if state["days"] < 1:
                raise NotNow("Finish an expedition to open again.")
            names = {a: f"the {ANIMALS[a]['kind'][0].lower()}{ANIMALS[a]['kind'][1:]}" for a in state["found"]}
            names = {a: re.sub(r"\b(american|atlantic|japanese|african|bengal|bactrian|galápagos|komodo|north)\b", lambda m: m[0].title(), n) for a, n in names.items()}
            names |= {f"m{c['id']}": c["name"] for c in state["creatures"]}
            report = zoo.open_day(state["zoo"], state["price"], names, {f"m{c['id']}": c["stage"] for c in state["creatures"]})
            state["days"] -= 1
            state["coins"] += report["earned"]
            report["day"] = state["day"]
            state["day"] += 1
            return {"report": report}

        return self._act(change)

    # The grown-up's page

    def overview(self) -> dict:
        reviews, progress, state = self.store.reviews(), self.store.progress(), self.store.game() or fresh()
        history: dict[str, list] = {}
        for a in self.store.answers():
            history.setdefault(a["fact"], []).append({**a, "chose": PLACES[a["chose"]]["name"]})

        def status(ref):
            r = reviews.get(ref)
            if not r:
                return "proposed"
            return r["status"] if r["fingerprint"] == fingerprint(ref) else "changed"

        facts = []
        for f in FACTS.values():
            p = progress.get(f["id"]) or srs.new()
            label = srs.label(p)
            facts.append({**f, "ref": f["id"], "place": PLACES[f["place"]]["name"], "also": [PLACES[a]["name"] for a in PLACES if a in also_true(f["id"])],
                          "status": status(f["id"]), "state": label, "due": p["due"], "right": p["right"], "misses": p["wrong"], "helped": p["helped"],
                          "history": history.get(f["id"], [])[-20:], "tip": TIPS[f["topic"]] if label == "Stuck" else None,
                          "old": date.fromisoformat(f["recheck"]) <= self.today() if f.get("recheck") else False})  # fmt: skip
        animals = [{**a, "ref": f"animal:{a['id']}", "status": status(f"animal:{a['id']}"), "found": a["id"] in state["found"],
                    "starter": a["id"] in STARTERS} for a in ANIMALS.values()]  # fmt: skip
        return {"facts": facts, "animals": animals, "ready": self.readiness(), "level": srs.level(progress), "trips": state["trips"],
                "today": self.today().isoformat()}  # fmt: skip
