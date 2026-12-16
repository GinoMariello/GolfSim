// Saltmarsh Links 9 — closing par 4: rumpled drive past a big dune on the inside of the left dogleg,
// then a broad amphitheater of low grassy dunes wraps the green like a natural grandstand.
Hole3D.register('Saltmarsh Links', 9, (() => {
  const LEN = 390;
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const g = (x, s) => Math.exp(-(x * x) / (2 * s * s));
  let seed = 90909;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const R = (lo, hi) => lo + (hi - lo) * rnd();

  function elevation(a, o) {
    const ao = Math.abs(o), dp = Math.hypot(a - LEN, o);
    const calm = ss(8, 26, a) * ss(15, 28, dp);                          // flat tee deck and green
    const rumple = (0.7 * Math.sin(a / 9 + o / 13) + 0.5 * Math.cos(a / 7 - o / 11) + 0.35 * Math.sin(a / 5 + o / 6)) * calm;
    const flanks = 5 * ss(42, 68, ao) + 1.6 * Math.sin(a / 17 + o / 9) * ss(44, 60, ao); // dune ridges framing the hole
    const cornerDune = 9 * g(a - 225, 22) * g(o + 54, 13);               // big dune inside the dogleg
    const swale = -1.3 * g(a - 305, 9) * (1 - ss(25, 40, ao));            // hollow crossing the fairway short of the approach
    const amph = 6 * ss(28, 56, dp) * ss(300, 345, a);                    // finishing amphitheater around the green
    const bowl = -0.8 * ss(300, 360, a) * (1 - ss(20, 40, dp));           // green settles into the bowl
    return rumple + flanks + cornerDune + swale + amph + bowl;
  }

  const bunkers = [[235, 20, 8], [375, -14, 6], [378, 14, 6]];
  const clear = (a, o) => a >= -20 && a <= LEN + 40 && Math.abs(o) <= 70 && !(a < 10 && Math.abs(o) < 10) &&
    Math.hypot(a - LEN, o) > 17 && bunkers.every(([ba, bo, br]) => Math.hypot(a - ba, o - bo) > br + 4);

  // wind-bent short pines and birch scrub tucked in dune hollows, never a wall
  const trees = [];
  const add = (a, o, h, k) => { if (clear(a, o) && trees.length < 40) trees.push([+a.toFixed(1), +o.toFixed(1), +h.toFixed(1), k]); };
  for (let a = 10; a <= LEN + 30; a += 26) for (const side of [-1, 1]) if (rnd() < 0.55) {
    const n = 1 + Math.floor(rnd() * 3), ca = a + R(-6, 6), co = side * R(52, 66);
    for (let i = 0; i < n; i++) { const k = rnd() < 0.6 ? 'pine' : 'birch'; add(ca + R(-4, 4), co + R(-3, 3), k === 'pine' ? R(6, 10) : R(5, 8), k); }
  }

  // weathered stone poking out of the dune faces and the corner dune
  const rocks = [];
  for (let i = 0; i < 24; i++) {
    const a = R(-10, LEN + 35), o = (rnd() < 0.5 ? -1 : 1) * R(47, 69);
    if (clear(a, o)) rocks.push([+a.toFixed(1), +o.toFixed(1), +R(0.7, 2.6).toFixed(1)]);
  }
  for (const [a, o, s] of [[210, -48, 3.5], [218, -51, 2], [236, -47, 2.8], [LEN + 30, -40, 2.2], [LEN + 34, 36, 1.8]]) rocks.push([a, o, s]);

  // cart path: right of the tee, through the right-hand rough, round behind the green
  const path = [[4, 12], [14, 24], [40, 32], [90, 35], [150, 36], [200, 38], [250, 37], [300, 36], [340, 34], [370, 32], [392, 30], [408, 22], [418, 8]];

  return {
    name: 'The Grandstand Dunes',
    guide: 'Drive right-center; the big dune guards the inside of the dogleg left and the bunker waits on the outside at 235. A swale crosses at 305. Short iron into a green ringed by dune banks, between twin pots.',
    time: 'evening',
    elevation, trees, rocks, path,
  };
})());
