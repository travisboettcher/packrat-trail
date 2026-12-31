import random
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient

from trail.content import ANIMALS, FACTS
from trail.game import Game
from trail.main import create_app
from trail.store import Store


class Calendar:
    def __init__(self):
        self.day = date(2027, 1, 4)

    def __call__(self):
        return self.day

    def skip(self, days):
        self.day += timedelta(days=days)


@pytest.fixture
def calendar():
    return Calendar()


@pytest.fixture
def store(tmp_path):
    return Store(tmp_path)


@pytest.fixture
def game(store, calendar):
    return Game(store, calendar, random.Random(7))


@pytest.fixture
def approved(game):
    for ref in [*FACTS, *(f"animal:{a}" for a in ANIMALS)]:
        game.review(ref, "approved")
    return game


@pytest.fixture
def client(store, approved):
    return TestClient(create_app(store, approved))


def trail(game):
    """The expedition as the server knows it, answers and all."""
    return game.store.game()["expedition"]


def play(game, knows=lambda fact: True, helped=lambda fact: False):
    """One whole expedition. With an unknown clue it flies to a wrong place first, then finds the way."""
    game.start()  # the briefing
    game.start()
    while (t := trail(game))["stop"] < len(t["stops"]) - 1:
        stop = t["stops"][t["stop"]]
        n, fact = next((n, look["fact"]) for n, look in enumerate(stop["looks"]) if look["kind"] == "fact")
        game.look(n)
        if helped(fact):
            game.help(fact)
        answer = t["stops"][t["stop"] + 1]["place"]
        if not knows(fact):
            game.fly(next(p for p in stop["pins"] if p not in (answer, stop["place"])), fact)
        game.fly(answer, fact)
    return game.accuse(trail(game)["culprit"])
