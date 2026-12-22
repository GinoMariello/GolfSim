const assert = require('node:assert/strict');
const {tracker,calibration,W,H,scale} = require('./overhead');
const plane = calibration({x:300,y:400},{x:300,y:100},{x:300,y:250});
assert.equal(plane.point(0.2032,0).y,100);
assert.ok(plane.point(0,0.1).x>300);
assert.throws(()=>calibration({x:0,y:0},{x:0,y:0},{x:1,y:1}));
assert.throws(()=>calibration({x:0,y:0},{x:200,y:0},{x:100,y:300}));

function sample(x,y,marker){
  const f = new Uint8ClampedArray(W*H*4);
  for(let i=0;i<W*H;i++){
    const u=(i%W-W/2)/scale-x, v=(Math.floor(i/W)-H/2)/scale-y;
    const head=Math.hypot(u/0.04,v/0.055)<1;
    const tape=marker && Math.abs(u)<0.013 && Math.abs(v)<0.015;
    f.set(tape?[241,30,166,255]:head?[20,25,22,255]:[61,125,63,255],i*4);
  }
  return f;
}
function run(mph,fps,marker,y=0){
  const tr=tracker();
  tr.push(sample(-2,0,false),0);
  for(let i=-5;i<=5;i++){
    const t=(i+0.32)/fps;
    tr.push(sample(mph*0.44704*t,y,marker),500+t*1000);
  }
  const result=tr.take(750);
  assert.equal(tr.take(751),null);
  return result;
}
for(const marker of [true,false])for(const fps of [60,120,240])for(const mph of [25,55,80,105]){
  const m=run(mph,fps,marker);
  assert.ok(m && Math.abs(m.mph-mph)<2, JSON.stringify({marker,fps,mph,m}));
  assert.equal(m.marker,marker);
}
assert.equal(run(110,30,true),null);
assert.equal(run(-60,120,true),null);
assert.equal(run(50,120,true,0.2),null);
assert.equal(run(0,120,true),null);
console.log('Calibration, 24 optical passes, sparse frames, reverse, off-line and stationary controls OK');

// A two-frame estimate requires independent direction evidence and must
// never bridge a missing frame, two directions or a stale strike.
function pairTrial(x1,x2,dt,path,{offset=0,gap=false,age=220}={}){
  const tr=tracker();
  tr.push(sample(-2,0,false),0);
  tr.push(sample(x1,offset,true),100);
  if(gap)tr.push(sample(-2,0,false),100+dt/2);
  tr.push(sample(x2,offset,true),100+dt);
  const result=tr.take(100+dt+age,path);
  assert.equal(tr.take(101+dt+age,path),null);
  return result;
}
for(const dt of [27,33.333,41])for(const span of [.67,1.05,1.48]){
  const result=pairTrial(-span*.36,span*.64,dt,0);
  assert.ok(result?.sparse && result.points.length===2);
  assert.ok(Math.abs(result.mph-span*1000/dt/.44704)<1);
}
assert.equal(pairTrial(-.6,.5,33,undefined),null);
assert.equal(pairTrial(-.6,.5,33,18),null);
assert.equal(pairTrial(-.6,.5,33,0,{offset:.15}),null);
assert.equal(pairTrial(-.6,.5,33,0,{gap:true}),null);
assert.equal(pairTrial(-.6,.5,33,0,{age:900}),null);
assert.equal(pairTrial(.5,-.6,33,0),null);
assert.equal(pairTrial(-.8,-.1,33,0),null);
console.log('Sparse timing, independent direction, missed frames and false tracks OK');
