// Orthographic overhead camera. All tracking coordinates are mat-plane metres.
const Overhead = (() => {
  const length = 16 * 0.0254, width = 12 * 0.0254;
  function calibration(a,b,ball) {
    const dx=b.x-a.x, dy=b.y-a.y, span=Math.hypot(dx,dy);
    if (span < 60) throw Error('Move closer or tap the two ends of the 16-inch length again.');
    const c=dx/span, s=dy/span, ppm=span/length;
    const along=((ball.x-a.x)*c+(ball.y-a.y)*s)/ppm;
    const across=(-(ball.x-a.x)*s+(ball.y-a.y)*c)/ppm;
    if (along<0 || along>length || Math.abs(across)>width/2) throw Error('Ball spot outside the mat. Tap the ends and ball again.');
    function point(x,y) {
      return {x:ball.x+ppm*(x*c-y*s), y:ball.y+ppm*(x*s+y*c)};
    }
    // Rotate to make the target point right, preserving scale on both axes.
    function render(ctx,video,scale) {
      const k=scale/ppm, {width:w,height:h}=ctx.canvas;
      ctx.setTransform(1,0,0,1,0,0);
      ctx.clearRect(0,0,w,h);
      ctx.setTransform(k*c,-k*s,k*s,k*c,w/2-k*(c*ball.x+s*ball.y),h/2+k*(s*ball.x-c*ball.y));
      ctx.drawImage(video,0,0);
      return ctx.getImageData(0,0,w,h).data;
    }
    return {point,render,ppm,outline:[[0,-1],[1,-1],[1,1],[0,1]].map(([u,v])=>point(u*length-along,v*width/2-across))};
  }

  // Optical marker or a compact dark head against the clean reference.
  // Reject scattered colour, long shafts and partial objects at the frame edge.
  const W=400,H=100,scale=160;
  function locate(px,base) {
    const blobs=[[],[]];
    for(let i=0;i<W*H;i++){
      const j=i*4, r=px[j],g=px[j+1],b=px[j+2];
      if(px[j+3]<250) continue;
      if(r>120 && r>1.6*g && b>1.3*g && b>65) blobs[0].push(i);
      else if(g<65 && Math.max(r,b)<85 && base[j+1]-g>35) blobs[1].push(i);
    }
    for(let kind=0;kind<2;kind++){
      const indices=blobs[kind], n=indices.length;
      if(n<(kind?45:4) || n>(kind?650:160)) continue;
      let x=0,y=0,left=W,right=0,top=H,bottom=0;
      for(const i of indices){
        const u=i%W,v=Math.floor(i/W);
        x+=u; y+=v; left=Math.min(left,u);right=Math.max(right,u);top=Math.min(top,v);bottom=Math.max(bottom,v);
      }
      if(!left || right===W-1 || !top || bottom===H-1 || right-left>42 || bottom-top>30 ||
         n/((right-left+1)*(bottom-top+1))<0.25) continue;
      return {x:(x/n-W/2)/scale,y:(y/n-H/2)/scale,kind};
    }
    return null;
  }

  function tracker(){
    let base, points=[], candidate=null;
    function reset(){base=null;points=[];candidate=null;}
    function push(px,t){
      if(!base){base=px.slice();return;}
      const p=locate(px,base);
      if(!p) return;
      const last=points.at(-1);
      if(last && (t<=last.t || t-last.t>50 || last.kind!==p.kind || p.x<=last.x)) points=[];
      points.push({...p,t});
      // Estimate local velocity around impact, not the average over the entire swing.
      if(points.length>3) points.shift();
      if(points.length!==3) return;
      const [a,b,c]=points;
      if(a.x>0 || c.x<0 || c.x-a.x<0.08 || Math.abs(b.x)>0.45) return;
      const dt=c.t-a.t, fraction=(b.t-a.t)/dt;
      const error=Math.hypot(b.x-a.x-(c.x-a.x)*fraction,b.y-a.y-(c.y-a.y)*fraction);
      const intercept=a.y-a.x*(c.y-a.y)/(c.x-a.x);
      const mph=1000*Math.hypot(c.x-a.x,c.y-a.y)/dt/0.44704;
      if(Math.abs(intercept)>0.105 || Math.abs(c.y-a.y)>0.55*(c.x-a.x) ||
         error>0.025+0.13*(c.x-a.x) || mph<3 || mph>140) return;
      const impact=a.t-a.x*dt/(c.x-a.x);
      if(!candidate || impact-candidate.impact>100 || Math.abs(b.x)<candidate.center)
        candidate={mph,impact,center:Math.abs(b.x),marker:!p.kind};
    }
    function take(t){
      const value=candidate; candidate=null;points=[];
      return value && t>=value.impact && t-value.impact<800 ? value : null;
    }
    return {push,take,reset};
  }
  return {calibration,tracker,W,H,scale};
})();
if(typeof module!=='undefined') module.exports=Overhead;
