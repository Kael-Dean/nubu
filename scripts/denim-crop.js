// Trim denim rive layers to their alpha bbox for upload; a34R is flopped back because View_34R mirrors (sx -100).
// Writes rive_crop/<name>.png + placement.json (x,y = centre in view-node space, image origin 50%).
const sharp = require('sharp'); const fs = require('fs'); const path = require('path');
const SRC = path.resolve(__dirname, '../character/layers/costume/denim/rive');
const OUT = path.resolve(__dirname, '../character/layers/costume/denim/rive_crop');
const P = { front: ['hat','headphones','cup_L','cup_R','scarf','knot','ear_L','ear_R','band_over'],
  a34: ['cup_far','hat','scarf','knot','headphones','cup_near','ear_L','ear_R','band_over'],
  a34R: ['cup_far','hat','scarf','knot','headphones','cup_near','ear_L','ear_R','band_over'] };
(async () => {
  const place = {};
  for (const [v, list] of Object.entries(P)) for (const n of list) {
    let img = sharp(path.join(SRC, `${v}_${n}.png`)).ensureAlpha();
    if (v === 'a34R') img = img.flop();
    const { data, info } = await img.raw().toBuffer({ resolveWithObject: true });
    const W = info.width, H = info.height; let l = W, t = H, r = -1, b = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (data[(y * W + x) * 4 + 3] > 2) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > b) b = y; }
    l = Math.max(0, l - 2); t = Math.max(0, t - 2); r = Math.min(W - 1, r + 2); b = Math.min(H - 1, b + 2);
    const w = r - l + 1, h = b - t + 1, name = `denim_${v}_${n}`;
    await sharp(data, { raw: { width: W, height: H, channels: 4 } }).extract({ left: l, top: t, width: w, height: h }).png({ compressionLevel: 9 }).toFile(path.join(OUT, name + '.png'));
    place[name] = { x: l + w / 2 - W / 2, y: -616.5 + (t + h / 2 - H / 2), w, h };
  }
  fs.writeFileSync(path.join(OUT, 'placement.json'), JSON.stringify(place, null, 1));
  console.log(Object.entries(place).map(([k, p]) => `${k} ${p.w}x${p.h} @${p.x},${p.y}`).join('\n'));
})();
