// The Templates 9 — "Double Plateau": closing par 5 doglegging left, climbing gently to a green with
// two raised shelves (front-left, back-right) split by a diagonal valley holding the pin, in an amphitheater.
(() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const PIN = 520;

  // Plateau wall profile across the valley: slope eases in, holds 5.9%, eases out onto the shelf.
  // Precomputed by integrating the slope so the wall never exceeds 6%.
  const STEP = 0.05, prof = [0];
  for (let x = STEP; x <= 20; x += STEP) prof.push(prof[prof.length - 1] + STEP * 0.059 * ss(0.3, 1.5, x) * (1 - ss(14, 17, x)));
  const wall = x => { const i = Math.min(prof.length - 2, x / STEP), k = Math.floor(i); return prof[k] + (prof[k + 1] - prof[k]) * (i - k); };

  function elevation(a, o) {
    const ao = Math.abs(o), dg = Math.hypot(a - PIN, o);
    // fairway: soft rumples, faded out at tee and green
    let z = 0.6 * Math.sin(a / 29) * Math.cos(o / 21) * ss(15, 60, a) * (1 - ss(440, 480, a));
    // gentle climb up the closing approach
    z += 2.5 * ss(370, 495, a);
    // rough banks rising to the trees
    z += (3 + Math.sin(a / 43 + (o > 0 ? 1.1 : 0))) * ss(30, 68, ao) * (1 - ss(470, 510, a));
    // broad amphitheater of rising ground behind and around the green
    z += 9 * ss(20, 66, dg) * ss(470, 525, a);
    // the green: diagonal valley (front-right to back-left) through the pin, shelves front-left and back-right
    const s = ((a - PIN) + o) / Math.SQRT2;
    z += wall(Math.abs(s)) * (1 - ss(17, 25, dg));
    return z;
  }

  let seed = 9009;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const ok = (a, o) => {
    const ao = Math.abs(o);
    if (ao < 27 && a > -12 && a < PIN - 8) return false;       // tee / fairway / cut
    if (Math.hypot(a - PIN, o) < 22) return false;              // green + collar
    for (const [ba, bo, br] of [[280, 22, 9], [505, -15, 6], [505, 15, 6]]) if (Math.hypot(a - ba, o - bo) < br + 5) return false;
    if (o > 26 && o < 42 && a < PIN) return false;              // cart path corridor (right)
    return a >= -20 && a <= PIN + 40 && ao <= 70;
  };

  const trees = [];
  const add = (a, o, h, k) => { if (trees.length < 250 && ok(a, o)) trees.push([+a.toFixed(1), +o.toFixed(1), +h.toFixed(1), k]); };
  const kind = r => r < 0.6 ? 'oak' : r < 0.85 ? 'pine' : 'birch';

  // parkland edges: two loose rows each side with open gaps for sightlines
  for (let a = -15; a <= 500; a += 11) for (const side of [-1, 1]) {
    if (Math.sin(a / 53 + side * 2) > 0.75) continue;
    for (let row = 0; row < 2; row++) add(a + rnd() * 8 - 4, side * (48 + row * 10 + rnd() * 6), 14 + rnd() * 12, kind(rnd()));
  }
  // specimen oaks framing the dogleg and the approach
  for (const [a, o] of [[150, -40], [235, -42], [330, 44], [410, -40], [455, 43]]) add(a, o, 22 + rnd() * 6, 'oak');
  // amphitheater crown behind the green
  for (let t = -1.4; t <= 1.4; t += 0.14) add(PIN + 34 * Math.cos(t) + rnd() * 4, 50 * Math.sin(t) + rnd() * 3, 16 + rnd() * 12, kind(rnd()));
  // birch by the tee
  for (let i = 0; i < 5; i++) add(-10 + rnd() * 8, -16 - rnd() * 8, 9 + rnd() * 4, 'birch');

  const rocks = [[120, -44, 2.5], [300, 50, 3.5], [440, -52, 3], [545, -30, 4], [548, 34, 3]];

  const path = [];
  for (let a = 4; a <= 500; a += 12) path.push([a, 30 + 6 * ss(0, 60, a) + 2 * Math.sin(a / 50) - 6 * ss(430, 500, a)]);
  path.push([510, 28]);

  Hole3D.register('The Templates', 9, {
    name: 'Double Plateau',
    guide: 'Drive left of the bunker at 280 right; the approach climbs gently. Shelves sit front-left and back-right of a diagonal valley holding the pin: land on either and the ball feeds down into the trough.',
    time: 'evening',
    elevation, trees, rocks, path,
  });
})();
