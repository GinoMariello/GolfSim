// Runs only on the capture queue in JavaScriptCore. Swift fills the two
// reusable RGBA buffers directly. Only completed readings go to the range.
var stripPixels = new Uint8Array(Overhead.W * Overhead.H * 4);
var matPixels = new Uint8Array(160 * 120 * 4);
function makeProcessor() {
  const ball = {x:80,y:60}, roi=35;
  const speed = Overhead.tracker(), detector = StrikeDet({W:160,H:120,ball,roi});
  let clean, waiting, clearSince, lastMat=-Infinity;
  return function frame(ms) {
    if (!waiting) speed.push(stripPixels,ms);
    if (ms-lastMat<30) return;
    lastMat=ms;
    const px=matPixels;
    if (!clean) {
      clean=px.slice(); detector.setBase(clean);
      return 'Ready';
    }
    if (waiting) {
      let delta=0;
      for(let i=0;i<waiting.mask.length;i++) if(waiting.mask[i])
        for(let j=4*i;j<4*i+3;j++) delta+=Math.abs(px[j]-clean[j]);
      if(delta>=waiting.contrast*0.45) clearSince=null;
      else if(clearSince==null) clearSince=ms;
      if(clearSince!=null && ms-clearSince>=500 && ms-waiting.time>=2500) {
        waiting=null; clearSince=null; clean=px.slice(); detector.setBase(clean); speed.reset();
        return 'Ready';
      }
      return;
    }
    const e=detector.push(px,ms);
    if(!e) return;
    if(e.type==='practice'){speed.take(ms); return 'No lasting mark. Ready';}
    if(e.type!=='strike') return;
    const m=Sim.analyzeMark(e.mask,160,120,ball,90);
    const track=speed.take(ms);
    let contrast=0;
    for(let i=0;i<e.mask.length;i++) if(e.mask[i])
      for(let j=4*i;j<4*i+3;j++) contrast+=Math.abs(px[j]-clean[j]);
    waiting={time:ms,mask:e.mask,contrast};
    if(m.n<15 || !track) return 'No reliable speed. Brush clean and retry with pink tape.';
    return JSON.stringify({type:'cam',overhead:true,native:true,speedMph:track.mph,
      mark:{path:m.path,faceRel:m.faceRel,along:m.along/roi,lat:m.lat/roi}});
  };
}
var processFrame=makeProcessor();
