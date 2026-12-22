// Independent pinhole projection of a mat tilted around its long axis.
const assert=require('node:assert/strict');
const {angled}=require('./overhead');
const x=0.2032,y=0.1524;
for(const angle of [0,20,35,50,60]){
  const t=angle*Math.PI/180;
  function camera(u,v){
    const k=900/(2+v*Math.sin(t));
    return {x:640+k*u,y:360+k*v*Math.cos(t)};
  }
  const a=camera(-x,-y),b=camera(-x,y),c=camera(x,y),d=camera(x,-y);
  for(const order of [[a,b,c,d],[b,a,d,c]]){
    const p=angled(...order,camera(0.03,-0.02));
    for(const u of [-0.7,0,0.4])for(const v of [-0.1,0,0.1]){
      const q=p.point(u,v),expected=camera(u+0.03,v-0.02);
      assert.ok(Math.hypot(q.x-expected.x,q.y-expected.y)<1e-7);
    }
  }
  assert.throws(()=>angled(a,b,d,c,camera(0,0)));
  assert.throws(()=>angled(a,b,c,d,camera(0.5,0)));
  assert.throws(()=>angled(a,a,c,d,camera(0,0)));
}
console.log('Five camera angles, both tap orders, offset ball and invalid geometry OK');
