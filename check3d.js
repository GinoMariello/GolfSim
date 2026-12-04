// node check3d.js [holes3d/pine-hollow-3.js ...]  — validates 3D hole files (all of holes3d/ by default)
const fs = require('fs'), path = require('path');
global.Hole3D = require('./hole3d.js');
const Courses = require('./courses.js');
const files = process.argv.slice(2).length ? process.argv.slice(2)
  : fs.existsSync('holes3d') ? fs.readdirSync('holes3d').filter(f => f.endsWith('.js')).map(f => path.join('holes3d', f)) : [];
let failed = 0;
for (const f of files) {
  const m = path.basename(f).match(/^(.*)-(\d+)\.js$/);
  const course = m && Object.keys(Courses.COURSES).find(c => Hole3D.slug(c) === m[1]);
  if (!course) { console.log('FAIL', f, '— name must be <course-slug>-<hole>.js'); failed++; continue; }
  try { require(path.resolve(f)); } catch (e) { console.log('FAIL', f, '— throws:', e.message); failed++; continue; }
  const errs = Hole3D.validate(course, +m[2], Hole3D.get(course, +m[2]), Courses);
  if (errs.length) { failed++; console.log('FAIL', f); errs.forEach(e => console.log('  -', e)); }
  else console.log('ok  ', f);
}
if (!files.length) console.log('no hole files');
process.exit(failed ? 1 : 0);
