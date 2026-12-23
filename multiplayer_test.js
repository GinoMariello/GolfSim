// Run in GolfSim's browser context on a fresh test tab. Use normal camera
// messages, game physics and scorecard controls. Skip only animation waits.
(()=>{
  const check=(ok,why)=>{if(!ok)throw Error(why);};
  $('wifiHost').click();pairing?.remove();$('tabCourse').click();
  const original=Math.random;
  let seed=91;
  Math.random=()=> (seed=seed*16807%2147483647)/2147483647;
  const results=[];
  try{
    for(const count of [2,3,4]){
      $('courseSel').selectedIndex=count-2;$('partSel').value={2:'front',3:'back',4:'full'}[count];$('partSel').onchange();
      $('playerCount').value=count;$('playerCount').onchange();
      const names=[...$('roster').children];
      names.forEach((e,i)=>e.value=['Alex','Sam','Alex','Jo'][i]);
      $('startMatch').click();
      check(new Set(golfers.map(g=>g.name)).size===count,'names');
      const totals=golfers.map(()=>0);
      const course=round.course;
      const [first,holes]=Courses.PARTS[part()];
      for(let i=0;i<holes;i++){
        check(round.i===first+i && activePlayer===0,'tee order');
        onReading({type:'cam',overhead:true,confidence:'Low',mark:{path:0}});
        check(!pending && activePlayer===0 && !round.strokes,'rejected shot');
        let turns=0;
        while(!golfers.every(g=>g.state.done)){
          const player=activePlayer,before=golfers.map(g=>g.state.shots.length);
          check(!round.done && turns++<count*12,'invalid turn');
          if(puttable())$('puttBtn').click();
          else{
            const speed=Sim.CLUBS[$('club').value].speed*(.88+.17*Math.random());
            onReading({type:'cam',overhead:true,confidence:'High',speedMph:speed,mark:{along:0,lat:0,path:Math.random()*6-3,faceRel:0}});
            finishShot();
          }
          golfers.forEach((g,j)=>check(g.state.shots.length===before[j]+Number(player===j),'stroke attribution'));
          const order=Array.from({length:count},(_,k)=>(player+k+1)%count);
          const expected=order.find(j=>!golfers[j].state.done);
          if(handoff!==null){
            onReading({type:'cam',overhead:true,speedMph:65,mark:{path:0}});
            check(!pending,'duplicate during handoff');
            $('nextHole').click();
          }
          if(expected!=null)check(activePlayer===expected,'turn order');
        }
        golfers.forEach((g,j)=>{
          const strokes=g.state.shots.reduce((n,shot)=>n+1+shot.penalty,0);
          totals[j]+=strokes;
          check(g.scores[i]===strokes,'hole total');
          const nine=i<9?0:9,sum=g.scores.slice(nine).reduce((a,b)=>a+b,0),at=(nine?count+2:0)+j+2;
          check(+$('scorecard').rows[at].cells[10].textContent===sum,'card total');
          if(holes===18)check($('scorecard').querySelector('.total').textContent.includes(`${g.name} ${totals[j]} (`),'18-hole total');
        });
        if(i<holes-1)$('nextHole').click();
      }
      const winners=golfers.filter((g,j)=>totals[j]===Math.min(...totals));
      check(winners.every(g=>$('standings').textContent.includes(g.name)),'winner');
      results.push({course,count,totals,result:$('standings').textContent});
      $('nextHole').click();check(golfers.every(g=>!g.scores.length&&!g.state.strokes),'restart');
    }
    onReading({type:'cam',mark:{path:0}});
    $('tabRange').click();$('tabCourse').click();
    check(!pending&&!round.strokes,'pending input on tab switch');
    return results;
  }finally{Math.random=original;}
})()
