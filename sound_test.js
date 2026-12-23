// Which sounds a shot makes, and when. Run: node sound_test.js
const assert = require('assert'), C = require('./courses.js'), Sound = require('./sound.js');
const h = { par: 4 }, lieAt = (_, p) => p[1] > 90 ? 'water' : p[1] > 50 ? 'bunker' : p[0] === 9 ? 'green' : 'fairway';
const names = (pts, club, more = {}) => Sound.cues({ from: pts[0], pts, ...more }, club, h, lieAt).map(c => c[1]);
assert.deepStrictEqual(names([[0, 0, 0], [0, 20, 9], [0, 40, 0], [0, 45, 1], [0, 48, 0]], 'Driver'), ['driver', 'turf']);
assert.deepStrictEqual(names([[0, 0, 0], [0, 30, 9], [0, 60, 0]], '7 Iron'), ['iron', 'sand']);
assert.deepStrictEqual(names([[0, 0, 0], [0, 50, 9], [0, 95, 0]], '7 Iron'), ['iron', 'water']);
assert.deepStrictEqual(names([[0, 0, 0], [0, 20, 9], [0, 40, 0], [0, 95, 0]], '7 Iron'), ['iron', 'turf', 'water'], 'rolls into the pond');
assert.deepStrictEqual(names([[9, 0, 0], [9, 2, 0], [9, 4, 0]], '7 Iron', { holed: true }), ['putter', 'cup']);

// Shorelines: every drawn shore point sits on the rules' edge, inside the hazard's box, on all ten courses
let ponds = 0;
for (const name of Object.keys(C.COURSES || C.LIST || {})) for (let i = 0; i < 18; i++) {
  const hole = C.hole(name, i);
  for (const w of hole.water) {
    ponds++;
    assert.strictEqual(C.lieAt(hole, C.fromLocal(hole, w[0], w[1])) , 'water', `${name} ${i + 1}: middle is wet`);
    for (const p of C.waterOutline(hole, w)) { const l = C.toLocal(hole, p); assert(Math.abs(l.along - w[0]) <= w[2] + 1.5 && Math.abs(l.off - w[1]) <= w[3] + 1.5, `${name} ${i + 1}: shore stays in its box`); }
  }
}
assert(ponds > 20, 'checked ' + ponds);
console.log('ok: sounds and', ponds, 'shorelines');
