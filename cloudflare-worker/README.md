# Chrono AI Proxy (Cloudflare Workers)

ตัวกลางจิ๋วเพื่อให้ผู้ใช้แอป **Chrono** ทุกคนใช้งาน AI (อ่านรูปตารางเรียน, แกะแชท LINE, แยกงาน/วันสอบ/คาบเรียน) ได้ทันที **โดยไม่ต้องสมัครหรือกรอก API Key เอง**

## ความปลอดภัย & ความเป็นส่วนตัว
- `GEMINI_API_KEY` ถูกเก็บเป็น **Secret** บน Cloudflare เท่านั้น (ไม่ฝังอยู่ในไฟล์ APK)
- ไม่บันทึกข้อความ รูปภาพ หรือตารางเรียนของผู้ใช้ลงฐานข้อมูลหรือ log
- จำกัดโควต้าต่อเครื่องต่อวัน (ค่าเริ่มต้น `10` ครั้ง/วัน ปรับได้ที่ `DAILY_LIMIT` ใน `wrangler.toml`)
- ถ้าโมเดลหลัก (`gemini-2.5-flash`) ติดโควต้า `429` หรือไม่ว่าง จะสลับไป `gemini-2.5-flash-lite` ให้อัตโนมัติ

## วิธี Deploy ฟรีใน 4 ขั้นตอน
1. สมัครบัญชีฟรีที่ [Cloudflare](https://dash.cloudflare.com/) และสร้าง Gemini API Key ที่ [Google AI Studio](https://aistudio.google.com/)
2. เข้าโฟลเดอร์นี้แล้วล็อกอิน:
   ```bash
   npx wrangler login
   ```
3. บันทึก Gemini API Key เป็นความลับ:
   ```bash
   npx wrangler secret put GEMINI_API_KEY
   ```
4. Deploy ขึ้น Cloudflare:
   ```bash
   npx wrangler deploy
   ```
   จะได้ URL เช่น `https://chrono-ai-proxy.<your-subdomain>.workers.dev`
   นำไปใส่ใน `www/features-v18.js` (ตัวแปร `DEFAULT_AI_PROXY_URL`) หรือกรอกทดสอบในเมนู **"ตั้งค่าอ่านรูป"** ในแอปได้เลย!

*(แนะนำเพิ่มเติม: สร้าง KV namespace `npx wrangler kv namespace create RATE_LIMIT` แล้วเปิดคอมเมนต์ใน `wrangler.toml` เพื่อให้โควต้ารายวันนับแม่นยำข้ามทุกเซิร์ฟเวอร์)*

## ทดสอบในเครื่อง (ไม่ต้องมีบัญชี Cloudflare)
```bash
node --test worker.test.mjs
```
