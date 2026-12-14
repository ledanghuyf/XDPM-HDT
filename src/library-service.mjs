import { randomUUID, randomBytes } from "node:crypto";
import {
  DomainError,
  StudentLoanPolicy,
  LecturerLoanPolicy,
  createLoanPolicy,
  StudentFinePolicy,
  today,
  addDays,
  addMonths,
  daysBetween,
  vnDate,
  vnMoney,
  required,
  int,
  authorize,
} from "./domain.mjs";
import { hashPassword, newPassword, verifyPassword } from "./security.mjs";
const LOANS =
  "SELECT i.*,l.student_id,l.staff_id,l.borrowed_at,st.name AS staff_name,rb.name AS received_by_name,s.name AS student_name,s.class_name,s.faculty,s.patron_type,c.book_id,c.shelf,b.title,b.author,b.category,b.color FROM loan_items i JOIN loans l ON l.id=i.loan_id JOIN students s ON s.id=l.student_id JOIN copies c ON c.id=i.copy_id JOIN books b ON b.id=c.book_id LEFT JOIN accounts st ON st.id=l.staff_id LEFT JOIN accounts rb ON rb.id=i.received_by";
const REQUESTS =
  "SELECT q.*,b.title,b.author,b.category,b.color,s.name AS student_name,s.class_name FROM borrow_requests q JOIN books b ON b.id=q.book_id JOIN students s ON s.id=q.student_id";
const RESERVATIONS =
  "SELECT res.*,b.title,b.author,b.category,b.color,s.name AS student_name,s.class_name FROM reservations res JOIN books b ON b.id=res.book_id JOIN students s ON s.id=res.student_id";
const FINES =
  "SELECT f.*,s.name AS student_name,s.class_name,i.copy_id,i.loan_id,b.title AS book_title,hb.name AS handled_by_name FROM fines f JOIN students s ON s.id=f.student_id LEFT JOIN loan_items i ON i.id=f.loan_item_id LEFT JOIN copies c ON c.id=i.copy_id LEFT JOIN books b ON b.id=c.book_id LEFT JOIN accounts hb ON hb.id=f.handled_by";

export const DEFAULT_SITE = {
  siteName: "Thư viện Đại học",
  siteSubtitle: "Cổng dịch vụ mượn trả",
  heroEyebrow: "",
  heroTitle: "Tra cứu tài liệu",
  heroDesc:
    "Tìm theo tên sách, tác giả, ISBN hoặc mã sách. Sinh viên đăng nhập để gửi yêu cầu mượn, đặt trước khi hết bản và gia hạn.",
  serviceHours: "Quầy Lưu hành · Thứ 2–6 (07:00–17:00)",
  announcement: "",
  footerLeft: "Hệ thống tra cứu và dịch vụ mượn – trả sách trực tuyến",
  footerRight:
    "Quầy Lưu hành · Xuất trình Thẻ bạn đọc điện tử hoặc MSSV khi giao nhận tài liệu",
  brandColor: "#1d4f91",
  accentColor: "#c88e2b",
};
const SITE_LIMITS = {
  siteName: [2, 80, "Tên thư viện"],
  siteSubtitle: [0, 100, "Dòng mô tả ngắn"],
  heroEyebrow: [0, 100, "Nhãn đầu trang"],
  heroTitle: [2, 160, "Tiêu đề chính"],
  heroDesc: [0, 420, "Đoạn giới thiệu"],
  serviceHours: [0, 140, "Giờ phục vụ"],
  announcement: [0, 320, "Thông báo toàn trang"],
  footerLeft: [0, 180, "Chân trang trái"],
  footerRight: [0, 180, "Chân trang phải"],
};

export class LibraryService {
  #r;
  constructor(repository) {
    this.#r = repository;
  }
  account(session) {
    if (!session) return null;
    return (
      this.#r.one(
        "SELECT a.id,a.username,a.name,a.role,a.status,a.student_id FROM accounts a JOIN sessions s ON s.account_id=a.id WHERE s.id=? AND s.expires_at>? AND a.status='active'",
        session,
        Date.now(),
      ) || null
    );
  }
  login(username, password) {
    const r = this.#r,
      u = required(username, "tên đăng nhập", 80),
      pw = this.#password(password, "mật khẩu"),
      a = r.one("SELECT * FROM accounts WHERE username=?", u);
    if (!a) {
      hashPassword(pw, "0000000000000000000000000000000000000000");
      throw new DomainError("Tên đăng nhập hoặc mật khẩu không đúng.", 401);
    }
    if (!verifyPassword(pw, a))
      throw new DomainError("Tên đăng nhập hoặc mật khẩu không đúng.", 401);
    if (a.status !== "active")
      throw new DomainError("Tài khoản đang bị khóa.", 403);
    const session = randomBytes(32).toString("hex");
    r.run("DELETE FROM sessions WHERE expires_at<?", Date.now());
    r.run(
      "INSERT INTO sessions VALUES (?,?,?)",
      session,
      a.id,
      Date.now() + 8 * 3600000,
    );
    return session;
  }
  logout(session) {
    if (session) this.#r.run("DELETE FROM sessions WHERE id=?", session);
  }
  settings() {
    const raw = Object.fromEntries(
      this.#r
        .all(
          "SELECT * FROM settings WHERE key IN ('maxBooks','loanDays','finePerDay','maxRenewals','reservationHoldDays','overdueLockDays','lockMonths','requestHoldDays','maxUnpaidFine')",
        )
        .map((x) => [x.key, Number(x.value)]),
    );
    return {
      maxBooks: raw.maxBooks ?? 3,
      loanDays: raw.loanDays ?? 14,
      maxRenewals: raw.maxRenewals ?? StudentLoanPolicy.maxRenewals,
      finePerDay: raw.finePerDay ?? StudentFinePolicy.defaultFinePerDay,
      reservationHoldDays: raw.reservationHoldDays ?? 3,
      overdueLockDays: raw.overdueLockDays ?? 10,
      lockMonths: raw.lockMonths ?? 6,
      requestHoldDays: raw.requestHoldDays ?? 3,
      maxUnpaidFine: raw.maxUnpaidFine ?? 50000,
    };
  }
  site() {
    const rows = this.#r.all(
      "SELECT key,value FROM settings WHERE substr(key,1,5)='site_'",
    );
    const out = { ...DEFAULT_SITE };
    for (const row of rows) {
      const k = row.key.slice(5);
      if (Object.hasOwn(DEFAULT_SITE, k) && typeof row.value === "string")
        out[k] = row.value;
    }
    return out;
  }
  state(account) {
    const r = this.#r,
      nowDay = today(),
      cfg = this.settings(),
      needResExpire = !!r.one(
        "SELECT 1 FROM reservations WHERE status='ready' AND expires_at<? LIMIT 1",
        nowDay,
      ),
      needReqExpire = !!r.one(
        "SELECT 1 FROM borrow_requests WHERE status='pending' AND substr(created_at,1,10)<=? LIMIT 1",
        addDays(nowDay, -cfg.requestHoldDays),
      ),
      needLockSync =
        (cfg.overdueLockDays > 0 &&
          !!r.one(
            "SELECT 1 FROM loan_items i JOIN loans l ON l.id=i.loan_id JOIN students s ON s.id=l.student_id WHERE i.returned_at IS NULL AND i.due_at<=? AND (s.status<>'blocked' OR s.locked_until IS NULL) LIMIT 1",
            addDays(nowDay, -cfg.overdueLockDays),
          )) ||
        !!r.one(
          "SELECT 1 FROM students s WHERE s.status='blocked' AND s.locked_until IS NOT NULL AND s.locked_until<=? AND NOT EXISTS (SELECT 1 FROM loan_items i JOIN loans l ON l.id=i.loan_id WHERE l.student_id=s.id AND i.returned_at IS NULL AND i.due_at<?) LIMIT 1",
          nowDay,
          nowDay,
        );
    if (needResExpire || needReqExpire || needLockSync) {
      r.transaction(() => {
        if (needResExpire)
          for (const bookId of this.#expireReady())
            this.#promoteReservation(bookId);
        if (needReqExpire) this.#expirePendingRequests();
        if (needLockSync) this.#syncStudentLocks();
      });
    }
    const books = r.all(
      "SELECT b.*,COUNT(c.id) total,(SELECT GROUP_CONCAT(shelf,char(10)) FROM (SELECT DISTINCT shelf FROM copies WHERE book_id=b.id ORDER BY shelf)) shelves,CASE WHEN b.active=1 THEN (SELECT GROUP_CONCAT(shelf,char(10)) FROM (SELECT DISTINCT shelf FROM copies WHERE book_id=b.id AND status='available' ORDER BY shelf)) ELSE NULL END available_shelves,SUM(CASE WHEN c.status='available' AND b.active=1 THEN 1 ELSE 0 END) available,(SELECT ROUND(AVG(rating),1) FROM reviews WHERE book_id=b.id) avg_rating,(SELECT COUNT(*) FROM reviews WHERE book_id=b.id) review_count,(SELECT COUNT(*) FROM reservations WHERE book_id=b.id AND status IN ('waiting','ready')) waiting_count,(SELECT COUNT(*) FROM reservations WHERE book_id=b.id AND status='ready') ready_count,(SELECT COUNT(*) FROM reservations WHERE book_id=b.id AND status='waiting') waiting_only_count,(SELECT MIN(i.due_at) FROM loan_items i JOIN copies c2 ON c2.id=i.copy_id WHERE c2.book_id=b.id AND i.returned_at IS NULL) earliest_due_at,((SELECT COUNT(*) FROM borrow_requests WHERE book_id=b.id AND status='pending')+(SELECT COUNT(*) FROM reservations WHERE book_id=b.id AND status IN ('waiting','ready'))) open_queue_count FROM books b LEFT JOIN copies c ON c.book_id=b.id GROUP BY b.id ORDER BY b.id",
    );
    for (const b of books)
      b.free_available = Math.max(0, b.available - b.ready_count);
    const canSeeHidden =
      account?.role === "librarian" || account?.role === "admin";
    const reviews = r.all(
      canSeeHidden
        ? "SELECT rv.id,rv.book_id,rv.account_id,rv.rating,rv.comment,rv.created_at,rv.updated_at,a.name AS author_name,a.role AS author_role FROM reviews rv JOIN accounts a ON a.id=rv.account_id ORDER BY rv.updated_at DESC"
        : "SELECT rv.id,rv.book_id,rv.account_id,rv.rating,rv.comment,rv.created_at,rv.updated_at,a.name AS author_name,a.role AS author_role FROM reviews rv JOIN accounts a ON a.id=rv.account_id JOIN books b ON b.id=rv.book_id WHERE b.active=1 ORDER BY rv.updated_at DESC",
    );
    const data = {
      account,
      books: books.filter((b) => canSeeHidden || b.active),
      students: [],
      copies: [],
      loans: [],
      accounts: [],
      audits: [],
      requests: [],
      reservations: [],
      fines: [],
      reviews,
      favorites: [],
      notifications: [],
      settings: this.settings(),
      site: this.site(),
      today: today(),
    };
    if (!account) return data;
    if (account.role === "student")
      data.favorites = r
        .all(
          "SELECT book_id FROM favorites WHERE account_id=? ORDER BY created_at DESC",
          account.id,
        )
        .map((x) => x.book_id);
    data.notifications = r.all(
      "SELECT * FROM notifications WHERE account_id=? ORDER BY created_at DESC LIMIT 30",
      account.id,
    );
    const attachPositions = (list) => {
      const waitingByBook = new Map();
      for (const row of r.all(
        "SELECT id,book_id FROM reservations WHERE status='waiting' ORDER BY created_at ASC",
      )) {
        const arr = waitingByBook.get(row.book_id) || [];
        arr.push(row.id);
        waitingByBook.set(row.book_id, arr);
      }
      return list.map((item) => ({
        ...item,
        position:
          item.status === "waiting"
            ? (waitingByBook.get(item.book_id)?.indexOf(item.id) ?? -1) + 1
            : 0,
      }));
    };
    if (account.role === "student") {
      data.requests = r.all(
        REQUESTS + " WHERE q.student_id=? ORDER BY q.created_at DESC",
        account.student_id,
      );
      data.reservations = attachPositions(
        r.all(
          RESERVATIONS + " WHERE res.student_id=? ORDER BY res.created_at DESC",
          account.student_id,
        ),
      );
      data.fines = r.all(
        FINES + " WHERE f.student_id=? ORDER BY f.created_at DESC",
        account.student_id,
      );
      data.students = r.all(
        "SELECT * FROM students WHERE id=?",
        account.student_id,
      );
      data.loans = r.all(
        LOANS + " WHERE l.student_id=? ORDER BY l.borrowed_at DESC,i.id",
        account.student_id,
      );
    }
    if (account.role === "librarian") {
      data.requests = r.all(REQUESTS + " ORDER BY q.created_at DESC");
      data.reservations = attachPositions(
        r.all(
          RESERVATIONS +
          " ORDER BY CASE res.status WHEN 'ready' THEN 0 WHEN 'waiting' THEN 1 ELSE 2 END, res.created_at ASC",
        ),
      );
      data.fines = r.all(
        FINES +
        " ORDER BY CASE f.status WHEN 'unpaid' THEN 0 ELSE 1 END, f.created_at DESC",
      );
      data.students = r.all("SELECT * FROM students ORDER BY id");
      data.copies = r.all("SELECT * FROM copies ORDER BY id");
      data.loans = r.all(LOANS + " ORDER BY l.borrowed_at DESC,i.id");
    }
    if (account.role === "admin") {
      data.students = r.all("SELECT * FROM students ORDER BY id");
      data.copies = r.all("SELECT * FROM copies ORDER BY id");
      data.loans = r.all(LOANS + " ORDER BY l.borrowed_at DESC,i.id");
      data.fines = r.all(
        FINES +
        " ORDER BY CASE f.status WHEN 'unpaid' THEN 0 ELSE 1 END, f.created_at DESC",
      );
      data.accounts = r.all(
        "SELECT id,username,name,role,status,student_id,created_at FROM accounts ORDER BY role,id",
      );
    }
    if (account.role !== "student")
      data.audits = r.all(
        "SELECT u.*,a.name account_name FROM audits u LEFT JOIN accounts a ON a.id=u.account_id ORDER BY u.created_at DESC LIMIT 200",
      );
    return data;
  }
  audit(a, action, detail) {
    this.#r.run(
      "INSERT INTO audits VALUES (?,?,?,?,?)",
      randomUUID(),
      a.id,
      action,
      detail,
      new Date().toISOString(),
    );
  }
  #notify(accountId, type, title, message, linkView = null) {
    if (!accountId) return;
    this.#r.run(
      "INSERT INTO notifications(id,account_id,type,title,message,link_view,is_read,created_at) VALUES (?,?,?,?,?,?,0,?)",
      "TB-" + randomUUID().slice(0, 8),
      accountId,
      type,
      title,
      message,
      linkView,
      new Date().toISOString(),
    );
  }
  #notifyStudent(studentId, type, title, message, linkView = null) {
    const acc = this.#r.one(
      "SELECT id FROM accounts WHERE student_id=? AND status='active'",
      studentId,
    );
    if (acc) this.#notify(acc.id, type, title, message, linkView);
  }
  #password(value, label) {
    if (typeof value !== "string" || !value.trim() || value.length > 200)
      throw new DomainError("Vui lòng nhập " + label + " hợp lệ.");
    return value;
  }
  #openRequest(id, owner = null) {
    const q = this.#r.one("SELECT * FROM borrow_requests WHERE id=?", id);
    if (!q || (owner !== null && q.student_id !== owner))
      throw new DomainError("Không tìm thấy yêu cầu mượn.", 404);
    if (q.status !== "pending")
      throw new DomainError("Yêu cầu này đã được xử lý.", 409);
    return q;
  }
  #openReservation(id, owner = null) {
    const res = this.#r.one("SELECT * FROM reservations WHERE id=?", id);
    if (!res || (owner !== null && res.student_id !== owner))
      throw new DomainError("Không tìm thấy đặt trước.", 404);
    if (!["waiting", "ready"].includes(res.status))
      throw new DomainError("Đặt trước này đã kết thúc.", 409);
    return res;
  }
  // Mã dễ đọc theo thứ tự (PM005, YC001, DT001, PP001); gọi trong giao dịch nên không trùng.
  #nextId(table, prefix) {
    let n = this.#r.one("SELECT COUNT(*) n FROM " + table).n + 1;
    while (
      this.#r.one(
        "SELECT 1 FROM " + table + " WHERE id=?",
        prefix + String(n).padStart(3, "0"),
      )
    )
      n++;
    return prefix + String(n).padStart(3, "0");
  }
  #unpaidFineTotal(studentId) {
    return (
      this.#r.one(
        "SELECT COALESCE(SUM(amount),0) total FROM fines WHERE student_id=? AND status='unpaid'",
        studentId,
      )?.total || 0
    );
  }
  #syncStudentLocks(studentId = null) {
    const r = this.#r,
      nowDay = today(),
      cfg = this.settings(),
      systemActor = { id: "SYSTEM" };
    if (cfg.overdueLockDays > 0) {
      const cutoffDue = addDays(nowDay, -cfg.overdueLockDays);
      const toLock = studentId
        ? r.all(
            "SELECT s.id,s.name,s.status,s.locked_until,MIN(i.due_at) earliest_due_at FROM students s JOIN loans l ON l.student_id=s.id JOIN loan_items i ON i.loan_id=l.id WHERE s.id=? AND i.returned_at IS NULL AND i.due_at<=? AND (s.status<>'blocked' OR s.locked_until IS NULL) GROUP BY s.id",
            studentId,
            cutoffDue,
          )
        : r.all(
            "SELECT s.id,s.name,s.status,s.locked_until,MIN(i.due_at) earliest_due_at FROM students s JOIN loans l ON l.student_id=s.id JOIN loan_items i ON i.loan_id=l.id WHERE i.returned_at IS NULL AND i.due_at<=? AND (s.status<>'blocked' OR s.locked_until IS NULL) GROUP BY s.id",
            cutoffDue,
          );
      for (const row of toLock) {
        const lateDays = Math.max(0, daysBetween(row.earliest_due_at, nowDay));
        if (lateDays < cfg.overdueLockDays) continue;
        const targetLock = addMonths(nowDay, cfg.lockMonths);
        const lockedUntil =
          row.locked_until && row.locked_until > targetLock
            ? row.locked_until
            : targetLock;
        r.run(
          "UPDATE students SET status='blocked',locked_until=? WHERE id=?",
          lockedUntil,
          row.id,
        );
        this.audit(
          systemActor,
          "Khóa quyền mượn tự động",
          row.id +
            " · " +
            row.name +
            " · quá hạn " +
            lateDays +
            " ngày (khóa đến " +
            vnDate(lockedUntil) +
            ")",
        );
        this.#notifyStudent(
          row.id,
          "danger",
          "Tạm khóa quyền mượn sách",
          "Bạn có sách quá hạn từ " +
            cfg.overdueLockDays +
            " ngày trở lên (hiện quá hạn " +
            lateDays +
            " ngày). Quyền mượn sách bị tạm khóa đến ngày " +
            vnDate(lockedUntil) +
            ".",
          "mybooks",
        );
      }
    }
    const toUnlock = studentId
      ? r.all(
          "SELECT s.id,s.name,s.locked_until FROM students s WHERE s.id=? AND s.status='blocked' AND s.locked_until IS NOT NULL AND s.locked_until<=? AND NOT EXISTS (SELECT 1 FROM loan_items i JOIN loans l ON l.id=i.loan_id WHERE l.student_id=s.id AND i.returned_at IS NULL AND i.due_at<?)",
          studentId,
          nowDay,
          nowDay,
        )
      : r.all(
          "SELECT s.id,s.name,s.locked_until FROM students s WHERE s.status='blocked' AND s.locked_until IS NOT NULL AND s.locked_until<=? AND NOT EXISTS (SELECT 1 FROM loan_items i JOIN loans l ON l.id=i.loan_id WHERE l.student_id=s.id AND i.returned_at IS NULL AND i.due_at<?)",
          nowDay,
          nowDay,
        );
    for (const row of toUnlock) {
      r.run(
        "UPDATE students SET status='active',locked_until=NULL WHERE id=?",
        row.id,
      );
      this.audit(
        systemActor,
        "Tự mở khóa quyền mượn",
        row.id +
          " · " +
          row.name +
          " · hết hạn khóa " +
          vnDate(row.locked_until),
      );
      this.#notifyStudent(
        row.id,
        "success",
        "Đã mở lại quyền mượn sách",
        "Thời hạn khóa quyền mượn đến ngày " +
          vnDate(row.locked_until) +
          " đã kết thúc. Bạn có thể tiếp tục mượn và đặt trước sách.",
        "overview",
      );
    }
  }
  #expirePendingRequests(bookId = null) {
    const r = this.#r,
      cfg = this.settings(),
      cutoff = addDays(today(), -cfg.requestHoldDays),
      nowIso = new Date().toISOString(),
      note =
        "Tự động hủy do quá " +
        cfg.requestHoldDays +
        " ngày chưa đến quầy nhận sách.",
      systemActor = { id: "SYSTEM" };
    const expired = bookId
      ? r.all(
          "SELECT q.id,q.student_id,q.book_id,b.title FROM borrow_requests q JOIN books b ON b.id=q.book_id WHERE q.book_id=? AND q.status='pending' AND substr(q.created_at,1,10)<=?",
          bookId,
          cutoff,
        )
      : r.all(
          "SELECT q.id,q.student_id,q.book_id,b.title FROM borrow_requests q JOIN books b ON b.id=q.book_id WHERE q.status='pending' AND substr(q.created_at,1,10)<=?",
          cutoff,
        );
    for (const q of expired) {
      r.run(
        "UPDATE borrow_requests SET status='cancelled',resolved_at=?,note=? WHERE id=?",
        nowIso,
        note,
        q.id,
      );
      this.audit(
        systemActor,
        "Hủy yêu cầu quá hạn",
        q.id + " · " + q.student_id + " · " + q.book_id,
      );
      this.#notifyStudent(
        q.student_id,
        "warning",
        "Yêu cầu mượn " + q.id + " đã tự hủy",
        "Yêu cầu mượn cuốn \"" +
          q.title +
          "\" đã tự động hủy do quá " +
          cfg.requestHoldDays +
          " ngày chưa đến quầy nhận sách.",
        "requests",
      );
    }
    return expired.length;
  }
  #eligible(studentId, quantity) {
    const r = this.#r;
    this.#syncStudentLocks(studentId);
    const s = r.one("SELECT * FROM students WHERE id=?", studentId);
    if (!s) throw new DomainError("Không tìm thấy sinh viên.");
    const cfg = this.settings(),
      policy = createLoanPolicy(s.patron_type, cfg);
    const pending = r.all(
      "SELECT i.* FROM loan_items i JOIN loans l ON l.id=i.loan_id WHERE l.student_id=? AND i.returned_at IS NULL",
      studentId,
    );
    const unpaidFine = this.#unpaidFineTotal(studentId);
    policy.validate(s, pending, quantity, unpaidFine, cfg.maxUnpaidFine);
    return policy;
  }
  #hasValue(value) {
    return typeof value === "string" ? value.trim() !== "" : value != null;
  }
  #expireReady(bookId = null) {
    const r = this.#r,
      nowDay = today(),
      nowIso = new Date().toISOString();
    const expired = bookId
      ? r.all(
          "SELECT id,book_id FROM reservations WHERE book_id=? AND status='ready' AND expires_at<?",
          bookId,
          nowDay,
        )
      : r.all(
          "SELECT id,book_id FROM reservations WHERE status='ready' AND expires_at<?",
          nowDay,
        );
    for (const row of expired)
      r.run(
        "UPDATE reservations SET status='expired',resolved_at=? WHERE id=?",
        nowIso,
        row.id,
      );
    return [...new Set(expired.map((x) => x.book_id))];
  }
  #promoteReservation(bookId) {
    const r = this.#r,
      nowDay = today(),
      cfg = this.settings();
    // Hết hạn các đặt trước quá ngày giữ sách
    this.#expireReady(bookId);
    const book = r.one("SELECT id,title,active FROM books WHERE id=?", bookId);
    if (!book || !book.active) return null;
    const avail = r.one(
      "SELECT COUNT(*) n FROM copies WHERE book_id=? AND status='available'",
      bookId,
    ).n;
    let readyCount = r.one(
      "SELECT COUNT(*) n FROM reservations WHERE book_id=? AND status='ready'",
      bookId,
    ).n;
    let firstPromoted = null;
    while (avail > readyCount) {
      const next = r.one(
        "SELECT * FROM reservations WHERE book_id=? AND status='waiting' ORDER BY created_at ASC LIMIT 1",
        bookId,
      );
      if (!next) break;
      const expiresAt = addDays(nowDay, cfg.reservationHoldDays);
      r.run(
        "UPDATE reservations SET status='ready',ready_at=?,expires_at=? WHERE id=?",
        new Date().toISOString(),
        expiresAt,
        next.id,
      );
      this.#notifyStudent(
        next.student_id,
        "success",
        "Sách đặt trước đã sẵn sàng",
        "Cuốn \"" +
          book.title +
          "\" đã có bản sẵn tại quầy. Vui lòng đến nhận trước ngày " +
          vnDate(expiresAt) +
          ".",
        "reservations",
      );
      if (!firstPromoted)
        firstPromoted = {
          ...next,
          status: "ready",
          expires_at: expiresAt,
          title: book.title,
        };
      readyCount++;
    }
    return firstPromoted;
  }
  #copyHoldStats(bookId) {
    const avail = this.#r.one(
      "SELECT COUNT(*) n FROM copies WHERE book_id=? AND status='available'",
      bookId,
    ).n;
    const ready = this.#r.one(
      "SELECT COUNT(*) n FROM reservations WHERE book_id=? AND status='ready'",
      bookId,
    ).n;
    return { avail, ready, free: Math.max(0, avail - ready) };
  }
  #isBorrowingBook(studentId, bookId) {
    return !!this.#r.one(
      "SELECT i.id FROM loan_items i JOIN loans l ON l.id=i.loan_id JOIN copies c ON c.id=i.copy_id WHERE l.student_id=? AND c.book_id=? AND i.returned_at IS NULL LIMIT 1",
      studentId,
      bookId,
    );
  }
  #lend(a, studentId, ids, requestedBook, forReadyReservation = false) {
    const r = this.#r,
      policy = this.#eligible(studentId, ids.length),
      borrowedAt = today(),
      dueAt = policy.dueDate(borrowedAt),
      id = this.#nextId("loans", "PM");
    const countsByBook = new Map();
    for (const cid of ids) {
      const c = r.one(
        "SELECT c.*,b.active FROM copies c JOIN books b ON b.id=c.book_id WHERE c.id=?",
        cid,
      );
      if (!c || c.status !== "available" || !c.active)
        throw new DomainError("Bản sách " + cid + " không sẵn có.", 409);
      if (requestedBook && c.book_id !== requestedBook)
        throw new DomainError("Bản sách không thuộc đầu sách được yêu cầu.");
      countsByBook.set(c.book_id, (countsByBook.get(c.book_id) || 0) + 1);
    }
    const ownReadyList = [];
    if (!forReadyReservation) {
      for (const [bookId, needed] of countsByBook) {
        if (this.#expireReady(bookId).length) this.#promoteReservation(bookId);
        const ownReady = r.one(
          "SELECT * FROM reservations WHERE student_id=? AND book_id=? AND status='ready'",
          studentId,
          bookId,
        );
        const { avail, ready } = this.#copyHoldStats(bookId);
        const reservedForOthers = ownReady ? Math.max(0, ready - 1) : ready;
        if (avail - needed < reservedForOthers)
          throw new DomainError(
            "Bản sách này đang được giữ cho bạn đọc đặt trước đến nhận.",
            409,
          );
        if (ownReady) ownReadyList.push(ownReady);
      }
    }
    r.run(
      "INSERT INTO loans VALUES (?,?,?,?)",
      id,
      studentId,
      a.id,
      borrowedAt,
    );
    for (const cid of ids)
      r.run(
        "INSERT INTO loan_items(id,loan_id,copy_id,due_at) VALUES (?,?,?,?)",
        randomUUID(),
        id,
        cid,
        dueAt,
      );
    const nowIso = new Date().toISOString();
    for (let idx = 0; idx < ownReadyList.length; idx++) {
      const res = ownReadyList[idx];
      r.run(
        "UPDATE reservations SET status='fulfilled',resolved_at=?,resolved_by=?,loan_id=? WHERE id=?",
        nowIso,
        a.id,
        idx === 0 ? id : null,
        res.id,
      );
      this.audit(a, "Giao sách đặt trước", res.id + " → " + id);
    }
    this.audit(a, "Mượn sách", studentId + " · " + ids.join(", "));
    this.#notifyStudent(
      studentId,
      "info",
      "Đã lập phiếu mượn " + id,
      "Bạn đã mượn " +
      ids.length +
      " cuốn (" +
      ids.join(", ") +
      "). Hạn trả: " +
      vnDate(dueAt) +
      ".",
      "mybooks",
    );
    return {
      message: "Đã lập phiếu " + id + ". Hạn trả " + vnDate(dueAt) + ".",
      loanId: id,
    };
  }
  execute(a, b) {
    const r = this.#r;
    switch (b.action) {
      case "requestBook": {
        authorize(a, ["student"]);
        const bookId = required(b.bookId, "mã đầu sách", 40),
          studentId = a.student_id;
        r.transaction(() => {
          this.#syncStudentLocks(studentId);
          this.#expirePendingRequests();
        });
        r.transaction(() => {
          this.#expirePendingRequests();
          if (this.#expireReady(bookId).length) this.#promoteReservation(bookId);
          const book = r.one(
            "SELECT id FROM books WHERE id=? AND active=1",
            bookId,
          );
          if (!book)
            throw new DomainError("Sách hiện không còn bản sẵn có.", 409);
          if (this.#isBorrowingBook(studentId, bookId))
            throw new DomainError("Bạn đang mượn đầu sách này.", 409);
          const { avail, ready } = this.#copyHoldStats(bookId);
          if (avail === 0)
            throw new DomainError("Sách hiện không còn bản sẵn có.", 409);
          if (avail <= ready)
            throw new DomainError(
              "Các bản sẵn có hiện đang được giữ cho bạn đọc đặt trước. Bạn có thể tham gia hàng đợi đặt trước.",
              409,
            );
          if (
            r.one(
              "SELECT id FROM borrow_requests WHERE student_id=? AND book_id=? AND status='pending'",
              studentId,
              bookId,
            )
          )
            throw new DomainError("Bạn đã gửi yêu cầu cho sách này.", 409);
          const count = r.one(
            "SELECT COUNT(*) n FROM borrow_requests WHERE student_id=? AND status='pending'",
            studentId,
          ).n;
          this.#eligible(studentId, count + 1);
          r.run(
            "INSERT INTO borrow_requests(id,student_id,book_id,status,created_at) VALUES (?,?,?,'pending',?)",
            this.#nextId("borrow_requests", "YC"),
            studentId,
            bookId,
            new Date().toISOString(),
          );
          this.audit(a, "Gửi yêu cầu mượn", studentId + " · " + bookId);
        });
        return {
          message:
            "Đã gửi yêu cầu. Bạn có thể theo dõi trong mục Yêu cầu mượn.",
        };
      }
      case "requestBooks": {
        authorize(a, ["student"]);
        const rawBookIds = b.bookIds;
        if (
          !Array.isArray(rawBookIds) ||
          !rawBookIds.length ||
          rawBookIds.length > 20 ||
          rawBookIds.some(
            (x) => typeof x !== "string" || !x.trim() || x.length > 40,
          )
        )
          throw new DomainError("Danh sách sách yêu cầu không hợp lệ.");
        const bookIds = rawBookIds.map((x) => x.trim());
        if (new Set(bookIds).size !== bookIds.length)
          throw new DomainError("Danh sách sách yêu cầu không hợp lệ.");
        const studentId = a.student_id;
        r.transaction(() => {
          this.#syncStudentLocks(studentId);
          this.#expirePendingRequests();
        });
        r.transaction(() => {
          this.#expirePendingRequests();
          const pendingCount = r.one(
            "SELECT COUNT(*) n FROM borrow_requests WHERE student_id=? AND status='pending'",
            studentId,
          ).n;
          this.#eligible(studentId, pendingCount + bookIds.length);
          const now = new Date().toISOString();
          for (const bookId of bookIds) {
            if (this.#expireReady(bookId).length)
              this.#promoteReservation(bookId);
            const book = r.one(
              "SELECT id,title FROM books WHERE id=? AND active=1",
              bookId,
            );
            if (!book)
              throw new DomainError(
                "Đầu sách " + bookId + " hiện không còn bản sẵn có.",
                409,
              );
            if (this.#isBorrowingBook(studentId, bookId))
              throw new DomainError("Bạn đang mượn đầu sách này.", 409);
            const { avail, ready } = this.#copyHoldStats(bookId);
            if (avail === 0)
              throw new DomainError(
                "Đầu sách " + bookId + " hiện không còn bản sẵn có.",
                409,
              );
            if (avail <= ready)
              throw new DomainError(
                "Đầu sách \"" +
                  book.title +
                  "\" hiện đang được giữ cho bạn đọc đặt trước.",
                409,
              );
            if (
              r.one(
                "SELECT id FROM borrow_requests WHERE student_id=? AND book_id=? AND status='pending'",
                studentId,
                bookId,
              )
            )
              throw new DomainError(
                "Bạn đã có yêu cầu đang chờ cho \"" + book.title + "\".",
                409,
              );
            r.run(
              "INSERT INTO borrow_requests(id,student_id,book_id,status,created_at) VALUES (?,?,?,'pending',?)",
              this.#nextId("borrow_requests", "YC"),
              studentId,
              bookId,
              now,
            );
          }
          this.audit(
            a,
            "Gửi giỏ yêu cầu mượn",
            studentId + " · " + bookIds.join(", "),
          );
        });
        return {
          message:
            "Đã gửi " +
            bookIds.length +
            " yêu cầu mượn sách. Theo dõi trạng thái tại mục Yêu cầu mượn.",
          count: bookIds.length,
        };
      }
      case "cancelRequest":
      case "declineRequest": {
        const cancel = b.action === "cancelRequest";
        authorize(a, [cancel ? "student" : "librarian"]);
        const id = required(b.requestId, "mã yêu cầu", 40),
          note = cancel ? null : required(b.note, "lý do từ chối", 500);
        r.transaction(() => {
          const q = this.#openRequest(id, cancel ? a.student_id : null);
          r.run(
            "UPDATE borrow_requests SET status=?,resolved_at=?,resolved_by=?,note=? WHERE id=?",
            cancel ? "cancelled" : "declined",
            new Date().toISOString(),
            a.id,
            note,
            q.id,
          );
          this.audit(
            a,
            cancel ? "Hủy yêu cầu mượn" : "Từ chối yêu cầu mượn",
            q.id,
          );
          if (!cancel) {
            const book = r.one("SELECT title FROM books WHERE id=?", q.book_id);
            this.#notifyStudent(
              q.student_id,
              "warning",
              "Yêu cầu mượn " + q.id + " bị từ chối",
              "Sách \"" +
              (book?.title || q.book_id) +
              "\" — Lý do: " +
              note,
              "requests",
            );
          }
        });
        return { message: cancel ? "Đã hủy yêu cầu." : "Đã từ chối yêu cầu." };
      }
      case "reserveBook": {
        authorize(a, ["student"]);
        const bookId = required(b.bookId, "mã đầu sách", 40),
          studentId = a.student_id;
        r.transaction(() => this.#syncStudentLocks(studentId));
        return r.transaction(() => {
          this.#syncStudentLocks(studentId);
          for (const affected of this.#expireReady())
            this.#promoteReservation(affected);
          const s = r.one("SELECT * FROM students WHERE id=?", studentId);
          if (!s || s.status !== "active")
            throw new DomainError(
              s?.locked_until
                ? "Sinh viên đang bị khóa quyền mượn đến ngày " +
                    vnDate(s.locked_until) +
                    "."
                : "Sinh viên bị khóa quyền mượn.",
            );
          const cfg = this.settings(),
            unpaidFine = this.#unpaidFineTotal(studentId);
          if (cfg.maxUnpaidFine > 0 && unpaidFine >= cfg.maxUnpaidFine)
            throw new DomainError(
              "Tổng phí phạt chưa thanh toán (" +
                vnMoney(unpaidFine) +
                ") đạt/vượt ngưỡng " +
                vnMoney(cfg.maxUnpaidFine) +
                ". Vui lòng thanh toán tại quầy trước khi mượn mới.",
            );
          const overdue = r.one(
            "SELECT i.id FROM loan_items i JOIN loans l ON l.id=i.loan_id WHERE l.student_id=? AND i.returned_at IS NULL AND i.due_at<?",
            studentId,
            today(),
          );
          if (overdue)
            throw new DomainError("Sinh viên còn sách quá hạn, chưa thể đặt trước.");
          const book = r.one(
            "SELECT id,title FROM books WHERE id=? AND active=1",
            bookId,
          );
          if (!book) throw new DomainError("Không tìm thấy đầu sách.", 404);
          const { avail, ready } = this.#copyHoldStats(bookId);
          if (avail > ready)
            throw new DomainError(
              "Sách hiện còn bản sẵn có, bạn có thể gửi yêu cầu mượn trực tiếp.",
              409,
            );
          if (this.#isBorrowingBook(studentId, bookId))
            throw new DomainError("Bạn đang mượn đầu sách này.", 409);
          if (
            r.one(
              "SELECT id FROM reservations WHERE student_id=? AND book_id=? AND status IN ('waiting','ready')",
              studentId,
              bookId,
            )
          )
            throw new DomainError(
              "Bạn đã có trong hàng đợi đặt trước của sách này.",
              409,
            );
          const activeCount = r.one(
              "SELECT COUNT(*) n FROM reservations WHERE student_id=? AND status IN ('waiting','ready')",
              studentId,
            ).n;
          if (activeCount >= cfg.maxBooks)
            throw new DomainError(
              "Chỉ được đặt trước tối đa " + cfg.maxBooks + " đầu sách cùng lúc.",
            );
          const id = this.#nextId("reservations", "DT");
          r.run(
            "INSERT INTO reservations(id,student_id,book_id,status,created_at) VALUES (?,?,?,'waiting',?)",
            id,
            studentId,
            bookId,
            new Date().toISOString(),
          );
          const pos = r.one(
            "SELECT COUNT(*) n FROM reservations WHERE book_id=? AND status='waiting'",
            bookId,
          ).n;
          this.audit(a, "Đặt trước sách", studentId + " · " + bookId + " (#" + pos + ")");
          return {
            message:
              "Đã vào hàng đợi đặt trước " +
              id +
              " (vị trí #" +
              pos +
              "). Hệ thống sẽ thông báo khi có sách trả về.",
            reservationId: id,
            position: pos,
          };
        });
      }
      case "cancelReservation": {
        authorize(a, ["student", "librarian"]);
        const id = required(b.reservationId, "mã đặt trước", 40);
        r.transaction(() => {
          const res = this.#openReservation(
            id,
            a.role === "student" ? a.student_id : null,
          );
          r.run(
            "UPDATE reservations SET status='cancelled',resolved_at=?,resolved_by=? WHERE id=?",
            new Date().toISOString(),
            a.id,
            res.id,
          );
          this.audit(a, "Hủy đặt trước", res.id + " · " + res.book_id);
          if (a.role === "librarian") {
            const book = r.one("SELECT title FROM books WHERE id=?", res.book_id);
            this.#notifyStudent(
              res.student_id,
              "warning",
              "Đặt trước " + res.id + " đã bị hủy",
              "Đặt trước cho sách \"" + (book?.title || res.book_id) + "\" đã được thủ thư đóng.",
              "reservations",
            );
          }
          if (res.status === "ready") this.#promoteReservation(res.book_id);
        });
        return { message: "Đã hủy đặt trước." };
      }
      case "fulfillReservation": {
        authorize(a, ["librarian"]);
        const id = required(b.reservationId, "mã đặt trước", 40),
          copyId = required(b.copyId, "mã bản sách", 40);
        const existing = r.one(
          "SELECT book_id,student_id FROM reservations WHERE id=?",
          id,
        );
        if (existing) {
          r.transaction(() => {
            if (this.#expireReady(existing.book_id).length)
              this.#promoteReservation(existing.book_id);
            this.#syncStudentLocks(existing.student_id);
          });
        }
        return r.transaction(() => {
          const res = this.#openReservation(id);
          if (res.status === "waiting") {
            const ahead = r.one(
              "SELECT id FROM reservations WHERE book_id=? AND (status='ready' OR (status='waiting' AND (created_at<? OR (created_at=? AND id<?)))) LIMIT 1",
              res.book_id,
              res.created_at,
              res.created_at,
              res.id,
            );
            if (ahead)
              throw new DomainError(
                "Đặt trước này chưa đến lượt nhận sách. Vui lòng ưu tiên bạn đọc đứng trước trong hàng đợi.",
                409,
              );
          }
          const result = this.#lend(
            a,
            res.student_id,
            [copyId],
            res.book_id,
            res.status === "ready",
          );
          r.run(
            "UPDATE reservations SET status='fulfilled',resolved_at=?,resolved_by=?,loan_id=? WHERE id=?",
            new Date().toISOString(),
            a.id,
            result.loanId,
            res.id,
          );
          this.audit(a, "Giao sách đặt trước", res.id + " → " + result.loanId);
          return result;
        });
      }
      case "borrow":
      case "fulfillRequest": {
        authorize(a, ["librarian"]);
        const fromRequest = b.action === "fulfillRequest";
        const rawIds = fromRequest
          ? [required(b.copyId, "mã bản sách", 40)]
          : b.copyIds;
        if (
          !Array.isArray(rawIds) ||
          rawIds.some(
            (x) => typeof x !== "string" || !x.trim() || x.length > 40,
          ) ||
          rawIds.length > 20
        )
          throw new DomainError(
            "Danh sách bản sách không hợp lệ hoặc bị trùng.",
          );
        const ids = rawIds.map((x) => x.trim());
        if (new Set(ids).size !== ids.length)
          throw new DomainError(
            "Danh sách bản sách không hợp lệ hoặc bị trùng.",
          );
        const reqId = fromRequest
            ? required(b.requestId, "mã yêu cầu", 40)
            : null,
          directStudentId = fromRequest
            ? null
            : required(b.studentId, "mã sinh viên", 40);
        if (fromRequest) {
          const reqRow = r.one(
            "SELECT student_id FROM borrow_requests WHERE id=?",
            reqId,
          );
          r.transaction(() => {
            this.#expirePendingRequests();
            if (reqRow) this.#syncStudentLocks(reqRow.student_id);
          });
        } else {
          r.transaction(() => this.#syncStudentLocks(directStudentId));
        }
        return r.transaction(() => {
          if (fromRequest) this.#expirePendingRequests();
          const q = fromRequest ? this.#openRequest(reqId) : null;
          const studentId = q?.student_id ?? directStudentId;
          const result = this.#lend(a, studentId, ids, q?.book_id);
          if (q)
            r.run(
              "UPDATE borrow_requests SET status='fulfilled',resolved_at=?,resolved_by=?,loan_id=? WHERE id=?",
              new Date().toISOString(),
              a.id,
              result.loanId,
              q.id,
            );
          return result;
        });
      }
      case "return": {
        authorize(a, ["librarian"]);
        const id = required(b.itemId, "lượt mượn"),
          condition = b.condition;
        if (!["available", "damaged", "lost"].includes(condition))
          throw new DomainError("Tình trạng nhận trả không hợp lệ.");
        const damageFee = this.#hasValue(b.damageFee)
            ? int(
                b.damageFee,
                0,
                50000000,
                condition === "lost"
                  ? "Phí bồi thường mất sách"
                  : "Phí bồi thường hư hỏng",
              )
            : 0,
          damageNote =
            typeof b.damageNote === "string"
              ? b.damageNote.trim().slice(0, 300)
              : "";
        return r.transaction(() => {
          const item = r.one(
            "SELECT i.*,l.student_id,c.book_id,b.title FROM loan_items i JOIN loans l ON l.id=i.loan_id JOIN copies c ON c.id=i.copy_id JOIN books b ON b.id=c.book_id WHERE i.id=?",
            id,
          );
          if (!item || item.returned_at)
            throw new DomainError("Cuốn sách đã được trả hoặc không tồn tại.");
          this.#syncStudentLocks(item.student_id);
          const returnDay = today();
          r.run(
            "UPDATE loan_items SET returned_at=?,received_by=?,return_condition=? WHERE id=?",
            returnDay,
            a.id,
            condition,
            id,
          );
          this.#syncStudentLocks(item.student_id);
          const cfg = this.settings(),
            finePolicy = new StudentFinePolicy(cfg.finePerDay),
            lateDays = finePolicy.overdueDays(item.due_at, returnDay),
            overdueFee = finePolicy.calculateOverdue(item.due_at, returnDay),
            compensationFee = finePolicy.calculateCompensation(
              condition,
              damageFee,
            );
          let totalFine = 0;
          if (overdueFee > 0) {
            const fineId = this.#nextId("fines", "PP");
            r.run(
              "INSERT INTO fines(id,student_id,loan_item_id,amount,reason,status,created_at) VALUES (?,?,?,?,?,'unpaid',?)",
              fineId,
              item.student_id,
              item.id,
              overdueFee,
              "Trả quá hạn " + lateDays + " ngày · " + item.copy_id,
              new Date().toISOString(),
            );
            totalFine += overdueFee;
          }
          if (compensationFee > 0) {
            const fineId = this.#nextId("fines", "PP");
            r.run(
              "INSERT INTO fines(id,student_id,loan_item_id,amount,reason,status,created_at,note) VALUES (?,?,?,?,?,'unpaid',?,?)",
              fineId,
              item.student_id,
              item.id,
              compensationFee,
              finePolicy.compensationReason(condition, item.copy_id),
              new Date().toISOString(),
              damageNote || null,
            );
            totalFine += compensationFee;
          }
          const condLabel =
            condition === "lost"
              ? "Mất"
              : condition === "damaged"
                ? "Hỏng"
                : "Bình thường";
          this.audit(
            a,
            "Trả sách",
            item.copy_id +
              " · " +
              condLabel +
              (totalFine ? " · Phạt " + vnMoney(totalFine) : ""),
          );
          this.#notifyStudent(
            item.student_id,
            totalFine || condition === "lost" ? "warning" : "success",
            condition === "lost" ? "Ghi nhận mất sách" : "Đã xác nhận trả sách",
            "Cuốn \"" +
              item.title +
              "\" (" +
              item.copy_id +
              ") " +
              (condition === "lost"
                ? "đã được ghi nhận báo mất."
                : "đã được ghi nhận trả.") +
              (totalFine
                ? " Phát sinh phí phạt " + vnMoney(totalFine) + "."
                : ""),
            totalFine ? "fines" : "history",
          );
          let promoted = null;
          if (condition === "available")
            promoted = this.#promoteReservation(item.book_id);
          return {
            message:
              (condition === "lost"
                ? "Đã ghi nhận mất sách."
                : "Đã xác nhận nhận sách.") +
              (totalFine ? " Ghi nhận phí phạt " + vnMoney(totalFine) + "." : "") +
              (promoted
                ? " Đã thông báo cho sinh viên đặt trước (" + promoted.id + ")."
                : ""),
            fineAmount: totalFine,
            promotedReservation: promoted?.id || null,
          };
        });
      }
      case "createFine": {
        authorize(a, ["librarian"]);
        const studentId = required(b.studentId, "mã sinh viên", 40),
          amount = int(b.amount, 1000, 50000000, "Số tiền phạt"),
          reason = required(b.reason, "lý do phạt", 250),
          note =
            typeof b.note === "string" ? b.note.trim().slice(0, 300) : null;
        return r.transaction(() => {
          if (!r.one("SELECT id FROM students WHERE id=?", studentId))
            throw new DomainError("Không tìm thấy sinh viên.");
          const id = this.#nextId("fines", "PP");
          r.run(
            "INSERT INTO fines(id,student_id,loan_item_id,amount,reason,status,created_at,note) VALUES (?,?,NULL,?,?,'unpaid',?,?)",
            id,
            studentId,
            amount,
            reason,
            new Date().toISOString(),
            note || null,
          );
          this.audit(
            a,
            "Lập phiếu phạt",
            id + " · " + studentId + " · " + vnMoney(amount),
          );
          this.#notifyStudent(
            studentId,
            "warning",
            "Thông báo phí phạt " + id,
            reason + " — Số tiền: " + vnMoney(amount) + ".",
            "fines",
          );
          return { message: "Đã tạo phiếu phạt " + id + ".", fineId: id };
        });
      }
      case "payFine":
      case "waiveFine": {
        authorize(a, ["librarian"]);
        const waive = b.action === "waiveFine",
          id = required(b.fineId, "mã phiếu phạt", 40),
          note = waive
            ? required(b.note, "lý do miễn giảm", 300)
            : typeof b.note === "string"
              ? b.note.trim().slice(0, 300) || null
              : null;
        r.transaction(() => {
          const fine = r.one("SELECT * FROM fines WHERE id=?", id);
          if (!fine) throw new DomainError("Không tìm thấy phiếu phạt.", 404);
          if (fine.status !== "unpaid")
            throw new DomainError("Phiếu phạt này đã được xử lý.", 409);
          r.run(
            "UPDATE fines SET status=?,paid_at=?,handled_by=?,note=? WHERE id=?",
            waive ? "waived" : "paid",
            new Date().toISOString(),
            a.id,
            note || fine.note,
            fine.id,
          );
          this.audit(
            a,
            waive ? "Miễn giảm phí phạt" : "Thu phí phạt",
            fine.id + " · " + fine.student_id + " · " + vnMoney(fine.amount),
          );
          this.#notifyStudent(
            fine.student_id,
            "success",
            waive
              ? "Đã miễn giảm phiếu phạt " + fine.id
              : "Đã xác nhận đóng phạt " + fine.id,
            (waive ? "Thủ thư đã miễn giảm khoản " : "Đã hoàn tất thanh toán ") +
            vnMoney(fine.amount) +
            (note ? " (" + note + ")." : "."),
            "fines",
          );
        });
        return {
          message: waive
            ? "Đã miễn giảm phiếu phạt."
            : "Đã xác nhận thanh toán phí phạt.",
        };
      }
      case "renew": {
        authorize(a, ["student", "librarian"]);
        const id = required(b.itemId, "lượt mượn", 80);
        const existingItem = r.one(
          "SELECT l.student_id FROM loan_items i JOIN loans l ON l.id=i.loan_id WHERE i.id=?",
          id,
        );
        if (existingItem) {
          r.transaction(() => this.#syncStudentLocks(existingItem.student_id));
        }
        return r.transaction(() => {
          const item = r.one(
            "SELECT i.*,l.student_id,c.book_id,b.title FROM loan_items i JOIN loans l ON l.id=i.loan_id JOIN copies c ON c.id=i.copy_id JOIN books b ON b.id=c.book_id WHERE i.id=?",
            id,
          );
          if (
            !item ||
            (a.role === "student" && item.student_id !== a.student_id)
          )
            throw new DomainError("Không tìm thấy lượt mượn.", 404);
          this.#syncStudentLocks(item.student_id);
          if (this.#expireReady(item.book_id).length)
            this.#promoteReservation(item.book_id);
          const availCopies = r.one(
            "SELECT COUNT(*) n FROM copies WHERE book_id=? AND status='available'",
            item.book_id,
          ).n;
          const readyRes = r.one(
            "SELECT COUNT(*) n FROM reservations WHERE book_id=? AND status='ready' AND (expires_at IS NULL OR expires_at>=?)",
            item.book_id,
            today(),
          ).n;
          const waitingRes = r.one(
            "SELECT COUNT(*) n FROM reservations WHERE book_id=? AND status='waiting'",
            item.book_id,
          ).n;
          if (availCopies <= readyRes && waitingRes > 0)
            throw new DomainError(
              "Đầu sách này đang có bạn đọc khác đặt trước, không thể gia hạn.",
              409,
            );
          const cfg = this.settings(),
            studentRow = r.one("SELECT * FROM students WHERE id=?", item.student_id),
            policy = createLoanPolicy(studentRow?.patron_type, cfg),
            unpaidFine = this.#unpaidFineTotal(item.student_id),
            dueAt = policy.renew(
              studentRow,
              item,
              r.all(
                "SELECT i.* FROM loan_items i JOIN loans l ON l.id=i.loan_id WHERE l.student_id=? AND i.returned_at IS NULL",
                item.student_id,
              ),
              unpaidFine,
              cfg.maxUnpaidFine,
            );
          r.run(
            "UPDATE loan_items SET due_at=?,renewals=renewals+1 WHERE id=?",
            dueAt,
            id,
          );
          this.audit(
            a,
            "Gia hạn sách",
            item.copy_id + " · đến " + vnDate(dueAt),
          );
          if (a.role === "librarian")
            this.#notifyStudent(
              item.student_id,
              "info",
              "Sách đã được gia hạn",
              "Cuốn \"" +
              item.title +
              "\" được gia hạn đến ngày " +
              vnDate(dueAt) +
              ".",
              "mybooks",
            );
          return { message: "Đã gia hạn. Hạn trả mới " + vnDate(dueAt) + "." };
        });
      }
      case "saveBook": {
        authorize(a, ["librarian", "admin"]);
        const id = required(b.id, "mã đầu sách", 40),
          title = required(b.title, "tên sách"),
          author = required(b.author, "tác giả"),
          cat = required(b.category, "thể loại"),
          publisher = required(b.publisher, "nhà xuất bản"),
          year = int(
            b.year,
            1900,
            new Date().getFullYear() + 1,
            "Năm xuất bản",
          );
        // Mã đầu sách còn dùng làm tên file ảnh bìa nên chỉ cho phép ký tự an toàn.
        if (!b.edit && !/^[A-Za-z0-9_-]+$/.test(id))
          throw new DomainError("Mã đầu sách chỉ gồm chữ, số, dấu - và _.");
        const isbn = String(b.isbn ?? "")
          .replace(/[\s-]/g, "")
          .toUpperCase();
        if (isbn && !/^(\d{9}[\dX]|\d{13})$/.test(isbn))
          throw new DomainError("ISBN phải gồm 10 hoặc 13 ký tự số.");
        const color =
          typeof b.color === "string" && /^#[0-9a-f]{6}$/i.test(b.color)
            ? b.color
            : "#1d3f8f",
          description =
            typeof b.description === "string"
              ? b.description.slice(0, 3000)
              : "";
        const initialCopies =
          !b.edit && this.#hasValue(b.initialCopies)
            ? int(b.initialCopies, 0, 20, "Số bản sách ban đầu")
            : 0;
        const initialShelf =
          initialCopies > 0
            ? required(b.initialShelf || "Kệ A · Tầng 1", "vị trí kệ ban đầu", 100)
            : "";
        r.transaction(() => {
          const exists = r.one("SELECT id,active FROM books WHERE id=?", id);
          if (!b.edit && exists) throw new DomainError("Mã đầu sách đã tồn tại.");
          if (b.edit && !exists) throw new DomainError("Đầu sách không tồn tại.");
          if (b.edit && exists.active && !b.active) {
            this.#expireReady(id);
            this.#expirePendingRequests(id);
            if (
              r.one(
                "SELECT id FROM borrow_requests WHERE book_id=? AND status='pending' LIMIT 1",
                id,
              ) ||
              r.one(
                "SELECT id FROM reservations WHERE book_id=? AND status IN ('waiting','ready') LIMIT 1",
                id,
              )
            )
              throw new DomainError(
                "Đầu sách đang có yêu cầu mượn hoặc đặt trước đang mở. Hãy xử lý hoặc hủy trước khi ngừng phục vụ.",
                409,
              );
          }
          r.run(
            "INSERT INTO books(id,title,author,category,publisher,year,description,color,active,isbn) VALUES (?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,author=excluded.author,category=excluded.category,publisher=excluded.publisher,year=excluded.year,description=excluded.description,color=excluded.color,active=excluded.active,isbn=excluded.isbn",
            id,
            title,
            author,
            cat,
            publisher,
            year,
            description,
            color,
            b.active ? 1 : 0,
            isbn,
          );
          for (let i = 1; i <= initialCopies; i++) {
            r.run(
              "INSERT INTO copies VALUES (?,?,?,'available')",
              id + "-" + i,
              id,
              initialShelf,
            );
          }
          if (b.edit && b.active) this.#promoteReservation(id);
          this.audit(
            a,
            b.edit ? "Cập nhật đầu sách" : "Thêm đầu sách",
            id + " · " + title + (initialCopies ? " (+" + initialCopies + " bản)" : ""),
          );
        });
        return {
          message: initialCopies
            ? "Đã thêm đầu sách cùng " + initialCopies + " bản sách sẵn có."
            : "Đã lưu đầu sách.",
        };
      }
      case "deleteBook": {
        authorize(a, ["admin"]);
        const id = required(b.bookId || b.id, "mã đầu sách", 40);
        const book = r.transaction(() => {
          const found = r.one("SELECT id,title FROM books WHERE id=?", id);
          if (!found) throw new DomainError("Không tìm thấy đầu sách.", 404);
          if (
            r.one(
              "SELECT i.id FROM loan_items i JOIN copies c ON c.id=i.copy_id WHERE c.book_id=? AND i.returned_at IS NULL",
              id,
            )
          )
            throw new DomainError(
              "Không thể xóa đầu sách đang có bản cho mượn. Hãy nhận trả trước hoặc chuyển sang Ngừng phục vụ.",
              409,
            );
          if (
            r.one(
              "SELECT i.id FROM loan_items i JOIN copies c ON c.id=i.copy_id WHERE c.book_id=? LIMIT 1",
              id,
            )
          )
            throw new DomainError(
              "Đầu sách đã có lịch sử mượn trả nên không thể xóa vĩnh viễn. Hãy chuyển sang Ngừng phục vụ để ẩn khỏi trang tra cứu.",
              409,
            );
          this.#expireReady(id);
          this.#expirePendingRequests(id);
          if (
            r.one(
              "SELECT id FROM borrow_requests WHERE book_id=? AND status='pending' LIMIT 1",
              id,
            ) ||
            r.one(
              "SELECT id FROM reservations WHERE book_id=? AND status IN ('waiting','ready') LIMIT 1",
              id,
            )
          )
            throw new DomainError(
              "Đầu sách đang có yêu cầu mượn hoặc đặt trước đang mở. Hãy xử lý hoặc hủy trước khi xóa.",
              409,
            );
          r.run("DELETE FROM favorites WHERE book_id=?", id);
          r.run("DELETE FROM reviews WHERE book_id=?", id);
          r.run("DELETE FROM borrow_requests WHERE book_id=?", id);
          r.run("DELETE FROM reservations WHERE book_id=?", id);
          r.run("DELETE FROM copies WHERE book_id=?", id);
          r.run("DELETE FROM books WHERE id=?", id);
          this.audit(a, "Xóa đầu sách", id + " · " + found.title);
          return found;
        });
        return {
          message: "Đã xóa vĩnh viễn đầu sách \"" + book.title + "\".",
          deletedBookId: id,
        };
      }
      case "saveCopy": {
        authorize(a, ["librarian", "admin"]);
        const id = required(b.id, "mã bản sách", 40),
          book = required(b.bookId, "đầu sách"),
          shelf = required(b.shelf, "vị trí kệ", 100);
        if (!["available", "damaged", "lost", "inactive"].includes(b.status))
          throw new DomainError("Tình trạng bản sách không hợp lệ.");
        r.transaction(() => {
          if (!r.one("SELECT id FROM books WHERE id=?", book))
            throw new DomainError("Không tìm thấy đầu sách.");
          const exists = r.one("SELECT * FROM copies WHERE id=?", id);
          if (!b.edit && exists)
            throw new DomainError("Mã bản sách đã tồn tại.");
          if (b.edit && !exists)
            throw new DomainError("Bản sách không tồn tại.");
          if (
            r.one(
              "SELECT id FROM loan_items WHERE copy_id=? AND returned_at IS NULL",
              id,
            )
          )
            throw new DomainError(
              "Bản đang mượn. Vui lòng nhận trả trước khi sửa.",
            );
          if (b.edit && exists.book_id !== book)
            throw new DomainError("Không đổi đầu sách của bản đã tạo.");
          r.run(
            "INSERT INTO copies VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET shelf=excluded.shelf,status=excluded.status",
            id,
            book,
            shelf,
            b.status,
          );
          this.audit(a, "Cập nhật bản sách", id);
          if (b.status === "available") this.#promoteReservation(book);
        });
        return { message: "Đã lưu bản sách." };
      }
      case "addCopiesBatch": {
        authorize(a, ["librarian", "admin"]);
        const bookId = required(b.bookId, "đầu sách", 40),
          count = int(b.count, 1, 20, "Số lượng bản sách"),
          shelf = required(b.shelf, "vị trí kệ", 100);
        return r.transaction(() => {
          if (!r.one("SELECT id FROM books WHERE id=?", bookId))
            throw new DomainError("Không tìm thấy đầu sách.");
          const created = [];
          let seq =
            r.one("SELECT COUNT(*) n FROM copies WHERE book_id=?", bookId).n + 1;
          for (let i = 0; i < count; i++) {
            while (
              r.one("SELECT 1 FROM copies WHERE id=?", bookId + "-" + seq)
            )
              seq++;
            const cid = bookId + "-" + seq;
            r.run(
              "INSERT INTO copies VALUES (?,?,?,'available')",
              cid,
              bookId,
              shelf,
            );
            created.push(cid);
            this.#promoteReservation(bookId);
            seq++;
          }
          this.audit(
            a,
            "Thêm nhanh bản sách",
            bookId + " · +" + count + " (" + created.join(", ") + ")",
          );
          return {
            message:
              "Đã thêm " + count + " bản sách mới: " + created.join(", ") + ".",
            copyIds: created,
          };
        });
      }
      case "saveStudent": {
        authorize(a, ["librarian"]);
        const id = required(b.id, "mã sinh viên", 40),
          name = required(b.name, "họ tên"),
          cls = required(b.className, "lớp", 100),
          faculty = required(b.faculty, "khoa", 120),
          email = required(b.email, "email", 200),
          status = b.status === "blocked" ? "blocked" : "active",
          patronType = b.patronType === "lecturer" ? "lecturer" : "student";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
          throw new DomainError("Email không hợp lệ.");
        let customLockedUntil = undefined;
        if (status === "blocked" && b.lockedUntil !== undefined && b.lockedUntil !== null && b.lockedUntil !== "") {
          if (typeof b.lockedUntil !== "string")
            throw new DomainError(
              "Ngày hết hạn khóa không hợp lệ (định dạng YYYY-MM-DD).",
            );
          const trimmed = b.lockedUntil.trim();
          if (trimmed) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed))
              throw new DomainError(
                "Ngày hết hạn khóa không hợp lệ (định dạng YYYY-MM-DD).",
              );
            const parsed = new Date(trimmed + "T12:00:00Z");
            if (
              Number.isNaN(parsed.getTime()) ||
              parsed.toISOString().slice(0, 10) !== trimmed
            )
              throw new DomainError(
                "Ngày hết hạn khóa không hợp lệ (định dạng YYYY-MM-DD).",
              );
            customLockedUntil = trimmed;
          }
        }
        r.transaction(() => {
          const exists = r.one(
            "SELECT id,locked_until FROM students WHERE id=?",
            id,
          );
          if (!b.edit && exists)
            throw new DomainError("Mã sinh viên đã tồn tại.");
          if (b.edit && !exists)
            throw new DomainError("Sinh viên không tồn tại.");
          const lockedUntil =
            status === "active"
              ? null
              : customLockedUntil !== undefined
                ? customLockedUntil
                : (exists?.locked_until ?? null);
          r.run(
            "INSERT INTO students(id,name,class_name,faculty,email,status,locked_until,patron_type) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,class_name=excluded.class_name,faculty=excluded.faculty,email=excluded.email,status=excluded.status,locked_until=excluded.locked_until,patron_type=excluded.patron_type",
            id,
            name,
            cls,
            faculty,
            email,
            status,
            lockedUntil,
            patronType,
          );
          this.audit(
            a,
            "Cập nhật bạn đọc",
            id + " · " + name + " (" + (patronType === "lecturer" ? "Giảng viên" : "Sinh viên") + ")",
          );
        });
        return { message: "Đã lưu hồ sơ sinh viên." };
      }
      case "saveAccount": {
        authorize(a, ["admin"]);
        const id = b.edit
          ? required(b.id, "tài khoản")
          : "A-" + randomUUID().slice(0, 8),
          username = required(b.username, "tên đăng nhập", 80),
          name = required(b.name, "tên hiển thị"),
          role = b.role,
          status = b.status === "blocked" ? "blocked" : "active";
        if (/\s/.test(b.username))
          throw new DomainError("Tên đăng nhập không được chứa khoảng trắng.");
        if (!["student", "librarian", "admin"].includes(role))
          throw new DomainError("Vai trò không hợp lệ.");
        const sid =
          role === "student" ? required(b.studentId, "mã sinh viên", 40) : null;
        if (id === a.id && (role !== "admin" || status !== "active"))
          throw new DomainError(
            "Không thể khóa hoặc hạ quyền tài khoản quản trị đang sử dụng.",
          );
        let newPwd = null;
        if (b.password) {
          if (
            typeof b.password !== "string" ||
            !b.password.trim() ||
            b.password.length < 8 ||
            b.password.length > 200
          )
            throw new DomainError("Mật khẩu từ 8 đến 200 ký tự.");
          newPwd = newPassword(b.password);
        }
        r.transaction(() => {
          if (sid && !r.one("SELECT id FROM students WHERE id=?", sid))
            throw new DomainError("Hồ sơ sinh viên không tồn tại.");
          const old = r.one("SELECT * FROM accounts WHERE id=?", id);
          if (b.edit && !old) throw new DomainError("Tài khoản không tồn tại.");
          if (
            r.one(
              "SELECT id FROM accounts WHERE username=? AND id<>?",
              username,
              id,
            )
          )
            throw new DomainError("Tên đăng nhập đã tồn tại.", 409);
          if (
            sid &&
            r.one("SELECT id FROM accounts WHERE student_id=? AND id<>?", sid, id)
          )
            throw new DomainError(
              "Hồ sơ sinh viên đã được liên kết với tài khoản khác.",
              409,
            );
          const salt = newPwd ? newPwd.salt : old?.salt,
            hash = newPwd ? newPwd.hash : old?.password_hash;
          if (!hash) throw new DomainError("Nhập mật khẩu cho tài khoản mới.");
          r.run(
            "INSERT INTO accounts VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET username=excluded.username,name=excluded.name,role=excluded.role,status=excluded.status,password_hash=excluded.password_hash,salt=excluded.salt,student_id=excluded.student_id",
            id,
            username,
            name,
            role,
            status,
            hash,
            salt,
            sid,
            old?.created_at || new Date().toISOString(),
          );
          if (
            status !== "active" ||
            b.password ||
            (old && (old.role !== role || old.student_id !== sid))
          )
            r.run("DELETE FROM sessions WHERE account_id=?", id);
          this.audit(a, "Cập nhật tài khoản", username);
        });
        return { message: "Đã lưu tài khoản." };
      }
      case "toggleFavorite": {
        authorize(a, ["student"]);
        const bookId = required(b.bookId, "mã đầu sách", 40);
        return r.transaction(() => {
          const existed = r.one(
            "SELECT 1 FROM favorites WHERE account_id=? AND book_id=?",
            a.id,
            bookId,
          );
          if (existed) {
            r.run(
              "DELETE FROM favorites WHERE account_id=? AND book_id=?",
              a.id,
              bookId,
            );
            return {
              favorited: false,
              message: "Đã bỏ khỏi tủ sách yêu thích.",
            };
          }
          if (!r.one("SELECT id FROM books WHERE id=? AND active=1", bookId))
            throw new DomainError("Không tìm thấy đầu sách.", 404);
          r.run(
            "INSERT INTO favorites VALUES (?,?,?)",
            a.id,
            bookId,
            new Date().toISOString(),
          );
          return { favorited: true, message: "Đã lưu vào tủ sách yêu thích." };
        });
      }
      case "saveReview": {
        authorize(a, ["student"]);
        const bookId = required(b.bookId, "mã đầu sách", 40),
          rating = int(b.rating, 1, 5, "Số sao đánh giá"),
          comment =
            typeof b.comment === "string" ? b.comment.trim().slice(0, 1000) : "";
        const now = new Date().toISOString();
        r.transaction(() => {
          if (!r.one("SELECT id FROM books WHERE id=? AND active=1", bookId))
            throw new DomainError("Không tìm thấy đầu sách.", 404);
          const existing = r.one(
            "SELECT id FROM reviews WHERE book_id=? AND account_id=?",
            bookId,
            a.id,
          );
          if (existing) {
            r.run(
              "UPDATE reviews SET rating=?,comment=?,updated_at=? WHERE id=?",
              rating,
              comment,
              now,
              existing.id,
            );
          } else {
            r.run(
              "INSERT INTO reviews(id,book_id,account_id,rating,comment,created_at,updated_at) VALUES (?,?,?,?,?,?,?)",
              this.#nextId("reviews", "RV"),
              bookId,
              a.id,
              rating,
              comment,
              now,
              now,
            );
          }
        });
        return { message: "Đã lưu đánh giá sách." };
      }
      case "deleteReview": {
        authorize(a, ["student", "librarian", "admin"]);
        const id = required(b.reviewId, "mã đánh giá", 40);
        r.transaction(() => {
          const rv = r.one("SELECT * FROM reviews WHERE id=?", id);
          if (!rv) throw new DomainError("Không tìm thấy đánh giá.", 404);
          if (
            rv.account_id !== a.id &&
            !["librarian", "admin"].includes(a.role)
          )
            throw new DomainError("Bạn không có quyền xóa đánh giá này.", 403);
          r.run("DELETE FROM reviews WHERE id=?", id);
          if (rv.account_id !== a.id)
            this.audit(a, "Xóa đánh giá", rv.id + " · " + rv.book_id);
        });
        return { message: "Đã xóa đánh giá." };
      }
      case "markNotificationsRead": {
        authorize(a, ["student", "librarian", "admin"]);
        if (b.notificationId) {
          r.run(
            "UPDATE notifications SET is_read=1 WHERE id=? AND account_id=?",
            required(b.notificationId, "mã thông báo", 60),
            a.id,
          );
        } else {
          r.run("UPDATE notifications SET is_read=1 WHERE account_id=?", a.id);
        }
        return { message: "Đã đánh dấu đã đọc." };
      }
      case "settings": {
        authorize(a, ["admin"]);
        const current = this.settings(),
          max = int(b.maxBooks, 1, 20, "Giới hạn sách"),
          days = int(b.loanDays, 1, 90, "Thời hạn mượn"),
          finePerDay = this.#hasValue(b.finePerDay)
            ? int(b.finePerDay, 0, 100000, "Phí phạt mỗi ngày")
            : current.finePerDay,
          maxRenewals = this.#hasValue(b.maxRenewals)
            ? int(b.maxRenewals, 0, 5, "Số lần gia hạn")
            : current.maxRenewals,
          reservationHoldDays = this.#hasValue(b.reservationHoldDays)
            ? int(b.reservationHoldDays, 1, 14, "Số ngày giữ sách đặt trước")
            : current.reservationHoldDays,
          overdueLockDays = this.#hasValue(b.overdueLockDays)
            ? int(b.overdueLockDays, 0, 90, "Số ngày quá hạn tự khóa")
            : current.overdueLockDays,
          lockMonths = this.#hasValue(b.lockMonths)
            ? int(b.lockMonths, 1, 24, "Số tháng khóa quyền mượn")
            : current.lockMonths,
          requestHoldDays = this.#hasValue(b.requestHoldDays)
            ? int(b.requestHoldDays, 1, 14, "Số ngày giữ yêu cầu mượn")
            : current.requestHoldDays,
          maxUnpaidFine = this.#hasValue(b.maxUnpaidFine)
            ? int(b.maxUnpaidFine, 0, 10000000, "Ngưỡng nợ phạt chặn mượn")
            : current.maxUnpaidFine;
        r.transaction(() => {
          for (const [key, val] of [
            ["maxBooks", max],
            ["loanDays", days],
            ["finePerDay", finePerDay],
            ["maxRenewals", maxRenewals],
            ["reservationHoldDays", reservationHoldDays],
            ["overdueLockDays", overdueLockDays],
            ["lockMonths", lockMonths],
            ["requestHoldDays", requestHoldDays],
            ["maxUnpaidFine", maxUnpaidFine],
          ])
            r.run(
              "INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
              key,
              String(val),
            );
          this.audit(
            a,
            "Đổi quy định",
            max +
              " cuốn · " +
              days +
              " ngày · " +
              vnMoney(finePerDay) +
              "/ngày · gia hạn " +
              maxRenewals +
              " lần · giữ đặt trước " +
              reservationHoldDays +
              " ngày · giữ yêu cầu " +
              requestHoldDays +
              " ngày · " +
              (overdueLockDays > 0
                ? "quá hạn " +
                  overdueLockDays +
                  " ngày khóa " +
                  lockMonths +
                  " tháng"
                : "tắt tự khóa quá hạn") +
              " · " +
              (maxUnpaidFine > 0
                ? "chặn nợ từ " + vnMoney(maxUnpaidFine)
                : "không giới hạn nợ phạt"),
          );
        });
        return { message: "Đã cập nhật quy định. Hạn trả cũ giữ nguyên." };
      }
      case "saveSite": {
        authorize(a, ["admin"]);
        if (b.reset) {
          r.transaction(() => {
            r.run("DELETE FROM settings WHERE substr(key,1,5)='site_'");
            this.audit(a, "Chỉnh sửa trang web", "Khôi phục nội dung & màu mặc định");
          });
          return {
            message: "Đã khôi phục giao diện và nội dung trang web về mặc định.",
            site: this.site(),
          };
        }
        const current = this.site();
        const updates = [];
        for (const [k, [minLen, maxLen, label]] of Object.entries(SITE_LIMITS)) {
          if (b[k] === undefined) continue;
          if (typeof b[k] !== "string")
            throw new DomainError(label + " không hợp lệ.");
          const val = b[k].replace(/\s+/g, " ").trim();
          if (val.length < minLen)
            throw new DomainError(label + " không được để trống.");
          if (val.length > maxLen)
            throw new DomainError(label + " tối đa " + maxLen + " ký tự.");
          if (val !== current[k]) updates.push([k, val]);
        }
        for (const [k, label] of [
          ["brandColor", "Màu chủ đạo"],
          ["accentColor", "Màu điểm nhấn"],
        ]) {
          if (b[k] === undefined) continue;
          if (typeof b[k] !== "string")
            throw new DomainError(label + " phải là mã màu HEX hợp lệ (vd: #234d82).");
          const val = b[k].trim();
          if (!/^#[0-9a-f]{6}$/i.test(val))
            throw new DomainError(label + " phải là mã màu HEX hợp lệ (vd: #234d82).");
          if (val.toLowerCase() !== current[k].toLowerCase())
            updates.push([k, val.toLowerCase()]);
        }
        r.transaction(() => {
          for (const [k, val] of updates) {
            r.run(
              "INSERT INTO settings(key,value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
              "site_" + k,
              val,
            );
          }
          if (updates.length)
            this.audit(
              a,
              "Chỉnh sửa trang web",
              "Cập nhật " + updates.map(([k]) => k).join(", "),
            );
        });
        return {
          message: updates.length
            ? "Đã lưu thay đổi trang web."
            : "Không có thay đổi mới để lưu.",
          site: this.site(),
        };
      }
      case "remindOverdue": {
        authorize(a, ["librarian"]);
        return r.transaction(() => {
          const nowDay = today(),
            soonCutoff = addDays(nowDay, 3),
            items = r.all(
              "SELECT i.due_at,l.student_id,s.name AS student_name,b.title FROM loan_items i JOIN loans l ON l.id=i.loan_id JOIN students s ON s.id=l.student_id JOIN copies c ON c.id=i.copy_id JOIN books b ON b.id=c.book_id WHERE i.returned_at IS NULL AND i.due_at<=? ORDER BY i.due_at ASC",
              soonCutoff,
            );
          if (!items.length)
            return {
              remindedCount: 0,
              overdueCount: 0,
              dueSoonCount: 0,
              message: "Hiện không có bạn đọc nào quá hạn hoặc sắp đến hạn trả.",
            };
          const byStudent = new Map();
          for (const it of items) {
            let entry = byStudent.get(it.student_id);
            if (!entry) {
              entry = {
                studentId: it.student_id,
                name: it.student_name,
                overdue: [],
                dueSoon: [],
              };
              byStudent.set(it.student_id, entry);
            }
            if (it.due_at < nowDay) entry.overdue.push(it);
            else entry.dueSoon.push(it);
          }
          let overduePatrons = 0,
            dueSoonPatrons = 0;
          for (const entry of byStudent.values()) {
            const isOverdue = entry.overdue.length > 0;
            if (isOverdue) overduePatrons++;
            else dueSoonPatrons++;
            const firstItem = isOverdue ? entry.overdue[0] : entry.dueSoon[0];
            const msgParts = [];
            if (entry.overdue.length)
              msgParts.push(
                entry.overdue.length +
                  " cuốn đã quá hạn (sớm nhất hạn " +
                  vnDate(entry.overdue[0].due_at) +
                  ")",
              );
            if (entry.dueSoon.length)
              msgParts.push(
                entry.dueSoon.length +
                  " cuốn sắp đến hạn (hạn " +
                  vnDate(entry.dueSoon[0].due_at) +
                  ")",
              );
            this.#notifyStudent(
              entry.studentId,
              isOverdue ? "danger" : "warning",
              isOverdue
                ? "Nhắc trả sách quá hạn tại Quầy Lưu hành"
                : "Nhắc hạn trả sách sắp tới",
              "Bạn đang có " +
                msgParts.join(" và ") +
                " — tiêu biểu \"" +
                firstItem.title +
                "\". Vui lòng hoàn trả hoặc gia hạn sớm để tránh phát sinh phí phạt.",
              "mybooks",
            );
          }
          this.audit(
            a,
            "Gửi nhắc trả sách",
            "Đã nhắc " +
              byStudent.size +
              " bạn đọc (" +
              overduePatrons +
              " quá hạn, " +
              dueSoonPatrons +
              " sắp đến hạn)",
          );
          return {
            remindedCount: byStudent.size,
            overdueCount: overduePatrons,
            dueSoonCount: dueSoonPatrons,
            message:
              "Đã gửi thông báo nhắc trả sách cho " +
              byStudent.size +
              " bạn đọc (" +
              overduePatrons +
              " quá hạn, " +
              dueSoonPatrons +
              " sắp đến hạn).",
          };
        });
      }
      case "importBooks": {
        authorize(a, ["librarian", "admin"]);
        if (!Array.isArray(b.items) || !b.items.length)
          throw new DomainError("Danh sách sách nhập từ CSV đang trống.");
        if (b.items.length > 100)
          throw new DomainError("Mỗi lần nhập CSV tối đa 100 đầu sách.");
        const maxYear = new Date().getFullYear() + 1;
        const zoneMap = {
          "Lý luận chính trị": "Kệ A · Tầng 1",
          "Khoa học cơ bản": "Kệ B · Tầng 1",
          "Công nghệ thông tin": "Kệ C · Tầng 1",
          "Kinh tế – Quản trị": "Kệ D · Tầng 1",
          "Y – Dược": "Kệ E · Tầng 1",
          "Nông nghiệp – Thủy sản": "Kệ F · Tầng 2",
          "Văn hóa Khmer Nam Bộ": "Kệ G · Tầng 2",
          "Ngoại ngữ": "Kệ H · Tầng 2",
          "Kỹ năng": "Kệ I · Tầng 2",
        };
        const palette = ["#234d82", "#1f6443", "#7a3b2e", "#5b3a70", "#245c6b", "#8a5a1f"];
        return r.transaction(() => {
          let added = 0,
            skipped = 0,
            createdCopies = 0;
          const addedIds = [];
          const seenInBatch = new Set();
          for (let idx = 0; idx < b.items.length; idx++) {
            const raw = b.items[idx] || {};
            const rowNum = idx + 1;
            const id = required(String(raw.id ?? ""), "mã đầu sách (dòng " + rowNum + ")", 40);
            if (!/^[A-Za-z0-9_-]+$/.test(id))
              throw new DomainError(
                "Dòng " + rowNum + ": mã đầu sách chỉ gồm chữ, số, dấu - và _.",
              );
            const key = id.toUpperCase();
            if (seenInBatch.has(key) || r.one("SELECT id FROM books WHERE id=?", id)) {
              skipped++;
              continue;
            }
            seenInBatch.add(key);
            const title = required(String(raw.title ?? ""), "tên sách (dòng " + rowNum + ")"),
              author = required(String(raw.author ?? ""), "tác giả (dòng " + rowNum + ")"),
              cat = required(String(raw.category ?? ""), "thể loại (dòng " + rowNum + ")"),
              publisher = required(String(raw.publisher ?? ""), "nhà xuất bản (dòng " + rowNum + ")"),
              year = int(raw.year, 1900, maxYear, "Năm xuất bản (dòng " + rowNum + ")");
            const isbn = String(raw.isbn ?? "")
              .replace(/[\s-]/g, "")
              .toUpperCase();
            if (isbn && !/^(\d{9}[\dX]|\d{13})$/.test(isbn))
              throw new DomainError("Dòng " + rowNum + ": ISBN phải gồm 10 hoặc 13 ký tự số.");
            const description =
              typeof raw.description === "string" ? raw.description.slice(0, 3000) : "";
            const color =
              typeof raw.color === "string" && /^#[0-9a-f]{6}$/i.test(raw.color.trim())
                ? raw.color.trim()
                : palette[added % palette.length];
            const copyQty = this.#hasValue(raw.initialCopies)
              ? int(raw.initialCopies, 0, 20, "Số bản sách (dòng " + rowNum + ")")
              : 1;
            const shelf =
              typeof raw.initialShelf === "string" && raw.initialShelf.trim()
                ? raw.initialShelf.trim().slice(0, 100)
                : zoneMap[cat] || "Kệ A · Tầng 1";
            r.run(
              "INSERT INTO books(id,title,author,category,publisher,year,description,color,active,isbn) VALUES (?,?,?,?,?,?,?,?,1,?)",
              id,
              title,
              author,
              cat,
              publisher,
              year,
              description,
              color,
              isbn,
            );
            for (let c = 1; c <= copyQty; c++) {
              r.run("INSERT INTO copies VALUES (?,?,?,'available')", id + "-" + c, id, shelf);
              createdCopies++;
            }
            added++;
            addedIds.push(id);
          }
          if (added > 0) {
            this.audit(
              a,
              "Nhập sách từ CSV",
              "Thêm " +
                added +
                " đầu sách (" +
                createdCopies +
                " bản sách)" +
                (skipped ? ", bỏ qua " + skipped + " mã trùng" : ""),
            );
          }
          return {
            added,
            skipped,
            createdCopies,
            addedIds,
            message:
              added > 0
                ? "Đã nhập thành công " +
                  added +
                  " đầu sách (" +
                  createdCopies +
                  " bản sách)" +
                  (skipped ? ", bỏ qua " + skipped + " mã đã tồn tại." : ".")
                : "Không có đầu sách mới nào được nhập (" +
                  skipped +
                  " mã đã tồn tại).",
          };
        });
      }
      case "password": {
        authorize(a, ["student", "librarian", "admin"]);
        const old = this.#password(b.oldPassword, "mật khẩu hiện tại"),
          next = this.#password(b.newPassword, "mật khẩu mới");
        if (next.length < 8)
          throw new DomainError("Mật khẩu mới tối thiểu 8 ký tự.");
        const record = r.one("SELECT * FROM accounts WHERE id=?", a.id);
        if (!record || !verifyPassword(old, record))
          throw new DomainError("Mật khẩu hiện tại không đúng.");
        const p = newPassword(next);
        r.transaction(() => {
          r.run(
            "UPDATE accounts SET password_hash=?,salt=? WHERE id=?",
            p.hash,
            p.salt,
            a.id,
          );
          this.audit(a, "Đổi mật khẩu", "Tài khoản cá nhân");
        });
        return { message: "Đã đổi mật khẩu." };
      }
      default:
        throw new DomainError("Thao tác không được hỗ trợ.");
    }
  }
}
