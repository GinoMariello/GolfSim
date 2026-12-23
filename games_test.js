// node games_test.js — rules, turns and endings of every mini game
const assert = require('assert'), C = require('./courses.js'), G = require('./games.js');
const at = (yd, dx = 0, dy = 0) => { const s = C.targetSpot(C.hole(C.RANGE, 0).targets.find(t => t[0] === yd)); return [s[0] + dx, s[1] + dy]; };
const run = (g, ball) => { let n = 0; const said = []; while (!g.over) { assert(n++ < 200, g.id + ' never ends'); said.push(G.play(g, ball(g))); } return said; };
let g = G.start('challenge', ['A', 'B']); const flags = [];
run(g, g => { flags.push(g.target); return at(g.target, g.turn ? 12 : 0); });
assert.deepEqual(g.players.map(p => [p.score, p.n]), [[100, 10], [40, 10]]);
for (let i = 0; i < 20; i += 2) { assert.equal(flags[i], flags[i + 1], 'same flag for both'); if (i) assert.notEqual(flags[i], flags[i - 1]); }
assert.deepEqual(G.winners(g).map(p => p.name), ['A']);
g = G.start('longest', ['A']); run(g, g => [[0, 180], [30, 260], [-20, 210], [0, 150], [0, 0]][g.players[0].n]);
assert.equal(g.players[0].score, 211, 'wide ball does not count');
g = G.start('ladder', ['A', 'B']); run(g, g => g.turn ? [60, 10] : at(g.target, 14));
assert.deepEqual(g.players.map(p => [p.n, G.LIST.ladder.show(p.score)]), [[4, 'All 4 in 4 balls'], [12, '0 of 4 flags']], 'a finished player waits while the other plays on');
g = G.start('ladder', ['A']); let miss = 8; run(g, g => miss-- > 0 ? [60, 10] : at(g.target)); assert.equal(G.LIST.ladder.show(g.players[0].score), 'All 4 in 12 balls');
g = G.start('circle', ['A']); const said = run(g, () => at(100, 11)); assert.deepEqual([g.players[0].score, g.players[0].n], [4, 7], 'circle closes to under 11 yards');
assert.match(said[4], /2 misses left/); assert.match(said[5], /1 miss left/); assert.match(said[6], /out/);
g = G.start('circle', ['A']); run(g, () => at(100)); assert.equal(g.players[0].n, 40, 'perfect play still ends');
g = G.start('jackpot', ['A', 'B', 'C']); run(g, g => [at(250), at(50, 9), at(200)][g.turn]);
assert.deepEqual(g.players.map(p => p.score), [1250, 0, 1000]); assert.equal(G.play(g, at(50)), '', 'nothing after the end');
g = G.start('jackpot', ['A', 'B']); run(g, () => at(50)); assert.equal(G.winners(g).length, 2, 'tie');
console.log('Games OK');
