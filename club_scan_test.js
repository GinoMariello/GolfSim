// Evaluate in a fresh browser test profile, with the app loaded.
(async()=>{
 const assert=(x,msg)=>{if(!x)throw Error(msg);};
 const canvas=document.createElement('canvas');canvas.width=640;canvas.height=480;canvas.videoWidth=640;canvas.videoHeight=480;
 const ctx=canvas.getContext('2d');
 const box=document.createElement('div'),layer=document.createElement('canvas'),panel=document.createElement('div');
 box.append(layer);document.body.append(panel,box);
 const hits=[],key='golfsim-clubs-v1',prior=localStorage.getItem(key);
 localStorage.removeItem(key);
 try{
   const emit=(club,method)=>hits.push({club,method});
   const scan=ClubScan.mount(panel,canvas,layer,emit,()=>true);
   const el=k=>panel.querySelector('[data-x="'+k+'"]');
   const paint=color=>{ctx.fillStyle='#444';ctx.fillRect(0,0,640,480);ctx.fillStyle=color;ctx.fillRect(265,185,110,110);};
   const colors=['#db2222','#fa8524','#eede20','#11d9dd','#2450dd','#8d24db'];
   let t=0;
   const tick=async()=>{await scan.frame(t+=500);};
   for(let i=0;i<colors.length;i++){
     el('club').selectedIndex=i;el('tape').selectedIndex=i+1;el('assign').click();
     paint(colors[i]);scan.scan();await tick();await tick();
     assert(hits.length===i,'early switch');await tick();
     assert(hits.length===i+1&&hits[i].club===el('club').value&&hits[i].method==='Tape','tag '+i);
   }
   el('club').selectedIndex=8;el('tape').selectedIndex=1;el('assign').click();
   assert(el('status').textContent.includes('assigned'),'duplicate color');
   el('watch').checked=true;
   for(let i=0;i<6;i++){paint(colors[i%2]);await tick();}
   paint('#ff0088');for(let i=0;i<4;i++)await tick();
   assert(hits.length===6,'conflict or speed tape incorrectly accepted');
   paint(colors[2]);for(let i=0;i<6;i++)await tick();
   assert(hits.length===7,'hands-free tag hold');
   el('watch').checked=false;
   paint('#ccc');ctx.fillStyle='black';ctx.font='bold 80px Arial';ctx.fillText('A7',270,260);
   el('save').click();
   const ref=JSON.parse(localStorage.getItem(key))[el('club').value].samples[0];
   assert(ref.length===768,'reference storage');
   const reload=document.createElement('div');
   const next=ClubScan.mount(reload,canvas,layer,emit,()=>true);
   next.scan();for(let j=0;j<3;j++)await next.frame(t+=500);
   assert(hits.length===8&&hits.at(-1).method==='Library','saved view');
   paint('#444');el('watch').checked=true;
   for(let i=0;i<4;i++)await tick();
   paint('#ccc');ctx.fillStyle='black';ctx.font='bold 80px Arial';ctx.fillText('A7',270,260);
   for(let i=0;i<6;i++)await tick();
   assert(hits.length===9&&hits.at(-1).method==='Library','hands-free saved view');
   el('remove').click();assert(!JSON.parse(localStorage.getItem(key))[el('club').value],'delete');
   return {passed:true,hits};
 }finally{if(prior==null)localStorage.removeItem(key);else localStorage.setItem(key,prior);panel.remove();box.remove();}
})()
