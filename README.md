# Packrat Trail

A geography and social studies game for about third grade. Something is stolen, an animal did it, and the player follows the clues from
place to place in the style of the Carmen Sandiego games. It is one small container that you host yourself, for one player.

- **Expeditions.** Each clue is a fact that is due for practice. To fly, the player picks a place on the map *and* the clue that proves
  it, so a lucky guess doesn't count as knowing.
- **Creature lab.** Every animal found gives a head, a body and a tail to mix, or the player draws their own in pixels. Powers come from
  explored places. The creature picked as partner gains experience on every expedition, with more for each clue known without help, and
  evolves at 40, 120 and 300 points. It can help once per expedition for every stage it has reached.
- **Grand expeditions.** From the eighth on, every fourth expedition is a longer trail that pays more.
- **Passport.** The field guide keeps every place explored, with the facts used rightly there.
- **Zoo.** Lay out habitats, paths and buildings on a map, set the ticket price and open the gates. Each finished expedition earns
  opening days.

Every fact has a source, a quote from that source and the date it was checked. **The player sees nothing a grown-up hasn't approved.**

## Run it

```yaml
services:
  packrat-trail:
    image: ghcr.io/travisboettcher/packrat-trail:latest
    ports: ["8000:8000"]
    volumes: ["packrat-trail-data:/data"]
    environment:
      TZ: America/Chicago  # facts come back by the day, so set your own time zone
    restart: unless-stopped
volumes:
  packrat-trail-data:
```

The game has no accounts: anyone who can reach it plays the same game, so keep it on your home network.

The grown-ups' pages, `/parent` and `/api/parent`, need a sign-in from the reverse proxy in front. The app refuses them unless the request
carries an `X-authentik-username` header, which [Authentik](https://goauthentik.io)'s forward auth sets. Any other proxy that sets that
header after a sign-in works too. **The proxy must remove the header from requests that didn't sign in**, and nothing else should be able
to reach the container directly. To try the game on your own computer without a proxy, set `PARENT_OPEN=1`, which turns that check off.

Then open `/parent` and check the facts. The game opens once the three starting animals, six animals in all, and five places with at least
two facts each are approved. The page lists the starting animals first, then the other animals, then facts place by place. Each shows its
source, the sentence that supports it, and every way the game words it.

"Start the game over" at the bottom of that page clears the game and keeps the approvals. A copy of the old database stays in the volume as
`before-restart-<time>.db`. Everything the game remembers is in `/data/geography.db` (SQLite), so that is the file to back up.

## When facts come back

| What happens | What it does to the fact |
| --- | --- |
| Right place, right clue, no help | Moves up: it returns after 1, 3, 7, 14, 30, then 90 days, and then counts as known for good |
| Right after opening the field notes | Stays put and returns tomorrow |
| Wrong place | Drops one stage (two from the 14-day gap up) and returns tomorrow in new words |
| "Just a hunch" | Doesn't count either way |
| Three misses | Marked stuck, until it is right twice in a row |

In the first three expeditions, a fact that is right the first time skips to the 14-day gap, to spare drilling what was known already. Only
the first try with a clue in an expedition counts. "Known" on the grown-ups' page means the 14-day gap or longer.

## Adding facts

Facts, places and animals are `trail/facts.json`, `places.json` and `animals.json`. A fact needs a source link, a quote from it, the date
it was checked and at least three clue wordings that don't name the place; `also` lists other places where the clue would be true, so the
map never offers them as wrong answers. When a new place makes an older fact's clues true there too, list the fact under `fits` on the
place, which leaves the fact as it was approved. `recheck` is a date after which a fact that changes yearly shows up to be checked again. Each fact
also names the [Wisconsin social studies standard](https://dpi.wi.gov/social-studies/standards) it fits, if any.

An approval belongs to the exact wording. **Editing an existing fact or animal sends it back to `/parent` and takes it out of every running
game until it is approved again**, so prefer adding.

A new place also needs a picture, `static/scenes/<id>.svg` (96 × 40 pixel art). A new animal needs a head, body and tail in
`static/parts.js` and its colors in `static/creatures.js`. An animal nobody has approved yet stays out of sight.

## Development

```bash
python3.12 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/pytest
mkdir -p data && DATA_DIR=data PARENT_OPEN=1 .venv/bin/uvicorn trail.main:from_env --factory  # http://localhost:8000
```

The rules live on the server (`trail/`): `expedition.py` builds a trail from what is due, `srs.py` is the review schedule, `zoo.py` the zoo,
and `game.py` ties them together. The pages are plain ES modules in `static/` with [htm and Preact](static/vendor/LICENSES.txt) checked in,
so there is no build step. Nothing loads from outside, and there are no analytics.

To release, change `VERSION` on `main`, for example to `1.2.0`. CI tests it and publishes `ghcr.io/travisboettcher/packrat-trail:1.2.0`.

## Credits

The map is made from [Natural Earth](https://www.naturalearthdata.com) data (public domain). The fonts are Andika and Lilita One (SIL Open
Font License, in `static/fonts`). Facts quote their sources briefly and link to them.

## License

[MIT](LICENSE), except the fonts and libraries above, which keep their own licenses.
