# HANDOFF — NUBU (อ่านไฟล์นี้ก่อนเสมอ · สั้นโดยตั้งใจ)

**อัปเดต:** 2026-11-28 · ประวัติเต็มเดิม (ไม่ต้องอ่านทุกเซสชัน): `docs/HISTORY.md`

## โปรเจกต์
ช่อง YouTube/TikTok/IG ภาษาไทย — Nubu ก้อนขนฟูหนวดผีเสื้อ เล่าข่าวเคป็อปแบบเพื่อนเม้ามอย
brief: `docs/CHANNEL-BRIEF.md` · การตัดสินใจ: `docs/DECISIONS.md` · สิทธิ์ภาพ: `docs/MEDIA-RIGHTS.md` (จดใน `assets/licensed-media/LOG.csv`)

- AI ตัวอื่น (Codex/ChatGPT) เริ่มที่ `AGENTS.md` · กฎทั้งหมด `docs/LESSONS.md` · เครื่องมือ+คำสั่ง `docs/PIPELINE-SETUP.md`
- โพสต์ภาพนิ่ง/ข่าวด่วน: เทมเพลต `docs/templates/news-card/README.md`

## วิธีทำงาน (บังคับ) → `docs/WORKFLOW.md`
- 1 เซสชัน = 1 ขั้น (บท / เสียง+ประกอบ / QA+final / ตัวละครแยก) จบขั้นอัปเดต `episodes/<ep>/STATUS.md` แล้วเปิดเซสชันใหม่
- รูปและลูป gen asset อยู่ใน subagent · ดูทั้งตอนด้วย contact sheet ใบเดียว
- `npm run ep -- check <ep>` ก่อนทุก render · `ep final` ≤ 2 รอบต่อตอน

## สถานะ
- ตอนที่ส่งแล้ว: EP01 ราชมังฯ (`exports/ep01_9x16.mp4`, template อ้างอิง `pipeline/compose/templates/ep01_reference_compose.json`),
  EP02 "2,797 วัน", EP03 ARMY ไม่มีบัตร (`exports/ep03_9x16.mp4`)
- Nubu Rive ปัจจุบัน: `character/rive/export/round9/nubu.riv` (round9 = round8 + ผ้าพันคอมุมตรงอ้อมเต็มตัว · คลิปถัดไปใช้ไฟล์นี้: `render.js ... --riv character/rive/export/round9/nubu.riv` · Rive editor ยังเป็นภาพผ้าพันคอเก่า ต้องแทน asset `front_scarf` ก่อน export ครั้งหน้า) (VM: expression 0–11, viseme, pose 0–9, view 0–2, outfit, prop)
- สมาชิก BTS แบบ Rive: JK + V เสร็จ (`_bts-ref/`) — คนต่อไปทำเป็นงานแยก ล็อก kit ก่อนใช้ในตอน
- ตอนใหม่: `npm run ep -- new ep04_<slug> --from ep03`

## Pipeline (รายละเอียด `docs/VOICE-PIPELINE.md`, `pipeline/compose/README.md`)
1. TTS: `node --env-file=.env.local pipeline/tts.mjs --voice 8kgj5469z1URcH4MB2G4 --text-file script.txt --out <dir>` (ElevenLabs Sakuya, eleven_v4, th)
   · ความเร็ว: ใช้ `--speed 1.08` ของ tts.mjs (เสียงธรรมชาติกว่า `pipeline/speed-voice.js`)
   · เปลี่ยนเสียงแล้วย้ายเวลา: `scripts/retime-compose.js <compose> <oldAlign> <newAlign> <out>` · ตัดช่วงเงียบ: `scripts/trim-pauses.js`
2. ปาก/ท่า: `pipeline/thai-visemes.js` → `pipeline/acting.js` (cues) → `pipeline/talk-motion.js` → `pipeline/render.js ... --riv <nubu.riv>` (webm โปร่งใส)
3. ประกอบ: `pipeline/compose/compose.js` ผ่าน `pipeline/ep.js` (check / stills / draft / final / contact)
4. ซีนแบบหนัง: สกิล `lemo-opuscar` → คลิป stock ใน `assets/stock/cine/` (`docs/CINEMATIC-SCENES.md`)

## กฎที่เจ้าของจับได้บ่อย (ส่วนใหญ่ `ep check` ตรวจให้แล้ว)
- TTS เขียน **นูบุ** แบบ EP01 (ห้าม NUBU = นูบู, ห้าม นูหบุ = นุ-หะ-บู) · ข้อความ hook/หัวข้อใหญ่ **จัดกลาง**
- subject อยู่ y 220–1100 (ล่างโดนซับ+Nubu) · label ไม่ซ้ำซับ ไม่ซ้อนเวลา · การ์ดไม่ครอปหัว · ซีน 2D > 10 วิ ต้องมี cut/insert
- ห้ามท่า holdMic · prop ใช้ Recraft ในสไตล์ตัวละคร (ไม่ใช่ SVG มือแบน)
- cut-out: unmatte BAND ≤ 2 บนหัว · แขน JK แก้ด้วย `jungkook/tools/resample-arm.js` · บาง asset Rive เป็น ×0.7 — เทียบขนาดก่อนสลับ · เช็ค draw order ก่อนแก้ภาพ
- ส่งงานพร้อม crop ซูมขอบตัวละคร — ดูเองก่อนรายงาน

## ข้อควรจำ
- ตอบผู้ใช้เป็นภาษาไทย · ห้าม publish/โพสต์เอง · คีย์อยู่ `.env.local` (ห้ามเปิด)
- Rive MCP ต้องเปิด Rive desktop พร้อมไฟล์ · ตั้งค่า x/y ผ่าน MCP ต้องอยู่โหมด Design (ไม่ใช่ Animate)
- กฎช่อง: ไม่สปอย, ไม่ what-if ชีวิตส่วนตัว, บอกแหล่งข่าว, บอกว่าใช้ AI
