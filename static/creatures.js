// Draws creatures as pixel art: any head, body and tail, in the colors of a power, bigger and grander at each stage.
import { GRIDS, PALETTE } from './parts.js';

export const CW = 44;
export const CH = 40;
const OX = 8, OY = 9; // where a 28-wide part sits on the 44 x 40 canvas

// M main, S shade, L light, D dark outline, A accent, E eyes, H highlight
export const POWER = {
  frost: { name: 'Frost', from: 'Antarctica', move: 'Frost', M: '#6FB7E8', S: '#3A7BC8', L: '#EEF9FF', D: '#16315C', A: '#A5F2F3', E: '#3FD0F0', H: '#A9DBF7' },
  storm: { name: 'Storm', from: 'Himalayas', move: 'Thunder', M: '#F5C93B', S: '#CC8F1B', L: '#FFF8D2', D: '#35265C', A: '#8A63E0', E: '#8A63E0', H: '#FFE680' },
  leaf: { name: 'Jungle', from: 'Madagascar', move: 'Vine', M: '#6CC05A', S: '#38873F', L: '#EFF9CF', D: '#1B3B29', A: '#F285B2', E: '#F0609C', H: '#A2DF86' },
  river: { name: 'River', from: 'Brazil', move: 'Tidal', M: '#35A9BE', S: '#1C6B8F', L: '#DDF7F1', D: '#0F2E47', A: '#FF9A66', E: '#FF8A50', H: '#7FD6DE' },
  sand: { name: 'Sand', from: 'Egypt', move: 'Sandstorm', M: '#E0A55A', S: '#AD6B32', L: '#FCEBCB', D: '#472718', A: '#36B5A5', E: '#2FC2AF', H: '#F2C98B' },
  ember: { name: 'Ember', from: 'Iceland', move: 'Blaze', M: '#EA5A2F', S: '#A62A1E', L: '#FFE4A8', D: '#3A1320', A: '#FFC02E', E: '#FFC02E', H: '#FF9460' },
  aurora: { name: 'Aurora', from: 'Norway', move: 'Aurora', M: '#4B5BC4', S: '#2F3685', L: '#E9E4FF', D: '#171A45', A: '#5CF0B0', E: '#F27BD8', H: '#8C93EE' },
  stone: { name: 'Stone', from: 'South Africa', move: 'Boulder', M: '#98A0A8', S: '#646C78', L: '#F1EEE6', D: '#2A2C38', A: '#E0559A', E: '#E0559A', H: '#C3CAD0' },
};
// Which of a power's colors each of an animal's own colors turns into.
const ROLE = {
  redpanda: { j: 'M', h: 'S', p: 'L', n: 'L', a: 'D', c: 'D' }, lemur: { i: 'M', p: 'L', a: 'D', o: 'A', l: 'A' },
  penguin: { a: 'M', p: 'L', l: 'A', o: 'A', b: 'S' }, anteater: { g: 'M', c: 'S', a: 'D', k: 'A', e: 'S' },
  axolotl: { m: 'M', k: 'A', a: 'D', p: 'L' }, platypus: { f: 'M', d: 'A', b: 'S', a: 'D', e: 'S' },
  badger: { i: 'M', a: 'S', p: 'L' }, fennec: { q: 'M', r: 'S', p: 'L', m: 'A', a: 'S' }, macaque: { s: 'M', t: 'A', p: 'L', a: 'D', k: 'S' },
  giantpanda: { p: 'L', a: 'M' }, beaver: { g: 'M', e: 'S', f: 'L', a: 'D', l: 'A', b: 'S' }, puffin: { a: 'M', p: 'L', l: 'A', o: 'A', b: 'S' },
  elephant: { w: 'M', k: 'A', d: 'S', i: 'L', p: 'L', a: 'D' }, giraffe: { q: 'M', g: 'S', c: 'A', n: 'L', a: 'D', e: 'D' },
  tiger: { x: 'M', a: 'D', p: 'L', k: 'A' }, kangaroo: { z: 'M', k: 'A', p: 'L', a: 'D', c: 'S' }, llama: { n: 'M', q: 'L', k: 'A', p: 'L', a: 'D', e: 'S' },
  toucan: { a: 'M', o: 'L', l: 'A', p: 'L', u: 'A', d: 'S', b: 'S' }, tortoise: { y: 'M', v: 'L', e: 'S', g: 'A', a: 'D' }, komodo: { s: 'M', f: 'S', r: 'L', o: 'A', a: 'D' },
  kiwi: { g: 'M', c: 'S', n: 'L', e: 'S', a: 'D' }, polarbear: { p: 'M', i: 'L', k: 'A', a: 'D' }, snowleopard: { i: 'M', d: 'S', p: 'L', k: 'A', a: 'D' },
  camel: { r: 'M', g: 'S', q: 'L', e: 'D', a: 'D' },
};
const EYES = {
  redpanda: [8, 10], lemur: [8, 11], penguin: [9, 10], anteater: [9, 8], axolotl: [9, 10], platypus: [8, 9],
  badger: [8, 11], fennec: [9, 9], macaque: [9, 10], giantpanda: [8, 10], beaver: [8, 9], puffin: [8, 10],
  elephant: [7, 8], giraffe: [8, 8], tiger: [8, 9], kangaroo: [8, 8], llama: [8, 7], toucan: [8, 8], tortoise: [8, 10], komodo: [7, 7],
  kiwi: [8, 8], polarbear: [8, 9], snowleopard: [8, 9], camel: [8, 7],
};
const TOP = {
  redpanda: 6, lemur: 7, penguin: 7, anteater: 5, axolotl: 7, platypus: 6,
  badger: 7, fennec: 7, macaque: 6, giantpanda: 6, beaver: 7, puffin: 6,
  elephant: 6, giraffe: 7, tiger: 7, kangaroo: 7, llama: 5, toucan: 7, tortoise: 9, komodo: 6, kiwi: 7, polarbear: 7, snowleopard: 7, camel: 5,
};
const partPx = (slot, k) => { const [y0, rows] = GRIDS[slot + '-' + k], r = []; rows.forEach((row, j) => [...row].forEach((c, i) => { if (c !== '.') r.push([i, y0 + j, c]); })); return r; };
export const uri = (g, x0, y0, w, h) => { let o = ''; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = g[(y + y0) * CW + x + x0]; if (!c) continue; let n = 1; while (x + n < w && g[(y + y0) * CW + x + x0 + n] === c) n++; o += '<path fill="' + c + '" d="M' + x + ' ' + y + 'h' + n + 'v1h-' + n + 'z"/>'; x += n - 1; } return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + w * 8 + '" height="' + h * 8 + '" viewBox="0 0 ' + w + ' ' + h + '" shape-rendering="crispEdges">' + o + '</svg>'); };
export const paint = (c, only) => {
const P = POWER[c.power], out = Array(CW * CH).fill(null), art = c.art || {}, st = c.stage || 1;
let g = Array(CW * CH).fill(null);
const layer = (f) => { g = Array(CW * CH).fill(null); f(); outline(); g.forEach((v, i) => { if (v) out[i] = v; }); };
const put = (x, y, col) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < CW && y < CH) g[y * CW + x] = col; };
const both = (x, y, col) => { put(x, y, col); put(CW - 1 - x, y, col); };
const outline = () => { const e = g.slice(); for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (!e[y * CW + x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => x + a >= 0 && x + a < CW && y + b >= 0 && y + b < CH && e[(y + b) * CW + x + a])) g[y * CW + x] = P.D; };
const wing = (big) => { const n = big ? 12 : 7; for (let i = 0; i < n; i++) { const top = 24 - i * (big ? 1.15 : .8) + (i > n - 3 ? (i - n + 3) * 2 : 0), len = (big ? 9 : 6) - i * .35 + (i % 3 === 2 ? 2.5 : i % 3 === 1 ? 1 : 0); for (let j = 0; j < len; j++) both(13 - i, top + j, j < 2 ? P.S : i % 3 === 0 ? P.S : j > len - 2 ? P.L : P.A); } };
const spike = (cx, by, h, w, lean) => { for (let j = 0; j < h; j++) { const half = w * (1 - j / h) / 2, mx = cx + lean * j; for (let x = Math.ceil(mx - half); x <= mx + half; x++) put(x, by - j, x < mx ? P.L : P.A); } };
const crest = () => {
const by = TOP[c.head] + OY, k = Math.min(st - 1, 2);
if (c.power === 'frost') { spike(21.5, by, 4 + k * 2, 3, 0); spike(17.5, by + 1, 3 + k * 1.5, 3, -.35); spike(25.5, by + 1, 3 + k * 1.5, 3, .35); }
if (c.power === 'ember') { [[21.5, 5 + k * 2, 5, 0], [18, 3 + k * 2, 4, -.2], [25, 4 + k * 2, 4, .25]].forEach(([x, h, w, l]) => { for (let j = 0; j < h; j++) { const half = w * (1 - (j / h) ** 1.6) / 2, mx = x + l * j + (j % 3 === 2 ? .6 : 0); for (let q = Math.ceil(mx - half); q <= mx + half; q++) put(q, by - j, j < h * .45 && Math.abs(q - mx) < 1.2 ? P.A : P.M); } }); }
if (c.power === 'storm') { const n = 6 + k * 2; for (let j = 0; j < n; j++) { const z = j < n / 2 ? j * .9 : j * .9 - 2; for (let q = 0; q < 3 - (j > n - 3 ? 1 : 0); q++) both(16 - z - q + 1, by + 1 - j, q ? P.A : P.L); } }
if (c.power === 'leaf') { [[-1, 5 + k], [1, 5 + k]].forEach(([s, n]) => { for (let i = 0; i < n; i++) { const w = i === 0 || i === n - 1 ? 1 : 3; for (let q = 0; q < w; q++) put((s < 0 ? 21 : 22) + s * i, by - 2 - i * .5 - q + (w - 1) / 2, q === 1 ? P.S : P.M); } }); both(21, by, P.S); both(21, by - 1, P.S); if (st > 1) for (const [x, y] of [[0, -1], [-1, 0], [-1, -1], [0, 0], [0, -2]]) both(21 + x, by - 3 + y, y === -1 && x === 0 ? P.L : P.A); }
if (c.power === 'river') { const n = 5 + k * 2; for (let j = 0; j < n; j++) for (let q = 0; q < 6 - j * .7; q++) put(20 + j * .8 + q, by - j, (q + j) % 3 ? P.A : P.L); }
if (c.power === 'sand') { const n = 5 + k * 2; for (let j = 0; j < n; j++) { const x = 16 - Math.sin(j / n * 2.6) * 3; both(x, by + 1 - j, j > n - 3 ? P.A : P.L); if (j < n - 1) both(x + 1, by + 1 - j, P.A); } }
if (c.power === 'aurora') { const n = 5 + k * 2; for (let q = -5; q <= 5; q++) { const h = n - Math.abs(q) * .7 + Math.sin(q * 1.4) * 1.5; for (let j = 0; j < h; j++) put(21.5 + q, by - j, j > h - 2 ? P.L : (q + 12) % 3 === 0 ? P.E : P.A); } }
if (c.power === 'stone') { [[-6, 3 + k], [-2, 4 + k * 2], [2, 4 + k * 2], [6, 3 + k]].forEach(([x, h], i) => { for (let j = 0; j < h; j++) for (let q = -1; q <= 1; q++) if (j < h - 1 || q === 0) put(21.5 + x + q * (i < 2 ? 1 : -1), by + 1 - j, j > h - 3 ? P.A : q < 0 ? P.H : q ? P.S : P.M); }); }
};
const part = (slot) => {
if (art[slot]) return;
const k = c[slot], px = partPx(slot, k);
px.forEach(([x, y, ch]) => put(x + OX, y + OY, P[ROLE[k][ch] || 'S']));
const inPart = new Set(px.map(([x, y]) => x + ',' + y));
px.forEach(([x, y, ch]) => { if (ROLE[k][ch] !== 'M') return; if (!inPart.has(x + ',' + (y - 1))) put(x + OX, y + OY, P.H); else if (!inPart.has(x + ',' + (y + 1)) || !inPart.has((x + 1) + ',' + y)) put(x + OX, y + OY, P.S); });
};
const eyes = () => { const [x, y] = EYES[c.head]; ['.DD.', 'DWDD', 'DWED', 'DEED', '.DD.'].forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; const col = ch === 'W' ? '#FFFFFF' : ch === 'D' ? P.D : P.E; put(x + OX + i, y + OY - 1 + j, col); put(CW - 1 - x - OX - (ch === 'W' ? 2 : i), y + OY - 1 + j, col); })); };
if (only) layer(() => { if (only !== 'power') part(only); if (only === 'head' && !art.head) eyes(); if (only === 'power') { c = { ...c, head: 'platypus' }; for (let y = 0; y < 7; y++) for (let x = -7 + (y < 2 ? 2 - y : 0); x <= 8 - (y < 2 ? 2 - y : 0); x++) put(21 + x, TOP.platypus + OY + y, y > 4 ? P.S : P.M); crest(); } });
else {
if (st > 1) layer(() => wing(st > 2));
layer(() => part('tail'));
layer(() => { part('body'); if (!art.body && st > 1) [[21, 0], [22, 0], [20, 1], [21, 1], [22, 1], [23, 1], [21, 2], [22, 2]].forEach(([x, y]) => put(x, y + 21 + OY, y === 1 && x === 21 ? P.L : P.A)); });
if (!art.head) layer(crest);
layer(() => { part('head'); if (!art.head) eyes(); });
g = out;
if (st > 3) { const e = g.slice(); for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (!e[y * CW + x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => x + a >= 0 && x + a < CW && y + b >= 0 && y + b < CH && e[(y + b) * CW + x + a])) put(x, y, '#FFD84A'); }
if (st > 2) [[4, 5], [39, 8], [5, 34], [39, 34], [11, 4], [32, 3]].forEach(([x, y]) => { put(x, y, P.L); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => put(x + a, y + b, P.A)); });
}
g = out;
['tail', 'body', 'head'].forEach((slot) => { if (art[slot] && (!only || only === slot)) Object.entries(art[slot]).forEach(([k, col]) => { const [x, y] = k.split(',').map(Number); put(x, y, col); }); });
return out;
};
const CACHE = new Map();
export const pic = (c, only) => { const box = !only ? [0, 0, CW, CH] : { head: [9, 9, 26, 22], body: [12, 24, 20, 16], tail: only === 'tail' && ['penguin', 'puffin'].includes(c.tail) ? [8, 24, 28, 14] : [22, 22, 16, 18], power: [10, 3, 24, 20] }[only], k = JSON.stringify([c.power, c.head, c.body, c.tail, only ? 1 : c.stage || 1, c.art || 0, only || 0]); if (!CACHE.has(k)) { if (CACHE.size > 300) CACHE.clear(); CACHE.set(k, uri(paint(c, only), ...box)); } return CACHE.get(k); };


// The real animal, in its own colors.
const REAL = new Map();
export const animalPic = (id, slot) => {
  const k = id + (slot || '');
  if (!REAL.has(k)) {
    const g = Array(CW * CH).fill(null);
    for (const s of slot ? [slot] : ['tail', 'body', 'head']) for (const [x, y, c] of partPx(s, id)) g[(y + OY) * CW + x + OX] = PALETTE[c];
    REAL.set(k, uri(g, 10, 9, 26, 30));
  }
  return REAL.get(k);
};
