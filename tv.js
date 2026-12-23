// The TV screen: a second copy of this page that shows only the 3D shot and big numbers.
// The game sends it small updates (never video) and the TV page draws the shot itself, so nothing slows the camera down.
// It can be opened three ways: Chrome's Cast picker, a TV's own web browser with the room code, or on the playing device for screen mirroring.
const TV = (() => {
  const screens = new Set();                    // one send(text) per TV
  const WEATHER = ['kWindMph', 'kWindDir', 'kTempF', 'kAltFt', 'kSpeedPct'], NUMBERS = { vCarry: 'Carry', vTotal: 'Total', vClub: 'Club speed', vBall: 'Ball speed', vOff: 'Offline' };
  let shotId = 0, sent = '', timer, matStatus = '';

  // ---- the playing device ----
  function snapshot() {
    const course = mode === 'course' && !!round, st = course ? round : practice.st, near = v => Math.round(v * 100) / 100;
    return JSON.stringify({ shotId, pace, cue: carryCue, buttons: Remote.buttons(), mode: course ? 'course' : 'range', i: course ? round.i : 0, course: st.course,
      ball: st.ball, lie: st.lie, strokes: st.strokes, done: st.done, aim: near(aim), target: practice.target, club: $('club').value,
      shots: st.shots.slice(-1).map(s => ({ from: s.from, rest: s.rest, pts: s.pts.map(p => p.map(near)) })),
      weather: WEATHER.map(k => $(k).value), numbers: Object.keys(NUMBERS).map(k => $(k).textContent),
      title: course ? $('holeTitle').textContent + ' · ' + $('holeMeta').textContent : 'Driving range',
      text: $(course ? 'holeMsg' : 'practiceMsg').textContent.replace(' Tap a flag to aim at it.', ''),
      status: $('hostCam').checked ? $('hostCamStatus').textContent : [...devices.values()].includes('camera') ? matStatus : '' });
  }
  function update() {
    if (!screens.size) return;
    const s = snapshot(); if (s === sent) return;
    sent = s; for (const send of screens) send(s);
  }
  function add(send) { screens.add(send); timer ||= setInterval(update, 300); send(snapshot()); }
  const fired = () => { shotId++; update(); };

  // ---- the TV ----
  let last = 0, seen = null, flying = false, waiting = null;
  const finite = (p, n) => Array.isArray(p) && p.length >= n && p.every(Number.isFinite);
  function good(d) {
    return d && Number.isInteger(d.shotId) && ['course', 'range'].includes(d.mode) && Array.isArray(d.shots) && Array.isArray(d.numbers) && Array.isArray(d.weather)
      && finite(d.ball, 2) && Object.hasOwn(Courses.LIE_SPEED, d.lie) && Number.isFinite(d.aim) && Object.hasOwn(Sim.CLUBS, d.club) && Object.hasOwn(PACE, d.pace)
      && (d.mode === 'range' || Object.hasOwn(Courses.COURSES, d.course) && Number.isInteger(d.i) && d.i >= 0 && d.i < 18)
      && d.shots.every(s => s && finite(s.from, 2) && finite(s.rest, 2) && Array.isArray(s.pts) && s.pts.length > 1 && s.pts.every(p => finite(p, 3)));
  }
  function words(d) {
    $('tvTitle').textContent = String(d.title).slice(0, 80); $('tvText').textContent = String(d.text).slice(0, 160);
    matCue(String(d.status || '')); $('tvStatus').textContent = readyCue ? '' : String(d.status || '').slice(0, 160); $('tvClub').textContent = d.club;
    Object.keys(NUMBERS).forEach((k, i) => { $('tvStats').children[i].lastChild.textContent = String(d.numbers[i]).slice(0, 12); });
  }
  function receive(text) {
    last = Date.now(); $('tvLink').hidden = true;
    let d; try { d = JSON.parse(text); } catch { return; }
    if (!good(d)) return;
    if (flying) { waiting = d; return; }                       // let the ball land before moving on
    show(d);
  }
  function show(d) {
    const fresh = seen !== null && d.shotId !== seen && d.shots.length > 0; seen = d.shotId;
    WEATHER.forEach((k, i) => { $(k).value = d.weather[i]; });
    $('club').value = d.club; aim = d.aim; mode = d.mode; pace = d.pace; carryCue = String(d.cue || '').slice(0, 60);
    let st = practice.st;
    if (mode === 'course') {
      if (!round || round.course !== d.course || round.i !== d.i) { round = Courses.start(d.course, d.i); round.ground = groundOf(d.course, round.h); round.i = d.i; }
      st = round;
    } else practice.target = targetOf(d.target) ? d.target : null;
    Object.assign(st, { ball: d.ball, lie: d.lie, strokes: d.strokes, done: !!d.done, shots: d.shots });
    words(d);
    if (!fresh) return drawRange();
    flying = true;
    animate(0, () => { flying = false; const next = waiting; waiting = null; if (next) show(next); });
  }
  const layout = () => {
    document.body.classList.add('tv');
    $('tvStats').replaceChildren(...Object.values(NUMBERS).map(name => make('div', {}, make('span', { textContent: name }), make('b', { textContent: '–' }))));
  };
  // Turn this whole page into a TV screen.
  function start(code) {
    if (code && !join(code, 'tv', $('tvLink'), (send, conn) => conn.on('data', m => { if (m.type === 'tv') receive(m.s); }))) return;
    removeEventListener('click', Sound.wake);                  // the playing device makes the sound
    $('setup').hidden = true; $('host').hidden = false; $('tvExit').hidden = true; layout();
    for (const c of Object.keys(Sim.CLUBS)) $('club').add(new Option(c, c));
    navigator.presentation?.receiver?.connectionList.then(list => {
      const listen = c => { c.onmessage = e => receive(e.data); };
      list.connections.forEach(listen); list.onconnectionavailable = e => listen(e.connection);
    });
    setInterval(() => { if (Date.now() - last > 20000 && seen !== null && code && !navigator.presentation?.receiver) $('tvLink').hidden = $('tvLink').textContent.startsWith('Linked'); }, 2000);
    const open3d = () => { try { View3D.init($('range3d'), () => drawRange()); use3d = view3dReady = true; } catch (e) { console.warn('3D unavailable, showing the map', e); } drawRange(); };
    if (window.THREE) open3d(); else addEventListener('three-ready', open3d, { once: true });
    addEventListener('resize', () => { if (!flying) drawRange(); });
    const awake = () => navigator.wakeLock?.request('screen').catch(() => {}); awake();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) awake(); });
  }

  // ---- "Show on TV" ----
  const address = () => location.origin + location.pathname, room = () => /^[A-Z]{4}$/.test($('code').textContent) ? $('code').textContent : '';
  async function cast(say) {
    const url = address() + '?v=' + Date.now().toString(36) + '&graphics=' + graphics + '&tv=' + room();
    try {
      const conn = await new PresentationRequest([url]).start();
      const send = s => { if (conn.state === 'connected') conn.send(s); };
      conn.onconnect = () => add(send); if (conn.state === 'connected') add(send);
      conn.onclose = conn.onterminate = () => screens.delete(send);
      say('Sent to the TV. The 3D view takes a few seconds to appear.');
      return true;
    } catch (e) {
      say(e.name === 'NotAllowedError' || e.name === 'AbortError' ? 'Nothing was sent. Tap Cast and pick your TV to try again.'
        : 'No TV was found. Check that it is on and on the same Wi-Fi, or use one of the other ways below.');
    }
  }
  const mirror = words2 => words2 && words(JSON.parse(words2));
  function clean(on) {                                          // this device's own screen, for mirroring
    if (on) { layout(); $('tvExit').hidden = false; if (!use3d && window.THREE) $('viewToggle').click(); add(mirror); }
    else { document.body.classList.remove('tv'); screens.delete(mirror); }
    drawRange();
  }
  function dialog() {
    const d = make('dialog', { className: 'sheet' }); d.setAttribute('aria-labelledby', 'tvDialog'); d.onclose = () => d.remove();
    const say = make('p', { className: 'status' }); say.setAttribute('role', 'status');
    d.append(make('div', { className: 'head' }, make('h2', { id: 'tvDialog', textContent: 'Show the shot on a TV' }), make('button', { textContent: 'Close', onclick: () => d.close() })),
      make('p', { textContent: 'The TV shows only the 3D view and the shot numbers. The controls stay here.' }));
    if (window.PresentationRequest) d.append(make('button', { className: 'primary', textContent: 'Cast to a TV', onclick: async () => { say.textContent = 'Choose your TV…'; if (await cast(t => { say.textContent = t; })) setTimeout(() => d.close(), 2500); } }),
      make('p', { className: 'muted', textContent: 'For Chromecast, Google TV and TVs with Google Cast built in.' }));
    d.append(say, make('h3', { textContent: window.PresentationRequest ? 'Apple TV or AirPlay' : 'Send it to the TV' }),
      make('p', { textContent: 'Open Control Center, tap Screen Mirroring and pick your TV. Then open the TV view and, on a phone, turn it sideways.' }),
      make('button', { className: window.PresentationRequest ? '' : 'primary', textContent: 'Open TV view', onclick: () => { d.close(); clean(true); } }),
      make('details', {}, make('summary', { textContent: 'Other ways' }),
        make('p', {}, 'If the TV has a web browser, open ', make('b', { textContent: address().replace(/^https?:\/\/|index\.html$/g, '') }), ' on it. Under ', make('b', { textContent: 'More options' }), ' choose ', make('b', { textContent: 'This is the TV' }), ' and enter ', make('b', { className: 'code', textContent: room() || 'the range code (not ready yet)' }))));
    document.body.append(d); d.showModal();
  }

  $('tvBtn').onclick = dialog; $('tvExit').onclick = () => clean(false);
  $('startTV').onclick = () => { $('tvCard').hidden = false; $('tvCard').scrollIntoView({ block: 'nearest' }); $('codeTV').focus(); };
  $('joinTV').onclick = () => {
    const code = $('codeTV').value; if (code.trim().length !== 4) { $('setupStatus').textContent = 'Enter the 4-letter code shown on the phone or computer.'; return; }
    // TVs are slow at 3D: start light unless someone chose a setting on this TV.
    try { if (!localStorage.getItem('mr-graphicsTV')) { localStorage.setItem('mr-graphicsTV', '1'); setGraphics('low'); } } catch { setGraphics('low'); }
    document.documentElement.requestFullscreen?.().catch(() => {});
    start(code);
  };
  const q = new URLSearchParams(location.search);
  if (q.has('tv')) {
    const g = q.get('graphics'); if (Object.hasOwn(GRAPHICS, g)) { graphics = g; View3D.setQuality(g); }
    start(/^[A-Z]{4}$/.test(q.get('tv')) ? q.get('tv') : '');
  }
  return { fired, add, remove: s => screens.delete(s), set matStatus(t) { matStatus = String(t || ''); matCue(matStatus); } };
})();
