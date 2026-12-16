// Pine Hollow 8: downhill drive through a pine chute into a saddle, long uphill approach to a hillside green.
(() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const gauss = (x, m, s) => Math.exp(-((x - m) * (x - m)) / (2 * s * s));
  let seed = 8008;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const LEN = 430;

  function elevation(a, o) {
    const ao = Math.abs(o);
    const valley = 12 - 10 * ss(20, 250, a) + 12 * ss(285, 405, a);   // tee 12 -> saddle 2 -> green 14
    const behind = 5 * ss(448, 475, a);                                // hillside cradling the green
    const tilt = -0.07 * o * gauss(a, 230, 70) * ss(16, 40, 50 - ao + 16); // fairway leans left in the valley
    const walls = (4 + 6 * gauss(a, 260, 70)) * ss(28, 70, ao);        // valley sides, tallest at the saddle
    const fade = ss(10, 40, a) * (1 - ss(380, 410, a));
    const roll = 0.9 * Math.sin(a / 21 + 1.3) * Math.sin(o / 15) * fade + 0.6 * Math.sin(a / 37 - o / 29) * fade;
    return valley + behind + tilt + walls + roll;
  }

  const bunkers = [[260, -18, 8], [265, 18, 8]];
  const pathOff = a => 33 + 4 * Math.sin(a / 60);
  const clear = (a, o) => {
    if (Math.abs(o) < 12 && a < 12) return false;                       // tee
    if (a >= 140 && Math.abs(o) < 21) return false;                    // fairway (+margin)
    if (Math.hypot(a - LEN, o) < 17) return false;                     // green
    if (bunkers.some(([ba, bo, r]) => Math.hypot(a - ba, o - bo) < r + 3)) return false;
    if (o > 0 && Math.abs(o - pathOff(a)) < 4) return false;           // keep the cart path open
    return a >= -20 && a <= LEN + 40 && Math.abs(o) <= 70;
  };

  const trees = [];
  const add = (a, o, h, k) => { if (trees.length < 400 && clear(a, o)) trees.push([+a.toFixed(1), +o.toFixed(1), +h.toFixed(1), k]); };
  const kind = (pPine, pOak) => { const r = rnd(); return r < pPine ? 'pine' : r < pPine + pOak ? 'oak' : 'birch'; };

  // tight chute of tall pines framing the tee shot
  for (let a = 8; a < 150; a += 6) for (const s of [-1, 1]) {
    const w = 16 + 10 * ss(60, 150, a);                                // opens up toward the landing zone
    add(a + rnd() * 3, s * (w + rnd() * 4), 20 + rnd() * 9, kind(0.92, 0.04));
    add(a + rnd() * 4, s * (w + 7 + rnd() * 5), 18 + rnd() * 10, kind(0.9, 0.05));
  }
  // forest walls the length of the hole, with birch/oak at the edges
  for (let a = -18; a < LEN + 40; a += 8) for (const s of [-1, 1]) {
    add(a + rnd() * 4, s * (47 + rnd() * 6), 12 + rnd() * 10, kind(0.55, 0.25));
    add(a + rnd() * 4, s * (55 + rnd() * 6), 16 + rnd() * 12, kind(0.8, 0.12));
    if (rnd() < 0.3) add(a + rnd() * 4, s * (63 + rnd() * 7), 18 + rnd() * 11, kind(0.88, 0.08));
  }
  // loose stands in the left rough and behind the green
  for (let i = 0; i < 40; i++) add(160 + rnd() * 260, -(26 + rnd() * 18), 8 + rnd() * 10, kind(0.5, 0.3));
  for (let i = 0; i < 30; i++) add(LEN + 18 + rnd() * 22, -55 + rnd() * 110, 14 + rnd() * 14, kind(0.85, 0.1));

  const rocks = [];
  for (let i = 0; i < 24; i++) {
    const a = 120 + rnd() * 330, o = (rnd() < 0.6 ? -1 : 1) * (40 + rnd() * 26);
    if (clear(a, o)) rocks.push([+a.toFixed(1), +o.toFixed(1), +(0.8 + rnd() * 3.5).toFixed(1)]);
  }

  const path = [[-4, 12], [8, 20], [24, 28]];
  for (let a = 40; a <= 410; a += 20) path.push([a, +pathOff(a).toFixed(1)]);
  path.push([428, 30], [440, 24]);

  Hole3D.register('Pine Hollow', 8, {
    name: 'The Long Saddle',
    guide: 'Drive downhill through the pine chute; the twin bunkers pinch the saddle at 260, so lay back or carry them. The fairway leans left. Take an extra club up the long climb to a green set in the hill.',
    time: 'evening',
    elevation, trees, rocks, path,
  });
})();
