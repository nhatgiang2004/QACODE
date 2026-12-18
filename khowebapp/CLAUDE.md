# Kho Web App — ghi chú cho Claude

Web app quản lý web app nội bộ: Google Apps Script (`khowebapp/src/Code.gs`) + giao diện (`khowebapp/src/Index.html`), dữ liệu trong Google Sheet. Người dùng trao đổi bằng tiếng Việt.

Nằm trong repo dùng chung **QACODE** (nhiều app khác ở thư mục gốc — không sửa chúng). Trang chạy chính là **`main.html`** ở thư mục gốc QACODE (GitHub Pages), mở link `/exec` trong khung toàn màn hình; vì vậy `Code.gs` phải giữ `XFrameOptionsMode.ALLOWALL`. `main.html` mỗi lần mở tự tải bản mới nhất của chính nó (no-store) để lấy `APP_URL` mới nhất; Cốc Cốc được mở thẳng link `/exec` (không dùng khung). Bản triển khai phải là Ứng dụng web, thực thi với tư cách Tôi, quyền truy cập **Bất kỳ ai**.

## Quy trình bắt buộc mỗi khi sửa code

1. Sửa file trong `khowebapp/src/`.
2. Tăng phiên bản ở **cả hai nơi** (số nguyên, tăng dần): `const APP_VERSION = 'N'` trong `Code.gs` và `const APP_VERSION="N", APP_DATE="dd/mm/yyyy"` trong `Index.html` (kèm chữ dự phòng ở `#verLine`, `#loginFoot`); cập nhật `WHATS_NEW` (một câu ngắn về thay đổi). Giao diện so phiên bản máy chủ với của mình để báo "Đã có phiên bản mới", và báo "Đã cập nhật lên Phiên bản N" lần đầu mở bản mới.
3. Chạy kiểm thử (từ thư mục gốc QACODE): `node khowebapp/tests/e2e.js khowebapp/src/Code.gs khowebapp/src/Index.html` và `node khowebapp/tests/sticky.js khowebapp/src/Index.html` — phải có `page errors: []`.
4. **Commit và push thẳng lên nhánh `main`** (người dùng yêu cầu tự động đẩy code). GitHub Actions (`.github/workflows/khowebapp-apps-script.yml`, secrets `KWA_SCRIPT_ID`, `KWA_DEPLOYMENT_ID`, `CLASPRC_JSON`) sẽ tự `clasp push` + `clasp deploy` lên bản triển khai hiện có.
5. Báo người dùng: đã đẩy commit nào, và kiểm tra tab Actions nếu cần.

## Tự cập nhật từ GitHub (không cần clasp)

`Code.gs` có `tuDongCapNhat`: trình kích hoạt 10 phút/lần đọc `APP_VERSION` của `khowebapp/src/Code.gs` trên GitHub (raw). Nếu lớn hơn bản đang chạy: chép `Code`, `Index`, `appsscript` vào dự án (giữ file khác) qua Apps Script API, tạo phiên bản mới, cập nhật bản triển khai `DEFAULT_DEPLOYMENT_ID` (hoặc thuộc tính `KWA_DEPLOYMENT_ID`). Vì vậy **luôn tăng APP_VERSION** khi sửa code, nếu không app sẽ không tự lên bản mới. Cài 1 lần: bật Apps Script API (script.google.com/home/usersettings), chạy `caiTuDongCapNhat`. Nhật ký: thuộc tính tập lệnh `kwa_auto_update`. `appsscript.json` khai báo `oauthScopes` (thêm dịch vụ mới phải thêm scope).

## Ràng buộc kỹ thuật của Apps Script HtmlService (đã gây lỗi thật)

Trong mọi thẻ `<script>` của `khowebapp/src/Index.html`:
- **Không dùng `//`** ở bất kỳ đâu (kể cả trong chuỗi như `"https://"`): HtmlService hiểu nhầm là chú thích và cắt phần còn lại của dòng. Dùng hằng `SL` (`String.fromCharCode(47,47)`) để ghép URL; chú thích dùng `/* */`.
- **Không dùng biểu thức chính quy dạng `/.../`** (đặc biệt có `<`): gây lỗi "Invalid regular expression: missing /". Dùng `split/join`, `indexOf`.
- Chỉ có **một** scriptlet: `window.BOOT=<?!= bootJson ?>;`. Không để chuỗi `<?` hoặc `?>` nào khác.
- Thiếu reset CSS mặc định: luôn giữ `[hidden]{display:none!important}`.

Kiểm tra nhanh:
```bash
python3 -c "import re;s=open('khowebapp/src/Index.html').read();print('<?',s.count('<?'),'?>',s.count('?>'));[print('//:',js.count('//')) for js in re.findall(r'<script>(.*?)</script>',s,re.S)]"
```
(kết quả mong đợi: `<? 1 ?> 1` và mọi `//: 0`)

## Phân quyền & bảo mật

- Chưa đăng nhập: `payload_(null)` trả `apps: []`, `requireLogin: true` → giao diện chỉ hiện màn hình đăng nhập (`enterGate`).
- `nhan_vien`: **chỉ nhận các app được giao** (`payload_` lọc bằng `canAccess_`, cột `app_duoc_giao`, `*` = tất cả). App không được giao không bao giờ được gửi xuống trình duyệt (người dùng đã yêu cầu ẩn hoàn toàn, không chỉ khoá Datas).
- `admin`: thấy hết; thêm/sửa/xoá app; lưu cấu hình chung qua `saveSystem` (bộ màu + chế độ màu chung, logo, ảnh nền đăng nhập); quản lý nhân viên (`listStaff`, `saveStaff`, `deleteStaff` — luôn giữ ≥1 admin đang hoạt động, không xoá chính mình).
- Phiên đăng nhập: thường 6 giờ (CacheService, token trong sessionStorage); "Ghi nhớ 30 ngày" lưu thêm vào Script Properties (`tok_…`, có `exp`), token trong localStorage.
- Tài khoản có thể là số điện thoại (`0912345678`): so sánh qua `userKey_` (bỏ số 0 đầu khi toàn chữ số), mật khẩu qua `samePassword_`; cột NHAN_VIEN luôn ở định dạng văn bản `@`.
- Màn hình đăng nhập luôn dùng bộ màu chung (`globalTheme`); "Bộ màu giao diện" (nút 🎨) là màu riêng từng người, lưu localStorage, chỉ áp dụng sau khi đăng nhập.
- Mọi hàm ghi/quản trị phía máy chủ phải gọi `requireAdmin_(token)`. Không bao giờ gửi `mat_khau` xuống trình duyệt.

## Giao diện điện thoại (≤768px)

- Không có thanh bên: dùng **dock dưới** (`#dock`, `renderDock`): Tổng quan · Ứng dụng · nút giữa (Thêm app với admin / Tìm kiếm với nhân viên) · Đã ghim · Menu.
- **Menu** mở bảng trượt `#moreSheet` (`openMore`) chứa phần còn lại: lọc trạng thái, tên miền sắp hết hạn, Bộ màu giao diện, Cấu hình hệ thống, Quản lý nhân viên, Google Sheet, tải lại, đăng xuất. Chức năng mới cho điện thoại thêm vào đây, không thêm nút vào dock.
- Chữ đậm hơn trên điện thoại (body 500, tiêu đề 800).

## Nút Script và "Dò link Script"

- Cột `script` (link mã nguồn) trong trang tính Apps. Nút Script luôn hiện với người đã đăng nhập; phân quyền như Datas. Chưa có link: nút mờ (admin bấm để mở form, con trỏ ở ô Script).
- "Dò link Script" (Cấu hình hệ thống, chỉ admin): `scanScripts` tìm dự án Apps Script **độc lập** trong Drive (`DriveApp.searchFiles`) khớp tên app (bỏ dấu), chỉ trả gợi ý; `applyScripts` ghi link admin chọn. Script gắn vào Google Sheet không hiện trong Drive nên không dò được (giới hạn của Google). Lần đầu cần chạy `capQuyenDrive` trong trình soạn thảo để cấp quyền Drive.

## Trang tính

`Apps` (cột `repo` hiển thị là `datas`), `NHAN_VIEN` (`tai_khoan, mat_khau, ho_ten, vai_tro, trang_thai, app_duoc_giao`), `CAU_HINH` (`bo_mau` — 7 bộ màu: xanh_duong (mặc định), xanh_la, cam, tim, do_buu_dien, xanh_ngoc, than_chi; `che_do_mau`, `logo` — link hoặc data:image ≤48k ký tự, `anh_nen_dang_nhap` — chỉ link, chỉ hiện trên máy tính).
