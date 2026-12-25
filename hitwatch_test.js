// node hitwatch_test.js : placing a ball, stepping on the mat and addressing it are not hits; the ball leaving is.
const HitWatch = require('./hitwatch.js'), assert = require('assert');
const W = 160, H = 120, S = 260, box = { left: 28, right: 132, top: 21, bottom: 99 }, DT = 1000 / 57;
function view({ ball, hand, club, rest, astray, mark, silver }) {
  const px = new Uint8ClampedArray(W * H * 4).fill(255);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x - W / 2, v = y - H / 2, n = Math.random() * 8;
    let c = x > box.left && x < box.right && y > box.top && y < box.bottom ? [90 + n, 165 + n, 85 + n] : [120, 118, 115];
    if (Math.abs(v) < 1) c = [30, 34, 30];
    if (mark && Math.abs(u + 8) < 16 && Math.abs(v) < 6) c = silver ? [190, 200, 190] : [55, 115, 50];
    if (ball && u * u + v * v < 5.5 ** 2) c = [225, 222, 205];
    if (club && Math.abs(u + 11) < 5 && Math.abs(v) < 10) c = [170, 172, 175];
    if (club === 'over' && Math.abs(u) < 8 && Math.abs(v) < 12) c = [60, 60, 62];
    if (astray && (u - 28) ** 2 + (v - 12) ** 2 < 5.5 ** 2) c = [225, 222, 205];
    if (rest && u > -40 && u < -12 && Math.abs(v) < 11) c = [70, 72, 75];
    if (hand && Math.abs(u + 5) < 15 && v < 8) c = [205, 150, 125];
    px.set(c, (y * W + x) * 4);
  }
  return px;
}
function play(parts, start = {}) {
  const w = HitWatch(W, H, S), events = []; w.learn(view(start), box);
  let t = 0; for (const [ms, what] of parts) for (const end = t + ms; t < end; t += DT) { const e = w.push(view(what), t); if (e) events.push(e); }
  return { events: events.join(), w, t };
}
const placed = [[300, {}], [900, { hand: 1 }], [600, { ball: 1 }]];
let r = play(placed); assert.equal(r.events, 'ready'); assert(!r.w.struck(r.t - 500), 'placing a ball is not a strike');
r = play([[300, {}], [700, { hand: 1 }], [300, { mark: 1 }]]); assert.equal(r.events, ''); assert(!r.w.left, 'no ball was there'); assert(!r.w.struck(r.t - 280), 'a foot that brushes the mat is not a strike');
for (const mark of [0, 1]) { r = play([...placed, [500, { ball: 1, club: 1 }], [500, { ball: 1 }], [40, { hand: 1 }], [300, { mark }]]); assert.equal(r.events, 'ready,hit'); assert(r.w.struck(r.t - 280)); }
assert.equal(play([...placed, [400, { ball: 1, club: 'over' }], [400, { ball: 1 }]]).events, 'ready', 'a club over the ball is not a hit');
assert.equal(play([...placed, [900, { ball: 1, hand: 1 }], [300, {}]]).events, 'ready,removed');
r = play([[500, {}], [40, { hand: 1 }], [250, { mark: 1 }]]); assert(r.w.struck(r.t - 240), 'a strike without a ball still counts');
r = play([...placed, [40, { hand: 1 }], [250, { mark: 1, silver: 1 }]]); assert(r.w.left, 'the ball is gone though the mark hides the mat'); assert(r.w.struck(r.t - 240), 'a silver mark still counts');
r = play([[300, {}], [600, { hand: 1 }], [1200, { ball: 1, rest: 1 }]]); assert.equal(r.events, 'set', 'a club resting on the mat does not hide a set ball'); assert(r.w.set);
r = play([[300, {}], [600, { hand: 1 }], [1200, { ball: 1, rest: 1 }], [600, { ball: 1 }], [40, { hand: 1 }], [200, {}]]); assert.equal(r.events, 'set,ready,hit');
r = play([[300, {}], [600, { hand: 1 }], [1200, { ball: 1, rest: 1 }], [120, { ball: 1 }], [40, { hand: 1 }], [200, {}]]); assert.equal(r.events, 'set,hit', 'a short backswing');
r = play([...placed, [300, { ball: 1, club: 1 }], [200, { ball: 1 }]]); assert(r.w.set, 'still set after a waggle');
r = play([[300, {}], [600, { hand: 1 }], [900, { astray: 1 }]]); assert.equal(r.events, ''); assert(r.w.stray, 'a ball beside its spot is noticed'); assert(!play(placed).w.stray);
console.log('Hits told apart from placing, stepping, addressing and removing');
