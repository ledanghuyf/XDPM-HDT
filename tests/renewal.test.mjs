import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { LibraryRepository } from "../src/repository.mjs";
import { LibraryService } from "../src/library-service.mjs";
import { seed } from "../src/seed.mjs";
import { addDays, today } from "../src/domain.mjs";

function fixture(t) {
  const repo = new LibraryRepository(":memory:");
  t.after(() => repo.close());
  seed(repo);
  const service = new LibraryService(repo);
  const account = (u) => service.account(service.login(u, "Demo@2026"));
  const run = (actor, action, fields = {}) =>
    service.execute(actor, { action, ...fields });
  const due = (id) =>
    repo.one("SELECT due_at FROM loan_items WHERE id=?", id).due_at;
  return {
    repo,
    service,
    run,
    due,
    student: account("sinhvien"),
    other: account("minhanh"),
    staff: account("thuthu"),
    admin: account("admin"),
  };
}

test("Sinh viên gia hạn sách của mình một lần, hạn mới cộng thêm thời hạn mượn", (t) => {
  const { run, due, student, other, admin } = fixture(t);
  const before = due("CT001");
  assert.throws(() => run(null, "renew", { itemId: "CT001" }), { status: 401 });
  assert.throws(() => run(admin, "renew", { itemId: "CT001" }), { status: 403 });
  assert.throws(() => run(other, "renew", { itemId: "CT001" }), { status: 404 });
  const result = run(student, "renew", { itemId: "CT001" });
  assert.equal(due("CT001"), addDays(before, 14));
  assert.match(result.message, /\d{2}\/\d{2}\/\d{4}/);
  assert.throws(() => run(student, "renew", { itemId: "CT001" }), /1 lần/);
});

test("Không gia hạn sách quá hạn, sách đã trả, hoặc khi sinh viên còn sách quá hạn", (t) => {
  const { repo, run, staff, student } = fixture(t);
  assert.throws(() => run(staff, "renew", { itemId: "CT002" }), /quá hạn/);
  assert.throws(() => run(staff, "renew", { itemId: "CT004" }), /đã được trả/);
  const { loanId } = run(staff, "borrow", {
    studentId: "SV001",
    copyIds: ["B004-1"],
  });
  const fresh = repo.one("SELECT id FROM loan_items WHERE loan_id=?", loanId).id;
  repo.run("UPDATE loan_items SET due_at=? WHERE id='CT001'", addDays(today(), -1));
  assert.throws(() => run(student, "renew", { itemId: fresh }), /còn sách quá hạn/);
});

test("Mã phiếu và mã yêu cầu được đánh số tuần tự", (t) => {
  const { run, staff, other, service } = fixture(t);
  assert.equal(
    run(staff, "borrow", { studentId: "SV002", copyIds: ["B004-1"] }).loanId,
    "PM005",
  );
  run(other, "requestBook", { bookId: "B006" });
  assert.equal(service.state(other).requests[0].id, "YC001");
});

test("Cơ sở dữ liệu bản cũ được bổ sung cột gia hạn mà không mất dữ liệu", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "lib-")),
    file = path.join(dir, "old.sqlite");
  try {
    const old = new LibraryRepository(file);
    seed(old);
    old.db.exec("ALTER TABLE loan_items DROP COLUMN renewals");
    old.close();
    const repo = new LibraryRepository(file);
    assert.equal(repo.one("SELECT renewals FROM loan_items WHERE id='CT001'").renewals, 0);
    repo.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
