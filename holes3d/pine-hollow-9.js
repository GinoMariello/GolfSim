// Pine Hollow 9 — the closing par 4: fairway tilts toward a pond on the right, green in a pine amphitheater.
(() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const PIN = 400;

  function raw(a, o) {
    const t = ss(8, 50, a);                                     // keep the tee flat
    const roll = t * (2.2 * Math.sin(a / 65 + 0.4) + 1.4 * Math.sin(o / 28 + a / 85));
    const climb = 5 * ss(30, 380, a);                           // gentle march uphill toward the clubhouse
    const pond = -7 * Math.exp(-(((a - 280) / 75) ** 2 + ((o - 32) / 24) ** 2));
    const banks = 4 * ss(45, 70, -o) + 2.5 * ss(50, 70, o);    // forest rises on both flanks
    const d = Math.hypot(a - PIN, o);
    const behind = ss(-0.4, 0.7, d ? (a - PIN) / d : 0);
    const bowl = 11 * ss(22, 62, d) * behind;                   // amphitheater rising behind the green
    return roll + climb + pond + banks + bowl;
  }
  const g0 = raw(PIN, 0);

  function elevation(a, o) {
    const w = ss(15, 30, Math.hypot(a - PIN, o));               // 0 on the green, 1 away from it
    return g0 + (raw(a, o) - g0) * w;
  }

  // deterministic PRNG
  let s = 9091;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pick = () => { const r = rnd(); return r < 0.72 ? 'pine' : r < 0.88 ? 'oak' : 'birch'; };

  const trees = [];
  for (let a = -18; a <= 438; a += 7) {
    for (const side of [-1, 1]) {
      const rows = side < 0 ? 3 : 2;
      for (let k = 0; k < rows; k++) {
        const o = side * (47 + k * 7.5 + rnd() * 5);
        const aa = a + rnd() * 5 - 2.5;
        // open up behind the green: thin the trees in the amphitheater
        if (aa > 410 && Math.hypot(aa - PIN, o) < 60 && rnd() < 0.85) continue;
        if (aa < -20 || aa > 440 || Math.abs(o) > 69) continue;
        const kind = pick();
        const ht = kind === 'pine' ? 14 + rnd() * 14 : kind === 'oak' ? 9 + rnd() * 7 : 8 + rnd() * 6;
        trees.push([+aa.toFixed(1), +o.toFixed(1), +ht.toFixed(1), kind]);
      }
    }
  }
  // a few specimen oaks on the amphitheater crest
  for (const [a, o] of [[438, -30], [436, 26], [439, 4]]) trees.push([a, o, 16, 'oak']);

  const rocks = [];
  for (let a = 224; a <= 336; a += 10) rocks.push([a + rnd() * 4, 43 + rnd() * 1.5, +(0.6 + rnd() * 1.4).toFixed(2)]);
  rocks.push([215, 30, 1.6], [214, 36, 1.1], [345, 28, 1.4], [346, 38, 1.0]);
  for (const [a, o] of [[60, -55], [62, -58], [190, 52], [330, -60], [333, -57], [420, 48], [118, 60]])
    rocks.push([a, o, +(2 + rnd() * 3).toFixed(2)]);

  const path = [[-6, -10], [4, -22], [30, -28], [80, -32], [130, -36], [180, -33], [230, -30],
    [280, -34], [330, -38], [370, -40], [405, -36], [422, -24], [428, -6], [428, 10]];

  Hole3D.register('Pine Hollow', 9, {
    name: 'Homeward Hollow',
    guide: 'Favor the left half off the tee: everything tilts right toward the pond. Long irons into an amphitheater green; stay right of the bunker, the bowl behind will feed a long shot back down.',
    time: 'evening',
    elevation, trees, rocks, path,
  });
})();
