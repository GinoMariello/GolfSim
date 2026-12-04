// Saltmarsh Links 2 — par 5 dogleg left: tidal creek and salt marsh down the right, dunes on the left, green in a dune pocket.
Hole3D.register('Saltmarsh Links', 2, (() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  let seed = 2202;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const R = (lo, hi) => lo + (hi - lo) * rnd();
  const f = x => +x.toFixed(1);

  function elevation(a, o) {
    const play = ss(6, 22, a) * ss(16, 30, Math.hypot(a - 500, o));                         // calm tee and green
    const marsh = -3.2 * ss(16, 34, o) * ss(15, 40, a) * (1 - ss(270, 300, a));            // land falls to the creek
    const dunesL = (7 + 2.5 * Math.sin(a / 23)) * ss(34, 64, -o);                           // dune ridge on the left
    const dunesR = 6 * ss(40, 66, o) * ss(270, 310, a);                                     // dunes right beyond the marsh
    const pocket = 5 * ss(16, 40, Math.hypot(a - 500, o)) * ss(420, 470, a);                // dune bowl round the green
    const hummock = (0.7 * Math.sin(a / 8.5 + o / 11) * Math.cos(o / 7.5 - a / 19) + 0.5 * Math.sin(a / 5.3 - o / 6.1)) * play;
    const swale = -0.9 * Math.exp(-((a - 400) ** 2) / 300) * play;                         // hollow short of the green
    const lump = (1.4 * Math.sin(a / 13 + o / 9) + 0.9 * Math.cos(a / 7 - o / 10)) * ss(38, 60, Math.abs(o)); // rumpled dunes
    return 1.5 + marsh + dunesL + dunesR + pocket + hummock + swale + lump;
  }

  // scenery stays off tee, fairway corridor, green, marsh
  const clear = (a, o) => !(a < 12 && Math.abs(o) < 10) && Math.abs(o) > 26 && Math.hypot(a - 500, o) > 20 &&
    !(a > 22 && a < 278 && o > 18 && o < 46) && a >= -20 && a <= 540 && Math.abs(o) <= 70;

  const trees = [];
  const addT = (a, o, h, k) => { if (clear(a, o) && trees.length < 40) trees.push([f(a), f(o), f(h), k]); };
  for (let i = 0; i < 120 && trees.length < 34; i++) {                                     // short wind-bent pines and scrub birch in dune hollows
    const a = R(-15, 535), o = rnd() < 0.7 ? -R(48, 68) : R(50, 68);
    addT(a, o, R(5, 9), rnd() < 0.65 ? 'pine' : 'birch');
  }

  const rocks = [];
  const addR = (a, o, s) => { if (clear(a, o) || (o > 42 && o < 50)) rocks.push([f(a), f(o), f(s)]); };
  for (let a = 34; a <= 266 && rocks.length < 24; a += 11) addR(a + R(-3, 3), R(43.5, 47), R(0.6, 1.8));   // weathered stones on the marsh bank
  for (let i = 0; i < 40 && rocks.length < 50; i++) addR(R(0, 530), -R(46, 68), R(1, 4));               // outcrops in the dunes

  const path = [[3, -12], [14, -24], [40, -32], [90, -36], [150, -38], [210, -36], [270, -34], [330, -36], [390, -38], [440, -36], [478, -30], [492, -22]];

  return {
    name: 'Curlew Creek',
    guide: 'Drive left-center; the land falls right into the tidal creek for 270 yards. Lay up short of the dogleg left, then play over the swale at 400 to a flat green in a ring of dunes. Long or wide finds the slopes.',
    time: 'morning',
    elevation, trees, rocks, path,
  };
})());
