// v3 mouth: one continuously moving mouth built from the 16 shapes (jaw + lips are warped between shapes, not swapped).
// frameMouth(T) -> {a, b, u, jaw}; sprite(state, view) -> PNG Buffer sized like the Rive mouth slot it replaces.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), { execFileSync } = require('child_process');
const DIR = path.resolve(__dirname, '../character/layers/face/mouths_v3');
// where the mouth sits inside the Rive mouth image: cx = lip centre, top = top of the lip curls, sx/sy = slot px per sheet px
const SLOT = { front: { w: 190, h: 165, cx: 96.5, top: 22, sx: 0.68, sy: 0.68 }, side: { w: 185, h: 175, cx: 76, top: 37, sx: 0.58, sy: 0.7 } };
const LIP = 33, RIM = 8;
// how far the jaw drops per shape (1 = as drawn): consonants stay nearly closed so the vowels read as the openings
const JAW = { 5: 1.08, 8: 0.95, 12: 0.8, 13: 0.55, 14: 0.62, 15: 0.42 };

async function loadShapes() {
  const sharp = require('sharp'), meta = JSON.parse(fs.readFileSync(path.join(DIR, 'meta.json'), 'utf8')), list = [];
  for (const m of meta.mouths) {
    const { data } = await sharp(path.join(DIR, 'm' + String(m.k).padStart(2, '0') + '.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    list.push({ ...m, jaw: Math.max(0, m.h - LIP), data, closed: m.k < 2 });
  }
  list[5].data = list[4].data; list[5].srcJaw = list[4].jaw; list[5].srcH = list[4].h;   // wide 'aa' = the toothless open mouth, jaw dropped further
  return { W: meta.CW, H: meta.CH, TOP: meta.TOP, list };
}
const lerp = (a, b, u) => a + (b - a) * u, smooth = u => u * u * (3 - 2 * u);

// timeline -> state at time T
function makeClock(keys, loud) {
  const K = keys.slice().sort((a, b) => a.t - b.t);
  const win = i => {                                    // transition window into key i
    const prev = i > 0 ? K[i].t - K[i - 1].t : 1, next = i + 1 < K.length ? K[i + 1].t - K[i].t : 1;
    const d = Math.min(K[i].m === 0 ? 0.15 : 0.11, 0.9 * Math.min(prev, next));
    return K[i].m === 1 || K[i].m === 12 ? [K[i].t - d, K[i].t] : [K[i].t - d / 2, K[i].t + d / 2];   // m/b/p, f: fully there on the beat
  };
  return T => {
    let i = -1; for (let k = 0; k < K.length; k++) { if (K[k].m === -1 ? K[k].t <= T + 1e-6 : win(k)[0] <= T + 1e-6) i = k; else break; }
    if (i < 0 || K[i].m === -1) return null;
    const a = i > 0 && K[i - 1].m !== -1 ? K[i - 1].m : 0, [t0, t1] = win(i);
    const u = t1 > t0 ? Math.max(0, Math.min(1, (T - t0) / (t1 - t0))) : 1;
    return { a, b: K[i].m, u: smooth(u), jaw: loud ? loud(T) : 1 };
  };
}
// voice loudness -> jaw size 0.62..1.08 (quiet syllables open less, loud ones open fully)
function loudness(ffmpeg, audio, fps) {
  const SR = 16000, raw = execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-i', audio, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  const x = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length - raw.length % 4)), hop = SR / fps, r = [];
  for (let f = 0; f * hop < x.length; f++) { let s = 0, c = 0; for (let j = Math.max(0, Math.floor((f - 1) * hop)); j < Math.min(x.length, (f + 2) * hop); j++) { s += x[j] * x[j]; c++; } r.push(Math.sqrt(s / Math.max(1, c))); }
  const srt = r.filter(v => v > 0.003).sort((p, q) => p - q), ref = srt.length ? srt[Math.floor(srt.length * 0.9)] : 1;
  return T => { const n = Math.min(1.1, (r[Math.round((T + 0.067) * fps)] || 0) / ref); return 0.6 + 0.5 * Math.min(1, Math.pow(n, 0.7)); };   // +0.067: shapes lead the sound
}

function raster(sh, st, view) {
  const A = sh.list[st.a], B = sh.list[st.b], o = SLOT[view], { W, H, TOP } = sh;
  const jawOf = m => m.jaw * (JAW[m.k] ?? 1) * (m.k >= 3 && m.k <= 11 ? st.jaw : 1);
  const jaw = lerp(jawOf(A), jawOf(B), st.u), half = m => m.jawHalf || 0;
  const lipW = lerp(A.lipW, B.lipW, st.u);
  let wb = Math.max(0, Math.min(1, (st.u - 0.3) / 0.4));   // geometry glides the whole time; the pictures cross-fade only in the middle (no double rims)
  if (A.closed && !B.closed) wb = 1; else if (B.closed && !A.closed) wb = 0;       // closed <-> open: squash the open mouth
  const jh = lerp(half(A) || half(B) || 52, half(B) || half(A) || 52, st.u);
  if (jaw < 5) { if (A.closed) wb = A.closed && B.closed ? st.u : jaw / 5; else if (B.closed) wb = 1 - jaw / 5; }
  const out = Buffer.alloc(o.w * o.h * 4), acc = new Float64Array(4);
  const samp = (m, x, y, w) => {                                             // x from lip centre, y from lip top, in output (sheet-scale) px
    let sy; if (y <= LIP || m.jaw < 1) sy = m.jaw < 1 && y > LIP ? 1e9 : y;
    else if (jaw > RIM * 1.5 && m.jaw > RIM * 1.5) { const d = y - LIP; const mj = m.srcJaw || m.jaw, mh = m.srcH || m.h; sy = d > jaw - RIM ? mh - (jaw - d) : LIP + d * (mj - RIM) / (jaw - RIM); }
    else sy = LIP + (y - LIP) * (m.srcJaw || m.jaw) / Math.max(0.5, jaw);
    const k = Math.max(0, Math.min(1, (y - LIP + 12) / 26)), f = lerp(m.lipW / lipW, (m.jawHalf || jh) / jh, k);
    const px = W / 2 + x * f - 0.5, py = TOP + sy - 0.5; if (px < 0 || py < 0 || px >= W - 1 || py >= H - 1) return;
    const x0 = px | 0, y0 = py | 0, fx = px - x0, fy = py - y0;
    for (let q = 0; q < 4; q++) { const ww = w * (q & 1 ? fx : 1 - fx) * (q & 2 ? fy : 1 - fy), p = ((y0 + (q >> 1)) * W + x0 + (q & 1)) * 4, al = m.data[p + 3] / 255 * ww; acc[0] += m.data[p] * al; acc[1] += m.data[p + 1] * al; acc[2] += m.data[p + 2] * al; acc[3] += al; }
  };
  for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
    acc.fill(0);
    for (let s = 0; s < 9; s++) { const X = (x + (s % 3 + 0.5) / 3 - o.cx) / o.sx, Y = (y + ((s / 3 | 0) + 0.5) / 3 - o.top) / o.sy; if (Y < -3 || Y > 200) continue; if (wb < 1) samp(A, X, Y, (1 - wb) / 9); if (wb > 0) samp(B, X, Y, wb / 9); }
    if (acc[3] > 0.004) { const p = (y * o.w + x) * 4; out[p] = acc[0] / acc[3]; out[p + 1] = acc[1] / acc[3]; out[p + 2] = acc[2] / acc[3]; out[p + 3] = Math.min(255, acc[3] * 255); }
  }
  return require('sharp')(out, { raw: { width: o.w, height: o.h, channels: 4 } }).png({ compressionLevel: 3 }).toBuffer();
}
const cache = new Map();
async function sprite(sh, st, view) {
  const q = { a: st.a, b: st.b, u: Math.round(st.u * 10) / 10, jaw: Math.round(st.jaw * 25) / 25 };
  if (q.u >= 1) q.a = q.b; if (q.u <= 0) { q.b = q.a; q.u = 1; }
  const key = [view, q.a, q.b, q.u, q.jaw].join();
  if (!cache.has(key)) cache.set(key, await raster(sh, q, view));
  return { key, png: cache.get(key) };
}
module.exports = { loadShapes, makeClock, loudness, sprite, SLOT };
