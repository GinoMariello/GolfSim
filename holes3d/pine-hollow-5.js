// Pine Hollow 5 — "Hollow Bend": short par 4 swinging hard left around a pine-clad knoll.
// Inside the corner the ground climbs into a wooded hill with a granite outcrop; the fairway
// tilts right toward the big bunker, and the green sits on a quiet shelf tucked behind the hill.
Hole3D.register('Pine Hollow', 5, (() => {
  const g = (x, s) => Math.exp(-(x * x) / (2 * s * s));
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

  function raw(a, o) {
    let z = 0;
    z += 16 * g(a - 195, 34) * g(o + 62, 20);          // wooded hill on the inside of the dogleg
    z += 5 * g(a - 260, 30) * g(o + 40, 18);           // shoulder of the hill screening the green
    z += 4 * ss(150, 320, a);                          // gentle climb to the green shelf
    z -= 0.07 * o * g(a - 215, 45) * ss(-60, 0, o);    // fairway falls right toward the bunker
    z -= 3 * ss(35, 70, o);                            // hollow off the right edge
    z += 1.2 * Math.sin(a / 29) * Math.cos(o / 17) * ss(20, 60, a); // rolling ground
    return z;
  }
  const TEE = raw(3, 0), GREEN = raw(345, 0);
  function elevation(a, o) {
    const wt = 1 - ss(8, 30, Math.hypot(a - 3, o));
    const wg = 1 - ss(15, 34, Math.hypot(a - 345, o));
    let z = raw(a, o);
    z += (TEE - z) * wt;
    z += (GREEN - z) * wg;
    return z;
  }

  // deterministic RNG (mulberry32)
  let s = 0x5eed05;
  const rnd = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const kind = (p) => (rnd() < p ? 'pine' : rnd() < 0.6 ? 'oak' : 'birch');
  const clearOf = (a, o) =>
    Math.hypot(a - 345, o) > 18 && Math.hypot(a - 215, o - 25) > 14 && !(a < 12 && Math.abs(o) < 10) &&
    !(a > 140 && Math.abs(o) < 24) && !(a > 175 && a < 245 && o > -32 && o < 0);

  const trees = [];
  const add = (a, o, h, k) => { if (trees.length < 400 && clearOf(a, o)) trees.push([+a.toFixed(1), +o.toFixed(1), +h.toFixed(1), k]); };
  // outer forest walls both sides
  for (let a = -15; a <= 380; a += 7) for (const side of [-1, 1]) for (let r = 0; r < 2; r++) {
    add(a + rnd() * 5, side * (48 + r * 10 + rnd() * 8), 11 + rnd() * 10, kind(0.8));
  }
  // tall pines guarding the inside corner — cut it and you're in timber
  for (let i = 0; i < 70; i++) {
    const a = 120 + rnd() * 110, o = -26 - rnd() * 20;
    add(a, o, 20 + rnd() * 10, rnd() < 0.9 ? 'pine' : 'oak');
  }
  // scattered specimens in the rough off the tee and behind the green
  for (let i = 0; i < 25; i++) add(20 + rnd() * 110, (rnd() < 0.5 ? -1 : 1) * (26 + rnd() * 18), 8 + rnd() * 8, kind(0.4));
  for (let i = 0; i < 20; i++) add(362 + rnd() * 16, -40 + rnd() * 80, 10 + rnd() * 12, kind(0.7));

  // granite outcrop on the hillside
  const rocks = [];
  for (let i = 0; i < 18; i++) {
    const a = 190 + rnd() * 30, o = -52 - rnd() * 14;
    rocks.push([+a.toFixed(1), +o.toFixed(1), +(0.8 + rnd() * 3.5).toFixed(1)]);
  }

  // cart path down the right rough, skirting outside the bunker
  const path = [[4, 9], [14, 22], [40, 30], [90, 32], [150, 34], [190, 38], [215, 40], [240, 38], [280, 34], [320, 30], [340, 22]];

  return {
    name: 'Hollow Bend',
    guide: 'Sharp dogleg left. Tall pines on the hill guard the corner, so cutting it is a gamble. Play ~200 yd to the right-center, short of the bunker the fairway tilts toward, leaving a wedge into the tucked green.',
    time: 'noon',
    elevation, trees, rocks, path,
  };
})());
