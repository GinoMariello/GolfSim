// Node: does the sensitivity setting change what counts as a strike?
// Browser (fresh tab, app loaded, evaluate this file): sensor fallback, shot delay, toe/heel, slider sent to phones.
(()=>{
  const check=(ok,why)=>{if(!ok)throw Error(why);};
  if(typeof document==='undefined'){
    const StrikeDet=require('./strikedet.js'),W=160,H=120;
    const frame=tint=>{
      const px=new Uint8ClampedArray(W*H*4).fill(255);
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const mark=tint&&Math.abs(x-80)<18&&Math.abs(y-60)<7,i=4*(y*W+x);
        px[i]=100+(mark?tint:0);px[i+1]=100;px[i+2]=100-(mark?tint:0);
      }
      return px;
    };
    const strikes=(thr,tint)=>{
      const d=StrikeDet({W,H,ball:{x:80,y:60},roi:35,thr});d.setBase(frame(0));
      let hit=false;
      for(let t=0;t<3000;t+=33)hit=d.push(frame(t<300?0:tint),t)?.type==='strike'||hit;
      return hit;
    };
    const table=[undefined,20,60,150].map(thr=>[thr,strikes(thr,8),strikes(thr,18)].join());
    check(table.join(' ')===',false,true 20,true,true 60,false,true 150,false,false','sensitivity '+table.join(' '));
    // Velvet that only shifts from light to dark green, in bright, average and dim rooms.
    for(const light of [1,.7,.45])for(const drop of [0,.1,.3]){
      const velvet=on=>{const f=frame(0);for(let i=0;i<W*H;i++){
        const mark=on&&Math.abs(i%W-80)<18&&Math.abs((i/W|0)-60)<7,k=light*(mark?1-drop:1);
        f[i*4]=112*k;f[i*4+1]=165*k;f[i*4+2]=92*k;}return f;};
      const d=StrikeDet({W,H,ball:{x:80,y:60},roi:35});d.setBase(velvet(false));
      let hit=false;for(let t=0;t<3000;t+=33)hit=d.push(velvet(t>=300),t)?.type==='strike'||hit;
      check(hit===(drop===.3),'green velvet light '+light+' drop '+drop);
    }
    // A mark ahead of the ball that runs to the end of the mat, with no club seen between frames.
    // A white ball, a grey club or a black shoe left in the same place must not count.
    for(const [name,color,want] of [['mark',[8,143,9],true],['ball',[244,244,240],false],['club',[150,150,155],false],['shoe',[25,25,27],false]]){
      const pad=on=>{const f=frame(0);for(let i=0;i<W*H;i++){const c=on&&i%W>100&&i%W<128&&Math.abs((i/W|0)-60)<7?color:[103,195,110];f.set(c,i*4);}return f;};
      const d=StrikeDet({W,H,ball:{x:80,y:60},roi:35,long:53});d.setBase(pad(false));
      let hit=false;for(let t=0;t<3000;t+=33)hit=d.push(pad(t>=300),t)?.type==='strike'||hit;
      check(hit===want,'end of mat '+name);
    }
    console.log('Strike sensitivity OK');
    return;
  }
  $('hostCam').checked=false;startHost();$('hostCam').checked=true;   // counts as one camera without opening it
  const mark=lat=>({path:0,faceRel:0,along:0,lat});
  const cam=(extra,lat=0)=>onReading({type:'cam',overhead:true,confidence:'High',speedMph:76,mark:mark(lat),...extra});
  const low={confidence:'Low',speedMph:undefined}, source=()=>$('shotSource').textContent;
  const hand=$('kHand').value;
  try{
    cam();check(!pending&&shot.clubSpeed===76,'one camera should score at once');
    $('kHand').value='right';cam({},.7);check($('vStrike').textContent==='Heel','right-handed heel');
    cam({},-.7);check($('vStrike').textContent==='Toe','right-handed toe');
    $('kHand').value='left';cam({},.7);check($('vStrike').textContent==='Toe','left-handed toe');
    shot=null;cam(low);check(!pending&&!shot,'no speed and no sensor must not count');
    cam({...low,estimate:true});check(!pending&&shot?.clubSpeed===76&&/usual|last/.test(source()),'a hit too blurred to time still counts');
    cam({speedMph:31});shot=null;cam({...low,estimate:true});check(shot?.clubSpeed===31&&/last/.test(source()),'and goes like the last one measured');shot=null;
    cam({speedMph:128});check(shot?.clubSpeed===31,'an impossible speed is refused');delete lastSpeed[speedKey($('club').value)];shot=null;
    devices.set('test','sensor');
    const peak=800,mph=peak/100*knob('kSensorK');
    cam(low);check(pending&&!shot,'wait for the sensor');
    onReading({type:'swing',peak});check(!pending&&shot?.clubSpeed===mph,'mark then sensor');
    shot=null;onReading({type:'swing',peak});cam(low);check(!pending&&shot?.clubSpeed===mph,'sensor then mark');
    shot=null;onReading({type:'swing',peak});cam({...low,conflict:true});
    check(!pending&&!shot&&source().includes('disagree'),'conflicting mark must not count');
    onReading({type:'cam',mark:mark(0)});check(pending,'standard camera keeps its wait');discardPending();
    const sent=[],link={open:true,send:m=>sent.push(m)};
    links.add(link);$('kThr').oninput();links.delete(link);
    check(sent.some(m=>m.type==='thr'&&m.value===knob('kThr')),'slider sent to phone');
    return 'Shot handling OK';
  }finally{devices.delete('test');$('kHand').value=hand;discardPending();}
})()
