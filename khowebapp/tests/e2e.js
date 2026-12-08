// Simulated Google Sheet + Apps Script services, running the real Code.gs
const fs = require('fs');
const OUT=require('path').join(__dirname,'out')+'/';require('fs').mkdirSync(OUT,{recursive:true});

const { chromium } = require('playwright');
const crypto = require('crypto');

function makeSheet(name) {
  const data = [];
  const ensure = (r, c) => { while (data.length < r) data.push([]); const row = data[r - 1]; while (row.length < c) row.push(''); };
  const sh = {
    name, data,
    getLastRow: () => { for (let i = data.length; i > 0; i--) if (data[i - 1].some(v => v !== '')) return i; return 0; },
    getLastColumn: () => data.reduce((m, r) => { let l = 0; r.forEach((v, i) => { if (v !== '') l = i + 1; }); return Math.max(m, l); }, 0),
    getMaxRows: () => 1000,
    setFrozenRows() {}, autoResizeColumns() {},
    appendRow(vals) { const r = sh.getLastRow() + 1; ensure(r, vals.length); vals.forEach((v, i) => (data[r - 1][i] = String(v))); },
    deleteRow(r) { data.splice(r - 1, 1); },
    getRange(r, c, nr = 1, nc = 1) {
      const rng = {
        setValues(v) { v.forEach((row, i) => row.forEach((x, j) => { ensure(r + i, c + j); data[r + i - 1][c + j - 1] = String(x); })); return rng; },
        setValue(x) { ensure(r, c); data[r - 1][c - 1] = String(x); return rng; },
        getDisplayValues() { const out = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push((data[r + i - 1] || [])[c + j - 1] || ''); out.push(row); } return out; },
        getDisplayValue() { return (data[r - 1] || [])[c - 1] || ''; },
        setFontWeight() { return rng; }, setNumberFormat() { return rng; }
      };
      return rng;
    }
  };
  return sh;
}
const sheets = {};
const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = makeSheet(n)), getUrl: () => 'https://docs.google.com/spreadsheets/d/TEST' };
const cache = new Map();
global.SpreadsheetApp = { getActiveSpreadsheet: () => ss };
global.CacheService = { getScriptCache: () => ({ get: k => (cache.has(k) ? cache.get(k) : null), put: (k, v) => cache.set(k, v), remove: k => cache.delete(k) }) };
global.LockService = { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) };
global.Utilities = { getUuid: () => crypto.randomUUID() };
global.Logger = { log: m => console.log('  [Logger]', m) };

const code = fs.readFileSync(process.argv[2], 'utf8');
const G = new Function(code + '; return {readConfig_, saveConfig, payload_, getApps, login, logout, saveApp, deleteApp, kiemTra, taoDuLieuMau, readStaff_, saveRecord_};')();

(async () => {
  G.kiemTra();
  G.taoDuLieuMau();
  // add a domain expiring soon + a logo
  const soon = new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10);
  G.saveRecord_({ name: 'Cổng thông tin nhân sự', url: 'https://hr.example.com', repo: 'https://docs.google.com/spreadsheets/d/HR', status: 'pause', host: 'Google Apps Script', stack: ['Apps Script'], desc: 'Tra cứu ngày phép, bảng lương.', domainExpiry: soon, notes: 'mật' });
  const adminPass = G.readStaff_()[0].password;
  sheets.NHAN_VIEN.appendRow(['lan', 'nv123', 'Nguyễn Thị Lan', 'nhan_vien', 'hoat_dong']);
  console.log('admin password generated:', adminPass.length, 'chars');

  // Security check: public payload never carries Datas or notes
  const pub = G.payload_(null);
  console.log('public payload leaks datas?', pub.apps.some(a => a.repo || a.notes), '| hasDatas flags:', pub.apps.filter(a => a.hasDatas).length, '| sheetUrl:', JSON.stringify(pub.sheetUrl));
  try { G.saveApp('', { name: 'x' }); console.log('!! anonymous save allowed'); } catch (e) { console.log('anonymous save refused:', e.message); }

  const html = fs.readFileSync(process.argv[3], 'utf8').replace('<?!= bootJson ?>', JSON.stringify(pub).replace(/</g, '\\u003c'));
  fs.writeFileSync(OUT+'page.html', html);

  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts|google\.com\/s2|example/, r => r.abort());
  await p.exposeFunction('__gas', (fn, args) => { try { return { ok: JSON.parse(JSON.stringify(G[fn](...args))) }; } catch (e) { return { err: e.message }; } });
  await p.addInitScript(() => {
    const mk = (s, f) => new Proxy({}, { get: (_, k) => k === 'withSuccessHandler' ? fn => mk(fn, f) : k === 'withFailureHandler' ? fn => mk(s, fn) : (...a) => { window.__gas(k, a).then(r => r.err ? f && f(new Error(r.err)) : s && s(r.ok)); } });
    window.google = { script: { run: mk(null, null) } };
  });
  await p.goto('file://'+OUT+'page.html'); await p.waitForTimeout(400);
  console.log('ANON  locked Datas buttons:', await p.locator('.btn.locked').count(), '| Datas links:', await p.locator('a.btn.datas').count(), '| add visible:', await p.isVisible('#addBtn'), '| edit buttons:', await p.locator('[data-edit]').count());
  await p.screenshot({ path: OUT+'1-anon.png', fullPage: true });

  // ---- search tests ----
  await p.keyboard.press('/');
  console.log('slash focuses search:', await p.evaluate(()=>document.activeElement.id));
  await p.keyboard.type('so chi tieu'); await p.waitForTimeout(150);
  console.log('suggest "so chi tieu":', await p.locator('.sg-item').count(), '| first:', (await p.locator('.sg-item .nm').first().innerHTML()));
  await p.screenshot({ path: OUT+'5-search.png' });
  await p.keyboard.press('Enter'); await p.waitForTimeout(900);
  console.log('after Enter: flash card =', await p.evaluate(()=>{const c=document.querySelector('.card.flash');return c&&c.querySelector('.name-btn').textContent}), '| suggest hidden:', await p.locator('#suggest').isHidden());
  await p.fill('#gq', 'apps script'); await p.waitForTimeout(150);
  console.log('by stack "apps script":', await p.locator('.sg-item .nm').allTextContents());
  await p.fill('#gq', 'ví dụ'); await p.waitForTimeout(150);
  console.log('"ví dụ" count:', await p.locator('.sg-item').count(), '| all-btn:', (await p.textContent('.sg-all')).trim());
  await p.keyboard.press('ArrowDown');await p.keyboard.press('ArrowDown');await p.keyboard.press('ArrowDown');
  await p.keyboard.press('Enter'); await p.waitForTimeout(300);
  console.log('filtered list via all-btn:', await p.textContent('#listCount'), '| list q:', await p.inputValue('#q'));
  await p.fill('#gq', 'xyz'); await p.waitForTimeout(150);
  console.log('no result msg:', await p.textContent('.sg-empty'));
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
  await p.fill('#q',''); await p.dispatchEvent('#q','input');
  // ---- redesign checks ----
  await p.click('#navStatus [data-f="live"]'); await p.waitForTimeout(200);
  console.log('side filter live -> count:', await p.textContent('#listCount'), '| chip:', await p.textContent('#filterChipText'));
  await p.click('#filterClear'); await p.waitForTimeout(100);
  await p.click('#navAttn [data-f="expiring"]'); await p.waitForTimeout(100);
  console.log('expiring filter:', await p.locator('.item .name-btn').allTextContents());
  await p.click('#filterClear');
  await p.click('[data-view="table"]'); await p.waitForTimeout(150);
  console.log('table rows:', await p.locator('tbody tr').count(), '| locked datas in table:', await p.locator('tbody .btn.locked').count());
  await p.evaluate(()=>scrollTo(0,0));
  await p.screenshot({ path: OUT+'7-table.png', fullPage: true });
  await p.click('tbody tr >> nth=1 >> .name-btn'); await p.waitForTimeout(150);
  console.log('detail open:', await p.isVisible('#detail'), '| title:', (await p.textContent('#dTitle')).trim().slice(0,30), '| notes shown to anon:', await p.locator('#dBody .note').count());
  await p.screenshot({ path: OUT+'8-detail.png' });
  await p.keyboard.press('Escape');
  await p.click('[data-view="grid"]');
  // ---- theme: viewer picks own color ----
  const acc=()=>p.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
  console.log('default accent:', await acc());
  await p.click('#cfgBtn'); await p.waitForTimeout(100);
  console.log('anon sees apply-to-all?', await p.isVisible('#cfgAllWrap'), '| palettes:', await p.locator('.palopt').count());
  await p.click('.palopt[data-theme="xanh_muc"]'); await p.waitForTimeout(100);
  console.log('Xanh mực: accent', await acc(), '| sidebar bg', await p.evaluate(()=>getComputedStyle(document.getElementById('side')).backgroundColor), '| nav text', await p.evaluate(()=>getComputedStyle(document.querySelector('.nav')).color));
  await p.screenshot({ path: OUT+'12-cfg-light.png' });
  await p.click('#cfgModes [data-mode="dark"]'); await p.waitForTimeout(100);
  console.log('dark preview data-mode:', await p.evaluate(()=>document.documentElement.getAttribute('data-mode')), '| accent in dark:', await acc(), '| bg:', await p.evaluate(()=>getComputedStyle(document.body).backgroundColor));
  await p.screenshot({ path: OUT+'10-cfg-dark.png' });
  await p.click('#cfgCancel'); await p.waitForTimeout(100);
  console.log('after cancel accent:', await acc(), '| mode attr:', await p.evaluate(()=>document.documentElement.getAttribute('data-mode')));
  await p.click('#cfgBtn'); await p.click('.palopt[data-theme="do_man"]'); await p.click('#cfgSave'); await p.waitForTimeout(100);
  await p.reload(); await p.waitForTimeout(400);
  console.log('personal Đỏ mận after reload:', await acc(), '| side', await p.evaluate(()=>getComputedStyle(document.getElementById('side')).backgroundColor));
  await p.click('#cfgBtn'); await p.click('#cfgReset'); await p.click('#cfgSave'); await p.waitForTimeout(100);
  console.log('after reset accent:', await acc());
  // wrong password
  await p.click('.btn.locked >> nth=0'); await p.fill('#l-user', 'lan'); await p.fill('#l-pass', 'sai'); await p.click('#loginSubmit'); await p.waitForTimeout(300);
  console.log('wrong pw message:', await p.textContent('#loginErr'));
  await p.screenshot({ path: OUT+'2-login.png' });
  // staff login
  await p.fill('#l-pass', 'nv123'); await p.click('#loginSubmit'); await p.waitForTimeout(400);
  console.log('STAFF Datas links:', await p.locator('a.btn.datas').count(), '| locked:', await p.locator('.btn.locked').count(), '| add visible:', await p.isVisible('#addBtn'), '| edit buttons:', await p.locator('[data-edit]').count(), '| chip:', (await p.textContent('#userBtn')).trim().replace(/\s+/g, ' '));
  await p.click('.item .name-btn >> text=Cổng thông tin'); await p.waitForTimeout(150);
  console.log('STAFF detail notes:', await p.locator('#dBody .note').allTextContents(), '| datas link in detail:', await p.locator('#dFoot a.btn.datas').count());
  await p.keyboard.press('Escape');
  // reload page: token persists
  await p.reload(); await p.waitForTimeout(500);
  console.log('after reload still logged in:', await p.isVisible('#userChip'), '| Datas links:', await p.locator('a.btn.datas').count());
  // logout
  await p.click('#userBtn'); await p.click('#logoutBtn'); await p.waitForTimeout(300);
  console.log('after logout Datas links:', await p.locator('a.btn.datas').count(), '| login btn:', await p.isVisible('#loginBtn'));
  // admin login + add app
  await p.click('#loginBtn'); await p.fill('#l-user', 'ADMIN'); await p.fill('#l-pass', adminPass); await p.click('#loginSubmit'); await p.waitForTimeout(400);
  console.log('ADMIN add visible:', await p.isVisible('#addBtn'), '| edit buttons:', await p.locator('[data-edit]').count());
  await p.click('#addBtn'); await p.fill('#f-name', 'Quản lý kho'); await p.fill('#f-url', 'kho.example.com'); await p.fill('#f-repo', 'docs.google.com/spreadsheets/d/KHO'); await p.selectOption('#f-status', 'live');
  await p.click('#saveBtn'); await p.waitForTimeout(400);
  console.log('after add: cards', await p.locator('.card').count(), '| sheet rows', sheets.Apps.getLastRow() - 1, '| saved datas', sheets.Apps.data.find(r => r[1] === 'Quản lý kho')[3]);
  await p.click('#userBtn'); await p.waitForTimeout(100);
  await p.screenshot({ path: OUT+'3-admin.png', fullPage: true });
  await p.keyboard.press('Escape');
  // ---- admin saves color for everyone ----
  await p.click('#cfgBtn'); await p.waitForTimeout(100);
  console.log('admin sees apply-to-all?', await p.isVisible('#cfgAllWrap'));
  await p.click('.palopt[data-theme="xanh_la"]'); await p.click('#cfgModes [data-mode="light"]'); await p.click('#cfgSave'); await p.waitForTimeout(400);
  console.log('CAU_HINH sheet:', JSON.stringify(G.readConfig_()), '| page accent:', await acc(), '| side:', await p.evaluate(()=>getComputedStyle(document.getElementById('side')).backgroundColor), '| btn:', await p.evaluate(()=>getComputedStyle(document.querySelector('#addBtn')).backgroundColor));
  try { G.saveConfig('', {theme:'xanh_muc',mode:'dark'}); console.log('!! anon saveConfig allowed'); } catch(e) { console.log('anon saveConfig refused:', e.message); }
  try { G.saveConfig(await p.evaluate(()=>localStorage.getItem('kwa_token')), {theme:'khong_co',mode:'dark'}); } catch(e) { console.log('bad theme refused:', e.message); }
  await p.screenshot({ path: OUT+'11-admin-purple.png' });
  // lock staff mid-session → token stops working
  sheets.NHAN_VIEN.data[1][4] = 'khoa';
  console.log('locked user getApps user:', G.getApps('nope').user);
  // mobile + dark
  const m = await b.newPage({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
  await m.route(/fonts|google\.com\/s2|example/, r => r.abort());
  await m.goto('file://'+OUT+'page.html'); await m.waitForTimeout(300);
  await m.fill('#gq','lich'); await m.waitForTimeout(150);
  console.log('mobile suggest items:', await m.locator('.sg-item').count(), '| suggest box:', JSON.stringify(await m.locator('#suggest').boundingBox()));
  await m.screenshot({ path: OUT+'6-mobile-search.png' });
  await m.keyboard.press('Escape');
  await m.click('#menuBtn'); await m.waitForTimeout(300);
  console.log('mobile sidebar open:', await m.evaluate(()=>document.getElementById('side').getBoundingClientRect().left));
  await m.screenshot({ path: OUT+'9-mobile-side.png' });
  await m.click('#navStatus [data-f="dev"]'); await m.waitForTimeout(400);
  console.log('mobile after pick: sidebar left', await m.evaluate(()=>Math.round(document.getElementById('side').getBoundingClientRect().left)), '| count', await m.textContent('#listCount'));
  await m.evaluate(()=>scrollTo(0,0));
  const ov = await m.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  console.log('mobile horizontal overflow px:', ov);
  await m.screenshot({ path: OUT+'4-mobile-dark.png', fullPage: true });
  console.log('page errors:', errs);
  await b.close();
})();
