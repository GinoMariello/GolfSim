// Pine Hollow 3 — par 5 dogleg left that drops into a creek hollow at 420 yd, then climbs to a perched green.
(() => {
  const LEN = 510;
  const sstep = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const raw = (a, o) =>
    2.5 * Math.sin(a / 85 + 0.4) + 1.6 * Math.sin(o / 33 + a / 150) + 1.1 * Math.sin(a / 47 - o / 61 + 1.3)
    + 0.0022 * o * o                                   // hollow: fairway runs along the valley floor
    + 0.9 * Math.max(0, -o) / 70 * Math.sin(a / 60)    // knobs on the left hillside
    - 7.5 * Math.exp(-(((a - 420) / 24) ** 2))         // creek valley
    + 4 * sstep(440, 490, a);                          // banks climbing to the green
  const zPin = raw(LEN, 0), zTee = raw(3, 0);
  const elevation = (along, off) => {
    const dp = Math.hypot(along - LEN, off), dt = Math.hypot(along - 3, off);
    let z = raw(along, off);
    z = zPin + (z - zPin) * sstep(15, 34, dp);
    z = zTee + (z - zTee) * sstep(8, 24, dt);
    return z;
  };

  // deterministic PRNG
  let s = 31337;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const free = (a, o, pad) => {
    const ao = Math.abs(o);
    if (Math.hypot(a - LEN, o) < 13 + pad) return false;
    if (a < 10 + pad && ao < 8 + pad) return false;
    if (a > 140 - pad && a < LEN && ao < 17 + pad) return false;
    if (Math.abs(a - 420) < 12 + pad && ao < 40 + pad) return false;
    if (Math.hypot(a - 270, o - 22) < 9 + pad) return false;
    if (Math.hypot(a - 490, o + 14) < 6 + pad) return false;
    return a >= -20 && a <= LEN + 40 && ao <= 70;
  };

  const trees = [];
  const add = (a, o, h, k) => { if (trees.length < 400 && free(a, o, 3)) trees.push([+a.toFixed(1), +o.toFixed(1), +h.toFixed(1), k]); };
  // forest walls both sides, clumped with gaps
  for (const side of [-1, 1]) for (let a = -18; a <= LEN + 38; a += 7 + rnd() * 6) {
    if (Math.sin(a / 37 + side * 2) > 0.82) continue; // natural gaps
    const n = 2 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const o = side * (46 + rnd() * 23), r = rnd();
      add(a + rnd() * 5, o, 14 + rnd() * 12, r < 0.8 ? 'pine' : r < 0.92 ? 'oak' : 'birch');
    }
  }
  // behind the green
  for (let o = -40; o <= 40; o += 6 + rnd() * 4) add(LEN + 26 + rnd() * 12, o, 15 + rnd() * 10, rnd() < 0.85 ? 'pine' : 'oak');
  // tall sentinels guarding the inside of the dogleg
  for (let i = 0; i < 14; i++) add(215 + rnd() * 60, -(24 + rnd() * 18), 25 + rnd() * 5, 'pine');
  // birches and oaks lining the creek banks
  for (const a0 of [398, 442]) for (let o = -44; o <= 44; o += 5 + rnd() * 4) {
    if (Math.abs(o) < 20) continue;
    add(a0 + (rnd() - 0.5) * 6, o, 9 + rnd() * 7, rnd() < 0.6 ? 'birch' : 'oak');
  }
  // scattered rough clumps
  for (let i = 0; i < 40; i++) {
    const a = 20 + rnd() * 470, o = (rnd() < 0.5 ? -1 : 1) * (24 + rnd() * 18);
    add(a, o, 10 + rnd() * 12, rnd() < 0.7 ? 'pine' : 'oak');
  }

  const rocks = [];
  const rock = (a, o, sz) => { if (rocks.length < 60 && free(a, o, 1.5)) rocks.push([+a.toFixed(1), +o.toFixed(1), +sz.toFixed(1)]); };
  for (const a0 of [405, 435]) for (let o = -44; o <= 44; o += 3 + rnd() * 4) rock(a0 + (rnd() - 0.5) * 3, o, 0.6 + rnd() * 1.6);
  for (let o = 42; o <= 60; o += 4) { rock(412 + rnd() * 16, o, 0.8 + rnd() * 2); rock(412 + rnd() * 16, -o, 0.8 + rnd() * 2); }
  for (const [a, o] of [[120, -52], [330, 55], [250, -58], [470, 50]]) for (let i = 0; i < 3; i++) rock(a + rnd() * 6, o + rnd() * 5, 1.5 + rnd() * 3.5);

  // cart path down the right side, across a creek bridge, up beside the green
  const path = [];
  for (let a = 4; a <= 500; a += 12) {
    const o = a < 30 ? 10 + a * 0.75 : 33 + 3 * Math.sin(a / 70) + (Math.abs(a - 270) < 25 ? 3 : 0);
    path.push([a, +o.toFixed(1)]);
  }
  path.push([506, 26]);

  Hole3D.register('Pine Hollow', 3, {
    name: 'Creek Hollow',
    guide: 'Draw it past the tall pines at the left corner. From there, either lay up short of the creek at 408 for a wedge, or carry 432 with a fairway wood to reach the raised green. Miss right, not into the left bunker.',
    time: 'noon',
    elevation, trees, rocks, path,
  });
})();
