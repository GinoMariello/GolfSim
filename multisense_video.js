// Pixel-only worker. No filenames, shot labels, impact times or monitor data.
const Sim = require('./sim');
const StrikeDet = require('./strikedet');
const readline = require('node:readline');
const W = 160, H = 120, ball = { x: W/2, y: H/2 }, roi = 35;
const club = '7 Iron'; // study equipment
const env = {rho:1.225 * 288.15 / ((70-32)*5/9 + 273.15)};

function replay({fps, frames}) {
  const det = StrikeDet({W,H,ball,roi});
  const events = [], shots = [];
  let pending = [], deadline = 0;
  function finish() {
    const avg = key => pending.reduce((s,m) => s+m[key],0)/pending.length;
    const path = Math.max(-20,Math.min(20,avg('path')));
    const faces = pending.map(m=>m.faceRel).filter(Number.isFinite);
    const face = faces.length ? Math.max(-20,Math.min(20,path+faces.reduce((a,b)=>a+b,0)/faces.length)) : path*0.6;
    const launch = Sim.launch({club, speedMph:Sim.CLUBS[club].speed, path, face,
      along:avg('along')/roi, lat:avg('lat')/roi});
    const {carry,total,offline,apex} = Sim.fly(launch,undefined,env);
    shots.push({...launch,carry,total,offline,apex,path,face});
    pending = [];
  }
  for (let i=0;i<frames.length;i++) {
    const ms = 1000*i/fps, px = Buffer.from(frames[i],'base64');
    if (px.length !== W*H*4) throw Error('Bad frame');
    if (pending.length && ms>=deadline) finish();
    const e = det.push(px,ms);
    if (!e) continue;
    events.push([i,e.type]);
    if (e.type !== 'strike') continue;
    const mark = Sim.analyzeMark(e.mask,W,H,ball,0);
    det.setBase(px);
    if (mark.n<15) continue;
    if (!pending.length) deadline = ms+2500;
    pending.push(mark);
  }
  if (pending.length) finish();
  return {events,shots};
}
readline.createInterface({input:process.stdin}).on('line', line => console.log(JSON.stringify(replay(JSON.parse(line)))));
