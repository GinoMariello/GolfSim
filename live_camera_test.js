// node live_camera_test.js
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('node:fs').readFileSync('live-camera.js','utf8');
const base={setTimeout,clearTimeout,console};
const fakeVideo=()=>({
  videoWidth:1280,videoHeight:720,currentTime:0,
  requestVideoFrameCallback(cb){ this.tick=cb;return 1; },
  cancelVideoFrameCallback(){ this.tick=null; }
});
async function run(){
  const video=fakeVideo(), observed=[];
  const start=vm.runInNewContext(source+';watchCamera',base);
  const stop=start(video,(_,time)=>observed.push(time));
  for(const t of [0,1/60,1/60,2/60]) video.tick(0,{mediaTime:t});
  stop();
  assert.equal(video.tick,null);
  assert.equal(observed.length,3);
  const closed=[],times=[];
  let ended;
  const input=fakeVideo();
  input.srcObject={getVideoTracks:()=>[{clone:()=>({stop(){}}),addEventListener:(_,fn)=>{ended=fn;}}]};
  let i=0;
  const reader={
    read(){
      if(i===240)return new Promise(()=>{});
      const n=i++;
      return Promise.resolve({value:{displayWidth:1280,displayHeight:720,timestamp:n*1e6/240,close(){closed.push(n);}}});
    },
    cancel:async()=>{}
  };
  const processor=class { readable={getReader:()=>reader}; };
  const watch=vm.runInNewContext(source+';watchCamera',{...base,MediaStreamTrackProcessor:processor});
  let stopped=false;
  watch(input,(_,t,mode)=>{assert.equal(mode,'capture');times.push(t);},()=>{stopped=true;});
  await new Promise(resolve=>setImmediate(resolve));
  ended();
  assert.ok(stopped);
  assert.equal(closed.length,240);
  assert.equal(times.length,240);
  assert.ok(Math.abs(times[239]-239*1000/240)<1e-6);
  console.log('Live timestamps, repeated preview frames, 240 direct frames and cleanup OK');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
