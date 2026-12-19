// Phrase-level Thai subtitles from an ElevenLabs character alignment.
// Thai has no word spaces: the script's spaces/line breaks are the phrase boundaries.
const fs = require('fs');

function tokens(alignmentPath) {
  const j = JSON.parse(fs.readFileSync(alignmentPath, 'utf8'));
  const a = j.alignment || j;
  const c = a.characters, s = a.characterStartTimesSeconds, e = a.characterEndTimesSeconds;
  const out = [];
  let cur = null;
  for (let i = 0; i < c.length; i++) {
    const ch = c[i];
    if (ch === ' ' || ch === '\n') {
      if (cur) { out.push(cur); cur = null; }
      if (ch === '\n' && out.length) out[out.length - 1].sentenceEnd = true;
      continue;
    }
    if (!cur) cur = { text: '', start: s[i], end: e[i] };
    cur.text += ch;
    cur.end = e[i];
  }
  if (cur) out.push(cur);
  if (out.length) out[out.length - 1].sentenceEnd = true;
  return out;
}

const len = (toks) => toks.reduce((n, t) => n + [...t.text].length, 0) + Math.max(0, toks.length - 1);

// Group tokens into cues. opts: maxChars (2-line budget), softChars (prefer a break after this),
// minDur (s), lead (s before speech), tail (s after last char when followed by a pause)
function buildCues(toks, opts = {}) {
  const o = Object.assign({ maxChars: 56, softChars: 30, minDur: 1.5, lead: 0.08, tail: 0.35, maxGapInside: 0.45 }, opts);
  const groups = [];
  let g = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (g.length) {
      const dur = g[g.length - 1].end - g[0].start;
      const gap = t.start - g[g.length - 1].end;
      const wouldLen = len(g.concat([t]));
      const last = g[g.length - 1];
      const forced = (o.breakBefore || []).some((p) => t.text.startsWith(p));
      const glued = (gap < 0.15 && Math.min([...last.text].length, [...t.text].length) <= 5) || (o.glue || []).includes(last.text + '|' + t.text);
      const mustBreak = wouldLen > o.maxChars || last.sentenceEnd || /[!?]$/.test(last.text) || forced;
      const wantBreak = (len(g) >= o.softChars || gap > o.maxGapInside) && dur >= o.minDur;
      if (mustBreak || (wantBreak && !glued)) { groups.push(g); g = []; }
    }
    g.push(t);
  }
  if (g.length) groups.push(g);

  // merge too-short groups with a neighbour when the budget allows
  for (let i = 0; i < groups.length; i++) {
    const d = groups[i][groups[i].length - 1].end - groups[i][0].start;
    if (d >= o.minDur * 0.8) continue;
    const prev = groups[i - 1], next = groups[i + 1];
    const endsSentence = groups[i][groups[i].length - 1].sentenceEnd || (next && (o.breakBefore || []).some((p) => next[0].text.startsWith(p)));
    if (next && !endsSentence && len(groups[i].concat(next)) <= o.maxChars) {
      groups.splice(i, 2, groups[i].concat(next)); i--;
    } else if (prev && !prev[prev.length - 1].sentenceEnd && len(prev.concat(groups[i])) <= o.maxChars) {
      groups.splice(i - 1, 2, prev.concat(groups[i])); i -= 2;
    }
  }

  const cues = groups.map((gr) => ({
    tokens: gr.map((t) => t.text),
    text: gr.map((t) => t.text).join(' '),
    speechStart: gr[0].start,
    speechEnd: gr[gr.length - 1].end,
    start: Math.max(0, gr[0].start - o.lead),
  }));
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i], n = cues[i + 1];
    let end = c.speechEnd + o.tail;
    if (n && n.start - c.speechEnd < 0.7) end = n.start; // continuous speech: hold until next
    end = Math.max(end, c.start + o.minDur);
    if (n) end = Math.min(end, n.start);
    c.end = end;
  }
  return cues;
}

// cues for a source window [from,to] shifted to local time (teasers)
function cuesInWindow(toks, from, to, offset, opts) {
  const inside = toks.filter((t) => t.start >= from - 0.01 && t.end <= to + 0.05);
  const cues = buildCues(inside, opts);
  return cues.map((c) => ({ ...c, start: Math.max(offset, c.start - from + offset), end: Math.min(offset + (to - from), c.end - from + offset), speechStart: c.speechStart - from + offset }));
}

module.exports = { tokens, buildCues, cuesInWindow };

// Spoken Thai numbers → digits for subtitle display (owner 2026-11-28: "หกสิบเก้า" must read "69").
// Words come from Intl.Segmenter('th'); a run of number words is converted when it holds a unit (สิบ…ล้าน) together
// with a digit word, or is a single digit word other than หนึ่ง (หนึ่ง is usually "a/one" as in "มุมหนึ่ง").
// A unit alone ("หลายหมื่น", "นับพัน") and digit lists ("สองสาม") stay as words.
const TH_DIG = { 'ศูนย์': 0, 'หนึ่ง': 1, 'เอ็ด': 1, 'สอง': 2, 'ยี่': 2, 'สาม': 3, 'สี่': 4, 'ห้า': 5, 'หก': 6, 'เจ็ด': 7, 'แปด': 8, 'เก้า': 9 };
const TH_UNIT = { 'สิบ': 10, 'ร้อย': 100, 'พัน': 1000, 'หมื่น': 1e4, 'แสน': 1e5, 'ล้าน': 1e6 };
const TH_NUMWORDS = Object.keys(TH_DIG).concat(Object.keys(TH_UNIT)).sort((a, b) => b.length - a.length);
function splitNumWord(w) { // "หกสิบเก้า" may come as one segment: split it into number words, or null if it isn't one
  const out = []; let r = w; while (r.length) { const k = TH_NUMWORDS.find((x) => r.startsWith(x)); if (!k) return null; out.push(k); r = r.slice(k.length); } return out;
}
function thaiNumberValue(ws) {
  let total = 0, seg = 0, cur = 0;
  for (const w of ws) {
    if (w in TH_DIG) cur = TH_DIG[w];
    else if (TH_UNIT[w] === 1e6) { total = (total + seg + cur) * 1e6; seg = 0; cur = 0; }
    else { seg += (cur || 1) * TH_UNIT[w]; cur = 0; }
  }
  return total + seg + cur;
}
function thaiDigits(text) {
  const seg = new Intl.Segmenter('th', { granularity: 'word' });
  const words = [...seg.segment(text)].map((s) => s.segment);
  let out = '', run = [];
  const flush = () => {
    if (!run.length) return;
    const ws = run.flatMap((r) => r.ws);
    const hasUnit = ws.some((w) => w in TH_UNIT), hasDig = ws.some((w) => w in TH_DIG);
    const ok = (hasUnit && hasDig) || (ws.length === 1 && w1ok(ws[0])) || (hasUnit && ws.length > 1 && ws[0] === 'สิบ');
    if (ok) { const v = thaiNumberValue(ws); out += (out && /[^\s]$/.test(out) ? ' ' : '') + v.toLocaleString('en-US') + '⁠'; }
    else out += run.map((r) => r.raw).join('');
    run = [];
  };
  const w1ok = (w) => w in TH_DIG && w !== 'หนึ่ง' && w !== 'เอ็ด' && w !== 'ยี่';
  for (const w of words) { const ws = splitNumWord(w); if (ws) run.push({ raw: w, ws }); else { flush(); if (out.endsWith('⁠')) { out = out.slice(0, -1); if (!/^\s/.test(w)) out += ' '; } out += w; } }
  flush(); return out.replace(/⁠/g, '');
}
module.exports.thaiDigits = thaiDigits;
