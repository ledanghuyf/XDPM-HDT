import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { LibraryRepository } from "../src/repository.mjs";
import { LibraryService } from "../src/library-service.mjs";
import { seed } from "../src/seed.mjs";
import { FinePolicy, StudentFinePolicy, addDays, today } from "../src/domain.mjs";

function fixture(t) {
  const repo = new LibraryRepository(":memory:");
  t.after(() => repo.close());
  seed(repo);
  const service = new LibraryService(repo);
  const account = (u) => service.account(service.login(u, "Demo@2026"));
  const run = (actor, action, fields = {}) =>
    service.execute(actor, { action, ...fields });
  return {
    repo,
    service,
    run,
    student: account("sinhvien"),
    other: account("minhanh"),
    staff: account("thuthu"),
    admin: account("admin"),
  };
}

test("FinePolicy kế thừa OOP, tự động lập phiếu phạt quá hạn, bồi thường hỏng và thanh toán/miễn giảm", (t) => {
  const fp = new StudentFinePolicy(2000);
  assert.ok(fp instanceof FinePolicy);
  assert.equal(fp.overdueDays(addDays(today(), -4)), 4);
  assert.equal(fp.calculateOverdue(addDays(today(), -4)), 8000);
  assert.equal(fp.calculateOverdue(today()), 0);

  const { service, run, student, staff } = fixture(t);
  // CT002 của SV003 quá hạn 3 ngày (mượn 17 ngày trước, hạn 14 ngày)
  const ret = run(staff, "return", {
    itemId: "CT002",
    condition: "damaged",
    damageFee: 25000,
    damageNote: "Rách bìa",
  });
  assert.equal(ret.fineAmount, 6000 + 25000);
  const allFines = service.state(staff).fines;
  assert.equal(allFines.length, 2);
  // Sinh viên khác không thấy phiếu phạt của SV003
  assert.equal(service.state(student).fines.length, 0);

  run(staff, "payFine", { fineId: allFines[0].id, note: "Thu tiền mặt" });
  assert.throws(
    () => run(staff, "payFine", { fineId: allFines[0].id }),
    { status: 409 },
  );
  assert.throws(
    () => run(staff, "waiveFine", { fineId: allFines[1].id, note: " " }),
    /lý do/,
  );
  run(staff, "waiveFine", {
    fineId: allFines[1].id,
    note: "Hoàn cảnh khó khăn",
  });
  const after = service.state(staff).fines;
  assert.ok(after.some((f) => f.status === "paid"));
  assert.ok(after.some((f) => f.status === "waived"));

  const manual = run(staff, "createFine", {
    studentId: "SV001",
    amount: 15000,
    reason: "Làm mất thẻ sách",
  });
  assert.match(manual.fineId, /^PP\d{3}$/);
  assert.equal(service.state(student).fines.length, 1);
  assert.ok(
    service
      .state(student)
      .notifications.some((n) => n.title.includes(manual.fineId)),
  );
});

test("Hàng đợi đặt trước khi hết sách, tự động kích hoạt khi trả sách và giao sách đặt trước", (t) => {
  const { service, run, student, other, staff } = fixture(t);
  // Không thể đặt trước khi sách vẫn còn bản sẵn có
  assert.throws(() => run(student, "reserveBook", { bookId: "B002" }), {
    status: 409,
  });

  // Cho mượn hết 3 bản của B002 (SV005 mượn cả 3)
  const { loanId } = run(staff, "borrow", {
    studentId: "SV005",
    copyIds: ["B002-1", "B002-2", "B002-3"],
  });
  const firstItem = service
    .state(staff)
    .loans.find((i) => i.loan_id === loanId && i.copy_id === "B002-1");

  // Sinh viên 1 và 2 vào hàng đợi đặt trước
  const r1 = run(student, "reserveBook", { bookId: "B002" });
  const r2 = run(other, "reserveBook", { bookId: "B002" });
  assert.equal(r1.position, 1);
  assert.equal(r2.position, 2);
  assert.equal(service.state(other).reservations[0].position, 2);

  // Khi sách hết bản sẵn và đang có người đặt trước -> không cho phép gia hạn
  assert.throws(
    () => run(staff, "renew", { itemId: firstItem.id }),
    /đặt trước/,
  );

  // Khi SV005 trả B002-1 ở trạng thái tốt -> r1 tự động lên ready và có thông báo
  const ret = run(staff, "return", {
    itemId: firstItem.id,
    condition: "available",
  });
  assert.equal(ret.promotedReservation, r1.reservationId);
  const st1 = service.state(student);
  assert.equal(st1.reservations[0].status, "ready");
  assert.ok(
    st1.notifications.some(
      (n) => n.title.includes("sẵn sàng") && n.link_view === "reservations",
    ),
  );

  // Nếu r1 hủy đặt trước -> r2 tự động được đôn lên ready!
  run(student, "cancelReservation", { reservationId: r1.reservationId });
  assert.equal(service.state(other).reservations[0].status, "ready");

  // Thủ thư giao sách đặt trước cho sinh viên 2
  const fulfilled = run(staff, "fulfillReservation", {
    reservationId: r2.reservationId,
    copyId: "B002-1",
  });
  assert.match(fulfilled.loanId, /^PM\d{3}$/);
  assert.equal(service.state(other).reservations[0].status, "fulfilled");
});

test("Giỏ yêu cầu mượn nhiều cuốn, thêm hàng loạt bản sách, yêu thích, đánh giá và thông báo", (t) => {
  const { service, run, student, staff, admin } = fixture(t);

  // Giỏ mượn nhiều cuốn (SV001 đang mượn 1 cuốn, tối đa 3 -> gửi 2 cuốn thành công, gửi 3 lỗi)
  assert.throws(
    () => run(student, "requestBooks", { bookIds: ["B002", "B004", "B006"] }),
    /giới hạn/,
  );
  const batch = run(student, "requestBooks", { bookIds: ["B002", "B004"] });
  assert.equal(batch.count, 2);
  assert.equal(
    service.state(student).requests.filter((q) => q.status === "pending").length,
    2,
  );

  // Thêm nhanh nhiều bản sách
  const added = run(staff, "addCopiesBatch", {
    bookId: "B002",
    count: 2,
    shelf: "Kệ C · Tầng 4",
  });
  assert.deepEqual(added.copyIds, ["B002-4", "B002-5"]);

  // Yêu thích toggle
  const fav1 = run(student, "toggleFavorite", { bookId: "B005" });
  assert.equal(fav1.favorited, true);
  assert.ok(service.state(student).favorites.includes("B005"));
  const fav2 = run(student, "toggleFavorite", { bookId: "B005" });
  assert.equal(fav2.favorited, false);

  // Đánh giá sách
  run(student, "saveReview", {
    bookId: "B005",
    rating: 4,
    comment: "Sách kinh tế dễ hiểu.",
  });
  const b5 = service.state(student).books.find((b) => b.id === "B005");
  assert.equal(b5.avg_rating, 4);
  assert.equal(b5.review_count, 1);
  const rv = service.state(student).reviews.find((x) => x.book_id === "B005");
  run(student, "deleteReview", { reviewId: rv.id });
  assert.equal(
    service.state(student).books.find((b) => b.id === "B005").review_count,
    0,
  );

  // Đánh dấu thông báo đã đọc
  assert.ok(service.state(student).notifications.some((n) => !n.is_read));
  run(student, "markNotificationsRead");
  assert.ok(service.state(student).notifications.every((n) => n.is_read === 1));

  // Admin cập nhật quy định mở rộng
  run(admin, "settings", {
    maxBooks: 5,
    loanDays: 21,
    maxRenewals: 2,
    finePerDay: 3000,
    reservationHoldDays: 5,
  });
  const cfg = service.settings();
  assert.equal(cfg.maxBooks, 5);
  assert.equal(cfg.maxRenewals, 2);
  assert.equal(cfg.finePerDay, 3000);
  assert.equal(cfg.reservationHoldDays, 5);
});

test("Quản trị viên chỉnh sửa trực tiếp nội dung và màu sắc trang web, khôi phục mặc định", (t) => {
  const { service, run, student, staff, admin } = fixture(t);
  // Chỉ quản trị viên được sửa trang web
  assert.throws(() => run(null, "saveSite", { siteName: "X" }), { status: 401 });
  assert.throws(() => run(student, "saveSite", { siteName: "X" }), { status: 403 });
  assert.throws(() => run(staff, "saveSite", { siteName: "X" }), { status: 403 });
  assert.throws(() => run(admin, "saveSite", { brandColor: "not-a-color" }), /mã màu/);

  const saved = run(admin, "saveSite", {
    siteName: "Thư viện Học liệu Số",
    heroTitle: "Khám phá kho tri thức mở mỗi ngày.",
    announcement: "Thư viện mở cửa xuyên trưa tuần thi cuối kỳ.",
    brandColor: "#245c4b",
    accentColor: "#c88e2b",
  });
  assert.equal(saved.site.siteName, "Thư viện Học liệu Số");
  assert.equal(saved.site.brandColor, "#245c4b");
  // Khách và sinh viên đều nhận ngay nội dung mới
  assert.equal(service.state(null).site.siteName, "Thư viện Học liệu Số");
  assert.equal(
    service.state(student).site.announcement,
    "Thư viện mở cửa xuyên trưa tuần thi cuối kỳ.",
  );
  // Khôi phục mặc định
  const reset = run(admin, "saveSite", { reset: true });
  assert.equal(reset.site.siteName, "Thư viện Đại học");
  assert.equal(reset.site.announcement, "");
  assert.equal(reset.site.brandColor, "#1d4f91");
});

test("Quản trị viên xem dữ liệu báo cáo tổng hợp và thêm, sửa, xóa đầu sách an toàn", (t) => {
  const { service, run, student, admin } = fixture(t);

  // Admin xem được dữ liệu kho sách, giao dịch và phí phạt phục vụ Thống kê (vẫn giữ requests=[])
  const adminState = service.state(admin);
  assert.ok(adminState.copies.length > 0);
  assert.ok(adminState.loans.length > 0);
  assert.deepEqual(adminState.requests, []);

  // Sinh viên không được xóa sách
  assert.throws(() => run(student, "deleteBook", { bookId: "B002" }), {
    status: 403,
  });

  // Admin thêm đầu sách mới kèm 2 bản sách ban đầu
  run(admin, "saveBook", {
    id: "ADM01",
    title: "Kiến trúc hệ thống thông tin",
    author: "Nguyễn Minh",
    category: "Công nghệ thông tin",
    publisher: "NXB Đại học",
    year: 2026,
    active: true,
    color: "#234d82",
    description: "Giáo trình mới bổ sung.",
    initialCopies: 2,
    initialShelf: "Kệ C · Tầng 2",
  });
  let created = service.state(admin).books.find((b) => b.id === "ADM01");
  assert.equal(created.total, 2);
  assert.equal(created.available, 2);

  // Admin sửa đầu sách vừa tạo
  run(admin, "saveBook", {
    edit: true,
    id: "ADM01",
    title: "Kiến trúc hệ thống thông tin (Tái bản)",
    author: "Nguyễn Minh",
    category: "Công nghệ thông tin",
    publisher: "NXB Đại học",
    year: 2026,
    active: true,
    color: "#245c4b",
    description: "Đã cập nhật nội dung.",
  });
  created = service.state(admin).books.find((b) => b.id === "ADM01");
  assert.equal(created.title, "Kiến trúc hệ thống thông tin (Tái bản)");

  // Lưu yêu thích và đánh giá lên sách mới -> vẫn xóa sạch an toàn vì chưa từng mượn
  run(student, "toggleFavorite", { bookId: "ADM01" });
  run(student, "saveReview", { bookId: "ADM01", rating: 5, comment: "Rất tốt" });
  const del = run(admin, "deleteBook", { bookId: "ADM01" });
  assert.equal(del.deletedBookId, "ADM01");
  assert.equal(service.state(admin).books.find((b) => b.id === "ADM01"), undefined);

  // Không cho xóa sách đang có bản mượn (B001) hoặc đã có lịch sử mượn (B007)
  assert.throws(() => run(admin, "deleteBook", { bookId: "B001" }), {
    status: 409,
  });
  assert.throws(() => run(admin, "deleteBook", { bookId: "B007" }), {
    status: 409,
  });
});

test("Phân quyền chặt chẽ giữa Sinh viên, Thủ thư và Quản trị viên", (t) => {
  const { run, student, staff, admin } = fixture(t);

  // Thủ thư KHÔNG được xóa vĩnh viễn đầu sách, quản lý tài khoản, đổi quy định, sửa trang web, hoặc đánh giá/yêu thích như sinh viên
  assert.throws(() => run(staff, "deleteBook", { bookId: "B002" }), { status: 403 });
  assert.throws(() => run(staff, "saveAccount", { username: "x", name: "X", role: "student", studentId: "SV005", password: "Password@1" }), { status: 403 });
  assert.throws(() => run(staff, "settings", { maxBooks: 5, loanDays: 20 }), { status: 403 });
  assert.throws(() => run(staff, "saveSite", { siteName: "ABC" }), { status: 403 });
  assert.throws(() => run(staff, "toggleFavorite", { bookId: "B002" }), { status: 403 });
  assert.throws(() => run(staff, "saveReview", { bookId: "B002", rating: 5, comment: "Tốt" }), { status: 403 });

  // Quản trị viên KHÔNG thực hiện nghiệp vụ quầy lưu hành, hồ sơ sinh viên, thu phạt, yêu thích hay đánh giá sách
  assert.throws(() => run(admin, "borrow", { studentId: "SV005", copyIds: ["B002-1"] }), { status: 403 });
  assert.throws(() => run(admin, "return", { itemId: "CT001", condition: "available" }), { status: 403 });
  assert.throws(() => run(admin, "renew", { itemId: "CT001" }), { status: 403 });
  assert.throws(() => run(admin, "createFine", { studentId: "SV001", amount: 10000, reason: "Test" }), { status: 403 });
  assert.throws(() => run(admin, "saveStudent", { id: "SV999", name: "Test", className: "A", faculty: "B", email: "a@b.c", status: "active" }), { status: 403 });
  assert.throws(() => run(admin, "toggleFavorite", { bookId: "B002" }), { status: 403 });
  assert.throws(() => run(admin, "saveReview", { bookId: "B002", rating: 5, comment: "Tốt" }), { status: 403 });

  // Sinh viên được yêu thích & đánh giá sách, nhưng KHÔNG được biên mục hay tác động nghiệp vụ quầy
  assert.equal(run(student, "toggleFavorite", { bookId: "B002" }).favorited, true);
  assert.match(run(student, "saveReview", { bookId: "B002", rating: 5, comment: "Rất hữu ích" }).message, /đánh giá/);
  assert.throws(() => run(student, "saveBook", { id: "S01", title: "X", author: "Y", category: "Z", publisher: "P", year: 2026 }), { status: 403 });
  assert.throws(() => run(student, "saveCopy", { id: "B002-99", bookId: "B002", shelf: "A", status: "available" }), { status: 403 });
  assert.throws(() => run(student, "borrow", { studentId: "SV001", copyIds: ["B002-1"] }), { status: 403 });
});

test("Tự động hết hạn đặt trước quá ngày giữ sách và quy tắc gia hạn theo hàng đợi thực tế", (t) => {
  const { repo, service, run, student, other, staff } = fixture(t);
  const { loanId } = run(staff, "borrow", {
    studentId: "SV005",
    copyIds: ["B002-1", "B002-2", "B002-3"],
  });
  const items = service.state(staff).loans.filter((i) => i.loan_id === loanId);
  const [item1, item2] = items;

  const r1 = run(student, "reserveBook", { bookId: "B002" });
  const r2 = run(other, "reserveBook", { bookId: "B002" });

  // Trả 1 cuốn -> r1 chuyển sang ready; vẫn còn r2 đang waiting nên item2 vẫn bị chặn gia hạn
  run(staff, "return", { itemId: item1.id, condition: "available" });
  assert.throws(() => run(staff, "renew", { itemId: item2.id }), { status: 409 });

  // Mô phỏng r1 quá hạn giữ sách -> gọi fulfillReservation sẽ tự động chuyển r1 sang expired và đôn r2 lên ready
  repo.run(
    "UPDATE reservations SET expires_at=? WHERE id=?",
    addDays(today(), -1),
    r1.reservationId,
  );
  assert.throws(
    () => run(staff, "fulfillReservation", { reservationId: r1.reservationId, copyId: "B002-1" }),
    { status: 409 },
  );
  assert.equal(
    repo.one("SELECT status FROM reservations WHERE id=?", r1.reservationId).status,
    "expired",
  );
  assert.equal(
    repo.one("SELECT status FROM reservations WHERE id=?", r2.reservationId).status,
    "ready",
  );

  // Lúc này availCopies=1, readyRes=1, waitingRes=0 -> item2 được phép gia hạn bình thường
  const renewed = run(staff, "renew", { itemId: item2.id });
  assert.match(renewed.message, /Đã gia hạn/);
});

test("Ẩn đánh giá sách ngừng phục vụ với Khách/Sinh viên, kiểm soát yêu thích và ghi nhật ký kiểm duyệt đánh giá", (t) => {
  const { service, run, student, staff, admin } = fixture(t);

  // Sinh viên thêm yêu thích và đánh giá B004, sau đó Admin chuyển B004 sang Ngừng phục vụ
  run(student, "toggleFavorite", { bookId: "B004" });
  run(student, "saveReview", { bookId: "B004", rating: 5, comment: "Giáo trình CSDL rất chi tiết." });
  const b4 = service.state(admin).books.find((b) => b.id === "B004");
  run(admin, "saveBook", { ...b4, edit: true, active: false });

  // Khách và Sinh viên không thấy đánh giá của sách đã ngừng phục vụ; Thủ thư và Admin vẫn thấy
  assert.equal(service.state(null).reviews.some((rv) => rv.book_id === "B004"), false);
  assert.equal(service.state(student).reviews.some((rv) => rv.book_id === "B004"), false);
  assert.equal(service.state(staff).reviews.some((rv) => rv.book_id === "B004"), true);
  assert.equal(service.state(admin).reviews.some((rv) => rv.book_id === "B004"), true);

  // Danh sách yêu thích chỉ trả về cho Sinh viên
  assert.deepEqual(service.state(staff).favorites, []);
  assert.deepEqual(service.state(admin).favorites, []);

  // Sinh viên vẫn gỡ được yêu thích đã lưu trước khi sách ẩn, nhưng không thêm mới được sách đang ẩn
  assert.equal(run(student, "toggleFavorite", { bookId: "B004" }).favorited, false);
  assert.throws(() => run(student, "toggleFavorite", { bookId: "B004" }), { status: 404 });

  // Thủ thư xóa đánh giá của sinh viên -> phải ghi vào nhật ký kiểm toán
  const rv = service.state(staff).reviews.find((x) => x.book_id === "B004");
  run(staff, "deleteReview", { reviewId: rv.id });
  assert.ok(
    service.state(admin).audits.some((u) => u.action === "Xóa đánh giá" && u.detail.includes(rv.id)),
  );
});

test("Chống trùng mã có khoảng trắng khi mượn/giỏ mượn, lọc khóa site_ chính xác và từ chối cấu hình sai kiểu", (t) => {
  const { repo, service, run, student, staff, admin } = fixture(t);

  // Mã có khoảng trắng đầu/cuối trùng nhau phải bị chặn
  assert.throws(
    () => run(student, "requestBooks", { bookIds: ["B002 ", " B002"] }),
    { status: 400 },
  );
  assert.throws(
    () => run(staff, "borrow", { studentId: "SV005", copyIds: ["B002-1 ", " B002-1"] }),
    { status: 400 },
  );

  // saveSite từ chối giá trị không phải chuỗi
  assert.throws(() => run(admin, "saveSite", { siteName: 12345 }), { status: 400 });
  assert.throws(() => run(admin, "saveSite", { brandColor: ["#234d82"] }), { status: 400 });

  // Khóa không có tiền tố "site_" (như "siteXsiteName") không bị xóa hay đọc nhầm bởi LIKE wildcard
  repo.run("INSERT OR REPLACE INTO settings VALUES ('siteXkeep','preserved')");
  run(admin, "saveSite", { reset: true });
  assert.equal(repo.one("SELECT value FROM settings WHERE key='siteXkeep'")?.value, "preserved");
  assert.equal(service.site().siteName, "Thư viện Đại học");
});

test("FinePolicy đa hình bồi thường hỏng/mất, quy trình trả mất sách đầy đủ và nâng cấp trigger CSDL cũ", (t) => {
  // Lớp cơ sở trừu tượng FinePolicy ném 501 ở tất cả phương thức
  const baseFp = new FinePolicy();
  assert.throws(() => baseFp.overdueDays(), { status: 501 });
  assert.throws(() => baseFp.calculateOverdue(), { status: 501 });
  assert.throws(() => baseFp.calculateCompensation(), { status: 501 });
  assert.throws(() => baseFp.compensationReason(), { status: 501 });

  // StudentFinePolicy đa hình tính phí bồi thường & lý do cho damaged/lost
  const fp = new StudentFinePolicy(2000);
  assert.equal(fp.calculateCompensation("damaged", 35000.4), 35000);
  assert.equal(fp.calculateCompensation("lost", 120000), 120000);
  assert.equal(fp.calculateCompensation("available", 50000), 0);
  assert.equal(fp.calculateCompensation("lost", -100), 0);
  assert.equal(fp.calculateCompensation("lost", NaN), 0);
  assert.equal(fp.compensationReason("damaged", "B001-1"), "Bồi thường sách hỏng · B001-1");
  assert.equal(fp.compensationReason("lost", "B001-1"), "Bồi thường mất sách · B001-1");
  assert.equal(fp.compensationReason("available", "B001-1"), "");

  // Luồng trả mất sách end-to-end (CT002 của SV003 quá hạn 3 ngày -> phạt quá hạn + bồi thường mất sách)
  const { repo, service, run, student, staff, admin } = fixture(t);
  run(admin, "saveAccount", {
    username: "sv003test",
    name: "Sinh viên SV003",
    role: "student",
    status: "active",
    studentId: "SV003",
    password: "Password@2026",
  });
  const sv003 = service.account(service.login("sv003test", "Password@2026"));

  const ret = run(staff, "return", {
    itemId: "CT002",
    condition: "lost",
    damageFee: 120000,
    damageNote: "Mất sách khi chuyển phòng trọ",
  });
  assert.equal(ret.fineAmount, 6000 + 120000);
  assert.equal(ret.promotedReservation, null);
  assert.match(ret.message, /ghi nhận mất sách/);

  const returnedLoan = service.state(staff).loans.find((x) => x.id === "CT002");
  assert.equal(returnedLoan.return_condition, "lost");
  assert.equal(
    repo.one("SELECT status FROM copies WHERE id=?", returnedLoan.copy_id).status,
    "lost",
  );
  const sv003Fines = service.state(sv003).fines;
  assert.equal(sv003Fines.length, 2);
  assert.ok(sv003Fines.some((f) => f.amount === 6000 && f.reason.includes("Trả quá hạn") && f.status === "unpaid"));
  assert.ok(
    sv003Fines.some(
      (f) =>
        f.amount === 120000 &&
        f.reason === "Bồi thường mất sách · " + returnedLoan.copy_id &&
        f.note === "Mất sách khi chuyển phòng trọ" &&
        f.status === "unpaid",
    ),
  );
  assert.ok(
    service
      .state(sv003)
      .notifications.some((n) => n.title === "Ghi nhận mất sách" && n.link_view === "fines"),
  );
  assert.ok(
    service
      .state(staff)
      .audits.some((u) => u.action === "Trả sách" && u.detail.includes("Mất")),
  );

  // Trả 'lost' không đôn hàng đợi đặt trước lên ready
  const { loanId } = run(staff, "borrow", {
    studentId: "SV005",
    copyIds: ["B002-1", "B002-2", "B002-3"],
  });
  const b2Item = service.state(staff).loans.find((i) => i.loan_id === loanId && i.copy_id === "B002-1");
  const rWait = run(student, "reserveBook", { bookId: "B002" });
  const lostRet = run(staff, "return", {
    itemId: b2Item.id,
    condition: "lost",
    damageFee: 90000,
  });
  assert.equal(lostRet.promotedReservation, null);
  assert.equal(
    repo.one("SELECT status FROM reservations WHERE id=?", rWait.reservationId).status,
    "waiting",
  );

  // Tự động nâng cấp trigger validate_return trên tệp CSDL bản cũ chỉ cho phép ('available','damaged')
  const dir = mkdtempSync(path.join(tmpdir(), "lib-lost-mig-"));
  const dbFile = path.join(dir, "legacy.sqlite");
  try {
    const legacy = new LibraryRepository(dbFile);
    seed(legacy);
    const booksBefore = legacy.one("SELECT COUNT(*) n FROM books").n;
    legacy.db.exec(
      "DROP TRIGGER IF EXISTS validate_return;" +
        "CREATE TRIGGER validate_return BEFORE UPDATE OF returned_at ON loan_items BEGIN SELECT CASE WHEN OLD.returned_at IS NOT NULL OR NEW.returned_at IS NULL OR NEW.returned_at<(SELECT borrowed_at FROM loans WHERE id=NEW.loan_id) OR COALESCE(NEW.return_condition,'') NOT IN ('available','damaged') THEN RAISE(ABORT,'INVALID_RETURN') END; END;",
    );
    assert.ok(
      !legacy
        .one("SELECT sql FROM sqlite_master WHERE type='trigger' AND name='validate_return'")
        .sql.includes("'lost'"),
    );
    legacy.close();

    const upgraded = new LibraryRepository(dbFile);
    try {
      assert.equal(upgraded.one("SELECT COUNT(*) n FROM books").n, booksBefore);
      const trigSql = upgraded.one(
        "SELECT sql FROM sqlite_master WHERE type='trigger' AND name='validate_return'",
      ).sql;
      assert.ok(trigSql.includes("'lost'"));
      const upSvc = new LibraryService(upgraded);
      const upStaff = upSvc.account(upSvc.login("thuthu", "Demo@2026"));
      const res = upSvc.execute(upStaff, {
        action: "return",
        itemId: "CT001",
        condition: "lost",
        damageFee: 100000,
      });
      assert.equal(res.fineAmount, 100000);
      assert.equal(upgraded.one("SELECT status FROM copies WHERE id='B001-1'").status, "lost");
    } finally {
      upgraded.close();
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("Hết hạn giữ chỗ tự động ở state(), chống cướp bản giữ chỗ, chặn trùng sách đang mượn, FIFO và khóa ngừng phục vụ", (t) => {
  const { repo, service, run, student, other, staff, admin } = fixture(t);

  // Tạo sinh viên thứ 3 (SV006) để kiểm tra đa người dùng trên hàng đợi & chống cướp bản
  run(staff, "saveStudent", {
    id: "SV006",
    name: "Lê Quốc Khánh",
    className: "DH23CNTT",
    faculty: "Công nghệ thông tin",
    email: "sv006@example.edu.vn",
    status: "active",
  });
  run(admin, "saveAccount", {
    username: "quockhanh",
    name: "Lê Quốc Khánh",
    role: "student",
    status: "active",
    studentId: "SV006",
    password: "Password@2026",
  });
  const third = service.account(service.login("quockhanh", "Password@2026"));

  // Chặn requestBook / requestBooks nếu sinh viên đang mượn chính đầu sách đó (SV001 đang mượn B001-1, B001-2 vẫn sẵn)
  assert.throws(() => run(student, "requestBook", { bookId: "B001" }), {
    status: 409,
    message: /đang mượn đầu sách này/,
  });
  assert.throws(() => run(student, "requestBooks", { bookIds: ["B006", "B001"] }), {
    status: 409,
    message: /đang mượn đầu sách này/,
  });
  assert.equal(service.state(student).requests.length, 0);

  // SV006 gửi yêu cầu mượn B002 trước khi sách hết bản -> dùng để kiểm tra fulfillRequest không thể cướp bản giữ chỗ sau này
  run(third, "requestBook", { bookId: "B002" });
  const pendingReqB2 = service.state(third).requests.find((q) => q.book_id === "B002");

  // Cho mượn hết 3 bản của B002 -> SV001 (r1) và SV002 (r2) đặt trước
  const { loanId } = run(staff, "borrow", {
    studentId: "SV005",
    copyIds: ["B002-1", "B002-2", "B002-3"],
  });
  const b2Items = service.state(staff).loans.filter((i) => i.loan_id === loanId);
  const r1 = run(student, "reserveBook", { bookId: "B002" });
  const r2 = run(other, "reserveBook", { bookId: "B002" });

  // Trả B002-1 -> r1 lên ready; kiểm tra các trường sách phong phú trong state()
  run(staff, "return", { itemId: b2Items.find((i) => i.copy_id === "B002-1").id, condition: "available" });
  const b2 = service.state(third).books.find((b) => b.id === "B002");
  assert.equal(b2.available, 1);
  assert.equal(b2.ready_count, 1);
  assert.equal(b2.waiting_only_count, 1);
  assert.equal(b2.free_available, 0);
  assert.equal(b2.open_queue_count, 3);
  assert.ok(b2.available_shelves);
  assert.ok(b2.earliest_due_at);

  // Chống cướp bản đang giữ: không thể fulfillRequest, requestBook, requestBooks hay borrow tại quầy cho người khác
  assert.throws(
    () => run(staff, "fulfillRequest", { requestId: pendingReqB2.id, copyId: "B002-1" }),
    { status: 409 },
  );
  run(third, "cancelRequest", { requestId: pendingReqB2.id });
  assert.throws(() => run(third, "requestBook", { bookId: "B002" }), { status: 409 });
  assert.throws(() => run(third, "requestBooks", { bookIds: ["B002"] }), { status: 409 });
  assert.throws(
    () => run(staff, "borrow", { studentId: "SV006", copyIds: ["B002-1"] }),
    { status: 409 },
  );

  // Dù available=1 nhưng free_available=0 -> SV006 vẫn được phép vào hàng đợi đặt trước (vị trí #2 sau r2)
  const r3 = run(third, "reserveBook", { bookId: "B002" });
  assert.equal(r3.position, 2);

  // Kiểm tra FIFO fulfillReservation: không cho giao r2 (waiting) khi r1 đang ready, và không cho giao r3 khi r2 đứng trước
  assert.throws(
    () => run(staff, "fulfillReservation", { reservationId: r2.reservationId, copyId: "B002-1" }),
    { status: 409 },
  );
  assert.throws(
    () => run(staff, "fulfillReservation", { reservationId: r3.reservationId, copyId: "B002-1" }),
    { status: 409 },
  );

  // Giả lập r1 quá hạn giữ chỗ -> chỉ cần gọi state() là tự động hết hạn r1 và đôn r2 lên ready
  repo.run(
    "UPDATE reservations SET expires_at=? WHERE id=?",
    addDays(today(), -1),
    r1.reservationId,
  );
  const freshState = service.state(other);
  assert.equal(
    repo.one("SELECT status FROM reservations WHERE id=?", r1.reservationId).status,
    "expired",
  );
  assert.equal(
    freshState.reservations.find((x) => x.id === r2.reservationId).status,
    "ready",
  );
  assert.equal(
    service.state(third).reservations.find((x) => x.id === r3.reservationId).position,
    1,
  );

  // Chính chủ r2 (SV002) đến quầy mượn B002-1 bằng action borrow -> được phép và tự động chốt r2 thành fulfilled
  const ownWalkin = run(staff, "borrow", { studentId: "SV002", copyIds: ["B002-1"] });
  assert.match(ownWalkin.loanId, /^PM\d{3}$/);
  assert.equal(
    repo.one("SELECT status FROM reservations WHERE id=?", r2.reservationId).status,
    "fulfilled",
  );

  // Chặn saveBook ngừng phục vụ (active=false) khi còn đặt trước hoặc yêu cầu mượn đang mở
  const b2Full = service.state(admin).books.find((b) => b.id === "B002");
  assert.throws(
    () => run(admin, "saveBook", { ...b2Full, edit: true, active: false }),
    { status: 409 },
  );
  run(staff, "cancelReservation", { reservationId: r3.reservationId });
  assert.ok(
    service
      .state(third)
      .notifications.some(
        (n) => n.title.includes(r3.reservationId) && n.link_view === "reservations",
      ),
  );
  run(admin, "saveBook", { ...b2Full, edit: true, active: false });
  assert.equal(repo.one("SELECT active FROM books WHERE id='B002'").active, 0);

  // Chặn ngừng phục vụ khi còn yêu cầu mượn pending (B006), sau khi hủy yêu cầu thì cho phép
  run(third, "requestBook", { bookId: "B006" });
  const b6Full = service.state(admin).books.find((b) => b.id === "B006");
  assert.equal(b6Full.open_queue_count, 1);
  assert.throws(
    () => run(admin, "saveBook", { ...b6Full, edit: true, active: false }),
    { status: 409 },
  );
  const reqB6 = service.state(third).requests.find((q) => q.book_id === "B006" && q.status === "pending");
  run(third, "cancelRequest", { requestId: reqB6.id });
  run(admin, "saveBook", { ...b6Full, edit: true, active: false });
  assert.equal(repo.one("SELECT active FROM books WHERE id='B006'").active, 0);
});
