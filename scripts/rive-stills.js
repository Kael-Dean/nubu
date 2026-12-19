// Still renders of nubu.riv through the real runtime (pipeline/render.html), for outfit/prop checks.
// usage: node scripts/rive-stills.js <riv relative to repo> <outDir> <shots.json>
// shots.json: [{ "name": "o2_v0", "steps": [ { "set": {"outfit":2,"view":0}, "sec": 1.0 }, ... ] }]  each shot = fresh load; steps run in order
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const [riv, outDir, shotsFile] = process.argv.slice(2);
const shots = JSON.parse(fs.readFileSync(shotsFile, 'utf8'));
const W = 690, H = 695;
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  const ext = path.extname(p); res.writeHead(200, { 'Content-Type': ext === '.wasm' ? 'application/wasm' : ext === '.js' ? 'text/javascript' : ext === '.html' ? 'text/html' : 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  for (const shot of shots) {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    page.on('console', m => { if (m.type() === 'error') console.log('[page]', m.text()); });
    await page.goto(`http://127.0.0.1:${port}/pipeline/render.html?w=${W}&h=${H}&src=${encodeURIComponent('/' + riv.split(path.sep).join('/'))}`);
    for (let i = 0; i < 600; i++) { const s = await page.evaluate(() => { window.__step(1 / 60); return { ready: window.__ready, err: window.__error }; }); if (s.err) throw new Error(s.err); if (s.ready) break; await page.waitForTimeout(10); }
    for (const st of shot.steps) {
      await page.evaluate(({ set, n }) => { for (const [k, v] of Object.entries(set || {})) window.__set(k, v); for (let i = 0; i < n; i++) window.__step(1 / 60); }, { set: st.set, n: Math.round((st.sec || 0.5) * 60) });
    }
    await (await page.$('#c')).screenshot({ path: path.join(outDir, shot.name + '.png'), omitBackground: true });
    await page.close();
  }
  await browser.close(); server.close(); console.log('done', shots.length);
})().catch(e => { console.error('FAILED', e.message); server.close(); process.exit(1); });
