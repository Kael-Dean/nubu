# Shadow family (มนุดเงา) — prompts สำหรับสร้างรูปตัวละครใหม่ 4 ตัว

เป้าหมาย: รูปต้นแบบ แล้วให้ Claude ตัดชิ้นส่วนและทำ rig ใน Rive (วิธีเดียวกับชุดตัวละคร BTS และนูบุ)
รูปอ้างอิงสไตล์ (แนบทุกครั้ง): `docs/shadow-family/style_ref_ep9_shadow_pair.png` — เงาหญิง/ชายที่ใช้อยู่ตอนนี้ (ซ้าย = เงาหญิงนักเรียน, ขวา = เงาหญิงยาว)

## ทีม 4 ตัว
| # | ตัว | อายุ | สีตัว | สีเส้น/ขอบเรืองแสง | ลักษณะ |
|---|---|---|---|---|---|
| A1 | เงาหญิงผู้ใหญ่ | ~32 | ดำ #0a0811 | ลาเวนเดอร์ #c9a8ff (เหมือนเดิม) | สาวออฟฟิศ: ผมยาวรวบต่ำ เสื้อเบลเซอร์ กางเกงทรงสูง กระเป๋าสะพาย รองเท้าเรียบ |
| A2 | เงาชายผู้ใหญ่ | ~42 | ดำ #0a0811 | ลาเวนเดอร์ #c9a8ff | ตัวสูงไหล่กว้าง ผมสั้นเรียบ เสื้อเชิ้ตพับแขน เนคไทหลวม กางเกงสแลคส์ รองเท้าหนัง |
| B1 | เพื่อนสีเทียล | ~20 | น้ำเงินอมเขียวเข้ม #06222b | ฟ้าเทียล #7fe8f0 | ทรงสปอร์ต เพศกลาง ๆ: ผมสั้นฟู ฮู้ดดี้ตัวหลวม กางเกงคาร์โก้ รองเท้าผ้าใบหนา หูฟังคล้องคอ |
| B2 | เพื่อนสีโรส | ~24 | ไวน์เข้ม #2a0a1c | ชมพู #ff9bd0 | ผมลอนบ็อบ กิ๊บติดผม คาร์ดิแกนตัวใหญ่ กระโปรงจีบ รองเท้าบูท กระเป๋าสะพายข้าง |

หมายเหตุ: ผมหาบันทึกเรื่อง "เพื่อนสองคนคนละสี" ในโปรเจกต์ไม่เจอ สองตัวนี้จึงเป็นข้อเสนอใหม่ (ถ้าจำสีหรือหน้าตาเดิมได้ แก้สีในตารางแล้วบอกได้)

## กติกาเดียวกันทุกรูป (ใส่ท้าย prompt เสมอ)
```
Flat 2D shadow-silhouette character, solid flat fill colour with NO shading inside the body, thin clean line details only (collar, buttons, seams, hem, shoe straps) in the accent colour, faint soft glow rim in the accent colour around the whole silhouette. Face: no mouth, no nose, only two large round white eyes with small upper lashes for female characters (plain round white eyes for male). Plain flat light-grey background (#e9e9ee), no floor, no cast shadow, no gradient, no text, no logo, no watermark. Full body from the top of the head to the soles, centred, 10% margin on every side, portrait 9:16. Standing straight, facing the camera, arms held about 25 degrees away from the torso, hands open and relaxed with all fingers visible, feet slightly apart. Same proportions as the reference image: slightly large head, long slim limbs, soft rounded shapes.
```

## A1 — เงาหญิงผู้ใหญ่
**front (ต้นแบบหลัก)**
```
Reference image attached for style only. A grown-up woman about 32 years old in the same shadow-silhouette style. Solid #0a0811 body, lavender #c9a8ff line details and glow. Long straight hair tied in a low ponytail resting over one shoulder, a tailored blazer with lapels over a plain top, high-waisted straight trousers with a thin belt line, a small crossbody bag with a tiny heart patch, plain flat shoes. Mature, calm, slightly tired but warm posture, adult body proportions (not a student, not a child), height about 8 heads.
[+ กติกาเดียวกันทุกรูป]
```
**back**: `Same character as image 1, seen exactly from behind, same pose, same colours. Show the ponytail, the back of the blazer, bag strap crossing the back.`
**head sheet**: `Same character, close-up of the head and shoulders only, three views side by side on one image: front, three-quarter left, three-quarter right. Keep the same hair, eyes, glow. Plain light-grey background.`
**hands/arm poses**: `Same character, 4 half-body poses side by side: arm raised holding a white light stick, hand on chest, holding a phone in front of the chest, hand wiping the cheek. Same colours and line style.`

## A2 — เงาชายผู้ใหญ่
**front**
```
Reference image attached for style only. A grown-up man about 42 years old in the same shadow-silhouette style. Solid #0a0811 body, lavender #c9a8ff line details and glow. Taller than the other characters, broad shoulders, short neat side-parted hair, dress shirt with the sleeves rolled to the forearms, a loose tie, slim slacks, polished shoes, a thin wristwatch line. Tired but gentle posture, adult proportions about 8 heads, no beard.
[+ กติกาเดียวกันทุกรูป]
```
back / head sheet / poses: ใช้ประโยคเดียวกับ A1 แต่เปลี่ยนเป็น "same character as image 1"

## B1 — เพื่อนสีเทียล
**front**
```
Reference image attached for style only. A young friend about 20 years old, androgynous, same shadow-silhouette style but the body fill is deep teal #06222b instead of black, with bright cyan #7fe8f0 line details and cyan glow. Short fluffy messy hair, oversized hoodie with a kangaroo pocket and drawstrings, loose cargo trousers with pocket lines, chunky sneakers, headphones resting around the neck. Relaxed, slightly slouched, friendly posture, about 7.5 heads tall.
[+ กติกาเดียวกันทุกรูป]
```

## B2 — เพื่อนสีโรส
**front**
```
Reference image attached for style only. A young friend about 24 years old, same shadow-silhouette style but the body fill is deep wine #2a0a1c instead of black, with soft pink #ff9bd0 line details and pink glow. Curly bob haircut with two small hair clips, an oversized knit cardigan over a plain top, a pleated knee-length skirt, ankle boots, a small crossbody bag. Cheerful, open posture, about 7.5 heads tall.
[+ กติกาเดียวกันทุกรูป]
```

## ลำดับที่แนะนำให้สร้าง
1. A1 front → ดูทรง/สัดส่วนว่าเป็นผู้ใหญ่ ก่อนค่อยทำ back/head/poses
2. A2, B1, B2 front
3. ของแต่ละตัว: back → head sheet → poses
4. ส่งไฟล์มาที่ `character/source/shadow_family/<ชื่อตัว>/` (front.png, back.png, head.png, poses.png)

ผมจะตัดชิ้นส่วนและทำ rig ใน Rive ให้ทีละตัวตามลำดับนี้ (เริ่มจาก A1)
