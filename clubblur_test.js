// node clubblur_test.js : a club smeared across dim frames still gives its speed, and frames without one give nothing.
const clubBlur = require('./clubblur.js'), assert = require('assert');
const W = 400, H = 100, S = 160; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, noise = () => (rnd() + rnd() + rnd() - 1.5) * 5;
const floor = new Uint8ClampedArray(W * H * 4).fill(255);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) floor.set(x > 165 && x < 235 && y > 22 && y < 78 ? [95, 165, 90] : x < 240 ? ((x >> 2) + (y >> 2)) & 1 ? [205, 195, 175] : [95, 120, 118] : [228, 210, 185], (y * W + x) * 4);
function clip(mph, open, fps = 57) {                       // the head is 3 cm along its path; the shutter is open for `open` ms
  const v = mph * .44704 * S / 1000, dt = 1000 / fps, start = -300 + rnd() * dt, w = .03 * S, out = [];
  for (let i = 0; i < 480 / dt; i++) {
    const t = start + i * dt, px = new Uint8ClampedArray(floor), a = W / 2 + v * (t - open), b = W / 2 + v * t + w, share = Math.min(1, w / (v * open));
    if (mph) for (let y = 38; y < 56; y++) for (let x = Math.max(0, Math.ceil(a)); x < Math.min(W, b); x++) for (let k = 0; k < 3; k++) px[(y * W + x) * 4 + k] += (95 - px[(y * W + x) * 4 + k]) * share;
    for (let j = 0; j < px.length; j++) if (j % 4 < 3) px[j] += noise();
    out.push({ t, pixels: px });
  }
  return out;
}
let worst = 0;
for (const open of [16, 8]) for (const mph of [15, 25, 40, 60, 80, 100]) for (let k = 0; k < 2; k++) {
  const r = clubBlur(clip(mph, open), W, H, S, 0, 100, 40); assert(r, `${mph} mph not seen`);
  worst = Math.max(worst, Math.abs(r.mph / mph - 1)); assert(Math.abs(r.mph / mph - 1) < .15, `${mph} mph read as ${r.mph.toFixed(1)}`);
}
for (let k = 0; k < 4; k++) assert.equal(clubBlur(clip(0, 16), W, H, S, 0, 100, 40), null, 'no club, no speed');
assert.equal(clubBlur(clip(40, 30, 30), W, H, S, 0, 100, 40), null, 'too few frames a second to trust');
console.log('Blurred club speed within ' + (worst * 100).toFixed(0) + '%, nothing read from empty frames');
