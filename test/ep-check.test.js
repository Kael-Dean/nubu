// Tests for pipeline/compose/ep-check.js (episode pre-flight lint).
// Each test builds a small fake project in a temp dir (package.json + episodes/EP09_test/compose.json + files),
// runs ep-check with --json and checks which rules fire. Run: npm test
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const SCRIPT = path.join(__dirname, '..', 'pipeline', 'compose', 'ep-check.js');

function alignment(text, dur = 0.1) {
  const characters = [...text];
  return { alignment: { characters, characterStartTimesSeconds: characters.map((_, i) => +(i * dur).toFixed(3)), characterEndTimesSeconds: characters.map((_, i) => +((i + 1) * dur).toFixed(3)) } };
}

// A compose.json that passes every rule; tests override parts of it.
function baseConfig() {
  return {
    episode: 'EP09_test',
    layout: '16x9',
    voice: 'voice.mp3',
    alignment: 'alignment.json',
    duration: 10,
    scenes: [
      { id: 'A', start: 0, end: 5 },
      { id: 'B', start: 5, end: 10 },
    ],
  };
}

// files: { 'relative/path': string | object } written under the episode dir ('/x' = under the project root)
function project({ cfg = baseConfig(), files = {}, spoken = 'สวัสดีค่ะ นูบุมาแล้ว' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'epcheck-'));
  const ep = path.join(root, 'episodes', 'EP09_test');
  fs.mkdirSync(ep, { recursive: true });
  fs.mkdirSync(path.join(root, 'assets', 'stock'), { recursive: true });
  fs.writeFileSync(path.join(root, 'package.json'), '{}');
  const all = { 'voice.mp3': '', 'alignment.json': alignment(spoken), ...files };
  for (const [rel, body] of Object.entries(all)) {
    if (body === null) continue;
    const p = rel.startsWith('/') ? path.join(root, rel) : path.join(ep, rel);
    if (rel.endsWith('/')) { fs.mkdirSync(p, { recursive: true }); continue; } // a bare directory
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, typeof body === 'string' ? body : JSON.stringify(body));
  }
  fs.writeFileSync(path.join(ep, 'compose.json'), JSON.stringify(cfg));
  return { root, ep };
}

function check(opts) {
  const { root, ep } = project(opts);
  const r = spawnSync(process.execPath, [SCRIPT, ep, '--json'], { encoding: 'utf8' });
  fs.rmSync(root, { recursive: true, force: true });
  const out = JSON.parse(r.stdout);
  return { code: r.status, ...out, rules: out.found.map((f) => `${f.level} ${f.scene} ${f.rule}`) };
}
const withScenes = (scenes, extra = {}) => ({ ...baseConfig(), duration: scenes[scenes.length - 1].end, scenes, ...extra });

// ------------------------------------------------------------------ CLI basics
test('clean episode: no findings, exit 0', () => {
  const r = check();
  assert.deepEqual(r.found, []);
  assert.equal(r.code, 0);
  assert.equal(r.summary.scenes, 2);
});

test('no argument -> usage, exit 2; missing compose.json -> exit 2', () => {
  assert.equal(spawnSync(process.execPath, [SCRIPT]).status, 2);
  assert.equal(spawnSync(process.execPath, [SCRIPT, path.join(os.tmpdir(), 'no-such-episode-dir-xyz')]).status, 2);
});

test('accepts a compose.json path as well as the episode dir', () => {
  const { root, ep } = project();
  const r = spawnSync(process.execPath, [SCRIPT, path.join(ep, 'compose.json'), '--json'], { encoding: 'utf8' });
  fs.rmSync(root, { recursive: true, force: true });
  assert.equal(r.status, 0);
});

test('an ERROR makes the exit code 1, a WARN alone does not', () => {
  assert.equal(check({ files: { 'voice.mp3': null } }).code, 1);
  assert.equal(check({ cfg: withScenes([{ id: 'A', start: 0, end: 12 }]) }).code, 0); // long2d is a WARN
});

// ------------------------------------------------------------------ 1. files
test('missing voice / alignment / music -> missing-file ERROR', () => {
  assert.ok(check({ files: { 'voice.mp3': null } }).rules.includes('ERROR - missing-file'));
  const r = check({ cfg: { ...baseConfig(), audio: { music: { file: 'bgm.mp3' } } } });
  assert.ok(r.found.some((f) => f.rule === 'missing-file' && f.msg.includes('bgm.mp3')));
});

// ------------------------------------------------------------------ 2. timeline
test('gap between scenes -> ERROR (black frames); overlap -> WARN', () => {
  const gap = check({ cfg: withScenes([{ id: 'A', start: 0, end: 4 }, { id: 'B', start: 5, end: 10 }]) });
  assert.ok(gap.rules.includes('ERROR B timeline'));
  const ov = check({ cfg: withScenes([{ id: 'A', start: 0, end: 5 }, { id: 'B', start: 4.5, end: 10 }]) });
  assert.ok(ov.rules.includes('WARN B timeline'));
  assert.ok(!ov.rules.includes('ERROR B timeline'));
});

test('end <= start -> ERROR', () => {
  assert.ok(check({ cfg: withScenes([{ id: 'A', start: 0, end: 5 }, { id: 'B', start: 5, end: 5 }]) }).rules.includes('ERROR B timeline'));
});

test('last scene not matching duration -> WARN, unless music is beat-synced', () => {
  assert.ok(check({ cfg: { ...baseConfig(), duration: 12 } }).rules.includes('WARN - timeline'));
  const synced = { ...baseConfig(), duration: 12, audio: { music: { file: 'bgm.mp3', beatSync: true } } };
  assert.ok(!check({ cfg: synced, files: { 'bgm.mp3': '' } }).rules.includes('WARN - timeline'));
});

// ------------------------------------------------------------------ 3. channel name for TTS
test('voice text must spell the name นูบุ', () => {
  assert.ok(!check({ spoken: 'สวัสดีค่ะ นูบุมาแล้ว' }).rules.includes('ERROR - tts-name'));
  for (const bad of ['NUBU', 'nubu', 'นูบู', 'นูหบุ', 'หนูบุ']) {
    assert.ok(check({ spoken: `สวัสดีค่ะ ${bad}มาแล้ว` }).rules.includes('ERROR - tts-name'), bad);
  }
});

test('a script .txt next to the voice that says NUBU -> tts-name ERROR', () => {
  const r = check({ files: { 'script.txt': 'สวัสดีค่ะ NUBU มาแล้ว' } });
  assert.ok(r.found.some((f) => f.rule === 'tts-name' && f.msg.includes('script.txt')));
});

// ------------------------------------------------------------------ 4. holdMic
test('holdMic in compose.json -> ERROR; in this episode\'s pipeline timeline -> WARN', () => {
  const cfg = baseConfig(); cfg.scenes[0].gesture = 'holdMic';
  assert.ok(check({ cfg }).rules.includes('ERROR - holdMic'));
  const r = check({ files: { '/pipeline/timelines/EP09_nubu.json': { events: [{ set: { gesture: 'holdMic' } }] }, '/pipeline/timelines/EP08_nubu.json': '"holdMic"' } });
  assert.deepEqual(r.rules, ['WARN - holdMic']); // EP08's file is not this episode's
});

// ------------------------------------------------------------------ 5. long 2D
test('2D scene over 10 s -> long2d WARN; video scenes, lintIgnore and check.max2dSeconds change that', () => {
  assert.ok(check({ cfg: withScenes([{ id: 'A', start: 0, end: 12 }]) }).rules.includes('WARN A long2d'));
  assert.deepEqual(check({ cfg: withScenes([{ id: 'A', start: 0, end: 12, type: 'cine' }]) }).found, []);
  assert.deepEqual(check({ cfg: withScenes([{ id: 'A', start: 0, end: 12, lintIgnore: ['long2d'] }]) }).found, []);
  assert.deepEqual(check({ cfg: withScenes([{ id: 'A', start: 0, end: 12 }], { check: { max2dSeconds: 15 } }) }).found, []);
});

test('share3d counts video/cine time', () => {
  const r = check({ cfg: withScenes([{ id: 'A', start: 0, end: 5 }, { id: 'B', start: 5, end: 10, type: 'cine' }]) });
  assert.equal(r.summary.share3d, 0.5);
});

// ------------------------------------------------------------------ 6. stock
test('missing stock clip -> ERROR; clip shorter than the scene -> stock-loop WARN', () => {
  const miss = check({ cfg: withScenes([{ id: 'A', start: 0, end: 5, stock: { kind: 'video', file: 'nope.mp4' } }]) });
  assert.ok(miss.rules.includes('ERROR A missing-file'));
  const short = check({ cfg: withScenes([{ id: 'A', start: 0, end: 5, stock: { kind: 'video', file: 'clip.mp4', dur: 3 } }]), files: { '/assets/stock/clip.mp4': '' } });
  assert.deepEqual(short.rules, ['WARN A stock-loop']);
});

test('per-layout stock entry is used', () => {
  const sc = { id: 'A', start: 0, end: 5, stock: { '16x9': { kind: 'video', file: 'wide.mp4', dur: 9 } } };
  assert.ok(check({ cfg: withScenes([sc]) }).rules.includes('ERROR A missing-file'));
  assert.deepEqual(check({ cfg: withScenes([sc]), files: { '/assets/stock/wide.mp4': '' } }).found, []);
});

// ------------------------------------------------------------------ 7. images / sequences
test('missing photo -> ERROR; found in episode or stock dir -> ok', () => {
  assert.ok(check({ cfg: withScenes([{ id: 'A', start: 0, end: 5, items: [{ photo: 'img/a.png' }] }]) }).rules.includes('ERROR A missing-file'));
  assert.deepEqual(check({ cfg: withScenes([{ id: 'A', start: 0, end: 5, items: [{ photo: 'img/a.png' }] }]), files: { 'img/a.png': '' } }).found, []);
  assert.deepEqual(check({ cfg: withScenes([{ id: 'A', start: 0, end: 5, items: [{ photo: 'b.jpg' }] }]), files: { '/assets/stock/b.jpg': '' } }).found, []);
});

test('image sequence with fewer frames than seqN -> ERROR; _before_defringe copy -> WARN', () => {
  const files = { 'seq/0001.png': '', 'seq/0002.png': '' };
  const few = check({ cfg: withScenes([{ id: 'A', start: 0, end: 5, items: [{ seq: 'seq', seqN: 3 }] }]), files });
  assert.ok(few.rules.includes('ERROR A missing-file'));
  const stale = check({ cfg: withScenes([{ id: 'A', start: 0, end: 5, items: [{ seq: 'seq', seqN: 2 }] }]), files: { ...files, 'seq/_before_defringe/': '' } });
  assert.deepEqual(stale.rules, ['WARN A stale-defringe']);
});

// ------------------------------------------------------------------ 8. safe zone (9:16)
const vertical = (scenes) => ({ ...withScenes(scenes), layout: '9x16', layouts: { '9x16': { W: 1080, H: 1920 } } });

test('9:16 photo frame below the subject band -> safe-zone WARN; inside -> ok', () => {
  const low = check({ cfg: vertical([{ id: 'A', start: 0, end: 5, items: [{ frame: { x: 100, y: 900, w: 600, h: 600 } }] }]) });
  assert.ok(low.rules.includes('WARN A safe-zone'));
  assert.deepEqual(check({ cfg: vertical([{ id: 'A', start: 0, end: 5, items: [{ frame: { x: 100, y: 300, w: 600, h: 600 } }] }]) }).found, []);
});

test('bare character art may run down if its head is in the band; full-bleed art is skipped', () => {
  assert.deepEqual(check({ cfg: vertical([{ id: 'A', start: 0, end: 5, items: [{ style: 'bare', frame: { x: 100, y: 400, w: 600, h: 1400 } }] }]) }).found, []);
  assert.deepEqual(check({ cfg: vertical([{ id: 'A', start: 0, end: 5, items: [{ frame: { x: 0, y: 0, w: 1080, h: 1920 } }] }]) }).found, []);
});

test('16:9 has no subject band', () => {
  assert.deepEqual(check({ cfg: withScenes([{ id: 'A', start: 0, end: 5, items: [{ frame: { x: 100, y: 900, w: 600, h: 600 } }] }]) }).found, []);
});

test('9:16 text outside the band -> safe-zone WARN', () => {
  assert.ok(check({ cfg: vertical([{ id: 'A', start: 0, end: 5, title: { text: 'ข่าวด่วน', y: 1500, size: 40 } }]) }).rules.includes('WARN A safe-zone'));
});

// ------------------------------------------------------------------ 9. on-screen text
test('big hook text (>= 60px) not centred -> center ERROR; centred -> ok; unknown position -> no finding', () => {
  const off = check({ cfg: withScenes([{ id: 'A', start: 0, end: 5, hook: { text: 'ข่าวใหญ่', size: 80, x: 100, w: 600 } }]) });
  assert.ok(off.rules.includes('ERROR A center'));
  assert.deepEqual(check({ cfg: withScenes([{ id: 'A', start: 0, end: 5, hook: { text: 'ข่าวใหญ่', size: 80, x: 660, w: 600 } }]) }).found, []);
  assert.deepEqual(check({ cfg: withScenes([{ id: 'A', start: 0, end: 5, hook: { text: 'ข่าวใหญ่', size: 80, center: true } }]) }).found, []);
  assert.deepEqual(check({ cfg: withScenes([{ id: 'A', start: 0, end: 5, hook: { text: 'ข่าวใหญ่', size: 80 } }]) }).found, []);
  assert.deepEqual(check({ cfg: withScenes([{ id: 'A', start: 0, end: 5, hook: { text: 'ข่าวใหญ่', size: 40, x: 100, w: 600 } }]) }).found, []);
});

test('label that repeats what is being said -> repeats-subs WARN', () => {
  const spoken = 'วันนี้มีข่าวดีมาบอก';
  const r = check({ spoken, cfg: withScenes([{ id: 'A', start: 0, end: 5, label: { text: 'มีข่าวดีมาบอก', size: 40, t: 0.5 } }]) });
  assert.ok(r.rules.includes('WARN A repeats-subs'));
  assert.deepEqual(check({ spoken, cfg: withScenes([{ id: 'A', start: 0, end: 5, label: { text: 'คัมแบ็กเดือนหน้า', size: 40, t: 0.5 } }]) }).found, []);
});

test('two labels on screen together at nearly the same height -> overlap ERROR', () => {
  const a = { text: 'บรรทัดหนึ่ง', size: 44, t: 1, until: 3, y: 500 };
  const near = check({ cfg: withScenes([{ id: 'A', start: 0, end: 5, labels: [a, { ...a, text: 'บรรทัดสอง', y: 520 }] }]) });
  assert.ok(near.rules.includes('ERROR A overlap'));
  // far apart in height, or one after the other in time, or no y (template stacks them): fine
  assert.deepEqual(check({ cfg: withScenes([{ id: 'A', start: 0, end: 5, labels: [a, { ...a, text: 'บรรทัดสอง', y: 700 }] }]) }).found, []);
  assert.deepEqual(check({ cfg: withScenes([{ id: 'A', start: 0, end: 5, labels: [a, { ...a, text: 'บรรทัดสอง', t: 3, until: 4 }] }]) }).found, []);
  assert.deepEqual(check({ cfg: withScenes([{ id: 'A', start: 0, end: 5, labels: [{ ...a, y: undefined }, { ...a, text: 'บรรทัดสอง', y: undefined }] }]) }).found, []);
});

// ------------------------------------------------------------------ inherit
test('scenes inherit shared blocks before checking (as compose.js does)', () => {
  const cfg = withScenes([{ id: 'A', start: 0, end: 5, inherit: 'hook' }], { shared: { hook: { hook: { text: 'ข่าวใหญ่', size: 80, x: 100, w: 600 } } } });
  assert.ok(check({ cfg }).rules.includes('ERROR A center'));
});
