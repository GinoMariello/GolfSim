// Pine Hollow 4 — "Blind Ridge": long straight par 4 over a blind crest, down into a pine amphitheater green.
(() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const g = x => Math.exp(-x * x);
  const PIN = 410;

  function elevation(a, o) {
    const ao = Math.abs(o);
    // crest at ~195 yd hides the landing zone, then the hole tumbles ~9 yd down to the green
    let z = 7 * g((a - 195) / 85) - 6 * ss(240, 395, a);
    // gentle fairway rumples, faded out at the tee and the green
    z += 0.7 * Math.sin(a / 23) * Math.cos(o / 19) * ss(15, 60, a) * (1 - ss(365, 392, a));
    // wooded banks rising out of the rough, swelling and dipping along the hole
    z += (4 + 1.5 * Math.sin(a / 37 + (o > 0 ? 1.3 : 0))) * ss(28, 68, ao);
    // amphitheater bowl around the green
    const d = Math.hypot(a - PIN, o);
    z += 7 * ss(20, 62, d) * g((a - PIN) / 70);
    return z;
  }

  // deterministic RNG
  let s = 4004;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

  const ok = (a, o) => {
    const ao = Math.abs(o);
    if (ao < 22 && a > -10 && a < 445) return false;           // fairway / tee / carry
    if (Math.hypot(a - 250, o - 18) < 13) return false;          // fairway bunker
    if (Math.hypot(a - 395, o + 15) < 10) return false;          // greenside bunker
    if (Math.hypot(a - PIN, o) < 20) return false;               // green
    if (o < -24 && o > -44 && a > -5 && a < 405) return false;   // cart path corridor (left)
    return a >= -20 && a <= 450 && ao <= 70;
  };

  const trees = [];
  const add = (a, o, h, k) => { if (trees.length < 400 && ok(a, o)) trees.push([+a.toFixed(1), +o.toFixed(1), +h.toFixed(1), k]); };
  const kind = r => r < 0.78 ? 'pine' : r < 0.92 ? 'oak' : 'birch';

  // main forest walls on both sides, with clearings
  for (let a = -18; a <= 448; a += 7) {
    for (const side of [-1, 1]) {
      const gap = Math.sin(a / 41 + side) > 0.82;                 // occasional clearings
      for (let row = 0; row < 3; row++) {
        if (gap && row < 2) continue;
        const o = side * (47 + row * 8 + rnd() * 6);
        add(a + rnd() * 6 - 3, o, 12 + rnd() * 14 + row * 2, kind(rnd()));
      }
    }
  }
  // clusters creeping into the right rough
  for (const [ca, co] of [[120, 32], [205, 38], [300, 34], [355, 30]])
    for (let i = 0; i < 6; i++) add(ca + rnd() * 16 - 8, co + rnd() * 10 - 4, 8 + rnd() * 12, kind(rnd() * 1.1));
  // birch stand by the tee and a few left of the path
  for (let i = 0; i < 6; i++) add(-12 + rnd() * 10, -14 - rnd() * 8, 9 + rnd() * 5, 'birch');
  for (let i = 0; i < 6; i++) add(60 + i * 55 + rnd() * 10, -45 - rnd() * 3, 10 + rnd() * 8, 'oak');
  // backdrop behind the green
  for (let o = -60; o <= 60; o += 6) add(438 + rnd() * 10, o + rnd() * 3, 16 + rnd() * 12, 'pine');

  const rocks = [];
  for (const [a, o, sz] of [[190, 42, 3.5], [196, 46, 2], [430, -30, 4.5], [436, -24, 2.5], [428, 28, 3], [70, 40, 2.5], [280, -50, 3.5], [340, 50, 4]])
    rocks.push([a, o, sz]);

  const path = [];
  for (let a = 4; a <= 400; a += 12) path.push([a, -(26 + 6 * ss(0, 60, a) + 3 * Math.sin(a / 45) - 4 * ss(340, 400, a))]);
  path.push([408, -24]);

  Hole3D.register('Pine Hollow', 4, {
    name: 'Blind Ridge',
    guide: 'Drive over the crest at 200, favoring the left half to stay clear of the bunker at 250 right. The fairway runs downhill to the bowl, so club down and land it right of the front-left trap.',
    time: 'noon',
    elevation, trees, rocks, path,
  });
})();
