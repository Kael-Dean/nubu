// POST01: build slides 2,3,4,6,7 from the approved frame template (f1.html: fonts + base CSS), then screenshot with Edge.
// usage: node build_slides.js [2 3 ...]
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const dir = __dirname;
const f1 = fs.readFileSync(path.join(dir, 'card_base.html'), 'utf8');
const head = f1.slice(0, f1.indexOf('</style>'));
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

const css = `
.bub{right:24px;bottom:545px}
.credit{position:absolute;top:78px;right:24px;background:rgba(0,0,0,.55);color:#eee;font-family:A;font-size:18px;padding:3px 12px;border-radius:8px}
.quote{position:absolute;top:24px;right:24px;left:330px;background:#fbf8f2;border:4px solid #17151c;border-radius:16px;box-shadow:5px 5px 0 #17151c;padding:10px 18px;font-size:30px;line-height:1.3;color:#17151c}
.quote small{display:block;font-family:A;font-size:18px;color:#6b6475;margin-top:4px}
u.w{text-decoration:underline wavy #ff5470;text-decoration-thickness:6px;text-underline-offset:14px}
.phone{position:absolute;left:70px;top:110px;width:440px;height:640px;background:#0d0c10;border-radius:46px;border:6px solid #2b2933;box-shadow:12px 14px 0 rgba(0,0,0,.45);padding:22px;transform:rotate(-5deg)}
.scr{width:100%;height:100%;background:#fbf8f2;border-radius:28px;overflow:hidden;color:#17151c}
.scr .top{background:#e5243b;color:#fff;font-size:28px;padding:16px 22px}
.scr .t{font-size:40px;line-height:1.2;padding:18px 22px 4px}
.scr .big{font-family:A;font-weight:900;font-size:150px;line-height:1;color:#e5243b;padding:0 22px}
.scr .big span{font-family:K;font-size:52px;color:#17151c}
.scr .l{font-size:28px;padding:6px 22px;color:#3a3445;border-top:2px dashed #ddd5c8;margin:0 0}
.panel{position:absolute;left:34px;right:34px;top:118px;background:#fbf8f2;border:5px solid #17151c;border-radius:22px;box-shadow:8px 8px 0 #17151c;padding:18px 24px 16px;color:#17151c}
.ptitle{font-size:34px;text-align:center;margin-bottom:6px}
.row{display:flex;align-items:center;gap:18px;padding:14px 0;border-top:3px dashed #ddd5c8}
.flg{width:120px;flex:none;background:#17151c;color:#fbf8f2;font-size:34px;text-align:center;border-radius:12px;padding:4px 0}
.dots{flex:1;display:flex;gap:8px;align-items:flex-start}
.d{display:flex;flex-direction:column;align-items:center;gap:2px}
.d b{width:54px;height:54px;border-radius:50%;border:4px solid #17151c;display:flex;align-items:center;justify-content:center;font-family:A;font-weight:900;font-size:26px;box-shadow:2px 3px 0 #17151c}
.d small{font-size:19px;color:#5b5466}
b.p{background:#b98cff}b.k{background:#ff9fbb}b.y{background:#ffd84d}
.big{width:110px;flex:none;text-align:center;font-family:A;font-weight:900;font-size:104px;line-height:1;-webkit-text-stroke:4px #17151c;paint-order:stroke fill}
.bp{color:#b98cff}.bk{color:#ff6f96}
.legend{display:flex;gap:22px;justify-content:center;font-size:24px;padding-top:6px;border-top:3px dashed #ddd5c8;align-items:center}
.legend b{display:inline-block;width:20px;height:20px;border-radius:50%;border:3px solid #17151c;vertical-align:-3px}
.pnote{text-align:center;font-size:21px;color:#5b5466;margin-top:6px}
.chart{position:absolute;left:30px;right:250px;top:120px;height:520px;display:flex;gap:40px;justify-content:center;align-items:flex-end}
.col{display:flex;flex-direction:column;align-items:center;gap:8px}
.col .num{font-family:A;font-weight:900;font-size:110px;line-height:1;color:#fff;-webkit-text-stroke:3px #17151c;paint-order:stroke fill;text-shadow:0 5px 0 #17151c}
.stack{display:grid;gap:7px}
.blk{width:120px;height:46px;border:4px solid #17151c;border-radius:10px;font-size:22px;display:flex;align-items:center;justify-content:center;color:#17151c;box-shadow:3px 3px 0 #17151c}
.th .blk{background:#c9a7ff}.jp .blk{background:#ffb3c7}.jp .blk.h{background:#fff2a8}
.lab{background:#17151c;color:#fbf8f2;font-size:34px;padding:2px 22px;border-radius:12px}
.note{position:absolute;left:0;right:300px;top:648px;text-align:center;font-size:21px;color:#fff;text-shadow:0 2px 6px #000}
.pol{position:absolute;left:70px;top:120px;width:600px;background:#fff;padding:18px 18px 70px;box-shadow:10px 12px 0 rgba(0,0,0,.45);transform:rotate(-4deg)}
.pol img{width:100%;display:block}
.pol p{position:absolute;left:0;right:0;bottom:14px;text-align:center;font-size:34px;color:#4b2a86}
.h0{position:absolute;left:30px;right:30px;bottom:346px;text-align:center;font-size:34px;color:#fff;text-shadow:0 3px 10px rgba(0,0,0,.8)}
.tape{position:absolute;top:-18px;left:230px;width:140px;height:40px;background:rgba(255,212,0,.75);transform:rotate(3deg)}
`;

function page(o) {
  return `${head}${css}</style></head><body><div class=card><div class=bar><b>NUBU ข่าวสาร ARMY</b><span>${o.n}/7</span></div><div class=img>
<img class=bg src="${o.bg}" style="${o.bgStyle || ''}">${o.over || ''}<div class=fade></div>
<div class=date>17/12/2569</div>${o.extra || ''}
${o.bub ? `<div class=bub style="${o.bubStyle || ''}">${o.bub}</div>` : ''}<img class=n src="${o.nubu}">
<div class=h1 style="${o.h1Style || ''}">${o.h1}</div><div class=h2 style="${o.h2Style || ''}">${o.h2}</div>
<div class=tag><span>@NUBU</span><span>${o.tag || 'ปัดต่อ ➜'}</span></div></div></div></body></html>`;
}

const PD = '<div class=credit>ภาพ: The White House 2022 · public domain</div>';
const slides = {
  2: { bg: 'p_v.jpg', bgStyle: 'object-position:50% 20%', nubu: 'nubu_e0.png', bub: '',
       extra: `<div class=credit style="top:auto;bottom:560px;left:24px;right:auto">ภาพ: The White House 2022 · public domain</div>`,
       h1: '“ตั้งแต่ทัวร์เอเชีย<u class=w style=\"text-underline-offset:8px;text-decoration-thickness:5px\">มาตอนนี้</u><br><span style="color:#fff">พวกคุณคือที่หนึ่ง”</span>', h1Style: 'bottom:196px;font-size:68px;line-height:1.28', h2: 'เคยเป็นที่หนึ่ง<span class=r>แค่ตอนนี้</span> 🥲' },
  3: { bg: 'bg_raja.png', bgStyle: 'filter:blur(7px) brightness(.55) saturate(1.2);transform:scale(1.08)', nubu: 'nubu_e3.png', bub: 'ห๊ะ!? 9 รอบ!?',
       over: `<div class=phone><div class=scr><div class=top>ข่าวด่วน · 14 ธ.ค. 69</div><div class=t>BTS ประกาศ<br>ปิดทัวร์ที่ญี่ปุ่น</div><div class=big>9<span> รอบ</span></div><div class=l>🏟️ โตเกียว 7 รอบ</div><div class=l>❄️ ฮอกไกโด 2 รอบ</div><div class=l>📅 เมษายน 2570</div></div></div>`,
       h1: '8 วันต่อมา…', h2: 'ญี่ปุ่นได้ปิดทัวร์ไป <span class=r>9 รอบ</span> 🥲' },
  4: { bg: 's5_render_toon.png', bgStyle: 'filter:blur(10px) brightness(.45)', nubu: 'nubu_e0.png', bub: 'เรามันที่สองสินะ', bubStyle: 'right:300px!important;bottom:500px!important',
       over: `<div class=panel><div class=ptitle>จำนวนรอบคอนเสิร์ต</div>
       <div class=row><div class=flg>ไทย</div><div class=dots><div class=d><b class=p>1</b><small>3 ธ.ค.</small></div><div class=d><b class=p>2</b><small>5 ธ.ค.</small></div><div class=d><b class=p>3</b><small>6 ธ.ค.</small></div></div><div class="big bp">3</div></div>
       <div class=row><div class=flg>ญี่ปุ่น</div><div class=dots><div class=d><b class=k>1</b></div><div class=d><b class=k>2</b></div><div class=d><b class=k>3</b></div><div class=d><b class=k>4</b></div><div class=d><b class=k>5</b></div><div class=d><b class=k>6</b></div><div class=d><b class=k>7</b></div><div class=d><b class=y>8</b></div><div class=d><b class=y>9</b></div></div><div class="big bk">9</div></div>
       <div class=legend><span><b class=k></b> โตเกียว 7 รอบ</span><span><b class=y></b> ฮอกไกโด 2 รอบ</span><span>· เม.ย. 70</span></div>
       <div class=pnote>+ โตเกียวโดมอีก 2 รอบ (เม.ย. 69) → ญี่ปุ่นรวมทั้งทัวร์ 11 รอบ</div></div>`,
       h1: 'ที่หนึ่งเราไม่เท่ากัน', h2: 'ไทย <span class=r>3 รอบ</span> · ญี่ปุ่น <span class=r>9 รอบ</span>' },
  6: { bg: 's5_bkk_s6.png', bgStyle: 'object-position:0% 40%;width:112%;filter:blur(.8px) saturate(1.1)', nubu: 'nubu_pout.png', bub: 'ไปกินส้มตำปลอบใจก่อน',
       h1: 'เราอาจเป็นที่หนึ่ง…', h2: 'แค่ใน <span class=r>คืนวันที่ 6</span> 💜' },
  7: { bg: 'bg_raja.png', bgStyle: 'filter:hue-rotate(-12deg) saturate(1.15) brightness(.8)', nubu: 'nubu_happy.png', bub: 'ที่หนึ่งในใจเค้าแหละ!',
       over: `<div class=pol><div class=tape></div><img src=p_group.jpg><p>ไม่ว่ากี่รอบ ก็รักเท่าเดิม 💜</p></div>`, 
       extra: PD + '<div class=h0>แต่สำหรับอาร์มี่แล้ว <span style="color:#ffd400">บังทันเป็นที่หนึ่งเสมอ</span> 💜</div>',
       h1: 'อาร์มี่ไทย คิดว่าเราเป็น<br>ที่เท่าไหร่?', h1Style: 'font-size:66px;bottom:186px', h2: 'คอมเมนต์มา 👇 แท็กเพื่อนที่ไปราชมังด้วยกัน', h2Style: 'font-size:38px;bottom:104px', tag: 'ติดตาม @NUBU 💜' },
};

const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(slides);
for (const k of want) {
  const html = path.join(dir, `s${k}_final.html`), png = path.join(dir, `slide${k}.png`);
  fs.writeFileSync(html, page({ n: k, ...slides[k] }));
  execFileSync(EDGE, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--screenshot=${png}`, '--window-size=1080,1350', 'file:///' + html.replace(/\\/g, '/')], { stdio: 'ignore' });
  console.log('slide', k, '->', png);
}
