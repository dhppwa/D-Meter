# ตั้งค่าเวลาออนไลน์ด้วย Google Apps Script

1. เปิด https://script.google.com/ และสร้างโปรเจกต์ใหม่
2. คัดลอกเนื้อหาทั้งหมดจากไฟล์ `google-time.gs` ไปวางในไฟล์โค้ดของ Apps Script แล้วบันทึก
3. เลือก Deploy > New deployment จากนั้นเลือกชนิด Web app
4. ตั้ง Execute as เป็น Me และ Who has access เป็น Anyone แล้วกด Deploy และอนุญาตสิทธิ์ตามขั้นตอนของ Google
5. คัดลอก Web app URL ที่ลงท้ายด้วย `/exec`
6. เปิดไฟล์ `app.js` และวาง URL ระหว่างเครื่องหมายคำพูดในบรรทัด `const GOOGLE_TIME_URL = '';` เช่น `const GOOGLE_TIME_URL = 'https://script.google.com/macros/s/.../exec';`
7. อัปโหลด `app.js` และ `sw.js` ขึ้น GitHub แล้วเปิดเว็บใหม่

หมายเหตุ: การเรียก Web App จากเว็บ GitHub Pages อาจถูกเบราว์เซอร์บล็อกด้วยนโยบาย CORS ของ Google Apps Script หากเกิดปัญหานี้ หน้าเว็บจะลองใช้แหล่งเวลาสำรอง และอาจต้องใช้บริการตัวกลางที่รองรับ CORS แทน อย่าใส่ข้อมูลลับใน URL เพราะผู้ใช้เว็บมองเห็นได้

หากเคยเผยแพร่สคริปต์รุ่นก่อนแล้ว ต้องแทนที่โค้ดด้วย `google-time.gs` รุ่นล่าสุด แล้วเลือก Deploy > Manage deployments > แก้ไข deployment > Version: New version > Deploy เพื่อให้ URL เดิมใช้โค้ดใหม่ได้ เว็บเรียกเวลาผ่าน JSONP เพื่อเลี่ยงข้อจำกัด CORS โดย URL ต้องเป็น Apps Script ที่คุณเชื่อถือเท่านั้น
