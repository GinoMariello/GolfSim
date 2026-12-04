// Saltmarsh Links 3 — short par 3 from a tee perched in the dunes, across a sandy marram hollow to a raised plateau green ringed by pot bunkers.
Hole3D.register('Saltmarsh Links', 3, (() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const g = (x, s) => Math.exp(-(x * x) / (2 * s * s));
  let seed = 30303;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const R = (lo, hi) => lo + (hi - lo) * rnd();
  const r1 = v => +v.toFixed(1);

  function elevation(a, o) {
    const ao = Math.abs(o), dPin = Math.hypot(a - 145, o);
    const tee = 7 * (1 - ss(8, 42, a));                                         // tee shelf perched in the dunes
    const hollow = -3.5 * ss(20, 50, a) * (1 - ss(100, 128, a)) * (1 - ss(28, 55, ao)); // sandy hollow in front
    const plateau = 3 * g(dPin, 20);                                            // raised table for the green
    const dunes = 7.5 * ss(34, 70, ao) * (1 + 0.3 * Math.sin(a / 17 + o / 20));   // big dune ridges framing the hole
    const backDune = 6 * ss(165, 185, a) * (1 - ss(40, 60, ao));                // dune wall behind the green
    // rumpled links ground, calmed on tee and green
    const calm = ss(10, 18, Math.hypot(Math.max(0, a - 6), Math.max(0, ao - 5))) * ss(15, 24, dPin);
    const rumple = calm * (0.75 * Math.sin(a / 6.5 + o / 9) * Math.cos(o / 7 - a / 11) + 0.45 * Math.sin(a / 4.7 - o / 5.3));
    return tee + hollow + plateau + dunes + backDune + rumple;
  }

  // keep scenery clear of tee, green, bunkers and the line of play
  const clear = (a, o) => a >= -20 && a <= 185 && Math.abs(o) <= 70 && !(a < 12 && Math.abs(o) < 10) &&
    Math.hypot(a - 145, o) > 18 && Math.hypot(a - 135, o + 13) > 8 && Math.hypot(a - 140, o - 13) > 8 &&
    Math.hypot(a - 152, o) > 8 && Math.abs(o) > 22;

  // a few wind-bent short pines and birch scrub tucked in the dune hollows
  const trees = [];
  for (let i = 0; trees.length < 26 && i < 200; i++) {
    const side = rnd() < 0.5 ? -1 : 1, a = R(-15, 182), o = side * R(48, 68);
    if (clear(a, o)) trees.push([r1(a), r1(o), r1(R(5, 9)), rnd() < 0.6 ? 'pine' : 'birch']);
  }

  // weathered rock: scattered on dune faces and a cluster on the tee shelf edge
  const rocks = [];
  for (let i = 0; rocks.length < 30 && i < 200; i++) {
    const a = R(-15, 182), o = (rnd() < 0.5 ? -1 : 1) * R(26, 66);
    if (clear(a, o)) rocks.push([r1(a), r1(o), r1(R(0.6, 2.8))]);
  }
  for (const [a, o, s] of [[14, -16, 2.4], [17, -19, 1.3], [13, 15, 1.8], [168, -32, 3.2], [172, 30, 2.6]]) rocks.push([a, o, s]);

  // cart path: off the left of the tee, along the dune foot, round to the green's left
  const path = [];
  for (let a = 2; a <= 150; a += 8) path.push([a, r1(-14 - 22 * ss(0, 30, a) + 3 * Math.sin(a / 25) + 6 * ss(120, 150, a))]);

  return {
    name: 'The Sand Table',
    guide: 'Downhill shot from a dune-top tee over a sandy hollow to a raised table green. Take one less club. Pot bunkers guard both front corners and the back, so aim for the middle; short rolls back into the hollow.',
    time: 'morning',
    elevation, trees, rocks, path,
  };
})());
