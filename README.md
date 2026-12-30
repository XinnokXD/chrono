# Chrono

**Chrono** (`app.chrono.study`) คือแอป Android (Capacitor 6) สำหรับจัดการตารางเรียน งานที่ต้องทำ คะแนนเก็บ GPA วันสอบ โหมดโฟกัส เพลงโฟกัส และลิงก์ประจำวิชา แบบ **Offline-First** พร้อมวิดเจ็ตหน้าโฮม 4 รูปแบบ และการซิงก์ข้อมูลส่วนตัวผ่าน **Google Drive (`appDataFolder`)**

- 🌐 หน้าเว็บ & ดาวน์โหลด: https://xinnokxd.github.io/chrono/
- 🔒 Privacy Policy: https://xinnokxd.github.io/chrono/privacy.html
- 📦 ดาวน์โหลด APK ล่าสุด: https://github.com/XinnokXD/chrono/releases/latest

## ฟีเจอร์หลัก (v2.0.0-beta.13)
- 🎨 **Theme & Glass Studio** — 13 พาเลตสี 9 ฉากบรรยากาศทั้งโหมดมืดและสว่าง พร้อมระดับกระจก Standard / Frosted / Liquid Glass
- ✨ **AI ช่วยจัดตารางเรียน & จดคะแนนเก็บ** — แยกข้อความ/JSON ไทย-อังกฤษแบบออฟไลน์ หรือใช้ AI Cloud (ไม่ต้องตั้งค่า API Key), คัดกรองชื่อวิชา/ชื่องาน/คะแนนซ้ำอัตโนมัติ
- 📝 **หลายเทอม (Multi-Semester) & คำนวณ GPA / GPAX** — สลับ/สร้างเทอมใหม่แยกข้อมูลชัดเจน คำนวณ GPA รายเทอมและ GPAX สะสม พร้อมแนะนำเกรดจากคะแนนเก็บอัตโนมัติ
- ⏳ **นับถอยหลังวันสอบ & โหมดโฟกัส (Pomodoro + Dynamic Island + เพลงโฟกัส)** — การ์ดนับถอยหลังวันสอบ, นาฬิกาจับเวลาพร้อมแถบลอย Dynamic Island และเสียง/เพลงโฟกัสทั้งออฟไลน์และออนไลน์
- 📤 **แชร์ตารางเรียนด้วย QR Code & บันทึกรูปลงเครื่อง** — สร้าง QR Code ออฟไลน์, บันทึกภาพโปสเตอร์ตารางเรียน PNG และรูป QR ลงคลังรูปภาพ (`Pictures/Chrono/`) โดยตรง
- 📅 ตารางเรียนรายวัน / ตารางเต็ม 5–7 วันคมชัดพร้อมตรวจจับคาบเรียนชน
- 🧩 วิดเจ็ตหน้าโฮม Android 4 แบบ (ตารางเรียนวันนี้, Mini 2×2 วิชาถัดไป, เช็กลิสต์งานด่วน, นับถอยหลังวันสอบ 2×2) ซิงค์สีธีมและปรับความโปร่งใสได้
- 📊 **Score Log** & 🗂️ **Course Hub** รวมโน้ตและปุ่มลัดประจำวิชา
- ☁️ **Native Google Sign-In + Drive Sync** เก็บข้อมูลแยกส่วนตัวใน `appDataFolder`
- 👋 **First-run Onboarding** & 🔄 **In-app Update Checker** (รองรับการแจ้งเตือนอัปเดตทั้งสาย `beta.N` และตัวเต็ม)
- 🔔 แจ้งเตือนก่อนเข้าเรียนและก่อนส่งงานแบบ Native Android

## การพัฒนา & Build

```bash
npm install
npx cap sync android
cd android && ./gradlew assembleRelease
```

### Release Signing (ไม่เก็บ Keystore ใน Git)
กำหนด Environment Variables ก่อนรัน `assembleRelease`:
- `CHRONO_KEYSTORE_PATH` — path ไปยังไฟล์ `.keystore`
- `CHRONO_KEYSTORE_PASSWORD` — รหัสผ่าน keystore
- `CHRONO_KEY_ALIAS` — ชื่อ alias (ค่าเริ่มต้น: `chrono`)
- `CHRONO_KEY_PASSWORD` — รหัสผ่าน key (ค่าเริ่มต้นใช้ค่าเดียวกับ keystore)

## โครงสร้างโปรเจกต์
- `www/` — เว็บแอป (HTML / CSS / JS / Tailwind / Lucide / QRCode)
- `android/` — โปรเจกต์ Android (Capacitor 6 + Widget 4 ตัว + `ChronoGoogleDrivePlugin`, `ChronoFocusPlugin`, `ChronoMediaPlugin`, `ChronoWidgetPlugin`)
- `docs/` — GitHub Pages (Landing Page, Privacy Policy, Terms of Service)

## ติดต่อ
- Email: `xinnok5658@gmail.com`
- Issues: https://github.com/XinnokXD/chrono/issues
