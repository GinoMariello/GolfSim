// Reading the number/letter printed on a club sole from camera pixels. Needs sim.js (Sim.clubFromText) and, at run time,
// Tesseract.js (loaded on demand). No DOM state of its own, so club_test.html can drive it with synthetic soles.

let _ocr = null;
async function getOcr() {           // Tesseract.js (Apache-2.0), loaded when a mat camera starts
  if (_ocr) return _ocr;
  if (!window.Tesseract) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'; sc.onload = res; sc.onerror = rej; document.head.append(sc); });
  _ocr = await Tesseract.createWorker('eng');
  await _ocr.setParameters({ tessedit_char_whitelist: '0123456789PSWAGLDH.' });
  return _ocr;
}

// 4-connected blobs of a binary image.
function blobs(bin, w, h) {
  const lab = new Int32Array(w * h).fill(-1), out = [], stack = [];
  for (let s = 0; s < w * h; s++) {
    if (!bin[s] || lab[s] >= 0) continue;
    const id = out.length, c = { area: 0, x0: w, y0: h, x1: 0, y1: 0, pix: [] };
    stack.push(s); lab[s] = id;
    while (stack.length) {
      const p = stack.pop(), x = p % w, y = (p / w) | 0;
      c.area++; c.pix.push(p);
      if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
      if (x > 0 && bin[p - 1] && lab[p - 1] < 0) { lab[p - 1] = id; stack.push(p - 1); }
      if (x < w - 1 && bin[p + 1] && lab[p + 1] < 0) { lab[p + 1] = id; stack.push(p + 1); }
      if (y > 0 && bin[p - w] && lab[p - w] < 0) { lab[p - w] = id; stack.push(p - w); }
      if (y < h - 1 && bin[p + w] && lab[p + w] < 0) { lab[p + w] = id; stack.push(p + w); }
    }
    out.push(c);
  }
  return out;
}

// Grow (r > 0) or shrink (r < 0) a binary image with a square window.
function morph(bin, w, h, r) {
  const grow = r > 0, k = Math.abs(r), tmp = new Uint8Array(w * h), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = grow ? 0 : 1;
    for (let d = -k; d <= k; d++) { const xx = Math.min(w - 1, Math.max(0, x + d)); if (grow ? bin[y * w + xx] : !bin[y * w + xx]) { v = grow ? 1 : 0; break; } }
    tmp[y * w + x] = v;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = grow ? 0 : 1;
    for (let d = -k; d <= k; d++) { const yy = Math.min(h - 1, Math.max(0, y + d)); if (grow ? tmp[yy * w + x] : !tmp[yy * w + x]) { v = grow ? 1 : 0; break; } }
    out[y * w + x] = v;
  }
  return out;
}

// rgba: RGBA pixels of the cropped object; core: Uint8Array(iw*ih), 1 where the object is (rim trimmed).
// Returns a canvas with the marking as black ink on white, scaled to a standard size, or null if there's no marking.
function markingPicture(rgba, iw, ih, core) {
  // 1. calm sensor noise: 3x3 mean on each colour channel
  const chans = [0, 1, 2].map(c => {
    const a = new Float32Array(iw * ih), t = new Float32Array(iw * ih);
    for (let y = 0; y < ih; y++) for (let x = 0; x < iw; x++) { const x0 = Math.max(0, x - 1), x1 = Math.min(iw - 1, x + 1); t[y * iw + x] = (rgba[(y * iw + x0) * 4 + c] + rgba[(y * iw + x) * 4 + c] + rgba[(y * iw + x1) * 4 + c]) / 3; }
    for (let y = 0; y < ih; y++) for (let x = 0; x < iw; x++) { const y0 = Math.max(0, y - 1), y1 = Math.min(ih - 1, y + 1); a[y * iw + x] = (t[y0 * iw + x] + t[y * iw + x] + t[y1 * iw + x]) / 3; }
    return a;
  });
  // 2+3. ink = clearly lighter or darker than the sole *around each pixel* (glare and gradients don't count as ink).
  // Two passes: the first finds ink roughly; the second re-measures the sole's brightness from non-ink pixels only, so a
  // dark character can't drag the estimate down and make a halo of bright sole look like ink.
  const localBg = (weight, g) => {
    const W1 = iw + 1, I1 = new Float64Array(W1 * (ih + 1)), I0 = new Float64Array(W1 * (ih + 1)), R = 32, bg = new Float32Array(iw * ih);
    for (let y = 0; y < ih; y++) {
      let r1 = 0, r0 = 0;
      for (let x = 0; x < iw; x++) {
        const c = weight[y * iw + x]; r1 += c ? g[y * iw + x] : 0; r0 += c;
        I1[(y + 1) * W1 + x + 1] = I1[y * W1 + x + 1] + r1; I0[(y + 1) * W1 + x + 1] = I0[y * W1 + x + 1] + r0;
      }
    }
    const total0 = I0[W1 * (ih + 1) - 1], global = total0 > 0 ? I1[W1 * (ih + 1) - 1] / total0 : 128;
    for (let y = 0; y < ih; y++) for (let x = 0; x < iw; x++) {
      let v = global;
      for (const r of [R, R * 3]) {                          // deep inside a thick stroke nothing bare is nearby: look further out
        const xa = Math.max(0, x - r), xb = Math.min(iw, x + r + 1), ya = Math.max(0, y - r), yb = Math.min(ih, y + r + 1);
        const s0 = I0[yb * W1 + xb] - I0[ya * W1 + xb] - I0[yb * W1 + xa] + I0[ya * W1 + xa];
        if (s0 > 200) { v = (I1[yb * W1 + xb] - I1[ya * W1 + xb] - I1[yb * W1 + xa] + I1[ya * W1 + xa]) / s0; break; }
      }
      bg[y * iw + x] = v;
    }
    return bg;
  };
  // colour distance from the sole's local colour, so paint that matches the metal's brightness still shows up
  const bgs = weight => chans.map(c => localBg(weight, c));
  const inkFrom = (bg, mask) => {
    const dev = i => (Math.abs(chans[0][i] - bg[0][i]) + Math.abs(chans[1][i] - bg[1][i]) + Math.abs(chans[2][i] - bg[2][i])) / 2, devs = [];
    for (let y = 0; y < ih; y += 3) for (let x = 0; x < iw; x += 3) if (mask[y * iw + x]) devs.push(dev(y * iw + x));
    if (devs.length < 40) return null;
    devs.sort((a, b) => a - b);
    const thr = Math.max(11, devs[devs.length >> 1] * 1.4826 * 3.2), out = new Uint8Array(iw * ih);
    for (let i = 0; i < iw * ih; i++) out[i] = core[i] && dev(i) > thr ? 1 : 0;
    return out;
  };
  const first = inkFrom(bgs(core), core);
  if (!first) return null;
  const near = morph(first, iw, ih, 7), sole = new Uint8Array(iw * ih);        // ink and a margin around it are left out
  for (let i = 0; i < iw * ih; i++) sole[i] = core[i] && !near[i] ? 1 : 0;
  let ink = inkFrom(bgs(sole), sole);
  if (!ink) return null;
  // 4. bridge hairline gaps from wear, then keep only blobs that look like characters (drops specks and scratches)
  ink = morph(morph(ink, iw, ih, -3), iw, ih, 3);                           // opening: erases scratches up to ~6 px wide (character strokes are much thicker)
  ink = morph(morph(ink, iw, ih, 2), iw, ih, -2);                           // closing: bridges gaps up to ~4 px, keeps counters
  const bl = blobs(ink, iw, ih).filter(b => b.area >= 30);
  if (!bl.length) return null;
  const digit = bl.filter(b => { const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1; return w / h >= 0.2 && w / h <= 1.8 && b.area > 0.15 * w * h; });
  const ref = (digit.length ? digit : bl).reduce((a, b) => (b.area > a.area ? b : a));
  const rh = ref.y1 - ref.y0 + 1;
  const keep = bl.filter(b => { const h = b.y1 - b.y0 + 1; return h >= 0.45 * rh && h <= 1.4 * rh && b.area >= 0.08 * ref.area; });
  const kx0 = Math.min(...keep.map(b => b.x0)), kx1 = Math.max(...keep.map(b => b.x1)), kbase = Math.max(...keep.map(b => b.y1));
  for (const b of bl) {                                                  // a period between characters (lofts like 10.5)
    if (keep.includes(b)) continue;
    const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1;
    if (b.x0 > kx0 && b.x1 < kx1 && b.y1 >= kbase - 0.2 * rh && w / h > 0.5 && w / h < 2 && b.area > 0.03 * ref.area && h < 0.3 * rh) keep.push(b);
  }
  if (!keep.length) return null;
  const x0 = Math.min(...keep.map(b => b.x0)), x1 = Math.max(...keep.map(b => b.x1)), y0 = Math.min(...keep.map(b => b.y0)), y1 = Math.max(...keep.map(b => b.y1));
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  // 5. draw black on white at a standard text height with a margin
  const small = document.createElement('canvas'); small.width = bw; small.height = bh;
  const sc = small.getContext('2d'), sd = sc.createImageData(bw, bh);
  for (let i = 0; i < sd.data.length; i += 4) { sd.data[i] = sd.data[i + 1] = sd.data[i + 2] = 255; sd.data[i + 3] = 255; }
  for (const b of keep) for (const p of b.pix) { const o = (((p / iw) | 0) - y0) * bw * 4 + ((p % iw) - x0) * 4; sd.data[o] = sd.data[o + 1] = sd.data[o + 2] = 0; }
  sc.putImageData(sd, 0, 0);
  const scale = 110 / bh, M = 60, out = document.createElement('canvas');
  out.width = Math.round(bw * scale) + 2 * M; out.height = 110 + 2 * M;
  const oc = out.getContext('2d'); oc.fillStyle = '#fff'; oc.fillRect(0, 0, out.width, out.height);
  oc.imageSmoothingQuality = 'high'; oc.drawImage(small, 0, 0, bw, bh, M, M, Math.round(bw * scale), 110);
  out.charCount = keep.filter(b => (b.y1 - b.y0 + 1) >= 0.45 * rh).length;     // characters (not the period)
  return out;
}


// Where on the object does something character-like sit? Looks for small marks that stand out from their surroundings
// (not long thin lines like grooves, not solid round droplets), joins neighbours of similar height into groups, ranks them.
// Returns boxes {x0,y0,x1,y1} in the picture's pixels, best first.
function findMarkSpots(rgba, iw, ih, core) {
  const g = new Float32Array(iw * ih), W1 = iw + 1, I = new Float64Array(W1 * (ih + 1)), N = new Float64Array(W1 * (ih + 1));
  for (let i = 0; i < iw * ih; i++) g[i] = 0.3 * rgba[i * 4] + 0.59 * rgba[i * 4 + 1] + 0.11 * rgba[i * 4 + 2];
  for (let y = 0; y < ih; y++) { let a = 0, n = 0; for (let x = 0; x < iw; x++) { const k = y * iw + x; a += core[k] ? g[k] : 0; n += core[k]; I[(y + 1) * W1 + x + 1] = I[y * W1 + x + 1] + a; N[(y + 1) * W1 + x + 1] = N[y * W1 + x + 1] + n; } }
  const R = 22, dev = new Float32Array(iw * ih), vals = [];
  for (let y = 0; y < ih; y++) for (let x = 0; x < iw; x++) {
    const k = y * iw + x; if (!core[k]) continue;
    const xa = Math.max(0, x - R), xb = Math.min(iw, x + R + 1), ya = Math.max(0, y - R), yb = Math.min(ih, y + R + 1);
    const n = N[yb * W1 + xb] - N[ya * W1 + xb] - N[yb * W1 + xa] + N[ya * W1 + xa]; if (n < 50) continue;
    dev[k] = Math.abs(g[k] - (I[yb * W1 + xb] - I[ya * W1 + xb] - I[yb * W1 + xa] + I[ya * W1 + xa]) / n);
    if ((x + y) % 5 === 0) vals.push(dev[k]);
  }
  if (vals.length < 40) return [];
  vals.sort((a, b) => a - b);
  const thr = Math.max(22, vals[vals.length >> 1] * 1.4826 * 4), bin = new Uint8Array(iw * ih);
  for (let i = 0; i < iw * ih; i++) bin[i] = core[i] && dev[i] > thr ? 1 : 0;
  const cl = morph(morph(bin, iw, ih, 2), iw, ih, -2);                           // join a character's broken strokes
  const cand = blobs(cl, iw, ih).map(b => ({ ...b, w: b.x1 - b.x0 + 1, h: b.y1 - b.y0 + 1 })).filter(b => {
    const asp = b.w / b.h, fill = b.area / (b.w * b.h);
    if (b.h < 14 || b.h > 0.5 * ih || b.w > 0.5 * iw) return false;           // too small (specks) or too big (the club itself)
    if (asp > 2.2 || asp < 0.12) return false;                                  // long thin = groove / edge
    if (fill > 0.82 && asp > 0.4) return false;                                 // solid disc or block = droplet / reflection
    return fill > 0.12;
  });
  const groups = [];
  for (const b of cand.sort((a, c) => a.x0 - c.x0)) {                           // neighbours of similar height and level form a group
    const gr = groups.find(q => Math.abs(q.h - b.h) < 0.5 * q.h && Math.abs((q.y0 + q.y1) - (b.y0 + b.y1)) < 0.7 * q.h && b.x0 - q.x1 < 1.2 * q.h && b.x1 > q.x0 - 1.2 * q.h);
    if (gr) { gr.x0 = Math.min(gr.x0, b.x0); gr.x1 = Math.max(gr.x1, b.x1); gr.y0 = Math.min(gr.y0, b.y0); gr.y1 = Math.max(gr.y1, b.y1); gr.n++; gr.h = gr.y1 - gr.y0 + 1; gr.area += b.area; }
    else groups.push({ x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, h: b.h, n: 1, area: b.area });
  }
  // rank: 1-4 similar characters beat lone odd shapes; stronger contrast and bigger size help. Short engraved text on a sole is 1-4 chars.
  // Outline prior: stamped numbers sit in a band just inside the club's outline (not at the very rim, not mid-face), so
  // measure each mark's distance from the edge and favour that band.
  const dt = new Float32Array(iw * ih); let area = 0, cx = 0, cy = 0;
  for (let i = 0; i < iw * ih; i++) dt[i] = core[i] ? 1e4 : 0;
  for (let y = 0; y < ih; y++) for (let x = 0; x < iw; x++) { const k = y * iw + x; if (!dt[k]) continue; dt[k] = Math.min(dt[k], x ? dt[k - 1] + 1 : 1, y ? dt[k - iw] + 1 : 1, x && y ? dt[k - iw - 1] + 1.4 : 1, x < iw - 1 && y ? dt[k - iw + 1] + 1.4 : 1); }
  for (let y = ih - 1; y >= 0; y--) for (let x = iw - 1; x >= 0; x--) { const k = y * iw + x; if (!dt[k]) continue; dt[k] = Math.min(dt[k], x < iw - 1 ? dt[k + 1] + 1 : 1, y < ih - 1 ? dt[k + iw] + 1 : 1, x < iw - 1 && y < ih - 1 ? dt[k + iw + 1] + 1.4 : 1, x && y < ih - 1 ? dt[k + iw - 1] + 1.4 : 1); area += 1; cx += x; cy += y; }
  if (!area) return [];
  cx /= area; cy /= area;
  const scale = Math.sqrt(area), band = d => Math.exp(-((((d / scale) - 0.14) / 0.12) ** 2)) + 0.25;
  const out = groups.filter(q => q.n <= 5).map(q => ({ ...q, score: q.area * (q.n >= 2 ? 1.5 : 1) * band(dt[((q.y0 + q.y1) >> 1) * iw + ((q.x0 + q.x1) >> 1)]) })).sort((a, b) => b.score - a.score).slice(0, 4);
  // Fallback: nothing character-like stood out, so look at windows spaced round the inner band, best-prior first.
  const win = Math.round(0.2 * scale), ring = [];
  for (let a = 0; a < 12; a++) {
    const ang = a * Math.PI / 6; let best = null;
    for (let r = 0; r < Math.max(iw, ih); r += 3) {                              // walk out from the centre to the edge along this direction
      const x = Math.round(cx + Math.cos(ang) * r), y = Math.round(cy + Math.sin(ang) * r);
      if (x < 0 || y < 0 || x >= iw || y >= ih || !core[y * iw + x]) break;
      if (dt[y * iw + x] >= 0.14 * scale) best = [x, y];
    }
    if (best) ring.push({ x0: best[0] - win / 2, x1: best[0] + win / 2, y0: best[1] - win / 2, y1: best[1] + win / 2, h: win, n: 1, area: 0, score: 0 });
  }
  return out.concat(ring.slice(0, 12)).slice(0, 8);
}

// The reader occasionally stalls on an odd picture. Give it a few seconds, then restart it so club reading never freezes.
async function recognizeWithin(w, img, ms) {
  let timer; const timeout = new Promise(r => { timer = setTimeout(() => r(null), ms); });
  const res = await Promise.race([w.recognize(img), timeout]);
  clearTimeout(timer);
  if (res === null) { try { _ocr = null; await w.terminate(); } catch {} return null; }
  return res;
}

// Read a marking picture. Digits come first (most clubs are numbered, and a clean 5 can look like an S), with a
// digits-only dictionary; letters (P, S, W, H, D...) are tried when that doesn't explain every character. Tilted
// tries cover a club held at an angle.
async function readMarking(pic) {
  let w = await getOcr();
  const tilted = deg => {
    if (!deg) return pic;
    const src = document.createElement('canvas'); src.width = pic.width; src.height = pic.height;
    const c = src.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, src.width, src.height);
    c.translate(src.width / 2, src.height / 2); c.rotate(deg * Math.PI / 180); c.drawImage(pic, -pic.width / 2, -pic.height / 2);
    return src;
  };
  // the last two attempts handle a sole held upside down
  const DIGITS = '0123456789.', ALL = '0123456789PSWAGLDH.';
  for (const [deg, psm, list] of [[0, '7', DIGITS], [0, '7', ALL], [0, '8', ALL], [-9, '7', DIGITS], [-9, '7', ALL], [9, '7', DIGITS], [9, '7', ALL], [180, '7', DIGITS], [180, '7', ALL]]) {
    await w.setParameters({ tessedit_pageseg_mode: psm, tessedit_char_whitelist: list });
    const res = await recognizeWithin(w, tilted(deg), 6000);
    if (!res) { w = await getOcr(); continue; }                                           // stalled: fresh reader, next attempt
    const text = res.data.text.trim(), len = text.replace(/[\s.]/g, '').length;
    if (list === DIGITS && (len < (pic.charCount || 1) || res.data.confidence < 65)) continue;     // digits can't explain all the characters
    const club = text.replace(/\s/g, '').length <= 5 ? Sim.clubFromText(text) : null;     // sole labels are short
    if (club) return club;
  }
  return null;
}


// A tight box from the text detector needs far less processing than a whole club: grey, remove the slow brightness gradient,
// split ink from metal with Otsu (ink = the smaller side), draw it black on white at a standard height.
function boxPicture(rgba, w, h) {
  const g = new Float32Array(w * h), bg = new Float32Array(w * h), R = Math.max(4, Math.round(h / 5));
  for (let i = 0; i < w * h; i++) g[i] = 0.3 * rgba[i * 4] + 0.59 * rgba[i * 4 + 1] + 0.11 * rgba[i * 4 + 2];
  const tmp = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { let a = 0; for (let x = -R; x < w + R; x++) { const add = Math.min(w - 1, Math.max(0, x + R)), sub = Math.min(w - 1, Math.max(0, x - R - 1)); a += g[y * w + add] - (x > -R ? g[y * w + sub] : 0); if (x >= 0 && x < w) tmp[y * w + x] = a / (2 * R + 1); } }
  for (let x = 0; x < w; x++) { let a = 0; for (let y = -R; y < h + R; y++) { const add = Math.min(h - 1, Math.max(0, y + R)), sub = Math.min(h - 1, Math.max(0, y - R - 1)); a += tmp[add * w + x] - (y > -R ? tmp[sub * w + x] : 0); if (y >= 0 && y < h) bg[y * w + x] = a / (2 * R + 1); } }
  const v = new Float32Array(w * h); let mean = 0; for (let i = 0; i < w * h; i++) { v[i] = g[i] - bg[i]; mean += v[i]; } mean /= w * h;
  let sd = 0; for (let i = 0; i < w * h; i++) sd += (v[i] - mean) ** 2; sd = Math.sqrt(sd / (w * h)) || 1;
  // Try both polarities (ink darker or lighter than the metal) at a few strictness levels; keep the picture that looks most like text:
  // 1-4 character-sized blobs of similar height that don't hug the border and cover a modest share of the box.
  let best = null;
  for (const pol of [-1, 1]) for (const k of [0.7, 1.1, 1.6]) {
    let ink = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) ink[i] = pol * (v[i] - mean) > k * sd ? 1 : 0;
    ink = morph(morph(ink, w, h, -1), w, h, 1); ink = morph(morph(ink, w, h, 2), w, h, -2);
    const bl = blobs(ink, w, h).filter(b => b.area >= 0.004 * w * h && (b.y1 - b.y0) >= 0.22 * h && !((b.x0 === 0 || b.y0 === 0 || b.x1 === w - 1 || b.y1 === h - 1) && (b.x1 - b.x0 > 0.75 * w || b.y1 - b.y0 > 0.8 * h)));
    if (!bl.length || bl.length > 6) continue;
    const hs = bl.map(b => b.y1 - b.y0 + 1), top = Math.max(...hs), tall = bl.filter(b => (b.y1 - b.y0 + 1) >= 0.6 * top), area = bl.reduce((n, b) => n + b.area, 0) / (w * h);
    if (area > 0.55) continue;
    const touching = bl.filter(b => b.x0 === 0 || b.y0 === 0 || b.x1 === w - 1 || b.y1 === h - 1).length;
    const score = Math.min(4, tall.length) - 0.5 * Math.abs(tall.length - 2) * 0 - 1.2 * touching - 0.6 * (bl.length - tall.length) - Math.abs(area - 0.2) * 3;
    if (!best || score > best.score) best = { score, bl, tall };
  }
  if (!best) return null;
  const bl = best.bl, x0 = Math.min(...bl.map(b => b.x0)), x1 = Math.max(...bl.map(b => b.x1)), y0 = Math.min(...bl.map(b => b.y0)), y1 = Math.max(...bl.map(b => b.y1)), bw = x1 - x0 + 1, bh = y1 - y0 + 1;
  const small = document.createElement('canvas'); small.width = bw; small.height = bh; const sc = small.getContext('2d'), sdat = sc.createImageData(bw, bh);
  for (let i = 0; i < sdat.data.length; i += 4) { sdat.data[i] = sdat.data[i + 1] = sdat.data[i + 2] = sdat.data[i + 3] = 255; }
  for (const b of bl) for (const p of b.pix) { const o = (((p / w) | 0) - y0) * bw * 4 + ((p % w) - x0) * 4; sdat.data[o] = sdat.data[o + 1] = sdat.data[o + 2] = 0; }
  sc.putImageData(sdat, 0, 0);
  const sc2 = 100 / bh, M = 50, out = document.createElement('canvas'); out.width = Math.round(bw * sc2) + 2 * M; out.height = 100 + 2 * M;
  const oc = out.getContext('2d'); oc.fillStyle = '#fff'; oc.fillRect(0, 0, out.width, out.height); oc.imageSmoothingQuality = 'high'; oc.drawImage(small, 0, 0, bw, bh, M, M, Math.round(bw * sc2), 100);
  out.charCount = best.tall.length;
  return out;
}

// Which way does the text run? Principal axis of the ink (bar-like text), so only a few angles need trying.
function inkAngle(pic) {
  const c = pic.getContext('2d').getImageData(0, 0, pic.width, pic.height).data; let n = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0;
  for (let y = 0; y < pic.height; y += 2) for (let x = 0; x < pic.width; x += 2) if (c[(y * pic.width + x) * 4] < 128) { n++; sx += x; sy += y; xx += x * x; yy += y * y; xy += x * y; }
  if (n < 20) return 0;
  const mx = sx / n, my = sy / n; return 0.5 * Math.atan2(2 * (xy / n - mx * my), (xx / n - mx * mx) - (yy / n - my * my)) * 180 / Math.PI;
}

// Read one text box found by the detector, strictly: the box must hold nothing but a club marking (number, loft, "4H", "5W",
// a lone P/A/G/S/L/D, PW/GW/SW/LW). Brand names and words like "SM6" or "GRIND" don't match, so they can't turn into a club.
// The picture is `pic` from boxPicture (already upright-ish after the detector crop); stamps sit at any angle on a sole, so a few
// angles are tried: the text's own axis first (the picture's own width/height ratio says which), then the usual suspects.
async function readBox(pic, maxTries = 10) {
  let w = await getOcr();
  const OK = /^(\d{1,2}(\.\d)?[HW]?|[PAGSLD]|[PGASL]W)$/, votes = {}, a = Math.round(inkAngle(pic) / 15) * 15, wide = pic.width > pic.height * 1.15;
  const base = wide ? [0, 180] : [90, -90, 0, 180];                                  // a wide picture holds text lying flat
  const angles = [...new Set([...base, a, a + 180, a + 90, a - 90, 30, -30, 150, -150].map(d => ((d + 180) % 360 + 360) % 360 - 180))];
  let tries = 0;
  for (const list of ['0123456789.', '0123456789.HWPAGSLD']) {
    for (const deg of angles.slice(0, list.length > 11 ? 4 : angles.length)) {
      if (tries++ >= maxTries) return null;
      const side = Math.ceil(Math.hypot(pic.width, pic.height)), src = document.createElement('canvas'); src.width = deg % 180 ? side : pic.width; src.height = deg % 180 ? side : pic.height;
      const c = src.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, src.width, src.height);
      c.translate(src.width / 2, src.height / 2); c.rotate(deg * Math.PI / 180); c.drawImage(pic, -pic.width / 2, -pic.height / 2);
      await w.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: list });
      const res = await recognizeWithin(w, src, 3000);
      if (!res) { w = await getOcr(); continue; }
      const text = res.data.text.replace(/\s/g, '');
      if (res.data.confidence >= 85 && text.length >= (pic.charCount || 1) && OK.test(text) && (votes[text] = (votes[text] || 0) + 1) >= 2) { const club = Sim.clubFromText(text); if (club) return club; }
    }
  }
  return null;
}

// The live path: find text with the detector, then read each small box with the neural recognizer. A box counts only if the
// recognizer, left free to read any text, produces exactly a club marking (so "GRIND" or a logo can't be forced into one).
// canvas: a picture of the club (full size). Resolves a club name or null. Stops after about `budgetMs`.
async function readClubFast(canvas, budgetMs = 8000) {
  const t0 = performance.now(), OK = /^(\d{1,2}(\.\d)?[HW]?|[PAGSLD]|[PGASL]W)$/, cands = [], words = [];
  const boxes = (await detectTextTiled(canvas)).filter(b => { const w = b.x1 - b.x0, h = b.y1 - b.y0; return w / h <= 3.6 && h < 0.35 * canvas.height && w < 0.35 * canvas.width; });
  boxes.sort((p, q) => ((p.x1 - p.x0) * (p.y1 - p.y0)) / p.score ** 2 - ((q.x1 - q.x0) * (q.y1 - q.y0)) / q.score ** 2);
  for (const b of boxes.slice(0, 6)) {
    if (performance.now() - t0 > budgetMs) break;
    const m = 0.2 * Math.min(b.y1 - b.y0, 60), a = Math.max(0, b.x0 - m), bb = Math.max(0, b.y0 - m), w = Math.min(canvas.width, b.x1 + m) - a, h = Math.min(canvas.height, b.y1 + m) - bb;
    let best = null;                                                                // the angle at which the recognizer is most sure
    for (const deg of [0, 180, 30, -30, 150, -150, 60, -60, 120, -120, 90, -90]) {   // stamps lie at any angle; the box is axis-aligned, so turn the crop
      const rad = deg * Math.PI / 180, sw = Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad)), sh = Math.abs(w * Math.sin(rad)) + Math.abs(h * Math.cos(rad)), up = Math.min(4, Math.max(1, 96 / Math.min(h, w))), c2 = document.createElement('canvas'); c2.width = Math.round(sw * up); c2.height = Math.round(sh * up);
      const x2 = c2.getContext('2d'); x2.imageSmoothingQuality = 'high'; x2.translate(c2.width / 2, c2.height / 2); x2.rotate(rad);
      x2.drawImage(canvas, a, bb, w, h, -w * up / 2, -h * up / 2, w * up, h * up);
      const r = await recognizeLine(c2), free = r.free.text.replace(/\s/g, '').toUpperCase(), only = r.only.text.replace(/\s/g, '');
      if (free && (!best || r.free.conf > best.conf)) best = { conf: r.free.conf, free, only };
    }
    if (!best) continue;
    // only the box's most confident reading counts, and it must itself be a bare marking: "GRIND" or a half-read word never qualify
    if (best.conf > 0.85 && OK.test(best.free) && best.free === best.only) { const club = Sim.clubFromText(best.free); if (club) cands.push({ club, text: best.free, conf: best.conf }); }
    else if (best.free.length >= 3 && best.conf > 0.5) words.push(best.free);          // a brand word somewhere on the club
  }
  // a candidate that is just a piece of a word seen elsewhere ("6" from "SM6") is not a marking
  const real = cands.filter(c => !words.some(wd => wd.includes(c.text)));
  real.sort((p, q) => q.conf + 0.02 * q.text.length - (p.conf + 0.02 * p.text.length));
  return real.length ? real[0].club : null;
}

// Look for a club held up in the camera frame: whatever is new in view (away from the ball) and big enough.
// source: video element or canvas. px/base: current and clean-mat RGBA at W×H. Resolves {none:true} when nothing is held up,
// else {club} (club may be null if the marking couldn't be read).
async function detectClub(source, px, base, ball, roi, thr, W, H) {
  let n = 0, bx0 = W, by0 = H, bx1 = 0, by1 = 0;
  const changed = (gx, gy) => {
    if (gx < 0 || gy < 0 || gx >= W || gy >= H || (gx - ball.x) ** 2 + (gy - ball.y) ** 2 < (roi + 6) ** 2) return false;
    const i = (gy * W + gx) * 4;
    return Math.abs(px[i] - base[i]) + Math.abs(px[i + 1] - base[i + 1]) + Math.abs(px[i + 2] - base[i + 2]) > thr * 1.5;
  };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (changed(x, y)) { n++; bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y); }
  if (n < W * H * 0.025) return { none: true };
  const vw = source.videoWidth || source.width, vh = source.videoHeight || source.height, sx = vw / W, sy = vh / H;
  const padX = (bx1 - bx0) * 0.1, padY = (by1 - by0) * 0.1;
  const cx = Math.max(0, (bx0 - padX) * sx), cy = Math.max(0, (by0 - padY) * sy), cw = Math.min(vw - cx, (bx1 - bx0 + 2 * padX) * sx), ch = Math.min(vh - cy, (by1 - by0 + 2 * padY) * sy);
  const iw = 520, ih = Math.max(1, Math.round(iw * ch / cw));
  const tmp = document.createElement('canvas'); tmp.width = iw; tmp.height = ih;
  const tctx = tmp.getContext('2d', { willReadFrequently: true });
  tctx.drawImage(source, cx, cy, cw, ch, 0, 0, iw, ih);
  const d = tctx.getImageData(0, 0, iw, ih).data;
  // object mask at the crop's resolution, shrunk by one detection pixel to drop the rim
  const mx0 = Math.floor(cx / sx), my0 = Math.floor(cy / sy), mw = Math.max(1, Math.ceil(cw / sx)), mh = Math.max(1, Math.ceil(ch / sy));
  const objS = new Uint8Array(mw * mh);
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) objS[y * mw + x] = changed(mx0 + x, my0 + y) ? 1 : 0;
  // fill holes: dark paint blended with the metal can look like the mat, leaving gaps inside the object
  const out = new Uint8Array(mw * mh), q = [];
  for (let x = 0; x < mw; x++) for (const y of [0, mh - 1]) if (!objS[y * mw + x] && !out[y * mw + x]) { out[y * mw + x] = 1; q.push(y * mw + x); }
  for (let y = 0; y < mh; y++) for (const x of [0, mw - 1]) if (!objS[y * mw + x] && !out[y * mw + x]) { out[y * mw + x] = 1; q.push(y * mw + x); }
  while (q.length) {
    const p = q.pop(), x = p % mw, y = (p / mw) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= mw || ny >= mh) continue;
      const k = ny * mw + nx; if (!objS[k] && !out[k]) { out[k] = 1; q.push(k); }
    }
  }
  for (let k = 0; k < mw * mh; k++) objS[k] = out[k] ? 0 : 1;                               // not reachable from outside = object
  const coreS = new Uint8Array(mw * mh);
  for (let y = 1; y < mh - 1; y++) for (let x = 1; x < mw - 1; x++) { const k = y * mw + x; coreS[k] = objS[k] && objS[k - 1] && objS[k + 1] && objS[k - mw] && objS[k + mw] ? 1 : 0; }
  const core = new Uint8Array(iw * ih);
  for (let y = 0; y < ih; y++) for (let x = 0; x < iw; x++) core[y * iw + x] = coreS[Math.min(mh - 1, Math.floor(y * mh / ih)) * mw + Math.min(mw - 1, Math.floor(x * mw / iw))];
  // first look where something character-like stands out; fall back to the whole object
  for (const sp of findMarkSpots(d, iw, ih, core)) {
    const px_ = Math.max(8, 0.35 * sp.h), x0 = Math.max(0, sp.x0 - px_), y0 = Math.max(0, sp.y0 - px_), x1 = Math.min(iw, sp.x1 + px_), y1 = Math.min(ih, sp.y1 + px_);
    const sw = Math.round(x1 - x0), sh = Math.round(y1 - y0), up = Math.min(4, Math.max(1, 220 / sh));
    const rw = Math.round(((x1 - x0) / iw) * cw), rh = Math.round(((y1 - y0) / ih) * ch);
    const c2 = document.createElement('canvas'); c2.width = Math.round(sw * up); c2.height = Math.round(sh * up);
    const x2 = c2.getContext('2d', { willReadFrequently: true }); x2.imageSmoothingQuality = 'high';
    x2.drawImage(source, cx + (x0 / iw) * cw, cy + (y0 / ih) * ch, rw, rh, 0, 0, c2.width, c2.height);
    const sd = x2.getImageData(0, 0, c2.width, c2.height).data, sc = new Uint8Array(c2.width * c2.height);
    for (let y = 0; y < c2.height; y++) for (let x = 0; x < c2.width; x++) sc[y * c2.width + x] = core[Math.min(ih - 1, Math.floor(y0 + y / up)) * iw + Math.min(iw - 1, Math.floor(x0 + x / up))];
    const pic = markingPicture(sd, c2.width, c2.height, sc), club = pic ? await readMarking(pic) : null;
    if (club) return { club };
  }
  const pic = markingPicture(d, iw, ih, core);
  return { club: pic ? await readMarking(pic) : null };
}
