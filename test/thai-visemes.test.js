// Tests for pipeline/thai-visemes.js (Thai character timings -> Nubu mouth timeline).
// The script is a CLI with top-level code, so each test writes an alignment.json to a temp dir,
// runs the script, and reads the timeline it writes. Run: npm test
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const SCRIPT = path.join(__dirname, '..', 'pipeline', 'thai-visemes.js');
const V = { closed: 0, small: 1, wide: 2, round: 3, pursed: 4, smile: 5, fTeeth: 7, tongueUp: 8, sTeeth: 9, mid: 10 };
const LEAD = 0.067;

// Build an ElevenLabs-style alignment where every character lasts `dur` seconds.
function alignment(text, dur = 0.3, key = 'alignment') {
  const characters = [...text];
  const st = characters.map((_, i) => +(i * dur).toFixed(3));
  const en = characters.map((_, i) => +((i + 1) * dur).toFixed(3));
  return { [key]: { characters, characterStartTimesSeconds: st, characterEndTimesSeconds: en } };
}

function run(al, extra = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'visemes-'));
  const inp = path.join(dir, 'alignment.json'), out = path.join(dir, 'timeline.json');
  fs.writeFileSync(inp, JSON.stringify(al));
  execFileSync(process.execPath, [SCRIPT, inp, out, ...extra], { stdio: 'pipe' });
  const tl = JSON.parse(fs.readFileSync(out, 'utf8'));
  fs.rmSync(dir, { recursive: true, force: true });
  return tl;
}

// The mouth changes between the opening event and the two closing events.
const body = (tl) => tl.events.slice(1).filter((e) => 'viseme' in e.set).slice(0, -2);
const shapes = (tl) => body(tl).map((e) => e.set.viseme);
// Main shapes only, to check the letter -> mouth mapping: with --mid-step 0 the in-betweens get zero length
// (same time as the next shape), so drop any event that the next event replaces at the same time.
const mainShapes = (text, dur) => {
  const ev = body(run(alignment(text, dur), ['--mid-step', '0']));
  return ev.filter((e, i) => !(ev[i + 1] && ev[i + 1].t === e.t)).map((e) => e.set.viseme);
};

test('timeline frame: opening state, closing events, duration = last char end + tail', () => {
  const tl = run(alignment('มา', 0.3));
  assert.deepEqual(tl.events[0], { t: 0, set: { expression: 1, viseme: 0, pose: 0, view: 0 } });
  const n = tl.events.length;
  assert.deepEqual(tl.events[n - 2], { t: +(0.6 + 0.05 - LEAD).toFixed(3), set: { viseme: 0 } });
  assert.deepEqual(tl.events[n - 1], { t: 0.85, set: { viseme: -1 } });
  assert.equal(tl.duration, 1.2); // 0.6 + default tail 0.6
});

test('--expression, --tail and --wave-first are applied', () => {
  const tl = run(alignment('มา', 0.3), ['--expression', '3', '--tail', '1', '--wave-first', '1.6']);
  assert.equal(tl.events[0].set.expression, 3);
  assert.equal(tl.events[0].set.pose, 1);
  assert.ok(tl.events.some((e) => e.t === 1.6 && e.set.pose === 0), 'wave ends at --wave-first');
  assert.equal(tl.duration, 1.6);
});

test('reads normalizedAlignment when alignment is missing', () => {
  assert.deepEqual(shapes(run(alignment('มา', 0.3, 'normalizedAlignment'))), shapes(run(alignment('มา', 0.3))));
});

test('consonant groups map to their own mouths', () => {
  assert.deepEqual(mainShapes('ม', 0.3), [V.closed]);     // labial: lips close
  assert.deepEqual(mainShapes('ฟ', 0.3), [V.fTeeth]);
  assert.deepEqual(mainShapes('ส', 0.3), [V.sTeeth]);
  assert.deepEqual(mainShapes('ล', 0.3), [V.tongueUp]);
  assert.deepEqual(mainShapes('ว', 0.3), [V.pursed]);     // ว rounds the lips
  assert.deepEqual(mainShapes('ก', 0.3), [V.small]);      // any other consonant
});

test('vowel groups map to their mouths', () => {
  assert.deepEqual(mainShapes('กา', 0.3), [V.small, V.wide]);
  assert.deepEqual(mainShapes('กิ', 0.3), [V.small, V.smile]);
  assert.deepEqual(mainShapes('กุ', 0.3), [V.small, V.pursed]);
  assert.deepEqual(mainShapes('โก', 0.3), [V.round, V.small]);
});

test('channel name นูบุ: tongue-up, pursed, closed, pursed', () => {
  assert.deepEqual(mainShapes('นูบุ', 0.3), [V.tongueUp, V.pursed, V.closed, V.pursed]);
});

test('tone marks have no mouth of their own', () => {
  assert.deepEqual(mainShapes('ก่า', 0.3), [V.small, V.wide]);
  assert.deepEqual(mainShapes('ก้', 0.3), [V.small]);
});

// Known gap (found while writing these tests): a tone mark between consonant and vowel (ว่า บ้าน ล้าน ห้า)
// stops the vowel pull, because vt() only pulls when the character right before the vowel is a consonant.
// So า in ก่า opens exactly at its written time instead of early. Marked todo: decide with the owner before changing.
test('a tone mark between consonant and vowel keeps the vowel pull', { todo: 'vt() skips tone marks — not fixed yet' }, () => {
  const wide = body(run(alignment('ก่า', 0.3), ['--mid-step', '0'])).find((e) => e.set.viseme === V.wide);
  assert.ok(wide.t < +(0.6 - LEAD).toFixed(3), `า (written at 0.6 s) should open early, opens at ${wide.t + LEAD}s`);
});

test('อ is a round vowel after a consonant, silent at the start of a syllable', () => {
  assert.deepEqual(mainShapes('ขอ', 0.3), [V.small, V.round]);
  assert.deepEqual(mainShapes('อา', 0.3), [V.wide]);
});

test('ำ opens wide then closes', () => {
  assert.deepEqual(mainShapes('กำ', 0.3), [V.small, V.wide, V.closed]);
});

test('ๆ closes then repeats the last open shape', () => {
  assert.deepEqual(mainShapes('กาๆ', 0.3), [V.small, V.wide, V.closed, V.wide]);
});

test('a pause longer than 0.12 s closes the mouth, a short space does not', () => {
  assert.ok(mainShapes('กา กา', 0.3).includes(V.closed));
  assert.ok(!mainShapes('กา กา', 0.1).includes(V.closed));
});

test('every shape leads its sound by 2 frames (0.067 s) and never goes below 0', () => {
  const ev = body(run(alignment('มา', 0.3), ['--mid-step', '0']));
  // ม at 0 -> clamped to 0; า starts at 0.3, pulled into ม by --pull 0.5 = 0.15, minus lead
  assert.equal(ev[0].t, 0);
  assert.equal(ev[1].t, +(0.15 - LEAD).toFixed(3));
});

test('a vowel never hides a special consonant for less than 2 frames', () => {
  // ม lasts only 0.08 s: า may be pulled forward, but ม must still show for >= 0.067 s
  const ev = body(run(alignment('มา', 0.08), ['--mid-step', '0', '--lead', '0']));
  assert.equal(ev[0].set.viseme, V.closed);
  assert.ok(ev[1].t - ev[0].t >= 0.067 - 1e-9, `ม shown ${ev[1].t - ev[0].t}s`);
});

test('a big jump (closed -> wide) passes through a_mid', () => {
  const s = shapes(run(alignment('มา', 0.3)));
  const i = s.indexOf(V.wide);
  assert.ok(i > 0 && s[i - 1] === V.mid, `expected a_mid before wide, got ${JSON.stringify(s)}`);
});

test('no flicker: times only go forward and no shape repeats back to back', () => {
  const tl = run(alignment('สวัสดีค่ะ นูบุมาแล้ว วันนี้มีข่าวดีๆ มาเล่าให้ฟัง', 0.07));
  const ev = body(tl);
  for (let i = 1; i < ev.length; i++) {
    assert.ok(ev[i].t >= ev[i - 1].t, `time goes back at ${i}`);
    assert.notEqual(ev[i].set.viseme, ev[i - 1].set.viseme, `repeat at ${i}`);
  }
  const ok = new Set(Object.values(V));
  for (const e of ev) assert.ok(ok.has(e.set.viseme), `unknown viseme ${e.set.viseme}`);
});

test('fast speech: every main shape holds at least 0.06 s (no flicker)', () => {
  const ev = body(run(alignment('มามิมุมามิมุ สวัสดีค่ะ', 0.02), ['--mid-step', '0', '--lead', '0']));
  const main = ev.filter((e, i) => !(ev[i + 1] && ev[i + 1].t === e.t));
  for (let i = 1; i < main.length; i++) assert.ok(main[i].t - main[i - 1].t >= 0.06 - 1e-9, `shape ${i - 1} held ${(main[i].t - main[i - 1].t).toFixed(3)}s`);
});
