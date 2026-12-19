# PIPELINE-SETUP — เครื่องมือที่ต้องมี และคำสั่งของแต่ละขั้น

งาน NUBU รันบนเครื่อง Windows ของเจ้าของ (Blender ใช้การ์ดจอ, Rive runtime ใช้เบราว์เซอร์, ffmpeg ตัดต่อ)
AI ที่ทำงานในแชตบนเว็บ (ChatGPT web) รันขั้นพวกนี้ไม่ได้: ใช้ได้แค่คิดบท เขียนแคปชัน และ gen ภาพ
AI ที่รันบนเครื่องนี้ได้ (Claude Code, Codex CLI) ทำตามคู่มือนี้ได้ทั้งหมด

## โปรแกรมที่ต้องติดตั้ง
| โปรแกรม | ใช้ทำอะไร | ที่อยู่ / คำสั่งตรวจ |
|---|---|---|
| Node.js (v26) | pipeline ทั้งหมด (`pipeline/`, `scripts/`) | `node -v` แล้ว `npm i` ที่ root |
| Blender 5.3 | ฉาก 3D (headless) | `"C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P <script.py> -- <args>` |
| Blender MCP (สด) | ให้ Claude คุม Blender ที่เปิดอยู่ | ก่อนใช้ทุกครั้ง รันใน **terminal จริง** (run_in_terminal): `powershell -ExecutionPolicy Bypass -File D:\NUBU\scripts\blender-mcp-ensure.ps1` — เช็กพอร์ต 9876 / เปิด Blender ให้ถ้ายังไม่เปิด · อัปเดต addon ด้วย `uvx mcp-for-blender install-addon` ใน terminal จริงเท่านั้น · Blender ที่รัน `-b` (เรนเดอร์เบื้องหลัง) ไม่ใช่ตัวที่ MCP ต่อ |
| ffmpeg | ตัดต่อ ต่อภาพ เข้ารหัส H.264 level 4.1 | `ffmpeg -version` |
| Microsoft Edge | screenshot การ์ด HTML (headless) | `msedge --headless=new --screenshot=<out.png> --window-size=1080,1350 file:///<html>` |
| Playwright + sharp | Rive render (`pipeline/render.js`), ประกอบภาพ | มากับ `npm i` |
| ElevenLabs API | เสียงพากย์ไทย + เวลาตัวอักษร | คีย์อยู่ใน `.env.local` (`ELEVENLABS_API_KEY`) ห้าม commit |

ไฟล์ใหญ่หรือไฟล์ที่ไม่ใช่ของเราไม่อยู่ใน git: ดู `docs/NOT-IN-GIT.md`

## คลิปวิดีโอ (ขั้นหลัก → รายละเอียด `docs/WORKFLOW.md`)
```
npm run ep -- new ep24_<slug> --from ep23     # สร้างโฟลเดอร์ตอนใหม่จากตอนก่อน
npm run ep -- check ep24                      # ตรวจ compose.json: ไฟล์หาย ช่องว่าง timeline
npm run ep -- stills ep24 [3,12,30]           # ภาพนิ่งตรวจ (ส่งเจ้าของดูก่อนทำวิดีโอ)
npm run ep -- draft ep24                      # วิดีโอร่าง + contact sheet
npm run ep -- final ep24                      # วิดีโอสุดท้าย → exports/
```
- เสียง: สคริปต์ไทย → ElevenLabs with-timestamps → `scripts/thai-visemes.js` → รูปปาก (`docs/VOICE-PIPELINE.md`)
- นูบุ: `node pipeline/render.js <timeline.json> <outDir> --audio <voice.mp3> --riv character/rive/export/round10/nubu.riv`
  - ภาพนิ่งนูบุหน้าเดียว: timeline `{"duration":1,"events":[{"t":0,"set":{"expression":5,"viseme":-1,"pose":0,"outfit":1,"prop":0,"view":0}}]}` แล้วใช้เฟรม `f00025.png`
  - expression: 0 ปกติ · 1 ยิ้ม · 2 ตาดาว · 3 ช็อก · 4 เศร้ามีน้ำตา (ห้ามใช้กับข่าวดี) · 5 งอน · 6 ง่วง · 7 หัวเราะ
- ชุดนูบุ: BTS = outfit 1 (round10) · ชุดอื่นทำด้วย `render.js --skin <dir>` (`docs/COSTUME-WORKFLOW.md`)
- ส่งไฟล์: วิดีโอ H.264 level 4.1, ไม่เกิน 30 MiB สำหรับมือถือ

## โพสต์ภาพนิ่ง / ข่าวด่วน
- เทมเพลต: `docs/templates/news-card/README.md` (การ์ด 1080x1350 + ตัวสร้างสไลด์)
- ตัวอย่างครบชุด: `episodes/post01_bts_number_one/` (ฉาก Blender `blender/s5_scene.py`, วางต้นไม้ GPT `trees_gpt/compose_trees.js`, การ์ด `samples/build_slides.js`, ไฟล์ส่ง `final/`)

## ฉาก 3D
- คลัง asset ในเครื่อง: `_assets/polyhaven` (HDRI + texture CC0), `_assets/polyhaven_models`, `_assets/sketchfab/seoul_kit.blend`, `_assets/ep20_b4/b4_assets.blend`, `_assets/ambientcg`
- ราชมังฯ 3D = ฉาก EP12 · คุณภาพขั้นต่ำ = EP14 (ดู LESSONS หมวด 4)
- เรนเดอร์ทีละงาน ห้ามรันหลายตัวพร้อมกัน · ทดสอบที่ 30% / 16 samples ก่อน แล้วค่อยเรนเดอร์จริง

## ก่อนส่งงานทุกครั้ง
1. ข้อเท็จจริงทุกข้อมีแหล่งอ้างอิง (คำพูดศิลปินต้องมีลิงก์คลิปจริง)
2. ภาพศิลปิน: สาธารณสมบัติ หรือภาพวาด GPT ติดป้าย "ภาพวาดประกอบ" · บันทึกใน `CREDITS.md` ของตอน และ `assets/licensed-media/LOG.csv`
3. ส่งภาพนิ่งให้เจ้าของดูก่อน เรนเดอร์วิดีโอหลังอนุมัติ
4. ตอบเจ้าของเป็นภาษาไทยเสมอ
