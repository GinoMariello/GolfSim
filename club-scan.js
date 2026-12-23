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
    if(!refs.length)return null;
    const views=[desc.signature];
    // Sample small changes in wrist angle and distance once per frame.
    for(const [angle,scale] of [[-.18,1],[.18,1],[0,.88],[0,1.12]]){
      const a=Math.cos(angle)*scale,b=Math.sin(angle)*scale;
      views.push(desc.signature.map((_,i)=>{
        const x=i%32-15.5,y=(i>>5)-11.5;
        const u=Math.min(31,Math.max(0,Math.round(15.5+a*x-b*y)));
        const v=Math.min(23,Math.max(0,Math.round(11.5+b*x+a*y)));
        return desc.signature[v*32+u];
      }));
    }
    const ranks=[];
    for(const [club,item] of refs){
      let best=-1;
      for(const ref of item.samples||[]){
        if(ref.length!==desc.signature.length)continue;
        // Correlate contrast-normalized patches with a small alignment tolerance.
        for(const view of views)for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
          let ab=0,aa=0,bb=0;
          for(let y=2;y<22;y++)for(let x=2;x<30;x++){
            const a=ref[y*32+x],b=view[(y+dy)*32+x+dx];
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
  function tones(c,local){
    const w=c.width,h=c.height,d=c.getContext('2d').getImageData(0,0,w,h).data;
    const gray=new Uint8Array(w*h),hist=new Uint32Array(256);
    for(let i=0;i<gray.length;i++){
      gray[i]=(d[4*i]+2*d[4*i+1]+d[4*i+2])/4;
      hist[gray[i]]++;
    }
    if(local){
      // Suppress gradual reflections by comparing with the surrounding metal.
      const blurred=document.createElement('canvas');blurred.width=w;blurred.height=h;
      const g=blurred.getContext('2d');
      g.drawImage(c,0,0,12,8);g.drawImage(blurred,0,0,12,8,0,0,w,h);
      const pixels=g.getImageData(0,0,w,h).data;
      hist.fill(0);
      for(let i=0;i<gray.length;i++){
        const bg=(pixels[4*i]+2*pixels[4*i+1]+pixels[4*i+2])/4;
        gray[i]=Math.min(255,Math.max(0,180+gray[i]-bg));
        hist[gray[i]]++;
      }
    }
    function quantile(f){let n=f*gray.length;for(let j=0;j<256;j++)if((n-=hist[j])<=0)return j;}
    return {gray,quantile,w,h};
  }
  function ink(c,ratio,local=false,adaptive=false,prepared=tones(c,local)){
    const {gray,quantile,w,h}=prepared;
    const dark=quantile(adaptive ? .012:.04),mid=quantile(.55);
    if(mid-dark<(adaptive?16:30))return;
    const mask=gray.map(g=>Number(g<dark+ratio*(mid-dark)));
    const parts=blobs(mask,w,h).filter(b=>{
      const W=b.x1-b.x0+1,H=b.y1-b.y0+1;
      return H>h*(adaptive ? .23:.31)&&H<h*.99&&W>H*.09&&W<H*1.45&&b.area>W*H*.09&&b.area<W*H*.87&&
        b.x0>0&&b.x1<w-1&&b.y0>0&&b.y1<h-1;
    }).sort((a,b)=>a.x0-b.x0);
    if(!parts.length||parts.length>3)return;
    // Reject a busy background, where grooves and shaft edges can resemble digits.
    const area=parts.reduce((s,b)=>s+b.area,0);
    if(adaptive){
      // Metal edges at the frame boundary need not invalidate a central stamp.
      let clutter=0;
      for(let y=Math.floor(h*.15);y<h*.85;y++)
        for(let x=Math.floor(w*.25);x<w*.75;x++)clutter+=mask[y*w+x];
      if(clutter>area*1.65||area<w*h*.012)return;
    }else if(mask.reduce((s,p)=>s+p,0)>area*2.8)return;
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
  // Same channel-major layout as the offline trainer. Each convolution
  // writes directly into a zero-initialized ReLU / max-pool output.
  function network(input,params,w){
    let h=32,channels=1;
    for(const [layer,count] of [8,16,24].entries()){
      const weights=params[layer*2],bias=params[layer*2+1];
      const next=new Float32Array(count*w*h/4);
      for(let o=0;o<count;o++)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        let sum=bias[o];
        for(let i=0;i<channels;i++)for(let row=0;row<3;row++){
          const yy=y+row-1;
          if(yy<0||yy>=h)continue;
          const k=((o*channels+i)*3+row)*3,j=(i*h+yy)*w+x;
          if(x)sum+=input[j-1]*weights[k];
          sum+=input[j]*weights[k+1];
          if(x+1<w)sum+=input[j+1]*weights[k+2];
        }
        const idx=(o*h/2+(y>>1))*w/2+(x>>1);
        if(sum>next[idx])next[idx]=sum;
      }
      input=next;channels=count;w/=2;h/=2;
    }
    const scores=params[7].map((bias,i)=>{
      for(let k=0;k<input.length;k++)bias+=input[k]*params[6][i*input.length+k];
      return bias;
    });
    return scores;
  }
  function classify(input,holes){
    const {params,chars}=clubGlyphs;
    const scores=network(input,params,24);
    // Reject confident predictions with incompatible enclosed spaces.
    const peak=Math.max(...scores);
    const confidence=1/scores.reduce((s,n)=>s+Math.exp(n-peak),0);
    const ch=chars[scores.indexOf(peak)];
    if(!ch||confidence<.9)return null;
    if(holes===2&&ch!=='8'||holes>2)return null;
    if(holes!==1&&'069PD'.includes(ch))return null;
    if(holes&&'12357SLWI'.includes(ch))return null;
    return ch;
  }
  function shapeRead(clean){

    let text='';
    for(let i=0;i<clean.characters;i++){
      const c=document.createElement('canvas');c.width=80;c.height=130;
      c.getContext('2d').drawImage(clean,22+i*88,20,80,130,0,0,80,130);
      const sample=glyph(c);if(!sample)return null;
      if(typeof clubGlyphs!=='undefined'){
        const ch=classify(sample.v,sample.holes);
        if(ch){text+=ch;continue;}
        if(sample.holes!==1&&sample.holes!==2)return null;
      }
      fonts??=templates();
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
  // Search for one complete, isolated marking. Rotate the original silhouette
  // before normalizing its aspect ratio so slanted thin strokes stay intact.
  function locateStamp(prepared){
    if(typeof clubGlyphs==='undefined')return null;
    const {gray,quantile,w,h}=prepared;
    const low=quantile(.012),mid=quantile(.55);
    if(mid-low<20)return null;
    const votes=new Map();
    for(const ratio of [.32,.52,.72]){
      const mask=gray.map(v=>+(v<low+ratio*(mid-low)));
      const parts=blobs(mask,w,h).filter(b=>{
        const width=b.x1-b.x0+1,height=b.y1-b.y0+1;
        return height>h*.19&&width>h*.045&&b.area>width*height*.08&&
          b.area>h*w*.006&&b.area<width*height*.85&&width<height*2;
      });
      const isolated=parts.filter(b=>b.x0>1&&b.y0>1&&b.x1<w-2&&b.y1<h-2);
      if(isolated.length!==1)continue;
      const b=isolated[0],cx=(b.x0+b.x1)/2,cy=(b.y0+b.y1)/2;
      const size=Math.hypot(b.x1-b.x0,b.y1-b.y0);
      if(size<h*.28||size>h*1.15)continue;
      // Reject a fragment beside another character, even near the frame edge.
      if(parts.some(p=>p!==b&&p.x0<b.x1+size*.28&&p.x1>b.x0-size*.28&&
        p.y0<b.y1&&p.y1>b.y0))continue;
      const src=document.createElement('canvas');src.width=w;src.height=h;
      const s=src.getContext('2d'),data=s.createImageData(w,h);
      for(const j of b.pix)data.data[4*j+3]=255;
      s.putImageData(data,0,0);
      const tile=document.createElement('canvas');tile.width=tile.height=128;
      const g=tile.getContext('2d',{willReadFrequently:true});
      const angles=new Map();
      for(const angle of [-40,-20,0,20,40]){
        g.resetTransform();g.fillStyle='white';g.fillRect(0,0,128,128);
        g.translate(64,64);g.rotate(angle*Math.PI/180);g.scale(120/size,120/size);
        g.drawImage(src,-cx-.5,-cy-.5);
        const sample=glyph(tile);
        if(!sample)continue;
        const ch=classify(sample.v,sample.holes);
        if(ch&&/^[3-9PGASLD]$/.test(ch))angles.set(ch,(angles.get(ch)||0)+1);
      }
      const [first,second]=[...angles].sort((a,b)=>b[1]-a[1]);
      if(!first||first[1]<2||first[1]<=(second?.[1]||0))continue;
      votes.set(first[0],(votes.get(first[0])||0)+1);
    }
    if(votes.size!==1)return null;
    const [ch,count]=votes.entries().next().value;
    const club=Sim.clubFromText(ch);
    return count>=2&&club?{club,method:'Stamp'}:null;
  }
  // Locate markings by contrast, then read the shaded metal around each one.
  // The model's final output is a rejection class for unrelated details.
  function readSole(raw,contrast){
    const {gray,w,h,quantile}=contrast;
    const mid=quantile(.5), patches=[];
    for(const polarity of [-1,1]){
      const range=polarity*((polarity<0?quantile(.009):quantile(.991))-mid);
      if(range<18)continue;
      for(const fraction of [.28,.48,.68]){
        const mask=gray.map(v=>+(polarity*(v-mid)>range*fraction));
        const candidates=blobs(mask,w,h).filter(b=>{
          const W=b.x1-b.x0+1,H=b.y1-b.y0+1,d=Math.max(W,H);
          return b.x0>1&&b.y0>1&&b.x1<w-2&&b.y1<h-2&&d>h*.22&&d<h*.91&&
            W>H*.12&&H>W*.12&&b.area>W*H*.07&&b.area<W*H*.84&&b.area>w*h*.004;
        });
        if(candidates.length!==1)continue;
        const b=candidates[0],x=(b.x1+b.x0)/2,y=(b.y1+b.y0)/2;
        const size=Math.hypot(b.x1-b.x0,b.y1-b.y0);
        const prev=patches.find(p=>Math.hypot(p.x-x,p.y-y)<size*.12&&Math.abs(p.size-size)<size*.25);
        if(prev)prev.count++;
        else patches.push({x,y,size,count:1});
      }
    }
    const stable=patches.filter(p=>p.count>=2);
    if(stable.length!==1)return null;
    const {x,y,size}=stable[0];
    const predictions=[];
    // Require agreement across small changes in orientation, scale and polarity.
    for(const [scale,angle,sign] of [[1.22,0,1],[1.48,0,-1],[1.72,0,1],[1.4,-.22,1],[1.4,.22,-1]]){
      const a=Math.cos(angle)*size*scale/32,b=Math.sin(angle)*size*scale/32;
      const input=new Float32Array(1024);
      let sum=0,sq=0;
      for(let j=0;j<32;j++)for(let i=0;i<32;i++){
        const xx=Math.min(w-1,Math.max(0,Math.round(x+(i-15.5)*a-(j-15.5)*b)));
        const yy=Math.min(h-1,Math.max(0,Math.round(y+(j-15.5)*a+(i-15.5)*b)));
        const v=raw.gray[yy*w+xx];
        input[j*32+i]=v;sum+=v;sq+=v*v;
      }
      const avg=sum/1024,sd=Math.sqrt(Math.max(36,sq/1024-avg*avg));
      for(let i=0;i<input.length;i++)input[i]=Math.max(-3,Math.min(3,sign*(input[i]-avg)/sd));
      const scores=network(input,soleModel,32);
      const best=Math.max(...scores),idx=scores.indexOf(best);
      const confidence=1/scores.reduce((s,n)=>s+Math.exp(n-best),0);
      if(confidence>.95){
        if(idx===6)return null;
        predictions.push(idx);
      }
    }
    if(predictions.length<4||new Set(predictions).size!==1)return null;
    return {club:Sim.clubFromText(String(4+predictions[0])),method:'Stamp'};
  }
  async function read(c){
    // Require the same segmentation and label at multiple contrast levels.
    // A single OCR guess on chrome can be very confident and still be wrong.
    const votes=new Map();
    const cache=new Map();
    function collect(source,local,adaptive){
      const key=(source===c?0:2)+Number(local);
      if(!cache.has(key))cache.set(key,tones(source,local));
      for(const ratio of (adaptive?[.2,.35,.5,.65,.8]:[.24,.34,.44,.54])){
        const clean=ink(source,ratio,local,adaptive,cache.get(key));
        if(!clean)continue;
        const text=shapeRead(clean);
        // An isolated line is easily mistaken for a 1 on a reflective sole.
        if(!/^([3-9]|[4-6][0-9]|[35]W|4H|[4-9]I|[PGASL]W?|D)$/.test(text))continue;
        const club=Sim.clubFromText(text);
        if(club)votes.set(club,(votes.get(club)||0)+1);
      }
    }
    function result(min){
      const [first,second]=[...votes].sort((a,b)=>b[1]-a[1]);
      if(!first||first[1]<min||first[1]<3*(second?.[1]||0))return null;
      return {club:first[0],method:'Stamp'};
    }
    // Global library contrast can be low even with a clearly visible small stamp.
    const raw=tones(c,false);
    if(raw.quantile(.995)-raw.quantile(.005)<16)return null;
    cache.set(0,raw);
    collect(c,false,false);
    if(votes.size===1&&result(2))return result(2);
    collect(c,true,false);
    if(votes.size===1&&result(2))return result(2);
    collect(c,false,true);
    collect(c,true,true);
    if(result(3))return result(3);
    if(typeof soleModel!=='undefined'){
      const photo=readSole(raw,raw)||readSole(raw,cache.get(1));
      if(photo&&(!votes.size||votes.has(photo.club)))return photo;
    }
    const found=locateStamp(cache.get(0))||locateStamp(cache.get(1));
    if(found&&(!votes.size||votes.has(found.club)))return found;
    if(votes.size)return null;
    // White paint on a dark finish. Do not override conflicting dark marks.
    const inv=document.createElement('canvas');inv.width=c.width;inv.height=c.height;
    const g=inv.getContext('2d');
    g.drawImage(c,0,0);g.globalCompositeOperation='difference';
    g.fillStyle='white';g.fillRect(0,0,c.width,c.height);
    collect(inv,false,true);
    collect(inv,true,true);
    return result(3)||(!votes.size?locateStamp(cache.get(2)):null);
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
    const ui=document.createElement('details');ui.className='bag';
    ui.innerHTML=`<summary>Scan a club · optional</summary><div class="row"><button data-x="scan">Scan club</button><label><input type="checkbox" data-x="watch"> Watch saved views &amp; tape</label></div>
      <p class="muted">No saved club needed. Show the whole number anywhere inside the box. Slight tilts are fine. Keep it roughly upright, especially 6 and 9. Tilt to avoid glare. Watch mode recognizes saved views or optional tape. Keep still for three reads. Clear the camera before swinging.</p>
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
    let scanning=false,generation=0,busy=false,when=-Infinity,tries=0,vote=consensus(),lastSeen='',empty=0;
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
      ui.open=true;scanning=true;tries=0;vote=consensus();when=-Infinity;guide();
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

          if(!hit){if(++empty>=3)lastSeen='';}else empty=0;
          if(hit?.club===lastSeen)hit=null;
        }else if(!hit)hit=await read(c);
        if(token!==generation)return;
        const confirmed=vote(hit);
        if(confirmed){
          lastSeen=confirmed.club;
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
