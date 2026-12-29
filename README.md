# Chrono

**Chrono** (`app.chrono.study`) คือแอป Android (Capacitor 6) สำหรับจัดการตารางเรียน งานที่ต้องทำ คะแนนเก็บ GPA วันสอบ โหมดโฟกัส และลิงก์ประจำวิชา แบบ **Offline-First** พร้อมวิดเจ็ตหน้าโฮม 3 รูปแบบ และการซิงก์ข้อมูลส่วนตัวผ่าน **Google Drive (`appDataFolder`)**

- 🌐 หน้าเว็บ & ดาวน์โหลด: https://xinnokxd.github.io/chrono/
- 🔒 Privacy Policy: https://xinnokxd.github.io/chrono/privacy.html
- 📦 ดาวน์โหลด APK ล่าสุด: https://xinnokxd.github.io/chrono/downloads/Chrono-v1.8.apk

## ฟีเจอร์หลัก (v1.8.0)
- ✨ **AI ช่วยจัดตารางเรียน** — แยกข้อความ/JSON ไทย-อังกฤษแบบออฟไลน์, อ่านรูปตารางเรียนผ่าน Gemini Vision (ใช้ API Key ส่วนตัว) หรือปุ่มคัดลอก Prompt ฟรี, และจัดแผนอ่านหนังสือสอบตามช่องว่างของตาราง
- 📝 **หลายเทอม (Multi-Semester) & คำนวณ GPA / GPAX** — สลับ/สร้างเทอมใหม่แยกข้อมูลชัดเจน คำนวณ GPA รายเทอมและ GPAX สะสม พร้อมเทียบเกรดแนะนำจากคะแนนเก็บอัตโนมัติ
- ⏳ **นับถอยหลังวันสอบ & โหมดโฟกัส (Pomodoro)** — การ์ดนับถอยหลังวันสอบทั้งในหน้าวันนี้และแท็บสอบ/โฟกัส, นาฬิกาจับเวลา 25/5, 50/10, 15/3 พร้อมเสียงแจ้งเตือน เปิดจอค้าง และสถิติการอ่านหนังสือ
- 📤 **แชร์ตารางเรียนด้วย QR Code** — สร้าง QR Code แบบออฟไลน์, บันทึก/แชร์รูป QR PNG, โค้ดแชร์ `CHRONO1:...` เฉพาะรายวิชา (ไม่รวมข้อมูลส่วนตัว) พร้อมสแกนจากรูปและตรวจคาบชนก่อนนำเข้า
- 📅 ตารางเรียนรายวัน / รายสัปดาห์เต็ม พร้อมตรวจจับคาบเรียนชนและ Export รูป PNG
- 🧩 วิดเจ็ตหน้าโฮม Android 3 แบบ (ตารางเรียนวันนี้, Mini 2×2 วิชาถัดไป, เช็กลิสต์งานด่วน)
- 📊 **Score Log** & 🗂️ **Course Hub** รวมโน้ตและปุ่มลัดประจำวิชา
- ☁️ **Native Google Sign-In + Drive Sync** เก็บข้อมูลแยกส่วนตัวใน `appDataFolder`
- 👋 **First-run Onboarding** & 🔄 **In-app Update Checker**
- 🔔 แจ้งเตือนก่อนเข้าเรียนและก่อนส่งงานแบบ Native Android
- 🎨 4 ธีม Dark / Neon (`Cyber Cyan`, `Matrix Emerald`, `Synthwave Violet`, `AMOLED Black`)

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
- `www/` — เว็บแอป (HTML / CSS / JS / Tailwind / Lucide / QRCode / Fonts)
- `android/` — โปรเจกต์ Android (Capacitor 6 + Widget 3 ตัว + `ChronoGoogleDrivePlugin`)
- `docs/` — GitHub Pages (Landing Page, Privacy Policy, Terms of Service, direct APK downloads)

## ติดต่อ
- Email: `xinnok5658@gmail.com`
- Issues: https://github.com/XinnokXD/chrono/issues
