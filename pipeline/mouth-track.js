// Thai alignment -> "mouth" key track for the v3 mouths (16 ChatGPT shapes, character/layers/face/mouths_v3).
// ids: 0 rest · 1 M/B/P · 2 parted · 3 small a · 4 mid a · 5 wide a · 6 e/ae · 7 ee · 8 small o · 9 big o · 10 oo · 11 w · 12 f · 13 l/t/n · 14 s/ch · 15 k/ng
// -1 = hand the mouth back to the expression.
const has = s => { const S = new Set([...s]); return c => S.has(c); };
const LABIAL = has('มบปพภผ'), F = has('ฟฝ'), S = has('สซศษชฉจฌ'), L = has('ลนทดตถธรฐฑฒณฎฏฬฤ'), K = has('กคขฆง'), LEAD_V = has('เแโใไ');
const TONE = has('่้๊๋์็ํ'), CONS = /[ก-ฮ]/, BREAK = /[\s!?.,~\-…"'“”]/;
const cons = c => LABIAL(c) ? 1 : F(c) ? 12 : S(c) ? 14 : L(c) ? 13 : K(c) ? 15 : c === 'ว' ? 11 : (c === 'ย' || c === 'ญ') ? 7 : null;   // อ ห ฮ: no shape, the vowel shows early

module.exports = function mouthTrack(al, { lead = 0.067, pull = 0.5 } = {}) {
  const ch = al.characters, st = al.characterStartTimesSeconds, en = al.characterEndTimesSeconds, n = ch.length;
  const ev = [], push = (t, m) => ev.push({ t, m });
  const nextReal = i => { let j = i + 1; while (j < n && TONE(ch[j])) j++; return j; };
  // vowel written after its consonant starts inside that consonant; m/b/p, f, s, l keep >= 2 frames of their own shape
  const vt = i => { let p = i - 1; while (p >= 0 && TONE(ch[p])) p--; if (p < 0 || !CONS.test(ch[p])) return st[i]; const q = st[i] - pull * (st[i] - st[p]); return cons(ch[p]) != null ? Math.max(q, Math.min(st[i], st[p] + 0.075)) : q; };
  const used = new Set();
  for (let i = 0; i < n; i++) {
    const c = ch[i]; if (used.has(i) || TONE(c)) continue;
    if (BREAK.test(c)) { if ((st[i + 1] ?? en[i] + 1) - st[i] > 0.12 || i === n - 1) push(st[i], 0); continue; }
    if (c === 'ๆ') { const v = [...ev].reverse().find(e => e.m > 1); push(st[i], 2); push(st[i] + 0.35 * (en[i] - st[i]), v ? v.m : 3); continue; }
    if (LEAD_V(c)) {                                   // written before, spoken after: consonant shape first, then the vowel
      const j = i + 1, c1 = ch[j] || '', e = en[Math.min(j, n - 1)], k = CONS.test(c1) ? cons(c1) : null;
      let tv = st[i];
      if (k != null) { push(st[i], k); tv = st[i] + Math.min(0.09, 0.4 * (e - st[i])); }
      if (CONS.test(c1)) used.add(j);
      let x = nextReal(j); if ('รลว'.includes(ch[x] || '-') && /[าีืะ]/.test(ch[nextReal(x)] || '')) { used.add(x); x = nextReal(x); }   // cluster
      const v = ch[x];
      if (c === 'เ') {
        if (v === 'า') { used.add(x); push(tv, 4); push(st[x] + 0.4 * (en[x] - st[x]), 11); }                      // เ-า = ao
        else if (v === 'ี') { used.add(x); push(tv, 7); push(Math.max(tv + 0.1, st[x] + 0.6 * (en[x] - st[x])), 4); }  // เ-ีย
        else if (v === 'ื') { used.add(x); push(tv, 7); }
        else { if (v === 'ิ') used.add(x); push(tv, 6); }
      } else if (c === 'แ') push(tv, 6);
      else if (c === 'โ') push(tv, 9);
      else { push(tv, 5); push(Math.max(tv + 0.09, e - 0.04), 7); }                                                   // ไ ใ = ai
      continue;
    }
    if ('าะัๅ'.includes(c)) { const t = vt(i); push(t, (st[i + 1] ?? en[i]) - t > 0.15 || c === 'า' ? 5 : 4); continue; }
    if (c === 'ำ') { push(vt(i), 4); push(st[i] + 0.65 * (en[i] - st[i]), 1); continue; }
    if ('ิี'.includes(c)) { push(vt(i), 7); continue; }
    if ('ึื'.includes(c)) { push(vt(i), 7); continue; }
    if ('ุู'.includes(c)) { push(vt(i), 10); continue; }
    if (c === 'อ') { const p = ch[i - 1]; let q = i - 1; while (q >= 0 && TONE(ch[q])) q--; if (p && CONS.test(ch[q] || '') && ch[q] !== 'อ' && !/[าะัิีึืุูำ]/.test(ch[nextReal(i)] || '')) { const t = vt(i); push(t, (st[i + 1] ?? en[i]) - t > 0.2 ? 9 : 8); } continue; }
    if (CONS.test(c)) { const k = cons(c); if (k != null) push(st[i], k); else if (st[i] - (ev.length ? ev[ev.length - 1].t : -1) > 0.1) push(st[i], 3); continue; }
    if (/[A-Za-z0-9]/.test(c)) push(st[i], /[aA]/.test(c) ? 4 : /[oO]/.test(c) ? 8 : /[uUwW]/.test(c) ? 10 : /[eEiIyY]/.test(c) ? 7 : /[mbpMBP]/.test(c) ? 1 : 3);
  }
  // strong shapes (lips closed, bunny teeth) survive a crowded spot; weak consonants give way to vowels
  const rank = m => (m === 1 || m === 12) ? 3 : m === 0 ? 2 : m >= 13 ? 0 : 1;
  ev.sort((a, b) => a.t - b.t);
  const out = [];
  for (const e of ev) {
    const p = out[out.length - 1];
    if (p && p.m === e.m) continue;
    if (p && e.t - p.t < 0.066) { if (rank(e.m) >= rank(p.m)) p.m = e.m; else if (rank(p.m) === 3) out.push({ t: p.t + 0.066, m: e.m }); continue; }
    out.push({ ...e });
  }
  const end = en[n - 1];
  const keys = out.map(e => ({ t: Math.max(0, +(e.t - lead).toFixed(3)), m: e.m }));
  keys.push({ t: +(end + 0.05 - lead).toFixed(3), m: 0 }, { t: +(end + 0.25).toFixed(3), m: -1 });
  return [{ t: 0, m: 0 }, ...keys];
};
