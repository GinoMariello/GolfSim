// Finds where text is in a picture with a small neural text detector (PaddleOCR PP-OCRv4 det, Apache-2.0) run by onnxruntime-web.
// detectText(canvas) -> boxes {x0,y0,x1,y1,score} in the canvas's pixels, most confident first. Loaded on demand.
let _det = null;
async function getDetector() {
  if (_det) return _det;
  if (!window.ort) await new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.17.1/dist/ort.min.js'; sc.onload = res; sc.onerror = rej; document.head.append(sc); });
  ort.env.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.17.1/dist/';
  ort.env.wasm.numThreads = 1;
  _det = await ort.InferenceSession.create('models/ch_PP-OCRv4_det_infer.onnx', { executionProviders: ['wasm'] });
  return _det;
}

async function detectText(canvas, o = {}) {
  const { thresh = 0.2, minScore = 0.3, enhance = false } = { ...(window.DET || {}), ...o };
  const sess = await getDetector();
  const long = 960, k = Math.min(1, long / Math.max(canvas.width, canvas.height)) * (Math.max(canvas.width, canvas.height) < 480 ? 480 / Math.max(canvas.width, canvas.height) : 1);
  const w = Math.max(32, Math.round(canvas.width * k / 32) * 32), h = Math.max(32, Math.round(canvas.height * k / 32) * 32);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const cx = c.getContext('2d', { willReadFrequently: true });
  cx.drawImage(canvas, 0, 0, w, h);
  const idd = cx.getImageData(0, 0, w, h), px = idd.data;
  if (enhance) {                                                                    // local contrast boost: faint engraving stands out from brushed metal
    const gr = new Float32Array(w * h), Rr = 12; for (let i = 0; i < w * h; i++) gr[i] = 0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2];
    const I = new Float64Array((w + 1) * (h + 1)), I2 = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) { let a = 0, b = 0; for (let x = 0; x < w; x++) { a += gr[y * w + x]; b += gr[y * w + x] ** 2; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + a; I2[(y + 1) * (w + 1) + x + 1] = I2[y * (w + 1) + x + 1] + b; } }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const xa = Math.max(0, x - Rr), xb = Math.min(w, x + Rr + 1), ya = Math.max(0, y - Rr), yb = Math.min(h, y + Rr + 1), n = (xb - xa) * (yb - ya), s1 = I[yb * (w + 1) + xb] - I[ya * (w + 1) + xb] - I[yb * (w + 1) + xa] + I[ya * (w + 1) + xa], s2 = I2[yb * (w + 1) + xb] - I2[ya * (w + 1) + xb] - I2[yb * (w + 1) + xa] + I2[ya * (w + 1) + xa], m = s1 / n, sd = Math.sqrt(Math.max(1, s2 / n - m * m)), v = Math.max(0, Math.min(255, 128 + (gr[y * w + x] - m) / sd * 55)); px[(y * w + x) * 4] = px[(y * w + x) * 4 + 1] = px[(y * w + x) * 4 + 2] = v; }
  }
  const data = new Float32Array(3 * w * h), mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
  for (let i = 0; i < w * h; i++) for (let ch = 0; ch < 3; ch++) data[ch * w * h + i] = (px[i * 4 + ch] / 255 - mean[ch]) / std[ch];
  const out = await sess.run({ [sess.inputNames[0]]: new ort.Tensor('float32', data, [1, 3, h, w]) }), prob = out[sess.outputNames[0]].data;
  const bin = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) bin[i] = prob[i] > thresh ? 1 : 0;
  const sx = canvas.width / w, sy = canvas.height / h, res = [];
  for (const b of blobs(bin, w, h)) {
    if (b.area < 12) continue;
    let s = 0; for (const p of b.pix) s += prob[p]; s /= b.area;
    if (s < minScore) continue;
    const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1, grow = 0.6 * Math.min(bw, bh) + 2;      // the net's boxes are shrunk; grow them back
    res.push({ x0: Math.max(0, (b.x0 - grow) * sx), y0: Math.max(0, (b.y0 - grow) * sy), x1: Math.min(canvas.width, (b.x1 + grow) * sx), y1: Math.min(canvas.height, (b.y1 + grow) * sy), score: s });
  }
  return res.sort((a, b) => b.score - a.score);
}

// Small stamped numbers vanish when the whole picture is shrunk to the net's size, so also look tile by tile at higher zoom.
async function detectTextTiled(canvas, tile0 = 0.34, stride0 = 0.22) {
  const tile = (window.DET && window.DET.tile) || tile0, stride = (window.DET && window.DET.stride) || stride0;
  const all = await detectText(canvas), tw = canvas.width * tile, th = canvas.height * tile;
  for (let y = 0; y + th <= canvas.height * 1.001; y += canvas.height * stride) for (let x = 0; x + tw <= canvas.width * 1.001; x += canvas.width * stride) {
    const c = document.createElement('canvas'); c.width = Math.round(tw); c.height = Math.round(th);
    c.getContext('2d').drawImage(canvas, x, y, tw, th, 0, 0, c.width, c.height);
    for (const b of await detectText(c, { minScore: 0.3 })) all.push({ x0: b.x0 + x, y0: b.y0 + y, x1: b.x1 + x, y1: b.y1 + y, score: b.score, tile: true });
  }
  const keep = [];                                                                  // drop near-duplicates (same spot found twice)
  for (const b of all.sort((p, q) => q.score - p.score)) {
    const dup = keep.some(k => { const ix = Math.min(k.x1, b.x1) - Math.max(k.x0, b.x0), iy = Math.min(k.y1, b.y1) - Math.max(k.y0, b.y0); return ix > 0 && iy > 0 && ix * iy > 0.5 * Math.min((k.x1 - k.x0) * (k.y1 - k.y0), (b.x1 - b.x0) * (b.y1 - b.y0)); });
    if (!dup) keep.push(b);
  }
  return keep;
}

// ---- recognizer (PaddleOCR PP-OCRv4 rec): reads one line of text from a crop, with an optional limit on which characters count ----
let _rec = null, _keys = null;
async function getRecognizer() {
  if (_rec) return _rec;
  await getDetector();                                                               // loads onnxruntime-web
  _keys = (await (await fetch('models/ppocr_keys_v1.txt')).text()).split('\n'); if (_keys[_keys.length - 1] === '') _keys.pop();
  _keys = ['', ..._keys, ' '];                                                       // index 0 = CTC blank, last = space
  _rec = await ort.InferenceSession.create('models/ch_PP-OCRv4_rec_infer.onnx', { executionProviders: ['wasm'] });
  return _rec;
}
// canvas: a crop with the text roughly horizontal. Returns {text, conf} for the unrestricted reading and for the restricted one.
async function recognizeLine(canvas, allowed = '0123456789.HWPAGSLD') {
  const sess = await getRecognizer(), H = 48, W = Math.max(16, Math.min(480, Math.round(canvas.width * H / canvas.height / 8) * 8));
  const c = document.createElement('canvas'); c.width = W; c.height = H; const cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(canvas, 0, 0, W, H);
  const px = cx.getImageData(0, 0, W, H).data, data = new Float32Array(3 * W * H);
  for (let i = 0; i < W * H; i++) for (let ch = 0; ch < 3; ch++) data[ch * W * H + i] = (px[i * 4 + (2 - ch)] / 255 - 0.5) / 0.5;      // BGR like the training images
  const out = await sess.run({ [sess.inputNames[0]]: new ort.Tensor('float32', data, [1, 3, H, W]) }), logits = out[sess.outputNames[0]], T = logits.dims[1], C = logits.dims[2], L = logits.data;
  const ok = new Uint8Array(C); for (let k = 0; k < C; k++) ok[k] = k === 0 || allowed.includes(_keys[k]) ? 1 : 0;
  const decode = restrict => {
    let text = '', conf = 0, n = 0, prev = -1;
    for (let t = 0; t < T; t++) {
      let best = -1, bv = -1e9, sum = 0; const o = t * C;
      for (let k = 0; k < C; k++) { if (restrict && !ok[k]) continue; if (L[o + k] > bv) { bv = L[o + k]; best = k; } }
      if (best !== prev && best > 0) { text += _keys[best] || ''; conf += bv; n++; }
      prev = best;
    }
    return { text: text.trim(), conf: n ? conf / n : 0 };
  };
  return { free: decode(false), only: decode(true) };
}
