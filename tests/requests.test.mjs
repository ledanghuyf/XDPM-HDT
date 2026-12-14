import test from "node:test";
import assert from "node:assert/strict";
import { LibraryRepository } from "../src/repository.mjs";
import { LibraryService } from "../src/library-service.mjs";
import { seed } from "../src/seed.mjs";
import { addDays, today } from "../src/domain.mjs";

function fixture(t) {
  const repo = new LibraryRepository(":memory:");
  t.after(() => repo.close());
  seed(repo);
  const service = new LibraryService(repo);
  const account = (username) =>
    service.account(service.login(username, "Demo@2026"));
  const student = account("sinhvien"),
    other = account("minhanh"),
    staff = account("thuthu"),
    admin = account("admin");
  const run = (actor, action, fields = {}) =>
    service.execute(actor, { action, ...fields });
  return { repo, service, student, other, staff, admin, run };
}

test("Yêu cầu không giữ bản sách; chỉ sinh viên gửi và chỉ xem yêu cầu của mình", (t) => {
  const { service, student, other, staff, admin, run } = fixture(t);
  assert.throws(() => run(null, "requestBook", { bookId: "B002" }), {
    status: 401,
  });
  assert.throws(() => run(staff, "requestBook", { bookId: "B002" }), {
    status: 403,
  });
  run(student, "requestBook", { bookId: "B002", studentId: other.student_id });
  const state = service.state(student),
    [q] = state.requests;
  assert.equal(q.student_id, student.student_id);
  assert.equal(q.status, "pending");
  assert.equal(state.books.find((b) => b.id === "B002").available, 3);
  for (const actor of [null, other, admin])
    assert.deepEqual(service.state(actor).requests, []);
  assert.equal(service.state(staff).requests[0].id, q.id);
  assert.throws(() => run(other, "cancelRequest", { requestId: q.id }), {
    status: 404,
  });
  assert.throws(() => run(student, "requestBook", { bookId: "B002" }), {
    status: 409,
  });
  assert.throws(
    () =>
      run(student, "declineRequest", {
        requestId: q.id,
        note: "Không còn sách",
      }),
    { status: 403 },
  );
  run(student, "cancelRequest", { requestId: q.id });
  assert.equal(service.state(student).requests[0].status, "cancelled");
  assert.throws(
    () => run(staff, "fulfillRequest", { requestId: q.id, copyId: "B002-1" }),
    { status: 409 },
  );
  run(student, "requestBook", { bookId: "B002" });
  assert.equal(
    service.state(student).requests.filter((q) => q.status === "pending")
      .length,
    1,
  );
});

test("Giao đúng đầu sách tạo phiếu, cập nhật tồn kho và đóng yêu cầu cùng lúc", (t) => {
  const { repo, service, student, staff, run } = fixture(t);
  run(student, "requestBook", { bookId: "B002" });
  const [q] = service.state(student).requests;
  const input = { requestId: q.id, copyId: "B002-1" };
  assert.throws(() => run(student, "fulfillRequest", input), { status: 403 });
  const initial = service.state(student).loans.length;
  assert.throws(
    () => run(staff, "fulfillRequest", { ...input, copyId: "B009-1" }),
    /không thuộc đầu sách/,
  );
  assert.equal(service.state(student).loans.length, initial);
  assert.equal(service.state(student).requests[0].status, "pending");
  repo.run("UPDATE copies SET status='damaged' WHERE id=?", input.copyId);
  assert.throws(() => run(staff, "fulfillRequest", input), { status: 409 });
  assert.equal(service.state(student).requests[0].status, "pending");
  repo.run("UPDATE copies SET status='available' WHERE id=?", input.copyId);
  repo.run(
    "UPDATE students SET status='blocked' WHERE id=?",
    student.student_id,
  );
  assert.throws(() => run(staff, "fulfillRequest", input), /khóa quyền mượn/);
  repo.run(
    "UPDATE students SET status='active' WHERE id=?",
    student.student_id,
  );
  const result = run(staff, "fulfillRequest", input),
    state = service.state(student);
  assert.equal(state.requests[0].status, "fulfilled");
  assert.equal(state.requests[0].loan_id, result.loanId);
  assert.equal(state.books.find((b) => b.id === "B002").available, 2);
  const item = state.loans.find((i) => i.loan_id === result.loanId);
  assert.equal(item.copy_id, input.copyId);
  assert.equal(item.due_at, addDays(today(), 14));
  assert.throws(() => run(staff, "fulfillRequest", input), { status: 409 });
  run(staff, "return", { itemId: item.id, condition: "available" });
  assert.equal(
    service.state(student).books.find((b) => b.id === "B002").available,
    3,
  );
});

test("Yêu cầu chờ chịu giới hạn, từ chối cần lý do và giải phóng một suất yêu cầu", (t) => {
  const { service, student, staff, run } = fixture(t);
  run(student, "requestBook", { bookId: "B002" });
  run(student, "requestBook", { bookId: "B004" });
  assert.throws(
    () => run(student, "requestBook", { bookId: "B005" }),
    /giới hạn/,
  );
  const q = service.state(student).requests.find((q) => q.book_id === "B002");
  assert.throws(
    () => run(staff, "declineRequest", { requestId: q.id, note: " " }),
    /lý do/,
  );
  run(staff, "declineRequest", {
    requestId: q.id,
    note: "Tài liệu cần kiểm kê.",
  });
  const resolved = service.state(student).requests.find((i) => i.id === q.id);
  assert.equal(resolved.status, "declined");
  assert.equal(resolved.note, "Tài liệu cần kiểm kê.");
  run(student, "requestBook", { bookId: "B005" });
});
