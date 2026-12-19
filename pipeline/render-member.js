// Deterministic Rive member renderer -> transparent PNG sequence (+ VP9-alpha webm preview + contact sheet).
// usage: node pipeline/render-member.js <riv> <artboard> <timeline.json> <outDir>
//          [--w 1080 --h 1920 --fps 30 --fit contain --pad 0.04 --sm Main]
//          [--view x0,y0,x1,y1]   camera rectangle in artboard units (overrides auto framing)
//          [--bust 0.25]          head-and-shoulders camera: the top <bust> of the figure height fills the frame's upper 60%
//          [--bounds-from <dir>]  reuse <dir>/_framing.json (same camera as an earlier render)
//          [--keep-bg 1]          keep the artboard's background fill (default: skipped -> transparent)
// timeline.json = { duration, preroll?:1.0, defaults?:{field:value}, events:[{t, set?:{field:value}, tween?:{field:{to, dur, ease?, from?}}}] }
//   defaults are applied, then the state machine runs `preroll` s unrecorded so frame 0 is already settled.
//   set   = applied once at time t (enum/bool/number).
//   tween = numeric field interpolated per frame from its current value (or `from`) to `to` over `dur` s.
//           ease: "inOut" (default, smoothstep-cubic), "linear", "in", "out", "sine".
// Rendering: the state machine is advanced by exactly 1/fps per frame by calling the runtime's draw() with a
// synthetic clock (the rAF loop is disabled), so output is identical regardless of machine speed.
// Framing: pass 1 renders the whole clip at low res with the artboard fitted, measures the union alpha bbox of the
// figure over all frames, then pass 2 renders at full res with that bbox (+pad) as the camera. Nothing is upscaled.
// Transparency: the artboard's background fill is skipped at draw time (see BG_SKIPPED); the .riv is not modified.
// Outputs: <outDir>/%05d.png, <outDir>/_framing.json (camera + timeline), <outDir>.webm, <outDir>_sheet.png (every 0.5 s).
const { chromium } = require('D:/NUBU/node_modules/playwright');
const http = require('http'), fs = require('fs'), path = require('path'), { spawnSync } = require('child_process');

const argv = process.argv.slice(2);
const pos = []; const opt = { w: 1080, h: 1920, fps: 30, fit: 'contain', pad: 0.04, sm: 'Main' };
for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (a.startsWith('--')) { opt[a.slice(2)] = argv[++i]; } else pos.push(a); }
const [rivPath, artboard, tlPath, outDirArg] = pos;
if (!outDirArg) { console.error('usage: node render-member.js <riv> <artboard> <timeline.json> <outDir> [--w --h --fps --fit --pad --view --bust]'); process.exit(1); }
const W = +opt.w, H = +opt.h, FPS = +opt.fps, PAD = +opt.pad;
const outDir = path.resolve(outDirArg);
const TL = JSON.parse(fs.readFileSync(tlPath, 'utf8'));
const NF = Math.round(TL.duration * FPS);
const RIVE_DIR = 'D:/NUBU/node_modules/@rive-app/canvas';
const FFMPEG = (() => { const p = 'D:/NUBU/node_modules/ffmpeg-static/ffmpeg.exe'; return fs.existsSync(p) ? p : 'ffmpeg'; })();

// ---------- timeline -> per-frame field values (computed in node, deterministic) ----------
const EASE = { linear: x => x, in: x => x * x * x, out: x => 1 - Math.pow(1 - x, 3), inOut: x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2, sine: x => -(Math.cos(Math.PI * x) - 1) / 2 };
function frameSets() {
  const evs = [...TL.events].sort((a, b) => a.t - b.t);
  const cur = { ...(TL.defaults || {}) }; const tweens = []; const out = [];
  let ei = 0;
  for (let f = 0; f < NF; f++) {
    const t = f / FPS + 1e-9; const changes = {};
    while (ei < evs.length && evs[ei].t <= t) {
      const e = evs[ei++];
      for (const [k, v] of Object.entries(e.set || {})) { cur[k] = v; changes[k] = v; for (let j = tweens.length - 1; j >= 0; j--) if (tweens[j].k === k) tweens.splice(j, 1); }
      for (const [k, tw] of Object.entries(e.tween || {})) { for (let j = tweens.length - 1; j >= 0; j--) if (tweens[j].k === k) tweens.splice(j, 1);
        tweens.push({ k, t0: e.t, dur: tw.dur, from: tw.from ?? (typeof cur[k] === 'number' ? cur[k] : 0), to: tw.to, ease: EASE[tw.ease || 'inOut'] }); }
    }
    for (let j = tweens.length - 1; j >= 0; j--) { const tw = tweens[j]; const x = tw.dur > 0 ? Math.min(1, Math.max(0, (t - tw.t0) / tw.dur)) : 1;
      const v = +(tw.from + (tw.to - tw.from) * tw.ease(x)).toFixed(5); if (cur[tw.k] !== v) { cur[tw.k] = v; changes[tw.k] = v; } if (x >= 1) tweens.splice(j, 1); }
    out.push(f === 0 ? { ...cur } : changes);
  }
  return out;
}
const SETS = frameSets();

// ---------- tiny localhost server ----------
const PAGE = `<!doctype html><meta charset="utf-8"><title>render</title><body style="margin:0;background:transparent">
<canvas id="c" width="${W}" height="${H}"></canvas>
<script src="/rive/rive.js"></script>
<script>
rive.RuntimeLoader.setWasmUrl('/rive/rive.wasm');
window.__errors = []; addEventListener('error', e => __errors.push(String(e.message)));
window.boot = (w, h) => new Promise((res, rej) => {
  const c = document.getElementById('c'); c.width = w; c.height = h;
  const r = new rive.Rive({ src: '/member.riv', canvas: c, artboard: ${JSON.stringify(artboard)}, stateMachines: ${JSON.stringify(opt.sm)},
    autoplay: true, autoBind: true, layout: new rive.Layout({ fit: rive.Fit.Contain, alignment: rive.Alignment.Center }),
    onLoad: () => {
      r.stopRendering(); r.scheduleRendering = () => {}; r.drawOptimization = rive.DrawOptimizationOptions.AlwaysDraw;
      const vmi = r.viewModelInstance; const fields = {}; const enums = {};
      for (const p of (vmi ? vmi.properties : [])) { fields[p.name] = String(p.type); if (fields[p.name].includes('enum')) enums[p.name] = vmi.enum(p.name).values; }
      window.R = r; window.VMI = vmi; window.FIELDS = fields;
      const b = r.artboard.bounds; window.AB = { minX: b.minX, minY: b.minY, maxX: b.maxX, maxY: b.maxY };
      window.VIEW = null; // camera rect in artboard units; null = whole artboard
      const fit = r._layout.runtimeFit(r.runtime), al = r._layout.runtimeAlignment(r.runtime);
      r.alignRenderer = function () { this.renderer.align(fit, al, { minX: 0, minY: 0, maxX: c.width, maxY: c.height }, window.VIEW || this.artboard.bounds, 1); };
      window.CLOCK = 1e9; r.lastRenderTime = 0; r.draw(window.CLOCK); r.runtime.resolveAnimationFrame(); // primes lastRenderTime, 0 s advance
      res({ fields, enums, ab: window.AB });
    },
    onLoadError: e => rej(String(e && (e.message || e.data || e))) });
});
window.setVM = (n, v) => { const t = FIELDS[n]; if (!t) throw new Error('no VM field ' + n);
  if (t.includes('enum')) { if (!VMI.enum(n).values.includes(v)) throw new Error('bad enum ' + n + '=' + v); VMI.enum(n).value = v; }
  else if (t.includes('number')) VMI.number(n).value = v; else if (t.includes('bool')) VMI.boolean(n).value = !!v; else throw new Error('type ' + t); };
// draw() only queues canvas commands; resolveAnimationFrame() is what the runtime's own rAF wrapper calls to flush them.
window.step = (sets, dtMs) => { for (const [k, v] of Object.entries(sets)) setVM(k, v); window.CLOCK += dtMs; R.draw(window.CLOCK); R.runtime.resolveAnimationFrame(); };
// Transparent background without touching the .riv: the artboard's own background fill is the first fill() after the
// per-frame clearRect(); skip exactly that call. BG_SKIPPED records its colour(s) so the run log can be checked.
window.KEEP_BG = ${opt['keep-bg'] ? 'true' : 'false'}; window.BG_SKIPPED = new Set();
(() => { const P = CanvasRenderingContext2D.prototype, oc = P.clearRect, of = P.fill; let armed = false;
  P.clearRect = function (...a) { armed = true; return oc.apply(this, a); };
  P.fill = function (...a) { if (armed && !window.KEEP_BG) { armed = false; window.BG_SKIPPED.add(String(this.fillStyle)); return; } armed = false; return of.apply(this, a); }; })();
// alpha bbox of the current canvas (pixels), threshold a>8
window.bbox = () => { const c = document.getElementById('c'), x = c.getContext('2d'); const d = x.getImageData(0, 0, c.width, c.height).data;
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0; for (let y = 0; y < c.height; y++) for (let X = 0; X < c.width; X++) { if (d[(y * c.width + X) * 4 + 3] > 8) { n++; if (X < x0) x0 = X; if (X > x1) x1 = X; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  return n ? { x0, y0, x1, y1, n } : null; };
window.png = async () => { const c = document.getElementById('c'); const b = await new Promise(r => c.toBlob(r, 'image/png')); const u = new Uint8Array(await b.arrayBuffer());
  let s = ''; for (let q = 0; q < u.length; q += 8192) s += String.fromCharCode.apply(null, u.subarray(q, q + 8192)); return btoa(s); };
</script>`;
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/') { s.writeHead(200, { 'Content-Type': 'text/html' }); return s.end(PAGE); }
  if (u === '/member.riv') { s.writeHead(200, { 'Content-Type': 'application/octet-stream' }); return fs.createReadStream(rivPath).pipe(s); }
  if (u.startsWith('/rive/')) { const f = path.join(RIVE_DIR, path.basename(u)); if (fs.existsSync(f)) { s.writeHead(200, { 'Content-Type': f.endsWith('.wasm') ? 'application/wasm' : 'text/javascript' }); return fs.createReadStream(f).pipe(s); } }
  s.writeHead(404); s.end();
});

// Pre-roll: apply the frame-0 values and run the state machine PREROLL seconds before recording, so state fades
// (aPose->natural, front->3/4 head) are already settled on frame 0. timeline.preroll overrides (default 1 s).
const PREROLL = TL.preroll ?? 1.0;
async function preroll(pg) { await pg.evaluate(([st, n, dt]) => { step(st, 0); for (let i = 0; i < n; i++) step({}, dt); }, [SETS[0], Math.round(PREROLL * FPS), 1000 / FPS]); }
async function openPage(br, port, w, h) {
  const pg = await br.newPage({ viewport: { width: 400, height: 400 } });
  const errs = []; pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); }); pg.on('pageerror', e => errs.push(String(e)));
  await pg.goto(`http://127.0.0.1:${port}/`);
  const info = await pg.evaluate(([w, h]) => boot(w, h), [w, h]);
  return { pg, info, errs };
}

(async () => {
  const port = 5300 + Math.floor(Math.random() * 500);
  await new Promise(r => srv.listen(port, '127.0.0.1', r));
  const br = await chromium.launch();
  const t0 = Date.now();
  let view;
  if (opt.view) { const [a, b, c, d] = opt.view.split(',').map(Number); view = { minX: a, minY: b, maxX: c, maxY: d }; }
  else if (opt['bounds-from']) { view = JSON.parse(fs.readFileSync(path.join(path.resolve(opt['bounds-from']), '_framing.json'))).view; }
  let figure = null, info;
  if (!view) {
    // ---- pass 1: measure figure bounds over the whole clip (artboard fitted, low res) ----
    const pw = Math.round(W / 2), ph = Math.round(H / 2);
    const P = await openPage(br, port, pw, ph); info = P.info;
    const ab = info.ab, aw = ab.maxX - ab.minX, ah = ab.maxY - ab.minY; const s = Math.min(pw / aw, ph / ah); const ox = (pw - aw * s) / 2, oy = (ph - ah * s) / 2;
    let U = null;
    for (let f = 0; f < NF; f++) {
      if (f === 0) await preroll(P.pg);
      await P.pg.evaluate(([st, dt]) => step(st, dt), [SETS[f], 1000 / FPS]);
      if (f % 3 === 0 || f === NF - 1) { const b = await P.pg.evaluate(() => bbox()); if (b) U = U ? { x0: Math.min(U.x0, b.x0), y0: Math.min(U.y0, b.y0), x1: Math.max(U.x1, b.x1), y1: Math.max(U.y1, b.y1) } : b; }
    }
    if (P.errs.length) console.warn('pass1 page errors', P.errs.slice(0, 5));
    await P.pg.close();
    if (!U) throw new Error('pass 1: every frame blank');
    figure = { minX: ab.minX + (U.x0 - 1 - ox) / s, minY: ab.minY + (U.y0 - 1 - oy) / s, maxX: ab.minX + (U.x1 + 2 - ox) / s, maxY: ab.minY + (U.y1 + 2 - oy) / s };
    const fw = figure.maxX - figure.minX, fh = figure.maxY - figure.minY;
    if (opt.bust) {
      // head-and-shoulders: region = top <bust> of the figure height; it must fill the upper 60% of the frame
      const bh = fh * +opt.bust; const vh = bh / 0.6 * (1 + PAD); const vw = vh * W / H; const cx = (figure.minX + figure.maxX) / 2; const top = figure.minY - bh * PAD * 0.6;
      view = { minX: cx - vw / 2, minY: top, maxX: cx + vw / 2, maxY: top + vh };
    } else {
      const p = PAD * Math.max(fw, fh * W / H) ; // pad relative to the limiting dimension
      view = { minX: figure.minX - p, minY: figure.minY - p * H / W, maxX: figure.maxX + p, maxY: figure.maxY + p * H / W };
    }
  }
  // ---- pass 2: full-resolution deterministic render ----
  fs.mkdirSync(outDir, { recursive: true }); for (const f of fs.readdirSync(outDir)) if (/^\d{5}\.png$/.test(f)) fs.unlinkSync(path.join(outDir, f));
  const P = await openPage(br, port, W, H); info = P.info;
  await P.pg.evaluate(v => { window.VIEW = v; }, view);
  const blank = []; const edgeHits = [];
  for (let f = 0; f < NF; f++) {
    if (f === 0) await preroll(P.pg);
      await P.pg.evaluate(([st, dt]) => step(st, dt), [SETS[f], 1000 / FPS]);
    const b64 = await P.pg.evaluate(() => png());
    fs.writeFileSync(path.join(outDir, String(f).padStart(5, '0') + '.png'), Buffer.from(b64, 'base64'));
    if (f % 15 === 0) { const b = await P.pg.evaluate(() => bbox()); if (!b) blank.push(f); else if (!opt.bust && (b.x0 <= 0 || b.y0 <= 0 || b.x1 >= W - 1 || b.y1 >= H - 1)) edgeHits.push(f); }
    if (f % 60 === 0) process.stdout.write(`\r${path.basename(outDir)} frame ${f}/${NF}`);
  }
  const bgSkipped = await P.pg.evaluate(() => [...window.BG_SKIPPED]);
  const errs = P.errs; await P.pg.close(); await br.close(); srv.close();
  process.stdout.write('\n');
  fs.writeFileSync(path.join(outDir, '_framing.json'), JSON.stringify({ riv: rivPath, artboard, timeline: TL, w: W, h: H, fps: FPS, frames: NF, view, figure, artboardBounds: info.ab, fields: info.fields, enums: info.enums }, null, 1));

  // ---- webm preview (VP9 + alpha) ----
  const webm = outDir + '.webm';
  const ff = spawnSync(FFMPEG, ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(outDir, '%05d.png'), '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', '32', '-row-mt', '1', '-auto-alt-ref', '0', webm], { encoding: 'utf8' });
  if (ff.status !== 0) console.warn('ffmpeg webm failed', ff.stderr);

  // ---- contact sheet: every 0.5 s on #2a1446 ----
  const picks = []; for (let t = 0; t < TL.duration - 1e-6; t += 0.5) picks.push(Math.min(NF - 1, Math.round(t * FPS))); picks.push(NF - 1);
  const br2 = await chromium.launch(); const pg = await br2.newPage();
  const sheet = await pg.evaluate(async ({ imgs, labels }) => {
    const L = []; for (const d of imgs) { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); L.push(i); }
    const cols = 6, tw = 240, th = Math.round(tw * L[0].height / L[0].width), lab = 20, rows = Math.ceil(L.length / cols);
    const c = new OffscreenCanvas(tw * cols, (th + lab) * rows), x = c.getContext('2d');
    x.fillStyle = '#16092a'; x.fillRect(0, 0, c.width, c.height);
    L.forEach((im, k) => { const X = (k % cols) * tw, Y = Math.floor(k / cols) * (th + lab);
      x.fillStyle = '#2a1446'; x.fillRect(X + 1, Y + lab, tw - 2, th - 1); x.drawImage(im, X + 1, Y + lab, tw - 2, th - 1);
      x.fillStyle = '#fff'; x.font = '13px sans-serif'; x.fillText(labels[k], X + 4, Y + 15); });
    const bl = await c.convertToBlob(); const u = new Uint8Array(await bl.arrayBuffer()); let s = ''; for (let q = 0; q < u.length; q += 8192) s += String.fromCharCode.apply(null, u.subarray(q, q + 8192)); return btoa(s);
  }, { imgs: picks.map(f => fs.readFileSync(path.join(outDir, String(f).padStart(5, '0') + '.png')).toString('base64')), labels: picks.map(f => `${(f / FPS).toFixed(1)}s  #${f}`) });
  fs.writeFileSync(outDir + '_sheet.png', Buffer.from(sheet, 'base64')); await br2.close();

  const nPng = fs.readdirSync(outDir).filter(f => /^\d{5}\.png$/.test(f)).length;
  console.log(JSON.stringify({ out: outDir, frames: nPng, expected: NF, blankSampled: blank, touchesEdge: edgeHits, pageErrors: errs.slice(0, 5), bgSkipped, view, secs: ((Date.now() - t0) / 1000).toFixed(1) }));
})().catch(e => { console.error(e); process.exit(1); });
