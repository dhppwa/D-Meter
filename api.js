// Shared D Meter API client, following the config.js + api.js pattern used by PWA Amazon Staff.
async function api(type, method = 'GET', data, locationFilter = '', resource = '', params = {}) {
  const apiBaseUrl = window.API_BASE_URL;
  if (!apiBaseUrl) throw new Error('ยังไม่ได้ตั้งค่า API_BASE_URL');
  const url = new URL(apiBaseUrl);
  url.searchParams.set('type', type);
  if (locationFilter) url.searchParams.set('location', locationFilter);
  if (resource) url.searchParams.set('resource', resource);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  const response = await fetch(url, {
    method,
    headers: data ? { 'Content-Type': 'application/json' } : {},
    ...(data ? { body: JSON.stringify(data) } : {})
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    if (body.error === 'Location not found in Data1') throw new Error('ไม่พบตำแหน่งใน Data1 กรุณาตั้งค่าตำแหน่งก่อนบันทึก');
    if (body.error === 'GPS_TOO_FAR') throw new Error('บันทึกไม่ได้ ตำแหน่ง GPS ปัจจุบันห่างจากตำแหน่งที่เลือกเกิน 30 เมตร');
    if (response.status === 409) throw new Error('พบรายการเดิมซ้ำหลายรายการในวันนี้ กรุณาตรวจสอบข้อมูลเดิมก่อนบันทึก');
    if (resource === 'history' && response.status === 405) throw new Error('Worker ที่ใช้งานอยู่ยังไม่รองรับการแก้ไขหรือลบประวัติ กรุณาอัปเดต Worker');
    throw new Error('เชื่อมต่อฐานข้อมูลไม่สำเร็จ (' + response.status + ')');
  }
  return response.json();
}

async function data1Request(method = 'GET', data, params = {}) {
  const apiBaseUrl = window.API_BASE_URL;
  if (!apiBaseUrl) throw new Error('ยังไม่ได้ตั้งค่า API_BASE_URL');
  const url = new URL(apiBaseUrl);
  url.searchParams.set('type', 'water');
  url.searchParams.set('resource', 'data1');
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);
  const response = await fetch(url, {
    method,
    headers: data ? { 'Content-Type': 'application/json' } : {},
    ...(data ? { body: JSON.stringify(data) } : {})
  });
  if (!response.ok) {
    if ([400, 404, 405].includes(response.status)) throw new Error('เซิร์ฟเวอร์ยังไม่รองรับการจัดการ Data1 หรือข้อมูลไม่ถูกต้อง (' + response.status + ')');
    throw new Error('เซิร์ฟเวอร์ตอบกลับผิดพลาด (' + response.status + ')');
  }
  return response.json();
}
