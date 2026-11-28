#!/usr/bin/env node
// Episode pre-flight check: catches, from compose.json alone, the mistakes the owner had to catch by eye in EP01–EP03.
// Zero tokens, about a second. Run it before every stills, draft or final render.
//   node pipeline/compose/ep-check.js <episode dir | compose.json> [--json] [--quiet]
// Exit code 1 when there is at least one ERROR (pipeline/ep.js final refuses to render then).
// Silence a rule for one scene with  "lintIgnore": ["long2d", ...]  on that scene.
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const flag = (f) => args.includes('--' + f);
let target = args.find((a) => !a.startsWith('--'));
if (!target) { console.error('usage: node ep-check.js <episode dir | compose.json> [--json] [--quiet]'); process.exit(2); }
target = path.resolve(target);
const cfgPath = fs.existsSync(target) && fs.statSync(target).isDirectory() ? path.join(target, 'compose.json') : target;
if (!fs.existsSync(cfgPath)) { console.error('compose.json not found: ' + cfgPath); process.exit(2); }
const EP = path.dirname(cfgPath);
let ROOT = EP;
while (!fs.existsSync(path.join(ROOT, 'package.json')) && path.dirname(ROOT) !== ROOT) ROOT = path.dirname(ROOT);

const raw = fs.readFileSync(cfgPath, 'utf8');
const CFG = JSON.parse(raw);
const R = (p) => path.resolve(EP, p);
const stockDir = R(CFG.stockDir || '../../assets/stock');
const resolveAsset = (rel) => { for (const b of [EP, stockDir, ROOT]) { const p = path.resolve(b, rel); if (fs.existsSync(p)) return p; } return null; };

const L = (CFG.layouts || {})[CFG.layout || '16x9'] || { W: 1920, H: 1080 };
const W = L.W, H = L.H, CX = W / 2;
const CK = CFG.check || {};
// key subject band: subtitles and Nubu cover the bottom of a 9:16 frame (EP03: the phone in shot C was hidden there)
const SAFE = CK.safe || (H > W ? { yMin: 220, yMax: 1100 } : null);
const MAX_2D = CK.max2dSeconds ?? 10;
const BIG = CK.bigTextSize ?? 60;

const found = [];
const add = (level, scene, rule, msg) => found.push({ level, scene, rule, msg });
const ERR = (s, r, m) => add('ERROR', s, r, m), WARN = (s, r, m) => add('WARN', s, r, m);

// ---------------------------------------------------------------- scenes (with inherit, as compose.js does)
const resolveScene = (sc) => { let s = { ...sc }; if (s.inherit) for (const k of [].concat(s.inherit)) s = { ...(CFG.shared || {})[k], ...s }; return s; };
const SCENES = (CFG.scenes || []).map(resolveScene);
const ignored = (sc, rule) => (sc.lintIgnore || []).includes(rule);

// ---------------------------------------------------------------- 1. files the render needs
for (const k of ['voice', 'alignment', 'nubu']) if (CFG[k] && !fs.existsSync(R(CFG[k]))) ERR('-', 'missing-file', `${k}: ${CFG[k]}`);
const music = CFG.audio && CFG.audio.music;
if (music && music.file && !fs.existsSync(R(music.file))) ERR('-', 'missing-file', `music: ${music.file}`);

// ---------------------------------------------------------------- 2. timeline continuity
let prevEnd = 0;
for (const sc of SCENES) {
  if (typeof sc.start !== 'number' || typeof sc.end !== 'number') continue;
  if (sc.end <= sc.start) ERR(sc.id, 'timeline', `end ${sc.end} ≤ start ${sc.start}`);
  if (Math.abs(sc.start - prevEnd) > 0.02) (sc.start > prevEnd ? ERR : WARN)(sc.id, 'timeline', sc.start > prevEnd ? `gap ${(sc.start - prevEnd).toFixed(2)} s before this scene (black frames)` : `overlaps previous scene by ${(prevEnd - sc.start).toFixed(2)} s`);
  prevEnd = sc.end;
}
const beatSync = !!(music && music.beatSync);
if (CFG.duration && Math.abs(prevEnd - CFG.duration) > 0.05 && !beatSync) WARN('-', 'timeline', `last scene ends ${prevEnd} s but duration is ${CFG.duration} s`);

// ---------------------------------------------------------------- alignment (spoken text by time)
let AL = null;
try { AL = JSON.parse(fs.readFileSync(R(CFG.alignment), 'utf8')).alignment; } catch { /* reported above */ }
const norm = (s) => String(s).replace(/<[^>]+>/g, '').replace(/[\s.,!?…“”"'‘’()\-–—:;ๆฯ·]/g, '').toLowerCase();
const spokenBetween = (a, b) => {
  if (!AL) return '';
  let s = '';
  for (let i = 0; i < AL.characters.length; i++) if (AL.characterStartTimesSeconds[i] >= a && AL.characterStartTimesSeconds[i] <= b) s += AL.characters[i];
  return norm(s);
};

// ---------------------------------------------------------------- 3. TTS pronunciation of the channel name
// The TTS text must spell the name นูบุ (as EP01). NUBU is read นูบู and นูหบุ is read นุ-หะ-บู
// (owner rejected both in EP03). On-screen text may still say NUBU.
const BAD_NAME = /nubu|นูหบุ|นูบู|หนูบุ/i;
if (AL) {
  const said = AL.characters.join('');
  const m = said.match(BAD_NAME);
  if (m) ERR('-', 'tts-name', `voice text contains "${m[0]}" — write นูบุ for TTS`);
}
if (CFG.voice) {
  const vdir = path.dirname(R(CFG.voice));
  for (const f of fs.existsSync(vdir) ? fs.readdirSync(vdir) : []) {
    if (!/\.(txt|md)$/i.test(f)) continue;
    const t = fs.readFileSync(path.join(vdir, f), 'utf8');
    const m = t.match(BAD_NAME);
    if (m) ERR('-', 'tts-name', `${path.basename(vdir)}/${f} contains "${m[0]}" — write นูบุ for TTS`);
  }
}

// ---------------------------------------------------------------- 4. banned gesture (hand looks wrong)
const gestureFiles = [cfgPath];
const tlDir = path.join(ROOT, 'pipeline', 'timelines');
const epShort = (CFG.episode || path.basename(EP)).split('_')[0];
if (fs.existsSync(tlDir)) for (const f of fs.readdirSync(tlDir)) if (f.startsWith(epShort) && f.endsWith('.json')) gestureFiles.push(path.join(tlDir, f));
for (const f of gestureFiles) if (/holdMic/.test(fs.readFileSync(f, 'utf8'))) (f === cfgPath ? ERR : WARN)('-', 'holdMic', `${path.relative(ROOT, f)} uses holdMic — its hand looks wrong, pick another gesture`);

// ---------------------------------------------------------------- per scene
const isVideoBg = (sc) => sc.type === 'cine' || (sc.stock && sc.stock.kind === 'video');
let dur2d = 0, dur3d = 0;
for (const sc of SCENES) {
  const id = sc.id, d = (sc.end ?? 0) - (sc.start ?? 0);
  if (isVideoBg(sc)) dur3d += d; else dur2d += d;

  // 5. long flat 2D scene
  if (!isVideoBg(sc) && d > MAX_2D && !ignored(sc, 'long2d')) WARN(id, 'long2d', `2D scene runs ${d.toFixed(1)} s (> ${MAX_2D} s): add a cut or a 3D/cine insert`);

  // 6. stock clip exists and is long enough (compose loops a short clip, which shows)
  const st = sc.stock && (sc.stock[CFG.layout] || sc.stock);
  if (st && st.file) {
    const f = path.resolve(stockDir, st.file);
    if (!fs.existsSync(f)) ERR(id, 'missing-file', `stock ${st.file} not found — compose silently falls back to a plain graphic`);
    if (st.kind === 'video' && st.dur && st.dur < d - 0.05 && !ignored(sc, 'stock-loop')) WARN(id, 'stock-loop', `stock clip ${st.dur} s is shorter than the scene ${d.toFixed(2)} s — it will loop`);
  }

  // 7. image sequences / photos exist; stale unmatte copies
  const walkAssets = (o) => {
    if (!o || typeof o !== 'object') return;
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === 'string' && (['seq', 'src', 'image', 'img', 'photo'].includes(k) || /\.(png|jpe?g|webp|svg)$/i.test(v)) && !/^(https?:|data:)/.test(v) && v.length < 400) {
        const p = resolveAsset(v);
        if (!p) ERR(id, 'missing-file', `${k}: ${v}`);
        else if (fs.statSync(p).isDirectory()) {
          if (fs.existsSync(path.join(p, '_before_defringe')) || fs.existsSync(path.join(path.dirname(p), '_before_defringe'))) WARN(id, 'stale-defringe', `${v}: a _before_defringe/ copy sits next to it — unmatte may re-read it; delete it once the cut is final`);
          if (o.seqN) { const n = fs.readdirSync(p).filter((f) => /\.(png|webp|jpe?g)$/i.test(f)).length; if (n < o.seqN) ERR(id, 'missing-file', `${v}: ${n} frames, seqN says ${o.seqN}`); }
        }
      } else if (typeof v === 'object') walkAssets(v);
    }
  };
  walkAssets(sc);

  // 8. frames (photos / members) inside the key-subject band
  for (const it of sc.items || []) {
    const fr = it.frame; if (!fr || !SAFE) continue;
    if (fr.w >= W * 0.9 || ignored(sc, 'safe-zone')) continue; // full-bleed background art
    // cards/photos must sit wholly in the band; bare character art may run down behind Nubu, but its head must be in it
    const low = it.style === 'bare' ? fr.y + Math.min(fr.h, 500) : fr.y + fr.h;
    if (fr.y < SAFE.yMin - 1 || low > SAFE.yMax + 1) WARN(id, 'safe-zone', `item ${it.seq || it.src || it.pcName || ''} frame y ${fr.y}–${fr.y + fr.h} leaves the subject band ${SAFE.yMin}–${SAFE.yMax} (subtitles/Nubu cover the bottom)`);
  }

  // 9. on-screen text: collect every element with text
  const texts = [];
  const box = sc.box || null;
  const collect = (o, parent) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { for (const x of o) collect(x, parent); return; }
    if (typeof o.text === 'string' && o.text.trim()) texts.push({ o, parent });
    for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object' && k !== 'stock' && k !== 'theme') collect(v, k);
  };
  collect(sc, null);
  const centred = (o) => {
    if (o.center === true || o.align === 'center' || o.centre === true) return true;
    const x = o.x ?? (box && box.x), w = o.w ?? (box && box.w);
    if (typeof x === 'number' && typeof w === 'number') return Math.abs(x + w / 2 - CX) <= 12;
    if (typeof o.cx === 'number') return Math.abs(o.cx - CX) <= 12;
    return null; // the scene template decides; cannot tell
  };
  for (const { o, parent } of texts) {
    const size = o.size || 0;
    const plain = String(o.text).replace(/<[^>]+>/g, ' ').trim();
    // big hook text centred
    if (size >= BIG && centred(o) === false && !ignored(sc, 'center')) ERR(id, 'center', `"${plain.slice(0, 30)}" is ${size}px but not centred — big hook text is always centred`);
    // inside the band
    const y = o.y ?? (parent === 'lines' && box ? box.y : undefined);
    if (SAFE && typeof y === 'number' && (y < SAFE.yMin - 1 || y > SAFE.yMax) && !ignored(sc, 'safe-zone')) WARN(id, 'safe-zone', `"${plain.slice(0, 30)}" at y ${y} is outside ${SAFE.yMin}–${SAFE.yMax}`);
    // label that just repeats the subtitle
    if (typeof o.t === 'number' && size >= 30 && parent !== 'lines' && !ignored(sc, 'repeats-subs')) {
      const n = norm(plain);
      if (n.length >= 6 && spokenBetween(o.t - 1.5, (o.until ?? o.t + 3) + 0.5).includes(n)) WARN(id, 'repeats-subs', `"${plain.slice(0, 30)}" repeats what the subtitle already says`);
    }
  }
  // labels that overlap in time near the same height
  const timed = texts.map(({ o, parent }) => ({ o, parent, a: o.t, b: o.until ?? sc.end, y: o.y })).filter((x) => typeof x.a === 'number' && (x.o.size || 40) >= 30 && x.parent !== 'lines');
  for (let i = 0; i < timed.length; i++) for (let j = i + 1; j < timed.length; j++) {
    const A = timed[i], B = timed[j];
    const ov = Math.min(A.b, B.b) - Math.max(A.a, B.a);
    if (ov <= 0.05 || ignored(sc, 'overlap')) continue;
    // rows without a y are stacked by the scene template (lists, checklists) — only explicit positions can collide
    const near = typeof A.y === 'number' && typeof B.y === 'number' && Math.abs(A.y - B.y) < Math.max(A.o.size || 44, B.o.size || 44) * 1.6;
    if (near) ERR(id, 'overlap', `"${String(A.o.text).replace(/<[^>]+>/g, '').slice(0, 22)}" and "${String(B.o.text).replace(/<[^>]+>/g, '').slice(0, 22)}" are on screen together for ${ov.toFixed(2)} s at nearly the same height`);
  }
}

// ---------------------------------------------------------------- report
const total = dur2d + dur3d || 1;
const summary = { episode: CFG.episode || path.basename(EP), scenes: SCENES.length, duration: CFG.duration, share3d: +(dur3d / total).toFixed(2), errors: found.filter((f) => f.level === 'ERROR').length, warnings: found.filter((f) => f.level === 'WARN').length };
if (flag('json')) { console.log(JSON.stringify({ summary, found }, null, 1)); }
else {
  for (const f of found) if (!flag('quiet') || f.level === 'ERROR') console.log(`${f.level.padEnd(5)} [${f.scene}] ${f.rule}: ${f.msg}`);
  console.log(`ep-check ${summary.episode}: ${summary.scenes} scenes, ${summary.duration ?? '?'} s, video/3D ${Math.round(summary.share3d * 100)}% · ${summary.errors} error(s), ${summary.warnings} warning(s)`);
  console.log('ตรวจด้วยตาเองต่อ (เครื่องตรวจไม่ได้): หัวในการ์ดไม่โดนครอป · ขอบ cut-out ตัวละคร · พื้นหน้าดำว่าง · UI ที่ซ่อนไม่โผล่เป็นผี');
}
process.exit(summary.errors ? 1 : 0);
