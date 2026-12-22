// Pure math: mat-mark reading, club → ball launch, ball flight. No DOM.
const Sim = (() => {
  // ponytail: amateur-average numbers per club; real per-player data replaces these via the speed knob
  const CLUBS = {
    Driver: { speed: 93, smash: 1.45, launch: 11, spin: 2500 },
    '3 Wood': { speed: 87, smash: 1.43, launch: 11, spin: 3300 },
    '5 Wood': { speed: 85, smash: 1.42, launch: 12, spin: 3800 },
    '4 Hybrid': { speed: 83, smash: 1.4, launch: 13, spin: 4300 },
    '4 Iron': { speed: 82, smash: 1.39, launch: 13, spin: 4650 },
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
  // drivers "D", "1" or a loft like 9 / 10.5. ponytail: one bag layout (no 3-iron, one hybrid); nearest club wins.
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
      if (n === 4) return '4 Iron';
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
    let path = Math.atan2(a[0] * l[0] + a[1] * l[1], a[0] * t[0] + a[1] * t[1]) * 180 / Math.PI;
    const d = [cx - ball.x, cy - ball.y];
    // Face relative to path. The swept head leaves a stripe: its long sides run along the path, its leading/trailing edges lie along the
    // face line. Fit the sides to correct the path direction (the principal axis is pulled by slanted ends), then fit the end slant in that frame:
    // faceRel = face - path (deg), null when the mark is too round or too small to read.
    const ev1 = (xx + yy) / 2, ev2 = Math.sqrt(((xx - yy) / 2) ** 2 + xy * xy), elong = Math.sqrt((ev1 + ev2) / Math.max(1e-6, ev1 - ev2));
    const slope = (pts) => { let sv = 0, su = 0, svv = 0, svu = 0; const m = pts.length, a0 = 0; for (const [v, u] of pts) { sv += v; su += u; svv += v * v; svu += v * u; } const den = m * svv - sv * sv; return den ? (m * svu - sv * su) / den : 0; };
    const bins = (phi, along) => {                                              // 1 px bins across (along=false: by v, extent in u) or along (by u, extent in v)
      const c = [Math.cos(phi), Math.sin(phi)], cols = new Map();
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (mask[y * w + x]) {
        const dx = x - cx, dy = y - cy, u = dx * c[0] + dy * c[1], v = -dx * c[1] + dy * c[0], k = Math.round(along ? u : v), q = along ? v : u, e = cols.get(k);
        if (!e) cols.set(k, [q, q, 1]); else { if (q < e[0]) e[0] = q; if (q > e[1]) e[1] = q; e[2]++; }
      }
      const all = [...cols.entries()].filter(([, e]) => e[2] >= 3); if (!all.length) return all;
      const ks = all.map(([k]) => k), lo = Math.min(...ks), hi = Math.max(...ks), mid = (lo + hi) / 2, half = (hi - lo) / 2 * (along ? 0.6 : 0.8);   // central part only: the slanted ends truncate the side edges, the corners blur the end edges
      return all.filter(([k]) => Math.abs(k - mid) <= half);
    };
    let phi = ang, faceRel = null; if (Math.cos(phi) * t[0] + Math.sin(phi) * t[1] < 0) phi += Math.PI;
    if (elong >= 1.8) {
      for (let it = 0; it < 3; it++) { const b = bins(phi, true); if (b.length < 5) break; phi += Math.atan((slope(b.map(([u, e]) => [u, e[0]])) + slope(b.map(([u, e]) => [u, e[1]]))) / 2); }
      const b = bins(phi, false);
      if (b.length >= 5) faceRel = Math.max(-25, Math.min(25, -Math.atan((slope(b.map(([v, e]) => [v, e[0]])) + slope(b.map(([v, e]) => [v, e[1]]))) / 2) * 180 / Math.PI));
      const c = [Math.cos(phi), Math.sin(phi)]; path = Math.atan2(c[0] * l[0] + c[1] * l[1], c[0] * t[0] + c[1] * t[1]) * 180 / Math.PI;
    }
    return { n, along: d[0] * t[0] + d[1] * t[1], lat: d[0] * l[0] + d[1] * l[1], path, faceRel, cx, cy };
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
  // env: { windMph, windDir (deg the wind blows toward: 0 = tailwind, 90 = to the right), rho (kg/m³; thinner air at altitude/heat) }.
  // Drag and lift act on velocity relative to the air, so headwinds cost carry and crosswinds push the ball sideways.
  function fly({ ballSpeed, launch, spin, startDir, tilt }, ground = () => 0, env = {}) {
    const rho = env.rho || 1.225, r = 0.02135, A = Math.PI * r * r, m = 0.04593, g = 9.81, dt = 0.005;
    const v0 = ballSpeed * 0.44704, el = launch * Math.PI / 180, hd = startDir * Math.PI / 180;
    let v = [v0 * Math.cos(el) * Math.sin(hd), v0 * Math.cos(el) * Math.cos(hd), v0 * Math.sin(el)];
    let p = [0, 0, 0], w = spin * 2 * Math.PI / 60;
    const ti = tilt * Math.PI / 180;
    const ax = [Math.cos(hd) * Math.cos(ti), -Math.sin(hd) * Math.cos(ti), -Math.sin(ti)]; // spin axis
    const wd = (env.windDir || 0) * Math.PI / 180, wm = (env.windMph || 0) * 0.44704, wv = [wm * Math.sin(wd), wm * Math.cos(wd), 0];
    const pts = [[0, 0, 0]];
    let apex = 0, t = 0;
    const Y = 1.09361;
    while (t < 15) {
      const u = v.map((c, i) => c - wv[i]), s = Math.max(1e-6, Math.hypot(...u)), S = r * w / s;   // u = ball velocity through the air
      // Experimental golf-ball lift fit (Lyu et al., 2018, Fig. 4).
      // Hold lift at the vertex beyond the rising branch: extrapolating
      // the quadratic into slow, high-spin flight would reverse lift.
      const spinRatio = Math.min(S, 1.99 / (2 * 3.25));
      const Cd = 0.2 + 0.25 * S, Cl = spinRatio * (1.99 - 3.25 * spinRatio);
      const cr = [ax[1] * u[2] - ax[2] * u[1], ax[2] * u[0] - ax[0] * u[2], ax[0] * u[1] - ax[1] * u[0]];
      const cn = Math.hypot(...cr) || 1, k = 0.5 * rho * A * s * s / m;
      const before = p.slice();
      // Integrate displacement with the mean velocity across the step.
      for (let i = 0; i < 3; i++) {
        const dv = (-k * Cd * u[i] / s + k * Cl * cr[i] / cn - (i === 2 ? g : 0)) * dt;
        p[i] += (v[i] + 0.5 * dv) * dt;
        v[i] += dv;
      }
      // Interpolate the ground crossing instead of counting the whole
      // final step (which can travel several inches underground).
      const clearance = q => q[2] - ground(q[0] * Y, q[1] * Y) / Y;
      const end = v[2] < 0 ? clearance(p) : Infinity;
      if (end <= 0) {
        const start = Math.max(0, clearance(before));
        const fraction = start / (start - end || 1);
        for (let i = 0; i < 3; i++) p[i] = before[i] + fraction * (p[i] - before[i]);
        t += dt * fraction;
        w *= 1 - dt * fraction / 25;
        break;
      }
      w *= 1 - dt / 25; t += dt;
      apex = Math.max(apex, p[2]);
      if (Math.round(t / dt) % 10 === 0) pts.push(p.slice());
    }
    pts.push(p.slice());
    const descent = Math.atan2(-v[2], Math.hypot(v[0], v[1])) * 180 / Math.PI;
    const carry = Math.hypot(p[0], p[1]) * Y;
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
