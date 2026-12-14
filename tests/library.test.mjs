import test from "node:test";
import assert from "node:assert/strict";
import { LibraryRepository } from "../src/repository.mjs";
import { LibraryService } from "../src/library-service.mjs";
import { seed, sampleBooks } from "../src/seed.mjs";
import {
  StudentLoanPolicy,
  LoanPolicy,
  int,
  addDays,
  today,
} from "../src/domain.mjs";
import { verifyPassword } from "../src/security.mjs";
function fixture() {
  const r = new LibraryRepository(":memory:");
  seed(r);
  const service = new LibraryService(r);
  const login = (u, p = "Demo@2026") => {
    const session = service.login(u, p);
    return { session, account: service.account(session) };
  };
  return { r, service, login };
}
test("Chính sách kế thừa và ranh giới ngày", () => {
  const policy = new StudentLoanPolicy(3, 14);
  assert.ok(policy instanceof LoanPolicy);
  assert.equal(policy.dueDate("2026-10-14"), "2026-10-28");
  assert.equal(addDays("2026-12-25", 14), "2027-01-08");
  assert.match(today(), /^\d{4}-\d{2}-\d{2}$/);
  policy.validate({ status: "active" }, [{ due_at: today() }], 1);
  assert.throws(
    () =>
      policy.validate(
        { status: "active" },
        [{ due_at: addDays(today(), -1) }],
        1,
      ),
    /quá hạn/,
  );
});
test("Đăng nhập và riêng tư dữ liệu sinh viên", () => {
  const f = fixture();
  try {
    assert.throws(() => f.login("sinhvien", "wrong"), /không đúng/);
    const { account } = f.login("sinhvien"),
      d = f.service.state(account);
    assert.equal(d.books.length, sampleBooks.length);
    assert.equal(d.students.length, 1);
    assert.equal(d.students[0].id, "SV001");
    assert.ok(d.loans.every((i) => i.student_id === "SV001"));
    assert.equal(d.accounts.length, 0);
    assert.equal(d.copies.length, 0);
    assert.throws(
      () =>
        f.service.execute(account, {
          action: "settings",
          maxBooks: 5,
          loanDays: 20,
        }),
      (e) => e.status === 403,
    );
    assert.throws(
      () => f.service.execute(null, { action: "borrow" }),
      (e) => e.status === 401,
    );
    const guest = f.service.state(null);
    assert.equal(guest.students.length, 0);
    assert.equal(guest.loans.length, 0);
  } finally {
    f.r.close();
  }
});
test("Mượn nhiều cuốn, trả từng cuốn và bảo vệ trạng thái", () => {
  const f = fixture();
  try {
    const a = f.login("thuthu").account;
    assert.throws(
      () =>
        f.service.execute(a, {
          action: "borrow",
          studentId: "SV004",
          copyIds: ["B002-1"],
        }),
      /khóa/,
    );
    assert.throws(
      () =>
        f.service.execute(a, {
          action: "borrow",
          studentId: "SV003",
          copyIds: ["B002-1"],
        }),
      /quá hạn/,
    );
    assert.throws(
      () =>
        f.service.execute(a, {
          action: "borrow",
          studentId: "SV001",
          copyIds: ["B002-1", "B002-2", "B002-3"],
        }),
      /giới hạn/,
    );
    assert.throws(
      () =>
        f.service.execute(a, {
          action: "borrow",
          studentId: "SV005",
          copyIds: ["B001-1"],
        }),
      /không sẵn/,
    );
    assert.throws(
      () =>
        f.service.execute(a, {
          action: "borrow",
          studentId: "SV005",
          copyIds: ["B009-1", "B009-1"],
        }),
      /trùng/,
    );
    const result = f.service.execute(a, {
      action: "borrow",
      studentId: "SV005",
      copyIds: ["B009-1", "B009-2"],
    });
    const items = f.service
      .state(a)
      .loans.filter((i) => i.loan_id === result.loanId);
    assert.equal(items.length, 2);
    assert.equal(
      f.r.one("SELECT status FROM copies WHERE id='B009-1'").status,
      "borrowed",
    );
    assert.throws(
      () => f.r.run("UPDATE copies SET status='available' WHERE id='B009-1'"),
      /COPY_UNAVAILABLE/,
    );
    assert.throws(
      () =>
        f.service.execute(a, {
          action: "saveCopy",
          id: "B009-1",
          bookId: "B009",
          shelf: "A1",
          status: "available",
          edit: true,
        }),
      /đang mượn/,
    );
    f.service.execute(a, {
      action: "return",
      itemId: items[0].id,
      condition: "available",
    });
    assert.equal(
      f.service
        .state(a)
        .loans.filter((i) => i.loan_id === result.loanId && !i.returned_at)
        .length,
      1,
    );
    assert.throws(
      () =>
        f.service.execute(a, {
          action: "return",
          itemId: items[0].id,
          condition: "available",
        }),
      /đã được trả/,
    );
    f.service.execute(a, {
      action: "return",
      itemId: items[1].id,
      condition: "damaged",
    });
    assert.equal(
      f.r.one("SELECT status FROM copies WHERE id=?", items[1].copy_id).status,
      "damaged",
    );
    assert.throws(
      () =>
        f.service.execute(a, {
          action: "borrow",
          studentId: "SV005",
          copyIds: [items[1].copy_id],
        }),
      /không sẵn/,
    );
  } finally {
    f.r.close();
  }
});
test("Hoàn tác giao dịch khi một cuốn không hợp lệ", () => {
  const f = fixture();
  try {
    const n = f.r.one("SELECT COUNT(*) n FROM loans").n;
    assert.throws(
      () =>
        f.r.transaction(() => {
          f.r.run("INSERT INTO loans VALUES ('FAIL','SV005','A2',?)", today());
          f.r.run(
            "INSERT INTO loan_items(id,loan_id,copy_id,due_at) VALUES ('FAIL-ITEM','FAIL','B001-1',?)",
            addDays(today(), 14),
          );
        }),
      /COPY_UNAVAILABLE/,
    );
    assert.equal(f.r.one("SELECT COUNT(*) n FROM loans").n, n);
    assert.equal(
      f.r.one("SELECT status FROM copies WHERE id='B001-1'").status,
      "borrowed",
    );
  } finally {
    f.r.close();
  }
});
test("Quy định mới giữ nguyên hạn trả cũ", () => {
  const f = fixture();
  try {
    const a = f.login("admin").account,
      old = f.r.one("SELECT due_at FROM loan_items WHERE id='CT001'").due_at;
    f.service.execute(a, { action: "settings", maxBooks: 4, loanDays: 21 });
    assert.equal(f.service.settings().maxBooks, 4);
    assert.equal(
      f.r.one("SELECT due_at FROM loan_items WHERE id='CT001'").due_at,
      old,
    );
    const staff = f.login("thuthu").account,
      result = f.service.execute(staff, {
        action: "borrow",
        studentId: "SV005",
        copyIds: ["B009-1"],
      });
    assert.equal(
      f.r.one("SELECT due_at FROM loan_items WHERE loan_id=?", result.loanId)
        .due_at,
      addDays(today(), 21),
    );
    assert.throws(
      () =>
        f.service.execute(a, { action: "settings", maxBooks: 0, loanDays: 21 }),
      /phải từ/,
    );
  } finally {
    f.r.close();
  }
});
test("Tạo tài khoản, đổi mật khẩu và khóa đăng nhập", () => {
  const f = fixture();
  try {
    const admin = f.login("admin").account;
    f.service.execute(admin, {
      action: "saveAccount",
      username: "teststudent",
      name: "Sinh viên kiểm thử",
      role: "student",
      status: "active",
      studentId: "SV005",
      password: "Test@2026",
    });
    const first = f.login("teststudent", "Test@2026");
    assert.equal(first.account.student_id, "SV005");
    f.service.execute(first.account, {
      action: "password",
      oldPassword: "Test@2026",
      newPassword: "Test@2027",
    });
    assert.throws(() => f.login("teststudent", "Test@2026"), /không đúng/);
    assert.equal(f.login("teststudent", "Test@2027").account.role, "student");
    const record = f.service
      .state(admin)
      .accounts.find((x) => x.username === "teststudent");
    f.service.execute(admin, {
      action: "saveAccount",
      ...record,
      studentId: "SV005",
      status: "blocked",
      edit: true,
    });
    assert.equal(f.service.account(first.session), null);
    assert.throws(() => f.login("teststudent", "Test@2027"), /bị khóa/);
    assert.throws(
      () =>
        f.service.execute(admin, {
          action: "saveAccount",
          ...admin,
          studentId: null,
          status: "blocked",
          edit: true,
        }),
      /Không thể khóa/,
    );
  } finally {
    f.r.close();
  }
});
test("Quản lý dữ liệu và khởi tạo mẫu chỉ một lần", () => {
  const f = fixture();
  try {
    seed(f.r);
    assert.equal(f.r.one("SELECT COUNT(*) n FROM books").n, sampleBooks.length);
    const a = f.login("thuthu").account;
    f.service.execute(a, {
      action: "saveBook",
      id: "TESTBOOK",
      title: "Kiểm thử",
      author: "Tác giả",
      category: "Thử nghiệm",
      publisher: "NXB",
      year: 2026,
      active: true,
      color: "#123456",
      description: "<script>test</script>",
    });
    f.service.execute(a, {
      action: "saveCopy",
      id: "TESTBOOK-1",
      bookId: "TESTBOOK",
      shelf: "Kệ D1",
      status: "available",
    });
    f.service.execute(a, {
      action: "saveStudent",
      id: "TESTSV",
      name: "Sinh viên mới",
      className: "CNTT",
      faculty: "CNTT",
      email: "sv@example.edu.vn",
      status: "active",
    });
    assert.equal(
      f.r.one("SELECT status FROM copies WHERE id='TESTBOOK-1'").status,
      "available",
    );
    assert.throws(
      () =>
        f.service.execute(a, {
          action: "saveBook",
          id: "TESTBOOK",
          title: "Trùng",
          author: "A",
          category: "B",
          publisher: "C",
          year: 2026,
        }),
      /đã tồn tại/,
    );
    assert.ok(f.service.state(a).audits.length >= 3);
    const session = f.login("sinhvien").session;
    f.service.logout(session);
    assert.equal(f.service.account(session), null);
  } finally {
    f.r.close();
  }
});
test("Kiểm tra biên kiểu số, xác thực mật khẩu an toàn và trigger validate_return chặn NULL", () => {
  const f = fixture();
  try {
    for (const bad of [true, false, null, undefined, "", "   ", [1], {}, 1.5, NaN])
      assert.throws(() => int(bad, 0, 10, "Giá trị"), /phải từ/);
    assert.equal(int("5", 0, 10, "Giá trị"), 5);
    assert.equal(int(0, 0, 10, "Giá trị"), 0);

    assert.equal(verifyPassword("Demo@2026", null), false);
    assert.equal(verifyPassword("Demo@2026", { salt: null, password_hash: 123 }), false);
    assert.throws(() => f.login("khong_ton_tai", "Demo@2026"), {
      status: 401,
      message: /Tên đăng nhập hoặc mật khẩu không đúng/,
    });

    // Trigger validate_return phải chặn return_condition IS NULL (tránh bẫy NULL NOT IN của SQLite)
    assert.throws(
      () =>
        f.r.run(
          "UPDATE loan_items SET returned_at=?,received_by='A2',return_condition=NULL WHERE id='CT001'",
          today(),
        ),
      /INVALID_RETURN/,
    );
  } finally {
    f.r.close();
  }
});
test("Lớp cơ sở LoanPolicy trừu tượng, chặn khoảng trắng tên đăng nhập, nhật ký giữ chỗ và tên cán bộ trên phiếu", () => {
  const base = new LoanPolicy();
  assert.throws(() => base.dueDate(), { status: 501 });
  assert.throws(() => base.validate({}, [], 1), { status: 501 });
  assert.throws(() => base.renew({}, {}, []), { status: 501 });

  const f = fixture();
  try {
    const admin = f.login("admin").account;
    const staff = f.login("thuthu").account;

    // Chặn mọi dạng khoảng trắng trong username khi tạo tài khoản
    for (const badUser of ["sv test", " svtest", "svtest ", "sv\ttest"]) {
      assert.throws(
        () =>
          f.service.execute(admin, {
            action: "saveAccount",
            username: badUser,
            name: "Sinh viên kiểm thử",
            role: "student",
            status: "active",
            studentId: "SV005",
            password: "Password@2026",
          }),
        /khoảng trắng/,
      );
    }

    // Nhật ký đổi quy định phải ghi đầy đủ reservationHoldDays
    f.service.execute(admin, {
      action: "settings",
      maxBooks: 4,
      loanDays: 14,
      maxRenewals: 2,
      finePerDay: 2500,
      reservationHoldDays: 5,
    });
    const settingsAudit = f.service
      .state(admin)
      .audits.find((u) => u.action === "Đổi quy định");
    assert.ok(settingsAudit);
    assert.match(settingsAudit.detail, /giữ đặt trước 5 ngày/);

    // Kiểm tra staff_name, received_by_name và handled_by_name trên phiếu mượn & phiếu phạt
    f.service.execute(staff, {
      action: "return",
      itemId: "CT002",
      condition: "available",
    });
    const loans = f.service.state(staff).loans;
    const returned = loans.find((i) => i.id === "CT002");
    assert.equal(returned.staff_name, staff.name);
    assert.equal(returned.received_by_name, staff.name);
    const fine = f.service.state(staff).fines[0];
    assert.ok(fine);
    f.service.execute(staff, {
      action: "payFine",
      fineId: fine.id,
      note: "Đã thu",
    });
    const paidFine = f.service.state(staff).fines.find((x) => x.id === fine.id);
    assert.equal(paidFine.handled_by_name, staff.name);
  } finally {
    f.r.close();
  }
});
