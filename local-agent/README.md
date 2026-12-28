# Windows Local Agent (Chrome)

ตัวช่วยนี้เป็นโปรแกรมที่ทำงานในเครื่อง Windows เพื่อควบคุม Chrome ที่เปิด LINE OA Manager ด้วย Playwright โดยไม่ใช้ LINE Messaging API

## ติดตั้ง

1. ติดตั้ง Node.js 20.9 ขึ้นไป และ Google Chrome
2. เปิด PowerShell ในโฟลเดอร์ `local-agent`
3. รัน:

```powershell
npm install
npx playwright install chromium
npm start
```

4. เก็บค่า Agent token ที่แสดงในหน้าต่าง PowerShell เป็นความลับ ห้ามส่งให้ผู้อื่น
5. โปรแกรมจะใช้ Chrome profile แยกที่ `local-agent/chrome-profile` ให้ล็อกอิน LINE OA Manager ในหน้าต่าง Chrome ที่เปิดขึ้น

## Local endpoints

ทุกคำขอต้องมี header `Authorization: Bearer <AGENT_TOKEN>`.

- `GET http://127.0.0.1:3210/health` ตรวจสถานะ
- `POST http://127.0.0.1:3210/launch` เปิด LINE OA Manager
- `POST http://127.0.0.1:3210/inspect` อ่านโครงสร้างหน้าเว็บและรายการปุ่ม/ช่องกรอกที่มองเห็น
- `POST http://127.0.0.1:3210/send` ยังปิดไว้จนกว่าจะตรวจสอบ selector จากหน้า LINE OA Manager จริง

ตั้งค่า origin ของเว็บแอปได้ด้วย environment variable `APP_ORIGIN` (ค่าเริ่มต้น `https://sendmessagelineoa.vercel.app`).

## สถานะความปลอดภัย

- Agent bind เฉพาะ `127.0.0.1` ไม่เปิดรับจากเครือข่ายภายนอก
- สร้าง token แบบสุ่มและเก็บไว้ในไฟล์ `.agent-token`
- ใช้ Chrome profile แยก ไม่อ่านรหัสผ่านจาก Chrome profile ส่วนตัว
- ยังไม่กดส่งอัตโนมัติจนกว่าจะตรวจสอบตำแหน่งค้นหาแชท ช่องข้อความ ปุ่มแนบรูป และปุ่มส่งจากหน้าจอจริงได้ เพื่อป้องกันส่งผิดห้อง
- ระบบ Browser Automation อาจเปลี่ยนแปลงเมื่อ LINE OA Manager ปรับหน้าเว็บ และไม่ใช่การเชื่อมต่อที่ LINE รับรอง
