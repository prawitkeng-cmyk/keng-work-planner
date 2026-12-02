# Daily Work Planner + TimeSheet (Google Sheets Sync)

เว็บแอปวางแผนงานรายสัปดาห์และคำนวณ TimeSheet อัตโนมัติ โดยใช้ **Google Sheet** เป็นฐานข้อมูลกลางร่วมกัน สามารถเปิดใช้งานจากเครื่องใดก็ได้และซิงค์ข้อมูลอัตโนมัติ 2 ทาง (อ่าน + บันทึก)

## โครงสร้างไฟล์
- `index.html` — หน้าเว็บหลักสำหรับ GitHub Pages / เปิดใช้งานจากที่อื่น (เชื่อมต่อ 2 ทางกับ Google Sheet ผ่าน Apps Script Web App API)
- `Code.gs` — ซอร์สโค้ด Google Apps Script Web App + REST API ที่เชื่อมกับ Google Sheet ทั้ง 6 แท็บ (`Tasks`, `Rows`, `DayStatus`, `Holidays`, `Notes`, `Settings`)

## ลิงก์ระบบที่เชื่อมต่ออยู่
- **Google Sheet ฐานข้อมูลกลาง:** `1f85CD9QXFnirT3T8fDTsqa0cevnwlcRIQhivNpv8nAs`
- **Google Apps Script Web App:** `https://script.google.com/macros/s/AKfycbx-8LQ1N27W634264Do3gkVq-7O2kV_T_vXI8WlvC74uBT2SLY4mdBu5UXvoo_dO-x0Ww/exec`

## ฟีเจอร์หลัก
- แผนงานรายสัปดาห์ (จันทร์–อาทิตย์) พร้อมคำนวณชั่วโมงงานปกติ, OT และจัดตาราง **TimeSheet** อัตโนมัติ (เริ่ม 08.00 น. เว้นพักเที่ยง 12.00–13.00 น.)
- แก้ไข/เพิ่ม/ลบงาน, เพิ่มแถว, ตั้งค่าวันหยุด, บันทึก Note ประจำสัปดาห์, ปรับสีธีมและขนาดคอลัมน์ แล้วซิงค์ขึ้น Google Sheet อัตโนมัติ
- สลับโหมดการแสดงผลระหว่าง **โหมดคอมพิวเตอร์ (ตารางเต็มสัปดาห์)** และ **โหมดมือถือ (การ์ดรายวัน + TimeSheet + ปุ่มเพิ่ม/แก้ไขงาน)** ได้ทันที พร้อมสลับอัตโนมัติตามขนาดหน้าจอ
- รองรับ Export / Import JSON และพิมพ์/บันทึก PDF
