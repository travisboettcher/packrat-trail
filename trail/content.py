"""The facts, places and animals the game is made of. They are files in git; which of them the player may see is in the database."""

import hashlib
import json
from pathlib import Path

HERE = Path(__file__).parent
FACTS = {f["id"]: f for f in json.loads((HERE / "facts.json").read_text())}
PLACES = {p["id"]: p for p in json.loads((HERE / "places.json").read_text())}
ANIMALS = {a["id"]: a for a in json.loads((HERE / "animals.json").read_text())}

STARTERS = ["redpanda", "lemur", "penguin"]
# A power comes from an explored place. The three without one are there from the start.
POWERS = {"frost": None, "storm": None, "leaf": None, "river": "brazil", "sand": "egypt", "ember": "iceland", "aurora": "norway", "stone": "southafrica"}
# What a partner's power does, once each expedition for every stage it has reached. None of them gives an answer away.
HELPS = {"frost": "time", "sand": "time", "storm": "look", "ember": "look", "leaf": "fly", "river": "fly", "aurora": "look", "stone": "time"}
TREASURES = ["Golden Compass", "First Map", "Silver Spyglass", "Station Bell", "Great Globe", "Captain's Hat", "Ruby Key", "Old Logbook",
             "Crystal Hourglass", "Pirate Map", "Emerald Feather", "Moon Lantern", "Brass Telescope", "Star Chart", "Royal Stamp", "Jade Whistle"]


def item(ref: str) -> dict | None:
    """A thing a grown-up reviews: a fact by its id, or an animal's card as "animal:<id>"."""
    return ANIMALS.get(ref.removeprefix("animal:")) if ref.startswith("animal:") else FACTS.get(ref)


def fingerprint(ref: str) -> str:
    """Changes when the wording or source does, so an edited fact has to be reviewed again."""
    return hashlib.sha256(json.dumps(item(ref), sort_keys=True).encode()).hexdigest()[:16]


def also_true(fact: str) -> set[str]:
    """Other places where a fact's clues would be right too: `also` on the fact, or `fits` on a place that was added later."""
    return set(FACTS[fact]["also"]) | {p["id"] for p in PLACES.values() if fact in p.get("fits", [])}
