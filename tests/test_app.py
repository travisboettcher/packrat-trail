import json

import pytest
from conftest import play, trail
from fastapi.testclient import TestClient

from trail import srs
from trail.content import ANIMALS, FACTS, PLACES
from trail.game import Game, NotNow
from trail.main import create_app
from trail.store import Store

PARENT = {"X-authentik-username": "someone"}


def start_trip(client):
    client.post("/api/expedition/start")  # the briefing
    return client.post("/api/expedition/start").json()


def test_nothing_reaches_the_player_until_a_grown_up_approves_it(store, game):
    client = TestClient(create_app(store, game))
    assert client.get("/api/game").json()["ready"]["ready"] is False
    refused = client.post("/api/expedition/start")
    assert refused.status_code == 409 and "grown-up" in refused.json()["detail"]
    game.review("japan-fuji", "approved")
    assert game.approved() == ({"japan-fuji"}, set())
    assert "seeds" not in client.get("/api/game").text


def test_an_edited_fact_needs_a_new_review(approved, monkeypatch):
    monkeypatch.setitem(FACTS["japan-fuji"], "fact", "Something else.")
    assert "japan-fuji" not in approved.approved()[0]
    assert next(f for f in approved.overview()["facts"] if f["id"] == "japan-fuji")["status"] == "changed"


def test_only_approved_facts_and_animals_are_used(approved):
    approved.review("japan-fuji", "out")
    approved.review("animal:beaver", "out")
    for _ in range(12):
        approved.start()
        t = trail(approved)
        assert "japan-fuji" not in json.dumps(t) and "beaver" not in t["suspects"]
        play(approved)


def test_the_page_never_gets_the_answers(client, approved):
    view = start_trip(client)
    t = trail(approved)
    trip = view["expedition"]
    assert "culprit" not in trip and "stops" in trip and isinstance(trip["stops"], int)
    text = json.dumps(trip)
    assert not any(json.dumps(look["text"])[1:-1] in text for s in t["stops"] for look in s["looks"])
    assert trip["proofs"] == [] and all(set(look) == {"place", "who", "seen"} for look in trip["looks"])


def test_a_whole_expedition(client, approved):
    start_trip(client)
    t = trail(approved)
    first = t["stops"][0]
    fact = next(i for i, look in enumerate(first["looks"]) if look["kind"] == "fact")
    view = client.post("/api/expedition/look", json={"look": fact}).json()["expedition"]
    assert view["hours"] == 11 and view["notes"][0]["text"] == first["looks"][fact]["text"]
    assert client.post("/api/expedition/look", json={"look": fact}).status_code == 409
    proof = view["proofs"][0]["id"]
    answer = t["stops"][1]["place"]
    wrong = next(p for p in first["pins"] if p not in (answer, first["place"]))
    view = client.post("/api/expedition/fly", json={"place": wrong, "proof": proof}).json()["expedition"]
    assert view["stop"] == 0 and view["hours"] == 8 and view["miss"]["why"] == FACTS[proof]["wrong"]
    view = client.post("/api/expedition/fly", json={"place": answer, "proof": proof}).json()["expedition"]
    assert view["stop"] == 1 and view["miss"] is None
    assert approved.store.progress()[proof]["wrong"] == 1 and approved.store.progress()[proof]["right"] == 0
    assert client.post("/api/expedition/accuse", json={"animal": t["culprit"]}).status_code == 409
    view = client.post("/api/expedition/fly", json={"place": t["stops"][2]["place"], "proof": "hunch"}).json()["expedition"]
    assert view["end"] and set(approved.store.progress()[proof]) and len(trail(approved)["answers"]) == 1
    innocent = next(a for a in t["suspects"] if a != t["culprit"])
    view = client.post("/api/expedition/accuse", json={"animal": innocent}).json()["expedition"]
    assert innocent in view["crossed"] and view["hours"] == 1 and "bakery" in view["message"]
    game = client.post("/api/expedition/accuse", json={"animal": t["culprit"]}).json()
    won = game["expedition"]["won"]
    assert won["coins"] == 32 and won["is_new"] and won["animal"] == t["culprit"] and game["coins"] == 92 and game["zoo"]["days"] == 4
    assert [f["result"] for f in won["facts"]] == ["wrong"] and won["facts"][0]["days"] == 1
    assert next(a for a in game["animals"] if a["id"] == t["culprit"])["found"]
    assert client.post("/api/expedition/look", json={"look": 0}).status_code == 409


def test_field_notes_are_allowed_but_do_not_count_as_knowing(approved):
    play(approved, helped=lambda f: True)
    records = [p for p in approved.store.progress().values() if srs.seen(p)]
    assert records and all(p["helped"] == 1 and p["right"] == 0 and p["stage"] == 0 for p in records)


def test_he_cannot_pin_a_clue_he_has_not_found(approved):
    approved.start()
    approved.start()
    t = trail(approved)
    fact = next(look["fact"] for look in t["stops"][0]["looks"] if look["kind"] == "fact")
    with pytest.raises(NotNow):
        approved.fly(t["stops"][1]["place"], fact)
    with pytest.raises(NotNow):
        approved.help(fact)


def test_months_of_play_bring_every_fact_back_and_find_every_animal(approved, calendar):
    for _ in range(240):
        play(approved)
        calendar.skip(1)
    progress = approved.store.progress()
    seen = {f for f, p in progress.items() if srs.seen(p)}
    assert len(seen) >= len(FACTS) - 3
    assert set(approved.store.game()["found"]) == set(ANIMALS)
    assert approved.look_in()["level"] >= 8


def test_taking_out_a_fact_drops_the_trail_that_uses_it(approved):
    approved.start()
    used = next(look["fact"] for look in trail(approved)["stops"][0]["looks"] if look["kind"] == "fact")
    approved.review("animal:redpanda", "approved")
    assert trail(approved)
    approved.review(used, "out")
    assert trail(approved) is None


def hatch(client, **changes):
    return client.post("/api/creatures", json={"name": " Frost  Fang ", "head": "penguin", "body": "redpanda", "tail": "lemur", "power": "frost", "art": {}} | changes)


def test_hatching_a_creature(client):
    view = hatch(client, art={"tail": {"3,4": "#aabbcc"}}).json()
    c = view["creatures"][0]
    assert c["name"] == "Frost Fang" and c["stage"] == 1 and c["art"] == {"tail": {"3,4": "#aabbcc"}}
    assert view["coins"] == 45 and view["partner"] == c["id"] == view["hatched"]
    assert hatch(client, head="platypus").status_code == 409
    assert hatch(client, power="river").status_code == 409
    assert hatch(client, name="  ").status_code == 409
    assert hatch(client, head="dragon").status_code == 422
    assert hatch(client, art={"tail": {"44,0": "#aabbcc"}}).status_code == 422
    assert hatch(client, art={"tail": {"1,1": "url(x)"}}).status_code == 422
    for _ in range(3):
        hatch(client)
    assert hatch(client).status_code == 409


def test_the_partner_gains_experience_and_evolves(client, approved):
    hatch(client)
    hatch(client, name="Stay Home")
    first = play(approved)["expedition"]["won"]["grew"]
    assert first == {"id": 1, "xp": 20, "base": 10, "knew": 2, "evolved": False}  # ten for the trip and five for each clue known
    second = play(approved)
    assert second["expedition"]["won"]["grew"]["evolved"] is True
    partner, other = second["creatures"]
    assert (partner["stage"], partner["xp"], partner["next"]) == (2, 40, 120)
    assert (other["stage"], other["xp"], other["next"]) == (1, 0, 40)
    for _ in range(4):
        view = play(approved)
    assert (view["creatures"][0]["stage"], view["creatures"][0]["next"]) == (3, 300)
    for _ in range(8):
        view = play(approved)
    assert (view["creatures"][0]["stage"], view["creatures"][0]["next"]) == (4, None)
    assert play(approved)["expedition"]["won"]["grew"]["evolved"] is False


def test_a_grand_expedition_pays_more(client, approved):
    hatch(client)
    for _ in range(7):
        won = play(approved)["expedition"]["won"]
        assert won["find"] == 30 and won["grew"]["base"] == 10
    won = play(approved)["expedition"]["won"]
    assert won["find"] == 60 and won["coins"] == 60 + won["bonus"] and won["grew"]["base"] == 20


def test_a_partner_helps_once_for_each_stage(client, approved):
    hatch(client, power="frost")
    start_trip(client)
    with approved.store.change():
        state = approved.store.game()
        state["creatures"][0]["stage"] = 3
        state["expedition"]["ability_used"] = True  # saved before there was a count
        approved.store.save_game(state)
    assert client.get("/api/game").json()["expedition"]["helps_left"] == 2
    client.post("/api/expedition/ability")
    assert client.post("/api/expedition/ability").json()["expedition"]["helps_left"] == 0
    assert client.post("/api/expedition/ability").status_code == 409


def test_the_passport_shows_only_what_was_used_rightly(approved):
    assert approved.look_in()["places"] == {"seen": [], "of": len(PLACES)}
    view = play(approved)
    shown = [f for p in view["places"]["seen"] for f in p["facts"]]
    assert len(view["places"]["seen"]) == 3 and sorted(shown) == sorted(f["fact"] for f in view["expedition"]["won"]["facts"])


def test_animals_nobody_has_checked_stay_out_of_sight(approved):
    approved.review("animal:kiwi", "out")
    assert "kiwi" not in [a["id"] for a in approved.look_in()["animals"]]


def test_clues_he_missed_or_looked_up_give_no_extra_experience(client, approved):
    hatch(client)
    assert play(approved, knows=lambda f: False)["creatures"][0]["xp"] == 10
    assert play(approved, helped=lambda f: True)["creatures"][0]["xp"] == 20


def test_no_partner_no_experience(approved):
    assert play(approved)["expedition"]["won"]["grew"] is None


def test_a_game_saved_before_experience_carries_over(client, approved):
    """The partner starts with some for the expeditions they already shared, and evolves on the next one."""
    hatch(client)
    hatch(client, name="Stay Home")
    for _ in range(3):
        play(approved)
    state = approved.store.game()
    for c in state["creatures"]:
        del c["xp"]
        c["stage"] = 1
    del state["expedition"]["won"]["grew"]
    state["expedition"]["won"]["evolved"] = []
    with approved.store.change():
        approved.store.save_game(state)
    assert [c["xp"] for c in client.get("/api/game").json()["creatures"]] == [60, 0]
    assert play(approved)["creatures"][0]["stage"] == 2


@pytest.mark.parametrize(("power", "check"), [
    ("frost", lambda t: t["hours"] == 14), ("storm", lambda t: t["free_looks"] == 2), ("leaf", lambda t: t["fast_flight"]),
])  # fmt: skip
def test_a_partner_helps_once(client, approved, power, check):
    hatch(client, power=power)
    start_trip(client)
    assert check(client.post("/api/expedition/ability").json()["expedition"])
    assert client.post("/api/expedition/ability").status_code == 409
    t = trail(approved)
    client.post("/api/expedition/look", json={"look": 0})
    client.post("/api/expedition/fly", json={"place": t["stops"][1]["place"], "proof": "hunch"})
    assert trail(approved)["hours"] == {"frost": 10, "storm": 9, "leaf": 10}[power]


def plan(client, **changes):
    zoo = client.get("/api/game").json()["zoo"]
    return {k: zoo[k] for k in ("pens", "builds", "path", "price")} | changes


def test_building_costs_coins_and_removing_gives_them_back(client):
    layout = plan(client)
    ice = {"x": 11, "y": 5, "w": 4, "h": 2, "t": "ice", "who": "penguin"}
    view = client.post("/api/zoo/layout", json={**layout, "pens": [*layout["pens"], ice], "price": 3}).json()
    assert view["coins"] == 44 and view["zoo"]["price"] == 3
    assert client.post("/api/zoo/layout", json=layout).json()["coins"] == 60
    big = {"x": 10, "y": 4, "w": 9, "h": 5, "t": "ice", "who": None}
    refused = client.post("/api/zoo/layout", json={**layout, "pens": [*layout["pens"], big]})
    assert refused.status_code == 409 and "90 coins" in refused.json()["detail"]
    assert client.post("/api/zoo/layout", json={**layout, "pens": [{**ice, "who": "beaver", "t": "lake"}]}).status_code == 409


def test_the_zoo_opens_only_on_days_he_has_earned(client):
    first = client.post("/api/zoo/open").json()
    assert first["report"]["day"] == 1 and first["zoo"]["days"] == 1
    assert first["coins"] == 60 + first["report"]["earned"]
    client.post("/api/zoo/open")
    assert client.post("/api/zoo/open").status_code == 409


def test_the_grown_up_pages_need_the_sign_in(client):
    for path in ("/parent", "/parent.html", "/parent.js", "/api/parent/overview"):
        assert client.get(path).status_code == 403, path
    assert client.get("/api/%70arent/overview", headers=PARENT).status_code == 403
    assert client.post("/api/parent/review", json={"ref": "japan-fuji", "status": "out"}).status_code == 403
    assert client.get("/parent", headers=PARENT).status_code == 200
    overview = client.get("/api/parent/overview", headers=PARENT).json()
    assert len(overview["facts"]) == len(FACTS) and overview["ready"]["ready"]


def test_the_grown_up_sees_what_he_missed(client, approved):
    play(approved, knows=lambda f: False)
    fact = next(f for f in client.get("/api/parent/overview", headers=PARENT).json()["facts"] if f["misses"])
    assert fact["state"] == "Growing" and fact["history"][0]["result"] == "wrong" and fact["history"][0]["chose"] != fact["place"]
    assert fact["history"][0]["clue"] == fact["clues"][0]


def test_starting_over_keeps_the_reviews_and_a_copy(client, approved, tmp_path):
    play(approved)
    assert client.post("/api/parent/start-over", json={}, headers=PARENT).status_code == 422
    done = client.post("/api/parent/start-over", json={"sure": True}, headers=PARENT).json()
    assert (tmp_path / done["copy"]).exists() and done["trips"] == 0 and done["ready"]["ready"]
    assert client.get("/api/game").json()["coins"] == 60


def test_other_sites_cannot_change_anything_and_the_page_loads_nothing_from_outside(client):
    assert client.post("/api/zoo/open", headers={"Sec-Fetch-Site": "cross-site"}).status_code == 403
    page = client.get("/")
    assert page.status_code == 200 and page.headers["content-security-policy"] == "default-src 'self'; img-src 'self' data:"
    assert client.post("/api/creatures", content=b"x" * 500_000).status_code == 413
    assert client.get("/healthz").json() == {"ok": True}


def test_his_game_survives_a_restart(store, approved, tmp_path, calendar):
    play(approved)
    again = Game(Store(tmp_path), calendar)
    assert again.look_in() == approved.look_in()
