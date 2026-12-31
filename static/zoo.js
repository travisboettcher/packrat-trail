// The zoo: lay out habitats, paths and buildings on the map, move animals in, then open the gates.
import { call, html, lower, many, useEffect, useRef, useState } from './ui.js';
import { animalPic, pic } from './creatures.js';

const COLS = 20, ROWS = 10, GATE = [9, 9];
const POND = [{ x: 15, y: 1, w: 4, h: 2 }, { x: 16, y: 3, w: 2, h: 1 }];
const HAB = { ice: ['Ice shore', 2], mountain: ['Mountain forest', 1], brush: ['Dry brush', 1], grass: ['Grassland', 1], desert: ['Desert', 1], lake: ['Freshwater lake', 2], jungle: ['Rainforest', 1] };
const BLD = { food: ['Snack stand', 12, 2, 'Families buy lunch'], shop: ['Gift shop', 16, 2, 'Families buy toys'], wc: ['Restrooms', 10, 2, 'Families stay longer'], tree: ['Shade tree', 2, 1, 'Three bring a family'] };
const TOOLS = [['habitat', 'Habitats', 'ice', 'Click one corner on the map, then the opposite corner. Bigger costs more.'], ['animal', 'Animals', null, 'Pick who is moving, then click their habitat.'], ['path', 'Paths', null, 'Click or drag on the map. Families can only go where paths go. 1 coin a square.'], ['build', 'Buildings', 'food', 'Pick one, then click a clear spot beside a path.'], ['remove', 'Remove', null, 'Click anything to take it away. You always get your coins back.']];

const svg = (w, h, rects) => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w * 6}" height="${h * 6}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${rects.map((r) => `<rect x="${r[0]}" y="${r[1]}" width="${r[2]}" height="${r[3]}" fill="${r[4]}"/>`).join('')}</svg>`);
const stripes = (a, b) => [0, 1, 2, 3, 4, 5, 6].map((i) => [1 + i * 2, 3, 2, 4, i % 2 ? a : b]);
const SPR = {
  food: svg(16, 16, [[2, 6, 12, 9, '#F3E2BF'], [2, 11, 12, 4, '#B5713A'], [2, 10, 12, 1, '#7A4722'], [4, 7, 3, 3, '#5B3A22'], [9, 7, 3, 3, '#5B3A22'], ...stripes('#FFFFFF', '#D6452B'), [6, 0, 4, 3, '#F2B83B'], [7, 1, 2, 1, '#A8321A']]),
  shop: svg(16, 16, [[2, 5, 12, 10, '#D9C6EE'], [3, 8, 5, 4, '#8FD0E8'], [10, 8, 3, 7, '#5C3B86'], [12, 11, 1, 1, '#FFD267'], ...stripes('#FFFFFF', '#7B4FB0'), [6, 0, 4, 3, '#FF9EB5'], [7, 0, 2, 3, '#C93F63']]),
  wc: svg(16, 16, [[2, 5, 12, 10, '#DCE6EA'], [1, 3, 14, 3, '#2F6E8E'], [3, 8, 4, 7, '#3F8FB5'], [9, 8, 4, 7, '#3F8FB5'], [6, 11, 1, 1, '#FFFFFF'], [12, 11, 1, 1, '#FFFFFF'], [4, 9, 2, 1, '#FFFFFF'], [10, 9, 2, 1, '#FFFFFF']]),
  tree: svg(10, 12, [[4, 8, 2, 4, '#7A4F2A'], [2, 1, 6, 7, '#2F7A3E'], [1, 3, 8, 4, '#2F7A3E'], [3, 2, 2, 2, '#55A35A'], [6, 5, 2, 1, '#205A2C']]),
  gate: svg(16, 14, [[0, 3, 3, 11, '#8A5A2E'], [13, 3, 3, 11, '#8A5A2E'], [0, 1, 16, 4, '#FFB81C'], [2, 2, 3, 1, '#17324A'], [6, 2, 4, 1, '#17324A'], [11, 2, 3, 1, '#17324A']]),
};
const PEOPLE = ['#D6452B', '#2F6E8E', '#7B4FB0', '#E08A1E', '#1D6B3A', '#C93F63'].map((c, i) => svg(6, 10, [[2, 0, 3, 1, '#3B2A1E'], [2, 1, 3, 2, ['#E8B98F', '#8D5A3A', '#C98F62'][i % 3]], [1, 3, 5, 4, c], [2, 7, 1, 3, '#24384A'], [4, 7, 1, 3, '#24384A']]));

const name = (x, y) => String.fromCharCode(65 + x) + (y + 1);
const sized = (b) => ({ ...b, w: BLD[b.t][2], h: BLD[b.t][2] });
const inside = (o, x, y) => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h;
const box = (a, b) => ({ x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]) + 1, h: Math.abs(a[1] - b[1]) + 1 });
const penCost = (t, o) => HAB[t][1] * o.w * o.h;
const value = (z) => z.pens.reduce((n, p) => n + penCost(p.t, p), 0) + z.builds.reduce((n, b) => n + BLD[b.t][1], 0) + z.path.length;
const hasPath = (z, x, y) => z.path.some(([a, b]) => a === x && b === y);
const reached = (z) => {
  const all = new Set(z.path.map(String)), got = new Set([String(GATE)]), todo = [GATE];
  while (todo.length) { const [x, y] = todo.pop(); for (const s of [[x, y - 1], [x + 1, y], [x, y + 1], [x - 1, y]]) if (all.has(String(s)) && !got.has(String(s))) { got.add(String(s)); todo.push(s); } }
  return got;
};
const beside = (o, got) => { for (let i = 0; i < o.w; i++) if (got.has(`${o.x + i},${o.y - 1}`) || got.has(`${o.x + i},${o.y + o.h}`)) return true; for (let j = 0; j < o.h; j++) if (got.has(`${o.x - 1},${o.y + j}`) || got.has(`${o.x + o.w},${o.y + j}`)) return true; return false; };
const layout = (z) => ({ pens: z.pens, builds: z.builds, path: z.path, price: z.price });
const pc = (n, of) => (n / of * 100) + '%';
const at = (o, extra = '') => `left:${pc(o.x, COLS)};top:${pc(o.y, ROWS)};width:${pc(o.w, COLS)};height:${pc(o.h, ROWS)};${extra}`;

export const Zoo = ({ game, act, go, setGame, setOops }) => {
  // What has been built, shown at once and saved a moment later. The server checks it and does the real sums.
  const [plan, setPlan] = useState(() => layout(game.zoo));
  const [ui, setUi] = useState({ tool: 'habitat', hand: 'ice', corner: null, hover: null });
  const [msg, setMsg] = useState('Welcome to your zoo. What will you build first?');
  const [show, setShow] = useState(null); // today's visitors while the gates are open
  const [report, setReport] = useState(null);
  const now = useRef();
  now.current = { plan, saved: game.zoo, coins: game.coins + value(game.zoo) - value(plan), ui };
  const coins = now.current.coins;
  const dirty = useRef(false), timer = useRef(0), saving = useRef(Promise.resolve(true));

  const save = () => {
    clearTimeout(timer.current);
    saving.current = saving.current.then(async (ok) => {
      if (!dirty.current) return ok;
      dirty.current = false;
      try { setGame(await call('/api/zoo/layout', layout(now.current.plan))); return true; } catch (e) {
        setOops(e.message);
        const real = await call('/api/game').catch(() => null);
        if (real) { setGame(real); setPlan(layout(real.zoo)); }
        return false;
      }
    });
    return saving.current;
  };
  const build = (change, says) => {
    const next = { ...now.current.plan, ...change };
    now.current = { ...now.current, plan: next, coins: now.current.coins + value(now.current.plan) - value(next) };
    dirty.current = true;
    setPlan(next);
    if (says) setMsg(says);
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 500);
  };
  useEffect(() => {
    const leave = () => { if (dirty.current) { dirty.current = false; call('/api/zoo/layout', layout(now.current.plan), true).catch(() => {}); } };
    addEventListener('pagehide', leave);
    return () => { removeEventListener('pagehide', leave); save(); };
  }, []);

  const animal = (id) => game.animals.find((a) => a.id === id);
  const creature = (id) => id[0] === 'm' && /^m\d+$/.test(id) ? game.creatures.find((c) => 'm' + c.id === id) : null;
  const body = (id) => animal(creature(id) ? creature(id).body : id);
  const called = (id) => creature(id) ? creature(id).name : 'The ' + lower(animal(id).kind);
  const objects = [...plan.pens, ...plan.builds.map(sized), ...POND];
  const thing = (x, y) => objects.find((o) => inside(o, x, y));
  const free = (o) => { if (o.x < 0 || o.y < 0 || o.x + o.w > COLS || o.y + o.h > ROWS) return false; for (let i = 0; i < o.w; i++) for (let j = 0; j < o.h; j++) if (thing(o.x + i, o.y + j) || hasPath(plan, o.x + i, o.y + j)) return false; return true; };
  const got = reached(plan);
  const poor = (n) => { setUi((u) => ({ ...u, corner: null })); setMsg(`That costs ${many(n, 'coin')} and you have ${coins}. Finish an expedition or open the zoo to earn more.`); };
  const lay = (squares) => {
    const { plan: z, coins: left } = now.current;
    const add = squares.filter(([x, y], i) => !thing(x, y) && !hasPath(z, x, y) && squares.findIndex((s) => s[0] === x && s[1] === y) === i).slice(0, Math.max(0, left));
    if (add.length) build({ path: [...z.path, ...add] }, 'Path costs 1 coin a square. Drag to draw a longer one.');
  };
  const free4 = !show && !report;

  const click = (x, y) => {
    if (!free4) return;
    const o = thing(x, y), here = name(x, y), { tool, hand, corner } = ui;
    const pond = o && !o.t;
    if (tool === 'path') return pond ? setMsg('That is the pond. The path has to go around.') : o ? setMsg(`Something is already at ${here}.`) : hasPath(plan, x, y) ? null : coins > 0 ? lay([[x, y]]) : poor(1);
    if (tool === 'remove') {
      if (hasPath(plan, x, y)) return x === GATE[0] && y === GATE[1] ? setMsg('The gate has to stay open to visitors.') : build({ path: plan.path.filter(([a, b]) => a !== x || b !== y) }, 'Path removed. You got your coin back.');
      if (!o || pond) return setMsg(pond ? 'The pond was here first. It stays.' : `Nothing to remove at ${here}.`);
      const back = o.t in HAB ? penCost(o.t, o) : BLD[o.t][1];
      return build({ pens: plan.pens.filter((p) => p !== o), builds: plan.builds.filter((b) => b.x !== o.x || b.y !== o.y) }, `${o.who ? called(o.who) + ' is waiting for a new home. ' : ''}You got ${many(back, 'coin')} back.`);
    }
    if (tool === 'build') {
      const n = sized({ x, y, t: hand });
      if (!free(n)) return setMsg(`It does not fit at ${here}. Find a clear spot.`);
      if (coins < BLD[hand][1]) return poor(BLD[hand][1]);
      return build({ builds: [...plan.builds, { x, y, t: hand }] }, `${BLD[hand][0]} built at ${here}.${hand === 'tree' || beside(n, got) ? '' : ' Now bring a path to it, so families can get there.'}`);
    }
    if (tool === 'habitat') {
      if (!corner) { if (o || hasPath(plan, x, y)) return setMsg('Start on a clear spot.'); setUi({ ...ui, corner: [x, y], hover: [x, y] }); return setMsg(`First corner at ${here}. Now click the opposite corner, at least 2 squares each way.`); }
      const n = { ...box(corner, [x, y]), t: hand, who: null }, cost = penCost(hand, n);
      if (n.w < 2 || n.h < 2) return setMsg('Make it at least 2 squares wide and 2 squares tall.');
      if (!free(n)) return setMsg('Something is in the way. Pick a different corner.');
      if (coins < cost) return poor(cost);
      setUi({ ...ui, corner: null });
      return build({ pens: [...plan.pens, n] }, `${HAB[hand][0]} built: ${n.w} × ${n.h} = ${n.w * n.h} squares. Who should live there?`);
    }
    if (!hand) return setMsg(o && o.who ? called(o.who) + ' lives here.' : 'Pick an animal from the list first.');
    if (!o || !(o.t in HAB)) return setMsg('Click inside a habitat.');
    if (o.who) return setMsg(`${called(o.who)} already lives ${o.who === hand ? 'here' : 'there'}.`);
    const need = body(hand);
    if (need.habitat !== o.t) return setMsg(`${called(hand)} will not move in. It needs ${need.need}.`);
    if (o.w * o.h < need.room) return setMsg(`${called(hand)} needs at least ${need.room} squares. This has ${o.w * o.h}.`);
    setUi({ ...ui, hand: null });
    return build({ pens: plan.pens.map((p) => p === o ? { ...p, who: hand } : p.who === hand ? { ...p, who: null } : p) }, `${called(hand)} moved in!${beside(o, got) ? '' : ' Now bring a path up to the fence, so families can see it.'}`);
  };
  const tile = (e) => { const r = e.currentTarget.getBoundingClientRect(), fit = (n, top) => Math.max(0, Math.min(top - 1, Math.floor(n * top))); return [fit((e.clientX - r.left) / r.width, COLS), fit((e.clientY - r.top) / r.height, ROWS)]; };
  const last = useRef(null);
  const drag = (e) => {
    const t = tile(e);
    if (e.pointerType !== 'touch' && String(ui.hover) !== String(t)) setUi((u) => ({ ...u, hover: t }));
    if (ui.tool !== 'path' || !(e.buttons & 1) || !free4) { last.current = null; return; }
    let [x, y] = last.current || t;
    const squares = [[x, y]];
    while (x !== t[0]) { x += Math.sign(t[0] - x); squares.push([x, y]); }
    while (y !== t[1]) { y += Math.sign(t[1] - y); squares.push([x, y]); }
    last.current = t;
    lay(squares);
  };
  const key = (e) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], h = ui.hover || GATE;
    if (e.key === 'Escape') return setUi({ ...ui, corner: null });
    if (!d && e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    if (!d) return click(...h);
    setUi({ ...ui, hover: [Math.max(0, Math.min(COLS - 1, h[0] + d[0])), Math.max(0, Math.min(ROWS - 1, h[1] + d[1]))] });
  };

  const openUp = async () => {
    if (!await save()) return;
    const day = await act('zoo/open');
    if (!day) return;
    setUi((u) => ({ ...u, corner: null, hover: null }));
    setMsg('Families are coming through the gate.');
    setShow({ ...day.report, tick: 0 });
  };
  const close = () => { setReport(show); setShow(null); setMsg('The gates are closed for the night.'); };
  useEffect(() => {
    if (!show) return;
    if (show.tick >= Math.max(6, ...show.walkers.map((w) => w.length))) { close(); return; }
    const t = setTimeout(() => setShow((s) => s && { ...s, tick: s.tick + 1 }), 250);
    return () => clearTimeout(t);
  }, [show]);

  const { tool, hand, corner, hover } = ui;
  const ghost = !hover || !free4 ? null : tool === 'habitat' && corner ? box(corner, hover) : tool === 'build' ? sized({ x: hover[0], y: hover[1], t: hand }) : { x: hover[0], y: hover[1], w: 1, h: 1 };
  const bad = ghost && (tool === 'build' ? !free(ghost) : tool === 'habitat' && (!free(ghost) || (corner && coins < penCost(hand, ghost))));
  const size = tool === 'habitat' && corner && ghost && ghost.w > 1 && ghost.h > 1 && `${HAB[hand][0]}: ${ghost.w} × ${ghost.h} = ${ghost.w * ghost.h} squares, ${many(penCost(hand, ghost), 'coin')}. Click to build it.`;
  const residents = [...game.animals.filter((a) => a.found).map((a) => a.id), ...game.creatures.map((c) => 'm' + c.id)];
  const sprite = (p) => {
    const c = creature(p.who), w = c ? Math.min(p.w * 1.2, p.h * 1.15, 4) : Math.min(p.w * 0.9, p.h * 0.85, 2.6), tall = c ? 40 / 44 : 30 / 26;
    return html`<img key=${p.who} class="px" src=${c ? pic(c) : animalPic(p.who)} alt="" style=${`left:${pc(p.x + (p.w - w) / 2, COLS)};top:${pc(p.y + p.h - 0.12 - w * tall, ROWS)};width:${pc(w, COLS)}`} />`;
  };
  const item = (id, icon, title, note) => html`<button key=${id} aria-pressed=${hand === id} onClick=${() => setUi({ ...ui, hand: id, corner: null })}>${icon}<span><b>${title}</b><br />${note}</span></button>`;
  const items = tool === 'habitat' ? Object.entries(HAB).map(([id, h]) => item(id, html`<span class=${'swatch ' + id}></span>`, h[0], many(h[1], 'coin') + ' a square'))
    : tool === 'build' ? Object.entries(BLD).map(([id, b]) => item(id, html`<img class="px swatch" src=${SPR[id]} alt="" />`, `${b[0]}, ${b[1]}`, b[3]))
    : tool === 'animal' ? residents.map((id) => { const c = creature(id), home = plan.pens.find((p) => p.who === id); return item(id, html`<img class="px swatch" src=${c ? pic(c, 'head') : animalPic(id, 'head')} alt="" />`, c ? c.name : animal(id).kind, home ? 'Lives at ' + name(home.x, home.y) : `${c ? body(id).short + ' body. ' : ''}Needs ${body(id).room} squares`); }) : null;

  return html`<div class="split"><div class="wide"><div class="between"><h1>Your zoo map</h1><b>${many(coins, 'coin')} to spend. Day ${show || report ? (show || report).day : game.zoo.day}, opening days left: ${game.zoo.days}</b></div>
    <div class="say" aria-live="polite">${size || msg}</div>
    <div class="zoobox"><div class="zoogrid"><span aria-label="North is up">N</span><div class="cols" aria-hidden="true">${Array.from({ length: COLS }, (_, i) => html`<span>${String.fromCharCode(65 + i)}</span>`)}</div>
      <div class="rows" aria-hidden="true">${Array.from({ length: ROWS }, (_, i) => html`<span>${i + 1}</span>`)}</div>
      <div class=${'zoomap' + (tool === 'path' ? ' drag' : '')} role="application" tabindex="0" aria-label="Zoo map. Move with the arrow keys and press Enter to build." onClick=${(e) => click(...tile(e))} onPointerDown=${(e) => { last.current = tile(e); }} onPointerMove=${drag} onPointerLeave=${() => setUi((u) => ({ ...u, hover: null }))} onKeyDown=${key}>
        ${POND.map((o) => html`<div class="pond" style=${at(o)}></div>`)}
        ${plan.path.map(([x, y]) => html`<div key=${'p' + x + ',' + y} class=${'path' + (got.has(`${x},${y}`) ? ' open' : '')} style=${at({ x, y, w: 1, h: 1 })}></div>`)}
        ${plan.pens.map((p) => html`<div key=${'h' + p.x + ',' + p.y} class=${'pen ' + p.t} style=${at(p)}></div>`)}
        ${plan.builds.map((b) => html`<img key=${'b' + b.x + ',' + b.y} class="px" src=${SPR[b.t]} alt="" style=${`left:${pc(b.x, COLS)};top:${pc(b.y - (b.t === 'tree' ? 0.2 : 0), ROWS)};width:${pc(BLD[b.t][2], COLS)}`} />`)}
        ${plan.pens.filter((p) => p.who).map(sprite)}
        <img class="px" src=${SPR.gate} alt="" style=${`left:${pc(GATE[0] - 0.5, COLS)};top:${pc(GATE[1] - 0.75, ROWS)};width:${pc(2, COLS)}`} />
        ${show && show.walkers.map((w, i) => { const [x, y] = w[Math.min(show.tick, w.length - 1)]; return html`<img key=${'v' + i} class="px person" src=${PEOPLE[i % 6]} alt="" style=${`left:${pc(x + 0.1 + (i % 3) * 0.2, COLS)};top:${pc(y + (i % 2) * 0.15, ROWS)}`} />`; })}
        ${ghost && html`<div class=${'ghost' + (bad ? ' bad' : '')} style=${at(ghost)}></div>`}</div></div></div></div>
    <div class="side">${show ? html`<div class="card"><h2>The zoo is open!</h2>${show.families === 1 ? '1 family' : show.families + ' families'} came today. Watch where they walk.</div><button class="alt" onClick=${close}>Skip to closing time</button>`
    : report ? html`<div class="card report"><h2 style="margin-bottom:8px">Day ${report.day} report</h2><div><span>Tickets, ${many(report.families, 'family', 'families')}</span><span>+${report.tickets}</span></div><div><span>Snacks</span><span>+${report.food}</span></div><div><span>Gifts</span><span>+${report.toys}</span></div><div><span>Animal food</span><span>-${report.feed}</span></div><div><span>Coins earned</span><span>${report.earned}</span></div></div>
      ${report.said.length > 0 && html`<div class="card"><b>What visitors said</b>${report.said.map((t) => html`<p style="margin:6px 0 0">${t}</p>`)}</div>`}
      <button class="go" onClick=${() => { setReport(null); setMsg(game.zoo.days ? 'What will you change before the next opening day?' : 'Keep planning as long as you like. Finishing an expedition earns 2 more opening days.'); }}>Keep building</button>`
    : html`<div class="card"><div class="row" style="gap:6px">${TOOLS.map(([id, label, first]) => html`<button key=${id} class="chip" aria-pressed=${tool === id} onClick=${() => setUi({ ...ui, tool: id, hand: first, corner: null })}>${label}</button>`)}</div>
        <div class="small" style="margin-top:10px">${TOOLS.find((t) => t[0] === tool)[3]}</div>${items && html`<div class="items">${items}</div>`}</div>
      <div class="card"><b>Ticket price for each family</b><div class="prices">${[1, 2, 3, 4].map((n) => html`<button key=${n} class="chip" aria-pressed=${plan.price === n} onClick=${() => build({ price: n })}>${n}</button>`)}</div><div class="small">A higher price means fewer families come.</div></div>
      ${game.zoo.days > 0 ? html`<button class="go" onClick=${openUp}>Open the gates</button>` : html`<button class="go" onClick=${() => go('trip')}>Finish an expedition to open again</button>`}`}</div></div>`;
};
