// Overhead and perspective camera calibration. All tracking coordinates are mat-plane metres.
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

  // Two rear corners, then the target corner adjacent to the second tap,
  // then the remaining target corner. Either winding is accepted.
  function angled(rear1,rear2,front2,front1,ball) {
    let corners=[rear1,front1,front2,rear2];
    const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
    if(cross(...corners)<0) corners.reverse();
    for(let i=0;i<4;i++){
      const p=corners[i], q=corners[(i+1)%4], r=corners[(i+2)%4];
      if(cross(p,q,r)<=0) throw Error('Corners crossed. Follow the edge of the mat in order.');
      if(Math.hypot(q.x-p.x,q.y-p.y)<40) throw Error('Mat too small or too tilted. Move closer or higher.');
      if(cross(p,q,ball)<0) throw Error('Ball spot must be inside the mat.');
    }
    // Unit square to image homography. The final row describes perspective.
    const [a,b,c,d]=corners;
    const dx=b.x-c.x, dy=b.y-c.y, ex=d.x-c.x, ey=d.y-c.y;
    const sx=a.x-b.x+c.x-d.x, sy=a.y-b.y+c.y-d.y;
    const det=dx*ey-ex*dy;
    const g=(sx*ey-ex*sy)/det, h=(dx*sy-sx*dy)/det;
    const A=b.x*(1+g)-a.x, B=d.x*(1+h)-a.x;
    const D=b.y*(1+g)-a.y, E=d.y*(1+h)-a.y;
    // Invert at the user-selected ball spot so both sampling grids share an origin.
    const xx=A-ball.x*g, xy=B-ball.x*h, yx=D-ball.y*g, yy=E-ball.y*h;
    const x0=ball.x-a.x, y0=ball.y-a.y, div=xx*yy-xy*yx;
    const u0=(x0*yy-y0*xy)/div, v0=(xx*y0-yx*x0)/div;
    const z0=1+g*u0+h*v0;
    if(!Number.isFinite(z0) || z0<=0 || (Math.abs(g)*1.25/length+Math.abs(h)*0.3125/width)>0.82*z0)
      throw Error('Perspective too steep for tracking. Move higher or retap the exact corners.');
    function point(x,y) {
      const u=u0+x/length, v=v0+y/width, z=1+g*u+h*v;
      return {x:(A*u+B*v+a.x)/z,y:(D*u+E*v+a.y)/z};
    }

    // Precompute inverse sampling for each output grid. Downsample a crop
    // before reading pixels so a high-resolution camera needn't copy full frames.
    const maps=new Map();
    function grid(w,h,rate){
      const edge=[-1,1].flatMap(i=>[-1,1].map(j=>point(i*w/(2*rate),j*h/(2*rate))));
      const left=Math.floor(Math.min(...edge.map(p=>p.x)))-1;
      const top=Math.floor(Math.min(...edge.map(p=>p.y)))-1;
      const sw=Math.ceil(Math.max(...edge.map(p=>p.x)))-left+1;
      const sh=Math.ceil(Math.max(...edge.map(p=>p.y)))-top+1;
      const k=Math.min(1,2*Math.max(w,h)/Math.max(sw,sh));
      const cw=Math.ceil(sw*k), ch=Math.ceil(sh*k);
      const indices=new Uint32Array(w*h);
      for(let i=0;i<indices.length;i++){
        const p=point((i%w+0.5-w/2)/rate,(Math.floor(i/w)+0.5-h/2)/rate);
        indices[i]=Math.floor((p.y-top)*ch/sh)*cw+Math.floor((p.x-left)*cw/sw);
      }
      const canvas=document.createElement('canvas');
      canvas.width=cw;canvas.height=ch;
      return {left,top,sw,sh,cw,ch,indices,output:new Uint32Array(w*h),
        source:canvas.getContext('2d',{willReadFrequently:true})};
    }
    function render(ctx,video,rate){
      if(!maps.has(ctx)) maps.set(ctx,grid(ctx.canvas.width,ctx.canvas.height,rate));
      const m=maps.get(ctx);
      ctx=m.source;
      ctx.clearRect(0,0,m.cw,m.ch);
      ctx.drawImage(video,m.left,m.top,m.sw,m.sh,0,0,m.cw,m.ch);
      const pixels=new Uint32Array(ctx.getImageData(0,0,m.cw,m.ch).data.buffer);
      for(let i=0;i<m.indices.length;i++) m.output[i]=pixels[m.indices[i]];
      return new Uint8ClampedArray(m.output.buffer);
    }
    return {point,render,outline:corners,angled:true};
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
    let base, points=[], candidate=null, pair=null, previous;
    function reset(){base=null;points=[];candidate=pair=previous=null;}
    function push(px,t){
      if(!base){base=px.slice();return;}
      const adjacent=previous;
      previous=t;
      const p=locate(px,base);
      if(!p) return;
      const last=points.at(-1);
      if(last && (t<=last.t || t-last.t>50 || last.kind!==p.kind || p.x<=last.x)) points=[];
      points.push({...p,t});
      // At sparse cadence the head may cross the entire view in two frames.
      // Only use consecutive detections that bracket contact. The independent
      // stripe must corroborate direction before take() can release this pair.
      if(last && points.length>=2 && adjacent===last.t && last.x<0 && p.x>0){
        const dx=p.x-last.x, dy=p.y-last.y, dt=t-last.t;
        const mph=1000*Math.hypot(dx,dy)/dt/0.44704;
        const intercept=last.y-last.x*dy/dx;
        if(dt>=20 && dx>=.4 && Math.abs(intercept)<.06 && Math.abs(dy)<.45*dx && mph>=3 && mph<=140){
          pair={mph,impact:last.t-last.x*dt/dx,points:[last,points.at(-1)],
            pathDeg:Math.atan2(dy,dx)*180/Math.PI,marker:!p.kind,sparse:true};
        }
      }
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
        candidate={mph,impact,points:[a,b,c],pathDeg:Math.atan2(c.y-a.y,c.x-a.x)*180/Math.PI,center:Math.abs(b.x),marker:!p.kind};
    }
    function take(t,markPath){
      const full=candidate, sparse=pair;
      candidate=pair=null;points=[];
      if(full && t>=full.impact && t-full.impact<800)return full;
      if(sparse && t>=sparse.impact && t-sparse.impact<600 &&
         Number.isFinite(markPath) && Math.abs(sparse.pathDeg-markPath)<=6)return sparse;
      return null;
    }
    return {push,take,reset};
  }
  return {calibration,angled,tracker,W,H,scale};
})();
if(typeof module!=='undefined') module.exports=Overhead;
