# Kịch bản Trình diễn Bảo vệ Đồ án — Thư viện Đại học

Tài liệu hướng dẫn trình diễn trực tiếp toàn bộ hệ thống **Thư viện Đại học (v2.0)** trong khoảng **10–12 phút** theo trình tự 4 vai trò (**Khách → Sinh viên → Thủ thư → Quản trị viên**), kết hợp đối chiếu nhanh sơ đồ thiết kế OOP và **10 câu trả lời ngắn gọn** cho các câu hỏi vấn đáp thường gặp về **OOP** và **SQLite**.

---

## 1. Chuẩn bị trước buổi bảo vệ (2 phút)

1. **Kiểm tra môi trường và bộ kiểm thử tự động:**
   ```powershell
   node -v          # Cần >= 22.13 (khuyến nghị 24)
   npm test         # Xác nhận 50/50 kịch bản kiểm thử đều đạt (0 lỗi)
   ```
2. **Đưa dữ liệu về trạng thái mẫu sạch (nếu đã thử nghiệm trước đó):**
   - Dừng máy chủ (`Ctrl + C`), xóa hoặc đổi tên thư mục `data/`.
   - Nhấp đúp **`CHAY_WEBSITE.bat`** (hoặc chạy `npm start`) để tự động tạo mới `data/library.sqlite` với bộ dữ liệu mẫu chuẩn và mở trình duyệt tại **`http://127.0.0.1:3000`**.
3. **Bảng tra cứu nhanh tài khoản & mã dữ liệu mẫu (mật khẩu chung: `Demo@2026`):**

| Tài khoản / Mã | Vai trò / Ý nghĩa | Trạng thái mẫu ban đầu |
| --- | --- | --- |
| `sinhvien` (`SV001` · Lê Đăng Huy) | Sinh viên chính | Đang mượn `B001-1` (còn hạn, chưa gia hạn), còn **2 suất** mượn |
| `minhanh` (`SV002` · Nguyễn Minh Anh) | Sinh viên thứ hai | Đang mượn `B003-1` (dùng phối hợp kịch bản Đặt trước & bảo vệ giữ chỗ) |
| `thuthu` (Nguyễn Thanh Lan) | Thủ thư | Vận hành Quầy Lưu hành tốc độ cao, quét trả nhanh, hàng đợi FIFO, trả mất, thu phạt |
| `admin` (Quản trị thư viện) | Quản trị viên | Biểu đồ xu hướng SVG, lọc nhật ký, sao lưu CSDL 1 chạm, chỉnh sửa giao diện trang web, xóa sách an toàn |
| `SV003` (Trần Thu Hà) | Hồ sơ mẫu quá hạn | Đang giữ `B005-1` **quá hạn 3 ngày** (tạm tính `6.000 đ`) — dùng minh họa trả **Mất sách** & đa hình `FinePolicy` |
| `SV004` (Phạm Quốc Bảo) | Hồ sơ mẫu bị khóa | `blocked` — bị khóa quyền mượn |
| `SV005` (Võ Gia Hân) | Hồ sơ mẫu trống | Đang mượn `0/3` cuốn — dùng mượn hết 3 bản của `B002` (*Clean Code*) |

---

## 2. Kịch bản trình diễn trực tiếp theo 4 vai trò (10–12 phút)

### Phần 1 — Khách vãng lai (`Guest`) & Trải nghiệm OPAC (~1,5 phút)

1. **Điều hướng tối giản, Banner gọn & Kệ sách nổi bật:**
   - Chỉ ra thanh menu ngang chỉ có **2 mục** (`Tra cứu sách`, `Hướng dẫn`) — nguyên tắc đặc quyền tối thiểu, không rò rỉ dữ liệu bạn đọc hay quầy lưu hành; banner đầu trang tối giản (đã bỏ 4 ô số liệu thừa).
   - Giới thiệu kệ **Sách được đánh giá cao** xếp hạng theo đánh giá và độ mới, chuyển động GPU `translate3d` mượt 2 chiều và dừng êm khi di chuột vào; bộ sắp xếp tinh gọn (bỏ tùy chọn *"Nhiều bản sẵn"*).
2. **Tìm kiếm thông minh (Tiếng Việt không dấu + ISBN) & Lưới thẻ sách gọn:**
   - Gõ không dấu ở ô tìm kiếm (vd: `thuat toan`), sau đó thử gõ **ISBN có dấu gạch ngang** (vd: `978-0-262-04630-5`) rồi nhấn **`Enter`** — trang tự cuộn mượt xuống `#catalog-results` và khớp chính xác dù dữ liệu lưu không dấu gạch.
   - Chỉ ra lưới thẻ sách gọn gàng (đã bỏ chế độ đổi Lưới/Danh sách và nút *"Chi tiết"* thừa — **bấm thẳng vào ảnh bìa, tiêu đề hoặc thân thẻ sách** để xem chi tiết; cuối mỗi thẻ chỉ giữ đúng 1 nút hành động chính).
3. **Chi tiết sách: Trích dẫn APA 7th / IEEE, Sách liên quan & Đăng nhập theo ngữ cảnh:**
   - Bấm trực tiếp vào một thẻ sách để mở hộp thoại Chi tiết → bấm nút **Trích dẫn** → chuyển qua lại giữa tab **APA 7th** và **IEEE** → bấm **Sao chép**.
   - Kéo xuống mục **Sách liên quan cùng chuyên ngành** (bấm thử một đầu sách liên quan để mở liền mạch), xem đánh giá sinh viên và mở trang **Hướng dẫn** trên menu (đọc động 9 quy định gồm khóa 6 tháng khi quá hạn 10 ngày, tự hủy yêu cầu sau 3 ngày và ngưỡng nợ phạt `50.000 đ`).
4. **Chế độ Sáng / Tối không chớp trắng (Zero-Flash Dark Mode):**
   - Bấm biểu tượng **Mặt trăng / Mặt trời** chuyển sang Dark Mode rồi nhấn **`F5`** tải lại trang → nhấn mạnh giao diện **không chớp trắng** nhờ tệp `public/theme-init.js` chạy đồng bộ mà vẫn giữ CSP chặt chẽ `script-src 'self'`.
   - Từ hộp thoại chi tiết sách (hoặc nút cuối thẻ), bấm **Đăng nhập để mượn** (minh họa đăng nhập theo ngữ cảnh: sau khi đăng nhập sẽ mở lại đúng cuốn sách đang xem).

---

### Phần 2 — Sinh viên (`sinhvien` / `Demo@2026`) (~2 phút)

1. **Đăng nhập vào thẳng `Tra cứu sách`, Menu 3 mục & Mượn 1 chạm:**
   - Đăng nhập nhanh bằng nút dùng thử **Sinh viên** (`sinhvien`) → hệ thống đưa thẳng vào **`Tra cứu sách`** với menu ngang **5 mục** (`Tra cứu sách`, `Sách yêu thích`, `Sách của tôi`, `Thẻ & Hồ sơ`, `Hướng dẫn`). Thử chọn trường **Tác giả** ở ô tìm kiếm và lọc theo năm xuất bản ở cột **Bộ lọc**.
   - Chỉ ra cuốn `B001` đã tự động hiển thị nút vô hiệu hóa **Đang mượn** (chống gửi trùng yêu cầu mượn; máy chủ cũng chặn với `409`).
   - Bấm biểu tượng trái tim lưu yêu thích 1 cuốn (cập nhật cục bộ mượt không giật kệ sách), rồi trình diễn **mượn trực tuyến 1 chạm** (đã bỏ hoàn toàn **Giỏ mượn** rườm rà): bấm trực tiếp nút **Mượn sách** ngay trên 2 đầu sách còn sẵn (vd: `B004` và `B006`) để gửi ngay 2 yêu cầu mượn trong 1 chạm.
2. **Đánh giá sách & Màn hình `Sách của tôi` (4 chỉ số mini + Dải cảnh báo + 3 tab):**
   - Bấm thẳng vào 1 thẻ sách mở Chi tiết → chọn số sao và nhận xét ngắn → bấm **Gửi đánh giá** (điểm trung bình cập nhật ngay, giữ nguyên vị trí cuộn).
   - Mở mục **`Sách của tôi`**: chỉ ra **4 chỉ số mini** tương tác ở đầu trang, dải cảnh báo thông minh và **3 tab gọn**:
     - Tab **Mượn & Lịch sử:** Chỉ ra **thanh tiến độ hạn trả siêu mảnh** (xanh → vàng ≤ 3 ngày → đỏ quá hạn) dưới mỗi cuốn đang mượn; bấm **Gia hạn** cho cuốn `B001-1` (`PM001`) → hạn trả cộng thêm **14 ngày**, hiển thị *"Đã gia hạn 1 lần"*; chuyển nhanh phạm vi *Đang mượn* / *Tất cả lịch sử*.
     - Tab **Yêu cầu & Đặt trước:** Dùng công tắc *Đang hoạt động* / *Tất cả lịch sử* để xem ngay 2 yêu cầu `B004`, `B006` ở trạng thái **Chờ xử lý** (nhắc rõ tự hủy sau **3 ngày** chưa đến nhận) và khối *Hàng đợi đặt trước* ngay bên dưới.
     - *(Bổ sung tại Chi tiết sách & Tìm kiếm)* Nhấn phím **`/`** để nhảy nhanh vào ô tìm kiếm, gõ `clean` để trình diễn **hộp gợi ý tìm kiếm tức thì** xổ xuống 5 đầu sách khớp, bấm mở Chi tiết sách và chỉ ra **Sơ đồ mặt bằng kho mở 2 tầng bằng SVG** tô sáng đúng khu kệ (`Khu C`).
     - Tab **Phí phạt:** Phân biệt rõ *Phiếu phạt* chưa đóng và *Biên lai* đã thanh toán/miễn giảm.
3. **Thẻ bạn đọc mã vạch Code 39 (`Thẻ & Hồ sơ`):**
   - Mở mục **`Thẻ & Hồ sơ`**: giới thiệu **Thẻ bạn đọc điện tử gắn mã vạch Code 39 chuẩn SVG** (quét được bằng máy đọc mã vạch thực tế), nút **In thẻ** (chế độ in nền trắng chữ đen sắc nét), tủ sách yêu thích và hộp thoại đổi mật khẩu.

---

### Phần 3 — Thủ thư (`thuthu` / `Demo@2026`) (~4 phút)

1. **Menu gọn 5 mục nghiệp vụ & Duyệt yêu cầu trong `Quầy Mượn & Trả`:**
   - Đăng xuất, đăng nhập **Thủ thư** (`thuthu`). Chỉ ra menu ngang có **5 mục nghiệp vụ** cộng mục `Hướng dẫn` (`Tổng quan`, `Quầy Mượn & Trả`, `Kho sách`, `Sinh viên & Phạt`, `Thống kê` — KHÔNG có `Tra cứu sách`; bấm logo đầu trang sẽ về *Tổng quan*) và hộp *Cần xử lý tại quầy* trên **Tổng quan**.
   - Mở **`Quầy Mượn & Trả`** → chuyển sang tab **Yêu cầu & Đặt trước** (mục *Yêu cầu mượn*):
     - Với yêu cầu 1 của `SV001`: bấm **Giao sách**, chọn bản sách sẵn có → xác nhận tạo phiếu mượn mới và tự trừ tồn kho.
     - Với yêu cầu 2 của `SV001`: bấm **Từ chối**, nhập lý do (vd: `"Tài liệu đang kiểm kê"`) → xác nhận gửi thông báo tự động cho sinh viên.
2. **Tab `Lập phiếu & Trả sách` tốc độ cao (Tìm bạn đọc không dấu, Đa hình Sinh viên vs Giảng viên, Nhắc trả sách 1 chạm & Phiếu in Code 39):**
   - Chuyển sang tab **Lập phiếu & Trả sách** (bố cục 2 cột gọn gàng):
     - Gõ **`hoang nam`** (không dấu!) vào ô chọn bạn đọc → hộp gợi ý tức thì hiện **`GV001 · TS. Trần Hoàng Nam`** kèm nhãn **`Giảng viên`** → chọn để chứng minh **Đa hình OOP (`LecturerLoanPolicy` qua Factory `createLoanPolicy`)**: hạn mức tự động chuyển sang **6 cuốn · 30 ngày · 2 lần gia hạn** (khác với `SV005` chỉ **3 cuốn · 14 ngày · 1 lần gia hạn**)!
     - Gõ **`SV004`** → cảnh báo **Bị khóa quyền mượn**; gõ **`SV003`** → cảnh báo **Còn sách quá hạn**; bấm nút **Nhắc trả sách** ngay phía trên bảng mượn trả (hoặc trong trang *Thống kê*) để gửi thông báo nhắc hạn hàng loạt trong 1 chạm.
     - Gõ **`SV005`** (*Võ Gia Hân*, `0/3 cuốn`), lọc `B002` và tích chọn cả 3 bản **`B002-1`, `B002-2`, `B002-3`** → chỉ ra các thẻ **Selected-copy chips** hiển thị cố định phía trên giúp không bị mất dấu khi lọc sang đầu sách khác.
     - Bấm **Xác nhận lập phiếu mượn** → hệ thống **tự động mở ngay Phiếu mượn mã vạch Code 39** có đầy đủ tên thủ thư lập phiếu (`Nguyễn Thanh Lan`).
3. **Ngày dự kiến trả sớm nhất, Đặt trước 1 chạm FIFO, Nhận trả nhanh mã vạch & Bảo vệ giữ chỗ:**
   - *(Đặt trước 1 chạm)* Đăng xuất nhanh, đăng nhập **`minhanh`** (`SV002`) — vào thẳng **`Tra cứu sách`**, bấm thẳng vào thẻ cuốn `B002` (*Clean Code*, lúc này đã hết bản tự do): chỉ cho hội đồng thấy dòng **Ngày dự kiến trả sớm nhất** (`earliest_due_at`) và số người chờ → bấm **Đặt trước** 1 chạm → vào hàng đợi vị trí **`#1` (`Đang xếp hàng`)** (xem tại `Sách của tôi` → tab *Yêu cầu & Đặt trước*).
   - *(Chặn gia hạn & Quét mã trả nhanh)* Quay lại **`thuthu`** → **`Quầy Mượn & Trả`** (tab *Lập phiếu & Trả sách*): chỉ ra nhãn **"Có người đặt trước"** chặn gia hạn 3 bản `B002` của `SV005`.
   - Tại thanh **Nhận trả nhanh bằng mã bản sách** ở đầu trang, nhập **`B002-1`** rồi nhấn **`Enter`** → mở thẳng hộp thoại nhận trả → giữ tình trạng **Bình thường** → xác nhận trả: hệ thống **tự động nâng đặt trước của `SV002` lên `Sẵn sàng nhận`** (giữ 3 ngày) và gửi thông báo cho `minhanh`.
   - *(Bảo vệ giữ chỗ)* Nhấn mạnh bản `B002-1` lúc này được bảo vệ (`free_available = 0`), gắn nhãn đang giữ cho đặt trước nên sinh viên vãng lai hoặc yêu cầu mới không thể lấy mất (`409 Conflict`). Chuyển ngay sang tab **Yêu cầu & Đặt trước** (trong `Quầy Mượn & Trả`) → chọn **Hàng đợi đặt trước** → bấm **Giao sách** cho `SV002` hoàn tất vòng đời đặt trước FIFO.
4. **Quy trình Trả Mất sách (`lost`), Gộp nút `Thêm bản sách` & Sinh viên/Phạt:**
   - Tại thanh **Nhận trả nhanh bằng mã bản sách**, gõ **`B005-1`** + **`Enter`** (lượt mượn quá hạn **3 ngày** của **`SV003`** — tạm tính `6.000 đ`).
   - Đổi tình trạng sang **Mất sách · Ghi nhận bồi thường** → nhập phí bồi thường mất sách `85000` và ghi chú `"Sinh viên báo làm mất giáo trình"` → bấm **Xác nhận nhận sách**.
   - **Kết quả ấn tượng cho hội đồng OOP:**
     - `StudentFinePolicy` đa hình gọi đồng thời `calculateOverdue()` (`6.000 đ`) và `calculateCompensation("lost", 85000)` + `compensationReason("lost", "B005-1")`, tự động lập **2 phiếu phạt tách biệt** (tổng nợ **`91.000 đ` >= ngưỡng `50.000 đ`** nên `SV003` tự động gắn nhãn **Chặn mượn** cho tới khi đóng/miễn giảm dưới ngưỡng).
     - Trigger `validate_return` (hỗ trợ `'lost'`) và `mark_returned` tự cập nhật bản `B005-1` sang trạng thái **Mất** (`lost`, thẻ màu đỏ trong Kho sách); lịch sử và phiếu in hiển thị nhãn **Trả mất**.
   - Lướt nhanh **`Kho sách`**: giới thiệu nút **Nhập CSV** (kèm **Tải tệp CSV mẫu** & xem trước dòng dữ liệu) ngay cạnh **Xuất CSV** ở tab *Đầu sách*, và nút gộp **`Thêm bản sách`** (`1..20` bản) ở tab *Bản sách*.
   - Vào **`Sinh viên & Phạt`** → tab **Hồ sơ sinh viên** (chỉ ra nhãn **Chặn mượn** của `SV003` và cột trạng thái khóa hỗ trợ `Khóa đến DD/MM/YYYY`), sau đó sang tab **Phí phạt**: lọc/tìm theo `SV003`, bấm **Thu tiền** 1 phiếu, **Miễn giảm** (nhập lý do) phiếu còn lại, bấm **Biên lai** (hiển thị tên thủ thư xử lý và ngày thu) và thử nút **Xuất CSV phạt** / **Xuất CSV sinh viên**.

---

### Phần 4 — Quản trị viên (`admin` / `Demo@2026`) & Đối chiếu Thiết kế OOP (~3 phút)

1. **Menu gọn 5 mục, Trang Thống kê 3 tầng, Menu Xuất CSV, 9 Quy định 3 nhóm & Sao lưu CSDL 1 chạm:**
   - Đăng xuất, đăng nhập **`admin`**. Chỉ ra menu ngang có **5 mục** cộng mục `Hướng dẫn` (`Tổng quan`, `Kho sách`, `Tài khoản`, `Cấu hình & Giao diện`, `Thống kê & Nhật ký`) và **Tổng quan** (bảng cấu hình 9 quy định hiện hành + 6 nhật ký gần nhất + liên kết *Xem tất cả*).
   - Mở **`Thống kê & Nhật ký`**:
     - Trình diễn trang **Thống kê tổng hợp bố cục 3 tầng** (thuần SVG, 0 thư viện ngoài, tương phản chuẩn WCAG AA+ cả Sáng/Tối):
       - Thanh tiêu đề gom gọn thành **1 menu chọn `Xuất CSV`** (*CSV Giao dịch · CSV Đầu sách · CSV Phí phạt*) + nút **Sao lưu CSDL (.sqlite)** 1 chạm.
       - **Tầng 1:** 4 thẻ KPI kèm tỷ lệ `%`.
       - **Tầng 2:** 2 biểu đồ SVG song song — **Xu hướng mượn – trả cột kép** chuyển **14 ngày / 30 ngày** & **biểu đồ tròn Donut tình trạng kho bản sách**.
       - **Tầng 3 (2 cột dưới):** Cột trái là thẻ chuyển **3 tab** (`Top sách` có ảnh bìa thu nhỏ / `Top bạn đọc` có avatar chữ cái / `Chuyên ngành` có thanh `%`); cột phải gồm **tổng hợp thu phạt** và **danh sách quá hạn**.
     - Chuyển sang tab **Nhật ký hoạt động** (hiển thị tới **200 thao tác**): lọc theo loại hành động (vd: *Trả sách*), gõ tìm kiếm, và bấm **Xuất CSV nhật ký**.
     - Bấm nút **Sao lưu CSDL (.sqlite)** → trình duyệt tải ngay tệp `thu-vien-backup-YYYY-MM-DD.sqlite` (`GET /api/backup` chạy `VACUUM INTO` nguyên tử không cần dừng máy chủ), tải lại tab Nhật ký thấy ngay dòng **`Sao lưu CSDL`**.
   - Mở **`Cấu hình & Giao diện`** → tab **Quy định mượn**: chỉ ra **9 quy định được gom gọn thành 3 nhóm** (*1. Mượn & Gia hạn*, *2. Phí phạt & Tự khóa quá hạn*, *3. Giữ yêu cầu & Đặt trước*).
2. **Chỉnh sửa giao diện trang web, Xóa sách an toàn & Tài khoản tại chỗ:**
   - Trong **`Cấu hình & Giao diện`**, chuyển sang tab **Chỉnh sửa trang web** → sửa thử tiêu đề banner, thông báo toàn trang hoặc đổi bảng màu học thuật rồi bấm **Lưu thay đổi trang web** → bấm nút **Xem trang chủ** để xem kết quả hiển thị thực tế trên `Tra cứu sách` (có dải nút *Quay lại Quản trị*), sau đó quay lại bấm **Khôi phục mặc định** (có hộp thoại xác nhận an toàn) để đưa về trạng thái ban đầu.
   - Vào **`Kho sách`**: thêm nhanh `DEMO01` (nhập số lượng `2` trong hộp thoại `Thêm bản sách` gộp), sửa tên rồi bấm **Xóa** (xóa vĩnh viễn thành công); sau đó bấm **Xóa** trên **`B001`** → hệ thống chặn xóa để bảo vệ toàn vẹn lịch sử giao dịch (và nếu đầu sách có yêu cầu/đặt trước mở, `saveBook` cũng chặn chuyển sang *Ngừng phục vụ*).
   - Vào **`Tài khoản`**: bấm **Sửa tại chỗ** ngay trên 1 dòng bảng, gõ thử vào ô tìm kiếm (nhấn mạnh dòng đang sửa không bị mất dữ liệu nhập dở), mở dropdown liên kết sinh viên chỉ ra các sinh viên đã có tài khoản bị vô hiệu hóa để tránh trùng.
3. **Kết luận bằng bộ sơ đồ trong `THIET_KE_OOP.md` (~30 giây):**
   - Mở nhanh [THIET_KE_OOP.md](./THIET_KE_OOP.md) lướt qua 7 sơ đồ Mermaid khớp 1:1 với mã nguồn: **Kiến trúc phân lớp**, **Use Case 4 vai trò**, **Class Diagram** (`LoanPolicy.renew()`, `FinePolicy.calculateCompensation()`), **2 State Diagram** (Bản sách & Đặt trước), **ERD 15 bảng** và **Sequence Diagram** trả sách.

---

## 3. Gợi ý trả lời 10 câu hỏi vấn đáp (OOP & SQLite)

### Câu 1: Tính đóng gói, kế thừa và đa hình được thể hiện cụ thể ở đâu trong mã nguồn?
- **Đóng gói:** `LibraryService` (`src/library-service.mjs`) dùng trường riêng tư ES2022 `#r` giữ `LibraryRepository` và **16 phương thức riêng tư** (`#lend`, `#eligible`, `#unpaidFineTotal`, `#syncStudentLocks`, `#expirePendingRequests`, `#copyHoldStats`, `#isBorrowingBook`, `#expireReady`, `#promoteReservation`, `#notify`, `#nextId`...), ngăn tầng HTTP thao tác trực tiếp xuống SQL. `LibraryRepository` (`src/repository.mjs`) đóng gói `DatabaseSync`, `#migrate()`, `backupTo()` và giao dịch `BEGIN IMMEDIATE`.
- **Kế thừa:** `StudentLoanPolicy extends LoanPolicy`, `StudentFinePolicy extends FinePolicy` và `DomainError extends Error` (`src/domain.mjs`).
- **Trừu tượng & Đa hình:** `LoanPolicy` định nghĩa hợp đồng trừu tượng 3 phương thức (`dueDate`, `validate`, `renew`) và `FinePolicy` định nghĩa 4 phương thức (`overdueDays`, `calculateOverdue`, `calculateCompensation`, `compensationReason`) — đều ném `DomainError(..., 501)` nếu chưa cài đặt. `LibraryService` gọi qua hợp đồng chính sách theo mẫu **Strategy** cho cả mượn/gia hạn (kể cả kiểm tra `locked_until` và ngưỡng nợ phạt `maxUnpaidFine`) lẫn phạt quá hạn và bồi thường hỏng/mất sách.

### Câu 2: Nếu trường muốn thêm chính sách riêng cho Giảng viên (mượn 10 cuốn, 30 ngày, phạt 1.000 đ/ngày, bồi thường 100% giá bìa) thì mở rộng ra sao?
- Chỉ cần tạo lớp `LecturerLoanPolicy extends LoanPolicy` và `LecturerFinePolicy extends FinePolicy` ghi đè `validate()`, `dueDate()`, `renew()`, `calculateOverdue()`, `calculateCompensation()`, rồi chọn thể hiện chính sách tương ứng theo loại bạn đọc trong `LibraryService`. Toàn bộ tầng lưu hành, giao dịch SQLite và tầng HTTP không cần viết lại.

### Câu 3: Tại sao phải kiểm tra điều kiện ở cả tầng OOP lẫn Trigger SQLite? Quy trình trả mất sách nâng cấp trigger cho CSDL cũ như thế nào?
- Đây là nguyên tắc **phòng vệ theo chiều sâu (Defense in Depth)**:
  - Tầng OOP (`StudentLoanPolicy`, `StudentFinePolicy`) phản hồi lỗi nghiệp vụ chi tiết, dễ kiểm thử đơn vị và mở rộng đa hình.
  - 5 Trigger SQLite (`validate_borrow`, `mark_borrowed`, `validate_return`, `mark_returned`, `protect_borrowed_copy`) cùng `active_copy_unique` là chốt chặn cuối tại tầng dữ liệu: kể cả truy vấn can thiệp trực tiếp vào CSDL cũng không thể cho mượn trùng bản sách hay cập nhật tình trạng trả ngoài `('available','damaged','lost')`.
  - Với CSDL bản cũ mà chưa có cột `students.locked_until`, thiếu 4 khóa cấu hình mới hoặc trigger `validate_return` chưa hỗ trợ `'lost'`, `LibraryRepository.#migrate()` tự kiểm tra `PRAGMA table_info(...)` và `sqlite_master` khi khởi động để `ALTER TABLE`, `INSERT OR IGNORE` và `DROP`/`CREATE` lại trigger mới mà không làm mất bất kỳ dữ liệu bảng nào.

### Câu 4: Chuyện gì xảy ra nếu 2 thủ thư giao cùng 1 bản sách đồng thời, hoặc có lỗi ở cuốn thứ 2 trong phiếu mượn 3 cuốn?
- `LibraryRepository.transaction()` dùng **`BEGIN IMMEDIATE`** trên SQLite bật `WAL` và `busy_timeout=2500`, nên giao dịch thứ hai phải chờ giao dịch thứ nhất hoàn tất thay vì đọc trùng trạng thái `available`.
- Nếu cuốn thứ 2 không hợp lệ (đang hỏng, bị giữ chỗ đặt trước hoặc vượt hạn mức), `DomainError` hoặc trigger `RAISE(ABORT, ...)` kích hoạt **`ROLLBACK`**, hủy cả bản ghi `loans` lẫn cuốn thứ 1 để giữ vững tính nguyên tử (ACID).

### Câu 5: Vì sao không dùng Express, Chart.js hay ORM mà dùng thuần `node:http`, `node:sqlite` và SVG tự sinh?
- Node.js `>= 22.13` đã tích hợp sẵn `node:sqlite` (`DatabaseSync`), `node:http`, `node:crypto` và `node:test`. Việc dùng **0 thư viện ngoài** (kể cả mã vạch Code 39 SVG và biểu đồ xu hướng SVG tự sinh) giúp làm nổi bật thiết kế hướng đối tượng thuần túy, kiểm soát tuyệt đối giao dịch/trigger SQLite, loại bỏ rủi ro chuỗi cung ứng và cho phép hội đồng chạy ngay bằng `CHAY_WEBSITE.bat` không cần `npm install` hay mạng Internet.

### Câu 6: Vì sao Quản trị viên không được xóa vĩnh viễn đầu sách đã có lịch sử, và vì sao không được chuyển sang Ngừng phục vụ khi còn hàng chờ?
- Bảng `loan_items` tham chiếu khóa ngoại tới `copies` và `books` để bảo toàn lịch sử mượn trả, thống kê và phí phạt. Vì vậy `deleteBook` chỉ xóa vĩnh viễn khi đầu sách chưa có dòng nào trong `loan_items` và không còn hàng chờ mở; nếu đã có lịch sử thì chuyển sang *Ngừng phục vụ (`active = 0`)*.
- Đồng thời `saveBook` chặn chuyển từ `active = 1` sang `active = 0` (`409 Conflict`) khi còn yêu cầu `pending` hoặc đặt trước `waiting`/`ready` để tránh bỏ rơi sinh viên đang xếp hàng chờ sách.

### Câu 7: Hệ thống phòng chống các lỗ hổng web phổ biến và xử lý Dark Mode dưới CSP nghiêm ngặt như thế nào?
- **Mật khẩu:** `PBKDF2-SHA256` (`120.000` vòng) + salt ngẫu nhiên `20 byte`, `timingSafeEqual` + dummy PBKDF2 chống timing attack.
- **Phiên & CSRF:** Cookie `HttpOnly; SameSite=Strict; Path=/; Max-Age=28800`, kiểm tra `Origin` + chặn `Sec-Fetch-Site: cross-site` (`403`, gồm cả `GET /api/backup`) + chặn `//` (`400`), rate limit `15 lần/phút`, tự thu hồi phiên khi khóa/đổi mật khẩu/đổi vai trò trong `saveAccount` (và chặn khoảng trắng ở `username`).
- **CSP & XSS & CSV:** `Content-Security-Policy` chặn hoàn toàn script nội tuyến (`script-src 'self'`), không dùng `onclick`/`onchange`; khởi tạo Dark Mode chống chớp trắng tách ra tệp tĩnh `/theme-init.js`; toàn bộ HTML động thoát qua `esc()` và CSV chống công thức độc hại (`=`, `+`, `-`, `@`).
- **Tải ảnh bìa:** Kiểm tra *magic bytes* thực tế của JPG/PNG/WebP, giới hạn `1 MB`, whitelist tên tệp chống path traversal.

### Câu 8: Tại sao ngày nghiệp vụ tính theo múi giờ Việt Nam, đổi quy định không sửa hạn trả phiếu cũ, và cơ chế tự khóa 6 tháng / tự hủy yêu cầu 3 ngày hoạt động ra sao?
- `today()` dùng `Asia/Ho_Chi_Minh`, `addMonths()` cộng tháng theo lịch UTC (tự kẹp cuối tháng như 31/01 + 1 tháng → 28/02 hoặc 29/02) và trigger dùng `date('now','+7 hours')` để mốc qua ngày khớp đúng giờ hành chính Việt Nam.
- Mỗi dòng `loan_items` lưu tường minh `due_at` tại lúc lập phiếu nên đổi `loanDays` cho học kỳ mới không sửa thỏa thuận của các phiếu đã ký nhận trước đó.
- `#syncStudentLocks()` (idempotent) tự đặt `students.status='blocked'` và `locked_until = addMonths(today(), lockMonths)` khi sách quá hạn từ `overdueLockDays` (10 ngày) trở lên, và tự mở lại (`active`, `locked_until=NULL`) khi đã qua `locked_until` và không còn sách quá hạn. Tương tự, `#expirePendingRequests()` tự hủy yêu cầu `pending` quá `requestHoldDays` (3 ngày) chưa nhận sách, ghi nhật ký và gửi thông báo tự động.

### Câu 9: Hệ thống ngăn mượn tại quầy lấy mất bản sách đang giữ cho bạn đọc đặt trước (`ready`) và xử lý đặt trước quá hạn ra sao?
- Trước mọi thao tác đọc (`state()`) và ghi liên quan, `#expireReady()` tự động chuyển các lượt `ready` có `expires_at < today()` sang `expired` và gọi `#promoteReservation()` nâng người `waiting` kế tiếp lên `ready`.
- `#copyHoldStats(bookId)` tính số bản thực sự tự do là `free_available = max(0, avail - ready)`. Cả `requestBook`/`requestBooks` lẫn mượn tại quầy (`#lend`) đều từ chối (`409`) nếu lấy phạm vào số bản đang giữ cho người khác; riêng trường hợp chính bạn đọc đang có lượt `ready` đến mượn trực tiếp tại quầy thì `#lend()` tự động đối khớp và hoàn tất đặt trước đó sang `fulfilled`. `fulfillReservation` cũng kiểm tra nghiêm ngặt thứ tự FIFO để không giao vượt lượt.

### Câu 10: Tại sao chức năng Sao lưu CSDL cho Quản trị viên dùng `VACUUM INTO` thay vì sao chép trực tiếp tệp `data/library.sqlite`?
- Vì cơ sở dữ liệu vận hành ở chế độ `WAL` (`Write-Ahead Logging`), các thay đổi mới có thể đang nằm trong tệp `-wal` chưa gộp về tệp `.sqlite` chính; copy trực tiếp tệp khi máy chủ đang chạy có thể tạo bản sao thiếu dữ liệu hoặc lỗi cấu trúc.
- `LibraryRepository.backupTo()` gọi **`VACUUM INTO`** (được `GET /api/backup` bọc quyền chỉ dành cho `admin`) để SQLite tạo một tệp ảnh chụp độc lập, nguyên tử và nhất quán ngay khi hệ thống vẫn đang phục vụ bình thường, xuất về trình duyệt rồi tự dọn sạch tệp tạm trong khối `finally` và ghi dấu vào nhật ký `audits`.
