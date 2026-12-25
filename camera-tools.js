// Find a separate green region. Never infer target direction from color.
function findMat(video){
  const canvas=document.createElement('canvas'), w=canvas.width=Math.min(960,video.videoWidth),
    h=canvas.height=Math.round(w*video.videoHeight/video.videoWidth);
  const ctx=canvas.getContext('2d');
  ctx.drawImage(video,0,0,w,h);
  const data=ctx.getImageData(0,0,w,h).data, seen=new Uint8Array(w*h);
  // Estimate the surrounding floor color from the perimeter.
  const border=[];
  for(let x=0;x<w;x+=8)for(const y of [0,h-1]){
    const k=(y*w+x)*4;border.push(data[k+1]-(data[k]+data[k+2])/2);
  }
  const floor=border.sort((a,b)=>a-b)[Math.floor(border.length/2)];
  for(let i=0;i<w*h;i++){
    const r=data[i*4],g=data[i*4+1],b=data[i*4+2];
    seen[i]=g-(r+b)/2>floor+12 && g>42 && g>1.25*r && g>1.17*b && g-Math.max(r,b)>17;
  }
  let best=0, corners;
  for(let i=0;i<seen.length;i++)if(seen[i]){
    const q=[i]; seen[i]=0;
    let clipped=false;
    for(let j=0;j<q.length;j++){
      const k=q[j],x=k%w;
      if(!x||x===w-1||k<w||k>=w*(h-1)){clipped=true;continue;}
      for(const n of [k-1,k+1,k-w,k+w])if(seen[n]){seen[n]=0;q.push(n);}
    }
    if(clipped||q.length<500||q.length<=best)continue;
    const points=q.map(k=>({x:k%w+.5,y:Math.floor(k/w)+.5}));
    const extreme=f=>points.reduce((a,b)=>f(b)>f(a)?b:a);
    const far=a=>extreme(p=>(p.x-a.x)**2+(p.y-a.y)**2);
    const a=far(far(points[0])),c=far(a);
    const cross=p=>(p.y-a.y)*(c.x-a.x)-(p.x-a.x)*(c.y-a.y);
    const b=extreme(cross),d=extreme(p=>-cross(p));
    const area=(cross(b)-cross(d))/2;
    if(q.length<area*.72||q.length>area*1.16)continue;
    best=q.length;
    corners=[a,b,c,d].map(p=>({x:p.x*video.videoWidth/w,y:p.y*video.videoHeight/h}));
  }
  return corners;
}
function setupCheck(video,plane,fps){
  if(!video.videoWidth)return 'Waiting for camera';
  const c=document.createElement('canvas');c.width=80;c.height=48;
  const ctx=c.getContext('2d');ctx.drawImage(video,0,0,80,48);
  const data=ctx.getImageData(0,0,80,48).data;
  let sum=0,n=0;
  for(let y=12;y<36;y++)for(let x=20;x<60;x++){
    const k=(y*80+x)*4;sum+=(data[k]+2*data[k+1]+data[k+2])/4;n++;
  }
  const light=sum/n;
  const checks=[light<55?'Add light':light>220?'Reduce glare':'Light OK',!fps?'Measuring fps':fps<45?'Low frame rate':fps+' fps'];
  if(!plane)checks.push('Frame all four corners');
  else{
    const pts=plane.outline;
    const inside=p=>p.x>0&&p.y>0&&p.x<video.videoWidth&&p.y<video.videoHeight;
    const edges=pts.map((p,i)=>Math.hypot(p.x-pts[(i+1)%4].x,p.y-pts[(i+1)%4].y));
    checks.push(pts.every(inside)?'Mat in frame':'Show entire mat',
      Math.min(...edges)/Math.max(...edges)<.32?'Raise tripod or reduce tilt':'Angle OK',
      [-1,1].every(x=>inside(plane.point(x,0)))?'Swing area OK':'Widen swing view');
  }
  return checks.join(' · ');
}
// Keep a bounded history of the rectified clubhead strip, never full camera frames.
function impactBuffer(){
  const ring=[];
  let view=0;
  return {
    clear(){ring.length=0;},
    moved(){view++;},                                    // the view was realigned: frames from before and after don't line up
    add(px,t){
      if(ring.length && t-ring.at(-1).t<7)return;
      const slot=ring.length>=120?ring.shift():{pixels:new Uint8ClampedArray(px.length)};
      slot.t=t;slot.view=view;slot.pixels.set(px);ring.push(slot);
    },
    around(t){const at=ring.findLast(f=>f.t<=t)?.view;return ring.filter(f=>f.view===at && f.t>t-400 && f.t<t+230);},
    // Everything near the hit, split where the view was realigned: a hit often shoves the mat just after the ball has gone.
    pieces(t){const near=ring.filter(f=>f.t>t-500 && f.t<t+450);return [...new Set(near.map(f=>f.view))].map(v=>near.filter(f=>f.view===v));},
    clip(track){
      const c=document.createElement('canvas');c.width=Overhead.W;c.height=Overhead.H;
      const ctx=c.getContext('2d'), frames=[];
      for(const f of ring){
        const dt=Math.round(f.t-track.impact);
        if(dt < -180 || dt>150)continue;
        ctx.putImageData(new ImageData(f.pixels,c.width,c.height),0,0);
        ctx.strokeStyle='#00eaff';ctx.lineWidth=2;ctx.beginPath();
        for(const p of track.points)ctx.lineTo(c.width/2+p.x*Overhead.scale,c.height/2+p.y*Overhead.scale);
        ctx.stroke();ctx.strokeStyle='white';ctx.beginPath();ctx.arc(c.width/2,c.height/2,6,0,7);ctx.stroke();
        frames.push({dt,img:c.toDataURL('image/jpeg',.72)});
      }
      return frames;
    }
  };
}
function playImpact(el,frames){
  if(!Array.isArray(frames)||frames.length<2||frames.length>60||
    frames.some(f=>!Number.isFinite(f?.dt)||typeof f.img!=='string'||!f.img.startsWith('data:image/jpeg;base64,')||f.img.length>90000))return;
  clearTimeout(el.timer);el.hidden=false;
  el.innerHTML='<small>Impact replay · ⅛ speed · Cyan club or ball path</small><img style="width:100%;display:block" alt="Clubhead crossing the ball spot"><button>Replay</button> <span></span>';
  function show(i){
    clearTimeout(el.timer);
    el.querySelector('img').src=frames[i].img;
    el.querySelector('span').textContent=frames[i].dt+' ms from estimated impact';
    if(i+1<frames.length)el.timer=setTimeout(()=>show(i+1),Math.max(10,Math.min(500,8*(frames[i+1].dt-frames[i].dt))));
  }
  el.querySelector('button').onclick=()=>show(0);show(0);
}

// Fit all four physical boundaries in source pixels. Tap order supplies
// orientation only. Never move the ball spot or infer scale from swing speed.
function refineCorners(video,corners){
  const canvas=document.createElement('canvas'),w=canvas.width=video.videoWidth,h=canvas.height=video.videoHeight;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(video,0,0,w,h);
  const px=ctx.getImageData(0,0,w,h).data;
  const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
  const shortest=Math.min(...corners.map((p,i)=>distance(p,corners[(i+1)%4])));
  const radius=Math.min(32,Math.max(9,Math.round(shortest*.16)));
  const lines=[];
  for(let i=0;i<4;i++){
    const a=corners[i],b=corners[(i+1)%4],length=distance(a,b);
    if(length<32)return null;
    const dx=(b.x-a.x)/length,dy=(b.y-a.y)/length;
    const samples=[];
    for(let j=0;j<41;j++){
      const u=length*(.14+.72*j/40);
      const at=v=>{
        const x=Math.floor(a.x+dx*u-dy*v),y=Math.floor(a.y+dy*u+dx*v);
        return x<0||y<0||x>=w||y>=h?-1:4*(y*w+x);
      };
      let peak=0,offset=0;
      const strengths=[];
      for(let v=-radius;v<=radius;v++){
        const p=at(v-1.5),q=at(v+1.5);
        const contrast=p<0||q<0?0:Math.hypot(px[p]-px[q],px[p+1]-px[q+1],px[p+2]-px[q+2]);
        strengths.push(contrast);
        if(contrast>peak){peak=contrast;offset=v;}
      }
      if(peak<16 || Math.abs(offset)>=radius-1)continue;
      let weight=0,sum=0;
      for(let v=offset-2;v<=offset+2;v++){
        const s=strengths[v+radius];weight+=s;sum+=s*v;
      }
      samples.push({u,v:sum/weight});
    }
    // A robust slope estimate keeps a logo, grass tuft or shadow edge
    // from pulling the whole side away from the mat.
    if(samples.length<25)return null;
    const median=arr=>arr.sort((a,b)=>a-b)[Math.floor(arr.length/2)];
    const slopes=[];
    for(const p of samples)for(const q of samples)if(q.u-p.u>length*.25)slopes.push((q.v-p.v)/(q.u-p.u));
    const slope=median(slopes),bias=median(samples.map(p=>p.v-slope*p.u));
    const good=samples.filter(p=>Math.abs(p.v-slope*p.u-bias)<1.8);
    if(good.length<28 || good.at(-1).u-good[0].u<length*.55)return null;
    const mean=k=>good.reduce((s,p)=>s+p[k],0)/good.length;
    const U=mean('u'),V=mean('v');
    const m=good.reduce((s,p)=>s+(p.u-U)*(p.v-V),0)/good.reduce((s,p)=>s+(p.u-U)**2,0);
    const c=V-m*U;
    lines.push({x:a.x-c*dy,y:a.y+c*dx,dx:dx-m*dy,dy:dy+m*dx});
  }
  const fitted=[];
  for(let i=0;i<4;i++){
    const a=lines[i],b=lines[(i+3)%4],det=a.dx*b.dy-a.dy*b.dx;
    if(Math.abs(det)<.35)return null;
    const t=((b.x-a.x)*b.dy-(b.y-a.y)*b.dx)/det;
    const p={x:a.x+t*a.dx,y:a.y+t*a.dy};
    if(!(p.x>0&&p.x<w&&p.y>0&&p.y<h)||distance(p,corners[i])>radius*1.5)return null;
    fitted.push(p);
  }
  return fitted;
}
