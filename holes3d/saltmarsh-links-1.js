// Saltmarsh Links 1 — opening par 4: rumpled fairway between marram dunes, twin pots at the landing, swale before a low plateau green.
Hole3D.register('Saltmarsh Links', 1, (() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  let seed = 1101;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const R = (lo, hi) => lo + (hi - lo) * rnd();
  const r1 = v => +v.toFixed(1);

  function elevation(a, o) {
    const ao = Math.abs(o);
    const dPin = Math.hypot(a - 360, o), dTee = Math.hypot(a - 3, o);
    const calm = ss(16, 26, dPin) * ss(9, 18, dTee);                     // flat green and tee
    const landing = 1 - 0.55 * ss(40, 15, Math.abs(a - 225));            // gentler bumps where drives land
    const hummock = (0.9 * Math.sin(a / 7.3 + o / 9.1) + 0.7 * Math.cos(a / 5.9 - o / 6.7) + 0.5 * Math.sin(a / 11 + o / 4.3)) * landing;
    const dune = (12 + 3 * Math.sin(a / 37) + 2 * Math.cos(a / 23 + o / 30)) * ss(38, 80, ao); // marram ridges either side
    const back = 8 * ss(372, 405, a) * (1 - ss(40, 70, ao) * 0.3);       // dune wall behind the green
    const swale = -1.8 * Math.exp(-((a - 330) ** 2) / 90) * (1 - ss(20, 40, ao)); // hollow short of the green
    const plateau = 1.4 * ss(28, 14, dPin);                              // green sits up a touch
    const teeDeck = 1.2 * ss(18, 8, dTee);
    return hummock * calm * (1 - ss(40, 60, ao) * 0.7) + dune + back + swale + plateau + teeDeck;
  }

  const ok = (a, o) => Math.abs(o) > 46 || (Math.abs(o) > 30 && a > 20 && Math.hypot(a - 360, o) > 20);
  // a few wind-bent pines and birch scrub tucked in dune hollows
  const trees = [];
  while (trees.length < 22) {
    const a = R(-10, 395), o = (rnd() < 0.5 ? -1 : 1) * R(48, 69);
    if (ok(a, o)) trees.push([r1(a), r1(o), r1(rnd() < 0.6 ? R(5, 9) : R(5, 7)), rnd() < 0.6 ? 'pine' : 'birch']);
  }
  // weathered rock poking out of dune faces
  const rocks = [];
  while (rocks.length < 26) {
    const a = R(-15, 398), o = (rnd() < 0.5 ? -1 : 1) * R(44, 70);
    if (ok(a, o)) rocks.push([r1(a), r1(o), r1(R(0.7, 3.2))]);
  }
  rocks.push([392, -24, 2.5], [394, 20, 3]);

  // cart path weaving through the right-side rough and dune foot
  const path = [];
  for (let a = 8; a <= 352; a += 16) path.push([a, r1(35 + 6 * Math.sin(a / 45))]);
  path.unshift([2, 12], [5, 22]);

  return {
    name: 'Marram Gate',
    guide: 'Drive between the twin pots at 220-230; left one bites the draw, right one the fade. The fairway rumples so expect odd kicks. A swale guards the front, so land the approach on the raised green.',
    time: 'morning',
    elevation, trees, rocks, path,
  };
})());
