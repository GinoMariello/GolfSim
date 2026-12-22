// More input combinations than the benchmark page, without using tour averages.
const assert = require('node:assert/strict');
const Replay = require('./swing_replay');
const Sim = require('./sim');
for (let mph = 65; mph <= 125; mph += 5) {
  const angle = mph % 21 - 10;
  for (const miss of [false, true]) {
    const result = Replay.reader();
    for (const sample of Replay.camera({ mph, angle, miss }, mph * 11)) result.push(sample);
    assert.deepEqual(result.events, ['swing', miss ? 'practice' : 'strike'], JSON.stringify({mph, angle, miss}));
    assert.equal(result.shots.length, miss ? 0 : 1);
    if (!miss) assert.ok(Math.abs(result.shots[0].clubSpeed - mph) < 3, 'speed at ' + mph);
  }
}
console.log('13 strikes and 13 practice swings OK');

// Rotating a straight flight in calm air changes the landing coordinates,
// but cannot change distance or height.
for (const club of Object.keys(Sim.CLUBS)) {
  const launch = Sim.launch({club, speedMph: Sim.CLUBS[club].speed});
  const straight = Sim.fly(launch);
  const rotated = Sim.fly({...launch, startDir: 25});
  assert.ok(Math.abs(straight.carry - rotated.carry) < 1e-6, club);
  assert.ok(Math.abs(straight.apex - rotated.apex) < 1e-6, club);
  assert.ok(Math.abs(straight.pts.at(-1)[2]) < 1e-6, club);
}
console.log('Landing and direction invariance OK');
