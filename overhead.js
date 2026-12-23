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
    // The same calibration after the mat slid x, y metres and turned about the ball spot.
    const moved=(x,y,turn)=>{const f=shifted(point,x,y,turn);return calibration(f(-along,-across),f(length-along,-across),f(0,0));};
    return {point,render,ppm,moved,mat:{left:-along,right:length-along,top:-width/2-across,bottom:width/2-across},outline:[[0,-1],[1,-1],[1,1],[0,1]].map(([u,v])=>point(u*length-along,v*width/2-across))};
  }

  const shifted=(point,x,y,turn)=>(u,v)=>point(x+u*Math.cos(turn)-v*Math.sin(turn),y+u*Math.sin(turn)+v*Math.cos(turn));

  // A club can push the mat along the floor. Compare its printed lines and edges with the clean view and
  // return how far it went ({x, y} pixels, turn in radians about the ball spot), or null if it cannot be found.
  // px and clean are rectified RGBA views, w x h, with the ball spot in the middle; box is the mat in that view.
  function follow(clean,px,w,h,box){
    const L=new Float32Array(w*h), spots=[], ratios=[];
    for(let i=0;i<w*h;i++)L[i]=(px[i*4]+px[i*4+1]+px[i*4+2])/3;
    const left=Math.max(1,Math.ceil(box.left)-2),right=Math.min(w-2,Math.floor(box.right)+2),top=Math.max(1,Math.ceil(box.top)-2),bottom=Math.min(h-2,Math.floor(box.bottom)+2);
    const lum=(x,y)=>{const j=(y*w+x)*4;return (clean[j]+clean[j+1]+clean[j+2])/3;};
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
      const v=lum(x,y), edge=Math.abs(lum(x+1,y)-lum(x-1,y))+Math.abs(lum(x,y+1)-lum(x,y-1));
      // Lines and edges say where the mat is. A few plain spots keep a match from landing on the wrong line.
      if(edge>24 || (x%5===0 && y%5===0))spots.push(x-w/2,y-h/2,v);
      if(x%4===0 && y%4===0 && v>30)ratios.push(L[y*w+x]/v);
    }
    if(spots.length<300 || !ratios.length)return null;
    const gain=ratios.sort((a,b)=>a-b)[ratios.length>>1];
    function cost(x,y,turn,step){
      const c=Math.cos(turn),s=Math.sin(turn);
      let sum=0,n=0;
      for(let k=0;k<spots.length;k+=3*step){
        const u=w/2+x+spots[k]*c-spots[k+1]*s, v=h/2+y+spots[k]*s+spots[k+1]*c;
        n++;
        const i=Math.floor(u),j=Math.floor(v);
        if(i<0||j<0||i>w-2||j>h-2){sum+=20;continue;}         // slid out of view: neither for nor against
        const p=j*w+i,fx=u-i,fy=v-j;
        const got=(L[p]*(1-fx)+L[p+1]*fx)*(1-fy)+(L[p+w]*(1-fx)+L[p+w+1]*fx)*fy;
        sum+=Math.min(40,Math.abs(got-spots[k+2]*gain));      // the mark, the ball and the club count only so much
      }
      return sum/n;
    }
    const here=cost(0,0,0,1);
    if(here<5)return {x:0,y:0,turn:0};
    let best={x:0,y:0,turn:0,c:here};
    const step=Math.max(1,Math.floor(spots.length/3/220));
    let coarse={c:Infinity};
    for(const turn of [0,-.06,.06])for(let y=-18;y<=18;y+=2)for(let x=-26;x<=26;x+=2){
      const c=cost(x,y,turn,step);
      if(c<coarse.c)coarse={x,y,turn,c};
    }
    coarse.c=cost(coarse.x,coarse.y,coarse.turn,1);
    if(coarse.c<best.c)best=coarse;
    for(let d=1,a=.02;d>.1;d/=2,a/=2)for(let again=true;again;){
      again=false;
      for(const [i,j,k] of [[d,0,0],[-d,0,0],[0,d,0],[0,-d,0],[0,0,a],[0,0,-a]]){
        const c=cost(best.x+i,best.y+j,best.turn+k,1);
        if(c<best.c-1e-4){best={x:best.x+i,y:best.y+j,turn:best.turn+k,c};again=true;}
      }
    }
    if(best.c>16 || Math.abs(best.x)>27 || Math.abs(best.y)>19 || Math.abs(best.turn)>.14)return null;
    if(best.c>.8*here || Math.hypot(best.x,best.y)<.8 && Math.abs(best.turn)<.012)return {x:0,y:0,turn:0};
    return {x:best.x,y:best.y,turn:best.turn};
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
    const moved=(x,y,turn)=>{
      const f=shifted(point,x,y,turn), at=(u,v)=>f((u-u0)*length,(v-v0)*width);
      return angled(at(0,0),at(0,1),at(1,1),at(1,0),f(0,0));
    };
    return {point,render,moved,mat:{left:-u0*length,right:(1-u0)*length,top:-v0*width,bottom:(1-v0)*width},outline:corners,angled:true};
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
      else if(g<65 && Math.max(r,b)<85 && base[j+1]-g>Math.max(15,Math.min(35,.5*base[j+1]))){
        // A dark stripe or shadow on a green mat stays green. A clubhead does not.
        const green=base[j+1]-Math.max(base[j],base[j+2]);
        if(green<20 || g-Math.max(r,b)<.5*green*g/base[j+1]) blobs[1].push(i);
      }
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

  // Bare steel: reflections run from near black to white over a floor nobody chose, so no colour rule works.
  // Keep every compact patch that differs from a live background, then let take() pick the ones that move
  // like a clubhead through the ball. A resting ball, shoes and the new stripe fade into the background.
  const mask=new Uint8Array(W*H), core=new Uint8Array(W*H), stack=new Int32Array(W*H), rows=new Uint16Array(H), shade=new Float32Array(W*H);
  const padX=.2032*scale, padY=.1524*scale;
  function locateSteel(px,bg){
    // Exposure flicker and grain, measured on a sparse grid the club can only partly cover.
    const ratios=[], noise=[];
    for(let i=37;i<W*H;i+=211){const j=i*4, B=bg[j]+bg[j+1]+bg[j+2];if(px[j+3]>=250 && B>60)ratios.push((px[j]+px[j+1]+px[j+2])/B);}
    ratios.sort((a,b)=>a-b);
    const gain=ratios.length>20?ratios[ratios.length>>1]:1;
    for(let i=37;i<W*H;i+=211){const j=i*4;if(px[j+3]>=250)noise.push(Math.abs(px[j+1]-bg[j+1]*gain));}
    noise.sort((a,b)=>a-b);
    const T=Math.max(13,Math.min(32,6*(noise[noise.length>>1]||0)));
    const far=(j,k)=>Math.max(Math.abs(px[j]-bg[k]*gain),Math.abs(px[j+1]-bg[k+1]*gain),Math.abs(px[j+2]-bg[k+2]*gain));
    mask.fill(0);core.fill(0);
    let count=0;
    for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
      const i=y*W+x,j=i*4;
      if(px[j+3]<250 || far(j,j)<T)continue;
      const r=px[j],g=px[j+1],b=px[j+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b);
      if(hi-lo>.3*hi+6 && Math.abs(x-W/2)<padX+2 && Math.abs(y-H/2)<padY+2)continue;   // velvet, light or brushed
      if(hi-lo>.6*hi+6)continue;
      // A shaking tripod moves edges by a pixel: any neighbour explaining the colour means nothing is there.
      if(far(j,j-4)<T||far(j,j+4)<T||far(j,j-W*4)<T||far(j,j+W*4)<T)continue;
      // 1 = could be a shadow (same colour, darker), 2 = cannot be.
      const R=bg[j]*gain,G=bg[j+1]*gain,B=bg[j+2]*gain,k=(r+g+b)/(R+G+B+1);
      mask[i]=k<.95 && k>.45 && Math.max(Math.abs(r-R*k),Math.abs(g-G*k),Math.abs(b-B*k))<9 ? 1 : 2;
      shade[i]=k;count++;
    }
    const found=[];
    if(count<30 || count>9000)return found;
    // Close pinholes where a reflection matches the floor, then erode so a thin shaft lets go of the head.
    for(let i=W+1;i<W*H-W-1;i++)if(!mask[i] && (mask[i-1]&&mask[i+1] || mask[i-W]&&mask[i+W])){mask[i]=3;shade[i]=1;}
    for(let i=W+1;i<W*H-W-1;i++)core[i]=mask[i]&&mask[i-1]&&mask[i+1]&&mask[i-W]&&mask[i+W]?1:0;
    for(let start=0;start<W*H;start++)if(core[start]){
      let end=1;
      stack[0]=start;core[start]=0;rows.fill(0);
      for(let k=0;k<end;k++){
        const i=stack[k];rows[i/W|0]++;
        for(const q of [i-1,i+1,i-W,i+W])if(core[q]){core[q]=0;stack[end++]=q;}
      }
      if(end<14)continue;
      let high=rows.findIndex(Boolean), low=rows.findLastIndex(Boolean);
      if(high<2 || low>H-3 || low-high>18){
        // A visible shaft is still attached. The head is the widest band, so cut the narrow rows.
        high=0;
        for(let v=1;v<H;v++)if(rows[v]>rows[high])high=v;
        const wide=.5*rows[high];
        low=high;
        while(high && rows[high-1]>=wide)high--;
        while(low<H-1 && rows[low+1]>=wide)low++;
      }
      let n=0,solid=0,sx=0,sy=0,k1=0,k2=0,x=0,y=0,left=W,right=0;
      for(let k=0;k<end;k++){
        const u=stack[k]%W,v=stack[k]/W|0;
        if(v<high || v>low)continue;
        n++;x+=u;y+=v;left=Math.min(left,u);right=Math.max(right,u);if(mask[stack[k]]===2){solid++;sx+=u;sy+=v;}
        const q=shade[stack[k]];k1+=q;k2+=q*q;
      }
      if(right-left<8 && (left<14 || right>W-15))continue;   // only a sliver of the head is in view
      if(n<14 || n>620 || (solid<.12*n && k2/n-(k1/n)**2<.004) ||   // an even shade of the floor is a shadow
          left<2 || right>W-3 || high<1 || low>H-2 || right-left>44 || low-high>30)continue;
      // Leave a shadow touching the head out of the position.
      if(solid>.4*n){x=sx*n/solid;y=sy*n/solid;}
      found.push({x:(x/n-W/2)/scale,y:(y/n-H/2)/scale,n,rear:(left-W/2)/scale,wide:(right-left+1)/scale});
    }
    return found.sort((a,b)=>b.n-a.n).slice(0,5);
  }

  // The mark appears as the head passes. Allow the time a slow head needs to cross the mat.
  function timely(at,mph,markTime){
    const cross=.25/(mph*.00044704);
    return markTime===undefined || at>markTime-150-cross && at<markTime+20+cross;
  }

  // The head crosses the view in a straight line at nearly constant speed, passing the ball.
  function fitSteel(seen,now,markPath,markTime){
    let best=null;
    const fits=[];
    const all=seen.flatMap(f=>f.found.map(p=>({...p,t:f.t})));
    for(const a of all)if(a.x<0)for(const c of all){
      const dt=c.t-a.t,dx=c.x-a.x;
      if(c.x<=0 || dt<=0 || dt>250 || dx<.3)continue;
      const v=dx/dt, mph=v*1000/.44704, tan=(c.y-a.y)/dx;
      if(mph<3 || mph>140 || Math.abs(tan)>.55 || Math.abs(a.y-a.x*tan)>.09)continue;
      const at=a.t-a.x/v;
      if(!timely(at,mph,markTime))continue;
      const inliers=[];
      let missed=0;
      for(const f of seen){
        const X=a.x+v*(f.t-a.t);
        if(Math.abs(X)>1.25)continue;
        let hit=null,off=.035+.03*Math.min(1,Math.abs(X));
        for(const p of f.found){
          const e=Math.hypot(p.x-X,p.y-(a.y+tan*(X-a.x)));
          if(e<off){off=e;hit=p;}
        }
        if(hit)inliers.push({...hit,t:f.t,off});else if(Math.abs(X)<1.05)missed++;   // the head may be cut off at the very edge
      }
      // At about 30 fps the head may be seen only twice. Accept that when nothing contradicts it: no empty
      // frame between, equal size (the struck ball is smaller), nothing nearer behind, and the mark agrees.
      if(inliers.length===2){
        const [p,q]=inliers;
        if(missed || q.t-p.t<24 || dx<.4 || !Number.isFinite(markPath) || Math.abs(Math.atan(tan)*180/Math.PI-markPath)>6 ||
           Math.min(p.n,q.n)<.75*Math.max(p.n,q.n) || seen.some(f=>f.t===q.t && f.found.some(o=>o.x>0 && o.x<q.x-.05 && o.n>.3*q.n)))continue;
      }
      if(inliers.length<2 || missed>.4*inliers.length)continue;
      const score=inliers.length-.5*missed-inliers.reduce((sum,p)=>sum+p.off,0)/inliers.length/.02;
      fits.push({score,v,at});
      if(!best || score>best.score)best={score,inliers,v,at};
    }
    if(!best)return null;
    // A different swing that explains the frames about as well means the answer is unknown.
    if(fits.some(f=>f.score>best.score-.6 && (Math.abs(f.v/best.v-1)>.12 || Math.abs(f.at-best.at)>60)))return null;
    const p=best.inliers,n=p.length,mt=p.reduce((q,o)=>q+o.t,0)/n;
    const slope=key=>{const m=p.reduce((q,o)=>q+o[key],0)/n;let top=0,bottom=0;for(const o of p){top+=(o.t-mt)*(o[key]-m);bottom+=(o.t-mt)**2;}return [top/bottom,m];};
    const [vx,mx]=slope('x'),[vy]=slope('y');
    const impact=mt-mx/vx;
    const mph=Math.hypot(vx,vy)*1000/.44704;
    if(now<impact || now-impact>800 || mph>140)return null;
    const mid=p.reduce((q,o)=>Math.abs(o.x)<Math.abs(q.x)?o:q);
    return {mph,impact,points:n===2?p:[p[0],mid,p[n-1]],pathDeg:Math.atan2(vy,vx)*180/Math.PI,marker:false,sparse:n===2};
  }

  function tracker(){
    let base, points=[], candidate=null, pair=null, previous;
    const bg=new Float32Array(W*H*4);
    let seen=[], bgTime=0;
    function reset(){base=null;seen=[];points=[];candidate=pair=previous=null;}
    function push(px,t){
      if(!base){base=px.slice();bg.set(px);bgTime=t;return;}
      const adjacent=previous;
      previous=t;
      const found=locateSteel(px,bg);
      seen.push({t,found});
      while(seen.length && t-seen[0].t>900)seen.shift();
      const rate=1-Math.exp(-Math.max(0,t-bgTime)/300);
      bgTime=t;
      for(let i=0;i<px.length;i++)bg[i]+=(px[i]-bg[i])*rate;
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
         error>(c.n?0.015+0.04*(c.x-a.x):0.025+0.13*(c.x-a.x)) || mph<3 || mph>140) return;
      const impact=a.t-a.x*dt/(c.x-a.x);
      if(!candidate || impact-candidate.impact>100 || Math.abs(b.x)<candidate.center)
        candidate={mph,impact,points:[a,b,c],pathDeg:Math.atan2(c.y-a.y,c.x-a.x)*180/Math.PI,center:Math.abs(b.x),marker:!p.kind};
    }
    function take(t,markPath,markTime){
      const full=candidate, sparse=pair, steel=fitSteel(seen,t,markPath,markTime);
      candidate=pair=null;points=[];seen=[];
      if(full && t>=full.impact && t-full.impact<800 && timely(full.impact,full.mph,markTime))return full;
      const twice=sparse && t>=sparse.impact && t-sparse.impact<600 && timely(sparse.impact,sparse.mph,markTime) &&
         Number.isFinite(markPath) && Math.abs(sparse.pathDeg-markPath)<=6;
      return twice && (sparse.marker || !steel) ? sparse : steel;
    }
    return {push,take,reset};
  }
  return {calibration,angled,follow,tracker,W,H,scale};
})();
if(typeof module!=='undefined') module.exports=Overhead;
