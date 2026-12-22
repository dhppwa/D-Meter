const main = document.querySelector('main');
const home = main.innerHTML;
const pages = {
  water: { title: 'มิเตอร์น้ำ', subtitle: 'WATER METER', unit: 'm³', description: 'ปริมาณการใช้น้ำ', tone: 'water-meter', serial: 'WATER METER', digits: '00000', decimals: '000', hint: 'ลูกบาศก์เมตร' },
  electric: { title: 'มิเตอร์ไฟฟ้า', subtitle: 'ELECTRICITY METER', unit: 'kWh', description: 'ปริมาณการใช้ไฟฟ้า', tone: 'electric-meter', serial: 'ELECTRIC METER', digits: '00000', decimals: '0', hint: 'กิโลวัตต์-ชั่วโมง' }
};
function render() {
  const key = location.hash.slice(1);
  const page = pages[key];
  if (!page) { main.innerHTML = home; return; }
  main.innerHTML = `<section class="meter-page ${page.tone}"><a class="back-link" href="#home"><span>←</span> หน้าหลัก</a><div class="meter-heading"><div><div class="overline">${page.subtitle}</div><h1>${page.title}</h1><p>บันทึกค่าจากหน้าปัดมิเตอร์ของคุณ</p></div><span class="meter-heading-icon">${key === 'water' ? '💧' : 'ϟ'}</span></div><div class="meter-shell"><div class="meter-face"><div class="meter-face-top"><span>D METER</span><span>${page.serial}</span></div><div class="meter-caption">${page.description}</div><div class="number-window" aria-label="ค่ามิเตอร์"><span id="whole">${page.digits}</span><span class="decimal-separator">.</span><span id="decimal">${page.decimals}</span></div><div class="unit-line"><span>ตัวเลขแสดงค่ามิเตอร์</span><strong>${page.unit}</strong></div><div class="meter-detail"><span class="detail-dial">${key === 'water' ? '✳' : 'ϟ'}</span><span>${key === 'water' ? 'WATER FLOW METER' : 'ACTIVE ENERGY'}</span><span>DM · 001</span></div></div></div><div class="entry-card"><div class="entry-heading"><div><h2>บันทึกค่ามิเตอร์</h2><p>กรอกตัวเลขที่อ่านได้จากมิเตอร์จริง</p></div><span>${page.unit}</span></div><label for="reading">เลขมิเตอร์ปัจจุบัน</label><div class="input-wrap"><input id="reading" inputmode="decimal" type="number" min="0" step="any" placeholder="0.00"><span>${page.unit}</span></div><button class="save-reading" type="button">บันทึกค่ามิเตอร์</button><p class="save-status" role="status"></p></div><div class="recent"><span>ค่าที่บันทึกล่าสุด</span><strong id="last-reading">ยังไม่มีข้อมูล</strong></div></section>`;
  const input = document.querySelector('#reading');
  const last = document.querySelector('#last-reading');
  const status = document.querySelector('.save-status');
  const stored = localStorage.getItem('dmeter-' + key);
  function display(value) {
    const parts = value.split('.');
    document.querySelector('#whole').textContent = parts[0].padStart(5, '0');
    document.querySelector('#decimal').textContent = (parts[1] || '').padEnd(key === 'water' ? 3 : 1, '0').slice(0, key === 'water' ? 3 : 1);
  }
  if (stored !== null) { last.textContent = `${stored} ${page.unit}`; display(stored); }
  document.querySelector('.save-reading').addEventListener('click', () => {
    if (input.value === '' || !Number.isFinite(Number(input.value)) || Number(input.value) < 0) { status.textContent = 'กรุณากรอกค่ามิเตอร์ที่ถูกต้อง'; return; }
    const value = String(Number(input.value));
    localStorage.setItem('dmeter-' + key, value);
    display(value); last.textContent = `${value} ${page.unit}`; status.textContent = 'บันทึกเรียบร้อยแล้ว';
  });
}
window.addEventListener('hashchange', render);
render();
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
