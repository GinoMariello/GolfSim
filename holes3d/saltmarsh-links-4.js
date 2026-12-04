// Saltmarsh Links 4 — dogleg right round a big marram dune; a tidal inlet swallows anything pulled left; green on a low headland.
Hole3D.register('Saltmarsh Links', 4, (() => {
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const bump = (a, o, ca, co, ra, ro) => Math.exp(-(((a - ca) / ra) ** 2) - (((o - co) / ro) ** 2));
  let seed = 4127;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const R = (lo, hi) => lo + (hi - lo) * rnd();
  const f1 = x => +x.toFixed(1);

  function raw(a, o) {
    // tidal inlet: shore falls from the fairway's left edge into a low creek bed
    const inlet = -4.5 * ss(140, 185, a) * (1 - ss(315, 360, a)) * ss(-10, -30, o) * (1 - ss(-52, -74, o));
    // dunes: a long ridge on the right, a big one inside the dogleg, lower hills beyond the inlet
    const right = 7 * ss(34, 68, o) + 7.5 * bump(a, o, 245, 62, 45, 19) + 5 * bump(a, o, 120, 66, 30, 14);
    const farLeft = 3 * ss(-52, -76, o) * (1 - 0.6 * bump(a, o, 250, -70, 70, 10));
    const behind = 4 * ss(438, 460, a);
    // links rumple: small crossing waves everywhere, stronger in the rough and dunes
    const rumple = (0.6 * Math.sin(a / 9.3 + o / 13) + 0.4 * Math.cos(a / 7.1 - o / 9.7) + 0.3 * Math.sin((a + 2 * o) / 13.4)) *
      (0.6 + 0.6 * ss(20, 45, Math.abs(o)));
    // gentle overall fall toward the sea and a raised headland under the green
    const tilt = -0.006 * a + 1.8 * bump(a, o, 420, 0, 30, 24);
    return inlet + right + farLeft + behind + rumple + tilt;
  }
  // level the tee box and the green by blending toward their centre heights
  const zTee = raw(3, 0), zGreen = raw(420, 0);
  function elevation(a, o) {
    const t = 1 - ss(8, 20, Math.hypot(Math.max(0, a - 6, -a), Math.max(0, Math.abs(o) - 5)));
    const g = 1 - ss(14, 24, Math.hypot(a - 420, o));
    const z = raw(a, o);
    return z + (zTee - z) * t + (zGreen - z) * g;
  }

  // a few wind-bent pines and birch scrub in dune hollows
  const trees = [];
  for (let a = 10; a <= 440; a += 22) {
    if (rnd() < 0.75) trees.push([f1(a + R(-6, 6)), f1(R(52, 68)), f1(R(5, 8.5)), rnd() < 0.65 ? 'pine' : 'birch']);
    if (rnd() < 0.35) trees.push([f1(a + R(-6, 6)), f1(-R(58, 68)), f1(R(5, 7)), rnd() < 0.5 ? 'pine' : 'birch']);
  }

  // rocky shoreline: far bank of the inlet, its two ends, and the rough short of it
  const rocks = [];
  for (let a = 172; a <= 328; a += 9) rocks.push([f1(a + R(-2, 2)), f1(-R(52, 55)), f1(R(0.8, 2.4))]);
  for (let o = -48; o <= -24; o += 6) {
    rocks.push([f1(R(163, 167)), f1(o + R(-1, 1)), f1(R(0.7, 1.8))]);
    rocks.push([f1(R(333, 337)), f1(o + R(-1, 1)), f1(R(0.7, 1.8))]);
  }
  for (const [a, o, s] of [[150, -30, 2.5], [140, -38, 1.5], [345, -42, 3], [360, -36, 1.4], [230, 66, 3.5], [300, 62, 2.2]]) rocks.push([a, o, s]);

  // cart path along the right, threading the dune valley
  const path = [[6, 12], [20, 24], [45, 32], [90, 35], [140, 37], [190, 40], [240, 41], [290, 40], [340, 37], [385, 32], [412, 24], [425, 20]];

  return {
    name: 'Sea Lavender Bend',
    guide: 'Dogleg right. The inlet guards the whole left side from 170 to 330; the big dune blocks the right corner. Drive center-right at about 240, then play up the rumpled fairway to a flat green on the low headland.',
    time: 'noon',
    elevation, trees, rocks, path,
  };
})());
