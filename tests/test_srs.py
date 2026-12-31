from datetime import date, timedelta

import pytest

from trail import srs

DAY = date(2027, 1, 4)


def after(*steps, p=None, day=DAY):
    """Answers in order, each on the day the fact came due."""
    p = p or srs.new()
    for s in steps:
        day = date.fromisoformat(p["due"]) if p["due"] else day
        p = srs.answer(p, s, day)
    return p, day


def test_the_gaps_grow_until_it_is_known_for_good():
    p, day, gaps = srs.new(), DAY, []
    while p["stage"] < srs.DONE:
        p = srs.answer(p, "right", day)
        if p["due"]:
            gaps.append((date.fromisoformat(p["due"]) - day).days)
            day = date.fromisoformat(p["due"])
    assert gaps == [1, 3, 7, 14, 30, 90]
    assert p["due"] is None and srs.label(p) == "Known"


def test_something_he_knew_already_skips_ahead_while_scouting():
    p = srs.answer(srs.new(), "right", DAY, scouting=True)
    assert p["stage"] == 4 and p["due"] == "2027-01-18"
    p, _ = after("wrong")
    assert srs.answer(p, "right", DAY + timedelta(days=1), scouting=True)["stage"] == 1


def test_looking_it_up_keeps_the_stage_and_brings_it_back_tomorrow():
    p, day = after("right", "right", "helped")
    assert p["stage"] == 2 and p["due"] == (day + timedelta(days=1)).isoformat()


@pytest.mark.parametrize(("rights", "stage"), [(1, 0), (2, 1), (3, 2), (4, 2), (5, 3)])
def test_a_miss_drops_one_stage_or_two_from_the_two_week_gap_up(rights, stage):
    p, _ = after(*["right"] * rights)
    assert srs.answer(p, "wrong", DAY)["stage"] == stage


def test_practice_before_it_is_due_does_not_move_it_up():
    p, _ = after("right", "right")
    early = srs.answer(p, "right", date.fromisoformat(p["due"]) - timedelta(days=1))
    assert early["stage"] == 2 and early["due"] == p["due"] and early["right"] == 3 and early["last_right"] == "2027-01-07"


def test_three_misses_is_stuck_until_two_right_in_a_row():
    p, day = after("wrong", "right", "wrong")
    assert srs.label(p) == "Growing"
    p, day = after("wrong", p=p)
    assert srs.label(p) == "Stuck"
    p, _ = after("right", p=p)
    assert srs.label(p) == "Stuck"
    p, _ = after("right", p=p)
    assert srs.label(p) == "Growing"


def test_a_fact_known_for_good_can_still_be_missed():
    p, _ = after(*["right"] * 7)
    assert srs.answer(p, "right", DAY)["stage"] == 7
    p = srs.answer(p, "wrong", DAY)
    assert p["stage"] == 5 and p["due"] == "2027-01-05"


def test_levels_come_from_facts_he_still_knew_after_a_week():
    known, _ = after(*["right"] * 4)
    assert srs.level({}) == 1
    assert srs.level({"a": known, "b": known}) == 1
    assert srs.level({"a": known, "b": known, "c": known}) == 2
