// The Templates 5 — "Short": little par 3 to a raised plateau green ringed by sand, with a horseshoe ridge on the putting surface.
(() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const PIN = 135;
  const BUNKERS = [[121, -11, 5], [123, 11, 5], [147, -9, 4], [147, 9, 4]];

  function elevation(a, o) {
    const ao = Math.abs(o), d = Math.hypot(a - PIN, o);
    // gentle parkland roll on the approach, flat at the tee, fading out under the plateau
    let z = 0.5 * Math.sin(a / 21 + 0.7) * Math.cos(o / 17) * ss(10, 40, a) * ss(16, 30, d);
    // wooded banks rising beyond the rough
    z += (3 + Math.sin(a / 29 + (o > 0 ? 1.1 : 0))) * ss(38, 68, ao);
    // the plateau: ~2 yd up, edges dropping steeply into the bunker ring all round
    z += 2 * ss(19, 12.5, d);
    // horseshoe ridge: a U of low crest at ~7.5 yd from the pin, open to the front, around a shallow central dish
    const r = d, th = Math.atan2(o, PIN - a);              // th = 0 points back toward the tee (the open side)
    const arm = ss(0.5, 2.1, Math.abs(th));                // 0 at the open front, 1 round the sides and back
    const prof = r < 7.5 ? (1 - Math.cos(Math.PI * r / 7.5)) / 2 : 1 - 0.5 * ss(7.5, 13, r);
    z += 0.26 * prof * arm * ss(14, 12.5, r);
    // tiny back-to-front tilt so the dish drains out through the open mouth
    z += 0.003 * (a - PIN) * ss(19, 12.5, d);
    return z;
  }

  let s = 5005;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

  const ok = (a, o) => {
    const ao = Math.abs(o);
    if (a > -12 && a < 14 && ao < 10) return false;                       // tee
    if (Math.hypot(a - PIN, o) < 22) return false;                        // green and its bunker ring
    for (const [ba, bo, br] of BUNKERS) if (Math.hypot(a - ba, o - bo) < br * 1.3 + 2) return false;
    if (o < -24 && o > -44 && a > -8 && a < 140) return false;            // cart path corridor
    return a >= -20 && a <= PIN + 40 && ao <= 70;
  };

  const trees = [];
  const add = (a, o, h, k) => { if (trees.length < 250 && ok(a, o)) trees.push([+a.toFixed(1), +o.toFixed(1), +h.toFixed(1), k]); };
  const kind = r => r < 0.6 ? 'oak' : r < 0.85 ? 'pine' : 'birch';

  // open parkland stands on both flanks, mostly beyond |off| 45
  for (let a = -18; a <= PIN + 38; a += 8) {
    for (const side of [-1, 1]) {
      for (let row = 0; row < 3; row++) {
        if (rnd() < 0.25) continue;                                     // keep it airy
        add(a + rnd() * 6 - 3, side * (46 + row * 8 + rnd() * 5), 14 + rnd() * 12, kind(rnd()));
      }
    }
  }
  // backdrop behind the green
  for (let o = -60; o <= 60; o += 7) add(PIN + 28 + rnd() * 10, o + rnd() * 4, 16 + rnd() * 10, kind(rnd()));
  // specimen oaks framing the shot
  for (const [a, o, h] of [[40, 34, 22], [88, 37, 24], [70, -42, 20], [118, -38, 23], [-8, 18, 18]]) add(a, o, h, 'oak');
  // birches by the tee
  for (let i = 0; i < 5; i++) add(-16 + rnd() * 8, 12 + rnd() * 10, 9 + rnd() * 5, 'birch');

  const rocks = [[30, 42, 2.5], [34, 44, 1.5], [150, -44, 3], [100, 44, 2]];

  const path = [];
  for (let a = 4; a <= 128; a += 8) path.push([a, -(10 + 22 * ss(0, 30, a) + 2 * Math.sin(a / 25) - 2 * ss(100, 128, a))]);
  path.push([136, -30]);

  Hole3D.register('The Templates', 5, {
    name: 'Short',
    guide: 'Short iron to a raised green ringed by sand; anything off the plateau runs down into a bunker. A horseshoe ridge wraps the pin: putts over it break hard back into the central dish, which drains out the front.',
    time: 'noon',
    elevation, trees, rocks, path,
  });
})();
