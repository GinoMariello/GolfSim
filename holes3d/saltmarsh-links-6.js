// Saltmarsh Links 6 — signature long par 3: clifftop tee on a headland, full carry over a tidal bay, green on the far point.
Hole3D.register('Saltmarsh Links', 6, (() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  let seed = 60206;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const R = (lo, hi) => lo + (hi - lo) * rnd();
  const r1 = x => +x.toFixed(1);

  function elevation(a, o) {
    const ao = Math.abs(o);
    const cliff = 12 * (1 - ss(14, 56, a));                  // tee headland falling to the bay
    const point = 7 * ss(164, 190, a) + 3 * ss(226, 246, a);  // far headland, dunes behind the green
    const dunes = 8 * ss(44, 70, ao);                         // dune ridges flanking the bay
    // rumpled links ground everywhere except the bay floor, tee deck and green
    const land = Math.max(ss(43, 52, ao), 1 - ss(30, 56, a), ss(164, 180, a));
    const flat = ss(9, 16, Math.hypot(a - 3, o)) * ss(15, 24, Math.hypot(a - 205, o));
    const rumple = (1.0 * Math.sin(a / 11 + o / 17) + 0.7 * Math.cos(a / 17 - o / 9) + 0.5 * Math.sin((a + o) / 6.5)) * land * flat;
    return -4 + cliff + point + dunes + rumple;               // bay floor sits flat at -4 under the water
  }

  const trees = [];
  // wind-bent short pines and birch scrub in the dunes on both headlands
  for (const [a0, a1] of [[-18, 40], [172, 240]]) for (let a = a0; a <= a1; a += 7) for (const side of [-1, 1]) if (rnd() < 0.55) {
    const birch = rnd() < 0.25;
    trees.push([r1(a + R(-2, 2)), r1(side * R(50, 68)), r1(birch ? R(5, 7) : R(6, 9.5)), birch ? 'birch' : 'pine']);
  }
  // a lone pine guarding each bay corner
  trees.push([46, -56, 8.5, 'pine'], [168, 58, 7.5, 'pine']);

  const rocks = [];
  // weathered rock lining the right shore and both lips of the bay (path runs the left shore)
  for (let a = 60; a <= 158; a += 6) rocks.push([r1(a + R(-1.5, 1.5)), r1(R(40.6, 44.5)), r1(R(0.8, 2.6))]);
  for (let a = 64; a <= 156; a += 13) rocks.push([r1(a + R(-2, 2)), r1(-R(40.4, 41.2)), r1(R(0.6, 1.4))]);
  for (let o = -38; o <= 38; o += 7) {
    rocks.push([r1(R(55, 59)), r1(o + R(-2, 2)), r1(R(1, 3))]);    // tee-side cliff foot
    rocks.push([r1(R(161, 165)), r1(o + R(-2, 2)), r1(R(0.8, 2))]); // far shore under the green
  }

  // cart path: off the left of the tee, along the left shore, up onto the green's headland
  const path = [[4, -10], [16, -24], [34, -36], [52, -42], [80, -43], [110, -43], [140, -43], [160, -42], [176, -34], [190, -22]];

  return {
    name: 'Tidewater Carry',
    guide: 'All carry over the bay from the clifftop tee; the drop takes about a club off. Short or wide is wet. The green sits flat on the far point, so take enough club to clear the rocky front shore and aim center.',
    time: 'noon',
    elevation, trees, rocks, path,
  };
})());
