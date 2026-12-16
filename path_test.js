// End-to-end check of mat-mark reading: paint streaks at KNOWN club-path angles and strike offsets onto a noisy mat,
// run them through StrikeDet + Sim.analyzeMark, and compare the recovered path/offset with the truth.
// Run: node path_test.js
const StrikeDet = require('./strikedet.js'), { analyzeMark } = require('./sim.js');
const W = 160, H = 120, FPS = 30, BALL = { x: 80, y: 98 }, ROI = 22;
const LOOKS = { A: [235, 215, 50, 0.9], B: [245, 245, 245, 0.8], C: [205, 205, 110, 0.35] };
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

function mat() {
  const m = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const j = (y * W + x) * 4, g = 1 + 0.12 * Math.sin(x / 31) * Math.cos(y / 23); m[j] = 55 * g; m[j + 1] = 120 * g; m[j + 2] = 58 * g; m[j + 3] = 255; }
  return m;
}
// streak: ellipse with its long axis at `pathDeg` from straight-up (positive = leaning right going up), centred at ball + offset
const HARD = !!process.env.HARD;
function paint(px, look, pathDeg, aspect, cx, cy, r) {
  const [tr, tg, tb, k] = LOOKS[look], p = pathDeg * Math.PI / 180, ux = Math.sin(p), uy = -Math.cos(p), vx = -uy, vy = ux, A = 15, B = A / aspect, ph1 = HARD ? r() * 6 : 0, ph2 = HARD ? r() * 6 : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = x - cx, dy = y - cy, a = (dx * ux + dy * uy) / A, b = (dx * vx + dy * vy) / B, d = a * a + b * b; if (d > 1) continue;
    let w = k * Math.min(1, (1 - d) * 4); if (HARD) { if (r() < 0.2) continue; w *= 0.55 + 0.45 * Math.sin(x * 0.9 + ph1) * Math.cos(y * 0.7 + ph2); if (w < 0) continue; }
    const j = (y * W + x) * 4; px[j] += (tr - px[j]) * w; px[j + 1] += (tg - px[j + 1]) * w; px[j + 2] += (tb - px[j + 2]) * w;
  }
}
// swept head: a face line of half-width HW moved L px along the path; rel = face - path (deg) slants its leading/trailing edges
function paintSwept(px, look, p, rel, cx, cy, r) {
  const [tr, tg, tb, k] = LOOKS[look], pr = p * Math.PI / 180, rr = rel * Math.PI / 180, ux = Math.sin(pr), uy = -Math.cos(pr), vx = -uy, vy = ux, HW = 6, L = 30;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = x - cx, dy = y - cy, u = dx * ux + dy * uy, v = dx * vx + dy * vy, s = v / Math.cos(rr), t = u + s * Math.sin(rr);
    if (Math.abs(s) > HW || Math.abs(t) > L / 2) continue; if (HARD && r() < 0.2) continue;
    const j = (y * W + x) * 4; px[j] += (tr - px[j]) * k; px[j + 1] += (tg - px[j + 1]) * k; px[j + 2] += (tb - px[j + 2]) * k;
  }
}
function run(look, pathDeg, aspect, latRoi, alongRoi, seed, rel) {
  const r = rng(seed), mr = rng(seed + 9999), base = mat(), d = StrikeDet({ W, H, ball: BALL, roi: ROI }); d.setBase(base);
  const cx = BALL.x + latRoi * ROI, cy = BALL.y - alongRoi * ROI;
  for (let i = 1; i < 50; i++) {
    const px = new Uint8ClampedArray(base);
    for (let j = 0; j < px.length; j += 4) { const n = (r() + r() - 1) * 6; px[j] += n; px[j + 1] += n; px[j + 2] += n; }
    if (i >= 12 && i <= 15) { const by = BALL.y + 30 - (i - 12) * 18; for (let y = by - 4; y < by + 4; y++) for (let x = BALL.x - 40; x < BALL.x + 40; x++) { if (y < 0 || y >= H) continue; const j = (y * W + x) * 4; px[j] = px[j + 1] = px[j + 2] = 200; } }   // club passing through
    if (i >= 14) (rel === undefined ? paint : (a, b, c, d2, e, f, g) => paintSwept(a, b, c, rel, e, f, g))(px, look, pathDeg, aspect, cx, cy, rng(seed + 9999));
    const ev = d.push(px, i * 1000 / FPS);
    if (ev && ev.type === 'strike') { const m = analyzeMark(ev.mask, W, H, BALL, 0); return m.n ? { path: m.path, faceRel: m.faceRel, lat: m.lat / ROI, along: m.along / ROI } : null; }
  }
  return null;
}

const paths = [-16, -12, -8, -4, -2, 0, 2, 4, 8, 12, 16], aspects = HARD ? [1.2, 1.5, 2] : [1.5, 2, 3], lats = [-0.4, 0, 0.4], alongs = [-0.2, 0.1], looks = Object.keys(LOOKS);
let n = 0, found = 0, rows = [], seed = 1;
for (const look of looks) for (const aspect of aspects) for (const lat of lats) for (const al of alongs) for (const p of paths) {
  n++; const m = run(look, p, aspect, lat, al, seed++); if (m) { found++; rows.push({ look, aspect, truth: p, got: m.path, err: m.path - p, latErr: m.lat - lat, alongErr: m.along - al }); }
}
const stat = a => { const e = a.map(r => r.err), mean = e.reduce((s, v) => s + v, 0) / e.length; return { n: a.length, bias: mean, rmse: Math.sqrt(e.reduce((s, v) => s + v * v, 0) / e.length), mae: e.reduce((s, v) => s + Math.abs(v), 0) / e.length }; };
const f = o => `n ${String(o.n).padStart(3)}  bias ${o.bias.toFixed(1).padStart(5)}  mae ${o.mae.toFixed(1).padStart(4)}  rmse ${o.rmse.toFixed(1).padStart(4)}`;
console.log(`detected ${found}/${n}`);
console.log('all          ', f(stat(rows)));
for (const k of looks) console.log('look ' + k + '      ', f(stat(rows.filter(r => r.look === k))));
for (const k of aspects) console.log('aspect ' + k + '    ', f(stat(rows.filter(r => r.aspect === k))));
const cls = p => p > 3 ? 'out-to-in(+)' : p < -3 ? 'in-to-out(-)' : 'straight';
const big = rows.filter(r => Math.abs(r.truth) >= 8), sign = big.filter(r => Math.sign(r.got) === Math.sign(r.truth)).length;
console.log(`sign right at |path|>=8: ${sign}/${big.length}`);
const c3 = rows.filter(r => cls(r.got) === cls(r.truth)).length; console.log(`3-way class (±3°) right: ${c3}/${rows.length}`);
console.log('offset error (roi): lat mae', (rows.reduce((s, r) => s + Math.abs(r.latErr), 0) / rows.length).toFixed(2), ' along mae', (rows.reduce((s, r) => s + Math.abs(r.alongErr), 0) / rows.length).toFixed(2));
console.log('by truth path (mean got):', paths.map(p => { const a = rows.filter(r => r.truth === p); return p + '→' + (a.reduce((s, r) => s + r.got, 0) / (a.length || 1)).toFixed(1); }).join('  '));

// face: swept-head marks with known path AND face-to-path
const rels = [-12, -8, -4, 0, 4, 8, 12], frows = []; let fn = 0;
for (const look of looks) for (const lat of lats) for (const p of [-10, -4, 0, 4, 10]) for (const rel of rels) { fn++; const m = run(look, p, 0, lat, 0, seed++, rel); if (m && m.faceRel !== null) frows.push({ p, rel, got: m.faceRel, path: m.path }); }
const fe = frows.map(r => r.got - r.rel), fm = fe.reduce((s, v) => s + Math.abs(v), 0) / fe.length;
console.log(`\nface-to-path: read ${frows.length}/${fn}, mae ${fm.toFixed(1)}°, bias ${(fe.reduce((s, v) => s + v, 0) / fe.length).toFixed(1)}°`);
console.log('by truth face-path (mean got):', rels.map(q => { const a = frows.filter(r => r.rel === q); return q + '→' + (a.reduce((s, r) => s + r.got, 0) / (a.length || 1)).toFixed(1); }).join('  '));
const fcls = v => v > 3 ? 'open' : v < -3 ? 'closed' : 'square'; console.log('open/square/closed right:', frows.filter(r => fcls(r.got) === fcls(r.rel)).length + '/' + frows.length);
console.log('path from swept marks mae:', (frows.reduce((s, r) => s + Math.abs(r.path - r.p), 0) / frows.length).toFixed(1) + '°');
