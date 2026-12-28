# Chrono

**Chrono** (`app.chrono.study`) คือแอป Android (Capacitor 6) สำหรับจัดการตารางเรียน งานที่ต้องทำ คะแนนเก็บ และลิงก์ประจำวิชา แบบ **Offline-First** พร้อมวิดเจ็ตหน้าโฮม 3 รูปแบบ และการซิงก์ข้อมูลส่วนตัวผ่าน **Google Drive (`appDataFolder`)**

- 🌐 หน้าเว็บ & ดาวน์โหลด: https://xinnokxd.github.io/chrono/
- 🔒 Privacy Policy: https://xinnokxd.github.io/chrono/privacy.html
- 📦 ดาวน์โหลด APK ล่าสุด: [GitHub Releases](https://github.com/XinnokXD/chrono/releases/latest)

## ฟีเจอร์หลัก (v1.6.0)
- 📅 ตารางเรียนรายวัน / รายสัปดาห์เต็ม พร้อมตรวจจับคาบเรียนชนและ Export รูป PNG
- 🧩 วิดเจ็ตหน้าโฮม Android 3 แบบ (ตารางเรียนวันนี้, Mini 2×2 วิชาถัดไป, เช็กลิสต์งานด่วน)
- 📊 **Score Log** บันทึกคะแนนเก็บรายวิชาได้อย่างอิสระ
- 🗂️ **Course Hub** รวมโน้ตและปุ่มลัด Google Drive / Classroom / Meet ประจำวิชา
- ☁️ **Native Google Sign-In + Drive Sync** เก็บข้อมูลแยกส่วนตัวใน `appDataFolder` ของแต่ละคน (ไม่ต้องวาง Apps Script)
- 👋 **First-run Onboarding** สำหรับผู้ใช้ใหม่ (เชื่อมต่อ Drive / เริ่มตารางเปล่า / ลองข้อมูลตัวอย่าง)
- 🔄 **In-app Update Checker** ตรวจจับเวอร์ชันใหม่จาก GitHub Releases อัตโนมัติ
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
- `www/` — เว็บแอป (HTML / CSS / JS / Tailwind / Lucide / Fonts)
- `android/` — โปรเจกต์ Android (Capacitor 6 + Widget 3 ตัว + `ChronoGoogleDrivePlugin`)
- `docs/` — GitHub Pages (Landing Page, Privacy Policy, Terms of Service)

## ติดต่อ
- Email: `xinnok5658@gmail.com`
- Issues: https://github.com/XinnokXD/chrono/issues
