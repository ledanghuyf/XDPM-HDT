import { newPassword } from "./security.mjs";
import { today, addDays } from "./domain.mjs";
export const sampleBooks = [
  [
    "B001",
    "Introduction to Algorithms (4th ed.)",
    "Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, Clifford Stein",
    "Công nghệ thông tin",
    "MIT Press",
    2022,
    "Giáo trình kinh điển về thiết kế và phân tích thuật toán: sắp xếp, cấu trúc dữ liệu, đồ thị, quy hoạch động.",
    "#1d3f8f",
    "9780262046305",
  ],
  [
    "B002",
    "Clean Code",
    "Robert C. Martin",
    "Công nghệ thông tin",
    "Prentice Hall",
    2008,
    "Nguyên tắc viết mã dễ đọc, dễ bảo trì: đặt tên, hàm, xử lý lỗi, kiểm thử đơn vị và tái cấu trúc.",
    "#2b3440",
    "9780132350884",
  ],
  [
    "B003",
    "Design Patterns: Elements of Reusable Object-Oriented Software",
    "Erich Gamma, Richard Helm, Ralph Johnson, John Vlissides",
    "Công nghệ thông tin",
    "Addison-Wesley",
    1994,
    "23 mẫu thiết kế hướng đối tượng kinh điển; tài liệu tham khảo cho học phần Xây dựng phần mềm hướng đối tượng.",
    "#7a2f2f",
    "9780201633610",
  ],
  [
    "B004",
    "Database System Concepts (7th ed.)",
    "Abraham Silberschatz, Henry F. Korth, S. Sudarshan",
    "Công nghệ thông tin",
    "McGraw-Hill",
    2019,
    "Mô hình quan hệ, SQL, thiết kế cơ sở dữ liệu, chỉ mục, giao dịch và điều khiển đồng thời.",
    "#0f5c6e",
    "9780078022159",
  ],
  [
    "B005",
    "Principles of Economics (9th ed.)",
    "N. Gregory Mankiw",
    "Kinh tế – Quản trị",
    "Cengage Learning",
    2020,
    "Nhập môn kinh tế học vi mô và vĩ mô: cung cầu, thị trường, lạm phát và tăng trưởng.",
    "#b5762a",
    "9780357038314",
  ],
  [
    "B006",
    "Thinking, Fast and Slow",
    "Daniel Kahneman",
    "Kỹ năng",
    "Farrar, Straus and Giroux",
    2011,
    "Hai hệ thống tư duy nhanh và chậm cùng các thiên kiến nhận thức khi ra quyết định.",
    "#6b5a3a",
    "9780374275631",
  ],
  [
    "B007",
    "English Grammar in Use (5th ed.)",
    "Raymond Murphy",
    "Ngoại ngữ",
    "Cambridge University Press",
    2019,
    "Ngữ pháp tiếng Anh trình độ trung cấp; mỗi bài gồm phần giải thích và bài tập thực hành.",
    "#a3243b",
    "9781108457651",
  ],
  [
    "B008",
    "Computer Networking: A Top-Down Approach (8th ed., Global Edition)",
    "James F. Kurose, Keith W. Ross",
    "Công nghệ thông tin",
    "Pearson",
    2021,
    "Mạng máy tính từ tầng ứng dụng trở xuống: HTTP, TCP/IP, định tuyến, mạng không dây và bảo mật.",
    "#24527a",
    "9781292405469",
  ],
  [
    "B009",
    "Toán học cao cấp, Tập 1: Đại số và Hình học giải tích",
    "Nguyễn Đình Trí, Tạ Văn Đĩnh, Nguyễn Hồ Quỳnh",
    "Khoa học cơ bản",
    "NXB Giáo dục",
    2007,
    "Tập hợp, số phức, ma trận, định thức, hệ phương trình tuyến tính, không gian véc tơ và ánh xạ tuyến tính.",
    "#3d5a2a",
    "",
  ],
  [
    "B010",
    "How to Read a Book",
    "Mortimer J. Adler, Charles Van Doren",
    "Kỹ năng",
    "Simon & Schuster",
    1972,
    "Phương pháp đọc chủ động theo bốn cấp độ, hữu ích khi đọc giáo trình và tài liệu nghiên cứu.",
    "#8a5a1f",
    "9780671212094",
  ],
  [
    "B011",
    "Operating System Concepts (10th ed.)",
    "Abraham Silberschatz, Peter Baer Galvin, Greg Gagne",
    "Công nghệ thông tin",
    "Wiley",
    2018,
    "Tiến trình, luồng, lập lịch CPU, đồng bộ hóa, quản lý bộ nhớ và hệ thống tập tin.",
    "#3a4f8c",
    "9781119456339",
  ],
  [
    "B012",
    "Calculus: Early Transcendentals (9th ed.)",
    "James Stewart, Daniel Clegg, Saleem Watson",
    "Khoa học cơ bản",
    "Cengage Learning",
    2020,
    "Giới hạn, đạo hàm, tích phân, chuỗi và giải tích nhiều biến.",
    "#9b3d22",
    "9781337613927",
  ],
  [
    "B013",
    "Giáo trình Triết học Mác - Lênin (Dành cho bậc đại học hệ không chuyên lý luận chính trị)",
    "Bộ Giáo dục và Đào tạo",
    "Lý luận chính trị",
    "NXB Chính trị quốc gia Sự thật",
    2021,
    "Giáo trình của học phần Triết học Mác - Lênin trong chương trình đào tạo đại học; gồm 3 chương, 495 trang.",
    "#a11d21",
    "",
  ],
  [
    "B014",
    "Giáo trình Kinh tế chính trị Mác - Lênin (Dành cho bậc đại học hệ không chuyên lý luận chính trị)",
    "Bộ Giáo dục và Đào tạo; Ngô Tuấn Nghĩa (chủ biên)",
    "Lý luận chính trị",
    "NXB Chính trị quốc gia Sự thật",
    2021,
    "Giáo trình của học phần Kinh tế chính trị Mác - Lênin dành cho sinh viên các ngành.",
    "#8c1a1f",
    "",
  ],
  [
    "B015",
    "Marketing Management (15th ed.)",
    "Philip Kotler, Kevin Lane Keller",
    "Kinh tế – Quản trị",
    "Pearson",
    2015,
    "Quản trị marketing: nghiên cứu thị trường, định vị, thương hiệu, giá và kênh phân phối.",
    "#b0472a",
    "9780133856460",
  ],
  [
    "B016",
    "Guyton and Hall Textbook of Medical Physiology (14th ed.)",
    "John E. Hall, Michael E. Hall",
    "Y – Dược",
    "Elsevier",
    2020,
    "Sinh lý học y khoa: tế bào, tim mạch, hô hấp, thận, thần kinh và nội tiết.",
    "#1f6f78",
    "9780323597128",
  ],
  [
    "B017",
    "Basic & Clinical Pharmacology (14th ed.)",
    "Bertram G. Katzung",
    "Y – Dược",
    "McGraw-Hill Education",
    2018,
    "Dược lý cơ bản và lâm sàng: dược động học, dược lực học và các nhóm thuốc.",
    "#2a7a5a",
    "9781259641152",
  ],
  [
    "B018",
    "Gray's Anatomy for Students (4th ed.)",
    "Richard L. Drake, A. Wayne Vogl, Adam W. M. Mitchell",
    "Y – Dược",
    "Elsevier",
    2019,
    "Giải phẫu học theo vùng cơ thể, kèm hình minh họa và liên hệ lâm sàng.",
    "#7d2e46",
    "9780323393041",
  ],
  [
    "B019",
    "Campbell Biology (12th ed.)",
    "Lisa A. Urry, Michael L. Cain, Steven A. Wasserman, Peter V. Minorsky, Rebecca B. Orr",
    "Khoa học cơ bản",
    "Pearson",
    2020,
    "Sinh học đại cương: tế bào, di truyền, tiến hóa, sinh lý và sinh thái học.",
    "#2f6b3a",
    "9780135188743",
  ],
  [
    "B020",
    "Aquaculture: Farming Aquatic Animals and Plants (3rd ed.)",
    "John S. Lucas, Paul C. Southgate, Craig S. Tucker",
    "Nông nghiệp – Thủy sản",
    "Wiley-Blackwell",
    2019,
    "Nuôi trồng thủy sản: chất lượng nước, dinh dưỡng, sinh sản, dịch bệnh và các đối tượng nuôi chính.",
    "#0e6b8a",
    "",
  ],
  [
    "B021",
    "Phật giáo Nam tông trong văn hóa Khmer Nam Bộ (Trường hợp tỉnh Trà Vinh)",
    "Trang Thiếu Hùng",
    "Văn hóa Khmer Nam Bộ",
    "NXB Khoa học xã hội",
    2020,
    "Vai trò và ảnh hưởng của Phật giáo Nam tông trong đời sống văn hóa người Khmer Nam Bộ, nghiên cứu trường hợp tỉnh Trà Vinh.",
    "#c47f12",
    "",
  ],
];
// Khu kệ theo chuyên ngành, giống cách thư viện chia kho mở.
export const shelfZones = {
  "Lý luận chính trị": "A",
  "Khoa học cơ bản": "B",
  "Công nghệ thông tin": "C",
  "Kinh tế – Quản trị": "D",
  "Y – Dược": "E",
  "Nông nghiệp – Thủy sản": "F",
  "Văn hóa Khmer Nam Bộ": "G",
  "Ngoại ngữ": "H",
  "Kỹ năng": "K",
};
function seedV2Showcase(r) {
  // Chuẩn hóa tên thương hiệu chung nếu dữ liệu mẫu bản cũ đã từng được tạo trước đó.
  r.run(
    "UPDATE notifications SET title='Chào mừng đến Thư viện Đại học' WHERE id='TB001' AND title<>'Chào mừng đến Thư viện Đại học'",
  );
  r.run(
    "UPDATE reviews SET comment='Giáo trình chuẩn mực cho môn Cấu trúc dữ liệu & Giải thuật, ví dụ giả mã rất rõ ràng.' WHERE id='RV001' AND created_at=updated_at AND comment<>'Giáo trình chuẩn mực cho môn Cấu trúc dữ liệu & Giải thuật, ví dụ giả mã rất rõ ràng.'",
  );
  r.run(
    "UPDATE reviews SET comment='Tư liệu nghiên cứu quý giá về bản sắc văn hóa Khmer Nam Bộ và đời sống Phật giáo Nam tông.' WHERE id='RV004' AND created_at=updated_at AND comment<>'Tư liệu nghiên cứu quý giá về bản sắc văn hóa Khmer Nam Bộ và đời sống Phật giáo Nam tông.'",
  );
  if (r.one("SELECT value FROM settings WHERE key='seeded_v2'")) return;
  const now = new Date().toISOString();
  const hasAcc = (id) => !!r.one("SELECT id FROM accounts WHERE id=?", id);
  const hasBook = (id) => !!r.one("SELECT id FROM books WHERE id=?", id);
  for (const [id, bookId, accId, rating, comment] of [
    [
      "RV001",
      "B001",
      "A1",
      5,
      "Giáo trình chuẩn mực cho môn Cấu trúc dữ liệu & Giải thuật, ví dụ giả mã rất rõ ràng.",
    ],
    [
      "RV002",
      "B003",
      "A4",
      5,
      "Tài liệu gối đầu giường cho học phần Xây dựng phần mềm hướng đối tượng, giúp hiểu sâu 23 mẫu thiết kế.",
    ],
    [
      "RV003",
      "B002",
      "A1",
      5,
      "Rất thực tế để cải thiện chất lượng mã nguồn trước khi làm đồ án cuối kỳ.",
    ],
    [
      "RV004",
      "B021",
      "A4",
      5,
      "Tư liệu nghiên cứu quý giá về bản sắc văn hóa Khmer Nam Bộ và đời sống Phật giáo Nam tông.",
    ],
  ]) {
    if (hasAcc(accId) && hasBook(bookId))
      r.run(
        "INSERT OR IGNORE INTO reviews(id,book_id,account_id,rating,comment,created_at,updated_at) VALUES (?,?,?,?,?,?,?)",
        id,
        bookId,
        accId,
        rating,
        comment,
        now,
        now,
      );
  }
  for (const [accId, bookId] of [
    ["A1", "B003"],
    ["A1", "B021"],
    ["A4", "B001"],
  ]) {
    if (hasAcc(accId) && hasBook(bookId))
      r.run("INSERT OR IGNORE INTO favorites VALUES (?,?,?)", accId, bookId, now);
  }
  if (hasAcc("A1"))
    r.run(
      "INSERT OR IGNORE INTO notifications(id,account_id,type,title,message,link_view,is_read,created_at) VALUES (?,?,?,?,?,?,0,?)",
      "TB001",
      "A1",
      "info",
      "Chào mừng đến Thư viện Đại học",
      "Bạn có thể tra cứu sách, mượn sách 1 chạm, đặt trước sách đã hết và gia hạn trực tuyến ngay trên cổng thư viện.",
      "catalog",
      now,
    );
  r.run("INSERT OR IGNORE INTO settings VALUES ('seeded_v2','1')");
}

function seedV3Patrons(r) {
  if (r.one("SELECT value FROM settings WHERE key='seeded_v3'")) return;
  r.run(
    "INSERT OR IGNORE INTO students(id,name,class_name,faculty,email,status,locked_until,patron_type) VALUES ('GV001','TS. Trần Hoàng Nam','Bộ môn Kỹ thuật phần mềm','Công nghệ thông tin','hoangnam@example.edu.vn','active',NULL,'lecturer')",
  );
  r.run("INSERT OR IGNORE INTO settings VALUES ('seeded_v3','1')");
}

export function seed(r) {
  if (r.one("SELECT value FROM settings WHERE key='seeded'")) {
    r.transaction(() => {
      seedV2Showcase(r);
      seedV3Patrons(r);
    });
    return;
  }
  r.transaction(() => {
    for (const s of [
      [
        "SV001",
        "Lê Đăng Huy",
        "CNTT K23A",
        "Công nghệ thông tin",
        "huy@example.edu.vn",
        "active",
      ],
      [
        "SV002",
        "Nguyễn Minh Anh",
        "CNTT K23B",
        "Công nghệ thông tin",
        "minhanh@example.edu.vn",
        "active",
      ],
      [
        "SV003",
        "Trần Thu Hà",
        "KT K24A",
        "Kinh tế",
        "thuha@example.edu.vn",
        "active",
      ],
      [
        "SV004",
        "Phạm Quốc Bảo",
        "NN K24B",
        "Ngoại ngữ",
        "bao@example.edu.vn",
        "blocked",
      ],
      [
        "SV005",
        "Võ Gia Hân",
        "CNTT K24A",
        "Công nghệ thông tin",
        "han@example.edu.vn",
        "active",
      ],
    ])
      r.run(
        "INSERT INTO students(id,name,class_name,faculty,email,status,locked_until) VALUES (?,?,?,?,?,?,?)",
        ...s,
        null,
      );
    for (const [id, u, n, role, s] of [
      ["A1", "sinhvien", "Lê Đăng Huy", "student", "SV001"],
      ["A2", "thuthu", "Nguyễn Thanh Lan", "librarian", null],
      ["A3", "admin", "Quản trị thư viện", "admin", null],
      ["A4", "minhanh", "Nguyễn Minh Anh", "student", "SV002"],
    ]) {
      const p = newPassword("Demo@2026");
      r.run(
        "INSERT INTO accounts VALUES (?,?,?,?,'active',?,?,?,?)",
        id,
        u,
        n,
        role,
        p.hash,
        p.salt,
        s,
        new Date().toISOString(),
      );
    }
    r.run(
      "INSERT INTO settings VALUES ('maxBooks','3'),('loanDays','14'),('finePerDay','2000'),('maxRenewals','1'),('reservationHoldDays','3'),('overdueLockDays','10'),('lockMonths','6'),('requestHoldDays','3'),('maxUnpaidFine','50000')",
    );
    for (const b of sampleBooks) {
      r.run(
        "INSERT INTO books(id,title,author,category,publisher,year,description,color,isbn,active) VALUES (?,?,?,?,?,?,?,?,?,1)",
        ...b,
      );
      for (let i = 1; i <= 3; i++)
        r.run(
          "INSERT INTO copies VALUES (?,?,?,'available')",
          b[0] + "-" + i,
          b[0],
          "Kệ " + shelfZones[b[3]] + " · Tầng " + i,
        );
    }
    for (const [id, s, ago, c, item] of [
      ["PM001", "SV001", 6, "B001-1", "CT001"],
      ["PM002", "SV003", 17, "B005-1", "CT002"],
      ["PM003", "SV002", 5, "B003-1", "CT003"],
    ]) {
      r.run(
        "INSERT INTO loans VALUES (?,?,'A2',?)",
        id,
        s,
        addDays(today(), -ago),
      );
      r.run(
        "INSERT INTO loan_items(id,loan_id,copy_id,due_at) VALUES (?,?,?,?)",
        item,
        id,
        c,
        addDays(today(), 14 - ago),
      );
    }
    r.run(
      "INSERT INTO loans VALUES ('PM004','SV001','A2',?)",
      addDays(today(), -25),
    );
    r.run(
      "INSERT INTO loan_items(id,loan_id,copy_id,due_at,returned_at,received_by,return_condition) VALUES ('CT004','PM004','B007-1',?,?,'A2','available')",
      addDays(today(), -11),
      addDays(today(), -13),
    );
    r.run("UPDATE copies SET status='damaged' WHERE id='B012-3'");
    r.run("INSERT INTO settings VALUES ('seeded','1')");
    seedV2Showcase(r);
    seedV3Patrons(r);
  });
}
