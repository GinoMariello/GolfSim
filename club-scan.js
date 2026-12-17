// Camera-only identification. The flight model, distance recommendation and
// selected club are never inputs to this classifier.
const ClubScan=(()=>{
  const colors={Red:0,Orange:30,Yellow:58,Cyan:183,Blue:225,Violet:270};
  const clubs=Object.keys(Sim.CLUBS).filter(c=>!['Pitch','Chip'].includes(c));
  function capture(source,guide=true){
    const w=source.videoWidth||source.naturalWidth||source.width,h=source.videoHeight||source.naturalHeight||source.height;
    const c=document.createElement('canvas'),scale=guide ? .44 : 1;
    c.width=360;c.height=Math.max(1,Math.round(360*(guide ? .65 : h/w)));
    const sw=guide?Math.min(w,h)*scale:w,sh=guide?sw*.65:h;
    c.getContext('2d').drawImage(source,(w-sw)/2,(h-sh)/2,sw,sh,0,0,c.width,c.height);
    return c;
  }
  function describe(c){
    // Area-average source pixels so different grass blades do not dominate
    // a comparison after a small shift. Ignore borders during alignment.
    const w=c.width,h=c.height,src=c.getContext('2d').getImageData(0,0,w,h).data;
    const data=new Float32Array(768*4);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=4*(Math.floor(y*24/h)*32+Math.floor(x*32/w)),j=4*(y*w+x);
      data[i]+=src[j];data[i+1]+=src[j+1];data[i+2]+=src[j+2];data[i+3]++;
    }
    const gray=[],counts={};
    for(let i=0;i<768;i++){
      const n=data[i*4+3],r=data[i*4]/n,g=data[i*4+1]/n,b=data[i*4+2]/n;
      gray.push((r+2*g+b)/4 + (r+b-2*g)*.36);
      const hi=Math.max(r,g,b),lo=Math.min(r,g,b),delta=hi-lo;
      if(hi<90||delta<hi*.48||Math.abs(i%32-15.5)>9||Math.abs(Math.floor(i/32)-11.5)>7)continue;
      const hue=((hi===r?(g-b)/delta:hi===g?2+(b-r)/delta:4+(r-g)/delta)*60+360)%360;
      for(const [key,target] of Object.entries(colors)){
        if(Math.abs((hue-target+540)%360-180)<14)counts[key]=(counts[key]||0)+1;
      }
    }
    const ranked=Object.entries(counts).sort((a,b)=>b[1]-a[1]);
    const tape=ranked.length&&ranked[0][1]>=40&&ranked[0][1]>2*(ranked[1]?.[1]||0)?ranked[0][0]:null;
    const inside=gray.filter((v,i)=>i%32>=2&&i%32<30&&i>=64&&i<704);
    const avg=inside.reduce((a,b)=>a+b)/inside.length;
    const contrast=Math.sqrt(inside.reduce((a,b)=>a+(b-avg)**2,0)/inside.length);
    const signature=contrast<13?null:gray.map(v=>Math.round(32*(v-avg)/contrast));
    return {tape,signature};
  }
  function match(desc,bag,inspect){
    const refs=Object.entries(bag).filter(([club])=>clubs.includes(club));
    const tags=refs.filter(([,item])=>desc.tape&&item.tape===desc.tape);
    if(tags.length===1)return {club:tags[0][0],method:'Tape'};
    if(!desc.signature)return null;
    const ranks=[];
    for(const [club,item] of refs){
      let best=-1;
      for(const ref of item.samples||[]){
        if(ref.length!==desc.signature.length)continue;
        // Correlate contrast-normalized patches with a small alignment tolerance.
        for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
          let ab=0,aa=0,bb=0;
          for(let y=2;y<22;y++)for(let x=2;x<30;x++){
            const a=ref[y*32+x],b=desc.signature[(y+dy)*32+x+dx];
            ab+=a*b;aa+=a*a;bb+=b*b;
          }
          best=Math.max(best,ab/Math.sqrt(aa*bb||1));
        }
      }
      ranks.push({club,score:best});
    }
    ranks.sort((a,b)=>b.score-a.score);
    inspect?.(ranks);
    if(ranks[0]?.score>=.86 && ranks[0].score-(ranks[1]?.score??-1)>.09)
      return {club:ranks[0].club,method:'Library'};
    return null;
  }
  // Only read a short, isolated marking. Model names and logos are not clubs.
  // Extract central, similarly sized glyphs against the local metal tone.
  // Normalize narrow engravings before comparing them with printed fonts.
  function ink(c,ratio){
    const w=c.width,h=c.height,d=c.getContext('2d').getImageData(0,0,w,h).data;
    const gray=new Uint8Array(w*h),hist=new Uint32Array(256);
    for(let i=0;i<gray.length;i++){
      gray[i]=(d[4*i]+2*d[4*i+1]+d[4*i+2])/4;
      hist[gray[i]]++;
    }
    function quantile(f){let n=f*gray.length;for(let j=0;j<256;j++)if((n-=hist[j])<=0)return j;}
    const dark=quantile(.04),mid=quantile(.55);
    if(mid-dark<30)return;
    const mask=gray.map(g=>Number(g<dark+ratio*(mid-dark)));
    const parts=blobs(mask,w,h).filter(b=>{
      const W=b.x1-b.x0+1,H=b.y1-b.y0+1;
      return H>h*.31&&H<h*.99&&W>H*.09&&W<H*1.45&&b.area>W*H*.09&&b.area<W*H*.87&&
        b.x0>0&&b.x1<w-1&&b.y0>0&&b.y1<h-1;
    }).sort((a,b)=>a.x0-b.x0);
    if(!parts.length||parts.length>3)return;
    // Reject a busy background, where grooves and shaft edges can resemble digits.
    const area=parts.reduce((s,b)=>s+b.area,0);
    if(mask.reduce((s,p)=>s+p,0)>area*2.8)return;
    const height=Math.max(...parts.map(b=>b.y1-b.y0+1));
    if(parts.some(b=>b.y1-b.y0<height*.6)||Math.abs((parts[0].x0+parts.at(-1).x1)/2-w/2)>w*.21)return;
    const out=document.createElement('canvas');out.width=parts.length*88+40;out.height=170;
    const ctx=out.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,out.width,out.height);
    const src=document.createElement('canvas');src.width=w;src.height=h;
    const s=src.getContext('2d'),img=s.createImageData(w,h);
    parts.forEach((b,i)=>{
      img.data.fill(0);b.pix.forEach(j=>img.data[j*4+3]=255);
      s.putImageData(img,0,0);
      ctx.drawImage(src,b.x0,b.y0,b.x1-b.x0+1,b.y1-b.y0+1,24+88*i,25,76,120);
    });
    out.characters=parts.length;
    return out;
  }
  // Compare silhouettes to system fonts. Preserve internal counters (e.g.
  // two enclosed spaces versus one) and reject ambiguous near-ties.
  let fonts;
  function glyph(c){
    const ctx=c.getContext('2d'),w=c.width,h=c.height;
    const data=ctx.getImageData(0,0,w,h).data;
    let x0=w,x1=0,y0=h,y1=0;
    for(let i=0;i<w*h;i++)if(data[i*4]<128){
      const x=i%w,y=Math.floor(i/w);
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
    }
    if(x1<=x0||y1<=y0)return null;
    const sm=document.createElement('canvas');sm.width=24;sm.height=32;
    const g=sm.getContext('2d');g.imageSmoothingQuality='high';
    g.drawImage(c,x0,y0,x1-x0+1,y1-y0+1,0,0,24,32);
    const px=g.getImageData(0,0,24,32).data;
    const v=Float32Array.from({length:768},(_,i)=>1-px[i*4]/255);
    const holes=blobs(Uint8Array.from(v,x=>+(x<.5)),24,32)
      .filter(b=>b.area>9&&b.x0&&b.y0&&b.x1<23&&b.y1<31).length;
    return {v,holes};
  }
  function templates(){
    const list=[],c=document.createElement('canvas');c.width=160;c.height=170;
    const g=c.getContext('2d');
    for(const font of ['Arial','Georgia','Times New Roman','Courier New','system-ui'])
      for(const weight of [400,700])for(const ch of '0123456789PGASLWDHI'){
        g.fillStyle='white';g.fillRect(0,0,160,170);g.fillStyle='black';
        g.font=weight+' 124px '+font;g.fillText(ch,10,130);
        list.push({ch,...glyph(c)});
      }
    return list;
  }
  function shapeRead(clean){
    fonts??=templates();
    let text='';
    for(let i=0;i<clean.characters;i++){
      const c=document.createElement('canvas');c.width=80;c.height=130;
      c.getContext('2d').drawImage(clean,22+i*88,20,80,130,0,0,80,130);
      const sample=glyph(c);if(!sample)return null;
      const scores={};
      for(const ref of fonts){
        if(ref.holes!==sample.holes)continue;
        let diff=0;
        for(let j=0;j<768;j++)diff+=(sample.v[j]-ref.v[j])**2;
        scores[ref.ch]=Math.min(scores[ref.ch]??1,diff/768);
      }
      const ranks=Object.entries(scores).sort((a,b)=>a[1]-b[1]);
      if(!ranks.length||ranks[0][1]>.19||(ranks[1]?.[1]??1)-ranks[0][1]<.025)return null;
      text+=ranks[0][0];
    }
    return text;
  }
  async function read(c){
    // Require the same segmentation and label at multiple contrast levels.
    // A single OCR guess on chrome can be very confident and still be wrong.
    const votes=new Map();
    for(const ratio of [.24,.34,.44,.54]){
      const clean=ink(c,ratio);
      if(!clean)continue;
      const text=shapeRead(clean);
      if(!/^([1-9]|[1-9][0-9]|[1-9][WHI]|[PGASL]W?|D|DR)$/.test(text))continue;
      const club=Sim.clubFromText(text);
      if(club)votes.set(club,(votes.get(club)||0)+1);
    }
    if(votes.size!==1)return null;
    const [club,n]=votes.entries().next().value;
    return n>=2?{club,method:'Stamp'}:null;
  }
  function consensus(){
    let last='',n=0;
    return result=>{
      const key=result?result.method+'/'+result.club:'';
      n=key&&key===last?n+1:key?1:0;last=key;
      return n===3?result:null;
    };
  }
  function mount(panel,video,overlay,emit,canStart,report=()=>{}){
    const key='golfsim-clubs-v1';
    let bag={};
    try{bag=JSON.parse(localStorage.getItem(key))||{};}catch{}
    const ui=document.createElement('div');ui.className='bag';
    ui.innerHTML=`<div class="row"><button data-x="scan">Scan club</button><label><input type="checkbox" data-x="watch"> Watch for tape</label></div>
      <p class="muted">Hold the upright number or tape inside the center box. Keep still for three reads. Clear the camera before swinging.</p>
      <details><summary>My clubs · saved on this device</summary>
        <p>Frame a distinctive marking the same way each time. Save up to three views per club. Only image features are stored in this browser.</p>
        <div class="row"><select aria-label="Club to save" data-x="club"></select><button data-x="save">Save view</button></div>
        <p>Optional colored tape on the shaft. Keep pink for speed tracking. Use a different color for each club.</p>
        <div class="row"><select aria-label="Tape color" data-x="tape"></select><button data-x="assign">Set tape</button><button data-x="remove">Forget club</button></div>
        <p data-x="list"></p>
      </details><p role="status" data-x="status"></p>`;
    panel.append(ui);
    const el=k=>ui.querySelector('[data-x="'+k+'"]'),status=el('status'),club=el('club'),tape=el('tape');
    const box=document.createElement('div');box.className='clubBox';box.hidden=true;overlay.parentElement.append(box);
    for(const name of clubs)club.add(new Option(name,name));
    tape.add(new Option('No tape',''));for(const name in colors)tape.add(new Option(name,name));
    let scanning=false,generation=0,busy=false,when=-Infinity,tries=0,vote=consensus(),lastTape='',empty=0;
    function refresh(){
      el('list').textContent=Object.entries(bag).map(([c,v])=>c+' · '+(v.samples?.length||0)+' views'+(v.tape?' · '+v.tape:'')).join(' / ')||'No clubs saved yet.';
      tape.value=bag[club.value]?.tape||'';
    }
    function persist(msg){
      try{localStorage.setItem(key,JSON.stringify(bag));status.textContent=msg;}
      catch{status.textContent='Browser storage unavailable. Changes last until reload.';}
      refresh();
    }
    function guide(){
      box.hidden=!(scanning||ui.querySelector('details').open||el('watch').checked);
      const w=Math.min(overlay.clientWidth,overlay.clientHeight)*.44;
      box.style.width=w+'px';box.style.height=w*.65+'px';
    }
    ui.querySelector('details').ontoggle=guide;el('watch').onchange=guide;
    club.onchange=refresh;refresh();
    el('save').onclick=()=>{
      if(!video.videoWidth){status.textContent='Wait for the camera to start.';return;}
      const {signature}=describe(capture(video));
      if(!signature){status.textContent='Too little detail. Move the number closer.';return;}
      const duplicate=match({signature},bag);
      if(duplicate && duplicate.club!==club.value){
        status.textContent='That view resembles '+duplicate.club+'. Try a more distinctive angle.';return;
      }
      const item=bag[club.value]??={};
      item.samples=[...(item.samples||[]),signature].slice(-3);
      persist('Saved '+club.value+'.');
    };
    el('assign').onclick=()=>{
      if(tape.value&&Object.entries(bag).some(([c,v])=>c!==club.value&&v.tape===tape.value)){
        status.textContent='That color is assigned. Choose another or remove it first.';return;
      }
      (bag[club.value]??={}).tape=tape.value;persist('Tape updated.');
    };
    el('remove').onclick=()=>{delete bag[club.value];persist('Removed '+club.value+'.');};
    function stop(msg){
      generation++;scanning=false;busy=false;vote=consensus();guide();
      el('scan').textContent='Scan club';status.textContent=msg;report(msg);
    }
    function scan(){
      if(scanning){stop('Scan canceled.');return;}
      if(!canStart()||!video.videoWidth){status.textContent='Finish calibration and clear the pad first.';report(status.textContent);return;}
      scanning=true;tries=0;vote=consensus();when=-Infinity;guide();
      el('scan').textContent='Cancel scan';status.textContent='Center the upright stamp, saved view or tape.';
    }
    el('scan').onclick=scan;
    async function frame(t){
      if(!scanning&&!el('watch').checked)return;
      if(t<when||t-when>1200){vote=consensus();when=-Infinity;}
      if(busy||t-when<350||!canStart(!scanning))return;
      when=t;guide();
      const token=generation;
      busy=true;
      try{
        const c=capture(video),desc=describe(c);
        let hit=match(desc,bag);
        if(!scanning){
          if(hit?.method!=='Tape')hit=null;
          if(!hit){if(++empty>=3)lastTape='';}else empty=0;
          if(hit?.club===lastTape)hit=null;
        }else if(!hit&&desc.signature)hit=await read(c);
        if(token!==generation)return;
        const confirmed=vote(hit);
        if(confirmed){
          lastTape=confirmed.club;
          stop(confirmed.club+' · '+confirmed.method+' · Three matching reads. Lower the club.');
          emit(confirmed.club,confirmed.method);
        }else if(scanning){
          if(++tries>=14)stop('No consistent match. Try better light or choose the club manually.');
          else status.textContent=hit?'Checking '+hit.club+'…':'Center the marking and hold still…';
        }
      }catch{if(token===generation)stop('Reader unavailable. Try a saved view, tape or manual selection.');}
      finally{if(token===generation)busy=false;}
    }
    return {frame,scan,stop,get active(){return scanning;}};
  }
  return {ink,shapeRead,capture,describe,match,read,consensus,mount};
})();
