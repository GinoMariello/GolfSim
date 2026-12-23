// Course sounds, all synthesized (no files): wind, birds or surf, club strike, landing, splash, sand, cup and applause.
// Sound.wake() must run from a tap or click (browsers block sound before one). Everything is a no-op while muted.
const Sound = (() => {
  const KEY = 'mr-sound';
  let ctx = null, out = null, noise = null, bed = null, style = '', timer = 0, muted = false, vol = null, volume = 1, nature = true;
  try { muted = localStorage.getItem(KEY) === 'off'; nature = localStorage.getItem('mr-nature') !== 'off'; const v = parseFloat(localStorage.getItem('mr-volume')); if (v >= 0 && v <= 1) volume = v; } catch {}
  const keep = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

  function attach(context) {                                         // also used with an OfflineAudioContext by the test
    ctx = context; bed = null;
    out = ctx.createDynamicsCompressor(); vol = ctx.createGain(); vol.gain.value = 0.8 * volume; out.connect(vol).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  // A burst of filtered noise: attack a, decay d (seconds)
  function hiss(t, { type = 'lowpass', f, to = f, q = 0.7, g, a = 0.002, d, dest = out }) {
    const s = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), v = ctx.createGain();
    s.buffer = noise; flt.type = type; flt.Q.value = q; flt.frequency.setValueAtTime(f, t); flt.frequency.exponentialRampToValueAtTime(to, t + a + d);
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    s.connect(flt).connect(v).connect(dest); s.start(t, Math.random() * 2); s.stop(t + a + d + 0.02);
  }
  function tone(t, { f, to = f, g, a = 0.002, d, type = 'sine' }) {
    const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type;
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + a + d);
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    o.connect(v).connect(out); o.start(t); o.stop(t + a + d + 0.02);
  }
  const FX = {
    driver(t) { hiss(t, { type: 'highpass', f: 1800, g: 0.9, d: 0.035 }); tone(t, { f: 3100, g: 0.22, d: 0.13 }); tone(t, { f: 4650, g: 0.1, d: 0.09 }); tone(t, { f: 190, to: 90, g: 0.6, d: 0.09 }); hiss(t + 0.02, { type: 'bandpass', f: 1400, to: 500, g: 0.12, a: 0.03, d: 0.5 }); },
    iron(t) { hiss(t, { type: 'bandpass', f: 2600, g: 0.9, d: 0.03 }); tone(t, { f: 2100, g: 0.12, d: 0.06 }); hiss(t + 0.008, { f: 520, to: 160, g: 0.7, d: 0.14 }); hiss(t + 0.02, { type: 'bandpass', f: 1100, to: 450, g: 0.09, a: 0.03, d: 0.45 }); },
    putter(t) { tone(t, { f: 1250, to: 1000, g: 0.3, d: 0.035 }); hiss(t, { type: 'bandpass', f: 1900, g: 0.35, d: 0.018 }); },
    turf(t) { tone(t, { f: 130, to: 60, g: 0.5, d: 0.1 }); hiss(t, { f: 700, to: 200, g: 0.35, d: 0.09 }); },
    sand(t) { hiss(t, { type: 'bandpass', f: 3200, to: 1200, q: 0.5, g: 0.5, a: 0.004, d: 0.28 }); tone(t, { f: 110, to: 60, g: 0.3, d: 0.08 }); },
    water(t) { hiss(t, { type: 'bandpass', f: 900, to: 2600, q: 0.6, g: 0.8, a: 0.02, d: 0.55 }); tone(t + 0.05, { f: 260, to: 620, g: 0.25, a: 0.02, d: 0.16 }); tone(t + 0.24, { f: 420, to: 900, g: 0.12, a: 0.01, d: 0.09 }); },
    cup(t) { for (const [dt, f, g] of [[0, 720, 0.4], [0.07, 640, 0.3], [0.13, 700, 0.2], [0.18, 610, 0.13]]) { tone(t + dt, { f, to: f * 0.9, g, d: 0.05, type: 'triangle' }); hiss(t + dt, { type: 'bandpass', f: 1800, g: g * 0.6, d: 0.02 }); } },
    applause(t) { for (let i = 0; i < 130; i++) { const at = Math.random() ** 1.5 * 2.8; hiss(t + at, { type: 'bandpass', f: 900 + Math.random() * 1300, q: 1.4, g: 0.17 * (1 - at / 3.2), d: 0.03 }); } },
    bird(t) {
      const f = 2300 + Math.random() * 2200, n = 2 + Math.random() * 5 | 0, up = Math.random() < 0.5 ? 1.25 : 0.78, gap = 0.09 + Math.random() * 0.1;
      for (let i = 0; i < n; i++) tone(t + i * gap, { f, to: f * up, g: 0.02 + Math.random() * 0.03, a: 0.012, d: gap * 0.6 });
    },
  };
  // Constant background: a slow breeze, or surf on the island
  function startBed() {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain(), sea = style === 'tropical';
    s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = sea ? 750 : 380;
    const level = sea ? 0.075 : style === 'winter' || style === 'desert' || style === 'links' ? 0.08 : 0.045;
    v.gain.value = level; lfo.frequency.value = sea ? 0.12 : 0.07; depth.gain.value = level * 0.65; lfo.connect(depth).connect(v.gain);
    s.connect(f).connect(v).connect(out); s.start(); lfo.start();
    bed = { stop() { s.stop(); lfo.stop(); } };
  }
  function birds() {
    clearTimeout(timer);
    const every = { winter: 0, desert: 14, links: 9, tropical: 7 }[style] ?? 4; if (!every) return;
    timer = setTimeout(() => { if (ctx?.state === 'running' && !muted) FX.bird(ctx.currentTime + 0.02); birds(); }, (0.4 + Math.random() * 1.4) * every * 1000);
  }
  const live = () => !muted && ctx?.state === 'running' && !document.hidden;
  const play = (name, delay = 0) => { if (live()) FX[name](ctx.currentTime + 0.005 + delay); };
  function wake() {
    if (muted) return;
    try { if (!ctx) attach(new (window.AudioContext || window.webkitAudioContext)()); ctx.resume(); } catch { return; }
    if (!bed && nature) { startBed(); birds(); }
  }
  return {
    FX, attach, play, wake,
    get muted() { return muted; },
    set muted(on) { muted = on; keep(KEY, on ? 'off' : 'on'); if (on) ctx?.suspend(); else wake(); },
    get volume() { return volume; },
    set volume(v) { volume = v; keep('mr-volume', v); if (vol) vol.gain.value = 0.8 * v; },
    get nature() { return nature; },                                 // birds, breeze and surf
    set nature(on) { nature = on; keep('mr-nature', on ? 'on' : 'off'); if (on) wake(); else { clearTimeout(timer); bed?.stop(); bed = null; } },
    scene(s) { if (s === style) return; style = s; if (bed) { bed.stop(); startBed(); birds(); } },
    pause(hidden) { if (hidden) ctx?.suspend(); else if (ctx && !muted) ctx.resume(); },
    // Which sounds a shot makes, and when: [[0..1 through the flight, name], ...]. h and lieAt come from Courses.
    cues(sh, club, h, lieAt) {
      const p = sh.pts, n = p.length - 1; let apex = 0; p.forEach((q, i) => { if (q[2] > p[apex][2]) apex = i; });
      const putt = p[apex][2] < 0.5 && !/Chip|Pitch/.test(club) && h.par && lieAt(h, sh.from) === 'green';
      const cues = [[0, putt ? 'putter' : /Driver|Wood|Hybrid/i.test(club) ? 'driver' : 'iron']];
      if (!putt) {
        let land = apex; while (land < n && p[land + 1][2] < p[land][2] - 0.04) land++;         // falling until it bounces or rolls
        const lie = lieAt(h, p[land]); cues.push([land / n, lie === 'water' ? 'water' : lie === 'bunker' ? 'sand' : 'turf']);
        if (lie !== 'water' && lieAt(h, p[n]) === 'water') cues.push([1, 'water']);
      }
      if (sh.holed) cues.push([1, 'cup']);
      return cues;
    },
  };
})();
if (typeof module !== 'undefined') module.exports = Sound;
