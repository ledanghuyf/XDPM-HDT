# Thư viện Đại học — Hệ thống Quản lý Tra cứu và Mượn Trả Sách

Đề tài học phần **Xây dựng phần mềm hướng đối tượng**: Xây dựng hệ thống quản lý dịch vụ tra cứu, đặt mượn, đặt trước, gia hạn, thu phí quá hạn/bồi thường và vận hành kho tài liệu tại **Thư viện Đại học**.

- **Phiên bản:** `2.0.0`
- **Nền tảng:** Node.js `>= 22.13` (khuyến nghị Node.js 24), tích hợp sẵn `node:sqlite` (`DatabaseSync`), **0 thư viện phụ thuộc ngoài** (`zero external dependencies`).
- **Tài liệu đi kèm:**
  - Thiết kế hướng đối tượng, sơ đồ Use Case, Class, State, ERD, Sequence, trigger, RBAC & bảo mật: [THIET_KE_OOP.md](./THIET_KE_OOP.md)
  - Kịch bản trình diễn bảo vệ đồ án 10–12 phút & câu hỏi vấn đáp: [KICH_BAN_DEMO.md](./KICH_BAN_DEMO.md)

---

## 1. Tổng quan hệ thống

**Thư viện Đại học** là ứng dụng web một trang (Single Page Application) phục vụ trọn vẹn quy trình nghiệp vụ của một thư viện đại học theo kiến trúc phân lớp hướng đối tượng:

- **Tách bạch vai trò chặt chẽ (RBAC 4 vai trò):** Khách vãng lai, Sinh viên, Thủ thư và Quản trị viên; mọi quyền truy cập dữ liệu, thao tác nghiệp vụ và sao lưu cơ sở dữ liệu đều được xác thực ở phía máy chủ (`LibraryService`, `server.mjs`).
- **Toàn vẹn dữ liệu nhiều lớp & Đa hình OOP thực thụ:** Kết hợp kiểm tra quy tắc đa hình ở tầng đối tượng thông qua **Factory `createLoanPolicy(patronType, cfg)`** (`LoanPolicy` → `StudentLoanPolicy` 3 cuốn / 14 ngày / 1 lần gia hạn & `LecturerLoanPolicy` 6 cuốn / 30 ngày / 2 lần gia hạn; `FinePolicy` → `StudentFinePolicy`), tự động khóa quyền mượn 6 tháng khi quá hạn dài, tự hủy yêu cầu không đến nhận, bảo vệ hàng đợi giữ chỗ tự động, giao dịch nguyên tử SQLite (`BEGIN IMMEDIATE` ở chế độ `WAL`) và **5 trigger** cùng **3 chỉ mục duy nhất có điều kiện** tại tầng cơ sở dữ liệu.
- **Trải nghiệm học thuật & quầy lưu hành tốc độ cao:** Giao diện dịu mắt theo bảng màu *Warm Archival Paper* (Sáng) & *Midnight Study Charcoal* (Tối) hỗ trợ **Chế độ Sáng / Tối không chớp trắng khi tải lại** (`public/theme-init.js`), kệ *Sách được đánh giá cao* cuộn mượt GPU `translate3d` tự đảo chiều 2 chiều, tìm kiếm tiếng Việt không dấu & ISBN linh hoạt, **mượn trực tuyến 1 chạm**, **Thẻ bạn đọc điện tử & phiếu mượn gắn mã vạch Code 39 chuẩn SVG**, **Nhận trả nhanh bằng mã vạch** (hỗ trợ cả trả *Bình thường / Hỏng / Mất sách*), bảng điều khiển **Thống kê SVG 3 tầng** (4 KPI, biểu đồ xu hướng cột kép 14 / 30 ngày & Donut tình trạng kho, thẻ xếp hạng 3 tab + khối thu phạt/quá hạn, menu chọn **Xuất CSV** gọn gàng), **Tùy chỉnh giao diện trang web tập trung** và **Sao lưu CSDL SQLite một chạm** (`VACUUM INTO`).
- **Triển khai siêu gọn:** Không cần cài đặt `npm install`, không cần chạy tiến trình cơ sở dữ liệu rời; dữ liệu lưu trong tệp SQLite duy nhất `data/library.sqlite` và tự động nâng cấp lược đồ cùng trigger an toàn từ phiên bản cũ.

---

## 2. Tính năng chính theo vai trò

### 2.1. Khách vãng lai (`guest`) — 1 mục điều hướng (`Tra cứu sách`)
- **Tra cứu sách tinh gọn & Tìm nhanh tức thì:** Giao diện banner tối giản, hộp **Gợi ý tìm kiếm nhanh tức thì** (gõ ≥ 2 ký tự xổ ngay 5 đầu sách khớp nhất kèm bìa nhỏ & trạng thái, hỗ trợ phím tắt **`/`** để nhảy nhanh vào ô tìm kiếm), giữ nguyên kệ *Sách được đánh giá cao* (GPU `translate3d` mượt tự đảo chiều 2 chiều); tìm kiếm không dấu theo tên sách, tác giả, mã đầu sách, chuyên ngành, nhà xuất bản, năm, mô tả, vị trí kệ hoặc **ISBN có/không dấu gạch ngang**; hiển thị 1 lưới thẻ đồng nhất (bấm thẳng vào thẻ sách để xem chi tiết, chỉ giữ đúng 1 nút hành động chính ở cuối thẻ).
- **Xem chi tiết, Sơ đồ kệ SVG & Học thuật:** Xem số bản sẵn mượn tự do (`free_available`), **Sơ đồ mặt bằng kho mở 2 tầng bằng SVG** tô sáng đúng khu kệ (`Khu A → I`), **Ngày dự kiến trả sớm nhất** kèm số người đang chờ khi hết bản tự do, khám phá **Sách liên quan cùng chuyên ngành**, hộp **Trích dẫn học thuật** chuẩn **APA 7th** & **IEEE**, đánh giá từ sinh viên, trang *Hướng dẫn & Nội quy* riêng (4 bước mượn, hạn mức theo loại bạn đọc, câu hỏi thường gặp), tìm theo từng trường (tên sách, tác giả, ISBN, nhà xuất bản) và cột *Bộ lọc* (chuyên ngành, năm xuất bản, còn bản), bật/tắt **Chế độ Sáng / Tối** và đăng nhập theo ngữ cảnh.

### 2.2. Sinh viên (`student`) — 3 mục điều hướng (`Tra cứu sách`, `Sách của tôi`, `Thẻ & Hồ sơ`)
Đăng nhập xong hệ thống đưa thẳng sinh viên vào màn hình **`Tra cứu sách`** để tìm và mượn tài liệu nhanh nhất:
- **Tra cứu sách & Mượn 1 chạm:** Đầu trang tự động hiển thị thanh nhắc 1 dòng (kèm nút *Xem Sách của tôi*) khi sinh viên bị khóa quyền mượn, có sách quá hạn, nợ phạt đạt ngưỡng chặn hoặc có sách đặt trước sẵn sàng nhận; tự động gắn nhãn **Đang mượn** cho đầu sách sinh viên đang giữ (chặn gửi yêu cầu trùng); dùng số bản tự do (`free_available`) không tính bản đang giữ cho người đặt trước; hiển thị **Ngày dự kiến trả sớm nhất** khi hết bản tự do; bỏ hoàn toàn **Giỏ mượn** — bấm trực tiếp vào thẻ sách để xem chi tiết và thao tác **mượn trực tuyến 1 chạm** (`Mượn sách` / `Đặt trước` vào hàng đợi FIFO ngay trên thẻ sách hoặc trong hộp thoại Chi tiết); lưu **Tủ sách yêu thích**; viết/sửa/xóa đánh giá sao (1–5 sao kèm xác nhận xóa trực tiếp).
- **Sách của tôi (tập trung quản lý cá nhân với 4 chỉ số mini, dải cảnh báo & 3 tab):**
  - **4 chỉ số mini** tương tác ở đầu trang (đang mượn kèm thanh tiến độ hạn mức, yêu cầu & đặt trước, quá hạn/sắp đến hạn, phí phạt) đi kèm các **dải cảnh báo quan trọng**: khóa quyền mượn kèm ngày mở khóa (`Khóa đến DD/MM/YYYY`), tạm dừng mượn khi tổng nợ phạt đạt/vượt ngưỡng (`50.000 đ`), sách sắp đến hạn có nút **Gia hạn** 1 chạm và thông báo đặt trước sẵn sàng nhận.
  - Tab **Mượn & Lịch sử:** Chuyển nhanh phạm vi *Đang mượn* / *Tất cả lịch sử* kèm **thanh tiến độ hạn trả trực quan** (xanh → vàng khi ≤ 3 ngày → đỏ khi quá hạn), nhãn **Hạn trả hôm nay**, hiển thị đầy đủ *Bình thường / Hỏng / Trả mất*, giải thích rõ lý do nếu bị chặn gia hạn; tự **Gia hạn trực tuyến**; xem và in **Phiếu mượn / trả tài liệu** có mã vạch Code 39.
  - Tab **Yêu cầu & Đặt trước:** Có công tắc lọc *Đang hoạt động* / *Tất cả lịch sử*, hiển thị đồng thời khối *Yêu cầu mượn* (tự hủy sau `3` ngày chưa đến quầy nhận sách) và khối *Hàng đợi đặt trước* (thứ tự xếp hàng `#1`, `#2`..., hạn giữ sách khi *Sẵn sàng nhận*) kèm nút hủy.
  - Tab **Phí phạt:** Phân biệt rõ **Phiếu phạt** chưa thanh toán (kèm hướng dẫn đóng tại Quầy Lưu hành và cảnh báo ngưỡng chặn mượn) và **Biên lai** (*Đã thanh toán* / *Đã miễn giảm* kèm ngày thu và tên thủ thư xử lý), kèm tính tạm phí quá hạn đang phát sinh.
- **Thẻ & Hồ sơ:** Xem thông tin bạn đọc, **Thẻ bạn đọc điện tử có mã vạch Code 39 chuẩn SVG** (quét được thực tế, gắn nhãn trạng thái khóa khi cần, hỗ trợ in sắc nét trên nền trắng ngay cả ở Dark Mode), danh sách *Tủ sách yêu thích*, đổi mật khẩu có nút ẩn/hiện cho cả 3 trường, kết hợp Trung tâm thông báo (biểu tượng chuông, nhận thông báo tự khóa/tự mở khóa/tự hủy yêu cầu) và thông báo toast tầng trên cùng (`popover="manual"`).

### 2.3. Thủ thư (`librarian`) — 5 mục điều hướng (2 nhóm: *Nghiệp vụ* & *Quản lý*)
Thủ thư tập trung vào **5 màn hình nghiệp vụ chuyên trách** (`Tổng quan`, `Quầy Mượn & Trả`, `Kho sách`, `Sinh viên & Phạt`, `Thống kê`) và **không có mục `Tra cứu sách`** dành cho bạn đọc (bấm vào biểu tượng thương hiệu sẽ quay về *Tổng quan*):
- **Tổng quan:** Bảng điều khiển Quầy Lưu hành hiển thị tồn kho, yêu cầu cần duyệt (kèm nút **Giao sách / Từ chối**, tình trạng bản sẵn có và hạn giữ chỗ đặt trước), số cuốn đang mượn/quá hạn, công nợ phí phạt và các lượt mượn đang mở.
- **Quầy Mượn & Trả (gộp gọn thành 2 tab: *Lập phiếu & Trả sách* · *Yêu cầu & Đặt trước*):**
  - Tab **Lập phiếu & Trả sách:** Bố cục 2 cột tối giản; thanh **Nhận trả nhanh bằng mã bản sách**; **1 ô tìm-chọn bạn đọc thông minh hỗ trợ tiếng Việt không dấu** (`#student-suggestions`, hiện rõ nhãn *Giảng viên* / *Bị khóa* / *Quá hạn*) kiểm tra điều kiện đa hình theo thời gian thực (**Sinh viên**: 3 cuốn / 14 ngày · **Giảng viên**: 6 cuốn / 30 ngày); thẻ **Bản sách đã chọn** (`selected-copy-chips`); tự động mở **Phiếu mượn mã vạch Code 39** ngay sau khi lập phiếu; nhận trả từng cuốn đủ **3 tình trạng** (*Bình thường / Hỏng / Mất sách*); nút **Nhắc trả sách** 1 chạm gửi thông báo tới toàn bộ bạn đọc quá hạn & sắp đến hạn; gia hạn tại quầy, in phiếu và xuất CSV.
  - Tab **Yêu cầu & Đặt trước** (có huy hiệu đếm tổng yêu cầu chờ + đặt trước sẵn sàng): chuyển nhanh giữa *Yêu cầu mượn* (tự động hết hạn yêu cầu chờ quá `requestHoldDays` ngày, duyệt giao đúng bản sẵn có bảo vệ bản đang giữ chỗ `ready`, từ chối có lý do) và *Hàng đợi đặt trước* (điều phối chặt chẽ theo thứ tự **FIFO**: giao sách hoặc hủy).
- **Kho sách:** Tab *Đầu sách* (tìm kiếm gồm chuyên ngành/NXB, lọc chuyên ngành & trạng thái, gợi ý mã tự động, **Nhập đầu sách hàng loạt từ tệp CSV** kèm nút tải tệp CSV mẫu & xem trước dữ liệu, xuất CSV đầu sách) và tab *Bản sách* (gộp thành 1 nút `Thêm bản sách` nhập số lượng `1..20`, tự kích hoạt đặt trước; bấm tên đầu sách xem chi tiết). Thủ thư không có quyền xóa vĩnh viễn đầu sách.
- **Sinh viên & Phạt:** Tab *Hồ sơ sinh viên* (hỗ trợ phân loại **Sinh viên / Giảng viên**, gợi ý mã tự động, tìm kiếm gồm email, lọc hoạt động/bị khóa/quá hạn/nợ phạt, hiển thị nhãn `Giảng viên` / `Khóa đến ...` / `Chặn mượn`, xuất CSV, mở khóa thủ công xóa `locked_until`, in thẻ điện tử) và tab *Phí phạt* (lập phạt, thu tiền, miễn giảm, in biên lai, xuất CSV).
- **Thống kê (bố cục 3 tầng gọn gàng):**
  - Thanh đầu trang gom 3 nút xuất dữ liệu thành **1 menu chọn `Xuất CSV`** (*CSV Giao dịch · CSV Đầu sách · CSV Phí phạt*).
  - **Tầng 1:** 4 thẻ KPI kèm tỷ lệ phần trăm (`% sẵn có`, `% đã hoàn trả`, phạt tạm tính, `% đã thu`).
  - **Tầng 2:** 2 biểu đồ SVG song song — **Xu hướng mượn – trả SVG cột kép (14 / 30 ngày)** (lưới nét đứt, cột bo tròn, nhãn tổng `Mượn X · Trả Y`) và **biểu đồ tròn Donut SVG tình trạng kho bản sách** (tổng số bản ở tâm vòng tròn + chú giải số lượng & `%`).
  - **Tầng 3 (2 cột dưới):** Cột trái là **thẻ xếp hạng chuyển 3 tab** (`Top sách` có ảnh bìa thu nhỏ `miniCover` / `Top bạn đọc` có avatar chữ cái / `Chuyên ngành` có thanh tiến độ `%`); cột phải gồm **khối tổng hợp thu phạt** (thanh phân đoạn *Đã thu / Miễn giảm / Chưa thu* + 3 ô chỉ số gọn) và **danh sách sách quá hạn cần thu hồi** (hoặc trạng thái xanh *"Không có sách quá hạn"*).

### 2.4. Quản trị viên (`admin`) — 5 mục điều hướng (2 nhóm: *Tổng quan & Kho* & *Quản trị*)
Quản trị viên làm việc trên **5 mục điều hướng** (`Tổng quan`, `Kho sách`, `Tài khoản`, `Cấu hình & Giao diện`, `Thống kê & Nhật ký`) và có thể mở xem trước trang chủ `Tra cứu sách` qua nút **Xem trang chủ** trong tab *Chỉnh sửa trang web* (kèm thanh nút *Quay lại Quản trị*):
- **Tổng quan:** Theo dõi thống kê toàn hệ thống, bảng cấu hình **9 tham số nghiệp vụ** hiện hành (đầy đủ đơn vị) và 6 dòng nhật ký mới nhất kèm liên kết *Xem tất cả*.
- **Kho sách:** Toàn quyền biên mục đầu sách/bản sách giống Thủ thư (gồm nút `Thêm bản sách` gộp nhập số lượng `1..20`), bổ sung quyền **Xóa đầu sách an toàn** (hiển thị cảnh báo số lượng yêu cầu/đặt trước đang mở `open_queue_count`, cho phép xóa vĩnh viễn nếu chưa phát sinh lịch sử mượn trả, chặn xóa nếu đã có lịch sử giao dịch và gợi ý *Ngừng phục vụ*).
- **Tài khoản:** Thêm nhanh tài khoản ngay trên trang, **sửa trực tiếp tại chỗ ngay trên dòng bảng** (gõ tìm kiếm không làm mất dữ liệu đang nhập dở), tự gắn nhãn & vô hiệu hóa sinh viên đã có tài khoản trong danh sách liên kết, từ chối tên đăng nhập chứa khoảng trắng, đặt lại mật khẩu, khóa/mở khóa nhanh (tự thu hồi phiên cũ) và tự bảo vệ không cho khóa hoặc hạ quyền tài khoản quản trị đang sử dụng.
- **Cấu hình & Giao diện:**
  - Tab *Quy định mượn*: Gom **9 tham số chính sách** thành **3 nhóm gọn gàng** — *(1) Mượn & Gia hạn* (`maxBooks`, `loanDays`, `maxRenewals`), *(2) Phí phạt & Tự khóa quá hạn* (`finePerDay`, `overdueLockDays`, `lockMonths`, `maxUnpaidFine`), và *(3) Giữ yêu cầu & Đặt trước* (`requestHoldDays`, `reservationHoldDays`) — áp dụng ngay cho giao dịch mới, giữ nguyên hạn trả phiếu cũ, ghi đầy đủ cả 9 tham số vào nhật ký kiểm toán; kèm nút **Sao lưu CSDL (.sqlite)** 1 chạm.
  - Tab *Chỉnh sửa trang web* & nút **Xem trang chủ**: Tùy chỉnh tập trung tên thương hiệu, tiêu đề banner, mô tả, thông báo toàn trang, bảng màu học thuật hoặc mã màu HEX tùy chọn ngay trong biểu mẫu rõ ràng, có hộp thoại xác nhận khi khôi phục mặc định và nút **Xem trang chủ** để kiểm tra kết quả hiển thị thực tế.
- **Thống kê & Nhật ký:** Tab *Thống kê tổng hợp* sử dụng **bố cục 3 tầng** (menu chọn **Xuất CSV** + nút **Sao lưu CSDL (.sqlite)** 1 chạm; 4 KPI → 2 biểu đồ SVG Xu hướng 14/30 ngày & Donut tình trạng kho → 2 cột dưới: thẻ chuyển 3 tab `Top sách` / `Top bạn đọc` / `Chuyên ngành` và khối tổng hợp thu phạt + danh sách quá hạn) và tab *Nhật ký hoạt động* hiển thị tối đa **200 thao tác kiểm toán mới nhất** (`audits`) kèm ô tìm kiếm, bộ lọc theo hành động, **Xuất CSV nhật ký** và nút **Sao lưu CSDL (.sqlite)** 1 chạm (`GET /api/backup`).

---

## 3. Ngăn xếp công nghệ

| Thành phần | Công nghệ sử dụng | Ghi chú |
| --- | --- | --- |
| Môi trường chạy | Node.js `>= 22.13` (ES Modules) | Khuyến nghị Node.js 24, không dùng thư viện ngoài |
| Máy chủ HTTP | `node:http`, `node:fs`, `node:os`, `node:url`, `node:child_process` | Chỉ lắng nghe `127.0.0.1`, cung cấp `/api/library`, `/api/backup`, `/theme-init.js` |
| Cơ sở dữ liệu | `node:sqlite` (`DatabaseSync`) | Chế độ `WAL`, `foreign_keys=ON`, 15 bảng, 8 chỉ mục, 5 trigger, sao lưu `VACUUM INTO` |
| Bảo mật & Mật mã | `node:crypto` | `PBKDF2-SHA256` (120.000 vòng), `timingSafeEqual`, Cookie `HttpOnly; SameSite=Strict`, CSP `script-src 'self'` |
| Giao diện người dùng | HTML5, CSS3, Vanilla JS (ES Module) | Không framework/bundler, `theme-init.js` chống chớp Dark Mode, mã vạch Code 39 SVG, biểu đồ xu hướng & Donut SVG, Top-Layer Toast `popover="manual"`, `@media print` |
| Kiểm thử tự động | `node:test`, `node:assert/strict` | 8 tệp kiểm thử, 50 kịch bản kiểm thử đơn vị, tích hợp, đa hình chính sách và giao diện |

---

## 4. Cấu trúc thư mục dự án

```text
ThuVienSinhVien/
├── server.mjs                  # Máy chủ HTTP, phiên cookie, Origin/CSRF, rate-limit, ảnh bìa, /theme-init.js, GET /api/backup
├── package.json                # Khai báo dự án (type: module, engines >=22.13, scripts start/test/check)
├── CHAY_WEBSITE.bat            # Khởi chạy nhanh trên Windows và tự mở trình duyệt
├── KIEM_THU.bat                # Chạy nhanh toàn bộ bộ kiểm thử tự động trên Windows
├── README.md                   # Tài liệu tổng quan và hướng dẫn sử dụng dự án
├── THIET_KE_OOP.md             # Báo cáo phân tích thiết kế OOP, Use Case, Class, State, ERD, Sequence, RBAC và bảo mật
├── KICH_BAN_DEMO.md            # Kịch bản trình diễn bảo vệ đồ án 10–12 phút và 10 câu hỏi vấn đáp
├── database/
│   └── schema.sql              # Lược đồ SQLite (15 bảng, 8 chỉ mục, 5 trigger toàn vẹn hỗ trợ trả available/damaged/lost)
├── src/
│   ├── domain.mjs              # DomainError, addMonths, LoanPolicy, StudentLoanPolicy, LecturerLoanPolicy, createLoanPolicy (Factory), FinePolicy, StudentFinePolicy, authorize
│   ├── repository.mjs          # LibraryRepository (DatabaseSync, #migrate tự động gồm locked_until, patron_type & trigger, backupTo VACUUM INTO, BEGIN IMMEDIATE)
│   ├── library-service.mjs     # LibraryService (#r, 16 phương thức riêng tư, RBAC, đa hình SV/GV, tự khóa/mở khóa, nhắc hạn, nhập CSV, giữ chỗ FIFO, phạt, site)
│   ├── security.mjs            # Băm/kiểm chứng mật khẩu PBKDF2-SHA256 và salt ngẫu nhiên
│   └── seed.mjs                # Khởi tạo dữ liệu mẫu một lần (21 đầu sách, 5 sinh viên + 1 giảng viên GV001, 4 tài khoản, giao dịch mẫu)
├── public/
│   ├── index.html              # Khung SPA, nạp đồng bộ /theme-init.js, <dialog>, Top-Layer #toast popover="manual" và vùng in
│   ├── theme-init.js           # Tệp khởi tạo Sáng/Tối đồng bộ trước khi vẽ giao diện (chống chớp F5, tuân thủ CSP script-src 'self')
│   ├── app.js                  # Toàn bộ SPA: OPAC mượn 1 chạm, Kệ GPU translate3d, APA 7th/IEEE, Code 39 SVG, Quầy nhanh, Trả mất, Thống kê 3 tầng SVG, tùy chỉnh trang web, menu CSV
│   ├── style.css               # Hệ thống thiết kế dịu mắt (Warm Archival Paper & Midnight Study Charcoal, responsive, @media print nền trắng mực đen)
│   ├── favicon.svg             # Biểu tượng thương hiệu Thư viện Đại học
│   └── covers/                 # Ảnh bìa sách mẫu (16 ảnh JPG theo ISBN + 5 bìa SVG minh họa)
├── tools/
│   └── generate-covers.mjs     # Tiện ích sinh bìa SVG (300×420) theo chuyên ngành cho sách chưa có ảnh thật
├── tests/                      # Bộ kiểm thử tự động (8 tệp *.test.mjs với 50 kịch bản kiểm thử)
└── data/                       # Tự tạo ở lần chạy đầu, chứa library.sqlite (cùng tệp WAL)
```

---

## 5. Hướng dẫn cài đặt và khởi chạy

### Yêu cầu môi trường
- **Node.js từ `22.13` trở lên** (khuyến nghị Node.js 24 LTS).
- **Không cần chạy `npm install`** vì hệ thống sử dụng 100% mô-đun chuẩn đi kèm Node.js.

### Cách 1: Chạy nhanh trên Windows (khuyến nghị)
1. Mở thư mục dự án và nhấp đúp **`CHAY_WEBSITE.bat`**.
2. Tập lệnh sẽ tự kiểm tra phiên bản Node.js `>= 22.13`, đặt cổng mặc định `3000` (nếu biến `PORT` chưa được gán), chạy `node server.mjs --open` và tự động mở trình duyệt tại **`http://127.0.0.1:3000`**.
3. Giữ cửa sổ dòng lệnh mở trong suốt quá trình sử dụng; nhấn `Ctrl + C` khi muốn dừng máy chủ.

### Cách 2: Chạy bằng dòng lệnh (`npm` / PowerShell)
Mở terminal tại thư mục gốc của dự án và chạy:

```powershell
npm start
```

Hoặc chạy trực tiếp bằng Node.js:

```powershell
node server.mjs
```

Sau đó mở trình duyệt tại **`http://127.0.0.1:3000`**.

- **Đổi cổng khi cổng 3000 đang được sử dụng (PowerShell):**
  ```powershell
  $env:PORT = "3001"
  npm start
  ```
- **Chỉ định tệp cơ sở dữ liệu khác (tùy chọn):**
  ```powershell
  $env:LIBRARY_DB = "data/demo.sqlite"
  npm start
  ```
- **Tạo lại bìa minh họa SVG cho các sách mẫu chưa có ảnh thật (tùy chọn):**
  ```powershell
  node tools/generate-covers.mjs
  ```

> **Lưu ý vận hành:**
> - Thông báo `ExperimentalWarning: SQLite is an experimental feature` trên một số bản Node.js 22 là cảnh báo mặc định của runtime, không ảnh hưởng tới hoạt động của chương trình.
> - **Sao lưu dữ liệu an toàn:** Quản trị viên có thể bấm nút **Sao lưu CSDL (.sqlite)** ngay trên giao diện (`GET /api/backup`, dùng `VACUUM INTO`) để tải bản sao nguyên tử khi máy chủ đang hoạt động. Nếu sao chép/xóa thủ công thư mục `data/` (gồm `library.sqlite`, `-wal`, `-shm`), hãy dừng máy chủ trước.
> - **Nâng cấp từ bản cũ:** Chép thư mục `data/` sang bản mới rồi khởi chạy; `LibraryRepository.#migrate()` sẽ tự động bổ sung bảng, cột (`renewals`, `isbn`, `students.locked_until`), 4 tham số cấu hình mới và nâng cấp trigger `validate_return` (hỗ trợ `'lost'`) mà không làm mất dữ liệu cũ. Nếu trình duyệt lưu bộ nhớ đệm giao diện cũ, nhấn `Ctrl + F5`.

---

## 6. Tài khoản mẫu và dữ liệu khởi tạo

Dữ liệu mẫu được tạo tự động **duy nhất một lần** ở lần khởi chạy đầu tiên (`src/seed.mjs`).

### 6.1. Tài khoản đăng nhập mẫu (mật khẩu chung: `Demo@2026`)

| Vai trò | Tên đăng nhập | Mật khẩu | Tên hiển thị | Hồ sơ liên kết |
| --- | --- | --- | --- | --- |
| Sinh viên | `sinhvien` | `Demo@2026` | Lê Đăng Huy | `SV001` (đang mượn `B001-1` còn hạn; đã trả `B007-1`) |
| Sinh viên | `minhanh` | `Demo@2026` | Nguyễn Minh Anh | `SV002` (đang mượn `B003-1` còn hạn) |
| Thủ thư | `thuthu` | `Demo@2026` | Nguyễn Thanh Lan | — |
| Quản trị viên | `admin` | `Demo@2026` | Quản trị thư viện | — |

### 6.2. Hồ sơ sinh viên mẫu phục vụ trình diễn nghiệp vụ

| MSSV | Họ và tên | Lớp & Khoa | Trạng thái mẫu |
| --- | --- | --- | --- |
| `SV001` | Lê Đăng Huy | CNTT K23A · Công nghệ thông tin | Hoạt động · Đang giữ 1 cuốn (`B001-1`, phiếu `PM001`), có 1 lịch sử đã trả (`PM004`) |
| `SV002` | Nguyễn Minh Anh | CNTT K23B · Công nghệ thông tin | Hoạt động · Đang giữ 1 cuốn (`B003-1`, phiếu `PM003`) |
| `SV003` | Trần Thu Hà | KT K24A · Kinh tế | Hoạt động · Đang giữ 1 cuốn **quá hạn 3 ngày** (`B005-1`, phiếu `PM002`) — dùng minh họa chặn mượn, tính phí quá hạn và quy trình trả mất/hỏng |
| `SV004` | Phạm Quốc Bảo | NN K24B · Ngoại ngữ | **Bị khóa quyền mượn** (`blocked`) — dùng minh họa chặn mượn tại quầy |
| `SV005` | Võ Gia Hân | CNTT K24A · Công nghệ thông tin | Hoạt động · Chưa mượn cuốn nào (`0/3`) — dùng minh họa lập phiếu nhiều cuốn |

### 6.3. Kho tài liệu mẫu
- **21 đầu sách** học thuật chia thành **9 chuyên ngành kho mở** (Khu kệ `A` đến `K`: Lý luận chính trị, Khoa học cơ bản, Công nghệ thông tin, Kinh tế – Quản trị, Y – Dược, Nông nghiệp – Thủy sản, Văn hóa Khmer Nam Bộ, Ngoại ngữ, Kỹ năng).
- Mỗi đầu sách có **3 bản sách** (`63 bản sách` ban đầu, trong đó `B012-3` được đặt mẫu ở trạng thái *Hỏng* để minh họa quản lý tồn kho).
- **16 ảnh bìa thật** (`.jpg`) đối chiếu theo ISBN và **5 bìa minh họa** (`.svg`) sinh bằng `tools/generate-covers.mjs`; thủ thư và quản trị viên có thể tải lên ảnh bìa mới (`JPG`/`PNG`/`WebP`, tối đa `1 MB`).

---

## 7. Quy định nghiệp vụ mặc định

Các thông số dưới đây được khởi tạo mặc định và Quản trị viên có thể thay đổi trực tiếp trên giao diện:

- **Giới hạn mượn (`maxBooks`):** Tối đa **3 cuốn** chưa trả trên toàn bộ các phiếu của một sinh viên (phạm vi cấu hình `1–20`).
- **Thời hạn mượn (`loanDays`):** **14 ngày lịch** theo múi giờ Việt Nam `Asia/Ho_Chi_Minh` (phạm vi `1–90`); đúng ngày hạn trả chưa tính quá hạn; thay đổi thời hạn không làm thay đổi hạn trả của các phiếu đã lập trước đó.
- **Gia hạn (`maxRenewals`):** Tối đa **1 lần / cuốn** (phạm vi `0–5`), cộng thêm 1 chu kỳ `loanDays` tính từ hạn cũ; chỉ hợp lệ khi sách chưa quá hạn, sinh viên không có sách quá hạn nào khác, không bị khóa quyền mượn, tổng phí phạt chưa thanh toán dưới ngưỡng `maxUnpaidFine` và **không có bạn đọc nào đang xếp hàng đặt trước** khi đầu sách không còn bản tự do (`avail <= ready && waiting > 0`).
- **Phí phạt quá hạn & Bồi thường (`finePerDay`):** **2.000 đ / ngày / cuốn** (phạm vi `0–100.000`), tự động lập phiếu phạt (`PP...`) khi nhận trả trễ hạn qua `StudentFinePolicy`; hỗ trợ đồng thời ghi nhận sách **Hỏng** (`damaged`) hoặc **Mất sách** (`lost`) — khi báo mất sách đã quá hạn, hệ thống lập riêng phiếu phạt quá hạn và phiếu bồi thường mất sách, đồng thời cập nhật trạng thái bản sách sang `lost`.
- **Tự khóa quyền mượn khi quá hạn dài (`overdueLockDays` & `lockMonths`):** Khi sinh viên có sách chưa trả quá hạn từ **10 ngày** trở lên (phạm vi `0–90`, đặt `0` để tắt), hệ thống tự động đặt `students.status = 'blocked'` và `students.locked_until = addMonths(today(), 6)` (**6 tháng**, phạm vi `1–24`), ghi nhật ký *Khóa quyền mượn tự động* và gửi thông báo cho sinh viên. Sinh viên vẫn đăng nhập và tra cứu tài khoản được nhưng bị chặn mượn, gửi yêu cầu, đặt trước và gia hạn kèm ngày mở khóa; khi đến/qua `locked_until` và không còn sách quá hạn chưa trả, hệ thống **tự mở khóa** (`status = 'active', locked_until = NULL`) và gửi thông báo (hoặc Thủ thư mở khóa thủ công cũng tự xóa `locked_until`).
- **Ngưỡng nợ phí phạt chặn mượn (`maxUnpaidFine`):** Tổng phí phạt chưa thanh toán đạt từ **50.000 đ** trở lên (phạm vi `0–10.000.000`, đặt `0` để tắt) sẽ tự động chặn mượn mới, gửi yêu cầu, đặt trước và gia hạn cho đến khi sinh viên đóng phạt hoặc được miễn giảm dưới ngưỡng.
- **Giữ sách đặt trước (`reservationHoldDays`):** **3 ngày** (phạm vi `1–14`) kể từ khi bản sách trả tốt hoặc nhập mới kích hoạt lượt đầu hàng đợi FIFO (`waiting` → `ready`). Các lượt `ready` quá ngày tự động hết hạn (`expired`) và đẩy tiếp cho người kế sau; bản sách đang giữ chỗ được bảo vệ không thể bị mượn tại quầy hay yêu cầu trực tuyến lấy mất.
- **Yêu cầu mượn trực tuyến & Tự hủy quá hạn (`requestHoldDays`):** Yêu cầu `pending` không khóa bản sách ngay; tổng số sách đang giữ cộng yêu cầu chờ không vượt quá `maxBooks`; hệ thống chặn yêu cầu trùng khi sinh viên đang mượn chính đầu sách đó hoặc khi toàn bộ bản sẵn có đang được giữ cho lượt đặt trước `ready`. Nếu sinh viên quá **3 ngày** (`requestHoldDays`, phạm vi `1–14`) không đến quầy nhận sách, hệ thống tự động chuyển yêu cầu sang `cancelled` kèm lý do và gửi thông báo.

---

## 8. Kiểm thử tự động và kiểm tra cú pháp

Hệ thống đi kèm bộ kiểm thử tự động tích hợp sẵn bằng `node:test`, chạy hoàn toàn trên cơ sở dữ liệu SQLite trong bộ nhớ (`:memory:`) hoặc thư mục tạm, không làm ảnh hưởng dữ liệu thật trong `data/`:

```powershell
# Chạy toàn bộ 47 kịch bản kiểm thử tự động (hoặc nhấp đúp KIEM_THU.bat)
npm test

# Kiểm tra cú pháp tệp nguồn chính
npm run check
```

**Phạm vi 47 kịch bản kiểm thử (8 tệp trong `tests/`: `covers.test.mjs`, `http.test.mjs`, `library.test.mjs`, `policies.test.mjs`, `renewal.test.mjs`, `requests.test.mjs`, `services.test.mjs`, `ui.test.mjs`):**
1. **Chính sách hướng đối tượng & ranh giới ngày:** Lớp cơ sở trừu tượng `LoanPolicy` (gồm `renew()`), `StudentLoanPolicy`, `FinePolicy` (gồm `calculateCompensation()` & `compensationReason()`), `StudentFinePolicy`, ranh giới đúng hạn/quá hạn.
2. **Xác thực, phiên & RBAC chặt chẽ:** Quyền riêng tư dữ liệu sinh viên, kiểm chứng ranh giới vai trò giữa Khách – Sinh viên – Thủ thư – Quản trị viên (mã `401`/`403`/`404`/`409`), chặn khoảng trắng tên đăng nhập và ghi đầy đủ 9 tham số cấu hình trong nhật ký.
3. **Lưu hành, Trả mất & Toàn vẹn SQLite:** Mượn nhiều cuốn, trả từng cuốn (`available`/`damaged`/`lost`), bảo vệ bản đang mượn qua `protect_borrowed_copy`, hoàn tác nguyên tử (`ROLLBACK`), nâng cấp tự động trigger `validate_return` trên cơ sở dữ liệu cũ không mất dữ liệu.
4. **Yêu cầu mượn & gia hạn:** Yêu cầu mượn 1 chạm (`requestBook`) và API nhiều cuốn (`requestBooks`), chặn gửi yêu cầu trùng đầu sách đang mượn, giao sách đúng đầu sách, từ chối kèm lý do, gia hạn 1 lần, đánh số mã tuần tự (`PM...`, `YC...`, `DT...`, `PP...`).
5. **Đặt trước FIFO, Bảo vệ giữ chỗ & Phí phạt:** Xếp hàng khi hết bản tự do, tự động hết hạn `ready` trong `state()`, chống lấy mất bản giữ chỗ từ mượn quầy/yêu cầu, thực thi nghiêm ngặt FIFO, chặn ngừng phục vụ (`active=0`) khi còn hàng chờ mở, tự lập phiếu phạt quá hạn và bồi thường hỏng/mất, thu tiền và miễn giảm.
6. **Ảnh bìa, HTTP, Quản trị & Sao lưu:** Sinh bìa SVG thoát ký tự đặc biệt, kiểm tra magic bytes & chặn path traversal, kiểm tra `Origin`/Cookie `HttpOnly; SameSite=Strict`/tiếng Việt đa byte, `saveSite`, `deleteBook` an toàn, `/theme-init.js` và sao lưu `GET /api/backup`.
7. **Chính sách tự động & Nâng cấp lược đồ (`policies.test.mjs` — 11 kịch bản):** Kiểm chứng `addMonths()` (kẹp cuối tháng UTC), tự khóa 6 tháng khi quá hạn từ 10 ngày (`students.locked_until`), tính idempotent trên `state()`, tự mở khóa khi hết hạn & hết sách quá hạn, mở khóa thủ công xóa `locked_until`, tự hủy yêu cầu sau 3 ngày (`requestHoldDays`), chặn/gỡ chặn theo ngưỡng nợ phạt `50.000 đ` (`maxUnpaidFine`) và tự bổ sung cột `students.locked_until` trên CSDL cũ không mất dữ liệu.
8. **Giao diện SPA, CSP, Tương phản, Thương hiệu & Tài liệu (`ui.test.mjs`):** Kiểm thử tĩnh không có trình xử lý nội tuyến (tuân thủ CSP `script-src 'self'`), kiểm soát thương hiệu nhất quán, tương phản WCAG AA+ Sáng/Tối, 0 class CSS thiếu, xác thực toàn bộ 7 sơ đồ Mermaid, mô phỏng kệ GPU `translate3d` và dựng giao diện Mock-DOM cho 4 vai trò (Khách 1 mục, Sinh viên 3 mục & mượn 1 chạm, Thủ thư 5 mục không có `catalog`, Quản trị viên 5 mục, bỏ sắp xếp `avail`, trang Thống kê 3 tầng có SVG Donut/cột kép/3 tab xếp hạng/thu phạt/menu Xuất CSV).

---

## 9. Tài liệu chi tiết

- **[THIET_KE_OOP.md](./THIET_KE_OOP.md):** Kiến trúc phân lớp, sơ đồ Use Case 4 vai trò, phân tích các lớp OOP, sơ đồ lớp UML, sơ đồ trạng thái Bản sách & Đặt trước, sơ đồ ERD 15 bảng, cơ chế giao dịch/5 trigger/migration/sao lưu `VACUUM INTO`, ma trận RBAC và kiến trúc bảo mật.
- **[KICH_BAN_DEMO.md](./KICH_BAN_DEMO.md):** Kịch bản trình diễn trực tiếp 10–12 phút cho buổi bảo vệ đồ án (4 vai trò và đầy đủ điểm nhấn nghiệp vụ + OOP) kèm 10 gợi ý trả lời câu hỏi vấn đáp.
