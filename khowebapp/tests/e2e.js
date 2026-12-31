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
        setFontWeight() { return rng; }, setNumberFormat(f) { sh.fmt = f; return rng; }, getNumberFormat() { return sh.fmt || 'General'; }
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
const props = new Map();
global.PropertiesService = { getScriptProperties: () => ({ getProperty: k => (props.has(k) ? props.get(k) : null), setProperty: (k, v) => props.set(k, String(v)), deleteProperty: k => props.delete(k), getProperties: () => Object.fromEntries(props) }) };
global.LockService = { getScriptLock: () => ({ waitLock() {}, tryLock() { return true; }, releaseLock() {} }) };
// Tự cập nhật từ GitHub: giả lập GitHub raw + Apps Script API
const ghState = { ver: '99', calls: [] };
const triggers = [];
global.ScriptApp = { getScriptId: () => 'SCRIPT1', getOAuthToken: () => 'TOKEN', getProjectTriggers: () => triggers.slice(),
  deleteTrigger: t => triggers.splice(triggers.indexOf(t), 1),
  newTrigger: fn => ({ timeBased: () => ({ everyMinutes: () => ({ create: () => { const t = { getHandlerFunction: () => fn }; triggers.push(t); return t; } }) }) }) };
global.UrlFetchApp = { fetch: (url, opt = {}) => {
  const res = (code, body) => ({ getResponseCode: () => code, getContentText: () => (typeof body === 'string' ? body : JSON.stringify(body)) });
  if (url.indexOf('raw.githubusercontent.com') >= 0) {
    if (url.indexOf('Code.gs') >= 0) return res(200, "const APP_VERSION = '" + ghState.ver + "';\nfunction x(){}");
    if (url.indexOf('Index.html') >= 0) return res(200, '<script>window.BOOT=<?!= bootJson ?>;</script>');
    if (url.indexOf('appsscript.json') >= 0) return res(200, '{"timeZone":"Asia/Ho_Chi_Minh"}');
    if (url.indexOf('main.html') >= 0) return res(200, '<script>const APP_URL =\n      "https://script.google.com/macros/s/DEP_TU_MAIN_HTML/exec";</script>');
  }
  ghState.calls.push({ url, method: opt.method, body: opt.payload ? JSON.parse(opt.payload) : null, auth: opt.headers && opt.headers.Authorization });
  if (url.endsWith('/content') && opt.method === 'get') return res(200, { files: [{ name: 'appsscript', type: 'JSON', source: '{}' }, { name: 'Mã', type: 'SERVER_JS', source: "const APP_VERSION = '1';" }, { name: 'Index', type: 'HTML', source: 'old' }, { name: 'GhiChu', type: 'SERVER_JS', source: 'giu nguyen' }] });
  if (url.endsWith('/versions')) return res(200, { versionNumber: 7 });
  return res(200, {});
} };
global.Utilities = { getUuid: () => crypto.randomUUID() };
// Drive: 3 dự án Apps Script độc lập giả lập cho nút "Dò link Script"
const fakeScripts = [['SCR_HR', 'Cong thong tin nhan su', 3], ['SCR_KHO2', 'Quản lý kho - bản 2', 2], ['SCR_X', 'Không liên quan', 1]];
global.DriveApp = { searchFiles: q => { const l = fakeScripts.map(([id, name, t]) => ({ getId: () => id, getName: () => name, getLastUpdated: () => new Date(t * 1e12) })); let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; } };
global.Logger = { log: m => console.log('  [Logger]', m) };

const code = fs.readFileSync(process.argv[2], 'utf8');
const G = new Function(code + '; return {readConfig_, saveConfig, payload_, getApps, login, logout, saveApp, deleteApp, kiemTra, taoDuLieuMau, readStaff_, saveRecord_, readAll_, listStaff, saveStaff, deleteStaff, saveSystem, scanScripts, applyScripts, normalizeImage_, userFromToken_, getVersion, markSeen, tuDongCapNhat, capNhatNgay, trangThaiCapNhat};')();
// Chờ tới khi điều kiện đúng (tối đa ms) thay vì chờ cố định: máy chậm không làm kiểm thử báo sai
const until = async (fn, ms = 6000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await fn()) return true; } catch (e) {} await new Promise(r => setTimeout(r, 100)); } return false; };
// Chờ máy chủ trả lời xong (biểu tượng đồng bộ #sync tắt) rồi mới làm bước tiếp theo
const idle = async (pg, min = 120) => { await pg.waitForTimeout(min); await until(async () => !(await pg.isVisible('#sync')), 10000); await pg.waitForTimeout(60); };
const ok = (label, cond, extra) => console.log((cond ? 'OK   ' : 'FAIL ') + label + (extra !== undefined ? ' | ' + extra : ''));

(async () => {
  // ---------- dữ liệu mẫu ----------
  G.kiemTra();
  G.taoDuLieuMau();
  const soon = new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10);
  G.saveRecord_({ name: 'Cổng thông tin nhân sự', url: 'https://hr.example.com', repo: 'https://docs.google.com/spreadsheets/d/HR', status: 'pause', host: 'Google Apps Script', stack: ['Apps Script'], desc: 'Tra cứu ngày phép, bảng lương.', domainExpiry: soon, notes: 'ghi chú mật HR' });
  const HR = G.readAll_().find(a => a.name.startsWith('Cổng thông tin')).id;
  const withDatas = G.readAll_().filter(a => a.repo).length;
  const adminPass = G.readStaff_()[0].password;
  ok('NHAN_VIEN có cột app_duoc_giao', sheets.NHAN_VIEN.data[0][5] === 'app_duoc_giao');
  ok('admin mặc định được giao tất cả', sheets.NHAN_VIEN.data[1][5] === '*');
  sheets.NHAN_VIEN.appendRow(['lan', 'nv1234', 'Nguyễn Thị Lan', 'nhan_vien', 'hoat_dong', '']);

  // ---------- tự cập nhật từ GitHub ----------
  {
    ghState.ver = G.getVersion();
    const same = G.tuDongCapNhat(false);
    ok('tự cập nhật: GitHub cùng phiên bản thì không làm gì', /mới nhất/.test(same) && ghState.calls.length === 0, same);
    ghState.ver = String(Number(G.getVersion()) + 1);
    const msg = G.tuDongCapNhat(false);
    const put = ghState.calls.find(c => c.url.endsWith('/content') && c.method === 'put');
    const dep = ghState.calls.find(c => c.url.indexOf('/deployments/') >= 0);
    ok('tự cập nhật: chép 3 file mới (giữ tên file "Mã"), giữ file khác', put && put.body.files.length === 4 && put.body.files.some(f => f.name === 'GhiChu' && f.source === 'giu nguyen') && put.body.files.find(f => f.name === 'Mã').source.indexOf(ghState.ver) >= 0 && !put.body.files.some(f => f.name === 'Code'), msg);
    ok('tự cập nhật: cập nhật đúng link main.html đang mở, bằng phiên bản mới', dep && dep.method === 'put' && dep.url.indexOf('/deployments/DEP_TU_MAIN_HTML') >= 0 && dep.body.deploymentConfig.versionNumber === 7 && dep.auth === 'Bearer TOKEN');
    ok('tự cập nhật: ghi nhật ký', /Đã cập nhật lên phiên bản/.test(props.get('kwa_auto_update') || ''));
    ghState.calls.length = 0;
    const adminTok = G.login('admin', adminPass).token;
    const r = G.capNhatNgay(adminTok);
    ok('Cập nhật ngay (admin): chạy và bật lịch 10 phút', r.ok && r.state.on && /mới nhất|Đã cập nhật/.test(r.msg), r.msg);
    try { G.capNhatNgay(''); ok('Cập nhật ngay: chưa đăng nhập bị từ chối', false); } catch (e) { ok('Cập nhật ngay: chưa đăng nhập bị từ chối', true); }
    triggers.length = 0; ghState.calls.length = 0;
  }
  // ---------- máy chủ: chưa đăng nhập ----------
  const pub = G.payload_(null);
  ok('chưa đăng nhập: không có app nào', pub.apps.length === 0 && pub.requireLogin === true);
  for (const [fn, args] of [['saveApp', ['', { name: 'x' }]], ['listStaff', ['']], ['saveStaff', ['', {}]], ['deleteStaff', ['', 'lan']], ['scanScripts', ['']], ['applyScripts', ['', [{ id: 'x', url: 'https://script.google.com/home/projects/X/edit' }]]]]) {
    try { G[fn](...args); ok(fn + ' khi chưa đăng nhập bị từ chối', false); } catch (e) { ok(fn + ' khi chưa đăng nhập bị từ chối', /SESSION_EXPIRED/.test(e.message)); }
  }
  // nhân viên không có quyền quản lý
  const lanTok = G.login('lan', 'nv1234').token;
  try { G.scanScripts(lanTok); ok('nhân viên gọi scanScripts bị từ chối', false); } catch (e) { ok('nhân viên gọi scanScripts bị từ chối', /không có quyền/.test(e.message)); }
  try { G.listStaff(lanTok); ok('nhân viên gọi listStaff bị từ chối', false); } catch (e) { ok('nhân viên gọi listStaff bị từ chối', /không có quyền/.test(e.message)); }
  const lanP = G.getApps(lanTok);
  ok('máy chủ: nhân viên chưa được giao không nhận app nào', lanP.apps.length === 0, 'tổng app: ' + G.readAll_().length);

  ok('link Drive ảnh nền → ảnh lớn', G.normalizeImage_('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz123/view?usp=sharing', 'w1920', false) === 'https://drive.google.com/thumbnail?id=1AbCdEfGhIjKlMnOpQrStUvWxYz123&sz=w1920');
  try { G.normalizeImage_('data:image/png;base64,AAAA', 'w1920', false); ok('ảnh nền không nhận ảnh tải lên', false); } catch (e) { ok('ảnh nền không nhận ảnh tải lên', /đường link/.test(e.message)); }
  try { G.saveSystem(lanTok, {}); ok('nhân viên không lưu được cấu hình hệ thống', false); } catch (e) { ok('nhân viên không lưu được cấu hình hệ thống', /không có quyền/.test(e.message)); }
  const t1 = G.login('lan', 'nv1234', false).token, t2 = G.login('lan', 'nv1234', true).token;
  cache.clear();
  ok('sau khi máy chủ xoá cache: phiên thường hết, phiên ghi nhớ còn', !G.userFromToken_(t1) && !!G.userFromToken_(t2));
  G.logout(t2);
  ok('đăng xuất xoá phiên ghi nhớ', !G.userFromToken_(t2) && ![...props.keys()].some(k => k === 'tok_' + t2));
  // tài khoản là số điện thoại; dòng cũ đã bị Google Sheet bỏ số 0
  sheets.NHAN_VIEN.appendRow(['912345678', '12345', 'Dữ liệu cũ mất số 0', 'nhan_vien', 'hoat_dong', '']);
  let okOld = false; try { okOld = !!G.login('0912345678', '012345').token; } catch (e) {}
  ok('dòng cũ mất số 0: đăng nhập bằng 0912345678 / 012345', okOld);
  let badPw = false; try { G.login('0912345678', '0123456'); } catch (e) { badPw = /Sai/.test(e.message); }
  ok('sai mật khẩu vẫn bị chặn', badPw);
  sheets.NHAN_VIEN.data.pop();
  ok('cột NHAN_VIEN ở dạng văn bản', sheets.NHAN_VIEN.fmt === '@');
  const html = fs.readFileSync(process.argv[3], 'utf8').replace('<?!= bootJson ?>', JSON.stringify(pub).replace(/</g, '\\u003c'));
  fs.writeFileSync(OUT + 'page.html', html);

  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  await p.route(/fonts|google\.com\/s2|example/, r => r.abort());
  await p.route('https://bg.test/**', r => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }));
  await p.exposeFunction('__gas', (fn, args) => { try { return { ok: JSON.parse(JSON.stringify(G[fn](...args))) }; } catch (e) { return { err: e.message }; } });
  await p.addInitScript(() => {
    const mk = (s, f) => new Proxy({}, { get: (_, k) => k === 'withSuccessHandler' ? fn => mk(fn, f) : k === 'withFailureHandler' ? fn => mk(s, fn) : (...a) => { window.__gas(k, a).then(r => r.err ? f && f(new Error(r.err)) : s && s(r.ok)); } });
    window.google = { script: { run: mk(null, null) } };
  });
  const login = async (u, pw) => { await p.fill('#l-user', u); await p.fill('#l-pass', pw); await p.click('#loginSubmit'); await idle(p); };
  const logout = async () => { await p.click('#userBtn'); await p.click('#logoutBtn'); await p.waitForTimeout(300); };

  // ---------- giao diện: màn hình đăng nhập bắt buộc ----------
  await p.goto('file://' + OUT + 'page.html'); await p.waitForTimeout(400);
  ok('khung đăng nhập theo mẫu', (await p.textContent('#loginTitle')) === 'Đăng nhập hệ thống' && (await p.getAttribute('#l-user', 'placeholder')) === 'Nhập mã tài khoản hoặc số điện thoại' && await p.isVisible('#l-remember'), await p.textContent('#loginFoot'));
  ok('mở trang: chỉ thấy màn hình đăng nhập', await p.isVisible('#loginDlg') && !(await p.isVisible('.app')) && !(await p.isVisible('#loginClose')));
  ok('không có tên app nào trên trang', !(await p.content()).includes('Portfolio cũ') && (await p.locator('.item').count()) === 0);
  await p.screenshot({ path: OUT + '1-gate.png' });
  await login('lan', 'sai-mat-khau');
  ok('sai mật khẩu báo lỗi', (await p.textContent('#loginErr')).includes('Sai tài khoản'));
  await p.keyboard.press('Escape');
  ok('Esc không đóng được màn hình đăng nhập', await p.isVisible('#loginDlg'));

  // ---------- nhân viên chưa được giao app ----------
  await login('lan', 'nv1234');
  ok('không ghi nhớ: mã phiên chỉ trong sessionStorage', await p.evaluate(() => !!sessionStorage.getItem('kwa_token') && !localStorage.getItem('kwa_token')));
  ok('nhân viên chưa được giao: không thấy app nào', await p.isVisible('.app') && (await p.locator('.item').count()) === 0 && (await p.textContent('#list')).includes('chưa được giao app nào'));
  ok('thống kê chỉ tính app được giao (0)', (await p.textContent('.kpi[data-f="all"] .kpi-num')) === '0');
  ok('trang không chứa tên app khác', !(await p.content()).includes('Portfolio cũ') && !(await p.content()).includes('Cổng thông tin'));
  ok('không thấy Cấu hình hệ thống / Thêm app', !(await p.isVisible('#sideSys')) && !(await p.isVisible('#addBtn')));
  await p.screenshot({ path: OUT + '2-staff-none.png' });
  await logout();
  ok('đăng xuất: quay về màn hình đăng nhập, xoá dữ liệu', await p.isVisible('#loginDlg') && (await p.locator('.item').count()) === 0);

  // ---------- admin: quản lý nhân viên ----------
  await login('admin', adminPass);
  ok('admin thấy Thêm app + Cấu hình hệ thống', await p.isVisible('#addBtn') && await p.isVisible('#sideSys'));
  ok('thanh bên không còn Quản lý nhân viên / Mở Google Sheet', !(await p.$('#sideStaff')) && !(await p.$('#sideSheet')));
  ok('phiên bản hiện dưới logo', (await p.textContent('.side .brand-sub')).startsWith('Phiên bản '));
  await p.click('#sideSys'); await p.waitForTimeout(200);
  ok('Cấu hình hệ thống có Quản lý nhân viên + Mở Google Sheet', await p.isVisible('#sysStaff') && await p.isVisible('#sysSheet') && !!(await p.getAttribute('#sysSheet', 'href')));
  await p.click('#sysStaff'); await p.waitForTimeout(300);
  ok('bấm Quản lý nhân viên: đóng Cấu hình, mở danh sách nhân viên', !(await p.isVisible('#sysDlg')) && await p.isVisible('#staffDrawer'));
  ok('danh sách nhân viên có 2 tài khoản', (await p.locator('.st-row').count()) === 2, await p.textContent('#stCount'));
  await p.click('[data-staff="lan"]'); await p.waitForTimeout(100);
  ok('form sửa: tài khoản chỉ đọc, có nút xoá', await p.evaluate(() => document.getElementById('st-user').readOnly) && await p.isVisible('#stDel'));
  await p.fill('#apQ', 'nhan su'); await p.waitForTimeout(80);
  ok('lọc app không dấu', (await p.locator('#apList .ap-item').count()) === 1);
  await p.click(`#apList [data-app="${HR}"]`);
  ok('đếm app đã chọn', (await p.textContent('#apCount')).includes('Đã chọn 1'));
  await p.screenshot({ path: OUT + '3-staff-form.png' });
  await p.click('#stSave'); await idle(p);
  ok('lưu giao app vào sheet', sheets.NHAN_VIEN.data[2][5] === HR, sheets.NHAN_VIEN.data[2][5]);
  ok('danh sách hiện "1 app"', (await p.textContent('[data-staff="lan"]')).includes('1 app'));

  // thêm nhân viên mới
  await p.click('#stAdd'); await p.fill('#st-name', 'Trần Minh'); await p.fill('#st-user', 'minh có dấu');
  await p.click('#stSave'); await idle(p);
  ok('tài khoản có dấu/khoảng trắng bị chặn', (await p.textContent('#stErr')).includes('chữ không dấu'));
  await p.fill('#st-user', 'minh.tran'); await p.click('#stSave'); await idle(p);
  ok('tài khoản mới bắt buộc mật khẩu', (await p.textContent('#stErr')).includes('mật khẩu'));
  await p.click('#stGen'); const genPw = await p.inputValue('#st-pass');
  ok('Tạo mật khẩu: 10 ký tự, hiện rõ', genPw.length === 10 && (await p.getAttribute('#st-pass', 'type')) === 'text');
  await p.check('#st-all'); await p.click('#stSave'); await idle(p);
  const minhRow = sheets.NHAN_VIEN.data.find(r => r[0] === 'minh.tran');
  ok('thêm minh.tran: tất cả app, mật khẩu đúng', minhRow && minhRow[5] === '*' && minhRow[1] === genPw && minhRow[3] === 'nhan_vien');
  await p.click('#stAdd'); await p.fill('#st-name', 'Trùng'); await p.fill('#st-user', 'LAN'); await p.fill('#st-pass', 'abcdef'); await p.click('#stSave'); await until(async () => (await p.textContent('#stErr')).includes('đã tồn tại'));
  ok('không cho trùng tài khoản', (await p.textContent('#stErr')).includes('đã tồn tại'));
  await p.click('#stCancel');
  // thêm nhân viên dùng số điện thoại, mật khẩu toàn số có số 0 đầu
  await p.click('#stAdd'); await p.fill('#st-name', 'Phạm Hoà'); await p.fill('#st-user', '0987654321'); await p.fill('#st-pass', '001234');
  await p.click('#stSave'); await until(() => sheets.NHAN_VIEN.data.some(r => r[2] === 'Phạm Hoà'));
  const phoneRow = sheets.NHAN_VIEN.data.find(r => r[2] === 'Phạm Hoà');
  ok('lưu tài khoản số điện thoại giữ số 0', phoneRow && phoneRow[0] === '0987654321' && phoneRow[1] === '001234', phoneRow && phoneRow[0]);
  await p.click('#stAdd'); await p.fill('#st-name', 'Trùng số'); await p.fill('#st-user', '987654321'); await p.fill('#st-pass', 'abcdef'); await p.click('#stSave'); await until(async () => (await p.textContent('#stErr')).includes('đã tồn tại'));
  ok('987654321 bị coi là trùng với 0987654321', (await p.textContent('#stErr')).includes('đã tồn tại'));
  await p.click('#stCancel');
  // không tự khoá admin cuối cùng
  await p.click('[data-staff="admin"]'); await p.waitForTimeout(80);
  ok('không có nút xoá chính mình', !(await p.isVisible('#stDel')));
  await p.uncheck('#st-active'); await p.click('#stSave'); await idle(p);
  ok('không khoá được quản trị viên cuối cùng', (await p.textContent('#stErr')).includes('ít nhất 1 quản trị viên'));
  await p.click('#stCancel');
  // xoá minh
  await p.click('[data-staff="minh.tran"]'); await p.click('#stDel'); await p.click('#stDel'); await idle(p);
  ok('xoá tài khoản (bấm 2 lần)', !sheets.NHAN_VIEN.data.some(r => r[0] === 'minh.tran') && (await p.locator('.st-row').count()) === 3);
  await p.click('#stClose');

  // ---------- cấu hình hệ thống: logo + ảnh nền ----------
  await p.click('#sideSys'); await p.waitForTimeout(150);
  ok('mở Cấu hình hệ thống', await p.isVisible('#sysDlg'));
  const logoPng = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#0b3d91'; x.fillRect(0, 0, 400, 200); x.fillStyle = '#ffd400'; x.fillRect(150, 50, 100, 100); return c.toDataURL('image/png').split(',')[1]; });
  fs.writeFileSync(OUT + 'logo.png', Buffer.from(logoPng, 'base64'));
  await p.setInputFiles('#sys-logo-file', OUT + 'logo.png'); await p.waitForTimeout(300);
  await p.fill('#sys-bg', 'https://bg.test/nen.png'); await p.waitForTimeout(300);
  ok('xem trước logo + ảnh nền', (await p.locator('#sysLogoPrev img').count()) === 1 && (await p.locator('#sysBgPrev .bg-img').count()) === 1);
  await p.screenshot({ path: OUT + '7-system.png' });
  await p.click('#sysSave'); await idle(p);
  const cfg = G.readConfig_();
  ok('lưu vào CAU_HINH', cfg.logo.indexOf('data:image/') === 0 && cfg.loginBg === 'https://bg.test/nen.png', 'logo ' + cfg.logo.length + ' ký tự');
  ok('logo hiện ở thanh bên', (await p.locator('#brandMark img').count()) === 1);

  // admin vẫn thêm app được
  await p.click('#addBtn'); await p.fill('#f-name', 'Quản lý kho'); await p.fill('#f-url', 'kho.example.com'); await p.fill('#f-repo', 'docs.google.com/spreadsheets/d/KHO'); await p.fill('#f-script', 'script.google.com/home/projects/KHO/edit');
  await p.click('#saveBtn'); await until(async () => G.readAll_().some(a => a.name === 'Quản lý kho') && !(await p.isVisible('#sheet')));
  ok('admin thêm app', G.readAll_().some(a => a.name === 'Quản lý kho'), (await p.isVisible('#sheet')) ? 'form vẫn mở: ' + (await p.textContent('#formErr')) : 'form đã đóng');
  { await p.waitForTimeout(300);
    const kho = G.readAll_().find(a => a.name === 'Quản lý kho');
    ok('lưu link Script vào sheet', !!kho && kho.script === 'https://script.google.com/home/projects/KHO/edit', kho && kho.script);
    const tile = p.locator('#list .item', { hasText: 'Quản lý kho' }).first();
    ok('ô app có nút Script đúng link', (await tile.locator('a.btn.script').count()) === 1 && (await tile.locator('a.btn.script').getAttribute('href')) === 'https://script.google.com/home/projects/KHO/edit'); }
    const items = await p.locator('#list .item').count(), scripts = await p.locator('#list .item .btn.script').count();
    ok('mọi ô app đều có nút Script', items > 0 && items === scripts, items + ' ô / ' + scripts + ' nút');
    const empty = p.locator('#list .item button.btn.script.nolink').first();
    if (await empty.count()) {
      await empty.click(); await p.waitForTimeout(500);
      ok('bấm Script chưa có link: mở form, con trỏ ở ô Script', await p.isVisible('#sheet') && await p.evaluate(() => document.activeElement && document.activeElement.id === 'f-script'));
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    }
  // Dò link Script trong Cấu hình hệ thống
  await p.click('#sideSys'); await p.waitForTimeout(150);
  await p.click('#scanBtn'); await idle(p);
  const scanItems = await p.locator('#scanBox .scan-item').count();
  const hrRow = p.locator('#scanBox .scan-item', { hasText: 'Cổng thông tin nhân sự' });
  const khoRow = p.locator('#scanBox .scan-item', { hasText: 'Quản lý kho' });
  ok('dò Script: tìm thấy app trùng tên (bỏ dấu) và gần giống', scanItems === 2 && await hrRow.locator('.s-exact').count() === 1 && await khoRow.locator('.s-partial').count() === 1, scanItems + ' dòng');
  ok('dò Script: trùng tên được chọn sẵn, gần giống thì không', await hrRow.locator('input').isChecked() && !(await khoRow.locator('input').isChecked()));
  await p.click('#scanApply'); await idle(p);
  const hrApp = G.readAll_().find(a => a.name === 'Cổng thông tin nhân sự');
  ok('dò Script: điền link vào sheet', hrApp && hrApp.script === 'https://script.google.com/home/projects/SCR_HR/edit', hrApp && hrApp.script);
  ok('dò Script: không đụng app không được chọn', G.readAll_().find(a => a.name === 'Quản lý kho').script === 'https://script.google.com/home/projects/KHO/edit');
  ok('dò Script: dòng đã điền chuyển sang "Đã có"', await hrRow.locator('.s-same').count() === 1);
  await p.click('#sysCancel'); await p.waitForTimeout(200);
  // bố cục màu
  ok('mặc định: bộ màu Xanh dương', G.readConfig_().theme === 'xanh_duong');
  await p.click('#sideSys'); await p.waitForTimeout(150);
  ok('Cấu hình hệ thống có 7 bộ màu, đang dùng Xanh dương', (await p.locator('#sysPals .palcard').count()) === 7 && (await p.textContent('#sysPals [aria-checked="true"]')).includes('Đang dùng'));
  await p.click('#sysPals [data-theme="do_buu_dien"]'); await p.waitForTimeout(100);
  ok('xem trước đổi màu ngay', (await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--brand-dark').trim())).toLowerCase() === '#2b0711');
  await p.screenshot({ path: OUT + '9-sys-colors.png' });
  await p.click('#sysSave'); await idle(p);
  ok('admin lưu bộ màu chung vào CAU_HINH', G.readConfig_().theme === 'do_buu_dien');
  // màu riêng của admin trên máy này
  await p.click('#cfgBtn'); await p.waitForTimeout(100);
  ok('Bộ màu giao diện: tiêu đề + 7 thẻ theo mẫu', (await p.textContent('#cfgTitle')) === 'Bộ màu giao diện' && (await p.locator('#pals .palcard').count()) === 7);
  await p.click('#pals [data-theme="xanh_la"]'); await p.click('#cfgSave'); await p.waitForTimeout(150);
  ok('màu riêng áp dụng sau khi đăng nhập', (await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--brand-dark').trim())).toLowerCase() === '#06291d');
  await p.screenshot({ path: OUT + '4-admin.png', fullPage: false });
  await logout();

  ok('màn hình đăng nhập dùng màu hệ thống, không dùng màu riêng', (await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--brand-dark').trim())).toLowerCase() === '#2b0711' && (await p.evaluate(() => getComputedStyle(document.getElementById('loginSubmit')).backgroundImage)).includes('200, 16, 46'));
  ok('màn hình đăng nhập: có ảnh nền + logo (máy tính)', (await p.evaluate(() => getComputedStyle(document.getElementById('loginBg')).backgroundImage)).includes('bg.test') && (await p.locator('#loginIco img').count()) === 1);
  await p.screenshot({ path: OUT + '8-gate-desktop.png' });

  // ---------- nhân viên sau khi được giao (ghi nhớ đăng nhập) ----------
  await p.check('#l-remember');
  await login('lan', 'nv1234');
  ok('ghi nhớ: mã phiên trong localStorage', await p.evaluate(() => !!localStorage.getItem('kwa_token') && !sessionStorage.getItem('kwa_token')));
  cache.clear(); await p.reload(); await p.waitForTimeout(600);
  ok('ghi nhớ: máy chủ xoá cache, tải lại vẫn đăng nhập', await p.isVisible('.app'));
  ok('nhân viên chỉ thấy đúng app được giao', (await p.locator('#list .item').count()) === 1 && (await p.textContent('#list')).includes('Cổng thông tin') && !(await p.content()).includes('Portfolio cũ'), await p.textContent('#listCount'));
  ok('app được giao có Datas, không có nút khoá', (await p.locator('#list a.btn.datas').count()) === 1 && (await p.locator('#list .btn.locked').count()) === 0);
  ok('thống kê chỉ tính app được giao (1)', (await p.textContent('.kpi[data-f="all"] .kpi-num')) === '1');
  await p.click(`[data-detail="${HR}"] >> nth=0`); await p.waitForTimeout(150);
  ok('chi tiết HR: thấy ghi chú + Datas', (await p.textContent('#dBody')).includes('ghi chú mật') && (await p.locator('#dFoot a.btn.datas').count()) === 1);
  await p.keyboard.press('Escape');
  // tìm kiếm
  await p.keyboard.press('/'); await p.keyboard.type('nhan su'); await p.waitForTimeout(150);
  ok('tìm kiếm không dấu', (await p.locator('.sg-item').count()) === 1);
  await p.fill('#gq', 'so chi tieu'); await p.waitForTimeout(150);
  ok('tìm kiếm không ra app không được giao', (await p.locator('.sg-item').count()) === 0);
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
  // giữ đăng nhập khi tải lại
  await p.reload(); await p.waitForTimeout(600);
  ok('tải lại trang vẫn đăng nhập', await p.isVisible('.app') && (await p.textContent('#userName')) === 'Nguyễn Thị Lan');
  // admin khoá lan → mất quyền ngay
  sheets.NHAN_VIEN.data[2][4] = 'khoa';
  await p.reload(); await p.waitForTimeout(600);
  ok('bị khoá: quay về màn hình đăng nhập', await p.isVisible('#loginDlg') && !(await p.isVisible('.app')));
  await login('lan', 'nv1234');
  ok('bị khoá: không đăng nhập được', (await p.textContent('#loginErr')).includes('khoá'));

  // đăng nhập bằng số điện thoại trên giao diện
  sheets.NHAN_VIEN.data[2][4] = 'hoat_dong';
  await login('0987654321', '001234');
  ok('đăng nhập bằng số điện thoại 0987654321', await p.isVisible('.app') && (await p.textContent('#userName')) === 'Phạm Hoà');

  // ---------- thông báo phiên bản ----------
  ok('máy chủ báo phiên bản', G.getVersion() === (await p.evaluate(() => document.getElementById('verLine').textContent.split(' ')[2])));
  const seenKey = 'seen_987654321';
  ok('máy chủ ghi nhận đã xem phiên bản', !!seenKey && props.get(seenKey) === G.getVersion());
  // trình duyệt không giữ bộ nhớ (Cốc Cốc/ẩn danh) nhưng máy chủ nhớ bản cũ -> vẫn báo
  props.set(seenKey, String(Number(G.getVersion()) - 1));
  await p.evaluate(() => localStorage.removeItem('kwa_seen_version'));
  await p.reload(); await p.waitForTimeout(700);
  ok('không có bộ nhớ trình duyệt: vẫn báo "Đã cập nhật" nhờ máy chủ', await p.isVisible('#vbar') && (await p.textContent('#vTitle')).startsWith('Đã cập nhật lên Phiên bản'));
  ok('báo xong máy chủ ghi đã xem', props.get(seenKey) === G.getVersion());
  await p.click('#vClose');
  props.set(seenKey, '23');
  await p.evaluate(() => localStorage.setItem('kwa_seen_version', '23'));
  await p.reload(); await p.waitForTimeout(700);
  ok('mở bản mới lần đầu: "Đã cập nhật lên Phiên bản N"', await p.isVisible('#vbar') && (await p.textContent('#vTitle')).startsWith('Đã cập nhật lên Phiên bản'));
  await p.click('#vClose');
  await p.reload(); await p.waitForTimeout(700);
  ok('lần sau không báo lại', !(await p.isVisible('#vbar')));
  const realGetVersion = G.getVersion; G.getVersion = () => String(Number(realGetVersion()) + 1);
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(400);
  ok('máy chủ có bản mới: báo "Đã có phiên bản mới" + nút Tải lại', await p.isVisible('#vbar') && (await p.textContent('#vTitle')).includes('Đã có phiên bản mới') && await p.isVisible('#vReload'));
  await p.screenshot({ path: OUT + '12-new-version.png' });
  G.getVersion = realGetVersion; await p.click('#vClose');

  // ---------- điện thoại, chế độ tối ----------
  sheets.NHAN_VIEN.data[2][4] = 'hoat_dong';
  const m = await b.newPage({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
  m.on('pageerror', e => errs.push('mobile: ' + e.message));
  await m.route(/fonts|google\.com\/s2|example/, r => r.abort());
  await m.exposeFunction('__gas', (fn, args) => { try { return { ok: JSON.parse(JSON.stringify(G[fn](...args))) }; } catch (e) { return { err: e.message }; } });
  await m.addInitScript(() => {
    const mk = (s, f) => new Proxy({}, { get: (_, k) => k === 'withSuccessHandler' ? fn => mk(fn, f) : k === 'withFailureHandler' ? fn => mk(s, fn) : (...a) => { window.__gas(k, a).then(r => r.err ? f && f(new Error(r.err)) : s && s(r.ok)); } });
    window.google = { script: { run: mk(null, null) } };
  });
  await m.route('https://bg.test/**', r => r.fulfill({ status: 200, contentType: 'image/png', body: PNG }));
  fs.writeFileSync(OUT + 'page2.html', fs.readFileSync(process.argv[3], 'utf8').replace('<?!= bootJson ?>', JSON.stringify(G.payload_(null)).replace(/</g, '\\u003c')));
  await m.goto('file://' + OUT + 'page2.html'); await m.waitForTimeout(300);
  ok('điện thoại: không dùng ảnh nền, vẫn có logo', !(await m.evaluate(() => getComputedStyle(document.getElementById('loginBg')).backgroundImage)).includes('bg.test') && (await m.locator('#loginIco img').count()) === 1);
  await m.screenshot({ path: OUT + '5-mobile-gate.png' });
  await m.fill('#l-user', 'admin'); await m.fill('#l-pass', adminPass); await m.click('#loginSubmit'); await idle(m);
  ok('điện thoại: dock 5 nút, ẩn thanh bên', (await m.locator('#dock > button').count()) === 5 && !(await m.isVisible('#side')) && (await m.textContent('#dock .fab')).includes('Thêm app'));
  ok('điện thoại: chữ đậm hơn', Number(await m.evaluate(() => getComputedStyle(document.body).fontWeight)) >= 500);
  await m.screenshot({ path: OUT + '10-mobile-home.png' });
  await m.click('[data-dock="apps"]'); await m.waitForTimeout(700);
  ok('dock Ứng dụng: cuộn tới danh sách', (await m.getAttribute('[data-dock="apps"]', 'aria-current')) === 'true');
  await m.click('[data-dock="more"]'); await m.waitForTimeout(200);
  ok('Menu mở bảng trượt: trạng thái + cài đặt', await m.isVisible('#moreSheet') && (await m.locator('#moreSheet .m-chip').count()) === 4 && (await m.textContent('#moreSheet')).includes('Cấu hình hệ thống') && !(await m.textContent('#moreSheet')).includes('Quản lý nhân viên'));
  await m.screenshot({ path: OUT + '11-mobile-menu.png' });
  await m.click('#moreSheet .m-chip.k-live'); await m.waitForTimeout(300);
  ok('lọc trạng thái từ Menu', !(await m.isVisible('#moreSheet')) && (await m.textContent('#filterChipText')) === 'Đang chạy');
  await m.click('[data-dock="pinned"]'); await m.waitForTimeout(300);
  ok('dock Đã ghim', (await m.textContent('#filterChipText')) === 'Đã ghim' && (await m.getAttribute('[data-dock="pinned"]', 'aria-current')) === 'true');
  await m.click('[data-dock="add"]'); await m.waitForTimeout(200);
  ok('nút giữa mở form Thêm app', await m.isVisible('#sheet'));
  await m.click('#cancelBtn');
  await m.click('[data-dock="more"]'); await m.click('#moreSheet [data-act="sys"]'); await m.waitForTimeout(300);
  await m.click('#sysStaff'); await m.waitForTimeout(300);
  ok('điện thoại: Menu → Cấu hình hệ thống → Quản lý nhân viên', await m.isVisible('#staffDrawer'));
  await m.click('[data-staff="lan"]'); await m.waitForTimeout(100);
  await m.screenshot({ path: OUT + '6-mobile-staff.png' });
  ok('điện thoại: không tràn ngang', (await m.evaluate(() => document.documentElement.scrollWidth - innerWidth)) === 0);
  console.log('page errors:', JSON.stringify(errs));
  await b.close();
})();
