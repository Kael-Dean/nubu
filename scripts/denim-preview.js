// Preview of the Denim Bunny outfit layers on the rig (no Rive): each view stacked in the manifest draw order,
// next to the approved render. usage: node scripts/denim-preview.js [bg=#8e9ba6]
//   out: character/layers/costume/denim/preview_all.png   (top row: rig + outfit layers, bottom row: AI render)
//        character/layers/costume/denim/preview_zoom.png  (head + scarf crops at 1:1 on a dark background, halo check)
//        character/layers/costume/denim/manifest.json     (draw order per view)
const fs = require('fs');
const sharp = require('sharp');
const ROOT = 'D:/NUBU/', D = ROOT + 'character/layers/costume/denim/', REF = ROOT + 'episodes/ep16_newjeans_new_chapter/ref/';
const BG = process.argv[2] || '#8e9ba6';
const CW = 1080, CH = 1269;

// draw order bottom → top. 'rig:x' = rig layer, 'd:x' = denim layer, 'face' = default face
const ORDER = {
  front: ['rig:body_base', 'd:hat', 'd:headphones', 'd:cup_L', 'd:cup_R', 'd:scarf', 'rig:arm_L', 'rig:arm_R', 'd:knot', 'face', 'd:ear_L', 'd:ear_R', 'd:band_over'],
  angle34: ['rig:cup_far', 'd:cup_far', 'rig:body_base', 'd:hat', 'd:scarf', 'rig:arm_far', 'rig:arm_near', 'd:knot', 'd:headphones', 'd:cup_near', 'face', 'd:ear_L', 'd:ear_R', 'd:band_over'],
  angle34R: ['rig:cup_far', 'd:cup_far', 'rig:body_base', 'd:hat', 'd:scarf', 'rig:arm_far', 'rig:arm_near', 'd:knot', 'd:headphones', 'd:cup_near', 'face', 'd:ear_L', 'd:ear_R', 'd:band_over'],
};
const SRC = { front: 'denim_front.png', angle34: 'denim_34L.png', angle34R: 'denim_34R.png' };

async function stack(view, bg = BG) {
  const L = `${ROOT}character/layers/${view}/`, comp = [];
  for (const it of ORDER[view]) {
    if (it === 'face') {
      if (view === 'front') for (const n of ['eye_L', 'eye_R', 'mouth']) comp.push({ input: L + n + '.png' });
      else { const M = JSON.parse(fs.readFileSync(L + 'face/manifest.json', 'utf8'));
        for (const k of ['eye_open_far', 'eye_open_near']) comp.push({ input: `${L}face/eyes/${k}.png`, left: M.eyes[k].x, top: M.eyes[k].y });
        comp.push({ input: `${L}face/mouths/mouth_e_smile.png`, left: M.mouths.mouth_e_smile.x, top: M.mouths.mouth_e_smile.y }); }
      continue;
    }
    const [k, n] = it.split(':'); comp.push({ input: k === 'rig' ? L + n + '.png' : `${D}${view}/${n}.png` });
  }
  return sharp({ create: { width: CW, height: CH, channels: 4, background: bg } }).composite(comp).png().toBuffer();
}

(async () => {
  const TW = 540, TH = Math.round(CH * TW / CW), tiles = [];
  const views = Object.keys(ORDER);
  for (let i = 0; i < views.length; i++) {
    const v = views[i], img = await stack(v);
    fs.writeFileSync(`${D}${v}/_preview.png`, img);
    fs.writeFileSync(`${D}${v}/_preview_dark.png`, await stack(v, "#14181e"));
    tiles.push({ input: await sharp(img).resize(TW, TH).png().toBuffer(), left: i * TW, top: 0 });
    const ref = await sharp(REF + SRC[v]).resize(TW, TH, { fit: 'contain', background: '#fdfdfd' }).png().toBuffer();
    tiles.push({ input: ref, left: i * TW, top: TH });
  }
  // 4th column: the camcorder prop cut-out (top) next to its source (bottom)
  const PROP = D + 'props/prop_camcorder.png', cols = fs.existsSync(PROP) ? 4 : 3;
  if (cols === 4) {
    const pc = await sharp({ create: { width: TW, height: TH, channels: 4, background: BG } }).composite([{ input: await sharp(PROP).resize(TW - 60).png().toBuffer() }]).png().toBuffer();
    tiles.push({ input: pc, left: 3 * TW, top: 0 }, { input: await sharp(REF + 'prop_camcorder.png').resize(TW, TH, { fit: 'contain', background: '#fdfdfd' }).png().toBuffer(), left: 3 * TW, top: TH });
  }
  const txt = (x, y, fill, s) => `<text x="${x}" y="${y}" font-size="22" font-family="sans-serif" fill="${fill}">${s}</text>`;
  const label = `<svg width="${TW * cols}" height="${TH * 2}">` + views.map((v, i) => txt(i * TW + 12, TH - 14, '#fff', `${v} · rig + denim layers`) + txt(i * TW + 12, TH + 28, '#555', `${SRC[v]} (approved render)`)).join('')
    + (cols === 4 ? txt(3 * TW + 12, TH - 14, '#fff', 'props/prop_camcorder.png') + txt(3 * TW + 12, TH + 28, '#555', 'prop_camcorder.png (source)') : '') + '</svg>';
  await sharp({ create: { width: TW * cols, height: TH * 2, channels: 3, background: '#222' } }).composite([...tiles, { input: Buffer.from(label) }]).png().toFile(D + 'preview_all.png');
  // zoom: head band area + scarf at 1:1 on dark, all three views
  const z = [];
  for (let i = 0; i < views.length; i++) {
    const v = views[i];
    const dark = await sharp({ create: { width: CW, height: CH, channels: 4, background: '#1d232b' } }).composite([{ input: await stack(v, '#1d232b') }]).png().toBuffer();
    z.push({ input: await sharp(dark).extract({ left: 60, top: 0, width: 960, height: 1100 }).resize(480, 550).png().toBuffer(), left: i * 480, top: 0 });
  }
  await sharp({ create: { width: 1440, height: 550, channels: 3, background: '#000' } }).composite(z).png().toFile(D + 'preview_zoom.png');
  const manifest = { canvas: { w: CW, h: CH }, note: 'Denim Bunny = outfit 2. All PNGs are full canvases on the rig canvas of their view. rig:* = existing rig layer, d:* = costume/denim/<view>/<name>.png (rive/ copies: front_*, a34_*, a34R_*). ear_L/ear_R replace antenna_L/antenna_R (same slot, hide antennas + glow). body_outfit = body_base + headphones + front cups / near cup baked, drop-in for the BTS body_outfit switch.', order: ORDER };
  fs.writeFileSync(D + 'manifest.json', JSON.stringify(manifest, null, 2));
  console.log('preview_all.png, preview_zoom.png, manifest.json');
})().catch(e => { console.error(e); process.exit(1); });
