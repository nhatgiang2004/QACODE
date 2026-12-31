/**
 * Kho Web App — chạy trên Google Sheet
 *
 * Trang tính dùng:
 *  - "Apps"      : danh sách web app (mỗi dòng một app)
 *  - "NHAN_VIEN" : tài khoản đăng nhập do quản trị cấp
 *
 * Quyền:
 *  - Chưa đăng nhập : không nhận dữ liệu gì, phải đăng nhập
 *  - nhan_vien      : chỉ thấy các app được giao (cột app_duoc_giao, * = tất cả); app khác bị ẩn hoàn toàn
 *  - admin          : thấy hết, thêm / sửa / xoá app, quản lý nhân viên
 */

// Phiên bản ứng dụng — phải khớp APP_VERSION trong Index.html (dùng để báo "Đã có phiên bản mới")
const APP_VERSION = '42';

const SHEET_NAME = 'Apps';
const HEADERS = [
  'id', 'name', 'url', 'repo', 'status', 'host', 'stack', 'desc',
  'domainExpiry', 'version', 'notes', 'pinned', 'createdAt', 'updatedAt', 'logo', 'script'
];
// Tên cột hiển thị trong Google Sheet (thứ tự giống HEADERS)
const HEADER_LABELS = HEADERS.map(h => (h === 'repo' ? 'datas' : h));
const MAX_LOGO_CHARS = 48000; // 1 ô Google Sheet chứa tối đa 50.000 ký tự
const STATUSES = ['live', 'dev', 'pause', 'arch'];

const STAFF_SHEET = 'NHAN_VIEN';
const STAFF_HEADERS = ['tai_khoan', 'mat_khau', 'ho_ten', 'vai_tro', 'trang_thai', 'app_duoc_giao'];
const ALL_APPS = '*';                 // app_duoc_giao = * nghĩa là tất cả app, kể cả app thêm sau
const MIN_PASSWORD = 6;
const ROLES = ['admin', 'nhan_vien'];
const SESSION_SECONDS = 6 * 60 * 60; // phiên đăng nhập thường: 6 giờ
const REMEMBER_DAYS = 30;            // "Ghi nhớ đăng nhập trên máy này" 
const MAX_FAILS = 5;                 // khoá tạm sau 5 lần sai
const FAIL_WINDOW_SECONDS = 10 * 60; // trong 10 phút

const CONFIG_SHEET = 'CAU_HINH';
const THEME_IDS = ['xanh_duong', 'xanh_la', 'cam', 'tim', 'do_buu_dien', 'xanh_ngoc', 'than_chi'];
const DEFAULT_CONFIG = { theme: 'xanh_duong', mode: 'auto' };
const MODES = ['auto', 'light', 'dark'];

/* ============================ Trang web ============================ */

function doGet() {
  let boot;
  try {
    boot = payload_(null);
  } catch (err) {
    boot = { error: String((err && err.message) || err) };
  }
  const t = HtmlService.createTemplateFromFile('Index');
  // Nhúng sẵn dữ liệu (bản công khai, không có Datas) để trang hiện ngay
  t.bootJson = JSON.stringify(boot).replace(/</g, '\\u003c');
  return t.evaluate()
    .setTitle('Kho Web App')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    // Cho phép mở trong khung của trang GitHub Pages (main.html)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/* ============================ Trang tính ============================ */

function ss_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Script này không gắn với Google Sheet nào. Hãy mở Google Sheet, vào Tiện ích mở rộng → Apps Script rồi dán code vào đó.');
  }
  return ss;
}

/** Lấy (hoặc tạo mới) trang tính Apps */
function getSheet_() {
  const ss = ss_();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADER_LABELS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange(1, 1, sh.getMaxRows(), HEADERS.length).setNumberFormat('@');
  } else if (sh.getLastColumn() < HEADERS.length || sh.getRange(1, 4).getDisplayValue() === 'repo') {
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADER_LABELS]).setFontWeight('bold');
    sh.getRange(1, 1, sh.getMaxRows(), HEADERS.length).setNumberFormat('@');
  }
  return sh;
}

/** Lấy (hoặc tạo mới) trang tính NHAN_VIEN, kèm 1 tài khoản admin mật khẩu ngẫu nhiên */
function getStaffSheet_() {
  const ss = ss_();
  let sh = ss.getSheetByName(STAFF_SHEET);
  if (!sh) {
    sh = ss.insertSheet(STAFF_SHEET);
    sh.getRange(1, 1, sh.getMaxRows(), STAFF_HEADERS.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, STAFF_HEADERS.length).setValues([STAFF_HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    const pass = Utilities.getUuid().replace(/-/g, '').slice(0, 10);
    sh.appendRow(['admin', pass, 'Quản trị viên', 'admin', 'hoat_dong', ALL_APPS]);
    sh.getRange(1, 8).setValue('Ghi chú: vai_tro = admin hoặc nhan_vien · trang_thai = hoat_dong hoặc khoa · app_duoc_giao = mã app cách nhau dấu phẩy, * = tất cả. Nên quản lý trong app: menu tài khoản → Quản lý nhân viên.');
    sh.autoResizeColumns(1, STAFF_HEADERS.length);
  } else if (sh.getRange(1, 6).getDisplayValue() !== 'app_duoc_giao') {
    // Sheet tạo từ bản cũ: thêm cột app_duoc_giao (để trống = chưa được giao app nào)
    sh.getRange(1, 6).setValue('app_duoc_giao').setFontWeight('bold');
    sh.getRange(1, 6, sh.getMaxRows(), 1).setNumberFormat('@');
  }
  // Giữ số 0 ở đầu (tài khoản là số điện thoại, mật khẩu toàn số): các cột phải ở dạng văn bản
  if (sh.getRange(2, 1).getNumberFormat() !== '@' || sh.getRange(2, 2).getNumberFormat() !== '@') {
    sh.getRange(1, 1, sh.getMaxRows(), STAFF_HEADERS.length).setNumberFormat('@');
  }
  return sh;
}

function readStaff_() {
  const sh = getStaffSheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  return sh.getRange(2, 1, last - 1, STAFF_HEADERS.length).getDisplayValues()
    .filter(r => String(r[0]).trim())
    .map(r => ({
      username: String(r[0]).trim(),
      password: String(r[1]),
      name: String(r[2]).trim() || String(r[0]).trim(),
      role: ROLES.indexOf(String(r[3]).trim().toLowerCase()) >= 0 ? String(r[3]).trim().toLowerCase() : 'nhan_vien',
      active: String(r[4]).trim().toLowerCase() !== 'khoa',
      apps: parseApps_(r[5])
    }));
}

/** "a,b,c" → ['a','b','c']; "*" → '*' */
function parseApps_(v) {
  v = String(v || '').trim();
  if (v === ALL_APPS) return ALL_APPS;
  return v ? v.split(',').map(x => x.trim()).filter(Boolean) : [];
}

/** Nhân viên này có được mở Datas / ghi chú của app không */
function canAccess_(user, appId) {
  if (!user) return false;
  if (user.role === 'admin' || user.apps === ALL_APPS) return true;
  return user.apps.indexOf(appId) >= 0;
}

/**
 * Khoá so sánh tài khoản: không phân biệt hoa thường; tài khoản toàn chữ số (số điện thoại)
 * so sánh bỏ số 0 ở đầu, vì Google Sheet có thể đã tự bỏ số 0 khi ô chưa ở dạng văn bản.
 */
function userKey_(v) {
  v = String(v == null ? '' : v).trim().toLowerCase();
  if (/^\d+$/.test(v)) v = v.replace(/^0+/, '') || '0';
  return v;
}

/** Mật khẩu đúng; chấp nhận mật khẩu toàn số bị Google Sheet bỏ mất số 0 ở đầu */
function samePassword_(stored, input) {
  stored = String(stored == null ? '' : stored);
  input = String(input == null ? '' : input);
  if (stored === input) return true;
  if (/^\d+$/.test(stored) && /^0+\d+$/.test(input) && input.length > stored.length) {
    return input.replace(/^0+/, '') === stored.replace(/^0+/, '');
  }
  return false;
}

function findStaff_(username) {
  const key = userKey_(username);
  if (!key) return null;
  return readStaff_().filter(s => userKey_(s.username) === key)[0] || null;
}

/** Lấy (hoặc tạo mới) trang tính CAU_HINH: mỗi dòng một cặp khoa / gia_tri */
function getConfigSheet_() {
  const ss = ss_();
  let sh = ss.getSheetByName(CONFIG_SHEET);
  if (!sh) {
    sh = ss.insertSheet(CONFIG_SHEET);
    sh.getRange(1, 1, sh.getMaxRows(), 3).setNumberFormat('@');
    sh.getRange(1, 1, 1, 3).setValues([['khoa', 'gia_tri', 'mo_ta']]).setFontWeight('bold');
    sh.appendRow(['bo_mau', DEFAULT_CONFIG.theme, 'Bố cục màu: ' + THEME_IDS.join(', ')]);
    sh.appendRow(['che_do_mau', DEFAULT_CONFIG.mode, 'auto = theo hệ thống, light = sáng, dark = tối']);
    sh.setFrozenRows(1);
  }
  return sh;
}


/** Cấu hình giao diện chung cho mọi người */
function readConfig_() {
  const sh = getConfigSheet_();
  const last = sh.getLastRow();
  const map = {};
  if (last >= 2) sh.getRange(2, 1, last - 1, 2).getDisplayValues().forEach(r => (map[String(r[0]).trim()] = String(r[1]).trim()));
  const mode = String(map.che_do_mau || '').toLowerCase();
  const theme = String(map.bo_mau || '').trim().toLowerCase();
  return {
    theme: THEME_IDS.indexOf(theme) >= 0 ? theme : DEFAULT_CONFIG.theme,
    mode: MODES.indexOf(mode) >= 0 ? mode : DEFAULT_CONFIG.mode,
    logo: map.logo || '',
    loginBg: map.anh_nen_dang_nhap || ''
  };
}

function writeConfigValue_(sh, key, value) {
  const last = sh.getLastRow();
  if (last >= 2) {
    const keys = sh.getRange(2, 1, last - 1, 1).getDisplayValues();
    for (let i = 0; i < keys.length; i++) {
      if (String(keys[i][0]).trim() === key) { sh.getRange(i + 2, 2).setValue(value); return; }
    }
  }
  sh.appendRow([key, value, '']);
}

/** Đọc toàn bộ app dưới dạng mảng object */
function readAll_() {
  const sh = getSheet_();
  const last = sh.getLastRow();
  if (last < 2) return [];
  const rows = sh.getRange(2, 1, last - 1, HEADERS.length).getDisplayValues();
  return rows
    .filter(r => r[0])
    .map(r => {
      const o = {};
      HEADERS.forEach((h, i) => (o[h] = r[i]));
      o.stack = o.stack ? o.stack.split(',').map(s => s.trim()).filter(Boolean) : [];
      o.pinned = String(o.pinned).toUpperCase() === 'TRUE';
      o.createdAt = Number(o.createdAt) || 0;
      o.updatedAt = Number(o.updatedAt) || 0;
      if (STATUSES.indexOf(o.status) < 0) o.status = 'dev';
      return o;
    });
}

/* ============================ Phân quyền ============================ */

/**
 * Dữ liệu gửi xuống trình duyệt.
 * Chưa đăng nhập: không có app nào (trang hiện màn hình đăng nhập).
 * Nhân viên: chỉ nhận các app được giao — app khác không được gửi xuống trình duyệt.
 */
function payload_(user) {
  const apps = !user ? [] : readAll_()
    .filter(a => canAccess_(user, a.id))
    .map(a => {
      const o = Object.assign({}, a);
      o.hasDatas = !!a.repo;
      o.hasScript = !!a.script;
      o.assigned = true;
      return o;
    });
  return {
    apps: apps,
    requireLogin: !user,
    version: APP_VERSION,
    seenVersion: user ? (PropertiesService.getScriptProperties().getProperty('seen_' + userKey_(user.username)) || '') : '',
    user: user ? { username: user.username, name: user.name, role: user.role } : null,
    config: readConfig_(),
    sheetUrl: user && user.role === 'admin' ? ss_().getUrl() : ''
  };
}

/** Kiểm tra mã phiên; trả thông tin nhân viên hiện tại hoặc null */
function userFromToken_(token) {
  token = String(token || '');
  if (!token) return null;
  const cache = CacheService.getScriptCache();
  let cached = cache.get('tok_' + token);
  if (!cached) {
    // Phiên "ghi nhớ 30 ngày" lưu bền trong Script Properties
    const props = PropertiesService.getScriptProperties();
    const saved = props.getProperty('tok_' + token);
    if (!saved) return null;
    const info = JSON.parse(saved);
    if (!info.exp || info.exp < Date.now()) { props.deleteProperty('tok_' + token); return null; }
    cached = saved;
    cache.put('tok_' + token, saved, SESSION_SECONDS);
  }
  const s = findStaff_(JSON.parse(cached).username);
  if (!s || !s.active) return null; // bị xoá hoặc khoá thì mất quyền ngay
  return s;
}

function requireAdmin_(token) {
  const user = userFromToken_(token);
  if (!user) throw new Error('SESSION_EXPIRED');
  if (user.role !== 'admin') throw new Error('Tài khoản của bạn không có quyền thêm, sửa hoặc xoá app.');
  return user;
}

/* ============================ Gọi từ giao diện ============================ */

/** Phiên bản đang triển khai (giao diện hỏi định kỳ để báo khi có bản mới) */
function getVersion() {
  return APP_VERSION;
}

function getApps(token) {
  return payload_(userFromToken_(token));
}

/** Xoá các phiên ghi nhớ đã hết hạn */
function pruneSessions_() {
  const props = PropertiesService.getScriptProperties();
  const all = props.getProperties();
  const now = Date.now();
  Object.keys(all).forEach(k => {
    if (k.indexOf('tok_') !== 0) return;
    try { if (JSON.parse(all[k]).exp < now) props.deleteProperty(k); } catch (e) { props.deleteProperty(k); }
  });
}

function login(username, password, remember) {
  const cache = CacheService.getScriptCache();
  const key = 'fail_' + userKey_(username);
  const fails = Number(cache.get(key)) || 0;
  if (fails >= MAX_FAILS) {
    throw new Error('Đăng nhập sai quá ' + MAX_FAILS + ' lần. Hãy thử lại sau 10 phút.');
  }
  const s = findStaff_(username);
  if (!s || !samePassword_(s.password, password)) {
    cache.put(key, String(fails + 1), FAIL_WINDOW_SECONDS);
    throw new Error('Sai tài khoản hoặc mật khẩu.');
  }
  if (!s.active) throw new Error('Tài khoản này đang bị khoá. Hãy liên hệ quản trị viên.');
  cache.remove(key);
  const token = Utilities.getUuid() + Utilities.getUuid();
  const info = JSON.stringify({ username: s.username, exp: Date.now() + (remember ? REMEMBER_DAYS * 864e5 : SESSION_SECONDS * 1000) });
  cache.put('tok_' + token, info, SESSION_SECONDS);
  if (remember) {
    pruneSessions_();
    PropertiesService.getScriptProperties().setProperty('tok_' + token, info);
  }
  const p = payload_(s);
  p.token = token;
  return p;
}

/** Ghi nhận người dùng đã xem thông báo phiên bản hiện tại (lưu trên máy chủ để mọi trình duyệt, mọi máy đều biết) */
function markSeen(token) {
  const user = userFromToken_(token);
  if (!user) return false;
  PropertiesService.getScriptProperties().setProperty('seen_' + userKey_(user.username), APP_VERSION);
  return true;
}

function logout(token) {
  if (token) {
    CacheService.getScriptCache().remove('tok_' + String(token));
    PropertiesService.getScriptProperties().deleteProperty('tok_' + String(token));
  }
  return payload_(null);
}

/** Quản trị viên lưu bộ màu / chế độ màu cho mọi người */
function saveConfig(token, cfg) {
  const user = requireAdmin_(token);
  const theme = String(cfg && cfg.theme || '');
  if (THEME_IDS.indexOf(theme) < 0) throw new Error('Bố cục màu không hợp lệ.');
  const mode = MODES.indexOf(String(cfg && cfg.mode)) >= 0 ? String(cfg.mode) : 'auto';
  const sh = getConfigSheet_();
  writeConfigValue_(sh, 'bo_mau', theme);
  writeConfigValue_(sh, 'che_do_mau', mode);
  return payload_(user);
}

/** Quản trị viên lưu cấu hình hệ thống: bố cục màu + chế độ màu chung, logo, ảnh nền trang đăng nhập (máy tính) */
function saveSystem(token, cfg) {
  const user = requireAdmin_(token);
  cfg = cfg || {};
  const logo = normalizeImage_(cfg.logo, 'w256', true);
  const loginBg = normalizeImage_(cfg.loginBg, 'w1920', false);
  if (cfg.theme != null && THEME_IDS.indexOf(String(cfg.theme)) < 0) throw new Error('Bố cục màu không hợp lệ.');
  const sh = getConfigSheet_();
  writeConfigValue_(sh, 'logo', logo);
  writeConfigValue_(sh, 'anh_nen_dang_nhap', loginBg);
  if (cfg.theme != null) writeConfigValue_(sh, 'bo_mau', String(cfg.theme));
  if (cfg.mode != null) writeConfigValue_(sh, 'che_do_mau', MODES.indexOf(String(cfg.mode)) >= 0 ? String(cfg.mode) : 'auto');
  return payload_(user);
}

function saveApp(token, input) {
  const user = requireAdmin_(token);
  saveRecord_(input);
  return payload_(user);
}

function deleteApp(token, id) {
  const user = requireAdmin_(token);
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = getSheet_();
    const rowIndex = findRow_(sh, id);
    if (rowIndex > 0) sh.deleteRow(rowIndex);
  } finally {
    lock.releaseLock();
  }
  return payload_(user);
}

/* ============================ Quản lý nhân viên (admin) ============================ */

/** Danh sách nhân viên cho màn hình quản lý (không gửi mật khẩu) */
function staffView_() {
  return readStaff_().map(s => ({
    username: s.username, name: s.name, role: s.role, active: s.active, apps: s.apps
  }));
}

function listStaff(token) {
  requireAdmin_(token);
  return { staff: staffView_() };
}

/** Số admin đang hoạt động nếu áp dụng thay đổi cho tài khoản username */
function activeAdminsAfter_(username, role, active) {
  const key = userKey_(username);
  return readStaff_().filter(s => {
    const isMe = userKey_(s.username) === key;
    const r = isMe ? role : s.role, a = isMe ? active : s.active;
    return r === 'admin' && a;
  }).length;
}

function staffRow_(sh, username) {
  const key = userKey_(username);
  const last = sh.getLastRow();
  if (!key || last < 2) return 0;
  const names = sh.getRange(2, 1, last - 1, 1).getDisplayValues();
  for (let i = 0; i < names.length; i++) if (userKey_(names[i][0]) === key) return i + 2;
  return 0;
}

/**
 * Thêm hoặc sửa nhân viên.
 * input: { isNew, username, name, role, active, apps: '*' | [id...], password (bắt buộc khi thêm mới; bỏ trống khi sửa = giữ nguyên) }
 */
function saveStaff(token, input) {
  const admin = requireAdmin_(token);
  input = input || {};
  const username = String(input.username || '').trim();
  const name = String(input.name || '').trim().slice(0, 80);
  const role = ROLES.indexOf(input.role) >= 0 ? input.role : 'nhan_vien';
  const active = input.active !== false;
  const password = String(input.password || '');
  if (!/^[A-Za-z0-9._-]{3,40}$/.test(username)) {
    throw new Error('Tài khoản chỉ gồm chữ không dấu, số, dấu chấm, gạch ngang hoặc gạch dưới, dài 3–40 ký tự.');
  }
  if (!name) throw new Error('Cần nhập họ tên.');
  if (password && password.length < MIN_PASSWORD) throw new Error('Mật khẩu cần ít nhất ' + MIN_PASSWORD + ' ký tự.');

  let apps;
  if (role === 'admin' || input.apps === ALL_APPS) apps = ALL_APPS;
  else {
    const ids = {};
    readAll_().forEach(a => (ids[a.id] = true));
    apps = (Array.isArray(input.apps) ? input.apps : []).map(String).filter(id => ids[id]).join(',');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = getStaffSheet_();
    const row = staffRow_(sh, username);
    if (input.isNew) {
      if (row) throw new Error('Tài khoản "' + username + '" đã tồn tại.');
      if (!password) throw new Error('Cần đặt mật khẩu cho tài khoản mới.');
      sh.appendRow([username, password, name, role, active ? 'hoat_dong' : 'khoa', apps]);
    } else {
      if (!row) throw new Error('Không tìm thấy tài khoản "' + username + '".');
      if (activeAdminsAfter_(username, role, active) < 1) {
        throw new Error('Phải còn ít nhất 1 quản trị viên đang hoạt động.');
      }
      const cur = sh.getRange(row, 1, 1, STAFF_HEADERS.length).getDisplayValues()[0];
      sh.getRange(row, 1, 1, STAFF_HEADERS.length).setNumberFormat('@').setValues([[
        cur[0], password || cur[1], name, role, active ? 'hoat_dong' : 'khoa', apps
      ]]);
    }
  } finally {
    lock.releaseLock();
  }
  return { staff: staffView_(), self: userKey_(username) === userKey_(admin.username) };
}

function deleteStaff(token, username) {
  const admin = requireAdmin_(token);
  if (userKey_(username) === userKey_(admin.username)) {
    throw new Error('Không thể xoá tài khoản đang đăng nhập.');
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = getStaffSheet_();
    const row = staffRow_(sh, username);
    if (!row) throw new Error('Không tìm thấy tài khoản "' + username + '".');
    if (activeAdminsAfter_(username, 'nhan_vien', false) < 1) throw new Error('Phải còn ít nhất 1 quản trị viên đang hoạt động.');
    sh.deleteRow(row);
  } finally {
    lock.releaseLock();
  }
  return { staff: staffView_() };
}

/* ============================ Ghi dữ liệu ============================ */

function saveRecord_(input) {
  if (!input || !String(input.name || '').trim()) throw new Error('Cần nhập tên app.');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = getSheet_();
    const now = Date.now();
    const clean = s => String(s == null ? '' : s).trim();
    const record = {
      id: clean(input.id) || Utilities.getUuid(),
      name: clean(input.name).slice(0, 80),
      url: clean(input.url),
      repo: clean(input.repo),
      script: clean(input.script),
      status: STATUSES.indexOf(input.status) >= 0 ? input.status : 'dev',
      host: clean(input.host),
      stack: (input.stack || []).map(clean).filter(Boolean).slice(0, 12).join(', '),
      desc: clean(input.desc).slice(0, 400),
      domainExpiry: clean(input.domainExpiry),
      version: clean(input.version),
      notes: clean(input.notes),
      pinned: input.pinned ? 'TRUE' : 'FALSE',
      createdAt: '',
      updatedAt: String(now),
      logo: normalizeLogo_(input.logo)
    };
    const rowIndex = findRow_(sh, record.id);
    if (rowIndex > 0) {
      record.createdAt = sh.getRange(rowIndex, HEADERS.indexOf('createdAt') + 1).getDisplayValue() || String(now);
      sh.getRange(rowIndex, 1, 1, HEADERS.length).setValues([HEADERS.map(h => record[h])]);
    } else {
      record.createdAt = String(now);
      sh.appendRow(HEADERS.map(h => record[h]));
    }
  } finally {
    lock.releaseLock();
  }
}

/**
 * Chuẩn hoá giá trị logo:
 * - ảnh tải lên (data:image/...) giữ nguyên nếu đủ nhỏ
 * - link chia sẻ Google Drive đổi sang link ảnh thu nhỏ hiển thị được
 * - link http(s) khác giữ nguyên
 */
function normalizeLogo_(v) {
  return normalizeImage_(v, 'w256', true);
}

/** allowData: cho phép ảnh tải lên dạng data:image (logo); ảnh nền chỉ nhận link */
function normalizeImage_(v, driveSize, allowData) {
  v = String(v == null ? '' : v).trim();
  if (!v) return '';
  if (v.indexOf('data:image/') === 0) {
    if (!allowData) throw new Error('Ảnh nền cần là một đường link (https://…), không tải ảnh lên được.');
    if (v.length > MAX_LOGO_CHARS) throw new Error('Ảnh logo quá lớn, hãy chọn ảnh khác.');
    return v;
  }
  if (!/^https?:\/\//i.test(v)) throw new Error('Link ảnh không hợp lệ, cần bắt đầu bằng https://');
  const m = v.match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=\w+&)?id=)([\w-]{20,})/);
  if (m) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=' + driveSize;
  return v;
}

/* ============================ Dò link Script ============================ */
/*
 * Google chỉ cho tìm các dự án Apps Script ĐỘC LẬP (tạo trên script.google.com) qua Drive.
 * Script gắn vào Google Sheet (Tiện ích mở rộng → Apps Script) không hiện trong Drive nên không dò được.
 * Lần đầu dùng: chạy hàm capQuyenDrive trong trình soạn thảo để cấp quyền đọc Drive.
 */
const SCRIPT_MIME = 'application/vnd.google-apps.script';
const SCRIPT_EDIT_URL = 'https://script.google.com/home/projects/';

/** Chuẩn hoá tên để so: bỏ dấu, chữ thường, bỏ ký tự đặc biệt */
function normName_(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Danh sách dự án Apps Script độc lập trong Drive (tối đa 500, mới sửa trước) */
function listScriptProjects_() {
  const out = [];
  let it;
  try {
    it = DriveApp.searchFiles('mimeType = "' + SCRIPT_MIME + '" and trashed = false');
  } catch (e) {
    throw new Error('Chưa cấp quyền đọc Google Drive. Mở trình soạn thảo Apps Script, chọn hàm capQuyenDrive rồi bấm Chạy và cho phép.');
  }
  while (it.hasNext() && out.length < 500) {
    const f = it.next();
    out.push({ id: f.getId(), name: f.getName(), updated: f.getLastUpdated().getTime() });
  }
  return out.sort((a, b) => b.updated - a.updated);
}

/**
 * Dò link Script cho các app theo tên (chỉ admin). Không ghi gì: trả danh sách gợi ý để admin chọn.
 * kind: 'exact' (trùng tên sau khi bỏ dấu) hoặc 'partial' (tên này chứa tên kia).
 */
function scanScripts(token) {
  requireAdmin_(token);
  const projects = listScriptProjects_().map(p => Object.assign(p, { key: normName_(p.name) }));
  const matches = [];
  readAll_().forEach(a => {
    const key = normName_(a.name);
    if (!key) return;
    let best = projects.find(p => p.key === key), kind = 'exact';
    if (!best) {
      kind = 'partial';
      best = projects.find(p => p.key.length >= 4 && key.length >= 4 && (p.key.indexOf(key) >= 0 || key.indexOf(p.key) >= 0));
    }
    if (!best) return;
    const url = SCRIPT_EDIT_URL + best.id + '/edit';
    matches.push({ id: a.id, name: a.name, scriptName: best.name, url: url, kind: kind,
      current: a.script || '', same: a.script === url });
  });
  return { projects: projects.length, apps: readAll_().length, matches: matches };
}

/** Ghi các link Script admin đã chọn. items: [{id, url}] */
function applyScripts(token, items) {
  const user = requireAdmin_(token);
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = getSheet_();
    const col = HEADERS.indexOf('script') + 1;
    let n = 0;
    (items || []).slice(0, 500).forEach(it => {
      const url = String((it && it.url) || '');
      if (url.indexOf(SCRIPT_EDIT_URL) !== 0) return;
      const row = findRow_(sh, String(it.id || ''));
      if (row > 0) { sh.getRange(row, col).setValue(url); n++; }
    });
    const out = payload_(user);
    out.applied = n;
    return out;
  } finally {
    lock.releaseLock();
  }
}

/** Tìm số dòng (1-based) theo id, trả 0 nếu không có */
function findRow_(sh, id) {
  if (!id) return 0;
  const last = sh.getLastRow();
  if (last < 2) return 0;
  const ids = sh.getRange(2, 1, last - 1, 1).getDisplayValues();
  for (let i = 0; i < ids.length; i++) if (ids[i][0] === id) return i + 2;
  return 0;
}

/* ============================ Chạy tay trong trình soạn thảo ============================ */

/** Kiểm tra: tạo các trang tính còn thiếu và in kết quả ra Nhật ký thực thi */
function kiemTra() {
  const apps = readAll_();
  const staff = readStaff_();
  Logger.log('Sheet: ' + ss_().getUrl());
  Logger.log('Số app: ' + apps.length);
  Logger.log('Cấu hình giao diện: ' + JSON.stringify(readConfig_()));
  Logger.log('Số tài khoản NHAN_VIEN: ' + staff.length + ' (admin: ' + staff.filter(s => s.role === 'admin').length + ')');
}

/** Chạy 1 lần trong trình soạn thảo để cấp quyền đọc Google Drive (cho nút "Dò link Script") */
function capQuyenDrive() {
  const it = DriveApp.searchFiles('mimeType = "' + SCRIPT_MIME + '" and trashed = false');
  let n = 0;
  while (it.hasNext() && n < 500) { it.next(); n++; }
  Logger.log('Đã cấp quyền Drive. Tìm thấy ' + n + ' dự án Apps Script độc lập.');
}

/* ============================ Tự cập nhật từ GitHub ============================ */
/*
 * Mỗi 10 phút, script tự xem code trên GitHub (QACODE/khowebapp/src). Nếu GitHub có APP_VERSION lớn hơn:
 *   1. Chép Code.gs, Index.html, appsscript.json mới vào dự án này (giữ nguyên các file khác)
 *   2. Tạo phiên bản mới và cập nhật bản triển khai → link /exec chạy code mới, không đổi link
 * Cài 1 lần: bật "Google Apps Script API" tại https://script.google.com/home/usersettings,
 * rồi chạy hàm caiTuDongCapNhat trong trình soạn thảo và cho phép.
 */
const GH_RAW = 'https://raw.githubusercontent.com/nhatgiang2004/QACODE/main/khowebapp/src/';
const SCRIPT_API = 'https://script.googleapis.com/v1/projects/';
const GH_MAIN_HTML = 'https://raw.githubusercontent.com/nhatgiang2004/QACODE/main/main.html';
/** Dự phòng khi không đọc được APP_URL trong main.html (thuộc tính tập lệnh KWA_DEPLOYMENT_ID được ưu tiên) */
const DEFAULT_DEPLOYMENT_ID = 'AKfycbzJFSJjtoi0W77OZcG4d1HrIxkVoGoiOmefutZuOPKkSo_tFV5KCLR6qwBwQpXi2WVw';

/** Bản triển khai cần cập nhật = link mà main.html đang mở (APP_URL), để đổi link không phải sửa Code.gs */
function targetDeploymentId_() {
  const p = PropertiesService.getScriptProperties().getProperty('KWA_DEPLOYMENT_ID');
  if (p) return p;
  try {
    const r = UrlFetchApp.fetch(GH_MAIN_HTML + '?t=' + Date.now(), { muteHttpExceptions: true });
    const m = r.getResponseCode() === 200 && r.getContentText().match(/const APP_URL\s*=\s*"https:\/\/script\.google\.com\/macros\/s\/([A-Za-z0-9_-]+)\/exec"/);
    if (m) return m[1];
  } catch (e) {}
  return DEFAULT_DEPLOYMENT_ID;
}

function ghFetch_(name) {
  const r = UrlFetchApp.fetch(GH_RAW + name + '?t=' + Date.now(), { muteHttpExceptions: true, headers: { 'Cache-Control': 'no-cache' } });
  if (r.getResponseCode() !== 200) throw new Error('Không tải được ' + name + ' từ GitHub (mã ' + r.getResponseCode() + ')');
  return r.getContentText();
}

function scriptApi_(method, path, body) {
  const opt = { method: method, muteHttpExceptions: true, contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } };
  if (body) opt.payload = JSON.stringify(body);
  const r = UrlFetchApp.fetch(SCRIPT_API + ScriptApp.getScriptId() + path, opt);
  const code = r.getResponseCode(), text = r.getContentText();
  if (code >= 300) {
    if (code === 403 && text.indexOf('ACCESS_TOKEN_SCOPE_INSUFFICIENT') >= 0)
      throw new Error('Thiếu quyền quản lý dự án Apps Script: tệp appsscript.json trong dự án chưa có mục "oauthScopes". ' +
        'Vào Cài đặt dự án → tích "Hiển thị tệp kê khai appsscript.json", dán nội dung khowebapp/src/appsscript.json từ GitHub, Lưu, rồi chạy lại caiTuDongCapNhat và bấm Cho phép.');
    if (code === 403 && text.indexOf('usersettings') >= 0)
      throw new Error('Chưa bật Google Apps Script API cho tài khoản. Mở https://script.google.com/home/usersettings và bật lên.');
    if (code === 403 && (text.indexOf('has not been used in project') >= 0 || text.indexOf('SERVICE_DISABLED') >= 0)) {
      const link = (text.match(/https:\/\/console\.developers\.google\.com\/apis\/api\/script\.googleapis\.com\/overview\?project=[0-9a-z-]+/) || [''])[0];
      throw new Error('Dự án Google Cloud gắn với Apps Script này chưa bật "Apps Script API". Mở ' +
        (link || 'Google Cloud Console → API và dịch vụ → Thư viện → Apps Script API') + ' rồi bấm BẬT (Enable), chờ 2–5 phút và chạy lại.');
    }
    throw new Error('Apps Script API lỗi ' + code + ': ' + text.slice(0, 300));
  }
  return text ? JSON.parse(text) : {};
}

/** Chạy theo lịch: cập nhật nếu GitHub có phiên bản mới hơn. force=true để chép lại dù cùng phiên bản. */
function tuDongCapNhat(force) {
  const props = PropertiesService.getScriptProperties();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return 'Đang có lượt cập nhật khác';
  try {
    const code = ghFetch_('Code.gs');
    const m = code.match(/const APP_VERSION = '(\d+)'/);
    const ghVer = m ? Number(m[1]) : 0;
    if (!ghVer) throw new Error('Không đọc được APP_VERSION trên GitHub');
    if (ghVer <= Number(APP_VERSION) && force !== true) return 'Đang chạy bản mới nhất (' + APP_VERSION + ')';

    const html = ghFetch_('Index.html');
    const manifest = ghFetch_('appsscript.json');
    JSON.parse(manifest);
    if (html.indexOf('window.BOOT=') < 0) throw new Error('Index.html trên GitHub không hợp lệ');

    // Giữ các file khác trong dự án, chỉ thay 3 file của Kho Web App
    const cur = scriptApi_('get', '/content');
    // File máy chủ có thể tên "Code" hoặc "Mã" (giao diện tiếng Việt): tìm file đang chứa APP_VERSION, giữ tên đó
    const files = cur.files || [];
    const srv = files.find(f => f.type === 'SERVER_JS' && String(f.source || '').indexOf('const APP_VERSION =') >= 0)
      || files.find(f => f.type === 'SERVER_JS' && (f.name === 'Code' || f.name === 'Mã'));
    const srvName = srv ? srv.name : 'Code';
    const keep = files.filter(f => f.name !== srvName && f.name !== 'Index' && f.name !== 'appsscript')
      .map(f => ({ name: f.name, type: f.type, source: f.source }));
    scriptApi_('put', '/content', { files: keep.concat([
      { name: 'appsscript', type: 'JSON', source: manifest },
      { name: srvName, type: 'SERVER_JS', source: code },
      { name: 'Index', type: 'HTML', source: html }
    ]) });

    const desc = 'Tự cập nhật từ GitHub: phiên bản ' + ghVer;
    const ver = scriptApi_('post', '/versions', { description: desc });
    const depId = targetDeploymentId_();
    scriptApi_('put', '/deployments/' + depId, { deploymentConfig: {
      scriptId: ScriptApp.getScriptId(), versionNumber: ver.versionNumber, manifestFileName: 'appsscript', description: desc } });

    const msg = 'Đã cập nhật lên phiên bản ' + ghVer + ' (phiên bản Apps Script ' + ver.versionNumber + ')';
    props.setProperty('kwa_auto_update', new Date().toISOString() + ' · ' + msg);
    return msg;
  } catch (e) {
    props.setProperty('kwa_auto_update', new Date().toISOString() + ' · LỖI: ' + e.message);
    throw e;
  } finally {
    lock.releaseLock();
  }
}

/** Tình trạng tự cập nhật (chỉ admin): đã bật lịch chưa, lần chạy gần nhất */
function trangThaiCapNhat(token) {
  requireAdmin_(token);
  let on = false;
  try { on = ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'tuDongCapNhatTheoLich'); } catch (e) {}
  return { on: on, log: PropertiesService.getScriptProperties().getProperty('kwa_auto_update') || '', version: APP_VERSION };
}

/** Bấm "Cập nhật ngay" trong Cấu hình hệ thống (chỉ admin). Bật luôn lịch 10 phút nếu chưa có. */
function capNhatNgay(token) {
  requireAdmin_(token);
  let msg;
  try { msg = tuDongCapNhat(false); } catch (e) { return { ok: false, msg: e.message, state: trangThaiCapNhat(token) }; }
  try {
    if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'tuDongCapNhatTheoLich'))
      ScriptApp.newTrigger('tuDongCapNhatTheoLich').timeBased().everyMinutes(10).create();
  } catch (e) {}
  return { ok: true, msg: msg, state: trangThaiCapNhat(token) };
}

/** Trình kích hoạt gọi hàm này (không truyền tham số lạ vào tuDongCapNhat) */
function tuDongCapNhatTheoLich() { return tuDongCapNhat(false); }

/** Chạy 1 lần trong trình soạn thảo: cấp quyền và đặt lịch kiểm tra GitHub mỗi 10 phút */
function caiTuDongCapNhat() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'tuDongCapNhatTheoLich')
    .forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('tuDongCapNhatTheoLich').timeBased().everyMinutes(10).create();
  scriptApi_('get', '/deployments');
  Logger.log('Đã bật tự cập nhật: cứ 10 phút kiểm tra GitHub một lần.');
  Logger.log(tuDongCapNhat(false));
}

/** Chẩn đoán: ghi ra nhật ký các quyền mà Google đã cấp cho dự án (để biết appsscript.json đã có hiệu lực chưa) */
function kiemTraQuyen() {
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?access_token=' + ScriptApp.getOAuthToken(), { muteHttpExceptions: true });
  const scopes = (JSON.parse(r.getContentText()).scope || '').split(' ');
  ['script.projects', 'script.deployments', 'script.scriptapp', 'script.external_request'].forEach(k =>
    Logger.log((scopes.some(x => x.indexOf('/auth/' + k) >= 0) ? 'CÓ     ' : 'THIẾU  ') + k));
  Logger.log('Mã dự án: ' + ScriptApp.getScriptId());
}

/** Chẩn đoán: gọi thử Apps Script API và ghi nguyên văn câu trả lời của Google */
function kiemTraApi() {
  const r = UrlFetchApp.fetch(SCRIPT_API + ScriptApp.getScriptId(), { muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } });
  Logger.log(r.getResponseCode() + ' ' + r.getContentText().slice(0, 1500));
}

/** Tắt tự cập nhật */
function tatTuDongCapNhat() {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === 'tuDongCapNhatTheoLich')
    .forEach(t => ScriptApp.deleteTrigger(t));
  Logger.log('Đã tắt tự cập nhật.');
}

/** Tạo 3 app ví dụ (chỉ khi trang tính Apps đang trống) */
function taoDuLieuMau() {
  if (readAll_().length) return;
  [
    { name: 'Sổ chi tiêu gia đình (ví dụ)', url: 'https://example.com', repo: 'https://docs.google.com/spreadsheets/', status: 'live',
      host: 'Vercel', stack: ['Next.js', 'Supabase'], desc: 'Ghi thu chi hằng ngày, báo cáo theo tháng.',
      domainExpiry: '2027-03-01', version: 'v1.2.0', pinned: true },
    { name: 'Lịch đặt sân cầu lông (ví dụ)', status: 'dev', host: 'Cloudflare Pages',
      stack: ['Vue', 'Firebase'], desc: 'Đặt giờ sân, nhắc lịch. Đang làm phần thanh toán.', version: 'v0.4' },
    { name: 'Portfolio cũ (ví dụ)', url: 'https://example.org', status: 'arch', host: 'GitHub Pages',
      stack: ['HTML', 'CSS'], desc: 'Trang giới thiệu bản 2023.' }
  ].forEach(saveRecord_);
}
