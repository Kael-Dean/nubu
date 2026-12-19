// Denim Bunny outfit (outfit 2) — step 1: register the approved AI renders onto the rig canvases.
// usage: node scripts/denim-register.js
//   in : episodes/ep16_newjeans_new_chapter/ref/denim_{front,34L,34R}.png (white background, 3-channel)
//   out: character/layers/costume/denim/<view>/_registered.png  (RGBA, 1080x1269, background matted to alpha 0)
//        character/layers/costume/denim/<view>/_reg_check.png   (registered render over our body outline, for eyeballing)
// Registration = similarity transform from the two eye centres (same as extract-costume.js):
//   front   : rig source character/source/nubu_front_v1.webp, canvas = source - (57,2)
//   angle34 : rig source character/source/nubu_3q-left_v1.webp, canvas = source - (57,19)
//   angle34R: rig 3/4 right is a flop of angle34 (mirror-34.js), so the reference is the flopped 3/4-left source,
//             canvas = flopped source - (62,19)   (1136 - x of the left view)
// Background matte: flood fill from the image border through near-white, low-saturation pixels (the plush is cream,
// r-b ≈ 20+), then a 1 px feather. Nothing else is decided here.
const fs = require('fs');
const sharp = require('sharp');

const ROOT = 'D:/NUBU/';
const REF = ROOT + 'episodes/ep16_newjeans_new_chapter/ref/';
const OUT = ROOT + 'character/layers/costume/denim/';
const CW = 1080, CH = 1269;
const VIEWS = {
  front: { ref: 'character/source/nubu_front_v1.webp', flop: false, src: 'denim_front.png', off: [57, 2], body: 'front' },
  angle34: { ref: 'character/source/nubu_3q-left_v1.webp', flop: false, src: 'denim_34L.png', off: [57, 19], body: 'angle34' },
  angle34R: { ref: 'character/source/nubu_3q-left_v1.webp', flop: true, src: 'denim_34R.png', off: [62, 19], body: 'angle34R' },
};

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
  for (let i = 0; i < W * H; i++) { for (let c = 0; c < 3; c++) rgba[i * 4 + c] = data[i * 3 + c]; rgba[i * 4 + 3] = Math.min(soft[i], bg[i] ? 0 : 255); }
  return { data: rgba, W, H, raw: data };
}

(async () => {
  const report = {};
  for (const [view, V] of Object.entries(VIEWS)) {
    let R = sharp(ROOT + V.ref).removeAlpha(); if (V.flop) R = R.flop();
    const Rr = await R.raw().toBuffer({ resolveWithObject: true });
    const S = await matte(REF + V.src);
    const er = eyes(Rr.data, Rr.info.width, Rr.info.height, 3), es = eyes(S.raw, S.W, S.H, 3);
    const vr = [er[1].x - er[0].x, er[1].y - er[0].y], vs = [es[1].x - es[0].x, es[1].y - es[0].y];
    const s = Math.hypot(...vs) / Math.hypot(...vr), rot = Math.atan2(vs[1], vs[0]) - Math.atan2(vr[1], vr[0]);
    const mr = [(er[0].x + er[1].x) / 2, (er[0].y + er[1].y) / 2], ms = [(es[0].x + es[1].x) / 2, (es[0].y + es[1].y) / 2];
    const cs = Math.cos(rot) * s, sn = Math.sin(rot) * s;
    const out = Buffer.alloc(CW * CH * 4);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const dx = x + V.off[0] - mr[0], dy = y + V.off[1] - mr[1], sx = ms[0] + cs * dx - sn * dy, sy = ms[1] + sn * dx + cs * dy, p = (y * CW + x) * 4;
      for (let c = 0; c < 4; c++) out[p + c] = Math.round(bil(S.data, S.W, S.H, sx, sy, c));
    }
    fs.mkdirSync(OUT + view, { recursive: true });
    await sharp(out, { raw: { width: CW, height: CH, channels: 4 } }).png().toFile(OUT + view + '/_registered.png');
    // check image: registered render, our body_base outline in red, our headphones outline in green
    const body = await sharp(`${ROOT}character/layers/${V.body}/body_base.png`).ensureAlpha().extractChannel(3).raw().toBuffer();
    const hp = await sharp(`${ROOT}character/layers/${V.body}/headphones.png`).ensureAlpha().extractChannel(3).raw().toBuffer();
    const chk = Buffer.alloc(CW * CH * 3);
    const edge = (m, p) => { const x = p % CW, y = (p / CW) | 0; if (x < 1 || y < 1 || x >= CW - 1 || y >= CH - 1) return false; const a = m[p] > 128; return a !== (m[p - 1] > 128) || a !== (m[p + 1] > 128) || a !== (m[p - CW] > 128) || a !== (m[p + CW] > 128); };
    for (let p = 0; p < CW * CH; p++) {
      const a = out[p * 4 + 3] / 255; for (let c = 0; c < 3; c++) chk[p * 3 + c] = Math.round(out[p * 4 + c] * a + 120 * (1 - a));
      if (edge(body, p)) { chk[p * 3] = 255; chk[p * 3 + 1] = 0; chk[p * 3 + 2] = 0; }
      if (edge(hp, p)) { chk[p * 3] = 0; chk[p * 3 + 1] = 200; chk[p * 3 + 2] = 0; }
    }
    await sharp(chk, { raw: { width: CW, height: CH, channels: 3 } }).png().toFile(OUT + view + '/_reg_check.png');
    report[view] = { scale: +(1 / s).toFixed(4), rotDeg: +(rot * 180 / Math.PI).toFixed(2), eyesRig: er.map(e => [+e.x.toFixed(1), +e.y.toFixed(1)]), eyesSrc: es.map(e => [+e.x.toFixed(1), +e.y.toFixed(1)]) };
    console.log(view, JSON.stringify(report[view]));
  }
  fs.writeFileSync(OUT + '_registration.json', JSON.stringify(report, null, 2));
})().catch(e => { console.error(e); process.exit(1); });
