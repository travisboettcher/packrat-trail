// The creature lab: mix parts, draw your own, hatch it, and watch it evolve as you remember.
import { html, lower, many, useRef } from './ui.js';
import { CH, CW, POWER, paint, pic, uri } from './creatures.js';

const COST = 15;
const SLOTS = ['head', 'body', 'tail'];
export const HELP = {
  frost: 'freezes the clock for 2 extra hours of daylight.', sand: 'turns back the hourglass for 2 extra hours of daylight.',
  storm: 'moves like lightning, so your next 2 looks take no time.', ember: 'lights the way, so your next 2 looks take no time.',
  leaf: 'swings ahead on vines, so your next flight takes 1 hour, not 3.', river: 'rides the current, so your next flight takes 1 hour, not 3.',
  aurora: 'lights up the night sky, so your next 2 looks take no time.', stone: 'holds back the sunset for 2 extra hours of daylight.',
};
const INKS = [['Black', '#1B1F2A'], ['White', '#FFFFFF'], ['Red', '#D8372B'], ['Orange', '#F28C28'], ['Yellow', '#FFD43B'], ['Green', '#46A758'], ['Blue', '#2F7FD6'], ['Purple', '#7B4FB0'], ['Pink', '#F48FB8'], ['Brown', '#7A4F2A']];
const PENCIL = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12" shape-rendering="crispEdges">' + [[2, 8, '#1B1F2A'], [3, 7, '#F3D9B0'], [4, 6, '#FFB81C'], [5, 5, '#FFB81C'], [6, 4, '#FFB81C'], [7, 3, '#FFB81C'], [8, 2, '#D9798F']].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="2" height="2" fill="${c}"/>`).join('') + '</svg>');

const find = (game, id) => game.animals.find((a) => a.id === id);
export const moveName = (game, c, i) => POWER[c.power].move + ' ' + find(game, c[SLOTS[i]]).moves[i];

// The creature being made, kept on this computer so a closed tab doesn't lose a drawing.
const KEEP = 'packrat-lab';
const START = { pick: { head: 'penguin', body: 'redpanda', tail: 'lemur', power: 'frost', art: {} }, drawn: {}, name: '' };
export const freshLab = () => {
  let kept = {};
  try { kept = JSON.parse(localStorage.getItem(KEEP)) || {}; } catch { /* nothing kept */ }
  return { ...START, ...kept, current: null, edit: null };
};
const keep = (lab) => { try { localStorage.setItem(KEEP, JSON.stringify({ pick: lab.pick, drawn: lab.drawn, name: lab.name })); } catch { /* no room */ } };

const spot = (x, y) => x + ',' + y;
const cells = (px) => Array.from({ length: CW * CH }, (_, i) => px[spot(i % CW, Math.floor(i / CW))]);

// One dab of the pencil, eraser or fill, and its mirror image.
const dab = (e, x, y) => {
  if (x < 0 || y < 0 || x >= CW || y >= CH) return e.px;
  const px = { ...e.px };
  for (const [a, b] of e.mirror ? [[x, y], [CW - 1 - x, y]] : [[x, y]]) {
    if (e.pen === 'erase') delete px[spot(a, b)];
    else if (e.pen === 'pen') px[spot(a, b)] = e.ink;
    else {
      const was = px[spot(a, b)], todo = [[a, b]], seen = new Set([spot(a, b)]);
      if (was === e.ink) continue;
      let open = false;
      while (todo.length) {
        const [u, v] = todo.pop();
        for (const [i, j] of [[u + 1, v], [u - 1, v], [u, v + 1], [u, v - 1]]) {
          if (i < 0 || j < 0 || i >= CW || j >= CH) { open = true; continue; }
          if (!seen.has(spot(i, j)) && px[spot(i, j)] === was) { seen.add(spot(i, j)); todo.push([i, j]); }
        }
      }
      if (was === undefined && open) continue; // never flood the whole page from outside the drawing
      seen.forEach((k) => { px[k] = e.ink; });
    }
  }
  return px;
};

const Studio = ({ game, lab, setLab, look, usable }) => {
  const E = lab.edit, no = SLOTS.indexOf(E.slot), like = find(game, E.base), P = POWER[lab.pick.power];
  const last = useRef(null);
  const edit = (o) => setLab((l) => ({ ...l, edit: { ...l.edit, ...(typeof o === 'function' ? o(l.edit) : o) } }));
  const at = (e) => { const r = e.currentTarget.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * CW), Math.floor((e.clientY - r.top) / r.height * CH)]; };
  const down = (e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); const t = at(e); last.current = t; edit((d) => ({ undo: [...d.undo.slice(-29), d.px], px: dab(d, ...t) })); };
  const move = (e) => {
    if (!last.current || !(e.buttons & 1) || E.pen === 'fill') return;
    const line = [], to = at(e);
    let [x, y] = last.current;
    while (x !== to[0] || y !== to[1]) { x += Math.sign(to[0] - x); y += Math.sign(to[1] - y); line.push([x, y]); }
    last.current = to;
    if (line.length) edit((d) => ({ px: line.reduce((px, t) => dab({ ...d, px }, ...t), d.px) }));
  };
  const from = (k) => { const px = {}; paint({ ...lab.pick, [E.slot]: k, art: {}, stage: 1 }, E.slot).forEach((c, i) => { if (c) px[spot(i % CW, Math.floor(i / CW))] = c; }); return px; };
  const fresh = (px, base) => edit((d) => ({ px, base: base || d.base, undo: [...d.undo.slice(-29), d.px] }));
  const done = () => setLab((l) => { const next = { ...l, edit: null, drawn: { ...l.drawn, [E.slot]: { px: E.px, base: E.base } }, pick: { ...l.pick, [E.slot]: E.base, art: { ...l.pick.art, [E.slot]: E.px } } }; keep(next); return next; });
  const inks = [['Power color', P.M], ['Dark power color', P.S], ['Light power color', P.L], ['Bright power color', P.A], ...INKS];
  return html`<div class="card studio"><div class="paper"><div class="pixels" role="img" aria-label="Drawing grid, 44 squares wide and 40 tall" onPointerDown=${down} onPointerMove=${move} onPointerUp=${() => { last.current = null; }}>
      <img class="px under" src=${pic({ ...look, stage: 1, art: { ...look.art, [E.slot]: {} } })} alt="" draggable=${false} /><img class="px" src=${uri(cells(E.px), 0, 0, CW, CH)} alt="" draggable=${false} /><div class="lines"></div></div></div>
    <div class="tools"><h2>Draw a ${E.slot}</h2>
      <div class="row"><button class="go" disabled=${!Object.keys(E.px).length} onClick=${done}>Use my drawing</button><button class="alt" onClick=${() => setLab((l) => ({ ...l, edit: null }))}>Cancel</button></div>
      <div><b>Colors</b><div class="inks">${inks.map(([name, hex]) => html`<button key=${name} aria-label=${name} aria-pressed=${E.ink === hex} style=${'background:' + hex} onClick=${() => edit((d) => ({ ink: hex, pen: d.pen === 'erase' ? 'pen' : d.pen }))}></button>`)}</div></div>
      <div class="row">${[['pen', 'Pencil'], ['fill', 'Fill'], ['erase', 'Eraser']].map(([id, name]) => html`<button key=${id} class="chip" aria-pressed=${E.pen === id} onClick=${() => edit({ pen: id })}>${name}</button>`)}
        <button class="chip" aria-pressed=${E.mirror} onClick=${() => edit({ mirror: !E.mirror })}>Mirror</button><button class="chip" disabled=${!E.undo.length} onClick=${() => edit((d) => ({ px: d.undo[d.undo.length - 1], undo: d.undo.slice(0, -1) }))}>Undo</button></div>
      <div><b>Start from an animal, or draw your own</b><div class="row" style="margin-top:4px">${usable.map((a) => html`<button key=${a.id} class="chip" onClick=${() => fresh(from(a.id), a.id)}>${a.short}</button>`)}<button class="chip" onClick=${() => fresh({})}>Blank</button></div></div>
      <div><b>Which animal does it work like?</b><div class="row" style="margin-top:4px">${usable.map((a) => html`<button key=${a.id} class="chip" aria-pressed=${E.base === a.id} onClick=${() => edit({ base: a.id })}>${a.short}</button>`)}</div>
        <div class="small" style="margin-top:4px">Its ability: ${P.move} ${like.moves[no]}. Real ${lower(like.kind)}: ${like.real[no]}.</div></div></div></div>`;
};

const Builder = ({ game, act, lab, setLab }) => {
  const change = (o) => setLab((l) => { const next = { ...l, ...o }; keep(next); return next; });
  const pick = lab.pick;
  const draw = (slot) => () => { const d = lab.drawn[slot]; setLab((l) => ({ ...l, edit: { slot, px: d ? d.px : {}, base: d ? d.base : pick[slot], ink: POWER[pick.power].M, pen: 'pen', mirror: slot !== 'tail', undo: [] } })); };
  const hatch = async () => {
    const now = await act('creatures', { name: lab.name, head: pick.head, body: pick.body, tail: pick.tail, power: pick.power, art: Object.fromEntries(Object.entries(pick.art).filter(([, a]) => a)) });
    if (now) { change({ name: '', current: now.hatched, drawn: {}, pick: { ...pick, art: {} } }); scrollTo(0, 0); }
  };
  const poor = game.coins < COST;
  return html`<div class="card parts"><div><b style="font-size:17px">Power</b><br />From a place</div><div class="pick">${Object.entries(POWER).map(([id, P]) => { const locked = !game.powers.includes(id); return html`<button key=${id} disabled=${locked} aria-pressed=${pick.power === id} onClick=${() => change({ pick: { ...pick, power: id } })}><img class=${'px' + (locked ? ' shadow' : '')} src=${pic({ ...pick, art: {}, power: id }, 'power')} alt="" />${locked ? 'Explore ' + game.power_places[id] : P.name + ', ' + P.from}</button>`; })}</div></div>
    ${SLOTS.map((slot, n) => html`<div key=${slot} class="card parts"><div><b style="font-size:17px">${['Head', 'Body', 'Tail'][n]}</b><br />${n === 1 ? 'Decides its habitat' : ''}</div>
      <div class="pick">${game.animals.filter((a) => a.usable).map((a) => html`<button key=${a.id} aria-pressed=${pick[slot] === a.id && !pick.art[slot]} onClick=${() => change({ pick: { ...pick, [slot]: a.id, art: { ...pick.art, [slot]: null } } })}><img class="px" src=${pic({ ...pick, [slot]: a.id, art: {} }, slot)} alt="" />${a.short}</button>`)}
        <button key="draw" aria-pressed=${!!pick.art[slot]} onClick=${draw(slot)}><img class="px" src=${lab.drawn[slot] ? pic({ ...pick, art: { [slot]: lab.drawn[slot].px } }, slot) : PENCIL} alt="" />${lab.drawn[slot] ? 'Your drawing' : 'Draw your own'}</button></div></div>`)}
    <div class="card row nameit"><label for="cname"><b>Name it</b></label><input id="cname" value=${lab.name} maxlength="16" autocomplete="off" onInput=${(e) => change({ name: e.target.value })} />
      <button class="go" disabled=${poor || !lab.name.trim()} onClick=${hatch}>Hatch it (${COST} coins)</button><span>${(poor ? 'Finish an expedition to earn more coins.' : lab.name.trim() ? '' : 'Every creature needs a name.')}</span></div>`;
};

const FROM = { 1: 0, 2: 40, 3: 120 }; // where each stage's bar starts
export const Growth = ({ c }) => c.next ? html`<span class="xp"><span class="bar" role="img" aria-label=${`${c.xp} of ${c.next} experience`}><span style=${`width:${Math.min(100, Math.max(4, (c.xp - FROM[c.stage]) / (c.next - FROM[c.stage]) * 100))}%`}></span></span><small>${c.xp >= c.next ? 'Ready! It evolves after its next expedition' : `${c.xp} of ${c.next} XP to ${c.stage === 3 ? 'Legendary' : 'stage ' + (c.stage + 1)}`}</small></span>` : html`<span class="xp"><small>Legendary, ${c.xp} XP</small></span>`;

const Hatched = ({ game, act, go, creature: c }) => {
  const partner = game.partner === c.id;
  return html`<div class="card"><h2>Evolution</h2><div class="forms">${[1, 2, 3, 4].map((n) => html`<div key=${n} class=${n === c.stage ? 'now' : ''}><img class=${'px' + (n > c.stage ? ' shadow' : '')} src=${pic({ ...c, stage: n })} alt="" /><b>${n > c.stage ? '???' : n === 4 ? 'Legendary' : 'Stage ' + n}</b></div>`)}</div>
    <${Growth} c=${c} />
    ${c.stage === 4 ? html`<p>${c.name} is Legendary! It knows all three abilities, and can help you 4 times on every expedition.</p>`
      : html`<p>${partner ? `${c.name} is your partner, so it gains experience (XP) on every expedition you finish.` : `${c.name} gains experience (XP) when it is your partner on an expedition.`} When it has ${c.next} XP, it ${c.stage === 3 ? 'becomes Legendary' : 'evolves and learns a new ability'}.</p>
        <ul class="plain"><li><b>10 XP</b> for each expedition you finish together</li><li><b>20 XP</b> for a grand expedition, which is every fourth one</li><li><b>5 XP</b> more for each clue you know without the field notes</li><li>It can help you <b>${many(c.stage, 'time')}</b> on each expedition, and once more after it evolves</li></ul>`}
    <div class="row" style="margin-top:8px"><button class="alt" onClick=${() => go('zoo')}>Find it a home in the zoo</button>${partner ? html`<button class="go" onClick=${() => go('trip')}>Go on an expedition together</button>` : html`<button class="go" onClick=${() => act('partner', { creature: c.id })}>Make ${c.name} my partner</button>`}</div></div>`;
};

export const Lab = (all) => {
  const { game, go, lab, setLab } = all;
  const usable = game.animals.filter((a) => a.usable);
  const cur = game.creatures.find((c) => c.id === lab.current);
  // A kept pick can name something that is no longer in the game.
  const fine = SLOTS.every((s) => usable.some((a) => a.id === lab.pick[s])) && game.powers.includes(lab.pick.power);
  if (!usable.length) return html`<div class="card middle"><h1>The lab is closed</h1><p>A grown-up needs to check the animal cards first.</p></div>`;
  const safe = fine ? lab : { ...lab, pick: { head: usable[0].id, body: usable[usable.length - 1].id, tail: usable[0].id, power: 'frost', art: {} }, drawn: {} };
  const E = safe.edit, look = cur || { ...safe.pick, stage: 1 };
  const shown = E ? { ...look, [E.slot]: E.base, art: { ...look.art, [E.slot]: E.px } } : look;
  const open = (id) => () => setLab((l) => ({ ...l, current: id, edit: null }));
  const props = { ...all, lab: safe, look, usable };
  return html`<div class="split">
    ${game.creatures.length > 0 && html`<div class="shelf" role="group" aria-label="My creatures"><b>My creatures</b>${game.creatures.map((c) => html`<button key=${c.id} aria-pressed=${lab.current === c.id} onClick=${open(c.id)}><img class="px" src=${pic(c)} alt="" /><span>${c.name}${game.partner === c.id ? ' (partner)' : ''}<${Growth} c=${c} /></span></button>`)}<button class="more" onClick=${open(null)}>+ New creature</button></div>`}
    <div class="side"><h1>${E ? 'Drawing studio' : cur ? cur.name : 'Make a creature'}</h1>
      <div class=${'stage ' + look.power}><img class="px" src=${pic(shown)} alt=${`${POWER[look.power].name} creature: ${SLOTS.map((s) => find(game, look[s]).short.toLowerCase() + ' ' + s).join(', ')}`} style=${`width:${[196, 212, 228, 236][look.stage - 1]}px`} /></div>
      <div class="card"><b>Abilities</b>${SLOTS.map((s, i) => { const a = find(game, look[s]), got = i < look.stage; return html`<div key=${s} class="move"><b class=${got ? '' : 'quiet'}>${got || !cur ? moveName(game, look, i) : 'Learned at stage ' + (i + 1)}${!got && !cur ? ` (stage ${i + 1})` : ''}</b>${a.real[i] && html`<br />Real ${lower(a.kind)}: ${a.real[i]}.`}</div>`; })}
        <div class="move"><b>On an expedition:</b> ${HELP[look.power]}</div></div>
      <button class="go" onClick=${() => go('trip')}>Go to the expedition</button></div>
    <div class="wide" style="display:flex;flex-direction:column;gap:10px">${E ? html`<${Studio} ...${props} />` : cur ? html`<${Hatched} ...${props} creature=${cur} />` : html`<${Builder} ...${props} />`}</div></div>`;
};
