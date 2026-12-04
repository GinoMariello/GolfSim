// Saltmarsh Links 5 — short drivable par 4: blind drive over a marram dune ridge, rumpled fairway, green sunk in a dell behind a dune.
Hole3D.register('Saltmarsh Links', 5, (() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const g = (x, w) => Math.exp(-(x / w) * (x / w));
  let seed = 5315;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const R = (lo, hi) => lo + (hi - lo) * rnd();
  const PIN = 315;

  function elevation(a, o) {
    const ao = Math.abs(o), d = Math.hypot(a - PIN, o);
    const calm = ss(14, 30, d) * ss(8, 24, a);                                   // flat green and tee, rumples everywhere else
    const ridge = (8 + 1.4 * Math.sin(o / 15 + 1)) * g(a - 95, 19);              // dune ridge across the line: blind tee shot
    const dell = -3 * (1 - ss(14, 34, d));                                        // green tucked in a hollow
    const guard = 6 * g(Math.hypot(a - 272, o + 26), 11) + 8 * g(Math.hypot(a - 360, o), 15); // dune front-left, big dune behind
    const sides = 10 * ss(36, 72, ao) + 2 * Math.sin(a / 17 + o / 14) * ss(42, 60, ao); // dune walls framing the hole
    const swale = -1.6 * g(a - 165, 10) * (1 - ss(10, 30, ao));                   // hollow just over the ridge
    const rumple = 0.55 * Math.sin(a / 7.3 + o / 11) + 0.45 * Math.cos(a / 5.4 - o / 8.7) + 0.35 * Math.sin(o / 6.3 + a / 13);
    return ridge + dell + guard + sides + (swale + rumple) * calm;
  }

  const clear = (a, o) => !(a < 14 && Math.abs(o) < 10) && Math.hypot(a - PIN, o) > 17 &&
    Math.hypot(a - 200, o) > 11 && Math.hypot(a - 240, o + 15) > 10 && Math.hypot(a - 300, o - 13) > 9 &&
    !(a > 145 && a < PIN && Math.abs(o) < 25) && a >= -20 && a <= PIN + 40 && Math.abs(o) <= 70;

  // a few short wind-bent pines and birch scrub in dune hollows
  const trees = [];
  for (let a = 10; a <= 345; a += 16) for (const side of [-1, 1]) {
    if (rnd() < 0.55) continue;
    const o = side * R(50, 68);
    if (clear(a, o)) trees.push([+(a + R(-4, 4)).toFixed(1), +o.toFixed(1), +R(5, 9).toFixed(1), rnd() < 0.6 ? 'pine' : 'birch']);
  }

  // weathered stones in the dunes and a cluster on the ridge flanks
  const rocks = [];
  for (let i = 0; i < 40 && rocks.length < 28; i++) {
    const a = R(-10, 350), o = (rnd() < 0.5 ? -1 : 1) * R(47, 69);
    if (clear(a, o)) rocks.push([+a.toFixed(1), +o.toFixed(1), +R(0.8, 3).toFixed(1)]);
  }
  for (const [a, o, s] of [[88, -38, 2.5], [92, 40, 3], [100, 44, 1.6], [275, -40, 2]]) rocks.push([a, o, s]);

  // cart path: left of the tee, threads the ridge low point, along the dunes to beside the green
  const path = [[4, -12], [20, -26], [50, -34], [80, -36], [110, -35], [150, -36], [190, -37], [230, -38], [265, -40], [295, -32], [310, -24]];

  return {
    name: 'The Hidden Dell',
    guide: 'Blind drive over the dune ridge. Bold play: carry the center pot at 200 and run it up the rumpled fairway into the hollowed green. Safe: lay up right of it. Left at 240 is sand; the pot right guards the green.',
    time: 'noon',
    elevation, trees, rocks, path,
  };
})());
