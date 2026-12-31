import random
from datetime import date

from trail import expedition, srs
from trail.content import ANIMALS, FACTS, STARTERS, also_true

DAY = date(2027, 1, 4)


def build(seed=1, facts=FACTS, progress=None, number=0, last=(), found=STARTERS):
    return expedition.build(set(facts), set(ANIMALS), progress or {}, list(found), list(last), number, DAY, random.Random(seed))


def asked(trip):
    return [look["fact"] for stop in trip["stops"] for look in stop["looks"] if look["kind"] == "fact"]


def places(trip):
    return [s["place"] for s in trip["stops"]]


def test_every_trail_can_be_followed():
    for seed in range(300):
        t = build(seed, number=seed % 6)
        assert len(set(places(t))) == len(t["stops"]) == (3 if seed % 6 < 3 else 4)
        for here, there in zip(t["stops"], t["stops"][1:], strict=False):
            facts = [look["fact"] for look in here["looks"] if look["kind"] == "fact"]
            assert len(facts) == 2 and {FACTS[f]["place"] for f in facts} == {there["place"]}
            assert {here["place"], there["place"]} <= set(here["pins"]) and len(here["pins"]) == len(set(here["pins"])) == 7
            wrong = set(here["pins"]) - {here["place"], there["place"]}
            assert not any(wrong & also_true(f) for f in facts), "a wrong place would also fit the clue"
        assert [look["trait"] for look in t["stops"][-1]["looks"]] == ["known"]


def test_every_fourth_expedition_is_a_grand_one():
    assert [n for n in range(20) if expedition.is_grand(n)] == [7, 11, 15, 19]
    for seed in range(50):
        t = build(seed, number=7)
        assert len(t["stops"]) == 5 and t["grand"] and t["hours"] == 19
        thief = [[look["trait"] for look in s["looks"] if look["kind"] == "thief"] for s in t["stops"]]
        assert thief[0] and thief[-1] == ["known"] and sum(map(len, thief)) == 4


def test_every_second_expedition_goes_somewhere_new():
    due = srs.answer(srs.new(), "right", date(2027, 1, 1))
    progress = {f: due for f in FACTS if FACTS[f]["place"] not in ("norway", "greece")}
    for seed in range(20):
        assert len({"norway", "greece"} & set(places(build(seed, progress=progress, number=5))[1:])) == 1


def test_the_thief_is_someone_new_while_there_is_someone_new():
    for seed in range(40):
        t = build(seed)
        assert t["culprit"] not in STARTERS
        assert t["culprit"] in t["suspects"] and len(set(t["suspects"])) == 6
    assert build(found=list(ANIMALS))["culprit"] in ANIMALS


def test_what_is_due_comes_first():
    due = srs.answer(srs.new(), "right", date(2027, 1, 1))
    for seed in range(20):
        assert {"japan-fuji", "peru-llama"} <= set(asked(build(seed, progress={"japan-fuji": due, "peru-llama": due})))


def test_a_place_needs_two_facts():
    some = [f for f in FACTS if FACTS[f]["place"] in ("egypt", "japan", "kenya")] + ["peru-llama"]
    assert all("peru" not in places(build(seed, facts=some))[1:] for seed in range(20))


def test_after_scouting_at_most_one_stop_is_all_new():
    seen = srs.answer(srs.new(), "right", DAY)
    progress = {f: seen for f in FACTS if FACTS[f]["place"] in ("egypt", "japan", "kenya", "peru")}
    for seed in range(30):
        t = build(seed, progress=progress, number=5)
        new = [p for p in places(t)[1:] if not any(FACTS[f]["place"] == p and f in progress for f in asked(t))]
        assert len(new) <= 1


def test_it_does_not_go_straight_back_to_the_same_places():
    assert not {"egypt", "japan"} & set(places(build(3, last=["egypt", "japan"]))[1:])


def test_clues_come_back_in_new_words():
    due = {**srs.answer(srs.new(), "right", date(2027, 1, 1)), "asked": 1}
    t = build(progress={"japan-fuji": due})
    text = next(look["text"] for s in t["stops"] for look in s["looks"] if look.get("fact") == "japan-fuji")
    assert text == FACTS["japan-fuji"]["clues"][1]
