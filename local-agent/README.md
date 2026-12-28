# Windows Local Agent (Chrome)

ตัวช่วยทำงานบน Windows เพื่อควบคุม Chrome สำหรับ LINE OA Manager โดยไม่ใช้ LINE Messaging API

## วิธีติดตั้งแบบง่าย (ไม่ต้องพิมพ์คำสั่ง)

1. ติดตั้ง Node.js 20.9 ขึ้นไป และ Google Chrome (ทำครั้งเดียว)
2. ดาวน์โหลดหรือ Clone โปรเจกต์นี้ไว้ในเครื่อง
3. เปิดโฟลเดอร์ `local-agent`
4. ดับเบิลคลิกไฟล์ `ติดตั้ง.bat` และรอจนขึ้นข้อความว่าติดตั้งสำเร็จ
5. ดับเบิลคลิก `เริ่มใช้งาน.bat`
6. Chrome จะเปิด LINE OA Manager ให้ล็อกอินในหน้าต่างนี้

ครั้งต่อไปให้ดับเบิลคลิกเฉพาะ `เริ่มใช้งาน.bat`

## หากต้องการใช้คำสั่งเอง

เปิด Terminal ในโฟลเดอร์นี้ แล้วรัน:

```powershell
npm install
npx playwright install chromium
npm start
```

## Token และความปลอดภัย

- เมื่อเริ่มครั้งแรก โปรแกรมสร้าง token เก็บไว้ในไฟล์ `.agent-token` และแสดงในหน้าต่างเทอร์มินัล
- ห้ามส่ง token ให้ผู้อื่นหรือโพสต์ในแชท
- ใช้ Chrome profile แยกที่ `local-agent/chrome-profile` ให้ล็อกอิน LINE OA Manager ในหน้าต่างนี้
- Agent bind เฉพาะ `127.0.0.1` ไม่เปิดรับจากเครือข่ายภายนอก

## Local endpoints

ทุกคำขอต้องมี header `Authorization: Bearer <AGENT_TOKEN>`.

- `GET http://127.0.0.1:3210/health` ตรวจสถานะ
- `POST http://127.0.0.1:3210/launch` เปิด LINE OA Manager
- `POST http://127.0.0.1:3210/inspect` อ่านโครงสร้างหน้าเว็บ
- `POST http://127.0.0.1:3210/send` ยังปิดไว้จนกว่าจะตรวจสอบ selector จากหน้า LINE OA Manager จริง

ตั้งค่า origin ของเว็บแอปได้ด้วย environment variable `APP_ORIGIN` (ค่าเริ่มต้น `https://sendmessagelineoa.vercel.app`).

**หมายเหตุ:** ขณะนี้ Local Agent เป็นตัวเปิด Chrome และตรวจหน้าเว็บได้เท่านั้น ยังไม่เปิดส่งอัตโนมัติจนกว่าจะตรวจสอบปุ่มและช่องกรอกจริง เพื่อป้องกันส่งผิดห้อง ระบบ Browser Automation ไม่ใช่การเชื่อมต่อที่ LINE รับรอง
