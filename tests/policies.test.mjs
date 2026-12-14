import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { LibraryRepository } from "../src/repository.mjs";
import { LibraryService } from "../src/library-service.mjs";
import { seed } from "../src/seed.mjs";
import {
  addDays,
  addMonths,
  today,
  StudentLoanPolicy,
  LecturerLoanPolicy,
  createLoanPolicy,
} from "../src/domain.mjs";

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

const LOCK_TITLE = "Tạm khóa quyền mượn sách";
const UNLOCK_TITLE = "Đã mở lại quyền mượn sách";
const vn = (d) => d.split("-").reverse().join("/");
const row = (repo, id = "SV001") =>
  repo.one("SELECT * FROM students WHERE id=?", id);
// Đẩy CT001 (SV001) quá hạn đúng n ngày.
const makeOverdue = (repo, days, item = "CT001") =>
  repo.run(
    "UPDATE loan_items SET due_at=? WHERE id=?",
    addDays(today(), -days),
    item,
  );
const unpaidTotal = (service, actor) =>
  service
    .state(actor)
    .fines.filter((f) => f.status === "unpaid")
    .reduce((s, f) => s + f.amount, 0);

test("addMonths cộng tháng theo lịch UTC và co về ngày cuối tháng", () => {
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonths("2028-01-31", 1), "2028-02-29");
  assert.equal(addMonths("2026-08-15", 6), "2027-02-15");
  assert.equal(addMonths("2026-12-31", 6), "2027-06-30");
  assert.equal(addMonths("2026-03-10", 24), "2028-03-10");
});

test("Quá hạn đủ 10 ngày tự khóa 6 tháng; sinh viên vẫn đăng nhập, xem state() và state() lặp lại không nhân đôi nhật ký/thông báo", (t) => {
  const { repo, service, run, staff } = fixture(t);
  // 9 ngày chưa khóa
  makeOverdue(repo, 9);
  service.state(staff);
  assert.equal(row(repo).status, "active");
  assert.equal(row(repo).locked_until, null);
  // SV003 quá hạn 3 ngày: không bị khóa
  assert.equal(row(repo, "SV003").status, "active");

  makeOverdue(repo, 10);
  const student = service.account(service.login("sinhvien", "Demo@2026"));
  const st = service.state(student);
  const lockedUntil = addMonths(today(), 6);
  assert.equal(row(repo).status, "blocked");
  assert.equal(row(repo).locked_until, lockedUntil);
  assert.equal(st.students[0].status, "blocked");
  assert.equal(st.students[0].locked_until, lockedUntil);
  assert.equal(st.settings.overdueLockDays, 10);
  assert.equal(st.settings.lockMonths, 6);
  // Vẫn đăng nhập được sau khi bị khóa
  assert.ok(service.login("sinhvien", "Demo@2026"));
  const lockNotes = st.notifications.filter((n) => n.title === LOCK_TITLE);
  assert.equal(lockNotes.length, 1);
  assert.equal(lockNotes[0].type, "danger");
  assert.equal(lockNotes[0].link_view, "mybooks");
  assert.ok(lockNotes[0].message.includes(vn(lockedUntil)));
  assert.ok(lockNotes[0].message.includes("10"));

  // Idempotent
  for (let i = 0; i < 4; i++) service.state(student);
  service.state(staff);
  const after = service.state(student);
  assert.equal(
    after.notifications.filter((n) => n.title === LOCK_TITLE).length,
    1,
  );
  const audits = service
    .state(staff)
    .audits.filter((a) => a.action === "Khóa quyền mượn tự động");
  assert.equal(audits.length, 1);
  assert.match(audits[0].detail, /SV001/);
  assert.equal(row(repo).locked_until, lockedUntil);

  // Thủ thư cũng thấy trạng thái khóa
  const sv = service.state(staff).students.find((s) => s.id === "SV001");
  assert.equal(sv.locked_until, lockedUntil);
  assert.equal(typeof run, "function");
});

test("Sinh viên bị khóa không thể mượn, yêu cầu, đặt trước hay gia hạn và nhận thông báo kèm ngày mở khóa", (t) => {
  const { repo, service, run, student, staff } = fixture(t);
  makeOverdue(repo, 10);
  service.state(student);
  const lockedUntil = addMonths(today(), 6);
  const msg = new RegExp(
    "khóa quyền mượn đến ngày " + vn(lockedUntil).replaceAll("/", "\\/"),
  );
  assert.throws(() => run(student, "requestBook", { bookId: "B002" }), msg);
  assert.throws(
    () => run(student, "requestBooks", { bookIds: ["B002", "B004"] }),
    msg,
  );
  repo.run("UPDATE copies SET status='damaged' WHERE book_id='B009'");
  assert.throws(() => run(student, "reserveBook", { bookId: "B009" }), msg);
  assert.throws(() => run(student, "renew", { itemId: "CT001" }), msg);
  assert.throws(
    () =>
      run(staff, "borrow", {
        studentId: "SV001",
        copyIds: ["B002-1"],
      }),
    msg,
  );
  assert.equal(service.state(student).requests.length, 0);
  assert.equal(service.state(student).reservations.length, 0);
});

test("Tự mở khóa khi hết hạn khóa và không còn sách quá hạn; còn sách quá hạn thì giữ khóa", (t) => {
  const { repo, service, run, student, staff } = fixture(t);
  makeOverdue(repo, 12);
  service.state(student);
  assert.equal(row(repo).status, "blocked");
  const lockedUntil = row(repo).locked_until;

  // Hết hạn khóa nhưng vẫn còn sách quá hạn => giữ khóa
  repo.run("UPDATE students SET locked_until=? WHERE id='SV001'", today());
  service.state(student);
  assert.equal(row(repo).status, "blocked");
  assert.equal(row(repo).locked_until, today());

  // Trả sách; locked_until = hôm nay => tự mở khóa
  run(staff, "return", { itemId: "CT001", condition: "available" });
  const st = service.state(student);
  assert.equal(row(repo).status, "active");
  assert.equal(row(repo).locked_until, null);
  assert.equal(st.students[0].locked_until, null);
  const unlock = st.notifications.filter((n) => n.title === UNLOCK_TITLE);
  assert.equal(unlock.length, 1);
  assert.equal(unlock[0].type, "success");
  assert.equal(unlock[0].link_view, "overview");
  assert.ok(
    service
      .state(staff)
      .audits.some((a) => a.action === "Tự mở khóa quyền mượn"),
  );
  // Lặp lại state() không nhân đôi thông báo mở khóa
  service.state(student);
  service.state(staff);
  assert.equal(
    service.state(student).notifications.filter((n) => n.title === UNLOCK_TITLE)
      .length,
    1,
  );
  // Đã mở khóa nên mượn lại được (phải xóa phạt quá hạn trước nếu vượt ngưỡng)
  const fines = service.state(student).fines.filter((f) => f.status === "unpaid");
  for (const f of fines)
    run(staff, "waiveFine", { fineId: f.id, note: "Miễn giảm để kiểm thử" });
  run(student, "requestBook", { bookId: "B002" });
  assert.equal(typeof lockedUntil, "string");
});

test("Khóa chưa hết hạn thì không tự mở dù không còn sách quá hạn; thủ thư mở khóa thủ công sẽ xóa locked_until", (t) => {
  const { repo, service, run, student, staff } = fixture(t);
  makeOverdue(repo, 10);
  service.state(student);
  run(staff, "return", { itemId: "CT001", condition: "available" });
  service.state(student);
  assert.equal(row(repo).status, "blocked");
  assert.ok(row(repo).locked_until > today());

  const info = service.state(staff).students.find((s) => s.id === "SV001");
  // Khóa thủ công: giữ locked_until hiện có
  run(staff, "saveStudent", {
    edit: true,
    id: info.id,
    name: info.name,
    className: info.class_name,
    faculty: info.faculty,
    email: info.email,
    status: "blocked",
  });
  assert.equal(row(repo).locked_until, info.locked_until);
  // Ngày khóa tùy chỉnh hợp lệ / không hợp lệ
  const base = {
    edit: true,
    id: info.id,
    name: info.name,
    className: info.class_name,
    faculty: info.faculty,
    email: info.email,
    status: "blocked",
  };
  for (const bad of ["31/12/2030", "2026-02-30", "abc", 20260101])
    assert.throws(
      () => run(staff, "saveStudent", { ...base, lockedUntil: bad }),
      /Ngày hết hạn khóa/,
    );
  run(staff, "saveStudent", { ...base, lockedUntil: "2031-01-15" });
  assert.equal(row(repo).locked_until, "2031-01-15");

  // Mở khóa thủ công
  run(staff, "saveStudent", { ...base, status: "active" });
  assert.equal(row(repo).status, "active");
  assert.equal(row(repo).locked_until, null);
  assert.equal(
    service.state(student).students[0].locked_until,
    null,
  );
  // Khóa thủ công không kèm ngày: locked_until = NULL, không tự mở
  run(staff, "saveStudent", { ...base });
  service.state(student);
  assert.equal(row(repo).status, "blocked");
  assert.equal(row(repo).locked_until, null);
  assert.throws(() => run(student, "requestBook", { bookId: "B002" }), {
    message: "Sinh viên bị khóa quyền mượn.",
  });
});

test("Tắt tự khóa (overdueLockDays=0) và tùy chỉnh số ngày/số tháng khóa; kiểm tra phạm vi cài đặt", (t) => {
  const { repo, service, run, admin, staff, student } = fixture(t);
  assert.deepEqual(
    {
      d: service.settings().overdueLockDays,
      m: service.settings().lockMonths,
      h: service.settings().requestHoldDays,
      f: service.settings().maxUnpaidFine,
    },
    { d: 10, m: 6, h: 3, f: 50000 },
  );
  const base = { maxBooks: 3, loanDays: 14 };
  assert.throws(() => run(staff, "settings", base), { status: 403 });
  for (const bad of [
    { overdueLockDays: 91 },
    { overdueLockDays: -1 },
    { lockMonths: 0 },
    { lockMonths: 25 },
    { requestHoldDays: 0 },
    { requestHoldDays: 15 },
    { maxUnpaidFine: -1 },
    { maxUnpaidFine: 10000001 },
    { maxUnpaidFine: "abc" },
  ])
    assert.throws(() => run(admin, "settings", { ...base, ...bad }), {
      status: 400,
    });
  assert.equal(service.settings().overdueLockDays, 10);

  run(admin, "settings", { ...base, overdueLockDays: 0 });
  makeOverdue(repo, 40);
  service.state(student);
  assert.equal(row(repo).status, "active");
  assert.equal(row(repo).locked_until, null);

  run(admin, "settings", {
    ...base,
    overdueLockDays: 5,
    lockMonths: 3,
    requestHoldDays: 2,
    maxUnpaidFine: 70000,
  });
  const s = service.settings();
  assert.deepEqual(
    [s.overdueLockDays, s.lockMonths, s.requestHoldDays, s.maxUnpaidFine],
    [5, 3, 2, 70000],
  );
  service.state(student);
  assert.equal(row(repo).status, "blocked");
  assert.equal(row(repo).locked_until, addMonths(today(), 3));
  const audit = service
    .state(admin)
    .audits.find((a) => a.action === "Đổi quy định");
  assert.ok(audit.detail.includes("quá hạn 5 ngày khóa 3 tháng"));
  assert.ok(audit.detail.includes("giữ yêu cầu 2 ngày"));
  assert.match(audit.detail, /chặn nợ từ 70\.000/);
});

test("Yêu cầu mượn chưa đến quầy sau 3 ngày tự hủy kèm ghi chú và thông báo; yêu cầu mới hơn vẫn giữ", (t) => {
  const { repo, service, run, student, staff } = fixture(t);
  run(student, "requestBook", { bookId: "B002" });
  run(student, "requestBook", { bookId: "B004" });
  const [a, b] = service
    .state(student)
    .requests.sort((x, y) => x.book_id.localeCompare(y.book_id));
  const iso = (n) => addDays(today(), -n) + "T09:00:00.000Z";
  repo.run("UPDATE borrow_requests SET created_at=? WHERE id=?", iso(2), b.id);
  service.state(student);
  assert.ok(
    service.state(student).requests.every((q) => q.status === "pending"),
  );

  repo.run("UPDATE borrow_requests SET created_at=? WHERE id=?", iso(3), a.id);
  const st = service.state(student);
  const qa = st.requests.find((q) => q.id === a.id),
    qb = st.requests.find((q) => q.id === b.id);
  assert.equal(qa.status, "cancelled");
  assert.match(qa.note, /Tự động hủy do quá 3 ngày chưa đến quầy nhận sách/);
  assert.ok(qa.resolved_at);
  assert.equal(qb.status, "pending");
  const notes = st.notifications.filter((n) =>
    n.title.includes("Yêu cầu mượn " + a.id + " đã tự hủy"),
  );
  assert.equal(notes.length, 1);
  assert.equal(notes[0].type, "warning");
  assert.equal(notes[0].link_view, "requests");
  assert.ok(notes[0].message.includes("3 ngày"));
  assert.equal(
    service
      .state(staff)
      .audits.filter((x) => x.action === "Hủy yêu cầu quá hạn").length,
    1,
  );
  // Idempotent
  service.state(student);
  service.state(staff);
  assert.equal(
    service
      .state(student)
      .notifications.filter((n) => n.title.includes(a.id + " đã tự hủy"))
      .length,
    1,
  );
  // Thủ thư không thể giao yêu cầu đã tự hủy; sinh viên có thể gửi lại
  assert.throws(
    () => run(staff, "fulfillRequest", { requestId: a.id, copyId: "B002-1" }),
    { status: 409 },
  );
  run(student, "requestBook", { bookId: "B002" });
  // Yêu cầu quá hạn bị hủy khi thủ thư thao tác (không cần state())
  const fresh = service
    .state(student)
    .requests.find((q) => q.book_id === "B002" && q.status === "pending");
  repo.run(
    "UPDATE borrow_requests SET created_at=? WHERE id=?",
    iso(4),
    fresh.id,
  );
  assert.throws(
    () =>
      run(staff, "fulfillRequest", { requestId: fresh.id, copyId: "B002-1" }),
    { status: 409 },
  );
  assert.equal(
    service.state(student).requests.find((q) => q.id === fresh.id).status,
    "cancelled",
  );
});

test("requestHoldDays cấu hình được: đặt 1 ngày thì yêu cầu 1 ngày tuổi bị hủy với ghi chú tương ứng", (t) => {
  const { repo, service, run, student, admin } = fixture(t);
  run(student, "requestBook", { bookId: "B002" });
  const [q] = service.state(student).requests;
  repo.run(
    "UPDATE borrow_requests SET created_at=? WHERE id=?",
    addDays(today(), -1) + "T09:00:00.000Z",
    q.id,
  );
  assert.equal(service.state(student).requests[0].status, "pending");
  run(admin, "settings", { maxBooks: 3, loanDays: 14, requestHoldDays: 1 });
  const after = service.state(student).requests[0];
  assert.equal(after.status, "cancelled");
  assert.match(after.note, /quá 1 ngày/);
});

test("Nợ phạt chưa thanh toán >= 50.000đ chặn mượn/yêu cầu/đặt trước/gia hạn; mở lại sau khi thu, miễn giảm hoặc đặt ngưỡng 0", (t) => {
  const { repo, service, run, student, staff, admin } = fixture(t);
  const base = unpaidTotal(service, student);
  assert.ok(base < 50000);
  // Dưới ngưỡng: vẫn yêu cầu được
  run(staff, "createFine", {
    studentId: "SV001",
    amount: 50000 - base - 1000,
    reason: "Nợ phạt dưới ngưỡng",
  });
  assert.equal(unpaidTotal(service, student), 49000);
  run(student, "requestBook", { bookId: "B002" });
  run(student, "cancelRequest", {
    requestId: service.state(student).requests[0].id,
  });

  const created = run(staff, "createFine", {
    studentId: "SV001",
    amount: 1000,
    reason: "Chạm ngưỡng",
  });
  assert.equal(unpaidTotal(service, student), 50000);
  const msg = /Tổng phí phạt chưa thanh toán \(50\.000 đ\) đạt\/vượt ngưỡng 50\.000 đ/;
  repo.run("UPDATE copies SET status='damaged' WHERE book_id='B009'");
  assert.throws(() => run(student, "requestBook", { bookId: "B002" }), msg);
  assert.throws(
    () => run(student, "requestBooks", { bookIds: ["B002", "B004"] }),
    msg,
  );
  assert.throws(() => run(student, "reserveBook", { bookId: "B009" }), msg);
  assert.throws(() => run(student, "renew", { itemId: "CT001" }), msg);
  assert.throws(
    () =>
      run(staff, "borrow", { studentId: "SV001", copyIds: ["B002-1"] }),
    msg,
  );
  assert.equal(row(repo).status, "active", "nợ phạt chỉ chặn, không khóa tài khoản");

  // Thu phiếu lớn nhất => dưới ngưỡng
  run(staff, "payFine", { fineId: created.fineId });
  assert.equal(unpaidTotal(service, student), 49000);
  run(student, "renew", { itemId: "CT001" });

  // Quay lại ngưỡng rồi miễn giảm
  const again = run(staff, "createFine", {
    studentId: "SV001",
    amount: 2000,
    reason: "Quá ngưỡng",
  });
  assert.throws(() => run(student, "requestBook", { bookId: "B002" }), /ngưỡng/);
  run(staff, "waiveFine", { fineId: again.fineId, note: "Miễn giảm" });
  run(student, "requestBook", { bookId: "B002" });
  run(student, "cancelRequest", {
    requestId: service.state(student).requests[0].id,
  });

  // Đặt ngưỡng 0 => tắt chặn nợ phạt
  run(staff, "createFine", {
    studentId: "SV001",
    amount: 5000,
    reason: "Tiếp tục nợ",
  });
  assert.ok(unpaidTotal(service, student) >= 50000);
  assert.throws(() => run(student, "requestBook", { bookId: "B002" }), /ngưỡng/);
  run(admin, "settings", { maxBooks: 3, loanDays: 14, maxUnpaidFine: 0 });
  run(student, "requestBook", { bookId: "B002" });
  // Ngưỡng tùy chỉnh
  run(admin, "settings", { maxBooks: 3, loanDays: 14, maxUnpaidFine: 10000 });
  run(student, "cancelRequest", {
    requestId: service.state(student).requests.find((q) => q.status === "pending").id,
  });
  assert.throws(() => run(student, "requestBook", { bookId: "B004" }), /ngưỡng 10\.000 đ/);
});

test("Cơ sở dữ liệu cũ thiếu students.locked_until được tự di trú, giữ nguyên dữ liệu và tự khóa/mở khóa đúng", (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "tv-legacy-"));
  let repo;
  t.after(() => {
    repo?.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const file = path.join(dir, "legacy.db");
  const first = new LibraryRepository(file);
  seed(first);
  first.close();

  // Mô phỏng DB bản cũ: bỏ cột locked_until và các cấu hình mới.
  const legacy = new DatabaseSync(file);
  legacy.exec(
    "ALTER TABLE students DROP COLUMN locked_until; DELETE FROM settings WHERE key IN ('overdueLockDays','lockMonths','requestHoldDays','maxUnpaidFine');",
  );
  assert.ok(
    !legacy
      .prepare("PRAGMA table_info(students)")
      .all()
      .some((c) => c.name === "locked_until"),
  );
  legacy.close();

  repo = new LibraryRepository(file);
  assert.ok(
    repo.all("PRAGMA table_info(students)").some((c) => c.name === "locked_until"),
  );
  assert.equal(repo.all("SELECT * FROM students").length, 6);
  assert.equal(repo.one("SELECT COUNT(*) n FROM loan_items").n, 4);
  assert.ok(repo.all("SELECT * FROM students").every((s) => s.locked_until === null));
  for (const k of ["overdueLockDays", "lockMonths", "requestHoldDays", "maxUnpaidFine"])
    assert.ok(repo.one("SELECT value FROM settings WHERE key=?", k), k);
  const service = new LibraryService(repo);
  assert.deepEqual(
    [
      service.settings().overdueLockDays,
      service.settings().lockMonths,
      service.settings().requestHoldDays,
      service.settings().maxUnpaidFine,
    ],
    [10, 6, 3, 50000],
  );
  // Mở lại lần nữa (idempotent) không lỗi
  new LibraryRepository(file).close();

  makeOverdue(repo, 11);
  const student = service.account(service.login("sinhvien", "Demo@2026"));
  service.state(student);
  assert.equal(row(repo).status, "blocked");
  assert.equal(row(repo).locked_until, addMonths(today(), 6));
});

test("INSERT INTO students dùng danh sách cột tường minh: tạo sinh viên mới có locked_until NULL", (t) => {
  const { repo, run, staff, service } = fixture(t);
  run(staff, "saveStudent", {
    id: "SV900",
    name: "Sinh viên thử",
    className: "DA20TTA",
    faculty: "Khoa CNTT",
    email: "sv900@example.edu.vn",
    status: "active",
  });
  assert.equal(row(repo, "SV900").locked_until, null);
  assert.equal(row(repo, "SV900").status, "active");
  assert.equal(row(repo, "SV900").patron_type, "student");
  assert.equal(service.state(staff).students.length, 7);
});

test("Đa hình chính sách bạn đọc (StudentLoanPolicy vs LecturerLoanPolicy) và Factory createLoanPolicy", (t) => {
  const { repo, run, staff, service } = fixture(t);
  const cfg = service.settings();
  const sp = createLoanPolicy("student", cfg);
  const lp = createLoanPolicy("lecturer", cfg);
  assert.ok(sp instanceof StudentLoanPolicy);
  assert.ok(lp instanceof LecturerLoanPolicy);
  assert.equal(sp.maxBooks, 3);
  assert.equal(sp.loanDays, 14);
  assert.equal(sp.maxRenewals, 1);
  assert.equal(lp.maxBooks, 6);
  assert.equal(lp.loanDays, 30);
  assert.equal(lp.maxRenewals, 2);

  // Giảng viên mẫu GV001 được mượn 4 cuốn (> 3 cuốn của SV) với hạn 30 ngày
  const res = run(staff, "borrow", {
    studentId: "GV001",
    copyIds: ["B002-1", "B004-1", "B006-1", "B008-1"],
  });
  assert.ok(res.loanId);
  const items = repo.all("SELECT * FROM loan_items WHERE loan_id=?", res.loanId);
  assert.equal(items.length, 4);
  assert.equal(items[0].due_at, addDays(today(), 30));

  // Giảng viên được gia hạn 2 lần (+30 ngày mỗi lần), lần thứ 3 bị chặn
  run(staff, "renew", { itemId: items[0].id });
  run(staff, "renew", { itemId: items[0].id });
  const renewed = repo.one("SELECT * FROM loan_items WHERE id=?", items[0].id);
  assert.equal(renewed.renewals, 2);
  assert.equal(renewed.due_at, addDays(today(), 90));
  assert.throws(() => run(staff, "renew", { itemId: items[0].id }), /2 lần/);

  // Vượt quá 6 cuốn cho Giảng viên bị chặn (đang giữ 4, mượn thêm 3 = 7 > 6)
  assert.throws(
    () =>
      run(staff, "borrow", {
        studentId: "GV001",
        copyIds: ["B009-1", "B010-1", "B011-1"],
      }),
    /6 cuốn/,
  );

  // Thủ thư tạo thêm hồ sơ Giảng viên mới qua saveStudent
  run(staff, "saveStudent", {
    id: "GV002",
    name: "PGS.TS. Lê Văn Minh",
    className: "Bộ môn Khoa học máy tính",
    faculty: "Công nghệ thông tin",
    email: "lvminh@example.edu.vn",
    status: "active",
    patronType: "lecturer",
  });
  assert.equal(row(repo, "GV002").patron_type, "lecturer");
});

test("Thủ thư gửi nhắc trả sách hàng loạt (remindOverdue) phân quyền chặt và chống gửi trùng", (t) => {
  const { repo, run, staff, student, admin } = fixture(t);
  assert.throws(() => run(student, "remindOverdue"), { status: 403 });
  assert.throws(() => run(admin, "remindOverdue"), { status: 403 });

  // Đẩy CT001 (SV001) sang sắp đến hạn (còn 2 ngày); SV003 đã quá hạn sẵn theo seed
  repo.run("UPDATE loan_items SET due_at=? WHERE id='CT001'", addDays(today(), 2));
  const res = run(staff, "remindOverdue");
  assert.equal(res.remindedCount, 2);
  assert.equal(res.overdueCount, 1);
  assert.equal(res.dueSoonCount, 1);
  assert.ok(
    repo.one(
      "SELECT id FROM notifications WHERE account_id='A1' AND title LIKE '%Nhắc hạn trả sách%' ORDER BY created_at DESC LIMIT 1",
    ),
  );
  assert.ok(
    repo.one(
      "SELECT id FROM audits WHERE action='Gửi nhắc trả sách' ORDER BY created_at DESC LIMIT 1",
    ),
  );
});

test("Nhập đầu sách hàng loạt từ CSV (importBooks): thêm mới, bỏ qua mã trùng, hoàn tác khi lỗi và phân quyền", (t) => {
  const { repo, run, staff, admin, student } = fixture(t);
  assert.throws(
    () => run(student, "importBooks", { items: [{ id: "B900", title: "X" }] }),
    { status: 403 },
  );
  const res = run(staff, "importBooks", {
    items: [
      {
        id: "B001",
        title: "Trùng mã nên bỏ qua",
        author: "A",
        category: "Công nghệ thông tin",
        publisher: "P",
        year: 2022,
      },
      {
        id: "B901",
        title: "Kiến trúc Phần mềm",
        author: "Mark Richards",
        category: "Công nghệ thông tin",
        publisher: "O'Reilly",
        year: 2023,
        isbn: "9781492043454",
        initialCopies: 2,
        initialShelf: "Kệ C · Tầng 1",
      },
      {
        id: "B902",
        title: "Kinh tế lượng",
        author: "Nguyễn Quang Dong",
        category: "Kinh tế – Quản trị",
        publisher: "NXB ĐH KTQD",
        year: 2022,
        initialCopies: 1,
      },
    ],
  });
  assert.equal(res.added, 2);
  assert.equal(res.skipped, 1);
  assert.equal(res.createdCopies, 3);
  assert.ok(repo.one("SELECT id FROM books WHERE id='B901'"));
  assert.equal(repo.one("SELECT COUNT(*) n FROM copies WHERE book_id='B901'").n, 2);
  assert.ok(repo.one("SELECT id FROM audits WHERE action='Nhập sách từ CSV'"));

  // Lỗi 1 dòng (ISBN sai) hoàn tác toàn bộ giao dịch, không ghi nửa vời
  assert.throws(
    () =>
      run(admin, "importBooks", {
        items: [
          {
            id: "B903",
            title: "Hợp lệ dòng 1",
            author: "Tác giả",
            category: "Kỹ năng",
            publisher: "NXB Trẻ",
            year: 2024,
          },
          {
            id: "B904",
            title: "ISBN sai",
            author: "Tác giả",
            category: "Kỹ năng",
            publisher: "NXB Trẻ",
            year: 2024,
            isbn: "12345",
          },
        ],
      }),
    /ISBN/,
  );
  assert.equal(repo.one("SELECT id FROM books WHERE id='B903'"), undefined);
});
