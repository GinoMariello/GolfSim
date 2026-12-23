// node saves_test.js — players, saved shots and rounds, backups, damaged or missing storage
const assert = require('assert'), Saves = require('./saves.js');
const disk = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), m }; };
const shot = (t, club = '7 Iron', carry = 150) => ({ t, club, carry, total: carry + 8, off: -4, speed: 80, ball: 106 });

const d = disk(), s = Saves.open(d);
assert(!s.signedIn); s.addShot(shot(1));
assert(!s.signIn('   ')); s.signIn('  Dad '); assert.equal(s.player.name, 'Dad'); assert.equal(s.player.shots.length, 1, 'guest shots carry over');
s.addShot(shot(2, 'Driver', 210)); s.setKnob('kHand', 'left'); s.saveProgress('Pine Hollow', { i: 3 });
s.signIn('Sam'); assert.equal(s.player.shots.length, 0, 'players are separate'); assert.deepEqual(s.names, ['Dad', 'Sam']);
assert.equal(s.addRound('Pine Hollow', 36, [{ name: 'Sam', scores: [4, 5] }, { name: 'dad', scores: [3, 4] }, { name: 'Visitor', scores: [6, 6] }], 'back', 9), 2, 'known golfers get the round');
s.signIn('DAD'); assert.equal(s.names.length, 2, 'names ignore case'); assert.deepEqual(s.player.rounds[0].scores, [3, 4]);
const again = Saves.open(d); assert.equal(again.player.name, 'Dad'); assert.equal(again.player.knobs.kHand, 'left'); assert.equal(again.player.progress['Pine Hollow'].i, 3, 'survives a reload');
again.signIn('Sam'); s.addShot(shot(5)); assert.equal(s.player.name, 'Sam', 'two tabs share one store'); s.signIn('Dad');
assert(s.best('Dad', 'challenge', 60) && !s.best('dad', 'challenge', 50) && !s.best('Nobody', 'challenge', 90)); assert.equal(s.player.bests.challenge, 60);

// Backups restore elsewhere and merge without losing or doubling anything.
const file = s.backup(), other = Saves.open(disk());
assert.equal(other.restore(file), 2); assert.equal(other.player.name, 'Dad'); assert.equal(other.player.shots.length, 2);
assert.equal(other.player.bests.challenge, 60); other.addShot(shot(7)); other.restore(file); assert.equal(other.player.shots.length, 3);
for (const bad of ['', '{', '[]', 'null', '{"players":{}}', '{"app":"golfsim","players":{"x":5,"y":{"name":""}}}']) assert.equal(other.restore(bad), 0, bad);
other.restore('{"app":"golfsim","players":{"p:eve":{"name":"Eve","shots":[{"t":1,"club":"PW","carry":"<b>"},null],"rounds":[{"t":1,"course":"X","par":36,"scores":["9"]}],"knobs":{"__proto__":{"a":1}},"progress":7}}}');
other.signIn('Eve'); assert.equal(other.player.shots.length + other.player.rounds.length, 0, 'bad entries dropped');
assert.equal(other.restore('{"app":"golfsim","players":{"p:old":{"name":"Old","challenge":44}}}'), 1); other.signIn('Old'); assert.equal(other.player.bests.challenge, 44, 'first version’s best carries over');
s.remove('Dad'); assert(!s.signedIn); assert.deepEqual(s.names, ['Sam']);

// Damaged saves are set aside, not wiped; blocked storage still lets you play.
const broken = disk(); broken.setItem('golfsim-players-v1', '{oops'); const b = Saves.open(broken); b.signIn('A');
assert.equal(broken.getItem('golfsim-players-v1-damaged'), '{oops');
const blocked = Saves.open({ getItem() { throw Error(); }, setItem() { throw Error(); } });
blocked.signIn('Kim'); blocked.addShot(shot(1)); assert.equal(blocked.player.shots.length, 1); assert(!blocked.working);
for (let i = 0; i < 1010; i++) blocked.addShot(shot(i)); assert.equal(blocked.player.shots.length, 1000);
assert.deepEqual(Saves.distances([shot(1), shot(2, 'Driver', 200), shot(3, 'Driver', 220)]).map(c => [c.club, c.n, c.carry, c.best, c.miss]), [['Driver', 2, 210, 220, 4], ['7 Iron', 1, 150, 150, 4]]);
console.log('Saves OK');
