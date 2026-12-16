// Pine Hollow 1 — elevated tee drops into a hollow, climbs to a corner ridge, then up to a perched green.
(() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const g = (x, w) => Math.exp(-(x / w) * (x / w));
  const LEN = 380;

  function raw(a, o) {
    const ao = Math.abs(o);
    let z = 6 * (1 - ss(0, 130, a))          // elevated tee falling away
      - 2 * g(a - 140, 30)                   // the hollow
      + 2.5 * ss(130, 260, a)                // climb to the corner
      + 3 * ss(300, 352, a)                  // plateau under the green
      - 2.5 * ss(395, 420, a);               // falls away behind the green
    z += 9 * ss(28, 70, ao) * (0.8 + 0.2 * Math.sin(a / 37 + o / 19)); // banks rising into the pines
    z += 1.4 * g(ao - 24, 5) * (0.6 + 0.4 * Math.sin(a / 23 + (o > 0 ? 1 : 0))); // framing mounds
    z += 0.6 * Math.sin(a / 41) * Math.cos(o / 29);                   // gentle roll
    return z;
  }
  const teeZ = raw(3, 0), greenZ = raw(LEN, 0);

  function elevation(a, o) {
    let z = raw(a, o);
    const wg = 1 - ss(14, 24, Math.hypot(a - LEN, o));
    z += (greenZ - z) * wg;   // flat perched green
    const wt = 1 - ss(9, 18, Math.hypot(Math.max(0, a - 6, -a), Math.max(0, Math.abs(o) - 5)));
    z += (teeZ - z) * wt;                                // level tee box
    return z;
  }

  let s = 1234567;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pathOff = a => a < 360 ? -34 + 3 * Math.sin(a / 60) : -34 + (a - 360) * 0.6;
  const blocked = (a, o) =>
    Math.hypot(a - LEN, o) < 16 ||
    Math.hypot(a - 240, o + 20) < 11 || Math.hypot(a - 370, o - 14) < 9 ||
    (a < 11 && Math.abs(o) < 9) ||
    (a > 140 && a < LEN && Math.abs(o) < 21) ||
    Math.abs(o - pathOff(a)) < 4;

  const trees = [];
  const add = (a, o, h, k) => { if (trees.length < 400 && !blocked(a, o) && a >= -20 && a <= LEN + 40 && Math.abs(o) <= 70) trees.push([+a.toFixed(1), +o.toFixed(1), +h.toFixed(1), k]); };
  const kind = () => { const r = rnd(); return r < 0.78 ? 'pine' : r < 0.9 ? 'oak' : 'birch'; };
  // Specimen trees guarding the inside of the dogleg (right) — blocks the cut.
  [[200, 26, 26, 'pine'], [214, 30, 28, 'pine'], [226, 25, 24, 'oak'], [190, 36, 22, 'pine'], [238, 34, 27, 'pine']]
    .forEach(t => add(...t));
  // Lone oak on the left past the corner bunker framing the green approach.
  add(285, -38, 20, 'oak');
  // Behind the green.
  for (let o = -40; o <= 40; o += 5 + rnd() * 4) add(LEN + 22 + rnd() * 16, o, 14 + rnd() * 14, kind());
  // Dense forest walls with clusters and gaps.
  for (const side of [-1, 1]) {
    for (let a = -18; a <= LEN; a += 4.5 + rnd() * 4) {
      if (Math.sin(a / 29 + side * 2) > 0.85) continue;          // natural gaps
      const n = 2 + Math.floor(rnd() * 3);
      for (let i = 0; i < n; i++) add(a + rnd() * 3, side * (46 + rnd() * 23), 13 + rnd() * 15, kind());
    }
    // Scattered edge trees in the rough.
    for (let a = 20; a <= LEN; a += 14 + rnd() * 16) add(a, side * (32 + rnd() * 12), 9 + rnd() * 10, rnd() < 0.5 ? 'birch' : 'oak');
  }

  const rocks = [];
  for (const [a, o, n] of [[95, 52, 4], [150, -55, 3], [275, 58, 4], [330, -60, 3], [405, 30, 2]])
    for (let i = 0; i < n; i++) rocks.push([a + rnd() * 8, o + (rnd() - 0.5) * 8, 0.8 + rnd() * 2.6]);

  const path = [];
  for (let a = 4; a <= 392; a += 12) path.push([a, a < 10 ? -12 : +pathOff(a).toFixed(1)]);

  Hole3D.register('Pine Hollow', 1, {
    name: 'First Ascent',
    guide: 'Drop the drive from the high tee into the dip, left-center to open the dogleg right. The tall pines at the corner punish the cut. Climb the hill with an extra club; the perched green slips away long.',
    time: 'morning',
    elevation,
    trees,
    rocks,
    path,
  });
})();
