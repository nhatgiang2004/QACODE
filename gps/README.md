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
6. Gửi link này cho nhân viên. Mở bằng **Chrome (Android)** hoặc **Safari (iPhone)**, không mở trong trình duyệt của Zalo. Có thể chọn **Thêm vào màn hình chính** để dùng như ứng dụng.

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
- Số phiên bản hiện ở góc phải trên (ví dụ v2.13.0), trong Cài đặt và trong bảng Vị trí.
- Khi cập nhật app: sửa `APP_VERSION` trong `index.html` **và** số trong `version.json` thành cùng một số mới (ví dụ 2.7.1), rồi upload cả hai file. Điện thoại đang mở bản cũ sẽ hiện thanh "Có phiên bản mới → Cập nhật".
- Ứng dụng Camera của máy chỉ nhận ảnh vừa chụp (trong 3 phút); ảnh cũ chọn từ thư viện sẽ không được đóng dấu.

## 8. Admin – Nhập ảnh có sẵn
- Cài đặt → Quản trị → **Nhập ảnh có sẵn** → nhập mật khẩu (mặc định `VNPost@2026`, **hãy đổi ngay**).
- Ảnh được đóng dấu bằng **giờ chụp và GPS gốc (EXIF) trong file**, luôn kèm nhãn đỏ **ẢNH TẢI LÊN**. Thiếu dữ liệu gốc sẽ ghi "Không có dữ liệu gốc" – app không bao giờ dùng giờ/vị trí hiện tại cho ảnh nhập.
- Ảnh đã gửi qua Zalo/Facebook thường bị xóa EXIF; hãy dùng ảnh gốc trong thư viện máy (JPEG).
- Đổi mật khẩu: màn hình Admin → Đổi mật khẩu → nhập mật khẩu hiện tại + mật khẩu mới → **Lưu mật khẩu mới**. Không có Code.gs: mật khẩu mới lưu trên máy đó; muốn áp dụng cho mọi máy thì dán mã hiển thị vào `ADMIN_PASS_SHA256` trong `index.html`. Có Code.gs: đổi trên máy chủ, áp dụng cho mọi máy.
- Trang tĩnh nên mật khẩu chỉ là lớp chặn cơ bản (người rành kỹ thuật có thể vượt qua). Nếu dùng Code.gs (API_URL), đặt `ADMIN_PASSWORD` trong Cài đặt dự án → Thuộc tính tập lệnh; khi đó mật khẩu được kiểm tra trên máy chủ.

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
