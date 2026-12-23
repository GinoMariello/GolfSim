// Browser (fresh tab, app loaded, evaluate this file): undo puts back the ball, strokes, turn, club, saved distance and remembered speed; pop-up cues.
(()=>{
  const check=(ok,why)=>{if(!ok)throw Error(why);};
  if(!$('host').hidden===false)startHost();
  document.querySelector('dialog')?.close();
  const swing=(demo,speedMph)=>{onReading({type:'cam',overhead:true,confidence:'High',demo,speedMph,mark:{path:0,along:0,lat:0}});if(pending)finishShot();};
  const state=()=>JSON.stringify([activePlayer,handoff,round.i,golfers.map(g=>[g.scores,g.demo||false,g.state.ball,g.state.lie,g.state.strokes,g.state.done,g.state.shots.length]),$('club').value,Math.round(aim*100)]);
  // range: the saved distance and the remembered speed go too
  $('hostCam').checked=false;setMode('range');setPractice('free');setClub('7 Iron');
  const saved=saves.player.shots.length,balls=practice.shots.length;delete lastSpeed[speedKey('7 Iron')];
  swing(false,70);check(saves.player.shots.length===saved+1&&practice.shots.length===balls+1&&canUndo(),'range shot counted');
  swing(false,50);undoShot();
  check(saves.player.shots.length===saved+1&&practice.shots.length===balls+1,'range shot removed');check(lastSpeed[speedKey('7 Iron')]===70,'misread speed forgotten');
  check(!canUndo()&&$('undoBtn').hidden,'only one step back');
  // a game gives the ball back
  startGame('longest');const before=JSON.stringify(practice.game);swing(true,90);check(JSON.stringify(practice.game)!==before,'game moved on');
  undoShot();check(JSON.stringify(practice.game)===before,'game restored');setPractice('free');
  // two golfers: turn, strokes and club come back, also after the turn has passed on
  setMode('course');golfers=['A','B'].map(name=>({name,scores:[]}));$('courseSel').value='The Short Loop';newRound();
  let was=state();swing(true,70);check(state()!==was&&handoff===1,'stroke taken');undoShot();check(state()===was,'undo during the flight\n'+was+'\n'+state());
  swing(true,70);advanceTurn();check(activePlayer===1,'next golfer');undoShot();check(state()===was,'undo after the turn passed');
  // a putt, and a hole that was finished by it
  Object.assign(round,{ball:[round.h.pin[0],round.h.pin[1]-1],lie:'green'});golfers[1].state.done=true;golfers[1].scores=[3];activate(0);
  was=state();keepUndo();afterStroke(Courses.putt(round,null,null,()=>.5));check(round.done&&golfers[0].scores.length===1,'holed');undoShot();check(state()===was,'undo a finished hole');
  // the next hole closes the door
  swing(true,60);startHole(1);check(!canUndo(),'no undo across holes');
  // cues
  matCue('Ready. Ball set, swing when you like.');check($('cue').textContent.startsWith('Ball set')&&!$('cue').hidden,'ball set shown');
  cue('120 yd carry',6000);matCue('Watching');check($('cue').textContent==='120 yd carry','distance stays up');cue(readyCue);check($('cue').hidden,'then clears');
  return 'Undo and cues OK';
})()
