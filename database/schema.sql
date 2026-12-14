PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS students(id TEXT PRIMARY KEY,name TEXT NOT NULL,class_name TEXT NOT NULL,faculty TEXT NOT NULL,email TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'active',locked_until TEXT,patron_type TEXT NOT NULL DEFAULT 'student');
CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,username TEXT NOT NULL UNIQUE,name TEXT NOT NULL,role TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'active',password_hash TEXT NOT NULL,salt TEXT NOT NULL,student_id TEXT UNIQUE REFERENCES students(id),created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS books(id TEXT PRIMARY KEY,title TEXT NOT NULL,author TEXT NOT NULL,category TEXT NOT NULL,publisher TEXT NOT NULL,year INTEGER NOT NULL,description TEXT NOT NULL,color TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,isbn TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS copies(id TEXT PRIMARY KEY,book_id TEXT NOT NULL REFERENCES books(id),shelf TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'available');
CREATE TABLE IF NOT EXISTS loans(id TEXT PRIMARY KEY,student_id TEXT NOT NULL REFERENCES students(id),staff_id TEXT NOT NULL REFERENCES accounts(id),borrowed_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS loan_items(id TEXT PRIMARY KEY,loan_id TEXT NOT NULL REFERENCES loans(id),copy_id TEXT NOT NULL REFERENCES copies(id),due_at TEXT NOT NULL,returned_at TEXT,received_by TEXT REFERENCES accounts(id),return_condition TEXT,renewals INTEGER NOT NULL DEFAULT 0);
CREATE UNIQUE INDEX IF NOT EXISTS active_copy_unique ON loan_items(copy_id) WHERE returned_at IS NULL;
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES accounts(id),expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS audits(id TEXT PRIMARY KEY,account_id TEXT NOT NULL,action TEXT NOT NULL,detail TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TRIGGER IF NOT EXISTS validate_borrow BEFORE INSERT ON loan_items WHEN NEW.returned_at IS NULL AND NOT EXISTS(SELECT 1 FROM loan_items WHERE id=NEW.id)
BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM copies c JOIN books b ON b.id=c.book_id WHERE c.id=NEW.copy_id AND c.status='available' AND b.active=1) THEN RAISE(ABORT,'COPY_UNAVAILABLE') END;
 SELECT CASE WHEN COALESCE((SELECT s.status FROM students s JOIN loans l ON l.student_id=s.id WHERE l.id=NEW.loan_id),'')!='active' THEN RAISE(ABORT,'STUDENT_BLOCKED') END;
 SELECT CASE WHEN (SELECT COUNT(*) FROM loan_items i JOIN loans l ON l.id=i.loan_id WHERE l.student_id=(SELECT student_id FROM loans WHERE id=NEW.loan_id) AND i.returned_at IS NULL)>=(CASE WHEN COALESCE((SELECT s.patron_type FROM students s JOIN loans l ON l.student_id=s.id WHERE l.id=NEW.loan_id),'student')='lecturer' THEN MAX(COALESCE(CAST((SELECT value FROM settings WHERE key='maxBooks') AS INTEGER),3)*2,6) ELSE COALESCE(CAST((SELECT value FROM settings WHERE key='maxBooks') AS INTEGER),3) END) THEN RAISE(ABORT,'LIMIT_EXCEEDED') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM loan_items i JOIN loans l ON l.id=i.loan_id WHERE l.student_id=(SELECT student_id FROM loans WHERE id=NEW.loan_id) AND i.returned_at IS NULL AND i.due_at<date('now','+7 hours')) THEN RAISE(ABORT,'OVERDUE_BOOKS') END;
END;
CREATE TRIGGER IF NOT EXISTS mark_borrowed AFTER INSERT ON loan_items WHEN NEW.returned_at IS NULL BEGIN UPDATE copies SET status='borrowed' WHERE id=NEW.copy_id; END;
CREATE TRIGGER IF NOT EXISTS validate_return BEFORE UPDATE OF returned_at ON loan_items BEGIN SELECT CASE WHEN OLD.returned_at IS NOT NULL OR NEW.returned_at IS NULL OR NEW.returned_at<(SELECT borrowed_at FROM loans WHERE id=NEW.loan_id) OR COALESCE(NEW.return_condition,'') NOT IN ('available','damaged','lost') THEN RAISE(ABORT,'INVALID_RETURN') END; END;
CREATE TRIGGER IF NOT EXISTS mark_returned AFTER UPDATE OF returned_at ON loan_items WHEN NEW.returned_at IS NOT NULL BEGIN UPDATE copies SET status=NEW.return_condition WHERE id=NEW.copy_id; END;
CREATE TRIGGER IF NOT EXISTS protect_borrowed_copy BEFORE UPDATE OF status ON copies WHEN NEW.status!='borrowed' AND EXISTS(SELECT 1 FROM loan_items WHERE copy_id=OLD.id AND returned_at IS NULL) BEGIN SELECT RAISE(ABORT,'COPY_UNAVAILABLE'); END;
CREATE TABLE IF NOT EXISTS borrow_requests(
 id TEXT PRIMARY KEY,student_id TEXT NOT NULL REFERENCES students(id),book_id TEXT NOT NULL REFERENCES books(id),
 status TEXT NOT NULL CHECK(status IN ('pending','fulfilled','declined','cancelled')),created_at TEXT NOT NULL,
 resolved_at TEXT,resolved_by TEXT REFERENCES accounts(id),loan_id TEXT UNIQUE REFERENCES loans(id),note TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS one_pending_request ON borrow_requests(student_id,book_id) WHERE status='pending';
CREATE INDEX IF NOT EXISTS requests_by_student ON borrow_requests(student_id,created_at);
CREATE TABLE IF NOT EXISTS reservations(
 id TEXT PRIMARY KEY,student_id TEXT NOT NULL REFERENCES students(id),book_id TEXT NOT NULL REFERENCES books(id),
 status TEXT NOT NULL CHECK(status IN ('waiting','ready','fulfilled','cancelled','expired')),created_at TEXT NOT NULL,
 ready_at TEXT,expires_at TEXT,resolved_at TEXT,resolved_by TEXT REFERENCES accounts(id),loan_id TEXT UNIQUE REFERENCES loans(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_reservation ON reservations(student_id,book_id) WHERE status IN ('waiting','ready');
CREATE INDEX IF NOT EXISTS reservations_by_book ON reservations(book_id,status,created_at);
CREATE TABLE IF NOT EXISTS fines(
 id TEXT PRIMARY KEY,student_id TEXT NOT NULL REFERENCES students(id),loan_item_id TEXT REFERENCES loan_items(id),
 amount INTEGER NOT NULL CHECK(amount>=0),reason TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('unpaid','paid','waived')) DEFAULT 'unpaid',
 created_at TEXT NOT NULL,paid_at TEXT,handled_by TEXT REFERENCES accounts(id),note TEXT
);
CREATE INDEX IF NOT EXISTS fines_by_student ON fines(student_id,status);
CREATE TABLE IF NOT EXISTS favorites(
 account_id TEXT NOT NULL REFERENCES accounts(id),book_id TEXT NOT NULL REFERENCES books(id),
 created_at TEXT NOT NULL,PRIMARY KEY(account_id,book_id)
);
CREATE TABLE IF NOT EXISTS reviews(
 id TEXT PRIMARY KEY,book_id TEXT NOT NULL REFERENCES books(id),account_id TEXT NOT NULL REFERENCES accounts(id),
 rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),comment TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL,updated_at TEXT NOT NULL,UNIQUE(book_id,account_id)
);
CREATE INDEX IF NOT EXISTS reviews_by_book ON reviews(book_id,updated_at DESC);
CREATE TABLE IF NOT EXISTS notifications(
 id TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES accounts(id),type TEXT NOT NULL DEFAULT 'info',
 title TEXT NOT NULL,message TEXT NOT NULL,link_view TEXT,is_read INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS notifications_by_account ON notifications(account_id,is_read,created_at DESC);
