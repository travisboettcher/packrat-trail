import { call, html, render, useEffect, useState, many } from './ui.js';
import { animalPic } from './creatures.js';
import { Trip } from './trip.js';
import { Lab, freshLab } from './lab.js';
import { Zoo } from './zoo.js';

const TABS = [['trip', 'Expedition'], ['lab', 'Creature lab'], ['zoo', 'Zoo'], ['guide', 'Field guide']];

const Waiting = ({ ready }) => html`<div class="card middle"><h1>Your adventure is being packed</h1>
  <p>A grown-up checks every fact before it goes into the game. Ask yours to open the <a href="/parent">grown-ups' page</a>.</p>
  <p>So far: ${Math.min(ready.places, ready.need_places)} of ${ready.need_places} places and ${Math.min(ready.animals, ready.need_animals)} of ${ready.need_animals} animals are ready.</p></div>`;

const Passport = ({ places }) => html`<h2 style="margin-top:22px">My passport</h2>
  <p>You have explored ${places.seen.length} of ${many(places.of, 'place')}. A fact is stamped here when you use it to find the way.</p>
  <div class="grid">${places.seen.map((p) => html`<div key=${p.id} class="card stamp"><img class="px" src=${'scenes/' + p.id + '.svg'} alt=${'Pixel drawing of ' + p.art} /><b class="name">${p.name}</b> <span class="small">${p.facts.length} of ${many(p.of, 'fact')}</span>
    ${p.facts.length > 0 && html`<ul class="plain">${p.facts.map((f) => html`<li>${f}</li>`)}</ul>`}</div>`)}</div>`;

const Guide = ({ game }) => html`<div style="max-width:1240px;margin:0 auto"><h1>Field guide</h1>
  <p>Finish expeditions to fill it. Every animal you find gives you a head, a body and a tail for the creature lab. You have found ${game.animals.filter((a) => a.found).length} of ${game.animals.length}.</p>
  <div class="grid">${game.animals.map((a) => html`<div key=${a.id} class="card who"><img class=${'px' + (a.found ? '' : ' shadow')} src=${animalPic(a.id)} alt="" />
    <div>${a.found ? html`<b class="name">${a.kind}</b><br />${a.home && html`Home: ${a.home}.<br />Eats: ${a.food}.`}` : html`<b class="name">Not found yet</b><br />Go on more expeditions to meet this one.`}</div></div>`)}</div>
  <${Passport} places=${game.places} /></div>`;

const App = () => {
  const [game, setGame] = useState(null);
  const [tab, setTab] = useState('trip');
  const [oops, setOops] = useState('');
  const [busy, setBusy] = useState(false);
  const [lab, setLab] = useState(freshLab);
  useEffect(() => { call('/api/game').then(setGame, (e) => setOops(e.message)); }, []);
  useEffect(() => { if (!oops) return; const t = setTimeout(() => setOops(''), 6000); return () => clearTimeout(t); }, [oops]);
  const go = (to) => { setTab(to); scrollTo(0, 0); };
  // Sends one move to the server, which decides what happens. Returns the new game, or null if it said no.
  const act = async (path, body = {}) => {
    if (busy) return null;
    setBusy(true);
    try { const now = await call('/api/' + path, body); setGame(now); setOops(''); return now; } catch (e) { setOops(e.message); return null; } finally { setBusy(false); }
  };
  const notice = oops && html`<div class="oops" role="alert">${oops}</div>`;
  if (!game) return html`<p class="boot">Packing the bags…</p>${notice}`;
  const waiting = !game.ready.ready && !game.trips && !(game.expedition && game.expedition.started);
  const all = { game, act, go, setGame, setOops, lab, setLab };
  return html`<header><div class="logo">Packrat Trail</div>
      ${!waiting && html`<nav aria-label="Main">${TABS.map(([id, name]) => html`<button key=${id} aria-current=${tab === id ? 'page' : null} onClick=${() => go(id)}>${name}</button>`)}</nav>
      <div class="score"><span>Explorer level ${game.level}</span><span class="coins">${many(game.coins, 'coin')}</span></div>`}</header>
    <main>${waiting ? html`<${Waiting} ready=${game.ready} />` : tab === 'trip' ? html`<${Trip} ...${all} />` : tab === 'lab' ? html`<${Lab} ...${all} />` : tab === 'zoo' ? html`<${Zoo} ...${all} />` : html`<${Guide} game=${game} />`}</main>${notice}`;
};

const root = document.getElementById('app');
root.replaceChildren();
render(html`<${App} />`, root);
