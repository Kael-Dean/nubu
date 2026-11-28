# WORKFLOW — ทำคลิปนูบุให้ประหยัดโทเคน เร็ว และได้คุณภาพ

ที่มา: วิเคราะห์ transcript 4 เซสชันใหญ่ (2026-11-28) — context พุ่ง 550k–960k โทเคน, cache-read 180M–770M ต่อเซสชัน,
รูปเข้า context 27–317 รูป, EP03 render final 16 รอบ. ต้นทุนส่วนใหญ่คือ **การอ่าน context เดิมซ้ำ** ไม่ใช่การคิด

## 0. งบ: 1 คลิป ≤ 10% ของ weekly (Max plan)

วัดจริงรอบ weekly 26 พ.ย.–3 ธ.ค. 2026 (ใช้ไป 41% ณ 29 พ.ย.) คิดเป็นต้นทุนเทียบเท่า input
(`input + 1.25×cache-write + 0.1×cache-read + 5×output`) ได้ราว **1% weekly ≈ 5M**:

| งาน | ต้นทุนเทียบเท่า | ≈ % weekly |
|---|---|---|
| EP04 ทั้งตอน (12 render, ไม่มี Blender หนัก) | ~15M | **~3%** |
| EP03 ทั้งตอน (Blender photoreal + แก้ Rive กลางตอน + final 16 รอบ) | ~70M | **~13–15%** |
| สร้าง rig JK ใน Rive (งานตัวละคร ไม่ใช่งานคลิป) | ~100M | ~18–20% |
| โคลนสมาชิกใหม่ 1 คนจาก V (จีมิน, จิน) รวมเตรียมรูป | ~10M | ~2% |
| เปลี่ยนหัว+ทรงผมจองกุกใน rig เดิม | ~17M | ~3.5% |

สรุป: งานคลิปล้วนอยู่ใต้ 10% ได้สบาย ตัวที่ทำให้เกินคือ **3D photoreal, แก้ตัวละครกลางตอน และเซสชันยาว**
ซึ่ง context โต 300k–530k ต่อ call ทำให้ทุก call อ่านของเดิมซ้ำ

**งบต่อขั้น (รวม ≤ 10%):** บท 1% · เสียง+ประกอบ 3% · QA+final 3% · 3D/cine ≤ 2% (ถ้ามี) · เผื่อแก้ 1%
- เริ่มทุกขั้นและก่อน render ทุกครั้ง เรียก `get_usage` จด `% weekly` ลง `episodes/<ep>/STATUS.md`
- ขั้นไหนใช้เกินงบ: หยุด บอกเจ้าของ แล้วเสนอทางถูกกว่า (ตัด 3D, ใช้ scene เดิม, รวมคอมเมนต์เป็นชุดเดียว)
- งานตัวละคร (rig member ใหม่, recraft kit) **ไม่นับในงบคลิป** ทำเป็นเซสชันแยกและแจ้งงบแยก
- 3D: EEVEE 1 ช็อต ≤ 1 ชม. ใน subagent `model: sonnet` · ห้าม photoreal Cycles หลายช็อตขนานกัน
- context ของเซสชันเกิน ~150k → อัปเดต STATUS.md แล้วเปิดเซสชันใหม่

## 1. แบ่งเซสชันตามขั้น ไม่ใช่ตามตอน
| เซสชัน | ทำอะไร | จบด้วย |
|---|---|---|
| A บท | research + บท + `SHOTLIST.md` | เจ้าของอนุมัติ shotlist |
| B เสียง+ประกอบ | TTS → visemes → Nubu render → `compose.json` → `ep check` → `ep stills` | ภาพนิ่งผ่าน |
| C QA+final | `ep draft` → แก้ตาม contact sheet → `ep final` (≤ 2 รอบ) | ไฟล์ใน `exports/` |
| แยก: ตัวละคร | Rive/cut-out/gesture ของ member หรือ Nubu | kit ผ่าน QA แล้ว "ล็อก" |

- จบขั้นแล้วอัปเดต `episodes/<ep>/STATUS.md` แล้ว **เปิดเซสชันใหม่** — อย่าลากเซสชันเดียวข้ามหลายขั้น
- เป้า context ไม่เกิน ~100k ต่อเซสชัน ถ้าเกินให้ปิดขั้นแล้วเริ่มใหม่จาก STATUS.md
- เซสชันใหม่อ่าน: `HANDOFF.md` (สั้น) + `STATUS.md` ของตอน — ไม่ต้องอ่าน `docs/HISTORY.md`

## 2. รูปไม่เข้าเธรดหลัก
- การดูเฟรม/ขอบ cut-out/เทียบภาพ → ส่ง subagent ให้ดูแล้วตอบเป็นข้อความ (ผ่าน/ไม่ผ่าน + พิกัด/เวลา)
- ดูทั้งตอนด้วย contact sheet ใบเดียว (`ep contact`) แล้ว crop เฉพาะจุดที่สงสัย — ไม่เปิดเฟรมทีละรูป
- ลูป gen/แก้ asset (Recraft image_edit, remove_background, upscale) ทำใน subagent ทั้งลูป ส่งกลับแค่ path ที่ผ่าน
- output ยาว (log ffmpeg, JSON) → เขียนลงไฟล์แล้วอ่านเฉพาะบรรทัดที่ต้องใช้

## 3. ตรวจด้วยเครื่องก่อนตา (0 โทเคน)
`npm run ep -- check <ep>` ตรวจจาก compose.json: ไฟล์หาย/stock หาย (compose จะ fallback เงียบ), ช่องว่าง timeline,
ชื่อ TTS ต้องเป็น "นูบุ", ท่า holdMic, ซีน 2D > 10 วิ, stock สั้นกว่าซีน (จะวน), subject นอกช่วง y 220–1100,
ข้อความใหญ่ไม่จัดกลาง, label ซ้ำซับ, label ซ้อนกันที่ความสูงเดียวกัน, seq เฟรมไม่ครบ, `_before_defringe/` ค้าง
- ปิดกฎรายซีนด้วย `"lintIgnore": ["long2d"]` เมื่อเจ้าของยอมรับแล้ว · ปรับเกณฑ์ที่ `"check": {"safe": {...}, "max2dSeconds": 10}`
- cache ของ compose ตอนนี้ hash ไฟล์ asset ด้วย (PNG member, stock clip) — **ไม่ต้องลบ compose_cache เองอีก**

สิ่งที่เครื่องยังตรวจไม่ได้ (ต้องให้ subagent ดู crop): หัวโดนครอปในการ์ด · ขอบ cut-out · พื้นหน้าดำว่าง · UI ที่ซ่อนโผล่เป็นผี

## 4. ด่านอนุมัติ ถูก → แพง
1. ข้อความ: SHOTLIST.md → 2. ภาพนิ่ง: `ep stills` → 3. contact sheet: `ep draft` → 4. `ep final`
- `ep final` ไม่ยอม render ถ้า check มี ERROR (ข้ามด้วย `--force` เมื่อเจ้าของยอมรับ) และนับรอบใน `render/finals.log` (เตือนเมื่อเกิน 2)
- รวมคอมเมนต์ของเจ้าของเป็นชุดเดียวต่อรอบ แก้ครบทุกข้อแล้วค่อย render ใหม่

## 5. ล็อกของก่อนเริ่มตอน
- ตัวละคร (member kit / Nubu .riv) ต้องผ่าน QA เป็น kit ก่อน — ไม่แก้ cut-out กลางตอน
- ใช้ scene template ที่มี (`pipeline/compose/scenes/`) — scene ใหม่ทำเป็นงานแยก แล้วค่อยใช้ตอนถัดไป
- 3D/cine: พื้น 2D ม่วง + รูป licensed เป็นค่าเริ่ม · 3D เฉพาะช็อตที่เล่าเรื่อง · EEVEE ทีละช็อต ≤ 1 ชม. ·
  เก็บคลิปที่ render แล้วเข้า `assets/stock/cine/` ใช้ซ้ำข้ามตอน
- เวอร์ชันใช้ git — เลิกสร้าง `compose.vN.json`

## 6. เลือกโมเดลตามงาน
- โมเดลใหญ่: บท, กำกับภาพ, ตัดสินคุณภาพ
- subagent โมเดลเล็ก (haiku/sonnet): render loop, ffmpeg, upload asset ทีละไฟล์, ไล่ log, เทียบไฟล์

## คำสั่ง
```
npm run ep -- new ep04_xxx --from ep03     # โครงตอนใหม่ (compose.json, SHOTLIST.md, STATUS.md)
npm run ep -- check ep04                   # lint
npm run ep -- stills ep04 [3,12,30]        # ภาพนิ่งฉากหลัง
npm run ep -- draft ep04                   # render เร็ว + contact sheet
npm run ep -- final ep04                   # render จริง (ต้อง check ผ่าน)
```
