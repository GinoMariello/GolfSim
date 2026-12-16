// Pine Hollow 7 — "The Long Ascent": par 5 climbing in terraces to a ridge-top green, dogleg right at 300.
(() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const gauss = (a, o, ca, co, ra, ro) => Math.exp(-((a - ca) ** 2) / (ra * ra) - ((o - co) ** 2) / (ro * ro));
  let seed = 7707;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const raw = (a, o) => {
    const climb = 6 * ss(110, 170, a) + 6 * ss(225, 285, a) + 8 * ss(375, 445, a);   // three terraces up the hill
    const ridge = ss(250, 360, a);                                                    // second half rides a ridge
    const fallR = -ridge * 9 * ss(12, 68, o) - ridge * 3 * ss(20, 70, -o);            // ground drops away right, a little left
    const hollow = -4 * gauss(a, o, 70, -58, 45, 16) - 3 * gauss(a, o, 180, 60, 40, 14); // wooded hollows beside the climb
    const roll = 0.7 * Math.sin(a / 37 + 1.3) * Math.cos(o / 23) + 0.4 * Math.sin(a / 19 - o / 29);
    return climb + fallR + hollow + roll;
  };
  const GZ = raw(535, 0), TZ = raw(3, 0);
  const elevation = (a, o) => {
    const dg = Math.hypot(a - 535, o), dt = Math.hypot(Math.max(0, a - 6, -a), Math.max(0, Math.abs(o) - 5));
    let z = raw(a, o);
    z += (GZ - z) * (1 - ss(14, 30, dg));   // flat ridge-top green
    z += (TZ - z) * (1 - ss(1, 14, dt));     // level tee box
    return z;
  };

  const trees = [];
  const kind = () => { const r = rnd(); return r < 0.72 ? 'pine' : r < 0.88 ? 'oak' : 'birch'; };
  for (const side of [-1, 1]) {
    for (let a = -16; a <= 572; a += 4 + rnd() * 5) {
      if (Math.sin(a / 23 + side) > 0.82) continue;                     // natural gaps in the wall
      const rows = 1 + Math.floor(rnd() * 3);
      for (let k = 0; k < rows && trees.length < 330; k++) {
        const o = side * (48 + k * 7 + rnd() * 5);
        if (Math.abs(o) > 69) continue;
        trees.push([+a.toFixed(1), +o.toFixed(1), +(12 + rnd() * 14).toFixed(1), kind()]);
      }
    }
  }
  // clusters creeping into the rough
  for (const [ca, co] of [[95, -36], [205, 34], [360, -38], [420, 37], [470, -35], [60, 32]])
    for (let i = 0; i < 6; i++) trees.push([+(ca + (rnd() - 0.5) * 18).toFixed(1), +(co + (rnd() - 0.5) * 8).toFixed(1), +(9 + rnd() * 12).toFixed(1), kind()]);
  trees.push([272, 27, 29, 'pine']);                                    // lone sentinel pine guarding the corner

  const rocks = [];
  for (let i = 0; i < 18; i++) rocks.push([+(320 + rnd() * 190).toFixed(1), +(46 + rnd() * 18).toFixed(1), +(1 + rnd() * 3.5).toFixed(1)]);
  for (let i = 0; i < 6; i++) rocks.push([+(390 + rnd() * 120).toFixed(1), +(-40 - rnd() * 10).toFixed(1), +(0.8 + rnd() * 2).toFixed(1)]);

  const path = [];
  for (let a = 4; a <= 540; a += 12) path.push([a, a < 20 ? 10 + a : 31 + 4 * Math.sin(a / 60)]);

  Hole3D.register('Pine Hollow', 7, {
    name: 'The Long Ascent',
    guide: 'Three terraces climb to a ridge-top green. Drive left-center short of the corner bunker, lay up on the upper shelf, then favor the left: the ridge falls away right, past the greenside sand.',
    time: 'evening',
    elevation, trees, rocks, path,
  });
})();
