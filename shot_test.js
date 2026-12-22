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
