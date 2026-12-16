// Check: wind changes carry/direction the right way. Run: node wind_test.js
const Sim = require('./sim.js'), assert = require('assert');
const L = Sim.launch({ club: 'Driver', speedMph: Sim.CLUBS.Driver.speed });
const f = env => Sim.fly(L, undefined, env), base = f(), r = x => Math.round(x);
const head = f({ windMph: 15, windDir: 180 }), tail = f({ windMph: 15, windDir: 0 }), cross = f({ windMph: 15, windDir: 90 }), thin = f({ rho: 1.0 });
console.log(`calm ${r(base.carry)}yd/${r(base.offline)} | head ${r(head.carry)} | tail ${r(tail.carry)} | cross→R ${r(cross.carry)}yd/${r(cross.offline)} off | thin air ${r(thin.carry)}`);
assert(head.carry < base.carry && base.carry < tail.carry);
assert(cross.offline > base.offline + 5);
assert(thin.carry > base.carry);
console.log('ok');
