// The Templates 6 — "Alps": a big hill across the fairway hides the green; a cross bunker sits in the hollow behind it, green low in a basin.
(() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const g = x => Math.exp(-x * x);
  const PIN = 410;

  function elevation(a, o) {
    const ao = Math.abs(o), d = Math.hypot(a - PIN, o);
    // gentle fairway rumples, faded out at the tee and before the hill
    let z = 0.6 * Math.sin(a / 21) * Math.cos(o / 17) * ss(15, 60, a) * (1 - ss(250, 280, a));
    // the Alp: ~9.5 yd hill across the whole hole, crest 318–330
    z += 9.5 * ss(280, 318, a) * (1 - ss(330, 358, a));
    // land behind the hill sits 1.5 yd lower than the fairway in front
    z -= 1.5 * ss(345, 385, a);
    // hollow holding the cross bunker at 372
    z -= 2.2 * g((a - 372) / 12) * (1 - ss(28, 45, ao));
    // green: tilts ~0.8 yd front-to-back, away from the hill
    z -= 0.031 * (a - PIN) * (1 - ss(14, 24, d));
    // basin walls rising around the sides and back of the green
    z += 2.5 * ss(17, 36, d) * ss(380, 402, a);
    // rough banks
    z += (3 + Math.sin(a / 40 + (o > 0 ? 1.1 : 0))) * ss(30, 66, ao);
    return z;
  }

  let s = 6066;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

  const ok = (a, o) => {
    const ao = Math.abs(o);
    if (ao < 25 && a > -10 && a < 430) return false;            // tee, fairway, green
    if (Math.hypot(a - 250, o - 19) < 13) return false;         // fairway bunker
    if (Math.hypot(a - 372, o) < 12) return false;              // cross bunker
    if (Math.hypot(a - PIN, o) < 20) return false;              // green
    if (o < -24 && o > -46 && a > -5 && a < 410) return false;  // cart path corridor
    return a >= -20 && a <= 450 && ao <= 70;
  };
  const trees = [];
  const add = (a, o, h, k) => { if (trees.length < 250 && ok(a, o)) trees.push([+a.toFixed(1), +o.toFixed(1), +h.toFixed(1), k]); };
  const kind = r => r < 0.62 ? 'oak' : r < 0.85 ? 'pine' : 'birch';

  // parkland edges: loose rows with gaps for open sightlines
  for (let a = -16; a <= 446; a += 11) for (const side of [-1, 1]) {
    if (Math.sin(a / 37 + side * 2) > 0.7) continue;
    for (let row = 0; row < 2; row++) add(a + rnd() * 8 - 4, side * (48 + row * 10 + rnd() * 7), 13 + rnd() * 13, kind(rnd()));
  }
  // specimen oaks framing the hole on the right
  for (const [a, o] of [[90, 36], [185, 38], [300, 40], [395, 34]]) add(a, o, 20 + rnd() * 6, 'oak');
  // pines along the Alp's shoulders, backdrop behind the green
  for (let i = 0; i < 10; i++) add(300 + rnd() * 40, (i % 2 ? 1 : -1) * (48 + rnd() * 18), 15 + rnd() * 10, 'pine');
  for (let o = -60; o <= 60; o += 8) add(436 + rnd() * 10, o + rnd() * 3, 16 + rnd() * 10, rnd() < 0.5 ? 'oak' : 'pine');
  for (let i = 0; i < 5; i++) add(-14 + rnd() * 8, 14 + rnd() * 8, 9 + rnd() * 4, 'birch');

  const rocks = [[322, 44, 3.5], [330, 49, 2], [316, -52, 3], [140, 50, 2.5], [430, -32, 3]];

  const path = [];
  for (let a = 4; a <= 400; a += 12) path.push([a, -(29 + 6 * ss(0, 60, a) + 3 * Math.sin(a / 45) - 3 * ss(350, 400, a))]);
  path.push([410, -30]);

  Hole3D.register('The Templates', 6, {
    name: 'Alps',
    guide: 'Blind approach: a tall hill hides the green. Drive left of the 250 bunker, then carry the hill and the deep cross bunker in the hollow. The green tilts away, so balls release to the back.',
    time: 'evening',
    elevation, trees, rocks, path,
  });
})();
