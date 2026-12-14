# Báo cáo Thiết kế Hướng Đối Tượng — Thư viện Đại học (v2.0)

Tài liệu này trình bày chi tiết kiến trúc phần mềm, sơ đồ Use Case theo 4 vai trò, phân tích các lớp hướng đối tượng, sơ đồ lớp UML, sơ đồ trạng thái vòng đời đối tượng, lược đồ cơ sở dữ liệu quan hệ (ERD), cơ chế đảm bảo toàn vẹn dữ liệu bằng giao dịch và trigger SQLite, sao lưu nguyên tử, ma trận phân quyền RBAC và kiến trúc bảo mật của hệ thống **Thư viện Đại học**.

---

## 1. Kiến trúc tổng thể phân lớp

Hệ thống được tổ chức theo mô hình **4 tầng tách biệt trách nhiệm (Layered Architecture)** bằng JavaScript chuẩn ES Modules trên Node.js `>= 22.13`, không sử dụng thư viện phụ thuộc ngoài:

```mermaid
flowchart LR
    UI["Tầng Giao diện SPA (public/index.html, theme-init.js, app.js, style.css)"]
    HTTP["Tầng HTTP và Bảo vệ biên (server.mjs)"]
    SVC["Tầng Điều phối Nghiệp vụ (src/library-service.mjs)"]
    DOM["Tầng Miền và Chính sách OOP (src/domain.mjs, src/security.mjs)"]
    REPO["Tầng Truy cập Dữ liệu (src/repository.mjs)"]
    DB[("SQLite WAL và 5 Triggers (data/library.sqlite)")]

    UI -->|"GET/POST /api/library, GET /api/backup (JSON + Cookie)"| HTTP
    HTTP -->|"Origin, CSP, Rate Limit, Cover, Backup"| SVC
    SVC -->|"Áp dụng đa hình Policy và RBAC"| DOM
    SVC -->|"Gọi qua trường riêng #r"| REPO
    REPO -->|"SQL tham số hóa, BEGIN IMMEDIATE, VACUUM INTO"| DB
```

**Nguyên tắc phân tầng:**
- **Tầng Giao diện (`public/`):** Gồm `index.html`, `theme-init.js` (nạp đồng bộ giao diện Sáng/Tối trước khi vẽ khung hình để loại bỏ chớp trắng khi tải lại mà vẫn giữ CSP `script-src 'self'`), `app.js` và `style.css`. Giao diện chỉ giao tiếp với máy chủ qua `GET/POST /api/library`, `GET /api/backup` (dành riêng cho Quản trị viên) và ảnh bìa tĩnh `/covers/...`; tuyệt đối không chứa bí mật hay tự quyết định quyền truy cập.
- **Tầng Giao vận HTTP (`server.mjs`):** Đảm nhiệm tiêu đề bảo mật (CSP, `X-Frame-Options`, `nosniff`), phục vụ tệp tĩnh (`/theme-init.js`, `/app.js`, `/style.css`, `/covers/...`), quản lý cookie phiên `unilib_session`, kiểm tra nguồn `Origin`/`Sec-Fetch-Site`, giới hạn tốc độ đăng nhập (rate limit), kiểm chứng *magic bytes* tệp ảnh bìa, cung cấp điểm cuối sao lưu CSDL `GET /api/backup` và ánh xạ lỗi `DomainError` / lỗi trigger SQLite sang mã trạng thái HTTP phù hợp (`400`, `401`, `403`, `404`, `405`, `409`, `413`, `415`, `429`, `500`, `501`).
- **Tầng Nghiệp vụ & Miền đối tượng (`src/library-service.mjs`, `src/domain.mjs`, `src/security.mjs`):** Tập trung toàn bộ luật nghiệp vụ, chính sách hướng đối tượng (`LoanPolicy`, `FinePolicy`), tiện ích lịch `addMonths()`, phân quyền `authorize()`, bảo vệ hàng đợi đặt trước, băm mật khẩu `PBKDF2-SHA256`, ghi nhật ký kiểm toán và điều phối giao dịch.
- **Tầng Lưu trữ (`src/repository.mjs`, `database/schema.sql`):** Đóng gói kết nối `DatabaseSync` (`node:sqlite`), nạp lược đồ và migration tự động không mất dữ liệu (`#migrate()`), thực thi truy vấn tham số hóa, sao lưu nguyên tử (`backupTo()` dùng `VACUUM INTO`) và bọc giao dịch `BEGIN IMMEDIATE`.

---

## 2. Sơ đồ Use Case (Use Case Diagram)

Hệ thống phân tách chặt chẽ phạm vi chức năng cho **4 tác nhân (Actors)**: **Khách vãng lai (`guest`)**, **Sinh viên (`student`)**, **Thủ thư (`librarian`)** và **Quản trị viên (`admin`)**.

```mermaid
flowchart LR
    G(["Khách vãng lai"])
    S(["Sinh viên"])
    L(["Thủ thư"])
    A(["Quản trị viên"])

    subgraph OPAC["Cổng tra cứu và Tương tác học thuật"]
        UC1("Tra cứu sách, lọc chuyên ngành, xem chi tiết và sách liên quan")
        UC2("Sao chép trích dẫn APA 7th hoặc IEEE, xem đánh giá và nội quy")
        UC3("Đăng nhập hệ thống")
        UC4("Đổi mật khẩu cá nhân và đăng xuất")
        UC5("Lưu yêu thích, viết và xóa đánh giá của mình")
    end

    subgraph READER["Dịch vụ Bạn đọc Sinh viên"]
        UC6("Gửi yêu cầu mượn 1 chạm và hủy yêu cầu")
        UC7("Đặt trước 1 chạm vào hàng đợi FIFO và hủy đặt trước")
        UC8("Quản lý Sách của tôi, gia hạn trực tuyến và in thẻ mã vạch Code 39")
        UC9("Xem phí phạt, biên lai và nhận thông báo tự động")
    end

    subgraph CIRC["Nghiệp vụ Quầy Lưu hành"]
        UC10("Lập phiếu mượn nhiều cuốn và in phiếu mã vạch Code 39")
        UC11("Nhận trả nhanh bằng mã vạch: Bình thường, Hỏng hoặc Mất sách")
        UC12("Duyệt hoặc từ chối yêu cầu mượn và giao sách đặt trước FIFO")
        UC13("Gia hạn tại quầy, quản lý hồ sơ sinh viên và lập/thu/miễn phí phạt")
    end

    subgraph CATALOG["Biên mục và Kho tài liệu"]
        UC14("Thêm hoặc sửa đầu sách, tải ảnh bìa, thêm bản sách và kiểm duyệt đánh giá")
        UC15("Xóa đầu sách an toàn khi chưa có lịch sử giao dịch")
    end

    subgraph ADMIN["Quản trị, Báo cáo và Sao lưu"]
        UC16("Xem thống kê 3 tầng SVG, menu Xuất CSV và theo dõi quá hạn")
        UC17("Quản lý tài khoản tại chỗ, phân quyền RBAC và khóa tài khoản")
        UC18("Cấu hình 9 quy định 3 nhóm và chỉnh sửa giao diện trang web")
        UC19("Tra cứu, lọc, xuất CSV nhật ký hoạt động và sao lưu CSDL SQLite")
    end

    G --> UC1
    G --> UC2
    G --> UC3

    S --> UC1
    S --> UC2
    S --> UC4
    S --> UC5
    S --> UC6
    S --> UC7
    S --> UC8
    S --> UC9

    L --> UC4
    L --> UC10
    L --> UC11
    L --> UC12
    L --> UC13
    L --> UC14
    L --> UC16

    A --> UC1
    A --> UC2
    A --> UC4
    A --> UC14
    A --> UC15
    A --> UC16
    A --> UC17
    A --> UC18
    A --> UC19
```

> **Phân tách giao diện gọn theo 4 vai trò:** **Khách vãng lai** có **1 mục** (`Tra cứu sách`, banner tinh gọn bỏ 4 ô số liệu, kết quả dạng danh sách mỗi đầu sách một dòng, bấm tên sách xem chi tiết, kệ *"Sách được đánh giá cao"* cuộn mượt GPU `translate3d` 2 chiều, bộ sắp xếp bỏ *"Nhiều bản sẵn"*); **Sinh viên** có **3 mục** (`Tra cứu sách` mượn trực tuyến 1 chạm bỏ Giỏ mượn, `Sách của tôi` gồm 4 chỉ số mini + dải cảnh báo + 3 tab *Mượn & Lịch sử · Yêu cầu & Đặt trước · Phí phạt*, và `Thẻ & Hồ sơ`; đăng nhập vào thẳng `Tra cứu sách`); **Thủ thư** có **5 mục** (*Tổng quan, Quầy Mượn & Trả* [2 tab: *Lập phiếu & Trả sách* với 1 ô tìm-chọn sinh viên · *Yêu cầu & Đặt trước*], *Kho sách* [gộp 1 nút `Thêm bản sách` nhập số lượng `1..20`], *Sinh viên & Phạt, Thống kê 3 tầng*) và **không có mục `Tra cứu sách`**; **Quản trị viên** có **5 mục** (*Tổng quan, Kho sách, Tài khoản, Cấu hình & Giao diện* [9 quy định gom 3 nhóm & tab *Chỉnh sửa trang web*], *Thống kê & Nhật ký*) và vẫn mở xem trước trang chủ qua nút `Xem trang chủ`.

---

## 3. Phân tích các lớp hướng đối tượng

### 3.1. Bảng tổng hợp các lớp cốt lõi

| Lớp | Tệp nguồn | Vai trò & Trách nhiệm chính |
| --- | --- | --- |
| `DomainError` | `src/domain.mjs` | Kế thừa `Error`, biểu diễn lỗi nghiệp vụ/phân quyền có chủ đích kèm mã HTTP `status` (mặc định `400`, hoặc `401`, `403`, `404`, `409`, `501`), tách biệt với lỗi ngoại lệ hệ thống `500`. |
| `LoanPolicy` | `src/domain.mjs` | Lớp cơ sở trừu tượng quy định giao diện chuẩn cho chính sách mượn và gia hạn gồm `dueDate()`, `validate()` và `renew()` (cả 3 ném `DomainError(..., 501)` nếu lớp con chưa cài đặt). |
| `StudentLoanPolicy` | `src/domain.mjs` | Kế thừa `LoanPolicy`, triển khai quy tắc mượn và gia hạn cho sinh viên (`3` cuốn, `14` ngày, `1` lần gia hạn): kiểm tra trạng thái thẻ (`active`, báo rõ ngày mở khóa khi `students.locked_until` có giá trị), nợ sách quá hạn, **ngưỡng nợ phí phạt chưa thanh toán** (`unpaidFine >= maxUnpaidFine`, `0` = tắt), số lượng mượn tối đa (`maxBooks`), số lần gia hạn (`maxRenewals`, mặc định tĩnh `1`) và tính hạn trả theo `loanDays`. |
| `LecturerLoanPolicy` | `src/domain.mjs` | Kế thừa `StudentLoanPolicy` (hợp đồng `LoanPolicy`), triển khai đa hình chính sách ưu tiên cho **Giảng viên** (mặc định `6` cuốn, `30` ngày, `2` lần gia hạn; nhãn `patronLabel = "Giảng viên"`). Được khởi tạo tự động cùng `StudentLoanPolicy` qua hàm Factory `createLoanPolicy(patronType, cfg)`. |
| `FinePolicy` | `src/domain.mjs` | Lớp cơ sở trừu tượng quy định giao diện tính phạt toàn diện gồm `overdueDays()`, `calculateOverdue()`, `calculateCompensation()` và `compensationReason()` (cả 4 ném `DomainError(..., 501)` nếu lớp con chưa cài đặt). |
| `StudentFinePolicy` | `src/domain.mjs` | Kế thừa `FinePolicy`, tính số ngày trễ hạn theo ngày lịch Việt Nam nhân đơn giá `finePerDay` (mặc định tĩnh `2.000` VNĐ/ngày), đồng thời tính đa hình phí bồi thường (`calculateCompensation`) và sinh nội dung lý do (`compensationReason`) cho cả hai tình trạng `'damaged'` (*Hỏng*) và `'lost'` (*Mất sách*). |
| `LibraryRepository` | `src/repository.mjs` | Đóng gói kết nối SQLite `DatabaseSync`, cấu hình `WAL`/`foreign_keys`/`busy_timeout`, chạy `database/schema.sql`, tự động nâng cấp lược đồ & trigger cũ qua `#migrate()`, tạo ảnh chụp sao lưu nguyên tử qua `backupTo(filePath)` (`VACUUM INTO`), cung cấp `one()`, `all()`, `run()`, `transaction()`, `close()`. |
| `LibraryService` | `src/library-service.mjs` | Lớp điều phối trung tâm: giữ `LibraryRepository` trong trường riêng tư `#r`, ẩn 16 bước nghiệp vụ nội bộ qua phương thức riêng tư, xác thực phiên (`account`, `login`, `logout`), lọc trạng thái theo vai trò (`state`), ghi nhật ký (`audit`), và xử lý toàn bộ 29 hành động nghiệp vụ trong `execute()` (bao gồm `remindOverdue` và `importBooks`). |

### 3.2. Ứng dụng các trụ cột Lập trình hướng đối tượng (OOP)

1. **Tính đóng gói (Encapsulation):**
   - `LibraryService` khai báo `#r` (trường riêng tư chuẩn ES2022) để lưu thể hiện `LibraryRepository`, đồng thời ẩn toàn bộ **16 phương thức riêng tư** xử lý các bất biến nhạy cảm: `#notify()`, `#notifyStudent()`, `#password()`, `#openRequest()`, `#openReservation()`, `#nextId()`, `#unpaidFineTotal()`, `#syncStudentLocks()`, `#expirePendingRequests()`, `#eligible()`, `#hasValue()`, `#expireReady()`, `#promoteReservation()`, `#copyHoldStats()`, `#isBorrowingBook()` và `#lend()`. Nhờ vậy, tầng HTTP (`server.mjs`) không thể trực tiếp gọi câu lệnh SQL hay bỏ qua kiểm tra điều kiện, bảo vệ giữ chỗ và ghi nhật ký.
   - `LibraryRepository` đóng gói hoàn toàn `DatabaseSync`, cơ chế giao dịch `BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK`, quy trình nâng cấp tự động `#migrate()` và lệnh sao lưu `backupTo()` (`VACUUM INTO`).
2. **Tính kế thừa (Inheritance):**
   - `StudentLoanPolicy extends LoanPolicy`, `LecturerLoanPolicy extends StudentLoanPolicy`, và `StudentFinePolicy extends FinePolicy` thừa kế giao diện chuẩn từ lớp cha, khai báo hằng tĩnh (`static maxRenewals = 1`, `static maxRenewals = 2`, `static defaultFinePerDay = 2000`) và gọi `super()` trong hàm dựng.
   - `DomainError extends Error` kế thừa đầy đủ cơ chế stack trace chuẩn của JavaScript và bổ sung thuộc tính mã trạng thái `status`.
3. **Tính trừu tượng hóa, đa hình và Mẫu thiết kế (Abstraction, Polymorphism & Factory/Strategy):**
   - Hai lớp cơ sở trừu tượng `LoanPolicy` (`dueDate`, `validate`, `renew`) và `FinePolicy` (`overdueDays`, `calculateOverdue`, `calculateCompensation`, `compensationReason`) định nghĩa hợp đồng hành vi đầy đủ và ném `DomainError(..., 501)` nếu gọi trực tiếp chưa ghi đè.
   - `LibraryService` kết hợp mẫu thiết kế **Factory (`createLoanPolicy(patronType, cfg)`)** và **Strategy**: tùy theo `students.patron_type` (`'student'` hay `'lecturer'`), hệ thống tự tạo thể hiện `StudentLoanPolicy` (`3` cuốn / `14` ngày / `1` lần gia hạn) hoặc `LecturerLoanPolicy` (`6` cuốn / `30` ngày / `2` lần gia hạn) và gọi thống nhất qua cùng giao diện `policy.validate()`, `policy.dueDate()`, `policy.renew()` mà không phải rẽ nhánh nghiệp vụ lưu hành. Tương tự, `StudentFinePolicy` xử lý đa hình cả phí quá hạn lẫn bồi thường hỏng/mất sách.
4. **Nguyên tắc đơn trách nhiệm (Single Responsibility Principle):**
   - Mật mã học tách riêng ở `src/security.mjs` (`hashPassword`, `newPassword`, `verifyPassword`).
   - Dữ liệu khởi tạo mẫu tách riêng ở `src/seed.mjs` (`seed`, `sampleBooks`, `shelfZones`).
   - Tiện ích thời gian theo múi giờ `Asia/Ho_Chi_Minh` (`today`, `addDays`, `addMonths` — cộng tháng theo lịch UTC và kẹp về ngày cuối tháng, ví dụ 31/01 + 1 tháng = 28/02 hoặc 29/02 —, `daysBetween`, `vnDate`, `vnMoney`), kiểm tra dữ liệu đầu vào (`required`, `int`) và kiểm tra quyền (`authorize`) tập trung tại `src/domain.mjs`.

---

## 4. Sơ đồ lớp (Class Diagram)

```mermaid
classDiagram
    direction TB

    class Error {
        +string message
    }

    class DomainError {
        +number status
        +constructor(message, status)
    }

    class LoanPolicy {
        +dueDate()
        +validate()
        +renew()
    }

    class StudentLoanPolicy {
        +number maxRenewals$
        +number maxBooks
        +number loanDays
        +number maxRenewals
        +string patronLabel
        +constructor(maxBooks, loanDays, maxRenewals, patronLabel)
        +dueDate(day) string
        +validate(student, pending, quantity, unpaidFine, maxUnpaidFine) void
        +renew(student, item, pending, unpaidFine, maxUnpaidFine) string
    }

    class LecturerLoanPolicy {
        +number maxRenewals$
        +constructor(maxBooks, loanDays, maxRenewals)
    }

    class FinePolicy {
        +overdueDays()
        +calculateOverdue()
        +calculateCompensation()
        +compensationReason()
    }

    class StudentFinePolicy {
        +number defaultFinePerDay$
        +number finePerDay
        +constructor(finePerDay)
        +overdueDays(dueAt, refDay) number
        +calculateOverdue(dueAt, refDay) number
        +calculateCompensation(condition, amount) number
        +compensationReason(condition, copyId) string
    }

    class LibraryRepository {
        +DatabaseSync db
        +constructor(filename)
        -migrate() void
        +backupTo(filePath) void
        +one(sql, values) object
        +all(sql, values) array
        +run(sql, values) object
        +transaction(fn) any
        +close() void
    }

    class LibraryService {
        -LibraryRepository r
        +constructor(repository)
        +account(session) object
        +login(username, password) string
        +logout(session) void
        +settings() object
        +site() object
        +state(account) object
        +audit(account, action, detail) void
        +execute(account, payload) object
        -notify(accountId, type, title, message, linkView) void
        -notifyStudent(studentId, type, title, message, linkView) void
        -password(value, label) string
        -openRequest(id, owner) object
        -openReservation(id, owner) object
        -nextId(table, prefix) string
        -unpaidFineTotal(studentId) number
        -syncStudentLocks(studentId) void
        -expirePendingRequests(bookId) array
        -eligible(studentId, quantity) StudentLoanPolicy
        -hasValue(value) boolean
        -expireReady(bookId) array
        -promoteReservation(bookId) object
        -copyHoldStats(bookId) object
        -isBorrowingBook(studentId, bookId) boolean
        -lend(account, studentId, ids, requestedBook, forReadyReservation) object
    }

    Error <|-- DomainError
    LoanPolicy <|-- StudentLoanPolicy
    StudentLoanPolicy <|-- LecturerLoanPolicy
    FinePolicy <|-- StudentFinePolicy
    LibraryService o-- LibraryRepository : đóng gói qua trường riêng
    LibraryService ..> LoanPolicy : khởi tạo đa hình qua createLoanPolicy()
    LibraryService ..> StudentLoanPolicy : chính sách Sinh viên
    LibraryService ..> LecturerLoanPolicy : chính sách Giảng viên
    LibraryService ..> StudentFinePolicy : sử dụng đa hình
    LibraryService ..> DomainError : ném lỗi nghiệp vụ
    LoanPolicy ..> DomainError : ném lỗi 501
    FinePolicy ..> DomainError : ném lỗi 501
    StudentLoanPolicy ..> DomainError : ném lỗi điều kiện
```

---

## 5. Sơ đồ Trạng thái (State Diagram)

Hai thực thể có vòng đời trạng thái phức tạp nhất trong nghiệp vụ lưu hành thư viện là **Bản sách (`copies.status`)** và **Đặt trước (`reservations.status`)**.

### 5.1. Vòng đời Bản sách (`copies.status`)

```mermaid
stateDiagram-v2
    [*] --> available : Nhập kho mới (saveBook, saveCopy, addCopiesBatch)

    available --> borrowed : Lập phiếu mượn (borrow, fulfillRequest, fulfillReservation)
    borrowed --> available : Nhận trả bình thường (return available)
    borrowed --> damaged : Nhận trả hư hỏng (return damaged + bồi thường)
    borrowed --> lost : Ghi nhận mất sách (return lost + quá hạn và bồi thường)

    available --> damaged : Cập nhật hư hỏng tại kho (saveCopy)
    available --> lost : Ghi nhận thất lạc kiểm kê (saveCopy)
    available --> inactive : Tạm ngừng lưu hành (saveCopy)

    damaged --> available : Sửa chữa xong và mở kho (saveCopy)
    damaged --> inactive : Thanh lý tài liệu hỏng (saveCopy)

    lost --> available : Tìm thấy bản sách thất lạc (saveCopy)
    lost --> inactive : Đóng mã bản sách đã mất (saveCopy)

    inactive --> available : Khôi phục lưu hành (saveCopy)
```

> **Lưu ý toàn vẹn:** Bản sách đang ở trạng thái `borrowed` được bảo vệ bởi trigger `protect_borrowed_copy` — không thể bị sửa trực tiếp sang trạng thái khác qua `saveCopy` mà bắt buộc phải đi qua luồng nghiệp vụ `return` (`available`, `damaged` hoặc `lost`). Mọi chuyển đổi quay về `available` đều tự động gọi `#promoteReservation()` để kích hoạt hàng đợi đặt trước nếu có.

### 5.2. Vòng đời Đặt trước (`reservations.status`)

```mermaid
stateDiagram-v2
    [*] --> waiting : Sinh viên đặt trước khi hết bản tự do (reserveBook)

    waiting --> ready : Có bản trả tốt hoặc nhập mới hoặc lượt trước rời hàng (promoteReservation)
    waiting --> fulfilled : Thủ thư giao sách khi đứng đầu FIFO và có bản sẵn (fulfillReservation)
    waiting --> cancelled : Sinh viên hoặc Thủ thư hủy (cancelReservation)

    ready --> fulfilled : Thủ thư giao đặt trước (fulfillReservation) hoặc tự khớp khi mượn tại quầy
    ready --> cancelled : Sinh viên hoặc Thủ thư hủy (cancelReservation, gọi lại promoteReservation)
    ready --> expired : Quá hạn giữ sách expires_at nhỏ hơn hôm nay (expireReady, gọi lại promoteReservation)

    fulfilled --> [*]
    cancelled --> [*]
    expired --> [*]
```

---

## 6. Thiết kế cơ sở dữ liệu và Sơ đồ ERD

Cơ sở dữ liệu SQLite được định nghĩa thống nhất trong `database/schema.sql`, gồm **15 bảng** chuẩn hóa, có ràng buộc khóa ngoại (`PRAGMA foreign_keys=ON`), ràng buộc miền giá trị `CHECK`, **8 chỉ mục** tối ưu tra cứu và bảo vệ duy nhất.

### 6.1. Sơ đồ thực thể – liên kết (ERD)

```mermaid
erDiagram
    students {
        TEXT id PK
        TEXT name
        TEXT class_name
        TEXT faculty
        TEXT email
        TEXT status
        TEXT locked_until
        TEXT patron_type
    }

    accounts {
        TEXT id PK
        TEXT username UK
        TEXT name
        TEXT role
        TEXT status
        TEXT password_hash
        TEXT salt
        TEXT student_id FK
        TEXT created_at
    }

    sessions {
        TEXT id PK
        TEXT account_id FK
        INTEGER expires_at
    }

    books {
        TEXT id PK
        TEXT title
        TEXT author
        TEXT category
        TEXT publisher
        INTEGER year
        TEXT description
        TEXT color
        INTEGER active
        TEXT isbn
    }

    copies {
        TEXT id PK
        TEXT book_id FK
        TEXT shelf
        TEXT status
    }

    loans {
        TEXT id PK
        TEXT student_id FK
        TEXT staff_id FK
        TEXT borrowed_at
    }

    loan_items {
        TEXT id PK
        TEXT loan_id FK
        TEXT copy_id FK
        TEXT due_at
        TEXT returned_at
        TEXT received_by FK
        TEXT return_condition
        INTEGER renewals
    }

    borrow_requests {
        TEXT id PK
        TEXT student_id FK
        TEXT book_id FK
        TEXT status
        TEXT created_at
        TEXT resolved_at
        TEXT resolved_by FK
        TEXT loan_id FK
        TEXT note
    }

    reservations {
        TEXT id PK
        TEXT student_id FK
        TEXT book_id FK
        TEXT status
        TEXT created_at
        TEXT ready_at
        TEXT expires_at
        TEXT resolved_at
        TEXT resolved_by FK
        TEXT loan_id FK
    }

    fines {
        TEXT id PK
        TEXT student_id FK
        TEXT loan_item_id FK
        INTEGER amount
        TEXT reason
        TEXT status
        TEXT created_at
        TEXT paid_at
        TEXT handled_by FK
        TEXT note
    }

    favorites {
        TEXT account_id PK
        TEXT book_id PK
        TEXT created_at
    }

    reviews {
        TEXT id PK
        TEXT book_id FK
        TEXT account_id FK
        INTEGER rating
        TEXT comment
        TEXT created_at
        TEXT updated_at
    }

    notifications {
        TEXT id PK
        TEXT account_id FK
        TEXT type
        TEXT title
        TEXT message
        TEXT link_view
        INTEGER is_read
        TEXT created_at
    }

    settings {
        TEXT key PK
        TEXT value
    }

    audits {
        TEXT id PK
        TEXT account_id
        TEXT action
        TEXT detail
        TEXT created_at
    }

    students ||--o| accounts : "liên kết 1-1"
    accounts ||--o{ sessions : "phiên đăng nhập"
    accounts ||--o{ notifications : "nhận thông báo"
    accounts ||--o{ favorites : "lưu yêu thích"
    accounts ||--o{ reviews : "viết đánh giá"
    accounts ||--o{ loans : "lập phiếu"
    accounts ||--o{ loan_items : "xác nhận trả"
    accounts ||--o{ borrow_requests : "xử lý yêu cầu"
    accounts ||--o{ reservations : "xử lý đặt trước"
    accounts ||--o{ fines : "thu hoặc miễn"

    books ||--o{ copies : "có các bản sách"
    books ||--o{ borrow_requests : "được yêu cầu"
    books ||--o{ reservations : "có hàng đợi"
    books ||--o{ favorites : "được yêu thích"
    books ||--o{ reviews : "có đánh giá"

    students ||--o{ loans : "mượn sách"
    students ||--o{ borrow_requests : "gửi yêu cầu"
    students ||--o{ reservations : "đặt trước"
    students ||--o{ fines : "chịu phí phạt"

    loans ||--|{ loan_items : "gồm chi tiết"
    loans ||--o| borrow_requests : "tạo từ yêu cầu"
    loans ||--o| reservations : "tạo từ đặt trước"
    copies ||--o{ loan_items : "lượt mượn bản"
    loan_items ||--o{ fines : "phát sinh phạt"
```

### 6.2. Tổng hợp 8 chỉ mục và ràng buộc đặc biệt

| Tên chỉ mục | Bảng & Cột | Vai trò |
| --- | --- | --- |
| `active_copy_unique` | `UNIQUE ON loan_items(copy_id) WHERE returned_at IS NULL` | Bảo đảm tại một thời điểm, mỗi bản sách chỉ nằm trong **tối đa 1 lượt mượn chưa trả**. |
| `one_pending_request` | `UNIQUE ON borrow_requests(student_id, book_id) WHERE status='pending'` | Ngăn sinh viên gửi trùng yêu cầu đang chờ cho cùng một đầu sách. |
| `one_active_reservation` | `UNIQUE ON reservations(student_id, book_id) WHERE status IN ('waiting','ready')` | Ngăn sinh viên xếp hàng đặt trước 2 lần cho cùng một đầu sách. |
| `requests_by_student` | `INDEX ON borrow_requests(student_id, created_at)` | Tăng tốc truy vấn lịch sử yêu cầu theo sinh viên. |
| `reservations_by_book` | `INDEX ON reservations(book_id, status, created_at)` | Tăng tốc truy vấn hàng đợi FIFO theo đầu sách và thứ tự tạo. |
| `fines_by_student` | `INDEX ON fines(student_id, status)` | Tăng tốc lọc công nợ phí phạt theo sinh viên. |
| `reviews_by_book` | `INDEX ON reviews(book_id, updated_at DESC)` | Tăng tốc tải danh sách đánh giá mới nhất cho từng đầu sách; kết hợp `UNIQUE(book_id, account_id)` mỗi tài khoản chỉ giữ 1 đánh giá (cập nhật đè khi sửa). |
| `notifications_by_account` | `INDEX ON notifications(account_id, is_read, created_at DESC)` | Tăng tốc lấy 30 thông báo gần nhất và đếm số thông báo chưa đọc. |

---

## 7. Toàn vẹn dữ liệu bằng Giao dịch, Trigger, Migration và Sao lưu

### 7.1. Giao dịch nguyên tử (`BEGIN IMMEDIATE` & `WAL`)
- Khi khởi tạo `LibraryRepository`, kết nối SQLite bật đồng thời `PRAGMA foreign_keys=ON`, `PRAGMA busy_timeout=2500` và `PRAGMA journal_mode=WAL` (Write-Ahead Logging) giúp đọc không bị chặn khi có thao tác ghi.
- Mọi nghiệp vụ thay đổi nhiều bảng (mượn nhiều cuốn, trả sách kèm lập phạt và kích hoạt đặt trước, gửi yêu cầu mượn, xóa đầu sách, lưu tài khoản/quy định) đều chạy trong `repository.transaction(fn)` sử dụng **`BEGIN IMMEDIATE`**. Khóa ghi được giữ ngay đầu giao dịch để loại trừ điều kiện tranh đua (*race condition*); nếu bất kỳ bước nào ném lỗi (từ `DomainError` hoặc từ `TRIGGER`), `ROLLBACK` hoàn tác toàn bộ thay đổi về trạng thái nhất quán ban đầu.

### 7.2. Bảo vệ toàn vẹn bằng 5 SQLite Trigger

Ngay cả khi có truy vấn can thiệp trực tiếp vào cơ sở dữ liệu bỏ qua tầng dịch vụ, 5 trigger trong `database/schema.sql` vẫn giữ vững các bất biến cốt lõi:

| Tên Trigger | Thời điểm & Bảng | Chức năng & Mã lỗi khi vi phạm |
| --- | --- | --- |
| `validate_borrow` | `BEFORE INSERT ON loan_items` (khi `returned_at IS NULL`) | Kiểm tra 4 điều kiện trước khi ghi chi tiết mượn: (1) bản sách `available` và đầu sách `active=1` (`COPY_UNAVAILABLE`), (2) sinh viên ở trạng thái `active` (`STUDENT_BLOCKED`), (3) số cuốn chưa trả hiện tại nhỏ hơn `maxBooks` (`LIMIT_EXCEEDED`), (4) sinh viên không còn cuốn nào có `due_at < date('now','+7 hours')` (`OVERDUE_BOOKS`). |
| `mark_borrowed` | `AFTER INSERT ON loan_items` (khi `returned_at IS NULL`) | Tự động chuyển `copies.status` sang `'borrowed'` ngay sau khi thêm chi tiết mượn. |
| `validate_return` | `BEFORE UPDATE OF returned_at ON loan_items` | Chặn xác nhận trả lặp lại (`OLD.returned_at IS NOT NULL`), chặn ngày trả rỗng hoặc nhỏ hơn `borrowed_at`, và bắt buộc `return_condition IN ('available','damaged','lost')` (`INVALID_RETURN`). |
| `mark_returned` | `AFTER UPDATE OF returned_at ON loan_items` | Tự động cập nhật `copies.status` bằng `NEW.return_condition` (`available`, `damaged` hoặc `lost`) ngay khi xác nhận trả sách. |
| `protect_borrowed_copy` | `BEFORE UPDATE OF status ON copies` | Chặn thay đổi trạng thái của bản sách đang có lượt mượn mở (`returned_at IS NULL`) sang bất kỳ trạng thái nào khác `'borrowed'` (`COPY_UNAVAILABLE`). |

Trong `server.mjs`, 5 mã lỗi trigger (`COPY_UNAVAILABLE`, `LIMIT_EXCEEDED`, `STUDENT_BLOCKED`, `OVERDUE_BOOKS`, `INVALID_RETURN`) được ánh xạ tự động sang thông điệp tiếng Việt thân thiện với mã trạng thái `409 Conflict`.

### 7.3. Các cơ chế bảo vệ nghiệp vụ nâng cao ở tầng dịch vụ (`LibraryService`)
- **Tự động hết hạn giữ chỗ (`#expireReady` + `#promoteReservation`):** Ngay trong `state()` và trước mọi thao tác mượn/đặt trước/gia hạn/giao sách, hệ thống tự động phát hiện lượt đặt trước `ready` đã quá `expires_at < today()`, chuyển sang `expired` và nâng ngay người xếp hàng `waiting` kế tiếp lên `ready` kèm thông báo.
- **Chống lấy mất bản sách đang giữ chỗ (`#copyHoldStats` & `free_available`):** Số bản tự do thực sự cho khách vãng lai và yêu cầu mới là `free_available = Math.max(0, available - ready_count)`. Khi `avail <= ready`, hệ thống chặn `requestBook`/`requestBooks` và mượn tại quầy (`#lend`) bằng `409 Conflict` để bảo vệ bản đang giữ cho người đặt trước `ready`, đồng thời cho phép bạn đọc mới tham gia hàng đợi `reserveBook`. Nếu chính sinh viên đang có lượt `ready` đến mượn tại quầy, `#lend()` tự động đối khớp và chuyển đặt trước đó sang `fulfilled`.
- **Thực thi nghiêm ngặt thứ tự FIFO (`fulfillReservation`):** Chặn giao sách cho lượt `waiting` nếu phía trước vẫn còn lượt `ready` hoặc lượt `waiting` đăng ký sớm hơn (`409 Conflict`).
- **Chặn yêu cầu trùng đầu sách đang mượn (`#isBorrowingBook`):** Trong `requestBook`, `requestBooks` và `reserveBook`, nếu sinh viên đang giữ một bản chưa trả của cùng đầu sách, máy chủ từ chối với mã `409` (*"Bạn đang mượn đầu sách này."*).
- **Chặn ngừng phục vụ khi còn hàng chờ mở (`saveBook`):** Khi cập nhật đầu sách từ `active = 1` sang `active = 0`, máy chủ tự động kiểm tra và chặn bằng `409 Conflict` nếu đầu sách còn yêu cầu `pending` hoặc đặt trước `waiting`/`ready` chưa xử lý.
- **Kiểm tra tài khoản & nhật ký cấu hình đầy đủ:** `saveAccount` từ chối tên đăng nhập chứa khoảng trắng (`/\s/`); `settings` ghi đầy đủ cả 9 tham số (gồm `reservationHoldDays`, `overdueLockDays`, `lockMonths`, `requestHoldDays`, `maxUnpaidFine`) vào bảng kiểm toán `audits`.
- **Tự khóa quyền mượn khi quá hạn dài (`#syncStudentLocks`):** Hàm idempotent được gọi trong `state()`, `#eligible()`, `borrow`, `return`, `renew`, `requestBook`/`requestBooks`, `reserveBook`, `fulfillRequest` và `fulfillReservation`.
  - *Tự khóa:* nếu `overdueLockDays > 0` (mặc định `10`, phạm vi `1–90`, `0` = tắt) và sinh viên có sách chưa trả quá hạn từ `overdueLockDays` ngày trở lên, hệ thống đặt `students.status = 'blocked'`, `students.locked_until = addMonths(today(), lockMonths)` (`lockMonths` mặc định `6`, phạm vi `1–24`; giữ nguyên mốc khóa nếu đã dài hơn), ghi nhật ký `Khóa quyền mượn tự động` và gửi thông báo `Tạm khóa quyền mượn sách`. Sinh viên vẫn đăng nhập và xem được dữ liệu của mình, nhưng bị chặn mượn, yêu cầu, đặt trước và gia hạn kèm thông điệp nêu rõ ngày mở khóa.
  - *Tự mở khóa:* khi `locked_until <= today()` và sinh viên không còn sách quá hạn chưa trả, hệ thống khôi phục `status = 'active'`, `locked_until = NULL`, ghi nhật ký `Tự mở khóa quyền mượn` và gửi thông báo `Đã mở lại quyền mượn sách`. Gọi lại nhiều lần không sinh thêm nhật ký hay thông báo trùng.
  - *Thủ công:* `saveStudent` đặt sinh viên về `active` thì luôn xóa `locked_until`; để `blocked` thì giữ mốc hiện có hoặc nhận `lockedUntil` hợp lệ dạng `YYYY-MM-DD`.
- **Chặn mượn khi nợ phí phạt vượt ngưỡng (`#unpaidFineTotal`):** Tổng `SUM(amount)` các phiếu phạt `unpaid` của sinh viên được đưa vào `StudentLoanPolicy.validate()`/`renew()`. Nếu `maxUnpaidFine > 0` (mặc định `50.000 đ`, phạm vi `0–10.000.000`, `0` = tắt) và tổng nợ `>= maxUnpaidFine`, mọi thao tác mượn, gửi yêu cầu, đặt trước và gia hạn đều bị từ chối (`400`) cho đến khi sinh viên thanh toán hoặc được miễn giảm.
- **Tự hủy yêu cầu mượn không đến nhận (`#expirePendingRequests`):** Được gọi trong `state()`, `requestBook`, `requestBooks`, `fulfillRequest`, `saveBook` và `deleteBook`. Yêu cầu `pending` có ngày tạo `<= today() - requestHoldDays` (mặc định `3` ngày, phạm vi `1–14`) chuyển sang `cancelled` kèm ghi chú `Tự động hủy do quá N ngày chưa đến quầy nhận sách.`, ghi nhật ký `Hủy yêu cầu quá hạn` và gửi thông báo `Yêu cầu mượn YC... đã tự hủy` cho sinh viên.

### 7.4. Luồng tuần tự nghiệp vụ tiêu biểu

Biểu đồ dưới đây minh họa luồng **Nhận trả sách (Bình thường / Hỏng / Mất sách) kết hợp đa hình `StudentFinePolicy` và tự động kích hoạt hàng đợi đặt trước FIFO**:

```mermaid
sequenceDiagram
    participant UI as Giao diện Thủ thư
    participant HTTP as server.mjs
    participant SVC as LibraryService
    participant FP as StudentFinePolicy
    participant REPO as LibraryRepository
    participant DB as SQLite và Triggers

    UI->>HTTP: POST /api/library (action return, condition available/damaged/lost)
    HTTP->>SVC: execute(account, payload)
    SVC->>SVC: authorize(account, librarian)
    SVC->>REPO: transaction(BEGIN IMMEDIATE)
    REPO->>DB: UPDATE loan_items SET returned_at, return_condition
    DB->>DB: Trigger validate_return và mark_returned cập nhật copies.status
    SVC->>FP: overdueDays(due_at, returnDay)
    FP-->>SVC: số ngày trễ
    SVC->>FP: calculateOverdue(due_at, returnDay)
    FP-->>SVC: tiền phạt quá hạn
    SVC->>FP: calculateCompensation(condition, damageFee)
    FP-->>SVC: tiền bồi thường hỏng hoặc mất
    opt Phát sinh phí quá hạn (overdueFee > 0)
        SVC->>REPO: INSERT INTO fines (PP... quá hạn)
    end
    opt Phát sinh phí bồi thường (compensationFee > 0)
        SVC->>FP: compensationReason(condition, copy_id)
        FP-->>SVC: lý do bồi thường hỏng hoặc mất
        SVC->>REPO: INSERT INTO fines (PP... bồi thường)
    end
    SVC->>REPO: INSERT INTO audits và notifications cho sinh viên
    opt Trả tình trạng available
        SVC->>SVC: promoteReservation(book_id)
        SVC->>REPO: Hết hạn ready quá ngày và nâng waiting đầu tiên lên ready
        SVC->>REPO: INSERT INTO notifications cho bạn đọc đặt trước
    end
    REPO->>DB: COMMIT
    SVC-->>HTTP: Trả kết quả (fineAmount, promotedReservation)
    HTTP-->>UI: HTTP 200 JSON
```

### 7.5. Nâng cấp tự động (Zero-Data-Loss Migration) và Sao lưu nguyên tử (`VACUUM INTO`)
- **Migration tự động trong `LibraryRepository.#migrate()`:**
  - Mọi bảng mới dùng `CREATE TABLE IF NOT EXISTS`, bảo đảm không ghi đè dữ liệu sẵn có.
  - Tự kiểm tra `PRAGMA table_info(...)` để bổ sung cột còn thiếu từ bản cũ (`loan_items.renewals`, `books.isbn`, `students.locked_until`, `students.patron_type`) bằng `ALTER TABLE ... ADD COLUMN` (không mất dữ liệu), đồng thời nâng cấp tự động 2 trigger `validate_borrow` (hỗ trợ đa hình hạn mức `lecturer`) và `validate_return` (hỗ trợ trạng thái `'lost'`).
  - Tự kiểm tra định nghĩa trigger `validate_return` trong `sqlite_master`: nếu cơ sở dữ liệu cũ chưa chứa `'lost'`, hệ thống tự động `DROP TRIGGER` và `CREATE TRIGGER` lại định nghĩa mới mà không ảnh hưởng dữ liệu bảng.
  - Tự bổ sung khóa cấu hình mặc định (`finePerDay=2000`, `maxRenewals=1`, `reservationHoldDays=3`, `overdueLockDays=10`, `lockMonths=6`, `requestHoldDays=3`, `maxUnpaidFine=50000`) bằng `INSERT OR IGNORE INTO settings`.
- **Sao lưu cơ sở dữ liệu một chạm (`GET /api/backup` & `LibraryRepository.backupTo()`):**
  - Do SQLite vận hành ở chế độ `WAL`, sao chép thủ công tệp `.sqlite` khi máy chủ đang chạy có thể gây thiếu giao dịch trong `-wal`.
  - Điểm cuối `GET /api/backup` (chỉ Quản trị viên) gọi `repository.backupTo(tempFile)` sử dụng lệnh **`VACUUM INTO`** của SQLite để tạo một tệp ảnh chụp nhất quán, độc lập và tối ưu tại thư mục tạm `os.tmpdir()`, đọc trả về trình duyệt dưới dạng `application/x-sqlite3` (`thu-vien-backup-YYYY-MM-DD.sqlite`, `Cache-Control: no-store`), ghi nhật ký `"Sao lưu CSDL"` và luôn xóa tệp tạm trong khối `finally`.

---

## 8. Ma trận phân quyền dựa trên vai trò (RBAC)

Mọi yêu cầu ghi dữ liệu và sao lưu đều đi qua `authorize(account, allowedRoles)` (trả `401 Unauthorized` nếu chưa đăng nhập, `403 Forbidden` nếu sai vai trò). Dữ liệu trả về từ `GET /api/library` (`LibraryService.state()`) tự động đồng bộ `#syncStudentLocks()`, `#expireReady()`, `#expirePendingRequests()` và áp dụng nguyên tắc **đặc quyền tối thiểu (Least Privilege)**. Trên giao diện SPA, mỗi vai trò chỉ được mở đúng tập màn hình gọn của mình: Khách (`1` mục: `Tra cứu sách`), Sinh viên (`3` mục: `Tra cứu sách`, `Sách của tôi`, `Thẻ & Hồ sơ`), Thủ thư (`5` mục nghiệp vụ — `goto("catalog")` bị chặn) và Quản trị viên (`5` mục — vẫn mở xem trước trang chủ qua nút `Xem trang chủ` trong tab *Chỉnh sửa trang web*).

### 8.1. Phạm vi dữ liệu trả về qua `LibraryService.state(account)`

| Tập dữ liệu | Khách (`guest`) | Sinh viên (`student`) | Thủ thư (`librarian`) | Quản trị viên (`admin`) |
| --- | --- | --- | --- | --- |
| `books` | Sách đang phục vụ (`active=1`), kèm `free_available`, `available_shelves`, `ready_count`, `waiting_only_count`, `earliest_due_at`, `open_queue_count` | Sách đang phục vụ (`active=1`) với đầy đủ trường trạng thái & lịch trả sớm nhất | Toàn bộ (gồm ngừng phục vụ) | Toàn bộ (gồm ngừng phục vụ) |
| `reviews` | Chỉ sách đang phục vụ (`active=1`) | Chỉ sách đang phục vụ (`active=1`) | Toàn bộ | Toàn bộ |
| `settings`, `site` | Toàn bộ | Toàn bộ | Toàn bộ | Toàn bộ |
| `students` | Rỗng `[]` | Chỉ hồ sơ của chính mình (gồm `locked_until` nếu bị khóa) | Toàn bộ sinh viên (gồm `locked_until`) | Toàn bộ sinh viên (gồm `locked_until`) |
| `loans` | Rỗng `[]` | Chỉ lượt mượn của chính mình (kèm `staff_name`, `received_by_name`) | Toàn bộ lượt mượn | Toàn bộ lượt mượn (phục vụ Thống kê) |
| `copies` | Rỗng `[]` | Rỗng `[]` | Toàn bộ bản sách | Toàn bộ bản sách |
| `requests` | Rỗng `[]` | Chỉ yêu cầu của chính mình | Toàn bộ yêu cầu | Rỗng `[]` (không vận hành quầy) |
| `reservations` | Rỗng `[]` | Chỉ đặt trước của chính mình | Toàn bộ hàng đợi | Rỗng `[]` |
| `fines` | Rỗng `[]` | Chỉ phiếu phạt của chính mình (kèm `handled_by_name`) | Toàn bộ phiếu phạt | Toàn bộ phiếu phạt (phục vụ Thống kê) |
| `accounts` | Rỗng `[]` | Rỗng `[]` | Rỗng `[]` | Toàn bộ tài khoản (ẩn `password_hash`, `salt`) |
| `audits` | Rỗng `[]` | Rỗng `[]` | **200 dòng gần nhất** (API) | **200 dòng gần nhất** (hiển thị & lọc ở tab Nhật ký) |
| `favorites` | Rỗng `[]` | Của tài khoản hiện tại | Rỗng `[]` | Rỗng `[]` |
| `notifications` | Rỗng `[]` | Của tài khoản hiện tại (tối đa 30) | Của tài khoản hiện tại (tối đa 30) | Của tài khoản hiện tại (UI ẩn chuông) |

### 8.2. Ma trận quyền thực thi thao tác (`POST /api/library` & `GET /api/backup`)

| Nhóm chức năng | Hành động / Điểm cuối | Khách | Sinh viên | Thủ thư | Quản trị viên |
| --- | --- | :---: | :---: | :---: | :---: |
| Phiên & Tài khoản cá nhân | `login` | ✓ | ✓ | ✓ | ✓ |
| Phiên & Tài khoản cá nhân | `logout`, `password`, `markNotificationsRead` | — | ✓ | ✓ | ✓ |
| Dịch vụ bạn đọc | `requestBook`, `requestBooks`, `cancelRequest`, `reserveBook` | — | ✓ | — | — |
| Tương tác học thuật | `toggleFavorite`, `saveReview` | — | ✓ | — | — |
| Đánh giá & Gia hạn | `deleteReview` | — | ✓ (của mình) | ✓ | ✓ |
| Đánh giá & Gia hạn | `cancelReservation`, `renew` | — | ✓ (của mình) | ✓ | — |
| Quầy Lưu hành | `borrow`, `return` (`available`/`damaged`/`lost`), `fulfillRequest`, `declineRequest`, `fulfillReservation` | — | — | ✓ | — |
| Hồ sơ & Phí phạt | `saveStudent`, `createFine`, `payFine`, `waiveFine` | — | — | ✓ | — |
| Kho sách & Bản sách | `saveBook`, `saveCopy`, `addCopiesBatch` | — | — | ✓ | ✓ |
| Quản trị hệ thống | `deleteBook`, `saveAccount`, `settings`, `saveSite` | — | — | — | ✓ |
| Sao lưu cơ sở dữ liệu | `GET /api/backup` (`VACUUM INTO`) | — (`401`) | — (`403`) | — (`403`) | ✓ (`200`) |

---

## 9. Kiến trúc bảo mật và phòng vệ theo chiều sâu

Hệ thống triển khai bảo mật đồng bộ từ tầng lưu trữ, mật mã học, giao vận HTTP tới tầng hiển thị trình duyệt:

| Biện pháp bảo mật | Chi tiết cài đặt thực tế trong mã nguồn |
| --- | --- |
| **Băm mật khẩu an toàn (`src/security.mjs`, `src/library-service.mjs`)** | Dùng `crypto.pbkdf2Sync` với thuật toán `SHA-256`, **120.000 vòng lặp**, độ dài khóa `32 byte` (`64` ký tự hex) và **salt ngẫu nhiên `20 byte`** (`randomBytes(20)`) riêng cho từng tài khoản. Xác thực mật khẩu dùng `crypto.timingSafeEqual` kết hợp chạy băm PBKDF2 giả (*dummy PBKDF2*) khi tên đăng nhập không tồn tại để chống dò tài khoản qua thời gian phản hồi (*timing attack*). |
| **Quản lý phiên & Cookie (`server.mjs`, `src/library-service.mjs`)** | Mã phiên sinh ngẫu nhiên `32 byte` (`64` ký tự hex), lưu bảng `sessions` có thời hạn **8 giờ** (`Max-Age=28800`), cấp cookie `unilib_session` với cờ **`HttpOnly; SameSite=Strict; Path=/`**. Trong thao tác `saveAccount`, tên đăng nhập chứa khoảng trắng bị từ chối; khi khóa tài khoản, đặt lại mật khẩu hoặc đổi vai trò/MSSV, máy chủ tự động thu hồi toàn bộ phiên cũ (`DELETE FROM sessions WHERE account_id=?`). |
| **Chống dò mật khẩu (Rate Limiting)** | `server.mjs` giới hạn tối đa **15 lần đăng nhập thất bại / 60 giây** trên mỗi địa chỉ IP (`429 Too Many Requests`), xóa bộ đếm ngay khi đăng nhập đúng. |
| **Chống CSRF & Kiểm soát nguồn** | Mọi yêu cầu `POST /api/library` chặn đường dẫn tương đối giao thức bắt đầu bằng `//` (`400 Bad Request` chống giả mạo `Origin`), kiểm tra header `Origin` phải trùng khớp `expectedOrigin` (`403`) và chặn `Sec-Fetch-Site: cross-site` (`403`, áp dụng cho cả `GET /api/backup`), bắt buộc `Content-Type: application/json` (`415`), giới hạn dung lượng thân yêu cầu `1,5 MB` (`413`), và chỉ lắng nghe cục bộ `127.0.0.1`. |
| **Chính sách CSP & Tiêu đề HTTP (`server.mjs`, `public/theme-init.js`)** | Thiết lập `Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'`, kèm `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: same-origin` và `Cache-Control: no-store` cho JSON và tệp sao lưu. Giao diện không dùng bất kỳ script hay trình xử lý sự kiện nội tuyến nào (`onclick`/`onchange`); khởi tạo giao diện Sáng/Tối chống chớp trắng tách riêng ra tệp tĩnh `/theme-init.js`. |
| **Chống SQL Injection & An toàn Sao lưu** | 100% câu lệnh SQL dùng truy vấn tham số hóa (`db.prepare(sql).get/all/run(...values)`). Đường dẫn tệp tạm trong `LibraryRepository.backupTo()` dùng tên ngẫu nhiên `randomUUID()` trong `os.tmpdir()`, thoát an toàn dấu nháy đơn trước khi gọi `VACUUM INTO` và luôn dọn sạch tệp tạm trong `finally`. |
| **Chống XSS & CSV Injection (`public/app.js`)** | Toàn bộ dữ liệu động được thoát ký tự HTML qua hàm `esc()` (`&`, `<`, `>`, `"`, `'`) trước khi gán vào DOM. Khi xuất tệp CSV (mượn trả, đầu sách, phí phạt, sinh viên, nhật ký), mọi ô bắt đầu bằng `=`, `+`, `-`, `@` hoặc ký tự điều khiển đều được thêm tiền tố `'` để vô hiệu hóa công thức độc hại trên bảng tính. |
| **Bảo vệ tải ảnh bìa & Chống Path Traversal (`server.mjs`)** | Chỉ chấp nhận mã đầu sách khớp `/^[A-Za-z0-9_-]{1,40}$/`; xác thực phần mở đầu Data URI và kiểm tra **magic bytes** nhị phân thực tế của JPG (`FF D8 FF`), PNG (`89 50 4E 47 0D 0A 1A 0A`) và WebP (`RIFF...WEBP`); giới hạn dung lượng ảnh `1 MB`; chỉ ghi tệp sau khi `service.execute()` xác nhận đủ quyền và dữ liệu sách hợp lệ; phục vụ ảnh tĩnh đối chiếu qua tập whitelist `covers` (chặn tuyệt đối `../`). |
