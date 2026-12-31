import re
from datetime import date

from trail.content import ANIMALS, FACTS, HELPS, PLACES, POWERS, STARTERS, TREASURES, home_fact, item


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


def test_animals_have_a_source_a_home_and_different_best_clues():
    for a in ANIMALS.values():
        assert a["sources"] and a["quotes"] and len(a["moves"]) == len(a["real"]) == 3
        assert FACTS[home_fact(a["id"])]
        assert item(f"animal:{a['id']}") is a
    assert len({a["clues"]["known"][0] for a in ANIMALS.values()}) == len(ANIMALS)
    assert set(STARTERS) <= set(ANIMALS)


def test_powers_come_from_real_places():
    assert set(POWERS) == set(HELPS) and {p for p in POWERS.values() if p} <= set(PLACES)
    assert len(set(TREASURES)) == len(TREASURES)
