// Phone remote: a second phone picks the club, aims, putts, moves on and undoes. It presses the same buttons as the playing screen,
// and shows the same updates the TV gets (TV.add), so there is only one set of rules.
const Remote = (() => {
  const KEYS = ['aimL', 'aimR', 'puttBtn', 'nextHole', 'gameAgain', 'undoBtn'], COURSE = ['aimL', 'aimR', 'puttBtn', 'nextHole'];
  const usable = k => KEYS.includes(k) && !$(k).hidden && !$(k).disabled && (!COURSE.includes(k) || mode === 'course') && (k !== 'gameAgain' || mode === 'range');
  // ---- the playing screen ----
  const buttons = () => Object.fromEntries(KEYS.filter(usable).map(k => [k, $(k).textContent.trim()]));
  const press = k => { if (usable(k)) $(k).click(); };
  // ---- the remote ----
  function start(code) {
    if (!join(code, 'remote', $('remoteLink'), (send, conn) => {
      const show = clubPicker($('remoteClubs'), send);
      for (const b of $('remoteKeys').children) b.onclick = () => send({ type: 'press', key: b.dataset.key });
      conn.on('data', m => {
        if (m.type === 'club') show(m.club);
        if (m.type !== 'tv') return;
        let d; try { d = JSON.parse(m.s); } catch { return; }
        $('remoteTitle').textContent = String(d.title).slice(0, 80); $('remoteText').textContent = String(d.text).slice(0, 200);
        $('remoteShot').textContent = /\d/.test(d.numbers?.[0]) ? `Last shot: ${String(d.numbers[0]).slice(0, 8)} yd carry, ${String(d.numbers[1]).slice(0, 8)} yd total` : '';
        show(d.club);
        for (const b of $('remoteKeys').children) { const label = d.buttons?.[b.dataset.key]; b.hidden = !label; if (label && !b.dataset.key.startsWith('aim')) b.textContent = String(label).slice(0, 40); }
      });
    })) return;
    $('remoteView').hidden = false;
    // Safari hides the phone's local address until the camera is allowed, which can stop the two devices finding each other.
    let stream; const linked = () => $('remoteLink').textContent.startsWith('Linked');
    setInterval(() => {
      const ok = linked(); $('remoteView').classList.toggle('off', !ok);
      if (ok) { $('remoteHelp').hidden = true; stream?.getTracks().forEach(t => t.stop()); stream = null; }
    }, 500);
    setTimeout(() => { if (!linked()) $('remoteHelp').hidden = false; }, 12000);
    $('remoteAllow').onclick = async () => {
      try { stream = await navigator.mediaDevices.getUserMedia({ video: true }); $('remoteAllow').textContent = 'Allowed. Connecting…'; }
      catch { $('remoteAllow').textContent = 'Camera was refused. Reload to try again.'; }
    };
  }
  $('pairRemote').onclick = () => showPairing('remote');
  $('joinRemote').onclick = () => start($('codeRemote').value);
  const code = new URLSearchParams(location.search).get('remote');
  if (/^[a-z]{4}$/i.test(code || '')) { history.replaceState(null, '', location.pathname); start(code); }
  return { buttons, press };
})();
