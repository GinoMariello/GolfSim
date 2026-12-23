// Players and their saves, kept in this browser. No server and no password: signing in means picking a name.
// Saves(storage) → store. Every change re-reads storage first, so two open tabs don't undo each other.
const Saves = (() => {
  const KEY = 'golfsim-players-v1', GUEST = 'guest', MAX_SHOTS = 1000, MAX_ROUNDS = 200;
  const num = v => typeof v === 'number' && Number.isFinite(v);
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const cleanName = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 16);
  const idOf = name => 'p:' + cleanName(name).toLowerCase();
  const blank = name => ({ name, created: Date.now(), knobs: {}, shots: [], rounds: [], progress: {}, last: null, taught: false, bests: {} });

  // Keep only well-formed data: a backup file can come from anywhere.
  function cleanPlayer(raw) {
    const p = obj(raw), out = blank(cleanName(p.name));
    if (num(p.created)) out.created = p.created;
    for (const [k, v] of Object.entries(obj(p.knobs))) if (/^k[A-Z][A-Za-z]{1,12}$/.test(k) && ['string', 'number'].includes(typeof v)) out.knobs[k] = String(v).slice(0, 12);
    out.shots = (Array.isArray(p.shots) ? p.shots : []).filter(s => s && num(s.t) && typeof s.club === 'string' && ['carry', 'total', 'off', 'speed', 'ball'].every(k => num(s[k])))
      .map(({ t, club, carry, total, off, speed, ball }) => ({ t, club: club.slice(0, 20), carry, total, off, speed, ball })).slice(-MAX_SHOTS);
    out.rounds = (Array.isArray(p.rounds) ? p.rounds : []).filter(r => r && num(r.t) && typeof r.course === 'string' && num(r.par) && Array.isArray(r.scores) && r.scores.length && r.scores.length <= 18 && r.scores.every(n => Number.isInteger(n) && n > 0 && n < 30))
      .map(({ t, course, part, par, scores }) => ({ t, course: course.slice(0, 40), part: ['full', 'front', 'back'].includes(part) ? part : 'front', par, scores: scores.slice() })).slice(-MAX_ROUNDS);
    for (const [k, v] of Object.entries(obj(p.progress))) if (k !== '__proto__' && v && typeof v === 'object') out.progress[k] = v;   // checked again when the round is resumed
    if (typeof p.last === 'string') out.last = p.last;
    out.taught = p.taught === true;
    for (const [k, v] of Object.entries({ challenge: p.challenge, ...obj(p.bests) })) if (/^[a-z]{1,12}$/.test(k) && num(v) && v > 0) out.bests[k] = Math.min(9999, v);   // challenge: how the first version stored it
    return out;
  }
  function cleanAll(raw) {
    const d = obj(raw), out = { current: GUEST, players: {} };
    for (const [id, p] of Object.entries(obj(d.players))) {
      const c = cleanPlayer(p);
      if (id === GUEST) { c.name = ''; out.players[GUEST] = c; } else if (c.name) out.players[idOf(c.name)] = c;
    }
    if (typeof d.current === 'string' && Object.hasOwn(out.players, d.current)) out.current = d.current;
    return out;
  }
  const byTime = (a, b) => a.t - b.t;
  const union = (a, b) => [...new Map([...a, ...b].map(x => [x.t + '/' + (x.club || x.course), x])).values()].sort(byTime);

  function open(storage) {
    let memory = null, working = true;       // private browsing can refuse storage: play on, and say so
    function read() {
      if (memory) return memory;
      let text = null;
      try { text = storage.getItem(KEY); } catch { working = false; }
      if (!text) return cleanAll({});
      try { return cleanAll(JSON.parse(text)); }
      catch { try { storage.setItem(KEY + '-damaged', text); } catch {} return cleanAll({}); }
    }
    function change(fn) {
      const d = read(), result = fn(d);
      try { storage.setItem(KEY, JSON.stringify(d)); working = true; memory = null; } catch { working = false; memory = d; }
      return result;
    }
    const own = d => d.players[d.current] ||= blank('');
    const edit = fn => change(d => fn(own(d)));
    return {
      get working() { return working; },
      get player() { const d = read(); return own(d); },
      get signedIn() { return read().current !== GUEST; },
      get names() { return Object.entries(read().players).filter(([id]) => id !== GUEST).map(([, p]) => p.name).sort((a, b) => a.localeCompare(b)); },
      signIn(name) {
        name = cleanName(name); if (!name) return false;
        change(d => {
          const id = idOf(name);
          if (!Object.hasOwn(d.players, id)) {
            // Anything played before the first sign-in belongs to whoever signs in.
            d.players[id] = d.current === GUEST && d.players[GUEST] ? { ...d.players[GUEST], name } : blank(name);
            if (d.current === GUEST) delete d.players[GUEST];
          }
          d.current = id;
        });
        return true;
      },
      remove(name) { change(d => { const id = idOf(name); delete d.players[id]; if (d.current === id) d.current = GUEST; }); },
      taught() { edit(p => { p.taught = true; }); },
      setKnob(k, v) { edit(p => { p.knobs[k] = String(v); }); },
      addShot(s) { edit(p => { p.shots.push(s); p.shots = p.shots.slice(-MAX_SHOTS); }); },
      removeShot(t) { edit(p => { p.shots = p.shots.filter(s => s.t !== t); }); },
      // Mini-game score for a saved player; returns true for a new best.
      best(name, game, score) {
        return change(d => {
          const p = d.current === GUEST && !cleanName(name) ? own(d) : d.players[idOf(name)];
          const best = !!p && score > (p.bests[game] || 0); if (best) p.bests[game] = score; return best;
        });
      },
      saveProgress(course, snap) { edit(p => { p.progress[course] = snap; p.last = course; }); },
      clearProgress(course) { edit(p => { delete p.progress[course]; p.last = course; }); },
      // Every golfer in the group who is also a saved player here gets the round.
      addRound(course, par, golfers, part = 'full', t = Date.now()) {
        return change(d => {
          const saved = [];
          golfers.forEach((g, i) => {
            const id = d.current === GUEST && i === 0 ? GUEST : idOf(g.name);
            if (id === GUEST) own(d);
            const p = d.players[id]; if (!p || saved.includes(id)) return;
            p.rounds.push({ t, course, part, par, scores: g.scores.slice() }); p.rounds = p.rounds.slice(-MAX_ROUNDS); saved.push(id);
          });
          return saved.length;
        });
      },
      backup() { return JSON.stringify({ app: 'golfsim', version: 1, ...read() }); },
      // Merge a backup into what's here; nothing already on this device is lost. Returns the number of players read.
      restore(text) {
        let raw; try { raw = JSON.parse(text); } catch { return 0; }
        if (raw?.app !== 'golfsim') return 0;
        const from = cleanAll(raw), ids = Object.keys(from.players).filter(id => id !== GUEST);
        if (ids.length) change(d => {
          for (const id of ids) {
            const a = d.players[id], b = from.players[id];
            d.players[id] = !a ? b : { ...a, shots: union(a.shots, b.shots).slice(-MAX_SHOTS), rounds: union(a.rounds, b.rounds).slice(-MAX_ROUNDS),
              progress: { ...b.progress, ...a.progress }, knobs: { ...b.knobs, ...a.knobs }, bests: Object.fromEntries([...new Set([...Object.keys(a.bests), ...Object.keys(b.bests)])].map(k => [k, Math.max(a.bests[k] || 0, b.bests[k] || 0)])), taught: a.taught || b.taught };
          }
          if (d.current === GUEST) d.current = ids.includes(from.current) ? from.current : ids[0];
        });
        return ids.length;
      },
    };
  }

  // Per-club summary, longest club first: [{ club, n, carry, best, miss }]
  function distances(shots) {
    const by = new Map();
    for (const s of shots) by.set(s.club, [...(by.get(s.club) || []), s]);
    const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
    return [...by].map(([club, a]) => ({ club, n: a.length, carry: mean(a.map(s => s.carry)), best: Math.max(...a.map(s => s.carry)), miss: mean(a.map(s => Math.abs(s.off))) }))
      .sort((a, b) => b.carry - a.carry);
  }
  return { open, distances, cleanName };
})();
if (typeof module !== 'undefined') module.exports = Saves;
