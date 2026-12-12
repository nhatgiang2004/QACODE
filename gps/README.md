# VNPOST CAMERA

Ứng dụng web chụp ảnh hiện trường: đóng dấu logo, đơn vị, người chụp, thời gian, địa chỉ và GPS lên ảnh. Ảnh chỉ lưu trên điện thoại (IndexedDB), không tải lên máy chủ.

Giao diện chạy trên **GitHub Pages**. Google Apps Script (tệp `apps-script/Code.gs`) là tùy chọn, chỉ dùng làm máy chủ API cho việc tra địa chỉ, tải logo từ link và ghi nhật ký vào Google Sheets.

## 1. Đưa lên GitHub Pages (không cần cài gì)
1. Đăng nhập https://github.com → bấm **+** (góc phải trên) → **New repository**.
2. Đặt tên, ví dụ `vnpost-camera`, chọn **Public** (GitHub Pages miễn phí yêu cầu Public) → **Create repository**.
3. Bấm **uploading an existing file** → kéo thả **toàn bộ nội dung** thư mục này (`index.html`, `version.json`, `manifest.webmanifest`, `icon-192.png`, `icon-512.png`, `.nojekyll`, `README.md`, thư mục `apps-script` và thư mục `fonts`) → **Commit changes**.
   - Tệp `.nojekyll` bị ẩn trên một số máy; nếu không thấy thì bỏ qua cũng được.
4. Vào **Settings → Pages** → mục *Build and deployment*: Source = **Deploy from a branch**, Branch = **main**, thư mục **/(root)** → **Save**.
5. Đợi 1–2 phút, link app có dạng: `https://<tên-tài-khoản>.github.io/vnpost-camera/`
6. Gửi link này cho nhân viên. Mở bằng **Chrome (Android)** hoặc **Safari (iPhone)**, không mở trong trình duyệt của Zalo. Khi mở trên điện thoại, app tự mời **tạo biểu tượng trên màn hình chính** (xem mục Biểu tượng bên dưới).

Cập nhật sau này: vào repository → bấm vào `index.html` → biểu tượng bút chì (Edit) hoặc upload đè tệp mới.

## 2. (Tùy chọn) Kết nối máy chủ Apps Script
Không kết nối thì app vẫn chạy đầy đủ: địa chỉ tra bằng OpenStreetMap, logo từ link chỉ tải được với link cho phép tải trực tiếp, và không ghi nhật ký Sheets.

Muốn có địa chỉ Google Maps, tải logo từ Google Drive và ghi nhật ký:
1. Tạo Google Sheets → **Tiện ích mở rộng → Apps Script** → dán nội dung `apps-script/Code.gs`.
2. Chạy hàm `setupVNPostCamera` một lần và cấp quyền.
3. **Triển khai → Bản triển khai mới → Ứng dụng web**: Thực thi với tư cách **Tôi**, Ai có quyền truy cập **Bất kỳ ai** → Triển khai → sao chép URL `/exec`.
4. Mở `index.html` trên GitHub, tìm dòng `const API_URL = '';` và dán URL vào giữa hai dấu nháy, ví dụ
   `const API_URL = 'https://script.google.com/macros/s/AKfy.../exec';` → Commit.

Người dùng chỉ mở link GitHub, không mở trang Apps Script, nên không còn gặp trang cảnh báo của Google.

## 3. Nhiều người dùng
- Mỗi điện thoại có cấu hình riêng: **Tên hiển thị (đơn vị)**, **Người chụp**, **logo**, dòng bổ sung. Vào Cài đặt để nhập thông tin (lần đầu mở app camera chạy ngay, không hiện bảng cấu hình).
- Logo: chọn ảnh từ máy, hoặc **dán link ảnh** (link trực tiếp hoặc link chia sẻ Google Drive ở chế độ "Bất kỳ ai có đường liên kết") rồi bấm **Tải** → **Lưu cấu hình**. Logo hiển thị ở đầu app và trên ảnh chụp.

## 4. Lỗi camera
- App tự nhận diện nguyên nhân (chưa cấp quyền, mở trong Zalo/Facebook, camera bị app khác dùng, không có HTTPS) và hiện hướng dẫn.
- Camera tự mở khi vào app và tự thử lại khi lỗi tạm thời.
- Quyền camera được lưu theo tên miền `<tên-tài-khoản>.github.io`. Lỡ bấm "Chặn" thì vào cài đặt trang web của trình duyệt để bật lại.

## 5. Dấu ảnh, GPS, cách chụp
- Dấu ảnh theo mẫu: logo trên nền trắng, giờ lớn, vạch vàng, ngày + thứ, địa chỉ. Có thể bật thêm tọa độ GPS, độ chính xác, người chụp trong Cấu hình.
- GPS bắt đầu ngay khi mở app: hiện vị trí gần nhất (trong 10 phút), lấy nhanh vị trí mạng rồi tự cập nhật GPS chính xác; khi chụp chờ tối đa 4 giây.
- Chụp bằng chức năng chụp ảnh của camera (ImageCapture, ảnh gốc) trên Android Chrome; iPhone dùng khung hình độ phân giải cao nhất.
- Muốn dùng hẳn ứng dụng Camera của máy: Cấu hình → Cách chụp → bật "Chụp bằng ứng dụng Camera của máy".

## 6. Không xác định được vị trí
- Bấm **Vị trí** trên thanh dưới: app hiện tọa độ, địa chỉ, trạng thái quyền và lý do cụ thể nếu chưa có vị trí (bị chặn quyền, GPS tắt, không có tín hiệu, mở trong Zalo, trang không HTTPS…), kèm hướng dẫn bật cho Android/iPhone.
- App xin quyền camera trước, xong mới xin quyền vị trí (hai hộp thoại cùng lúc có thể làm trình duyệt bỏ qua hộp thoại vị trí).
- Không tra được địa chỉ thì ảnh ghi tọa độ GPS thay cho địa chỉ.

## 7. Phiên bản
- Số phiên bản hiện ở góc phải trên (ví dụ v2.18.0), trong Cài đặt và trong bảng Vị trí.
- Khi cập nhật app: sửa `APP_VERSION` trong `index.html` **và** số trong `version.json` thành cùng một số mới (ví dụ 2.7.1), rồi upload cả hai file. Điện thoại đang mở bản cũ sẽ hiện thanh "Có phiên bản mới → Cập nhật".
- Ứng dụng Camera của máy chỉ nhận ảnh vừa chụp (trong 3 phút); ảnh cũ chọn từ thư viện sẽ không được đóng dấu.

## 8. Admin – Nhập ảnh có sẵn
- Cài đặt → Quản trị → **Nhập ảnh có sẵn** → đăng nhập bằng tài khoản trong sheet **NHAN_VIEN** (cần `config.js`).
- Ảnh được đóng dấu bằng **giờ chụp và GPS gốc (EXIF) trong file**, luôn kèm nhãn đỏ **ẢNH TẢI LÊN**. Thiếu dữ liệu gốc sẽ ghi "Không có dữ liệu gốc" – app không bao giờ dùng giờ/vị trí hiện tại cho ảnh nhập.
- Ảnh đã gửi qua Zalo/Facebook thường bị xóa EXIF; hãy dùng ảnh gốc trong thư viện máy (JPEG).
- Đổi mật khẩu: màn hình Admin → Đổi mật khẩu → nhập mật khẩu hiện tại + mật khẩu mới → **Lưu mật khẩu mới**. Không có Code.gs: mật khẩu mới lưu trên máy đó; muốn áp dụng cho mọi máy thì dán mã hiển thị vào `ADMIN_PASS_SHA256` trong `index.html`. Có Code.gs: đổi trên máy chủ, áp dụng cho mọi máy.
- Trang tĩnh nên mật khẩu chỉ là lớp chặn cơ bản (người rành kỹ thuật có thể vượt qua). Nếu dùng Code.gs (API_URL), tài khoản Admin được kiểm tra trên máy chủ theo sheet `NHAN_VIEN` (xem mục 12).

## 9. Gửi link qua Zalo
- Trình duyệt bên trong Zalo không cho lấy GPS. Khi nhân viên bấm link trong Zalo, app hiện màn hình **"Mở bằng trình duyệt để định vị"**:
  - App **tự chuyển ngay** sang Chrome (Android) / Safari (iPhone, iOS 17+). Chỉ khi không chuyển được mới hiện hướng dẫn bấm ⋯ → Mở bằng trình duyệt / Sao chép link.
  - Có tùy chọn "Tiếp tục trong Zalo" kèm hướng dẫn cấp quyền Vị trí cho Zalo (có máy vẫn không được).
- Khi đã mở trong Chrome/Safari, app gợi ý **Thêm vào màn hình chính**. Từ lần sau nhân viên mở app bằng biểu tượng trên màn hình, không cần qua Zalo nữa.
- Mẫu tin nhắn gửi nhân viên: "Bấm link → chọn Mở bằng Chrome/Safari → Cho phép Camera và Vị trí → Thêm vào màn hình chính."

## 10. Chia sẻ ảnh qua Zalo
- App chuẩn bị sẵn bản gửi nhẹ (cạnh dài 2048 px) ngay khi chọn ảnh, chỉ gửi file ảnh (không kèm chữ), tối đa 10 ảnh mỗi lượt; còn lại bấm **Gửi tiếp**.
- Nếu máy không chia sẻ trực tiếp được, ảnh được lưu về máy để đính kèm trong Zalo.

## Lưu ý
- Ảnh chỉ lưu trên trình duyệt của máy; xóa dữ liệu trình duyệt hoặc đổi máy có thể mất ảnh.
- Giờ và GPS do thiết bị cung cấp, có thể bị giả lập; dấu ảnh không phải chứng cứ chống giả mạo tuyệt đối.
- Repository Public nghĩa là ai cũng xem được mã nguồn (không chứa ảnh hay dữ liệu của người dùng). URL Apps Script trong `index.html` cũng sẽ công khai.

## 11. Mẫu dấu ảnh (v2.13.0)

- Trên màn hình chụp có nút **Mẫu**. Bấm vào sẽ mở bảng chọn 6 mẫu, mỗi mẫu có ảnh xem trước trực tiếp: VNPOST (mặc định), Thời gian & Vị trí, Điểm danh, Đã hoàn thành, Tuần tra, Dịch vụ.
- Mẫu đã chọn áp dụng cho cả khung ngắm và ảnh chụp, và được lưu riêng trên từng máy.
- Các mẫu Điểm danh, Đã hoàn thành, Tuần tra, Dịch vụ có ô để sửa nhãn (tên dịch vụ, chi tiết, số điện thoại...).
- Khi cập nhật bản này, chỉ cần tải lên GitHub 2 tệp `index.html` và `version.json`.

## 12. Tài khoản Admin trong sheet NHAN_VIEN (v2.17.0)

Khi app đã kết nối Google Sheets (có API_URL), Admin đăng nhập bằng **Tên đăng nhập + Mật khẩu** lưu trong sheet **NHAN_VIEN**. Quên mật khẩu thì mở Sheets sửa lại, không phải sửa code.

### Cấu trúc sheet NHAN_VIEN

| Ten_Dang_Nhap | Mat_Khau | Ho_Ten | Vai_Tro | Trang_Thai |
|---|---|---|---|---|
| admin | VNPost@2026 | Quản trị viên | Admin | Hoạt động |
| tuanle | (mật khẩu riêng) | Lê Tuấn | Admin | Hoạt động |
| nv002 | | Nguyễn Văn A | Nhân viên | Hoạt động |

- Chỉ dòng có `Vai_Tro` = **Admin** mới đăng nhập được. Ghi `Khóa` ở `Trang_Thai` để chặn.
- Tên sheet và tên cột viết có dấu hoặc không đều được ("Nhân viên", "Tên đăng nhập", "Mật khẩu", "Vai trò"…); dòng tiêu đề không cần nằm ở dòng 1. Tên đăng nhập không phân biệt hoa/thường; khoảng trắng thừa được bỏ qua. Vai trò nhận `Admin` hoặc `Quản trị`.
- Nếu anh đã có sẵn sheet NHAN_VIEN, hàm setup **chỉ thêm các cột còn thiếu**, không xóa dữ liệu cũ.

### Các bước cài đặt (làm 1 lần, khoảng 5 phút)

1. Mở file Google Sheets của app → **Tiện ích mở rộng → Apps Script**.
2. Xóa hết code cũ, dán toàn bộ `apps-script/Code.gs` mới → bấm **Lưu**.
3. Ở thanh trên chọn hàm **setupVNPostCamera** → bấm **Chạy** → cấp quyền khi được hỏi. Quay lại Sheets sẽ thấy sheet NHAN_VIEN (có sẵn tài khoản `admin` / `VNPost@2026` nếu chưa có Admin nào). Đổi mật khẩu ngay trong ô Mat_Khau.
4. **Triển khai → Quản lý bản triển khai → ✏️ Sửa → Phiên bản: Phiên bản mới → Triển khai.** (Lần đầu: Triển khai → Bản triển khai mới → Loại: Ứng dụng web → Thực thi với tư cách: **Tôi** → Người có quyền truy cập: **Bất kỳ ai** → Triển khai.)
5. Sao chép **URL ứng dụng web** (kết thúc bằng `/exec`). Mở `index.html`, tìm dòng `const API_URL = '';` và dán vào giữa hai dấu nháy: `const API_URL = 'https://script.google.com/macros/s/…/exec';`
6. Tải `index.html` và `version.json` lên GitHub. Mở app → Cài đặt → Quản trị: dòng dưới nút Đăng nhập phải hiện **✅ Đã kết nối sheet NHAN_VIEN**.

### Tự kiểm tra ngay trong Apps Script
Chọn hàm **testDangNhap** → sửa 2 dòng `TEN_DANG_NHAP`, `MAT_KHAU` trong hàm thành tài khoản cần thử → **Chạy** → xem **Nhật ký thực thi**. Nếu ở đây báo `"valid":true` mà app vẫn không vào được, lỗi nằm ở bước triển khai (bước 4) hoặc API_URL (bước 5).

Nếu dự án Apps Script được tạo riêng (không mở từ file Sheets), điền ID file Sheets vào `const SHEET_ID = '…';` trong Code.gs.

### Dòng báo dưới nút Đăng nhập cho biết lỗi ở đâu

| App báo | Nguyên nhân | Cách sửa |
|---|---|---|
| ⚠️ chưa kết nối Google Sheets (API_URL trống) | Chưa làm bước 5 | Dán URL /exec vào API_URL, tải lại index.html |
| ⚠️ Máy chủ không trả dữ liệu đúng | URL sai, hoặc triển khai không phải "Bất kỳ ai" | Làm lại bước 4–5 |
| ⚠️ Máy chủ vẫn chạy Code.gs bản cũ | Dán code mới nhưng chưa tạo **Phiên bản mới** (lỗi hay gặp nhất) | Làm lại bước 4 |
| ⚠️ thiếu cột Vai_Tro / chưa có Admin | Cột Vai trò trống | Ghi `Admin` (hoặc `Quản trị`) vào cột Vai_Tro |
| ⚠️ Chưa có sheet NHAN_VIEN / thiếu cột | Chưa chạy setup | Làm bước 3 |
| ⚠️ Chưa có dòng nào Vai_Tro = Admin | Chưa có Admin | Ghi `Admin` vào cột Vai_Tro |
| "Sai mật khẩu" / "Không có tên đăng nhập này" | Nhập sai | Xem lại trong sheet |

**Từ v2.26:** không còn tài khoản `admin` cài sẵn. Mọi tài khoản (kể cả Admin) chỉ lấy từ sheet **NHAN_VIEN**. Chưa có `config.js` (chưa kết nối Sheets) thì không đăng nhập được.

**Không chia sẻ file Sheets này cho nhân viên** vì cột Mat_Khau là mật khẩu thật. Nhân viên chỉ cần link app.

## 13. Dòng "Giờ nhập" trên ảnh tải lên (v2.15.0)

Ảnh Admin nhập vẫn giữ giờ chụp gốc (EXIF), GPS gốc, địa chỉ và mẫu dấu. App thêm một dòng `Giờ nhập: [giờ xử lý] • Admin: [tên đăng nhập]` cùng nhãn đỏ "ẢNH TẢI LÊN". Giờ chụp gốc không bị thay.

## 14. Phiên bản, sheet CAU_HINH, dòng bổ sung trên ảnh tải lên (v2.18.0)

**Phiên bản:** chỉ có 1 nguồn là `APP_VERSION` trong index.html; góc trên màn hình chính và Cài đặt đều lấy từ đó. Cài đặt hiện thêm số trong `version.json` trên GitHub và phiên bản Code.gs. Nếu thấy dòng đỏ "version.json trên GitHub vẫn ghi v…", hãy tải lại `version.json` mới (luôn tải cùng lúc `index.html` + `version.json`).

**Sheet CAU_HINH:** mỗi lần Admin đăng nhập thành công, Code.gs thêm 1 dòng:
`Thoi_Gian | Ten_Dang_Nhap | Ho_Ten | Vi_Do | Kinh_Do | GPS | Do_Chinh_Xac_M | Dia_Chi | Thiet_Bi`.
Nếu sheet CAU_HINH đã có, chỉ thêm các cột còn thiếu ở cuối (không đè dữ liệu cũ). Nếu điện thoại chưa có GPS lúc đăng nhập, cột GPS ghi "Chưa có GPS".

**Ảnh tải lên:** có ô "Dòng thông tin bổ sung" trong bảng Quản trị (mặc định lấy từ Cài đặt, sửa được cho từng lần nhập). Ảnh vẫn giữ giờ chụp gốc, dòng "Giờ nhập" và nhãn "ẢNH TẢI LÊN".

## Biểu tượng trên màn hình chính (từ v2.19)
- Mở app bằng Chrome/Safari trên điện thoại mà chưa có biểu tượng → sau vài giây hiện bảng **Tạo biểu tượng VNPOST CAMERA**.
- **Android (Chrome, Samsung Internet, Edge, Cốc Cốc):** bấm **Tạo biểu tượng** → chọn **Cài đặt** trong hộp thoại của trình duyệt. Trình duyệt không hỗ trợ thì bảng hiện các bước ⋮ → Thêm vào màn hình chính.
- **iPhone/iPad:** Apple không cho trang web tự tạo biểu tượng, bảng hướng dẫn: **Chia sẻ** → **Thêm vào MH chính** → **Thêm** (Safari hoặc Chrome).
- Không hiện khi đang mở từ biểu tượng hoặc trong Zalo/Facebook (Zalo có màn hình hướng dẫn mở bằng trình duyệt riêng).
- **Để sau**: nhắc lại sau 3 ngày. **Không hỏi lại** / **Tôi đã có biểu tượng**: không tự hiện nữa. Lúc nào cũng mở lại được ở **Cài đặt → Ứng dụng → Tạo biểu tượng trên màn hình chính**.

## Biểu tượng dấu thời gian góc phải dưới (từ v2.20)
Ảnh kết quả có thêm biểu tượng (đồng hồ + dấu tích) và chữ ở góc phải dưới. Bật/tắt và đổi chữ trong **Cài đặt → Thông tin đóng dấu**. Các dòng thông tin ngang hàng biểu tượng tự ngắt dòng để không đè lên.
- Từ v2.21: trong Cài đặt → Thông tin đóng dấu có ô **Logo trên biểu tượng (link ảnh)**. Dán link, bấm **Tải logo**, rồi **Lưu cấu hình**; logo sẽ thay cho chữ bên cạnh đồng hồ.
- Từ v2.22: logo biểu tượng có thể **Chọn từ máy**, và có công tắc **Xóa nền logo** kèm thanh **Độ mạnh xóa nền** (dùng cho logo có nền một màu như trắng/đen).
- Từ v2.23: góc phải dưới **chỉ hiện logo bạn chọn** (không còn ô đồng hồ và chữ mặc định). Chưa chọn logo thì góc này để trống.
- Từ v2.24: dán link logo rồi bấm **Lưu cấu hình** là đủ (app tự tải logo). Link không cho tải trực tiếp (kể cả Google Drive) được tải qua dịch vụ ảnh công khai images.weserv.nl.

## Giữ kết nối Google Sheets khi cập nhật (từ v2.25)
Trước đây URL máy chủ (API_URL) nằm trong `index.html`, nên mỗi lần tải `index.html` mới lên là mất kết nối → Admin đăng nhập báo **sai mật khẩu**.
Từ v2.25: tạo **một lần** tệp `config.js` trong cùng thư mục với `index.html` (xem mẫu `config.example.js`), nội dung:
`window.VNPOST_API_URL = 'https://script.google.com/macros/s/…/exec';`
Các lần cập nhật sau chỉ tải `index.html` + `version.json`, không đụng tới `config.js`.
- Từ v2.27: **Cài đặt → Kết nối dữ liệu (Google Sheets)**: dán link Apps Script `/exec` → **Kiểm tra & lưu**. Link này lưu trên từng máy và được ưu tiên hơn `config.js`; bấm **Dùng config.js** để quay về link chung.

## v2.28 – Đăng nhập → Chọn ảnh → Sửa ảnh
- Nút **“Nhập ảnh có sẵn”** đổi tên thành **“Đăng nhập”**.
- Sau khi đăng nhập: **Chọn ảnh** → app hiện danh sách ảnh kèm giờ của từng ảnh → bấm **Sửa ảnh** mới bắt đầu đóng dấu.
- Giờ trên dấu = giờ chụp thật của từng ảnh (EXIF DateTimeOriginal). Ảnh không có EXIF thì lấy ngày giờ của tệp và ghi rõ “Giờ theo ngày tệp (ảnh không có EXIF)”. App không cho tự chọn ngày giờ để đóng lên ảnh.
- Ảnh sửa xong mở ở màn hình kết quả (xem lần lượt, **Lưu ảnh này** / **Lưu tất cả**), **không** đưa vào thư viện ảnh đã chụp.
