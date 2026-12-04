// The Templates 8 — "Biarritz": long par 3 over a firm, slightly raised approach to a green split by a deep swale.
(() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const g = x => Math.exp(-x * x);
  const sp = x => x > 30 ? x : Math.log1p(Math.exp(x));
  const clampSoft = (t, k) => (sp(k * t) - sp(k * (t - 1))) / k;   // rounded clamp(t, 0, 1), slope ≤ 1
  const PIN = 215;

  // Swale profile across the green (side to side): flat trough bottom 6 yd wide at the pin, then 18-yd walls
  // rising ~1.05 yd at ≤ 5.8% to the front and back rims (rims sit just outside the green).
  const SW_BOT = 3, SW_WALL = 18, SW_D = 1.04;
  const swale = a => SW_D * clampSoft((Math.abs(a - PIN) - SW_BOT) / SW_WALL, 8) - SW_D;

  function elevation(a, o) {
    const ao = Math.abs(o);
    // the trough runs right across, fading out into the rough past the bunkers
    let z = swale(a) * (1 - ss(20, 34, ao));
    // green tips ~1% right-to-left so putts along the trough drift left
    z += -0.01 * Math.max(-16, Math.min(16, o)) * (1 - ss(16, 28, ao));
    // firm approach, slightly raised in front of the green so running shots tumble down the front wall
    z += 0.35 * g((a - 174) / 13) * (1 - ss(14, 30, ao));
    // gentle parkland rolls on the walk from the tee, faded out at the tee and around the green
    z += 0.6 * Math.sin(a / 29) * Math.cos(o / 21) * ss(12, 50, a) * (1 - ss(160, 190, a));
    // banks rising into the rough and trees, a touch higher on the right
    z += (2.2 + 0.6 * Math.sin(a / 41 + (o > 0 ? 1.1 : 0)) + (o > 0 ? 0.6 : 0)) * ss(26, 64, ao);
    // shallow backdrop rise behind the green
    z += 1.6 * ss(238, 255, a);
    return z;
  }

  // deterministic RNG
  let s = 8215;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

  const ok = (a, o) => {
    const ao = Math.abs(o);
    if (ao < 12 && a > -10 && a < 20) return false;               // tee
    if (Math.hypot(a - PIN, o) < 19) return false;                  // green + collar
    if (Math.hypot(a - 205, ao - 16) < 9) return false;             // flanking bunkers
    if (o < -26 && o > -42 && a > -5 && a < 215) return false;      // cart path corridor (left)
    return a >= -20 && a <= 255 && ao <= 70;
  };

  const trees = [];
  const add = (a, o, h, k) => { if (trees.length < 250 && ok(a, o)) trees.push([+a.toFixed(1), +o.toFixed(1), +h.toFixed(1), k]); };
  const kind = r => r < 0.6 ? 'oak' : r < 0.85 ? 'pine' : 'birch';

  // open parkland walls: spaced oaks with pine and birch, gaps for sightlines
  for (let a = -16; a <= 252; a += 9) {
    for (const side of [-1, 1]) {
      const gap = Math.sin(a / 33 + side * 2) > 0.85;
      for (let row = 0; row < 2; row++) {
        if (gap && row === 0) continue;
        add(a + rnd() * 6 - 3, side * (46 + row * 11 + rnd() * 7), 13 + rnd() * 12 + row * 2, kind(rnd()));
      }
    }
  }
  // evening backdrop of tall pines and oaks behind the green
  for (let o = -60; o <= 60; o += 7) add(240 + rnd() * 12, o + rnd() * 3, 17 + rnd() * 11, rnd() < 0.5 ? 'pine' : 'oak');
  // specimen oaks framing the hole, and a birch clump by the tee
  for (const [a, o, h] of [[70, 34, 22], [135, 37, 24], [150, -44, 21], [232, 26, 20], [196, -30, 18]]) add(a, o, h, 'oak');
  for (let i = 0; i < 5; i++) add(-14 + rnd() * 8, 14 + rnd() * 8, 9 + rnd() * 4, 'birch');

  const rocks = [[40, 44, 2.5], [44, 48, 1.5], [120, -50, 3], [250, 38, 3.5], [246, -40, 2.5]];

  const path = [];
  for (let a = 2; a <= 210; a += 12) path.push([a, -(28 + 5 * ss(0, 40, a) + 3 * Math.sin(a / 37) - 3 * ss(170, 210, a))]);
  path.push([214, -30]);

  Hole3D.register('The Templates', 8, {
    name: 'Biarritz',
    guide: 'A 1-yd-deep swale cuts across the green with the pin in it. Run one in off the firm raised apron, or carry the swale to the back tier. Putts along the trough drift left.',
    time: 'evening',
    elevation, trees, rocks, path,
  });
})();
