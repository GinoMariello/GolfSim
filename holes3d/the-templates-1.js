// The Templates 1 — "Leven": carry the big sandy waste on the left for the open angle; bail right and a grassy knob short-right hides the green.
(() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const g = x => Math.exp(-x * x);
  const PIN = 370;

  function elevation(a, o) {
    const ao = Math.abs(o), dp = Math.hypot(a - PIN, o);
    // gentle ground rising toward the green, flat on the tee
    let z = 1.2 * ss(40, 330, a);
    // soft fairway rumples, faded at the tee and the green
    z += 0.5 * Math.sin(a / 21 + 0.7) * Math.cos(o / 17) * ss(15, 70, a) * ss(20, 45, dp);
    // low sandy waste area off the tee on the left sits slightly below the fairway
    z -= 0.8 * g((a - 205) / 22) * g((o + 22) / 16);
    // parkland banks rising out of the rough
    z += (2.5 + Math.sin(a / 43 + (o > 0 ? 1.1 : 0))) * ss(30, 68, ao);
    // the Leven knob: a grassy dune short-right of the green, ~3.5 yd, blinding approaches from the right
    z += 3.6 * g((a - 336) / 9) * g((o - 13) / 8);
    // green: tilted from back-right (high) to front-left (low), ~1 yd across, faded off the putting surface
    const u = ((a - PIN) + o) / Math.SQRT2;
    z += 0.55 * Math.tanh(u / 14) * (1 - ss(17, 34, dp));
    return z;
  }

  let s = 1101;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

  const ok = (a, o) => {
    const ao = Math.abs(o);
    if (ao < 24 && a > -10 && a < 390) return false;            // tee / fairway / carry
    if (Math.hypot(a - 205, o + 22) < 17) return false;          // waste bunker
    if (Math.hypot(a - 350, o + 14) < 10) return false;          // greenside bunker
    if (Math.hypot(a - PIN, o) < 19) return false;               // green
    if (Math.hypot(a - 336, o - 13) < 12) return false;          // keep the knob open
    if (o > 26 && o < 44 && a > -5 && a < 360) return false;     // cart path corridor (right)
    return a >= -20 && a <= 410 && ao <= 70;
  };

  const trees = [];
  const add = (a, o, h, k) => { if (trees.length < 400 && ok(a, o)) trees.push([+a.toFixed(1), +o.toFixed(1), +h.toFixed(1), k]); };
  const kind = r => r < 0.6 ? 'oak' : r < 0.85 ? 'pine' : 'birch';

  // open parkland belts on both sides, loose with clearings
  for (let a = -16; a <= 408; a += 9) for (const side of [-1, 1]) {
    if (Math.sin(a / 37 + side * 2) > 0.75) continue;
    for (let row = 0; row < 2; row++) add(a + rnd() * 8 - 4, side * (48 + row * 10 + rnd() * 6), 14 + rnd() * 12, kind(rnd()));
  }
  // specimen oaks framing the hole
  for (const [a, o] of [[95, -36], [150, 33], [270, -38], [300, 45], [395, 28], [400, -30]]) add(a, o, 20 + rnd() * 8, 'oak');
  // birch clump behind the tee, pine backdrop behind the green
  for (let i = 0; i < 6; i++) add(-14 + rnd() * 8, -10 - rnd() * 10, 9 + rnd() * 5, 'birch');
  for (let o = -50; o <= 50; o += 7) add(398 + rnd() * 10, o + rnd() * 3, 16 + rnd() * 10, 'pine');

  const rocks = [[60, -42, 2.5], [180, 47, 3], [244, -46, 2], [330, 40, 3.5], [402, 34, 2]];

  const path = [];
  for (let a = 4; a <= 352; a += 12) path.push([a, 30 + 6 * ss(0, 50, a) + 3 * Math.sin(a / 47) + 2 * ss(300, 352, a)]);
  path.push([362, 36]);

  Hole3D.register('The Templates', 1, {
    name: 'Leven',
    guide: 'Carry the big waste bunker left (205) for the open angle; approaches from the left feed down the green. Bail right and you play blind over a knob, and the green tilts away from you.',
    time: 'morning',
    elevation, trees, rocks, path,
  });
})();
