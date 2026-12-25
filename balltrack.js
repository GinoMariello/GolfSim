// Follows the ball off the mat after a hit. Pure JS, works on the rectified camera strip (see overhead.js): target to the right, ball spot in the middle.
// The ball vanishes from its spot between two frames. A bright streak that left the spot at that moment, at one steady speed, is the ball.
// Every speed and direction is tried; the one whose predicted streaks are brightest against the floor beside them wins.
//   frames: [{ t, pixels }] in time order around the hit; edge: where the mat ends on the target side, in strip pixels.
//   Returns { mph, dir, impact, seen, score } or null. mph is along the floor; dir is in degrees, right of the target is positive.
function ballTrack(frames, W, H, scale, edge) {
  const n = frames.length, x0 = Math.ceil(edge) + 3, w = W - x0, BALL = Math.round(.043 * scale), LONG = 2 * BALL;
  if (n < 9 || w < 40) return null;
  const grey = (f, x, y) => { const j = (y * W + x) * 4; return (f.pixels[j] + f.pixels[j + 1] + 2 * f.pixels[j + 2]) / 4; };      // floors and mats are weak in blue, a white ball is not
  const middle = a => a.sort((p, q) => p - q)[a.length >> 1];
  // When the ball left: the biggest lasting drop in brightness on its spot.
  let left = { drop: 25 };
  for (const [ox, oy] of [[0, 0], [-3, 0], [3, 0], [0, -3], [0, 3]]) {
    const v = frames.map(f => { let s = 0, c = 0; for (let y = -2; y <= 1; y++) for (let x = -2; x <= 1; x++) { s += grey(f, W / 2 + ox + x, H / 2 + oy + y); c++; } return s / c; });
    for (let k = 3; k <= n - 2; k++) { const drop = middle(v.slice(Math.max(0, k - 5), k)) - middle(v.slice(k, k + 5)); if (drop > left.drop + .5 || left.v === v && drop > left.drop - 8 && v[k - 1] > v[k] + left.drop / 2) left = { drop: Math.max(drop, left.drop), k, v, bright: middle(v.slice(Math.max(0, k - 5), k)) }; }
  }
  if (!left.k) return null;
  const gaps = frames.slice(1).map((f, i) => f.t - frames[i].t).sort((p, q) => p - q), dt = gaps[gaps.length >> 1];
  if (!(dt > 3 && dt < 25)) return null;
  const from = frames[left.k - 1].t - dt * .6, to = frames[left.k].t + dt * .6;
  // Brightness above what each place usually shows, as running sums so any box is cheap to read.
  const use = []; for (let k = left.k - 1; k < n; k++) use.push(k);
  const usual = new Float32Array(w * H), noise = new Float32Array(w * H), a = new Float32Array(n);
  for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) { for (let k = 0; k < n; k++) a[k] = grey(frames[k], x + x0, y); a.sort(); usual[y * w + x] = a[n >> 1]; noise[y * w + x] = a[n >> 1] - a[n >> 2]; }
  const boxes = use.map(k => {
    const d = new Float32Array(w * H), S = new Float64Array((w + 1) * (H + 1)); let sum = 0;
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < w; x++, i++) { d[i] = Math.max(-30, Math.min(60, grey(frames[k], x + x0, y) - usual[i])); sum += d[i]; }
    sum /= w * H;                                                                            // exposure changes light everything at once
    for (let y = 0; y < H; y++) for (let x = 0, r = 0; x < w; x++) { r += d[y * w + x] - sum - noise[y * w + x]; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + r; }
    return (p, q, y) => S[(y + BALL) * (w + 1) + q] - S[y * (w + 1) + q] - S[(y + BALL) * (w + 1) + p] + S[y * (w + 1) + p];
  });
  const lane = W / 2 - x0, BIT = 12;
  function rate(vx, slope, t0, y0, open, each) {
    const half = (vx * dt * open + BALL) / 2; let inside = 0, cells = 0, around = 0, side = 0;
    for (let i = 0; i < use.length; i++) {
      const go = vx * (frames[use[i]].t - t0), x = go + lane; if (go < 0 || x + half < BALL) continue; if (x - half > w - BALL) break;
      const p = Math.max(0, Math.round(x - half)), q = Math.min(w, Math.round(x + half)), row = c => Math.round(y0 + slope * (c - lane) + H / 2 - BALL / 2);
      let v = 0, c = 0, av = 0, ac = 0;
      const beside = (a, b, y) => { if (b > a && y >= 0 && y + BALL <= H) { av += boxes[i](a, b, y); ac += b - a; } };
      const bits = Math.max(1, Math.round((q - p) * Math.abs(slope) / 2)) , step = Math.max(BIT, (q - p) / bits);      // a slanted streak is followed in short pieces
      for (let a = p; a < q; a += step) {
        const l = Math.round(a), r = Math.min(q, Math.round(a + step)), y = row((l + r) / 2); if (r <= l || y < 0 || y + BALL > H) continue;
        v += boxes[i](l, r, y); c += r - l; beside(l, r, y - BALL); beside(l, r, y + BALL);
      }
      if (c < BALL) continue;
      beside(Math.max(0, p - LONG), p, row(p - BALL)); beside(q, Math.min(w, q + LONG), row(q + BALL));
      each?.push({ over: v / c - av / (ac || 1), c, x: (p + q) / 2, y: row((p + q) / 2) });
      inside += v; cells += c; around += av; side += ac;
    }
    return cells ? (inside / cells - around / (side || 1)) * Math.sqrt(cells / BALL) : 0;
  }
  const PER = .44704 * scale / 1000;                                                        // strip pixels per ms in one mph
  let top = { s: 0 }; const tops = [];
  const attempt = (mph, turn, t0, y0, open) => { const s = rate(mph * PER, turn, t0, y0, open); if (s > top.s) top = { s, mph, turn, t0, y0, open }; return s; };
  for (let mph = 5; mph <= 130; mph *= 1.05) { let best = 0; for (let turn = -.42; turn <= .42; turn += .03) for (let t0 = from; t0 <= to; t0 += 3) for (const open of [1, .6, .25]) best = Math.max(best, attempt(mph, turn, t0, 0, open)); tops.push({ mph, s: best }); }
  if (!top.s) return null;
  for (const [f, tn, tt, yy] of [[.025, .015, 1.5, 1.5], [.01, .006, .75, .75]]) { const c = top; for (let i = -3; i <= 3; i++) for (let j = -2; j <= 2; j++) for (let k = -3; k <= 3; k++) for (let l = -2; l <= 2; l++) { const t0 = c.t0 + k * tt, y0 = c.y0 + l * yy; if (t0 < from || t0 > to || Math.abs(y0) > 4) continue; for (const open of [1, .8, .6, .4, .25]) attempt(c.mph * (1 + i * f), c.turn + j * tn, t0, y0, open); } }
  const each = []; rate(top.mph * PER, top.turn, top.t0, top.y0, top.open, each);
  const mean = each.reduce((s, e) => s + e.over * e.c, 0) / each.reduce((s, e) => s + e.c, 0), seen = each.filter(e => e.over > mean * .4).length;
  // How bright should it be? A ball smeared over a long streak is as much fainter as the streak is longer than the ball.
  let floor = 0; for (const e of each) for (let u = 0; u < BALL; u++) floor += usual[Math.min(H - 1, e.y + u) * w + Math.min(w - 1, e.x | 0)] / BALL / each.length;
  const should = (left.bright - floor) * .7 * BALL * BALL / (top.mph * PER * dt * top.open + BALL), real = mean / should;
  const rival = Math.max(...tops.filter(q => Math.abs(Math.log(q.mph / top.mph)) > .3).map(q => q.s)) / top.s;
  const even = each.every(e => e.over < mean * 2.2);
  if (!(top.s > 85 && seen >= 2 && seen >= Math.min(each.length - 1, each.length * .7) && even && should > 25 && real > .5 && real < 2.8 && rival < .95)) return null;
  return { mph: top.mph / Math.cos(Math.atan(top.turn)), dir: Math.atan(top.turn) * 180 / Math.PI, impact: top.t0, seen, score: top.s };
}
if (typeof module !== 'undefined') module.exports = ballTrack;
