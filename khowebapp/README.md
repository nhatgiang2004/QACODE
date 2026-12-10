# Kho Web App

Trang quản lý các web app nội bộ, chạy trên **Google Apps Script** và lưu dữ liệu trong **Google Sheet**.

**Trang chạy chính:** [`main.html`](../main.html) ở thư mục gốc QACODE, mở qua GitHub Pages:

- <https://nhatgiang2004.github.io/QACODE/main.html>
- <https://nhatgiang2004.github.io/QACODE/khowebapp/> (tự chuyển sang `main.html`)

Link `github.com/...` chỉ để xem mã nguồn, không chạy app. Trang này mở Kho Web App (link `/exec` của Apps Script) toàn màn hình, giống các app khác trong QACODE.

- Danh sách app dạng bảng (tiêu đề cố định khi cuộn) hoặc dạng thẻ, có tìm kiếm không dấu.
- Thống kê theo trạng thái: Đang chạy, Đang phát triển, Tạm dừng, Lưu trữ.
- **Bắt buộc đăng nhập** bằng tài khoản trong sheet `NHAN_VIEN`; chưa đăng nhập thì không thấy dữ liệu gì.
- **Phân quyền theo app:** nhân viên chỉ thấy các app được giao (cột `app_duoc_giao`, `*` = tất cả app); app khác bị ẩn hoàn toàn.
- `admin` thêm / sửa / xoá app và **Quản lý nhân viên** ngay trong app (menu tài khoản hoặc chân thanh bên): thêm, khoá, đặt lại mật khẩu, đổi vai trò, tick chọn app được giao.
- 7 bộ màu (Xanh dương, Xanh lá, Cam, Tím, Đỏ Bưu điện, Xanh ngọc, Than chì), chế độ Sáng / Tối. Bộ màu chung (cả trang đăng nhập) đặt trong Cấu hình hệ thống; mỗi người có thể chọn màu riêng trên máy mình.
- **Cấu hình hệ thống** (admin): logo hiện trong app và trên khung đăng nhập; link ảnh nền toàn màn hình cho trang đăng nhập trên máy tính.
- "Ghi nhớ đăng nhập trên máy này (30 ngày)".

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `../main.html` | Trang chạy chính trên GitHub Pages. Dán link `/exec` vào `APP_URL` |
| `src/Code.gs` | Phía máy chủ: đọc/ghi Google Sheet, đăng nhập, phân quyền |
| `src/Index.html` | Giao diện |
| `src/appsscript.json` | Cấu hình dự án Apps Script (múi giờ, quyền truy cập web app) |
| `../.github/workflows/khowebapp-apps-script.yml` | Tự đẩy code lên Apps Script mỗi khi có thay đổi trên nhánh `main` |
| `tests/` | Kiểm thử giao diện với Google Sheet giả lập |

Các trang tính được tạo tự động: `Apps` (danh sách app), `NHAN_VIEN` (tài khoản + app được giao), `CAU_HINH` (bố cục màu chung).

## Cài đặt tự động triển khai (làm một lần)

Sau khi cài xong, mỗi lần code trong `khowebapp/src/` trên nhánh `main` thay đổi, GitHub sẽ tự chép code vào dự án Apps Script và cập nhật bản triển khai. Link `/exec` giữ nguyên, bạn không cần dán code hay bấm "Phiên bản mới" nữa.

### 0. Gắn link vào main.html
Trong Apps Script: **Triển khai → Quản lý các bản triển khai** → sao chép **URL ứng dụng web** (kết thúc bằng `/exec`). Mở [`main.html`](../main.html) trên GitHub, bấm ✏️, thay `DAN_LINK_EXEC_CUA_KHO_WEB_APP_VAO_DAY` bằng link đó rồi **Commit changes**. Việc này chỉ cần làm một lần, vì link `/exec` giữ nguyên qua các lần cập nhật.

### 1. Bật Google Apps Script API
Mở <https://script.google.com/home/usersettings> và bật **Google Apps Script API**.

### 2. Lấy Script ID
Trong trình soạn thảo Apps Script: **⚙ Cài đặt dự án** → mục **Mã nhận dạng** → sao chép **Mã tập lệnh** (Script ID).

### 3. Lấy Deployment ID
**Triển khai → Quản lý các bản triển khai** → chọn bản triển khai đang dùng → sao chép **Mã triển khai** (bắt đầu bằng `AKfy…`).

### 4. Lấy thông tin đăng nhập clasp (CLASPRC_JSON)
Trên máy tính đã cài [Node.js](https://nodejs.org):

```bash
npm install -g @google/clasp@2.4.2
clasp login
```

Trình duyệt mở ra, đăng nhập đúng tài khoản Google sở hữu file Google Sheet và cho phép. Sau đó mở file:

- Windows: `C:\Users\<tên-bạn>\.clasprc.json`
- macOS / Linux: `~/.clasprc.json`

Sao chép **toàn bộ** nội dung file.

> File này cho phép sửa các dự án Apps Script của bạn. Chỉ dán vào GitHub Secrets, không gửi cho ai và không đưa vào code.

### 5. Thêm 3 secret vào repo
Trên GitHub: **Settings → Secrets and variables → Actions → New repository secret**

| Tên | Giá trị |
|---|---|
| `KWA_SCRIPT_ID` | Script ID ở bước 2 |
| `KWA_DEPLOYMENT_ID` | Deployment ID ở bước 3 |
| `CLASPRC_JSON` | Nội dung file `.clasprc.json` ở bước 4 |

### 6. Chạy thử
**Actions → Kho Web App - đẩy lên Google Apps Script → Run workflow**. Khi có dấu ✓ xanh, mở `main.html` và tải lại trang.

## Lưu ý

- `src/appsscript.json` đặt web app **chạy với quyền của người triển khai** và cho **bất kỳ ai** mở được, để nhân viên vào trang và đăng nhập bằng tài khoản trong `NHAN_VIEN`. Muốn giới hạn chỉ người có tài khoản Google, đổi `"access"` thành `"ANYONE"`.
- Mật khẩu nhân viên nằm trong Google Sheet. Chỉ chia sẻ file Sheet cho quản trị viên.
- Nếu lần chạy Actions báo lỗi `invalid_grant`, thông tin đăng nhập clasp đã hết hạn: chạy lại `clasp login` và cập nhật secret `CLASPRC_JSON`.

## Kiểm thử

Cần Node.js và Playwright (`npm i playwright && npx playwright install chromium`):

```bash
node khowebapp/tests/e2e.js khowebapp/src/Code.gs khowebapp/src/Index.html     # đăng nhập, Datas, thêm app, bố cục màu, điện thoại
node khowebapp/tests/sticky.js khowebapp/src/Index.html     # tiêu đề bảng cố định khi cuộn (40 app)
```

Ảnh chụp màn hình được lưu trong `khowebapp/tests/out/`.
