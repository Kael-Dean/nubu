# ซีนแบบหนัง (Cinematic scenes) — ใช้สกิล `lemo-opuscar`

ใช้เมื่อบางช่วงของคลิปนุบุควร "เล่าเป็นซีนเหมือนในหนัง" แทนการ์ด/แผนที่/เช็คลิสต์ปกติ
เช่น ย้อนอดีต (flashback), ช่วงพีคทางอารมณ์, เปิดตอนแบบ cold open, ฉาก what-if, ฉากปิดซึ้ง ๆ

## หลักการ
- **ไม่แทน compositor เดิม** — ซีนหนังเรนเดอร์เป็นคลิปสั้น (3–12 วิ) ด้วย Lemo-Opuscar แล้วเอามาวางเป็น
  stock video ใน `compose.json` (`pipeline/compose/`) ซับ/แท็กแหล่งข่าว/เสียงพากย์/เพลงยังมาจาก compositor เหมือนเดิม
- **คลิปละไม่เกิน 1–3 ซีนหนัง** — เป็นจุดเน้น ไม่ใช่ทั้งคลิป (คุมเวลาผลิต ≤ 1–1.5 ชม./คลิป)
- ซีนหนังไม่ต้องมีเสียงของตัวเอง (mute) — เสียงพากย์+เพลงของตอนคุมทั้งคลิป
- นโยบายภาพข่าว (`docs/MEDIA-RIGHTS.md`) ยังใช้ — ซีนหนังต้องสร้างจากโค้ด/ภาพที่มีสิทธิ์เท่านั้น ห้ามวาดหน้าคนจริงเลียนแบบ
- ไม่ใช้สไตล์ที่ติด ✦ (ต้องใช้ image generator) เว้นแต่ผู้ใช้สั่ง

## ขั้นตอน
1. ใน `episodes/<ep>/script_draft.md` ทำเครื่องหมายท่อนที่จะเป็นซีนหนัง: `[CINE: <ไอเดียช็อต>, ~<วิ>]`
2. เรียกสกิล `Skill(skill="lemo-opuscar")` — library อยู่ที่ `~/lemo-opuscar` (`LIB`)
   - โปรเจกต์ซีน: `episodes/<ep>/cine/<shot-name>/` (ตัวเล็ก/ตัวเลข/ขีด)
   - สไตล์ที่เข้ากับนุบุ (เคป็อป/ประวัติ/what-if): `dark-documentary`, `kino-montage`, `newsreel`, `double-exposure`,
     `archive-lighttable`, `neon-tubes`, `countdown`, `ink-wash`, `cel-anime-80s`, `hd-2d` — ดูทั้งหมด `ls ~/lemo-opuscar/styles`
   - **ขนาด/เฟรมเรตต้องตรงกับตอน**: `--size 1080x1920` (9:16) หรือ `1920x1080` (16:9) และ `--fps 30`
   - ความยาว = เวลาจาก alignment ของท่อนนั้น + เผื่อหัวท้าย 0.5 วิ
3. คัดลอกไฟล์ผลลัพธ์ไป `assets/stock/cine/<ep>_<shot>.mp4`
4. ใน `compose.json` ใส่เป็น scene ที่ `start/end` ตรงท่อนนั้น:
   ```json
   "stock": { "kind": "video", "file": "cine/<ep>_<shot>.mp4", "from": 0, "dur": <วิ> },
   "stockAs": "background"
   ```
   และใส่ `nubuKeys` ให้นุบุย่อเป็น `small` ตลอดซีน (หรือคงไว้ถ้าอยากให้นุบุ "ดูหนัง" อยู่มุมจอ)
5. ตรวจด้วย `--stills` ที่กลางซีนก่อนเรนเดอร์จริง

## เครื่องมือที่ต้องมี
- Node ✓ · Python ✓ · แพ็กเกจ core: `sh <skill>/scripts/setup.sh deps` (ติดตั้งแล้ว 2026-11-25)
- **ffmpeg + ffprobe ระดับเครื่อง (ยังไม่มี)** — Lemo-Opuscar เรียก `ffmpeg`/`ffprobe` จาก PATH
  (compositor ของนุบุใช้ `ffmpeg-static` ใน node_modules ซึ่งไม่มี ffprobe) → ติดตั้งเอง: `winget install Gyan.FFmpeg`

## EP13 (Jin birthday) — headless Blender + billboard + Recraft 2.5D (2026-12-04)
วิธีที่ใช้แทน Lemo-Opuscar (ไม่ใช้ Blender MCP ที่เปิดอยู่ เพราะเป็นของเซสชันอื่น):
- **เวทีราชมังฯ**: ใช้ไฟล์เจ้าของที่แก้ล่าสุด `ep12/ep12_rajamangala.blend` (คัดลอกเป็น `episodes/ep13_jin_birthday/cine3d/stage_v2.blend`).
  พี่จินเป็นระนาบ billboard สเกลจริง 1.95 ม. (ภาพ PNG จาก Rive ต่อเฟรม + เงา blob ใต้เท้า, หันหากล้อง) ยืนในแถวสมาชิกเงา/ฝูงชน — ไม่เป็น "ยักษ์" แบบ overlay 2D เดิม
- **สคริปต์**: `cine3d/scripts/{lib13,shot,build_room,build_bday}.py`, สเปกช็อต `cine3d/specs/*.json` (กล้อง keyframe ease + DOF + handheld เล็กน้อย, render ทีละเฟรม resume ได้):
  `blender -b <blend> --python scripts/shot.py -- specs/<shot>.json [--only t1,t2] [--small]`
- **กฎ**: ห้าม render ขนานกับ Blender ของงานอื่น — `scripts/polite_render.sh` หยุดอัตโนมัติเมื่อเจอ Blender headless ของเซสชันอื่น แล้วรันต่อ
- **ห้องวันเกิด**: ลอง 3D (`build_bday.py`: ม่านกำมะหยี่, ลูกโป่งฟอยล์, โต๊ะจริง) แต่พี่จินแบน/ลอยในโลก 3D → ใช้ **2.5D จากภาพ Recraft** แทน:
  1. gen ฉากจากภาพจริงเป็น ref (ไม่มีคน) → `remove_background` ได้ชั้นหน้า (ลูโป่ง/โต๊ะ+เค้ก) + gen "clean plate" (ม่าน+พื้น)
  2. `render/bd2d/build_bd2d.js` (ffmpeg): plate → ลูกโป่ง → แสงพื้น + เงา contact 2 ชั้น → พี่จิน Rive → ชั้นโต๊ะ; แต่ละชั้นซูมต่างกัน (parallax); ปรับสว่าง/gamma ก่อนซูม
     (ข้อควรระวัง: `eq` หลัง `scale eval=frame` ทำให้ filter พังเพราะขนาดเฟรมเปลี่ยน — ใส่ eq ก่อน scale)
  3. `render/bd2d/build_bday_all.js`: 2.5D กว้าง → dissolve → โคลสอัพ Recraft (`recraft_closeup_face1_fixed.png`) push-in → การ์ดภาพจริง 2 ใบ + เครดิตบนฉากหรี่/เบลอ
- **ช่วงรับใช้ชาติ** อยู่บนเวที (ตัวหนังสือตรงกับภาพ) ไม่ใช่ห้องวันเกิด
- **master**: `render/build_master3d.js` (ffmpeg xfade dissolve กลาง 0.4 วิ, ไม่มี flash) → `render/ep13_master_bg.mp4` → compose ตามปกติ
- **บทเรียน**: ภาพอ้างอิง Recraft ต้องอัปโหลดผ่าน `request_upload_url`; ภาพแก้หน้าให้ใช้ผล image_edit ทั้งใบ (ตัดแปะวงรีทำให้ตา/ผมเบี้ยวเพราะขนาดต่าง 1824 vs 1808)
