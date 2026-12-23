// node slide_test.js: a printed green mat slides and turns at impact and the ball leaves. The app must find
// the mat again and read only the brushed stripe, at its true direction.
const Overhead=require('./overhead.js'),StrikeDet=require('./strikedet.js'),{analyzeMark}=require('./sim.js');
const W=160,H=120,S=260,box={left:W/2-53,right:W/2+53,top:H/2-40,bottom:H/2+40};
const check=(ok,why)=>{if(!ok)throw Error(why);};
let seed=5;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const near=(u,v,a,b,c,d,w)=>{const t=Math.max(0,Math.min(1,((u-a)*(c-a)+(v-b)*(d-b))/((c-a)**2+(d-b)**2)));return Math.hypot(u-a-t*(c-a),v-b-t*(d-b))<w;};
// Colour of the scene at mat coordinates u, v (pixels from the ball spot) and floor coordinates x, y.
function colour(u,v,x,y,{ball,stripe}){
  if(Math.abs(u)>58||Math.abs(v)>45)return (x>>3)+(y>>3)&1?[205,190,175]:[90,110,115];     // patterned rug stays put
  if(Math.abs(u)>53||Math.abs(v)>40)return [28,30,26];
  if(ball && Math.hypot(u,v)<6)return [235,230,220];
  const line=near(u,v,-48,0,-18,0,1)||near(u,v,14,0,46,-1,1)||near(u,v,-50,-30,-16,-12,1)||near(u,v,-48,32,-14,12,1)||near(u,v,12,-12,48,-34,1)||near(u,v,12,12,46,30,1)||near(u,v,-12,-9,-12,9,1);
  if(line)return [32,42,24];
  if(stripe!=null){const a=stripe*Math.PI/180,p=(u+22)*Math.cos(a)+v*Math.sin(a),q=-(u+22)*Math.sin(a)+v*Math.cos(a);if(Math.abs(p)<22&&Math.abs(q)<7)return [40,125,55];}
  return [118,172,86];
}
function view(dx,dy,turn,scene,gain=1){
  const px=new Uint8ClampedArray(W*H*4),c=Math.cos(turn),s=Math.sin(turn);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    let sum=[0,0,0];
    for(const [i,j] of [[.25,.25],[.75,.25],[.25,.75],[.75,.75]]){const X=x+i-.5-W/2-dx,Y=y+j-.5-H/2-dy,k=colour(X*c+Y*s,-X*s+Y*c,x,y,scene);for(let q=0;q<3;q++)sum[q]+=k[q]/4;}
    for(let q=0;q<3;q++)px[(y*W+x)*4+q]=sum[q]*gain+(rnd()-.5)*8;px[(y*W+x)*4+3]=255;
  }
  return px;
}
const clean=view(0,0,0,{ball:true});
let worst=0;
for(const [dx,dy,deg,gain] of [[18,.25,-.9,1],[9,-3,2,1.1],[-14,8,-4,.9],[22,-12,5,1],[4,2,0,1],[0,0,-3,1]]){
  const f=Overhead.follow(clean,view(dx,dy,deg*Math.PI/180,{stripe:4},gain),W,H,box);
  check(f,`lost at ${dx},${dy},${deg}`);
  const off=Math.hypot(f.x-dx,f.y-dy)+Math.abs(f.turn*180/Math.PI-deg);worst=Math.max(worst,off);
  check(off<.9,`found ${f.x},${f.y},${f.turn*180/Math.PI} not ${dx},${dy},${deg}`);
}
{const f=Overhead.follow(clean,view(0,0,0,{stripe:4},1.05),W,H,box);check(f&&!f.x&&!f.y&&!f.turn,'a still mat must not move');}
{const px=clean.slice();for(let i=0;i<px.length;i+=4){px[i]=px[i+1]=px[i+2]=40+60*rnd();}check(!Overhead.follow(clean,px,W,H,box),'a covered mat has no place');}
// The realigned view holds the stripe alone, not the ball that left.
for(const deg of [-8,0,6]){
  const det=StrikeDet({W,H,ball:{x:W/2,y:H/2},roi:35,long:53});det.setBase(clean);
  let hit;
  for(let i=0;i<30&&!hit;i++){const e=det.push(i<4?view(0,0,0,{ball:true}):i<6?view(8*(i-3),0,0,{stripe:deg}):view(0,0,0,{stripe:deg}),i*33);if(e?.type==='strike')hit=e;if(i===5)det.realign();}
  check(hit,'stripe seen');const m=analyzeMark(hit.mask,W,H,{x:W/2,y:H/2},90);
  check(Math.abs(m.path-deg)<3,`path ${m.path} not ${deg}`);
  for(let y=-3;y<4;y++)for(let x=-3;x<4;x++)check(!hit.mask[(H/2+y)*W+W/2+x],'the ball is not part of the mark');
}
// The calibration itself moves: a point fixed on the mat lands where the mat went.
const a=.05,cal=[Overhead.calibration({x:100,y:200},{x:500,y:215},{x:290,y:210}),Overhead.angled({x:200,y:400},{x:240,y:250},{x:600,y:255},{x:660,y:410},{x:420,y:330})];
for(const p of cal){
  const q=p.moved(.06,-.02,a);
  for(const [u,v] of [[0,0],[.1,.05],[-.12,-.08]]){const got=q.point(u,v),want=p.point(.06+u*Math.cos(a)-v*Math.sin(a),-.02+u*Math.sin(a)+v*Math.cos(a));check(Math.hypot(got.x-want.x,got.y-want.y)<.5,'moved calibration');}
}
console.log('Sliding mat found within '+worst.toFixed(2)+' (pixels + degrees), ball ignored, calibration follows');
