// Run in the browser on a fresh test tab (evaluate this file): sign-in, range games, saved rounds, switching, tutorial.
(async()=>{
  const check=(ok,why)=>{if(!ok)throw Error(why);};
  const KEY='golfsim-players-v1',prior=localStorage.getItem(KEY);
  const swing=(mph,path=0)=>{onReading({type:'cam',overhead:true,confidence:'High',speedMph:mph,mark:{along:0,lat:0,path,faceRel:0}});finishShot();};
  const tab=id=>$(id).click();
  try{
    localStorage.removeItem(KEY);
    playerChanged();
    // First visit: name → tutorial → range
    const form=$('who').querySelector('form');
    form.querySelector('input').value='Pat';form.requestSubmit();
    check(saves.player.name==='Pat','sign in');
    const tut=document.querySelector('.tutorial');check(tut?.open,'tutorial opens for a new player');
    const next=()=>tut.querySelector('[data-x=next]').click();
    next();next();
    for(let i=0;i<5;i++)tut.querySelector('[data-dot]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
    check(!tut.querySelector('[data-dot]')&&/That’s it/.test(tut.textContent),'corner practice');
    next();next();next();check(tut.querySelector('[data-x=next]').textContent==='Done','last step');next();
    await new Promise(r=>setTimeout(r,50));check(saves.player.taught&&!document.querySelector('.tutorial'),'tutorial done');
    $('wifiHost').click();
    check(!practice.shots.length,'example shot is not counted');
    // Range: measured swings are saved, demos are not
    swing(76);check(practice.shots.length===1&&saves.player.shots.length===1,'measured shot saved');
    $('demo').click();finishShot();check(practice.shots.length===2&&saves.player.shots.length===1,'demo not saved');
    tapTarget(Courses.targetSpot(targetOf(150)));check(practice.target===150&&practice.mode==='target','tap a flag');
    const club=$('club').value;swing(Sim.CLUBS[club].speed);check(practice.shots.at(-1).away<20,'aimed at the flag: '+practice.shots.at(-1).away);
    setPractice('challenge');
    for(let i=0;i<10;i++){check(practice.game?.n===i,'challenge shot '+i);swing(Sim.CLUBS[$('club').value].speed);}
    check(!practice.game&&saves.player.challenge>0&&/New best/.test($('practiceMsg').textContent),'challenge: '+$('practiceMsg').textContent);
    const best=saves.player.challenge;
    // Rounds resume where they stopped
    tab('tabCourse');$('courseSel').value='The Short Loop';$('courseSel').onchange();
    const play=()=>puttable()?$('puttBtn').click():swing(Sim.CLUBS[$('club').value].speed*(.92+.1*Math.random()));
    while(!round.done)play();$('nextHole').click();play();
    const before=JSON.stringify([round.ball,round.lie,round.strokes,scores]);
    $('courseSel').value='Copper Mesa';$('courseSel').onchange();check(round.course==='Copper Mesa'&&!round.strokes,'other course starts fresh');
    $('courseSel').value='The Short Loop';$('courseSel').onchange();
    check(JSON.stringify([round.ball,round.lie,round.strokes,scores])===before&&round.i===1,'round resumed');
    check(typeof round.ground(1,1)==='number'&&round.shots.length===1,'terrain and shots restored');
    // A second golfer has separate saves and settings, and gets a clean slate
    $('kHand').value='left';$('kHand').oninput();
    signIn('Kim');document.querySelector('.tutorial [data-x=skip]').click();
    check($('kHand').value==='right'&&!practice.shots.length&&!round.strokes&&golfers[0].name==='Kim','second player');
    signIn('pat');check($('kHand').value==='left'&&saves.names.length===2,'first player back');
    $('courseSel').value='The Short Loop';$('courseSel').onchange();
    check(round.i===1&&round.strokes>0,'their round is still there');
    // Finish the round: it lands in the record, and nothing is left in progress
    for(;;){while(!round.done)play();if(round.i===8)break;$('nextHole').click();}
    check(saves.player.rounds.length===1&&saves.player.rounds[0].scores.length===9&&/Round saved/.test($('holeMsg').textContent),'round saved');
    check(!saves.player.progress['The Short Loop'],'nothing in progress');
    // A round with demo swings is not
    $('nextHole').click();$('demo').click();finishShot();
    for(;;){while(!round.done)play();if(round.i===8)break;$('nextHole').click();}
    check(saves.player.rounds.length===1&&/demo swings/.test($('holeMsg').textContent),'demo round not saved');
    // Damaged progress never blocks play
    for(const bad of [{},{i:2},{i:0,golfers:[{name:'x',scores:[],state:{ball:[0],lie:'tee'}}]},7]){saves.saveProgress('Pine Hollow',bad);openCourse('Pine Hollow');check(round.course==='Pine Hollow'&&round.i===0&&!round.strokes,'bad progress');}
    showSaves();const text=document.querySelector('dialog.sheet').innerText;
    check(/The Short Loop/.test(text)&&/Best 10-shot challenge: \d+/.test(text)&&/Kim/.test(text),'saves page');
    document.querySelector('dialog.sheet button').click();
    return {ok:true,challenge:best,rounds:saves.player.rounds,clubs:Saves.distances(saves.player.shots).length,bytes:localStorage.getItem(KEY).length};
  }finally{if(prior===null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,prior);}
})()
