// Bare steel clubs over floors nobody chose: the head spends most of a 60 fps swing beside the mat, not on it.
// Judged by the worst floor. Textures, light flicker, grain and a slightly shaking tripod; truth is used only for scoring.
// node floor_test.js [overhead.js] [seed] [fps]
const path=require('node:path');
const {tracker,W,H,scale}=require(path.resolve(process.argv[2]||path.join(__dirname,'overhead.js')));
let seed=+process.argv[3]||71;const FPS=+process.argv[4]||60,rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const MAT=[103,195,110],MARK=[8,143,9],PAD=2,w=W+2*PAD,h=H+2*PAD;
const noise=Float32Array.from({length:8192},()=>(rnd()+rnd()+rnd()-1.5)*8),grain=Float32Array.from({length:w*h},()=>rnd()-.5);
const soft=Float32Array.from({length:w*h},(_,i)=>{let s=0;for(let k=0;k<9;k++)s+=grain[(i+(k%3)+w*(k/3|0))%(w*h)];return s/3;});
const flat=c=>()=>c,add=(c,d)=>[c[0]+d,c[1]+d,c[2]+d];
const FLOORS={
  'plain grey':flat([139,136,132]),'plain pale':flat([205,196,180]),'white tile':(x,y)=>x%48<2||y%48<2?[150,148,145]:[222,221,218],
  'dark wood':(x,y,i)=>add([92,64,44],14*Math.sin(y*.9+3*Math.sin(x/37))+18*soft[i]),'light wood':(x,y,i)=>y%22<1?[120,92,62]:add([186,150,108],10*Math.sin(y*.7+2*Math.sin(x/29))+16*soft[i]),
  'grey carpet':(x,y,i)=>add([120,119,122],70*soft[i]),'patterned rug':(x,y,i)=>add((x>>4)+(y>>4)&1?[140,52,48]:[196,180,150],24*soft[i]),
  concrete:(x,y,i)=>add([150,149,145],36*soft[i]+10*Math.sin(x/50)*Math.cos(y/19)),grass:(x,y,i)=>add([74,112,58],80*soft[i]),black:flat([28,28,30])};
function scene(floor){                                             // mat with frame and printed lines on the floor
  const on=new Float32Array(w*h*3);
  for(let i=0;i<w*h;i++){
    const x=i%w,y=i/w|0,X=Math.abs((x-w/2)/scale),Y=Math.abs((y-h/2)/scale);
    on.set(X<.2032&&Y<.1524?(Y<.003&&X>.05&&X<.18?[23,23,20]:MAT):X<.226&&Y<.175?[26,26,25]:FLOORS[floor](x,y,i),i*3);
  }
  return on;
}
function frame(bg,t,o,head){
  const N=8,sum=new Float32Array(w*h*3),px=new Float32Array(w*h*3),c=Math.cos(o.rad),s=Math.sin(o.rad);
  const steel=()=>{const v=rnd()<.2?45+rnd()*40:135+rnd()*115;return [v,v*(o.warm?.93:1),v*(o.warm?.8:1.02)];},bands=[steel(),steel(),steel(),steel()];
  const box=(cx,cy,hw,hh,col,alpha,round)=>{
    const X=(cx*c-cy*s)*scale+w/2,Y=(cx*s+cy*c)*scale+h/2,R=Math.hypot(hw,hh)*scale+1;
    for(let y=Math.max(0,Y-R|0);y<Math.min(h,Y+R);y++)for(let x=Math.max(0,X-R|0);x<Math.min(w,X+R);x++){
      const dx=(x+.5-X)/scale,dy=(y+.5-Y)/scale,u=dx*c+dy*s,v=dy*c-dx*s;
      if(round?Math.hypot(u,v)>hw:Math.abs(u)>hw||Math.abs(v)>hh)continue;
      const j=(y*w+x)*3;for(let k=0;k<3;k++)px[j+k]=col?col[k]:px[j+k]*alpha;
    }
  };
  for(let n=0;n<N;n++){
    const u=t+((n+.5)/N-.5)*o.exposure,x=o.mph*.44704*u/1000;px.set(bg);
    if(u>0&&head&&!o.miss)box(.1,0,.085,.026,MARK);
    if(o.ball&&(u<=0||o.miss||1.33*x<1.4))box(u>0&&head&&!o.miss?1.33*x:0,0,.0214,0,[244,244,240],1,true);
    if(head){if(o.shade)box(x+.05,.03,.045,.055,null,.62);box(x,-.27,.005,.23,[185,185,188]);if(!o.noHead)bands.forEach((b,i)=>box(x,-.0383+i*.0255,.034,.0129,b));}
    for(let i=0;i<sum.length;i++)sum[i]+=px[i]/N;
  }
  const out=new Uint8ClampedArray(W*H*4),k=rnd()*8192|0,gain=1+.03*Math.sin(t/9+o.phase*6),sx=PAD+Math.round((rnd()-.5)*2*(o.shake||0)),sy=PAD+Math.round((rnd()-.5)*2*(o.shake||0));
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x,q=((y+sy)*w+x+sx)*3;for(let j=0;j<3;j++)out[i*4+j]=sum[q+j]*gain+noise[(i*7+j*13+k)&8191];out[i*4+3]=255;}
  return out;
}
function swing(o){
  const tr=tracker(),step=1000/FPS,phase=rnd(),bg=scene(o.floor);o={exposure:2,...o,phase,rad:o.path*Math.PI/180};
  tr.push(frame(bg,-900,{...o,ball:false},false),0);
  for(let i=0;i<6;i++)tr.push(frame(bg,-800,o,false),100+i*step);
  const n=Math.ceil(1.45/(o.mph*.44704)*1000/step)+1;let last;
  for(let i=-n;i<=n+4;i++){const t=(i+phase)*step;last=600+t;tr.push(frame(bg,t,o,true),last);}
  return tr.take(last+100,o.path,600+rnd()*35);   // the mark is noticed up to a frame or two after impact
}
module.exports={FLOORS,swing};
if(require.main===module){
  let fail=0,total=0,read=0;const looks=[{},{ball:true},{shade:true},{warm:true,shake:1}];
  for(const floor in FLOORS){
    const got=[];let n=0,wrong=0;
    for(const look of looks)for(const [mph,p] of [[55,4],[70,-7],[85,2],[92,-4],[99,6]]){n++;const r=swing({floor,mph,path:p,...look});if(r){const e=Math.abs(r.mph-mph);got.push(e);if(e>.06*mph)wrong++;}}
    total+=n;read+=got.length;if(got.length<.8*n||wrong)fail++;
    console.log(floor.padEnd(14),String(got.length).padStart(2)+'/'+n,'mean',(got.reduce((a,b)=>a+b,0)/(got.length||1)).toFixed(2),'worst',Math.max(0,...got).toFixed(1),'wrong',wrong);
  }
  console.log('all',read+'/'+total,'at',FPS,'fps · floors below target:',fail);
  process.exitCode=fail||read<.93*total?1:0;
}
