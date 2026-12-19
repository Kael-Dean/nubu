// Denim Bunny outfit (outfit 2, NewJeans theme) — cut the approved AI renders into rig layers.
// usage: node scripts/extract-denim.js [front|angle34|angle34R ...]   (default: all three views)
//   in : episodes/ep16_newjeans_new_chapter/ref/denim_{front,34L,34R}.png
//        rig layers character/layers/{front,angle34,angle34R}/  (body_base, headphones, cup_far, face)
//   out: character/layers/costume/denim/<view>/*.png   full 1080x1269 canvases, same canvas as the body layers
//        character/layers/costume/denim/rive/<prefix>_*.png  copies named like the BTS set (front_, a34_, a34R_)
//        character/layers/costume/denim/<view>/_debug_*.png
//
// The render is registered to the rig by the two eye centres (similarity, as extract-costume.js). The render's body
// is NOT used: every piece is fitted to OUR silhouette —
//   hat        denim blue above the eyes; crown filled up to our head outline; clipped to our head (brim may poke out
//              ≤ BRIM px); never over our band / cups (their alpha is cut out) or our eyes.
//   cups       light-blue cap of each ear cup, bbox-mapped onto OUR cup: outer edge on our cup's outer edge, height =
//              our cup height, aspect kept; alpha = our cup alpha. (front cup_L/cup_R, 3/4 cup_near + cup_far)
//   scarf      bandana minus the knot tails; the strip under the tails is filled from the bandana's own colours
//              (inpaint) inside a hand-set outline polygon, so the tails can swing without opening a hole.
//              Clipped to our body_base alpha.
//   knot       knot + tails (polygon), may leave the body by ≤ KNOT_OUT px. Drawn above the arms.
//   ear_L/R    bunny ears cut from the render above its band; moved so the render's band line lands on OUR band line
//              (median offset over the columns where the render's band is visible). Sit in the antenna slots.
//   band_over  our own band (from headphones.png) over each ear base, drawn above the ears so the cut never shows.
//   body_outfit body_base + headphones + cups baked (drop-in for the BTS body_outfit switch).
// Draw order (bottom → top), see manifest.json: cup_far(3/4) · body_base|body_outfit · hat · headphones · cups ·
//   scarf · arms · knot · eyes/mouth · ear_L · ear_R · band_over
const fs = require('fs');
const sharp = require('sharp');

const ROOT = 'D:/NUBU/';
const REF = ROOT + 'episodes/ep16_newjeans_new_chapter/ref/';
const OUT = ROOT + 'character/layers/costume/denim/';
const CW = 1080, CH = 1269, PAD = 200;   // registration canvas is padded above (ears reach above the rig canvas top)
const BRIM = 14, KNOT_OUT = 22, EXT = 14;

// polygons in canvas coords. T = bandana outline incl. the part hidden under the tails; K = knot + tails;
// core = knot centre disc that stays in the scarf too (no hole when the tails swing)
const VIEWS = {
  front: {
    layers: 'front', rigSrc: 'character/source/nubu_front_v1.webp', flop: false, src: 'denim_front.png', off: [57, 2], prefix: 'front',
    cups: [
      { name: 'cup_L', ref: (x, y) => x < 300 && y > 380 && y < 800, ours: (x, y) => x < 300 && y > 436, outer: -1 },
      { name: 'cup_R', ref: (x, y) => x > 780 && y > 380 && y < 800, ours: (x, y) => x > 780 && y > 436, outer: 1 },
    ],
    isBand: (x, y) => y < 440,
    // rig band has patch seams where the antenna stems were (hidden by the antennas in the base look): rebuilt clean
    bandPatch: { span: [395, 705], fit: [[300, 390], [710, 800]] },
    T: [[150, 750], [960, 760], [960, 805], [545, 1016], [150, 775]],
    K: [[748, 752], [905, 732], [965, 800], [945, 1005], [800, 1052], [718, 1045], [722, 835]],
    core: [790, 800, 40],
    eyes: async L => ['eye_L', 'eye_R', 'mouth'].map(n => ({ input: L + n + '.png' })),
  },
  angle34: {
    layers: 'angle34', rigSrc: 'character/source/nubu_3q-left_v1.webp', flop: false, src: 'denim_34L.png', off: [57, 19], prefix: 'a34',
    cups: [
      { name: 'cup_near', ref: (x, y) => x > 690 && y > 400 && y < 790, ours: (x, y) => x > 680 && y > 410, outer: 1 },
      { name: 'cup_far', ref: (x, y) => x < 215 && y > 380 && y < 720, layer: 'cup_far', outer: -1 },
    ],
    isBand: (x, y) => !(x > 680 && y > 410),
    bandPatch: { span: [388, 672], fit: [[330, 383], [677, 730]] },
    T: [[150, 665], [560, 752], [900, 762], [900, 815], [600, 835], [545, 845], [330, 940], [150, 730]],
    K: [[505, 760], [600, 752], [612, 805], [670, 860], [665, 975], [455, 985], [462, 840], [512, 805]],
    core: [556, 792, 38],
  },
  angle34R: {
    layers: 'angle34R', rigSrc: 'character/source/nubu_3q-left_v1.webp', flop: true, src: 'denim_34R.png', off: [62, 19], prefix: 'a34R',
    cups: [
      { name: 'cup_near', ref: (x, y) => x < 390 && y > 400 && y < 790, ours: (x, y) => x < 400 && y > 410, outer: -1 },
      { name: 'cup_far', ref: (x, y) => x > 865 && y > 380 && y < 720, layer: 'cup_far', outer: 1 },
    ],
    isBand: (x, y) => !(x < 400 && y > 410),
    bandPatch: { span: [407, 691], fit: [[349, 402], [696, 749]] },
    T: [[180, 745], [870, 682], [935, 712], [905, 800], [752, 952], [180, 815]],
    K: [[858, 690], [920, 668], [972, 715], [968, 900], [905, 905], [858, 790]],
    core: [898, 722, 32],
  },
};

const load = async f => (await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true })).data;
const save = (b, f) => sharp(b, { raw: { width: CW, height: CH, channels: 4 } }).png().toFile(f);
const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
const isBlue = (r, g, b) => b > r + 30 && b > g + 4;
const isPurple = (r, g, b) => b > g + 22 && r > g + 8;
function inPoly(P, x, y) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }

function eyes(data, W, H, ch) {
  const m = new Uint8Array(W * H);
  for (let y = Math.round(H * 0.3); y < H * 0.65; y++) for (let x = Math.round(W * 0.15); x < W * 0.85; x++) {
    const i = y * W + x, r = data[i * ch], g = data[i * ch + 1], b = data[i * ch + 2];
    if (r < 60 && g < 60 && b < 60 && Math.abs(r - b) < 20) m[i] = 1;
  }
  const lab = new Uint8Array(W * H), comps = [];
  for (let i = 0; i < W * H; i++) if (m[i] && !lab[i]) {
    let sx = 0, sy = 0, c = 0; const st = [i]; lab[i] = 1;
    while (st.length) { const j = st.pop(); sx += j % W; sy += (j / W) | 0; c++; for (const k of [j - 1, j + 1, j - W, j + W]) if (k >= 0 && k < W * H && m[k] && !lab[k]) { lab[k] = 1; st.push(k); } }
    comps.push({ x: sx / c, y: sy / c, c });
  }
  return comps.sort((a, b) => b.c - a.c).slice(0, 2).sort((a, b) => a.x - b.x);
}
function bil(d, W, H, x, y, c) {
  if (x < 0 || y < 0 || x > W - 1.001 || y > H - 1.001) return c === 3 ? 0 : 253;
  const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, g = (a, b) => d[(b * W + a) * 4 + c];
  return g(x0, y0) * (1 - fx) * (1 - fy) + g(x0 + 1, y0) * fx * (1 - fy) + g(x0, y0 + 1) * (1 - fx) * fy + g(x0 + 1, y0 + 1) * fx * fy;
}
// white background → alpha (flood fill from the border through near-white, low-saturation pixels)
async function matte(file) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, bg = new Uint8Array(W * H), st = [];
  const isBg = i => { const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2]; return Math.min(r, g, b) > 236 && Math.max(r, g, b) - Math.min(r, g, b) < 9; };
  const push = i => { if (!bg[i] && isBg(i)) { bg[i] = 1; st.push(i); } };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); } for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; if (x > 0) push(i - 1); if (x < W - 1) push(i + 1); if (y > 0) push(i - W); if (y < H - 1) push(i + W); }
  const a = Buffer.alloc(W * H); for (let i = 0; i < W * H; i++) a[i] = bg[i] ? 0 : 255;
  const soft = await sharp(a, { raw: { width: W, height: H, channels: 1 } }).blur(0.8).extractChannel(0).raw().toBuffer();
  const rgba = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) { for (let c = 0; c < 3; c++) rgba[i * 4 + c] = data[i * 3 + c]; rgba[i * 4 + 3] = bg[i] ? 0 : soft[i]; }
  return { data: rgba, W, H, raw: data };
}
// connected components of a mask (4-neighbour), w × h
function components(mask, w, h) {
  const lab = new Int32Array(w * h).fill(-1), comps = [];
  for (let s0 = 0; s0 < w * h; s0++) if (mask[s0] && lab[s0] < 0) {
    const id = comps.length, st = [s0], px = []; lab[s0] = id; let sx = 0, sy = 0, x0 = w, x1 = -1, y0 = h, y1 = -1;
    while (st.length) { const p = st.pop(); px.push(p); const x = p % w, y = (p / w) | 0; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) if (q >= 0 && mask[q] && lab[q] < 0) { lab[q] = id; st.push(q); } }
    comps.push({ id, px, n: px.length, cx: sx / px.length, cy: sy / px.length, x0, x1, y0, y1 });
  }
  return { lab, comps };
}
// fill enclosed holes smaller than maxN (badges, stitching) — returns the filled mask
function fillHoles(mask, w, h, maxN) {
  const out = Uint8Array.from(mask), inv = new Uint8Array(w * h); for (let p = 0; p < w * h; p++) inv[p] = mask[p] ? 0 : 1;
  const { comps } = components(inv, w, h);
  for (const c of comps) { if (c.n >= maxN || c.x0 === 0 || c.y0 === 0 || c.x1 === w - 1 || c.y1 === h - 1) continue; for (const p of c.px) out[p] = 1; }
  return out;
}
async function blurMask(m, w, h, s) { const a = Buffer.alloc(w * h); for (let p = 0; p < w * h; p++) a[p] = m[p] ? 255 : 0; return sharp(a, { raw: { width: w, height: h, channels: 1 } }).blur(s).extractChannel(0).raw().toBuffer(); }
function dilate(m, w, h, r) { const o = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!m[y * w + x]) continue; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (dx * dx + dy * dy > r * r) continue; const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) o[Y * w + X] = 1; } } return o; }

// Rebuild the band over V.bandPatch.span from clean band on both sides: per column the band runs from t(x) to b(x)
// (quadratic fits over the clean columns); each pixel samples a clean column at the same normalised depth — left
// and right sources are mirrored 40 px tiles, cross-faded across the span so no seam or tone jump remains.
function cleanBand(hp, V) {
  const B = V.bandPatch; if (!B) return hp;
  const out = Buffer.from(hp), [xa, xb] = B.span;
  const tb = x => { let t = -1, b = -1; for (let y = 120; y < 520; y++) { if (!V.isBand(x, y)) continue; if (hp[(y * CW + x) * 4 + 3] > 128) { if (t < 0) t = y; b = y; } else if (t >= 0) break; } return [t, b]; };
  const pts = []; for (const [a, b] of B.fit) for (let x = a; x <= b; x++) { const [t, bb] = tb(x); if (t >= 0) pts.push([x, t, bb]); }
  const fit = k => { // least squares y = c0 + c1 x + c2 x^2
    let S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], r = [0, 0, 0]; for (const p of pts) { const x = (p[0] - 540) / 100, v = [1, x, x * x]; for (let i = 0; i < 3; i++) { r[i] += v[i] * p[k]; for (let j = 0; j < 3; j++) S[i][j] += v[i] * v[j]; } }
    const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const D = det(S), c = [0, 1, 2].map(i => det(S.map((row, ri) => row.map((v, ci) => ci === i ? r[ri] : v))) / D); return x => { const u = (x - 540) / 100; return c[0] + c[1] * u + c[2] * u * u; }; };
  const T = fit(1), Bt = fit(2);
  const sample = (x, y, xs) => { // RGBA at column xs, same normalised depth as (x, y)
    const v = (y - T(x)) / (Bt(x) - T(x)), ys = T(xs) + v * (Bt(xs) - T(xs)), y0 = Math.floor(ys), f = ys - y0, o = [0, 0, 0, 0];
    for (const [yy, w] of [[y0, 1 - f], [y0 + 1, f]]) { const q = (yy * CW + xs) * 4; for (let c = 0; c < 4; c++) o[c] += hp[q + c] * w; } return o; };
  for (let x = xa - 10; x <= xb + 10; x++) {
    const mx = x < xa ? (x - (xa - 10)) / 10 : x > xb ? (xb + 10 - x) / 10 : 1;   // fade into the original band at both ends
    // base = depth profile averaged over 20 clean columns on each side, cross-faded; grain = local high-pass of a clean
    // stretch left of the span, translated (not mirrored: mirroring draws V marks along the groove)
    const w0 = Math.max(0, Math.min(1, (x - xa) / (xb - xa))), w = w0 * w0 * (3 - 2 * w0), xg = xa - 70 + ((x - xa) % 60);
    for (let y = Math.floor(T(x)) - 5; y <= Math.ceil(Bt(x)) + 5; y++) { const p = (y * CW + x) * 4;
      const L = [0, 0, 0, 0], R = [0, 0, 0, 0], G = [0, 0, 0, 0];
      for (let k = 4; k < 24; k++) { const l = sample(x, y, xa - k), r = sample(x, y, xb + k); for (let c = 0; c < 4; c++) { L[c] += l[c] / 20; R[c] += r[c] / 20; } }
      for (let k = -6; k <= 6; k++) { const g = sample(x, y, xg + k); for (let c = 0; c < 4; c++) G[c] += g[c] / 13; }
      const g0 = sample(x, y, xg);
      for (let c = 0; c < 4; c++) { let v = L[c] * (1 - w) + R[c] * w; if (c < 3) v += (g0[c] - G[c]) * 0.9; v = hp[p + c] * (1 - mx) + v * mx; out[p + c] = Math.max(0, Math.min(255, Math.round(v))); } }
    if (mx < 1) continue;
    // nothing of the old patch (hairy remnants) may stay outside the rebuilt band
    for (let y = 120; y < Math.floor(T(x)) - 5; y++) if (V.isBand(x, y)) out[(y * CW + x) * 4 + 3] = 0;
    for (let y = Math.ceil(Bt(x)) + 6; y < Math.ceil(Bt(x)) + 40; y++) if (V.isBand(x, y)) out[(y * CW + x) * 4 + 3] = 0;
  }
  return out;
}

async function runView(view) {
  const V = VIEWS[view], L = `${ROOT}character/layers/${V.layers}/`, dir = `${OUT}${view}/`;
  fs.mkdirSync(dir, { recursive: true });
  // ---- registration onto a canvas padded by PAD above (rows -PAD .. CH-1)
  let R = sharp(ROOT + V.rigSrc).removeAlpha(); if (V.flop) R = R.flop();
  const Rr = await R.raw().toBuffer({ resolveWithObject: true });
  const S = await matte(REF + V.src);
  const er = eyes(Rr.data, Rr.info.width, Rr.info.height, 3), es = eyes(S.raw, S.W, S.H, 3);
  const vr = [er[1].x - er[0].x, er[1].y - er[0].y], vs = [es[1].x - es[0].x, es[1].y - es[0].y];
  const s = Math.hypot(...vs) / Math.hypot(...vr), rot = Math.atan2(vs[1], vs[0]) - Math.atan2(vr[1], vr[0]);
  const mr = [(er[0].x + er[1].x) / 2, (er[0].y + er[1].y) / 2], ms = [(es[0].x + es[1].x) / 2, (es[0].y + es[1].y) / 2];
  const cs = Math.cos(rot) * s, sn = Math.sin(rot) * s;
  const eyeY = (mr[1] - V.off[1]);
  const PH = CH + PAD, reg = Buffer.alloc(CW * PH * 4);
  for (let yy = 0; yy < PH; yy++) for (let x = 0; x < CW; x++) {
    const y = yy - PAD, dx = x + V.off[0] - mr[0], dy = y + V.off[1] - mr[1], sx = ms[0] + cs * dx - sn * dy, sy = ms[1] + sn * dx + cs * dy, p = (yy * CW + x) * 4;
    for (let c = 0; c < 4; c++) reg[p + c] = Math.round(bil(S.data, S.W, S.H, sx, sy, c));
  }
  const RG = (x, y) => ((y + PAD) * CW + x) * 4;               // index into reg for canvas coords (y may be negative)
  const regC = reg.subarray(PAD * CW * 4);                       // canvas-sized view (rows 0..CH-1)

  const body = await load(L + 'body_base.png'), hp = cleanBand(await load(L + 'headphones.png'), V);
  const N = CW * CH, bodyA = p => body[p * 4 + 3], hpA = p => hp[p * 4 + 3];
  // face features (eyes + mouth) are never covered
  const face = new Uint8Array(N);
  if (view === 'front') { for (const n of ['eye_L', 'eye_R', 'mouth']) { const f = await load(L + n + '.png'); for (let p = 0; p < N; p++) if (f[p * 4 + 3] > 20) face[p] = 1; } }
  else { const M = JSON.parse(fs.readFileSync(L + 'face/manifest.json', 'utf8')); for (const g of ['eyes', 'mouths']) for (const k of Object.keys(M[g])) { const b = M[g][k], f = await load(`${L}face/${g}/${k}.png`);
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (f[(y * b.w + x) * 4 + 3] > 20) face[(b.y + y) * CW + b.x + x] = 1; } }
  const faceD = dilate(face, CW, CH, 6);

  // ---- blue (denim + cup caps) on the canvas
  const blue = new Uint8Array(N);
  for (let p = 0; p < N; p++) if (regC[p * 4 + 3] > 128 && isBlue(regC[p * 4], regC[p * 4 + 1], regC[p * 4 + 2])) blue[p] = 1;
  const { comps } = components(blue, CW, CH);
  const big = comps.filter(c => c.n > 600);
  const inCup = c => V.cups.some(k => k.ref(c.cx, c.cy));
  const hatC = big.filter(c => !inCup(c) && c.cy < eyeY - 40);
  const scarfC = big.filter(c => !inCup(c) && c.cy > eyeY + 100);
  console.log(`${view}: scale ${(1 / s).toFixed(3)} eyeY ${eyeY.toFixed(0)} | hat comps ${hatC.map(c => c.n)} scarf comps ${scarfC.map(c => c.n)}`);
  const layerOf = cs2 => { const m = new Uint8Array(N); for (const c of cs2) for (const p of c.px) m[p] = 1; return m; };
  const layers = {};
  const rgbaFrom = (mask, alphaFn) => { const b = Buffer.alloc(N * 4); for (let p = 0; p < N; p++) { if (!mask[p]) continue; const a = alphaFn ? alphaFn(p) : 255; if (a <= 0) continue; for (let c = 0; c < 3; c++) b[p * 4 + c] = regC[p * 4 + c]; b[p * 4 + 3] = Math.min(255, Math.round(a)); } return b; };

  // ---- HAT
  {
    let m = fillHoles(layerOf(hatC), CW, CH, 9000);
    const col = Buffer.alloc(N * 4); for (let p = 0; p < N; p++) if (m[p]) { for (let c = 0; c < 3; c++) col[p * 4 + c] = regC[p * 4 + c]; col[p * 4 + 3] = 255; }
    let hy1 = 0; for (let p = 0; p < N; p++) if (m[p]) hy1 = Math.max(hy1, (p / CW) | 0);
    // per-column floor of the fill = the hat's bottom in that column - 30 (nearest hat column outside the hat)
    const bot = new Int32Array(CW).fill(-1); for (let x = 0; x < CW; x++) for (let y = CH - 1; y >= 0; y--) if (m[y * CW + x]) { bot[x] = y; break; }
    const floor = new Int32Array(CW); for (let x = 0; x < CW; x++) { let d = 0; while (d < CW && !(x - d >= 0 && bot[x - d] >= 0) && !(x + d < CW && bot[x + d] >= 0)) d++; const b0 = x - d >= 0 && bot[x - d] >= 0 ? bot[x - d] : bot[x + d]; floor[x] = b0 - 30; }
    // fill region: our head (inside the outline, not band/cups, not face), reachable from the hat, above the floor.
    // Fills the crown up to the band and the gaps between the hat sides and the band legs.
    const ok = p => { const x = p % CW, y = (p / CW) | 0; return !m[p] && bodyA(p) > 8 && hpA(p) < 128 && !faceD[p] && y < floor[x]; };
    const fillM = new Uint8Array(N), st = [];
    for (let p = 0; p < N; p++) if (m[p]) for (const q of [p - 1, p + 1, p - CW, p + CW]) if (q >= 0 && q < N && !fillM[q] && ok(q)) { fillM[q] = 1; st.push(q); }
    while (st.length) { const p = st.pop(); for (const q of [p - 1, p + 1, p - CW, p + CW]) if (q >= 0 && q < N && !fillM[q] && ok(q)) { fillM[q] = 1; st.push(q); } }
    // the render's hat rim (outermost 5 px next to the fill) carries fur fringe: re-paint it with the fill too
    const rim = dilate(fillM, CW, CH, 5); for (let p = 0; p < N; p++) if (rim[p] && m[p] && !fillM[p]) { fillM[p] = 1; col[p * 4 + 3] = 0; }
    // base colour: diffuse the hat's colours into the fill region; grain: denim high-pass from a clean crown patch
    let todo = []; for (let p = 0; p < N; p++) if (fillM[p]) { todo.push(p); col[p * 4 + 3] = 0; }
    const smooth = Buffer.from(col);
    // blur the source hat first so stitches / badge do not streak into the fill
    { const rgb = Buffer.alloc(N * 3), al = Buffer.alloc(N); for (let p = 0; p < N; p++) { const on = col[p * 4 + 3] === 255; al[p] = on ? 255 : 0; if (on) for (let c = 0; c < 3; c++) rgb[p * 3 + c] = col[p * 4 + c]; }
      const hb = await sharp(rgb, { raw: { width: CW, height: CH, channels: 3 } }).blur(6).raw().toBuffer(), ha = await sharp(al, { raw: { width: CW, height: CH, channels: 1 } }).blur(6).extractChannel(0).raw().toBuffer();
      for (let p = 0; p < N; p++) if (al[p] && ha[p] > 0) for (let c = 0; c < 3; c++) smooth[p * 4 + c] = Math.min(255, Math.round(hb[p * 3 + c] * 255 / ha[p])); }
    for (let pass = 0; pass < 400 && todo.length; pass++) { const left = [], done = [];
      for (const p of todo) { const acc = [0, 0, 0]; let n = 0; for (const q of [p - 1, p + 1, p - CW, p + CW, p - CW - 1, p - CW + 1, p + CW - 1, p + CW + 1]) if (q >= 0 && q < N && smooth[q * 4 + 3] === 255) { for (let c = 0; c < 3; c++) acc[c] += smooth[q * 4 + c]; n++; }
        if (n >= 2) done.push([p, acc.map(v => v / n)]); else left.push(p); }
      for (const [p, c3] of done) { for (let c = 0; c < 3; c++) smooth[p * 4 + c] = Math.round(c3[c]); smooth[p * 4 + 3] = 255; } todo = left; }
    // clean crown patch: 64x36 window inside the hat with the lowest luminance variance (no stitches / badge)
    let best = null; for (let y = 0; y < hy1 - 40; y += 6) for (let x = 0; x < CW - 64; x += 6) { let n = 0, s1 = 0, s2 = 0, full = true;
      for (let j = 0; j < 36 && full; j += 3) for (let i = 0; i < 64; i += 3) { const p = (y + j) * CW + x + i; if (!(col[p * 4 + 3] === 255 && m[p] && !fillM[p])) { full = false; break; } const l = lum(col[p * 4], col[p * 4 + 1], col[p * 4 + 2]); s1 += l; s2 += l * l; n++; }
      if (!full) continue; const v = s2 / n - (s1 / n) ** 2; if (!best || v < best.v) best = { x, y, v }; }
    const PW = 64, PH2 = 36; let pm = [0, 0, 0];
    if (best) { for (let j = 0; j < PH2; j++) for (let i = 0; i < PW; i++) { const p = (best.y + j) * CW + best.x + i; for (let c = 0; c < 3; c++) pm[c] += col[p * 4 + c] / (PW * PH2); } }
    const mir = (v, n) => { const k = ((v % (2 * n)) + 2 * n) % (2 * n); return k < n ? k : 2 * n - 1 - k; };
    for (let p = 0; p < N; p++) { if (!fillM[p]) continue; const x = p % CW, y = (p / CW) | 0;
      const g = best ? (best.y + (y % PH2)) * CW + best.x + (x % PW) : -1;   // wrapped (mirroring flips the twill)
      let ao = 1; for (let d = 2; d <= 12 && ao === 1; d += 2) for (const q of [p - d, p + d, p - d * CW, p + d * CW]) if (q >= 0 && q < N && hpA(q) > 128) { ao = 0.88 + 0.12 * (d / 12); break; }
      for (let c = 0; c < 3; c++) col[p * 4 + c] = Math.max(0, Math.min(255, Math.round((smooth[p * 4 + c] + (g >= 0 ? (col[g * 4 + c] - pm[c]) * 0.6 : 0)) * ao))); col[p * 4 + 3] = 255; m[p] = 1; }
    console.log('  hat fill px', fillM.reduce((a, v) => a + v, 0), best ? 'grain patch ' + best.x + ',' + best.y : 'no grain patch');
    // allowed area: our head, plus the brim rows up to BRIM px outside it
    const bodyM = new Uint8Array(N); for (let p = 0; p < N; p++) bodyM[p] = bodyA(p) > 128 ? 1 : 0;
    const bodyD = dilate(bodyM, CW, CH, BRIM);
    const soft = await blurMask(m, CW, CH, 0.7);
    const out = Buffer.alloc(N * 4);
    for (let p = 0; p < N; p++) {
      if (!soft[p] || faceD[p]) continue; const y = (p / CW) | 0;
      let a = soft[p];
      if (bodyA(p) < 250) a = (y > hy1 - 60 && bodyD[p]) ? a : Math.min(a, bodyA(p));   // brim may poke out a little
      a = a * (1 - hpA(p) / 255);                                                     // never over our band / cups
      if (a < 2) continue;
      for (let c = 0; c < 3; c++) out[p * 4 + c] = col[p * 4 + c] || regC[p * 4 + c]; out[p * 4 + 3] = Math.round(a);
    }
    layers.hat = out;
  }

  // ---- CUPS (caps mapped onto our cup shape)
  for (const k of V.cups) {
    const ours = k.layer ? await load(L + k.layer + '.png') : hp;
    const oursIn = (x, y) => ours[(y * CW + x) * 4 + 3] > 40 && (k.layer ? true : k.ours(x, y));
    let T = { x0: CW, x1: -1, y0: CH, y1: -1 };
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (oursIn(x, y)) { T.x0 = Math.min(T.x0, x); T.x1 = Math.max(T.x1, x); T.y0 = Math.min(T.y0, y); T.y1 = Math.max(T.y1, y); }
    // render cap: blue pixels in the cup region (largest blob)
    const cm = new Uint8Array(N); for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const p = y * CW + x; if (blue[p] && k.ref(x, y)) cm[p] = 1; }
    const cc = components(cm, CW, CH).comps.sort((a, b) => b.n - a.n)[0];
    if (!cc) { console.log('  no render cap for', k.name); continue; }
    const capM = fillHoles(layerOf([cc]), CW, CH, 4000);
    const Sb = { x0: cc.x0, x1: cc.x1, y0: cc.y0, y1: cc.y1 };
    const th = (T.y1 - T.y0) * 0.97, sc = th / (Sb.y1 - Sb.y0), tw = Math.min(T.x1 - T.x0, (Sb.x1 - Sb.x0) * sc);
    const tY0 = (T.y0 + T.y1) / 2 - th / 2;
    const tX0 = k.outer < 0 ? T.x0 : T.x1 - tw;   // outer edge of the cap on our cup's outer edge
    const capA = await blurMask(capM, CW, CH, 0.6);
    const out = Buffer.alloc(N * 4);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const p = y * CW + x, ao = ours[p * 4 + 3]; if (!ao || !oursIn(x, y) && !(ao > 0 && k.layer)) continue;
      const sx = Sb.x0 + (x - tX0) / tw * (Sb.x1 - Sb.x0), sy = Sb.y0 + (y - tY0) / th * (Sb.y1 - Sb.y0);
      if (sx < Sb.x0 - 1 || sx > Sb.x1 + 1 || sy < Sb.y0 - 1 || sy > Sb.y1 + 1) continue;
      const xi = Math.round(sx), yi = Math.round(sy), q = yi * CW + xi; if (q < 0 || q >= N) continue;
      let a = capA[q]; if (a < 2) continue;
      // colour: bilinear from the render cap
      const o = [0, 0, 0]; for (let c = 0; c < 3; c++) o[c] = bil(regC, CW, CH, sx, sy, c);
      // pixels on the cap rim that are not blue (cream fringe of the render) take the nearest cap colour inward
      if (!isBlue(o[0], o[1], o[2])) { let ok = false; for (let d = 2; d < 30 && !ok; d += 2) for (const [ox, oy] of [[-k.outer * d, 0], [0, d], [0, -d], [k.outer * d, 0]]) { const t = [0, 1, 2].map(c => bil(regC, CW, CH, sx + ox, sy + oy, c)); if (isBlue(t[0], t[1], t[2])) { o[0] = t[0]; o[1] = t[1]; o[2] = t[2]; ok = true; break; } } if (!ok) continue; }
      a = Math.min(a, ao);
      for (let c = 0; c < 3; c++) out[p * 4 + c] = Math.round(o[c]); out[p * 4 + 3] = Math.round(a);
    }
    layers[k.name] = out;
    console.log(`  ${k.name}: our cup ${T.x0}-${T.x1} x ${T.y0}-${T.y1} <- render cap ${Sb.x0}-${Sb.x1} x ${Sb.y0}-${Sb.y1} (cap width ${tw.toFixed(0)})`);
  }

  // ---- SCARF + KNOT
  {
    const m = fillHoles(layerOf(scarfC), CW, CH, 9000);
    const inCore = (x, y) => (x - V.core[0]) ** 2 + (y - V.core[1]) ** 2 < V.core[2] ** 2;
    const tails = new Uint8Array(N), main = new Uint8Array(N), knot = new Uint8Array(N);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const p = y * CW + x; const k = inPoly(V.K, x, y);
      if (m[p] && k) knot[p] = 1; if (k && !inCore(x, y)) tails[p] = 1; if (m[p] && !(k && !inCore(x, y))) main[p] = 1; }
    // under-tail fill: inside the bandana outline T, inside K, not already bandana → inpaint from the bandana's own colours
    const col = Buffer.alloc(N * 4); for (let p = 0; p < N; p++) if (main[p]) { for (let c = 0; c < 3; c++) col[p * 4 + c] = regC[p * 4 + c]; col[p * 4 + 3] = 255; }
    let todo = []; for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const p = y * CW + x; if (!main[p] && tails[p] !== undefined && inPoly(V.T, x, y) && inPoly(V.K, x, y) && !inCore(x, y)) todo.push(p); }
    // pixels of T inside K that the render shows as fur (between the tails) are left out: only fill where a tail covers it
    todo = todo.filter(p => m[p]);
    for (let pass = 0; pass < 200 && todo.length; pass++) { const left = [];
      for (const p of todo) { const acc = [0, 0, 0]; let n = 0; for (const q of [p - 1, p + 1, p - CW, p + CW, p - CW - 1, p - CW + 1, p + CW - 1, p + CW + 1]) if (col[q * 4 + 3] === 255) { for (let c = 0; c < 3; c++) acc[c] += col[q * 4 + c]; n++; }
        if (n >= 2) { for (let c = 0; c < 3; c++) col[p * 4 + c] = Math.round(acc[c] / n); col[p * 4 + 3] = 254; } else left.push(p); }
      for (const p of todo) if (col[p * 4 + 3] === 254) { col[p * 4 + 3] = 255; main[p] = 1; } todo = left; }
    // gentle denim grain on the inpainted strip: copy the high-pass of the bandana 60 px to the left
    const mainSoft = await blurMask(main, CW, CH, 0.7), knotSoft = await blurMask(knot, CW, CH, 0.7);
    const bodyM = new Uint8Array(N); for (let p = 0; p < N; p++) bodyM[p] = bodyA(p) > 128 ? 1 : 0;
    const bodyD = await blurMask(dilate(bodyM, CW, CH, KNOT_OUT), CW, CH, 1.5);
    const sc = Buffer.alloc(N * 4), kn = Buffer.alloc(N * 4);
    for (let p = 0; p < N; p++) {
      if (mainSoft[p] && !faceD[p]) { const a = Math.min(mainSoft[p], bodyA(p)); if (a > 1) { for (let c = 0; c < 3; c++) sc[p * 4 + c] = col[p * 4 + 3] ? col[p * 4 + c] : regC[p * 4 + c]; sc[p * 4 + 3] = a; } }
      if (knotSoft[p] && !faceD[p]) { const a = Math.min(knotSoft[p], bodyD[p]); if (a > 1) { for (let c = 0; c < 3; c++) kn[p * 4 + c] = regC[p * 4 + c]; kn[p * 4 + 3] = a; } }
    }
    // rim pixels of the soft edge whose colour is the render's cream fur (not blue) → borrow the nearest blue inward
    for (const B of [sc, kn]) for (let p = 0; p < N; p++) { if (!B[p * 4 + 3] || B[p * 4 + 3] >= 250) continue; const r = B[p * 4], g = B[p * 4 + 1], b = B[p * 4 + 2]; if (isBlue(r, g, b) || lum(r, g, b) > 200 && b > r) continue;
      if (lum(r, g, b) > 170) { let best = -1; for (let d = 1; d <= 4 && best < 0; d++) for (const q of [p - d, p + d, p - d * CW, p + d * CW]) if (q >= 0 && q < N && B[q * 4 + 3] > 200 && isBlue(B[q * 4], B[q * 4 + 1], B[q * 4 + 2])) { best = q; break; }
        if (best >= 0) for (let c = 0; c < 3; c++) B[p * 4 + c] = B[best * 4 + c]; } }
    layers.scarf = sc; layers.knot = kn;
  }

  // ---- EARS (render ears above its band, moved onto our band)
  {
    // our band top line
    const ourTop = new Int32Array(CW).fill(-1);
    for (let x = 0; x < CW; x++) for (let y = 0; y < CH * 0.6; y++) { const p = y * CW + x; if (hpA(p) > 128 && V.isBand(x, y)) { ourTop[x] = y; break; } }
    // render top line (rows from -PAD)
    const refTop = new Int32Array(CW).fill(-9999);
    for (let x = 0; x < CW; x++) for (let y = -PAD; y < CH * 0.6; y++) if (reg[RG(x, y) + 3] > 128) { refTop[x] = y; break; }
    // columns where the render's top is its band (close to ours): offset = median(refTop - ourTop)
    const d = []; for (let x = 0; x < CW; x++) if (ourTop[x] > 0 && refTop[x] > -9999 && Math.abs(refTop[x] - ourTop[x]) < 90) d.push(refTop[x] - ourTop[x]);
    d.sort((a, b) => a - b); const off = d[d.length >> 1];
    console.log(`  band: render band = ours ${off >= 0 ? '+' : ''}${off} px over ${d.length} columns`);
    // ear mask in render space (strictly above the render band line = ourTop + off), then down to + EXT
    const W2 = CW, H2 = PH, above = new Uint8Array(W2 * H2);
    for (let yy = 0; yy < H2; yy++) for (let x = 0; x < W2; x++) { const y = yy - PAD; if (ourTop[x] < 0) { if (y < (V.layers === 'front' ? 330 : 380) + off && reg[(yy * CW + x) * 4 + 3] > 128) above[yy * CW + x] = 1; continue; } if (y < ourTop[x] + off - 4 && reg[(yy * CW + x) * 4 + 3] > 128) above[yy * CW + x] = 1; }
    // the render's own band may rise above our line in places: only columns where the render clearly rises (> 25 px)
    // above the band line hold an ear
    const earCol = new Uint8Array(CW); for (let x = 0; x < CW; x++) { const t = ourTop[x] >= 0 ? ourTop[x] : 330; if (refTop[x] > -9999 && refTop[x] < t + off - 25) for (let k = -3; k <= 3; k++) if (x + k >= 0 && x + k < CW) earCol[x + k] = 1; }
    for (let yy = 0; yy < H2; yy++) for (let x = 0; x < W2; x++) if (!earCol[x]) above[yy * CW + x] = 0;
    const ec = components(above, W2, H2).comps.filter(c => c.n > 3000).sort((a, b) => b.n - a.n).slice(0, 2).sort((a, b) => a.cx - b.cx);
    const ears = ec.map(c => {
      // base span = columns of the ear within 34 px of the band line
      let bx0 = CW, bx1 = -1, ty = 1e9; for (const pp of c.px) { const x = pp % CW, y = ((pp / CW) | 0) - PAD; ty = Math.min(ty, y); const t = ourTop[x] >= 0 ? ourTop[x] + off : 330 + off; if (y > t - 34) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); } }
      const em = new Uint8Array(W2 * H2); for (const pp of c.px) em[pp] = 1;
      for (let x = Math.max(0, bx0 - 2); x <= Math.min(CW - 1, bx1 + 2); x++) { const t = ourTop[x] >= 0 ? ourTop[x] + off : 330 + off; for (let y = t - 6; y < t + EXT; y++) { const yy = y + PAD; if (yy >= 0 && yy < H2 && reg[(yy * CW + x) * 4 + 3] > 60) em[yy * CW + x] = 1; } }
      const bcx = Math.round((bx0 + bx1) / 2), baseC = ourTop[bcx] >= 0 ? ourTop[bcx] : 330;   // base centre on OUR band (canvas)
      return { em, bx0, bx1, bcx, baseC, tipC: ty - off };
    });
    // one scale for both ears (about each ear's base): the tips must stay ≥ TOP_MARGIN inside the canvas
    const TOP_MARGIN = 10; let es2 = 1; for (const e of ears) es2 = Math.min(es2, (e.baseC - TOP_MARGIN) / (e.baseC - e.tipC));
    console.log('  ear scale', es2.toFixed(3));
    ears.forEach((e, i) => { const name = ['ear_L', 'ear_R'][i];
      const emS = Buffer.alloc(W2 * H2); for (let p = 0; p < W2 * H2; p++) emS[p] = e.em[p] ? 255 : 0;
      const out = Buffer.alloc(N * 4);
      for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
        const xr = e.bcx + (x - e.bcx) / es2, yr = e.baseC + (y - e.baseC) / es2 + off, yy = yr + PAD;   // render-space (padded) coords
        if (xr < 0 || xr > CW - 2 || yy < 0 || yy > H2 - 2) continue;
        const x0 = xr | 0, y0 = yy | 0, fx = xr - x0, fy = yy - y0; let m = 0; const o = [0, 0, 0, 0];
        for (const [dx, dy, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) { const q = (y0 + dy) * CW + x0 + dx; m += emS[q] * w; for (let c2 = 0; c2 < 4; c2++) o[c2] += reg[q * 4 + c2] * w; }
        if (m < 1) continue; const p = y * CW + x; for (let c2 = 0; c2 < 3; c2++) out[p * 4 + c2] = Math.round(o[c2]); out[p * 4 + 3] = Math.round(Math.min(o[3], m));
      }
      layers[name] = out; layers['_span_' + name] = [Math.round(e.bcx + (e.bx0 - e.bcx) * es2), Math.round(e.bcx + (e.bx1 - e.bcx) * es2)];
      let top = CH; for (let p = 0; p < N; p++) if (out[p * 4 + 3] > 128) { top = (p / CW) | 0; break; }
      console.log('  ' + name + ': base x ' + layers['_span_' + name].join('-') + ', top y ' + top);
    });
    // band_over: our band over the ear bases
    const bo = Buffer.alloc(N * 4);
    const spans = ['ear_L', 'ear_R'].map(n => layers['_span_' + n]).filter(Boolean).map(sp => [sp[0] - 14, sp[1] + 14]);
    if (V.bandPatch) spans.push(V.bandPatch.span);   // the rebuilt (seam-free) band stretch too
    for (const sp of spans) {
      for (let x = Math.max(0, sp[0]); x <= Math.min(CW - 1, sp[1]); x++) { if (ourTop[x] < 0) continue; for (let y = ourTop[x] - 3; y < ourTop[x] + 90; y++) { const p = y * CW + x; if (!V.isBand(x, y) || !hpA(p)) continue; for (let c = 0; c < 4; c++) bo[p * 4 + c] = hp[p * 4 + c]; } } }
    // soft side ends so the band_over piece never shows a vertical cut over the band
    layers.band_over = bo;
  }

  layers.headphones = hp;   // rig headphones with the band seams rebuilt (use instead of the rig layer for outfit 2)
  // ---- body_outfit = body_base + headphones + cups
  {
    const out = Buffer.alloc(N * 4);
    const over = (B) => { for (let p = 0; p < N; p++) { const a = B[p * 4 + 3] / 255; if (!a) continue; const ab = out[p * 4 + 3] / 255, ao = a + ab * (1 - a);
      for (let c = 0; c < 3; c++) out[p * 4 + c] = Math.round((B[p * 4 + c] * a + out[p * 4 + c] * ab * (1 - a)) / ao); out[p * 4 + 3] = Math.round(ao * 255); } };
    over(body); over(hp); for (const k of V.cups) if (!k.layer && layers[k.name]) over(layers[k.name]);
    layers.body_outfit = out;
  }
  if (view === 'front') { const c = Buffer.alloc(N * 4); for (const n of ['cup_L', 'cup_R']) { const B = layers[n]; for (let p = 0; p < N * 4; p++) c[p] = Math.max(c[p], B[p]); } layers.cups = c; }

  // ---- purple check + save
  fs.mkdirSync(OUT + 'rive', { recursive: true });
  for (const [name, B] of Object.entries(layers)) {
    if (name.startsWith('_')) continue;
    // no purple may survive: stray violet rim pixels (blue denim edge over pink blush/ear) are pulled to denim blue
    let purple = 0; for (let p = 0; p < N; p++) if (B[p * 4 + 3] > 0 && isPurple(B[p * 4], B[p * 4 + 1], B[p * 4 + 2])) { purple++; B[p * 4] = Math.min(B[p * 4], B[p * 4 + 1]); }
    await save(B, dir + name + '.png');
    if (name !== 'cups' || view === 'front') await save(B, `${OUT}rive/${V.prefix}_${name}.png`);
    console.log(`  ${name}.png${purple ? '  (' + purple + ' violet rim px neutralised)' : ''}`);
  }
  // debug: polygons over the registered render
  {
    const dbg = Buffer.from(regC);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const p = (y * CW + x) * 4; const t = inPoly(V.T, x, y), k = inPoly(V.K, x, y);
      if (t && !k) { dbg[p] = (dbg[p] + 255) >> 1; } if (k) { dbg[p + 1] = (dbg[p + 1] + 255) >> 1; } if (!dbg[p + 3]) { dbg[p] = dbg[p + 1] = dbg[p + 2] = 110; dbg[p + 3] = 255; } }
    await save(dbg, dir + '_debug_polys.png');
  }
}

(async () => {
  const views = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(VIEWS);
  for (const v of views) await runView(v);
})().catch(e => { console.error(e); process.exit(1); });
