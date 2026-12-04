// Pure math: mat-mark reading, club → ball launch, ball flight. No DOM.
const Sim = (() => {
  // ponytail: amateur-average numbers per club; real per-player data replaces these via the speed knob
  const CLUBS = {
    Driver: { speed: 93, smash: 1.45, launch: 11, spin: 2500 },
    '3 Wood': { speed: 87, smash: 1.43, launch: 11, spin: 3300 },
    '5 Wood': { speed: 85, smash: 1.42, launch: 12, spin: 3800 },
    '4 Hybrid': { speed: 83, smash: 1.4, launch: 13, spin: 4300 },
    '5 Iron': { speed: 80, smash: 1.38, launch: 14, spin: 5000 },
    '6 Iron': { speed: 78, smash: 1.36, launch: 16, spin: 5600 },
    '7 Iron': { speed: 76, smash: 1.33, launch: 18, spin: 6300 },
    '8 Iron': { speed: 74, smash: 1.31, launch: 20, spin: 6900 },
    '9 Iron': { speed: 72, smash: 1.28, launch: 22, spin: 7400 },
    PW: { speed: 70, smash: 1.24, launch: 26, spin: 8200 },
    GW: { speed: 68, smash: 1.21, launch: 28, spin: 8500 },
    SW: { speed: 65, smash: 1.18, launch: 30, spin: 8800 },
    LW: { speed: 62, smash: 1.14, launch: 33, spin: 9000 },
    Pitch: { speed: 45, smash: 1.12, launch: 33, spin: 5800 },   // half-swing wedge
    Chip: { speed: 20, smash: 1.1, launch: 24, spin: 2500 },
  };

  // What's printed on a club's sole → our club. Irons/woods/hybrids show a number, wedges a letter or loft (46–64°),
  // drivers "D", "1" or a loft like 9 / 10.5. ponytail: one bag layout (no 3/4-iron, one hybrid); nearest club wins.
  function clubFromText(raw) {
    const t = String(raw).toUpperCase().replace(/[^0-9A-Z.]/g, ' ').trim();
    if (!t) return null;
    const words = t.split(/\s+/), has = w => words.includes(w);
    if (has('PW') || has('P')) return 'PW';
    if (has('GW') || has('AW') || has('G') || has('A') || has('UW')) return 'GW';
    if (has('SW') || has('S')) return 'SW';
    if (has('LW') || has('L')) return 'LW';
    if (has('D') || has('DR')) return 'Driver';
    for (const w of words) {
      const m = w.match(/^(\d{1,2}(?:\.\d)?)([A-Z]?)$/); if (!m) continue;
      const n = parseFloat(m[1]), suffix = m[2];
      if (m[1].includes('.')) return n <= 13 ? 'Driver' : n <= 16.5 ? '3 Wood' : '5 Wood';   // lofts like 10.5, 15.5
      if (suffix === 'W') return n <= 3 ? '3 Wood' : '5 Wood';
      if (suffix === 'H') return '4 Hybrid';
      if (n >= 44 && n <= 49) return 'PW';
      if (n >= 50 && n <= 53) return 'GW';
      if (n >= 54 && n <= 57) return 'SW';
      if (n >= 58 && n <= 64) return 'LW';
      if (n === 1) return 'Driver';
      if (n === 3) return '3 Wood';
      if (n === 4) return '4 Hybrid';
      if (n >= 5 && n <= 9) return n + ' Iron';
    }
    return null;
  }

  // mask: Uint8Array w*h of changed pixels. ball: {x,y} px. targetDeg: target direction in the image, 0 = up.
  // Returns strike offset (px, along target / to the right of it) and the mark's axis angle vs target = club path.
  function analyzeMark(mask, w, h, ball, targetDeg) {
    let n = 0, sx = 0, sy = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) { n++; sx += x; sy += y; }
    if (!n) return { n: 0 };
    const cx = sx / n, cy = sy / n;
    let xx = 0, yy = 0, xy = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) {
      const dx = x - cx, dy = y - cy; xx += dx * dx; yy += dy * dy; xy += dx * dy;
    }
    const th = targetDeg * Math.PI / 180;
    const t = [Math.sin(th), -Math.cos(th)], l = [Math.cos(th), Math.sin(th)];
    const ang = 0.5 * Math.atan2(2 * xy, xx - yy); // principal axis
    let a = [Math.cos(ang), Math.sin(ang)];
    if (a[0] * t[0] + a[1] * t[1] < 0) a = [-a[0], -a[1]];
    const path = Math.atan2(a[0] * l[0] + a[1] * l[1], a[0] * t[0] + a[1] * t[1]) * 180 / Math.PI;
    const d = [cx - ball.x, cy - ball.y];
    return { n, along: d[0] * t[0] + d[1] * t[1], lat: d[0] * l[0] + d[1] * l[1], path, cx, cy };
  }

  // swing: {club, speedMph, path, face, along, lat} where along/lat are in ROI radii (from analyzeMark / roi).
  function launch({ club, speedMph, path = 0, face = 0, along = 0, lat = 0 }) {
    const c = CLUBS[club];
    let smash = c.smash, la = c.launch;
    if (along < -0.25) { smash *= 0.85; la += 2; }                 // mark behind the ball = fat
    smash *= 1 - Math.min(0.15, 0.1 * Math.abs(lat));             // toe / heel strike
    const ballSpeed = speedMph * smash;
    const spin = c.spin * (speedMph / c.speed);
    const startDir = 0.75 * face + 0.25 * path;                    // face mostly decides start line
    const tilt = Math.max(-45, Math.min(45, (face - path) * 2));   // face-to-path decides curve
    return { clubSpeed: speedMph, ballSpeed, launch: la, spin, startDir, tilt };
  }

  // Ball flight with drag + Magnus lift. x right, y toward target, z up (meters). Returns yards.
  // ground(xYd, yYd): terrain height in yards relative to the launch spot (default flat). The ball lands where it meets it.
  function fly({ ballSpeed, launch, spin, startDir, tilt }, ground = () => 0) {
    const rho = 1.225, r = 0.02135, A = Math.PI * r * r, m = 0.04593, g = 9.81, dt = 0.005;
    const v0 = ballSpeed * 0.44704, el = launch * Math.PI / 180, hd = startDir * Math.PI / 180;
    let v = [v0 * Math.cos(el) * Math.sin(hd), v0 * Math.cos(el) * Math.cos(hd), v0 * Math.sin(el)];
    let p = [0, 0, 0], w = spin * 2 * Math.PI / 60;
    const ti = tilt * Math.PI / 180;
    const ax = [Math.cos(hd) * Math.cos(ti), -Math.sin(hd) * Math.cos(ti), -Math.sin(ti)]; // spin axis
    const pts = [[0, 0, 0]];
    let apex = 0, t = 0;
    const Y = 1.09361;
    while (t < 15) {
      const s = Math.hypot(...v), S = r * w / s;
      const Cd = 0.2 + 0.25 * S, Cl = Math.min(0.42, 2.6 * S - 3.4 * S * S);   // fitted: irons peak 25–35 yd and land at 44–50°
      const cr = [ax[1] * v[2] - ax[2] * v[1], ax[2] * v[0] - ax[0] * v[2], ax[0] * v[1] - ax[1] * v[0]];
      const cn = Math.hypot(...cr) || 1, k = 0.5 * rho * A * s * s / m;
      for (let i = 0; i < 3; i++) v[i] += (-k * Cd * v[i] / s + k * Cl * cr[i] / cn - (i === 2 ? g : 0)) * dt;
      for (let i = 0; i < 3; i++) p[i] += v[i] * dt;
      w *= 1 - dt / 25; t += dt;
      apex = Math.max(apex, p[2]);
      if (Math.round(t / dt) % 10 === 0) pts.push(p.slice());
      if (v[2] < 0 && p[2] * Y <= ground(p[0] * Y, p[1] * Y)) break;   // landed
    }
    pts.push(p.slice());
    const descent = Math.atan2(-v[2], Math.hypot(v[0], v[1])) * 180 / Math.PI;
    const carry = p[1] * Y;
    const roll = Math.max(0, (55 - descent) / 55) * 0.18 * carry * (spin > 5000 ? 0.4 : 1);
    const dirH = Math.atan2(v[0], v[1]);
    return {
      pts: pts.map(q => q.map(x => x * Y)), carry, total: carry + roll,
      offline: (p[0] + Math.sin(dirH) * roll / Y) * Y, apex: apex * Y, descent, time: t,
      land: [p[0] * Y, p[1] * Y], landDir: dirH * 180 / Math.PI, roll,          // for terrain roll-out
      vLand: v.map(c => c * Y), spinLand: w * 60 / (2 * Math.PI),                 // yd/s and rpm at touchdown, for bounces

    };
  }

  return { CLUBS, clubFromText, analyzeMark, launch, fly };
})();
if (typeof module !== 'undefined') module.exports = Sim;
