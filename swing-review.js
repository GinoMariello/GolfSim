// Sample the original field of view independently of the high-rate tracking strip.
// Timestamps are camera time, including when a saved recording plays slowly.
function swingBuffer(){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const frames=[];
  let capture=null;
  function flush(){
    if(!capture)return;
    const {impact,ready}=capture;
    capture=null;
    const clip=frames.filter(f=>f.t>=impact-1800&&f.t<=impact+850)
      .map(f=>({dt:Math.round(f.t-impact),img:f.img}));
    if(clip.length>=2)ready(clip);
  }
  return {
    add(frame,t,w,h){
      if(frames.length && t-frames.at(-1).t<49)return;
      const scale=Math.min(1,480/Math.max(w,h));
      if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
        canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
      }
      ctx.drawImage(frame,0,0,canvas.width,canvas.height);
      frames.push({t,img:canvas.toDataURL('image/jpeg',.68)});
      while(frames.length>60||frames[0].t<t-2900)frames.shift();
      if(capture&&t>=capture.impact+800)flush();
    },
    trigger(impact,ready){capture={impact,ready};},
    flush,
    clear(){flush();frames.length=0;}
  };
}

function swingReview(button){
  const dialog=document.createElement('dialog');
  dialog.className='swingReview';
  dialog.setAttribute('aria-label','Swing replay');
  dialog.innerHTML=`<div class="row"><strong>Swing replay</strong><button data-id="close">Close</button></div>
    <select data-id="shots" aria-label="Recent swings"></select>
    <div class="row"><button data-id="wide">Camera</button><button data-id="detail">Impact</button>
      <select data-id="rate" aria-label="Replay speed"><option value="1">1×</option><option value=".5" selected>½×</option><option value=".25">¼×</option><option value=".125">⅛×</option></select>
    </div>
    <img alt="Recorded swing frame">
    <input type="range" min="0" step="1" aria-label="Swing frame">
    <div class="row"><button data-id="prev" aria-label="Previous frame">◀</button><button class="primary" data-id="play">Play</button><button data-id="next" aria-label="Next frame">▶</button><button data-id="zero">At impact</button></div>
    <p class="muted"></p>`;
  const get=id=>dialog.querySelector('[data-id="'+id+'"]');
  const list=get('shots'),img=dialog.querySelector('img'),slider=dialog.querySelector('input');
  const recent=[];
  let selected,frames=[],index=0,timer,serial=0;
  function pause(){clearTimeout(timer);timer=null;get('play').textContent='Play';}
  function display(i){
    index=Math.min(frames.length-1,Math.max(0,i));
    const f=frames[index];
    img.src=f.img;slider.value=index;
    dialog.querySelector('p').textContent=(f.dt>0?'+':'')+f.dt+' ms from estimated impact'+(frames===selected.detail?' · Cyan line shows club path':'');
    get('prev').disabled=!index;get('next').disabled=index===frames.length-1;
  }
  function play(){
    pause();
    if(index===frames.length-1)display(0);
    get('play').textContent='Pause';
    function step(){
      if(index>=frames.length-1){pause();return;}
      timer=setTimeout(()=>{display(index+1);step();},(frames[index+1].dt-frames[index].dt)/Number(get('rate').value));
    }
    step();
  }
  function change(detail){
    pause();frames=detail?selected.detail:selected.wide;
    get('wide').disabled=!selected.wide;
    get('wide').setAttribute('aria-pressed',!detail);
    get('detail').setAttribute('aria-pressed',detail);
    get('rate').value=detail?'.125':'.5';
    slider.max=frames.length-1;display(0);
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)play();
  }
  function options(){
    list.replaceChildren();
    recent.forEach(s=>list.add(new Option(s.label,s.id)));
    if(selected)list.value=selected.id;
  }
  function openReview(){
    if(!recent.length)return;
    (document.fullscreenElement||document.webkitFullscreenElement||document.body).append(dialog);
    selected=recent[0];options();dialog.showModal();change(!selected.wide);
  };
  list.onchange=()=>{selected=recent.find(s=>s.id===Number(list.value));change(!selected.wide);};
  get('close').onclick=()=>dialog.close();
  dialog.onclose=()=>{pause();img.removeAttribute('src');selected=null;frames=[];};
  get('wide').onclick=()=>change(false);get('detail').onclick=()=>change(true);
  get('play').onclick=()=>timer?pause():play();
  get('rate').onchange=()=>{if(timer)play();};
  slider.oninput=()=>{pause();display(+slider.value);};
  get('prev').onclick=()=>{pause();display(index-1);};
  get('next').onclick=()=>{pause();display(index+1);};
  get('zero').onclick=()=>{pause();display(frames.reduce((i,f,j)=>Math.abs(f.dt)<Math.abs(frames[i].dt)?j:i,0));};
  function valid(a){
    return Array.isArray(a)&&a.length>=2&&a.length<=60&&a.every((f,i)=>Number.isFinite(f?.dt)&&Math.abs(f.dt)<=2000&&
      (!i||f.dt>a[i-1].dt)&&typeof f.img==='string'&&f.img.length<=120000&&f.img.startsWith('data:image/jpeg;base64,'));
  }
  return function remember(detail,label){
    if(!valid(detail))return;
    const entry={id:++serial,label:'#'+serial+' · '+label,detail};
    recent.unshift(entry);if(recent.length>6)recent.pop();
    button.onclick=openReview;button.hidden=false;
    if(dialog.open&&recent.includes(selected))options();
    return wide=>{
      if(!valid(wide))return;
      entry.wide=wide;
      if(selected===entry)get('wide').disabled=false;
    };
  };
}
