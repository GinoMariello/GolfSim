// Mini games on the driving range: rules only, no DOM. One to four players take turns, one ball each.
// Games.start(id, names) → game · Games.play(game, rest) scores the ball that stopped at rest [x, y] and returns a message.
// A higher score is always better, so one number per game can be kept as a personal best.
const Games = (() => {
  const C = typeof Courses !== 'undefined' ? Courses : require('./courses.js');
  const FIELD = C.hole(C.RANGE, 0).targets, RUNGS = [50, 100, 150, 200], WIDE = 25, REACH = 15;
  const POINTS = [[3, 10], [6, 8], [10, 6], [20, 4], [30, 2]];      // yards from the flag → points
  const away = (rest, yd) => C.dist(rest, C.targetSpot(FIELD.find(t => t[0] === yd)));
  const ringOf = p => 25 * 0.8 ** p.score;                          // Shrinking Circle, in yards
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const LIST = {
    challenge: { name: '10-Shot Challenge', how: 'A new flag every shot. Closer earns more, up to 10 points a ball.', shots: 10,
      play(p, rest, g) { const d = away(rest, g.target), got = POINTS.find(([y]) => d <= y)?.[1] ?? 0; p.score += got; return `${d.toFixed(0)} yd from the ${g.target} flag, ${plural(got, 'point')}.`; },
      show: s => plural(s, 'point') },
    longest: { name: 'Long Drive', how: 'Five swings. Your longest ball counts, but only if it stops between the lines.', shots: 5, club: 'Driver', wide: WIDE,
      play(p, rest) {
        const yd = Math.round(Math.hypot(...rest)); if (Math.abs(rest[0]) > WIDE) return `${yd} yd, but outside the lines.`;
        const best = yd > p.score; p.score = Math.max(p.score, yd); return `${yd} yd${best ? ', your longest yet' : ''}.`;
      }, show: s => s + ' yd' },
    ladder: { name: 'Climb the Ladder', how: `Finish within ${REACH} yards of the 50, 100, 150 and 200 flags in order. You get 12 balls.`, shots: 12,
      // rungs first, then balls to spare
      play(p, rest) {
        const yd = RUNGS[p.rung ||= 0], d = away(rest, yd), hit = d <= REACH; if (hit) p.rung++;
        if (p.rung === RUNGS.length) p.done = true;
        p.score = p.rung * 20 + (p.done ? 12 - p.n : 0);
        return `${d.toFixed(0)} yd from the ${yd} flag. ${p.done ? 'Top of the ladder!' : hit ? 'Up you go.' : 'Same flag again.'}`;
      }, target: p => RUNGS[p.rung || 0], show: s => s >= 80 ? `All 4 in ${92 - s} balls` : `${s / 20} of 4 flags` },
    circle: { name: 'Shrinking Circle', how: 'Stop inside the circle at 100 yards. It shrinks after every hit. Three misses and you’re out.', shots: 40,
      play(p, rest) {
        const d = away(rest, 100), hit = d <= ringOf(p); if (hit) p.score++; else p.misses = (p.misses || 0) + 1;
        if (p.misses === 3) p.done = true;
        return `${d.toFixed(0)} yd away. ${hit ? 'In! The circle shrinks.' : p.done ? 'Third miss, you’re out.' : (p.misses === 2 ? '1 miss' : '2 misses') + ' left.'}`;
      }, target: () => 100, ring: ringOf, show: s => plural(s, 'hit') },
    jackpot: { name: 'Jackpot', how: 'Five balls. Pick any flag before each one. Stopping on a green pays its yards in points; missing pays nothing.', shots: 5, pick: true,
      play(p, rest) { const t = FIELD.find(t => away(rest, t[0]) <= t[2]); if (!t) return 'Missed the greens, no points.'; p.score += t[0]; return `On the ${t[0]} green, ${t[0]} points!`; },
      show: s => plural(s, 'point') },
  };
  function aim(g, rand) {
    const rule = LIST[g.id], p = g.players[g.turn];
    if (rule.target) g.target = rule.target(p);
    else if (g.id === 'challenge' && g.round !== p.n) { const pool = RUNGS.filter(y => y !== g.target); g.target = pool[rand() * pool.length | 0]; g.round = p.n; }   // same flag for everyone each round
    else if (rule.pick) g.target ??= 100;
  }
  function start(id, names, rand = Math.random) {
    const g = { id, turn: 0, target: null, over: false, players: names.map(name => ({ name, n: 0, score: 0, done: false })) };
    aim(g, rand); return g;
  }
  function play(g, rest, rand = Math.random) {
    if (g.over) return '';
    const rule = LIST[g.id], p = g.players[g.turn];
    p.n++; const msg = rule.play(p, rest, g);
    if (p.n >= rule.shots) p.done = true;
    const k = g.players.length;
    for (let i = 1; i <= k; i++) { const next = (g.turn + i) % k; if (!g.players[next].done) { g.turn = next; aim(g, rand); return msg; } }
    g.over = true; g.target = null; return msg;
  }
  const winners = g => { const top = Math.max(...g.players.map(p => p.score)); return g.players.filter(p => p.score === top); };
  return { LIST, start, play, winners };
})();
if (typeof module !== 'undefined') module.exports = Games;
