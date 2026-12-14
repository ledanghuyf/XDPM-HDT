import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync } from "node:fs";
import path from "node:path";
export class LibraryRepository {
  constructor(filename) {
    if (filename !== ":memory:")
      mkdirSync(path.dirname(filename), { recursive: true });
    this.db = new DatabaseSync(filename);
    this.db.exec(
      "PRAGMA foreign_keys=ON; PRAGMA busy_timeout=2500; PRAGMA journal_mode=WAL;",
    );
    this.db.exec(
      readFileSync(new URL("../database/schema.sql", import.meta.url), "utf8"),
    );
    this.#migrate();
  }
  #migrate() {
    // Dữ liệu từ bản cũ thiếu cột mới: bổ sung mà không xóa dữ liệu đã có.
    for (const [table, column, type] of [
      ["loan_items", "renewals", "INTEGER NOT NULL DEFAULT 0"],
      ["books", "isbn", "TEXT NOT NULL DEFAULT ''"],
      ["students", "locked_until", "TEXT"],
      ["students", "patron_type", "TEXT NOT NULL DEFAULT 'student'"],
    ])
      if (
        !this.all("PRAGMA table_info(" + table + ")").some(
          (c) => c.name === column,
        )
      )
        this.db.exec(
          "ALTER TABLE " + table + " ADD COLUMN " + column + " " + type,
        );
    // Nâng cấp trigger validate_borrow trên cơ sở dữ liệu cũ để hỗ trợ đa hình bạn đọc (student / lecturer).
    const borrowTrig = this.one(
      "SELECT sql FROM sqlite_master WHERE type='trigger' AND name='validate_borrow'",
    );
    if (borrowTrig && !borrowTrig.sql.includes("patron_type")) {
      this.db.exec(
        "DROP TRIGGER IF EXISTS validate_borrow;" +
          "CREATE TRIGGER validate_borrow BEFORE INSERT ON loan_items WHEN NEW.returned_at IS NULL AND NOT EXISTS(SELECT 1 FROM loan_items WHERE id=NEW.id) BEGIN " +
          "SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM copies c JOIN books b ON b.id=c.book_id WHERE c.id=NEW.copy_id AND c.status='available' AND b.active=1) THEN RAISE(ABORT,'COPY_UNAVAILABLE') END; " +
          "SELECT CASE WHEN COALESCE((SELECT s.status FROM students s JOIN loans l ON l.student_id=s.id WHERE l.id=NEW.loan_id),'')!='active' THEN RAISE(ABORT,'STUDENT_BLOCKED') END; " +
          "SELECT CASE WHEN (SELECT COUNT(*) FROM loan_items i JOIN loans l ON l.id=i.loan_id WHERE l.student_id=(SELECT student_id FROM loans WHERE id=NEW.loan_id) AND i.returned_at IS NULL)>=(CASE WHEN COALESCE((SELECT s.patron_type FROM students s JOIN loans l ON l.student_id=s.id WHERE l.id=NEW.loan_id),'student')='lecturer' THEN MAX(COALESCE(CAST((SELECT value FROM settings WHERE key='maxBooks') AS INTEGER),3)*2,6) ELSE COALESCE(CAST((SELECT value FROM settings WHERE key='maxBooks') AS INTEGER),3) END) THEN RAISE(ABORT,'LIMIT_EXCEEDED') END; " +
          "SELECT CASE WHEN EXISTS(SELECT 1 FROM loan_items i JOIN loans l ON l.id=i.loan_id WHERE l.student_id=(SELECT student_id FROM loans WHERE id=NEW.loan_id) AND i.returned_at IS NULL AND i.due_at<date('now','+7 hours')) THEN RAISE(ABORT,'OVERDUE_BOOKS') END; " +
          "END;",
      );
    }
    // Nâng cấp trigger validate_return trên cơ sở dữ liệu cũ để hỗ trợ trạng thái trả 'lost'.
    const trig = this.one(
      "SELECT sql FROM sqlite_master WHERE type='trigger' AND name='validate_return'",
    );
    if (trig && !trig.sql.includes("'lost'")) {
      this.db.exec(
        "DROP TRIGGER IF EXISTS validate_return;" +
          "CREATE TRIGGER validate_return BEFORE UPDATE OF returned_at ON loan_items BEGIN SELECT CASE WHEN OLD.returned_at IS NOT NULL OR NEW.returned_at IS NULL OR NEW.returned_at<(SELECT borrowed_at FROM loans WHERE id=NEW.loan_id) OR COALESCE(NEW.return_condition,'') NOT IN ('available','damaged','lost') THEN RAISE(ABORT,'INVALID_RETURN') END; END;",
      );
    }
    // Nâng cấp cơ sở dữ liệu cũ với các tham số cấu hình mới (không ghi đè cấu hình đã có).
    if (this.one("SELECT value FROM settings WHERE key='seeded'")) {
      for (const [key, value] of [
        ["finePerDay", "2000"],
        ["maxRenewals", "1"],
        ["reservationHoldDays", "3"],
        ["overdueLockDays", "10"],
        ["lockMonths", "6"],
        ["requestHoldDays", "3"],
        ["maxUnpaidFine", "50000"],
      ])
        this.run("INSERT OR IGNORE INTO settings VALUES (?,?)", key, value);
    }
  }
  backupTo(filePath) {
    const escaped = String(filePath).replace(/'/g, "''");
    this.db.exec("VACUUM INTO '" + escaped + "'");
  }
  one(sql, ...values) {
    return this.db.prepare(sql).get(...values);
  }
  all(sql, ...values) {
    return this.db.prepare(sql).all(...values);
  }
  run(sql, ...values) {
    return this.db.prepare(sql).run(...values);
  }
  transaction(fn) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      this.db.exec("COMMIT");
      return result;
    } catch (e) {
      try {
        this.db.exec("ROLLBACK");
      } catch {
        // Giao dịch đã được hoàn tác trước đó.
      }
      throw e;
    }
  }
  close() {
    this.db.close();
  }
}
