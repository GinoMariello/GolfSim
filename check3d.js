// node check3d.js [holes3d/pine-hollow-3.js ...]  — validates 3D hole files (all of holes3d/ by default)
const fs = require('fs'), path = require('path');
global.Hole3D = require('./hole3d.js');
const Courses = global.Courses = require('./courses.js');
const files = process.argv.slice(2).length ? process.argv.slice(2)
  : fs.existsSync('holes3d') ? fs.readdirSync('holes3d').filter(f => f.endsWith('.js')).map(f => path.join('holes3d', f)) : [];
let failed = 0;
for (const f of files) {
  if (Object.values(Courses.COURSES).some(c => c.pack === path.basename(f, '.js'))) {   // several courses in one file
    require(path.resolve(f));
    for (const [name, c] of Object.entries(Courses.COURSES)) c.holes.forEach((_, i) => {
      if (c.pack !== path.basename(f, '.js') && i < 9) return;   // that front nine has its own files
      const errs = Hole3D.validate(name, i + 1, Hole3D.get(name, i + 1), Courses);
      if (errs.length) { failed++; console.log('FAIL', name, i + 1); errs.slice(0, 5).forEach(e => console.log('  -', e)); } else console.log('ok  ', name, i + 1);
    });
    continue;
  }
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
