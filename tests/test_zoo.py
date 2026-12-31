import copy

import pytest

from trail import zoo
from trail.content import ANIMALS

NAMES = {"redpanda": "the red panda", "m1": "Zappy"}


@pytest.fixture
def start():
    return copy.deepcopy(zoo.START)


def test_the_first_zoo_is_allowed(start):
    zoo.check(start, ANIMALS)
    assert zoo.value(start) == 12 + 6 + 9


@pytest.mark.parametrize(("change", "says"), [
    (lambda z: z["builds"].append({"x": 5, "y": 3, "t": "food"}), "share"),
    (lambda z: z["builds"].append({"x": 19, "y": 0, "t": "food"}), "outside"),
    (lambda z: z["path"].append([16, 1]), "share"),
    (lambda z: z["path"].remove([9, 9]), "gate"),
    (lambda z: z["pens"].append({"x": 0, "y": 8, "w": 1, "h": 2, "t": "ice", "who": None}), "at least 2"),
    (lambda z: z["pens"].append({"x": 11, "y": 6, "w": 3, "h": 3, "t": "mountain", "who": "redpanda"}), "two places"),
    (lambda z: z["pens"][0].update(who="penguin"), "suit"),
    (lambda z: z["pens"][0].update(w=2, h=2), "suit"),
    (lambda z: z["pens"][0].update(who="m9"), "found"),
])  # fmt: skip
def test_it_refuses_what_the_game_would_not_let_him_build(start, change, says):
    change(start)
    with pytest.raises(zoo.NotAllowed, match=says):
        zoo.check(start, ANIMALS)


def test_families_only_see_what_a_path_reaches(start):
    day = zoo.open_day(start, 1, NAMES, {})
    assert day["families"] == 4 and day["tickets"] == 4 and day["feed"] == 2 and day["earned"] == 2
    assert all(w[0] == (9, 9) and w[-1] == (9, 9) for w in day["walkers"])
    start["path"] = [p for p in start["path"] if p not in ([5, 5], [6, 5], [7, 5])]
    day = zoo.open_day(start, 1, NAMES, {})
    assert day["families"] == 0 and day["earned"] == 0 and "no path goes there" in day["said"][0]


def test_buildings_and_price_change_the_day(start):
    start["builds"] += [{"x": 10, "y": 7, "t": "food"}, {"x": 7, "y": 7, "t": "wc"}, {"x": 7, "y": 4, "t": "shop"}]
    with pytest.raises(zoo.NotAllowed):
        zoo.check(start, ANIMALS)  # the shop is on the habitat
    start["builds"][-1].update(x=10, y=5)
    zoo.check(start, ANIMALS)
    cheap, dear = (zoo.open_day(start, p, NAMES, {}) for p in (1, 4))
    assert (cheap["families"], cheap["food"], cheap["toys"]) == (5, 3, 2)
    assert dear["families"] == 1
    assert "What a great day" in cheap["said"][-1]


def test_a_creature_he_made_is_the_star_and_draws_more_as_it_grows(start):
    start["pens"][0]["who"] = "m1"
    days = [zoo.open_day(start, 1, NAMES, {"m1": s}) for s in (1, 3)]
    assert "Zappy was the best part" in days[0]["said"][0]
    assert days[0]["families"] < days[1]["families"]
