// Saltmarsh Links 7 — longest par 4: a straight corridor between two tall marram dunes, rumpled waves, a swale before a raised green.
Hole3D.register('Saltmarsh Links', 7, (() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const g = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
  let seed = 7707;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const R = (lo, hi) => lo + (hi - lo) * rnd();
  const L = 445;

  function elevation(a, o) {
    const ao = Math.abs(o);
    const play = ss(10, 35, a) * (1 - ss(395, 420, a));                       // rumples fade out at tee and green
    const tee = 1.5 * (1 - ss(8, 30, a));                                     // slightly raised tee deck
    const waves = play * (1.4 * Math.sin(a / 19 + 0.6) + 0.6 * Math.sin(a / 11 + o / 16)) * (1 - 0.4 * ss(15, 30, ao));
    const swale = -2.6 * g(a, 402, 11) * (1 - ss(20, 45, ao));                // hollow short of the green
    const green = 2.2 * ss(405, 428, a);                                      // raised green plateau
    const dunes = 11 * ss(28, 66, ao) * (1 + 0.2 * Math.sin(a / 23 + (o > 0 ? 1.7 : 0)));
    const hummock = ss(28, 50, ao) * (1.3 * Math.sin(a / 13 + o / 12) + 0.8 * Math.cos(a / 9 - o / 15));
    const back = 6 * ss(468, 485, a) * (0.8 + 0.2 * Math.sin(o / 13));       // dune wall behind the green
    return tee + waves + swale + green + dunes + hummock + back;
  }

  // wind-bent scrub pines and birch tucked in dune hollows
  const trees = [];
  for (let a = 10; a <= 470 && trees.length < 34; a += R(18, 30)) for (const side of [-1, 1]) {
    if (rnd() < 0.75) trees.push([+(a + R(-4, 4)).toFixed(1), +(side * R(49, 68)).toFixed(1), +R(5, 9).toFixed(1), rnd() < 0.7 ? 'pine' : 'birch']);
  }

  // weathered rock outcrops on the dune faces and near the swale
  const rocks = [];
  for (let i = 0; i < 22; i++) rocks.push([+R(-15, 480).toFixed(1), +((rnd() < 0.5 ? -1 : 1) * R(40, 68)).toFixed(1), +R(0.8, 4.5).toFixed(1)]);
  for (const [a, o, s] of [[398, -30, 1.6], [404, 31, 1.2], [392, 34, 0.9]]) rocks.push([a, o, s]);

  // cart path down the left dune valley floor
  const path = [];
  for (let a = 4; a <= 440; a += 20) path.push([a, -(36 + 4 * Math.sin(a / 40)) + (a < 20 ? 18 - a * 0.9 : 0)]);
  path.push([450, -26]);

  return {
    name: 'Dune Corridor',
    guide: 'Longest par 4, dead straight between the dunes. Drive left of the big bunker at 270. Rumpled fairway kicks the ball about; the deep swale short of the raised green swallows run-ups, so carry it.',
    time: 'evening',
    elevation, trees, rocks, path,
  };
})());
