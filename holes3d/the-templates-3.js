// The Templates 3 — "Cape": dogleg right around a pond sitting in a natural low; bite off as much as you dare,
// land on a fairway banked back toward the water, and approach a green perched on a rise that tilts toward it.
(() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const g = x => Math.exp(-x * x);
  const PIN = 400, FLOOR = -2.2;

  function elevation(a, o) {
    const ao = Math.abs(o);
    // gentle climb from the tee toward the green end
    let z = 1.2 * ss(120, 380, a);
    // parkland banks rising out of the rough, softly rolling
    z += (2.5 + 0.8 * Math.sin(a / 41 + (o > 0 ? 1.1 : 0))) * ss(32, 68, ao);
    // fairway rumples, faded out at the tee and the green
    z += 0.4 * Math.sin(a / 27) * Math.cos(o / 17) * ss(20, 60, a) * (1 - ss(340, 372, a));
    // landing zone past the water banks down to the right, back toward the pond
    z -= 0.018 * o * ss(200, 240, a) * (1 - ss(300, 350, a)) * (1 - ss(20, 40, ao));
    // cape: the green sits on a rise; the ground falls away on the right (water) side
    const d = Math.hypot(a - PIN, o), near = 1 - ss(16, 40, d);
    z += 1.6 * (1 - ss(18, 42, d));
    z -= 2.2 * ss(15, 34, o) * g((a - PIN) / 30);
    // green tilts toward the water: ~0.9 yd lower on the right edge than the left
    z -= 0.035 * o * near;
    // the pond: a flat floor under the whole water rectangle, banks rising away over ~20 yd
    const dw = Math.hypot(Math.max(0, Math.abs(a - 180) - 53), Math.max(0, Math.abs(o - 30) - 23));
    const w = 1 - ss(0, 20, dw);
    return z * (1 - w) + FLOOR * w;
  }

  let s = 3303;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

  const ok = (a, o) => {
    const ao = Math.abs(o);
    if (a < -20 || a > 440 || ao > 70) return false;
    if (a < 12 && ao < 10) return false;                                  // tee
    if (a > 120 && a < 240 && o > 4 && o < 55) return false;               // water
    if (a > 140 && ao < 26) return false;                                  // fairway corridor
    if (Math.hypot(a - PIN, o) < 20) return false;                         // green
    if (Math.hypot(a - 385, o + 15) < 10) return false;                    // bunker
    if (o < -26 && o > -42 && a > 0 && a < 400) return false;              // cart path corridor (left)
    return true;
  };

  const trees = [];
  const add = (a, o, h, k) => { if (trees.length < 400 && ok(a, o)) trees.push([+a.toFixed(1), +o.toFixed(1), +h.toFixed(1), k]); };
  const kind = r => r < 0.6 ? 'oak' : r < 0.85 ? 'pine' : 'birch';

  // loose parkland belts on both sides, two rows, with open gaps
  for (let a = -16; a <= 438; a += 10) {
    for (const side of [-1, 1]) {
      if (Math.sin(a / 47 + side * 2) > 0.75) continue;
      for (let row = 0; row < 2; row++) {
        const o = side * (48 + row * 10 + rnd() * 7);
        add(a + rnd() * 8 - 4, o, 13 + rnd() * 12 + row * 2, kind(rnd()));
      }
    }
  }
  // specimen oaks framing the corner behind the pond and the outside of the dogleg
  for (const [a, o, h] of [[238, 58, 22], [150, 60, 20], [195, -50, 24], [270, -46, 21], [90, 44, 19], [330, 44, 18]]) add(a, o, h, 'oak');
  // backdrop behind the green
  for (let o = -55; o <= 55; o += 7) add(426 + rnd() * 10, o + rnd() * 3, 15 + rnd() * 10, rnd() < 0.5 ? 'pine' : 'oak');
  // birches by the tee
  for (let i = 0; i < 5; i++) add(-14 + rnd() * 8, 12 + rnd() * 10, 9 + rnd() * 5, 'birch');

  const rocks = [[244, 52, 2.5], [248, 48, 1.5], [118, 50, 2], [420, 30, 3], [425, 36, 1.8]];

  const path = [];
  for (let a = 4; a <= 396; a += 12) path.push([a, -(26 + 8 * ss(0, 50, a) + 2 * Math.sin(a / 40) - 6 * ss(340, 396, a))]);
  path.push([404, -26]);

  Hole3D.register('The Templates', 3, {
    name: 'Cape',
    guide: 'Bite off what you dare over the pond on the right; the more you carry, the shorter the approach. Fairway banks back toward the water. The perched green tilts right toward it, so putts break right.',
    time: 'noon',
    elevation, trees, rocks, path,
  });
})();
