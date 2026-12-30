function confirmUserAction(message) {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'user-confirm-dialog';
    dialog.innerHTML = '<h2>ยืนยันรายการ</h2><p></p><div class="settings-actions"><button type="button" class="secondary">ยกเลิก</button><button type="button">ยืนยัน</button></div>';
    dialog.querySelector('p').textContent = message;
    let confirmed = false;
    const buttons = dialog.querySelectorAll('button');
    buttons[0].onclick = () => dialog.close();
    buttons[1].onclick = () => { confirmed = true; dialog.close(); };
    dialog.onclose = () => { dialog.remove(); resolve(confirmed); };
    document.body.appendChild(dialog); dialog.showModal();
  });
}
function renderUsers() {
  main.innerHTML = `<section class="meter-page location-settings">
    <a class="back-link" href="#home"><span>←</span> หน้าหลัก</a>${versionBadge()}
    <div class="meter-heading"><div><div class="overline">USER MANAGEMENT</div><h1>จัดการผู้ใช้งาน</h1></div></div>
    <div class="settings-panel">
      <form id="user-form"><h2 id="user-title">เพิ่มผู้ใช้งาน</h2>
      <label class="field-label" for="u-username">Username</label><input id="u-username" required maxlength="100" autocomplete="off">
      <p id="user-default-password">รหัสผ่านเริ่มต้นของผู้ใช้ใหม่คือ 1234</p>
      <div id="user-password-fields" hidden><label class="field-label" for="u-password">รหัสผ่านใหม่</label><div class="password-row"><input id="u-password" type="password" autocomplete="new-password" maxlength="1024"><button type="button" data-toggle="u-password">แสดง</button></div>
      <label class="field-label" for="u-password-confirm">ยืนยันรหัสผ่าน</label><div class="password-row"><input id="u-password-confirm" type="password" autocomplete="new-password" maxlength="1024"><button type="button" data-toggle="u-password-confirm">แสดง</button></div></div>
      <label class="field-label" for="u-type">ประเภทผู้ใช้</label><select id="u-type" required><option value="0">ผู้ใช้งานทั่วไป</option><option value="1">พนักงาน</option><option value="2">ผู้ดูแลระบบ</option></select>
      <label class="field-label" for="u-firstname">Firstname</label><input id="u-firstname" maxlength="200">
      <label class="field-label" for="u-name">Name</label><input id="u-name" maxlength="200">
      <label class="field-label" for="u-lastname">Lastname</label><input id="u-lastname" maxlength="200">
      <label class="field-label" for="u-colum1">โครงการ</label><input id="u-colum1" maxlength="200">
      <label class="field-label" for="u-colum2">บ้านเลขที่</label><input id="u-colum2" maxlength="200">
      <div class="settings-actions"><button id="user-save">บันทึกผู้ใช้งาน</button><button type="button" class="secondary" id="user-cancel" hidden>ยกเลิก</button></div></form>
    </div><div class="settings-list-header" id="user-list-header"><h2>รายการผู้ใช้งาน</h2><button type="button" class="secondary" id="user-refresh">↻ รีเฟรช</button></div>
    <div id="user-list">กำลังโหลดข้อมูล...</div></section>`;
  const find = selector => main.querySelector(selector);
  const form = find('#user-form'), list = find('#user-list');
  const fields = ['username', 'password', 'type', 'firstname', 'name', 'lastname', 'colum1', 'colum2'];
  const input = key => find('#u-' + key);
  let editing = null, rows = [];
  async function request(method, data, action) {
    const url = new URL(window.API_BASE_URL);
    url.searchParams.set('type', 'water'); url.searchParams.set('resource', 'users');
    if (action) url.searchParams.set('action', action);
    const response = await fetch(url, { method, headers: data ? { 'Content-Type': 'application/json' } : {}, ...(data ? { body: JSON.stringify(data) } : {}) });
    if (response.status === 401) throw new Error('Worker ยังต้องอัปเดตเพื่อรองรับการจัดการผู้ใช้');
    if (response.status === 409) throw new Error('Username นี้มีอยู่แล้ว');
    if (!response.ok) throw new Error('ดำเนินการไม่สำเร็จ (' + response.status + ')');
    return response.json();
  }
  function reset() {
    editing = null; form.reset(); input('username').readOnly = false; input('password').required = false; input('password-confirm').required = false; find('#user-password-fields').hidden = true; find('#user-default-password').hidden = false;
    find('#user-title').textContent = 'เพิ่มผู้ใช้งาน'; find('#user-cancel').hidden = true;
  }
  async function load() {
    const data = await request('GET');
    if (data.resource !== 'users' || !Array.isArray(data.records)) throw new Error('Worker ยังไม่รองรับการจัดการผู้ใช้งาน');
    rows = data.records;
    const typeNames = { 0: 'ผู้ใช้งานทั่วไป', 1: 'พนักงาน', 2: 'ผู้ดูแลระบบ' };
    list.innerHTML = rows.length ? rows.map((row, index) => `<article class="location-item"><div><strong>${escapeHtml(row.Username)}</strong><span>${escapeHtml([row.Firstname, row.Name, row.Lastname].filter(Boolean).join(' '))}</span><small>${escapeHtml(typeNames[row.Type] ?? ('ประเภท ' + row.Type))} · ${escapeHtml(row.colum1 || '—')} · ${escapeHtml(row.colum2 || '—')}</small></div><div class="location-item-actions user-actions"><button type="button" class="secondary" data-edit="${index}">แก้ไข</button><button type="button" class="secondary" data-reset="${index}">รีเซ็ตรหัสผ่าน</button><button type="button" class="delete-button" data-delete="${index}">ลบ</button></div></article>`).join('') : '<p class="empty-list">ยังไม่มีผู้ใช้งาน</p>';
  }
  reset();
  load().catch(error => { if (list.isConnected) { list.textContent = error.message || 'เชื่อมต่อไม่ได้'; showWarning(list.textContent); } });
  find('#user-cancel').onclick = reset;
  form.querySelectorAll('[data-toggle]').forEach(button => button.onclick = () => { const field = find('#' + button.dataset.toggle); field.type = field.type === 'password' ? 'text' : 'password'; button.textContent = field.type === 'password' ? 'แสดง' : 'ซ่อน'; });
  find('#user-refresh').onclick = () => load().catch(error => showWarning(error.message));
  const focusOrder = ['username', 'password', 'password-confirm', 'type', 'firstname', 'name', 'lastname', 'colum1', 'colum2'];
  form.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
    const index = focusOrder.findIndex(key => input(key) === event.target);
    if (index < 0) return;
    event.preventDefault();
    const next = focusOrder.slice(index + 1).map(input).find(field => !field.disabled && !field.readOnly && field.getClientRects().length);
    (next || find('#user-save')).focus();
  });
  form.onsubmit = async event => {
    event.preventDefault();
    if (input('password').value !== input('password-confirm').value) { showWarning('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน'); input('password-confirm').focus(); return; }
    const data = Object.fromEntries(fields.map(key => [key, input(key).value]));
    if (editing === null) data.password = '1234';
    data.username = data.username.trim(); data.type = Number(data.type);
    if (data.type === 0 && (!data.colum1.trim() || !data.colum2.trim())) {
      showWarning('กรุณากรอกโครงการและบ้านเลขที่สำหรับผู้ใช้งานทั่วไป');
      return;
    }
    const button = find('#user-save'); button.disabled = true;
    try { await request(editing === null ? 'POST' : 'PUT', data); reset(); showSuccess('บันทึกผู้ใช้งานสำเร็จ'); await load(); }
    catch (error) { showWarning(error.message || 'บันทึกไม่สำเร็จ'); }
    finally { button.disabled = false; }
  };
  list.onclick = async event => {
    const edit = event.target.closest('[data-edit]'), del = event.target.closest('[data-delete]'), resetButton = event.target.closest('[data-reset]');
    if (resetButton) {
      const row = rows[Number(resetButton.dataset.reset)]; if (!row) return;
      if (!await confirmUserAction('รีเซ็ตรหัสผ่านของ ' + row.Username + ' เป็น 1234 หรือไม่?')) return;
      resetButton.disabled = true;
      try { await request('POST', { username: row.Username }, 'reset-password'); showSuccess('รีเซ็ตรหัสผ่านเป็น 1234 สำเร็จ'); }
      catch (error) { showWarning(error.message); }
      finally { resetButton.disabled = false; }
      return;
    }
    const row = rows[Number((edit || del)?.dataset[edit ? 'edit' : 'delete'])]; if (!row) return;
    if (edit) {
      editing = row.Username; input('username').value = row.Username; input('username').readOnly = true;
      for (const key of ['type', 'firstname', 'name', 'lastname', 'colum1', 'colum2']) input(key).value = row[key === 'type' ? 'Type' : key === 'firstname' ? 'Firstname' : key === 'name' ? 'Name' : key === 'lastname' ? 'Lastname' : key] ?? '';
      input('password').value = ''; input('password').required = false; input('password-confirm').value = ''; input('password-confirm').required = false;
      find('#user-password-fields').hidden = false; find('#user-default-password').hidden = true;
      find('#user-title').textContent = 'แก้ไขผู้ใช้งาน'; find('#user-cancel').hidden = false; input('password').focus(); return;
    }
    if (!await confirmUserAction('ยืนยันลบผู้ใช้งาน ' + row.Username + ' หรือไม่?')) return;
    del.disabled = true;
    try { await request('DELETE', { username: row.Username }); if (editing === row.Username) reset(); showSuccess('ลบผู้ใช้งานสำเร็จ'); await load(); }
    catch (error) { del.disabled = false; showWarning(error.message); }
  };
}
