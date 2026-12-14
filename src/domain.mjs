export class DomainError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
export function today() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
export function addDays(day, n) {
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function addMonths(dateStr, months) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const total = y * 12 + (m - 1) + months;
  const targetYear = Math.floor(total / 12);
  const targetMonth = ((total % 12) + 12) % 12;
  const lastDay = new Date(
    Date.UTC(targetYear, targetMonth + 1, 0),
  ).getUTCDate();
  const targetDay = Math.min(d, lastDay);
  return (
    String(targetYear).padStart(4, "0") +
    "-" +
    String(targetMonth + 1).padStart(2, "0") +
    "-" +
    String(targetDay).padStart(2, "0")
  );
}
export function daysBetween(startDay, endDay) {
  return Math.round(
    (Date.parse(endDay + "T12:00:00Z") - Date.parse(startDay + "T12:00:00Z")) /
      86400000,
  );
}
export function required(v, label, max = 250) {
  if (typeof v !== "string" || !v.trim())
    throw new DomainError("Vui lòng nhập " + label + ".");
  if (v.length > max) throw new DomainError(label + " quá dài.");
  return v.trim();
}
export function int(v, min, max, label) {
  if (
    (typeof v !== "number" && typeof v !== "string") ||
    (typeof v === "string" && !v.trim())
  )
    throw new DomainError(label + " phải từ " + min + " đến " + max + ".");
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max)
    throw new DomainError(label + " phải từ " + min + " đến " + max + ".");
  return n;
}
export function vnDate(day) {
  return day.split("-").reverse().join("/");
}
export function vnMoney(amount) {
  return new Intl.NumberFormat("vi-VN").format(Math.max(0, Math.round(amount))) + " đ";
}
export class LoanPolicy {
  dueDate() {
    throw new DomainError("Chưa cài đặt chính sách.", 501);
  }
  validate() {
    throw new DomainError("Chưa cài đặt chính sách.", 501);
  }
  renew() {
    throw new DomainError("Chưa cài đặt chính sách.", 501);
  }
}
export class StudentLoanPolicy extends LoanPolicy {
  static maxRenewals = 1;
  constructor(
    maxBooks = 3,
    loanDays = 14,
    maxRenewals = StudentLoanPolicy.maxRenewals,
    patronLabel = "Sinh viên",
  ) {
    super();
    this.maxBooks = maxBooks;
    this.loanDays = loanDays;
    this.maxRenewals = maxRenewals;
    this.patronLabel = patronLabel;
  }
  renew(student, item, pending, unpaidFine = 0, maxUnpaidFine = 0) {
    if (item.returned_at) throw new DomainError("Cuốn sách đã được trả.", 409);
    if (!student || student.status !== "active")
      throw new DomainError(
        student?.locked_until
          ? this.patronLabel +
              " đang bị khóa quyền mượn đến ngày " +
              vnDate(student.locked_until) +
              "."
          : this.patronLabel + " bị khóa quyền mượn.",
      );
    if (maxUnpaidFine > 0 && unpaidFine >= maxUnpaidFine)
      throw new DomainError(
        "Tổng phí phạt chưa thanh toán (" +
          vnMoney(unpaidFine) +
          ") đạt/vượt ngưỡng " +
          vnMoney(maxUnpaidFine) +
          ". Vui lòng thanh toán tại quầy trước khi mượn mới.",
      );
    if (item.due_at < today())
      throw new DomainError("Sách đã quá hạn, không thể gia hạn.");
    if (pending.some((i) => i.due_at < today()))
      throw new DomainError(this.patronLabel + " còn sách quá hạn.");
    if (item.renewals >= this.maxRenewals)
      throw new DomainError(
        "Mỗi cuốn chỉ được gia hạn " + this.maxRenewals + " lần.",
      );
    return addDays(item.due_at, this.loanDays);
  }
  dueDate(day = today()) {
    return addDays(day, this.loanDays);
  }
  validate(student, pending, quantity, unpaidFine = 0, maxUnpaidFine = 0) {
    if (!student || student.status !== "active")
      throw new DomainError(
        student?.locked_until
          ? this.patronLabel +
              " đang bị khóa quyền mượn đến ngày " +
              vnDate(student.locked_until) +
              "."
          : this.patronLabel + " bị khóa quyền mượn.",
      );
    if (maxUnpaidFine > 0 && unpaidFine >= maxUnpaidFine)
      throw new DomainError(
        "Tổng phí phạt chưa thanh toán (" +
          vnMoney(unpaidFine) +
          ") đạt/vượt ngưỡng " +
          vnMoney(maxUnpaidFine) +
          ". Vui lòng thanh toán tại quầy trước khi mượn mới.",
      );
    if (pending.some((i) => i.due_at < today()))
      throw new DomainError(this.patronLabel + " còn sách quá hạn.");
    if (!Number.isInteger(quantity) || quantity < 1)
      throw new DomainError("Chọn ít nhất một bản sách.");
    if (pending.length + quantity > this.maxBooks)
      throw new DomainError(
        "Vượt giới hạn " + this.maxBooks + " cuốn chưa trả.",
      );
  }
}
export class LecturerLoanPolicy extends StudentLoanPolicy {
  static maxRenewals = 2;
  constructor(
    maxBooks = 6,
    loanDays = 30,
    maxRenewals = LecturerLoanPolicy.maxRenewals,
  ) {
    super(maxBooks, loanDays, maxRenewals, "Giảng viên");
  }
}
export function createLoanPolicy(patronType = "student", cfg = {}) {
  const baseMax = Number(cfg.maxBooks) || 3;
  const baseDays = Number(cfg.loanDays) || 14;
  const baseRenew = Number.isInteger(Number(cfg.maxRenewals))
    ? Number(cfg.maxRenewals)
    : StudentLoanPolicy.maxRenewals;
  if (patronType === "lecturer") {
    return new LecturerLoanPolicy(
      Math.max(baseMax * 2, 6),
      Math.max(baseDays * 2, 30),
      Math.min(5, Math.max(baseRenew + 1, LecturerLoanPolicy.maxRenewals)),
    );
  }
  return new StudentLoanPolicy(baseMax, baseDays, baseRenew);
}
export class FinePolicy {
  overdueDays() {
    throw new DomainError("Chưa cài đặt chính sách phạt.", 501);
  }
  calculateOverdue() {
    throw new DomainError("Chưa cài đặt chính sách phạt.", 501);
  }
  calculateCompensation() {
    throw new DomainError("Chưa cài đặt chính sách phạt.", 501);
  }
  compensationReason() {
    throw new DomainError("Chưa cài đặt chính sách phạt.", 501);
  }
}
export class StudentFinePolicy extends FinePolicy {
  static defaultFinePerDay = 2000;
  constructor(finePerDay = StudentFinePolicy.defaultFinePerDay) {
    super();
    this.finePerDay = Math.max(0, finePerDay);
  }
  overdueDays(dueAt, refDay = today()) {
    if (!dueAt || !refDay) return 0;
    return Math.max(0, daysBetween(dueAt, refDay));
  }
  calculateOverdue(dueAt, refDay = today()) {
    return this.overdueDays(dueAt, refDay) * this.finePerDay;
  }
  calculateCompensation(condition, amount = 0) {
    if (condition !== "damaged" && condition !== "lost") return 0;
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return Math.round(n);
  }
  compensationReason(condition, copyId) {
    if (condition === "lost") return "Bồi thường mất sách · " + copyId;
    if (condition === "damaged") return "Bồi thường sách hỏng · " + copyId;
    return "";
  }
}
export function authorize(account, roles) {
  if (!account) throw new DomainError("Vui lòng đăng nhập.", 401);
  if (!roles.includes(account.role))
    throw new DomainError("Bạn không có quyền thực hiện thao tác này.", 403);
}
