# Cài đặt Web App "Tái tục Bảo hiểm" (có đăng nhập & phân quyền)

Web app đọc và ghi trực tiếp vào Google Sheet *Datas Khách hàng đăng ký mua Bảo hiểm*:
- Tab **DATAS**: khách hàng và hợp đồng. Script tự thêm cột **Tài khoản phụ trách** ở cuối tab.
- Tab **TAIKHOAN**: script tự tạo. Lưu tài khoản đăng nhập, bộ phận và tài khoản ngân hàng.
- Tab **CAUHINH**: script tự tạo. Lưu tên đơn vị, logo, địa chỉ, hotline, màu chủ đạo.
- Tab **DICHVU**: script tự tạo. Danh mục dịch vụ bảo hiểm.
- Tab **DONGPHI**: script tự tạo. Lịch sử đóng phí và gia hạn, mỗi lần thu tiền là một dòng.
- Cột **Mã HĐ** trong DATAS: app tự sinh (HD000001…), dùng để nối hợp đồng với các phiếu thu.

## 1. Cập nhật mã
1. Mở Google Sheet, vào **Tiện ích mở rộng → Apps Script**.
2. Dán đè toàn bộ nội dung file `Code.gs` vào **Code.gs**.
3. Dán đè toàn bộ nội dung file `Index.html` vào **Index**.
4. Bấm **Lưu**.

## 2. Khởi tạo (chỉ làm 1 lần)
1. Trên thanh công cụ, chọn hàm **`khoiTao`** rồi bấm **Chạy**.
2. Cấp quyền nếu Google hỏi. Nếu thấy "chưa xác minh", bấm **Nâng cao → Đi tới… → Cho phép**.
3. Kết quả:
   - Tab **TAIKHOAN** được tạo cùng tài khoản quản trị `admin`, mật khẩu `Admin@123`.
   - Tab DATAS có thêm cột **Tài khoản phụ trách**.

## 3. Triển khai lại
Vì app giờ có màn hình đăng nhập riêng, nhân viên không cần tài khoản Google.
1. Vào **Triển khai → Quản lý triển khai**, bấm biểu tượng bút chì.
2. Thiết lập:
   - **Phiên bản:** *Phiên bản mới*
   - **Thực thi với tư cách:** *Tôi*
   - **Người có quyền truy cập:** *Bất kỳ ai* (Anyone)
3. Bấm **Triển khai**. Link `/exec` giữ nguyên.

> Với quyền "Bất kỳ ai", ai có link đều thấy màn hình đăng nhập. Dữ liệu chỉ hiện sau khi đăng nhập đúng. Hãy đặt mật khẩu mạnh cho admin.

## 4. Lần đăng nhập đầu tiên
1. Mở link app, đăng nhập bằng `admin` / `Admin@123`.
2. Vào menu tên ở góc phải → **Đổi mật khẩu** để thay mật khẩu mặc định (app không bắt buộc, nhưng nên đổi).
3. Vào menu tên của bạn ở góc phải → **Thông tin tài khoản**, nhập họ tên, số điện thoại và tài khoản ngân hàng.
4. Vào mục **Tài khoản**, bấm **Thêm tài khoản** để tạo tài khoản cho từng nhân viên: tên đăng nhập (có thể dùng số điện thoại, ví dụ `0912345678`), mật khẩu (ví dụ `123456`), bộ phận, vai trò, số tài khoản ngân hàng. Nhân viên đăng nhập dùng luôn, không bị bắt đổi mật khẩu.

## 5. Giao khách hàng cho nhân viên
- **Hợp đồng đang có:** cột *Tài khoản phụ trách* đang trống, nên chỉ Quản trị thấy. Có 2 cách giao:
  - Trên app, mở từng hợp đồng và chọn **Tài khoản phụ trách**.
  - Trên Sheet, gõ **tên đăng nhập** của nhân viên (ví dụ `lan`) vào cột *Tài khoản phụ trách*. Cách này nhanh hơn khi giao nhiều dòng.
  - Nếu tên đăng nhập là số điện thoại, Sheet có thể tự bỏ số 0 ở đầu (0912… thành 912…). App vẫn tự nhận đúng tài khoản, không cần sửa tay.
- **Hợp đồng mới:** nhân viên thêm hợp đồng thì hợp đồng tự thuộc về chính họ. Quản trị viên chọn được người phụ trách khi thêm hoặc sửa.
- Mục **Tài khoản** hiện dòng *Hợp đồng chưa giao*. Bấm **Xem** để lọc ra các hợp đồng cần giao.

## Cấu hình đơn vị và danh mục dịch vụ (Quản trị)
Vào mục **Cấu hình** trên thanh bên:
- **Thông tin đơn vị sử dụng:**
  - Nhập tên đơn vị, tên viết tắt, khẩu hiệu, địa chỉ, hotline, email, mã số thuế, website.
  - Bấm **Chọn logo**, hoặc kéo thả ảnh vào khung. Ảnh tự thu nhỏ còn 256px.
  - Chọn màu chủ đạo cho nút bấm.
  - Bấm **Lưu cấu hình**. Logo và tên đơn vị hiện ngay ở màn đăng nhập, thanh bên và tiêu đề trang.
- **Danh mục dịch vụ:**
  - Bấm **Thêm dịch vụ** để tạo dịch vụ mới (Sức khoẻ, Tài sản, Du lịch…): chọn biểu tượng, màu, cách tính hạn, thời hạn mặc định và nhãn ô số.
  - **Cách tính hạn:** *Theo ngày hết hạn* (như bảo hiểm xe) hoặc *Đóng phí hằng năm* (như BHNT).
  - **Thời hạn mặc định:** khi nhập hợp đồng, chọn Từ ngày thì Đến ngày tự cộng thêm số tháng này.
  - **Đổi tên dịch vụ:** cột "Loại phương tiện" trong DATAS được cập nhật theo.
  - **Ngừng dùng** để ẩn dịch vụ khỏi form nhập, dữ liệu cũ vẫn giữ. Chỉ xoá được dịch vụ chưa có hợp đồng nào.
  - Loại có trong Sheet nhưng chưa khai báo hiện nhãn **Chưa khai báo**. Bấm vào để khai báo.

## Đóng phí và gia hạn (tab DONGPHI)
- Mỗi hợp đồng chỉ có **một dòng** trong DATAS. Từ ngày và Đến ngày trong DATAS là **kỳ hiện hành**.
- Bấm **Ghi nhận đóng phí** (BHNT) hoặc **Gia hạn** (xe, dịch vụ khác): app thêm một phiếu vào DONGPHI, gồm kỳ, ngày đóng, số tiền, hình thức, số biên lai và người thu, đồng thời cập nhật kỳ hiện hành của hợp đồng.
- Mục **Thu phí** trên thanh bên: số tiền đã thu theo tháng, chia tiền mặt và chuyển khoản, bảng kê từng phiếu, sao chép bảng kê để dán vào Excel hoặc Zalo.
- Mở một hợp đồng sẽ thấy **Lịch sử đóng phí** của hợp đồng đó.
- Quản trị viên xoá được phiếu nhập nhầm. Xoá phiếu **không** tự đổi lại kỳ hiện hành, nên cần sửa lại ngày trong hợp đồng nếu cần.
- Thêm khách trực tiếp trên Sheet thì có thể để trống Mã HĐ. App tự gán mã ở lần đăng nhập sau.

### Chuyển dữ liệu cũ (chạy 1 lần)
1. **Tạo bản sao file Sheet** (Tệp → Tạo bản sao) để dự phòng.
2. Trong Apps Script, chọn hàm **`chuyenDoiDongPhi`** và bấm **Chạy**.
3. Hàm sẽ gộp các dòng trùng hợp đồng (do gia hạn hoặc đóng phí kiểu cũ), giữ dòng mới nhất, chuyển các kỳ cũ và kỳ hiện hành đã mua sang DONGPHI. Nhật ký thực thi ghi số phiếu đã chuyển và số dòng đã gộp.
4. Chạy lại lần nữa cũng không tạo trùng.

## Cập nhật phiên bản mới (Quản trị)

App tự so với bản mới nhất đăng trên GitHub (`QACODE/baohiem/version.json`). Khi có bản mới, Quản trị thấy thanh **"Có phiên bản mới …"** ở đầu trang. Bấm **Xem & cập nhật**:
1. **Mở Apps Script** (nút có sẵn).
2. **Tải Code.gs** → bấm lần nữa để **sao chép** → dán đè vào Code.gs. Làm tương tự với **Index**.
3. **Lưu** → **Triển khai → Quản lý triển khai → ✏️ → Phiên bản mới → Triển khai**.

Nếu chỉ dán 1 trong 2 file, app báo **"Code.gs và Index chưa cùng phiên bản"**. Kiểm tra tay: menu tài khoản → **Kiểm tra phiên bản mới**.
Lần đầu dùng chức năng này, có thể Google hỏi cấp quyền kết nối ngoài: chạy hàm `khoiTao` một lần trong Apps Script.

## Cài app lên điện thoại

Mở **https://nhatgiang2004.github.io/QACODE/baohiem/** trên điện thoại:
- **Android (Chrome):** bấm **Cài app lên điện thoại** (thẻ trên Tổng quan, hoặc menu **Thêm**) → **Cài đặt**.
- **iPhone (Safari):** nút **Chia sẻ** → **Thêm vào MH chính** → **Thêm**.
- Mở từ Zalo/Facebook: bấm **⋯ → Mở bằng trình duyệt** trước.

Biểu tượng tên **Tái tục Bảo hiểm** (khiên trắng trên nền xanh ngọc), mở toàn màn hình như app.

## Bố cục màu

**Cấu hình → Bố cục màu của app:** chọn 1 trong 9 bộ màu (Ngọc lam PTI, Xanh biển, Bưu điện, Lục bảo, Tím hoàng gia, Hồng san hô, Đỏ đô, Cam hoàng hôn, Than chì) hoặc **Tuỳ chỉnh** (màu nền menu + màu nhấn). Bấm là xem thử ngay; **Lưu cấu hình** để áp dụng cho mọi người (menu, màn đăng nhập, nút bấm, thanh trạng thái điện thoại). Có tự đổi theo chế độ tối của máy.

## Phân giao khách hàng chưa có người theo dõi (Quản trị)

Sau khi nhập DS tái tục, hợp đồng nào chưa tự gán được người phụ trách sẽ vào mục **Phân giao** (menu trái; trên điện thoại nằm trong **Thêm**, có số đỏ). Tổng quan cũng hiện thanh nhắc "N hợp đồng chưa giao". Màn kết quả nhập có nút **Phân giao N hợp đồng chưa giao**.
- Hợp đồng được **gom theo điểm bán**. Mỗi nhóm có ô **Giao cả nhóm cho…** (gợi ý sẵn người khai điểm bán đó trong TAIKHOAN/DANHMUC) → **Giao N**. Khi giao cả nhóm, điểm bán được **ghi nhớ vào TAIKHOAN** của người nhận, nên lần nhập sau tự gán.
- Chọn lẻ: bấm vào từng dòng (hoặc ô chọn cả nhóm) → thanh **Đã chọn** → chọn người → **Giao**. Có thể chọn **Bỏ giao** để trả về "chưa giao".
- **Gán luôn điểm bán của người nhận**: hợp đồng chưa có điểm bán sẽ nhận điểm bán của người được giao.
- Mỗi dòng hiện đủ thông tin để biết địa bàn: họ tên, SĐT, **địa bàn** (xã/phường lấy từ địa chỉ; không có địa chỉ thì suy từ điểm bán), địa chỉ, điểm bán + mã BC, loại, biển số, số ấn chỉ cũ, mã HĐ, hiệu lực, phí, trạng thái, **NV bán cũ** (theo file tỉnh), nguồn nhập. Có nhãn **khác điểm bán** khi địa chỉ ở xã khác điểm bán, và **Khách quen của …** khi SĐT đã có hợp đồng do nhân viên khác phụ trách. Nút ✏️ mở hồ sơ đầy đủ.
- **Gom theo**: điểm bán, địa bàn (xã/phường) hoặc NV bán cũ. Nhóm không có người khai điểm bán sẽ gợi ý theo khách quen.
- Chuyển sang **Tất cả hợp đồng** để giao lại hợp đồng đã có người phụ trách (VD nhân viên nghỉ việc). Lọc theo điểm bán, nguồn nhập, ô tìm kiếm.

## Tab DANHMUC: tự gán điểm bán

Tạo tab **DANHMUC** với các cột **Mã bưu cục | Điểm bán | Tên nhân viên** (tuỳ chọn thêm cột **Tài khoản** = tên đăng nhập để chỉ định chính xác). Mỗi điểm bán một dòng.

App tìm tài khoản phụ trách cho từng điểm bán theo thứ tự:
1. Cột **Tài khoản** trong DANHMUC (nếu có).
2. **Tên nhân viên** = Họ tên (hoặc Tên trên DS tỉnh) trong TAIKHOAN; trùng tên thì chọn người có **Bộ phận** khớp điểm bán.
3. Tên chưa có tài khoản → tài khoản có **Bộ phận** khớp điểm bán (VD bộ phận "VHX Thiệu Giang" ≈ "Điểm BĐVHX Thiệu Giang"). So có giữ dấu thanh: "Thiệu Hóa" khác "Thiệu Hòa".
4. Không tìm được → "Chưa có tài khoản": tạo tài khoản hoặc ghi cột Tài khoản.

**Tài khoản → Đối chiếu DANHMUC điểm bán** cho xem kết quả từng điểm bán, rồi **Áp dụng**: ghi Mã bưu cục/Điểm bán vào TAIKHOAN và gán điểm bán cho hợp đồng cũ chưa có (theo người phụ trách).
Khi **nhập DS tái tục**, người phụ trách được gán theo: TAIKHOAN (mã BC/điểm bán đã khai) → DANHMUC → tên nhân viên trong file → bộ phận. Dòng ghi nhân viên "Cas" vẫn tự gán đúng nhờ DANHMUC.
**Hợp đồng mới** tự nhận điểm bán của người phụ trách (khi người đó có đúng 1 điểm bán).

## Nhập danh sách tái tục của Bưu điện tỉnh (Quản trị)

Hằng tháng tỉnh gửi file Excel khách hàng đến kỳ đáo hạn (cột: Mã bưu cục, Điểm bán, Tên nhân viên, Họ và tên khách hàng, Số điện thoại, Địa chỉ, Biển kiểm soát, Số ấn chỉ cũ, Loại BH, Mức phí, Ngày bắt đầu, Ngày kết thúc).

**Chuẩn bị 1 lần, tab TAIKHOAN:** app tự thêm 3 cột cuối để đối chiếu. Sửa trong app ở **Tài khoản → chọn nhân viên → Đối chiếu DS tái tục của tỉnh**:
- **Mã bưu cục**: mã của các điểm bán nhân viên phụ trách, nhiều mã cách nhau dấu phẩy (VD `445820, 445830`).
- **Điểm bán**: chỉ cần khi nhiều người chung 1 mã bưu cục (VD `KHL Thiệu Hóa`).
- **Tên trên DS tỉnh**: khi file ghi tên khác Họ tên (VD `Trinh Thi Hien`).

**Nhập:** Tái tục (hoặc Hợp đồng) → **Nhập DS tái tục** → chọn file .xlsx. App đọc file ngay trên trình duyệt, rồi:
1. **Gán người phụ trách** theo thứ tự: tên nhân viên trong file ↔ Họ tên / Tên trên DS tỉnh → mã bưu cục → điểm bán. Nhóm chưa khớp (thường là dòng "Cas") chọn tay trong bảng; tích **Lưu các lựa chọn gán tay** để tháng sau tự khớp.
2. **So với dữ liệu đang có** theo biển số (bỏ dấu chấm, gạch, khoảng trắng) hoặc số ấn chỉ cũ (dòng không có cả hai thì so theo họ tên + ngày hết hạn):
   - chưa có → **thêm mới** (trạng thái mặc định "Chưa liên hệ", có Mã HĐ);
   - đã có nhưng thiếu thông tin hoặc hạn cũ hơn → **bổ sung** (không ghi đè trạng thái, người phụ trách đã giao);
   - đã có hạn mới hơn → **đã tái tục**, bỏ qua;
   - trùng biển số / số ấn chỉ ngay trong file → bỏ qua dòng sau.
3. Bấm **Nhập**. Hợp đồng mới ghi xuống cuối tab DATAS, kèm các cột app tự thêm: **Mã bưu cục, Điểm bán, Địa chỉ, Số ấn chỉ cũ, Nguồn nhập**.

Nhập lại cùng một file không tạo trùng: các dòng đã nhập hiện "Đã có". Danh sách Hợp đồng có thêm bộ lọc **Mọi điểm bán**; ô tìm kiếm tìm được cả điểm bán, mã bưu cục, số ấn chỉ, nguồn nhập.

## Phân quyền
| | Quản trị | Nhân viên |
|---|---|---|
| Xem khách hàng | Tất cả | Chỉ khách có *Tài khoản phụ trách* là mình |
| Thêm / sửa / xoá hợp đồng | Tất cả | Chỉ hợp đồng của mình |
| Đổi người phụ trách | Có | Không |
| Quản lý tài khoản, bộ phận, khoá tài khoản, đặt lại mật khẩu | Có | Không |
| Sửa thông tin cá nhân và tài khoản ngân hàng của mình | Có | Có |
| Cấu hình đơn vị, danh mục dịch vụ | Có | Không |
| Nút "Mở Sheet" | Có | Ẩn |

## Đăng nhập và bảo mật
- **Ghi nhớ đăng nhập:** nếu đánh dấu thì giữ đăng nhập 30 ngày trên thiết bị đó. Nếu không đánh dấu, phiên tự hết khi đóng trình duyệt (tối đa 8 giờ).
- **Hiện/ẩn mật khẩu:** bấm biểu tượng con mắt trong ô mật khẩu.
- **Nhập sai 5 lần:** tài khoản tạm khoá đăng nhập 15 phút.
- **Mật khẩu:** không giới hạn độ dài hay loại ký tự, chỉ cần không để trống.
- **Lưu mật khẩu:** mật khẩu được mã hoá (SHA-256, có muối) trước khi lưu vào tab TAIKHOAN, không lưu dạng chữ thường.
- **Nghỉ việc:** chọn Trạng thái **Khoá** để chặn đăng nhập ngay. Dữ liệu và lịch sử vẫn giữ nguyên.
- **Quên mật khẩu:** quản trị viên mở tài khoản của nhân viên, nhập mật khẩu mới vào ô *Đặt lại mật khẩu* rồi bấm Lưu.
- **Quản trị viên quên mật khẩu:** nếu không còn tài khoản Quản trị nào khác, chạy lại `khoiTao` sau khi tạm đổi cột *Vai trò* của mình trên tab TAIKHOAN thành "Nhân viên". Tài khoản `admin` sẽ được đặt lại về `Admin@123`.

## Lưu ý quan trọng
- **Không đổi thứ tự cột của các tab TAIKHOAN, CAUHINH, DICHVU.** Có thể ẩn các tab này đi.
- Nếu sửa hợp đồng bị báo lỗi *"Không ghi được cột … (ô …)"*, nghĩa là ô đó trên Sheet có danh sách chọn hoặc kiểu dữ liệu không nhận giá trị mới. Thêm giá trị vào danh sách chọn của cột đó trên Sheet.
- **Chỉ chia sẻ Google Sheet cho người quản lý.** Ai mở được Sheet thì thấy toàn bộ khách hàng và số tài khoản ngân hàng của nhân viên, và sửa được tab TAIKHOAN. Nhân viên chỉ nên dùng link app.
- Cột **Ghi chú** của DATAS được dùng làm Trạng thái (Đã mua, Đã liên hệ, Chưa liên hệ, Đã nộp, Chưa nộp).
- Với BHNT, kỳ phí tiếp theo được tính theo ngày kỷ niệm hằng năm của "Từ ngày".
