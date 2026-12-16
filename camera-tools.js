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
  const checks=[light<55?'Add light':light>220?'Reduce glare':'Light OK',!fps?'Measuring fps':fps<55?'Low frame rate':fps+' fps'];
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
  return {
    clear(){ring.length=0;},
    add(px,t){
      if(ring.length && t-ring.at(-1).t<7)return;
      const slot=ring.length>=120?ring.shift():{pixels:new Uint8ClampedArray(px.length)};
      slot.t=t;slot.pixels.set(px);ring.push(slot);
    },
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
  el.innerHTML='<small>Impact replay · ⅛ speed · Cyan club path</small><img style="width:100%;display:block" alt="Clubhead crossing the ball spot"><button>Replay</button> <span></span>';
  function show(i){
    clearTimeout(el.timer);
    el.querySelector('img').src=frames[i].img;
    el.querySelector('span').textContent=frames[i].dt+' ms from estimated impact';
    if(i+1<frames.length)el.timer=setTimeout(()=>show(i+1),Math.max(10,Math.min(500,8*(frames[i+1].dt-frames[i].dt))));
  }
  el.querySelector('button').onclick=()=>show(0);show(0);
}
