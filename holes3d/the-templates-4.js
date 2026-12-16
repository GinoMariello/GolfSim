// The Templates 4 — "Long": a three-shotter split at 330 by a huge cross bunker sunk in a hollow, up to a raised, back-tilted green.
(() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const g = x => Math.exp(-x * x);
  const PIN = 560;

  function elevation(a, o) {
    const ao = Math.abs(o);
    // big rolling fairway swells, faded out at the tee and on the approach to the green
    let z = (1.6 * Math.sin(a / 34 + 0.6) + 0.9 * Math.sin(a / 19 + 2.1) * Math.cos(o / 23))
      * ss(15, 70, a) * (1 - ss(470, 520, a));
    // the cross bunker sits in a ~2.5-yd hollow, with a raised lip on its far side
    z -= 2.5 * g(Math.hypot((a - 328) / 20, o / 22));
    z += 1.9 * g((a - 346) / 5) * g(o / 16);
    // green on a gentle rise, tilted back-to-front ~0.8 yd, falling away behind
    z += 1.5 * ss(470, 540, a) + 0.8 * ss(540, 580, a) - 1.2 * ss(582, 600, a);
    // parkland banks rising out of the rough
    z += (2.5 + 0.8 * Math.sin(a / 41 + (o > 0 ? 1.1 : 0))) * ss(32, 68, ao);
    return z;
  }

  let s = 4560;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

  const ok = (a, o) => {
    const ao = Math.abs(o);
    if (ao < 27 && a > -12 && a < 590) return false;            // tee / fairway / cut
    if (Math.hypot(a - 440, o + 18) < 12) return false;         // left fairway bunker
    if (Math.hypot(a - 545, o - 14) < 10) return false;         // greenside bunker
    if (Math.hypot(a - PIN, o) < 20) return false;              // green
    if (o < -27 && o > -42 && a > -5 && a < 560) return false;  // cart path corridor (left)
    return a >= -20 && a <= 600 && ao <= 70;
  };

  const trees = [];
  const add = (a, o, h, k) => { if (trees.length < 250 && ok(a, o)) trees.push([+a.toFixed(1), +o.toFixed(1), +h.toFixed(1), k]); };
  const kind = r => r < 0.6 ? 'oak' : r < 0.85 ? 'pine' : 'birch';

  // open parkland belts on both sides, thinning into glades
  for (let a = -16; a <= 596; a += 11) for (const side of [-1, 1]) {
    const glade = Math.sin(a / 53 + side * 1.7) > 0.6;
    for (let row = 0; row < 2; row++) {
      if (glade && row === 0) continue;
      add(a + rnd() * 8 - 4, side * (46 + row * 10 + rnd() * 7), 13 + rnd() * 13, kind(rnd()));
    }
  }
  // specimen oaks framing the second-shot decision and the green
  for (const [a, o, h] of [[300, 36, 22], [355, -44, 24], [410, 38, 20], [520, -30, 19], [585, 30, 21]]) add(a, o, h, 'oak');
  // pine backdrop behind the green
  for (let o = -54; o <= 54; o += 9) add(594 + rnd() * 5, o + rnd() * 4, 18 + rnd() * 9, 'pine');

  const rocks = [[180, 52, 2.5], [186, 55, 1.5], [470, -52, 3], [600, -40, 2]];

  const path = [];
  for (let a = 6; a <= 540; a += 14) path.push([a, -(30 + 4 * ss(0, 50, a) + 3 * Math.sin(a / 60) - 3 * ss(480, 540, a))]);
  path.push([552, -30]);

  Hole3D.register('The Templates', 4, {
    name: 'Long',
    guide: 'Big cross bunker at 330 sits in a hollow with a raised far lip: lay up short, slip past either side, or carry it. Green sits up on a rise and tilts back to front, so leave it below the hole.',
    time: 'noon',
    elevation, trees, rocks, path,
  });
})();
