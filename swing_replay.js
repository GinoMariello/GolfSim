// Run with node swing_replay.js or open swing_replay.html.
const Replay = (() => {
  const math = typeof require === 'function' ? require('./sim.js') : Sim;
  const detector = typeof require === 'function' ? require('./strikedet.js') : StrikeDet;
  const W = 160, H = 120, ball = { x: 80, y: 60 }, roi = 35;
  const scale = 160; // calibrated pixels per metre, overhead
  // Driver averages from Trackman (links in README). Only the renderer gets the swing.
  const cases = [
    { name: 'LPGA pace', swing: { mph: 96, angle: 0 }, reference: { ballSpeed: 143, carry: 223 } },
    { name: 'PGA pace', swing: { mph: 115, angle: 0 }, reference: { ballSpeed: 171, carry: 282 } },
    { name: 'Angled swing', swing: { mph: 84, angle: 9 } },
    { name: 'Straight swing', swing: { mph: 88, angle: 0 }, seed: 88 },
    { name: 'Practice', swing: { mph: 101, angle: -5, miss: true } }
  ];

  // Variable frame rate: 1 ms exposures around contact, ordinary cadence in quiet periods.
  function* camera({ mph, angle, miss }, seed = 37) {
    const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
    const turf = Float32Array.from({ length: W * H }, () => random() * 24 - 12);
    const a = angle * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    for (let t = -312; t <= 800; t += t >= -12 && t < 12 ? 1 : 30) {
      const frame = new Uint8ClampedArray(W * H * 4);
      const travel = mph * 0.44704 * scale * t / 1000;
      const gain = 1 + 0.035 * Math.sin(t / 51);
      for (let i = 0; i < W * H; i++) {
        const x = i % W - ball.x, y = Math.floor(i / W) - ball.y;
        const u = x * c + y * s, v = x * s - y * c;
        const h = v - travel + 10, lateral = u - travel ** 2 / (2 * scale * 1.4);
        const noise = turf[i] + 5 * (random() - 0.5);
        const shade = gain * (1 - 0.23 * Math.exp(-((h - 6) ** 2) / 300));
        let r = 48 + noise, g = 125 + noise, b = 59 + noise;
        if (!miss && v >= -10 && v <= Math.min(19, travel) && Math.abs(u) < 6 + noise / 15) {
          r = 214 + noise; g = 202 + noise; b = 68 + noise;
        }
        const dy = v - (miss ? 0 : Math.max(0, travel) * 1.48);
        if (u * u + dy * dy < 12) r = g = b = 242 - 3 * dy;
        if (lateral < -6 && Math.abs(h + lateral * 0.23) < 1) r = g = b = 185;
        // Dark crown, polished leading edge and a curved downswing.
        if ((lateral / 10) ** 2 + (h / 7) ** 2 <= 1) {
          r = g = b = h > 5 ? 205 : 25 + lateral;
        }
        frame[4*i] = r * shade; frame[4*i+1] = g * shade;
        frame[4*i+2] = b * shade; frame[4*i+3] = 255;
      }
      yield { frame, ms: t + 312 };
    }
  }

  function reader() {
    const det = detector({ W, H, ball, roi });
    const track = [], shots = [], events = [];
    function push({ frame, ms }) {
      // Centroid of a dark, neutral clubhead in the approach half of the mat.
      let n = 0, x = 0, y = 0;
      for (let i = 0; i < W * H; i++) {
        const j = i * 4;
        if (frame[j+1] > 50 || Math.abs(frame[j] - frame[j+1]) > 12) continue;
        x += i % W; y += Math.floor(i / W); n++;
      }
      if (n > 100 && y/n > ball.y + 7 && y/n < H - 8) track.push({ x:x/n, y:y/n, ms });
      const e = det.push(frame, ms);
      if (!e) return;
      events.push(e.type);
      if (e.type !== 'strike') return;
      const m = math.analyzeMark(e.mask, W, H, ball, 0);
      if (m.n < 15 || track.length < 3) return;
      const first = track[0], last = track.at(-1);
      const speedMph = Math.hypot(last.x-first.x, last.y-first.y) * 1000 /
        ((last.ms-first.ms) * scale * 0.44704);
      const path = Math.max(-20, Math.min(20, m.path));
      const face = m.faceRel === null ? path * 0.6 : Math.max(-20, Math.min(20, path + m.faceRel));
      const launch = math.launch({ club:'Driver', speedMph, path, face, along:m.along/roi, lat:m.lat/roi });
      const { carry, total, offline, apex } = math.fly(launch);
      shots.push({ ...launch, path, face, carry, total, offline, apex });
    }
    return { push, shots, events };
  }

  function compare(test, result) {
    const { events, shots } = result;
    if (test.swing.miss) return { ok: events.includes('practice') && !events.includes('strike') && !shots.length, rows: [] };
    if (shots.length !== 1 || events.filter(e => e === 'strike').length !== 1) return { ok:false, rows:[] };
    const target = { clubSpeed:test.swing.mph, path:test.swing.angle, ...test.reference };
    const limits = { clubSpeed:3, path:3, ballSpeed:8, carry:15 };
    const rows = ['clubSpeed','path','ballSpeed','carry','total','offline','apex'].map(key => {
      const value = shots[0][key], expected = target[key];
      const error = expected == null ? null : value - expected;
      return { key, value, expected, error, ok:Number.isFinite(value) && (error === null || Math.abs(error) <= limits[key]) };
    });
    return { ok:rows.every(r => r.ok), rows };
  }
  return { camera, reader, cases, compare, W, H };
})();

if (typeof module !== 'undefined') {
  module.exports = Replay;
  if (require.main === module) for (const test of Replay.cases) {
    const result = Replay.reader();
    for (const sample of Replay.camera(test.swing, test.seed)) result.push(sample);
    const { ok, rows } = Replay.compare(test, result);
    console.log(test.name, ok ? 'PASS' : 'FAIL', result.events.join(' → '));
    for (const r of rows) console.log(' ', r.key, r.value.toFixed(1), r.error === null ? '' :
      'expected ' + r.expected + ' Δ ' + r.error.toFixed(1) + (r.ok ? '' : ' FAIL'));
    if (!ok) process.exitCode = 1;
  }
}
