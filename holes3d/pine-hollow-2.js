// Pine Hollow #2 — elevated tee drops across a wooded hollow to a shelf green.
(() => {
  const LEN = 165;
  const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const gs = (x, s) => Math.exp(-(x * x) / (2 * s * s));
  const raw = (a, o) => {
    const tee = 9 * (1 - ss(10, 70, a));                              // tee hill falls away
    const hollow = -4.5 * gs(a - 95, 22) * gs(o + 4, 38);              // the hollow
    const shelf = 2 * ss(120, 150, a) - 1.5 * ss(190, 205, a);         // green shelf, falls off behind
    const sides = 6 * ss(38, 68, Math.abs(o)) * (0.8 + 0.3 * Math.sin(a / 23 + (o > 0 ? 1 : 3)));
    const roll = 0.8 * Math.sin(a / 17 + o / 21) + 0.5 * Math.sin(o / 9 - a / 31);
    return tee + hollow + shelf + sides + roll * ss(10, 30, Math.abs(o) + Math.max(0, a - 10));
  };
  const elevation = (a, o) => {
    let z = raw(a, o);
    const d = Math.hypot(a - LEN, o);
    const gz = raw(LEN, 0) + 0.025 * (LEN - a) + 0.01 * o;           // gentle back-to-front tilt
    z += (gz - z) * (1 - ss(15, 24, d));
    const td = Math.max(Math.abs(a - 3) - 6, 0, Math.abs(o) - 7);      // tee box pad
    z += (raw(3, 0) - z) * (1 - ss(0, 8, td));
    return z;
  };

  let seed = 2027;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const trees = [];
  const add = (a, o, h, k) => { if (!(a < 9 && Math.abs(o) < 8) && a >= -20 && a <= LEN + 40 && Math.abs(o) <= 70 && trees.length < 400) trees.push([+a.toFixed(1), +o.toFixed(1), +h.toFixed(1), k]); };
  // Dense pine walls both sides, with a few gaps and clusters.
  for (let a = -18; a <= LEN + 38; a += 4.5) for (const side of [-1, 1]) {
    if (side < 0 && a > 70 && a < 88) continue;                     // gap: view into the hollow
    const n = 2 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const o = side * (47 + rnd() * 22), r = rnd();
      add(a + (rnd() - 0.5) * 4, o, 12 + rnd() * 14, r < 0.8 ? 'pine' : r < 0.92 ? 'oak' : 'birch');
    }
  }
  // Behind the green: backdrop of tall pines.
  for (let i = 0; i < 30; i++) add(LEN + 24 + rnd() * 15, (rnd() - 0.5) * 90, 16 + rnd() * 12, 'pine');
  // Specimens framing the green and a birch stand in the hollow's left gap.
  [[140, -34, 18, 'oak'], [150, 33, 16, 'oak'], [182, -26, 22, 'pine'], [180, 28, 20, 'pine'], [128, 38, 9, 'birch']]
    .forEach(t => add(...t));
  for (let i = 0; i < 9; i++) add(72 + rnd() * 16, -40 - rnd() * 14, 8 + rnd() * 6, 'birch');
  // Behind the tee.
  for (let i = 0; i < 16; i++) add(-12 - rnd() * 8, (rnd() - 0.5) * 60, 14 + rnd() * 10, 'pine');

  const rocks = [];
  [[60, -38], [64, -42], [105, 41], [110, 44], [-8, 16]].forEach(([a, o]) => {
    for (let i = 0; i < 3; i++) rocks.push([a + (rnd() - 0.5) * 5, o + (rnd() - 0.5) * 4, 0.8 + rnd() * 2.4]);
  });

  const path = [];
  for (let a = 0; a <= LEN; a += 15) path.push([a, 28 + 6 * Math.sin(a / 40) + (a > 120 ? 2 : 0)]);

  Hole3D.register('Pine Hollow', 2, {
    name: 'The Hollow',
    guide: 'Downhill from a pine-ringed perch: take one less club. The hollow swallows anything short, sand guards front-left and right, and the green tilts back to front, so leave it below the hole.',
    time: 'morning',
    elevation, trees, rocks, path,
  });
})();
