// Bare steel clubheads: no tape, reflections that change every frame, a steel shaft, motion blur,
// several floors, a white ball and a moving shadow. Pixels only; truth is used just for scoring.
// node silver_test.js [path/to/overhead.js] [seed]
const assert=require('node:assert/strict'),path=require('node:path');
const {tracker,W,H,scale}=require(path.resolve(process.argv[2]||path.join(__dirname,'overhead.js')));
let seed=+process.argv[3]||139;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
let MAT=[57,119,68],STRIPE=[210,191,101];
const FLOORS={turf:[69,99,72],grey:[139,136,132],wood:[162,125,88],pale:[205,196,180]};
const noise=Int8Array.from({length:8192},()=>Math.round((rnd()+rnd()+rnd()-1.5)*8));   // camera grain

function frame(t,o,head){
  const sum=new Float32Array(W*H*3),N=o.exposure>1?10:6;
  const steel=()=>{const v=rnd()<.2?45+rnd()*40:135+rnd()*115;return [v,v*(o.warm?.92:1),v*(o.warm?.78:1.02)];};
  const bands=[steel(),steel(),steel(),steel()],rad=(o.path||0)*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
  const px=new Float32Array(W*H*3);
  const box=(cx,cy,w,h,col,alpha=1,round)=>{                       // metres, rotated onto the club path
    const X=(cx*c-cy*s)*scale+W/2,Y=(cx*s+cy*c)*scale+H/2,R=Math.hypot(w,h)*scale+1;
    for(let y=Math.max(0,Y-R|0);y<Math.min(H,Y+R);y++)for(let x=Math.max(0,X-R|0);x<Math.min(W,X+R);x++){
      const dx=(x+.5-X)/scale,dy=(y+.5-Y)/scale,u=dx*c+dy*s,v=dy*c-dx*s;
      if(round?Math.hypot(u,v)>w:Math.abs(u)>w||Math.abs(v)>h)continue;
      const j=(y*W+x)*3;for(let k=0;k<3;k++)px[j+k]=col?px[j+k]*(1-alpha)+col[k]*alpha:px[j+k]*(1-alpha);
    }
  };
  for(let n=0;n<N;n++){
    const u=t+((n+.5)/N-.5)*o.exposure,x=o.mph*.44704*u/1000;
    for(let i=0;i<W*H;i++){
      const on=Math.abs((i%W-W/2)/scale)<.2032&&Math.abs(((i/W|0)-H/2)/scale)<.1524,col=on?MAT:FLOORS[o.floor];
      px[i*3]=col[0];px[i*3+1]=col[1];px[i*3+2]=col[2];
    }
    if(u>0&&head)box(.016,0,.064,.033,STRIPE);
    if(o.ball)box(u>0&&head?1.33*x:0,0,.0214,.0214,[244,244,240],1,true);
    if(head){
      if(o.shade)box(x+.06,.03,.045,.055,null,.4);                 // the club's own shadow
      if(o.shaft!==false)box(x,-.27,.005,.23,[185,185,188]);
      bands.forEach((b,i)=>box(x,-.0383+i*.0255,.034,.0129,b));
    }
    for(let i=0;i<sum.length;i++)sum[i]+=px[i]/N;
  }
  const out=new Uint8ClampedArray(W*H*4),k=rnd()*8192|0;
  for(let i=0;i<W*H;i++)for(let j=0;j<4;j++)out[i*4+j]=j===3?255:sum[i*3+j]+noise[(i*7+j*13+k)&8191];
  return out;
}
function swing(o){
  const tr=tracker(),step=1000/o.fps,phase=rnd();
  tr.push(frame(0,{...o,ball:false},false),0);                      // clean pad
  if(o.ball)for(let i=0;i<3;i++)tr.push(frame(0,o,false),50+i*step); // then the ball goes down
  const n=Math.ceil(1.5/(o.mph*.44704)*1000/step)+1;
  let last;
  for(let i=-n;i<=n;i++){const t=(i+phase)*step;last=500+t;tr.push(frame(t,o,true),last);}
  const r=tr.take(Math.max(last,560),o.path);
  return r&&{error:Math.abs(r.mph-o.mph),path:Math.abs(r.pathDeg-o.path)};
}
const cases={plain:{floor:'turf'},warm:{floor:'turf',warm:true},'grey floor':{floor:'grey'},'wood floor':{floor:'wood'},'pale floor':{floor:'pale'},
  ball:{floor:'turf',ball:true},shade:{floor:'grey',shade:true},'sharp shutter':{floor:'turf',exposure:.7},'slow shutter':{floor:'turf',exposure:4},
  'dark green mark':{floor:'turf',colors:[[78,116,64],[39,58,32]]}};
let bad=0;
for(const [name,o] of Object.entries(cases)){
  [MAT,STRIPE]=o.colors||[[57,119,68],[210,191,101]];
  const got=[];let n=0;
  for(const fps of [60,120,240])for(const [mph,p] of [[35,4],[48,-7],[65,3],[78,0],[92,-4],[105,8]]){n++;const r=swing({exposure:2,...o,fps,mph,path:p});if(r)got.push({...r,fps,mph});}
  const mean=k=>got.length?(got.reduce((a,r)=>a+r[k],0)/got.length).toFixed(2):'–',worst=got.length?Math.max(...got.map(r=>r.error/r.mph*100)).toFixed(1):'–';
  console.log(name.padEnd(14),'scored',String(got.length).padStart(2)+'/'+n,' mean speed error',mean('error'),'mph  worst',worst+'%  path',mean('path')+'°');
  // Floors for regressions, not accuracy claims. Steel over a pale or grey floor has little contrast off the mat,
  // and the tracker prefers no reading to a wrong one.
  const least={'pale floor':.2,'grey floor':.6,shade:.55}[name]||.7;
  if(got.length<n*least||got.some(r=>r.error>r.mph*.06))bad++;
}
// Things that must not look like a swing.
const still=tracker();still.push(frame(0,{floor:'turf',exposure:2,mph:0},false),0);
for(let i=0;i<40;i++)still.push(frame(0,{floor:'turf',exposure:2,mph:0},true),50+i*16);
assert.equal(still.take(700,0),null,'resting club');
assert.equal(swing({floor:'turf',exposure:2,fps:120,mph:-60,path:0}),null,'backswing');
for(const floor of ['turf','grey','pale']){                         // a shadow sweeping through with no club
  const tr=tracker(),clean=frame(0,{floor,exposure:.1,mph:0},false);tr.push(clean,0);
  for(let i=-15;i<=15;i++){
    const f=clean.slice(),x0=W/2+i*20;
    for(let y=30;y<62;y++)for(let x=Math.max(0,x0-9);x<Math.min(W,x0+9);x++)for(let k=0;k<3;k++)f[(y*W+x)*4+k]*=.55;
    tr.push(f,500+i*8);
  }
  assert.equal(tr.take(700,0),null,'shadow over '+floor);
}
assert.equal(bad,0,bad+' silver conditions below target');
console.log('Silver clubheads OK');
