const dmeterRoleKey = 'dmeter-user-role';
function parseUserRole(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const text = String(value).trim();
  return /^[012]$/.test(text) ? Number(text) : null;
}
const dmeterSessionKey = 'dmeter-session';
const nativeFetch = window.fetch.bind(window);
window.fetch = (input, options = {}) => {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, location.href);
  const apiUrl = new URL(window.API_BASE_URL);
  if (url.origin === apiUrl.origin && url.pathname === apiUrl.pathname && url.searchParams.get('resource') !== 'auth') {
    const token = sessionStorage.getItem(dmeterSessionKey) || localStorage.getItem(dmeterSessionKey);
    const headers = new Headers(options.headers || (input instanceof Request ? input.headers : undefined));
    if (token) headers.set('Authorization', 'Bearer ' + token);
    return nativeFetch(input, { ...options, headers }).then(response => {
      if (response.status === 401 && token) { sessionStorage.removeItem(dmeterSessionKey); localStorage.removeItem(dmeterSessionKey); renderLogin(); }
      return response;
    });
  }
  return nativeFetch(input, options);
};
function renderLogin() {
  document.querySelector('.home-account-actions').hidden = true;
  document.body.classList.remove('home-view'); document.querySelector('.brand').hidden = true;
  main.innerHTML = `<dialog id="auth-dialog" class="auth-dialog auth-dialog-login" aria-labelledby="auth-title"><div class="auth-dialog-heading"><span class="auth-dialog-icon" aria-hidden="true">D</span><div><span class="auth-dialog-eyebrow">D METER</span><h1 id="auth-title">เข้าสู่ระบบ</h1></div></div><div class="settings-panel"><form id="login-form"><label class="field-label" for="login-username">Username</label><input id="login-username" autocomplete="username" required><label class="field-label" for="login-password">รหัสผ่าน</label><div class="password-row"><input id="login-password" type="password" autocomplete="current-password" required><button type="button" data-toggle="login-password">แสดง</button></div><label class="auth-remember"><input id="login-remember" type="checkbox"> จำการเข้าสู่ระบบ</label><div class="settings-actions"><button>เข้าสู่ระบบ</button></div></form><form id="change-form" hidden><p>กรุณาตั้งรหัสผ่านใหม่ก่อนเข้าใช้งาน</p><label class="field-label" for="new-password">รหัสผ่านใหม่</label><div class="password-row"><input id="new-password" type="password" minlength="4" maxlength="1024" autocomplete="new-password" required><button type="button" data-toggle="new-password">แสดง</button></div><label class="field-label" for="confirm-password">ยืนยันรหัสผ่านใหม่</label><div class="password-row"><input id="confirm-password" type="password" minlength="4" maxlength="1024" autocomplete="new-password" required><button type="button" data-toggle="confirm-password">แสดง</button></div><div class="settings-actions"><button>เปลี่ยนรหัสผ่าน</button></div></form></div></dialog>`;
  const find = selector => main.querySelector(selector), login = find('#login-form'), change = find('#change-form');
  const dialog = find('#auth-dialog');
  dialog.addEventListener('cancel', event => event.preventDefault());
  dialog.showModal();
  function showAuthStep(isChange) {
    login.hidden = isChange; change.hidden = !isChange;
    dialog.classList.toggle('auth-dialog-login', !isChange);
    dialog.classList.toggle('auth-dialog-change', isChange);
    find('#auth-title').textContent = isChange ? 'ตั้งรหัสผ่านใหม่' : 'เข้าสู่ระบบ';
  }
  main.querySelectorAll('[data-toggle]').forEach(button => button.onclick = () => { const input = find('#' + button.dataset.toggle); input.type = input.type === 'password' ? 'text' : 'password'; button.textContent = input.type === 'password' ? 'แสดง' : 'ซ่อน'; });
  async function auth(action, data) {
    const url = new URL(window.API_BASE_URL); url.searchParams.set('type', 'water'); url.searchParams.set('resource', 'auth'); url.searchParams.set('action', action);
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    if (!response.ok) throw new Error(response.status === 401 ? 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' : 'ดำเนินการไม่สำเร็จ กรุณาลองอีกครั้ง');
    return response.json();
  }
  login.onsubmit = async event => {
    event.preventDefault(); const username = find('#login-username').value.trim(), password = find('#login-password').value;
    const button = login.querySelector('button[type="submit"], button:not([type])'); button.disabled = true;
    try {
      const result = await auth('login', { username, password });
      if (result.mustChangePassword) { showAuthStep(true); find('#new-password').focus(); return; }
      if (!result.token) throw new Error('Worker ยังไม่รองรับการเข้าสู่ระบบ');
      sessionStorage.removeItem(dmeterSessionKey); localStorage.removeItem(dmeterSessionKey);
      const role = parseUserRole(result.type);
      if (role === null) throw new Error('Worker ไม่ได้ส่งประเภทผู้ใช้ที่ถูกต้อง');
      const storage = find('#login-remember').checked ? localStorage : sessionStorage;
      sessionStorage.removeItem(dmeterRoleKey); localStorage.removeItem(dmeterRoleKey);
      storage.setItem(dmeterRoleKey, String(role));
      storage.setItem(dmeterSessionKey, result.token);
      location.hash = 'home'; render(); checkApiStatus();
    } catch (error) { showWarning(error.message || 'เชื่อมต่อไม่ได้'); } finally { button.disabled = false; }
  };
  change.onsubmit = async event => {
    event.preventDefault(); const newPassword = find('#new-password').value;
    if (newPassword !== find('#confirm-password').value || newPassword === '1234') { showWarning('รหัสผ่านต้องตรงกันและแตกต่างจาก 1234'); return; }
    const button = change.querySelector('button:not([type])'); button.disabled = true;
    try { await auth('change-password', { username: find('#login-username').value.trim(), password: find('#login-password').value, newPassword }); find('#login-password').value = ''; change.reset(); showAuthStep(false); showSuccess('เปลี่ยนรหัสผ่านสำเร็จ กรุณาเข้าสู่ระบบอีกครั้ง'); }
    catch (error) { showWarning(error.message || 'เปลี่ยนรหัสผ่านไม่สำเร็จ'); } finally { button.disabled = false; }
  };
}
