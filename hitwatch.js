// Tells a hit from someone placing a ball or stepping on the mat. Pure JS, works on the rectified mat view.
// A club crosses the mat in an instant and the ball is gone. A hand or a foot covers the mat for much longer.
function HitWatch(W, H, scale) {
  const QUICK = 320, STEADY = 450, PATIENT = 900;        // ms: longest a hit may hide the mat or ball; how long a ball must sit still, and with a club resting beside it
  const R = .06 * scale, BALL = Math.PI * (.0213 * scale) ** 2;
  let green = null, least = 0, spot = [], light = 0;
  let clearAt, clearSince, hidden, ballAt, ballSince, goneAt, armed, based, here, last, besideAt, strayAt, stray;
  forget();
  function forget() { clearAt = clearSince = ballAt = ballSince = goneAt = last = besideAt = strayAt = null; hidden = 0; armed = based = here = stray = false; }
  const excess = (px, j) => (px[j + 1] - Math.max(px[j], px[j + 2])) / (px[j] + px[j + 1] + px[j + 2] + 1);
  const lum = (px, j) => (px[j] + px[j + 1] + px[j + 2]) / 3;

  // px: the mat in plain view. Remembers which pixels are velvet; printed lines and a ball are not.
  function learn(px, box) {
    const all = []; spot = []; green = null; light = 0;
    for (let y = Math.max(0, Math.ceil(box.top) + 2); y < Math.min(H, box.bottom - 2); y++) for (let x = Math.max(0, Math.ceil(box.left) + 2); x < Math.min(W, box.right - 2); x++)
      ((x - W / 2) ** 2 + (y - H / 2) ** 2 < R * R ? spot : all).push((y * W + x) * 4);
    const typical = all.map(j => excess(px, j)).sort((a, b) => a - b)[all.length >> 1];
    if (!(typical > .05)) return;                                       // not a green mat: the mark alone decides
    least = typical * .35; green = all.filter(j => excess(px, j) > typical * .5);
  }
  function look(px) {
    let covered = 0, sum = 0, white = 0, bare = 0, other = 0;
    for (const j of green) if (excess(px, j) < least) { covered++; if (light && lum(px, j) > light * 1.2) other++; } else sum += lum(px, j);
    const clear = covered < .035 * green.length;
    if (clear) light = sum / (green.length - covered);
    for (const j of spot) if (excess(px, j) >= least) bare++; else if (lum(px, j) > light * .85) white++;
    return { clear, club: covered < .12 * green.length, off: other > .4 * BALL && other < 2.2 * BALL, ball: white > .4 * BALL && white < 2.2 * BALL, gone: white < .25 * BALL && bare > .6 * spot.length };   // else a club or hand is over the spot
  }

  // One call per frame. slideAt: when the mat was first seen out of place; it can only be read again once it settles.
  // Returns 'ready' (a ball has settled), 'set' (it has, but a club still rests on the mat), 'hit' (it left in an instant), 'removed' (it was taken away) or null.
  function push(px, t, slideAt = 0) {
    if (!green) return null;
    if (last !== null && t < last) forget();
    last = t;
    const seen = look(px);
    here = seen.clear && seen.ball;
    strayAt = seen.clear && seen.off && !seen.ball ? strayAt ?? t : null; stray = strayAt !== null && t - strayAt >= STEADY;
    if (!seen.clear) {
      clearSince = ballSince = goneAt = null;
      const beside = seen.ball && seen.club; here = beside && armed;
      if (!beside) { besideAt = null; return null; }
      besideAt ??= t; if (armed) ballAt = t;
      else if (t - besideAt >= PATIENT) { armed = here = true; based = false; ballAt = t; return 'set'; }
      return null;
    }
    besideAt = null;
    if (clearSince === null) { hidden = clearAt === null ? 0 : (slideAt > clearAt ? slideAt : t) - clearAt; clearSince = t; }
    clearAt = t;
    if (seen.ball) {
      goneAt = null; ballAt = t; ballSince ??= t;
      if (!(armed && based) && t - ballSince >= STEADY) { armed = based = true; return 'ready'; }
    } else {
      ballSince = null;
      if (!seen.gone) goneAt = null;
      else if (armed && goneAt === null) goneAt = t;
      else if (armed) {                                                 // two looks in a row, so one odd frame decides nothing
        armed = false;
        return (slideAt > ballAt ? slideAt : goneAt) - ballAt <= QUICK ? 'hit' : 'removed';
      }
    }
    return null;
  }
  // Could a club have left this mark, first seen at `since`?
  function struck(since) {
    if (!green) return true;
    if (here) return false;
    return (clearSince === null ? clearAt === null ? 0 : since - clearAt : last - clearSince < 1500 ? hidden : 0) <= QUICK;
  }
  return { learn, push, struck, get ball() { return here; }, get set() { return armed && here; }, get stray() { return stray; }, get left() { return armed && !here; }, get knows() { return !!green; } };
}
if (typeof module !== 'undefined') module.exports = HitWatch;
