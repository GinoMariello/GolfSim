// The Templates 2 — "Redan": par 3 whose green tilts away from front-right to back-left,
// fed by a kicker ramp short-right, with a deep pit front-left and ground falling off behind.
(() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const g = x => Math.exp(-x * x);
  const PIN = 190, R2 = Math.SQRT1_2;

  // Green tilt: u = yards toward back-left (along +, off -). 4% in the middle, steepening toward the edges.
  const tilt = u => 1.0 - 0.042 * u - 0.009 * u * Math.abs(u) / 13;

  function elevation(a, o) {
    const ao = Math.abs(o), d = Math.hypot(a - PIN, o);
    const u = ((a - PIN) - o) * R2;
    // open parkland: slight rise toward the green, soft rumples away from tee and green
    let base = 0.5 * ss(10, 120, a) + 0.5 * Math.sin(a / 21) * Math.cos(o / 17) * ss(15, 50, a) * ss(30, 50, d);
    // the green's tilt carried out into its surrounds (high front-right, low back-left)
    const wg = 1 - ss(22, 42, d);
    let z = base * (1 - wg) + tilt(Math.max(-16, Math.min(16, u))) * wg;
    // everything below is kept off the putting surface
    const out = ss(12.5, 15.5, d);
    // kicker: fairway-height ramp short-right that shoves running shots down and left
    z += out * 0.45 * g((a - 167) / 8) * g((o - 10) / 6);
    // deep front-left pit around the bunker
    z -= out * 2.4 * g(Math.hypot(a - 176, o + 13) / 9);
    // ground falling away behind the green to the back-left
    z -= out * 2.2 * ss(10, 30, u) * ss(160, 190, a);
    // banks rising into the trees
    z += (2.2 + 0.8 * Math.sin(a / 33 + (o > 0 ? 1 : 0))) * ss(32, 66, ao);
    return z;
  }

  let s = 2202;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;

  const pathOff = a => 33 + 3 * Math.sin(a / 40);
  const ok = (a, o) => {
    if (a > -12 && a < 14 && Math.abs(o) < 10) return false;          // tee
    if (Math.hypot(a - PIN, o) < 20) return false;                     // green + collar
    if (Math.hypot(a - 176, o + 13) < 11 || Math.hypot(a - 207, o - 11) < 9) return false; // bunkers
    if (Math.abs(o - pathOff(a)) < 5 && a < 200) return false;         // cart path
    return a >= -20 && a <= 230 && Math.abs(o) <= 70;
  };
  const trees = [];
  const add = (a, o, h, k) => { if (trees.length < 250 && ok(a, o)) trees.push([+a.toFixed(1), +o.toFixed(1), +h.toFixed(1), k]); };
  const kind = r => r < 0.55 ? 'oak' : r < 0.85 ? 'pine' : 'birch';

  // loose parkland belts on both sides, two rows, with gaps for sightlines
  for (let a = -16; a <= 228; a += 10) for (const side of [-1, 1]) {
    if (Math.sin(a / 29 + side * 2) > 0.85) continue;
    for (let row = 0; row < 2; row++) add(a + rnd() * 8 - 4, side * (46 + row * 11 + rnd() * 7), 14 + rnd() * 12 + row * 2, kind(rnd()));
  }
  // backdrop beyond the green
  for (let o = -60; o <= 60; o += 9) add(222 + rnd() * 7, o + rnd() * 4, 16 + rnd() * 10, kind(rnd()));
  // specimen oaks framing the shot
  for (const [a, o, h] of [[40, -30, 22], [95, 27, 24], [150, -34, 20], [200, -32, 21]]) add(a, o, h, 'oak');

  const rocks = [[60, -52, 2.5], [130, 55, 3], [215, -40, 2]];

  const path = [];
  for (let a = 6; a <= 196; a += 10) path.push([a, +pathOff(a).toFixed(1)]);

  Hole3D.register('The Templates', 2, {
    name: 'Redan',
    guide: 'The green falls away from front-right to back-left. Land it on the ramp short-right and let it run down and left to the pin; flying at the flag brings the deep front-left bunker and the drop behind into play.',
    time: 'morning',
    elevation, trees, rocks, path,
  });
})();
