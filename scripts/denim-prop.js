// Cut the camcorder prop (Denim Bunny set) out of its white studio render, drop shadow included.
// usage: node scripts/denim-prop.js
//   in : episodes/ep16_newjeans_new_chapter/ref/prop_camcorder.png
//   out: character/layers/costume/denim/props/prop_camcorder.png  (own canvas: trimmed to the object + 12 px)
//        character/layers/costume/denim/props/_check_camcorder.png (on dark + on mid grey, for halo / shadow check)
// Background = flood fill from the border through low-saturation pixels whose brightness changes smoothly from
// pixel to pixel (white paper and its soft grey contact shadow). The silver body is just as grey, but it is walled
// off by its own outline (a sharp tone step), so the fill stops there. Edge: 1 px erosion + 0.7 px feather, and edge
// pixels are un-mixed from the white background so no light halo is left.
const fs = require('fs');
const sharp = require('sharp');
const ROOT = 'D:/NUBU/', SRC = ROOT + 'episodes/ep16_newjeans_new_chapter/ref/prop_camcorder.png', OUT = ROOT + 'character/layers/costume/denim/props/';
const STEP = +(process.env.STEP || 3.5), SAT = 18, MINL = +(process.env.MINL || 95);

(async () => {
  const { data, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  const L = new Float32Array(N), sat = new Uint8Array(N);
  for (let i = 0; i < N; i++) { const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2]; L[i] = 0.3 * r + 0.59 * g + 0.11 * b; sat[i] = Math.max(r, g, b) - Math.min(r, g, b); }
  // gradient barrier: |Sobel| of the lightly blurred luminance. Paper and its soft contact shadow change slowly; the
  // object outline (even where silver meets white) is a sharp step.
  const Lb = await sharp(Buffer.from(L.map(v => Math.round(v))), { raw: { width: W, height: H, channels: 1 } }).blur(1.0).extractChannel(0).raw().toBuffer();
  const G = new Float32Array(N); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, a = k => Lb[k];
    const gx = a(i - W + 1) + 2 * a(i + 1) + a(i + W + 1) - a(i - W - 1) - 2 * a(i - 1) - a(i + W - 1), gy = a(i + W - 1) + 2 * a(i + W) + a(i + W + 1) - a(i - W - 1) - 2 * a(i - W) - a(i - W + 1); G[i] = Math.hypot(gx, gy) / 8; }
  const bg = new Uint8Array(N), st = [];
  // paper: near-white, neutral. Shadow: the studio shadow is WARM grey (r > b), the silver body is cool (b >= r)
  const warm = i => data[i * 3] - data[i * 3 + 2] >= +(process.env.WARM || 3);
  // the lower front face of the body is as warm-grey as the shadow: a hand-set polygon (inset ~10 px from its outline,
  // source px) keeps the fill out of it
  const PROTECT = [[552, 560], [960, 560], [960, 780], [940, 815], [880, 830], [640, 833], [614, 816], [600, 792], [598, 700], [552, 690]];
  const inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const prot = new Uint8Array(N); for (let y = 540; y < 840; y++) for (let x = 530; x < 980; x++) if (inPoly(PROTECT, x, y)) prot[y * W + x] = 1;
  const okPix = i => !prot[i] && G[i] < STEP && ((L[i] > 238 && sat[i] < 10) || (sat[i] < SAT && L[i] > MINL && warm(i)));
  for (let x = 1; x < W - 1; x++) for (const y of [1, H - 2]) { const i = y * W + x; if (okPix(i)) { bg[i] = 1; st.push(i); } }
  for (let y = 1; y < H - 1; y++) for (const x of [1, W - 2]) { const i = y * W + x; if (okPix(i) && !bg[i]) { bg[i] = 1; st.push(i); } }
  while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; if (x < 1 || y < 1 || x > W - 2 || y > H - 2) continue;
    for (const j of [i - 1, i + 1, i - W, i + W]) if (!bg[j] && okPix(j)) { bg[j] = 1; st.push(j); } }
  // pass 2: the dark contact shadow right under the object has a steeper falloff — grow into it with a looser
  // gradient limit, only on the floor (y > 690) and never into the protected face
  { const st2 = []; for (let i = 0; i < N; i++) if (bg[i]) st2.push(i);
    const ok2 = i => !bg[i] && !prot[i] && ((i / W) | 0) > 690 && sat[i] < 24 && L[i] > 60 && warm(i) && G[i] < +(process.env.STEP2 || 9);
    while (st2.length) { const i = st2.pop(), x = i % W, y = (i / W) | 0; if (x < 1 || y < 1 || x > W - 2 || y > H - 2) continue; for (const j of [i - 1, i + 1, i - W, i + W]) if (ok2(j)) { bg[j] = 1; st2.push(j); } } }
  for (let x = 0; x < W; x++) { bg[x] = 1; bg[(H - 1) * W + x] = 1; } for (let y = 0; y < H; y++) { bg[y * W] = 1; bg[y * W + W - 1] = 1; }
  // keep the largest object component, fill its holes (lens highlights, white strap stitching)
  const obj = new Uint8Array(N); for (let i = 0; i < N; i++) obj[i] = bg[i] ? 0 : 1;
  const lab = new Int32Array(N).fill(-1); let bestId = -1, bestN = 0; const comps = [];
  for (let s0 = 0; s0 < N; s0++) if (obj[s0] && lab[s0] < 0) { const id = comps.length, q = [s0]; lab[s0] = id; let n = 0; while (q.length) { const i = q.pop(); n++; const x = i % W, y = (i / W) | 0; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) if (j >= 0 && obj[j] && lab[j] < 0) { lab[j] = id; q.push(j); } } comps.push(n); if (n > bestN) { bestN = n; bestId = id; } }
  for (let i = 0; i < N; i++) obj[i] = lab[i] === bestId ? 1 : 0;
  { const out = new Uint8Array(N), q = []; for (let x = 0; x < W; x++) q.push(x, (H - 1) * W + x); for (let y = 0; y < H; y++) q.push(y * W, y * W + W - 1);
    while (q.length) { const i = q.pop(); if (out[i] || obj[i]) continue; out[i] = 1; const x = i % W, y = (i / W) | 0; if (x > 0) q.push(i - 1); if (x < W - 1) q.push(i + 1); if (y > 0) q.push(i - W); if (y < H - 1) q.push(i + W); }
    for (let i = 0; i < N; i++) obj[i] = out[i] ? 0 : 1; }
  // opening (r = 4): drops thin shadow slivers still hanging off the outline
  { const R = 4, er2 = new Uint8Array(N), di = new Uint8Array(N), off = []; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dy * dy <= R * R) off.push(dy * W + dx);
    for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) { const i = y * W + x; if (!obj[i]) continue; let all = 1; for (const o of off) if (!obj[i + o]) { all = 0; break; } er2[i] = all; }
    for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) { const i = y * W + x; if (!er2[i]) continue; for (const o of off) di[i + o] = 1; }
    for (let i = 0; i < N; i++) obj[i] = obj[i] && di[i] ? 1 : 0; }
  // erode 1 px, feather
  const er = new Uint8Array(N); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; er[i] = obj[i] && obj[i - 1] && obj[i + 1] && obj[i - W] && obj[i + W] ? 255 : 0; }
  const a = await sharp(Buffer.from(er), { raw: { width: W, height: H, channels: 1 } }).blur(0.7).extractChannel(0).raw().toBuffer();
  const rgba = Buffer.alloc(N * 4);
  for (let i = 0; i < N; i++) { const al = Math.min(a[i], er[i] ? 255 : a[i]); rgba[i * 4 + 3] = al; if (!al) continue;
    for (let c = 0; c < 3; c++) { let v = data[i * 3 + c]; if (al < 250) { const f = al / 255; v = Math.max(0, Math.min(255, (v - 253 * (1 - f)) / f)); } rgba[i * 4 + c] = Math.round(v); }
    // un-mixing can tint a few silver edge pixels violet: those become neutral grey
    const r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2]; if (b > g + 22 && r > g + 8) { const m = Math.round((r + g + b) / 3); rgba[i * 4] = rgba[i * 4 + 1] = rgba[i * 4 + 2] = m; } }
  fs.mkdirSync(OUT, { recursive: true });
  const trimmed = await sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).png().toBuffer();
  const { info: ti } = await sharp(trimmed).trim().toBuffer({ resolveWithObject: true });
  const left = Math.max(0, -ti.trimOffsetLeft - 12), top = Math.max(0, -ti.trimOffsetTop - 12), w = Math.min(W - left, ti.width + 24), h = Math.min(H - top, ti.height + 24);
  await sharp(trimmed).extract({ left, top, width: w, height: h }).png().toFile(OUT + 'prop_camcorder.png');
  const cut = await sharp(OUT + 'prop_camcorder.png').png().toBuffer();
  const tile = bg2 => sharp({ create: { width: w, height: h, channels: 3, background: bg2 } }).composite([{ input: cut }]).png().toBuffer();
  await sharp({ create: { width: w * 2, height: h, channels: 3, background: '#000' } }).composite([{ input: await tile('#14181e'), left: 0, top: 0 }, { input: await tile('#8e9ba6'), left: w, top: 0 }]).png().toFile(OUT + '_check_camcorder.png');
  console.log(`prop_camcorder.png ${w}x${h} (src box ${left},${top})`);
})().catch(e => { console.error(e); process.exit(1); });
