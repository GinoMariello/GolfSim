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
    $('wifiHost').click();pairing?.remove();
    check(!practice.shots.length,'example shot is not counted');
    // Range: measured swings are saved, demos are not
    swing(76);check(practice.shots.length===1&&saves.player.shots.length===1,'measured shot saved');
    $('demo').click();finishShot();check(practice.shots.length===2&&saves.player.shots.length===1,'demo not saved');
    tapTarget(Courses.targetSpot(targetOf(150)));check(practice.target===150&&practice.mode==='target','tap a flag');
    const club=$('club').value;swing(Sim.CLUBS[club].speed);check(practice.shots.at(-1).away<20,'aimed at the flag: '+practice.shots.at(-1).away);
    // Mini games: every one plays to the end from its button, alone and with three golfers
    const hit=()=>swing(Sim.CLUBS[$('club').value].speed*(.94+.1*Math.random()),Math.random()*3-1.5),gameScores={};
    for(const count of [1,3]){
      Object.keys(Games.LIST).forEach((id,i)=>{
        tab('tabGames');practice.count=count;$('gameList').querySelectorAll('button')[i].click();
        check(practice.game?.id===id&&!$('gameBoard').hidden&&$('gameList').hidden,'game starts '+id);
        if(id==='jackpot')$('targetRow').children[2].click(),check(practice.game.target===150&&practice.target===150,'pick a flag');
        const saved=saves.player.shots.length;let n=0;
        while(!practice.game.over){check(n++<200,'stuck '+id);hit();}
        check(saves.player.shots.length-saved===practice.game.players[0].n,'only the signed-in golfer’s balls are kept');
        check(/Final score|wins|Tie/.test($('practiceMsg').textContent)&&!$('gameAgain').hidden,'ending '+id+': '+$('practiceMsg').textContent);
        if(count===1){gameScores[id]=saves.player.bests[id]||0;if(practice.game.players[0].score)check(gameScores[id]===practice.game.players[0].score&&/personal best/.test($('practiceMsg').textContent),'best '+id);}
        $('gameQuit').click();check(!$('gameList').hidden&&!practice.game,'back to the list');
      });
    }
    practice.count=1;$('gameList').querySelectorAll('button')[1].click();const was={...saves.player.bests};
    for(let i=0;i<5;i++){$('demo').click();finishShot();}
    check(practice.game.over&&JSON.stringify(was)===JSON.stringify(saves.player.bests),'demo game keeps the old best');
    tab('tabRange');check(!practice.game&&!$('practiceMode').hidden&&$('gameList').hidden,'back to practice');
    const best=gameScores;
    // Rounds resume where they stopped
    tab('tabCourse');check(part()==='full'&&Courses.COURSES['Pine Hollow'].holes.length===18,'18 holes to begin with');$('partSel').value='front';$('partSel').onchange();$('courseSel').value='The Short Loop';$('courseSel').onchange();
    const play=()=>puttable()?$('puttBtn').click():swing(Sim.CLUBS[$('club').value].speed*(.92+.1*Math.random()));
    while(!round.done)play();$('nextHole').click();swing(Sim.CLUBS[$('club').value].speed,3);
    const before=JSON.stringify([round.ball,round.lie,round.strokes,scores]);
    $('courseSel').value='Copper Mesa';$('courseSel').onchange();check(round.course==='Copper Mesa'&&!round.strokes,'other course starts fresh');
    $('courseSel').value='The Short Loop';$('courseSel').onchange();
    check(JSON.stringify([round.ball,round.lie,round.strokes,scores])===before&&round.i===1,'round resumed');
    check(typeof round.ground(1,1)==='number'&&round.shots.length===1,'terrain and shots restored');
    // The back nine is its own round and card; the front nine is still there afterward
    $('partSel').value='back';$('partSel').onchange();check(round.i===9&&/Hole 10/.test($('holeTitle').textContent)&&!scores.length,'back nine starts on 10');
    while(!round.done)play();$('nextHole').click();swing(Sim.CLUBS[$('club').value].speed,3);check(round.i===10&&scores.length===1,'hole 11');
    openCourse('The Short Loop');check(round.i===10&&scores.length===1,'back nine resumes');
    $('partSel').value='front';$('partSel').onchange();check(JSON.stringify([round.ball,round.lie,round.strokes,scores])===before,'front nine kept');
    // A second golfer has separate saves and settings, and gets a clean slate
    $('kHand').value='left';$('kHand').oninput();
    signIn('Kim');document.querySelector('.tutorial [data-x=skip]').click();
    check($('kHand').value==='right'&&!practice.shots.length&&!round.strokes&&golfers[0].name==='Kim','second player');
    signIn('pat');check(part()==='front','their choice of nine');check($('kHand').value==='left'&&saves.names.length===2,'first player back');
    $('courseSel').value='The Short Loop';$('courseSel').onchange();
    check(round.i===1&&round.strokes>0,'their round is still there');
    // Finish the round: it lands in the record, and nothing is left in progress
    for(;;){while(!round.done)play();if(round.i===8)break;$('nextHole').click();}
    check(saves.player.rounds.length===1&&saves.player.rounds[0].scores.length===9&&/Round saved/.test($('holeMsg').textContent)&&saves.player.rounds[0].part==='front','round saved');
    check(!saves.player.progress['The Short Loop'],'nothing in progress');
    // A round with demo swings is not
    $('nextHole').click();$('demo').click();finishShot();
    for(;;){while(!round.done)play();if(round.i===8)break;$('nextHole').click();}
    check(saves.player.rounds.length===1&&/demo swings/.test($('holeMsg').textContent),'demo round not saved');
    // Damaged progress never blocks play
    for(const bad of [{},{i:2},{i:0,golfers:[{name:'x',scores:[],state:{ball:[0],lie:'tee'}}]},7]){saves.saveProgress('Pine Hollow',bad);openCourse('Pine Hollow');check(round.course==='Pine Hollow'&&round.i===0&&!round.strokes,'bad progress');}
    // A full 18, all the way in
    openCourse('The Short Loop');$('partSel').value='full';$('partSel').onchange();
    for(;;){while(!round.done)play();if(round.i===17)break;$('nextHole').click();}
    {const r=saves.player.rounds.at(-1);check(r.part==='full'&&r.scores.length===18&&r.par===54,'18 holes saved');}
    $('nextHole').click();check(round.i===0&&!scores.length,'new 18');
    showSaves();const text=document.querySelector('dialog.sheet').innerText;
    check(/The Short Loop · Front 9/.test(text)&&/The Short Loop · 18 holes/.test(text)&&/Game bests/.test(text)&&/Kim/.test(text),'saves page');
    document.querySelector('dialog.sheet button').click();
    return {ok:true,challenge:best,rounds:saves.player.rounds,clubs:Saves.distances(saves.player.shots).length,bytes:localStorage.getItem(KEY).length};
  }finally{if(prior===null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,prior);}
})()
