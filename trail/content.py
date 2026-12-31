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
POWERS = {"frost": None, "storm": None, "leaf": None, "river": "brazil", "sand": "egypt", "ember": "iceland"}
# What a partner's power does, once each expedition. None of them gives an answer away.
HELPS = {"frost": "time", "sand": "time", "storm": "look", "ember": "look", "leaf": "fly", "river": "fly"}
TREASURES = ["Golden Compass", "First Map", "Silver Spyglass", "Station Bell", "Great Globe", "Captain's Hat", "Ruby Key", "Old Logbook"]


def item(ref: str) -> dict | None:
    """A thing a grown-up reviews: a fact by its id, or an animal's card as "animal:<id>"."""
    return ANIMALS.get(ref.removeprefix("animal:")) if ref.startswith("animal:") else FACTS.get(ref)


def fingerprint(ref: str) -> str:
    """Changes when the wording or source does, so an edited fact has to be reviewed again."""
    return hashlib.sha256(json.dumps(item(ref), sort_keys=True).encode()).hexdigest()[:16]


def home_fact(animal: str) -> str | None:
    return next((f["id"] for f in FACTS.values() if f.get("animal") == animal), None)
