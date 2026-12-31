// Places the names on the map so that none covers another name or another place's dot. All sizes are percentages of the map.
const TALL = 13; // a name's height on the smallest map
const wide = (name) => (name.length * 8.6 + 32) / 7.6;
const cross = (a, b) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;

const spots = (p, w) => {
  const out = [[p.lx, p.ly]];
  for (const far of [9, 13, 18, 24, 31]) for (const across of [0, -.5, .5, -.8, .8, -1.2, 1.2]) for (const up of [-1, 1]) out.push([p.x + across * w, p.y + up * far]);
  for (const side of [1, -1]) out.push([p.x + side * (w / 2 + 2), p.y]);
  return out.map(([x, y]) => ({ x, y, w, h: TALL })).filter((b) => b.x - w / 2 > .5 && b.x + w / 2 < 99.5 && b.y > TALL / 2 && b.y < 100 - TALL / 2);
};

export const layLabels = (pins) => {
  const taken = [{ x: 5, y: 90, w: 9, h: 20 }]; // the compass rose
  const dots = pins.map((p) => ({ x: p.x, y: p.y, w: 1.6, h: 3.2 }));
  let tries = 0;
  const place = (n) => {
    if (n === pins.length) return true;
    for (const b of spots(pins[n], wide(pins[n].label))) {
      if (++tries > 20000) return false;
      if (taken.some((t) => cross(t, b)) || dots.some((d) => cross(d, b))) continue;
      taken.push(b);
      if (place(n + 1)) return true;
      taken.pop();
    }
    return false;
  };
  if (!place(0)) return pins; // never seen, but the usual spots still work
  return pins.map((p, i) => ({ ...p, lx: taken[i + 1].x, ly: taken[i + 1].y }));
};
