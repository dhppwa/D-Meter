const main = document.querySelector('main');
const APP_VERSION = '261230-19';
const versionBadge = () => `<div class="page-account-actions"><span class="version-label" aria-label="เวอร์ชัน ${APP_VERSION}">${APP_VERSION}</span><button type="button" class="logout-button">ออกจากระบบ</button></div>`;
document.querySelector('.app').insertAdjacentHTML('afterbegin', `<div class="home-account-actions">${versionBadge()}</div>`);
document.addEventListener('touchstart', event => {
  if (event.touches.length > 1) event.preventDefault();
}, { passive: false });
for (const gesture of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(gesture, event => event.preventDefault(), { passive: false });
}
const accountInfo = document.createElement('div');
accountInfo.className = 'home-account-info';
accountInfo.hidden = true;
document.querySelector('.app>header .brand').after(accountInfo);
let accountInfoRequest = 0;
async function loadHomeAccount() {
  const request = ++accountInfoRequest;
  accountInfo.hidden = true;
  accountInfo.replaceChildren();
  try {
    const url = new URL(window.API_BASE_URL);
    url.searchParams.set('type', 'water'); url.searchParams.set('resource', 'session');
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) throw new Error(response.status === 401 ? 'กรุณาเข้าสู่ระบบใหม่' : 'เชื่อมต่อ Worker ไม่สำเร็จ');
    const user = await response.json();
    if (request !== accountInfoRequest || !document.body.classList.contains('home-view')) return;
    if (!user.username) throw new Error('กรุณา Deploy Worker รุ่นล่าสุดเพื่อแสดงข้อมูลบัญชี');
    const roleName = { 0: 'ผู้ใช้งานทั่วไป', 1: 'พนักงาน', 2: 'ผู้ดูแลระบบ' }[parseUserRole(user.type)] || 'ไม่ระบุ';
    let accountIndex = 0, accountRow;
    for (const [label, value] of [['Username', user.username], ['สถานะ', roleName], ['ชื่อ', user.firstname], ['สกุล', user.lastname], ['โครงการ', user.colum1], ['บ้านเลขที่', user.colum2]]) {
      const column = accountIndex % 2;
      if (column === 0) accountRow = null;
      const displayValue = String(value ?? '').trim();
      if (displayValue) {
        if (!accountRow) {
          accountRow = document.createElement('div');
          accountRow.className = 'account-info-row';
          accountInfo.appendChild(accountRow);
        }
        const text = document.createElement('strong');
        text.textContent = displayValue;
        text.setAttribute('aria-label', label + ' ' + displayValue);
        text.style.gridColumn = String(column + 1);
        accountRow.appendChild(text);
      }
      accountIndex++;
    }
    accountInfo.hidden = false;
  } catch (error) {
    if (request === accountInfoRequest) {
      accountInfo.textContent = error.message === 'Failed to fetch' ? 'เชื่อมต่อ Worker ไม่สำเร็จ' : error.message;
      accountInfo.hidden = !document.body.classList.contains('home-view');
    }
  }
}
async function checkApiStatus() {
  const indicator = document.querySelector('#api-status');
  if (!indicator) return;
  indicator.className = 'header-tag is-checking';
  indicator.lastChild.textContent = ' กำลังตรวจสอบฐานข้อมูล';
  const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const url = new URL(window.API_BASE_URL);
    url.searchParams.set('type', 'water');
    url.searchParams.set('resource', 'health');
    const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
    if (!response.ok) throw new Error('API response error');
    const data = await response.json();
    if (data.ok !== true) throw new Error('Invalid API response');
    indicator.className = 'header-tag is-online';
    indicator.lastChild.textContent = ' เชื่อมต่อฐานข้อมูลแล้ว';
  } catch {
    indicator.className = 'header-tag is-offline';
    indicator.lastChild.textContent = ' เชื่อมต่อฐานข้อมูลไม่ได้';
  } finally { clearTimeout(timeout); }
}
checkApiStatus();
setInterval(checkApiStatus, 60000);
window.addEventListener('online', checkApiStatus);
window.addEventListener('offline', () => {
  const indicator = document.querySelector('#api-status');
  if (indicator) { indicator.className = 'header-tag is-offline'; indicator.lastChild.textContent = ' ออฟไลน์'; }
});
const successDialog = document.createElement('dialog');
successDialog.id = 'success-dialog';
successDialog.setAttribute('aria-labelledby', 'success-title');
successDialog.innerHTML = '<div class="success-symbol" aria-hidden="true">✓</div><h2 id="success-title">สำเร็จ</h2><p id="success-message"></p><button type="button">ตกลง</button>';
document.body.appendChild(successDialog);
successDialog.querySelector('button').onclick = () => successDialog.close();
function showSuccess(message) {
  successDialog.classList.remove('is-warning');
  successDialog.querySelector('.success-symbol').textContent = '✓';
  successDialog.querySelector('#success-title').textContent = 'สำเร็จ';
  successDialog.querySelector('#success-message').textContent = message;
  if (!successDialog.open) successDialog.showModal();
}
function showWarning(message, title = 'แจ้งเตือน') {
  successDialog.classList.add('is-warning');
  successDialog.querySelector('.success-symbol').textContent = '!';
  successDialog.querySelector('#success-title').textContent = title;
  successDialog.querySelector('#success-message').textContent = message;
  if (!successDialog.open) successDialog.showModal();
}
main.querySelector('.section-heading').insertAdjacentHTML('beforebegin', '<div class="admin-menu"><a class="settings-menu-link" href="#locations"><span class="settings-menu-icon" aria-hidden="true">⌖</span><span>ตั้งค่าตำแหน่ง</span><span class="arrow" aria-hidden="true">↗</span></a><a class="settings-menu-link" href="#users"><span class="settings-menu-icon" aria-hidden="true">♙</span><span>จัดการผู้ใช้งาน</span><span class="arrow" aria-hidden="true">↗</span></a></div>');
document.addEventListener('click', event => {
  if (!event.target.closest('.logout-button')) return;
  document.querySelectorAll('dialog[open]').forEach(dialog => dialog.close());
  sessionStorage.removeItem(dmeterSessionKey); localStorage.removeItem(dmeterSessionKey);
  sessionStorage.removeItem(dmeterRoleKey); localStorage.removeItem(dmeterRoleKey);
  currentRole = null; roleToken = null; ++roleRequest;
  renderLogin();
});
const home = main.innerHTML;
async function shrinkPhoto(dataUrl) {
 if (!dataUrl) return ''; const img = new Image(); img.src = dataUrl; await img.decode();
 const scale = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight)); const canvas = document.createElement('canvas');
 canvas.width = Math.max(1, Math.round(img.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
 canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height); return canvas.toDataURL('image/jpeg', 0.75);
}
function validGps(value) {
  const match = /^\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*,\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*$/.exec(value);
  return !!match && Math.abs(Number(match[1])) <= 90 && Math.abs(Number(match[2])) <= 180;
}
function locationFromQr(value) {
  const raw = String(value || '').trim();
  if (!raw || raw.length > 200) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const code = parsed.colum2 ?? parsed.column2;
      return typeof code === 'string' || typeof code === 'number' ? String(code).trim() || null : null;
    }
  } catch { /* Plain text QR contains Colum2. */ }
  try {
    const url = new URL(raw);
    if (['http:', 'https:'].includes(url.protocol)) return url.searchParams.get('colum2')?.trim() || null;
  } catch { /* Plain text. */ }
  return raw;
}
function gpsFromQr(value) {
  const text = String(value || '').trim();
  if (validGps(text)) return text;
  const geo = /^geo:([+-]?(?:\d+(?:\.\d*)?|\.\d+)),([+-]?(?:\d+(?:\.\d*)?|\.\d+))(?:[?;].*)?$/i.exec(text);
  if (geo) { const point = geo[1] + ', ' + geo[2]; return validGps(point) ? point : null; }
  try {
    const url = new URL(text);
    if (!['http:', 'https:'].includes(url.protocol)) return null;
    for (const key of ['q', 'll', 'query']) {
      const point = url.searchParams.get(key);
      if (point && validGps(point)) return point.trim();
    }
  } catch { /* QR text is not a URL. */ }
  return null;
}
function renderLocations() {
  main.innerHTML = `<section class="meter-page location-settings"><a class="back-link" href="#home"><span>←</span> หน้าหลัก</a>${versionBadge()}<div class="meter-heading"><div><div class="overline">LOCATION SETTINGS</div><h1>ตั้งค่าตำแหน่ง</h1><p>จัดการข้อมูลตำแหน่งมิเตอร์</p></div></div><div class="settings-panel"><form id="location-form"><h2 id="form-title">เพิ่มตำแหน่ง</h2><label class="field-label" for="settings-location">พิกัด GPS</label><div class="location-row"><input id="settings-location" placeholder="ละติจูด, ลองจิจูด" required maxlength="200"><button type="button" id="settings-gps">📍 GPS</button></div><label class="field-label" for="settings-colum1">โครงการ</label><input id="settings-colum1" maxlength="200" placeholder="กรอกชื่อโครงการ"><label class="field-label" for="settings-colum2">บ้านเลขที่</label><input id="settings-colum2" maxlength="200" placeholder="กรอกบ้านเลขที่"><div class="settings-actions"><button type="submit" id="settings-save">บันทึกตำแหน่ง</button><button type="button" class="secondary" id="settings-cancel" hidden>ยกเลิกแก้ไข</button></div><p id="settings-status" role="status"></p></form></div><div class="settings-list-header"><h2>รายการตำแหน่ง</h2><button type="button" id="settings-refresh" class="secondary">↻ รีเฟรช</button></div><div id="settings-list" aria-live="polite"></div><button type="button" id="settings-more" class="secondary" hidden>โหลดเพิ่มเติม</button></section>`;
  const form = document.querySelector('#location-form'), locationInput = document.querySelector('#settings-location'), col1 = document.querySelector('#settings-colum1'), col2 = document.querySelector('#settings-colum2'), status = document.querySelector('#settings-status'), list = document.querySelector('#settings-list'), more = document.querySelector('#settings-more'), save = document.querySelector('#settings-save'), cancel = document.querySelector('#settings-cancel');
  let editId = null, next = null, rows = [], listVersion = 0, data1Ready = false;
  locationInput.setAttribute('enterkeyhint', 'next'); col1.setAttribute('enterkeyhint', 'next'); col2.setAttribute('enterkeyhint', 'done');
  locationInput.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); col1.focus(); } });
  col1.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); col2.focus(); } });
  function resetForm() { editId = null; form.reset(); document.querySelector('#form-title').textContent = 'เพิ่มตำแหน่ง'; save.textContent = 'บันทึกตำแหน่ง'; cancel.hidden = true; }
  function draw() {
    list.innerHTML = rows.length ? rows.map(row => `<article class="location-item"><div><strong>${escapeHtml(row.colum1 || '—')}</strong><span>${escapeHtml(row.colum2 || '—')}</span><small>📍 ${escapeHtml(row.location)}</small></div><div class="location-item-actions"><button type="button" class="secondary" data-edit="${row.id}">แก้ไข</button><button type="button" class="delete-button" data-delete="${row.id}">ลบ</button></div></article>`).join('') : '<p class="empty-list">ยังไม่มีข้อมูลตำแหน่ง</p>';
    more.hidden = !next;
  }
  async function load(append = false) {
    const version = ++listVersion;
    if (!append) { list.textContent = 'กำลังโหลดข้อมูล...'; next = null; }
    try {
      const data = await data1Request('GET', null, append && next ? { before: next } : {});
      if (version !== listVersion || !list.isConnected) return;
      if (data.resource !== 'data1' || !Array.isArray(data.records)) throw new Error('Worker ที่ใช้งานอยู่ยังไม่รองรับตาราง Data1 ต้อง Deploy Worker รุ่นใหม่ก่อน');
      data1Ready = true; rows = append ? rows.concat(data.records) : data.records; next = data.next; draw();
    } catch (error) { if (version === listVersion && list.isConnected) { data1Ready = false; list.textContent = error instanceof TypeError ? 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตและ Worker แล้วกดรีเฟรช' : (error.message || 'โหลดข้อมูลตำแหน่งไม่สำเร็จ'); showWarning(list.textContent); more.hidden = true; } }
  }
  document.querySelector('#settings-refresh').onclick = () => load();
  more.onclick = () => load(true);
  cancel.onclick = () => { resetForm(); status.textContent = ''; };
  document.querySelector('#settings-gps').onclick = () => {
    if (!navigator.geolocation) { status.textContent = 'อุปกรณ์นี้ไม่รองรับ GPS'; showWarning(status.textContent); return; }
    status.textContent = 'กำลังค้นหาพิกัด GPS...';
    navigator.geolocation.getCurrentPosition(position => { if (!locationInput.isConnected) return; locationInput.value = position.coords.latitude.toFixed(6) + ', ' + position.coords.longitude.toFixed(6); status.textContent = 'ได้พิกัด GPS แล้ว'; showSuccess('ระบุพิกัด GPS สำเร็จ'); col1.focus(); }, () => { if (locationInput.isConnected) { status.textContent = 'ไม่สามารถระบุพิกัดได้ กรุณาตรวจสอบสิทธิ์ GPS'; showWarning(status.textContent); } }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  };
  form.onsubmit = async event => {
    event.preventDefault(); const location = locationInput.value.trim();
    if (!validGps(location)) { status.textContent = 'พิกัด GPS ไม่ถูกต้อง: ละติจูดต้องอยู่ระหว่าง -90 ถึง 90 และลองจิจูดระหว่าง -180 ถึง 180 เช่น 13.7563, 100.5018'; showWarning(status.textContent); locationInput.focus(); return; }
    if (!data1Ready) { status.textContent = 'ยังเชื่อมต่อ Data1 ไม่ได้ กรุณาตรวจสอบข้อความใต้รายการตำแหน่ง แล้วกดรีเฟรช'; showWarning(status.textContent); return; }
    save.disabled = true; status.textContent = 'กำลังบันทึก...';
    const editing = editId !== null;
    try { await data1Request(editing ? 'PUT' : 'POST', { location, colum1: col1.value.trim(), colum2: col2.value.trim() }, editing ? { id: editId } : {}); resetForm(); status.textContent = 'บันทึกข้อมูลเรียบร้อยแล้ว'; showSuccess(editing ? 'แก้ไขตำแหน่งสำเร็จ' : 'บันทึกตำแหน่งสำเร็จ'); await load(); }
    catch (error) { status.textContent = error instanceof TypeError ? 'เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตและ Worker' : (error.message || 'บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง'); showWarning(status.textContent); } finally { save.disabled = false; }
  };
  list.onclick = async event => {
    const edit = event.target.closest('[data-edit]'), del = event.target.closest('[data-delete]');
    const id = Number((edit || del)?.dataset[edit ? 'edit' : 'delete']);
    const row = rows.find(item => item.id === id); if (!row) return;
    if (edit) { editId = id; locationInput.value = row.location; col1.value = row.colum1 || ''; col2.value = row.colum2 || ''; document.querySelector('#form-title').textContent = 'แก้ไขตำแหน่ง'; save.textContent = 'บันทึกการแก้ไข'; cancel.hidden = false; status.textContent = ''; locationInput.focus(); return; }
    if (!confirm('ยืนยันการลบตำแหน่ง ' + row.location + ' หรือไม่?')) return;
    del.disabled = true; status.textContent = 'กำลังลบ...';
    try { await data1Request('DELETE', null, { id }); if (editId === id) resetForm(); status.textContent = 'ลบตำแหน่งเรียบร้อยแล้ว'; showSuccess('ลบตำแหน่งสำเร็จ'); await load(); }
    catch { status.textContent = 'ลบไม่สำเร็จ กรุณาลองอีกครั้ง'; showWarning(status.textContent); del.disabled = false; }
  };
  load();
}
// วาง URL ของ Google Apps Script Web App ที่เผยแพร่แล้วตรงนี้
const GOOGLE_TIME_URL = ''; 
const pages = {
  water: { title: 'มิเตอร์น้ำ', subtitle: 'WATER METER', unit: 'm³', tone: 'water-meter' },
  electric: { title: 'มิเตอร์ไฟฟ้า', subtitle: 'ELECTRICITY METER', unit: 'kWh', tone: 'electric-meter' }
};
let cameraStream;
let clockTimer;
function stopCamera() { if (cameraStream) cameraStream.getTracks().forEach(track => track.stop()); cameraStream = null; }
function records(key) { try { return JSON.parse(localStorage.getItem('dmeter-records-' + key) || '[]'); } catch { return []; } }
function escapeHtml(value) { const el = document.createElement('span'); el.textContent = value; return el.innerHTML; }
function googleTime() {
  return new Promise((resolve, reject) => {
    const callback = 'dmeterTime_' + Math.random().toString(36).slice(2);
    const script = document.createElement('script');
    const timer = setTimeout(() => finish(null), 10000);
    function finish(data) { clearTimeout(timer); delete window[callback]; script.remove(); data ? resolve(data) : reject(new Error('Google time unavailable')); }
    window[callback] = data => finish(data);
    script.onerror = () => finish(null);
    script.src = GOOGLE_TIME_URL + (GOOGLE_TIME_URL.includes('?') ? '&' : '?') + 'callback=' + callback;
    document.head.appendChild(script);
  });
}
async function onlineTime() {
  const output = document.querySelector('#online-time');
  let timeReceived = false;
  try {
    let timestamp;
    let start;
    if (GOOGLE_TIME_URL) {
      try { start = performance.now(); timestamp = Date.parse((await googleTime()).datetime); } catch { /* Try alternative sources. */ }
    }
    // Read the hosting server's Date header over the same origin, avoiding CORS.
    if (!Number.isFinite(timestamp) && /^https?:$/.test(location.protocol)) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      try {
        start = performance.now();
        const url = new URL('index.html', location.href);
        url.searchParams.set('timecheck', String(Math.random()));
        const response = await fetch(url, { cache: 'no-store', signal: controller.signal });
        const dateHeader = response.headers.get('Date');
        if (response.ok && dateHeader) timestamp = Date.parse(dateHeader);
      } catch { /* Try the public time services. */ }
      finally { clearTimeout(timeout); }
    }
    const sources = [      { url: 'https://timeapi.io/api/Time/current/zone?timeZone=Asia%2FBangkok', parse: data => Date.parse(data.dateTime + '+07:00') },
      { url: 'https://api.allorigins.win/raw?url=' + encodeURIComponent('https://timeapi.io/api/Time/current/zone?timeZone=Asia%2FBangkok'), parse: data => Date.parse(data.dateTime + '+07:00') },
      { url: 'https://worldtimeapi.org/api/timezone/Asia/Bangkok', parse: data => Date.parse(data.datetime) }
    ];
    for (const source of Number.isFinite(timestamp) ? [] : sources) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 6000);
        try {
          start = performance.now();
          const response = await fetch(source.url, { cache: 'no-store', signal: controller.signal });
          if (!response.ok) throw new Error('Time service unavailable');
          timestamp = source.parse(await response.json());
          if (Number.isFinite(timestamp)) break;
        } finally { clearTimeout(timeout); }
      } catch { /* Try the next online time source. */ }
    }
    if (!Number.isFinite(timestamp)) throw new Error('No online time source available');
    timeReceived = true;
    function tick() { if (!output.isConnected) return; output.textContent = new Intl.DateTimeFormat('th-TH-u-ca-buddhist', { timeZone: 'Asia/Bangkok', dateStyle: 'long', timeStyle: 'medium' }).format(new Date(timestamp + performance.now() - start)); }
    tick(); clockTimer = setInterval(tick, 1000);
  } catch { if (output.isConnected) output.textContent = timeReceived ? 'ได้รับเวลาแล้ว แต่แสดงผลไม่ได้' : (location.protocol === 'file:' ? 'กรุณาเปิดผ่านลิงก์ HTTPS เพื่อเชื่อมต่อเวลา' : 'ไม่สามารถรับเวลาจากเซิร์ฟเวอร์ได้ กรุณาลองใหม่'); }
}
let currentRole = null, roleToken = null, roleRequest = 0;
async function render() {
  const request = ++roleRequest;
  stopCamera(); clearInterval(clockTimer);
  document.querySelector('.home-account-actions').hidden = false;
  if (!sessionStorage.getItem(dmeterSessionKey) && !localStorage.getItem(dmeterSessionKey)) { renderLogin(); return; }
  const token = sessionStorage.getItem(dmeterSessionKey) || localStorage.getItem(dmeterSessionKey);
  const storage = sessionStorage.getItem(dmeterSessionKey) ? sessionStorage : localStorage;
  const storedRole = parseUserRole(storage.getItem(dmeterRoleKey));
  if (roleToken !== token && storedRole !== null) {
    currentRole = storedRole; roleToken = token;
  }
  if (roleToken !== token || currentRole === null) {
    try {
      const url = new URL(window.API_BASE_URL);
      url.searchParams.set('type', 'water'); url.searchParams.set('resource', 'session');
      const response = await fetch(url);
      if (!response.ok) throw new Error('ตรวจสอบสิทธิ์ไม่ได้ กรุณาเข้าสู่ระบบใหม่');
      const session = await response.json();
      if (request !== roleRequest) return;
      const role = parseUserRole(session.type);
      if (role === null) {
        sessionStorage.removeItem(dmeterSessionKey); localStorage.removeItem(dmeterSessionKey);
        sessionStorage.removeItem(dmeterRoleKey); localStorage.removeItem(dmeterRoleKey);
        currentRole = null; roleToken = null;
        renderLogin();
        showWarning('กรุณาเข้าสู่ระบบใหม่เพื่อโหลดประเภทผู้ใช้', 'Session เดิม');
        return;
      }
      currentRole = role; roleToken = token; storage.setItem(dmeterRoleKey, String(role));
    } catch (error) {
      if (request !== roleRequest) return;
      currentRole = null; roleToken = null;
      renderLogin(); showWarning(error.message || 'เชื่อมต่อฐานข้อมูลไม่ได้'); return;
    }
  }
  const requested = location.hash.slice(1);
  const historyOnly = requested === 'water-history' || requested === 'electric-history';
  const key = historyOnly ? requested.replace('-history', '') : requested, page = pages[key];
  document.body.classList.toggle('history-only', historyOnly && currentRole === 0);
  if ((key === 'users' && currentRole !== 2) || (key === 'locations' && currentRole === 0) || (page && currentRole === 0 && !historyOnly)) {
    location.hash = 'home'; return;
  }
  const isHome = !page && !['locations', 'users'].includes(key);
  document.body.classList.toggle('home-view', isHome);
  document.querySelector('.brand').hidden = !isHome;
  if (key === 'locations') { renderLocations(); return; }
  if (key === 'users') { renderUsers(); return; }
  if (!page) {
    loadHomeAccount();
    main.innerHTML = home;
    if (currentRole !== 2) main.querySelector('.admin-menu a[href="#users"]')?.remove();
    if (currentRole === 0) {
      main.querySelector('.admin-menu')?.remove();
      main.querySelector('.section-heading h2').textContent = 'เลือกประวัติมิเตอร์';
      for (const [meter, title] of [['water', 'ประวัติการใช้น้ำ'], ['electric', 'ประวัติการใช้ไฟฟ้า']]) {
        const card = main.querySelector('.card.' + meter);
        card.href = '#' + meter + '-history';
        card.querySelector('h3').textContent = title;
        card.querySelector('.card-copy p').remove();
        const action = document.createElement('span');
        action.className = 'history-card-action'; action.textContent = 'ดูประวัติ →';
        card.querySelector('.card-copy').appendChild(action);
      }
    }
    return;
  }
  main.innerHTML = `<section class="meter-page ${page.tone}"><a class="back-link" href="#home"><span>←</span> หน้าหลัก</a>${versionBadge()}<div class="meter-heading"><div><div class="overline">${page.subtitle}</div><h1>${page.title}</h1></div></div><div class="meter-shell"><div class="meter-face meter-workspace"><div class="meter-face-top"><span>D METER</span><span>${page.subtitle}</span></div><div class="online-clock"><span>วันที่และเวลาออนไลน์</span><strong id="online-time">กำลังเชื่อมต่อ...</strong></div><label class="field-label" for="location">ตำแหน่ง</label><div class="location-row"><input id="location" type="text" placeholder="กรอกตำแหน่งหรือสแกน QR" autocomplete="off"><button type="button" id="scan-qr" aria-label="เปิดกล้องสแกน QR">▦ <span>สแกน QR</span></button></div><div class="labels-row"><span>1</span><span>2</span></div><div class="reading-grid"><div class="photo-column"><div class="photo-preview"><img id="photo-preview" alt="รูปมิเตอร์ที่ถ่าย" hidden><span id="photo-placeholder">▧<small>รูปมิเตอร์</small></span></div><label class="photo-button" for="photo-input">📷 ถ่ายรูป</label><input id="photo-input" type="file" accept="image/*" capture="environment" hidden></div><div class="reading-column"><label class="field-label" for="reading">เลขมิเตอร์</label><div class="reading-edit"><input id="reading" type="number" min="0" step="any" inputmode="decimal" placeholder="0.00" readonly><button type="button" id="edit-reading" aria-label="แก้ไขเลขมิเตอร์">✎</button></div><span class="reading-unit">${page.unit}</span><p id="comparison">ผลเทียบจากรอบล่าสุด XX หน่วย</p></div></div><div class="bottom-fields"><label class="field-label" for="recorder">ชื่อผู้บันทึก</label><input id="recorder" type="text" placeholder="กรอกชื่อผู้บันทึก" autocomplete="name"><div class="meter-actions"><button type="button" id="history-button">ประวัติ</button><button type="button" id="save-button">บันทึก</button></div><p id="save-status" role="status"></p></div></div></div></section><dialog id="camera-dialog"><h2>สแกน QR</h2><p id="camera-status">หันกล้องไปยัง QR code</p><video id="camera-video" autoplay playsinline muted></video><button type="button" id="close-camera">ปิดกล้อง</button></dialog><dialog id="history-dialog"><h2>ประวัติมิเตอร์</h2><div id="history-list"></div><button type="button" id="close-history">ปิด</button></dialog>`;
  const reading = document.querySelector('#reading'), comparison = document.querySelector('#comparison'), status = document.querySelector('#save-status');
  const locationField = document.querySelector('#location');
  const labels = document.querySelectorAll('.labels-row span');
  const labelStatus = document.createElement('p');
  labelStatus.setAttribute('role', 'status');
  labelStatus.className = 'location-status';
  document.querySelector('.labels-row').after(labelStatus);
  let labelVersion = 0, labelTimer, selectedRecord = null, locationsPromise;
  let prior = [], searchVersion = 0, priorState = 'idle';
  const normalizeLocation = value => String(value ?? '').trim().normalize('NFC').toLocaleLowerCase();
  function clearLabels() { labels[0].textContent = '—'; labels[1].textContent = '—'; }
  function getLocations() {
    if (!locationsPromise) locationsPromise = (async () => {
      const rows = []; let before = null; const seen = new Set();
      do {
        const data = await data1Request('GET', null, before ? { before } : {});
        if (data.resource !== 'data1' || !Array.isArray(data.records)) throw new Error('Data1 unavailable');
        rows.push(...data.records); before = data.next;
        if (before && seen.has(before)) throw new Error('Invalid cursor');
        if (before) seen.add(before);
      } while (before);
      return rows;
    })().catch(error => { locationsPromise = null; throw error; });
    return locationsPromise;
  }
  function getAutomaticGps() {
    return new Promise(resolve => {
      if (!navigator.geolocation) { resolve(null); return; }
      navigator.geolocation.getCurrentPosition(
        p => resolve(p.coords.latitude.toFixed(6) + ', ' + p.coords.longitude.toFixed(6)),
        () => resolve(null),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    });
  }
  async function loadPrior() {
    const record = selectedRecord, version = ++searchVersion;
    prior = []; priorState = record ? 'loading' : 'idle'; compare();
    if (!record) return;
    try {
      const data = await api(key, 'GET', null, '', '', { data1_id: record.id });
      if (version !== searchVersion || !locationField.isConnected || selectedRecord !== record) return;
      prior = data.records || []; priorState = 'ready'; compare();
    } catch {
      if (version === searchVersion && locationField.isConnected) { priorState = 'error'; compare(); }
    }
  }
  async function loadLabels(showDialog = true) {
    const value = locationField.value.trim(), version = ++labelVersion;
    selectedRecord = null; clearLabels(); ++searchVersion; prior = []; priorState = 'idle'; compare();
    if (!value) { labelStatus.textContent = ''; return; }
    labelStatus.textContent = 'กำลังค้นหาตำแหน่ง...';
    try {
      const rows = await getLocations();
      if (version !== labelVersion || !locationField.isConnected || locationField.value.trim() !== value) return;
      const matches = rows.filter(row => normalizeLocation(row.colum2) === normalizeLocation(value));
      if (matches.length !== 1) {
        labelStatus.textContent = matches.length ? 'พบตำแหน่งซ้ำใน Data1 กรุณาตรวจสอบฐานข้อมูล' : 'ไม่พบตำแหน่งใน Data1';
        if (showDialog) showWarning(labelStatus.textContent, 'ไม่พบตำแหน่ง');
        return;
      }
      selectedRecord = matches[0];
      labels[0].textContent = selectedRecord.colum1 || '—';
      labels[1].textContent = selectedRecord.colum2 || '—';
      labelStatus.textContent = ''; loadPrior();
    } catch {
      if (version === labelVersion && locationField.isConnected) { labelStatus.textContent = 'ไม่สามารถโหลดข้อมูลตำแหน่งได้ กรุณาลองใหม่'; if (showDialog) showWarning(labelStatus.textContent); }
    }
  }
  clearLabels();
  locationField.addEventListener('input', () => {
    ++labelVersion; ++searchVersion; selectedRecord = null; clearTimeout(labelTimer); clearLabels();
    prior = []; priorState = 'idle'; compare(); labelStatus.textContent = '';
    labelTimer = setTimeout(() => loadLabels(false), 500);
  });
  locationField.addEventListener('change', () => { clearTimeout(labelTimer); loadLabels(); });
  function compare() {
    if (reading.value === '') { comparison.textContent = 'ผลเทียบจากรอบล่าสุด XX หน่วย'; return; }
    if (priorState === 'loading') { comparison.textContent = 'กำลังตรวจสอบค่ารอบก่อน...'; return; }
    if (priorState === 'error') { comparison.textContent = 'โหลดค่ารอบก่อนไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อ'; return; }
    if (locationField.value.trim() && priorState !== 'ready') { comparison.textContent = 'กรุณายืนยันพิกัดเพื่อตรวจสอบค่ารอบก่อน'; return; }
    const previous = prior.length && prior[0].local_day && prior[0].local_day === prior[0].server_day ? prior[1] : prior[0];
    const value = Number(reading.value) - (previous ? Number(previous.reading) : 0);
    comparison.textContent = `ผลเทียบจากรอบล่าสุด ${Number(value.toFixed(3))} หน่วย`;
  }
  reading.addEventListener('input', compare);
  main.insertAdjacentHTML('beforeend', `<dialog id="manual-reading-dialog"><form id="manual-reading-form"><h2>กรอกเลขมิเตอร์</h2><label class="field-label" for="manual-reading-value">เลขมิเตอร์ (${page.unit})</label><input id="manual-reading-value" type="text" inputmode="none" autocomplete="off" placeholder="0.00" required><div class="manual-keypad" aria-label="แป้นตัวเลข">${['1','2','3','4','5','6','7','8','9','.','0','delete'].map(key => `<button type="button" data-number-key="${key}" ${key === 'delete' ? 'aria-label="ลบตัวเลข"' : ''}>${key === 'delete' ? '⌫ ลบ' : key}</button>`).join('')}</div><p id="manual-reading-error" role="status"></p><div class="crop-actions"><button type="button" id="manual-reading-cancel" class="secondary">ยกเลิก</button><button type="submit">ตกลง</button></div></form></dialog>`);
  const manualDialog = document.querySelector('#manual-reading-dialog'), manualValue = document.querySelector('#manual-reading-value'), manualError = document.querySelector('#manual-reading-error');
  function openManualReading() {
    manualValue.value = reading.value; manualError.textContent = '';
    if (!manualDialog.open) manualDialog.showModal();
    manualValue.focus(); manualValue.select();
  }
  document.querySelector('#edit-reading').addEventListener('click', openManualReading);
  reading.addEventListener('click', openManualReading);
  manualDialog.querySelector('.manual-keypad').addEventListener('click', event => {
    const button = event.target.closest('[data-number-key]');
    if (!button) return;
    const key = button.dataset.numberKey, current = manualValue.value;
    let start = manualValue.selectionStart ?? current.length, end = manualValue.selectionEnd ?? start;
    if (key === 'delete') {
      if (start === end && start > 0) start--;
      manualValue.setRangeText('', start, end, 'end');
    } else {
      if (key === '.' && (current.slice(0, start) + current.slice(end)).includes('.')) return;
      manualValue.setRangeText(key === '.' && start === 0 ? '0.' : key, start, end, 'end');
    }
    manualError.textContent = '';
  });
  document.querySelector('#manual-reading-cancel').onclick = () => manualDialog.close();
  document.querySelector('#manual-reading-form').onsubmit = event => {
    event.preventDefault();
    const value = manualValue.value.trim().replace(',', '.');
    if (!/^\d+(?:\.\d+)?$/.test(value) || !Number.isFinite(Number(value))) {
      manualError.textContent = 'กรุณากรอกตัวเลขมิเตอร์ที่ถูกต้อง'; manualValue.focus(); return;
    }
    reading.value = value; reading.readOnly = true;
    reading.dispatchEvent(new Event('input', { bubbles: true }));
    manualDialog.close();
  };
  let photo = '', photoVersion = 0, readingVersion = 0;
  reading.addEventListener('input', () => { readingVersion++; });
  main.insertAdjacentHTML('beforeend', `<dialog id="meter-camera-dialog"><h2>ถ่ายรูปมิเตอร์</h2><p>จัดตัวเลขมิเตอร์ให้อยู่ในกรอบ แล้วกดถ่ายรูป</p><div class="meter-camera-view"><video id="meter-camera-video" autoplay playsinline muted></video><div class="meter-camera-guide" aria-hidden="true"></div></div><p id="meter-camera-status" role="status"></p><div class="crop-actions"><button type="button" id="meter-camera-close" class="secondary">ยกเลิก</button><button type="button" id="meter-camera-capture" disabled>📷 ถ่ายรูป</button></div><button type="button" id="meter-camera-fallback" class="secondary">ใช้กล้องของเครื่อง</button></dialog><dialog id="crop-dialog"><h2>เลือกตัวเลขมิเตอร์</h2><p>ลากกรอบครอบเฉพาะตัวเลขที่ต้องการอ่าน</p><canvas id="crop-canvas" aria-label="ภาพมิเตอร์สำหรับเลือกบริเวณตัวเลข"></canvas><p id="crop-status" role="status"></p><div class="crop-actions"><button type="button" id="crop-close" class="secondary">กรอกเอง</button><button type="button" id="crop-read" disabled>อ่านตัวเลข</button></div></dialog>`);
  const photoInput = document.querySelector('#photo-input'), oldPhotoButton = document.querySelector('.photo-button');
  const photoButton = document.createElement('button'); photoButton.type = 'button'; photoButton.className = 'photo-button'; photoButton.textContent = '📷 ถ่ายรูป'; oldPhotoButton.replaceWith(photoButton);
  const meterCameraDialog = document.querySelector('#meter-camera-dialog'), meterVideo = document.querySelector('#meter-camera-video'), meterCameraStatus = document.querySelector('#meter-camera-status'), captureButton = document.querySelector('#meter-camera-capture');
  let cameraRequest = 0;
  photoButton.onclick = async () => {
    const request = ++cameraRequest; meterCameraStatus.textContent = 'กำลังเปิดกล้อง...'; captureButton.disabled = true; meterCameraDialog.showModal();
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera unavailable');
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (request !== cameraRequest || !meterCameraDialog.isConnected || !meterCameraDialog.open) { stream.getTracks().forEach(track => track.stop()); return; }
      cameraStream = stream; meterVideo.srcObject = stream; await meterVideo.play();
      if (request !== cameraRequest || !meterCameraDialog.open) return;
      meterCameraStatus.textContent = ''; captureButton.disabled = false;
    } catch { if (request === cameraRequest && meterCameraDialog.open) { stopCamera(); meterVideo.srcObject = null; meterCameraStatus.textContent = 'เปิดกล้องไม่ได้ กรุณาตรวจสอบสิทธิ์กล้อง หรือเลือกใช้กล้องของเครื่อง'; } }
  };
  meterCameraDialog.addEventListener('close', () => { ++cameraRequest; stopCamera(); meterVideo.srcObject = null; });
  document.querySelector('#meter-camera-close').onclick = () => meterCameraDialog.close();
  document.querySelector('#meter-camera-fallback').onclick = () => { meterCameraDialog.close(); photoInput.click(); };
  captureButton.onclick = () => {
    if (!meterVideo.videoWidth || !meterVideo.videoHeight) { meterCameraStatus.textContent = 'กล้องยังไม่พร้อม กรุณาลองอีกครั้ง'; return; }
    try {
      const canvas = document.createElement('canvas'); canvas.width = meterVideo.videoWidth; canvas.height = meterVideo.videoHeight;
      canvas.getContext('2d').drawImage(meterVideo, 0, 0); const captured = canvas.toDataURL('image/jpeg', 0.92);
      meterCameraDialog.close(); processPhoto(captured);
    } catch { meterCameraStatus.textContent = 'ถ่ายรูปไม่สำเร็จ กรุณาลองอีกครั้ง'; }
  };
  const cropDialog = document.querySelector('#crop-dialog'), cropCanvas = document.querySelector('#crop-canvas'), cropStatus = document.querySelector('#crop-status'), cropRead = document.querySelector('#crop-read');
  const cropContext = cropCanvas.getContext('2d');
  let cropImage, selection = null, dragStart = null, ocrBusy = false;
  function drawCrop() {
    cropContext.drawImage(cropImage, 0, 0, cropCanvas.width, cropCanvas.height);
    if (selection) { cropContext.strokeStyle = '#00c9a2'; cropContext.lineWidth = Math.max(2, cropCanvas.width / 200); cropContext.strokeRect(selection.x, selection.y, selection.width, selection.height); }
  }
  function canvasPoint(event) { const rect = cropCanvas.getBoundingClientRect(); return { x: Math.max(0, Math.min(cropCanvas.width, (event.clientX - rect.left) * cropCanvas.width / rect.width)), y: Math.max(0, Math.min(cropCanvas.height, (event.clientY - rect.top) * cropCanvas.height / rect.height)) }; }
  cropCanvas.addEventListener('pointerdown', event => { if (ocrBusy) return; event.preventDefault(); dragStart = canvasPoint(event); selection = null; cropRead.disabled = true; cropCanvas.setPointerCapture(event.pointerId); drawCrop(); });
  cropCanvas.addEventListener('pointermove', event => { if (!dragStart) return; const p = canvasPoint(event); selection = { x: Math.min(p.x, dragStart.x), y: Math.min(p.y, dragStart.y), width: Math.abs(p.x - dragStart.x), height: Math.abs(p.y - dragStart.y) }; drawCrop(); });
  function finishSelection() { if (!dragStart) return; dragStart = null; cropRead.disabled = !selection || selection.width < 8 || selection.height < 8; cropStatus.textContent = cropRead.disabled ? 'กรุณาลากกรอบให้ครอบตัวเลข' : ''; }
  cropCanvas.addEventListener('pointerup', finishSelection);
  cropCanvas.addEventListener('pointercancel', () => { dragStart = null; selection = null; cropRead.disabled = true; drawCrop(); });
  document.querySelector('#crop-close').onclick = () => { cropDialog.close(); openManualReading(); };
  function processPhoto(dataUrl, version = ++photoVersion) {
      const image = new Image();
      image.onerror = () => { if (version === photoVersion && reading.isConnected) { status.textContent = 'ไม่รองรับรูปนี้ กรุณาลองถ่ายใหม่'; showWarning(status.textContent); } };
      image.onload = () => {
        if (version !== photoVersion || !reading.isConnected) return;
        photo = dataUrl; cropImage = image;
        const preview = document.querySelector('#photo-preview'); preview.src = photo; preview.hidden = false; document.querySelector('#photo-placeholder').hidden = true;
        const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight)); cropCanvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); cropCanvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        // Try the camera guide area automatically so the user does not need to
        // draw a crop box or press a separate OCR button after taking a photo.
        selection = { x: cropCanvas.width * 0.1, y: cropCanvas.height * 0.36, width: cropCanvas.width * 0.8, height: cropCanvas.height * 0.28 };
        cropRead.disabled = false; cropStatus.textContent = ''; drawCrop();
        status.textContent = 'กำลังอ่านเลขมิเตอร์จากรูป...';
        recognizeMeterReading(version);
      };
      image.src = dataUrl;
  }
  photoInput.addEventListener('change', event => {
    const file = event.target.files[0]; if (!file) return;
    const version = ++photoVersion, reader = new FileReader();
    reader.onerror = () => { if (version === photoVersion && reading.isConnected) { status.textContent = 'เปิดรูปไม่สำเร็จ กรุณาลองถ่ายใหม่'; showWarning(status.textContent); } };
    reader.onload = () => { if (version === photoVersion && reading.isConnected) processPhoto(reader.result, version); };
    reader.readAsDataURL(file); event.target.value = '';
  });
  async function recognizeMeterReading(version = photoVersion) {
    if (!selection || !cropImage || ocrBusy) return;
    const inputVersion = readingVersion, area = { ...selection };
    ocrBusy = true; cropRead.disabled = true; cropStatus.textContent = 'กำลังอ่านตัวเลข อาจใช้เวลาสักครู่...';
    let worker;
    try {
      if (!window.Tesseract) await new Promise((resolve, reject) => { const script = document.createElement('script'); script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js'; script.onload = resolve; script.onerror = () => reject(new Error('network')); document.head.appendChild(script); });
      const canvas = document.createElement('canvas'), factor = Math.min(4, Math.max(1, 1800 / area.width));
      canvas.width = Math.max(1, Math.round(area.width * factor)); canvas.height = Math.max(1, Math.round(area.height * factor));
      const ctx = canvas.getContext('2d'); ctx.filter = 'grayscale(1) contrast(1.4)';
      ctx.drawImage(cropImage, area.x * cropImage.naturalWidth / cropCanvas.width, area.y * cropImage.naturalHeight / cropCanvas.height, area.width * cropImage.naturalWidth / cropCanvas.width, area.height * cropImage.naturalHeight / cropCanvas.height, 0, 0, canvas.width, canvas.height);
      worker = await Tesseract.createWorker('eng');
      await worker.setParameters({ tessedit_char_whitelist: '0123456789.,', tessedit_pageseg_mode: '7' });
      const result = await worker.recognize(canvas);
      if (version !== photoVersion || !reading.isConnected) return;
      const matches = result.data.text.match(/\d+(?:[.,]\d+)?/g) || [];
      if (matches.length !== 1) {
        cropStatus.textContent = matches.length ? 'พบตัวเลขหลายชุด กรุณาปรับกรอบเฉพาะเลขมิเตอร์แล้วลองใหม่' : 'ไม่พบเลขมิเตอร์ กรุณาปรับกรอบหรือกรอกเอง';
        status.textContent = 'อ่านเลขอัตโนมัติไม่ชัด กรุณาตรวจกรอบและกดอ่านอีกครั้ง หรือกรอกเอง';
        showWarning(status.textContent, 'อ่านเลขไม่ชัด');
        if (!cropDialog.open) cropDialog.showModal();
        return;
      }
      if (readingVersion !== inputVersion) { cropStatus.textContent = 'มีการแก้ไขเลขมิเตอร์ระหว่างอ่าน กรุณาตรวจสอบค่าที่กรอก'; return; }
      reading.value = matches[0].replace(',', '.'); reading.readOnly = false; readingVersion++; compare();
      if (cropDialog.open) cropDialog.close(); status.textContent = 'อ่านเลขจากรูปแล้ว กรุณาตรวจสอบกับมิเตอร์ก่อนบันทึก'; showSuccess(status.textContent);
    } catch { if (version === photoVersion) { cropStatus.textContent = 'อ่านรูปไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่ หรือกรอกเอง'; status.textContent = 'อ่านเลขอัตโนมัติไม่สำเร็จ กรุณาลองอีกครั้งหรือกรอกเอง'; showWarning(status.textContent, 'อ่านเลขจากภาพไม่ได้'); if (!cropDialog.open) cropDialog.showModal(); } }
    finally { if (worker) await worker.terminate().catch(() => {}); ocrBusy = false; if (cropDialog.open) cropRead.disabled = !selection; }
  }
  cropRead.onclick = () => recognizeMeterReading();
  document.querySelector('#save-button').addEventListener('click', async () => {
    const record = selectedRecord, recorder = document.querySelector('#recorder').value.trim(), button = document.querySelector('#save-button');
    if (!record) { status.textContent = 'กรุณาเลือกตำแหน่งที่ตรงกับ Data1 ก่อนบันทึก'; showWarning(status.textContent); return; }
    if (reading.value === '' || !Number.isFinite(Number(reading.value)) || Number(reading.value) < 0 || !recorder) { status.textContent = 'กรุณากรอกตำแหน่ง เลขมิเตอร์ และชื่อผู้บันทึกให้ครบ'; showWarning(status.textContent); return; }
    const controls = [...document.querySelectorAll('.meter-workspace input, .meter-workspace button')];
    controls.forEach(control => { control.disabled = true; }); status.textContent = 'กำลังบันทึก...';
    try {
      const gps = await getAutomaticGps();
      if (!gps) throw new Error('กรุณาอนุญาต GPS แล้วเปิดหน้ามิเตอร์ใหม่เพื่อบันทึกพิกัดอัตโนมัติ');
      const result = await api(key, 'POST', { location: gps, data1_id: record.id, recorder, reading: Number(reading.value), photo: await shrinkPhoto(photo) });
      ++photoVersion; ++readingVersion; ++labelVersion; ++searchVersion; clearTimeout(labelTimer);
      photo = ''; cropImage = null; selection = null; photoInput.value = ''; document.querySelector('#photo-preview').removeAttribute('src'); document.querySelector('#photo-preview').hidden = true; document.querySelector('#photo-placeholder').hidden = false;
      locationField.value = ''; selectedRecord = null; document.querySelector('#recorder').value = ''; reading.value = ''; reading.readOnly = true; prior = []; priorState = 'idle'; clearLabels(); labelStatus.textContent = ''; compare();
      status.textContent = result.updated ? 'อัปเดตข้อมูลของวันนี้เรียบร้อยแล้ว พร้อมบันทึกรายการใหม่' : 'บันทึกสำเร็จ พร้อมบันทึกรายการใหม่';
      showSuccess(result.updated ? 'แก้ไขข้อมูลมิเตอร์สำเร็จ' : 'บันทึกข้อมูลมิเตอร์สำเร็จ');
    }
    catch (error) { status.textContent = error.message || 'บันทึกไม่สำเร็จ กรุณาลองใหม่'; showWarning(status.textContent, error.message?.includes('เกิน 30 เมตร') ? 'อยู่นอกระยะ' : 'บันทึกไม่สำเร็จ'); } finally { controls.forEach(control => { control.disabled = false; }); }
  });
  const historyDialog = document.querySelector('#history-dialog');
  document.querySelector('#history-image-dialog')?.remove();
  const imageDialog = document.createElement('dialog');
  imageDialog.id = 'history-image-dialog';
  imageDialog.innerHTML = '<button type="button" aria-label="ปิดรูป">✕ ปิด</button><img alt="รูปมิเตอร์ขนาดใหญ่">';
  document.body.appendChild(imageDialog);
  imageDialog.querySelector('button').onclick = () => imageDialog.close();
  imageDialog.addEventListener('click', event => { if (event.target === imageDialog) imageDialog.close(); });
  historyDialog.addEventListener('close', () => { if (imageDialog.open) imageDialog.close(); });
  historyDialog.innerHTML = `<div class="meter-page ${page.tone} history-page">${versionBadge()}<button type="button" class="back-link history-close">← กลับหน้ามิเตอร์</button><div class="meter-heading"><div><div class="overline">${page.subtitle}</div><h1>ประวัติ${page.title}</h1></div></div><div id="history-list" role="status"></div><div class="history-navigation"><button type="button" id="history-older">← ก่อนหน้า</button><span id="history-position"></span><button type="button" id="history-newer">ถัดไป →</button></div></div>`;
  const historyContent = historyDialog.querySelector('#history-list'), older = historyDialog.querySelector('#history-older'), newer = historyDialog.querySelector('#history-newer'), position = historyDialog.querySelector('#history-position');
  let historyRecords = [], historyIndex = 0, historyRequest = 0, historyBusy = false;
  function historyTime(value) {
    if (!value) return '—';
    const utc = String(value).includes('T') ? String(value) : String(value).replace(' ', 'T') + 'Z';
    const date = new Date(utc);
    return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat('th-TH-u-ca-buddhist', { timeZone: 'Asia/Bangkok', dateStyle: 'long', timeStyle: 'medium' }).format(date);
  }
  function showHistoryList() {
    const request = ++historyRequest; historyDialog.querySelector('.history-navigation').hidden = true;
    const entries = historyRecords.length ? historyRecords.map((item, index) => {
      return `<article class="history-list-item" data-history-card="${index}">
        <div class="history-list-top"><strong>${escapeHtml(item.reading)} ${page.unit}</strong>${currentRole === 0 ? '' : `<button type="button" class="delete-button" data-history-delete="${index}">ลบ</button>`}</div>
        <div class="history-list-body">
          <div class="photo-preview history-entry-photo"><img alt="รูปมิเตอร์ที่บันทึก" hidden><span>▧<small>กำลังโหลดรูป...</small></span></div>
          <div class="history-list-details">
            <span>วันที่ ${escapeHtml(historyTime(item.recorded_at))}</span>
            <span>โครงการ <b data-history-colum1>${escapeHtml(item.colum1 || '—')}</b></span>
            <span>ตำแหน่ง <b data-history-colum2>${escapeHtml(item.colum2 || '—')}</b></span>
            <span data-history-difference>กำลังโหลดผลเทียบ...</span>
            <span>ผู้บันทึก ${escapeHtml(item.recorder || '—')}</span>
          </div>
        </div>
      </article>`;
    }).join('') : '<p class="history-empty">ยังไม่มีประวัติการบันทึก</p>';
    historyContent.innerHTML = `<div class="history-records">${entries}</div>`;
    let nextIndex = 0, detailUnsupported = false;
    async function loadDetails() {
      while (nextIndex < historyRecords.length) {
        const index = nextIndex++, summary = historyRecords[index];
        try {
          const data = await api(key, 'GET', null, '', '', { id: summary.id });
          if (request !== historyRequest || !historyDialog.open || !historyContent.isConnected) return;
          const card = historyContent.querySelector(`[data-history-card="${index}"]`); if (!card) continue;
          if (!data.record || Number(data.record.id) !== Number(summary.id)) {
            detailUnsupported = true; nextIndex = historyRecords.length;
            historyContent.querySelectorAll('.history-entry-photo small').forEach(label => { label.textContent = 'ต้องอัปเดต Worker'; });
            historyContent.querySelectorAll('[data-history-difference]').forEach(label => { label.textContent = 'ต้องอัปเดต Worker'; });
            return;
          }
          if (detailUnsupported) return;
          const item = data.record, placeholder = card.querySelector('.history-entry-photo span');
          card.querySelector('[data-history-colum1]').textContent = item.colum1 || '—'; card.querySelector('[data-history-colum2]').textContent = item.colum2 || '—';
          if (typeof item.photo === 'string' && /^data:image\/(jpeg|png|webp);base64,/i.test(item.photo)) { const img = card.querySelector('img'); img.src = item.photo; img.hidden = false; placeholder.hidden = true; }
          else placeholder.querySelector('small').textContent = 'ไม่มีรูปมิเตอร์';
          card.querySelector('[data-history-difference]').textContent = Object.hasOwn(data, 'previous_reading') ? `ผลเทียบจากรอบล่าสุด ${Number((Number(item.reading) - Number(data.previous_reading ?? 0)).toFixed(3))} หน่วย` : 'ไม่มีข้อมูลผลเทียบ';
        } catch {
          if (request !== historyRequest || !historyDialog.open || !historyContent.isConnected) return;
          const card = historyContent.querySelector(`[data-history-card="${index}"]`);
          if (card) { card.querySelector('.history-entry-photo small').textContent = 'โหลดรูปไม่ได้'; card.querySelector('[data-history-difference]').textContent = 'โหลดผลเทียบไม่ได้'; }
        }
      }
    }
    for (let i = 0; i < Math.min(4, historyRecords.length); i++) loadDetails();
  }
  async function showHistoryRecord() {
    const summary = historyRecords[historyIndex]; if (!summary) return;
    const request = ++historyRequest;
    historyDialog.querySelector('.history-navigation').hidden = false;
    historyContent.textContent = 'กำลังโหลดรายละเอียด...'; older.disabled = true; newer.disabled = true; position.textContent = `${historyIndex + 1} / ${historyRecords.length}`;
    try {
      const data = await api(key, 'GET', null, '', '', { id: summary.id });
      if (request !== historyRequest || !historyContent.isConnected || !historyDialog.open) return;
      const item = data.record; if (!item || Number(item.id) !== Number(summary.id)) throw new Error('ไม่พบรายละเอียด กรุณาตรวจสอบ Worker');
      const difference = Object.hasOwn(data, 'previous_reading') ? Number((Number(item.reading) - Number(data.previous_reading ?? 0)).toFixed(3)) : '—';
      historyContent.innerHTML = `<button type="button" class="history-back" data-history-back>← กลับไปรายการ</button><div class="meter-shell"><div class="meter-face meter-workspace"><div class="meter-face-top"><span>D METER</span><span>${page.subtitle}</span></div><div class="online-clock"><span>วันที่และเวลาบันทึก</span><strong>${escapeHtml(historyTime(item.recorded_at))}</strong></div><label class="field-label" for="history-location">ตำแหน่ง</label><input id="history-location" type="text" readonly><div class="labels-row"><span>${escapeHtml(item.colum1 || '—')}</span><span>${escapeHtml(item.colum2 || '—')}</span></div><div class="reading-grid"><div class="photo-column"><div class="photo-preview"><img alt="รูปมิเตอร์ที่บันทึก" hidden><span>▧<small>ไม่มีรูปมิเตอร์</small></span></div></div><div class="reading-column"><label class="field-label" for="history-reading">เลขมิเตอร์</label><div class="reading-edit"><input id="history-reading" type="text" readonly></div><span class="reading-unit">${page.unit}</span><p>ผลเทียบจากรอบล่าสุด ${escapeHtml(difference)} หน่วย</p></div></div><div class="bottom-fields"><label class="field-label" for="history-recorder">ชื่อผู้บันทึก</label><input id="history-recorder" type="text" readonly><p class="history-readonly">ข้อมูลประวัติสำหรับดูเท่านั้น</p></div></div></div>`;
      historyContent.querySelector('#history-location').value = item.colum2 || '—'; historyContent.querySelector('#history-reading').value = item.reading; historyContent.querySelector('#history-recorder').value = item.recorder || '—';
      if (typeof item.photo === 'string' && /^data:image\/(jpeg|png|webp);base64,/i.test(item.photo)) { const img = historyContent.querySelector('img'); img.src = item.photo; img.hidden = false; historyContent.querySelector('.photo-preview span').hidden = true; }
    } catch (error) { if (request === historyRequest && historyContent.isConnected && historyDialog.open) historyContent.textContent = error.message || 'โหลดรายละเอียดไม่สำเร็จ'; }
    finally { if (request === historyRequest && historyDialog.open) { older.disabled = historyIndex >= historyRecords.length - 1; newer.disabled = historyIndex <= 0; } }
  }
  document.querySelector('#history-button').addEventListener('click', async () => {
    historyDialog.showModal(); historyContent.textContent = 'กำลังโหลดประวัติ...'; historyDialog.querySelector('.history-navigation').hidden = true; position.textContent = ''; older.disabled = true; newer.disabled = true;
    const request = ++historyRequest;
    try { const data = await api(key); if (request !== historyRequest || !historyDialog.open) return; historyRecords = data.records; historyIndex = 0; showHistoryList(); }
    catch (error) { if (request === historyRequest && historyDialog.open) historyContent.textContent = error.message || 'โหลดประวัติไม่สำเร็จ'; }
  });
  historyContent.addEventListener('click', async event => {
    const photoImage = event.target.closest('.photo-preview img:not([hidden])');
    if (photoImage && photoImage.src) { imageDialog.querySelector('img').src = photoImage.src; imageDialog.showModal(); return; }
    if (event.target.closest('[data-history-back]')) { showHistoryList(); return; }
    const del = event.target.closest('[data-history-delete]');
    if (del && currentRole !== 0) {
      const index = Number(del.dataset.historyDelete), item = historyRecords[index];
      if (!item || historyBusy || !confirm(`ยืนยันลบรายการเลขมิเตอร์ ${item.reading} วันที่ ${historyTime(item.recorded_at)} หรือไม่?`)) return;
      historyBusy = true; del.disabled = true; del.textContent = 'กำลังลบ...';
      try { await api(key, 'DELETE', null, '', 'history', { id: item.id }); if (!historyDialog.open || !historyContent.isConnected) return; historyRecords.splice(index, 1); showHistoryList(); showSuccess('ลบประวัติมิเตอร์สำเร็จ'); }
      catch (error) { if (historyDialog.open && historyContent.isConnected) { del.disabled = false; del.textContent = 'ลบ'; showWarning(error.message || 'ลบรายการไม่สำเร็จ'); } }
      finally { historyBusy = false; }
      return;
    }
    const item = event.target.closest('[data-history-index]'); if (!item) return;
    const index = Number(item.dataset.historyIndex); if (!Number.isInteger(index) || !historyRecords[index]) return;
    historyIndex = index; showHistoryRecord();
  });
  older.onclick = () => { if (historyIndex < historyRecords.length - 1) { historyIndex++; showHistoryRecord(); } };
  newer.onclick = () => { if (historyIndex > 0) { historyIndex--; showHistoryRecord(); } };
  historyDialog.querySelector('.history-close').onclick = () => historyDialog.close();
  historyDialog.addEventListener('close', () => { ++historyRequest; });
  const cameraDialog = document.querySelector('#camera-dialog'), video = document.querySelector('#camera-video'), cameraStatus = document.querySelector('#camera-status');
  cameraDialog.setAttribute('aria-labelledby', 'qr-scanner-title');
  cameraDialog.querySelector('h2').id = 'qr-scanner-title';
  const qrView = document.createElement('div'); qrView.className = 'qr-camera-view';
  video.before(qrView); qrView.append(video);
  const qrGuide = document.createElement('div'); qrGuide.className = 'qr-camera-guide'; qrGuide.setAttribute('aria-hidden', 'true'); qrView.append(qrGuide);
  document.querySelector('#scan-qr').addEventListener('click', async () => {
    cameraStatus.textContent = 'กำลังเปิดกล้อง...'; cameraDialog.showModal();
    let stream;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('camera');
      let detector = null;
      if ('BarcodeDetector' in window) {
        try { const formats = await BarcodeDetector.getSupportedFormats(); if (formats.includes('qr_code')) detector = new BarcodeDetector({ formats: ['qr_code'] }); } catch { /* Use the fallback decoder. */ }
      }
      if (!detector && !window.jsQR) await new Promise((resolve, reject) => {
        const script = document.createElement('script'); script.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';
        script.onload = resolve; script.onerror = reject; document.head.appendChild(script);
      });
      if (!cameraDialog.open || !cameraDialog.isConnected) return;
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (!cameraDialog.open || !cameraDialog.isConnected) { stream.getTracks().forEach(track => track.stop()); return; }
      cameraStream = stream; video.srcObject = stream; await video.play();
      const canvas = document.createElement('canvas'), context = canvas.getContext('2d', { willReadFrequently: true });
      cameraStatus.textContent = 'หันกล้องไปยัง QR ที่มีรหัสตำแหน่ง';
      async function scan() {
        if (cameraStream !== stream || !cameraDialog.open || !cameraDialog.isConnected) return;
        let raw = '';
        try {
          if (detector) { const codes = await detector.detect(video); raw = codes[0]?.rawValue || ''; }
          else if (video.readyState >= 2 && video.videoWidth && video.videoHeight) {
            const scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
            canvas.width = Math.round(video.videoWidth * scale); canvas.height = Math.round(video.videoHeight * scale);
            context.drawImage(video, 0, 0, canvas.width, canvas.height);
            const image = context.getImageData(0, 0, canvas.width, canvas.height);
            raw = window.jsQR(image.data, image.width, image.height)?.data || '';
          }
          if (cameraStream !== stream || !cameraDialog.open || !cameraDialog.isConnected) return;
          if (raw) {
            const value = locationFromQr(raw);
            if (value) { locationField.value = value; locationField.dispatchEvent(new Event('change')); cameraDialog.close(); return; }
            cameraStatus.textContent = 'QR นี้ไม่มีรหัสตำแหน่งที่ถูกต้อง';
          }
        } catch { cameraStatus.textContent = 'อ่าน QR ไม่สำเร็จ กรุณาลองจัดกล้องใหม่'; }
        requestAnimationFrame(scan);
      }
      scan();
    } catch {
      if (stream && cameraStream === stream) stopCamera();
      else if (stream) stream.getTracks().forEach(track => track.stop());
      if (cameraDialog.open) cameraStatus.textContent = 'เปิดกล้องหรือระบบสแกนไม่ได้ กรุณาตรวจสอบสิทธิ์กล้อง อินเทอร์เน็ต และเปิดผ่าน HTTPS';
    }
  });
  document.querySelector('#close-camera').onclick = () => cameraDialog.close(); cameraDialog.addEventListener('close', stopCamera);
  onlineTime();
  if (historyOnly && currentRole === 0) {
    historyDialog.querySelector('.history-close').textContent = '← หน้าหลัก';
    historyDialog.addEventListener('close', () => {
      if (location.hash === '#' + key + '-history') location.hash = 'home';
    }, { once: true });
    document.querySelector('#history-button').click();
  }
}
localStorage.removeItem('dmeter-api-token');
sessionStorage.removeItem('dmeter-api-token');
window.addEventListener('hashchange', render); render();













