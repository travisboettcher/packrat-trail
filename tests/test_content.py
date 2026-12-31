import re
from datetime import date
from pathlib import Path

from trail.content import ANIMALS, FACTS, HELPS, PLACES, POWERS, STARTERS, TREASURES, item
from trail.zoo import HABITATS

STATIC = Path(__file__).parent.parent / "static"


def test_every_fact_can_be_checked_and_asked_three_ways():
    for f in FACTS.values():
        assert len(set(f["clues"])) >= 3, f["id"]
        assert f["source"]["url"].startswith("https://") and f["source"]["quote"] and date.fromisoformat(f["source"]["checked"])
        assert f["place"] in PLACES and set(f["also"]) <= set(PLACES) - {f["place"]}, f["id"]
        assert all(f[k] for k in ("fact", "short", "help", "wrong", "topic", "std"))


def test_no_clue_names_the_place_it_points_to():
    people = {"wisconsin": ["Wisconsin"], "china": ["China", "Chinese"], "peru": ["Peru"], "kenya": ["Kenya"], "japan": ["Japan"]}
    for f in FACTS.values():
        for text in [*f["clues"], f["short"], f["help"], f["wrong"]]:
            for name in people.get(f["place"], [PLACES[f["place"]]["name"]]):
                assert not re.search(rf"\b{name}", text), (f["id"], text)


def test_each_place_has_enough_facts_and_spots():
    for p in PLACES.values():
        assert sum(f["place"] == p["id"] for f in FACTS.values()) >= 3, p["id"]
        assert len(p["spots"]) == 3 and 0 < p["x"] < 100 and 0 < p["y"] < 100
        assert (STATIC / "scenes" / f"{p['id']}.svg").exists() and set(p.get("fits", [])) <= set(FACTS)


def test_animals_have_a_source_a_home_and_different_best_clues():
    for a in ANIMALS.values():
        assert a["sources"] and a["quotes"] and len(a["moves"]) == len(a["real"]) == 3
        assert a["habitat"] in HABITATS and set(a["clues"]) == {"cover", "food", "known"}
        assert item(f"animal:{a['id']}") is a
    drawn = (STATIC / "parts.js").read_text()
    colors = (STATIC / "creatures.js").read_text()
    for a in ANIMALS:
        assert all(f"'{slot}-{a}'" in drawn for slot in ("head", "body", "tail")) and colors.count(f" {a}: ") == 3, a
    assert len({a["clues"]["known"][0] for a in ANIMALS.values()}) == len(ANIMALS)
    assert set(STARTERS) <= set(ANIMALS)


def test_powers_come_from_real_places():
    assert set(POWERS) == set(HELPS) and {p for p in POWERS.values() if p} <= set(PLACES)
    assert len(set(TREASURES)) == len(TREASURES)
