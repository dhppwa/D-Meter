(() => {
  if (!('serviceWorker' in navigator)) return;
  const successKey = 'dmeter-update-completed';
  const hadController = Boolean(navigator.serviceWorker.controller);
  let registration, dialog, pending = false, applying = false, changed = false, failureTimer;

  function reloadUpdatedApp() {
    try { sessionStorage.setItem(successKey, '1'); } catch {}
    window.location.reload();
  }

  function showUpdate() {
    if (!pending || applying || document.hidden || dialog) return;
    dialog = document.createElement('dialog');
    dialog.id = 'pwa-update-dialog';
    dialog.setAttribute('aria-labelledby', 'pwa-update-title');
    dialog.innerHTML = '<h2 id="pwa-update-title">มีอัปเดตเวอร์ชันใหม่</h2><p role="status">กดอัปเดตเพื่อโหลด D Meter รุ่นล่าสุด</p><div class="crop-actions"><button type="button" data-cancel class="secondary">ยกเลิก</button><button type="button" data-apply>อัปเดต</button></div>';
    document.body.appendChild(dialog);
    const cancel = dialog.querySelector('[data-cancel]'), apply = dialog.querySelector('[data-apply]');
    const message = dialog.querySelector('p');
    function dismiss() { dialog.close(); dialog.remove(); dialog = null; }
    cancel.onclick = dismiss;
    dialog.addEventListener('cancel', event => { event.preventDefault(); if (!applying) dismiss(); });
    apply.onclick = () => {
      if (changed && !registration?.waiting) { reloadUpdatedApp(); return; }
      if (!registration?.waiting) { message.textContent = 'ยังไม่พร้อมอัปเดต กรุณาลองใหม่'; return; }
      applying = true; cancel.disabled = true; apply.disabled = true;
      message.textContent = 'กำลังอัปเดต กรุณารอสักครู่';
      failureTimer = setTimeout(() => {
        applying = false; cancel.disabled = false; apply.disabled = false;
        message.textContent = 'อัปเดตไม่สำเร็จ กรุณาลองอีกครั้ง';
      }, 20000);
      registration.waiting.postMessage({ type: 'SKIP_WAITING' });
    };
    dialog.showModal();
  }

  function markPending() { pending = true; showUpdate(); }
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (applying) { clearTimeout(failureTimer); reloadUpdatedApp(); }
    else if (hadController || pending) { changed = true; markPending(); }
  });
  async function checkForUpdate() {
    if (!registration || !navigator.onLine) return;
    try { await registration.update(); } catch {}
    if (registration.waiting && navigator.serviceWorker.controller) markPending();
  }
  try {
    if (sessionStorage.getItem(successKey) === '1') {
      sessionStorage.removeItem(successKey);
      if (typeof showSuccess === 'function') showSuccess('อัปเดตเป็นเวอร์ชันใหม่เรียบร้อยแล้ว');
    }
  } catch {}
  navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).then(reg => {
    registration = reg;
    if (reg.waiting && navigator.serviceWorker.controller) markPending();
    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      worker?.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) markPending();
      });
    });
    checkForUpdate();
  }).catch(() => {});
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkForUpdate(); showUpdate(); } });
  window.addEventListener('online', checkForUpdate);
  setInterval(() => { if (!document.hidden) checkForUpdate(); }, 5 * 60 * 1000);
})();
