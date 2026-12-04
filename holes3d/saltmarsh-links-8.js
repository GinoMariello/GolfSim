// Saltmarsh Links 8 — long par 5 bending left round tall marram dunes, rumpled fairway falling to a tidal burn, green on a low rise beyond.
(() => {
  const LEN = 545, BURN = 460;
  const sstep = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const gauss = (a, o, a0, o0, sa, so) => Math.exp(-(((a - a0) / sa) ** 2) - (((o - o0) / so) ** 2));
  const raw = (a, o) => {
    const bank = sstep(12, 34, Math.abs(a - BURN));          // 0 on the flat burn floor, 1 away from it
    const hum = 0.55 * Math.sin(a / 8.5 + o / 13) * Math.sin(o / 7 - a / 21)
      + 0.4 * Math.sin(a / 13 + 1.1) * Math.cos(o / 11 + 0.7);  // links rumple
    const swale = -0.9 * gauss(a, o, 250, 6, 30, 14) - 0.7 * gauss(a, o, 380, -8, 25, 12);
    const leftDunes = sstep(-34, -68, o) * (5 + 2.5 * Math.sin(a / 23 + 0.5) + 1.5 * Math.sin(a / 9.5));
    const rightDunes = sstep(38, 62, o) * (3 + 1.8 * Math.sin(a / 19 + 2) + 1.2 * Math.sin(a / 11 + 1));
    const cornerDune = 7 * gauss(a, o, 305, -66, 34, 22) + 3.5 * gauss(a, o, 240, -60, 24, 16); // inside of the dogleg
    const fall = 2.5 - 3 * sstep(330, 445, a) + 3.2 * sstep(475, 515, a); // drops to the burn, rises to the green
    return fall + bank * (hum + swale) + sstep(12, 55, Math.abs(a - BURN)) * (leftDunes + rightDunes + cornerDune) - 3.5 * (1 - bank);
  };
  const zPin = raw(LEN, 0), zTee = raw(3, 0);
  const elevation = (along, off) => {
    let z = raw(along, off);
    z = zPin + (z - zPin) * sstep(14, 30, Math.hypot(along - LEN, off));
    z = zTee + (z - zTee) * sstep(8, 22, Math.hypot(along - 3, off));
    return z;
  };

  // deterministic PRNG
  let s = 80545;
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  const free = (a, o, pad) => {
    const ao = Math.abs(o);
    if (Math.hypot(a - LEN, o) < 13 + pad) return false;
    if (a < 8 + pad && ao < 7 + pad) return false;
    if (a > 148 - pad && a < LEN && ao < 22 + pad) return false;
    if (Math.abs(a - BURN) < 12 + pad && ao < 45 + pad) return false;
    return a >= -20 && a <= LEN + 40 && ao <= 70;
  };

  // a few short, wind-bent pines and birch scrub tucked in the dune hollows
  const trees = [];
  const tree = (a, o, h, k) => { if (trees.length < 40 && free(a, o, 3)) trees.push([+a.toFixed(1), +o.toFixed(1), +h.toFixed(1), k]); };
  for (const [a0, o0, n] of [[90, -60, 4], [215, -64, 5], [345, -62, 4], [175, 60, 3], [395, 63, 4], [565, -40, 4], [520, 58, 3]])
    for (let i = 0; i < n; i++) tree(a0 + (rnd() - 0.5) * 22, o0 + (rnd() - 0.5) * 10, 5 + rnd() * 4, rnd() < 0.55 ? 'pine' : 'birch');

  // weathered stone revetting the burn banks, plus outcrops in the dunes
  const rocks = [];
  const rock = (a, o, sz) => { if (rocks.length < 60 && free(a, o, 0.5)) rocks.push([+a.toFixed(1), +o.toFixed(1), +sz.toFixed(1)]); };
  for (const a0 of [BURN - 14, BURN + 14]) for (const side of [-1, 1]) for (let o = 24; o <= 66; o += 5 + rnd() * 3) rock(a0 + (rnd() - 0.5) * 1.5, side * o, 0.6 + rnd() * 1.2);
  for (const [a, o] of [[130, -55], [300, -66], [440, 60], [560, 50]]) for (let i = 0; i < 3; i++) rock(a + rnd() * 8, o + (rnd() - 0.5) * 6, 1.2 + rnd() * 2.5);

  // cart path threads the right-side dunes, crosses the burn on a footbridge, ends beside the green
  const path = [];
  for (let a = 6; a <= 530; a += 12) {
    const o = a < 40 ? 8 + a * 0.7 : 35 + 4 * Math.sin(a / 55) + (a > 490 ? -(a - 490) * 0.05 : 0);
    path.push([a, +o.toFixed(1)]);
  }
  path.push([542, 26]);

  Hole3D.register('Saltmarsh Links', 8, {
    name: 'Burnside',
    guide: 'Favour the right; the big dunes guard the left corner. The fairway falls toward the burn at 448: lay up to about 430 for a wedge, or carry 472 and the green sits on a gentle rise just beyond.',
    time: 'evening',
    elevation, trees, rocks, path,
  });
})();
