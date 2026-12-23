// "How to play": six short steps, with the three setup taps to try out. Tutorial.show(onClose)
const Tutorial = (() => {
  const mat = '<rect x="130" y="66" width="260" height="124" rx="6" fill="#2f6b3d" stroke="#5f9c6c" stroke-width="2"/>';
  const dots = [[130, 128], [390, 128], [260, 128]];
  const label = (x, y, t, a = 'middle', fill = '#9db3a3') => `<text x="${x}" y="${y}" text-anchor="${a}" fill="${fill}">${t}</text>`;
  const arrow = (x, y, w, c = '#ff4b3a') => `<path d="M${x} ${y}h${w}m-9-7 9 7-9 7" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`;
  const STEPS = [
    { title: 'Real swings, simulated golf', text: 'Your phone watches the club cross the mat, works out the shot, and flies it down the range or a golf course. Use a foam or plastic ball indoors.',
      art: `<path d="M0 196h520v44H0z" fill="#2f6b3d"/><path d="M58 196C150 30 300 6 446 192" fill="none" stroke="#ff4b3a" stroke-width="4" stroke-linecap="round"/><path d="M446 196v-62l36 13-36 13" fill="#ffd84a" stroke="#eef3ea" stroke-width="2"/><circle cx="58" cy="194" r="6" fill="#fff"/>` },
    { title: 'Set up the mat and phone', text: 'Point the mat’s long side at the target. Fix the phone above it, back camera looking straight down, high enough to show the whole mat and about 8 feet along the swing. Make sure it can’t fall, and check with a slow swing that the club stays well clear.',
      art: `<path d="M40 206h440" stroke="#5f9c6c" stroke-width="2"/><rect x="196" y="196" width="128" height="10" rx="3" fill="#2f6b3d"/><circle cx="260" cy="190" r="6" fill="#fff"/><path d="M250 40 92 204H428L270 40Z" fill="#eef3ea" opacity=".08"/><path d="M250 40 92 204M270 40 428 204" stroke="#9db3a3" stroke-width="2" stroke-dasharray="5 6"/><rect x="230" y="26" width="60" height="11" rx="4" fill="#eef3ea"/><path d="M290 31h150v175" fill="none" stroke="#9db3a3" stroke-width="4" stroke-linejoin="round"/>${label(218, 36, 'Phone looks straight down', 'end')}${arrow(334, 190, 62)}${label(365, 178, 'Target')}${label(150, 228, 'About 8 feet in view', 'start')}` },
    { title: 'Three taps to line it up', text: 'With no ball on the mat, tap the middle of the back edge, the middle of the front edge, then the spot where the ball goes. Try it here: tap the yellow dot.', corners: true },
    { title: 'Swing when it says Ball set', text: 'Pick your club, put a ball on its spot and step back. When you see “Ready. Ball set”, swing. The app sees the ball leave, reads the club’s speed, and takes direction from the mark on the mat.',
      art: `${mat}<path d="M204 134 324 122" stroke="#174a22" stroke-width="15" stroke-linecap="round"/><path d="M36 60C96 150 190 164 300 122" fill="none" stroke="#9db3a3" stroke-width="2" stroke-dasharray="6 6"/>${arrow(332, 121, 92)}${label(260, 216, 'Mark shows direction')}` },
    { title: 'Brush the mat clean', text: 'Wipe the mark away, then set the next ball and wait for “Ball set” again. Speed not read? Add light above the mat. Hit missed? Brush the mat and tap Reset mat. If the phone moves, tap Restart calibration and do the three taps again.',
      art: `${mat}<path d="M150 150c28-36 50 26 78-8s50 26 78-8 44 14 60-6" fill="none" stroke="#7fc08d" stroke-width="13" stroke-linecap="round" opacity=".75"/><g transform="rotate(-18 372 112)"><rect x="342" y="92" width="62" height="24" rx="6" fill="#d9c99a"/><path d="M348 116v12m9-12v12m9-12v12m9-12v12m9-12v12m9-12v12" stroke="#eef3ea" stroke-width="3"/></g>` },
    { title: 'Practice, then play a round', text: 'Range is for warming up on target greens. Games has five quick contests for one to four players. Course has ten courses for one to four golfers. Play all 18 holes, or just the front or back 9; The Short Loop is the easiest start. Everything saves as you go, so you can stop and come back.',
      art: `<path d="M0 240V150c90-60 180-30 260-52s170-34 260 4v138z" fill="#1f4029"/><path d="M196 240c10-60 60-70 92-104 14-15 20-26 22-36h40c0 30-26 52-40 78-12 22-10 40-6 62z" fill="#4c9a5c"/><ellipse cx="331" cy="96" rx="44" ry="12" fill="#6cc07c"/><path d="M331 96V34l30 11-30 11" fill="#ffd84a" stroke="#eef3ea" stroke-width="2"/><circle cx="238" cy="216" r="6" fill="#fff"/>` },
  ];
  let dialog;
  function show(onClose) {
    dialog?.remove();
    dialog = document.createElement('dialog'); dialog.className = 'sheet tutorial'; dialog.setAttribute('aria-labelledby', 'tutTitle');
    dialog.innerHTML = '<svg viewBox="0 0 520 240" aria-hidden="true"></svg><h2 id="tutTitle" tabindex="-1"></h2><p data-x="text" aria-live="polite"></p><div class="row"><button data-x="back">Back</button><span class="muted" data-x="count"></span><button class="primary" data-x="next">Next</button></div><button class="plain" data-x="skip">Skip</button>';
    const el = k => dialog.querySelector(`[data-x="${k}"]`), svg = dialog.querySelector('svg'), title = dialog.querySelector('h2');
    let at = 0, taps = 0, over = false;
    const end = () => { if (over) return; over = true; dialog.remove(); onClose?.(); };
    function corners() {
      const names = ['middle of the back edge', 'middle of the front edge', 'ball spot'];
      svg.innerHTML = mat + (taps === dots.length ? '<rect x="130" y="66" width="260" height="124" rx="6" fill="none" stroke="#ffd84a" stroke-width="4"/>' : '')
        + arrow(428, 130, 62) + label(459, 112, 'Target') + label(62, 133, 'Back edge')
        + dots.map(([x, y], i) => i < taps ? `<circle cx="${x}" cy="${y}" r="13" fill="#5fd38a"/>${label(x, y + 5, i + 1, 'middle', '#0d1a14')}` : i === taps ? `<g data-dot="${i}" role="button" tabindex="0" aria-label="Tap the ${names[i]}"><circle cx="${x}" cy="${y}" r="30" fill="#ffd84a" opacity=".25"/><circle cx="${x}" cy="${y}" r="14" fill="#ffd84a"/>${label(x, y + 5, i + 1, 'middle', '#0d1a14')}</g>` : '').join('');
      svg.removeAttribute('aria-hidden');
      if (taps === dots.length) el('text').textContent = 'That’s it: back edge, front edge, ball. The yellow outline should match the mat’s edges.';
    }
    const tap = e => {
      if (!e.target.closest('[data-dot]') || (e.type === 'keydown' && !['Enter', ' '].includes(e.key))) return;
      e.preventDefault(); taps++; corners(); svg.querySelector('[data-dot]')?.focus();
    };
    svg.addEventListener('click', tap); svg.addEventListener('keydown', tap);
    function draw(focus) {
      const s = STEPS[at]; title.textContent = s.title; el('text').textContent = s.text;
      if (s.corners) { taps = 0; corners(); } else { svg.innerHTML = s.art; svg.setAttribute('aria-hidden', 'true'); }
      el('count').textContent = `${at + 1} of ${STEPS.length}`; el('back').disabled = !at;
      el('next').textContent = at === STEPS.length - 1 ? 'Done' : 'Next'; el('skip').hidden = at === STEPS.length - 1;
      if (focus) title.focus({ preventScroll: true });
    }
    el('back').onclick = () => { at--; draw(true); };
    el('next').onclick = () => { if (at === STEPS.length - 1) end(); else { at++; draw(true); } };
    el('skip').onclick = end;
    dialog.addEventListener('close', end);                 // Escape
    document.body.append(dialog); draw(); dialog.showModal(); el('next').focus();
  }
  return { show, STEPS };
})();
