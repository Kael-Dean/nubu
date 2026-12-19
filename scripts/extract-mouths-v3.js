// Cut the 4x4 ChatGPT mouth sheet (green screen) into 16 registered mouth sprites.
// usage: node scripts/extract-mouths-v3.js   -> character/layers/face/mouths_v3/m00..m15.png + meta.json
// All sprites keep the sheet scale (S px per sheet px), x-centred on the lip, with the lip's centre peak at y = LIP_Y.
const sharp = require('sharp'), fs = require('fs');
const SRC = 'character/source/mouths_v3/sheet_gpt_v2.png', OUT = 'character/layers/face/mouths_v3/';
const CW = 260, CH = 230, TOP = 20;              // sprite canvas in sheet px; lip top (curl) sits at y = TOP
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { data, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, N = W / 4, meta = [];
  for (let k = 0; k < 16; k++) {
    const cx0 = Math.round((k % 4) * N), cy0 = Math.round((k >> 2) * N), n = Math.floor(N);
    const al = (x, y) => { const p = (y * W + x) * 3, r = data[p], g = data[p + 1], b = data[p + 2]; return 1 - Math.max(0, Math.min(1, (g - Math.max(r, b) - 8) / 190)); };
    let a = 1e9, b = -1, t = 1e9, d = -1;
    for (let y = cy0; y < cy0 + n; y++) for (let x = cx0; x < cx0 + n; x++) if (al(x, y) > 0.5) { a = Math.min(a, x); b = Math.max(b, x); t = Math.min(t, y); d = Math.max(d, y); }
    const mid = Math.round((a + b) / 2), buf = Buffer.alloc(CW * CH * 4);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const sx = mid - CW / 2 + x, sy = t - TOP + y; if (sx < cx0 || sy < cy0 || sx >= cx0 + n || sy >= cy0 + n) continue;
      const A = al(sx, sy); if (A < 0.03) continue;
      const p = (sy * W + sx) * 3, q = (y * CW + x) * 4;
      // un-mix the green screen, then clamp any leftover spill
      const r = Math.max(0, Math.min(255, data[p] / A)), bl = Math.max(0, Math.min(255, data[p + 2] / A));
      let g = Math.max(0, Math.min(255, (data[p + 1] - 255 * (1 - A)) / A)); if (g > (r + bl) / 2) g = (r + bl) / 2;
      // owner 2026-12-10: match Nubu's original mouth: thin cocoa lip, soft pink inside (no dark throat), no brown rim at the bottom
      const mix = (u, v, w) => u.map((c, i) => c + (v[i] - c) * w), st = (e0, e1, v) => { const w = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return w * w * (3 - 2 * w); };
      // the soft edge UNDER a tooth has lip-like colours: keep it pink
      let underTooth = false; for (let k = 1; k <= 7 && !underTooth; k++) { const u = ((sy - k) * W + sx) * 3; if (data[u] > 200 && data[u + 1] > 185 && data[u + 2] > 175) underTooth = true; }
      const white = st(175, 215, Math.min(g, bl)), pink = mix([222, 118, 122], [250, 166, 166], st(115, 245, r));
      const jawH = d - t + 1 - 33, low = jawH > 12 ? st(0.3, 0.75, (y - TOP - 33) / jawH) : 0, line = mix([74, 46, 38], [214, 122, 120], low);
      const col = mix(mix(pink, line, underTooth ? 0 : r < 45 ? 1 : st(0.3, 0.4, g / Math.max(1, r)) * (1 - st(150, 190, r))), [r, g, bl], white);
      buf[q] = col[0]; buf[q + 1] = col[1]; buf[q + 2] = col[2]; buf[q + 3] = Math.round(A * 255);
    }
    // thicken the cocoa line a little (the sheet's line is thinner than Nubu's own mouth)
    { const src = Buffer.from(buf), R = 2.3;
      for (let y = 3; y < CH - 3; y++) for (let x = 3; x < CW - 3; x++) { const q = (y * CW + x) * 4; let best = 0;
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const p = ((y + dy) * CW + x + dx) * 4; if (src[p] > 110) continue; const f = Math.max(0, Math.min(1, R + 0.5 - Math.hypot(dx, dy))) * src[p + 3] / 255; if (f > best) best = f; }
        if (best > 0) { const a0 = buf[q + 3] / 255, a1 = best + a0 * (1 - best); for (let c = 0; c < 3; c++) buf[q + c] = ([74, 46, 38][c] * best + buf[q + c] * a0 * (1 - best)) / a1; buf[q + 3] = a1 * 255; } } }
    // jaw half width measured 30% below the lip zone
    const h = d - t + 1; let jw = 0;
    const yy = TOP + Math.min(h - 8, 62); for (let x = 0; x < CW; x++) if (buf[(yy * CW + x) * 4 + 3] > 128) jw = Math.max(jw, Math.abs(x - CW / 2));
    meta.push({ k, lipW: b - a + 1, h, jawHalf: h > 70 ? jw : 0 });
    await sharp(buf, { raw: { width: CW, height: CH, channels: 4 } }).png().toFile(OUT + 'm' + String(k).padStart(2, '0') + '.png');
  }
  fs.writeFileSync(OUT + 'meta.json', JSON.stringify({ CW, CH, TOP, mouths: meta }, null, 1));
  for (const m of meta) console.log(JSON.stringify(m));
})();
