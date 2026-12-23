// Strike detection for the mat camera. Pure JS (no DOM), runs on small RGBA frames (about 160x120) in well under a millisecond.
//
// What counts as a strike: the mat shows a LASTING COLOUR change next to the ball spot (not merely darker: shadows, a passing club
// and exposure flicker change brightness but not colour), after a burst of motion or after the ball spot itself changed.
// A practice swing makes the same motion but leaves no colour mark, so it is reported as 'practice' and ignored.
//
//   const d = StrikeDet({ W: 160, H: 120, ball: {x, y}, roi: 35 });
//   d.setBase(px);              // clean mat frame
//   const ev = d.push(px, tMs); // call per frame; returns null or { type: 'swing' | 'strike' | 'practice', ... }
//
// ev.type 'strike' carries ev.mask (Uint8Array W*H of colour-changed pixels) for Sim.analyzeMark(mask, W, H, ball, targetDeg).
function StrikeDet(opt) {
  const W = opt.W, H = opt.H, o = Object.assign({
    ball: { x: W / 2, y: H / 2 }, roi: 35,
    motionThr: 28,        // brightness change between frames that counts as motion (0-255 scale after gain correction)
    burst: 0.08,          // share of the zone in motion that starts a swing
    chromaThr: 9,        // chromaticity distance (x255) from the clean mat that counts as a colour change
    minLum: 12,           // darker pixels have unreliable colour (below 40 the colour threshold also rises)
    long: 0,              // half-length of the mat along x in px when the view is rectified: marks may then run to its ends
    markMin: 0.012,       // share of the zone that must be changed to call it a mark
    markMax: 0.35,        // more than this is a shadow or a person, not a mark
    edgeMax: 0.12,        // a mark sits near the ball; a body or shadow runs out to the edge of the zone
    nearMax: 0.8,         // the changed area's centre must be within this many roi of the ball
    fillMin: 0.35,        // the changed blob must fill this much of its bounding box (ellipse-ish, not scattered)
    sizeMax: 1.5,         // blob width/height limit, in roi
    lumThr: 26,           // brightness change from the clean mat (after exposure correction) that also counts, for dark-to-light mats
    useLum: true,
    persistMs: 160,       // the mark must still be there this long after the motion settles
    quietMs: 450,         // motion this quiet for this long ends a swing
    maxSwingMs: 3500,
    mcMax: 2.0,           // motion history: a pixel that was moving over several recent frames is body/club, not a mark (a mark appears in one jump)
    mcDecay: 0.9,
    adapt: 0.04,          // how fast the clean-mat reference follows quiet changes (per frame)
    slowCore: 0.3,        // slow strikes (chips/putts): share of the ball core that changed from the clean mat
  }, opt);
  // Calibration slider: 60 keeps the tuned thresholds, lower reacts to fainter marks.
  o.chromaThr *= (o.thr || 60) / 60; o.lumThr *= (o.thr || 60) / 60;
  let clear = 0, lastSc = null, base = null, prevL = null, velvet = 0, state = 'idle', tSwing = 0, quietSince = 0, markSince = 0, bestMask = null, bestN = 0, calm = 0, calmFrom = 0;
  let lastMotion = 0, lastFrameTime = -Infinity;
  const sampleIdx = [];
  for (let k = 0; k < 96; k++) sampleIdx.push(((k * 7919) % (W * H)) | 0);       // fixed pseudo-random pixels for exposure tracking
  const mc = new Float32Array(W * H);                                              // per-pixel recent-motion score (leaky count of moving frames)
  let bc = null;                                                                   // base chromaticity (r,g as 0-255) and mean brightness per pixel
  const zr = o.roi * (o.zoneK || 1.15), Z = { x0: Math.max(0, (o.ball.x - (o.long || zr)) | 0), x1: Math.min(W, (o.ball.x + (o.long || zr)) | 0), y0: Math.max(0, (o.ball.y - zr) | 0), y1: Math.min(H, (o.ball.y + zr) | 0) };
  const median = a => { a.sort((x, y) => x - y); return a[a.length >> 1]; };

  // Stable color can persist while a moving shadow changes brightness.
  const colorAge=new Uint8Array(W*H);
  const green = i => { const r = bc[i * 3], g = bc[i * 3 + 1]; return g - Math.max(r, 255 - r - g); };
  function setBase(px) {
    colorAge.fill(0);
    lastMotion = 0; lastFrameTime = -Infinity;
    base = new Uint8ClampedArray(px); prevL = null; bc = new Float32Array(W * H * 3);
    for (let i = 0; i < W * H; i++) { const j = i * 4, s = px[j] + px[j + 1] + px[j + 2] + 1; bc[i * 3] = px[j] * 255 / s; bc[i * 3 + 1] = px[j + 1] * 255 / s; bc[i * 3 + 2] = s / 3; }
    const greens = [];
    for (let y = Z.y0; y < Z.y1; y += 3) for (let x = Z.x0; x < Z.x1; x += 3) greens.push(green(y * W + x));
    velvet = greens.length ? median(greens) : 0;
    state = 'idle'; markSince = 0; bestMask = null; bestN = 0; calm = 0; clear = 0; mc.fill(0);
  }

  // brightness ratio between this frame and the base, from sample pixels outside the zone (auto-exposure and flicker)
  function gainVs(px) {
    const r = [];
    for (const i of sampleIdx) { const x = i % W, y = (i / W) | 0; if (x >= Z.x0 && x < Z.x1 && y >= Z.y0 && y < Z.y1) continue; const b = bc[i * 3 + 2]; if (b > 30) r.push(((px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2]) / 3) / b); }
    return r.length > 8 ? median(r) : 1;
  }

  // motion / colour-change / ball-core measures for the zone around the ball
  function scan(px, gain) {
    let n = 0, moved = 0, colored = 0, coreN = 0, coreCh = 0;
    const mask = new Uint8Array(W * H), rc = Math.max(3, o.roi * 0.35);
    for (let y = Z.y0; y < Z.y1; y++) for (let x = Z.x0; x < Z.x1; x++) {
      const i = y * W + x, j = i * 4, s = px[j] + px[j + 1] + px[j + 2] + 1, lum = s / 3; n++;
      const dimmer = Math.max(.35, Math.min(1, bc[i * 3 + 2] / 150));          // a mark is a share of the mat's own brightness, so thresholds shrink in a dim room
      const dl = prevL ? Math.abs(lum / gain - prevL[i]) : 0; if (dl > o.motionThr * dimmer) moved++;
      mc[i] = mc[i] * o.mcDecay + (dl > o.motionThr * 0.6 * dimmer ? 1 : 0);
      const still = dl <= o.motionThr * 0.5 * dimmer && mc[i] < o.mcMax;                // pixels still moving, or that moved over several recent frames, can't be a mark (club, arms, body)
      let ch = false;
      const dark = Math.min(lum, bc[i * 3 + 2]);                                    // colour is noise on black, such as the mat's printed lines
      if (dark > o.minLum) ch = Math.abs(px[j] * 255 / s - bc[i * 3]) + Math.abs(px[j + 1] * 255 / s - bc[i * 3 + 1]) > o.chromaThr * Math.max(1, 40 / dark);
      colorAge[i]=ch?Math.min(255,colorAge[i]+1):0;
      // On a green mat only the green can take a mark. A ball that was hit away changes colour too.
      if (velvet > 12 && bc[i * 3 + 2] > 60 && green(i) < velvet * 0.35) { colorAge[i] = 0; ch = false; }
      else if (ch && (lum < 40 ? still && colorAge[i]>=3 : still || colorAge[i]>=3)) { mask[i] = 1; colored++; }
      else if (!ch && still && o.useLum && Math.abs(lum / gain - bc[i * 3 + 2]) > o.lumThr * dimmer) mask[i] = 2;
      const dx = x - o.ball.x, dy = y - o.ball.y;
      if (dx * dx + dy * dy <= rc * rc) { coreN++; if (ch || Math.abs(lum / gain - bc[i * 3 + 2]) > o.motionThr * 1.2 * dimmer) coreCh++; }
    }
    // Prefer a visible color stripe over brightness-only changes from a
    // moving shadow. Retain brightness detection for single-color velvet.
    const useBrightness = colored < n * o.markMin;
    for (let i = 0; i < mask.length; i++) if (mask[i] === 2) mask[i] = useBrightness ? 1 : 0;
    // A shaft crossing the reference frame leaves a thin line connected
    // to the stripe. Reject narrow runs before measuring its bounding box.
    const thick = new Uint8Array(W * H);
    for (let y = Z.y0 + 1; y < Z.y1 - 1; y++) for (let x = Z.x0 + 1; x < Z.x1 - 1; x++) {
      const i = y * W + x;
      if (mask[i] && mask[i-1] && mask[i+1] && mask[i-W] && mask[i+W]) thick[i] = 1;
    }
    // denoise: keep a changed pixel only if at least 4 of its 8 neighbours changed too, then measure the blob
    const clean = new Uint8Array(W * H); let cnt = 0, sx = 0, sy = 0, edge = 0, bx0 = W, bx1 = 0, by0 = H, by1 = 0; let hue = 0; const er = (o.long ? Z.y1 - Z.y0 : Z.x1 - Z.x0) * 0.5 * 0.8, ex = (Z.x0 + Z.x1) / 2, ey = (Z.y0 + Z.y1) / 2;
    for (let y = Z.y0 + 1; y < Z.y1 - 1; y++) for (let x = Z.x0 + 1; x < Z.x1 - 1; x++) {
      const i = y * W + x; if (!mask[i] || !(thick[i] || thick[i-1] || thick[i+1] || thick[i-W] || thick[i+W])) continue;
      if (mask[i - 1] + mask[i + 1] + mask[i - W] + mask[i + W] + mask[i - W - 1] + mask[i - W + 1] + mask[i + W - 1] + mask[i + W + 1] >= 4) clean[i] = 1;
    }
    // Drop specks far smaller than the biggest patch: one noisy pixel group would stretch the bounding box.
    // Patches up to 3 px apart count as one, since a printed line can cross the mark.
    const patches = [], todo = clean.slice();
    for (let i = 0; i < todo.length; i++) if (todo[i]) {
      const p = [i]; todo[i] = 0;
      for (let q = 0; q < p.length; q++) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const m = p[q] + dy * W + dx; if (todo[m]) { todo[m] = 0; p.push(m); } }
      patches.push(p);
    }
    const least = 0.1 * Math.max(0, ...patches.map(p => p.length));
    for (const p of patches) for (const i of p) {
      if (p.length < least) { clean[i] = 0; continue; }
      const x = i % W, y = (i / W) | 0;
      cnt++; sx += x; sy += y; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; if ((!o.long && Math.abs(x - ex) > er) || Math.abs(y - ey) > er) edge++;
      { const j = i * 4, L = (px[j] + px[j + 1] + px[j + 2]) / 3 + 1, B = bc[i * 3], G = bc[i * 3 + 1]; if (G - Math.max(B, 255 - B - G) > 12 && (px[j + 1] - Math.max(px[j], px[j + 2])) * 85 / L > 0.8 * (G - Math.max(B, 255 - B - G))) hue++; }
    }
    const near = cnt ? Math.hypot((sx / cnt - o.ball.x) / (o.long || o.roi), (sy / cnt - o.ball.y) / o.roi) : 9;
    if (o.long) n *= Math.min(1, zr / o.long);                                   // keep every share relative to the same area
    return { motion: moved / (n || 1), marked: cnt / (n || 1), mask: clean, core: coreCh / (coreN || 1), edge: cnt ? edge / cnt : 0, near, fill: cnt ? cnt / ((bx1 - bx0 + 1) * (by1 - by0 + 1)) : 0, size: cnt ? Math.max((bx1 - bx0 + 1) / (o.long || o.roi), (by1 - by0 + 1) / o.roi) : 0,
      green: cnt > 0 && hue > cnt * 0.7 };                                        // brushed velvet stays green; a club, ball or shoe does not
  }

  function push(px, t) {
    if (!base) { setBase(px); return null; }
    const gain = gainVs(px), sc = scan(px, gain); lastSc = sc; const ev = step(t, sc);
    lastMotion = sc.motion; lastFrameTime = t;
    // between swings the reference follows slow changes (light, a golfer standing still) so only abrupt, lasting, mark-shaped changes count
    if (state === 'idle' && sc.motion < 0.01 && !(sc.marked > o.markMin && sc.marked < o.markMax && sc.edge < o.edgeMax && sc.near < o.nearMax && sc.fill > o.fillMin && sc.size < o.sizeMax)) {
      const a = o.adapt;
      for (let y = Z.y0; y < Z.y1; y++) for (let x = Z.x0; x < Z.x1; x++) { const i = y * W + x, j = i * 4, s3 = px[j] + px[j + 1] + px[j + 2] + 1;
        bc[i * 3] += (px[j] * 255 / s3 - bc[i * 3]) * a; bc[i * 3 + 1] += (px[j + 1] * 255 / s3 - bc[i * 3 + 1]) * a; bc[i * 3 + 2] += (s3 / 3 / gain - bc[i * 3 + 2]) * a; }
    }
    if (!prevL) prevL = new Float32Array(W * H);
    for (let y = Z.y0; y < Z.y1; y++) for (let x = Z.x0; x < Z.x1; x++) { const i = y * W + x, j = i * 4; prevL[i] = ((px[j] + px[j + 1] + px[j + 2]) / 3) / gain; }
    return ev;
  }

  function step(t, sc) {
    const hasMark = sc.marked > o.markMin && sc.marked < o.markMax && sc.edge < o.edgeMax && sc.near < o.nearMax && sc.fill > o.fillMin && sc.size < o.sizeMax;
    if (state === 'done') {                                                         // one strike per mark: wait for it to clear (or setBase) before listening again
      if (!hasMark) { if (++clear >= 15) { state = 'idle'; clear = 0; } } else clear = 0;
      return null;
    }
    if (state === 'idle') {
      // Fast cameras split motion across successive frames. Require two
      // substantial changes within one ordinary camera interval.
      const sustained = t > lastFrameTime && t - lastFrameTime <= 50 &&
        Math.min(lastMotion, sc.motion) > o.burst / 2;
      if (sc.motion > o.burst || sustained) { state = 'swing'; tSwing = t; quietSince = 0; markSince = 0; bestMask = null; bestN = 0; return { type: 'swing', t }; }
      // slow strike: the ball spot changed colour from the clean mat and then stayed put
      if (hasMark && (sc.core > o.slowCore || (o.long && sc.green)) && sc.motion < 0.01) { if (!calm) calmFrom = t; if (++calm >= 4) { calm = 0; state = 'done'; return { type: 'strike', t, since: calmFrom, mask: sc.mask, slow: true }; } } else calm = 0;
      return null;
    }
    if (hasMark) {
      markSince ||= t;
      if (sc.marked > bestN) { bestN = sc.marked; bestMask = sc.mask; }
    } else markSince = 0;
    if (sc.motion < 0.01) quietSince ||= t; else quietSince = 0;
    if (markSince && t - markSince >= o.persistMs) { state = 'done'; clear = 0; return { type: 'strike', t, since: markSince, mask: bestMask || sc.mask, slow: false }; }
    if ((quietSince && t - quietSince > o.quietMs) || t - tSwing > o.maxSwingMs) { state = 'idle'; return { type: 'practice', t }; }
    return null;
  }

  // The view was realigned to a mat that slid: frames from before no longer compare, the clean reference still does.
  function realign() { prevL = null; mc.fill(0); colorAge.fill(0); markSince = quietSince = 0; bestMask = null; bestN = 0; }

  return { setBase, push, realign, opt: o, get state() { return state; }, get last() { return lastSc; } };
}
if (typeof module !== 'undefined') module.exports = StrikeDet;
