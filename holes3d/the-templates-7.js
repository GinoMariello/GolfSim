// The Templates 7 — "Punchbowl": the fairway climbs gently to a rim, and the green sits in a hollow that feeds misses back in.
(() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const g = x => Math.exp(-x * x);
  const PIN = 360, FLOOR = 0.6, RIM = 4.4;

  function elevation(a, o) {
    const ao = Math.abs(o), d = Math.hypot(a - PIN, o);
    // general land: level tee, fairway climbing ~5 yd to the rim line, rough banks rising at the sides
    let far = 5 * ss(30, 322, a) + 2.2 * ss(30, 62, ao) * (1 + 0.3 * Math.sin(a / 41 + (o > 0 ? 1 : 0)));
    far += 0.5 * Math.sin(a / 27) * Math.cos(o / 17) * ss(20, 70, a) * (1 - ss(280, 315, a));
    // the bowl: flat floor, faint dish at the center, walls rising RIM yd between 14 and 32 yd from the pin
    const bowl = FLOOR - 0.38 * g(d / 9) + RIM * ss(14, 32, d) + 0.6 * ss(32, 60, d) * ss(25, 60, ao);
    const w = ss(30, 46, d);
    return (1 - w) * bowl + w * far;
  }

  // deterministic RNG
  let s = 7007;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

  const ok = (a, o) => {
    const ao = Math.abs(o);
    if (ao < 26 && a > -10 && a < 350) return false;             // tee / fairway / cut
    if (Math.hypot(a - 230, o - 18) < 13) return false;          // right fairway bunker
    if (Math.hypot(a - 215, o + 20) < 12) return false;          // left fairway bunker
    if (Math.hypot(a - PIN, o) < 22) return false;               // green and bowl floor
    if (o < -26 && o > -44 && a > -5 && a < 355) return false;   // cart path corridor (left)
    return a >= -20 && a <= PIN + 40 && ao <= 70;
  };

  const trees = [];
  const add = (a, o, h, k) => { if (trees.length < 400 && ok(a, o)) trees.push([+a.toFixed(1), +o.toFixed(1), +h.toFixed(1), k]); };
  const kind = r => r < 0.6 ? 'oak' : r < 0.85 ? 'pine' : 'birch';

  // open parkland stands beyond the rough, with gaps for sightlines
  for (let a = -18; a <= PIN + 38; a += 9) {
    for (const side of [-1, 1]) {
      if (Math.sin(a / 37 + side * 2) > 0.7) continue;
      for (let row = 0; row < 2; row++)
        add(a + rnd() * 8 - 4, side * (48 + row * 10 + rnd() * 8), 13 + rnd() * 12, kind(rnd()));
    }
  }
  // specimen oaks framing the drive and the bowl rim
  for (const [a, o] of [[120, 36], [175, -46], [290, 38], [335, -46], [395, 30], [398, -28]])
    add(a + rnd() * 4, o, 20 + rnd() * 8, 'oak');
  // birch clump behind the tee, pines backing the green
  for (let i = 0; i < 6; i++) add(-14 + rnd() * 8, 10 + rnd() * 10, 9 + rnd() * 5, 'birch');
  for (let o = -60; o <= 60; o += 7) add(PIN + 30 + rnd() * 9, o + rnd() * 3, 15 + rnd() * 10, 'pine');

  const rocks = [[300, 44, 2.5], [306, 47, 1.5], [385, 34, 3], [60, -48, 2]];

  const path = [];
  for (let a = 4; a <= 340; a += 12) path.push([a, -(30 + 5 * ss(0, 50, a) + 3 * Math.sin(a / 50))]);
  path.push([350, -33]);

  Hole3D.register('The Templates', 7, {
    name: 'Punchbowl',
    guide: 'Drive between the bunkers at 215 left and 230 right. The fairway climbs to a rim that hides the green, set in a hollow: misses short or wide roll back toward a flat, slightly dished green.',
    time: 'evening',
    elevation, trees, rocks, path,
  });
})();
