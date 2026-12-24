#!/usr/bin/env node
// ดึงข่าวเคป็อปจาก RSS เกาหลี/อังกฤษ/ไทย รวมข่าวเรื่องเดียวกัน ให้คะแนน แล้วเขียนรายการตัวเต็ง
//   node scripts/news-scan.mjs                 ข่าวใหม่ตั้งแต่ 14 ชม.ก่อน ที่ยังไม่เคยเห็นในรอบก่อน
//   node scripts/news-scan.mjs --hours 24      เปลี่ยนช่วงเวลา
//   node scripts/news-scan.mjs --peek          ดูอย่างเดียว ไม่บันทึกว่าเห็นแล้ว
//   node scripts/news-scan.mjs --top 25        จำนวนเรื่องที่พิมพ์
// ผลอยู่ที่ news/<วันที่>/<เวลา>-candidates.{json,md} (ไม่ขึ้น git)
// คะแนนเป็นแค่ตัวช่วยเรียงลำดับ ต้องเปิดอ่านต้นฉบับและยืนยันก่อนใช้เสมอ
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'news');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const HOURS = Number(arg('--hours', 14));
const TOP = Number(arg('--top', 20));
const PEEK = process.argv.includes('--peek');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36';

const gn = (q, l = 'ko', c = 'KR') =>
  `https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:1d')}&hl=${l}&gl=${c}&ceid=${c}:${l}`;

// วงที่ติดตาม: [ชื่อ, น้ำหนัก, คำค้นเกาหลี, regex จับในหัวข่าว]
const GROUPS = [
  ['BTS', 5, '방탄소년단', /방탄|\bBTS\b|지민|정국|제이홉|슈가|Jung ?kook|Jimin|j-hope|\bSuga\b|บีทีเอส/i],
  ['BLACKPINK', 5, '블랙핑크', /블랙핑크|BLACKPINK|\b(Lisa|Rosé|Jennie|Jisoo)\b|리사|로제|제니|แบล็กพิงก์|ลิซ่า/i],
  ['GOT7', 4, '갓세븐', /갓세븐|GOT7|뱀뱀|BamBam|แบมแบม/i],
  ['BABYMONSTER', 4, '베이비몬스터', /베이비몬스터|베몬|BABYMONSTER/i],
  ['NCT', 4, 'NCT', /\bNCT\b|엔시티|\bWayV\b|텐\(/i],
  ['ENHYPEN', 3, '엔하이픈', /엔하이픈|ENHYPEN/i],
  ['ILLIT', 3, '아일릿', /아일릿|ILLIT/i],
  ['NewJeans', 3, '뉴진스', /뉴진스|NewJeans/i],
  ['SEVENTEEN', 3, '세븐틴', /세븐틴|SEVENTEEN/i],
  ['Stray Kids', 3, '스트레이 키즈', /스트레이 ?키즈|Stray Kids/i],
  ['aespa', 3, '에스파', /에스파|aespa/i],
  ['TWICE', 3, '트와이스', /트와이스|\bTWICE\b/i],
  ['LE SSERAFIM', 3, '르세라핌', /르세라핌|LE SSERAFIM/i],
  ['TXT', 3, '투모로우바이투게더', /투모로우바이투게더|TOMORROW X TOGETHER|\bTXT\b/i],
  ['IVE', 2, '아이브', /아이브|\bIVE\b/],
  ['RIIZE', 2, '라이즈', /라이즈|RIIZE/i],
  ['ไทย', 4, '방콕 콘서트', /태국|방콕|Thailand|Bangkok/i],
];
const FEEDS = [
  ['Yonhap', 'https://www.yna.co.kr/rss/entertainment.xml'],
  ['MK', 'https://www.mk.co.kr/rss/30000023/'],
  ['Soompi', 'https://www.soompi.com/feed'],
  ['Koreaboo', 'https://www.koreaboo.com/feed/'],
  ['Korea Herald', 'https://www.koreaherald.com/rss/newsAll'],
  ['Billboard', 'https://www.billboard.com/feed/'],
  ['GN:kpop', gn('아이돌 컴백')],
  ['GN:TH', gn('เคป็อป', 'th', 'TH')],
  ...GROUPS.map(([n, , q]) => [`GN:${n}`, gn(q)]),
];
// สำนักที่ใช้หาไอเดียได้ แต่ไม่นับเป็นการยืนยัน
const WEAK = /Koreaboo|톱스타뉴스|Howl|Vietnam\.vn|Teenee|블로그|커뮤니티|위키/i;
const HOT = [
  [/신기록|최초|최다|최단|역대|record|first (ever|k-pop)|most/i, 3, 'สถิติ'],
  [/태국|방콕|Thai|Bangkok/i, 4, 'เกี่ยวกับไทย'],
  [/컴백|신보|정규|comeback|new album/i, 2, 'คัมแบ็ก'],
  [/월드투어|콘서트|world tour|concert/i, 2, 'ทัวร์/คอนเสิร์ต'],
  [/빌보드|스포티파이|Billboard|Spotify/i, 2, 'ชาร์ต'],
  [/기부|donat/i, 2, 'บริจาค/น้ำใจ'],
  [/크리스마스|Christmas|성탄/i, 2, 'คริสต์มาส'],
  [/전역|입대|discharge|enlist/i, 2, 'กรม/ปลดประจำการ'],
];
const RISK = /열애|결별|이혼|성형|소송|고소|고발|논란|마약|음주|사망|별세|투병|부상|해체|법원|재판|dating|lawsuit|scandal|plastic surgery|controvers|death|black ocean/i;
const PHOTO = /^\s*[\[(<]?\s*(포토|사진|화보|HD포토|현장포토|ST포토|영상|T포토)|\[[^\]]{0,6}포토[^\]]{0,6}\]|직캠|하드털이/i;
const FLUFF = /투표|베스트아이돌|브랜드평판|아이돌차트|최애돌|팬앤스타|운세|\bvote\b|quiz|Watch:|K-Drama|주가|특징주|관련주|증권/i;

const dec = (s = '') => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const pick = (s, t) => dec((s.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)) || [])[1]);
const bkk = d => new Date(+d + 7 * 36e5).toISOString().slice(0, 16).replace('T', ' ');

async function load([name, url]) {
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(25000) });
    if (!r.ok) return { name, error: `HTTP ${r.status}`, items: [] };
    const items = ((await r.text()).match(/<item[ >][\s\S]*?<\/item>/g) || []).map(x => {
      let title = pick(x, 'title'); let outlet = name;
      if (name.startsWith('GN:')) {
        outlet = pick(x, 'source') || name;
        if (title.endsWith(` - ${outlet}`)) title = title.slice(0, -(outlet.length + 3));
      }
      return { title, outlet, link: pick(x, 'link'), at: new Date(pick(x, 'pubDate')) };
    }).filter(i => i.title && !isNaN(i.at));
    return { name, items, error: items.length ? null : 'ไม่มีรายการ' };
  } catch (e) { return { name, error: e.name === 'TimeoutError' ? 'timeout' : e.message, items: [] }; }
}

const grams = t => { const s = t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); const g = new Set(); for (let i = 0; i < s.length - 1; i++) g.add(s.slice(i, i + 2)); return g; };
const dice = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return (2 * n) / (a.size + b.size || 1); };

const now = Date.now();
const results = await Promise.all(FEEDS.map(load));
const dead = results.filter(r => r.error);

const seenFile = path.join(OUT, '_seen.json');
let seen = {};
try { seen = JSON.parse(fs.readFileSync(seenFile, 'utf8')); } catch { /* รอบแรกยังไม่มีไฟล์ */ }
const key = t => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').slice(0, 60);

const uniq = new Map();
for (const i of results.flatMap(r => r.items)) {
  if (now - i.at > HOURS * 36e5 || i.at - now > 36e5) continue;
  const k = key(i.title) + i.outlet;
  if (!uniq.has(k)) uniq.set(k, i);
}
const items = [...uniq.values()].sort((a, b) => a.at - b.at);

const stories = [];
for (const i of items.filter(x => !PHOTO.test(x.title))) {
  i.g = grams(i.title);
  i.grp = GROUPS.filter(g => g[3].test(i.title)).map(g => g[0]);
  // วงเดียวกันใช้เกณฑ์หลวมกว่า เพราะสื่อพาดหัวเรื่องเดียวกันต่างคำกัน
  // คนละวงห้ามรวม และเทียบแค่ 3 ข่าวแรกของเรื่อง กันข่าวต่อกันเป็นลูกโซ่
  const near = y => {
    const same = y.grp.some(g => i.grp.includes(g));
    if (!same && y.grp.length && i.grp.length) return false;
    return dice(y.g, i.g) >= (same ? 0.32 : 0.45);
  };
  const s = stories.find(x => x.items.slice(0, 3).some(near));
  if (s) s.items.push(i); else stories.push({ items: [i] });
}
for (const s of stories) {
  const text = s.items.map(i => i.title).join(' | ');
  s.outlets = [...new Set(s.items.map(i => i.outlet))];
  s.solid = s.outlets.filter(o => !WEAK.test(o)).length;
  s.groups = GROUPS.filter(g => g[3].test(text)).map(g => g[0]);
  s.tags = HOT.filter(h => h[0].test(text)).map(h => h[2]);
  s.risk = RISK.test(text);
  s.fluff = FLUFF.test(text);
  s.known = s.items.some(i => seen[key(i.title)]);
  s.first = s.items[0].at;
  const g = Math.max(0, ...GROUPS.filter(x => s.groups.includes(x[0])).map(x => x[1]));
  s.score = g + HOT.filter(h => h[0].test(text)).reduce((n, h) => n + h[1], 0)
    + Math.min(6, 2 * Math.log2(1 + s.solid)) - (s.risk ? 6 : 0) - (s.fluff ? 5 : 0) - (s.solid ? 0 : 3);
}
const fresh = stories.filter(s => !s.known && s.score > 0).sort((a, b) => b.score - a.score);
const top = fresh.slice(0, TOP).map(s => ({
  score: +s.score.toFixed(1), groups: s.groups, tags: s.tags, risk: s.risk, solidOutlets: s.solid,
  firstSeenBKK: bkk(s.first), items: s.items.slice(0, 4).map(i => ({ title: i.title, outlet: i.outlet, at: bkk(i.at), link: i.link })),
}));

const day = bkk(now).slice(0, 10); const hm = bkk(now).slice(11).replace(':', '');
const dir = path.join(OUT, day); fs.mkdirSync(dir, { recursive: true });
const base = path.join(dir, `${hm}-candidates`);
fs.writeFileSync(`${base}.json`, JSON.stringify({ generatedBKK: bkk(now), hours: HOURS, deadFeeds: dead.map(d => `${d.name}: ${d.error}`), top }, null, 1));
fs.writeFileSync(`${base}.md`, [`# ข่าวตัวเต็ง ${bkk(now)} (ย้อนหลัง ${HOURS} ชม.)`, '',
  ...top.map((s, n) => `${n + 1}. **[${s.score}] ${s.groups.join('/') || '-'}** ${s.tags.join(', ')}${s.risk ? ' ⚠️ เสี่ยง' : ''} · ${s.solidOutlets} สำนัก · แรกสุด ${s.firstSeenBKK}\n`
    + s.items.slice(0, 3).map(i => `   - ${i.title} ([${i.outlet}](${i.link}))`).join('\n'))].join('\n') + '\n');

if (!PEEK) {
  // จำเฉพาะเรื่องที่เสนอไปแล้ว เรื่องที่ยังเล็กจะโผล่อีกได้ถ้าโตขึ้นในรอบถัดไป
  for (const s of fresh.slice(0, TOP)) for (const i of s.items) seen[key(i.title)] ??= now;
  for (const k in seen) if (now - seen[k] > 5 * 864e5) delete seen[k];
  fs.writeFileSync(seenFile, JSON.stringify(seen));
}

console.log(`แหล่ง ${FEEDS.length - dead.length}/${FEEDS.length} · ข่าว ${items.length} · เรื่องใหม่ ${fresh.length} · ไฟล์ ${path.relative(ROOT, base)}.json`);
if (dead.length) console.log('ดึงไม่ได้:', dead.map(d => `${d.name} (${d.error})`).join(', '));
for (const [n, s] of top.entries()) console.log(`${n + 1}. [${s.score}] ${s.groups.join('/') || '-'} | ${s.tags.join(',') || '-'}${s.risk ? ' | เสี่ยง' : ''} | ${s.solidOutlets} สำนัก | ${s.firstSeenBKK.slice(5)} | ${s.items[0].title.slice(0, 90)}`);
if (results.every(r => r.error)) process.exit(1);
