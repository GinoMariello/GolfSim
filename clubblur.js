// Reads club speed from the blur a club leaves in a dim room. Pure JS, works on the rectified camera strip (see overhead.js).
// Each frame is exposed for so long that the club is a faint smear, but the smear moves on by the same distance every frame.
// Every speed and arrival time is tried; the one whose predicted path collects the most change wins.
//   frames: [{ t, pixels }] in time order around the hit; hitAt: roughly when the club met the ball.
//   Returns { mph, impact, score } or null when no club shows
function clubBlur(frames, W, H, scale, hitAt, early = 120, late = 40) {
  const B = 5, cols = W / B | 0, x0 = W / 2;
  const rows = []; for (let y = Math.round(H / 2 - .16 * scale); y + B <= H / 2 + .1 * scale; y += B) rows.push(y);      // the head passes just beside the ball line
  const n = frames.length; if (n < 9) return null;
  const small = frames.map(f => {
    const o = new Float32Array(rows.length * cols * 3);
    rows.forEach((y, r) => { for (let c = 0; c < cols; c++) for (let k = 0; k < 3; k++) { let s = 0; for (let v = 0; v < B; v++) for (let u = 0; u < B; u++) s += f.pixels[((y + v) * W + c * B + u) * 4 + k]; o[(r * cols + c) * 3 + k] = s / B / B; } });
    return o;
  });
  // How much each column differs from the same place a few frames earlier and later. Whatever stays put cancels out.
  const change = small.map((now, i) => {
    const out = new Float32Array(cols); if (i < 2 || i > n - 3) return null;
    const refs = [i - 3, i - 2, i + 2, i + 3].filter(j => j >= 0 && j < n).map(j => small[j]);
    for (let c = 0; c < cols; c++) { const d = []; for (let r = 0; r < rows.length; r++) { let s = 0; for (let k = 0; k < 3; k++) { const j = (r * cols + c) * 3 + k, a = refs.map(q => q[j]).sort((p, q) => p - q), m = a.length >> 1; s += Math.abs(now[j] - (a.length & 1 ? a[m] : (a[m - 1] + a[m]) / 2)); } d.push(s); } d.sort((a, b) => b - a); out[c] = (d[0] + d[1] + d[2]) / 3; }
    return out;
  });
  // Every column has its own noise: patterned floors and mat edges flicker more than plain ones.
  for (let c = 0; c < cols; c++) { const a = change.filter(Boolean).map(v => v[c]).sort((p, q) => p - q), mid = a[a.length >> 1]; for (const v of change) if (v) v[c] = Math.min(6, Math.max(0, v[c] / (mid + 1) - 1)); }
  // A club passes over a place once. A shadow or a mat that slid stays there, before or after.
  const raw = change.map(v => v && Float32Array.from(v));
  for (let i = 0; i < n; i++) if (raw[i]) for (let c = 0; c < cols; c++) {
    const at = j => raw[j] ? raw[j][c] : 0;
    change[i][c] = Math.max(0, raw[i][c] - Math.max(Math.min(at(i - 1), at(i - 2)), Math.min(at(i + 1), at(i + 2))));
  }
  const gaps = frames.slice(1).map((f, i) => f.t - frames[i].t).sort((p, q) => p - q), dt = gaps[gaps.length >> 1];
  if (!(dt > 3 && dt < 25)) return null;                               // at 30 fps a fast club crosses in two or three frames: too few to trust
  // Running sums make a prediction cheap to check.
  const sum = change.map(v => { if (!v) return null; const s = new Float32Array(cols + 1); for (let c = 0; c < cols; c++) s[c + 1] = s[c] + v[c]; return s; });
  const part = (s, a, b) => { const at = x => { x = Math.max(0, Math.min(cols, x)); const i = Math.min(cols - 1, x | 0); return s[i] + (s[i + 1] - s[i]) * (x - i); }; return at(b) - at(a); };
  function rate(v, at, open) {                                          // v in strip pixels per ms, at: when the club meets the ball, open: share of the frame the shutter is open
    const wide = v * dt * open + .03 * scale, flank = Math.max(3, wide / B * .5); let inside = 0, around = 0, cells = 0, side = 0, seen = 0;
    for (let i = 0; i < n; i++) {
      if (!sum[i]) continue;
      if (Math.abs(frames[i].t - at) > 65) continue;                     // the club slows down after the ball: only the speed around it counts
      const mid = v * (frames[i].t - at); if (x0 + mid < 0 || x0 + mid > W) continue;
      const a = (x0 + mid - wide / 2) / B, b = (x0 + mid + wide / 2) / B, w = Math.min(cols, b) - Math.max(0, a), got = part(sum[i], a, b);
      const l = Math.max(0, a) - Math.max(0, a - flank), r = Math.min(cols, b + flank) - Math.min(cols, b);
      inside += got; cells += w; around += part(sum[i], a - flank, a) + part(sum[i], b, b + flank); side += l + r; if (got > w * .5) seen++;
    }
    return seen < 3 ? { s: 0 } : { s: (inside / cells - around / side) * Math.sqrt(cells), seen };
  }
  const MPH = .44704 * scale / 1000; let best = { s: 0 }; const tops = [];
  for (let mph = 8; mph <= 130; mph *= 1.02) {
    let top = 0;
    for (let at = hitAt - early; at <= hitAt + late; at += 2) for (const open of [1, .7, .4, .2]) { const r = rate(mph * MPH, at, open); top = Math.max(top, r.s); if (r.s > best.s) best = { ...r, mph, impact: at }; }
    tops.push({ mph, s: top });
  }
  if (best.s < 8) return null;                                          // empty frames, hands and feet stay below 3; real and simulated clubs reach 14 or more
  if (tops.some(q => Math.abs(Math.log(q.mph / best.mph)) > .5 && q.s > best.s * .87)) return null;      // a very different speed fits as well
  return { mph: best.mph, impact: best.impact, score: best.s };
}
if (typeof module !== 'undefined') module.exports = clubBlur;
