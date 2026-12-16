// Pine Hollow 6 — signature par 3: elevated tee, carry over a pond sunk in a wooded basin, green on the far bank.
Hole3D.register('Pine Hollow', 6, (() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  let seed = 6061;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const R = (lo, hi) => lo + (hi - lo) * rnd();

  function elevation(a, o) {
    const ao = Math.abs(o);
    const tee = 11 * (1 - ss(10, 52, a));                                // elevated tee deck stepping down
    const basin = -6 * ss(26, 57, a) * (1 - ss(143, 168, a)) * (1 - ss(34, 64, ao)); // flat-floored pond hollow
    const green = 4 * ss(142, 174, a);                                   // far bank plateau
    const hills = 5 * ss(42, 75, ao) + 1.5 * ss(200, 230, a);            // forest slopes rising both sides and behind
    const roll = (1.3 * Math.sin(a / 21 + o / 15) + 0.8 * Math.cos(a / 13 - o / 19)) * ss(38, 58, ao); // rolling woods
    return tee + basin + green + hills + roll;
  }

  // keep scenery off tee, green, bunker, water (with margins)
  const clear = (a, o) => !(a < 12 && Math.abs(o) < 10) && Math.hypot(a - 190, o) > 16 && Math.hypot(a - 195, o - 14) > 9 &&
    !(Math.abs(a - 100) < 48 && Math.abs(o) < 38) && a >= -20 && a <= 230 && Math.abs(o) <= 70;

  const trees = [];
  const add = (a, o, h, k) => { if (clear(a, o) && trees.length < 400) trees.push([+a.toFixed(1), +o.toFixed(1), +h.toFixed(1), k]); };
  // dense pine walls on both sides, a few oaks and birches mixed in
  for (let a = -18; a <= 228; a += 5.5) for (const side of [-1, 1]) for (let row = 0; row < 3; row++) {
    const r = rnd(), k = r < 0.78 ? 'pine' : r < 0.9 ? 'oak' : 'birch';
    add(a + R(-2, 2), side * (48 + row * 7.5 + R(-2, 3)), k === 'pine' ? R(14, 27) : R(9, 16), k);
  }
  // pine screen behind the green
  for (let o = -42; o <= 42; o += 6) for (let row = 0; row < 2; row++) add(R(212, 228), o + R(-2, 2), R(15, 26), rnd() < 0.85 ? 'pine' : 'oak');
  // birches and oaks dotting the pond banks
  for (let a = 50; a <= 150; a += 9) for (const side of [-1, 1]) if (rnd() < 0.7) add(a + R(-3, 3), side * R(39, 44), R(7, 13), rnd() < 0.6 ? 'birch' : 'oak');
  for (const [a, o] of [[46, -30], [46, 24], [154, -32], [156, 28], [170, -30], [168, 36]]) add(a, o, R(8, 12), rnd() < 0.5 ? 'birch' : 'oak');

  const rocks = [];
  // stones along the left and right banks and the front lip of the pond
  for (let a = 56; a <= 144; a += 7) for (const side of [-1, 1]) if (rnd() < 0.65) rocks.push([+(a + R(-2, 2)).toFixed(1), +(side * R(35.6, 37.5)).toFixed(1), +R(0.8, 2.2).toFixed(1)]);
  for (let o = -30; o <= 30; o += 7) rocks.push([+R(51, 54).toFixed(1), +(o + R(-2, 2)).toFixed(1), +R(0.7, 1.8).toFixed(1)]);
  // outcrops in the woods
  for (const [a, o, s] of [[20, -55, 4.5], [24, -58, 2.5], [120, 60, 5.5], [125, 57, 3], [175, -62, 4], [210, 55, 3.5], [80, -64, 3]]) rocks.push([a, o, s]);

  // cart path: left of the tee, around the pond's left bank, up to the green
  const path = [[4, -14], [14, -26], [30, -36], [50, -41], [75, -42], [100, -41], [125, -42], [148, -40], [166, -32], [180, -24], [192, -20]];

  return {
    name: 'The Mirror',
    guide: 'All carry from a high tee over the pond. Take one less club for the drop; the green sits on the far bank. Long-right finds the bunker, short is wet. Aim center-left and be past the front bank.',
    time: 'evening',
    elevation, trees, rocks, path,
  };
})());
