# Tái tục Bảo hiểm

**Mở app:** https://nhatgiang2004.github.io/QACODE/baohiem/

`index.html` là trang mở app: hiện màn chờ, rồi nhúng app Google Apps Script (biến `APP_URL`). Trên điện thoại bấm "Thêm vào Màn hình chính" để có icon.

## Mã nguồn (thư mục `src/`)
App chạy trong Google Apps Script, đọc và ghi trực tiếp Google Sheet, nên code không tự chạy trên GitHub:
- `src/Code.gs`: dán vào file Code.gs trong Apps Script
- `src/Index.html`: dán vào file HTML tên **Index** trong Apps Script
- `src/HUONG-DAN-CAI-DAT.md`: cài đặt, triển khai, phân quyền, nhập DS tái tục

Sau khi dán: **Triển khai → Quản lý triển khai → sửa → Phiên bản mới → Triển khai**. Link giữ nguyên nên `index.html` không cần sửa. Nếu tạo triển khai mới (link mới), sửa `APP_URL` trong `index.html` (và `../baohiem.html`).

Phiên bản hiện tại: **2026.12.07-c** (xem ở cuối màn đăng nhập).

## Đăng phiên bản mới
Sửa `version.json` (version, date, notes) cùng lúc với `src/`. App của Quản trị đọc file này để hiện cảnh báo "Có phiên bản mới" và tải mã nguồn từ `src/`.
`SERVER_VER` (Code.gs) và `APP_VER` (Index.html) phải bằng `version`.
