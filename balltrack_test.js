// node balltrack_test.js : a ball crossing the floor gives its speed and direction, and frames without one give nothing.
const ballTrack = require('./balltrack.js'), assert = require('assert');
const W = 400, H = 100, S = 160, EDGE = 236, PER = .44704 * S / 1000; let seed = 11;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, noise = a => (rnd() + rnd() + rnd() - 1.5) * a;
const FLOOR = { wood: [130, 100, 75], tile: [170, 160, 140] };
function clip({ mph, dir = 0, floor = 'wood', ball = true, club = true, unseen = false, flicker = 0, fps = 60 }) {
  const rad = dir * Math.PI / 180, vx = mph * PER * Math.cos(rad), vy = mph * PER * Math.sin(rad), dt = 1000 / fps, start = -300 + rnd() * dt, out = [], rough = Array.from({ length: W * H }, () => noise(24));
  for (let i = 0; i < 600 / dt; i++) {
    const t = start + i * dt, px = new Uint8ClampedArray(W * H * 4).fill(255), light = 1 + (rnd() - .5) * flicker;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++) px[(y * W + x) * 4 + k] = ((x > 165 && x < EDGE && y > 22 && y < 78 ? [95, 165, 90] : FLOOR[floor])[k] + rough[y * W + x]) * light + noise(5);
    const smear = (behind, wide, color, at) => {                       // a shape that moves while the shutter is open
      const N = 24, add = new Float32Array(W * H);
      for (let q = 0; q < N; q++) { const u = Math.max(0, t - 12 * q / N) - 0, cx = W / 2 + vx * u * at - behind, cy = H / 2 + vy * u * at; for (let y = Math.floor(cy - wide); y <= cy + wide; y++) for (let x = Math.floor(cx - 3.4); x <= cx + 3.4; x++) if (x >= 0 && x < W && y >= 0 && y < H && (behind || (x - cx) ** 2 + (y - cy) ** 2 <= 11.6)) add[y * W + x] += 1 / N; }
      for (let j = 0; j < W * H; j++) if (add[j]) for (let k = 0; k < 3; k++) px[j * 4 + k] += (color[k] - px[j * 4 + k]) * add[j];
    };
    if (club && t > 0) smear(8, 8, [60, 60, 65], .75);
    if (ball && !(unseen && t > 0)) smear(0, 3.4, [240, 240, 240], 1);
    out.push({ t, pixels: px });
  }
  return out;
}
let far = 0, off = 0;
for (const floor of ['wood', 'tile']) for (const mph of [10, 25, 45, 65, 80]) for (const dir of [-12, 6]) {
  const r = ballTrack(clip({ mph, dir, floor }), W, H, S, EDGE); assert(r, `${mph} mph at ${dir}° on ${floor} not seen`);
  far = Math.max(far, Math.abs(r.mph / mph - 1)); off = Math.max(off, Math.abs(r.dir - dir));
}
assert(far < .12, 'speed off by ' + far); assert(off < 3, 'direction off by ' + off);
for (const floor of ['wood', 'tile']) for (const flicker of [0, .1]) for (const mph of [15, 40]) { assert.equal(ballTrack(clip({ mph, floor, flicker, ball: false }), W, H, S, EDGE), null, 'a club alone is not a ball'); assert.equal(ballTrack(clip({ mph, floor, flicker, unseen: true }), W, H, S, EDGE), null, 'a ball that leaves unseen is not made up from the club'); }
console.log(`Ball speed within ${(far * 100).toFixed(0)}%, direction within ${off.toFixed(1)}°, nothing read without a ball`);
