// The grown-ups' page: check each fact before the player sees it, and see what they know and where they are stuck.
import { call, day, html, many, render, useEffect, useState } from './ui.js';
import { animalPic } from './creatures.js';

const STATUS = { proposed: 'To check', changed: 'Changed, check again', approved: 'Approved', out: 'Taken out' };
const VIEWS = [['check', 'To check'], ['knows', 'What they know'], ['stuck', 'Stuck'], ['all', 'Everything']];
const RESULT = { right: 'right on their own', helped: 'used the field notes', wrong: 'missed' };
const waits = (i) => i.status === 'proposed' || i.status === 'changed' || i.old;
const title = (i) => i.fact || i.kind + ': who it is and what it does';

const comesBack = (f, today) => f.status !== 'approved' ? '' : f.state === 'New' ? 'Not seen yet' : !f.due ? 'Known for good' : f.due <= today ? 'On the next expeditions' : day(f.due);

const Source = ({ s, quote }) => html`<p><b>Source:</b> <a href=${s.url} target="_blank" rel="noreferrer">${s.name}</a>, opened ${day(s.checked)}, ${s.checked.slice(0, 4)}</p>${quote && html`<blockquote>${quote}</blockquote>`}`;

const Fact = ({ f, today }) => html`<h2>${f.fact}</h2>
  <p class="quiet">${f.place}. ${f.topic}.</p>
  ${f.old && html`<p class="tip">This number changes from year to year. Open the source and see if it still holds.</p>`}
  <${Source} s=${f.source} quote=${f.source.quote} />
  <b>How the game asks it</b><ul>${f.clues.map((c) => html`<li>“${c}”</li>`)}</ul>
  <p><b>Field notes, if they look it up:</b> ${f.help}</p>
  <p><b>If they miss it:</b> ${f.wrong}</p>
  ${f.also.length > 0 && html`<p><b>Also true or close for:</b> ${f.also.join(', ')}. The map never offers these as wrong answers for this clue.</p>`}
  <p><b>Wisconsin standard:</b> ${f.std}.</p>
  ${f.state !== 'New' && html`<p><b>So far:</b> right on their own ${many(f.right, 'time')}, looked up ${many(f.helped, 'time')}, missed ${many(f.wrong_count, 'time')}. ${comesBack(f, today) && 'Comes back: ' + comesBack(f, today) + '.'}</p>
    <ul>${f.history.slice().reverse().slice(0, 6).map((h) => html`<li>${day(h.day)}: ${RESULT[h.result]}${h.result === 'wrong' ? `. They flew to ${h.chose}` : ''}</li>`)}</ul>`}
  ${f.tip && html`<p class="tip"><b>To try together:</b> ${f.tip}</p>`}`;

const Animal = ({ a }) => html`<div class="row"><img class="px found" src=${animalPic(a.id)} alt="" style="width:96px" /><h2>${a.kind} (${a.name})</h2></div>
  <p class="quiet">${a.starter ? 'Everyone starts with this animal, so it has to be approved before the game opens.' : a.found ? 'Already found.' : 'Not found yet.'}</p>
  ${a.sources.map((s) => html`<${Source} s=${s} />`)}<blockquote>${a.quotes.map((q) => html`<div style="margin-bottom:6px">${q}</div>`)}</blockquote>
  <b>What the game says</b><ul><li>Home: ${a.home}</li><li>Covered in: ${a.cover}</li><li>Eats: ${a.food}</li><li>Known for: ${a.known}</li><li>In the zoo it needs ${a.need}, at least ${a.room} squares</li></ul>
  <b>Thief clues</b><ul>${['cover', 'food', 'known'].map((k) => html`<li>“${a.clues[k][1]}”</li>`)}</ul>
  <b>Abilities, with the real fact behind each</b><ul>${a.moves.map((m, i) => html`<li>${m}: ${a.real[i]}</li>`)}</ul>`;

const App = () => {
  const [all, setAll] = useState(null);
  const [view, setView] = useState('check');
  const [open, setOpen] = useState(null);
  const [oops, setOops] = useState('');
  const [sure, setSure] = useState(false);
  const [done, setDone] = useState('');
  useEffect(() => { call('/api/parent/overview').then((o) => { setAll(o); if (![...o.facts, ...o.animals].some(waits)) setView('knows'); }, (e) => setOops(e.message)); }, []);
  if (!all) return html`<p class="boot">${oops || 'Opening the files…'}</p>`;
  // The starting animals first, then place by place, so approving from the top gets the game ready soonest.
  const items = [...all.animals.filter((a) => a.starter), ...all.animals.filter((a) => !a.starter), ...all.facts.map((f) => ({ ...f, wrong_count: f.misses }))];
  const show = (v) => items.filter((i) => v === 'check' ? waits(i) : v === 'knows' ? i.fact && i.state !== 'New' : v === 'stuck' ? i.state === 'Stuck' : true);
  const list = show(view);
  const cur = items.find((i) => i.ref === open) || list[0];
  const r = all.ready;
  const mark = async (status) => {
    const at = list.findIndex((i) => i.ref === cur.ref), next = list[at + 1] || list[at - 1];
    try { setAll(await call('/api/parent/review', { ref: cur.ref, status })); setOops(''); if (view === 'check') setOpen(next ? next.ref : null); } catch (e) { setOops(e.message); }
  };
  const restart = async () => { try { const now = await call('/api/parent/start-over', { sure: true }); setAll(now); setSure(false); setDone(`Done. A copy of the old game is in the data volume as ${now.copy}.`); } catch (e) { setOops(e.message); } };
  const count = (s) => all.facts.filter((f) => f.state === s).length;
  return html`<header><div class="logo">Packrat Trail</div><b>Grown-ups' page</b><a href="/" style="margin-left:auto;color:#FFD267">Open the game</a></header><main>
    <div class="bar"><div><h1>${r.ready ? 'The game is ready to play' : 'Check some facts to open the game'}</h1>
      <div class="quiet">${r.ready ? `Level ${all.level}, ${many(all.trips, 'expedition')} finished. Facts: ${count('Known')} known, ${count('Growing')} growing, ${count('Stuck')} stuck, ${count('New')} not seen.`
        : `It opens with ${r.need_starters} starting animals (${r.starters} approved), ${r.need_animals} animals in all (${r.animals} approved), and ${r.need_places} places with 2 or more approved facts (${r.places} ready).`}</div></div>
      <div class="row">${VIEWS.map(([id, name]) => html`<button key=${id} class="chip" aria-pressed=${view === id} onClick=${() => { setView(id); setOpen(null); }}>${name} (${show(id).length})</button>`)}</div></div>
    ${oops && html`<div class="bar" role="alert"><b class="Stuck">${oops}</b></div>`}
    <div class="split"><div class="wide list">${list.length ? html`<table><thead><tr><th scope="col">Fact</th><th scope="col">${view === 'check' ? 'About' : 'State'}</th><th scope="col">${view === 'check' ? 'Status' : 'Comes back'}</th></tr></thead><tbody>
      ${list.map((i) => html`<tr key=${i.ref} class=${cur && i.ref === cur.ref ? 'on' : ''}><th scope="row"><button aria-pressed=${!!cur && i.ref === cur.ref} onClick=${() => setOpen(i.ref)}>${title(i)}</button></th>
        <td>${view === 'check' || !i.fact ? (i.place || 'Animal') : html`<span class=${'state ' + i.state}>${i.state}</span>`}</td><td>${view === 'check' || i.status !== 'approved' || !i.fact ? html`<span class=${'state ' + i.status}>${i.old && i.status === 'approved' ? 'Time to recheck' : STATUS[i.status]}</span>` : comesBack(i, all.today)}</td></tr>`)}</tbody></table>`
      : html`<p style="padding:18px">${view === 'check' ? 'Everything is checked.' : view === 'stuck' ? 'They are not stuck on anything.' : 'No clues answered yet.'}</p>`}</div>
      ${cur && html`<div class="side card detail" key=${cur.ref}>${cur.fact ? html`<${Fact} f=${cur} today=${all.today} />` : html`<${Animal} a=${cur} />`}
        <div class="actions">${cur.status !== 'approved' && html`<button class="go" onClick=${() => mark('approved')}>Approve</button>`}${cur.status !== 'out' && html`<button class="alt" onClick=${() => mark('out')}>${cur.status === 'approved' ? 'Take it out' : 'Leave it out'}</button>`}<span class=${'state ' + cur.status} style="align-self:center">${STATUS[cur.status]}</span></div></div>`}</div>
    <details><summary>Start the game over</summary><div class="card" style="margin-top:8px"><p>Clears the coins, creatures, zoo and everything learned so far, for example after you have tried the game yourself. Your approvals stay, and a copy of the old game is kept on the server.</p>
      ${sure ? html`<div class="row"><button class="go" onClick=${restart}>Yes, start over</button><button class="alt" onClick=${() => setSure(false)}>Keep this game</button></div>` : html`<button class="alt" onClick=${() => { setSure(true); setDone(''); }}>Start over…</button>`} ${done}</div></details></main>`;
};

const root = document.getElementById('app');
root.replaceChildren();
render(html`<${App} />`, root);
