// 3D dressing per hole: terrain shape, trees, rocks, cart path, mood.
// Each hole lives in holes3d/<course-slug>-<n>.js and calls Hole3D.register(...). Pure, no DOM.
//
// Hole3D.register('Pine Hollow', 3, {
//   name: 'The Ravine',                       // nickname, ≤ 24 chars
//   guide: 'Lay up short of the creek...',     // strategy tip, ≤ 220 chars
//   time: 'morning' | 'noon' | 'evening',      // lighting
//   elevation(along, off) { return 0; },       // ground height in yards at hole-local coords (see courses.js)
//   trees: [[along, off, height, 'pine' | 'oak' | 'birch' | 'cactus' | 'palm'], ...],
//   rocks: [[along, off, size], ...],
//   path:  [[along, off], ...],                // cart path polyline (optional)
// });
const Hole3D = (() => {
  const data = {};
  const key = (course, num) => course + '#' + num;
  const slug = course => course.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  function register(course, num, d) { data[key(course, num)] = d; }
  function get(course, num) { return data[key(course, num)] || null; }

  // Ground height (yards) at world point [x, y]: the hole's terrain, with bunkers dished and water beds dropped.
  // One function for both physics and the 3D view, so what you see is what the ball plays on.
  function ground(Courses, h, d) {
    if (!d) return () => 0;
    return (x, y) => {
      const l = Courses.toLocal(h, [x, y]); let z = d.elevation(l.along, l.off);
      const q = Courses.bunkerQ(h, l.along, l.off); if (q < 1) z -= 0.9 * (1 - q * q);
      for (const w of h.water) { const q = Courses.waterQ(h, w, l.along, l.off); if (q < 1) z -= 2.5 * Math.min(1, (1 - q) * 3); }   // sloping banks
      return z;
    };
  }

  // Returns a list of problems (empty = valid). Courses = the courses.js module.
  function validate(course, num, d, Courses) {
    const errs = [], h = Courses.hole(course, num - 1), G = Courses.GREEN_R;
    if (!d) return ['nothing registered for ' + course + ' hole ' + num];
    if (typeof d.name !== 'string' || !d.name || d.name.length > 24) errs.push('name: 1–24 chars');
    if (typeof d.guide !== 'string' || !d.guide || d.guide.length > 220) errs.push('guide: 1–220 chars');
    if (!['morning', 'noon', 'evening'].includes(d.time)) errs.push('time: morning | noon | evening');
    if (typeof d.elevation !== 'function') errs.push('elevation must be a function');
    else {
      let lo = Infinity, hi = -Infinity, steep = 0, bad = 0;
      for (let a = -20; a <= h.len + 40; a += 2) for (let o = -70; o <= 70; o += 2) {
        const z = d.elevation(a, o), zr = d.elevation(a + 2, o), zf = d.elevation(a, o + 2);
        if (![z, zr, zf].every(Number.isFinite)) { bad++; continue; }
        lo = Math.min(lo, z); hi = Math.max(hi, z);
        steep = Math.max(steep, Math.abs(zr - z), Math.abs(zf - z));
      }
      if (bad) errs.push('elevation returned a non-number ' + bad + ' times');
      if (lo < -20 || hi > 30) errs.push(`elevation range ${lo.toFixed(1)}..${hi.toFixed(1)} outside -20..30 yd`);
      if (steep > 1.5) errs.push(`too steep: ${steep.toFixed(2)} yd rise per 2 yd (max 1.5)`);
      const span = pts => { const z = pts.map(([a, o]) => d.elevation(a, o)); return Math.max(...z) - Math.min(...z); };
      const pin = Courses.toLocal(h, h.pin), ring = [];
      for (let r = 0; r <= G; r += 3) for (let t = 0; t < 6.28; t += 0.5) ring.push([pin.along + r * Math.cos(t), pin.off + r * Math.sin(t)]);
      if (span(ring) > 1.5) errs.push('green not puttable: height varies ' + span(ring).toFixed(2) + ' yd (max 1.5)');
      if (span([[0, -5], [0, 5], [6, -5], [6, 5], [3, 0]]) > 0.5) errs.push('tee box not level (max 0.5 yd)');
    }
    const placeable = (a, o) => !['fairway', 'green', 'bunker', 'water', 'tee'].includes(Courses.lieAt(h, Courses.fromLocal(h, a, o)));
    const inBounds = (a, o) => a >= -20 && a <= h.len + 40 && Math.abs(o) <= 70;
    const check = (list, name, max, ok) => {
      if (list == null) return;
      if (!Array.isArray(list) || list.length > max) { errs.push(`${name}: array of at most ${max}`); return; }
      list.forEach((it, i) => { const e = ok(it); if (e) errs.push(`${name}[${i}]: ${e}`); });
    };
    check(d.trees, 'trees', 400, ([a, o, ht, k]) =>
      !inBounds(a, o) ? 'out of bounds' : !placeable(a, o) ? 'sits on fairway/green/bunker/water/tee'
        : !(ht >= 5 && ht <= 30) ? 'height 5–30' : !['pine', 'oak', 'birch', 'cactus', 'palm'].includes(k) ? 'kind pine|oak|birch|cactus|palm' : '');
    check(d.rocks, 'rocks', 60, ([a, o, s]) =>
      !inBounds(a, o) ? 'out of bounds' : !placeable(a, o) ? 'sits on fairway/green/bunker/water/tee' : !(s >= 0.5 && s <= 6) ? 'size 0.5–6' : '');
    check(d.path, 'path', 200, ([a, o]) => !inBounds(a, o) ? 'out of bounds' : '');
    return errs;
  }

  return { register, get, validate, slug, ground };
})();
if (typeof module !== 'undefined') module.exports = Hole3D;
