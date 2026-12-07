/**
 * Tái tục Bảo hiểm — Web App chạy trên Google Sheet
 * ------------------------------------------------------------
 * - Tab DATAS (gid 78343798): dữ liệu khách hàng / hợp đồng
 * - Tab TAIKHOAN (tự tạo): tài khoản đăng nhập, bộ phận, ngân hàng
 * - Cột "Tài khoản phụ trách" (tự thêm vào DATAS): hợp đồng thuộc tài khoản nào
 *
 * Phân quyền:
 *   Quản trị  -> xem / sửa toàn bộ khách hàng, quản lý tài khoản
 *   Nhân viên -> chỉ xem / sửa khách hàng có "Tài khoản phụ trách" = tên đăng nhập của mình
 *
 * - Tab CAUHINH (tự tạo): tên đơn vị, logo, địa chỉ, hotline… hiện ở màn đăng nhập & trong app
 * - Tab DICHVU (tự tạo): danh mục dịch vụ bảo hiểm (biểu tượng, màu, cách tính hạn)
 *
 * LẦN ĐẦU: chạy hàm khoiTao() trong trình soạn Apps Script.
 */

const SHEET_ID   = '10XVtkrGeEcoU1-z0mAkkZuJ61hFT7H-EdpZCZeXPasE';
const SHEET_GID  = 78343798;              // tab DATAS
const ACC_SHEET  = 'TAIKHOAN';
const OWNER_HEADER = 'Tài khoản phụ trách';
const NOTE_HEADER  = 'Ghi chú thêm';
const MAHD_HEADER  = 'Mã HĐ';                // mã hợp đồng do app sinh, nối DATAS ↔ DONGPHI
const PAY_SHEET    = 'DONGPHI';              // lịch sử đóng phí / gia hạn (tự tạo)
const DEFAULT_ADMIN_USER = 'admin';
const DEFAULT_ADMIN_PASS = 'Admin@123';  // nên đổi sau lần đăng nhập đầu
const SESSION_SHORT = 8 * 3600;          // không ghi nhớ: 8 giờ
const SESSION_LONG  = 30 * 24 * 3600;    // ghi nhớ đăng nhập: 30 ngày
const CFG_SHEET  = 'CAUHINH';             // cấu hình đơn vị (tự tạo)
const SVC_SHEET  = 'DICHVU';              // danh mục dịch vụ (tự tạo)
const ROLE_ADMIN = 'Quản trị';
const ROLE_STAFF = 'Nhân viên';
const STATUS_ON  = 'Hoạt động';
const STATUS_OFF = 'Khoá';

const HEADERS = {
  loai:       ['loai phuong tien', 'loai'],
  ten:        ['nguoi dang ky', 'khach hang', 'ho ten'],
  bienSo:     ['bien so xe', 'bien so', 'so hop dong'],
  dienThoai:  ['dien thoai lien he', 'dien thoai', 'sdt'],
  trangThai:  ['ghi chu', 'trang thai'],
  tuNgay:     ['tu ngay'],
  denNgay:    ['den ngay'],
  giaAnChi:   ['gia tren an chi bao hiem', 'gia tren an chi', 'gia an chi'],
  giaThucMua: ['gia thuc mua', 'thuc mua'],
  link:       ['link'],
  ghiChu:     ['ghi chu them'],
  owner:      ['tai khoan phu trach', 'nguoi phu trach', 'phu trach'],
  maHD:       ['ma hd', 'ma hop dong'],
  maBuuCuc:   ['ma buu cuc'],
  diemBan:    ['diem ban'],
  diaChi:     ['dia chi'],
  anChiCu:    ['so an chi cu'],
  nguon:      ['nguon nhap'],
  nvBan:      ['nv ban (ds tinh)', 'nv ban ds tinh', 'nv ban', 'nhan vien ban']
};
// Cột phụ trên DATAS: app tự thêm khi lần đầu cần ghi (nhập DS tái tục, sửa hợp đồng)
const EXTRA_HEADERS = { maBuuCuc: 'Mã bưu cục', diemBan: 'Điểm bán', diaChi: 'Địa chỉ', anChiCu: 'Số ấn chỉ cũ', nguon: 'Nguồn nhập', nvBan: 'NV bán (DS tỉnh)' };
const TEXT_KEYS = ['dienThoai', 'owner', 'bienSo', 'maBuuCuc', 'anChiCu'];   // giữ nguyên dạng chữ (số 0 ở đầu, số dài)

// Thứ tự cột tab TAIKHOAN — không đổi thứ tự cột trên Sheet
const ACC_FIELDS = [
  ['username',    'Tên đăng nhập'],
  ['hoTen',       'Họ tên'],
  ['vaiTro',      'Vai trò'],
  ['boPhan',      'Bộ phận'],
  ['soTaiKhoan',  'Số tài khoản'],
  ['nganHang',    'Ngân hàng'],
  ['chuTaiKhoan', 'Chủ tài khoản'],
  ['dienThoai',   'Điện thoại'],
  ['email',       'Email'],
  ['trangThai',   'Trạng thái'],
  ['hash',        'Mật khẩu (mã hoá)'],
  ['salt',        'Muối mã hoá'],
  ['doiMatKhau',  'Phải đổi mật khẩu'],
  ['ngayTao',     'Ngày tạo'],
  ['lanCuoi',     'Đăng nhập gần nhất'],
  // Cột so khớp khi nhập danh sách tái tục do Bưu điện tỉnh gửi (thêm vào cuối, không đổi cột cũ)
  ['maBuuCuc',    'Mã bưu cục'],          // 1 hoặc nhiều mã, cách nhau dấu phẩy. VD: 445613, 445600
  ['diemBan',     'Điểm bán'],            // tên điểm bán, cách nhau dấu phẩy. VD: KHL Thiệu Hóa
  ['tenDS',       'Tên trên DS tỉnh']     // tên nhân viên ghi trong file tỉnh nếu khác Họ tên (không dấu, viết tắt…)
];
const ACC_MATCH_KEYS = ['maBuuCuc', 'diemBan', 'tenDS'];

/* ======================= Web app ======================= */

function doGet() {
  let title = 'Tái tục Bảo hiểm';
  try { title = getPublicConfig().tenDonVi || title; } catch (e) {}
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle(title)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    // Cho phép nhúng app vào trang khác (iframe), ví dụ trang baohiem.html có icon màn hình chính.
    // Không có dòng này Google sẽ chặn: "script.google.com đã từ chối kết nối".
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Chạy 1 lần trong trình soạn: tạo tab TAIKHOAN, tài khoản admin, cột phụ trách. */
function khoiTao() {
  UrlFetchApp.getRequest('https://sheets.googleapis.com');   // xin quyền "kết nối dịch vụ bên ngoài" cho cách ghi gõ tay
  ScriptApp.getOAuthToken();
  ensure_();
  cfgSheet_();
  svcSheet_();
  Logger.log('Đã sẵn sàng. Đăng nhập lần đầu: %s / %s (nên tự đổi mật khẩu sau khi vào).',
             DEFAULT_ADMIN_USER, DEFAULT_ADMIN_PASS);
}

/* ======================= Đăng nhập ======================= */

function login(username, password, remember) {
  ensure_();
  const u = String(username || '').trim().toLowerCase();
  const cache = CacheService.getScriptCache();
  const failKey = 'F_' + u;
  const fails = Number(cache.get(failKey) || 0);
  if (fails >= 5) throw new Error('Đăng nhập sai quá 5 lần. Vui lòng thử lại sau 15 phút.');

  const acc = readAccounts_().filter(a => a.username.toLowerCase() === u)[0];
  if (!acc || !acc.salt || hash_(String(password || ''), acc.salt) !== acc.hash) {
    cache.put(failKey, String(fails + 1), 900);
    Utilities.sleep(400);
    throw new Error('Sai tên đăng nhập hoặc mật khẩu.');
  }
  if (acc.trangThai === STATUS_OFF) throw new Error('Tài khoản đã bị khoá. Liên hệ quản trị viên.');
  cache.remove(failKey);

  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  const ttl = remember ? SESSION_LONG : SESSION_SHORT;
  const sess = JSON.stringify({ u: acc.username, exp: Date.now() + ttl * 1000 });
  PropertiesService.getScriptProperties().setProperty('S_' + token, sess);
  cache.put('S_' + token, sess, 600);
  cleanSessions_();

  acc.lanCuoi = Utilities.formatDate(new Date(), tz_(), 'dd/MM/yyyy HH:mm');
  writeAccount_(acc);
  return { token: token, me: publicUser_(acc) };
}

function logout(token) {
  if (!token) return true;
  PropertiesService.getScriptProperties().deleteProperty('S_' + token);
  CacheService.getScriptCache().remove('S_' + token);
  return true;
}

function me(token) {
  return publicUser_(auth_(token, true));
}

function changePassword(token, oldPass, newPass) {
  const acc = auth_(token, true);
  if (hash_(String(oldPass || ''), acc.salt) !== acc.hash) throw new Error('Mật khẩu hiện tại không đúng.');
  checkPassword_(newPass);
  setPassword_(acc, newPass);
  acc.doiMatKhau = '';
  writeAccount_(acc);
  return publicUser_(acc);
}

/** Người dùng tự cập nhật thông tin liên hệ và ngân hàng của mình. */
function updateProfile(token, p) {
  const acc = auth_(token);
  p = p || {};
  ['hoTen', 'dienThoai', 'email', 'soTaiKhoan', 'nganHang', 'chuTaiKhoan'].forEach(k => {
    if (p[k] !== undefined) acc[k] = clean_(k, p[k]);
  });
  if (!acc.hoTen) throw new Error('Họ tên không được để trống.');
  writeAccount_(acc);
  return publicUser_(acc);
}

/* ======================= Dữ liệu khách hàng ======================= */

function getData(token) {
  const acc = auth_(token);
  const rows = readRows_();
  if (isAdmin_(acc)) return rows;
  const u = acc.username.toLowerCase();
  return rows.filter(r => String(r.owner || '').toLowerCase() === u);
}

function saveRow(token, payload) {
  const acc = auth_(token);
  const admin = isAdmin_(acc);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_();
    let map = colMap_(sh);
    const data = Object.assign({}, payload.data || {});
    let r;
    if (payload.row) {
      r = Number(payload.row);
      checkRow_(sh, map, r, payload.expect);
      if (!admin) {
        checkOwner_(sh, map, r, acc);
        delete data.owner;                       // nhân viên không đổi được người phụ trách
      }
    } else {
      if (!String(data.ten || '').trim()) throw new Error('Cần nhập tên người đăng ký.');
      if (!admin || !data.owner) data.owner = acc.username;
      r = lastDataRow_(sh, map) + 1;
      if (!map.maHD) { addHeader_(sh, MAHD_HEADER); map = colMap_(sh); }
      if (!data.diemBan) {                       // tự gán điểm bán theo người phụ trách (DANHMUC)
        try {
          const p = pointOfOwner_(dmIndex_(readAccounts_()), ownerKey_(data.owner));
          if (p && p.diemBan) { data.diemBan = p.diemBan; if (!data.maBuuCuc && p.maBuuCuc) data.maBuuCuc = p.maBuuCuc; }
        } catch (e) {}
      }
      data.maHD = nextContractId_(sh, map);
    }
    if (data.owner !== undefined && admin && data.owner) {
      data.owner = ownerKey_(data.owner);
      const ok = readAccounts_().some(a => a.username === data.owner);
      if (!ok) throw new Error('Tài khoản phụ trách "' + data.owner + '" không tồn tại. Chọn lại người phụ trách trong form.');
    }
    if (data.ghiChu && !map.ghiChu) { addHeader_(sh, NOTE_HEADER); map = colMap_(sh); }
    if (data.owner && !map.owner)   { addHeader_(sh, OWNER_HEADER); map = colMap_(sh); }
    Object.keys(EXTRA_HEADERS).forEach(k => { if (data[k] && !map[k]) { addHeader_(sh, EXTRA_HEADERS[k]); map = colMap_(sh); } });
    try {
      writeRow_(sh, map, r, data);
    } catch (e) {
      if (!payload.row) Object.keys(map).forEach(k => sh.getRange(r, map[k]).clearContent());
      throw e;
    }
    SpreadsheetApp.flush();
    // hợp đồng mới đã mua: ghi luôn kỳ phí đầu tiên vào DONGPHI
    if (!payload.row && data.tuNgay && (data.trangThai === 'Đã mua' || data.trangThai === 'Đã nộp') && data.giaThucMua) {
      appendPayments_([{ maHD: data.maHD, tuNgay: data.tuNgay, denNgay: data.denNgay, ngayDong: todayIso_(),
        giaAnChi: data.giaAnChi, soTien: data.giaThucMua, nguoiThu: acc.username, ghiChu: 'Hợp đồng mới' }]);
    }
  } finally {
    lock.releaseLock();
  }
  return getData(token);
}

/** Thông tin phụ: danh sách trạng thái cho phép (đọc từ danh sách chọn của cột "Ghi chú"). */
function getMeta(token) {
  auth_(token);
  const sh = sheet_(), map = colMap_(sh);
  return { statuses: map.trangThai ? statusOptions_(sh, map) : [] };
}

function statusOptions_(sh, map) {
  try {
    const last = Math.max(2, Math.min(sh.getLastRow(), 6));
    for (let r = 2; r <= last; r++) {
      const rule = sh.getRange(r, map.trangThai).getDataValidation();
      if (!rule) continue;
      const type = rule.getCriteriaType(), vals = rule.getCriteriaValues();
      const T = SpreadsheetApp.DataValidationCriteria;
      if (type === T.VALUE_IN_LIST) return (vals[0] || []).map(String).map(s => s.trim()).filter(Boolean);
      if (type === T.VALUE_IN_RANGE && vals[0]) {
        return [].concat.apply([], vals[0].getDisplayValues()).map(s => String(s).trim()).filter(Boolean)
          .filter((s, i, a) => a.indexOf(s) === i);
      }
    }
  } catch (e) {}
  return [];
}

function deleteRow(token, row, expect) {
  const acc = auth_(token);
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = sheet_();
    const map = colMap_(sh);
    const r = Number(row);
    checkRow_(sh, map, r, expect);
    if (!isAdmin_(acc)) checkOwner_(sh, map, r, acc);
    sh.deleteRow(r);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  return getData(token);
}

/* ======================= Quản lý tài khoản (Quản trị) ======================= */

/** Danh sách tài khoản kèm số hợp đồng & doanh số phụ trách. */
function listAccounts(token) {
  const acc = auth_(token);
  const accounts = readAccounts_();
  if (!isAdmin_(acc)) {
    // nhân viên chỉ nhận danh sách tên để hiển thị
    return accounts.map(a => ({ username: a.username, hoTen: a.hoTen, boPhan: a.boPhan }));
  }
  const rows = readRows_();
  const stat = {};
  rows.forEach(r => {
    const k = String(r.owner || '').toLowerCase();
    stat[k] = stat[k] || { soHD: 0, doanhSo: 0 };
    stat[k].soHD++;
    if (r.trangThai === 'Đã mua' || r.trangThai === 'Đã nộp') stat[k].doanhSo += Number(r.giaThucMua) || 0;
  });
  return accounts.map(a => {
    const o = publicUser_(a);
    const s = stat[a.username.toLowerCase()] || { soHD: 0, doanhSo: 0 };
    o.soHD = s.soHD; o.doanhSo = s.doanhSo;
    return o;
  }).concat(stat[''] ? [{ username: '', hoTen: 'Chưa giao', soHD: stat[''].soHD, doanhSo: stat[''].doanhSo, virtual: true }] : []);
}

/** Thêm mới (isNew = true) hoặc sửa tài khoản. */
function saveAccount(token, a, isNew) {
  const me_ = auth_(token);
  if (!isAdmin_(me_)) throw new Error('Chỉ quản trị viên được quản lý tài khoản.');
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const accounts = readAccounts_();
    a = a || {};
    const username = String(a.username || '').trim().toLowerCase();
    let acc;
    if (isNew) {
      if (!/^[a-z0-9._-]{3,30}$/.test(username))
        throw new Error('Tên đăng nhập 3–30 ký tự, chỉ gồm chữ thường không dấu, số, dấu chấm, gạch.');
      if (accounts.some(x => x.username.toLowerCase() === username)) throw new Error('Tên đăng nhập đã tồn tại.');
      checkPassword_(a.matKhau);
      acc = { username: username, ngayTao: Utilities.formatDate(new Date(), tz_(), 'dd/MM/yyyy') };
      setPassword_(acc, a.matKhau);
      acc.doiMatKhau = '';                     // không bắt buộc đổi mật khẩu
    } else {
      acc = accounts.filter(x => x.username === a.username)[0];
      if (!acc) throw new Error('Không tìm thấy tài khoản.');
    }
    ['hoTen', 'boPhan', 'soTaiKhoan', 'nganHang', 'chuTaiKhoan', 'dienThoai', 'email'].concat(ACC_MATCH_KEYS).forEach(k => {
      if (a[k] !== undefined) acc[k] = clean_(k, a[k]);
    });
    acc.vaiTro = a.vaiTro === ROLE_ADMIN ? ROLE_ADMIN : ROLE_STAFF;
    acc.trangThai = a.trangThai === STATUS_OFF ? STATUS_OFF : STATUS_ON;
    if (!acc.hoTen) throw new Error('Họ tên không được để trống.');

    if (!isNew && acc.username === me_.username) {
      if (acc.trangThai === STATUS_OFF) throw new Error('Không thể tự khoá tài khoản của chính mình.');
      if (acc.vaiTro !== ROLE_ADMIN) throw new Error('Không thể tự bỏ quyền quản trị của chính mình.');
    }
    if (!isNew && a.matKhau) { checkPassword_(a.matKhau); setPassword_(acc, a.matKhau); acc.doiMatKhau = ''; dropResetReq_(acc.username); }

    const adminsLeft = accounts.filter(x => x.username !== acc.username && x.vaiTro === ROLE_ADMIN && x.trangThai !== STATUS_OFF).length
      + (acc.vaiTro === ROLE_ADMIN && acc.trangThai !== STATUS_OFF ? 1 : 0);
    if (adminsLeft < 1) throw new Error('Phải còn ít nhất một tài khoản Quản trị đang hoạt động.');

    writeAccount_(acc);
  } finally {
    lock.releaseLock();
  }
  return listAccounts(token);
}



/* ======================= Cảnh báo phiên bản mới ======================= */
/** Quản trị: so phiên bản đang chạy với bản mới nhất đăng trên GitHub (lưu tạm 30 phút). */
function kiemTraPhienBan(token, force) {
  const acc = auth_(token);
  const out = { server: SERVER_VER, admin: isAdmin_(acc), latest: null, error: '', scriptId: '' };
  if (!out.admin) return out;
  try { out.scriptId = ScriptApp.getScriptId(); } catch (e) {}
  const cache = CacheService.getScriptCache();
  const hit = !force && cache.get('VER_INFO');
  if (hit) { out.latest = JSON.parse(hit); return out; }
  try {
    const r = UrlFetchApp.fetch(UPDATE_URL + '?t=' + Date.now(), { muteHttpExceptions: true, followRedirects: true });
    if (r.getResponseCode() !== 200) throw new Error('HTTP ' + r.getResponseCode());
    const j = JSON.parse(r.getContentText());
    if (!j || !/^\d{4}\.\d{2}\.\d{2}-[a-z]+$/.test(String(j.version || ''))) throw new Error('version.json không đúng định dạng');
    out.latest = { version: String(j.version), date: String(j.date || ''), notes: (Array.isArray(j.notes) ? j.notes : []).slice(0, 20).map(String) };
    cache.put('VER_INFO', JSON.stringify(out.latest), 1800);
  } catch (e) {
    out.error = /permission|quyền|UrlFetchApp/i.test(String(e)) ? 'Chưa cấp quyền kết nối ngoài: chạy hàm khoiTao một lần trong Apps Script.' : 'Không kiểm tra được bản mới (' + (e && e.message || e) + ').';
  }
  return out;
}

/** Quản trị: tải mã nguồn bản mới nhất (Code.gs / Index.html) để sao chép dán vào Apps Script. */
function layMaNguon(token, file) {
  const acc = auth_(token);
  if (!isAdmin_(acc)) throw new Error('Chỉ quản trị viên được cập nhật phiên bản.');
  if (['Code.gs', 'Index.html'].indexOf(file) < 0) throw new Error('Tên file không hợp lệ.');
  const r = UrlFetchApp.fetch(SOURCE_URL + file + '?t=' + Date.now(), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Không tải được ' + file + ' (HTTP ' + r.getResponseCode() + ').');
  const text = r.getContentText('UTF-8');
  const m = text.match(file === 'Code.gs' ? /SERVER_VER = '(\d{4}\.\d{2}\.\d{2}-[a-z]+)'/ : /APP_VER="(\d{4}\.\d{2}\.\d{2}-[a-z]+)"/);
  return { file: file, text: text, version: m ? m[1] : '', size: text.length };
}

/* ======================= Phân giao khách hàng (Quản trị) ======================= */
/**
 * Giao nhiều hợp đồng cho 1 tài khoản (hoặc bỏ giao khi username = '').
 * items: [{ id: số dòng, ten: họ tên để đối chiếu }]
 * opts:  { nho: [{maBuuCuc, diemBan}] ghi nhớ điểm bán vào TAIKHOAN để lần nhập sau tự gán,
 *          diemBan: true → hợp đồng chưa có điểm bán nhận điểm bán của người được giao }
 */
function phanGiao(token, items, username, opts) {
  const acc = auth_(token);
  if (!isAdmin_(acc)) throw new Error('Chỉ quản trị viên được phân giao khách hàng.');
  if (!Array.isArray(items) || !items.length) throw new Error('Chưa chọn hợp đồng nào.');
  if (items.length > 5000) throw new Error('Mỗi lần giao tối đa 5000 hợp đồng.');
  opts = opts || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  const out = { done: 0, skipped: [], points: 0, savedMap: 0 };
  try {
    ACC_KEYS_ = null;
    const accounts = readAccounts_();
    const u = username ? ownerKey_(username) : '';
    const target = u ? accounts.filter(a => a.username === u && a.trangThai !== STATUS_OFF)[0] : null;
    if (u && !target) throw new Error('Tài khoản "' + username + '" không tồn tại hoặc đã khoá.');
    const sh = sheet_();
    let map = colMap_(sh);
    if (!map.owner) { addHeader_(sh, OWNER_HEADER); map = colMap_(sh); }
    const last = lastDataRow_(sh, map);
    if (last < 2) throw new Error('Sheet chưa có hợp đồng.');
    const n = last - 1;
    const own = sh.getRange(2, map.owner, n, 1).getDisplayValues().map(x => x[0]);
    const names = sh.getRange(2, map.ten, n, 1).getDisplayValues().map(x => x[0]);
    let pts = null, cds = null, pt = null;
    if (opts.diemBan && target) {
      try { pt = pointOfOwner_(dmIndex_(accounts), target.username); } catch (e) {}
      if (!pt || !pt.diemBan) {
        const l = splitList_(target.diemBan), c = splitList_(target.maBuuCuc);
        pt = l.length === 1 ? { diemBan: l[0], maBuuCuc: c.length === 1 ? c[0] : '' } : null;
      }
      if (pt && pt.diemBan) {
        ['maBuuCuc', 'diemBan'].forEach(k => { if (!map[k]) { addHeader_(sh, EXTRA_HEADERS[k]); map = colMap_(sh); } });
        pts = sh.getRange(2, map.diemBan, n, 1).getDisplayValues().map(x => x[0]);
        cds = sh.getRange(2, map.maBuuCuc, n, 1).getDisplayValues().map(x => x[0]);
      }
    }
    items.forEach(it => {
      const r = Number(it && it.id), i = r - 2;
      if (!(i >= 0 && i < n)) { out.skipped.push((it && it.ten || '?') + ': không còn trên Sheet'); return; }
      if (it.ten && keyOf_(names[i]) !== keyOf_(it.ten)) { out.skipped.push(it.ten + ': dòng ' + r + ' đã đổi, tải lại rồi giao lại'); return; }
      own[i] = u; out.done++;
      if (pts && !pts[i]) { pts[i] = pt.diemBan; if (!cds[i] && pt.maBuuCuc) cds[i] = pt.maBuuCuc; out.points++; }
    });
    if (out.done) {
      const tz = tz_();
      bulkColumn_(sh, map.owner, 2, own, 'text', tz);
      if (out.points) { bulkColumn_(sh, map.diemBan, 2, pts, 'plain', tz); bulkColumn_(sh, map.maBuuCuc, 2, cds, 'text', tz); }
    }
    if (target && Array.isArray(opts.nho) && opts.nho.length) {
      const codes = splitList_(target.maBuuCuc), pl = splitList_(target.diemBan);
      let ch = false;
      opts.nho.forEach(x => {
        const c = codeStr_(x && x.maBuuCuc), d = String(x && x.diemBan || '').trim();
        if (c && codes.indexOf(c) < 0) { codes.push(c); ch = true; }
        if (d && pl.map(pointCore_).indexOf(pointCore_(d)) < 0) { pl.push(d); ch = true; }
      });
      if (ch) { target.maBuuCuc = codes.join(', '); target.diemBan = pl.join(', '); writeAccount_(target); out.savedMap = 1; }
    }
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  out.rows = getData(token);
  return out;
}

/* ======================= DANHMUC điểm bán: tự gán điểm bán ↔ người phụ trách ======================= */
/*
 * Tab DANHMUC (quản trị tự lập): Mã bưu cục | Điểm bán | Tên nhân viên  (tuỳ chọn thêm cột "Tài khoản" = tên đăng nhập)
 * Đối chiếu với TAIKHOAN để biết mỗi điểm bán do tài khoản nào phụ trách:
 *   1. Cột "Tài khoản" trong DANHMUC (nếu có) → dùng luôn
 *   2. Tên nhân viên = Họ tên / Tên trên DS tỉnh của tài khoản; trùng tên thì lọc theo Bộ phận ≈ Điểm bán
 *   3. Tên trong DANHMUC chưa có tài khoản → tài khoản có Bộ phận ≈ Điểm bán (VD "VHX Thiệu Giang" ≈ "Điểm BĐVHX Thiệu Giang")
 *   4. Không tìm được → "Chưa có tài khoản"
 * Dùng cho: nhập DS tái tục (điểm bán → người phụ trách), hợp đồng mới (người phụ trách → điểm bán),
 *           nút "Đối chiếu DANHMUC" (ghi Mã BC / Điểm bán vào TAIKHOAN, gán điểm bán cho hợp đồng cũ).
 */
const DM_SHEET = 'DANHMUC';

/** Lõi tên điểm bán để so: bỏ "Điểm", "BĐVHX", "VHX", "Bưu điện văn hoá xã", "Bưu cục"…
 *  GIỮ dấu thanh (Thiệu Hóa ≠ Thiệu Hòa), chỉ chuẩn hoá kiểu bỏ dấu cũ/mới (Hoá = Hóa, Thuý = Thúy). */
function pointCore_(s) {
  let t = String(s == null ? '' : s).normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
  const T = { 'oá': 'óa', 'oà': 'òa', 'oả': 'ỏa', 'oã': 'õa', 'oạ': 'ọa', 'oé': 'óe', 'oè': 'òe', 'oẻ': 'ỏe', 'oẽ': 'õe', 'oẹ': 'ọe',
              'uý': 'úy', 'uỳ': 'ùy', 'uỷ': 'ủy', 'uỹ': 'ũy', 'uỵ': 'ụy' };
  t = t.replace(/(o[áàảãạéèẻẽẹ]|u[ýỳỷỹỵ])(?![\p{L}])/gu, m => T[m] || m);
  let w = t.split(' ').filter(Boolean);
  const a = () => w.map(x => norm_(x));
  if (a()[0] === 'diem') w = w.slice(1);
  const x = a();
  if (x.slice(0, 5).join(' ') === 'buu dien van hoa xa') w = w.slice(5);
  else if (x.slice(0, 2).join(' ') === 'buu cuc') w = w.slice(2);
  else if (['bdvhx', 'vhx', 'bdvh', 'bc', 'bdx'].indexOf(x[0]) >= 0) w = w.slice(1);
  if (w.length && norm_(w[0]) === 'diem') w = w.slice(1);
  return w.join('');
}
function codeStr_(v) {
  const s = String(v == null ? '' : v).trim();
  return /^\d+(\.0+)?$/.test(s) ? String(Number(s)) : s.replace(/\s+/g, '');
}

function readDanhMuc_() {
  const sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName(DM_SHEET);
  if (!sh || sh.getLastRow() < 2) return [];
  const vals = sh.getRange(1, 1, sh.getLastRow(), Math.max(sh.getLastColumn(), 3)).getDisplayValues();
  const head = vals[0].map(h => norm_(h).replace(/\s+/g, ' ').trim());
  const find = arr => head.findIndex(h => arr.indexOf(h) >= 0);
  const cMa = find(['ma buu cuc', 'ma bc']), cPt = find(['diem ban', 'ten diem ban']),
        cNv = find(['ten nhan vien', 'nhan vien', 'nguoi phu trach']), cTk = find(['tai khoan', 'ten dang nhap', 'tai khoan phu trach']);
  if (cMa < 0 && cPt < 0) return [];
  const seen = {}, out = [];
  vals.slice(1).forEach((r, i) => {
    const o = { row: i + 2, maBuuCuc: cMa >= 0 ? codeStr_(r[cMa]) : '', diemBan: cPt >= 0 ? String(r[cPt]).trim() : '',
                nhanVien: cNv >= 0 ? String(r[cNv]).trim() : '', taiKhoan: cTk >= 0 ? String(r[cTk]).trim() : '' };
    if (!o.maBuuCuc && !o.diemBan) return;
    const k = o.maBuuCuc + '|' + pointCore_(o.diemBan);
    if (seen[k]) { seen[k].dupRows.push(o.row); return; }
    o.dupRows = []; seen[k] = o; out.push(o);
  });
  return out;
}

/** Gắn người phụ trách cho từng dòng DANHMUC. */
function resolveDanhMuc_(accounts, dm) {
  const act = accounts.filter(a => a.trangThai !== STATUS_OFF);
  const byU = {}; act.forEach(a => { byU[a.username] = a; });
  return (dm || readDanhMuc_()).map(d => {
    const res = Object.assign({}, d, { owner: '', how: '', note: '', candidates: [] });
    const pc = pointCore_(d.diemBan);
    const sameDept = list => list.filter(a => a.boPhan && pointCore_(a.boPhan) === pc);
    if (d.taiKhoan) {
      const u = ownerKey_(d.taiKhoan);
      if (byU[u]) { res.owner = u; res.how = 'Cột Tài khoản'; return res; }
      res.note = 'Tài khoản "' + d.taiKhoan + '" không có hoặc đã khoá. ';
    }
    const nk = keyOf_(d.nhanVien);
    let c = nk ? act.filter(a => [a.hoTen].concat(splitList_(a.tenDS)).map(keyOf_).indexOf(nk) >= 0) : [];
    if (c.length > 1) {
      const f = sameDept(c);
      const g = f.length ? f : c.filter(a => splitList_(a.maBuuCuc).indexOf(d.maBuuCuc) >= 0);
      if (g.length === 1) c = g;
    }
    if (c.length === 1) {
      res.owner = c[0].username; res.how = 'Tên nhân viên';
      if (c[0].boPhan && pc && pointCore_(c[0].boPhan) !== pc && sameDept(act).length)
        res.note += 'Bộ phận của ' + c[0].hoTen + ' là "' + c[0].boPhan + '". ';
      return res;
    }
    if (c.length > 1) { res.how = 'Trùng tên'; res.candidates = c.map(a => a.username); res.note += 'Có ' + c.length + ' tài khoản tên "' + d.nhanVien + '".'; return res; }
    const dept = sameDept(act);
    if (dept.length === 1) {
      res.owner = dept[0].username; res.how = 'Bộ phận';
      res.note += (d.nhanVien ? '"' + d.nhanVien + '" chưa có tài khoản; ' : '') + 'gán theo bộ phận "' + dept[0].boPhan + '" (' + dept[0].hoTen + ').';
      return res;
    }
    if (dept.length > 1) { res.how = 'Trùng bộ phận'; res.candidates = dept.map(a => a.username); res.note += 'Nhiều tài khoản cùng bộ phận, cần ghi cột Tài khoản.'; return res; }
    res.how = 'Chưa có tài khoản'; res.note += (d.nhanVien ? '"' + d.nhanVien + '" chưa có tài khoản.' : 'Chưa ghi tên nhân viên.');
    return res;
  });
}

/** Tra cứu nhanh: điểm bán → người phụ trách và người phụ trách → điểm bán. */
function dmIndex_(accounts) {
  const res = resolveDanhMuc_(accounts);
  const byPoint = {}, byCode = {}, byOwner = {};
  res.forEach(r => {
    if (!r.owner) return;
    byPoint[r.maBuuCuc + '|' + pointCore_(r.diemBan)] = r;
    (byCode[r.maBuuCuc] = byCode[r.maBuuCuc] || []).push(r);
    (byOwner[r.owner] = byOwner[r.owner] || []).push(r);
  });
  return { list: res, byPoint: byPoint, byCode: byCode, byOwner: byOwner };
}
/** Điểm bán của 1 tài khoản (chỉ khi xác định được duy nhất). */
function pointOfOwner_(idx, u) {
  const l = (idx.byOwner[u] || []);
  if (!l.length) return null;
  const codes = l.map(x => x.maBuuCuc).filter((v, i, a) => v && a.indexOf(v) === i);
  return { maBuuCuc: codes.length === 1 ? codes[0] : '', diemBan: l.length === 1 ? l[0].diemBan : '' };
}

/** Quản trị: báo cáo đối chiếu DANHMUC ↔ TAIKHOAN ↔ DATAS. */
function doiChieuDanhMuc(token) {
  const acc = auth_(token);
  if (!isAdmin_(acc)) throw new Error('Chỉ quản trị viên được đối chiếu danh mục.');
  const sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName(DM_SHEET);
  if (!sh) throw new Error('Chưa có tab DANHMUC. Tạo tab DANHMUC với các cột: Mã bưu cục | Điểm bán | Tên nhân viên (tuỳ chọn: Tài khoản).');
  const accounts = readAccounts_(), idx = dmIndex_(accounts);
  const used = {}; idx.list.forEach(r => { if (r.owner) used[r.owner] = 1; });
  const rows = readRows_();
  let fillable = 0, noPoint = 0;
  rows.forEach(r => { if (!r.diemBan) { noPoint++; if (r.owner && pointOfOwner_(idx, r.owner) && pointOfOwner_(idx, r.owner).diemBan) fillable++; } });
  const accFill = accounts.filter(a => idx.byOwner[a.username] && idx.byOwner[a.username].some(p =>
    splitList_(a.maBuuCuc).indexOf(p.maBuuCuc) < 0 || splitList_(a.diemBan).map(pointCore_).indexOf(pointCore_(p.diemBan)) < 0)).length;
  return {
    list: idx.list.map(r => ({ maBuuCuc: r.maBuuCuc, diemBan: r.diemBan, nhanVien: r.nhanVien, owner: r.owner, how: r.how, note: r.note, candidates: r.candidates, row: r.row, dupRows: r.dupRows })),
    accounts: accounts.filter(a => a.trangThai !== STATUS_OFF).map(a => ({ username: a.username, hoTen: a.hoTen, boPhan: a.boPhan, vaiTro: a.vaiTro, inDM: !!used[a.username] })),
    contracts: { total: rows.length, noPoint: noPoint, fillable: fillable }, accFill: accFill
  };
}

/** Quản trị: áp dụng DANHMUC. opts: { taiKhoan: ghi Mã BC/Điểm bán vào TAIKHOAN, hopDong: gán điểm bán cho hợp đồng chưa có } */
function apDungDanhMuc(token, opts) {
  const acc = auth_(token);
  if (!isAdmin_(acc)) throw new Error('Chỉ quản trị viên được áp dụng danh mục.');
  opts = opts || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  const out = { accounts: 0, contracts: 0 };
  try {
    ACC_KEYS_ = null;
    const accounts = readAccounts_(), idx = dmIndex_(accounts);
    if (opts.taiKhoan) {
      accounts.forEach(a => {
        const l = idx.byOwner[a.username]; if (!l) return;
        const codes = splitList_(a.maBuuCuc), pts = splitList_(a.diemBan);
        let ch = false;
        l.forEach(p => {
          if (p.maBuuCuc && codes.indexOf(p.maBuuCuc) < 0) { codes.push(p.maBuuCuc); ch = true; }
          if (p.diemBan && pts.map(pointCore_).indexOf(pointCore_(p.diemBan)) < 0) { pts.push(p.diemBan); ch = true; }
        });
        if (ch) { a.maBuuCuc = codes.join(', '); a.diemBan = pts.join(', '); writeAccount_(a); out.accounts++; }
      });
    }
    if (opts.hopDong) {
      const sh = sheet_();
      let map = colMap_(sh);
      ['maBuuCuc', 'diemBan'].forEach(k => { if (!map[k]) { addHeader_(sh, EXTRA_HEADERS[k]); map = colMap_(sh); } });
      const last = lastDataRow_(sh, map);
      if (last >= 2 && map.owner) {
        const n = last - 1;
        const own = sh.getRange(2, map.owner, n, 1).getDisplayValues().map(x => ownerKey_(x[0]));
        const pts = sh.getRange(2, map.diemBan, n, 1).getDisplayValues().map(x => x[0]);
        const cds = sh.getRange(2, map.maBuuCuc, n, 1).getDisplayValues().map(x => x[0]);
        const names = sh.getRange(2, map.ten, n, 1).getDisplayValues().map(x => x[0]);
        let changed = false;
        for (let i = 0; i < n; i++) {
          if (!names[i] || pts[i]) continue;
          const p = own[i] && pointOfOwner_(idx, own[i]);
          if (!p || !p.diemBan) continue;
          pts[i] = p.diemBan; if (!cds[i] && p.maBuuCuc) cds[i] = p.maBuuCuc;
          out.contracts++; changed = true;
        }
        if (changed) {
          const tz = tz_();
          bulkColumn_(sh, map.diemBan, 2, pts, 'plain', tz);
          bulkColumn_(sh, map.maBuuCuc, 2, cds, 'text', tz);
        }
      }
    }
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  out.rows = getData(token);
  return out;
}

/* ======================= Nhập danh sách tái tục (file Bưu điện tỉnh gửi hằng tháng) ======================= */
/*
 * Trình duyệt đọc file Excel, gửi lên mảng dòng đã chuẩn hoá:
 *   { maBuuCuc, diemBan, nhanVien, ten, dienThoai, diaChi, bienSo, anChiCu, loai, phi, tuNgay, denNgay }  (ngày dạng yyyy-MM-dd)
 * 1) xemTruocNhap(): so khớp từng dòng với DATAS và gán người phụ trách theo TAIKHOAN, chưa ghi gì.
 * 2) nhapTaiTuc():   ghi thật (thêm hợp đồng mới, bổ sung thông tin còn thiếu cho hợp đồng đã có).
 *
 * Gán người phụ trách (theo thứ tự):
 *   a. Tên nhân viên trong file = Họ tên hoặc "Tên trên DS tỉnh" của tài khoản (không phân biệt dấu, hoa thường)
 *   b. Mã bưu cục trong file thuộc cột "Mã bưu cục" của tài khoản (nhiều tài khoản cùng mã: lọc thêm theo "Điểm bán")
 *   c. Tên điểm bán thuộc cột "Điểm bán" của tài khoản
 *   d. Không khớp: để trống, quản trị chọn tay ở bước xem trước (có thể lưu lựa chọn vào TAIKHOAN cho các tháng sau)
 *
 * So sánh với dữ liệu đang có: theo biển số (bỏ dấu chấm, gạch, khoảng trắng) hoặc số ấn chỉ cũ;
 *   dòng không có cả hai thì so theo họ tên + ngày hết hạn.
 */
const IMPORT_MAX = 3000;

function splitList_(v) {
  return String(v == null ? '' : v).split(/[,;\n]+/).map(x => x.trim()).filter(Boolean);
}
function keyOf_(s) { return norm_(s).replace(/[^a-z0-9]/g, ''); }

function cleanImportRow_(r) {
  const s = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  const d = v => { const t = s(v); return /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : iso_(t, 'GMT+7'); };
  const o = {
    maBuuCuc: s(r.maBuuCuc).replace(/\s+/g, ''), diemBan: s(r.diemBan), nhanVien: s(r.nhanVien),
    ten: s(r.ten), dienThoai: phone_(s(r.dienThoai)), diaChi: s(r.diaChi), bienSo: s(r.bienSo),
    anChiCu: s(r.anChiCu), loai: s(r.loai), phi: num_(r.phi), tuNgay: d(r.tuNgay), denNgay: d(r.denNgay)
  };
  if (!/^0\d{8,10}$/.test(o.dienThoai)) o.dienThoai = '';
  if (!o.bienSo && o.anChiCu) o.bienSo = o.anChiCu;        // Con người: dùng số ấn chỉ làm "Số GCN / Số HĐ"
  return o;
}

/** Bộ so khớp tài khoản theo tên / mã bưu cục / điểm bán. */
function ownerMatcher_(accounts) {
  const act = accounts.filter(a => a.trangThai !== STATUS_OFF);
  let dmx = null; try { dmx = dmIndex_(accounts); } catch (e) {}
  const info = act.map(a => ({
    u: a.username,
    names: [a.hoTen].concat(splitList_(a.tenDS)).map(keyOf_).filter(Boolean),
    codes: splitList_(a.maBuuCuc).map(codeStr_),
    points: splitList_(a.diemBan).map(pointCore_),
    dept: a.boPhan ? pointCore_(a.boPhan) : ''
  }));
  // Thứ tự: TAIKHOAN (mã BC + điểm bán đã khai) → DANHMUC → tên NV trong file → Bộ phận ≈ điểm bán
  return function (code, point, staff) {
    code = codeStr_(code);
    const st = keyOf_(staff), pc = pointCore_(point);
    let k = code ? info.filter(x => x.codes.indexOf(code) >= 0) : [];
    if (k.length > 1) {
      const f = k.filter(x => x.points.indexOf(pc) >= 0);
      if (f.length === 1) return { owner: f[0].u, how: 'TAIKHOAN: mã BC + điểm bán' };
    } else if (k.length === 1 && (!k[0].points.length || k[0].points.indexOf(pc) >= 0)) return { owner: k[0].u, how: 'TAIKHOAN: mã bưu cục' };
    const p = pc ? info.filter(x => x.points.indexOf(pc) >= 0 && (!x.codes.length || x.codes.indexOf(code) >= 0)) : [];
    if (p.length === 1) return { owner: p[0].u, how: 'TAIKHOAN: điểm bán' };
    if (dmx) {
      const d = dmx.byPoint[code + '|' + pc];
      if (d) return { owner: d.owner, how: 'DANHMUC', note: d.note };
      const dc = dmx.byCode[code] || [];
      const owners = dc.map(x => x.owner).filter((v, i, a) => a.indexOf(v) === i);
      if (owners.length === 1) return { owner: owners[0], how: 'DANHMUC: mã bưu cục', note: dc[0].note };
    }
    let c = st ? info.filter(x => x.names.indexOf(st) >= 0) : [];
    if (c.length > 1) { const f = c.filter(x => x.dept === pc || x.codes.indexOf(code) >= 0); if (f.length) c = f; }
    if (c.length === 1) return { owner: c[0].u, how: 'Tên NV trong file' };
    const dp = pc ? info.filter(x => x.dept === pc) : [];
    if (dp.length === 1) return { owner: dp[0].u, how: 'Bộ phận' };
    const cand = k.length > 1 ? k : dp.length > 1 ? dp : c;
    if (cand.length > 1) return { owner: '', how: 'Nhiều tài khoản phù hợp', candidates: cand.map(x => x.u) };
    return { owner: '', how: dmx && dmx.list.some(x => x.maBuuCuc === code && pointCore_(x.diemBan) === pc) ? 'DANHMUC: chưa có tài khoản' : 'Chưa khớp' };
  };
}

function groupKey_(r) { return codeStr_(r.maBuuCuc) + '|' + pointCore_(r.diemBan) + '|' + keyOf_(r.nhanVien); }

/** Phân loại từng dòng: new / update / same / renewed / dup / error. */
function analyzeImport_(rows, assign) {
  assign = assign || {};
  const accounts = readAccounts_();
  const valid = {}; accounts.forEach(a => { if (a.trangThai !== STATUS_OFF) valid[a.username] = true; });
  const match = ownerMatcher_(accounts);
  const existing = readRows_();
  const idx = {};
  const put = (k, r) => { if (k && !idx[k]) idx[k] = r; };
  existing.forEach(r => {
    const b = keyOf_(r.bienSo); if (b.length >= 4) put('B:' + b, r);
    const a = keyOf_(r.anChiCu); if (a.length >= 4) put('A:' + a, r);
    if (r.ten && r.denNgay) put('N:' + keyOf_(r.ten) + '|' + r.denNgay, r);
  });
  const seen = {}, groups = {}, items = [];
  rows.forEach((raw, i) => {
    const r = cleanImportRow_(raw);
    const gk = groupKey_(r);
    let g = groups[gk];
    if (!g) {
      const m = match(r.maBuuCuc, r.diemBan, r.nhanVien);
      const chosen = assign[gk] !== undefined ? String(assign[gk]) : null;
      g = groups[gk] = {
        key: gk, maBuuCuc: r.maBuuCuc, diemBan: r.diemBan, nhanVien: r.nhanVien, how: m.how, note: m.note || '', candidates: m.candidates || [],
        auto: m.owner, owner: chosen !== null ? (valid[chosen] ? chosen : '') : m.owner,
        counts: { new: 0, update: 0, same: 0, renewed: 0, dup: 0, error: 0 }, total: 0
      };
    }
    const it = { i: i, r: r, group: gk, action: 'new', reason: '', rowId: '', fill: {} };
    const keys = [];
    const b = keyOf_(r.bienSo); if (b.length >= 4) keys.push('B:' + b);
    const a = keyOf_(r.anChiCu); if (a.length >= 4) { keys.push('A:' + a); keys.push('B:' + a); }
    // họ tên + ngày hết hạn chỉ dùng khi dòng không có biển số / số ấn chỉ (1 người có thể mua nhiều HĐ cùng ngày)
    if (!keys.length && r.ten && r.denNgay) keys.push('N:' + keyOf_(r.ten) + '|' + r.denNgay);
    if (!r.ten) { it.action = 'error'; it.reason = 'Thiếu họ tên khách hàng'; }
    else if (!r.denNgay && !r.tuNgay) { it.action = 'error'; it.reason = 'Thiếu thời hạn bảo hiểm'; }
    else if (keys.some(k => seen[k] !== undefined)) {
      it.action = 'dup'; it.reason = 'Trùng dòng ' + (Number(keys.map(k => seen[k]).filter(x => x !== undefined)[0]) + 1) + ' trong file';
    } else {
      keys.forEach(k => { seen[k] = i; });
      const ex = keys.map(k => idx[k]).filter(Boolean)[0];
      if (ex) {
        it.rowId = ex.id; it.maHD = ex.maHD; it.exTen = ex.ten;
        if (ex.denNgay && r.denNgay && ex.denNgay > r.denNgay) {
          it.action = 'renewed'; it.reason = 'Đã tái tục, hạn mới ' + isoToVn_(ex.denNgay);
        } else {
          const f = {};
          const older = ex.denNgay && r.denNgay && ex.denNgay < r.denNgay;
          if (older) { f.tuNgay = r.tuNgay; f.denNgay = r.denNgay; if (r.phi) f.giaAnChi = r.phi; }
          if (!ex.dienThoai && r.dienThoai) f.dienThoai = r.dienThoai;
          if (!ex.tuNgay && r.tuNgay) f.tuNgay = r.tuNgay;
          if (!ex.denNgay && r.denNgay) f.denNgay = r.denNgay;
          if (!ex.giaAnChi && r.phi) f.giaAnChi = r.phi;
          ['maBuuCuc', 'diemBan', 'diaChi', 'anChiCu'].forEach(k => { if (!ex[k] && r[k]) f[k] = r[k]; });
          if (!ex.nvBan && r.nhanVien) f.nvBan = r.nhanVien;
          if (!ex.owner) f.owner = '@';                     // gán theo nhóm khi ghi
          it.fill = f;
          const real = Object.keys(f).filter(k => k !== 'owner' || g.owner);
          if (real.length) { it.action = 'update'; it.reason = older ? 'Hợp đồng cũ, cập nhật kỳ mới' : 'Bổ sung: ' + real.length + ' thông tin'; }
          else { it.action = 'same'; it.reason = 'Đã có, không thay đổi'; }
        }
      }
    }
    g.counts[it.action]++; g.total++;
    items.push(it);
  });
  return { items: items, groups: Object.keys(groups).map(k => groups[k]) };
}

function importAuth_(token, rows) {
  const acc = auth_(token);
  if (!isAdmin_(acc)) throw new Error('Chỉ quản trị viên được nhập danh sách.');
  if (!Array.isArray(rows) || !rows.length) throw new Error('File không có dòng dữ liệu nào.');
  if (rows.length > IMPORT_MAX) throw new Error('Mỗi lần nhập tối đa ' + IMPORT_MAX + ' dòng.');
  return acc;
}

/** Xem trước, không ghi gì. */
function xemTruocNhap(token, rows, assign) {
  importAuth_(token, rows);
  const a = analyzeImport_(rows, assign);
  const sum = { total: a.items.length, new: 0, update: 0, same: 0, renewed: 0, dup: 0, error: 0, noOwner: 0 };
  const gmap = {}; a.groups.forEach(g => { gmap[g.key] = g; });
  a.items.forEach(it => { sum[it.action]++; if ((it.action === 'new' || it.action === 'update') && !gmap[it.group].owner) sum.noOwner++; });
  return {
    summary: sum, groups: a.groups,
    items: a.items.map(it => ({ i: it.i, group: it.group, action: it.action, reason: it.reason, maHD: it.maHD || '', fill: Object.keys(it.fill) })),
    accounts: readAccounts_().filter(x => x.trangThai !== STATUS_OFF).map(x => ({ username: x.username, hoTen: x.hoTen, maBuuCuc: x.maBuuCuc, diemBan: x.diemBan })),
    statuses: (function () { try { const sh = sheet_(); return statusOptions_(sh, colMap_(sh)); } catch (e) { return []; } })()
  };
}

/**
 * Ghi thật. opts: { assign: {nhóm: username}, nguon: 'DS tái tục T12/2026', trangThai: 'Chưa liên hệ',
 *                   capNhat: true (bổ sung cho HĐ đã có), luuGan: true (lưu mã bưu cục/điểm bán đã chọn vào TAIKHOAN) }
 */
function nhapTaiTuc(token, rows, opts) {
  importAuth_(token, rows);
  opts = opts || {};
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  const res = { added: 0, updated: 0, skipped: 0, firstRow: 0, lastRow: 0, savedMap: 0, errors: [] };
  try {
    ACC_KEYS_ = null;
    const a = analyzeImport_(rows, opts.assign);
    const gmap = {}; a.groups.forEach(g => { gmap[g.key] = g; });
    const sh = sheet_();
    let map = colMap_(sh);
    const need = ['owner', 'maHD'].concat(Object.keys(EXTRA_HEADERS));
    need.forEach(k => {
      if (!map[k]) { addHeader_(sh, k === 'owner' ? OWNER_HEADER : k === 'maHD' ? MAHD_HEADER : EXTRA_HEADERS[k]); map = colMap_(sh); }
    });
    const statuses = map.trangThai ? statusOptions_(sh, map) : [];
    let st = String(opts.trangThai || 'Chưa liên hệ');
    if (statuses.length && statuses.indexOf(st) < 0) st = statuses.filter(x => norm_(x) === norm_(st))[0] || '';
    const nguon = String(opts.nguon || ('Nhập DS tái tục ' + Utilities.formatDate(new Date(), tz_(), 'dd/MM/yyyy'))).slice(0, 120);

    // 1) Hợp đồng mới: ghi theo khối, mỗi cột 1 lần
    const news = a.items.filter(it => it.action === 'new');
    if (news.length) {
      const r0 = lastDataRow_(sh, map) + 1;
      let max = maxId_(map.maHD && sh.getLastRow() > 1 ? sh.getRange(2, map.maHD, sh.getLastRow() - 1, 1).getDisplayValues().map(x => x[0]) : [], 'HD');
      const recs = news.map(it => {
        const r = it.r;
        return {
          loai: r.loai, ten: r.ten, bienSo: r.bienSo, dienThoai: r.dienThoai, trangThai: st,
          tuNgay: r.tuNgay, denNgay: r.denNgay, giaAnChi: r.phi, owner: gmap[it.group].owner || '',
          maHD: 'HD' + pad6_(++max), maBuuCuc: r.maBuuCuc, diemBan: r.diemBan, diaChi: r.diaChi, anChiCu: r.anChiCu, nguon: nguon, nvBan: r.nhanVien
        };
      });
      const tz = tz_();
      const done = [];
      try {
        Object.keys(recs[0]).forEach(k => {
          if (!map[k]) return;
          const vals = recs.map(x => x[k]);
          if (vals.every(v => v === '' || v == null)) return;
          const kind = (k === 'tuNgay' || k === 'denNgay') ? 'date' : k === 'giaAnChi' ? 'num' : TEXT_KEYS.indexOf(k) >= 0 ? 'text' : 'plain';
          bulkColumn_(sh, map[k], r0, vals, kind, tz);
          done.push(map[k]);
        });
      } catch (e) {
        done.concat(Object.keys(map).map(k => map[k])).forEach(c => { try { sh.getRange(r0, c, recs.length, 1).clearContent(); } catch (x) {} });
        const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0];
        throw new Error('Chưa nhập được (đã hoàn tác các dòng mới). ' + String(e && e.message || e).replace(/^Error: /, '') +
          (statuses.length ? ' Trạng thái hợp lệ trên Sheet: ' + statuses.join(', ') + '.' : '') + (head.length ? '' : ''));
      }
      res.added = recs.length; res.firstRow = r0; res.lastRow = r0 + recs.length - 1;
    }

    // 2) Hợp đồng đã có: chỉ bổ sung ô còn trống (hoặc kỳ mới khi HĐ cũ hơn)
    if (opts.capNhat !== false) {
      a.items.filter(it => it.action === 'update').forEach(it => {
        const data = {};
        Object.keys(it.fill).forEach(k => {
          if (k === 'owner') { if (gmap[it.group].owner) data.owner = gmap[it.group].owner; }
          else data[k] = it.fill[k];
        });
        if (!Object.keys(data).length) { res.skipped++; return; }
        try { writeRow_(sh, map, Number(it.rowId), data); res.updated++; }
        catch (e) { res.errors.push('Dòng ' + (it.i + 1) + ' (' + it.r.ten + '): ' + (e && e.message || e)); }
      });
    }
    res.skipped += a.items.filter(it => ['same', 'renewed', 'dup', 'error'].indexOf(it.action) >= 0 || (it.action === 'update' && opts.capNhat === false)).length;

    // 3) Lưu lựa chọn gán tay vào TAIKHOAN để tháng sau tự khớp
    if (opts.luuGan) {
      const accs = readAccounts_(), byU = {}; accs.forEach(x => { byU[x.username] = x; });
      const changed = {};
      a.groups.forEach(g => {
        if (!g.owner || g.owner === g.auto || !byU[g.owner]) return;
        const acc = byU[g.owner];
        const codes = splitList_(acc.maBuuCuc), pts = splitList_(acc.diemBan);
        if (g.maBuuCuc && codes.indexOf(g.maBuuCuc) < 0) { codes.push(g.maBuuCuc); changed[acc.username] = 1; }
        if (g.diemBan && pts.map(keyOf_).indexOf(keyOf_(g.diemBan)) < 0) { pts.push(g.diemBan); changed[acc.username] = 1; }
        acc.maBuuCuc = codes.join(', '); acc.diemBan = pts.join(', ');
      });
      Object.keys(changed).forEach(u => { writeAccount_(byU[u]); res.savedMap++; });
    }
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
  res.rows = getData(token);
  return res;
}

/** Ghi 1 cột cho nhiều dòng liền nhau; Bảng (Table) từ chối thì ghi kiểu gõ tay qua Sheets API. */
function bulkColumn_(sh, col, r0, vals, kind, tz) {
  const rg = sh.getRange(r0, col, vals.length, 1);
  const toDate = v => { if (!v) return ''; const p = String(v).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
  const typed = () => vals.map((v, i) => ({
    cell: sh.getRange(r0 + i, col),
    text: v === '' || v == null ? '' : kind === 'date' ? isoToVn_(v) : kind === 'text' && /^\d/.test(String(v)) ? "'" + v : String(v)
  })).filter(t => t.text !== '');
  const isValErr = e => /xác thực|validation|vi phạm|violates/i.test(String(e && e.message || e));
  try {
    if (kind === 'text') {
      try { rg.setNumberFormat('@'); } catch (e) {}
      rg.setRichTextValues(vals.map(v => [SpreadsheetApp.newRichTextValue().setText(v == null ? '' : String(v)).build()]));
    } else if (kind === 'date') rg.setValues(vals.map(v => [toDate(v)]));
    else if (kind === 'num') rg.setValues(vals.map(v => [v === '' || v == null ? '' : Number(v)]));
    else rg.setValues(vals.map(v => [v == null ? '' : String(v)]));
    SpreadsheetApp.flush();
  } catch (e) {
    const head = sh.getRange(1, col).getDisplayValue();
    if (isValErr(e)) throw new Error('Cột "' + head + '": có giá trị không nằm trong danh sách chọn của Sheet (' + (e && e.message || e) + ').');
    try { typeIntoCells_(sh, typed()); }
    catch (e2) { throw new Error('Không ghi được cột "' + head + '": ' + (e2 && e2.message || e2)); }
  }
}

/* ======================= Đóng phí / gia hạn (tab DONGPHI) ======================= */

const PAY_FIELDS = [
  ['maPhieu',  'Mã phiếu'],
  ['maHD',     'Mã HĐ'],
  ['tuNgay',   'Kỳ từ ngày'],
  ['denNgay',  'Kỳ đến ngày'],
  ['ngayDong', 'Ngày đóng'],
  ['giaAnChi', 'Giá ấn chỉ'],
  ['soTien',   'Số tiền thực thu'],
  ['hinhThuc', 'Hình thức'],
  ['soBienLai','Số biên lai'],
  ['nguoiThu', 'Người thu'],
  ['ghiChu',   'Ghi chú'],
  ['ngayTao',  'Ngày tạo']
];
const PAY_MONEY = ['giaAnChi', 'soTien'];
const PAY_DATE  = ['tuNgay', 'denNgay', 'ngayDong'];

function paySheet_() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sh = ss.getSheetByName(PAY_SHEET);
  if (!sh) {
    sh = ss.insertSheet(PAY_SHEET);
    const h = PAY_FIELDS.map(f => f[1]);
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#0c1f38').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    sh.setColumnWidths(1, h.length, 120);
  }
  return sh;
}

function todayIso_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'); }
function isoToVn_(s) { if (!s) return ''; const p = String(s).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(s); }
function pad6_(n) { return ('000000' + n).slice(-6); }
function maxId_(list, prefix) {
  let m = 0;
  list.forEach(v => { const x = String(v || '').match(new RegExp('^' + prefix + '(\\d+)$')); if (x) m = Math.max(m, Number(x[1])); });
  return m;
}

function readPayments_() {
  const sh = paySheet_();
  const n = sh.getLastRow();
  if (n < 2) return [];
  const tz = tz_();
  return sh.getRange(2, 1, n - 1, PAY_FIELDS.length).getDisplayValues().map((r, i) => {
    const o = { _row: i + 2 };
    PAY_FIELDS.forEach((f, j) => {
      let v = String(r[j] || '').trim();
      if (PAY_DATE.indexOf(f[0]) >= 0) v = iso_(v, tz);
      else if (PAY_MONEY.indexOf(f[0]) >= 0) v = num_(v);
      o[f[0]] = v;
    });
    return o;
  }).filter(o => o.maHD);
}

function appendPayments_(list) {
  if (!list.length) return;
  const sh = paySheet_();
  let max = maxId_(sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues().map(r => r[0]) : [], 'PT');
  const now = Utilities.formatDate(new Date(), tz_(), 'dd/MM/yyyy HH:mm');
  const rows = list.map(p => PAY_FIELDS.map(f => {
    if (f[0] === 'maPhieu') return 'PT' + pad6_(++max);
    if (f[0] === 'ngayTao') return now;
    const v = p[f[0]];
    if (PAY_DATE.indexOf(f[0]) >= 0) return isoToVn_(v);
    if (PAY_MONEY.indexOf(f[0]) >= 0) return (v === null || v === undefined || v === '') ? '' : Number(v);
    return v == null ? '' : String(v);
  }));
  const r0 = Math.max(sh.getLastRow() + 1, 2);
  const rg = sh.getRange(r0, 1, rows.length, PAY_FIELDS.length);
  rg.setNumberFormat('@');
  PAY_MONEY.forEach(k => sh.getRange(r0, PAY_FIELDS.findIndex(f => f[0] === k) + 1, rows.length, 1).setNumberFormat('#,##0'));
  rg.setValues(rows);
}

/** Ghi giá trị cho cả 1 cột (thử cách thường, Bảng chặn thì ghi kiểu gõ tay). */
function writeColumn_(sh, col, startRow, vals) {
  const rg = sh.getRange(startRow, col, vals.length, 1);
  try { rg.setValues(vals.map(v => [v])); SpreadsheetApp.flush(); }
  catch (e) {
    const q = "'" + sh.getName().replace(/'/g, "''") + "'!";
    typeIntoCells_(sh, vals.map((v, i) => ({ cell: sh.getRange(startRow + i, col), text: v })).filter(t => t.text !== ''));
  }
}

/** Gán Mã HĐ cho các dòng chưa có. */
function ensureIds_(sh, map) {
  if (!map.maHD) return 0;
  const n = sh.getLastRow(); if (n < 2) return 0;
  const ids = sh.getRange(2, map.maHD, n - 1, 1).getDisplayValues().map(r => String(r[0]).trim());
  const names = sh.getRange(2, map.ten, n - 1, 1).getDisplayValues().map(r => String(r[0]).trim());
  let max = maxId_(ids, 'HD'), changed = 0;
  const out = ids.map((v, i) => { if (!v && names[i]) { changed++; return 'HD' + pad6_(++max); } return v; });
  if (changed) writeColumn_(sh, map.maHD, 2, out);
  return changed;
}

function nextContractId_(sh, map) {
  const n = sh.getLastRow();
  const ids = map.maHD && n > 1 ? sh.getRange(2, map.maHD, n - 1, 1).getDisplayValues().map(r => r[0]) : [];
  return 'HD' + pad6_(maxId_(ids, 'HD') + 1);
}

/** Lịch sử đóng phí mà người dùng được xem. */
function getPayments(token) {
  const acc = auth_(token);
  const pays = readPayments_();
  if (isAdmin_(acc)) return pays;
  const mine = {};
  getData(token).forEach(r => { if (r.maHD) mine[r.maHD] = true; });
  return pays.filter(p => mine[p.maHD]);
}

/**
 * Ghi nhận đóng phí / gia hạn:
 *  1) thêm 1 dòng vào DONGPHI (lịch sử)
 *  2) cập nhật kỳ hiện hành (Từ ngày, Đến ngày, giá, trạng thái) trên chính dòng hợp đồng ở DATAS
 */
function recordPayment(token, p) {
  const acc = auth_(token);
  p = p || {};
  if (!p.tuNgay) throw new Error('Cần nhập kỳ từ ngày.');
  if (p.denNgay && p.denNgay < p.tuNgay) throw new Error('Kỳ đến ngày phải sau kỳ từ ngày.');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = sheet_(); let map = colMap_(sh);
    const r = Number(p.row);
    checkRow_(sh, map, r, p.expect);
    if (!isAdmin_(acc)) checkOwner_(sh, map, r, acc);
    if (!map.maHD) { addHeader_(sh, MAHD_HEADER); map = colMap_(sh); }
    let ma = String(sh.getRange(r, map.maHD).getDisplayValue()).trim();
    if (!ma) { ma = nextContractId_(sh, map); writeRow_(sh, map, r, { maHD: ma }); }
    const upd = { tuNgay: p.tuNgay, denNgay: p.denNgay || '' };
    if (p.trangThai) upd.trangThai = p.trangThai;
    if (p.giaAnChi !== null && p.giaAnChi !== undefined && p.giaAnChi !== '') upd.giaAnChi = p.giaAnChi;
    if (p.soTien !== null && p.soTien !== undefined && p.soTien !== '') upd.giaThucMua = p.soTien;
    writeRow_(sh, map, r, upd);
    SpreadsheetApp.flush();
    appendPayments_([{ maHD: ma, tuNgay: p.tuNgay, denNgay: p.denNgay, ngayDong: p.ngayDong || todayIso_(),
      giaAnChi: p.giaAnChi, soTien: p.soTien, hinhThuc: p.hinhThuc, soBienLai: p.soBienLai,
      nguoiThu: acc.username, ghiChu: p.ghiChu }]);
  } finally { lock.releaseLock(); }
  return { rows: getData(token), payments: getPayments(token) };
}

/** Xoá 1 phiếu thu (Quản trị). Không tự đổi lại kỳ hiện hành trong DATAS. */
function deletePayment(token, maPhieu) {
  const acc = auth_(token);
  if (!isAdmin_(acc)) throw new Error('Chỉ quản trị viên được xoá phiếu thu.');
  const p = readPayments_().filter(x => x.maPhieu === maPhieu)[0];
  if (!p) throw new Error('Không tìm thấy phiếu ' + maPhieu + '. Bấm "Tải lại".');
  paySheet_().deleteRow(p._row);
  return getPayments(token);
}

/**
 * CHẠY 1 LẦN trong trình soạn Apps Script (nhớ tạo bản sao Sheet trước):
 * gộp các dòng trùng hợp đồng trong DATAS (do gia hạn / đóng phí kiểu cũ),
 * giữ dòng mới nhất, chuyển các kỳ cũ sang tab DONGPHI.
 */
function chuyenDoiDongPhi() {
  ensure_();
  const sh = sheet_(); let map = colMap_(sh);
  ensureIds_(sh, map);
  const rows = readRows_();
  const svcs = {}; readServices_().map(publicSvc_).forEach(s => svcs[s.ten] = s);
  const yearly = t => svcs[t] ? svcs[t].cachTinh === SVC_MODE_YEARLY : t === 'BHNT';
  const bought = r => r.trangThai === 'Đã mua' || r.trangThai === 'Đã nộp';
  const keyOf = r => {
    const p = norm_(r.bienSo).replace(/[^a-z0-9]/g, '');
    if (p) return r.loai + '|' + p;
    if (yearly(r.loai) && r.dienThoai) return r.loai + '|' + r.dienThoai + '|' + norm_(r.ten);
    return 'row' + r.id;
  };
  const dateOf = r => (yearly(r.loai) ? r.tuNgay : (r.denNgay || r.tuNgay)) || '';
  const groups = {};
  rows.forEach(r => (groups[keyOf(r)] = groups[keyOf(r)] || []).push(r));

  const seen = {}; readPayments_().forEach(p => seen[p.maHD + '|' + p.tuNgay] = true);
  const pays = [], del = [];
  Object.keys(groups).forEach(k => {
    const list = groups[k].sort((a, b) => dateOf(a) < dateOf(b) ? -1 : dateOf(a) > dateOf(b) ? 1 : Number(a.id) - Number(b.id));
    const keep = list[list.length - 1];
    list.forEach(r => {
      if (r !== keep) del.push(Number(r.id));
      if (bought(r) && r.tuNgay && !seen[keep.maHD + '|' + r.tuNgay]) {
        seen[keep.maHD + '|' + r.tuNgay] = true;
        pays.push({ maHD: keep.maHD, tuNgay: r.tuNgay, denNgay: r.denNgay, ngayDong: r.tuNgay,
          giaAnChi: r.giaAnChi, soTien: r.giaThucMua, nguoiThu: r.owner,
          ghiChu: (r === keep ? 'Chuyển đổi: kỳ hiện hành' : 'Chuyển đổi từ dòng ' + r.id) + (r.ghiChu ? ' · ' + r.ghiChu : '') });
      }
    });
  });
  pays.sort((a, b) => a.ngayDong < b.ngayDong ? -1 : 1);
  appendPayments_(pays);
  del.sort((a, b) => b - a).forEach(r => sh.deleteRow(r));
  SpreadsheetApp.flush();
  Logger.log('Đã chuyển %s kỳ phí sang DONGPHI, gộp/xoá %s dòng trùng trong DATAS.', pays.length, del.length);
  return { phieu: pays.length, xoa: del.length };
}


/* ======================= Quên mật khẩu: yêu cầu hỗ trợ ======================= */

/** Gọi từ màn đăng nhập (chưa đăng nhập). Ghi nhận yêu cầu để admin thấy trong trang Tài khoản. */
function requestReset(username, device) {
  const u = String(username || '').trim().toLowerCase();
  if (!u) throw new Error('Nhập tên đăng nhập trước khi bấm Quên mật khẩu.');
  if (!/^[\w.@+-]{1,60}$/.test(u)) throw new Error('Tên đăng nhập không hợp lệ.');
  const cache = CacheService.getScriptCache();
  if (cache.get('RR_' + u)) return { ok: true, repeat: true };      // chống bấm liên tục: 5 phút / tài khoản
  cache.put('RR_' + u, '1', 300);
  const acc = readAccounts_().filter(a => a.username.toLowerCase() === u)[0];
  const list = readResetReqs_().filter(x => x.u.toLowerCase() !== u);
  list.unshift({ u: acc ? acc.username : u, ten: acc ? acc.hoTen : '', boPhan: acc ? acc.boPhan : '', found: !!acc,
    at: Utilities.formatDate(new Date(), tz_(), 'dd/MM/yyyy HH:mm'), tb: String(device || '').slice(0, 20) });
  PropertiesService.getScriptProperties().setProperty('RESET_REQ', JSON.stringify(list.slice(0, 30)));
  let sent = false, err = '';
  if (zbotCfg_().token && zbotCfg_().chat) {
    const cfg = readCfg_(), now = list[0];
    const text = ['🔑 YÊU CẦU HỖ TRỢ MẬT KHẨU' + (cfg.tenDonVi ? ' – ' + cfg.tenDonVi : ''),
      'Tài khoản: ' + now.u + (acc ? '' : ' (không có trong hệ thống)'),
      acc ? 'Nhân viên: ' + (acc.hoTen || '') + (acc.boPhan ? ' · ' + acc.boPhan : '') : '',
      acc && acc.dienThoai ? 'Điện thoại: ' + acc.dienThoai : '',
      'Thời gian: ' + now.at + ' · ' + (now.tb || ''),
      'Xử lý: mở app → Tài khoản → Đặt lại mật khẩu'].filter(Boolean).join('\n');
    try { zbotSend_(text); sent = true; } catch (e) { err = String(e && e.message || e); }
  }
  return { ok: true, sent: sent, botError: err };
}

/* ---------- Zalo Bot (bot.zaloplatforms.com): gửi tin tự động vào nhóm / chat ---------- */
const ZBOT_HOSTS = ['https://bot-api.zaloplatforms.com', 'https://bot-api.zapps.me'];

function zbotCfg_() {
  const p = PropertiesService.getScriptProperties();
  return { token: p.getProperty('ZBOT_TOKEN') || '', chat: p.getProperty('ZBOT_CHAT') || '', chatName: p.getProperty('ZBOT_CHATNAME') || '' };
}

function zbotCall_(method, body, token) {
  token = token || zbotCfg_().token;
  if (!token) throw new Error('Chưa khai báo token Zalo Bot.');
  let last = '';
  for (let i = 0; i < ZBOT_HOSTS.length; i++) {
    try {
      const res = UrlFetchApp.fetch(ZBOT_HOSTS[i] + '/bot' + token + '/' + method, {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true, payload: JSON.stringify(body || {})
      });
      const txt = res.getContentText();
      let j = null; try { j = JSON.parse(txt); } catch (e) {}
      if (j && j.ok) return j.result;
      last = (j && (j.description || j.message)) || ('HTTP ' + res.getResponseCode());
      if (res.getResponseCode() === 401 || /unauthor|invalid token/i.test(last)) break;
    } catch (e) { last = String(e && e.message || e); }
  }
  throw new Error('Zalo Bot: ' + last);
}

function zbotSend_(text, chat, token) {
  return zbotCall_('sendMessage', { chat_id: chat || zbotCfg_().chat, text: String(text).slice(0, 2000) }, token);
}

/** Admin: xem cấu hình bot (token che bớt). */
function getZaloBot(token) {
  const acc = auth_(token);
  if (!isAdmin_(acc)) throw new Error('Chỉ quản trị viên.');
  const z = zbotCfg_();
  return { hasToken: !!z.token, tokenMask: z.token ? z.token.slice(0, 6) + '…' + z.token.slice(-4) : '', chat: z.chat, chatName: z.chatName };
}

/** Admin: lưu token (để trống = giữ token cũ) và chat_id nhận tin. */
function saveZaloBot(token, botToken, chat, chatName) {
  const acc = auth_(token);
  if (!isAdmin_(acc)) throw new Error('Chỉ quản trị viên.');
  const p = PropertiesService.getScriptProperties();
  botToken = String(botToken || '').trim();
  if (botToken === '-') { p.deleteProperty('ZBOT_TOKEN'); p.deleteProperty('ZBOT_CHAT'); p.deleteProperty('ZBOT_CHATNAME'); CacheService.getScriptCache().remove('CFG_PUBLIC'); return getZaloBot(token); }
  if (botToken) {
    if (!/^[\w:.-]{10,300}$/.test(botToken)) throw new Error('Token Zalo Bot không hợp lệ.');
    zbotCall_('getMe', {}, botToken);                 // kiểm tra token trước khi lưu
    p.setProperty('ZBOT_TOKEN', botToken);
  }
  p.setProperty('ZBOT_CHAT', String(chat || '').trim());
  p.setProperty('ZBOT_CHATNAME', String(chatName || '').trim().slice(0, 80));
  CacheService.getScriptCache().remove('CFG_PUBLIC');
  return getZaloBot(token);
}

/** Admin: lấy các cuộc trò chuyện vừa nhắn cho bot (để chọn chat_id của nhóm / cá nhân). */
function findZaloChats(token, botToken) {
  const acc = auth_(token);
  if (!isAdmin_(acc)) throw new Error('Chỉ quản trị viên.');
  const r = zbotCall_('getUpdates', { timeout: 1 }, String(botToken || '').trim() || undefined);
  const list = [].concat(r || []).map(u => (u && (u.message || u.result && u.result.message || u)) || {})
    .map(m => m.chat ? { id: String(m.chat.id), ten: m.chat.title || m.chat.display_name || m.chat.name || (m.from && (m.from.display_name || m.from.name)) || '', loai: m.chat.chat_type || m.chat.type || '' } : null)
    .filter(Boolean);
  const seen = {}; return list.filter(x => seen[x.id] ? false : (seen[x.id] = true));
}

/** Admin: gửi tin thử. */
function testZaloBot(token, botToken, chat) {
  const acc = auth_(token);
  if (!isAdmin_(acc)) throw new Error('Chỉ quản trị viên.');
  const z = zbotCfg_();
  const ch = String(chat || '').trim() || z.chat;
  if (!ch) throw new Error('Chưa có Chat ID nhận tin.');
  zbotSend_('✅ Tin thử từ ' + (readCfg_().tenDonVi || 'Sổ Khách hàng') + ': nhóm này sẽ nhận yêu cầu hỗ trợ mật khẩu.', ch, String(botToken || '').trim() || z.token);
  return true;
}

function readResetReqs_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('RESET_REQ') || '[]'); } catch (e) { return []; }
}
function dropResetReq_(username) {
  const list = readResetReqs_().filter(x => x.u !== username);
  PropertiesService.getScriptProperties().setProperty('RESET_REQ', JSON.stringify(list));
}
function listResetRequests(token) {
  const acc = auth_(token);
  return isAdmin_(acc) ? readResetReqs_() : [];
}
function clearResetRequest(token, username) {
  const acc = auth_(token);
  if (!isAdmin_(acc)) throw new Error('Chỉ quản trị viên được xử lý yêu cầu hỗ trợ.');
  dropResetReq_(username);
  return readResetReqs_();
}

/* ======================= Cấu hình đơn vị ======================= */

// Phiên bản mã nguồn: phải trùng APP_VER trong Index (cảnh báo khi chỉ dán 1 trong 2 file)
const SERVER_VER = '2026.12.07-d';
// Nơi đăng phiên bản mới (GitHub Pages) và mã nguồn để cập nhật
const UPDATE_URL = 'https://nhatgiang2004.github.io/QACODE/baohiem/version.json';
const SOURCE_URL = 'https://raw.githubusercontent.com/nhatgiang2004/QACODE/main/baohiem/src/';

const CFG_KEYS = ['tenDonVi', 'tenNgan', 'khauHieu', 'diaChi', 'hotline', 'email', 'maSoThue', 'website', 'mauChuDao', 'zaloAdmin', 'zaloTen', 'zaloNhom'];
const CFG_LABELS = {
  tenDonVi: 'Tên đơn vị', tenNgan: 'Tên viết tắt', khauHieu: 'Khẩu hiệu / mô tả', diaChi: 'Địa chỉ',
  hotline: 'Hotline', email: 'Email', maSoThue: 'Mã số thuế', website: 'Website', mauChuDao: 'Màu chủ đạo', zaloAdmin: 'Zalo admin tiếp nhận hỗ trợ', zaloTen: 'Tên người tiếp nhận', zaloNhom: 'Link nhóm Zalo hỗ trợ', logo: 'Logo (ảnh mã hoá)'
};
const LOGO_CHUNK = 45000;   // mỗi ô Sheet chứa tối đa 50.000 ký tự

function cfgSheet_() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sh = ss.getSheetByName(CFG_SHEET);
  if (!sh) {
    sh = ss.insertSheet(CFG_SHEET);
    sh.getRange(1, 1, 1, 3).setValues([['Khoá', 'Giá trị', 'Mô tả']]).setFontWeight('bold')
      .setBackground('#0c1f38').setFontColor('#ffffff');
    sh.getRange(2, 1, 200, 2).setNumberFormat('@');
    const rows = CFG_KEYS.map(k => [k, k === 'tenDonVi' ? 'Tái tục Bảo hiểm' : k === 'tenNgan' ? 'Sổ Khách hàng' : k === 'khauHieu' ? 'Quản lý bảo hiểm' : '', CFG_LABELS[k]]);
    sh.getRange(2, 1, rows.length, 3).setValues(rows);
    sh.setFrozenRows(1);
    sh.setColumnWidth(1, 140); sh.setColumnWidth(2, 360); sh.setColumnWidth(3, 200);
  }
  return sh;
}

function readCfg_() {
  const sh = cfgSheet_();
  const n = sh.getLastRow();
  const out = {};
  if (n < 2) return out;
  const v = sh.getRange(2, 1, n - 1, 2).getValues();
  const logo = [];
  v.forEach(r => {
    const k = String(r[0] || '').trim(); if (!k) return;
    const m = k.match(/^logo_(\d+)$/);
    if (m) logo[Number(m[1])] = String(r[1] || '');
    else out[k] = String(r[1] == null ? '' : r[1]);
  });
  out.logo = logo.join('');
  return out;
}

/** Dùng cho màn đăng nhập: không cần đăng nhập. */
function getPublicConfig() {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('CFG_PUBLIC');
  if (hit) return JSON.parse(hit);
  const cfg = readCfg_();
  const pub = {};
  CFG_KEYS.forEach(k => pub[k] = cfg[k] || '');
  pub.logo = cfg.logo || '';
  const zb = zbotCfg_(); pub.botOn = !!(zb.token && zb.chat); pub.botName = zb.chatName || '';
  const s = JSON.stringify(pub);
  if (s.length < 95000) cache.put('CFG_PUBLIC', s, 3600);
  return pub;
}

function saveConfig(token, cfg) {
  const acc = auth_(token);
  if (!isAdmin_(acc)) throw new Error('Chỉ quản trị viên được sửa cấu hình đơn vị.');
  cfg = cfg || {};
  if (!String(cfg.tenDonVi || '').trim()) throw new Error('Tên đơn vị không được để trống.');
  const logo = String(cfg.logo || '');
  const isData = /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(logo);
  const isUrl  = /^https:\/\/[^\s"'<>]{4,1500}$/.test(logo);   // link ảnh logo dán trực tiếp
  if (logo && !isData && !isUrl) throw new Error('Logo phải là ảnh PNG, JPG, WEBP, SVG hoặc một link ảnh bắt đầu bằng https.');
  if (logo.length > 400000) throw new Error('Logo quá lớn. Hãy chọn ảnh nhỏ hơn.');
  // Bố cục màu: "t:<mã bộ màu>" | "c:#nền menu,#màu nhấn" (tuỳ chỉnh) | "#rrggbb" (bản cũ: chỉ màu nhấn)
  if (cfg.mauChuDao && !/^(t:[a-z0-9-]{1,24}|c:#[0-9a-fA-F]{6},#[0-9a-fA-F]{6}|#[0-9a-fA-F]{6})$/.test(cfg.mauChuDao)) throw new Error('Bố cục màu không hợp lệ.');
  cfg.zaloAdmin = String(cfg.zaloAdmin || '').replace(/[^\d]/g, '').replace(/^84/, '0');
  cfg.zaloNhom = String(cfg.zaloNhom || '').trim();
  if (cfg.zaloNhom && !/^https:\/\/zalo\.me\/g\/[\w-]{4,}$/.test(cfg.zaloNhom.replace(/\/$/, ''))) throw new Error('Link nhóm Zalo phải có dạng https://zalo.me/g/xxxxxx (lấy trong Zalo: nhóm → Tuỳ chọn → Link tham gia nhóm).');
  cfg.zaloNhom = cfg.zaloNhom.replace(/\/$/, '');
  if (cfg.zaloAdmin && !/^0\d{9,10}$/.test(cfg.zaloAdmin)) throw new Error('Số Zalo admin phải là số điện thoại 10–11 chữ số (VD: 0912345678).');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const sh = cfgSheet_();
    const rows = CFG_KEYS.map(k => [k, String(cfg[k] == null ? '' : cfg[k]).trim(), CFG_LABELS[k]]);
    for (let i = 0; i * LOGO_CHUNK < logo.length; i++) rows.push(['logo_' + i, logo.substr(i * LOGO_CHUNK, LOGO_CHUNK), i ? '' : CFG_LABELS.logo]);
    const last = sh.getLastRow();
    if (last > 1) sh.getRange(2, 1, last - 1, 3).clearContent();
    sh.getRange(2, 1, rows.length, 3).setNumberFormat('@').setValues(rows);
    CacheService.getScriptCache().remove('CFG_PUBLIC');
  } finally { lock.releaseLock(); }
  return getPublicConfig();
}

/* ======================= Danh mục dịch vụ ======================= */

const SVC_FIELDS = [
  ['ten',      'Tên dịch vụ'],
  ['nhom',     'Nhóm'],
  ['cachTinh', 'Cách tính hạn'],          // "Theo ngày hết hạn" | "Đóng phí hằng năm"
  ['thoiHan',  'Thời hạn mặc định (tháng)'],
  ['nhanSo',   'Nhãn ô số'],
  ['bieuTuong','Biểu tượng'],
  ['mau',      'Màu'],
  ['vietHoa',  'Viết hoa ô số'],
  ['thuTu',    'Thứ tự'],
  ['trangThai','Trạng thái']              // "Đang dùng" | "Ngừng"
];
const SVC_MODE_EXPIRE = 'Theo ngày hết hạn';
const SVC_MODE_YEARLY = 'Đóng phí hằng năm';
const SVC_ICONS = ['car', 'moto', 'truck', 'user', 'heart', 'home', 'plane', 'ship', 'briefcase', 'shield', 'doc'];
const SVC_DEFAULTS = [
  { ten: 'Ô tô',      nhom: 'Phương tiện', cachTinh: SVC_MODE_EXPIRE, thoiHan: '12', nhanSo: 'Biển số xe',     bieuTuong: 'car',   mau: '#0d8a8f', vietHoa: 'Có', thuTu: '1', trangThai: 'Đang dùng' },
  { ten: 'Xe máy',    nhom: 'Phương tiện', cachTinh: SVC_MODE_EXPIRE, thoiHan: '12', nhanSo: 'Biển số xe',     bieuTuong: 'moto',  mau: '#2f5bd3', vietHoa: 'Có', thuTu: '2', trangThai: 'Đang dùng' },
  { ten: 'Con người', nhom: 'Con người',   cachTinh: SVC_MODE_EXPIRE, thoiHan: '12', nhanSo: 'Số GCN / Số HĐ', bieuTuong: 'user',  mau: '#b23a5f', vietHoa: '',   thuTu: '3', trangThai: 'Đang dùng' },
  { ten: 'BHNT',      nhom: 'Nhân thọ',    cachTinh: SVC_MODE_YEARLY, thoiHan: '12', nhanSo: 'Số hợp đồng',    bieuTuong: 'heart', mau: '#c27a12', vietHoa: '',   thuTu: '4', trangThai: 'Đang dùng' }
];

function svcSheet_() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sh = ss.getSheetByName(SVC_SHEET);
  if (!sh) {
    sh = ss.insertSheet(SVC_SHEET);
    const h = SVC_FIELDS.map(f => f[1]);
    sh.getRange(2, 1, 500, h.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#0c1f38').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    sh.getRange(2, 1, SVC_DEFAULTS.length, h.length).setValues(SVC_DEFAULTS.map(s => SVC_FIELDS.map(f => s[f[0]] || '')));
  }
  return sh;
}

function readServices_() {
  const sh = svcSheet_();
  const n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, SVC_FIELDS.length).getDisplayValues().map((r, i) => {
    const o = { _row: i + 2 };
    SVC_FIELDS.forEach((f, j) => o[f[0]] = String(r[j] || '').trim());
    return o;
  }).filter(o => o.ten);
}

function publicSvc_(s) {
  return {
    ten: s.ten, nhom: s.nhom, cachTinh: s.cachTinh === SVC_MODE_YEARLY ? SVC_MODE_YEARLY : SVC_MODE_EXPIRE,
    thoiHan: Number(s.thoiHan) || 12, nhanSo: s.nhanSo || 'Số GCN / Số HĐ',
    bieuTuong: SVC_ICONS.indexOf(s.bieuTuong) >= 0 ? s.bieuTuong : 'doc',
    mau: /^#[0-9a-fA-F]{6}$/.test(s.mau) ? s.mau : '#64748b', vietHoa: s.vietHoa === 'Có',
    thuTu: Number(s.thuTu) || 99, dangDung: s.trangThai !== 'Ngừng'
  };
}

/** Danh mục dịch vụ kèm số hợp đồng đang dùng mỗi dịch vụ. */
function getServices(token) {
  const acc = auth_(token);
  const list = readServices_().map(publicSvc_);
  if (isAdmin_(acc)) {
    const cnt = {};
    readRows_().forEach(r => cnt[r.loai] = (cnt[r.loai] || 0) + 1);
    list.forEach(s => s.soHD = cnt[s.ten] || 0);
    // loại có trong DATAS nhưng chưa có trong danh mục
    Object.keys(cnt).filter(t => t && !list.some(s => s.ten === t))
      .forEach(t => list.push(Object.assign(publicSvc_({ ten: t, trangThai: 'Đang dùng' }), { soHD: cnt[t], chuaKhaiBao: true })));
  }
  return list.sort((a, b) => a.thuTu - b.thuTu || a.ten.localeCompare(b.ten));
}

/** Thêm / sửa dịch vụ. Đổi tên sẽ cập nhật luôn cột "Loại phương tiện" trong DATAS. */
function saveService(token, s, oldName) {
  const acc = auth_(token);
  if (!isAdmin_(acc)) throw new Error('Chỉ quản trị viên được sửa danh mục dịch vụ.');
  s = s || {};
  const ten = String(s.ten || '').trim();
  if (!ten) throw new Error('Tên dịch vụ không được để trống.');
  if (ten.length > 40) throw new Error('Tên dịch vụ tối đa 40 ký tự.');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  let renamed = 0;
  try {
    const list = readServices_();
    const cur = oldName ? list.filter(x => x.ten === oldName)[0] : null;
    if (list.some(x => x !== cur && norm_(x.ten) === norm_(ten))) throw new Error('Dịch vụ "' + ten + '" đã có trong danh mục.');
    const th = Math.round(Number(s.thoiHan));
    const rec = {
      ten: ten, nhom: String(s.nhom || '').trim(),
      cachTinh: s.cachTinh === SVC_MODE_YEARLY ? SVC_MODE_YEARLY : SVC_MODE_EXPIRE,
      thoiHan: String(th >= 1 && th <= 120 ? th : 12),
      nhanSo: String(s.nhanSo || '').trim() || 'Số GCN / Số HĐ',
      bieuTuong: SVC_ICONS.indexOf(s.bieuTuong) >= 0 ? s.bieuTuong : 'doc',
      mau: /^#[0-9a-fA-F]{6}$/.test(s.mau) ? s.mau : '#64748b',
      vietHoa: s.vietHoa ? 'Có' : '',
      thuTu: String(Number(s.thuTu) || (list.length + 1)),
      trangThai: s.dangDung === false ? 'Ngừng' : 'Đang dùng'
    };
    const sh = svcSheet_();
    const r = cur ? cur._row : Math.max(sh.getLastRow() + 1, 2);
    sh.getRange(r, 1, 1, SVC_FIELDS.length).setNumberFormat('@').setValues([SVC_FIELDS.map(f => rec[f[0]])]);
    if (oldName && oldName !== ten) {           // đổi tên: cập nhật DATAS
      const ds = sheet_(), map = colMap_(ds);
      if (map.loai && ds.getLastRow() > 1) {
        const rg = ds.getRange(2, map.loai, ds.getLastRow() - 1, 1);
        const vals = rg.getValues();
        vals.forEach((v, i) => { if (String(v[0]).trim() === oldName) { ds.getRange(i + 2, map.loai).setValue(ten); renamed++; } });
      }
    }
  } finally { lock.releaseLock(); }
  return { services: getServices(token), renamed: renamed };
}

/** Xoá dịch vụ khỏi danh mục (chỉ khi không còn hợp đồng nào dùng). */
function deleteService(token, name) {
  const acc = auth_(token);
  if (!isAdmin_(acc)) throw new Error('Chỉ quản trị viên được sửa danh mục dịch vụ.');
  const used = readRows_().filter(r => r.loai === name).length;
  if (used) throw new Error('Còn ' + used + ' hợp đồng dùng dịch vụ "' + name + '". Hãy chọn "Ngừng dùng" thay vì xoá.');
  const cur = readServices_().filter(x => x.ten === name)[0];
  if (cur) svcSheet_().deleteRow(cur._row);
  return getServices(token);
}

/* ======================= Hàm phụ: phiên & tài khoản ======================= */

function auth_(token, allowMustChange) {
  if (!token) throw new Error('AUTH: Vui lòng đăng nhập.');
  const cache = CacheService.getScriptCache();
  let s = cache.get('S_' + token);
  if (!s) {
    s = PropertiesService.getScriptProperties().getProperty('S_' + token);
    if (s) cache.put('S_' + token, s, 600);
  }
  if (!s) throw new Error('AUTH: Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.');
  const o = JSON.parse(s);
  if (o.exp < Date.now()) { logout(token); throw new Error('AUTH: Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.'); }
  const acc = readAccounts_().filter(a => a.username === o.u)[0];
  if (!acc) { logout(token); throw new Error('AUTH: Tài khoản không còn tồn tại.'); }
  if (acc.trangThai === STATUS_OFF) { logout(token); throw new Error('AUTH: Tài khoản đã bị khoá.'); }
  return acc;
}

function cleanSessions_() {
  const props = PropertiesService.getScriptProperties();
  const all = props.getProperties();
  const now = Date.now();
  Object.keys(all).forEach(k => {
    if (k.indexOf('S_') !== 0) return;
    try { if (JSON.parse(all[k]).exp < now) props.deleteProperty(k); } catch (e) { props.deleteProperty(k); }
  });
}

function isAdmin_(acc) { return acc && acc.vaiTro === ROLE_ADMIN; }

function publicUser_(a) {
  return {
    username: a.username, hoTen: a.hoTen, vaiTro: a.vaiTro || ROLE_STAFF, boPhan: a.boPhan,
    soTaiKhoan: a.soTaiKhoan, nganHang: a.nganHang, chuTaiKhoan: a.chuTaiKhoan,
    dienThoai: a.dienThoai, email: a.email, trangThai: a.trangThai || STATUS_ON,
    ngayTao: a.ngayTao, lanCuoi: a.lanCuoi,
    maBuuCuc: a.maBuuCuc || '', diemBan: a.diemBan || '', tenDS: a.tenDS || '',
    isAdmin: a.vaiTro === ROLE_ADMIN, mustChange: false
  };
}

function hash_(password, salt) {
  let h = salt + '|' + password;
  for (let i = 0; i < 200; i++) {
    const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h, Utilities.Charset.UTF_8);
    h = bytes.map(b => ('0' + (b & 0xff).toString(16)).slice(-2)).join('');
  }
  return h;
}

function setPassword_(acc, pw) {
  acc.salt = Utilities.getUuid().replace(/-/g, '');
  acc.hash = hash_(String(pw), acc.salt);
}

function checkPassword_(pw) {
  // Không ràng buộc độ dài hay loại ký tự, chỉ cần không để trống
  if (!String(pw || '').length) throw new Error('Mật khẩu không được để trống.');
}

function clean_(k, v) {
  v = String(v == null ? '' : v).trim();
  if (k === 'soTaiKhoan') {
    v = v.replace(/[\s.-]/g, '');
    if (v && !/^\d{6,20}$/.test(v)) throw new Error('Số tài khoản ngân hàng chỉ gồm 6–20 chữ số.');
  }
  if (k === 'chuTaiKhoan') v = v.toUpperCase();
  if (k === 'maBuuCuc') v = splitList_(v).map(x => x.replace(/\s+/g, '')).join(', ');
  if (k === 'diemBan' || k === 'tenDS') v = splitList_(v).join(', ');
  if (k === 'dienThoai') v = v.replace(/[^\d+]/g, '');
  if (k === 'email' && v && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) throw new Error('Email không hợp lệ.');
  return v;
}

function accSheet_() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let sh = ss.getSheetByName(ACC_SHEET);
  if (!sh) {
    sh = ss.insertSheet(ACC_SHEET);
    const h = ACC_FIELDS.map(f => f[1]);
    sh.getRange(2, 1, 1000, h.length).setNumberFormat('@');
    sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold')
      .setBackground('#0c1f38').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    sh.setColumnWidths(1, h.length, 140);
  } else if (sh.getLastColumn() < ACC_FIELDS.length) {
    // bảng cũ: bổ sung tiêu đề các cột mới (Mã bưu cục, Điểm bán, Tên trên DS tỉnh)
    const c0 = sh.getLastColumn() + 1, add = ACC_FIELDS.slice(c0 - 1).map(f => f[1]);
    sh.getRange(1, c0, 1, add.length).setValues([add]).setFontWeight('bold').setBackground('#0c1f38').setFontColor('#ffffff');
    sh.getRange(2, c0, Math.max(sh.getMaxRows() - 1, 1), add.length).setNumberFormat('@');
  }
  return sh;
}

function readAccounts_() {
  const sh = accSheet_();
  const n = sh.getLastRow();
  if (n < 2) return [];
  const v = sh.getRange(2, 1, n - 1, ACC_FIELDS.length).getDisplayValues();
  return v.map((r, i) => {
    const o = { _row: i + 2 };
    ACC_FIELDS.forEach((f, j) => { o[f[0]] = String(r[j] || '').trim(); });
    return o;
  }).filter(o => o.username);
}

function writeAccount_(acc) {
  const sh = accSheet_();
  const r = acc._row || Math.max(sh.getLastRow() + 1, 2);
  const vals = [ACC_FIELDS.map(f => (acc[f[0]] == null ? '' : String(acc[f[0]])))];
  sh.getRange(r, 1, 1, ACC_FIELDS.length).setNumberFormat('@').setValues(vals);
  acc._row = r;
}

function ensure_() {
  const accounts = readAccounts_();
  if (!accounts.some(a => a.vaiTro === ROLE_ADMIN)) {
    const acc = {
      username: DEFAULT_ADMIN_USER, hoTen: 'Quản trị viên', vaiTro: ROLE_ADMIN, boPhan: 'Ban quản lý',
      trangThai: STATUS_ON, doiMatKhau: '', ngayTao: Utilities.formatDate(new Date(), tz_(), 'dd/MM/yyyy')
    };
    const existing = accounts.filter(a => a.username === DEFAULT_ADMIN_USER)[0];
    if (existing) Object.assign(existing, { vaiTro: ROLE_ADMIN, trangThai: STATUS_ON, doiMatKhau: '' });
    setPassword_(existing || acc, DEFAULT_ADMIN_PASS);
    writeAccount_(existing || acc);
  }
  const sh = sheet_();
  const map = colMap_(sh);
  if (!map.owner) addHeader_(sh, OWNER_HEADER);
  if (!colMap_(sh).maHD) addHeader_(sh, MAHD_HEADER);
  try { ensureIds_(sh, colMap_(sh)); } catch (e) {}
  paySheet_();
}

function tz_() { return SpreadsheetApp.openById(SHEET_ID).getSpreadsheetTimeZone(); }

/* ======================= Hàm phụ: tab DATAS ======================= */

function sheet_() {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  const sh = ss.getSheets().filter(s => s.getSheetId() === SHEET_GID)[0];
  if (!sh) throw new Error('Không tìm thấy tab DATAS (gid ' + SHEET_GID + ').');
  return sh;
}

function norm_(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim();
}

function colMap_(sh) {
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(norm_);
  const map = {}, used = {};
  Object.keys(HEADERS).forEach(k => {
    for (const n of HEADERS[k]) {
      const i = head.indexOf(n);
      if (i >= 0 && !used[i]) { map[k] = i + 1; used[i] = true; break; }
    }
  });
  if (!map.ten) throw new Error('Không thấy cột "Người đăng ký" ở dòng 1 của tab DATAS.');
  return map;
}

function addHeader_(sh, title) {
  const c = sh.getLastColumn() + 1;
  sh.getRange(1, c).setValue(title).setFontWeight('bold');
}

function readRows_() {
  const sh = sheet_();
  const map = colMap_(sh);
  const tz = sh.getParent().getSpreadsheetTimeZone();
  const lastRow = sh.getLastRow();
  if (lastRow < 2) return [];
  const lastCol = sh.getLastColumn();
  const range = sh.getRange(2, 1, lastRow - 1, lastCol);
  const values = range.getValues();
  const display = range.getDisplayValues();
  const linkRich = map.link ? sh.getRange(2, map.link, lastRow - 1, 1).getRichTextValues() : null;

  const out = [];
  for (let i = 0; i < values.length; i++) {
    const v = values[i], dv = display[i];
    const get = k => (map[k] ? v[map[k] - 1] : '');
    const getD = k => (map[k] ? dv[map[k] - 1] : '');
    const ten = String(get('ten') || '').trim();
    const bienSo = String(getD('bienSo') || '').trim();
    const phone = phone_(get('dienThoai'), getD('dienThoai'));
    if (!ten && !bienSo && !phone) continue;
    let link = '';
    if (linkRich) { const rt = linkRich[i][0]; link = (rt && (rt.getLinkUrl() || rt.getText())) || ''; }
    out.push({
      id: String(i + 2),
      loai: String(get('loai') || '').trim() || 'Ô tô',
      ten: ten, bienSo: bienSo, dienThoai: phone,
      trangThai: String(get('trangThai') || '').trim(),
      tuNgay: iso_(get('tuNgay'), tz), denNgay: iso_(get('denNgay'), tz),
      giaAnChi: num_(get('giaAnChi')), giaThucMua: num_(get('giaThucMua')),
      link: String(link).trim(),
      ghiChu: String(get('ghiChu') || '').trim(),
      owner: ownerKey_(getD('owner')),
      maHD: String(getD('maHD') || '').trim(),
      maBuuCuc: String(getD('maBuuCuc') || '').trim(), diemBan: String(getD('diemBan') || '').trim(),
      diaChi: String(getD('diaChi') || '').trim(), anChiCu: String(getD('anChiCu') || '').trim(),
      nguon: String(getD('nguon') || '').trim(), nvBan: String(getD('nvBan') || '').trim()
    });
  }
  return out;
}

function lastDataRow_(sh, map) {
  const last = sh.getLastRow();
  if (last < 2) return 1;
  const col = sh.getRange(2, map.ten, last - 1, 1).getValues();
  for (let i = col.length - 1; i >= 0; i--) if (String(col[i][0]).trim()) return i + 2;
  return 1;
}

function checkRow_(sh, map, r, expect) {
  if (!r || r < 2 || r > sh.getLastRow()) throw new Error('Dòng ' + r + ' không còn trên Sheet. Bấm "Tải lại".');
  if (!expect) return;
  const ten = sh.getRange(r, map.ten).getValue();
  const bs = map.bienSo ? sh.getRange(r, map.bienSo).getDisplayValue() : '';
  const k = s => norm_(s).replace(/[^a-z0-9]/g, '').replace(/^0+/, '');
  if (k(ten) !== k(expect.ten) || k(bs) !== k(expect.bienSo || '')) {
    throw new Error('Dòng ' + r + ' trên Sheet đã bị thay đổi. Bấm "Tải lại" rồi thử lại.');
  }
}

function checkOwner_(sh, map, r, acc) {
  const owner = map.owner ? ownerKey_(sh.getRange(r, map.owner).getDisplayValue()) : '';
  if (owner.toLowerCase() !== acc.username.toLowerCase()) throw new Error('Bạn không có quyền với hợp đồng này.');
}


/**
 * Đưa giá trị ô "Tài khoản phụ trách" về đúng tên đăng nhập.
 * Sheet tự đổi "0912345678" thành số 912345678 (mất số 0) — so khớp lại theo tài khoản có thật.
 */
let ACC_KEYS_ = null;
function ownerKey_(v) {
  const raw = String(v == null ? '' : v).trim();
  if (!raw) return '';
  if (!ACC_KEYS_) {
    ACC_KEYS_ = {};
    readAccounts_().forEach(a => {
      ACC_KEYS_[a.username.toLowerCase()] = a.username;
      if (a.hoTen) ACC_KEYS_['@' + norm_(a.hoTen)] = a.username;   // gõ họ tên thay vì tên đăng nhập
      if (/^\d+$/.test(a.username)) ACC_KEYS_['#' + a.username.replace(/^0+/, '')] = a.username;
    });
  }
  const k = raw.toLowerCase();
  if (ACC_KEYS_[k]) return ACC_KEYS_[k];
  if (/^\d+$/.test(raw) && ACC_KEYS_['#' + raw.replace(/^0+/, '')]) return ACC_KEYS_['#' + raw.replace(/^0+/, '')];
  if (ACC_KEYS_['@' + norm_(raw)]) return ACC_KEYS_['@' + norm_(raw)];
  return raw;
}

/** Ghi chuỗi dạng văn bản thuần, Sheet không tự đổi thành số (giữ số 0 ở đầu). */
function setText_(cell, v) {
  v = String(v == null ? '' : v);
  if (v === '') { cell.clearContent(); return; }
  try { cell.setNumberFormat('@'); } catch (e) {}
  if (/^\d/.test(v)) {
    try { cell.setRichTextValue(SpreadsheetApp.newRichTextValue().setText(v).build()); return; } catch (e) {}
  }
  cell.setValue(v);
}

function tryFormat_(cell, fmt) {
  try { cell.setNumberFormat(fmt); return true; } catch (e) { return false; }
}

function writeRow_(sh, map, r, data) {
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0];
  const tz = tz_();
  const typed = [];                       // ô cần ghi kiểu "gõ tay" (Sheets API) vì Bảng từ chối
  const isFmtErr = e => /định dạng|format/i.test(String(e && e.message || e));
  const isValErr = e => /xác thực|validation|vi phạm|violates/i.test(String(e && e.message || e));
  // Ghi rồi đẩy lên Sheet ngay, để lỗi (nếu có) báo đúng tại ô này
  const attempt = fn => { fn(); SpreadsheetApp.flush(); };

  Object.keys(data).forEach(k => {
    if (!map[k]) return;
    const cell = sh.getRange(r, map[k]);
    const name = head[map[k] - 1] || ('cột ' + map[k]);
    let v = data[k];
    try {
      if (v === null || v === undefined || v === '') { attempt(() => cell.clearContent()); return; }

      if (k === 'tuNgay' || k === 'denNgay') {
        const p = String(v).split('-').map(Number), d = new Date(p[0], p[1] - 1, p[2]);
        const s = Utilities.formatDate(d, tz, 'dd/MM/yyyy');
        try { attempt(() => cell.setValue(d)); }
        catch (e) { if (isValErr(e)) throw e; typed.push({ cell: cell, name: name, text: s }); }
        return;
      }
      if (k === 'giaAnChi' || k === 'giaThucMua') {
        const n = Number(v);
        try { attempt(() => cell.setValue(n)); }
        catch (e) { if (isValErr(e)) throw e; typed.push({ cell: cell, name: name, text: String(n) }); }
        return;
      }
      if (TEXT_KEYS.indexOf(k) >= 0) {     // giữ số 0 ở đầu, số dài không bị đổi dạng
        const s = String(v);
        if (!/^\d/.test(s)) { attempt(() => cell.setValue(s)); return; }
        try { attempt(() => cell.setRichTextValue(SpreadsheetApp.newRichTextValue().setText(s).build())); }
        catch (e) { if (isValErr(e)) throw e; typed.push({ cell: cell, name: name, text: "'" + s }); }
        return;
      }
      const s = String(v);
      try { attempt(() => cell.setValue(s)); }
      catch (e) { if (isValErr(e) || !isFmtErr(e)) throw e; typed.push({ cell: cell, name: name, text: s }); }
    } catch (e) {
      throw cellError_(name, cell, v, e);
    }
  });

  if (typed.length) {
    try { typeIntoCells_(sh, typed); }
    catch (e) {
      throw new Error('Không ghi được cột ' + typed.map(t => '"' + t.name + '" (ô ' + t.cell.getA1Notation() + ')').join(', ') +
        '. Bảng trên Sheet không nhận giá trị ghi bằng mã, và cách ghi gõ tay cũng lỗi: ' + (e && e.message || e));
    }
  }
}

function cellError_(name, cell, v, e) {
  const msg = String(e && e.message || e);
  const hint = /xác thực|validation|vi phạm|violates/i.test(msg)
    ? ' Giá trị "' + v + '" không có trong danh sách chọn của cột này trên Sheet.'
    : ' ' + msg;
  return new Error('Không ghi được cột "' + name + '" (ô ' + cell.getA1Notation() + ').' + hint);
}

/** Ghi nhiều ô cùng lúc giống thao tác gõ tay (Sheets API v4, USER_ENTERED). */
function typeIntoCells_(sh, list) {
  const q = "'" + sh.getName().replace(/'/g, "''") + "'!";
  const body = {
    valueInputOption: 'USER_ENTERED',
    data: list.map(t => ({ range: q + t.cell.getA1Notation(), majorDimension: 'ROWS', values: [[t.text]] }))
  };
  const res = UrlFetchApp.fetch('https://sheets.googleapis.com/v4/spreadsheets/' + SHEET_ID + '/values:batchUpdate', {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
    payload: JSON.stringify(body)
  });
  const code = res.getResponseCode();
  if (code >= 300) {
    let msg = res.getContentText();
    try { msg = JSON.parse(msg).error.message; } catch (e) {}
    if (/has not been used|is disabled|SERVICE_DISABLED/i.test(msg))
      msg = 'Cần bật Google Sheets API: trong Apps Script bấm + cạnh "Dịch vụ", chọn Google Sheets API rồi Thêm. (' + msg + ')';
    throw new Error('Sheets API ' + code + ': ' + msg);
  }
}

function iso_(v, tz) {
  if (!v) return '';
  if (typeof v === 'number' && v > 20000 && v < 80000) {     // số ngày kiểu Sheets (serial date)
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000);
    return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2);
  }
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v)) return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  const m = String(v).trim().match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return '';
}

function num_(v) {
  if (v === '' || v === null || v === undefined) return null;
  if (typeof v === 'number') return v;
  const t = String(v).replace(/[^\d-]/g, '');
  return t ? Number(t) : null;
}

function phone_(v, display) {
  let s = String(display || v || '').replace(/[^\d+]/g, '');
  if (/^[1-9]\d{8}$/.test(s)) s = '0' + s;
  return s;
}
