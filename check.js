// node check.js — sanity checks for sim.js
const assert = require('assert');
const { CLUBS, analyzeMark, launch, fly } = require('./sim.js');

for (const club of Object.keys(CLUBS)) {
  const f = fly(launch({ club, speedMph: CLUBS[club].speed }));
  console.log(club.padEnd(7), 'carry', f.carry.toFixed(0), 'apex', f.apex.toFixed(0), 'off', f.offline.toFixed(1));
}
const drv = fly(launch({ club: 'Driver', speedMph: 93 }));
assert(drv.carry > 190 && drv.carry < 245, 'driver carry');
assert(Math.abs(drv.offline) < 1, 'straight shot stays straight');
const i7 = fly(launch({ club: '7 Iron', speedMph: 76 }));
assert(i7.carry > 130 && i7.carry < 165, '7i carry');
assert(fly(launch({ club: '7 Iron', speedMph: 76, face: 3, path: -3 })).offline > 5, 'open face, out-to-in = fade right');
assert(fly(launch({ club: '7 Iron', speedMph: 76, face: -2, path: 3 })).offline < -5, 'closed to path = draw left');
assert(fly(launch({ club: '7 Iron', speedMph: 76, along: -0.5 })).carry < i7.carry - 10, 'fat loses distance');

// mark: a diagonal streak leaning right as it goes up (toward target) → positive path
const w = 40, h = 40, m = new Uint8Array(w * h);
for (let i = 0; i < 15; i++) m[(25 - i) * w + (18 + Math.round(i * 0.3))] = 1;
const r = analyzeMark(m, w, h, { x: 20, y: 20 }, 0);
assert(r.path > 10 && r.path < 25, 'path from streak ' + r.path);
assert(analyzeMark(new Uint8Array(4), 2, 2, { x: 0, y: 0 }, 0).n === 0, 'empty mask');
// courses
const C = global.Courses = require('./courses.js');
let seed = 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
for (const name of Object.keys(C.COURSES)) {
  assert.strictEqual(C.COURSES[name].holes.length, 18, name + ' has 18 holes');
  for (const part of ['front', 'back']) assert((name === 'The Short Loop' ? [27] : [35, 36]).includes(C.par(name, part)), `${name} ${part} par`);
}
// range: target greens hold the ball where the yardage says
for (const t of C.hole(C.RANGE, 0).targets) assert(C.lieAt(C.hole(C.RANGE, 0), C.targetSpot(t)) === 'green' && Math.abs(Math.hypot(...C.targetSpot(t)) - t[0]) < 1e-6, 'range target ' + t[0]);
assert.strictEqual(C.lieAt(C.hole(C.RANGE, 0), [0, 0]), 'tee');
const h6 = C.hole('Pine Hollow', 5);
assert.strictEqual(C.lieAt(h6, [0, 100]), 'water', 'pond in front of hole 6');
assert.strictEqual(C.lieAt(h6, h6.pin), 'green');
assert.strictEqual(C.lieAt(C.hole('Pine Hollow', 0), [0, 200]), 'fairway');
assert.strictEqual(C.lieAt(C.hole('Pine Hollow', 0), [60, 200]), 'trees');
const dogleg = C.hole('Pine Hollow', 0), pinLoc = C.toLocal(dogleg, dogleg.pin);
assert(Math.abs(pinLoc.along - 380) < 1 && Math.abs(pinLoc.off) < 1, 'pin is 380 along the bent line');
// a duffed ~60-yd shot into the pond costs a penalty stroke and drops short of the water
const st = C.start('Pine Hollow', 5), duff = fly(launch({ club: 'SW', speedMph: 60 }));
C.applyShot(st, duff, 0);
assert.strictEqual(st.strokes, 2, 'water penalty');
assert.notStrictEqual(st.lie, 'water', 'dropped out of the water');
// One exceptional round is legal. Check each stroke independently, then
// apply the existing plausibility bounds to a sample of complete rounds.
const carries = Object.fromEntries(Object.keys(CLUBS).map(c=>[c,fly(launch({club:c,speedMph:CLUBS[c].speed})).carry]));
// node check.js 0/4 … 3/4 share out the courses so the parts can run side by side
const [part,parts]=(process.argv[2]||'0/1').split('/').map(Number);
function checkRounds(terrain) {
  for (const [name,course] of Object.entries(C.COURSES).filter((_,i)=>i%parts===part)) {
    const totals=[];
    for(let trial=1;trial<=20;trial++){
      let state=trial;
      const random=()=> (state=state*16807%2147483647)/2147483647;
      let total=0;
      course.holes.forEach((_,i)=>{
        const h=C.hole(name,i);
        const ground=terrain ? Hole3D.ground(C,h,Hole3D.get(name,i+1)) : undefined;
        const s=C.start(name,i,ground);
        let expected=0;
        while(!s.done){
          const count=s.shots.length;
          assert(count<h.par+5,'hole failed to terminate');
          const putting=s.lie==='green';
          if(putting) C.puttOut(s,random);
          else {
            const to=C.dist(s.ball,h.pin)+C.elevationTo(s,h.pin);
            const club=Object.keys(CLUBS).find(c=>carries[c]<=to-3)||'Chip';
            const launchData=launch({club,speedMph:CLUBS[club].speed*C.LIE_SPEED[s.lie]});
            const aim=C.defaultAim(s,terrain?carries[club]:fly(launchData).carry);
            C.applyShot(s,fly(launchData,C.shotGround(s,aim)),aim);
          }
          assert.equal(s.shots.length,count+1);
          const shot=s.shots.at(-1);
          const landing=C.lieAt(h,shot.pts.at(-1));
          const penalty=putting?shot.penalty:Number(landing==='water'||landing==='ob');
          if(putting)assert(s.done&&penalty>=0&&penalty<=2&&s.strokes<=Math.max(h.par+5,expected+1),'putting finishes the hole');
          expected+=1+penalty;
          assert.equal(shot.penalty,penalty);
          assert.equal(s.strokes,expected);
          assert(s.ball.every(Number.isFinite));
          assert.equal(s.done,C.dist(s.ball,h.pin)===0||expected>=h.par+5);
        }
        const snapshot=JSON.stringify(s);
        C.putt(s,0,1);
        C.applyShot(s,duff,0);
        assert.equal(JSON.stringify(s),snapshot,'finished hole changed');
        total+=expected;
      });
      totals.push(total);
    }
    const mean=totals.reduce((a,b)=>a+b,0)/totals.length;
    console.log(name,terrain?'terrain':'flat','20 rounds',Math.min(...totals),Math.max(...totals),'mean',mean);
    assert(mean>=(C.par(name)<60?40:60) && mean<=(terrain?120:110), name+' implausible average');
  }
}
checkRounds(false);

// terrain physics
{
  const flat = fly(launch({ club: '7 Iron', speedMph: 76 }));
  const up = fly(launch({ club: '7 Iron', speedMph: 76 }), (x, y) => y * 0.08);        // steady uphill
  const down = fly(launch({ club: '7 Iron', speedMph: 76 }), (x, y) => -y * 0.08);
  assert(up.carry < flat.carry - 5 && down.carry > flat.carry + 5, `uphill shorter, downhill longer (${up.carry|0}/${flat.carry|0}/${down.carry|0})`);
  assert.deepStrictEqual(fly(launch({ club: 'PW', speedMph: 70 })).carry, fly(launch({ club: 'PW', speedMph: 70 }), () => 0).carry, 'flat default unchanged');

  // roll: a fairway tilted right-down pulls a straight roll to the right; flat fairway rolls straight
  const h1 = C.hole('Pine Hollow', 3);
  const tilt = C.start('Pine Hollow', 3, (x, y) => -0.15 * x), level = C.start('Pine Hollow', 3);
  const rT = C.roll(tilt, [0, 230], 0, 15), rL = C.roll(level, [0, 230], 0, 15);
  assert(Math.abs(rL.rest[0]) < 0.01 && rL.rest[1] > 240, 'flat roll goes straight ~15 yd');
  assert(rT.rest[0] > 3, 'side slope kicks the ball downhill: ' + rT.rest[0].toFixed(1));
  // a ball stopped on a slope steeper than the grass can hold keeps going
  const hill = C.start('Pine Hollow', 3, (x, y) => -0.5 * y);
  assert(C.roll(hill, [0, 230], 0, 0.5).rest[1] > 240, 'steep downslope keeps the ball rolling');
  // bunkers stop the ball dead
  const bk = h1.bunkers[0], bp = C.fromLocal(h1, bk[0], bk[1]);
  assert.deepStrictEqual(C.roll(level, bp, 0, 20).rest, bp, 'no roll out of a bunker');
}

// full rounds on the real 3D terrain
{
  global.Hole3D = require('./hole3d.js');
  require('fs').readdirSync('holes3d').forEach(f => require('./holes3d/' + f));
  checkRounds(true);
}
console.log('terrain ok');

// putting
{
  const h = C.hole('Pine Hollow', 1), pin = h.pin;
  const flat = C.start('Pine Hollow', 1);
  const at = ft => [pin[0], pin[1] - ft / 3];
  // a perfect read on a flat green drops
  flat.ball = at(12); flat.lie = 'green';
  const rd = C.readPutt(flat); C.putt(flat, rd.aim, rd.speed);
  assert(flat.done && flat.strokes === 1, 'perfect 12-ft putt drops');
  // a hard putt rolls over the cup without dropping
  const fast = C.start('Pine Hollow', 1); fast.ball = at(6); fast.lie = 'green';
  C.putt(fast, 0, 6); assert(!fast.done, 'charged putt lips out / runs past');
  // the read plays break on a side-sloped green: aim uphill (left when the green falls right)
  const tilt = C.start('Pine Hollow', 1, (x, y) => -0.02 * x); tilt.ball = at(20); tilt.lie = 'green';
  const tr = C.readPutt(tilt);
  assert(tr.aim < -1, 'aims left of the hole on a right-falling green: ' + tr.aim.toFixed(2));
  const tc = C.start('Pine Hollow', 1, (x, y) => -0.02 * x); tc.ball = at(20); tc.lie = 'green';
  C.putt(tc, tr.aim, tr.speed); assert(tc.done, 'the read holes the breaking putt');
  // putts by distance: tap-ins 1, close 1 or 2, long 2 or 3, and never better from further away
  let last = 0;
  for (const [ft, low, high] of [[2, 1, 1], [6, 1, 2], [12, 1, 2], [19, 1, 2], [25, 2, 3], [38, 2, 3]]) {
    let sum = 0;
    for (let i = 0; i < 200; i++) {
      const s = C.start('Pine Hollow', 1, (x, y) => -0.02 * x); s.ball = at(ft); s.lie = 'green'; C.puttOut(s, rng);
      const shot = s.shots[0], n = s.strokes; sum += n;
      assert(s.done && n >= low && n <= high, `${ft} ft took ${n}`);
      assert(C.dist(shot.pts.at(-1), pin) === 0 && shot.pts.every(p => p.every(Number.isFinite)), 'rolls into the cup');
      const jump = Math.max(...shot.pts.slice(1).map((p, j) => C.dist(p, shot.pts[j]))); assert(jump < 1.2, 'no jumps in the path: ' + jump.toFixed(2));
    }
    console.log(`average putts from ${ft} ft: ${(sum / 200).toFixed(2)}`); assert(sum / 200 >= last - 0.05, 'more putts from further'); last = sum / 200;
  }
}

// out of bounds: stroke and distance
{
  const s = C.start('Pine Hollow', 3);
  C.applyShot(s, fly(launch({ club: 'Driver', speedMph: 93 })), 35);   // sprayed 35° right
  assert.strictEqual(s.strokes, 2, 'OB costs stroke + penalty');
  assert.deepStrictEqual(s.ball, [0, 0], 'replays from the tee');
}
console.log('putting + OB ok');

// reading a club's sole marking
{
  const { clubFromText } = require('./sim.js');
  const cases = { '7': '7 Iron', ' 8 ': '8 Iron', '9': '9 Iron', '5': '5 Iron', '6\n': '6 Iron', 'P': 'PW', 'PW': 'PW', 'S': 'SW', 'SW 56': 'SW',
    '56': 'SW', '52': 'GW', 'A': 'GW', '60': 'LW', 'L': 'LW', '48': 'PW', '10.5': 'Driver', '9.0': 'Driver', 'D': 'Driver',
    '4': '4 Iron', '4I': '4 Iron', '3': '3 Wood', '15.0': '3 Wood', '5W': '5 Wood', '18.0': '5 Wood', '4H': '4 Hybrid', '': null, 'xyz': null, '#7': '7 Iron' };
  for (const [txt, want] of Object.entries(cases)) assert.strictEqual(clubFromText(txt), want, `"${txt}" → ${want}`);
  console.log('club reading ok');
}
