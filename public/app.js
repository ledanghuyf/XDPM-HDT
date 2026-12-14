const $ = (s) => document.querySelector(s);
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
      c
      ],
  );
const fold = (s) =>
  String(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
const fmt = (s) =>
  s
    ? new Date(s + "T12:00:00").toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    })
    : "—";
const fmtDateTime = (s) =>
  s
    ? new Date(s).toLocaleString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
    : "—";
const money = (v) =>
  new Intl.NumberFormat("vi-VN").format(Math.max(0, Math.round(Number(v) || 0))) +
  " đ";
const days = (due, end) =>
  Math.max(
    0,
    Math.round(
      (Date.parse((end || D.today) + "T12:00Z") - Date.parse(due + "T12:00Z")) /
      86400000,
    ),
  );
const estimatedFine = (item) =>
  !item.returned_at && item.due_at < D.today
    ? days(item.due_at) * (D.settings.finePerDay || 0)
    : 0;

const shelfZones = [
  ["A", "Lý luận chính trị"],
  ["B", "Khoa học cơ bản"],
  ["C", "Công nghệ thông tin"],
  ["D", "Kinh tế – Quản trị"],
  ["E", "Y – Dược"],
  ["F", "Nông nghiệp – Thủy sản"],
  ["G", "Văn hóa Khmer Nam Bộ"],
  ["H", "Ngoại ngữ"],
  ["K", "Kỹ năng"],
];
const roleName = {
  student: "Sinh viên",
  librarian: "Thủ thư",
  admin: "Quản trị viên",
};
const statusName = {
  active: "Hoạt động",
  blocked: "Bị khóa",
  available: "Sẵn có",
  borrowed: "Đang mượn",
  damaged: "Hỏng",
  lost: "Mất",
  inactive: "Ngừng sử dụng",
};
const labels = {
  overview: "Tổng quan",
  catalog: "Tra cứu sách",
  mybooks: "Sách của tôi",
  favorites: "Sách yêu thích",
  requests: "Yêu cầu & Đặt trước",
  fines: "Phí phạt",
  books: "Kho sách",
  students: "Sinh viên & Phạt",
  circulation: "Quầy Mượn & Trả",
  reports: "Thống kê & Nhật ký",
  accounts: "Tài khoản",
  rules: "Cấu hình & Giao diện",
  profile: "Thẻ & Hồ sơ",
  guide: "Hướng dẫn",
};
const viewLabel = (v) =>
  v === "reports" && role() === "librarian"
    ? "Thống kê"
    : labels[v] || (["librarian", "admin"].includes(role()) ? "Tổng quan" : "Tra cứu sách");
const DEFAULT_SITE = {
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
const SITE_PRESETS = [
  { name: "Xanh học thuật", brand: "#1d4f91", accent: "#c88e2b" },
  { name: "Xanh rêu thư viện", brand: "#245c4b", accent: "#c48a2c" },
  { name: "Nâu gụ cổ điển", brand: "#6b472d", accent: "#b8822d" },
  { name: "Chàm đêm hiện đại", brand: "#314b6e", accent: "#c28836" },
];
const paths = {
  book: '<path d="M12 6C8 3 5 3 2 4v15c3-1 6-1 10 2 4-3 7-3 10-2V4c-3-1-6-1-10 2zm0 0v15"/>',
  search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  dashboard:
    '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  users:
    '<circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6m2 5a5 5 0 0 1 3 5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
  arrows: '<path d="M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4"/>',
  chart: '<path d="M3 3v18h18M7 16v-5m5 5V6m5 10v-8"/>',
  check: '<path d="m5 12 4 4L20 5"/>',
  arrow: '<path d="M7 17 17 7M7 7h10v10"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  out: '<path d="M9 3H3v18h6m5-15 6 6-6 6m-7-6h13"/>',
  shield:
    '<path d="M12 3 3 7v6c0 5 9 8 9 8s9-3 9-8V7z"/><path d="m8 12 3 3 5-6"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  settings:
    '<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>',
  heart:
    '<path d="M12 20.5s-7.5-4.7-9.5-9.2C1.2 8.2 3.3 4.5 6.8 4.5c2.1 0 3.7 1.1 5.2 2.9 1.5-1.8 3.1-2.9 5.2-2.9 3.5 0 5.6 3.7 4.3 6.8-2 4.5-9.5 9.2-9.5 9.2z"/>',
  bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  bag: '<path d="M6 7h12l1 13H5L6 7z"/><path d="M9 7V6a3 3 0 0 1 6 0v1"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  print:
    '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="7"/>',
  coin: '<circle cx="12" cy="12" r="9"/><path d="M14.5 9.5a2.5 2.5 0 0 0-5 0c0 2 5 1.5 5 4a2.5 2.5 0 0 1-5 0M12 6v12"/>',
  barcode:
    '<path d="M3 5v14M7 5v14M10 5v14M14 5v14M17 5v14M21 5v14"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1z"/>',
  pin: '<path d="M12 21s-6-5.5-6-10a6 6 0 1 1 12 0c0 4.5-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>',
  up: '<path d="m18 15-6-6-6 6"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
};
function icon(name, size = 18) {
  return (
    '<svg width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (paths[name] || paths.book) +
    "</svg>"
  );
}
function brandEmblem(size = 26) {
  return (
    '<svg width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 48 48" aria-hidden="true">' +
    '<path d="M24 6l4 5.5h-8L24 6z" fill="#ffd67a"/>' +
    '<path d="M24 15c-5-3.4-10.5-3.6-15.5-2.3v20.6c5-1.3 10.5-1.1 15.5 2.3 5-3.4 10.5-3.6 15.5-2.3V12.7c-5-1.3-10.5-1.1-15.5 2.3zm0 0v20.6" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<rect x="9" y="40" width="30" height="3" rx="1.5" fill="#f5b942"/>' +
    "</svg>"
  );
}
const CODE39_MAP = {
  0: "nnnwwnwnn",
  1: "wnnwnnnnw",
  2: "nnwwnnnnw",
  3: "wnwwnnnnn",
  4: "nnnwwnnnw",
  5: "wnnwwnnnn",
  6: "nnwwwnnnn",
  7: "nnnwnnwnw",
  8: "wnnwnnwnn",
  9: "nnwwnnwnn",
  A: "wnnnnwnnw",
  B: "nnwnnwnnw",
  C: "wnwnnwnnn",
  D: "nnnnwwnnw",
  E: "wnnnwwnnn",
  F: "nnwnwwnnn",
  G: "nnnnnwwnw",
  H: "wnnnnwwnn",
  I: "nnwnnwwnn",
  J: "nnnnwwwnn",
  K: "wnnnnnnww",
  L: "nnwnnnnww",
  M: "wnwnnnnwn",
  N: "nnnnwnnww",
  O: "wnnnwnnwn",
  P: "nnwnwnnwn",
  Q: "nnnnnnwww",
  R: "wnnnnnwwn",
  S: "nnwnnnwwn",
  T: "nnnnwnwwn",
  U: "wwnnnnnnw",
  V: "nwwnnnnnw",
  W: "wwwnnnnnn",
  X: "nwnnwnnnw",
  Y: "wwnnwnnnn",
  Z: "nwwnwnnnn",
  "-": "nwnnnnwnw",
  ".": "wwnnnnwnn",
  " ": "nwwnnnwnn",
  $: "nwnwnwnnn",
  "/": "nwnwnnnwn",
  "+": "nwnnnwnwn",
  "%": "nnnwnwnwn",
  "*": "nwnnwnwnn",
};
function barcodeSvg(code) {
  const clean =
    String(code || "LIB000")
      .toUpperCase()
      .replace(/[^0-9A-Z\-. $/+%]/g, "-")
      .slice(0, 28) || "LIB000";
  const encoded = "*" + clean + "*";
  const NARROW = 1.5;
  const WIDE = 3.75;
  const HEIGHT = 34;
  const QUIET = 10;
  let x = QUIET;
  const bars = [];
  for (let i = 0; i < encoded.length; i++) {
    const pattern = CODE39_MAP[encoded[i]] || CODE39_MAP["-"];
    for (let j = 0; j < 9; j++) {
      const w = pattern[j] === "w" ? WIDE : NARROW;
      if (j % 2 === 0) {
        bars.push(
          '<rect x="' +
            x.toFixed(2) +
            '" y="0" width="' +
            w.toFixed(2) +
            '" height="' +
            HEIGHT +
            '" fill="#111827"/>',
        );
      }
      x += w;
    }
    if (i < encoded.length - 1) x += NARROW;
  }
  const totalW = Math.ceil(x + QUIET);
  return (
    '<svg class="code39-svg" width="' +
    Math.min(220, totalW) +
    '" height="' +
    HEIGHT +
    '" viewBox="0 0 ' +
    totalW +
    " " +
    HEIGHT +
    '" role="img" aria-label="Mã vạch Code 39: ' +
    esc(clean) +
    '">' +
    bars.join("") +
    "</svg>"
  );
}

const navIcon = {
  overview: "dashboard",
  catalog: "search",
  mybooks: "book",
  favorites: "heart",
  requests: "arrows",
  fines: "coin",
  books: "book",
  students: "users",
  circulation: "arrows",
  reports: "chart",
  accounts: "shield",
  rules: "settings",
  profile: "card",
  guide: "info",
};

let D = {
  account: null,
  books: [],
  copies: [],
  students: [],
  loans: [],
  requests: [],
  reservations: [],
  fines: [],
  reviews: [],
  favorites: [],
  notifications: [],
  accounts: [],
  audits: [],
  settings: {
    maxBooks: 3,
    loanDays: 14,
    maxRenewals: 1,
    finePerDay: 2000,
    reservationHoldDays: 3,
    overdueLockDays: 10,
    lockMonths: 6,
    requestHoldDays: 3,
    maxUnpaidFine: 50000,
  },
  site: { ...DEFAULT_SITE },
  today: "",
},
  S = {
    view: "catalog",
    q: "",
    field: "all",
    yearFrom: "",
    yearTo: "",
    category: "",
    onlyAvailable: false,
    onlyFavorites: false,
    sort: "default",
    catalogPage: 1,
    loanFilter: "active",
    circTab: "counter",
    requestTab: "requests",
    myBooksTab: "loans",
    myLoanScope: "active",
    myReqScope: "active",
    booksTab: "books",
    studentsTab: "students",
    reportsTab: "stats",
    reportRankTab: "books",
    rulesTab: "rules",
    requestFilter: "all",
    resFilter: "all",
    copyStatusFilter: "all",
    fineFilter: "all",
    bookCatFilter: "all",
    bookStatusFilter: "all",
    studentFilter: "all",
    auditActionFilter: "all",
    reportDays: 14,
    pendingBookId: "",
    citationOpen: false,
    citationStyle: "apa",
    confirmDeleteReviewId: "",
    notifOpen: false,
    exportMenuOpen: false,
    reviewRating: 5,
    editingAccountId: "",
    showQuickAddAccount: false,
    theme: (() => {
      try {
        return localStorage.getItem("unilib_theme") || "light";
      } catch {
        return "light";
      }
    })(),
  },
  M = null,
  toastTimer,
  saving = false,
  lastRenderedView = "";

function siteCfg() {
  return {
    ...DEFAULT_SITE,
    ...(D.site || {}),
  };
}
function applySiteTheme(override = null) {
  const st = document.documentElement?.style;
  if (!st || typeof st.setProperty !== "function") return;
  const cfg = override || siteCfg();
  const brand = /^#[0-9a-f]{6}$/i.test(cfg.brandColor || "")
    ? cfg.brandColor.toLowerCase()
    : DEFAULT_SITE.brandColor;
  const accent = /^#[0-9a-f]{6}$/i.test(cfg.accentColor || "")
    ? cfg.accentColor.toLowerCase()
    : DEFAULT_SITE.accentColor;
  const props = [
    "--brand",
    "--brand-mid",
    "--brand-dark",
    "--brand-fill",
    "--brand-fill-hover",
    "--brand-soft",
    "--gold",
    "--gold-soft",
    "--gold-ink",
  ];
  if (brand === DEFAULT_SITE.brandColor && accent === DEFAULT_SITE.accentColor) {
    props.forEach((p) => st.removeProperty(p));
    return;
  }
  if (S.theme === "dark") {
    st.setProperty("--brand", "color-mix(in srgb, " + brand + " 46%, #dde8f7)");
    st.setProperty("--brand-mid", "color-mix(in srgb, " + brand + " 38%, #e8f0fa)");
    st.setProperty("--brand-dark", "color-mix(in srgb, " + brand + " 30%, #f1f5fb)");
    st.setProperty("--brand-fill", "color-mix(in srgb, " + brand + " 82%, #1b314f)");
    st.setProperty("--brand-fill-hover", "color-mix(in srgb, " + brand + " 92%, #2c507f)");
    st.setProperty("--brand-soft", "color-mix(in srgb, " + brand + " 22%, #1f242d)");
    st.setProperty("--gold", "color-mix(in srgb, " + accent + " 78%, #f8ebd0)");
    st.setProperty("--gold-soft", "color-mix(in srgb, " + accent + " 18%, #1f242d)");
    st.setProperty("--gold-ink", "color-mix(in srgb, " + accent + " 46%, #f8efd8)");
  } else {
    st.setProperty("--brand", brand);
    st.setProperty("--brand-mid", "color-mix(in srgb, " + brand + " 84%, #f7f4ed)");
    st.setProperty("--brand-dark", "color-mix(in srgb, " + brand + " 78%, #12161d)");
    st.setProperty("--brand-fill", brand);
    st.setProperty("--brand-fill-hover", "color-mix(in srgb, " + brand + " 86%, #f7f4ed)");
    st.setProperty("--brand-soft", "color-mix(in srgb, " + brand + " 10%, #f7f4ed)");
    st.setProperty("--gold", accent);
    st.setProperty("--gold-soft", "color-mix(in srgb, " + accent + " 16%, #f7f4ed)");
    st.setProperty("--gold-ink", "color-mix(in srgb, " + accent + " 58%, #1a1204)");
  }
}

function applyTheme(theme) {
  S.theme = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = S.theme;
  applySiteTheme();
  try {
    localStorage.setItem("unilib_theme", S.theme);
  } catch { }
}
applyTheme(S.theme);

const account = () => D.account,
  role = () => account()?.role || "guest",
  pending = () => D.loans.filter((i) => !i.returned_at),
  late = () => pending().filter((i) => i.due_at < D.today),
  dueSoon = () =>
    pending().filter((i) => i.due_at >= D.today && days(D.today, i.due_at) <= 3),
  unpaidFines = () => D.fines.filter((f) => f.status === "unpaid"),
  studentUnpaidTotal = (sid) =>
    unpaidFines()
      .filter((f) => !sid || f.student_id === sid)
      .reduce((s, f) => s + (Number(f.amount) || 0), 0),
  isDebtBlocked = (amount) =>
    (Number(D.settings.maxUnpaidFine) || 0) > 0 &&
    amount >= Number(D.settings.maxUnpaidFine),
  studentLockBadge = (s, activeText = "Được mượn", blockedText = "Bị khóa") =>
    s?.status === "active"
      ? activeText
      : s?.locked_until
        ? "Khóa đến " + fmt(s.locked_until)
        : blockedText,
  bookById = (id) => D.books.find((b) => b.id === id),
  freeAvail = (b) => Number(b?.free_available ?? b?.available ?? 0),
  readyCount = (b) => Number(b?.ready_count ?? 0),
  waitingOnlyCount = (b) =>
    Number(b?.waiting_only_count ?? b?.waiting_count ?? 0),
  bookShelves = (b) => b?.available_shelves || b?.shelves || "",
  isBorrowingBook = (id) =>
    role() === "student" && pending().some((l) => l.book_id === id),
  isFav = (id) => D.favorites.includes(id),
  patronPolicy = (s) => {
    const baseMax = Number(D.settings.maxBooks) || 3;
    const baseDays = Number(D.settings.loanDays) || 14;
    const baseRenew = Number.isInteger(Number(D.settings.maxRenewals))
      ? Number(D.settings.maxRenewals)
      : 1;
    if (s?.patron_type === "lecturer") {
      return {
        type: "lecturer",
        label: "Giảng viên",
        maxBooks: Math.max(baseMax * 2, 6),
        loanDays: Math.max(baseDays * 2, 30),
        maxRenewals: Math.min(5, Math.max(baseRenew + 1, 2)),
      };
    }
    return {
      type: "student",
      label: "Sinh viên",
      maxBooks: baseMax,
      loanDays: baseDays,
      maxRenewals: baseRenew,
    };
  },
  studentBorrowBlock = (forReserve = false) => {
    if (role() !== "student") return null;
    const stu = D.students[0];
    const pol = patronPolicy(stu);
    if (stu && stu.status !== "active") {
      return {
        short: "Đang bị khóa mượn",
        detail: stu.locked_until
          ? "Quyền mượn bị khóa đến " + fmt(stu.locked_until)
          : "Tài khoản đang bị khóa quyền mượn",
      };
    }
    const unpaidAmt = studentUnpaidTotal();
    if (isDebtBlocked(unpaidAmt)) {
      return {
        short: "Nợ phạt chặn mượn",
        detail:
          "Tổng phí phạt chưa đóng " +
          money(unpaidAmt) +
          " đạt/vượt ngưỡng " +
          money(D.settings.maxUnpaidFine),
      };
    }
    if (late().length > 0) {
      return {
        short: "Còn sách quá hạn",
        detail:
          "Bạn đang có " +
          late().length +
          " cuốn quá hạn, cần hoàn trả tại quầy trước khi mượn hoặc đặt trước",
      };
    }
    if (!forReserve) {
      const pendReqCnt = D.requests.filter((q) => q.status === "pending").length;
      const used = pending().length + pendReqCnt;
      if (used >= pol.maxBooks) {
        return {
          short: "Đã đủ " + pol.maxBooks + "/" + pol.maxBooks + " cuốn",
          detail:
            "Bạn đã dùng hết hạn mức " +
            pol.maxBooks +
            " cuốn (đang mượn + yêu cầu chờ duyệt)",
        };
      }
    }
    return null;
  },
  nextBookCode = () => {
    let maxN = 0;
    for (const bk of D.books) {
      const m = /^B(\d+)$/i.exec(String(bk.id || "").trim());
      if (m) maxN = Math.max(maxN, Number(m[1]));
    }
    let n = Math.max(maxN + 1, D.books.length + 1);
    while (D.books.some((bk) => String(bk.id).toUpperCase() === "B" + String(n).padStart(3, "0"))) n++;
    return "B" + String(n).padStart(3, "0");
  },
  nextStudentCode = () => {
    let prefix = "SV" + new Date().getFullYear();
    let maxN = 0;
    let pad = 3;
    for (const st of D.students) {
      const m = /^(SV\d{4})(\d+)$/i.exec(String(st.id || "").trim());
      if (m) {
        const num = Number(m[2]);
        if (num >= maxN) {
          maxN = num;
          prefix = m[1].toUpperCase();
          pad = Math.max(3, m[2].length);
        }
      }
    }
    let n = maxN + 1;
    while (D.students.some((st) => String(st.id).toUpperCase() === prefix + String(n).padStart(pad, "0"))) n++;
    return prefix + String(n).padStart(pad, "0");
  };

const navGroups = () => {
  if (role() === "student")
    return [
      {
        title: "Sinh viên",
        items: ["catalog", "favorites", "mybooks", "profile"],
      },
    ];
  if (role() === "librarian")
    return [
      { title: "Nghiệp vụ", items: ["overview", "circulation"] },
      { title: "Quản lý", items: ["books", "students", "reports"] },
    ];
  if (role() === "admin")
    return [
      { title: "Tổng quan & Kho", items: ["overview", "books"] },
      { title: "Quản trị", items: ["accounts", "rules", "reports"] },
    ];
  return [{ title: siteCfg().siteName, items: ["catalog"] }];
};
const navs = () => navGroups().flatMap((g) => g.items);
const canAccessView = (v) =>
  navs().includes(v) ||
  v === "guide" ||
  (v === "catalog" && role() === "admin") ||
  (v === "profile" && role() === "student");

function badge(text, type = "") {
  return '<span class="badge ' + type + '">' + esc(text) + "</span>";
}
function btn(text, action, id = "", variant = "", iconName = "") {
  const cls =
    variant === true ? "secondary" : typeof variant === "string" ? variant : "";
  return (
    '<button type="button" class="button ' +
    cls +
    '" data-action="' +
    action +
    '" data-id="' +
    esc(id) +
    '">' +
    (iconName ? icon(iconName, 16) : "") +
    esc(text) +
    "</button>"
  );
}
function miniCover(bookId, color) {
  const b = bookById(bookId);
  if (b?.cover)
    return (
      '<span class="mini-cover"><img src="' +
      esc(b.cover) +
      '" alt="" loading="lazy"></span>'
    );
  return (
    '<span class="mini-cover" style="background:' +
    esc(color || b?.color || "#234d82") +
    '">' +
    icon("book", 17) +
    "</span>"
  );
}
function cover(b) {
  if (b.cover)
    return (
      '<img class="book-cover-img" src="' +
      esc(b.cover) +
      '" alt="" loading="lazy" decoding="async" width="300" height="420">'
    );
  return (
    '<div class="book-cover" style="--cover:' +
    esc(b.color || "#234d82") +
    '"><strong>' +
    esc(b.title) +
    '</strong><span class="cover-rings"></span></div>'
  );
}
function blank(message, sub = "") {
  return (
    '<div class="empty">' +
    icon("book", 34) +
    "<h3>" +
    esc(message) +
    "</h3>" +
    (sub ? "<p>" + esc(sub) + "</p>" : "") +
    "</div>"
  );
}
function toast(message, error = false) {
  clearTimeout(toastTimer);
  const t = $("#toast");
  if (!t) return;
  t.classList.remove("show");
  try {
    if (typeof t.hidePopover === "function") t.hidePopover();
  } catch {}
  void t.offsetWidth;
  t.classList.toggle("error", error);
  t.innerHTML =
    icon(error ? "close" : "check", 19) + "<span>" + esc(message) + "</span>";
  t.classList.add("show");
  try {
    if (typeof t.showPopover === "function") t.showPopover();
  } catch {}
  toastTimer = setTimeout(() => {
    t.classList.remove("show");
    try {
      if (typeof t.hidePopover === "function") t.hidePopover();
    } catch {}
  }, 4200);
}

async function api(options = {}) {
  let response;
  try {
    response = await fetch("/api/library", {
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
      ...options,
    });
  } catch {
    throw Error(
      "Không kết nối được với máy chủ thư viện. Vui lòng kiểm tra và thử lại.",
    );
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw Object.assign(
      Error(data?.error || "Máy chủ trả về phản hồi không hợp lệ."),
      { status: response.status },
    );
  return data;
}
async function syncStateOnly() {
  const fresh = await api();
  D = {
    ...fresh,
    requests: fresh.requests ?? [],
    reservations: fresh.reservations ?? [],
    fines: fresh.fines ?? [],
    reviews: fresh.reviews ?? [],
    favorites: fresh.favorites ?? [],
    notifications: fresh.notifications ?? [],
    settings: {
      maxBooks: 3,
      loanDays: 14,
      maxRenewals: 1,
      finePerDay: 2000,
      reservationHoldDays: 3,
      overdueLockDays: 10,
      lockMonths: 6,
      requestHoldDays: 3,
      maxUnpaidFine: 50000,
      ...(fresh.settings || {}),
    },
    site: { ...DEFAULT_SITE, ...(fresh.site || {}) },
  };
  if (role() !== "admin") {
    S.editingAccountId = "";
  }
  if (!canAccessView(S.view))
    S.view = ["librarian", "admin"].includes(role()) ? "overview" : "catalog";
}
async function load() {
  await syncStateOnly();
  render();
}
function call(action, body = {}) {
  return api({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, action }),
  });
}
function goto(view) {
  let target = view;
  if (role() === "student") {
    if (target === "overview") {
      S.myBooksTab = "loans";
      S.myLoanScope = "active";
      target = "mybooks";
    } else if (target === "history") {
      S.myBooksTab = "loans";
      S.myLoanScope = "all";
      target = "mybooks";
    } else if (target === "mybooks") {
      if (S.view !== "mybooks") {
        S.myBooksTab = "loans";
        S.myLoanScope = "active";
      }
    } else if (target === "requests" || target === "reservations") {
      S.myBooksTab = "requests";
      target = "mybooks";
    } else if (target === "fines") {
      S.myBooksTab = "fines";
      target = "mybooks";
    } else if (target === "catalog" && S.view !== "catalog") {
      S.onlyFavorites = false;
    }
  } else if (role() === "librarian") {
    if (target === "requests") {
      S.circTab = "requests";
      S.requestTab = "requests";
      target = "circulation";
    } else if (target === "reservations") {
      S.circTab = "requests";
      S.requestTab = "reservations";
      target = "circulation";
    } else if (target === "overdue") {
      S.circTab = "counter";
      S.loanFilter = "overdue";
      target = "circulation";
    } else if (target === "circulation") {
      if (S.view !== "circulation") {
        S.circTab = "counter";
        S.loanFilter = "active";
      }
    } else if (target === "copies") {
      S.booksTab = "copies";
      target = "books";
    } else if (target === "books") {
      S.booksTab = "books";
    } else if (target === "fines") {
      S.studentsTab = "fines";
      target = "students";
    } else if (target === "students") {
      S.studentsTab = "students";
    } else if (target === "reports") {
      S.reportsTab = "stats";
    }
  } else if (role() === "admin") {
    if (target === "copies") {
      S.booksTab = "copies";
      target = "books";
    } else if (target === "books") {
      S.booksTab = "books";
    } else if (target === "logs") {
      S.reportsTab = "logs";
      target = "reports";
    } else if (target === "reports") {
      S.reportsTab = "stats";
    } else if (target === "site") {
      S.rulesTab = "site";
      target = "rules";
    } else if (target === "rules") {
      S.rulesTab = "rules";
    } else if (target === "catalog" && S.view !== "catalog") {
      S.onlyFavorites = false;
    }
  } else if (target === "catalog" && S.view !== "catalog") {
    S.onlyFavorites = false;
  }
  if (!canAccessView(target)) return false;
  S.view = target;
  S.q = "";
  S.catalogPage = 1;
  S.notifOpen = false;
  S.exportMenuOpen = false;
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
  $("#content")?.focus({ preventScroll: true });
  return true;
}

/* ==========================================================================
   NOTIFICATIONS & LIVE ALERTS
   ========================================================================== */
function liveAlerts() {
  if (!account()) return [];
  const alerts = [];
  if (role() === "student") {
    const stu = D.students[0];
    if (stu && stu.status !== "active")
      alerts.push({
        id: "live-locked",
        type: "danger",
        title: stu.locked_until
          ? "Quyền mượn bị khóa đến " + fmt(stu.locked_until)
          : "Tài khoản đang bị khóa quyền mượn",
        message: stu.locked_until
          ? "Tạm khóa " +
            D.settings.lockMonths +
            " tháng do quá hạn từ " +
            D.settings.overdueLockDays +
            " ngày trở lên. Liên hệ Quầy Lưu hành nếu cần hỗ trợ."
          : "Liên hệ Quầy Lưu hành để kiểm tra và mở lại quyền mượn sách.",
        link_view: "profile",
        is_read: 0,
        live: true,
      });
    const readyRes = D.reservations.filter((r) => r.status === "ready");
    if (readyRes.length)
      alerts.push({
        id: "live-ready",
        type: "success",
        title: readyRes.length + " sách đặt trước đã sẵn sàng nhận",
        message:
          "Đến Quầy Lưu hành nhận sách trước ngày " +
          fmt(readyRes[0].expires_at) +
          ".",
        link_view: "reservations",
        is_read: 0,
        live: true,
      });
    if (late().length)
      alerts.push({
        id: "live-late",
        type: "danger",
        title: "Bạn có " + late().length + " cuốn sách quá hạn",
        message:
          "Phí phạt tạm tính " +
          money(late().reduce((s, i) => s + estimatedFine(i), 0)) +
          ". Hãy trả sách sớm tại quầy.",
        link_view: "mybooks",
        is_read: 0,
        live: true,
      });
    if (dueSoon().length)
      alerts.push({
        id: "live-soon",
        type: "warning",
        title: dueSoon().length + " cuốn sắp đến hạn trả",
        message: "Kiểm tra và gia hạn trực tuyến trước khi quá hạn.",
        link_view: "mybooks",
        is_read: 0,
        live: true,
      });
    const unpaid = unpaidFines();
    const unpaidAmt = unpaid.reduce((s, f) => s + f.amount, 0);
    if (isDebtBlocked(unpaidAmt))
      alerts.push({
        id: "live-fines",
        type: "danger",
        title: "Tạm dừng mượn do nợ phạt " + money(unpaidAmt),
        message:
          "Tổng phí phạt chưa thanh toán đạt/vượt ngưỡng " +
          money(D.settings.maxUnpaidFine) +
          ". Thanh toán tại Quầy Lưu hành để mượn tiếp.",
        link_view: "fines",
        is_read: 0,
        live: true,
      });
    else if (unpaid.length)
      alerts.push({
        id: "live-fines",
        type: "warning",
        title: unpaid.length + " phiếu phạt chưa thanh toán",
        message:
          "Tổng cộng " +
          money(unpaidAmt) +
          ". Thanh toán tại Quầy Lưu hành.",
        link_view: "fines",
        is_read: 0,
        live: true,
      });
  }
  if (role() === "librarian") {
    const pendReq = D.requests.filter((q) => q.status === "pending").length;
    const readyRes = D.reservations.filter((r) => r.status === "ready").length;
    if (pendReq)
      alerts.push({
        id: "live-req",
        type: "info",
        title: pendReq + " yêu cầu mượn đang chờ duyệt",
        message: "Mở mục Yêu cầu & Đặt trước để giao sách cho sinh viên.",
        link_view: "requests",
        is_read: 0,
        live: true,
      });
    if (readyRes)
      alerts.push({
        id: "live-res",
        type: "success",
        title: readyRes + " sách đặt trước sẵn sàng giao",
        message: "Sinh viên đã được thông báo đến nhận sách tại quầy.",
        link_view: "reservations",
        is_read: 0,
        live: true,
      });
  }
  return alerts;
}
function unreadNotifCount() {
  return (
    D.notifications.filter((n) => !n.is_read).length +
    liveAlerts().length
  );
}
function notifPopoverHtml() {
  const all = [...liveAlerts(), ...D.notifications];
  return (
    '<div class="notif-popover" role="region" aria-label="Thông báo thư viện"><div class="notif-head"><strong>Thông báo (' +
    all.length +
    ")</strong>" +
    (D.notifications.some((n) => !n.is_read)
      ? '<button type="button" class="button ghost sm" data-action="markAllRead">Đã đọc tất cả</button>'
      : "") +
    '</div><div class="notif-list">' +
    (all.length
      ? all
        .map(
          (n) =>
            '<button type="button" class="notif-item ' +
            esc(n.type || "info") +
            (!n.is_read ? " unread" : "") +
            '" data-action="openNotif" data-id="' +
            esc(n.live ? "" : n.id) +
            '" data-link="' +
            esc(n.link_view || "") +
            '"><span class="notif-dot"></span><div><strong>' +
            esc(n.title) +
            "</strong><p>" +
            esc(n.message) +
            "</p><small>" +
            (n.live ? "Cảnh báo trực tiếp" : fmtDateTime(n.created_at)) +
            "</small></div></button>",
        )
        .join("")
      : '<div class="empty">' + icon("bell", 28) + "<p>Không có thông báo mới</p></div>") +
    "</div></div>"
  );
}

/* ==========================================================================
   SHELL: SIDEBAR + TOPBAR + FOOTER
   ========================================================================== */
function navBadge(v) {
  if (v === "circulation" && role() === "librarian") {
    const lateCnt = late().length;
    const queueCnt =
      D.requests.filter((q) => q.status === "pending").length +
      D.reservations.filter((r) => r.status === "ready").length;
    const total = lateCnt + queueCnt;
    if (total)
      return '<b class="nav-count' + (lateCnt ? " danger" : "") + '">' + total + "</b>";
  }
  if (v === "mybooks" && role() === "student") {
    const lateCnt = late().length;
    const readyCnt = D.reservations.filter((r) => r.status === "ready").length;
    const pendCnt = D.requests.filter((q) => q.status === "pending").length;
    const total = lateCnt + readyCnt + pendCnt;
    if (total)
      return '<b class="nav-count' + (lateCnt ? " danger" : "") + '">' + total + "</b>";
  }
  if (v === "students" && role() === "librarian" && unpaidFines().length)
    return '<b class="nav-count danger">' + unpaidFines().length + "</b>";
  return "";
}

function shell() {
  const a = account();
  const cfg = siteCfg();
  const unread = unreadNotifCount();
  const initial = (a?.name?.trim().split(/\s+/).at(-1)?.charAt(0) || "U").toUpperCase();
  const brandInner =
    '<span class="brand-icon">' +
    brandEmblem(28) +
    '</span><span class="brand-text"><strong>' +
    esc(cfg.siteName) +
    "</strong><small>" +
    esc(cfg.siteSubtitle) +
    "</small></span>";
  const brandNav = ["librarian", "admin"].includes(role()) ? "overview" : "catalog";
  const brandLabel =
    esc(cfg.siteName) +
    (["librarian", "admin"].includes(role()) ? " – Tổng quan" : " – Tra cứu sách");
  const navBtn = (v) =>
    '<button type="button" data-nav="' +
    v +
    '" class="' +
    (v === S.view ? "active" : "") +
    '" ' +
    (v === S.view ? 'aria-current="page"' : "") +
    ">" +
    icon(navIcon[v], 17) +
    "<span>" +
    viewLabel(v) +
    "</span>" +
    navBadge(v) +
    "</button>";
  const userInfo = a
    ? "<strong>" + esc(a.name) + "</strong><small>" + (roleName[a.role] || "Bạn đọc") + "</small>"
    : "";
  return (
    '<a class="skip-link" href="#content">Bỏ qua đến nội dung chính</a><header class="site-header"><div class="wrap header-row"><button type="button" class="brand" aria-label="' +
    brandLabel +
    '" data-nav="' +
    brandNav +
    '">' +
    brandInner +
    '</button><div class="header-hours">' +
    icon("clock", 16) +
    "<span>" +
    esc(cfg.serviceHours) +
    '</span></div><div class="header-actions">' +
    (role() === "student" || role() === "librarian"
      ? '<div class="notif-wrap"><button type="button" class="icon-button topbar-badge-btn" data-action="toggleNotif" aria-label="Thông báo" title="Thông báo" aria-expanded="' +
      String(S.notifOpen) +
      '">' +
      icon("bell", 19) +
      (unread ? '<span class="topbar-dot">' + unread + "</span>" : "") +
      "</button>" +
      (S.notifOpen ? notifPopoverHtml() : "") +
      "</div>"
      : "") +
    '<button type="button" class="icon-button" data-action="toggleTheme" aria-label="' +
    (S.theme === "dark" ? "Chuyển giao diện sáng" : "Chuyển giao diện tối") +
    '" title="' +
    (S.theme === "dark" ? "Chế độ sáng" : "Chế độ tối") +
    '">' +
    icon(S.theme === "dark" ? "sun" : "moon", 19) +
    "</button>" +
    (a
      ? '<div class="user-block"><span class="avatar">' +
      (a.role === "admin" ? icon("shield", 17) : esc(initial)) +
      "</span>" +
      (a.role === "student"
        ? '<button type="button" class="user-block-info" data-nav="profile" title="Mở thẻ bạn đọc & hồ sơ">' + userInfo + "</button>"
        : '<div class="user-block-info">' + userInfo + "</div>") +
      '<button type="button" class="icon-button" data-action="password" aria-label="Đổi mật khẩu" title="Đổi mật khẩu">' +
      icon("shield", 18) +
      '</button><button type="button" class="icon-button logout-btn" aria-label="Đăng xuất" title="Đăng xuất" data-action="logout">' +
      icon("out", 18) +
      "</button></div>"
      : btn("Đăng nhập", "login", "", "", "users")) +
    '<button type="button" class="mobile-menu icon-button" aria-label="Mở menu" aria-expanded="false" data-action="menu">' +
    icon("menu", 21) +
    '</button></div></div></header><nav class="main-nav" aria-label="Điều hướng chính"><div class="wrap nav-row">' +
    navs().map(navBtn).join("") +
    '<span class="nav-spacer"></span>' +
    navBtn("guide") +
    '</div></nav><main id="content" class="main-content wrap" tabindex="-1"></main><footer class="site-footer"><div class="wrap footer-grid"><div><strong>' +
    esc(cfg.siteName) +
    "</strong><p>" +
    esc(cfg.footerLeft) +
    "</p></div><div><strong>Giờ phục vụ</strong><p>" +
    esc(cfg.serviceHours) +
    "</p></div><div><strong>Khi đến thư viện</strong><p>" +
    esc(cfg.footerRight) +
    '</p><button type="button" class="footer-link" data-nav="guide">Xem hướng dẫn & nội quy →</button></div></div></footer><button type="button" id="scroll-top" class="scroll-top" aria-label="Lên đầu trang" data-action="scrollTop">' +
    icon("up", 20) +
    "</button>"
  );
}

function syncNotifPopover() {
  const wrap = $(".notif-wrap");
  if (!wrap) return;
  const unread = unreadNotifCount();
  const btnEl = wrap.querySelector('[data-action="toggleNotif"]');
  if (btnEl) {
    btnEl.setAttribute("aria-expanded", String(S.notifOpen));
    btnEl.innerHTML =
      icon("bell", 19) + (unread ? '<span class="topbar-dot">' + unread + "</span>" : "");
  }
  const existing = wrap.querySelector(".notif-popover");
  if (S.notifOpen) {
    if (existing) existing.outerHTML = notifPopoverHtml();
    else wrap.insertAdjacentHTML("beforeend", notifPopoverHtml());
  } else if (existing) {
    existing.remove();
  }
}
function syncExportMenu() {
  const wrap = $(".export-menu");
  if (!wrap) return;
  const open = !!S.exportMenuOpen;
  wrap.classList.toggle("open", open);
  const btnEl = wrap.querySelector('[data-action="toggleExportMenu"]');
  if (btnEl) btnEl.setAttribute("aria-expanded", String(open));
  const list = wrap.querySelector(".export-menu-list");
  if (list) {
    list.hidden = !open;
    if (open && typeof wrap.getBoundingClientRect === "function") {
      const rect = wrap.getBoundingClientRect();
      const contentLeft = Math.max(0, $("#content")?.getBoundingClientRect?.().left || 0);
      list.classList.toggle(
        "align-left",
        rect.right < 224 || rect.right - contentLeft < 224,
      );
    } else {
      list.classList.remove("align-left");
    }
  }
}
function syncThemeButton() {
  const btnEl = $('[data-action="toggleTheme"]');
  if (!btnEl) return;
  const isDark = S.theme === "dark";
  btnEl.setAttribute(
    "aria-label",
    isDark ? "Chuyển giao diện sáng" : "Chuyển giao diện tối",
  );
  btnEl.setAttribute("title", isDark ? "Chế độ sáng" : "Chế độ tối");
  btnEl.innerHTML = icon(isDark ? "sun" : "moon", 19);
}
function syncSidebarNavBadges() {
  document.querySelectorAll(".main-nav button[data-nav]").forEach((btnEl) => {
    const v = btnEl.dataset.nav;
    const oldBadge = btnEl.querySelector(".nav-badge");
    if (oldBadge) oldBadge.remove();
    const html = navBadge(v);
    if (html) btnEl.insertAdjacentHTML("beforeend", html);
  });
  syncNotifPopover();
}
function siteAnnouncementHtml() {
  const text = siteCfg().announcement.trim();
  if (!text) return "";
  return (
    '<div class="site-announcement">' +
    icon("bell", 18) +
    "<div>" +
    esc(text) +
    "</div></div>"
  );
}

function render() {
  applySiteTheme();
  document.title = viewLabel(S.view) + " | " + siteCfg().siteName;
  const active = document.activeElement,
    key = active?.id,
    start = active?.selectionStart,
    end = active?.selectionEnd,
    focusSel =
      !key && active?.dataset
        ? active.dataset.action === "switchTab"
          ? '[data-action="switchTab"][data-tab="' +
            CSS.escape(active.dataset.tab || "") +
            '"][data-id="' +
            CSS.escape(active.dataset.id || "") +
            '"]'
          : active.dataset.action &&
              [
                "toggleTheme",
                "toggleNotif",
                "toggleExportMenu",
                "toggleQuickAddAccount",
              ].includes(active.dataset.action)
            ? '[data-action="' + CSS.escape(active.dataset.action) + '"]'
            : ""
        : "";
  const viewChanged = lastRenderedView !== S.view;
  if (viewChanged) {
    shelfPos = 0;
    shelfVel = 0;
    shelfDir = 1;
    shelfPauseUntil = 0;
    shelfManualTarget = null;
  }
  const prevShelfNativeScroll = !viewChanged ? $("#shelf-viewport")?.scrollLeft || 0 : 0;
  lastRenderedView = S.view;
  $("#app").innerHTML = shell();
  const content = $("#content");
  if (content) {
    content.classList.toggle("page-enter", viewChanged);
    content.innerHTML = siteAnnouncementHtml() + page();
    if (S.exportMenuOpen) syncExportMenu();
    if (!viewChanged) {
      $("#catalog-results")?.toggleAttribute("data-quiet", true);
    }
  }
  if (!viewChanged && prevShelfNativeScroll) {
    const vp = $("#shelf-viewport");
    if (vp) vp.scrollLeft = prevShelfNativeScroll;
  }
  initShelfAutoScroll();
  if (key) {
    const input = document.getElementById(key);
    input?.focus({ preventScroll: true });
    if (
      typeof input?.setSelectionRange === "function" &&
      typeof start === "number" &&
      input.type !== "number"
    ) {
      try {
        input.setSelectionRange(start, typeof end === "number" ? end : start);
      } catch { }
    }
  } else if (focusSel) {
    document.querySelector(focusSel)?.focus({ preventScroll: true });
  }
}

function heading(title, desc, actions = "") {
  return (
    '<div class="page-intro"><div><h1>' +
    title +
    "</h1><p>" +
    desc +
    "</p></div>" +
    (actions ? '<div class="page-intro-actions">' + actions + "</div>" : "") +
    "</div>"
  );
}
function subTabs(tabStateKey, activeVal, items) {
  return (
    '<div class="tabs" role="tablist" aria-label="Chuyển mục hiển thị">' +
    items
      .map(
        ([val, label, ic, count]) =>
          '<button type="button" role="tab" aria-selected="' +
          String(activeVal === val) +
          '" class="' +
          (activeVal === val ? "active" : "") +
          '" data-action="switchTab" data-tab="' +
          tabStateKey +
          '" data-id="' +
          val +
          '">' +
          (ic ? icon(ic, 15) : "") +
          esc(label) +
          (count != null
            ? ' <span class="tab-count">' + count + "</span>"
            : "") +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}
function searchBox(placeholder = "Tìm kiếm...") {
  return (
    '<div class="search-box">' +
    icon("search", 19) +
    '<input id="search-input" data-state="q" type="search" aria-label="' +
    esc(placeholder) +
    '" placeholder="' +
    esc(placeholder) +
    '" value="' +
    esc(S.q) +
    '">' +
    '<button type="button" id="search-clear" class="search-clear-btn" data-action="clearSearch" aria-label="Xóa từ khóa"' +
    (S.q ? "" : " hidden") +
    ">" +
    icon("close", 14) +
    "</button></div>"
  );
}

/* ==========================================================================
   KPI STATS & 3D DIGITAL STUDENT LIBRARY CARD
   ========================================================================== */
function stats() {
  const student = role() === "student",
    admin = role() === "admin";
  const total = D.books.reduce((n, b) => n + b.total, 0),
    avail = D.books.reduce((n, b) => n + b.available, 0);
  const unpaidTotal = unpaidFines().reduce((s, f) => s + f.amount, 0);
  const pendReqCnt = D.requests.filter((q) => q.status === "pending").length;
  const readyResCnt = D.reservations.filter((r) => r.status === "ready").length;
  const waitResCnt = D.reservations.filter((r) => r.status === "waiting").length;
  const studentReqSub =
    pendReqCnt + readyResCnt + waitResCnt === 0
      ? "Chưa có yêu cầu hay đặt trước"
      : [
          pendReqCnt ? pendReqCnt + " yêu cầu" : "",
          readyResCnt ? readyResCnt + " sẵn nhận" : "",
          waitResCnt ? waitResCnt + " đang chờ" : "",
        ]
          .filter(Boolean)
          .join(" · ");
  const rows = student
    ? [
      {
        label: "Sách đang mượn",
        val: pending().length,
        sub: "Tối đa " + D.settings.maxBooks + " cuốn",
        ic: "book",
        nav: "mybooks",
        quota: Math.min(100, (pending().length / Math.max(1, D.settings.maxBooks)) * 100),
      },
      {
        label: "Yêu cầu & Đặt trước",
        val: pendReqCnt + readyResCnt + waitResCnt,
        sub: studentReqSub,
        ic: "arrows",
        nav: readyResCnt && !pendReqCnt ? "reservations" : "requests",
      },
      {
        label: "Tủ sách yêu thích",
        val: D.favorites.length,
        sub: D.loans.filter((x) => x.returned_at).length + " lượt đã hoàn trả",
        ic: "heart",
        nav: "favorites",
      },
      {
        label: late().length ? "Sách quá hạn" : "Phí phạt chưa đóng",
        val: late().length || unpaidTotal,
        suffix: late().length ? "" : " đ",
        sub: late().length
          ? "Trả sách trước khi mượn mới"
          : unpaidFines().length
            ? unpaidFines().length + " phiếu cần thanh toán"
            : "Tài khoản không có nợ phí",
        ic: late().length ? "clock" : "coin",
        nav: late().length ? "mybooks" : "fines",
      },
    ]
    : admin
      ? [
        {
          label: "Tài khoản hệ thống",
          val: D.accounts.length,
          sub:
            D.accounts.filter((x) => x.status === "active").length +
            " đang hoạt động",
          ic: "users",
          nav: "accounts",
        },
        {
          label: "Kho đầu sách",
          val: D.books.length,
          sub: total + " bản · " + avail + " sẵn có",
          ic: "book",
          nav: "books",
        },
        {
          label: "Chính sách mượn",
          val: D.settings.maxBooks,
          suffix: " cuốn",
          sub:
            D.settings.loanDays +
            " ngày · Phạt " +
            money(D.settings.finePerDay) +
            "/ngày",
          ic: "settings",
          nav: "rules",
        },
        {
          label: "Sách quá hạn",
          val: late().length,
          sub:
            unpaidTotal
              ? "Phạt chưa thu: " + money(unpaidTotal)
              : "Không có nợ phí phạt",
          ic: "chart",
          nav: "reports",
        },
      ]
      : [
        {
          label: "Tổng bản sách",
          val: total,
          sub: D.books.length + " đầu sách · " + avail + " bản sẵn có",
          ic: "book",
          nav: "books",
        },
        {
          label: "Yêu cầu & Đặt trước",
          val: pendReqCnt + readyResCnt + waitResCnt,
          sub: "Cần xử lý tại quầy",
          ic: "arrows",
          nav: "requests",
        },
        {
          label: "Đang được mượn",
          val: pending().length,
          sub: late().length + " cuốn đang quá hạn",
          ic: "clock",
          nav: "circulation",
        },
        {
          label: "Phí phạt chưa thu",
          val: unpaidTotal,
          suffix: " đ",
          sub: unpaidFines().length + " phiếu chưa thanh toán",
          ic: "coin",
          nav: "fines",
        },
      ];
  return (
    '<div class="stats">' +
    rows
      .map(
        (x, i) =>
          '<button type="button" class="stat tone-' +
          i +
          '" data-nav="' +
          x.nav +
          '"><div class="stat-top"><span class="stat-icon color-' +
          i +
          '">' +
          icon(x.ic, 21) +
          '</span>' +
          icon("arrow", 15) +
          "</div><p>" +
          esc(x.label) +
          '</p><strong data-count="' +
          x.val +
          '" data-suffix="' +
          esc(x.suffix || "") +
          '">' +
          (x.suffix === " đ" ? money(x.val) : x.val + (x.suffix || "")) +
          "</strong><small>" +
          esc(x.sub) +
          "</small>" +
          (x.quota != null
            ? '<div class="quota-bar"><span style="width:' + x.quota + '%"></span></div>'
            : "") +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}

function studentLibraryCard(s) {
  if (!s || !s.id) return "";
  const initial = (s.name?.trim().split(/\s+/).at(-1)?.charAt(0) || "S").toUpperCase();
  const libName = siteCfg().siteName.toUpperCase();
  const pol = patronPolicy(s);
  return (
    '<div class="lib-card-stage"><div class="lib-card"><div class="lib-card-top"><div class="lib-card-school">' +
    brandEmblem(30) +
    "<div><strong>" +
    esc(libName) +
    "</strong><small>THẺ " +
    (pol.type === "lecturer" ? "GIẢNG VIÊN" : "BẠN ĐỌC ĐIỆN TỬ") +
    "</small></div></div>" +
    badge(
      studentLockBadge(s, "Hiệu lực", "Tạm khóa"),
      s.status === "active" ? "gold" : "danger",
    ) +
    '</div><div class="lib-card-body"><span class="lib-card-photo">' +
    esc(initial) +
    "</span><div><h3>" +
    esc(s.name) +
    "</h3><p>" +
    esc(s.class_name) +
    " · " +
    esc(s.faculty) +
    "</p><p>" +
    esc(s.email) +
    '</p></div></div><div class="lib-card-barcode"><div><small class="lib-card-code-label">MÃ SỐ SINH VIÊN</small><code>' +
    esc(s.id) +
    "</code></div>" +
    barcodeSvg(s.id) +
    "</div></div></div>"
  );
}

/* ==========================================================================
   CATALOG, 3D CARDS, MARQUEE SHELF & INTERACTIVE ZONE MAP
   ========================================================================== */
function catalogBooks() {
  return D.books.filter((b) => b.active);
}
const isPhoto = (b) => b.cover && !b.cover.includes(".svg");
function featuredCovers(n, prefer = []) {
  const pool = D.books.filter((b) => b.active && b.cover);
  return [
    ...prefer.map((id) => pool.find((b) => b.id === id && isPhoto(b))),
    ...pool.filter(isPhoto),
    ...pool,
  ]
    .filter((b, i, all) => b && all.indexOf(b) === i)
    .slice(0, n);
}
function newShelf(books) {
  const score = (b) =>
    (b.avg_rating || 0) * 20 +
    Math.min(b.review_count || 0, 10) * 3 +
    Math.max(0, (b.year || 2000) - 2015) * 0.5;
  const picks = books
    .filter((b) => b.cover)
    .sort(
      (a, b) =>
        score(b) - score(a) ||
        (b.avg_rating || 0) - (a.avg_rating || 0) ||
        (b.review_count || 0) - (a.review_count || 0) ||
        (b.year || 0) - (a.year || 0),
    )
    .slice(0, 14);
  if (picks.length < 4) return "";
  const item = (b, i) => {
    const avail = freeAvail(b);
    return (
      '<button type="button" class="shelf-book" style="--i:' +
      i +
      ";--cover:" +
      esc(b.color || "#234d82") +
      '" data-action="detail" data-id="' +
      esc(b.id) +
      '" aria-label="' +
      esc(b.title) +
      '"><div class="shelf-stage">' +
      (b.avg_rating
        ? '<span class="shelf-rating" aria-label="Đánh giá ' +
          b.avg_rating +
          ' trên 5 sao">★ ' +
          b.avg_rating +
          "</span>"
        : "") +
      '<div class="shelf-cover-wrap"><img src="' +
      esc(b.cover) +
      '" alt="" loading="lazy" width="300" height="420"></div></div><div class="shelf-meta"><strong>' +
      esc(b.title) +
      '</strong><span class="shelf-author">' +
      esc(b.author) +
      '</span><div class="shelf-foot"><span>' +
      b.year +
      '</span><span class="shelf-avail' +
      (avail ? "" : " out") +
      '">' +
      (avail ? "Còn " + avail + " bản" : "Đặt trước") +
      "</span></div></div></button>"
    );
  };
  return (
    '<section id="new-shelf" class="new-shelf" aria-label="Sách được đánh giá cao"' +
    (S.q.trim() ? " hidden" : "") +
    '><div class="shelf-head"><h2>Sách được đánh giá cao</h2><div class="shelf-nav"><button type="button" class="icon-button" data-action="shelfPrev" aria-label="Xem sách phía trước">‹</button><button type="button" class="icon-button" data-action="shelfNext" aria-label="Xem sách tiếp theo">›</button></div></div><div id="shelf-viewport" class="shelf-viewport"><div id="shelf-track" class="shelf-track">' +
    picks.map(item).join("") +
    "</div></div></section>"
  );
}

function bookCard(b, i) {
  const fav = isFav(b.id);
  const avail = freeAvail(b);
  const held = readyCount(b);
  const waitCnt = waitingOnlyCount(b);
  const borrowing = isBorrowingBook(b.id);
  const hasPendingReq = D.requests.some(
    (q) => q.book_id === b.id && q.status === "pending",
  );
  const hasActiveRes = D.reservations.some(
    (r) => r.book_id === b.id && ["waiting", "ready"].includes(r.status),
  );
  let footerBtn = "";
  if (role() === "student") {
    if (borrowing)
      footerBtn =
        '<button type="button" class="button secondary" disabled>' +
        icon("book", 14) +
        "Đang mượn</button>";
    else if (hasPendingReq)
      footerBtn =
        '<button type="button" class="button secondary" disabled>' +
        icon("check", 14) +
        "Đã gửi yêu cầu</button>";
    else if (hasActiveRes)
      footerBtn =
        '<button type="button" class="button gold" disabled>' +
        icon("clock", 14) +
        "Đã đặt trước</button>";
    else if (avail > 0) {
      const blk = studentBorrowBlock(false);
      footerBtn = blk
        ? '<button type="button" class="button secondary" disabled title="' +
          esc(blk.detail) +
          '">' +
          icon("shield", 14) +
          esc(blk.short) +
          "</button>"
        : '<button type="button" class="button" data-action="requestBook" data-id="' +
          esc(b.id) +
          '">' +
          icon("book", 14) +
          "Mượn sách</button>";
    } else {
      const blk = studentBorrowBlock(true);
      footerBtn = blk
        ? '<button type="button" class="button secondary" disabled title="' +
          esc(blk.detail) +
          '">' +
          icon("shield", 14) +
          esc(blk.short) +
          "</button>"
        : '<button type="button" class="button gold" data-action="reserveBook" data-id="' +
          esc(b.id) +
          '">' +
          icon("clock", 14) +
          "Đặt trước</button>";
    }
  } else if (role() === "admin") {
    footerBtn =
      '<button type="button" class="button" data-action="book" data-id="' +
      esc(b.id) +
      '">' +
      icon("edit", 14) +
      "Sửa sách</button>";
  } else if (role() === "librarian") {
    footerBtn = avail > 0
      ? '<button type="button" class="button" data-action="borrowPage" data-id="' +
        esc(b.id) +
        '">' +
        icon("arrows", 14) +
        "Cho mượn</button>"
      : btn("Xem chi tiết", "detail", b.id, "secondary");
  } else {
    footerBtn =
      avail > 0
        ? '<button type="button" class="button" data-action="loginFromBook" data-id="' +
          esc(b.id) +
          '">' +
          icon("users", 14) +
          "Đăng nhập để mượn</button>"
        : '<button type="button" class="button secondary" data-action="detail" data-id="' +
          esc(b.id) +
          '">' +
          icon("clock", 14) +
          "Hết bản · Xem chi tiết</button>";
  }
  const availLabel = avail
    ? "Còn " + avail + "/" + b.total + " bản"
    : held > 0 && waitCnt === 0
      ? "Đang giữ đặt trước"
      : waitCnt
        ? "Hết sách · " + waitCnt + " đang chờ"
        : "Hết bản sẵn có";
  return (
    '<article class="book-card" style="--i:' +
    i +
    '"><div class="book-display" style="--cover:' +
    esc(b.color) +
    '" data-action="detail" data-id="' +
    esc(b.id) +
    '">' +
    (b.avg_rating
      ? '<span class="card-rating" title="Đánh giá trung bình" aria-label="Đánh giá ' +
      b.avg_rating +
      ' trên 5 sao">★ ' +
      b.avg_rating +
      "</span>"
      : "") +
    (role() === "student"
      ? '<button type="button" class="fav-btn ' +
      (fav ? "active" : "") +
      '" data-action="toggleFavorite" data-id="' +
      esc(b.id) +
      '" aria-pressed="' +
      String(fav) +
      '" aria-label="' +
      (fav ? "Bỏ khỏi yêu thích" : "Lưu vào tủ sách yêu thích") +
      '" title="' +
      (fav ? "Bỏ yêu thích" : "Lưu yêu thích") +
      '">' +
      icon("heart", 16) +
      "</button>"
      : "") +
    cover(b) +
    '</div><div class="book-info"><div class="book-card-body" data-action="detail" data-id="' +
    esc(b.id) +
    '"><span class="book-category">' +
    esc(b.category) +
    '</span><button type="button" class="book-title-btn" data-action="detail" data-id="' +
    esc(b.id) +
    '"><h3>' +
    esc(b.title) +
    '</h3></button><p class="book-author">' +
    esc(b.author) +
    '</p><div class="book-meta">' +
    (borrowing
      ? badge("Đang mượn", "info")
      : badge(availLabel, avail ? "success" : "warning")) +
    '<span class="book-shelf-tag" title="Vị trí kệ">' +
    icon("pin", 12) +
    esc(bookShelves(b).split("\n")[0] || String(b.year)) +
    '</span></div></div><div class="book-card-actions">' +
    footerBtn +
    "</div></div></article>"
  );
}

function favoritesPage() {
  const books = catalogBooks().filter((b) => isFav(b.id));
  return (
    heading(
      "Sách yêu thích",
      books.length
        ? books.length + " đầu sách đã lưu. Bấm biểu tượng trái tim trên bìa để bỏ khỏi danh sách."
        : "Lưu sách cần theo dõi để mượn sau.",
      '<button type="button" class="button secondary sm" data-nav="catalog">' +
        icon("search", 15) +
        "Tra cứu thêm sách</button>",
    ) +
    (books.length
      ? '<div class="book-grid fav-list">' + books.map(bookCard).join("") + "</div>"
      : blank(
          "Chưa lưu sách nào",
          "Ở trang Tra cứu sách, bấm biểu tượng trái tim trên bìa sách để lưu vào đây.",
        ))
  );
}

const SEARCH_FIELDS = [
  ["all", "Mọi trường"],
  ["title", "Tên sách"],
  ["author", "Tác giả"],
  ["isbn", "ISBN / Mã sách"],
  ["publisher", "Nhà xuất bản"],
];
function filteredCatalogBooks(ignoreCategory = false) {
  const raw = S.q.trim();
  const q = fold(raw).split(/\s+/).filter(Boolean);
  const rawCompact = fold(raw.replace(/[-\s]/g, ""));
  const yFrom = Number(S.yearFrom) || 0;
  const yTo = Number(S.yearTo) || 0;
  const books = catalogBooks().filter((b) => {
    if (!ignoreCategory && S.category && b.category !== S.category) return false;
    if (S.onlyAvailable && freeAvail(b) <= 0) return false;
    if (S.onlyFavorites && !isFav(b.id)) return false;
    if (yFrom && (b.year || 0) < yFrom) return false;
    if (yTo && (b.year || 0) > yTo) return false;
    if (!q.length) return true;
    const isbnClean = fold((b.isbn || "").replace(/[-\s]/g, ""));
    const fieldText = {
      title: [b.title],
      author: [b.author],
      isbn: [b.id, b.isbn || "", isbnClean],
      publisher: [b.publisher || ""],
    }[S.field];
    const hay = fold(
      (
        fieldText || [
          b.title,
          b.author,
          b.id,
          b.category,
          b.publisher || "",
          b.year || "",
          b.isbn || "",
          isbnClean,
          b.shelves || "",
          b.available_shelves || "",
          b.description || "",
        ]
      ).join(" "),
    );
    const isbnSearch = !fieldText || S.field === "isbn";
    if (isbnSearch && rawCompact.length >= 4 && isbnClean.includes(rawCompact)) return true;
    return q.every((word) => {
      const wClean = word.replace(/-/g, "");
      return hay.includes(word) || (isbnSearch && wClean.length >= 3 && isbnClean.includes(wClean));
    });
  });
  if (S.sort === "title")
    books.sort((a, b) => a.title.localeCompare(b.title, "vi"));
  if (S.sort === "new") books.sort((a, b) => b.year - a.year);
  if (S.sort === "rating")
    books.sort(
      (a, b) =>
        (b.avg_rating || 0) - (a.avg_rating || 0) ||
        (b.review_count || 0) - (a.review_count || 0),
    );
  return books;
}
function heroLiveHintHtml(count) {
  if (!S.q.trim()) return "";
  return (
    "<span>Tìm thấy <strong>" +
    count +
    '</strong> đầu sách phù hợp</span><button type="button" data-action="jumpResults">Xem kết quả ↓</button>'
  );
}

function homeInfoHtml() {
  const cfg = siteCfg();
  const st = D.settings;
  const news =
    role() === "student"
      ? D.notifications.slice(0, 3).map((n) => [n.title, fmt(n.created_at)])
      : [];
  if (cfg.announcement.trim()) news.unshift([cfg.announcement.trim(), "Thông báo chung"]);
  return (
    '<div class="home-info"><section class="panel info-card"><h2>' +
    icon("bell", 18) +
    "Thông báo</h2>" +
    (news.length
      ? '<ul class="info-news">' +
        news
          .slice(0, 3)
          .map(([t, d]) => "<li><span>" + esc(t) + "</span><small>" + esc(d) + "</small></li>")
          .join("") +
        "</ul>"
      : '<p class="muted">Hiện chưa có thông báo mới.</p>') +
    '</section><section class="panel info-card"><h2>' +
    icon("clock", 18) +
    "Giờ phục vụ</h2><p><strong>" +
    esc(cfg.serviceHours) +
    "</strong></p><p class=\"muted\">" +
    esc(cfg.footerRight) +
    '</p></section><section class="panel info-card"><h2>' +
    icon("shield", 18) +
    'Quy định mượn</h2><dl class="info-rules"><div><dt>Sinh viên mượn</dt><dd>' +
    st.maxBooks +
    " cuốn · " +
    st.loanDays +
    " ngày</dd></div><div><dt>Gia hạn</dt><dd>" +
    st.maxRenewals +
    " lần/cuốn</dd></div><div><dt>Phạt quá hạn</dt><dd>" +
    money(st.finePerDay) +
    '/ngày</dd></div></dl><button type="button" class="footer-link" data-nav="guide">Đọc nội quy đầy đủ →</button></section></div>'
  );
}

function browseCategoriesHtml(books) {
  const cats = [...new Set(books.map((b) => b.category))];
  if (cats.length < 2) return "";
  return (
    '<section id="browse-cats" class="browse-cats" aria-label="Duyệt theo chuyên ngành"><h2>Duyệt theo chuyên ngành</h2><div class="browse-grid">' +
    cats
      .map((c) => {
        const n = books.filter((b) => b.category === c).length;
        return (
          '<button type="button" data-category="' +
          esc(c) +
          '"><strong>' +
          esc(c) +
          "</strong><small>" +
          n +
          " đầu sách</small></button>"
        );
      })
      .join("") +
    "</div></section>"
  );
}

function catalog() {
  const books = catalogBooks(),
    searching = !!S.q.trim(),
    matchedCount = searching ? filteredCatalogBooks().length : books.length,
    cfg = siteCfg();
  const adminReturnBar =
    role() === "admin"
      ? '<div class="notice compact admin-catalog-return">' +
        icon("shield", 18) +
        '<span>Đang xem trang <strong>Tra cứu sách</strong> với quyền Quản trị viên.</span>' +
        '<button type="button" class="button secondary sm" data-nav="overview">Quay lại Quản trị</button></div>'
      : "";
  let studentAlertStrip = "";
  if (role() === "student") {
    const stu = D.students[0];
    const stuBlocked = !!(stu && stu.status !== "active");
    const lateCnt = late().length;
    const unpaidAmt = studentUnpaidTotal();
    const debtBlocked = isDebtBlocked(unpaidAmt);
    const readyCnt = D.reservations.filter((r) => r.status === "ready").length;
    const parts = [];
    if (stuBlocked)
      parts.push(
        stu.locked_until
          ? "Quyền mượn bị khóa đến " + fmt(stu.locked_until)
          : "Tài khoản đang bị khóa quyền mượn",
      );
    if (lateCnt) parts.push(lateCnt + " sách đang quá hạn");
    if (debtBlocked) parts.push("Nợ phạt " + money(unpaidAmt) + " đang chặn mượn");
    if (readyCnt) parts.push(readyCnt + " sách đặt trước sẵn sàng nhận");
    if (parts.length) {
      const urgent = stuBlocked || lateCnt > 0 || debtBlocked;
      const targetNav =
        stuBlocked || lateCnt > 0
          ? "mybooks"
          : debtBlocked
            ? "fines"
            : "reservations";
      studentAlertStrip =
        '<div class="notice compact student-catalog-bar ' +
        (urgent ? "danger" : "success") +
        '">' +
        icon(urgent ? "clock" : "check", 18) +
        "<span><strong>Nhắc nhở:</strong> " +
        esc(parts.join(" · ")) +
        '.</span><button type="button" class="button ' +
        (urgent ? "secondary" : "") +
        ' sm" data-nav="' +
        targetNav +
        '">Xem Sách của tôi</button></div>';
    }
  }
  return (
    adminReturnBar +
    studentAlertStrip +
    '<section class="hero"><div class="hero-copy">' +
    (cfg.heroEyebrow ? '<span class="eyebrow">' + esc(cfg.heroEyebrow) + "</span>" : "") +
    "<h1>" +
    esc(cfg.heroTitle) +
    "</h1><p>" +
    esc(cfg.heroDesc) +
    '</p><div class="hero-search"><div class="search-row"><select id="search-field" data-state="field" aria-label="Tìm theo">' +
    SEARCH_FIELDS.map(
      ([v, t]) => '<option value="' + v + '"' + (S.field === v ? " selected" : "") + ">" + t + "</option>",
    ).join("") +
    "</select>" +
    searchBox("Nhập từ khóa cần tìm (phím tắt /)") +
    "</div>" +
    '<div id="catalog-suggestions" class="catalog-suggestions" role="listbox" aria-label="Gợi ý đầu sách nhanh" hidden></div>' +
    '<div id="hero-live-hint" class="hero-live-hint" role="status" aria-live="polite"' +
    (searching ? "" : " hidden") +
    ">" +
    heroLiveHintHtml(matchedCount) +
    '</div></div><div class="hero-links"><button type="button" data-action="browseJump">' +
    icon("grid", 16) +
    'Duyệt theo chuyên ngành</button><button type="button" data-action="jumpResults">' +
    icon("settings", 16) +
    'Lọc theo năm, tình trạng</button><button type="button" data-nav="guide">' +
    icon("info", 16) +
    "Hướng dẫn mượn sách</button></div></div></section>" +
    '<div id="home-extra"' +
    (searching ? " hidden" : "") +
    ">" +
    homeInfoHtml() +
    "</div>" +
    newShelf(books) +
    '<div id="home-browse"' +
    (searching ? " hidden" : "") +
    ">" +
    browseCategoriesHtml(books) +
    "</div>" +
    '<section id="catalog-results" aria-label="Kết quả tra cứu">' +
    catalogResults() +
    "</section>"
  );
}

function catalogResults() {
  const base = filteredCatalogBooks(true);
  const cats = ["", ...new Set(catalogBooks().map((b) => b.category))];
  const books = filteredCatalogBooks();
  const hasFilters = !!(
    S.q.trim() ||
    S.category ||
    S.onlyAvailable ||
    S.onlyFavorites ||
    S.yearFrom ||
    S.yearTo
  );
  const pages = Math.max(1, Math.ceil(books.length / 12));
  S.catalogPage = Math.min(S.catalogPage, pages);
  const offset = (S.catalogPage - 1) * 12;
  const years = catalogBooks().map((b) => b.year).filter(Boolean);
  const yMin = Math.min(...years),
    yMax = Math.max(...years);
  const fieldName = (SEARCH_FIELDS.find(([v]) => v === S.field) || SEARCH_FIELDS[0])[1];
  return (
    '<div class="catalog-layout"><aside class="facets" aria-label="Bộ lọc kết quả"><div class="facet-head"><h2>Bộ lọc</h2>' +
    (hasFilters ? btn("Xóa lọc", "clearCatalog", "", "ghost sm", "close") : "") +
    '</div><section class="facet"><h3>Chuyên ngành</h3><div class="facet-list categories">' +
    cats
      .map((c) => {
        const cnt = c ? base.filter((b) => b.category === c).length : base.length;
        return (
          '<button type="button" data-category="' +
          esc(c) +
          '" aria-pressed="' +
          (c === S.category) +
          '" class="' +
          (c === S.category ? "active" : "") +
          '"><span>' +
          esc(c || "Tất cả chuyên ngành") +
          '</span><span class="cat-count">' +
          cnt +
          "</span></button>"
        );
      })
      .join("") +
    '</div></section><section class="facet"><h3>Năm xuất bản</h3><div class="year-range"><input type="number" inputmode="numeric" data-state="yearFrom" aria-label="Xuất bản từ năm" placeholder="' +
    yMin +
    '" min="1900" max="2100" value="' +
    esc(S.yearFrom) +
    '"><span aria-hidden="true">–</span><input type="number" inputmode="numeric" data-state="yearTo" aria-label="Xuất bản đến năm" placeholder="' +
    yMax +
    '" min="1900" max="2100" value="' +
    esc(S.yearTo) +
    '"></div></section><section class="facet"><h3>Tình trạng</h3><label class="checkbox-label"><input data-state="onlyAvailable" type="checkbox" ' +
    (S.onlyAvailable ? "checked" : "") +
    ">Chỉ sách còn bản sẵn</label>" +
    (role() === "student"
      ? '<label class="checkbox-label"><input data-state="onlyFavorites" type="checkbox" ' +
        (S.onlyFavorites ? "checked" : "") +
        ">Chỉ sách yêu thích</label>"
      : "") +
    '</section></aside><div class="results-col"><div class="catalog-controls"><h2>' +
    (S.q.trim() ? "Kết quả tìm kiếm" : "Danh mục sách") +
    ' <span aria-live="polite">' +
    books.length +
    " đầu sách</span></h2>" +
    '<label class="sort-label">Sắp xếp <select aria-label="Sắp xếp sách" id="sort-select" data-state="sort"><option value="default">Mặc định</option><option value="new" ' +
    (S.sort === "new" ? "selected" : "") +
    '>Mới xuất bản</option><option value="title" ' +
    (S.sort === "title" ? "selected" : "") +
    '>Tên A–Z</option><option value="rating" ' +
    (S.sort === "rating" ? "selected" : "") +
    ">Đánh giá cao</option></select></label></div>" +
    (S.q.trim() && S.field !== "all"
      ? '<p class="results-scope">Tìm trong <strong>' + esc(fieldName) + "</strong>: “" + esc(S.q.trim()) + "”</p>"
      : "") +
    (books.length
      ? '<div class="book-grid">' +
        books.slice(offset, offset + 12).map(bookCard).join("") +
        "</div>"
      : S.onlyFavorites && !S.q.trim() && !S.category && !S.onlyAvailable
        ? '<div class="empty">' +
          icon("heart", 34) +
          "<h3>Tủ sách yêu thích đang trống</h3><p>Nhấn biểu tượng trái tim trên các đầu sách để lưu lại theo dõi và mượn sau.</p>" +
          btn("Xem tất cả sách", "clearCatalog", "", "secondary") +
          "</div>"
        : '<div class="empty">' +
          icon("search", 34) +
          "<h3>Không tìm thấy sách phù hợp</h3><p>Thử từ khóa khác, đổi trường tìm thành “Mọi trường” hoặc bỏ bớt bộ lọc.</p>" +
          btn("Xóa bộ lọc", "clearCatalog", "", "secondary") +
          "</div>") +
    (pages > 1
      ? '<div class="pagination"><button type="button" class="button secondary sm" data-action="catalogPrev" ' +
        (S.catalogPage === 1 ? "disabled" : "") +
        ">← Trang trước</button><span>Trang " +
        S.catalogPage +
        " / " +
        pages +
        '</span><button type="button" class="button secondary sm" data-action="catalogNext" ' +
        (S.catalogPage === pages ? "disabled" : "") +
        ">Trang sau →</button></div>"
      : "") +
    "</div></div>"
  );
}

function policyHtml() {
  const cfg = siteCfg();
  return (
      '<div class="policy-content"><p>Hướng dẫn sử dụng dịch vụ tra cứu và mượn – trả tài liệu tại <strong>' +
      esc(cfg.siteName) +
      "</strong>:</p>" +
      "<h4>1. Thủ tục mượn & trả sách tại Quầy Lưu hành</h4><ol>" +
      "<li>Tra cứu sách trực tuyến để kiểm tra số bản sẵn có và ghi nhớ vị trí kệ kho mở, hoặc bấm <strong>Mượn sách</strong> 1 chạm ngay trên thẻ sách.</li>" +
      "<li>Xuất trình <strong>Thẻ bạn đọc điện tử</strong> hoặc mã số sinh viên tại <strong>Quầy Lưu hành</strong> để thủ thư lập phiếu.</li>" +
      "<li>Khi trả sách, mang tài liệu đến Quầy Lưu hành để xác nhận trả từng cuốn và hoàn tất phí quá hạn (nếu có).</li></ol>" +
      "<h4>2. Hạn mức mượn, gia hạn & đặt trước</h4><ol>" +
      "<li>Sinh viên được mượn tối đa <strong>" +
      D.settings.maxBooks +
      " cuốn</strong> chưa trả cùng lúc, thời hạn <strong>" +
      D.settings.loanDays +
      " ngày</strong> (quản trị viên có thể điều chỉnh theo quy định từng học kỳ).</li>" +
      "<li>Được gia hạn trực tuyến hoặc tại quầy <strong>" +
      D.settings.maxRenewals +
      " lần</strong> khi sách chưa quá hạn, không nợ sách trễ hạn và không có bạn đọc khác đang đặt trước.</li>" +
      "<li>Khi sách hết bản sẵn có, bạn có thể <strong>Đặt trước</strong> để xếp hàng; hệ thống tự thông báo và giữ sách trong <strong>" +
      D.settings.reservationHoldDays +
      " ngày</strong> ngay khi có bản trả về.</li>" +
      "<li>Yêu cầu mượn trực tuyến sẽ tự động hủy sau <strong>" +
      D.settings.requestHoldDays +
      " ngày</strong> nếu sinh viên chưa đến Quầy Lưu hành nhận sách.</li></ol>" +
      "<h4>3. Quy định quá hạn, bồi thường & nội quy</h4><ul>" +
      "<li>Phí trả sách quá hạn: <strong>" +
      money(D.settings.finePerDay) +
      "/cuốn/ngày</strong>. Sinh viên còn sách quá hạn cần trả sách trước khi mượn mới.</li>" +
      (D.settings.overdueLockDays > 0
        ? "<li>Quá hạn từ <strong>" +
          D.settings.overdueLockDays +
          " ngày</strong> trở lên sẽ tự động khóa quyền mượn trong <strong>" +
          D.settings.lockMonths +
          " tháng</strong> (tự mở khóa khi hết hạn khóa và không còn sách quá hạn).</li>"
        : "") +
      (D.settings.maxUnpaidFine > 0
        ? "<li>Tổng phí phạt chưa thanh toán từ <strong>" +
          money(D.settings.maxUnpaidFine) +
          "</strong> trở lên sẽ tạm dừng quyền mượn mới và gia hạn cho đến khi thanh toán tại quầy.</li>"
        : "") +
      "<li>Trường hợp làm mất hoặc hư hỏng sách: bồi thường đúng ấn phẩm mới kèm phí xử lý kỹ thuật, hoặc bồi thường tiền mặt theo quy định thư viện (gấp 2 lần giá bìa đối với tài liệu thông thường).</li>" +
      "<li>Không dùng chung thẻ bạn đọc; giữ gìn tài liệu sạch đẹp, không viết vẽ hay làm rách trang sách.</li></ul>" +
      '<div class="policy-box">Giờ phục vụ: ' +
      esc(cfg.serviceHours) +
      '. Sinh viên có thể gửi yêu cầu trực tuyến trước để nhận tài liệu thuận tiện.</div></div>'
  );
}

function guidePage() {
  const cfg = siteCfg();
  const st = D.settings;
  const stu = patronPolicy({ patron_type: "student" });
  const lec = patronPolicy({ patron_type: "lecturer" });
  const steps = [
    ["Tra cứu", "Gõ tên sách, tác giả hoặc ISBN ở trang Tra cứu. Mỗi đầu sách ghi rõ số bản còn và vị trí kệ."],
    ["Gửi yêu cầu", "Đăng nhập rồi bấm Mượn sách. Hết bản thì bấm Đặt trước để xếp hàng chờ."],
    ["Nhận sách", "Đến Quầy Lưu hành trong " + st.requestHoldDays + " ngày, đưa Thẻ bạn đọc hoặc MSSV để thủ thư lập phiếu."],
    ["Gia hạn, trả sách", "Gia hạn ngay trong Sách của tôi trước hạn trả. Trả sách tại quầy, thủ thư xác nhận từng cuốn."],
  ];
  const faq = [
    ["Vì sao nút Mượn sách bị mờ?", "Bạn đang mượn đủ số cuốn tối đa, có sách quá hạn, nợ phạt từ " + money(st.maxUnpaidFine) + " trở lên hoặc tài khoản bị khóa quyền mượn. Rê chuột lên nút để xem lý do."],
    ["Đặt trước rồi bao giờ có sách?", "Khi có người trả, hệ thống gửi thông báo và giữ sách cho bạn " + st.reservationHoldDays + " ngày. Quá hạn giữ thì lượt chuyển cho người kế tiếp."],
    ["Không gia hạn được?", "Chỉ gia hạn được khi sách chưa quá hạn, chưa dùng hết " + st.maxRenewals + " lần gia hạn và không có ai đang đặt trước cuốn đó."],
    ["Xem phí phạt ở đâu?", "Vào Sách của tôi, thẻ Phí phạt. Phí đóng trực tiếp tại Quầy Lưu hành."],
    ["Lưu sách để mượn sau?", "Bấm biểu tượng trái tim trên bìa sách. Danh sách nằm ở mục Sách yêu thích."],
  ];
  return (
    heading("Hướng dẫn & Nội quy", "Cách mượn sách, quy định mượn trả và giải đáp các câu hỏi sinh viên hay gặp.") +
    '<div class="guide-layout"><div class="guide-main"><section class="panel guide-section"><h2>Mượn sách trong 4 bước</h2><ol class="guide-steps">' +
    steps
      .map(([t, d], i) => '<li><span class="step-no">' + (i + 1) + "</span><div><strong>" + t + "</strong><p>" + esc(d) + "</p></div></li>")
      .join("") +
    '</ol></section><section class="panel guide-section"><h2>Hạn mức theo loại bạn đọc</h2>' +
    table(
      ["Loại bạn đọc", "Số cuốn tối đa", "Thời hạn mượn", "Số lần gia hạn"],
      [stu, lec].map(
        (p) =>
          "<tr><td><strong>" +
          p.label +
          "</strong></td><td>" +
          [p.maxBooks + " cuốn", p.loanDays + " ngày", p.maxRenewals + " lần"].join("</td><td>") +
          "</td></tr>",
      ),
    ) +
    '</section><section class="panel guide-section"><h2>Nội quy mượn trả</h2>' +
    policyHtml() +
    '</section></div><aside class="guide-side"><section class="panel guide-section"><h2>Giờ phục vụ</h2><p><strong>' +
    esc(cfg.serviceHours) +
    '</strong></p><p class="muted">' +
    esc(cfg.footerRight) +
    '</p></section><section class="panel guide-section"><h2>Câu hỏi thường gặp</h2><div class="faq">' +
    faq.map(([q, a]) => "<h3>" + q + "</h3><p>" + esc(a) + "</p>").join("") +
    "</div></section></aside></div>"
  );
}

/* ==========================================================================
   LOANS TABLE, OVERVIEW & FAVORITES
   ========================================================================== */
const hasWaitlistBlock = (i) => {
  const bk = bookById(i.book_id);
  return !!(bk && freeAvail(bk) <= 0 && waitingOnlyCount(bk) > 0);
};
const renewBlockReason = (i) => {
  if (i.returned_at) return "";
  const stu = D.students.find((s) => s.id === i.student_id);
  if (stu && stu.status !== "active")
    return stu.locked_until
      ? "Khóa đến " + fmt(stu.locked_until)
      : "Tài khoản đang bị khóa";
  const stuUnpaid = studentUnpaidTotal(i.student_id);
  if (isDebtBlocked(stuUnpaid))
    return (
      "Nợ phạt " +
      money(stuUnpaid) +
      " (≥ " +
      money(D.settings.maxUnpaidFine) +
      ")"
    );
  if (i.due_at < D.today) return "Đã quá hạn, cần trả tại quầy";
  const pol = patronPolicy(stu || { patron_type: i.patron_type });
  if ((i.renewals || 0) >= pol.maxRenewals)
    return "Đã dùng hết lượt gia hạn (" + pol.maxRenewals + " lần)";
  if (hasWaitlistBlock(i)) return "Có bạn đọc đang đặt trước";
  if (
    D.loans.some(
      (x) =>
        x.student_id === i.student_id && !x.returned_at && x.due_at < D.today,
    )
  )
    return "Còn sách khác quá hạn";
  return "";
};
const renewable = (i) => !i.returned_at && !renewBlockReason(i);

function dueProgressHtml(i) {
  if (i.returned_at || !i.borrowed_at || !i.due_at) return "";
  const totalDays = Math.max(1, days(i.borrowed_at, i.due_at));
  const elapsed = Math.max(0, days(i.borrowed_at, D.today));
  const isLate = i.due_at < D.today;
  const rem = isLate ? 0 : days(D.today, i.due_at);
  const pct = isLate ? 100 : Math.min(100, Math.max(8, Math.round((elapsed / totalDays) * 100)));
  const tone = isLate ? "late" : rem <= 3 ? "warn" : "ok";
  return (
    '<div class="due-progress ' +
    tone +
    '" title="' +
    esc(isLate ? "Đã quá hạn " + days(i.due_at) + " ngày" : "Còn " + rem + " / " + totalDays + " ngày") +
    '"><span style="width:' +
    pct +
    '%"></span></div>'
  );
}
function loanStatus(i) {
  if (i.returned_at) {
    if (i.return_condition === "lost") return badge("Trả mất", "danger");
    if (i.return_condition === "damaged") return badge("Trả hỏng", "warning");
    return badge("Đã trả", "success");
  }
  const bar = dueProgressHtml(i);
  if (i.due_at < D.today) {
    const est = estimatedFine(i);
    return (
      badge("Quá hạn " + days(i.due_at) + " ngày", "danger") +
      bar +
      (est ? "<small>Tạm tính " + money(est) + "</small>" : "")
    );
  }
  const rem = days(D.today, i.due_at);
  if (rem === 0) return badge("Hạn trả hôm nay", "warning") + bar;
  return (
    (rem <= 3
      ? badge("Còn " + rem + " ngày", "warning")
      : badge("Đang mượn", "info")) + bar
  );
}

function responsiveRow(row, headers) {
  let i = 0;
  return row.replace(
    /<td>/g,
    () => '<td data-label="' + esc(headers[i++] || "Thao tác") + '">',
  );
}
function table(headers, rows) {
  return (
    '<div class="panel table-scroll" tabindex="0" role="region" aria-label="Bảng dữ liệu"><table><thead><tr>' +
    headers
      .map((h) => '<th scope="col">' + (h || "Thao tác") + "</th>")
      .join("") +
    "</tr></thead><tbody>" +
    rows.map((row) => responsiveRow(row, headers)).join("") +
    "</tbody></table>" +
    (!rows.length ? blank("Chưa có dữ liệu phù hợp") : "") +
    "</div>"
  );
}

function loanTable(items, showStudent = false, opts = {}) {
  const canOperate = role() === "librarian";
  const canRenew = role() === "librarian" || role() === "student";
  const canPrint = role() === "librarian" || role() === "student";
  const hideReturnCol = !!opts.hideReturnCol;
  const columns = [
    "Sách và bản sách",
    ...(showStudent ? ["Sinh viên"] : []),
    "Ngày mượn",
    "Hạn trả",
    "Trạng thái",
    ...(!hideReturnCol ? [canPrint ? "Thao tác / Ngày trả" : "Ngày trả"] : []),
  ];
  if (!items.length) return blank("Chưa có lượt mượn phù hợp");
  return (
    '<div class="table-scroll" tabindex="0" role="region" aria-label="Bảng mượn trả"><table><thead><tr>' +
    columns.map((label) => '<th scope="col">' + label + "</th>").join("") +
    "</tr></thead><tbody>" +
    items
      .map((i) => {
        const blockReason = !i.returned_at && canRenew ? renewBlockReason(i) : "";
        const titleCell = bookById(i.book_id)
          ? '<button type="button" class="table-book-link" data-action="detail" data-id="' +
            esc(i.book_id) +
            '" title="' +
            esc(i.title) +
            '">' +
            esc(i.title) +
            "</button>"
          : '<strong title="' + esc(i.title) + '">' + esc(i.title) + "</strong>";
        const returnCondBadge =
          i.return_condition === "lost"
            ? badge("Trả mất", "danger")
            : i.return_condition === "damaged"
              ? badge("Trả hỏng", "warning")
              : "";
        return responsiveRow(
          '<tr><td><div class="table-book">' +
            miniCover(i.book_id, i.color) +
            "<div>" +
            titleCell +
            "<small>" +
            esc(i.copy_id + " · " + i.loan_id) +
            (i.shelf ? " · " + esc(i.shelf) : "") +
            "</small></div></div></td>" +
            (showStudent
              ? "<td><strong>" +
                esc(i.student_name) +
                "</strong><small>" +
                esc(i.student_id) +
                "</small></td>"
              : "") +
            "<td>" +
            fmt(i.borrowed_at) +
            "</td><td>" +
            fmt(i.due_at) +
            (i.renewals ? "<small>Đã gia hạn " + i.renewals + " lần</small>" : "") +
            (blockReason
              ? '<small class="renew-hint">Không gia hạn: ' + esc(blockReason) + "</small>"
              : "") +
            "</td><td>" +
            loanStatus(i) +
            "</td>" +
            (!hideReturnCol
              ? "<td>" +
                (i.returned_at
                  ? '<div class="row-actions"><span>' +
                    fmt(i.returned_at) +
                    (returnCondBadge ? "<br>" + returnCondBadge : "") +
                    "</span>" +
                    (canPrint ? btn("Phiếu", "printLoan", i.loan_id, "secondary sm", "print") : "") +
                    "</div>"
                  : canPrint
                    ? '<div class="row-actions">' +
                      (canOperate ? btn("Nhận trả", "return", i.id, "") : "") +
                      (canRenew && !blockReason
                        ? btn("Gia hạn", "renew", i.id, "secondary")
                        : "") +
                      btn("In phiếu", "printLoan", i.loan_id, "secondary sm", "print") +
                      "</div>"
                    : '<span class="muted">Chưa trả</span>') +
                "</td>"
              : "") +
            "</tr>",
          columns,
        );
      })
      .join("") +
    "</tbody></table></div>"
  );
}

function overview() {
  const readyRes = D.reservations.filter((r) => r.status === "ready");
  const unpaid = unpaidFines();
  const unpaidAmt = unpaid.reduce((s, f) => s + f.amount, 0);
  const stu = role() === "student" ? D.students[0] : null;
  const stuBlocked = !!(stu && stu.status !== "active");
  const debtBlocked = role() === "student" && isDebtBlocked(unpaidAmt);
  const soonList = dueSoon().sort((a, b) => a.due_at.localeCompare(b.due_at));
  const firstSoon = soonList[0];
  let rightSide = "";
  if (role() === "student") {
    rightSide =
      '<div class="panel" style="padding:20px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:14px"><h2>Thẻ bạn đọc điện tử</h2><div class="row-actions"><button type="button" class="button secondary sm" data-nav="profile">Hồ sơ</button>' +
      btn("In thẻ", "printCard", "", "secondary sm", "print") +
      "</div></div>" +
      studentLibraryCard(D.students[0]) +
      '<p class="muted" style="font-size:13px;margin-top:12px">Xuất trình mã vạch này tại Quầy Lưu hành khi giao nhận tài liệu.</p></div>';
  } else if (role() === "librarian") {
    const pendReqs = D.requests.filter((q) => q.status === "pending");
    rightSide =
      '<div class="panel"><div class="panel-head"><h2>Cần xử lý tại quầy</h2>' +
      '<button type="button" class="button secondary sm" data-nav="requests">Mở tất cả</button></div><div class="activity-list">' +
      (pendReqs.length || readyRes.length
        ? [
          ...pendReqs.slice(0, 4).map((q) => {
            const bk = bookById(q.book_id);
            const avail = freeAvail(bk);
            return (
              '<div><span class="activity-dot"></span><div><strong>Yêu cầu ' +
              esc(q.id) +
              " · " +
              esc(q.student_name) +
              "</strong><p>" +
              esc(q.title) +
              ' ' +
              badge(
                avail > 0 ? "Còn " + avail + " bản" : "Hết bản sẵn",
                avail > 0 ? "success" : "warning",
              ) +
              '</p><div class="row-actions" style="margin-top:6px">' +
              btn("Giao sách", "fulfillRequest", q.id, "sm") +
              btn("Từ chối", "declineRequest", q.id, "secondary sm") +
              "</div></div></div>"
            );
          }),
          ...readyRes.slice(0, 3).map(
            (r) =>
              '<div><span class="activity-dot"></span><div><strong>Đặt trước ' +
              esc(r.id) +
              " sẵn sàng</strong><p>" +
              esc(r.student_name + " · " + r.title) +
              "</p>" +
              (r.expires_at
                ? "<small>Giữ sách đến ngày " + fmt(r.expires_at) + "</small>"
                : "") +
              '<div class="row-actions" style="margin-top:6px">' +
              btn("Giao sách", "fulfillReservation", r.id, "gold sm") +
              "</div></div></div>",
          ),
        ].join("")
        : blank("Không có yêu cầu tồn đọng", "Mọi yêu cầu mượn và đặt trước đều đã được xử lý.")) +
      "</div></div>";
  } else {
    rightSide =
      '<div class="panel" style="padding:20px"><h2 style="margin-bottom:12px">Cấu hình nghiệp vụ hiện hành</h2><div class="book-dl" style="margin:0">' +
      [
        ["Giới hạn mượn", D.settings.maxBooks + " cuốn"],
        ["Thời hạn mượn", D.settings.loanDays + " ngày"],
        ["Số lần gia hạn", D.settings.maxRenewals + " lần"],
        ["Phí quá hạn", money(D.settings.finePerDay) + "/ngày"],
        [
          "Giữ đặt trước / Hủy yêu cầu",
          D.settings.reservationHoldDays + " / " + D.settings.requestHoldDays + " ngày",
        ],
        [
          "Tự khóa quá hạn",
          D.settings.overdueLockDays > 0
            ? "≥ " + D.settings.overdueLockDays + " ngày → khóa " + D.settings.lockMonths + " tháng"
            : "Đang tắt",
        ],
        [
          "Ngưỡng nợ chặn mượn",
          D.settings.maxUnpaidFine > 0 ? money(D.settings.maxUnpaidFine) : "Không giới hạn",
        ],
        ["Tổng đầu sách", D.books.length + " đầu sách"],
      ]
        .map(([k, v]) => "<div><dt>" + k + "</dt><dd>" + esc(v) + "</dd></div>")
        .join("") +
      '</div><div style="display:grid;gap:8px;margin-top:14px">' +
      '<button type="button" class="button full" data-nav="site">' +
      icon("edit", 16) +
      "Chỉnh sửa trang web</button>" +
      '<button type="button" class="button secondary full" data-nav="rules">' +
      icon("settings", 16) +
      "Quy định mượn trả</button>" +
      '<button type="button" class="button secondary full" data-nav="books">' +
      icon("book", 16) +
      "Quản lý kho sách</button></div></div>";
  }

  return (
    heading(
      "Xin chào " + esc(account().name.split(" ").at(-1)) + "!",
      role() === "student"
        ? "Bảng điều khiển học tập và theo dõi mượn trả tại Thư viện Đại học."
        : role() === "admin"
          ? "Quản trị tài khoản, phân quyền và chính sách phục vụ thư viện."
          : "Điều hành nghiệp vụ Quầy Lưu hành, hàng đợi đặt trước và thu phí quá hạn.",
      '<button type="button" class="button" data-nav="' +
      (role() === "student"
        ? "catalog"
        : role() === "admin"
          ? "accounts"
          : "circulation") +
      '">' +
      icon("arrow", 16) +
      (role() === "student"
        ? "Tra cứu sách"
        : role() === "admin"
          ? "Quản lý tài khoản"
          : "Mở quầy mượn trả") +
      "</button>",
    ) +
    stats() +
    (stuBlocked
      ? '<div class="notice danger">' +
      icon("shield", 22) +
      "<span><strong>Quyền mượn sách đang bị khóa" +
      (stu.locked_until ? " đến " + fmt(stu.locked_until) : "") +
      ".</strong> " +
      (stu.locked_until
        ? "Tài khoản bị tạm khóa " +
          D.settings.lockMonths +
          " tháng do có sách quá hạn từ " +
          D.settings.overdueLockDays +
          " ngày trở lên. Quyền mượn tự mở lại sau ngày " +
          fmt(stu.locked_until) +
          " khi đã trả hết sách quá hạn, hoặc liên hệ Quầy Lưu hành."
        : "Vui lòng liên hệ Quầy Lưu hành để kiểm tra và mở lại quyền mượn.") +
      '</span><button type="button" class="button secondary sm" data-nav="profile" style="margin-left:auto">Xem thẻ & hồ sơ</button></div>'
      : "") +
    (debtBlocked
      ? '<div class="notice danger">' +
      icon("coin", 22) +
      "<span><strong>Tạm dừng mượn mới và gia hạn do nợ phí phạt (" +
      money(unpaidAmt) +
      ").</strong> Tổng phí phạt chưa thanh toán đã đạt/vượt ngưỡng " +
      money(D.settings.maxUnpaidFine) +
      '. Vui lòng thanh toán tại Quầy Lưu hành để tiếp tục mượn sách.</span><button type="button" class="button secondary sm" data-nav="fines" style="margin-left:auto">Xem phí phạt</button></div>'
      : "") +
    (role() === "student" && readyRes.length
      ? '<div class="notice success">' +
      icon("check", 22) +
      "<span><strong>Tin vui! Có " +
      readyRes.length +
      " cuốn sách bạn đặt trước đã sẵn sàng nhận tại quầy.</strong> Hãy đến nhận trước ngày " +
      fmt(readyRes[0].expires_at) +
      '.</span><button type="button" class="button sm" data-nav="reservations" style="margin-left:auto">Xem đặt trước</button></div>'
      : "") +
    (role() === "student" && late().length
      ? '<div class="notice danger">' +
      icon("clock", 22) +
      "<span><strong>Bạn có " +
      late().length +
      " cuốn quá hạn</strong> (phí tạm tính " +
      money(late().reduce((s, i) => s + estimatedFine(i), 0)) +
      "). Vui lòng hoàn trả tại quầy trước khi mượn mới hoặc gia hạn.</span></div>"
      : "") +
    (role() === "student" && soonList.length
      ? '<div class="notice warning">' +
      icon("clock", 22) +
      "<span><strong>Sắp đến hạn trả: " +
      soonList.length +
      " cuốn</strong> — cuốn <em>" +
      esc(firstSoon.title) +
      "</em> " +
      (days(D.today, firstSoon.due_at) === 0
        ? "đến hạn <strong>hôm nay</strong>"
        : "còn <strong>" + days(D.today, firstSoon.due_at) + " ngày</strong> (" + fmt(firstSoon.due_at) + ")") +
      '.</span><div class="row-actions" style="margin-left:auto">' +
      (renewable(firstSoon) ? btn("Gia hạn ngay", "renew", firstSoon.id, "sm") : "") +
      '<button type="button" class="button secondary sm" data-nav="mybooks">Xem chi tiết</button></div></div>'
      : "") +
    (role() === "student" && unpaid.length && !debtBlocked
      ? '<div class="notice warning">' +
      icon("coin", 22) +
      "<span>Bạn có <strong>" +
      unpaid.length +
      " phiếu phạt chưa thanh toán</strong> (" +
      money(unpaidAmt) +
      ').</span><button type="button" class="button secondary sm" data-nav="fines" style="margin-left:auto">Xem chi tiết</button></div>'
      : "") +
    '<div class="overview-split"><div class="panel"><div class="panel-head"><h2>' +
    (role() === "admin"
      ? "Nhật ký hệ thống gần đây"
      : role() === "student"
        ? "Sách bạn đang mượn"
        : "Các lượt mượn đang mở") +
    '</h2><button type="button" class="button secondary sm" data-nav="' +
    (role() === "admin"
      ? "logs"
      : role() === "student"
        ? "mybooks"
        : "circulation") +
    '">Xem tất cả</button></div>' +
    (role() === "admin"
      ? activity(D.audits.slice(0, 6))
      : loanTable(pending().slice(0, 6), role() === "librarian")) +
    "</div>" +
    rightSide +
    "</div>"
  );
}

/* ==========================================================================
   REQUESTS & RESERVATIONS (WAITLIST) PAGE
   ========================================================================== */
const requestStatus = {
  pending: ["Chờ xử lý", "warning"],
  fulfilled: ["Đã giao sách", "success"],
  declined: ["Từ chối", "danger"],
  cancelled: ["Đã hủy", "muted"],
};
const reservationStatus = {
  waiting: ["Đang xếp hàng", "info"],
  ready: ["Sẵn sàng nhận", "success"],
  fulfilled: ["Đã nhận sách", "success"],
  cancelled: ["Đã hủy", "muted"],
  expired: ["Quá hạn giữ", "danger"],
};

function requestTableHtml(tabOverride = "", ignoreFilters = false, activeOnly = false) {
  const staff = role() === "librarian";
  const tab = tabOverride || S.requestTab || "requests";
  const q = ignoreFilters ? "" : fold(S.q.trim());
  if (tab === "requests") {
    const reqItems = D.requests.filter(
      (item) =>
        (!activeOnly || item.status === "pending") &&
        (ignoreFilters || S.requestFilter === "all" || item.status === S.requestFilter) &&
        (!q ||
          fold(
            [
              item.id,
              item.book_id,
              item.title,
              item.student_id || "",
              item.student_name || "",
              item.loan_id || "",
              item.note || "",
            ].join(" "),
          ).includes(q)),
    );
    return table(
      [
        "Sách",
        ...(staff ? ["Sinh viên"] : []),
        "Ngày gửi",
        "Trạng thái",
        "Thao tác",
      ],
      reqItems.map((item) => {
        const titleEl = bookById(item.book_id)
          ? '<button type="button" class="table-book-link" data-action="detail" data-id="' +
            esc(item.book_id) +
            '">' +
            esc(item.title) +
            "</button>"
          : "<strong>" + esc(item.title) + "</strong>";
        return (
          '<tr><td><div class="table-book">' +
          miniCover(item.book_id, item.color) +
          "<div>" +
          titleEl +
          "<small>" +
          esc(item.id + " · " + item.book_id) +
          "</small></div></div></td>" +
          (staff
            ? "<td><strong>" +
              esc(item.student_name) +
              "</strong><small>" +
              esc(item.student_id + (item.class_name ? " · " + item.class_name : "")) +
              "</small></td>"
            : "") +
          "<td>" +
          fmtDateTime(item.created_at) +
          "</td><td>" +
          badge(...requestStatus[item.status]) +
          (item.loan_id ? "<small>Phiếu " + esc(item.loan_id) + "</small>" : "") +
          (item.note
            ? '<small class="request-note">' + esc(item.note) + "</small>"
            : "") +
          '</td><td><div class="row-actions">' +
          (item.status !== "pending"
            ? "—"
            : staff
              ? btn("Giao sách", "fulfillRequest", item.id) +
                btn("Từ chối", "declineRequest", item.id, "secondary")
              : btn("Hủy yêu cầu", "cancelRequest", item.id, "secondary")) +
          "</div></td></tr>"
        );
      }),
    );
  }
  const resItems = D.reservations.filter(
    (res) =>
      (!activeOnly || ["waiting", "ready"].includes(res.status)) &&
      (ignoreFilters || S.resFilter === "all" || res.status === S.resFilter) &&
      (!q ||
        fold(
          [
            res.id,
            res.book_id,
            res.title,
            res.student_id || "",
            res.student_name || "",
            res.loan_id || "",
          ].join(" "),
        ).includes(q)),
  );
  return table(
    [
      "Sách đặt trước",
      ...(staff ? ["Sinh viên"] : []),
      "Thời gian đặt",
      "Vị trí / Trạng thái",
      "Thao tác",
    ],
    resItems.map((res) => {
      const titleEl = bookById(res.book_id)
        ? '<button type="button" class="table-book-link" data-action="detail" data-id="' +
          esc(res.book_id) +
          '">' +
          esc(res.title) +
          "</button>"
        : "<strong>" + esc(res.title) + "</strong>";
      return (
        '<tr><td><div class="table-book">' +
        miniCover(res.book_id, res.color) +
        "<div>" +
        titleEl +
        "<small>" +
        esc(res.id + " · " + res.book_id) +
        "</small></div></div></td>" +
        (staff
          ? "<td><strong>" +
            esc(res.student_name) +
            "</strong><small>" +
            esc(res.student_id) +
            "</small></td>"
          : "") +
        "<td>" +
        fmtDateTime(res.created_at) +
        "</td><td>" +
        badge(...reservationStatus[res.status]) +
        (res.status === "waiting" && res.position
          ? "<small>Thứ tự xếp hàng: #" + res.position + "</small>"
          : "") +
        (res.status === "ready" && res.expires_at
          ? "<small>Giữ sách đến " + fmt(res.expires_at) + "</small>"
          : "") +
        (res.loan_id ? "<small>Phiếu " + esc(res.loan_id) + "</small>" : "") +
        '</td><td><div class="row-actions">' +
        (!["waiting", "ready"].includes(res.status)
          ? "—"
          : staff
            ? btn(
                "Giao sách",
                "fulfillReservation",
                res.id,
                res.status === "ready" ? "gold" : "",
              ) + btn("Hủy", "cancelReservation", res.id, "secondary")
            : btn("Hủy đặt trước", "cancelReservation", res.id, "secondary")) +
        "</div></td></tr>"
      );
    }),
  );
}

function circulationRequestsBody() {
  const pendReq = D.requests.filter((q) => q.status === "pending").length,
    actRes = D.reservations.filter((r) => ["waiting", "ready"].includes(r.status)).length;
  const tab = S.requestTab || "requests";
  return (
    '<div class="scope-bar"><div class="seg-switch" role="tablist" aria-label="Chọn danh sách xử lý"><button type="button" role="tab" aria-selected="' +
    String(tab === "requests") +
    '" class="' +
    (tab === "requests" ? "active" : "") +
    '" data-action="switchTab" data-tab="requestTab" data-id="requests">' +
    icon("arrows", 14) +
    'Yêu cầu mượn <span class="tab-count">' +
    pendReq +
    '</span></button><button type="button" role="tab" aria-selected="' +
    String(tab === "reservations") +
    '" class="' +
    (tab === "reservations" ? "active" : "") +
    '" data-action="switchTab" data-tab="requestTab" data-id="reservations">' +
    icon("clock", 14) +
    'Hàng đợi đặt trước <span class="tab-count">' +
    actRes +
    '</span></button></div><span class="scope-hint">' +
    (tab === "requests"
      ? "Yêu cầu chưa đến nhận tự hủy sau " + D.settings.requestHoldDays + " ngày."
      : "Giữ sách đặt trước trong " + D.settings.reservationHoldDays + " ngày khi đến lượt.") +
    '</span></div><div class="filter-bar"><div class="filter-search">' +
    searchBox(
      tab === "requests"
        ? "Tìm mã yêu cầu, tên sách, MSSV hoặc sinh viên..."
        : "Tìm mã đặt trước, tên sách, MSSV hoặc sinh viên...",
    ) +
    "</div>" +
    (tab === "requests"
      ? '<select id="request-filter" aria-label="Lọc yêu cầu" data-state="requestFilter">' +
        [
          ["all", "Tất cả trạng thái"],
          ...Object.entries(requestStatus).map(([v, [label]]) => [v, label]),
        ]
          .map(
            ([v, label]) =>
              '<option value="' +
              v +
              '" ' +
              (S.requestFilter === v ? "selected" : "") +
              ">" +
              label +
              "</option>",
          )
          .join("") +
        "</select>"
      : '<select id="res-filter" aria-label="Lọc trạng thái đặt trước" data-state="resFilter">' +
        [
          ["all", "Tất cả trạng thái"],
          ...Object.entries(reservationStatus).map(([v, [label]]) => [v, label]),
        ]
          .map(
            ([v, label]) =>
              '<option value="' +
              v +
              '" ' +
              (S.resFilter === v ? "selected" : "") +
              ">" +
              label +
              "</option>",
          )
          .join("") +
        "</select>") +
    '</div><div id="requests-table-wrap">' +
    requestTableHtml() +
    "</div>"
  );
}

/* ==========================================================================
   FINES & COMPENSATION PAGE
   ========================================================================== */
const fineStatus = {
  unpaid: ["Chưa thanh toán", "danger"],
  paid: ["Đã thanh toán", "success"],
  waived: ["Đã miễn giảm", "muted"],
};
function filteredFines() {
  const q = fold(S.q.trim());
  return D.fines.filter(
    (f) =>
      (S.fineFilter === "all" || f.status === S.fineFilter) &&
      (!q ||
        fold(
          [
            f.id,
            f.student_id || "",
            f.student_name || "",
            f.reason || "",
            f.book_title || "",
            f.copy_id || "",
            f.note || "",
          ].join(" "),
        ).includes(q)),
  );
}
function finesTableHtml() {
  const staff = role() === "librarian";
  const items = filteredFines();
  return table(
    [
      "Mã & Lý do",
      ...(staff ? ["Sinh viên"] : []),
      "Số tiền",
      "Trạng thái",
      "Thao tác",
    ],
    items.map(
      (f) =>
        "<tr><td><strong>" +
        esc(f.id) +
        " · " +
        esc(f.reason) +
        "</strong><small>" +
        (f.book_title ? esc(f.book_title) + " · " : "") +
        fmtDateTime(f.created_at) +
        (f.note ? " · Ghi chú: " + esc(f.note) : "") +
        "</small></td>" +
        (staff
          ? "<td><strong>" +
            esc(f.student_name) +
            "</strong><small>" +
            esc(f.student_id) +
            "</small></td>"
          : "") +
        "<td><strong>" +
        money(f.amount) +
        "</strong></td><td>" +
        badge(...fineStatus[f.status]) +
        (f.paid_at ? "<small>" + fmtDateTime(f.paid_at) + "</small>" : "") +
        '</td><td><div class="row-actions">' +
        (staff && f.status === "unpaid"
          ? btn("Thu tiền", "payFine", f.id) +
            btn("Miễn giảm", "waiveFine", f.id, "secondary")
          : "") +
        btn(
          f.status === "unpaid" ? "Phiếu phạt" : "Biên lai",
          "printFine",
          f.id,
          "secondary sm",
          "print",
        ) +
        "</div></td></tr>",
    ),
  );
}
function finesBody() {
  const staff = role() === "librarian";
  const unpaid = D.fines.filter((f) => f.status === "unpaid");
  const paid = D.fines.filter((f) => f.status === "paid");
  const accruing = late().reduce((s, i) => s + estimatedFine(i), 0);
  return (
    '<div class="stats"><div class="stat tone-3"><div class="stat-top"><span class="stat-icon color-3">' +
    icon("coin", 21) +
    "</span></div><p>Chưa thanh toán</p><strong>" +
    money(unpaid.reduce((s, f) => s + f.amount, 0)) +
    "</strong><small>" +
    unpaid.length +
    ' phiếu đang mở</small></div><div class="stat tone-1"><div class="stat-top"><span class="stat-icon color-1">' +
    icon("check", 21) +
    "</span></div><p>" +
    (staff ? "Đã thu hoàn tất" : "Đã thanh toán") +
    "</p><strong>" +
    money(paid.reduce((s, f) => s + f.amount, 0)) +
    "</strong><small>" +
    paid.length +
    ' phiếu đã đóng</small></div><div class="stat tone-2"><div class="stat-top"><span class="stat-icon color-2">' +
    icon("clock", 21) +
    "</span></div><p>Đang phát sinh (chưa trả)</p><strong>" +
    money(accruing) +
    "</strong><small>Từ " +
    late().length +
    ' cuốn quá hạn hiện tại</small></div><div class="stat tone-0"><div class="stat-top"><span class="stat-icon color-0">' +
    icon("settings", 21) +
    "</span></div><p>Đơn giá phạt quá hạn</p><strong>" +
    money(D.settings.finePerDay) +
    "</strong><small>Mỗi ngày trễ hạn / cuốn</small></div></div>" +
    (!staff && unpaid.length
      ? '<div class="notice compact">' +
        icon("coin", 18) +
        "<span>Vui lòng mang mã phiếu hoặc <strong>Thẻ bạn đọc điện tử</strong> đến <strong>Quầy Lưu hành</strong> để thanh toán và nhận biên lai xác nhận.</span></div>"
      : "") +
    '<div class="filter-bar"><div class="filter-search">' +
    searchBox(
      staff
        ? "Tìm mã phiếu phạt, MSSV, họ tên, lý do hoặc tên sách..."
        : "Tìm mã phiếu phạt, lý do hoặc tên sách...",
    ) +
    '</div><select id="fine-filter" data-state="fineFilter" aria-label="Lọc phiếu phạt">' +
    [
      ["all", "Tất cả trạng thái"],
      ["unpaid", "Chưa thanh toán"],
      ["paid", "Đã thanh toán"],
      ["waived", "Đã miễn giảm"],
    ]
      .map(
        ([v, l]) =>
          '<option value="' +
          v +
          '" ' +
          (S.fineFilter === v ? "selected" : "") +
          ">" +
          l +
          "</option>",
      )
      .join("") +
    '</select></div><div id="fines-table-wrap">' +
    finesTableHtml() +
    "</div>"
  );
}

/* ==========================================================================
   MANAGEMENT PAGES (BOOKS, COPIES, STUDENTS, ACCOUNTS)
   ========================================================================== */
function filteredBooksAdmin() {
  const q = fold(S.q.trim());
  return D.books.filter(
    (b) =>
      (S.bookCatFilter === "all" || b.category === S.bookCatFilter) &&
      (S.bookStatusFilter === "all" ||
        (S.bookStatusFilter === "active" && b.active) ||
        (S.bookStatusFilter === "inactive" && !b.active)) &&
      (!q ||
        fold(
          [
            b.title,
            b.author,
            b.id,
            b.isbn || "",
            (b.isbn || "").replace(/[-\s]/g, ""),
            b.category || "",
            b.publisher || "",
          ].join(" "),
        ).includes(q)),
  );
}
function filteredCopiesAdmin() {
  const q = fold(S.q.trim());
  return D.copies.filter(
    (c) =>
      (S.copyStatusFilter === "all" || c.status === S.copyStatusFilter) &&
      (!q ||
        fold(
          c.id +
            " " +
            c.book_id +
            " " +
            (bookById(c.book_id)?.title || "") +
            " " +
            c.shelf,
        ).includes(q)),
  );
}
function filteredStudentsAdmin() {
  const q = fold(S.q.trim());
  return D.students.filter((s) => {
    if (S.studentFilter === "active" && s.status !== "active") return false;
    if (S.studentFilter === "blocked" && s.status !== "blocked") return false;
    if (
      S.studentFilter === "overdue" &&
      !late().some((i) => i.student_id === s.id)
    )
      return false;
    if (
      S.studentFilter === "unpaid" &&
      !unpaidFines().some((f) => f.student_id === s.id)
    )
      return false;
    if (!q) return true;
    return fold(
      [s.id, s.name, s.class_name, s.faculty, s.email || ""].join(" "),
    ).includes(q);
  });
}
function booksTableHtml() {
  return table(
    ["Đầu sách", "Thể loại", "Tổng / Sẵn", "Đánh giá", "Trạng thái", ""],
    filteredBooksAdmin().map(
      (b) =>
        '<tr><td><div class="table-book">' +
        miniCover(b.id, b.color) +
        '<div><button type="button" class="table-book-link" data-action="detail" data-id="' +
        esc(b.id) +
        '">' +
        esc(b.title) +
        "</button><small>" +
        esc(b.id + " · " + b.author) +
        '</small></div></div></td><td class="nowrap">' +
        esc(b.category) +
        '</td><td class="nowrap"><strong>' +
        b.available +
        " / " +
        b.total +
        "</strong><small>" +
        (readyCount(b)
          ? readyCount(b) + " đang giữ" + (waitingOnlyCount(b) ? " · " + waitingOnlyCount(b) + " chờ" : "")
          : waitingOnlyCount(b)
            ? waitingOnlyCount(b) + " đang chờ"
            : "Sẵn phục vụ") +
        "</small></td><td>" +
        (b.avg_rating ? "★ " + b.avg_rating + " (" + b.review_count + ")" : "—") +
        "</td><td>" +
        badge(
          b.active ? "Đang phục vụ" : "Ngừng phục vụ",
          b.active ? "success" : "muted",
        ) +
        '</td><td><div class="row-actions">' +
        btn("+ Bản", "addCopies", b.id, "secondary sm") +
        btn("Sửa", "book", b.id, "secondary sm") +
        (role() === "admin" ? btn("Xóa", "deleteBook", b.id, "ghost sm") : "") +
        "</div></td></tr>",
    ),
  );
}
function copiesTableHtml() {
  return table(
    ["Mã bản sách", "Đầu sách", "Vị trí kệ", "Tình trạng", ""],
    filteredCopiesAdmin().map((c) => {
      const bk = bookById(c.book_id);
      const isBorrowed =
        c.status === "borrowed" || pending().some((i) => i.copy_id === c.id);
      return (
        "<tr><td><code>" +
        esc(c.id) +
        "</code></td><td>" +
        (bk
          ? '<button type="button" class="table-book-link" data-action="detail" data-id="' +
            esc(bk.id) +
            '">' +
            esc(bk.title) +
            "</button>"
          : "<strong>" + esc(c.book_id) + "</strong>") +
        "</td><td>" +
        esc(c.shelf) +
        "</td><td>" +
        badge(
          statusName[c.status] || c.status,
          c.status === "available"
            ? "success"
            : c.status === "borrowed"
              ? "warning"
              : c.status === "damaged" || c.status === "lost"
                ? "danger"
                : "muted",
        ) +
        "</td><td>" +
        (isBorrowed
          ? '<span class="muted">Đang mượn</span>'
          : btn("Chỉnh sửa", "copy", c.id, "secondary sm")) +
        "</td></tr>"
      );
    }),
  );
}
function studentsTableHtml() {
  return table(
    ["Sinh viên", "Lớp & Khoa", "Đang mượn / Nợ phạt", "Quyền mượn", ""],
    filteredStudentsAdmin().map((s) => {
      const holding = pending().filter((i) => i.student_id === s.id).length;
      const lateCnt = late().filter((i) => i.student_id === s.id).length;
      const owe = unpaidFines()
        .filter((f) => f.student_id === s.id)
        .reduce((sum, f) => sum + f.amount, 0);
      return (
        "<tr><td><strong>" +
        esc(s.name) +
        (s.patron_type === "lecturer" ? " " + badge("Giảng viên", "gold") : "") +
        "</strong><small>" +
        esc(s.id + " · " + s.email) +
        "</small></td><td><strong>" +
        esc(s.class_name) +
        "</strong><small>" +
        esc(s.faculty) +
        "</small></td><td><strong>" +
        holding +
        " cuốn" +
        (lateCnt ? " (" + lateCnt + " quá hạn)" : "") +
        "</strong>" +
        (owe
          ? '<small style="color:var(--danger)">Nợ ' +
            money(owe) +
            (isDebtBlocked(owe) ? " · Chặn mượn" : "") +
            "</small>"
          : "<small>Không nợ phí</small>") +
        "</td><td>" +
        badge(
          studentLockBadge(s, "Được mượn", "Bị khóa"),
          s.status === "active" ? "success" : "danger",
        ) +
        (s.status === "blocked" && s.locked_until
          ? "<small>Tự mở sau " + fmt(s.locked_until) + "</small>"
          : "") +
        '</td><td><div class="row-actions">' +
        btn("Hồ sơ", "studentDetail", s.id, "secondary sm") +
        btn("Sửa", "student", s.id, "secondary sm") +
        "</div></td></tr>"
      );
    }),
  );
}
function linkedStudentIds(excludeAccountId = "") {
  return new Set(
    D.accounts
      .filter((x) => x.student_id && x.id !== excludeAccountId)
      .map((x) => x.student_id),
  );
}
function studentSelectOptions(selectedId = "", excludeAccountId = "", blankLabel = "— Không liên kết —") {
  const taken = linkedStudentIds(excludeAccountId);
  return (
    '<option value="">' +
    esc(blankLabel) +
    "</option>" +
    D.students
      .map((s) => {
        const isTaken = taken.has(s.id);
        return (
          '<option value="' +
          esc(s.id) +
          '" ' +
          (selectedId === s.id ? "selected" : "") +
          (isTaken ? " disabled" : "") +
          ">" +
          esc(s.id + " · " + s.name + (isTaken ? " (Đã có tài khoản)" : "")) +
          "</option>"
        );
      })
      .join("")
  );
}
function accountsTableHtml() {
  const me = account();
  const q = fold(S.q.trim());
  const headers = ["Tài khoản", "Vai trò", "Mã sinh viên", "Trạng thái", "Thao tác"];
  let visibleCount = 0;
  const rowsHtml = D.accounts
    .map((a) => {
      const isSelf = me && a.id === me.id;
      const isEditing = S.editingAccountId === a.id;
      const searchKey = fold(
        [a.name, a.username, a.student_id || "", roleName[a.role] || ""].join(" "),
      );
      const hidden = !isEditing && !!q && !searchKey.includes(q);
      if (!hidden) visibleCount++;
      const attrs =
        ' data-acc-search="' +
        esc(searchKey) +
        '"' +
        (hidden ? " hidden" : "");
      if (isEditing) {
        return responsiveRow(
          '<tr id="inline-acc-row" class="inline-edit-row" data-acc-id="' +
            esc(a.id) +
            '"' +
            attrs +
            '><td><div class="inline-stack"><input class="inline-input" data-inline-acc="name" value="' +
            esc(a.name) +
            '" placeholder="Tên hiển thị" aria-label="Tên hiển thị"><input class="inline-input" data-inline-acc="username" value="' +
            esc(a.username) +
            '" placeholder="Tên đăng nhập" aria-label="Tên đăng nhập"></div></td><td><select class="inline-select" data-inline-acc="role" aria-label="Vai trò"' +
            (isSelf ? " disabled" : "") +
            ">" +
            Object.entries(roleName)
              .map(
                ([rv, rl]) =>
                  '<option value="' +
                  rv +
                  '" ' +
                  (a.role === rv ? "selected" : "") +
                  ">" +
                  esc(rl) +
                  "</option>",
              )
              .join("") +
            '</select></td><td><select class="inline-select" data-inline-acc="studentId" aria-label="Hồ sơ sinh viên"' +
            (a.role !== "student" ? " disabled" : "") +
            ">" +
            studentSelectOptions(a.student_id || "", a.id, "— Không liên kết —") +
            '</select></td><td><div class="inline-stack"><select class="inline-select" data-inline-acc="status" aria-label="Trạng thái"' +
            (isSelf ? " disabled" : "") +
            '><option value="active" ' +
            (a.status === "active" ? "selected" : "") +
            '>Hoạt động</option><option value="blocked" ' +
            (a.status === "blocked" ? "selected" : "") +
            '>Khóa đăng nhập</option></select><input class="inline-input" type="password" minlength="8" data-inline-acc="password" placeholder="Mật khẩu mới (≥ 8 ký tự, tùy chọn)" autocomplete="new-password" aria-label="Mật khẩu mới"></div></td><td><div class="row-actions">' +
            btn("Lưu", "saveAccountInline", a.id, "sm", "check") +
            btn("Hủy", "cancelAccountInline", "", "secondary sm") +
            "</div></td></tr>",
          headers,
        );
      }
      return responsiveRow(
        "<tr" +
          attrs +
          "><td><strong>" +
          esc(a.name) +
          (isSelf ? " (Bạn)" : "") +
          "</strong><small>@" +
          esc(a.username) +
          "</small></td><td>" +
          badge(roleName[a.role]) +
          "</td><td>" +
          esc(a.student_id || "—") +
          "</td><td>" +
          badge(
            statusName[a.status],
            a.status === "active" ? "success" : "danger",
          ) +
          '</td><td><div class="row-actions">' +
          btn("Sửa tại chỗ", "editAccountInline", a.id, "secondary sm", "edit") +
          (!isSelf
            ? btn(
                a.status === "active" ? "Khóa" : "Mở khóa",
                "toggleAccountStatus",
                a.id,
                a.status === "active" ? "ghost sm" : "sm",
              )
            : "") +
          "</div></td></tr>",
        headers,
      );
    })
    .join("");
  return (
    '<div class="panel table-scroll" tabindex="0" role="region" aria-label="Bảng tài khoản"><table><thead><tr>' +
    headers.map((h) => '<th scope="col">' + h + "</th>").join("") +
    "</tr></thead><tbody>" +
    rowsHtml +
    '</tbody></table><div id="accounts-empty"' +
    (visibleCount ? " hidden" : "") +
    ">" +
    blank("Chưa có tài khoản phù hợp") +
    "</div></div>"
  );
}
function filterAccountsDom() {
  const wrap = $("#accounts-table-wrap");
  if (!wrap) return;
  const q = fold(S.q.trim());
  let visible = 0;
  wrap.querySelectorAll("tbody tr[data-acc-search]").forEach((tr) => {
    const isEditing = tr.id === "inline-acc-row";
    const match = isEditing || !q || tr.dataset.accSearch.includes(q);
    tr.hidden = !match;
    if (match) visible++;
  });
  const emptyEl = $("#accounts-empty");
  if (emptyEl) emptyEl.hidden = visible > 0;
}

function management() {
  const v = S.view;
  if (v === "books") {
    const tab = S.booksTab || "books";
    const allCats = [...new Set(D.books.map((b) => b.category))].sort((a, b) =>
      a.localeCompare(b, "vi"),
    );
    return (
      heading(
        "Kho sách",
        tab === "copies"
          ? "Quản lý từng bản sách thực tế theo mã vạch, vị trí kệ và tình trạng."
          : "Biên mục đầu sách, ảnh bìa, ISBN và tồn kho bản sách.",
        tab === "copies"
          ? btn("Thêm bản sách", "addCopies", "", "", "plus")
          : btn("Thêm đầu sách", "book", "", "", "plus") +
            btn("Nhập CSV", "importBooks", "", "secondary", "book") +
            btn("Xuất CSV", "exportBooks", "", "secondary", "download"),
      ) +
      subTabs("booksTab", tab, [
        ["books", "Đầu sách", "book", D.books.length],
        ["copies", "Bản sách", "barcode", D.copies.length],
      ]) +
      (tab === "copies"
        ? '<div class="filter-bar"><div class="filter-search">' +
          searchBox("Tìm mã bản sách, tên sách hoặc vị trí kệ...") +
          '</div><select id="copy-status-filter" data-state="copyStatusFilter" aria-label="Lọc tình trạng">' +
          [
            ["all", "Tất cả tình trạng"],
            ["available", "Sẵn có"],
            ["borrowed", "Đang mượn"],
            ["damaged", "Hỏng"],
            ["lost", "Mất"],
            ["inactive", "Ngừng sử dụng"],
          ]
            .map(
              ([val, lbl]) =>
                '<option value="' +
                val +
                '" ' +
                (S.copyStatusFilter === val ? "selected" : "") +
                ">" +
                lbl +
                "</option>",
            )
            .join("") +
          '</select></div><div id="copies-table-wrap">' +
          copiesTableHtml() +
          "</div>"
        : '<div class="filter-bar"><div class="filter-search">' +
          searchBox("Tìm tên sách, mã, ISBN, tác giả, thể loại hoặc NXB...") +
          '</div><select id="book-cat-filter" data-state="bookCatFilter" aria-label="Lọc thể loại"><option value="all">Tất cả thể loại</option>' +
          allCats
            .map(
              (c) =>
                '<option value="' +
                esc(c) +
                '" ' +
                (S.bookCatFilter === c ? "selected" : "") +
                ">" +
                esc(c) +
                "</option>",
            )
            .join("") +
          '</select><select id="book-status-filter" data-state="bookStatusFilter" aria-label="Lọc trạng thái">' +
          [
            ["all", "Tất cả trạng thái"],
            ["active", "Đang phục vụ"],
            ["inactive", "Ngừng phục vụ"],
          ]
            .map(
              ([val, lbl]) =>
                '<option value="' +
                val +
                '" ' +
                (S.bookStatusFilter === val ? "selected" : "") +
                ">" +
                lbl +
                "</option>",
            )
            .join("") +
          '</select></div><div id="books-table-wrap">' +
          booksTableHtml() +
          "</div>")
    );
  }
  if (v === "students") {
    const tab = S.studentsTab || "students";
    return (
      heading(
        "Sinh viên & Phí phạt",
        tab === "fines"
          ? "Theo dõi phí quá hạn, bồi thường sách hỏng/mất và xác nhận thu tiền tại quầy."
          : "Quản lý hồ sơ bạn đọc, quyền mượn sách và công nợ hiện tại.",
        tab === "fines"
          ? btn("Lập phiếu phạt", "createFine", "", "", "plus") +
            btn("Xuất CSV phạt", "exportFines", "", "secondary", "download")
          : btn("Thêm sinh viên", "student", "", "", "plus") +
            btn("Xuất CSV sinh viên", "exportStudents", "", "secondary", "download"),
      ) +
      subTabs("studentsTab", tab, [
        ["students", "Hồ sơ sinh viên", "users", D.students.length],
        ["fines", "Phí phạt", "coin", unpaidFines().length],
      ]) +
      (tab === "fines"
        ? finesBody()
        : '<div class="filter-bar"><div class="filter-search">' +
          searchBox("Tìm MSSV, họ tên, lớp, khoa hoặc email...") +
          '</div><select id="student-status-filter" data-state="studentFilter" aria-label="Lọc sinh viên">' +
          [
            ["all", "Tất cả sinh viên"],
            ["active", "Được phép mượn"],
            ["blocked", "Bị khóa quyền mượn"],
            ["overdue", "Đang có sách quá hạn"],
            ["unpaid", "Đang nợ phí phạt"],
          ]
            .map(
              ([val, lbl]) =>
                '<option value="' +
                val +
                '" ' +
                (S.studentFilter === val ? "selected" : "") +
                ">" +
                lbl +
                "</option>",
            )
            .join("") +
          '</select></div><div id="students-table-wrap">' +
          studentsTableHtml() +
          "</div>")
    );
  }
  if (v === "accounts") {
    const takenIds = linkedStudentIds();
    const freeStudentCount = D.students.filter((s) => !takenIds.has(s.id)).length;
    return (
      heading(
        "Quản lý tài khoản",
        "Chỉnh sửa trực tiếp thông tin, phân quyền và trạng thái tài khoản ngay trên bảng.",
        btn(
          S.showQuickAddAccount ? "Ẩn khung thêm nhanh" : "Thêm tài khoản mới",
          "toggleQuickAddAccount",
          "",
          "",
          S.showQuickAddAccount ? "close" : "plus",
        ),
      ) +
      (S.showQuickAddAccount
        ? '<form id="inline-add-account-form" class="panel inline-add-panel"><h2>Thêm nhanh tài khoản ngay trên trang</h2><div class="inline-add-grid">' +
          input("Tên đăng nhập", "username", "", "text", 'required placeholder="vd: sinhvien02"') +
          input("Tên hiển thị", "name", "", "text", 'required placeholder="Họ và tên"') +
          select("Vai trò", "role", freeStudentCount ? "student" : "librarian", Object.entries(roleName)) +
          '<label class="field"><span>Hồ sơ sinh viên</span><select name="studentId"' +
          (freeStudentCount ? " required" : " disabled") +
          ">" +
          studentSelectOptions(
            "",
            "",
            freeStudentCount ? "Chọn hồ sơ sinh viên..." : "— Đã liên kết hết hồ sơ SV —",
          ) +
          "</select></label>" +
          input("Mật khẩu (≥ 8 ký tự)", "password", "", "password", 'required minlength="8" autocomplete="new-password"') +
          '<div><button type="submit" class="button full">' +
          icon("check", 16) +
          "Tạo tài khoản</button></div></div>" +
          (!freeStudentCount
            ? '<p class="form-hint" style="margin-top:8px">Tất cả hồ sơ sinh viên hiện có đều đã gắn tài khoản. Hãy chuyển sang vai trò Thủ thư / Quản trị viên hoặc tạo thêm hồ sơ sinh viên trước.</p>'
            : "") +
          "</form>"
        : "") +
      searchBox("Tìm tên đăng nhập, họ tên, MSSV hoặc vai trò...") +
      '<div id="accounts-table-wrap">' +
      accountsTableHtml() +
      "</div>"
    );
  }
  return "";
}

/* ==========================================================================
   CIRCULATION COUNTER + QUICK BARCODE SCANNER
   ========================================================================== */
function filteredCirculationLoans() {
  const q = fold(S.q.trim());
  return D.loans.filter(
    (i) =>
      (S.loanFilter === "all" ||
        (S.loanFilter === "active" && !i.returned_at) ||
        (S.loanFilter === "returned" && i.returned_at) ||
        (S.loanFilter === "overdue" && !i.returned_at && i.due_at < D.today)) &&
      (!q ||
        fold(
          [
            i.title,
            i.student_name,
            i.student_id,
            i.loan_id,
            i.copy_id,
            i.class_name || "",
          ].join(" "),
        ).includes(q)),
  );
}
function circulationLoans() {
  return loanTable(filteredCirculationLoans(), true);
}
function circulation() {
  const tab = S.circTab || "counter";
  const pendReq = D.requests.filter((q) => q.status === "pending").length;
  const readyRes = D.reservations.filter((r) => r.status === "ready").length;
  const queueBadge = pendReq + readyRes;
  const headerHtml =
    heading(
      "Quầy Mượn & Trả sách",
      tab === "requests"
        ? "Duyệt yêu cầu mượn trực tuyến và điều phối hàng đợi đặt trước khi có sách trả về."
        : "Quét mã nhận trả nhanh, lập phiếu mượn nhiều cuốn và theo dõi danh sách lưu hành tại quầy.",
    ) +
    subTabs("circTab", tab, [
      ["counter", "Lập phiếu & Trả sách", "arrows", pending().length],
      ["requests", "Yêu cầu & Đặt trước", "clock", queueBadge],
    ]);
  if (tab === "requests") {
    return headerHtml + circulationRequestsBody();
  }
  const choices = D.copies.filter(
    (c) => c.status === "available" && bookById(c.book_id)?.active,
  );
  return (
    headerHtml +
    '<div class="panel quick-return-bar"><div class="quick-return-label">' +
    icon("barcode", 19) +
    '<div><strong>Nhận trả nhanh bằng mã bản sách</strong><small>Nhập hoặc quét mã vạch (vd: B001-1) rồi nhấn Enter</small></div></div><div class="quick-return-controls"><input id="quick-return-input" type="search" placeholder="Nhập mã bản sách đang mượn (vd: B001-1)..." aria-label="Quét mã bản sách để nhận trả nhanh">' +
    btn("Nhận trả nhanh", "quickReturn", "", "gold", "check") +
    '</div></div><form id="borrow-form" class="panel borrow-form"><div class="borrow-form-head"><h2>' +
    icon("plus", 19) +
    'Lập phiếu mượn nhanh</h2><span class="borrow-policy-pill">' +
    icon("book", 14) +
    "Tối đa " +
    D.settings.maxBooks +
    " cuốn · " +
    D.settings.loanDays +
    " ngày · Phạt " +
    money(D.settings.finePerDay) +
    '/ngày</span></div><div class="borrow-form-grid"><div class="borrow-col"><label class="field"><span>Chọn sinh viên</span><div class="student-picker-wrap"><input id="student-picker" type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="student-suggestions" placeholder="Gõ MSSV, họ tên (có hoặc không dấu) hoặc lớp..." autocomplete="off" aria-label="Tìm và chọn sinh viên"><button type="button" id="student-picker-clear" class="search-clear-btn" data-action="clearStudentPicker" aria-label="Xóa chọn sinh viên" hidden>' +
    icon("close", 14) +
    '</button><div id="student-suggestions" class="student-suggestions" role="listbox" aria-label="Danh sách sinh viên gợi ý" hidden></div></div><input type="hidden" name="studentId" value=""></label><div id="borrow-summary"><div class="student-summary-empty">Bấm vào ô trên hoặc gõ MSSV, tên sinh viên (không cần dấu) để chọn và kiểm tra điều kiện mượn tự động.</div></div></div><div class="borrow-col"><div id="selected-copy-chips" class="selected-copy-chips" hidden></div><label class="field"><span>Tìm và chọn bản sách sẵn có</span><input id="copy-filter" type="search" placeholder="Nhập tên sách hoặc mã bản sách..." aria-label="Tìm bản sách"></label><div class="copy-picker">' +
    (choices.length
      ? choices
        .map((c) => {
          const bk = bookById(c.book_id);
          const hasHold =
            readyCount(bk) > 0 ||
            D.reservations.some(
              (r) => r.book_id === c.book_id && r.status === "ready",
            );
          const allHeld = hasHold && freeAvail(bk) <= 0;
          return (
            '<label data-copy-search="' +
            esc(fold(c.id + " " + c.book_id + " " + (bk?.title || ""))) +
            '"><input type="checkbox" name="copyIds" value="' +
            esc(c.id) +
            '"><span><strong>' +
            esc(bk?.title) +
            (hasHold
              ? " " +
                badge(
                  allHeld ? "Đang giữ đặt trước" : "Có đặt trước sẵn sàng",
                  "warning",
                )
              : "") +
            "</strong><small>" +
            esc(c.id + " · " + c.shelf) +
            "</small></span></label>"
          );
        })
        .join("")
      : '<p class="picker-empty">Không có bản sách sẵn để cho mượn.</p>') +
    '<p class="picker-empty" id="copy-no-results" hidden>Không tìm thấy bản sách phù hợp.</p></div><div class="borrow-total"><span id="borrow-count">Đã chọn 0 cuốn</span><span id="borrow-policy-cap">SV ' +
    D.settings.maxBooks +
    " cuốn (" +
    D.settings.loanDays +
    " ngày) · GV " +
    Math.max((D.settings.maxBooks || 3) * 2, 6) +
    " cuốn (" +
    Math.max((D.settings.loanDays || 14) * 2, 30) +
    ' ngày)</span></div><p class="form-error" id="borrow-error" role="alert" hidden></p><button class="button full" type="submit" disabled>' +
    icon("check", 17) +
    'Xác nhận lập phiếu mượn</button></div></div></form><div class="section-head"><div><h2>Danh sách mượn trả' +
    (late().length ? " " + badge(late().length + " quá hạn", "danger") : "") +
    '</h2></div><div class="row-actions">' +
    (late().length + dueSoon().length > 0
      ? btn("Nhắc trả sách", "remindOverdue", "", "secondary sm", "bell")
      : "") +
    '<select id="loan-filter" data-state="loanFilter" aria-label="Lọc lượt mượn">' +
    [
      ["active", "Đang mượn"],
      ["overdue", "Quá hạn (" + late().length + ")"],
      ["returned", "Đã trả"],
      ["all", "Tất cả"],
    ]
      .map(
        ([v, l]) =>
          '<option value="' +
          v +
          '" ' +
          (S.loanFilter === v ? "selected" : "") +
          ">" +
          l +
          "</option>",
      )
      .join("") +
    "</select>" +
    btn("CSV", "export", "", "secondary sm", "download") +
    "</div></div>" +
    searchBox("Tìm phiếu mượn, sách hoặc sinh viên...") +
    '<div class="panel" id="circulation-results">' +
    circulationLoans() +
    "</div>"
  );
}

/* ==========================================================================
   REPORTS & EXECUTIVE ANALYTICS DASHBOARD
   ========================================================================== */
function circulationTrendChartHtml() {
  const span = S.reportDays === 30 ? 30 : 14;
  const endStr = D.today || new Date().toISOString().slice(0, 10);
  const endMs = Date.parse(endStr + "T12:00:00Z");
  const dates = [];
  for (let offset = span - 1; offset >= 0; offset--) {
    const dt = new Date(endMs - offset * 86400000);
    dates.push(dt.toISOString().slice(0, 10));
  }
  const borrowByDay = Object.create(null);
  const returnByDay = Object.create(null);
  for (const d of dates) {
    borrowByDay[d] = 0;
    returnByDay[d] = 0;
  }
  for (const l of D.loans) {
    if (l.borrowed_at && borrowByDay[l.borrowed_at] != null) borrowByDay[l.borrowed_at]++;
    if (l.returned_at && returnByDay[l.returned_at] != null) returnByDay[l.returned_at]++;
  }
  const bVals = dates.map((d) => borrowByDay[d]);
  const rVals = dates.map((d) => returnByDay[d]);
  const totalB = bVals.reduce((a, b) => a + b, 0);
  const totalR = rVals.reduce((a, b) => a + b, 0);
  let peakIdx = -1;
  let peakSum = 0;
  for (let i = 0; i < dates.length; i++) {
    const s = bVals[i] + rVals[i];
    if (s > peakSum) {
      peakSum = s;
      peakIdx = i;
    }
  }
  const maxVal = Math.max(3, ...bVals, ...rVals);
  const yStep = Math.max(1, Math.ceil(maxVal / 3));
  const yMax = yStep * 3;
  const ticks = [0, yStep, yStep * 2, yMax];
  const W = 640,
    H = 240,
    padL = 34,
    padR = 14,
    padT = 16,
    padB = 30;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const baseY = padT + innerH;
  const yAt = (v) => padT + innerH - (v / Math.max(1, yMax)) * innerH;
  const slotW = innerW / dates.length;
  const barGap = span === 30 ? 1.5 : 3;
  const barW = Math.max(
    3.5,
    Math.min(13, (slotW - barGap - (span === 30 ? 4 : 10)) / 2),
  );
  const groupW = barW * 2 + barGap;
  const barRx = Math.min(3.5, barW / 2);

  const gridSvg = ticks
    .map((tv) => {
      const y = yAt(tv).toFixed(1);
      return (
        '<line x1="' +
        padL +
        '" y1="' +
        y +
        '" x2="' +
        (W - padR) +
        '" y2="' +
        y +
        '" class="' +
        (tv === 0 ? "trend-baseline" : "trend-grid") +
        '"/>' +
        '<text x="' +
        (padL - 8) +
        '" y="' +
        (Number(y) + 4) +
        '" text-anchor="end" class="trend-axis">' +
        tv +
        "</text>"
      );
    })
    .join("");

  const labelStep = span === 30 ? 5 : 2;
  const xLabels = dates
    .map((d, i) => {
      if (i % labelStep !== 0 && i !== dates.length - 1) return "";
      const cx = (padL + (i + 0.5) * slotW).toFixed(1);
      const short = d.slice(8, 10) + "/" + d.slice(5, 7);
      return (
        '<text x="' +
        cx +
        '" y="' +
        (H - 9) +
        '" text-anchor="middle" class="trend-axis">' +
        short +
        "</text>"
      );
    })
    .join("");

  const barsSvg = dates
    .map((d, i) => {
      const slotX = padL + i * slotW;
      const gx = slotX + (slotW - groupW) / 2;
      const bv = bVals[i];
      const rv = rVals[i];
      const bH = bv > 0 ? Math.max(4, (bv / yMax) * innerH) : 2.5;
      const rH = rv > 0 ? Math.max(4, (rv / yMax) * innerH) : 2.5;
      const bY = baseY - bH;
      const rY = baseY - rH;
      const bCls = bv > 0 ? "rpt-bar-borrow" : "rpt-bar-zero";
      const rCls = rv > 0 ? "rpt-bar-return" : "rpt-bar-zero";
      const dLabel = fmt(d);
      return (
        '<g class="rpt-bar-group"><rect x="' +
        (slotX + 1).toFixed(1) +
        '" y="' +
        padT +
        '" width="' +
        Math.max(4, slotW - 2).toFixed(1) +
        '" height="' +
        innerH +
        '" rx="5" class="rpt-bar-hover"><title>' +
        esc(dLabel + " · Mượn: " + bv + " lượt · Trả: " + rv + " lượt") +
        '</title></rect><rect x="' +
        gx.toFixed(1) +
        '" y="' +
        bY.toFixed(1) +
        '" width="' +
        barW.toFixed(1) +
        '" height="' +
        bH.toFixed(1) +
        '" rx="' +
        barRx.toFixed(1) +
        '" class="' +
        bCls +
        '"><title>' +
        esc(dLabel + " · Mượn: " + bv + " lượt") +
        '</title></rect><rect x="' +
        (gx + barW + barGap).toFixed(1) +
        '" y="' +
        rY.toFixed(1) +
        '" width="' +
        barW.toFixed(1) +
        '" height="' +
        rH.toFixed(1) +
        '" rx="' +
        barRx.toFixed(1) +
        '" class="' +
        rCls +
        '"><title>' +
        esc(dLabel + " · Trả: " + rv + " lượt") +
        "</title></rect></g>"
      );
    })
    .join("");

  return (
    '<div class="panel rpt-card trend-panel"><div class="rpt-card-head"><div><h2>Xu hướng mượn – trả</h2><p class="rpt-card-sub">Biến động lưu hành trong ' +
    span +
    ' ngày gần nhất</p></div><div class="trend-controls"><span class="rpt-summary-pill"><i class="rpt-dot borrow"></i>Mượn <strong>' +
    totalB +
    '</strong><span class="rpt-sep">·</span><i class="rpt-dot return"></i>Trả <strong>' +
    totalR +
    '</strong></span><div class="view-toggle" role="group" aria-label="Khoảng thời gian biểu đồ"><button type="button" class="trend-range-btn ' +
    (span === 14 ? "active" : "") +
    '" data-action="setReportDays" data-id="14" aria-pressed="' +
    String(span === 14) +
    '">14 ngày</button><button type="button" class="trend-range-btn ' +
    (span === 30 ? "active" : "") +
    '" data-action="setReportDays" data-id="30" aria-pressed="' +
    String(span === 30) +
    '">30 ngày</button></div></div></div><div class="trend-chart-wrap"><svg class="trend-svg" viewBox="0 0 ' +
    W +
    " " +
    H +
    '" role="img" aria-label="Biểu đồ cột kép lượt mượn và trả sách ' +
    span +
    ' ngày gần nhất">' +
    gridSvg +
    barsSvg +
    xLabels +
    '</svg></div><div class="rpt-chart-foot"><div class="trend-legend"><span><i class="swatch-borrow"></i>Lượt mượn</span><span><i class="swatch-return"></i>Lượt trả</span></div><span class="rpt-peak-note">' +
    (peakIdx >= 0
      ? "Cao điểm: <strong>" + fmt(dates[peakIdx]) + "</strong> (" + peakSum + " lượt)"
      : "Chưa phát sinh lượt mượn trả trong giai đoạn này") +
    "</span></div></div>"
  );
}

function copyDonutChartHtml(copyBreakdown, totalCopies) {
  const r = 70;
  const cx = 96;
  const cy = 96;
  const C = 2 * Math.PI * r;
  const nonZero = copyBreakdown.filter((x) => x.count > 0);
  const gap = nonZero.length > 1 ? 3.5 : 0;
  let offset = 0;
  const arcsSvg =
    totalCopies > 0
      ? nonZero
          .map((item) => {
            const frac = item.count / totalCopies;
            const rawLen = frac * C;
            const segLen = Math.max(2, rawLen - gap);
            const pct = Math.round(frac * 100);
            const dashOffset = -offset;
            offset += rawLen;
            return (
              '<circle cx="' +
              cx +
              '" cy="' +
              cy +
              '" r="' +
              r +
              '" class="rpt-donut-arc ' +
              item.cls +
              '" stroke-dasharray="' +
              segLen.toFixed(2) +
              " " +
              (C - segLen).toFixed(2) +
              '" stroke-dashoffset="' +
              dashOffset.toFixed(2) +
              '"><title>' +
              esc(item.label + ": " + item.count + " bản (" + pct + "%)") +
              "</title></circle>"
            );
          })
          .join("")
      : "";

  return (
    '<div class="panel rpt-card rpt-donut-card"><div class="rpt-card-head"><div><h2>Tình trạng kho bản sách</h2><p class="rpt-card-sub">Phân bổ theo trạng thái thực tế</p></div>' +
    badge(totalCopies + " bản", "info") +
    '</div><div class="rpt-donut-body"><div class="rpt-donut-stage"><svg class="rpt-donut-svg" viewBox="0 0 192 192" role="img" aria-label="Biểu đồ tròn tình trạng ' +
    totalCopies +
    ' bản sách"><circle cx="' +
    cx +
    '" cy="' +
    cy +
    '" r="' +
    r +
    '" class="rpt-donut-track"/><g transform="rotate(-90 ' +
    cx +
    " " +
    cy +
    ')">' +
    arcsSvg +
    '</g></svg><div class="rpt-donut-center"><strong>' +
    totalCopies +
    '</strong><span>bản sách</span></div></div><div class="rpt-donut-legend">' +
    copyBreakdown
      .map((item) => {
        const pct = totalCopies ? Math.round((item.count / totalCopies) * 100) : 0;
        return (
          '<div class="rpt-donut-row' +
          (item.count === 0 ? " is-zero" : "") +
          '"><span class="rpt-donut-label"><i class="rpt-swatch ' +
          item.cls +
          '"></i>' +
          esc(item.label) +
          '</span><span class="rpt-donut-val"><strong>' +
          item.count +
          ' bản</strong><span class="rpt-pct">' +
          pct +
          "%</span></span></div>"
        );
      })
      .join("") +
    "</div></div></div>"
  );
}

function filteredAudits() {
  const q = fold(S.q.trim());
  return D.audits.filter(
    (a) =>
      (S.auditActionFilter === "all" || a.action === S.auditActionFilter) &&
      (!q ||
        fold(
          [a.action, a.detail, a.account_name || "Hệ thống", a.created_at || ""].join(
            " ",
          ),
        ).includes(q)),
  );
}

function reportRankBodyHtml() {
  const rankTab = S.reportRankTab || "books";
  if (rankTab === "readers") {
    const topReaders = D.students
      .map((s) => ({
        ...s,
        count: D.loans.filter((i) => i.student_id === s.id).length,
      }))
      .filter((s) => s.count)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
    return topReaders.length
      ? '<div class="rpt-rank-list">' +
        topReaders
          .map((s, i) => {
            const initial = (
              s.name?.trim().split(/\s+/).at(-1)?.charAt(0) || "S"
            ).toUpperCase();
            return (
              '<div class="rpt-rank-row"><span class="rank-medal r' +
              (i + 1) +
              '">' +
              (i + 1) +
              '</span><span class="rpt-reader-avatar tone-' +
              (i % 4) +
              '" aria-hidden="true">' +
              esc(initial) +
              '</span><div class="rpt-rank-info">' +
              (role() === "librarian"
                ? '<button type="button" class="table-book-link" data-action="studentDetail" data-id="' +
                  esc(s.id) +
                  '">' +
                  esc(s.name) +
                  "</button>"
                : "<strong>" + esc(s.name) + "</strong>") +
              "<small>" +
              esc(s.id + " · " + s.class_name) +
              "</small></div>" +
              badge(s.count + " cuốn", "info") +
              "</div>"
            );
          })
          .join("") +
        "</div>"
      : blank("Chưa có dữ liệu bạn đọc");
  }
  if (rankTab === "categories") {
    const catCounts = [...new Set(D.books.map((b) => b.category))]
      .map((c) => ({
        cat: c,
        count: D.books.filter((b) => b.category === c).length,
      }))
      .sort((a, b) => b.count - a.count || a.cat.localeCompare(b.cat, "vi"));
    const catMax = Math.max(1, catCounts[0]?.count || 1);
    return catCounts.length
      ? '<div class="rpt-cat-list">' +
        catCounts
          .map(({ cat, count }, idx) => {
            const pct = D.books.length ? Math.round((count / D.books.length) * 100) : 0;
            const barWidth = Math.max(6, Math.round((count / catMax) * 100));
            return (
              '<div class="rpt-cat-row"><div class="rpt-cat-top"><span class="rpt-cat-name">' +
              esc(cat) +
              '</span><span class="rpt-cat-meta"><strong>' +
              count +
              ' đầu sách</strong><span class="rpt-pct">' +
              pct +
              '%</span></span></div><div class="rpt-cat-track"><span class="' +
              (idx === 0 ? "is-lead" : "") +
              '" style="width:' +
              barWidth +
              '%"></span></div></div>'
            );
          })
          .join("") +
        "</div>"
      : blank("Chưa có chuyên ngành");
  }
  const popular = D.books
    .map((b) => ({
      ...b,
      count: D.loans.filter((i) => i.book_id === b.id).length,
    }))
    .filter((b) => b.count)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
  return popular.length
    ? '<div class="rpt-rank-list">' +
      popular
        .map(
          (b, i) =>
            '<div class="rpt-rank-row"><span class="rank-medal r' +
            (i + 1) +
            '">' +
            (i + 1) +
            "</span>" +
            miniCover(b.id, b.color) +
            '<div class="rpt-rank-info">' +
            (bookById(b.id)
              ? '<button type="button" class="table-book-link" data-action="detail" data-id="' +
                esc(b.id) +
                '">' +
                esc(b.title) +
                "</button>"
              : "<strong>" + esc(b.title) + "</strong>") +
            "<small>" +
            esc(b.author + (b.category ? " · " + b.category : "")) +
            "</small></div>" +
            badge(b.count + " lượt", "gold") +
            "</div>",
        )
        .join("") +
      "</div>"
    : blank("Chưa có lượt mượn");
}

function reportRankCardHtml() {
  const rankTab = S.reportRankTab || "books";
  const subTitle =
    rankTab === "readers"
      ? "Top 5 sinh viên có tần suất mượn cao nhất"
      : rankTab === "categories"
        ? "Tỷ trọng biên mục trên tổng " + D.books.length + " đầu sách"
        : "Top 5 giáo trình được mượn nhiều nhất";
  return (
    '<div class="panel rpt-card rpt-rank-card"><div class="rpt-card-head"><div><h2>Xếp hạng & Chuyên ngành</h2><p class="rpt-card-sub">' +
    esc(subTitle) +
    '</p></div><div class="rpt-rank-tabs view-toggle" role="tablist" aria-label="Chọn góc nhìn xếp hạng">' +
    [
      ["books", "Top sách"],
      ["readers", "Top bạn đọc"],
      ["categories", "Chuyên ngành"],
    ]
      .map(
        ([k, lbl]) =>
          '<button type="button" role="tab" aria-selected="' +
          String(rankTab === k) +
          '" class="trend-range-btn ' +
          (rankTab === k ? "active" : "") +
          '" data-action="setReportRankTab" data-id="' +
          k +
          '">' +
          lbl +
          "</button>",
      )
      .join("") +
    "</div></div>" +
    reportRankBodyHtml() +
    "</div>"
  );
}

function reports() {
  const isAdmin = role() === "admin";
  const tab = isAdmin ? S.reportsTab || "stats" : "stats";
  const exportMenuHtml =
    '<div class="export-menu' +
    (S.exportMenuOpen ? " open" : "") +
    '"><button type="button" class="button secondary sm" data-action="toggleExportMenu" aria-haspopup="menu" aria-expanded="' +
    String(!!S.exportMenuOpen) +
    '">' +
    icon("download", 15) +
    'Xuất CSV <span class="export-caret" aria-hidden="true">▾</span></button><div class="export-menu-list" role="menu"' +
    (S.exportMenuOpen ? "" : " hidden") +
    '><button type="button" role="menuitem" data-action="export">' +
    icon("arrows", 15) +
    'CSV Giao dịch</button><button type="button" role="menuitem" data-action="exportBooks">' +
    icon("book", 15) +
    'CSV Đầu sách</button><button type="button" role="menuitem" data-action="exportFines">' +
    icon("coin", 15) +
    "CSV Phí phạt</button></div></div>";
  const header =
    heading(
      isAdmin ? "Thống kê & Nhật ký" : "Thống kê nghiệp vụ",
      tab === "logs"
        ? "Lọc, tra cứu và xuất CSV nhật ký thao tác hệ thống."
        : "Tổng hợp kho tài liệu, xu hướng lưu hành, bạn đọc tích cực và phí phạt quá hạn.",
      tab === "stats"
        ? exportMenuHtml +
          (isAdmin
            ? btn("Sao lưu CSDL (.sqlite)", "downloadBackup", "", "gold sm", "download")
            : "")
        : btn("Xuất CSV nhật ký", "exportAudits", "", "secondary sm", "download") +
          (isAdmin
            ? btn("Sao lưu CSDL (.sqlite)", "downloadBackup", "", "gold sm", "download")
            : ""),
    ) +
    (isAdmin
      ? subTabs("reportsTab", tab, [
          ["stats", "Thống kê tổng hợp", "chart"],
          ["logs", "Nhật ký hoạt động", "clock", D.audits.length],
        ])
      : "");
  if (tab === "logs") {
    const actions = [...new Set(D.audits.map((a) => a.action))].sort((a, b) =>
      a.localeCompare(b, "vi"),
    );
    return (
      header +
      '<div class="filter-bar"><div class="filter-search">' +
      searchBox("Tìm hành động, tài khoản hoặc chi tiết nhật ký...") +
      '</div><select id="audit-action-filter" data-state="auditActionFilter" aria-label="Lọc loại hành động"><option value="all">Tất cả hành động</option>' +
      actions
        .map(
          (act) =>
            '<option value="' +
            esc(act) +
            '" ' +
            (S.auditActionFilter === act ? "selected" : "") +
            ">" +
            esc(act) +
            "</option>",
        )
        .join("") +
      '</select></div><div class="panel" id="audits-list-wrap">' +
      activity(filteredAudits()) +
      "</div>"
    );
  }
  const totalCopies = D.copies.length || D.books.reduce((n, b) => n + b.total, 0),
    availCopies = D.books.reduce((n, b) => n + b.available, 0),
    availPct = totalCopies ? Math.round((availCopies / totalCopies) * 100) : 0,
    returnedCount = D.loans.filter((i) => i.returned_at).length,
    returnPct = D.loans.length ? Math.round((returnedCount / D.loans.length) * 100) : 0,
    lateList = late(),
    lateCount = lateList.length,
    accruingAmt = lateList.reduce((s, i) => s + estimatedFine(i), 0),
    unpaidList = D.fines.filter((f) => f.status === "unpaid"),
    paidList = D.fines.filter((f) => f.status === "paid"),
    waivedList = D.fines.filter((f) => f.status === "waived"),
    unpaidAmt = unpaidList.reduce((s, f) => s + f.amount, 0),
    paidAmt = paidList.reduce((s, f) => s + f.amount, 0),
    waivedAmt = waivedList.reduce((s, f) => s + f.amount, 0),
    billedAmt = paidAmt + unpaidAmt + waivedAmt,
    collectPct = billedAmt ? Math.round((paidAmt / billedAmt) * 100) : 100,
    waivedPct = billedAmt ? Math.round((waivedAmt / billedAmt) * 100) : 0,
    unpaidPct = billedAmt ? Math.max(0, 100 - collectPct - waivedPct) : 0,
    copyBreakdown = [
      ["available", "Sẵn có trên kệ", "seg-available"],
      ["borrowed", "Đang cho mượn", "seg-borrowed"],
      ["damaged", "Hư hỏng", "seg-damaged"],
      ["lost", "Bị mất", "seg-lost"],
      ["inactive", "Ngừng sử dụng", "seg-inactive"],
    ].map(([st, lbl, cls]) => ({
      status: st,
      label: lbl,
      cls,
      count: D.copies.filter((c) => c.status === st).length,
    }));

  const kpiCards =
    '<div class="rpt-kpis">' +
    '<div class="stat rpt-kpi tone-0"><div class="stat-top"><span class="stat-icon color-0">' +
    icon("book", 20) +
    "</span>" +
    badge(availPct + "% sẵn có", "success") +
    '</div><p>Tổng kho bản sách</p><strong class="rpt-kpi-val" data-count="' +
    totalCopies +
    '">' +
    totalCopies +
    "</strong><small>" +
    D.books.length +
    " đầu sách · " +
    availCopies +
    " bản sẵn trên kệ</small></div>" +
    '<div class="stat rpt-kpi tone-1"><div class="stat-top"><span class="stat-icon color-1">' +
    icon("arrows", 20) +
    "</span>" +
    badge(returnPct + "% đã hoàn trả", "info") +
    '</div><p>Tổng lượt mượn trả</p><strong class="rpt-kpi-val" data-count="' +
    D.loans.length +
    '">' +
    D.loans.length +
    "</strong><small>" +
    pending().length +
    " đang mượn · " +
    returnedCount +
    " lượt đã trả</small></div>" +
    '<div class="stat rpt-kpi tone-3"><div class="stat-top"><span class="stat-icon color-3">' +
    icon("clock", 20) +
    "</span>" +
    badge(lateCount ? "Tạm tính " + money(accruingAmt) : "Không quá hạn", lateCount ? "danger" : "success") +
    '</div><p>Sách đang quá hạn</p><strong class="rpt-kpi-val" data-count="' +
    lateCount +
    '">' +
    lateCount +
    "</strong><small>" +
    (lateCount ? "Cần đôn đốc thu hồi tại quầy" : "Tất cả lượt mượn đều đúng hạn") +
    "</small></div>" +
    '<div class="stat rpt-kpi tone-2"><div class="stat-top"><span class="stat-icon color-2">' +
    icon("coin", 20) +
    "</span>" +
    badge(collectPct + "% đã thu", "gold") +
    '</div><p>Phí phạt đã thu</p><strong class="rpt-kpi-val" data-count="' +
    paidAmt +
    '" data-suffix=" đ">' +
    money(paidAmt) +
    "</strong><small>Chưa thanh toán: " +
    money(unpaidAmt) +
    "</small></div></div>";

  const fineCard =
    '<div class="panel rpt-card rpt-fine-compact"><div class="rpt-card-head"><div><h2>Tổng hợp thu phí phạt</h2><p class="rpt-card-sub">' +
    (accruingAmt
      ? "Đang phát sinh thêm " + money(accruingAmt) + " từ sách chưa trả"
      : "Theo dõi tỷ lệ thu hồi & miễn giảm") +
    "</p></div>" +
    badge("Tổng lập " + money(billedAmt), "gold") +
    '</div><div class="rpt-fine-progress"><div class="rpt-fine-stack" role="img" aria-label="Tỷ lệ xử lý phí phạt: Đã thu ' +
    collectPct +
    "%, Miễn giảm " +
    waivedPct +
    "%, Chưa thu " +
    unpaidPct +
    '%">' +
    (billedAmt > 0
      ? (paidAmt > 0
          ? '<span class="seg-paid" style="width:' +
            ((paidAmt / billedAmt) * 100).toFixed(2) +
            '%" title="Đã thu: ' +
            esc(money(paidAmt)) +
            '"></span>'
          : "") +
        (waivedAmt > 0
          ? '<span class="seg-waived" style="width:' +
            ((waivedAmt / billedAmt) * 100).toFixed(2) +
            '%" title="Miễn giảm: ' +
            esc(money(waivedAmt)) +
            '"></span>'
          : "") +
        (unpaidAmt > 0
          ? '<span class="seg-unpaid" style="width:' +
            ((unpaidAmt / billedAmt) * 100).toFixed(2) +
            '%" title="Chưa thu: ' +
            esc(money(unpaidAmt)) +
            '"></span>'
          : "")
      : '<span class="seg-empty" style="width:100%"></span>') +
    '</div><div class="rpt-fine-legend"><span><i class="rpt-swatch seg-paid"></i>Đã thu ' +
    (billedAmt ? collectPct + "%" : "0%") +
    '</span><span><i class="rpt-swatch seg-unpaid"></i>Chưa thu ' +
    unpaidPct +
    '%</span><span><i class="rpt-swatch seg-waived"></i>Miễn giảm ' +
    waivedPct +
    '%</span></div></div><div class="rpt-fine-tiles rpt-fine-tiles-3"><div class="rpt-fine-tile tone-success"><span>Đã thu</span><strong>' +
    money(paidAmt) +
    "</strong><small>" +
    paidList.length +
    ' phiếu</small></div><div class="rpt-fine-tile tone-danger"><span>Chưa thu</span><strong>' +
    money(unpaidAmt) +
    "</strong><small>" +
    unpaidList.length +
    ' phiếu</small></div><div class="rpt-fine-tile tone-info"><span>Miễn giảm</span><strong>' +
    money(waivedAmt) +
    "</strong><small>" +
    waivedList.length +
    " phiếu</small></div></div></div>";

  const overduePanel =
    '<div class="panel rpt-overdue-panel"><div class="panel-head"><div class="rpt-head-title"><h2>Sách quá hạn cần thu hồi</h2>' +
    badge(lateCount ? lateCount + " cuốn" : "0 quá hạn", lateCount ? "danger" : "success") +
    "</div>" +
    (role() === "librarian" && (lateCount || dueSoon().length)
      ? '<div class="row-actions">' +
        btn("Nhắc trả sách", "remindOverdue", "", "secondary sm", "bell") +
        (lateCount
          ? '<button type="button" class="button secondary sm" data-nav="overdue">Xử lý tại quầy</button>'
          : "") +
        "</div>"
      : "") +
    "</div>" +
    (lateCount
      ? '<div class="rpt-overdue-list">' +
        lateList
          .slice(0, 6)
          .map((it) => {
            const est = estimatedFine(it);
            return (
              '<div class="rpt-overdue-item">' +
              miniCover(it.book_id, it.color) +
              '<div class="rpt-rank-info">' +
              (bookById(it.book_id)
                ? '<button type="button" class="table-book-link" data-action="detail" data-id="' +
                  esc(it.book_id) +
                  '">' +
                  esc(it.title) +
                  "</button>"
                : "<strong>" + esc(it.title) + "</strong>") +
              "<small>" +
              esc(it.student_name + " (" + it.student_id + ") · " + it.copy_id + " · Hạn " + fmt(it.due_at)) +
              '</small></div><div class="rpt-overdue-right">' +
              badge("Trễ " + days(it.due_at) + " ngày", "danger") +
              (est ? "<small>" + money(est) + "</small>" : "") +
              (role() === "librarian"
                ? btn("Nhận trả", "return", it.id, "secondary sm")
                : "") +
              "</div></div>"
            );
          })
          .join("") +
        (lateCount > 6
          ? '<div class="rpt-overdue-more">Còn ' + (lateCount - 6) + " cuốn quá hạn khác.</div>"
          : "") +
        "</div>"
      : '<div class="rpt-empty-ok"><span class="rpt-empty-ok-icon">' +
        icon("check", 24) +
        '</span><div><h3>Không có sách quá hạn</h3><p>Toàn bộ tài liệu đang mượn đều còn trong hạn quy định.</p></div></div>') +
    "</div>";

  return (
    header +
    kpiCards +
    '<div class="rpt-charts-grid"><div id="trend-chart-wrap">' +
    circulationTrendChartHtml() +
    "</div>" +
    copyDonutChartHtml(copyBreakdown, totalCopies) +
    '</div><div class="rpt-bottom-grid"><div id="rank-card-wrap">' +
    reportRankCardHtml() +
    '</div><div class="rpt-right-col">' +
    fineCard +
    overduePanel +
    "</div></div>"
  );
}

function activity(list = D.audits) {
  return list.length
    ? '<div class="activity-list">' +
    list
      .map(
        (a) =>
          '<div><span class="activity-dot"></span><div><strong>' +
          esc(a.action) +
          "</strong><p>" +
          esc(a.detail) +
          "</p><small>" +
          esc(a.account_name || "Hệ thống") +
          " · " +
          fmtDateTime(a.created_at) +
          "</small></div></div>",
      )
      .join("") +
    "</div>"
    : blank("Chưa có hoạt động phù hợp");
}

function siteEditorBody() {
  const cfg = siteCfg();
  return (
    '<form id="site-editor-form" class="site-editor-grid"><div class="panel site-editor-card"><h2>Nội dung & Thông tin hiển thị</h2><div class="form-grid">' +
    input("Tên thư viện", "siteName", cfg.siteName, "text", 'required maxlength="80"') +
    input("Dòng mô tả ngắn dưới logo", "siteSubtitle", cfg.siteSubtitle, "text", 'maxlength="100"') +
    "</div>" +
    input("Nhãn đầu banner chính", "heroEyebrow", cfg.heroEyebrow, "text", 'maxlength="100"') +
    input("Tiêu đề lớn trang chủ", "heroTitle", cfg.heroTitle, "text", 'required maxlength="160"') +
    '<label class="field"><span>Đoạn giới thiệu banner chính</span><textarea name="heroDesc" rows="3" maxlength="420">' +
    esc(cfg.heroDesc) +
    "</textarea></label>" +
    input(
      "Thông báo nổi bật toàn trang (để trống nếu muốn ẩn)",
      "announcement",
      cfg.announcement,
      "text",
      'maxlength="320" placeholder="Vd: Thư viện mở cửa xuyên trưa trong tuần thi cuối kỳ..."',
    ) +
    input("Giờ phục vụ Quầy Lưu hành", "serviceHours", cfg.serviceHours, "text", 'maxlength="140"') +
    '<div class="form-grid">' +
    input("Chân trang bên trái", "footerLeft", cfg.footerLeft, "text", 'maxlength="180"') +
    input("Chân trang bên phải", "footerRight", cfg.footerRight, "text", 'maxlength="180"') +
    '</div></div><div class="panel site-editor-card"><h2>Bảng màu giao diện</h2><p class="form-intro">Chọn nhanh một bảng màu học thuật hài hòa hoặc tự chọn màu theo ý muốn.</p><div class="color-presets">' +
    SITE_PRESETS.map(
      (p) =>
        '<button type="button" class="color-preset-btn ' +
        (cfg.brandColor.toLowerCase() === p.brand &&
        cfg.accentColor.toLowerCase() === p.accent
          ? "active"
          : "") +
        '" data-action="pickPreset" data-brand="' +
        p.brand +
        '" data-accent="' +
        p.accent +
        '"><span class="color-swatch"><i style="background:' +
        p.brand +
        '"></i><i style="background:' +
        p.accent +
        '"></i></span><span><strong>' +
        esc(p.name) +
        "</strong></span></button>",
    ).join("") +
    '</div><div class="color-picker-row"><label class="field"><span>Màu chủ đạo</span><input type="color" name="brandColor" data-site-color="brandColor" value="' +
    esc(cfg.brandColor) +
    '"></label><label class="field"><span>Màu điểm nhấn</span><input type="color" name="accentColor" data-site-color="accentColor" value="' +
    esc(cfg.accentColor) +
    '"></label></div><div style="display:grid;gap:8px;margin-top:14px"><button type="submit" class="button full">' +
    icon("check", 16) +
    "Lưu thay đổi trang web</button>" +
    btn("Khôi phục mặc định", "resetSite", "", "secondary full") +
    "</div></div></form>"
  );
}

function myBooksPage() {
  const tab = ["loans", "requests", "fines"].includes(S.myBooksTab)
    ? S.myBooksTab
    : "loans";
  const scope = S.myLoanScope === "all" ? "all" : "active";
  const stu = D.students[0] || null;
  const stuBlocked = !!(stu && stu.status !== "active");
  const unpaid = unpaidFines();
  const unpaidAmt = unpaid.reduce((s, f) => s + f.amount, 0);
  const debtBlocked = isDebtBlocked(unpaidAmt);
  const readyRes = D.reservations.filter((r) => r.status === "ready");
  const pendReqCnt = D.requests.filter((q) => q.status === "pending").length;
  const actResCnt = D.reservations.filter((r) =>
    ["waiting", "ready"].includes(r.status),
  ).length;
  const lateList = late();
  const soonList = dueSoon().sort((a, b) => a.due_at.localeCompare(b.due_at));
  const firstSoon = soonList[0];
  const pol = patronPolicy(stu);
  const quotaPct = Math.min(
    100,
    (pending().length / Math.max(1, pol.maxBooks)) * 100,
  );

  const miniStatsHtml =
    '<div class="mini-stats">' +
    '<button type="button" class="mini-stat' +
    (tab === "loans" ? " is-active" : "") +
    '" data-action="switchTab" data-tab="myBooksTab" data-id="loans"><div class="mini-stat-top"><span>Đang mượn</span>' +
    icon("book", 16) +
    "</div><strong>" +
    pending().length +
    "/" +
    pol.maxBooks +
    '</strong><div class="quota-bar"><span style="width:' +
    quotaPct +
    '%"></span></div></button>' +
    '<button type="button" class="mini-stat' +
    (tab === "requests" ? " is-active" : "") +
    '" data-action="switchTab" data-tab="myBooksTab" data-id="requests"><div class="mini-stat-top"><span>Yêu cầu & Đặt trước</span>' +
    icon("arrows", 16) +
    "</div><strong>" +
    (pendReqCnt + actResCnt) +
    "</strong><small>" +
    (pendReqCnt + actResCnt
      ? pendReqCnt + " yêu cầu · " + actResCnt + " đặt trước"
      : "Không có mục chờ") +
    "</small></button>" +
    '<button type="button" class="mini-stat' +
    (lateList.length ? " tone-danger" : "") +
    '" data-action="switchTab" data-tab="myBooksTab" data-id="loans"><div class="mini-stat-top"><span>Sách quá hạn</span>' +
    icon("clock", 16) +
    "</div><strong>" +
    lateList.length +
    "</strong><small>" +
    (lateList.length
      ? "Tạm tính " + money(lateList.reduce((s, i) => s + estimatedFine(i), 0))
      : "Tất cả đều đúng hạn") +
    "</small></button>" +
    '<button type="button" class="mini-stat' +
    (tab === "fines" ? " is-active" : "") +
    (unpaidAmt ? " tone-warning" : "") +
    '" data-action="switchTab" data-tab="myBooksTab" data-id="fines"><div class="mini-stat-top"><span>Phí phạt chưa đóng</span>' +
    icon("coin", 16) +
    "</div><strong>" +
    money(unpaidAmt) +
    "</strong><small>" +
    (unpaid.length ? unpaid.length + " phiếu cần đóng" : "Không có nợ phí") +
    "</small></button></div>";

  const alertsHtml =
    (stuBlocked
      ? '<div class="notice danger compact">' +
        icon("shield", 19) +
        "<span><strong>Quyền mượn sách đang bị khóa" +
        (stu.locked_until ? " đến " + fmt(stu.locked_until) : "") +
        ".</strong> " +
        (stu.locked_until
          ? "Tạm khóa " +
            D.settings.lockMonths +
            " tháng do quá hạn từ " +
            D.settings.overdueLockDays +
            " ngày trở lên."
          : "Liên hệ Quầy Lưu hành để kiểm tra và mở lại quyền mượn.") +
        '</span><button type="button" class="button secondary sm" data-nav="profile" style="margin-left:auto">Xem thẻ & hồ sơ</button></div>'
      : "") +
    (debtBlocked
      ? '<div class="notice danger compact">' +
        icon("coin", 19) +
        "<span><strong>Tạm dừng mượn mới và gia hạn do nợ phạt " +
        money(unpaidAmt) +
        "</strong> (ngưỡng " +
        money(D.settings.maxUnpaidFine) +
        "). Thanh toán tại Quầy Lưu hành để tiếp tục mượn sách.</span>" +
        (tab !== "fines"
          ? '<button type="button" class="button secondary sm" data-action="switchTab" data-tab="myBooksTab" data-id="fines" style="margin-left:auto">Xem phí phạt</button>'
          : "") +
        "</div>"
      : "") +
    (readyRes.length
      ? '<div class="notice success compact">' +
        icon("check", 19) +
        "<span><strong>" +
        readyRes.length +
        " sách đặt trước đã sẵn sàng nhận tại quầy!</strong> Nhận trước ngày " +
        fmt(readyRes[0].expires_at) +
        ".</span>" +
        (tab !== "requests"
          ? '<button type="button" class="button sm" data-action="switchTab" data-tab="myBooksTab" data-id="requests" style="margin-left:auto">Xem đặt trước</button>'
          : "") +
        "</div>"
      : "") +
    (lateList.length
      ? '<div class="notice danger compact">' +
        icon("clock", 19) +
        "<span><strong>Bạn có " +
        lateList.length +
        " cuốn quá hạn</strong> (tạm tính " +
        money(lateList.reduce((s, i) => s + estimatedFine(i), 0)) +
        "). Vui lòng hoàn trả tại quầy trước khi mượn mới hoặc gia hạn.</span></div>"
      : "") +
    (soonList.length
      ? '<div class="notice warning compact">' +
        icon("clock", 19) +
        "<span><strong>Sắp đến hạn trả: " +
        soonList.length +
        " cuốn</strong> — <em>" +
        esc(firstSoon.title) +
        "</em> " +
        (days(D.today, firstSoon.due_at) === 0
          ? "đến hạn <strong>hôm nay</strong>"
          : "còn <strong>" + days(D.today, firstSoon.due_at) + " ngày</strong> (" + fmt(firstSoon.due_at) + ")") +
        '.</span><div class="row-actions" style="margin-left:auto">' +
        (renewable(firstSoon) ? btn("Gia hạn ngay", "renew", firstSoon.id, "sm") : "") +
        "</div></div>"
      : "");

  let tabBody = "";
  if (tab === "loans") {
    const list = scope === "all" ? D.loans : pending();
    tabBody =
      '<div class="scope-bar"><div class="seg-switch" role="group" aria-label="Phạm vi mượn trả"><button type="button" class="' +
      (scope === "active" ? "active" : "") +
      '" aria-pressed="' +
      String(scope === "active") +
      '" data-action="setMyLoanScope" data-id="active">Đang mượn <span class="tab-count">' +
      pending().length +
      '</span></button><button type="button" class="' +
      (scope === "all" ? "active" : "") +
      '" aria-pressed="' +
      String(scope === "all") +
      '" data-action="setMyLoanScope" data-id="all">Tất cả lịch sử <span class="tab-count">' +
      D.loans.length +
      '</span></button></div><span class="scope-hint">Gia hạn tối đa ' +
      D.settings.maxRenewals +
      " lần khi chưa quá hạn và không có người đặt trước.</span></div>" +
      '<div class="panel">' +
      loanTable(list, false) +
      "</div>";
  } else if (tab === "requests") {
    const reqScope = S.myReqScope || "active";
    const totalReqRes = D.requests.length + D.reservations.length;
    const activeOnly = reqScope === "active";
    tabBody =
      '<div class="scope-bar"><div class="seg-switch" role="group" aria-label="Lọc yêu cầu và đặt trước"><button type="button" class="' +
      (activeOnly ? "active" : "") +
      '" aria-pressed="' +
      String(activeOnly) +
      '" data-action="setMyReqScope" data-id="active">Đang hoạt động <span class="tab-count">' +
      (pendReqCnt + actResCnt) +
      '</span></button><button type="button" class="' +
      (!activeOnly ? "active" : "") +
      '" aria-pressed="' +
      String(!activeOnly) +
      '" data-action="setMyReqScope" data-id="all">Tất cả lịch sử <span class="tab-count">' +
      totalReqRes +
      '</span></button></div><span class="scope-hint">Yêu cầu tự hủy sau ' +
      D.settings.requestHoldDays +
      " ngày · Giữ đặt trước " +
      D.settings.reservationHoldDays +
      ' ngày.</span></div><div class="mybooks-stack"><section class="mybooks-section"><div class="section-head compact-head"><div><h2>Yêu cầu mượn trực tuyến ' +
      badge(pendReqCnt + " đang chờ", pendReqCnt ? "warning" : "muted") +
      "</h2><p>Tự động hủy sau " +
      D.settings.requestHoldDays +
      " ngày nếu chưa đến Quầy Lưu hành nhận sách.</p></div></div>" +
      requestTableHtml("requests", true, activeOnly) +
      '</section><section class="mybooks-section"><div class="section-head compact-head"><div><h2>Hàng đợi đặt trước ' +
      badge(actResCnt + " đang hoạt động", actResCnt ? "info" : "muted") +
      "</h2><p>Hệ thống tự thông báo và giữ sách trong " +
      D.settings.reservationHoldDays +
      " ngày ngay khi có bản trả về.</p></div></div>" +
      requestTableHtml("reservations", true, activeOnly) +
      "</section></div>";
  } else {
    tabBody =
      (unpaid.length
        ? '<div class="notice compact">' +
          icon("coin", 18) +
          "<span>Tổng nợ chưa thanh toán: <strong>" +
          money(unpaidAmt) +
          "</strong> (" +
          unpaid.length +
          " phiếu). Xuất trình <strong>Thẻ bạn đọc điện tử</strong> tại <strong>Quầy Lưu hành</strong> để thanh toán và nhận biên lai.</span></div>"
        : "") +
      '<div class="filter-bar"><div class="filter-search">' +
      searchBox("Tìm mã phiếu phạt, lý do hoặc tên sách...") +
      '</div><select id="fine-filter" data-state="fineFilter" aria-label="Lọc phiếu phạt">' +
      [
        ["all", "Tất cả trạng thái"],
        ["unpaid", "Chưa thanh toán"],
        ["paid", "Đã thanh toán"],
        ["waived", "Đã miễn giảm"],
      ]
        .map(
          ([v, l]) =>
            '<option value="' +
            v +
            '" ' +
            (S.fineFilter === v ? "selected" : "") +
            ">" +
            l +
            "</option>",
        )
        .join("") +
      '</select></div><div id="fines-table-wrap">' +
      finesTableHtml() +
      "</div>";
  }

  return (
    heading(
      "Sách của tôi",
      "Theo dõi sách đang mượn, yêu cầu đặt trước, lịch sử lưu hành và phí phạt trên cùng một màn hình.",
      '<button type="button" class="button" data-nav="catalog">' +
        icon("search", 16) +
        "Tra cứu sách</button>",
    ) +
    miniStatsHtml +
    alertsHtml +
    subTabs("myBooksTab", tab, [
      ["loans", "Mượn & Lịch sử", "book", pending().length],
      ["requests", "Yêu cầu & Đặt trước", "arrows", pendReqCnt + actResCnt],
      ["fines", "Phí phạt", "coin", unpaid.length],
    ]) +
    tabBody
  );
}

function rulesRowHtml(label, desc, name, val, unit, attrs) {
  return (
    '<div class="rule-row"><div class="rule-row-info"><label for="rule-' +
    name +
    '">' +
    esc(label) +
    "</label><p>" +
    esc(desc) +
    '</p></div><div class="rule-row-control"><input id="rule-' +
    name +
    '" name="' +
    name +
    '" type="number" required ' +
    attrs +
    ' value="' +
    esc(val) +
    '" aria-label="' +
    esc(label) +
    '"><span class="rule-unit">' +
    esc(unit) +
    "</span></div></div>"
  );
}

function page() {
  if (S.view === "catalog") return catalog();
  if (S.view === "overview") return overview();
  if (["books", "students", "accounts"].includes(S.view)) return management();
  if (S.view === "circulation") return circulation();
  if (S.view === "reports") return reports();
  if (S.view === "mybooks") return myBooksPage();
  if (S.view === "favorites") return favoritesPage();
  if (S.view === "guide") return guidePage();
  if (S.view === "rules") {
    const tab = S.rulesTab || "rules";
    return (
      heading(
        "Cấu hình & Giao diện",
        tab === "site"
          ? "Chỉnh sửa nội dung hiển thị, thông báo toàn trang và bảng màu giao diện."
          : "Chỉnh sửa trực tiếp các tham số nghiệp vụ mượn trả, gia hạn và phí phạt.",
        (tab === "site"
          ? '<button type="button" class="button secondary sm" data-nav="catalog">' +
            icon("search", 15) +
            "Xem trang chủ</button>" +
            btn("Mặc định", "resetSite", "", "secondary sm")
          : "") +
          btn("Sao lưu CSDL (.sqlite)", "downloadBackup", "", "secondary sm", "download"),
      ) +
      subTabs("rulesTab", tab, [
        ["rules", "Quy định mượn", "settings"],
        ["site", "Chỉnh sửa trang web", "edit"],
      ]) +
      (tab === "site"
        ? siteEditorBody()
        : '<form id="inline-rules-form"><div class="rules-groups">' +
          '<section class="panel rules-group"><div class="rules-group-head">' +
          icon("book", 18) +
          '<h2>1. Mượn & Gia hạn</h2></div><div class="rules-group-body">' +
          rulesRowHtml(
            "Giới hạn mượn",
            "Tổng số cuốn chưa trả tối đa trên toàn bộ các phiếu của một sinh viên.",
            "maxBooks",
            D.settings.maxBooks,
            "cuốn / SV",
            'min="1" max="20"',
          ) +
          rulesRowHtml(
            "Thời hạn mượn",
            "Số ngày cho mượn tiêu chuẩn; hạn trả các phiếu cũ được giữ nguyên.",
            "loanDays",
            D.settings.loanDays,
            "ngày lịch",
            'min="1" max="90"',
          ) +
          rulesRowHtml(
            "Số lần gia hạn",
            "Áp dụng khi sách chưa quá hạn, không nợ sách trễ và không có người đặt trước.",
            "maxRenewals",
            D.settings.maxRenewals,
            "lần / cuốn",
            'min="0" max="5"',
          ) +
          '</div></section><section class="panel rules-group"><div class="rules-group-head">' +
          icon("coin", 18) +
          '<h2>2. Phí phạt & Tự khóa quá hạn</h2></div><div class="rules-group-body">' +
          rulesRowHtml(
            "Phí phạt quá hạn",
            "Tự động lập phiếu phạt theo số ngày trễ khi nhận trả sách tại quầy.",
            "finePerDay",
            D.settings.finePerDay,
            "VNĐ / ngày",
            'min="0" max="100000" step="500"',
          ) +
          rulesRowHtml(
            "Quá hạn tự khóa",
            "Tự động khóa quyền mượn khi có sách quá hạn từ ngưỡng ngày này trở lên.",
            "overdueLockDays",
            D.settings.overdueLockDays,
            "ngày (0 = tắt)",
            'min="0" max="90"',
          ) +
          rulesRowHtml(
            "Thời gian khóa mượn",
            "Số tháng tạm khóa quyền mượn khi bị khóa tự động do quá hạn dài ngày.",
            "lockMonths",
            D.settings.lockMonths,
            "tháng",
            'min="1" max="24"',
          ) +
          rulesRowHtml(
            "Ngưỡng nợ phạt chặn mượn",
            "Tạm dừng mượn mới và gia hạn khi tổng phí phạt chưa đóng đạt ngưỡng.",
            "maxUnpaidFine",
            D.settings.maxUnpaidFine,
            "VNĐ (0 = tắt)",
            'min="0" max="10000000" step="5000"',
          ) +
          '</div></section><section class="panel rules-group"><div class="rules-group-head">' +
          icon("bell", 18) +
          '<h2>3. Giữ yêu cầu & Đặt trước</h2></div><div class="rules-group-body">' +
          rulesRowHtml(
            "Hủy yêu cầu sau",
            "Tự động hủy yêu cầu mượn trực tuyến nếu sinh viên chưa đến quầy nhận.",
            "requestHoldDays",
            D.settings.requestHoldDays,
            "ngày",
            'min="1" max="14"',
          ) +
          rulesRowHtml(
            "Giữ sách đặt trước",
            "Thời gian giữ bản sách khi đến lượt sinh viên trong hàng đợi đặt trước.",
            "reservationHoldDays",
            D.settings.reservationHoldDays,
            "ngày",
            'min="1" max="14"',
          ) +
          '</div></section></div><div class="panel rules-save-bar"><span>' +
          icon("shield", 19) +
          ' Sinh viên bị khóa quyền mượn, còn sách quá hạn hoặc nợ phạt đạt ngưỡng không thể mượn mới hay gia hạn.</span><button type="submit" class="button">' +
          icon("check", 16) +
          "Lưu thay đổi quy định</button></div></form>")
    );
  }
  if (S.view === "profile") {
    const s = D.students[0] || {};
    const profileBlocked = s.status && s.status !== "active";
    return (
      heading(
        "Thẻ thư viện & Hồ sơ cá nhân",
        "Thẻ bạn đọc điện tử và thông tin tài khoản Thư viện Đại học của bạn.",
        btn("In thẻ thư viện", "printCard", "", "gold", "print") +
        btn("Đổi mật khẩu", "password", "", "secondary", "shield"),
      ) +
      (profileBlocked
        ? '<div class="notice danger">' +
          icon("shield", 22) +
          "<span><strong>Tài khoản đang bị khóa quyền mượn" +
          (s.locked_until ? " đến " + fmt(s.locked_until) : "") +
          ".</strong> " +
          (s.locked_until
            ? "Nguyên nhân: quá hạn từ " +
              D.settings.overdueLockDays +
              " ngày trở lên (tạm khóa " +
              D.settings.lockMonths +
              " tháng). Quyền mượn tự mở lại sau ngày " +
              fmt(s.locked_until) +
              " khi không còn sách quá hạn."
            : "Vui lòng liên hệ Quầy Lưu hành để được hỗ trợ mở khóa.") +
          "</span></div>"
        : "") +
      '<div class="profile-grid"><div>' +
      studentLibraryCard(s) +
      '</div><div class="panel profile-card"><h2>Thông tin sinh viên</h2>' +
      badge(
        studentLockBadge(s, "Được phép mượn sách", "Bị khóa quyền mượn"),
        s.status === "active" ? "success" : "danger",
      ) +
      "<dl>" +
      [
        ["Mã sinh viên (MSSV)", s.id],
        ["Họ và tên", s.name],
        ["Lớp sinh hoạt", s.class_name],
        ["Khoa / Viện", s.faculty],
        ["Email học vụ", s.email],
        ["Tên đăng nhập", account().username],
        ...(profileBlocked && s.locked_until
          ? [["Hạn khóa quyền mượn", "Khóa đến " + fmt(s.locked_until)]]
          : []),
        ["Loại bạn đọc", patronPolicy(s).label + " (tối đa " + patronPolicy(s).maxBooks + " cuốn · " + patronPolicy(s).loanDays + " ngày)"],
        ["Đang mượn", pending().length + " / " + patronPolicy(s).maxBooks + " cuốn"],
        ["Tổng lượt đã mượn", D.loans.length + " lượt"],
      ]
        .map(([k, v]) => "<div><dt>" + k + "</dt><dd>" + esc(v) + "</dd></div>")
        .join("") +
      "</dl></div></div>"
    );
  }
  return "";
}

/* ==========================================================================
   MODALS: DETAIL + REVIEWS, PRINT SLIPS, FORMS
   ========================================================================== */
function input(label, name, value = "", type = "text", extra = "") {
  return (
    '<label class="field"><span>' +
    label +
    '</span><input name="' +
    name +
    '" type="' +
    type +
    '" value="' +
    esc(value) +
    '" ' +
    extra +
    "></label>"
  );
}
function select(label, name, value, options, extra = "") {
  return (
    '<label class="field"><span>' +
    label +
    '</span><select name="' +
    name +
    '" ' +
    extra +
    ">" +
    options
      .map(
        ([v, t]) =>
          '<option value="' +
          esc(v) +
          '" ' +
          (value === v ? "selected" : "") +
          ">" +
          esc(t) +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}

function loginSide() {
  const books = catalogBooks();
  return (
    '<aside class="login-side" aria-hidden="true"><span class="login-mark">' +
    brandEmblem(28) +
    '</span><h3>Thư viện Đại học</h3><p>Cổng học liệu trực tuyến dành cho sinh viên, thủ thư và quản trị viên.</p><div class="login-fan">' +
    featuredCovers(3, ["B019", "B001", "B016"])
      .map(
        (b) =>
          '<img src="' + esc(b.cover) + '" alt="" width="300" height="420">',
      )
      .join("") +
    "</div><ul><li>" +
    icon("check", 16) +
    books.length +
    " đầu sách · 9 khu chuyên ngành kho mở</li><li>" +
    icon("check", 16) +
    "Mượn sách 1 chạm & Hàng đợi đặt trước</li><li>" +
    icon("check", 16) +
    "Thẻ bạn đọc điện tử & Gia hạn trực tuyến</li></ul></aside>"
  );
}

function formatApa7(bk) {
  if (!bk) return "";
  const pub = String(bk.publisher || "").replace(/\.+$/, "");
  return bk.author + " (" + bk.year + "). " + bk.title + ". " + pub + ".";
}
function formatIeee(bk) {
  if (!bk) return "";
  const pub = String(bk.publisher || "").replace(/[.,]+$/, "");
  return bk.author + ", " + bk.title + ". " + pub + ", " + bk.year + ".";
}
function returnConditionLabel(cond) {
  if (cond === "damaged") return "Hỏng";
  if (cond === "lost") return "Mất";
  return "Bình thường";
}

function buildLoanSlipHtml(loanId) {
  const items = D.loans.filter((i) => i.loan_id === loanId);
  if (!items.length) return "";
  const first = items[0];
  const cfg = siteCfg();
  const staffLabel = first.staff_name || cfg.siteName;
  return (
    '<div class="slip-preview"><div class="slip-header"><div><h3>' +
    esc(cfg.siteName.toUpperCase()) +
    "</h3><p>QUẦY LƯU HÀNH — DỊCH VỤ MƯỢN TRẢ TÀI LIỆU</p><p>" +
    esc(cfg.serviceHours) +
    '</p></div><div class="slip-code"><strong>Số phiếu: ' +
    esc(loanId) +
    "</strong><br>" +
    barcodeSvg(loanId) +
    '</div></div><div class="slip-title">PHIẾU MƯỢN / TRẢ TÀI LIỆU</div><div class="slip-meta"><div><strong>Sinh viên:</strong> ' +
    esc(first.student_name) +
    "</div><div><strong>MSSV:</strong> " +
    esc(first.student_id) +
    "</div><div><strong>Ngày mượn:</strong> " +
    fmt(first.borrowed_at) +
    "</div><div><strong>Lớp / Khoa:</strong> " +
    esc((first.class_name || "—") + (first.faculty ? " · " + first.faculty : "")) +
    "</div><div><strong>Thủ thư lập phiếu:</strong> " +
    esc(staffLabel) +
    '</div></div><div class="slip-table-wrap"><table class="slip-table"><thead><tr><th>STT</th><th>Mã bản sách</th><th>Tên tài liệu</th><th>Vị trí</th><th>Hạn trả</th><th>Tình trạng & Trả</th></tr></thead><tbody>' +
    items
      .map(
        (it, idx) =>
          "<tr><td>" +
          (idx + 1) +
          "</td><td>" +
          esc(it.copy_id) +
          "</td><td>" +
          esc(it.title) +
          "</td><td>" +
          esc(it.shelf || "—") +
          "</td><td>" +
          fmt(it.due_at) +
          "</td><td>" +
          (it.returned_at
            ? "Đã trả " +
              fmt(it.returned_at) +
              " (" +
              esc(returnConditionLabel(it.return_condition)) +
              ")" +
              (it.received_by_name
                ? "<br><small>Nhận trả: " + esc(it.received_by_name) + "</small>"
                : "")
            : "Đang mượn") +
          "</td></tr>",
      )
      .join("") +
    '</tbody></table></div><p class="slip-note">Lưu ý: Bảo quản sách cẩn thận, trả đúng hạn. Phí quá hạn hiện hành: ' +
    money(D.settings.finePerDay) +
    '/ngày/cuốn.</p><div class="slip-sigs"><div><strong>Sinh viên ký nhận</strong><br><br><br>' +
    esc(first.student_name) +
    "</div><div><strong>Thủ thư xác nhận</strong><br><br><br>" +
    esc(staffLabel) +
    "</div></div></div>"
  );
}

function buildFineSlipHtml(fineId) {
  const f = D.fines.find((x) => x.id === fineId);
  if (!f) return "";
  const cfg = siteCfg();
  const handlerLabel = f.handled_by_name || cfg.siteName;
  const slipHeading =
    f.status === "unpaid"
      ? "PHIẾU PHẠT / BỒI THƯỜNG THƯ VIỆN"
      : "BIÊN LAI PHÍ PHẠT / BỒI THƯỜNG";
  return (
    '<div class="slip-preview"><div class="slip-header"><div><h3>' +
    esc(cfg.siteName.toUpperCase()) +
    "</h3><p>QUẦY LƯU HÀNH — PHÍ THƯ VIỆN</p><p>" +
    esc(cfg.serviceHours) +
    '</p></div><div class="slip-code"><strong>Mã phiếu: ' +
    esc(f.id) +
    "</strong><br>" +
    barcodeSvg(f.id) +
    '</div></div><div class="slip-title">' +
    slipHeading +
    '</div><div class="slip-meta"><div><strong>Sinh viên:</strong> ' +
    esc(f.student_name) +
    "</div><div><strong>MSSV:</strong> " +
    esc(f.student_id) +
    "</div><div><strong>Ngày lập:</strong> " +
    fmtDateTime(f.created_at) +
    "</div><div><strong>Trạng thái:</strong> " +
    esc((fineStatus[f.status] || [f.status])[0]) +
    "</div>" +
    (f.paid_at
      ? "<div><strong>Ngày thanh toán / xử lý:</strong> " +
        fmtDateTime(f.paid_at) +
        "</div>"
      : "") +
    "<div><strong>Nhân viên xử lý:</strong> " +
    esc(handlerLabel) +
    '</div></div><div class="slip-table-wrap"><table class="slip-table"><thead><tr><th>Nội dung khoản thu</th><th>Tài liệu liên quan</th><th>Số tiền</th></tr></thead><tbody><tr><td>' +
    esc(f.reason) +
    (f.note ? "<br><small>" + esc(f.note) + "</small>" : "") +
    "</td><td>" +
    esc(f.book_title || f.copy_id || "—") +
    "</td><td><strong>" +
    money(f.amount) +
    '</strong></td></tr></tbody></table></div><div class="slip-sigs"><div><strong>Người nộp</strong><br><br><br>' +
    esc(f.student_name) +
    "</div><div><strong>Thủ thư xác nhận</strong><br><br><br>" +
    esc(handlerLabel) +
    "</div></div></div>"
  );
}

function suggestShelf(category) {
  const hit = shelfZones.find(
    ([, cat]) => fold(cat) === fold(category || ""),
  );
  return hit ? "Kệ " + hit[0] + " · Tầng 1" : "Kệ C · Tầng 1";
}
function pwField(label, name, placeholder, extra = "") {
  return (
    '<label class="field"><span>' +
    label +
    '</span><span class="input-icon">' +
    icon("shield", 18) +
    '<input type="password" name="' +
    name +
    '" placeholder="' +
    esc(placeholder) +
    '" ' +
    extra +
    '><button type="button" class="pw-toggle" data-action="togglePassword" aria-label="Hiện mật khẩu" aria-pressed="false">' +
    icon("eye", 18) +
    "</button></span></label>"
  );
}

function shelfFloorMapSvg(hitZone, shelfText) {
  const floor1 = [
    ["A", "Lý luận CT", 12, 34],
    ["B", "KH Cơ bản", 92, 34],
    ["C", "CNTT", 172, 34],
    ["D", "Kinh tế", 252, 34],
    ["E", "Y – Dược", 332, 34],
  ];
  const floor2 = [
    ["F", "Nông – Thủy", 12, 120],
    ["G", "VH Khmer", 92, 120],
    ["H", "Ngoại ngữ", 172, 120],
    ["I", "Kỹ năng", 252, 120],
  ];
  const drawZone = ([code, lbl, x, y]) => {
    const active = hitZone === code;
    return (
      '<g class="shelf-map-zone' +
      (active ? " active" : "") +
      '"><rect x="' +
      x +
      '" y="' +
      y +
      '" width="72" height="44" rx="8"/><text x="' +
      (x + 36) +
      '" y="' +
      (y + 19) +
      '" text-anchor="middle" class="shelf-map-code">Khu ' +
      code +
      '</text><text x="' +
      (x + 36) +
      '" y="' +
      (y + 34) +
      '" text-anchor="middle" class="shelf-map-lbl">' +
      esc(lbl) +
      "</text></g>"
    );
  };
  return (
    '<div class="detail-floor-map"><div class="detail-floor-head"><span>' +
    icon("pin", 15) +
    "Sơ đồ vị trí kho mở</span><strong>" +
    esc(hitZone ? "Khu " + hitZone + " · " + shelfText : shelfText) +
    '</strong></div><svg class="shelf-map-svg" viewBox="0 0 416 178" role="img" aria-label="Sơ đồ vị trí kệ sách kho mở, tô sáng ' +
    esc(hitZone ? "Khu " + hitZone : "vị trí kho mở") +
    '"><rect x="4" y="6" width="408" height="80" rx="11" class="shelf-map-floor"/><text x="14" y="23" class="shelf-map-floor-title">TẦNG 1 · KHO MỞ CHUYÊN NGÀNH (A – E)</text>' +
    floor1.map(drawZone).join("") +
    '<rect x="4" y="92" width="408" height="80" rx="11" class="shelf-map-floor"/><text x="14" y="109" class="shelf-map-floor-title">TẦNG 2 · KHO MỞ & PHÒNG ĐỌC (F – I)</text>' +
    floor2.map(drawZone).join("") +
    '<g class="shelf-map-desk"><rect x="332" y="120" width="72" height="44" rx="8"/><text x="368" y="139" text-anchor="middle" class="shelf-map-code">Quầy</text><text x="368" y="154" text-anchor="middle" class="shelf-map-lbl">Lưu hành</text></g></svg></div>'
  );
}

function open(kind, id = "", opts = {}) {
  if (kind === "batchCopies") kind = "addCopies";
  const prevKind = M?.kind;
  const prevId = M?.id;
  if (kind === "detail" && (prevKind !== "detail" || prevId !== id)) {
    S.citationOpen = false;
    S.confirmDeleteReviewId = "";
  }
  if (kind === "login" && !id) {
    S.pendingBookId = "";
  }
  let b = {};
  if (
    ["detail", "book", "deleteBook", "addCopies"].includes(
      kind,
    )
  )
    b = bookById(id) || {
      active: 1,
      year: new Date().getFullYear(),
      category: "Công nghệ thông tin",
      color: "#234d82",
    };
  if (kind === "copy")
    b = D.copies.find((x) => x.id === id) || {
      book_id: D.books[0]?.id,
      status: "available",
    };
  if (kind === "student" || kind === "studentDetail")
    b = D.students.find((x) => x.id === id) || { status: "active" };
  if (kind === "return" || kind === "renew")
    b = D.loans.find((x) => x.id === id) || {};
  if (["fulfillRequest", "declineRequest", "cancelRequest"].includes(kind))
    b = D.requests.find((x) => x.id === id) || {};
  if (["fulfillReservation", "cancelReservation"].includes(kind))
    b = D.reservations.find((x) => x.id === id) || {};
  if (["payFine", "waiveFine", "printFine"].includes(kind))
    b = D.fines.find((x) => x.id === id) || {};
  if (kind === "confirmLockAccount")
    b = D.accounts.find((x) => x.id === id) || {};

  M = { kind, record: b, id };
  const dialog = $("#modal");
  if (!dialog) return;
  const prevScroll = opts.preserveScroll ? dialog.scrollTop || 0 : 0;

  const titles = {
    detail: "Thông tin chi tiết sách",
    login: "Đăng nhập " + siteCfg().siteName,
    book: b.id ? "Chỉnh sửa đầu sách" : "Thêm đầu sách mới",
    deleteBook: "Xóa đầu sách",
    copy: b.id ? "Chỉnh sửa bản sách" : "Thêm bản sách",
    addCopies: "Thêm bản sách",
    importBooks: "Nhập đầu sách hàng loạt từ CSV",
    student: b.id ? "Chỉnh sửa hồ sơ bạn đọc" : "Thêm bạn đọc mới",
    studentDetail: "Hồ sơ chi tiết sinh viên",
    return: "Xác nhận nhận trả sách",
    renew: "Gia hạn lượt mượn",
    password: "Đổi mật khẩu tài khoản",
    policy: "Hướng dẫn & Nội quy mượn trả sách",
    fulfillRequest: "Xác nhận giao sách",
    declineRequest: "Từ chối yêu cầu mượn",
    cancelRequest: "Hủy yêu cầu mượn",
    fulfillReservation: "Giao sách đặt trước",
    cancelReservation: "Hủy đặt trước sách",
    createFine: "Lập phiếu phạt / bồi thường",
    payFine: "Xác nhận thu tiền phạt",
    waiveFine: "Miễn giảm phí phạt",
    printLoan: "Phiếu mượn / trả tài liệu",
    printFine: b.status === "unpaid" ? "Phiếu phạt thư viện" : "Biên lai thu phí thư viện",
    confirmResetSite: "Khôi phục giao diện mặc định?",
    confirmLockAccount: "Xác nhận khóa tài khoản?",
  };
  if (!titles[kind]) return;

  let body = "";
  if (kind === "detail") {
    const reviews = D.reviews.filter((rv) => rv.book_id === b.id);
    const myReview =
      role() === "student" && account()
        ? reviews.find((rv) => rv.account_id === account().id)
        : null;
    S.reviewRating = myReview?.rating || 5;
    const hitZone = shelfZones.find(([, cat]) => cat === b.category)?.[0];
    const avail = freeAvail(b);
    const held = readyCount(b);
    const waitCnt = waitingOnlyCount(b);
    const borrowing = isBorrowingBook(b.id);
    const hasPendingReq = D.requests.some(
      (q) => q.book_id === b.id && q.status === "pending",
    );
    const hasActiveRes = D.reservations.some(
      (r) => r.book_id === b.id && ["waiting", "ready"].includes(r.status),
    );
    const shelfText =
      bookShelves(b).replaceAll("\n", ", ") || "Liên hệ Quầy Lưu hành";
    const citationText =
      S.citationStyle === "ieee" ? formatIeee(b) : formatApa7(b);
    const related = catalogBooks()
      .filter((x) => x.id !== b.id && x.category === b.category)
      .sort(
        (x, y) =>
          (y.avg_rating || 0) - (x.avg_rating || 0) ||
          freeAvail(y) - freeAvail(x) ||
          (y.year || 0) - (x.year || 0),
      )
      .slice(0, 4);
    const leftActions =
      (role() === "student"
        ? btn(
            isFav(b.id) ? "Đã yêu thích" : "Yêu thích",
            "toggleFavorite",
            b.id,
            isFav(b.id) ? "gold sm" : "secondary sm",
            "heart",
          )
        : "") +
      btn(
        S.citationOpen ? "Ẩn trích dẫn" : "Trích dẫn",
        "toggleCitation",
        b.id,
        S.citationOpen ? "sm" : "secondary sm",
      );
    let rightActions = btn("Đóng", "close", "", "secondary");
    if (role() === "librarian") {
      rightActions +=
        btn("+ Thêm bản", "addCopies", b.id, "secondary") +
        btn("Sửa sách", "book", b.id, "secondary", "edit") +
        (avail > 0
          ? btn("Lập phiếu mượn", "borrowPage", b.id)
          : held > 0
            ? '<button type="button" class="button gold" data-nav="reservations">' +
              icon("clock", 15) +
              "Xem đặt trước sẵn sàng</button>"
            : "");
    } else if (role() === "admin") {
      rightActions +=
        btn("+ Thêm bản", "addCopies", b.id, "secondary") +
        btn("Sửa sách", "book", b.id, "secondary", "edit") +
        btn("Xóa sách", "deleteBook", b.id, "danger");
    } else if (role() === "student") {
      const borrowBlk = studentBorrowBlock(false);
      const reserveBlk = studentBorrowBlock(true);
      rightActions += borrowing
        ? '<button type="button" class="button secondary" data-nav="mybooks">Đang mượn · Xem hạn trả</button>'
        : hasPendingReq
          ? '<button type="button" class="button secondary" data-nav="requests">Đã gửi yêu cầu · Xem</button>'
          : hasActiveRes
            ? '<button type="button" class="button gold" data-nav="reservations">Đã đặt trước · Xem</button>'
            : avail > 0
              ? borrowBlk
                ? '<button type="button" class="button secondary" disabled title="' +
                  esc(borrowBlk.detail) +
                  '">' +
                  icon("shield", 14) +
                  esc(borrowBlk.short) +
                  "</button>"
                : btn("Mượn sách ngay", "requestBook", b.id, "", "book")
              : reserveBlk
                ? '<button type="button" class="button secondary" disabled title="' +
                  esc(reserveBlk.detail) +
                  '">' +
                  icon("shield", 14) +
                  esc(reserveBlk.short) +
                  "</button>"
                : btn("Đặt trước", "reserveBook", b.id, "gold", "clock");
    } else {
      rightActions += btn(
        avail > 0 ? "Đăng nhập để mượn" : "Đăng nhập để đặt trước",
        "loginFromBook",
        b.id,
      );
    }
    body =
      '<div class="detail-hero"><div class="detail-cover" style="--cover:' +
      esc(b.color || "#234d82") +
      '">' +
      cover(b) +
      '</div><div class="detail-summary"><div class="detail-meta-top"><span class="eyebrow">' +
      esc(b.category) +
      "</span><code>" +
      esc(b.id) +
      '</code></div><h2 class="detail-title">' +
      esc(b.title) +
      '</h2><p class="detail-author">Tác giả: <strong>' +
      esc(b.author) +
      '</strong></p><div class="detail-status-strip">' +
      badge(
        avail
          ? "Còn " + avail + " / " + b.total + " bản sẵn mượn"
          : "Tạm hết bản sẵn mượn",
        avail ? "success" : "warning",
      ) +
      (borrowing ? badge("Bạn đang mượn", "info") : "") +
      '<span class="detail-shelf-pill">' +
      icon("pin", 14) +
      esc(shelfText) +
      "</span>" +
      (held > 0 ? badge(held + " bản đang giữ đặt trước", "info") : "") +
      (waitCnt > 0 ? badge(waitCnt + " người đang chờ", "info") : "") +
      "</div>" +
      (avail === 0
        ? '<div class="notice compact detail-eta">' +
          icon("clock", 18) +
          "<span><strong>Ngày dự kiến trả sớm nhất:</strong> " +
          esc(b.earliest_due_at ? fmt(b.earliest_due_at) : "Chưa có lịch trả") +
          " · <strong>Số người đang chờ:</strong> " +
          waitCnt +
          " người" +
          (held > 0 ? " (" + held + " bản đang giữ nhận tại quầy)" : "") +
          ".</span></div>"
        : "") +
      '<dl class="detail-specs">' +
      [
        ["Nhà xuất bản", b.publisher || "—"],
        ["Năm xuất bản", b.year || "—"],
        ["Mã ISBN", b.isbn || "Chưa cập nhật"],
        ["Khu chuyên ngành", hitZone ? "Khu " + hitZone + " · " + b.category : b.category],
      ]
        .map(([k, v]) => "<div><dt>" + k + "</dt><dd>" + esc(v) + "</dd></div>")
        .join("") +
      "</dl></div></div>" +
      shelfFloorMapSvg(hitZone, shelfText) +
      '<div id="citation-box" class="citation-box"' +
      (S.citationOpen ? "" : " hidden") +
      '><div class="citation-head"><div class="citation-tabs" role="tablist" aria-label="Định dạng trích dẫn"><button type="button" role="tab" aria-selected="' +
      String(S.citationStyle === "apa") +
      '" class="' +
      (S.citationStyle === "apa" ? "active" : "") +
      '" data-action="switchCitation" data-id="apa">APA 7th</button><button type="button" role="tab" aria-selected="' +
      String(S.citationStyle === "ieee") +
      '" class="' +
      (S.citationStyle === "ieee" ? "active" : "") +
      '" data-action="switchCitation" data-id="ieee">IEEE</button></div>' +
      btn("Sao chép", "copyCitationText", b.id, "sm", "check") +
      '</div><div id="citation-output" class="citation-text" tabindex="0">' +
      esc(citationText) +
      "</div></div>" +
      (b.description
        ? '<div class="detail-about"><h3>Giới thiệu nội dung</h3><p class="detail-description">' +
          esc(b.description) +
          "</p></div>"
        : "") +
      (related.length
        ? '<div class="detail-section"><div class="detail-section-head"><h3>' +
          icon("book", 16) +
          'Sách liên quan cùng chuyên ngành</h3></div><div class="related-grid">' +
          related
            .map((rb) => {
              const rAvail = freeAvail(rb);
              return (
                '<button type="button" class="related-card" data-action="detail" data-id="' +
                esc(rb.id) +
                '">' +
                miniCover(rb.id, rb.color) +
                '<div><strong>' +
                esc(rb.title) +
                "</strong><small>" +
                esc(rb.author) +
                "</small>" +
                badge(
                  rAvail ? "Còn " + rAvail + " bản" : "Đặt trước",
                  rAvail ? "success" : "warning",
                ) +
                "</div></button>"
              );
            })
            .join("") +
          "</div></div>"
        : "") +
      '<div class="detail-section"><div class="detail-section-head"><h3>' +
      icon("star", 16) +
      "Đánh giá từ sinh viên (" +
      reviews.length +
      ")</h3>" +
      (b.avg_rating
        ? badge("★ " + b.avg_rating + " / 5", "gold")
        : "") +
      "</div>" +
      (role() === "student"
        ? '<form id="review-form" class="review-composer"><div class="star-picker" role="radiogroup" aria-label="Chọn số sao">' +
          [1, 2, 3, 4, 5]
            .map(
              (n) =>
                '<button type="button" role="radio" aria-checked="' +
                String(n === S.reviewRating) +
                '" data-action="pickStar" data-id="' +
                n +
                '" class="' +
                (n <= S.reviewRating ? "on" : "") +
                '" aria-label="' +
                n +
                ' sao">★</button>',
            )
            .join("") +
          '</div><input type="hidden" name="rating" value="' +
          S.reviewRating +
          '"><div class="review-composer-row"><textarea name="comment" rows="2" maxlength="1000" placeholder="Chia sẻ cảm nhận về giáo trình này...">' +
          esc(myReview?.comment || "") +
          '</textarea><button type="submit" class="button sm">' +
          (myReview ? "Cập nhật" : "Gửi đánh giá") +
          "</button></div></form>"
        : !account()
          ? '<p class="muted" style="font-size:13px;margin-bottom:10px">Đăng nhập bằng tài khoản sinh viên để lưu yêu thích và đánh giá sách.</p>'
          : "") +
      '<div class="review-list">' +
      (reviews.length
        ? reviews
            .map(
              (rv) =>
                '<div class="review-item"><div class="review-head"><div><strong>' +
                esc(rv.author_name) +
                "</strong>" +
                (rv.author_role && rv.author_role !== "student"
                  ? " " + badge(roleName[rv.author_role] || "Thư viện", "muted")
                  : "") +
                '</div><div class="row-actions"><span class="review-stars" role="img" aria-label="' +
                rv.rating +
                ' trên 5 sao">' +
                "★".repeat(rv.rating) +
                "☆".repeat(5 - rv.rating) +
                "</span>" +
                (account() &&
                (rv.account_id === account().id ||
                  ["librarian", "admin"].includes(role()))
                  ? S.confirmDeleteReviewId === rv.id
                    ? btn("Xác nhận xóa", "confirmDeleteReview", rv.id, "danger sm") +
                      btn("Hủy", "cancelDeleteReview", "", "secondary sm")
                    : '<button type="button" class="button ghost sm" data-action="deleteReview" data-id="' +
                      esc(rv.id) +
                      '">Xóa</button>'
                  : "") +
                "</div></div>" +
                (rv.comment ? "<p>" + esc(rv.comment) + "</p>" : "") +
                '<small class="muted">' +
                fmtDateTime(rv.updated_at) +
                "</small></div>",
            )
            .join("")
        : '<p class="muted" style="font-size:13px">Chưa có nhận xét nào cho đầu sách này.</p>') +
      '</div></div><div class="modal-actions split"><div class="modal-actions-group">' +
      leftActions +
      '</div><div class="modal-actions-group">' +
      rightActions +
      "</div></div>";
  } else if (kind === "studentDetail") {
    const sLoans = D.loans.filter((i) => i.student_id === b.id);
    const sFines = D.fines.filter((f) => f.student_id === b.id);
    const sUnpaid = sFines
      .filter((f) => f.status === "unpaid")
      .reduce((s, f) => s + f.amount, 0);
    const sPol = patronPolicy(b);
    body =
      '<div style="display:grid;gap:16px">' +
      studentLibraryCard(b) +
      (b.status === "blocked" && b.locked_until
        ? '<div class="notice danger compact" style="margin:0">' +
          icon("shield", 18) +
          "<span>Tài khoản đang bị <strong>khóa đến " +
          fmt(b.locked_until) +
          "</strong> (chuyển quyền mượn sang <em>Được phép mượn</em> trong mục Sửa hồ sơ để mở khóa ngay).</span></div>"
        : "") +
      (isDebtBlocked(sUnpaid)
        ? '<div class="notice danger compact" style="margin:0">' +
          icon("coin", 18) +
          "<span>Nợ phí phạt <strong>" +
          money(sUnpaid) +
          "</strong> đạt/vượt ngưỡng chặn mượn <strong>" +
          money(D.settings.maxUnpaidFine) +
          "</strong>.</span></div>"
        : "") +
      '<div class="book-dl">' +
      [
        ["Loại bạn đọc", sPol.label + " (" + sPol.maxBooks + " cuốn · " + sPol.loanDays + " ngày)"],
        ["Đang mượn", sLoans.filter((i) => !i.returned_at).length + " / " + sPol.maxBooks + " cuốn"],
        ["Quá hạn", sLoans.filter((i) => !i.returned_at && i.due_at < D.today).length + " cuốn"],
        ["Phí phạt chưa đóng", money(sUnpaid)],
      ]
        .map(([k, v]) => "<div><dt>" + k + "</dt><dd>" + esc(v) + "</dd></div>")
        .join("") +
      '</div><div><div class="detail-section-head"><h3>Phiếu phạt & Bồi thường (' +
      sFines.length +
      ")</h3>" +
      (role() === "librarian"
        ? btn("Lập phiếu phạt", "createFine", b.id, "secondary sm", "plus")
        : "") +
      "</div>" +
      (sFines.length
        ? '<div class="student-fines-list">' +
          sFines
            .slice(0, 6)
            .map(
              (f) =>
                '<div class="student-fine-row"><div><strong>' +
                esc(f.id + " · " + f.reason) +
                "</strong><small>" +
                money(f.amount) +
                " · " +
                fmtDateTime(f.created_at) +
                '</small></div><div class="row-actions">' +
                badge(...fineStatus[f.status]) +
                (role() === "librarian" && f.status === "unpaid"
                  ? btn("Thu tiền", "payFine", f.id, "sm") +
                    btn("Miễn giảm", "waiveFine", f.id, "secondary sm")
                  : "") +
                btn(
                  f.status === "unpaid" ? "Phiếu" : "Biên lai",
                  "printFine",
                  f.id,
                  "secondary sm",
                  "print",
                ) +
                "</div></div>",
            )
            .join("") +
          "</div>"
        : '<p class="muted" style="font-size:14px">Sinh viên chưa có phiếu phạt nào.</p>') +
      '</div><div><h3 style="margin-bottom:8px">Lịch sử mượn trả gần đây</h3>' +
      loanTable(sLoans.slice(0, 6), false) +
      '</div></div><div class="modal-actions">' +
      btn("In thẻ", "printCard", b.id, "secondary", "print") +
      btn("Sửa hồ sơ", "student", b.id, "secondary") +
      btn("Đóng", "close") +
      "</div>";
  } else if (kind === "printLoan" || kind === "printFine") {
    const html =
      kind === "printLoan" ? buildLoanSlipHtml(id) : buildFineSlipHtml(id);
    body =
      html +
      '<div class="modal-actions">' +
      btn("Đóng", "close", "", "secondary") +
      btn("In phiếu ngay", "doPrint", kind + ":" + id, "", "print") +
      "</div>";
  } else if (kind === "confirmResetSite") {
    body =
      '<div class="notice warning compact">' +
      icon("settings", 19) +
      '<span>Khôi phục toàn bộ tên thư viện, nội dung banner, thông báo toàn trang và bảng màu về cấu hình mặc định?</span></div><div class="modal-actions">' +
      btn("Hủy", "close", "", "secondary") +
      btn("Khôi phục mặc định", "confirmResetSiteNow", "", "danger", "check") +
      "</div>";
  } else if (kind === "confirmLockAccount") {
    body =
      '<div class="notice danger compact">' +
      icon("shield", 19) +
      "<span>Bạn có chắc chắn muốn khóa đăng nhập tài khoản <strong>" +
      esc(b.name || "") +
      " (@" +
      esc(b.username || "") +
      ")</strong>? Người dùng này sẽ không thể đăng nhập cho đến khi được mở khóa lại.</span></div><div class=\"modal-actions\">" +
      btn("Hủy", "close", "", "secondary") +
      btn("Xác nhận khóa tài khoản", "confirmLockAccountNow", b.id || "", "danger", "shield") +
      "</div>";
  } else if (kind === "deleteBook") {
    const hasLoans = D.loans.some((i) => i.book_id === b.id);
    const activeLoans = D.loans.filter((i) => i.book_id === b.id && !i.returned_at).length;
    const openQueue = Number(
      b.open_queue_count ??
        D.requests.filter((q) => q.book_id === b.id && q.status === "pending").length +
          D.reservations.filter(
            (r) => r.book_id === b.id && ["waiting", "ready"].includes(r.status),
          ).length,
    );
    const queueWarn = openQueue
      ? '<div class="notice warning compact">' +
        icon("clock", 18) +
        "<span>Đầu sách đang có <strong>" +
        openQueue +
        " yêu cầu mượn / đặt trước đang mở</strong>. Cần xử lý hoặc hủy hàng đợi trước khi ngừng phục vụ hay xóa sách.</span></div>"
      : "";
    body =
      '<div class="return-book">' +
      miniCover(b.id, b.color) +
      "<div><h3>" +
      esc(b.title) +
      "</h3><p>" +
      esc([b.id, b.author, (b.total || 0) + " bản sách"].filter(Boolean).join(" · ")) +
      "</p></div></div>" +
      queueWarn +
      (hasLoans
        ? '<div class="notice warning compact">' +
          icon("shield", 20) +
          "<span>" +
          (activeLoans
            ? "Đầu sách đang có <strong>" + activeLoans + " bản cho mượn</strong> nên không thể xóa vĩnh viễn."
            : "Đầu sách này đã có lịch sử mượn trả nên không thể xóa vĩnh viễn khỏi cơ sở dữ liệu.") +
          " Bạn có thể chuyển sang trạng thái <strong>Ngừng phục vụ</strong> để ẩn khỏi trang tra cứu.</span></div><div class=\"modal-actions\">" +
          btn("Đóng", "close", "", "secondary") +
          (b.active
            ? '<button type="button" class="button gold" data-action="archiveBook" data-id="' +
              esc(b.id) +
              '"' +
              (openQueue ? " disabled" : "") +
              ">" +
              icon("check", 16) +
              "Chuyển sang Ngừng phục vụ</button>"
            : "") +
          "</div>"
        : '<form id="dialog-form"><div class="notice danger compact">' +
          icon("close", 18) +
          "<span>Thao tác này sẽ <strong>xóa vĩnh viễn</strong> đầu sách, toàn bộ " +
          (b.total || 0) +
          ' bản sách chưa mượn, ảnh bìa và đánh giá liên quan. Không thể hoàn tác.</span></div><p class="form-error" id="dialog-error" hidden role="alert"></p><div class="modal-actions">' +
          btn("Hủy", "close", "", "secondary") +
          '<button class="button danger" type="submit"' +
          (openQueue ? " disabled" : "") +
          ">Xác nhận xóa vĩnh viễn" +
          icon("check", 16) +
          "</button></div></form>");
  } else if (kind === "policy") {
    body =
      policyHtml() +
      '<div class="modal-actions">' +
      btn("Đã hiểu", "close") +
      "</div>";
  } else {
    if (kind === "login")
      body =
        '<p class="form-intro">Đăng nhập tài khoản bạn đọc để gửi yêu cầu mượn, đặt trước sách, gia hạn và xem thẻ bạn đọc điện tử.</p><label class="field"><span>Tên đăng nhập</span><span class="input-icon">' +
        icon("users", 18) +
        '<input name="username" required autocomplete="username" placeholder="Nhập tên đăng nhập"></span></label><label class="field"><span>Mật khẩu</span><span class="input-icon">' +
        icon("shield", 18) +
        '<input type="password" name="password" required autocomplete="current-password" placeholder="Nhập mật khẩu"><button type="button" class="pw-toggle" data-action="togglePassword" aria-label="Hiện mật khẩu" aria-pressed="false">' +
        icon("eye", 18) +
        '</button></span></label><div class="demo-roles"><p>Tài khoản dùng thử nhanh · mật khẩu <code>Demo@2026</code></p><div>' +
        [
          ["sinhvien", "Sinh viên", "users"],
          ["thuthu", "Thủ thư", "book"],
          ["admin", "Quản trị", "shield"],
        ]
          .map(
            ([u, t, ic]) =>
              '<button type="button" data-demo="' +
              u +
              '">' +
              icon(ic, 19) +
              "<span><strong>" +
              t +
              "</strong><small>" +
              u +
              "</small></span></button>",
          )
          .join("") +
        "</div></div>";
    if (kind === "book") {
      const catOptions = [
        ...new Set([
          ...shelfZones.map(([, cat]) => cat),
          ...D.books.map((x) => x.category),
        ]),
      ];
      body =
        '<div class="form-grid">' +
        input(
          "Mã đầu sách",
          "id",
          b.id || nextBookCode(),
          "text",
          b.id ? "readonly" : 'required placeholder="Vd: ' + esc(nextBookCode()) + '"',
        ) +
        input("Tên sách", "title", b.title, "text", "required") +
        input("Tác giả", "author", b.author, "text", "required") +
        input("Thể loại", "category", b.category, "text", 'required list="book-categories"') +
        '<datalist id="book-categories">' +
        catOptions.map((c) => '<option value="' + esc(c) + '"></option>').join("") +
        "</datalist>" +
        input("Nhà xuất bản", "publisher", b.publisher, "text", "required") +
        input(
          "Năm xuất bản",
          "year",
          b.year,
          "number",
          'required min="1900" max="' + (new Date().getFullYear() + 1) + '"',
        ) +
        input(
          "ISBN (không bắt buộc)",
          "isbn",
          b.isbn,
          "text",
          'inputmode="numeric" maxlength="17" placeholder="978…"',
        ) +
        '<label class="field"><span>Ảnh bìa (JPG, PNG, WebP · ≤ 1 MB)</span><span class="cover-upload">' +
        '<img id="cover-preview" src="' +
        esc(b.cover || "") +
        '" alt="Xem trước ảnh bìa"' +
        (b.cover ? "" : " hidden") +
        '><input type="file" name="coverFile" accept="image/jpeg,image/png,image/webp"></span></label>' +
        '</div><label class="field"><span>Giới thiệu sách</span><textarea name="description" rows="3">' +
        esc(b.description) +
        '</textarea></label><div class="form-grid">' +
        input("Màu bìa minh họa", "color", b.color, "color") +
        select("Trạng thái", "active", b.active ? "1" : "0", [
          ["1", "Đang phục vụ"],
          ["0", "Ngừng phục vụ"],
        ]) +
        "</div>" +
        (!b.id
          ? '<div class="form-grid">' +
            input("Tạo sẵn số bản sách (0–20)", "initialCopies", 2, "number", 'min="0" max="20"') +
            input(
              "Vị trí kệ ban đầu",
              "initialShelf",
              suggestShelf(b.category),
              "text",
              'maxlength="100" data-auto-shelf="1"',
            ) +
            "</div>"
          : "");
    }
    if (kind === "copy")
      body =
        input("Mã bản sách", "id", b.id, "text", b.id ? "readonly" : "required") +
        (b.id
          ? '<input type="hidden" name="bookId" value="' + esc(b.book_id) + '">'
          : "") +
        select(
          "Đầu sách",
          b.id ? "bookIdDisplay" : "bookId",
          b.book_id,
          D.books.map((x) => [x.id, x.id + " · " + x.title]),
          b.id ? "disabled" : "required",
        ) +
        input("Vị trí kệ", "shelf", b.shelf, "text", "required") +
        select(
          "Tình trạng",
          "status",
          b.status,
          ["available", "damaged", "lost", "inactive"].map((v) => [
            v,
            statusName[v],
          ]),
        );
    if (kind === "addCopies") {
      const selBook = bookById(b.id) || D.books[0] || b;
      body =
        '<p class="form-intro">Hệ thống tự động sinh mã bản sách tuần tự (vd: B001-4, B001-5…) và kích hoạt đặt trước nếu có sinh viên đang xếp hàng.</p>' +
        select(
          "Chọn đầu sách",
          "bookId",
          selBook?.id || "",
          D.books.map((x) => [x.id, x.id + " · " + x.title]),
          "required",
        ) +
        '<div class="form-grid">' +
        input("Số lượng bản (1–20)", "count", 1, "number", 'required min="1" max="20"') +
        input(
          "Vị trí kệ sách",
          "shelf",
          selBook?.shelves?.split("\n")[0] || suggestShelf(selBook?.category),
          "text",
          'required data-auto-shelf="1"',
        ) +
        "</div>" +
        select(
          "Tình trạng",
          "status",
          "available",
          ["available", "damaged", "lost", "inactive"].map((v) => [
            v,
            statusName[v],
          ]),
        ) +
        '<p class="form-hint" id="add-copies-status-hint" hidden>Khi thêm từ 2 bản trở lên, hệ thống tự động đặt tình trạng Sẵn có.</p>';
    }
    if (kind === "importBooks") {
      body =
        '<p class="form-intro">Chọn tệp <code>.csv</code> (UTF-8) để nhập nhanh tối đa <strong>100 đầu sách</strong> cùng lúc. Các mã sách đã tồn tại trong kho sẽ tự động được bỏ qua an toàn.</p>' +
        '<div class="csv-import-bar">' +
        btn("Tải tệp CSV mẫu", "downloadBookCsvTemplate", "", "secondary sm", "download") +
        '<span class="muted" style="font-size:13px">Cột: Mã sách, Tên sách, Tác giả, Thể loại, NXB, Năm, ISBN, Số bản, Vị trí kệ</span></div>' +
        '<label class="field"><span>Chọn tệp CSV đầu sách</span><input id="csv-import-file" name="csvFile" type="file" accept=".csv,text/csv" required></label>' +
        '<div id="csv-import-preview" class="csv-import-preview" hidden></div>';
    }
    if (kind === "student")
      body =
        '<div class="form-grid">' +
        input(
          "Mã bạn đọc (MSSV / Mã GV)",
          "id",
          b.id || nextStudentCode(),
          "text",
          b.id ? "readonly" : 'required placeholder="Vd: ' + esc(nextStudentCode()) + '"',
        ) +
        input("Họ tên", "name", b.name, "text", "required") +
        input("Lớp / Bộ môn", "className", b.class_name, "text", "required") +
        input("Khoa / Viện", "faculty", b.faculty, "text", "required") +
        "</div>" +
        input("Email", "email", b.email, "email", "required") +
        '<div class="form-grid">' +
        select("Loại bạn đọc (Đa hình chính sách)", "patronType", b.patron_type || "student", [
          ["student", "Sinh viên (" + (D.settings.maxBooks || 3) + " cuốn · " + (D.settings.loanDays || 14) + " ngày)"],
          ["lecturer", "Giảng viên (" + Math.max((D.settings.maxBooks || 3) * 2, 6) + " cuốn · " + Math.max((D.settings.loanDays || 14) * 2, 30) + " ngày)"],
        ]) +
        select("Quyền mượn", "status", b.status, [
          ["active", "Được phép mượn"],
          ["blocked", "Bị khóa quyền mượn"],
        ]) +
        "</div>" +
        (b.status === "blocked" && b.locked_until
          ? '<div class="notice danger compact">' +
            icon("shield", 18) +
            "<span>Bạn đọc đang bị <strong>khóa đến " +
            fmt(b.locked_until) +
            "</strong>. Chuyển sang <em>Được phép mượn</em> và lưu để mở khóa ngay.</span></div>"
          : "");
    if (kind === "password")
      body =
        pwField("Mật khẩu hiện tại", "oldPassword", "Nhập mật khẩu hiện tại", 'required autocomplete="current-password"') +
        pwField("Mật khẩu mới (≥ 8 ký tự)", "newPassword", "Nhập mật khẩu mới", 'required minlength="8" autocomplete="new-password"') +
        pwField("Nhập lại mật khẩu mới", "confirmPassword", "Xác nhận mật khẩu mới", 'required minlength="8" autocomplete="new-password"');
    if (kind === "renew") {
      const stuObj = D.students.find((s) => s.id === b.student_id) || { patron_type: b.patron_type };
      const pol = patronPolicy(stuObj);
      const baseDue = b.due_at || D.today || new Date().toISOString().slice(0, 10);
      const next = new Date(baseDue + "T12:00:00Z");
      next.setUTCDate(next.getUTCDate() + pol.loanDays);
      body =
        '<p class="form-intro">Gia hạn cuốn <strong>' +
        esc(b.title) +
        "</strong> (" +
        esc(b.copy_id) +
        ").</p>" +
        '<div class="return-dates"><span>Hạn hiện tại <strong>' +
        fmt(baseDue) +
        "</strong></span><span>Hạn trả mới <strong>" +
        fmt(next.toISOString().slice(0, 10)) +
        '</strong></span></div><p class="form-intro">Chính sách <strong>' +
        esc(pol.label) +
        "</strong>: mỗi cuốn được gia hạn tối đa " +
        pol.maxRenewals +
        " lần (mỗi lần +" +
        pol.loanDays +
        " ngày).</p>";
    }
    if (kind === "cancelRequest" || kind === "cancelReservation")
      body =
        '<p class="form-intro">Xác nhận hủy ' +
        (kind === "cancelRequest" ? "yêu cầu mượn" : "đặt trước") +
        " sách <strong>" +
        esc(b.title) +
        "</strong>?</p>";
    if (kind === "declineRequest")
      body =
        '<p class="form-intro">' +
        esc([b.student_name, b.title].filter(Boolean).join(" · ")) +
        '</p><label class="field"><span>Lý do từ chối</span><textarea name="note" maxlength="500" rows="3" required></textarea></label>';
    let disableSubmit = false;
    if (kind === "fulfillRequest" || kind === "fulfillReservation") {
      const bk = bookById(b.book_id),
        copies = D.copies.filter(
          (c) => c.book_id === b.book_id && c.status === "available" && bk?.active,
        );
      disableSubmit = !copies.length;
      body =
        '<p class="form-intro">' +
        esc([b.student_id, b.student_name, b.title].filter(Boolean).join(" · ")) +
        "</p>" +
        (copies.length
          ? select(
              "Bản sách giao tại quầy",
              "copyId",
              copies[0]?.id || "",
              [
                ["", "Chọn bản sách..."],
                ...copies.map((c) => [c.id, c.id + " · " + c.shelf]),
              ],
              "required",
            ) +
            '<p class="form-intro">Hệ thống sẽ lập phiếu mượn, cập nhật tồn kho và gửi thông báo cho sinh viên.</p>'
          : '<div class="notice warning compact">' +
            icon("clock", 18) +
            "<span>Hiện chưa có bản sách sẵn có cho đầu sách này. Vui lòng đợi bạn đọc trả sách hoặc thêm bản mới.</span></div>");
    }
    if (kind === "return") {
      const est = estimatedFine(b);
      body =
        '<div class="return-book">' +
        miniCover(b.book_id, b.color) +
        "<div><h3>" +
        esc(b.title) +
        "</h3><p>" +
        esc([b.copy_id, b.student_name].filter(Boolean).join(" · ")) +
        '</p></div></div><div class="return-dates"><span>Hạn trả <strong>' +
        fmt(b.due_at) +
        "</strong></span><span>Ngày nhận <strong>" +
        fmt(D.today) +
        "</strong></span></div>" +
        (b.due_at < D.today
          ? '<div class="notice danger compact">Quá hạn <strong>' +
            days(b.due_at) +
            " ngày</strong> — Tự động lập phiếu phạt quá hạn <strong>" +
            money(est) +
            "</strong>.</div>"
          : "") +
        select("Tình trạng sách khi nhận", "condition", "available", [
          ["available", "Bình thường · Trả lại kho sẵn sàng"],
          ["damaged", "Hỏng · Tạm ngừng cho mượn"],
          ["lost", "Mất sách · Ghi nhận bồi thường"],
        ]) +
        '<div id="damage-extra" hidden>' +
        '<label class="field"><span id="damage-fee-label">Phí bồi thường hư hỏng (VNĐ, tùy chọn)</span><input name="damageFee" type="number" value="0" min="0" max="50000000" step="1000"></label>' +
        '<label class="field"><span id="damage-note-label">Ghi chú tình trạng hư hỏng</span><input name="damageNote" type="text" value="" maxlength="300" placeholder="Vd: Rách bìa, ướt trang..."></label>' +
        '</div><p class="form-intro">Chỉ xác nhận sau khi đã kiểm tra tình trạng sách thực tế hoặc biên bản báo mất tại quầy.</p>';
    }
    if (kind === "createFine") {
      const preselectStu = D.students.some((s) => s.id === id) ? id : "";
      body =
        select(
          "Sinh viên",
          "studentId",
          preselectStu,
          [
            ["", "Chọn sinh viên..."],
            ...D.students.map((s) => [s.id, s.id + " · " + s.name]),
          ],
          "required",
        ) +
        input("Số tiền phạt / bồi thường (VNĐ)", "amount", 20000, "number", 'required min="1000" max="50000000" step="1000"') +
        input("Lý do", "reason", "", "text", 'required maxlength="250" placeholder="Vd: Bồi thường làm mất sách..."') +
        input("Ghi chú thêm (tùy chọn)", "note", "", "text", 'maxlength="300"');
    }
    if (kind === "payFine")
      body =
        '<p class="form-intro">Xác nhận sinh viên <strong>' +
        esc(b.student_name) +
        "</strong> đã thanh toán khoản phạt <strong>" +
        money(b.amount) +
        "</strong> (" +
        esc(b.reason) +
        ")?</p>" +
        input("Ghi chú thu tiền (tùy chọn)", "note", "", "text", 'placeholder="Vd: Thu tiền mặt tại quầy"');
    if (kind === "waiveFine")
      body =
        '<p class="form-intro">Miễn giảm khoản phạt <strong>' +
        money(b.amount) +
        "</strong> cho sinh viên <strong>" +
        esc(b.student_name) +
        "</strong>.</p>" +
        '<label class="field"><span>Lý do miễn giảm</span><textarea name="note" rows="3" maxlength="300" required placeholder="Nhập lý do miễn giảm..."></textarea></label>';

    body =
      '<form id="dialog-form">' +
      body +
      '<p class="form-error" id="dialog-error" hidden role="alert"></p><div class="modal-actions">' +
      btn("Hủy", "close", "", "secondary") +
      '<button class="button" type="submit"' +
      (disableSubmit ? " disabled" : "") +
      ">" +
      ({
        login: "Đăng nhập",
        return: "Xác nhận nhận sách",
        fulfillRequest: "Xác nhận giao sách",
        fulfillReservation: "Giao sách đặt trước",
        declineRequest: "Xác nhận từ chối",
        cancelRequest: "Xác nhận hủy",
        cancelReservation: "Xác nhận hủy",
        renew: "Xác nhận gia hạn",
        payFine: "Xác nhận đã thu tiền",
        waiveFine: "Xác nhận miễn giảm",
        createFine: "Tạo phiếu phạt",
        addCopies: "Thêm bản sách",
        importBooks: "Nhập vào kho sách",
      }[kind] || "Lưu thay đổi") +
      icon("check", 16) +
      "</button></div></form>";
  }

  if ($(".main-nav")?.classList?.contains("open")) {
    $(".main-nav").classList.remove("open");
    $(".mobile-menu")?.setAttribute("aria-expanded", "false");
  }
  dialog.className =
    ["detail", "studentDetail", "printLoan", "printFine"].includes(kind)
      ? "wide"
      : kind === "login"
        ? "login"
        : "";
  if (kind === "login") body = loginSide() + body;
  dialog.innerHTML =
    '<div class="modal-head"><h2 id="dialog-title">' +
    titles[kind] +
    '</h2><button type="button" class="icon-button" aria-label="Đóng" data-action="close">' +
    icon("close", 20) +
    "</button></div>" +
    body;
  const firstField = dialog.querySelector(
    '#dialog-form input:not([readonly]):not([type="hidden"]):not(:disabled), #dialog-form select:not(:disabled), #dialog-form textarea:not(:disabled)',
  );
  if (!dialog.open) dialog.showModal();
  if (opts.preserveScroll) dialog.scrollTop = prevScroll;
  else dialog.scrollTop = 0;
  if (firstField) firstField.focus();
  else dialog.querySelector("button")?.focus();
}

/* ==========================================================================
   CSV EXPORTS & PRINT ENGINE
   ========================================================================== */
function downloadCsv(filename, headers, rows) {
  try {
    const quote = (v) =>
      '"' +
      String(v ?? "")
        .replace(/^(?:\s*[=+@-]|[\t\r\n])/, "'$&")
        .replace(/"/g, '""') +
      '"';
    const text =
      "\uFEFF" +
      [headers, ...rows].map((row) => row.map(quote).join(",")).join("\r\n");
    const url = URL.createObjectURL(
      new Blob([text], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    if (a.style) a.style.display = "none";
    document.body?.appendChild?.(a);
    a.click();
    a.remove?.();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    toast("Đã xuất tệp " + filename);
  } catch {
    toast("Không thể xuất tệp CSV. Vui lòng thử lại.", true);
  }
}
function exportCsv() {
  const list =
    S.view === "circulation" ? filteredCirculationLoans() : D.loans;
  const day = D.today || new Date().toISOString().slice(0, 10);
  downloadCsv(
    "thu-vien-giao-dich-" + day + ".csv",
    [
      "Phiếu mượn",
      "MSSV",
      "Tên sinh viên",
      "Lớp",
      "Mã bản sách",
      "Tên sách",
      "Ngày mượn",
      "Hạn trả",
      "Ngày trả",
      "Tình trạng trả",
      "Thủ thư lập phiếu",
      "Thủ thư nhận trả",
    ],
    list.map((i) => [
      i.loan_id,
      i.student_id,
      i.student_name,
      i.class_name || "",
      i.copy_id,
      i.title,
      fmt(i.borrowed_at),
      fmt(i.due_at),
      i.returned_at ? fmt(i.returned_at) : "",
      i.returned_at ? returnConditionLabel(i.return_condition) : "Đang mượn",
      i.staff_name || "",
      i.received_by_name || "",
    ]),
  );
}
function exportBooksCsv() {
  const list =
    S.view === "books" && (S.booksTab || "books") === "books"
      ? filteredBooksAdmin()
      : D.books;
  const day = D.today || new Date().toISOString().slice(0, 10);
  downloadCsv(
    "thu-vien-danh-muc-sach-" + day + ".csv",
    [
      "Mã sách",
      "Tên sách",
      "Tác giả",
      "Thể loại",
      "NXB",
      "Năm",
      "ISBN",
      "Tổng bản",
      "Sẵn có",
      "Sẵn mượn tự do",
      "Đang đặt trước",
      "Trạng thái",
    ],
    list.map((b) => [
      b.id,
      b.title,
      b.author,
      b.category,
      b.publisher,
      b.year,
      b.isbn || "",
      b.total,
      b.available,
      freeAvail(b),
      waitingOnlyCount(b),
      b.active ? "Đang phục vụ" : "Ngừng phục vụ",
    ]),
  );
}
function exportFinesCsv() {
  const list =
    S.view === "fines" ||
    (S.view === "students" && S.studentsTab === "fines") ||
    (S.view === "mybooks" && S.myBooksTab === "fines")
      ? filteredFines()
      : D.fines;
  const day = D.today || new Date().toISOString().slice(0, 10);
  downloadCsv(
    "thu-vien-phi-phat-" + day + ".csv",
    [
      "Mã phiếu",
      "MSSV",
      "Sinh viên",
      "Tài liệu",
      "Lý do",
      "Số tiền (VNĐ)",
      "Trạng thái",
      "Ngày lập",
      "Ngày xử lý",
      "Nhân viên xử lý",
      "Ghi chú",
    ],
    list.map((f) => [
      f.id,
      f.student_id,
      f.student_name,
      f.book_title || f.copy_id || "",
      f.reason,
      f.amount,
      fineStatus[f.status]?.[0] || f.status,
      fmtDateTime(f.created_at),
      f.paid_at ? fmtDateTime(f.paid_at) : "",
      f.handled_by_name || "",
      f.note || "",
    ]),
  );
}
function exportStudentsCsv() {
  const list =
    S.view === "students" && (S.studentsTab || "students") === "students"
      ? filteredStudentsAdmin()
      : D.students;
  const day = D.today || new Date().toISOString().slice(0, 10);
  downloadCsv(
    "thu-vien-sinh-vien-" + day + ".csv",
    [
      "MSSV",
      "Họ và tên",
      "Lớp",
      "Khoa",
      "Email",
      "Đang mượn",
      "Quá hạn",
      "Nợ phạt (VNĐ)",
      "Quyền mượn",
    ],
    list.map((s) => {
      const holding = pending().filter((i) => i.student_id === s.id).length;
      const overdue = late().filter((i) => i.student_id === s.id).length;
      const owe = unpaidFines()
        .filter((f) => f.student_id === s.id)
        .reduce((sum, f) => sum + f.amount, 0);
      return [
        s.id,
        s.name,
        s.class_name,
        s.faculty,
        s.email,
        holding,
        overdue,
        owe,
        s.status === "active" ? "Được mượn" : "Bị khóa",
      ];
    }),
  );
}
function parseCsvText(text) {
  const clean = String(text || "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [],
    field = "",
    inQuotes = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(field.trim());
      if (row.some((cell) => cell !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell !== "")) rows.push(row);
  return rows;
}
function mapCsvRowsToBooks(text) {
  const rows = parseCsvText(text);
  if (rows.length < 2) return [];
  const headerKeys = rows[0].map((h) => fold(h).replace(/[^a-z0-9]/g, ""));
  const colOf = (...aliases) =>
    headerKeys.findIndex((k) => aliases.some((a) => k === a || k.includes(a)));
  const idx = {
    id: colOf("masach", "madausach", "id", "code"),
    title: colOf("tensach", "title", "ten"),
    author: colOf("tacgia", "author"),
    category: colOf("theloai", "chuyennganh", "category"),
    publisher: colOf("nxb", "nhaxuatban", "publisher"),
    year: colOf("nam", "namxuatban", "year"),
    isbn: colOf("isbn"),
    initialCopies: colOf("soban", "tongban", "copies", "initialcopies"),
    initialShelf: colOf("vitrike", "ke", "shelf", "initialshelf"),
    description: colOf("mota", "gioithieu", "description"),
  };
  const fallback = idx.id === -1 || idx.title === -1;
  return rows.slice(1).map((r) => ({
    id: fallback ? r[0] || "" : r[idx.id] || "",
    title: fallback ? r[1] || "" : r[idx.title] || "",
    author: fallback ? r[2] || "" : idx.author >= 0 ? r[idx.author] || "" : "",
    category: fallback ? r[3] || "" : idx.category >= 0 ? r[idx.category] || "" : "Công nghệ thông tin",
    publisher: fallback ? r[4] || "" : idx.publisher >= 0 ? r[idx.publisher] || "" : "",
    year: fallback ? r[5] || "" : idx.year >= 0 ? r[idx.year] || "" : new Date().getFullYear(),
    isbn: fallback ? r[6] || "" : idx.isbn >= 0 ? r[idx.isbn] || "" : "",
    initialCopies: fallback ? r[7] || "2" : idx.initialCopies >= 0 ? r[idx.initialCopies] || "2" : "2",
    initialShelf: fallback ? r[8] || "" : idx.initialShelf >= 0 ? r[idx.initialShelf] || "" : "",
    description: fallback ? r[9] || "" : idx.description >= 0 ? r[idx.description] || "" : "",
  }));
}
function downloadBookCsvTemplate() {
  const nextId = nextBookCode();
  const nextNum = Number(nextId.slice(1)) || 22;
  const secondId = "B" + String(nextNum + 1).padStart(3, "0");
  downloadCsv(
    "mau-nhap-sach-thu-vien.csv",
    ["Mã sách", "Tên sách", "Tác giả", "Thể loại", "NXB", "Năm", "ISBN", "Số bản", "Vị trí kệ", "Mô tả"],
    [
      [
        nextId,
        "Kiến trúc Phần mềm Hiện đại",
        "Mark Richards, Neal Ford",
        "Công nghệ thông tin",
        "O'Reilly Media",
        2023,
        "9781492043454",
        2,
        "Kệ C · Tầng 1",
        "Tổng quan các phong cách kiến trúc phần mềm phân tán và thiết kế hệ thống quy mô lớn.",
      ],
      [
        secondId,
        "Kinh tế lượng ứng dụng",
        "Nguyễn Quang Dong",
        "Kinh tế – Quản trị",
        "NXB Đại học Kinh tế Quốc dân",
        2022,
        "",
        3,
        "Kệ D · Tầng 1",
        "Giáo trình phân tích hồi quy và mô hình kinh tế lượng ứng dụng cho sinh viên kinh tế.",
      ],
    ],
  );
}
function exportAuditsCsv() {
  const list = filteredAudits();
  const day = D.today || new Date().toISOString().slice(0, 10);
  downloadCsv(
    "thu-vien-nhat-ky-" + day + ".csv",
    ["Thời gian", "Tài khoản", "Hành động", "Chi tiết"],
    list.map((a) => [
      fmtDateTime(a.created_at),
      a.account_name || "Hệ thống",
      a.action,
      a.detail,
    ]),
  );
}
async function downloadBackup() {
  if (saving || role() !== "admin") return;
  saving = true;
  try {
    const res = await fetch("/api/backup", { cache: "no-store" });
    if (!res.ok) {
      const err = await res.json().catch(() => null);
      throw Error(err?.error || "Không thể tạo bản sao lưu cơ sở dữ liệu.");
    }
    const blob = await res.blob();
    const disp = res.headers?.get?.("Content-Disposition") || "";
    const match = /filename="?([^";]+)"?/i.exec(disp);
    const day = D.today || new Date().toISOString().slice(0, 10);
    const filename = match?.[1] || "thu-vien-backup-" + day + ".sqlite";
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    if (a.style) a.style.display = "none";
    document.body?.appendChild?.(a);
    a.click();
    a.remove?.();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    await syncStateOnly().catch(() => {});
    toast("Đã tải tệp sao lưu cơ sở dữ liệu (" + filename + ").");
  } catch (err) {
    toast(err.message, true);
  } finally {
    saving = false;
  }
}

function triggerPrint(html) {
  const root = $("#print-root");
  if (!root || !html) return;
  root.innerHTML = html;
  try {
    window.print();
  } catch {}
}

/* ==========================================================================
   HELPERS & INTERACTIVE LISTENERS
   ========================================================================== */
function menu(isOpen) {
  $(".main-nav")?.classList.toggle("open", isOpen);
  $(".mobile-menu")?.setAttribute("aria-expanded", String(isOpen));
  if (isOpen) $(".main-nav button[aria-current]")?.focus();
  else $(".mobile-menu")?.focus();
}
function copyTextSafe(text) {
  if (navigator?.clipboard?.writeText) {
    return navigator.clipboard.writeText(text).then(
      () => true,
      () => fallbackCopyText(text),
    );
  }
  return Promise.resolve(fallbackCopyText(text));
}
function fallbackCopyText(text) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand?.("copy");
    ta.remove();
    return !!ok;
  } catch {
    return false;
  }
}
function handleQuickReturn() {
  const inp = $("#quick-return-input");
  const raw = (inp?.value || "").trim();
  if (!raw) {
    toast("Vui lòng nhập hoặc quét mã bản sách cần nhận trả.", true);
    inp?.focus();
    return;
  }
  const needle = fold(raw);
  const hit = D.loans.find(
    (l) => !l.returned_at && fold(l.copy_id) === needle,
  );
  if (!hit) {
    toast("Không tìm thấy lượt đang mượn cho mã bản sách: " + raw, true);
    inp?.select?.();
    return;
  }
  if (inp) inp.value = "";
  open("return", hit.id);
}
function updateScopedListView() {
  if (S.view === "catalog") {
    catalogUpdate(true);
    return true;
  }
  if (S.view === "circulation") {
    if ((S.circTab || "counter") === "requests") {
      const el = $("#requests-table-wrap");
      if (el) {
        el.innerHTML = requestTableHtml();
        return true;
      }
    } else {
      const el = $("#circulation-results");
      if (el) {
        el.innerHTML = circulationLoans();
        return true;
      }
    }
  }
  if (S.view === "mybooks" && S.myBooksTab === "fines") {
    const el = $("#fines-table-wrap");
    if (el) {
      el.innerHTML = finesTableHtml();
      return true;
    }
  }
  if (S.view === "accounts") {
    filterAccountsDom();
    return true;
  }
  if (S.view === "books") {
    const tab = S.booksTab || "books";
    const el = $(tab === "copies" ? "#copies-table-wrap" : "#books-table-wrap");
    if (el) {
      el.innerHTML = tab === "copies" ? copiesTableHtml() : booksTableHtml();
      return true;
    }
  }
  if (S.view === "students") {
    const tab = S.studentsTab || "students";
    const el = $(tab === "fines" ? "#fines-table-wrap" : "#students-table-wrap");
    if (el) {
      el.innerHTML = tab === "fines" ? finesTableHtml() : studentsTableHtml();
      return true;
    }
  }
  if (S.view === "reports" && S.reportsTab === "logs") {
    const el = $("#audits-list-wrap");
    if (el) {
      el.innerHTML = activity(filteredAudits());
      return true;
    }
  }
  return false;
}
function closeStudentSuggestions() {
  const list = $("#student-suggestions");
  const picker = $("#student-picker");
  if (list) list.hidden = true;
  if (picker) picker.setAttribute("aria-expanded", "false");
}
function renderStudentSuggestions(query = "", showAll = false) {
  const list = $("#student-suggestions");
  const picker = $("#student-picker");
  if (!list || !picker) return;
  const raw = String(query || "").trim();
  const q = showAll ? "" : fold(raw);
  const f = $("#borrow-form");
  const selectedId = f?.elements?.studentId?.value || "";
  const matches = D.students
    .filter(
      (s) =>
        !q ||
        fold([s.id, s.name, s.class_name, s.faculty, s.email || ""].join(" ")).includes(q),
    )
    .slice(0, 8);
  list.innerHTML = matches.length
    ? matches
        .map((s) => {
          const isPicked = selectedId === s.id;
          const lateCnt = late().filter((i) => i.student_id === s.id).length;
          const roleTag =
            s.patron_type === "lecturer" ? badge("Giảng viên", "gold") : "";
          const statusTag =
            s.status !== "active"
              ? badge("Bị khóa", "danger")
              : lateCnt
                ? badge(lateCnt + " quá hạn", "danger")
                : "";
          return (
            '<button type="button" role="option" aria-selected="' +
            String(isPicked) +
            '" class="student-sug-item' +
            (isPicked ? " active" : "") +
            '" data-action="pickStudent" data-id="' +
            esc(s.id) +
            '"><div><strong>' +
            esc(s.name) +
            '</strong><small><code>' +
            esc(s.id) +
            "</code> · " +
            esc(s.class_name) +
            '</small></div><span class="student-sug-tags">' +
            roleTag +
            statusTag +
            "</span></button>"
          );
        })
        .join("")
    : '<div class="student-sug-empty">Không tìm thấy sinh viên phù hợp.</div>';
  list.hidden = false;
  picker.setAttribute("aria-expanded", "true");
}
function syncStudentPicker(pickerEl, openList = true) {
  const f = $("#borrow-form");
  const hidden = f?.elements?.studentId;
  if (!pickerEl || !hidden) return;
  const raw = pickerEl.value.trim();
  const clearBtn = $("#student-picker-clear");
  if (clearBtn) clearBtn.hidden = !raw;
  if (!raw) {
    hidden.value = "";
    borrowSummary();
    if (openList) renderStudentSuggestions("", true);
    return;
  }
  const q = fold(raw);
  const idPrefix = fold(raw.split("·")[0].trim());
  let hit =
    D.students.find(
      (s) => fold(s.id + " · " + s.name + " (" + s.class_name + ")") === q,
    ) ||
    D.students.find((s) => fold(s.id) === q) ||
    (idPrefix ? D.students.find((s) => fold(s.id) === idPrefix) : null) ||
    D.students.find((s) => fold(s.name) === q);
  if (!hit && q.length >= 3) {
    const partial = D.students.filter((s) =>
      fold(s.id + " " + s.name + " " + s.class_name + " " + s.faculty).includes(q),
    );
    if (partial.length === 1) hit = partial[0];
  }
  hidden.value = hit ? hit.id : "";
  borrowSummary();
  if (openList) renderStudentSuggestions(raw, false);
}
function borrowSummary() {
  const f = $("#borrow-form");
  if (!f?.elements?.studentId) return;
  const student = D.students.find((s) => s.id === f.elements.studentId.value),
    pol = patronPolicy(student),
    pickerVal = ($("#student-picker")?.value || "").trim(),
    n = pending().filter((i) => i.student_id === student?.id).length,
    owe = unpaidFines()
      .filter((x) => x.student_id === student?.id)
      .reduce((s, x) => s + x.amount, 0),
    checkedBoxes = [...f.querySelectorAll('input[name="copyIds"]:checked')],
    selected = checkedBoxes.length;
  const debtBlocked = !!(student && isDebtBlocked(owe));
  const reason = !student
    ? ""
    : student.status !== "active"
      ? student.locked_until
        ? "Khóa đến " + fmt(student.locked_until)
        : "Bị khóa quyền mượn"
      : debtBlocked
        ? "Nợ phạt " + money(owe) + " (≥ " + money(D.settings.maxUnpaidFine) + ")"
        : late().some((i) => i.student_id === student.id)
          ? "Còn sách quá hạn"
          : n >= pol.maxBooks
            ? "Đã đạt giới hạn mượn (" + pol.maxBooks + " cuốn)"
            : n + selected > pol.maxBooks
              ? "Đã chọn quá số cuốn có thể mượn (tối đa " + pol.maxBooks + ")"
              : "";
  const capEl = $("#borrow-policy-cap");
  if (capEl) {
    capEl.textContent = student
      ? pol.label + " · Tối đa " + pol.maxBooks + " cuốn · " + pol.loanDays + " ngày"
      : "SV " +
        D.settings.maxBooks +
        " cuốn (" +
        D.settings.loanDays +
        " ngày) · GV " +
        Math.max((D.settings.maxBooks || 3) * 2, 6) +
        " cuốn (" +
        Math.max((D.settings.loanDays || 14) * 2, 30) +
        " ngày)";
  }
  const summaryEl = $("#borrow-summary");
  if (summaryEl)
    summaryEl.innerHTML = student
      ? '<div class="student-summary ' +
      (reason ? "invalid" : "") +
      '"><strong>' +
      esc(student.name) +
      " <code>" +
      esc(student.id) +
      "</code> " +
      badge(pol.label, pol.type === "lecturer" ? "gold" : "info") +
      (student.status !== "active" && student.locked_until
        ? " " + badge("Khóa đến " + fmt(student.locked_until), "danger")
        : "") +
      "</strong><p>" +
      esc(student.class_name) +
      " · Đang giữ " +
      n +
      "/" +
      pol.maxBooks +
      " cuốn · Hạn mượn " +
      pol.loanDays +
      " ngày (" +
      pol.maxRenewals +
      " lần gia hạn)</p>" +
      (owe
        ? '<p class="borrow-fine-warn' +
          (debtBlocked ? " blocked" : "") +
          '">' +
          icon("coin", 14) +
          (debtBlocked
            ? "Chặn mượn: Nợ phí phạt " +
              money(owe) +
              " (ngưỡng " +
              money(D.settings.maxUnpaidFine) +
              ")"
            : "Cảnh báo: Bạn đọc đang nợ phí phạt " + money(owe)) +
          "</p>"
        : "") +
      "<small>" +
      (reason
        ? "Không thể cho mượn: " + reason
        : "Có thể mượn thêm " + Math.max(0, pol.maxBooks - n) + " cuốn") +
      "</small></div>"
      : '<div class="student-summary-empty">' +
        (pickerVal
          ? "Chưa khớp bạn đọc — hãy chọn từ danh sách gợi ý hoặc nhập đúng MSSV / Mã GV."
          : "Bấm vào ô trên hoặc gõ MSSV, tên bạn đọc (không cần dấu) để kiểm tra điều kiện mượn tự động.") +
        "</div>";
  const chipsEl = $("#selected-copy-chips");
  if (chipsEl) {
    chipsEl.hidden = !selected;
    chipsEl.innerHTML = checkedBoxes
      .map((cb) => {
        const c = D.copies.find((x) => x.id === cb.value);
        const title = bookById(c?.book_id)?.title || cb.value;
        return (
          '<span class="copy-chip"><code>' +
          esc(cb.value) +
          "</code><span>" +
          esc(title) +
          '</span><button type="button" data-action="uncheckCopy" data-id="' +
          esc(cb.value) +
          '" aria-label="Bỏ chọn ' +
          esc(cb.value) +
          '">×</button></span>'
        );
      })
      .join("");
  }
  const countEl = $("#borrow-count");
  if (countEl) countEl.textContent = "Đã chọn " + selected + " cuốn";
  const submitBtn = f.querySelector('[type="submit"]');
  if (submitBtn) submitBtn.disabled = saving || !student || !selected || !!reason;
}
function closeCatalogSuggestions() {
  const box = $("#catalog-suggestions");
  if (box) box.hidden = true;
}
function renderCatalogSuggestions() {
  const box = $("#catalog-suggestions");
  if (!box || S.view !== "catalog") return;
  const q = S.q.trim();
  if (q.length < 2) {
    box.hidden = true;
    box.innerHTML = "";
    return;
  }
  const hits = filteredCatalogBooks().slice(0, 5);
  if (!hits.length) {
    box.hidden = true;
    box.innerHTML = "";
    return;
  }
  box.innerHTML = hits
    .map((b) => {
      const avail = freeAvail(b);
      return (
        '<button type="button" role="option" class="catalog-sug-item" data-action="pickCatalogBook" data-id="' +
        esc(b.id) +
        '">' +
        miniCover(b.id, b.color) +
        '<div class="catalog-sug-info"><strong>' +
        esc(b.title) +
        "</strong><small>" +
        esc(b.author + " · " + b.category) +
        "</small></div>" +
        badge(avail ? "Còn " + avail + " bản" : "Đặt trước", avail ? "success" : "warning") +
        "</button>"
      );
    })
    .join("");
  box.hidden = false;
}
function catalogUpdate(quiet = false) {
  const root = $("#catalog-results");
  if (!root) return;
  root.toggleAttribute("data-quiet", quiet);
  const activeEl = document.activeElement;
  const activeState = activeEl?.dataset?.state;
  const activeCat = activeEl?.dataset?.category;
  root.innerHTML = catalogResults();
  if (activeState)
    root
      .querySelector('[data-state="' + CSS.escape(activeState) + '"]')
      ?.focus({ preventScroll: true });
  else if (activeCat !== undefined)
    root
      .querySelector('[data-category="' + CSS.escape(activeCat) + '"]')
      ?.focus({ preventScroll: true });
  const clearBtn = $("#search-clear");
  if (clearBtn) clearBtn.hidden = !S.q;
  const shelf = $("#new-shelf");
  if (shelf) shelf.hidden = !!S.q.trim();
  for (const sel of ["#home-extra", "#home-browse"]) {
    const el = $(sel);
    if (el) el.hidden = !!S.q.trim();
  }
  const hint = $("#hero-live-hint");
  if (hint) {
    const searching = !!S.q.trim();
    hint.hidden = !searching;
    hint.innerHTML = searching ? heroLiveHintHtml(filteredCatalogBooks().length) : "";
  }
}
async function refresh(message) {
  try {
    await load();
    if (message) toast(message);
  } catch {
    toast(message + " Không tải lại được dữ liệu. Hãy làm mới trang.", true);
  }
}

let shelfRaf = 0;
let shelfPos = 0;
let shelfVel = 0;
let shelfDir = 1;
let shelfHovered = false;
let shelfFocused = false;
let shelfDragging = false;
let shelfPauseUntil = 0;
let shelfManualTarget = null;
const shelfNow = () =>
  typeof performance !== "undefined" ? performance.now() : Date.now();
const shelfMaxOffset = (vp, track) =>
  Math.max(0, (track?.scrollWidth || 0) - (vp?.clientWidth || 0));
function applyShelfTransform(track, pos) {
  if (track?.style) {
    track.style.transform = "translate3d(" + (-pos).toFixed(3) + "px, 0, 0)";
  }
}
function startShelfSlide(target, dur = 460) {
  const vp = $("#shelf-viewport");
  const track = $("#shelf-track");
  if (!vp || !track) return;
  const max = shelfMaxOffset(vp, track);
  const clamped = Math.min(max, Math.max(0, target));
  shelfManualTarget = {
    from: shelfPos,
    to: clamped,
    start: shelfNow(),
    dur,
  };
  shelfVel = 0;
}
function initShelfAutoScroll() {
  if (shelfRaf && typeof cancelAnimationFrame === "function") {
    cancelAnimationFrame(shelfRaf);
    shelfRaf = 0;
  }
  const shelf = $("#new-shelf");
  const vp = $("#shelf-viewport");
  const track = $("#shelf-track");
  if (!shelf || !vp || !track) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced || typeof requestAnimationFrame !== "function") {
    if (track.style) track.style.transform = "";
    return;
  }
  let lastApplied = -1;
  const syncTransform = () => {
    applyShelfTransform(track, shelfPos);
    lastApplied = shelfPos;
  };
  shelfHovered = false;
  shelfFocused = false;
  shelfDragging = false;
  shelfManualTarget = null;
  const initMax = shelfMaxOffset(vp, track);
  shelfPos = Math.min(initMax, Math.max(0, shelfPos));
  syncTransform();

  shelf.addEventListener("pointerenter", () => {
    shelfHovered = true;
  });
  shelf.addEventListener("pointerleave", () => {
    shelfHovered = false;
  });
  shelf.addEventListener("focusin", (ev) => {
    const kbFocus =
      typeof ev.target?.matches === "function"
        ? ev.target.matches(":focus-visible")
        : true;
    if (kbFocus) shelfFocused = true;
    const card = ev.target?.closest?.(".shelf-book");
    if (!card) return;
    const max = shelfMaxOffset(vp, track);
    const viewW = vp.clientWidth || 0;
    if (max <= 2 || viewW <= 0) return;
    const left = card.offsetLeft || 0;
    const right = left + (card.offsetWidth || 0);
    const pad = 24;
    if (left < shelfPos + pad) {
      startShelfSlide(left - pad, 340);
    } else if (right > shelfPos + viewW - pad) {
      startShelfSlide(right - viewW + pad, 340);
    }
  });
  shelf.addEventListener("focusout", (ev) => {
    if (!shelf.contains(ev.relatedTarget)) shelfFocused = false;
  });

  vp.addEventListener(
    "wheel",
    (e) => {
      const horiz = Math.abs(e.deltaX) > Math.abs(e.deltaY);
      if (!horiz && !(e.shiftKey && Math.abs(e.deltaY) > 0)) return;
      const max = shelfMaxOffset(vp, track);
      if (max <= 2) return;
      e.preventDefault();
      const delta = horiz ? e.deltaX : e.deltaY;
      shelfManualTarget = null;
      shelfVel = 0;
      shelfPos = Math.min(max, Math.max(0, shelfPos + delta));
      shelfDir =
        delta > 0
          ? shelfPos >= max - 2
            ? -1
            : 1
          : shelfPos <= 2
            ? 1
            : -1;
      shelfPauseUntil = shelfNow() + 2400;
      syncTransform();
    },
    { passive: false },
  );

  let dragActive = false;
  let dragMoved = false;
  let dragPointerId = -1;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragStartPos = 0;
  let dragLastX = 0;
  let suppressClickUntil = 0;

  vp.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragActive = true;
    dragMoved = false;
    dragPointerId = e.pointerId;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragLastX = e.clientX;
    dragStartPos = shelfPos;
  });
  vp.addEventListener("pointermove", (e) => {
    if (!dragActive || e.pointerId !== dragPointerId) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    if (!dragMoved) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) {
        dragActive = false;
        return;
      }
      if (Math.abs(dx) <= 6) return;
      dragMoved = true;
      shelfDragging = true;
      shelfManualTarget = null;
      shelfVel = 0;
      vp.classList.add("is-dragging");
      if (typeof vp.setPointerCapture === "function") {
        try {
          vp.setPointerCapture(e.pointerId);
        } catch {}
      }
    }
    const max = shelfMaxOffset(vp, track);
    if (max <= 2) return;
    const stepX = e.clientX - dragLastX;
    dragLastX = e.clientX;
    shelfPos = Math.min(max, Math.max(0, dragStartPos - dx));
    if (Math.abs(stepX) > 0.5) {
      shelfDir =
        stepX < 0
          ? shelfPos >= max - 2
            ? -1
            : 1
          : shelfPos <= 2
            ? 1
            : -1;
    }
    shelfPauseUntil = shelfNow() + 2400;
    syncTransform();
  });
  const endDrag = (e) => {
    if (!dragActive || e.pointerId !== dragPointerId) return;
    if (dragMoved) {
      suppressClickUntil = shelfNow() + 220;
      shelfPauseUntil = shelfNow() + 2400;
      vp.classList.remove("is-dragging");
      if (typeof vp.releasePointerCapture === "function") {
        try {
          vp.releasePointerCapture(e.pointerId);
        } catch {}
      }
    }
    dragActive = false;
    dragMoved = false;
    shelfDragging = false;
  };
  vp.addEventListener("pointerup", endDrag);
  vp.addEventListener("pointercancel", endDrag);
  vp.addEventListener(
    "click",
    (e) => {
      if (shelfNow() < suppressClickUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
    true,
  );

  const CRUISE_SPEED = 52;
  const EDGE_ZONE = 96;
  const EDGE_PAUSE_MS = 650;
  let last = null;

  const tick = (now) => {
    if (!track.isConnected) {
      shelfRaf = 0;
      return;
    }
    const max = shelfMaxOffset(vp, track);
    const dtSec =
      last === null ? 0 : Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;

    if (max <= 2) {
      shelfPos = 0;
      shelfVel = 0;
      shelfManualTarget = null;
    } else if (shelfManualTarget) {
      const m = shelfManualTarget;
      const t = Math.min(1, Math.max(0, (now - m.start) / m.dur));
      const eased = 1 - Math.pow(1 - t, 3);
      shelfPos = Math.min(max, Math.max(0, m.from + (m.to - m.from) * eased));
      shelfVel = 0;
      if (t >= 1) {
        shelfPos = Math.min(max, Math.max(0, m.to));
        shelfManualTarget = null;
      }
    } else if (!shelfDragging) {
      if (shelfPos > max) shelfPos = max;
      const shouldCruise =
        !document.hidden &&
        !$("#modal")?.open &&
        !shelfHovered &&
        !shelfFocused &&
        !shelf.hidden &&
        now >= shelfPauseUntil;
      let targetVel = 0;
      if (shouldCruise) {
        const distToEdge = shelfDir > 0 ? max - shelfPos : shelfPos;
        if (distToEdge <= 1) {
          shelfPos = shelfDir > 0 ? max : 0;
          shelfDir = -shelfDir;
          shelfVel = 0;
          shelfPauseUntil = now + EDGE_PAUSE_MS;
          targetVel = 0;
        } else {
          const edgeFactor =
            distToEdge < EDGE_ZONE ? Math.max(0.22, distToEdge / EDGE_ZONE) : 1;
          targetVel = shelfDir * CRUISE_SPEED * edgeFactor;
        }
      }
      const accelRate = shouldCruise ? 3.8 : 9.5;
      shelfVel += (targetVel - shelfVel) * (1 - Math.exp(-accelRate * dtSec));
      if (targetVel === 0 && Math.abs(shelfVel) < 0.15) shelfVel = 0;
      if (shelfVel !== 0) {
        shelfPos += shelfVel * dtSec;
        if (shelfPos >= max) {
          shelfPos = max;
          if (shelfDir > 0) {
            shelfDir = -1;
            shelfVel = 0;
            shelfPauseUntil = now + EDGE_PAUSE_MS;
          }
        } else if (shelfPos <= 0) {
          shelfPos = 0;
          if (shelfDir < 0) {
            shelfDir = 1;
            shelfVel = 0;
            shelfPauseUntil = now + EDGE_PAUSE_MS;
          }
        }
      }
    }

    if (Math.abs(shelfPos - lastApplied) > 0.005) {
      syncTransform();
    }
    shelfRaf = requestAnimationFrame(tick);
  };
  shelfRaf = requestAnimationFrame(tick);
}

/* Không để chữ gãy khúc: giữ "Tầng 1", "Kệ C", "14 ngày", "6.000 đ", "2 / 3" trên cùng một dòng
   bằng dấu cách không ngắt, và không ngắt sau dấu gạch trong "2–6", "Object-Oriented" (thêm U+2060). Chỉ sửa chữ hiển thị, không đụng giá trị ô nhập. */
const GLUE_DASH = /([^\s\u2060][-–])(?=[^\s\u2060])/g;
const GLUE_SPACE = / (?=\d|\S(?:\s|$))|(?<=\d) (?=\S)/g;
function glueText(root) {
  if (!root || typeof document.createTreeWalker !== "function") return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!/[ \-–]/.test(n.nodeValue) || /^(TEXTAREA|SCRIPT|STYLE)$/.test(n.parentNode?.nodeName || "")) continue;
    const glued = n.nodeValue.replace(GLUE_SPACE, "\u00a0").replace(GLUE_DASH, "$1\u2060");
    if (glued !== n.nodeValue) n.nodeValue = glued;
  }
}
if (typeof MutationObserver === "function" && document.body)
  new MutationObserver((records) => {
    for (const r of records)
      for (const node of r.addedNodes)
        glueText(node.nodeType === 3 ? node.parentNode : node.nodeType === 1 ? node : null);
  }).observe(document.body, { childList: true, subtree: true });

/* Scroll-to-top visibility */
window.addEventListener(
  "scroll",
  () => {
    const b = $("#scroll-top");
    if (b) b.classList.toggle("visible", window.scrollY > 340);
  },
  { passive: true },
);

/* Global Click Dispatcher */
document.addEventListener("click", async (e) => {
  // Close notification popover when clicking outside (scoped update, zero flicker!)
  if (S.notifOpen && !e.target.closest(".notif-wrap")) {
    S.notifOpen = false;
    syncNotifPopover();
  }
  if (S.exportMenuOpen && !e.target.closest(".export-menu")) {
    S.exportMenuOpen = false;
    syncExportMenu();
  }
  if ($("#student-suggestions") && !$("#student-suggestions").hidden && !e.target.closest(".student-picker-wrap")) {
    closeStudentSuggestions();
  }
  if ($("#catalog-suggestions") && !$("#catalog-suggestions").hidden && !e.target.closest(".hero-search")) {
    closeCatalogSuggestions();
  }

  const nav = e.target.closest("[data-nav]");
  if (nav) {
    if (!saving) {
      $("#modal")?.close();
      goto(nav.dataset.nav);
    }
    return;
  }
  const cat = e.target.closest("[data-category]");
  if (cat) {
    S.category = cat.dataset.category;
    S.catalogPage = 1;
    document.querySelectorAll("[data-category]").forEach((x) => {
      const active = x.dataset.category === S.category;
      x.classList.toggle("active", active);
      x.setAttribute("aria-pressed", String(active));
    });
    catalogUpdate(true);
    if (cat.closest("#browse-cats")) $("#catalog-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  const demo = e.target.closest("[data-demo]");
  if (demo) {
    const f = $("#dialog-form");
    if (!f) return;
    f.elements.username.value = demo.dataset.demo;
    f.elements.password.value = "Demo@2026";
    document
      .querySelectorAll("[data-demo]")
      .forEach((x) => x.classList.toggle("picked", x === demo));
    f.querySelector('[type="submit"]')?.focus();
    return;
  }

  const button = e.target.closest("[data-action]");
  if (!button || saving) return;
  const action = button.dataset.action,
    id = button.dataset.id || "";

  if (action === "close") {
    $("#modal")?.close();
    return;
  }
  if (action === "loginFromBook") {
    S.pendingBookId = id;
    open("login", id);
    return;
  }
  if (action === "toggleCitation") {
    S.citationOpen = !S.citationOpen;
    const box = $("#citation-box");
    if (box) {
      box.hidden = !S.citationOpen;
      button.textContent = S.citationOpen ? "Ẩn trích dẫn" : "Trích dẫn";
      button.classList.toggle("secondary", !S.citationOpen);
      if (S.citationOpen) box.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    return;
  }
  if (action === "switchCitation") {
    S.citationStyle = id === "ieee" ? "ieee" : "apa";
    const bk = M?.record;
    const out = $("#citation-output");
    if (out && bk) {
      out.textContent = S.citationStyle === "ieee" ? formatIeee(bk) : formatApa7(bk);
    }
    document.querySelectorAll('[data-action="switchCitation"]').forEach((tabBtn) => {
      const active = tabBtn.dataset.id === S.citationStyle;
      tabBtn.classList.toggle("active", active);
      tabBtn.setAttribute("aria-selected", String(active));
    });
    return;
  }
  if (action === "copyCitationText" || action === "copyCitation") {
    const bk = bookById(id) || M?.record;
    if (!bk) return;
    const style = S.citationStyle === "ieee" ? "IEEE" : "APA 7th";
    const text = style === "IEEE" ? formatIeee(bk) : formatApa7(bk);
    const copied = await copyTextSafe(text);
    toast(
      copied
        ? "Đã sao chép trích dẫn " + style + "."
        : "Trích dẫn " + style + ": " + text,
    );
    return;
  }
  if (action === "archiveBook") {
    const bk = bookById(id);
    if (!bk) return;
    saving = true;
    try {
      await call("saveBook", {
        edit: true,
        id: bk.id,
        title: bk.title,
        author: bk.author,
        category: bk.category,
        publisher: bk.publisher,
        year: bk.year,
        isbn: bk.isbn || "",
        color: bk.color || "#234d82",
        description: bk.description || "",
        active: false,
      });
      $("#modal")?.close();
      await refresh('Đã chuyển đầu sách "' + bk.title + '" sang Ngừng phục vụ.');
    } catch (err) {
      toast(err.message, true);
    } finally {
      saving = false;
    }
    return;
  }
  if (action === "resetSite") {
    if (role() !== "admin") return;
    open("confirmResetSite");
    return;
  }
  if (action === "confirmResetSiteNow") {
    if (role() !== "admin") return;
    saving = true;
    try {
      const res = await call("saveSite", { reset: true });
      $("#modal")?.close();
      await refresh(res.message);
    } catch (err) {
      toast(err.message, true);
    } finally {
      saving = false;
    }
    return;
  }
  if (action === "pickPreset") {
    const brand = button.dataset.brand || DEFAULT_SITE.brandColor;
    const accent = button.dataset.accent || DEFAULT_SITE.accentColor;
    document
      .querySelectorAll('[data-site-color="brandColor"]')
      .forEach((el) => {
        el.value = brand;
      });
    document
      .querySelectorAll('[data-site-color="accentColor"]')
      .forEach((el) => {
        el.value = accent;
      });
    document.querySelectorAll(".color-preset-btn").forEach((el) => {
      el.classList.toggle("active", el === button);
    });
    applySiteTheme({ ...siteCfg(), brandColor: brand, accentColor: accent });
    return;
  }
  if (action === "toggleQuickAddAccount") {
    S.showQuickAddAccount = !S.showQuickAddAccount;
    render();
    return;
  }
  if (action === "editAccountInline") {
    S.editingAccountId = id;
    render();
    $('#inline-acc-row [data-inline-acc="name"]')?.focus();
    return;
  }
  if (action === "cancelAccountInline") {
    S.editingAccountId = "";
    render();
    return;
  }
  if (action === "saveAccountInline") {
    const row = $("#inline-acc-row");
    const acc = D.accounts.find((x) => x.id === id);
    if (!row || !acc) return;
    const read = (k) => row.querySelector('[data-inline-acc="' + k + '"]')?.value ?? "";
    const roleVal = read("role") || acc.role;
    const studentIdVal = roleVal === "student" ? read("studentId") : "";
    if (roleVal === "student" && !studentIdVal) {
      toast("Vui lòng chọn hồ sơ sinh viên liên kết cho tài khoản Sinh viên.", true);
      row.querySelector('[data-inline-acc="studentId"]')?.focus();
      return;
    }
    const pw = read("password");
    if (pw && pw.length < 8) {
      toast("Mật khẩu mới cần ít nhất 8 ký tự.", true);
      row.querySelector('[data-inline-acc="password"]')?.focus();
      return;
    }
    const payload = {
      edit: true,
      id: acc.id,
      name: read("name"),
      username: read("username"),
      role: roleVal,
      studentId: studentIdVal,
      status: read("status") || acc.status,
    };
    if (pw) payload.password = pw;
    saving = true;
    try {
      const res = await call("saveAccount", payload);
      S.editingAccountId = "";
      await refresh(res.message);
    } catch (err) {
      toast(err.message, true);
    } finally {
      saving = false;
    }
    return;
  }
  if (action === "toggleAccountStatus") {
    const acc = D.accounts.find((x) => x.id === id);
    if (!acc) return;
    if (acc.status === "active") {
      open("confirmLockAccount", acc.id);
      return;
    }
    saving = true;
    try {
      await call("saveAccount", {
        edit: true,
        id: acc.id,
        username: acc.username,
        name: acc.name,
        role: acc.role,
        studentId: acc.student_id || "",
        status: "active",
      });
      await refresh("Đã mở khóa tài khoản @" + acc.username + ".");
    } catch (err) {
      toast(err.message, true);
    } finally {
      saving = false;
    }
    return;
  }
  if (action === "confirmLockAccountNow") {
    const acc = D.accounts.find((x) => x.id === id);
    if (!acc) return;
    saving = true;
    try {
      await call("saveAccount", {
        edit: true,
        id: acc.id,
        username: acc.username,
        name: acc.name,
        role: acc.role,
        studentId: acc.student_id || "",
        status: "blocked",
      });
      $("#modal")?.close();
      await refresh("Đã khóa tài khoản @" + acc.username + ".");
    } catch (err) {
      toast(err.message, true);
    } finally {
      saving = false;
    }
    return;
  }
  if (action === "quickReturn") {
    handleQuickReturn();
    return;
  }
  if (action === "uncheckCopy") {
    const cb = document.querySelector(
      '#borrow-form input[name="copyIds"][value="' + CSS.escape(id) + '"]',
    );
    if (cb) {
      cb.checked = false;
      borrowSummary();
    }
    return;
  }
  if (action === "setReportDays") {
    S.reportDays = Number(id) === 30 ? 30 : 14;
    const wrap = $("#trend-chart-wrap");
    if (wrap) wrap.innerHTML = circulationTrendChartHtml();
    else render();
    return;
  }
  if (action === "downloadBackup") {
    await downloadBackup();
    return;
  }
  if (action === "downloadBookCsvTemplate") {
    downloadBookCsvTemplate();
    return;
  }
  if (action === "remindOverdue") {
    if (role() !== "librarian") return;
    saving = true;
    button.disabled = true;
    try {
      const res = await call("remindOverdue");
      await refresh(res.message);
    } catch (err) {
      toast(err.message, true);
    } finally {
      saving = false;
      button.disabled = false;
    }
    return;
  }
  if (action === "pickCatalogBook") {
    closeCatalogSuggestions();
    open("detail", id);
    return;
  }
  if (action === "clearSearch") {
    closeCatalogSuggestions();
    S.q = "";
    S.catalogPage = 1;
    const inp = $("#search-input");
    if (inp) {
      inp.value = "";
      inp.focus();
    }
    const cb = $("#search-clear");
    if (cb) cb.hidden = true;
    if (!updateScopedListView()) render();
    return;
  }
  if (action === "jumpResults") {
    $("#catalog-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  if (action === "shelfPrev" || action === "shelfNext") {
    const vp = $("#shelf-viewport");
    const track = $("#shelf-track");
    const STEP = 408;
    if (vp && track) {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced) {
        const max = Math.max(0, (vp.scrollWidth || 0) - (vp.clientWidth || 0));
        const cur = vp.scrollLeft || 0;
        if (action === "shelfNext") {
          vp.scrollTo({ left: cur >= max - 4 ? 0 : Math.min(max, cur + STEP), behavior: "auto" });
        } else {
          vp.scrollTo({ left: cur <= 4 ? max : Math.max(0, cur - STEP), behavior: "auto" });
        }
        return;
      }
      const max = shelfMaxOffset(vp, track);
      if (max > 2) {
        const cur = shelfManualTarget ? shelfManualTarget.to : shelfPos;
        let target = cur;
        if (action === "shelfNext") {
          if (cur >= max - 4) {
            target = 0;
            shelfDir = 1;
          } else {
            target = Math.min(max, cur + STEP);
            shelfDir = target >= max - 4 ? -1 : 1;
          }
        } else {
          if (cur <= 4) {
            target = max;
            shelfDir = -1;
          } else {
            target = Math.max(0, cur - STEP);
            shelfDir = target <= 4 ? 1 : -1;
          }
        }
        shelfPauseUntil = shelfNow() + 2600;
        startShelfSlide(target, 460);
      }
    }
    return;
  }
  if (action === "scrollTop") {
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  if (action === "toggleTheme") {
    applyTheme(S.theme === "dark" ? "light" : "dark");
    syncThemeButton();
    return;
  }
  if (action === "toggleNotif") {
    if (S.exportMenuOpen) {
      S.exportMenuOpen = false;
      syncExportMenu();
    }
    S.notifOpen = !S.notifOpen;
    syncNotifPopover();
    return;
  }
  if (action === "toggleExportMenu") {
    if (S.notifOpen) {
      S.notifOpen = false;
      syncNotifPopover();
    }
    S.exportMenuOpen = !S.exportMenuOpen;
    syncExportMenu();
    return;
  }
  if (action === "markAllRead") {
    saving = true;
    try {
      await call("markNotificationsRead");
      await syncStateOnly();
      S.notifOpen = false;
      syncNotifPopover();
      toast("Đã đánh dấu tất cả thông báo đã đọc.");
    } catch (err) {
      toast(err.message, true);
    } finally {
      saving = false;
    }
    return;
  }
  if (action === "openNotif") {
    const link = button.dataset.link;
    S.notifOpen = false;
    if (id) {
      call("markNotificationsRead", { notificationId: id }).catch(() => { });
      const found = D.notifications.find((n) => n.id === id);
      if (found) found.is_read = 1;
    }
    if (!link || !goto(link)) syncNotifPopover();
    return;
  }
  if (action === "pickStudent") {
    const s = D.students.find((x) => x.id === id);
    const picker = $("#student-picker");
    const f = $("#borrow-form");
    if (s && picker && f?.elements?.studentId) {
      picker.value = s.id + " · " + s.name + " (" + s.class_name + ")";
      f.elements.studentId.value = s.id;
      const clearBtn = $("#student-picker-clear");
      if (clearBtn) clearBtn.hidden = false;
      closeStudentSuggestions();
      borrowSummary();
    }
    return;
  }
  if (action === "clearStudentPicker") {
    const picker = $("#student-picker");
    const f = $("#borrow-form");
    if (picker) picker.value = "";
    if (f?.elements?.studentId) f.elements.studentId.value = "";
    const clearBtn = $("#student-picker-clear");
    if (clearBtn) clearBtn.hidden = true;
    borrowSummary();
    renderStudentSuggestions("", true);
    picker?.focus();
    return;
  }
  if (action === "setMyLoanScope") {
    S.myLoanScope = id === "all" ? "all" : "active";
    render();
    return;
  }
  if (action === "setMyReqScope") {
    S.myReqScope = id === "all" ? "all" : "active";
    render();
    return;
  }
  if (action === "setReportRankTab") {
    S.reportRankTab = ["books", "readers", "categories"].includes(id) ? id : "books";
    const wrap = $("#rank-card-wrap");
    if (wrap) wrap.innerHTML = reportRankCardHtml();
    else render();
    return;
  }
  if (action === "switchTab") {
    const key = button.dataset.tab;
    if (
      key &&
      ["circTab", "requestTab", "myBooksTab", "booksTab", "studentsTab", "reportsTab", "rulesTab"].includes(
        key,
      )
    ) {
      S[key] = id;
      S.q = "";
      S.exportMenuOpen = false;
      render();
    }
    return;
  }
  if (action === "pickStar") {
    const n = Number(id) || 5;
    S.reviewRating = n;
    const form = $("#review-form");
    if (form) {
      form.elements.rating.value = String(n);
      form.querySelectorAll("[data-action='pickStar']").forEach((el) => {
        const val = Number(el.dataset.id);
        el.classList.toggle("on", val <= n);
        el.setAttribute("aria-checked", String(val === n));
      });
    }
    return;
  }
  if (action === "toggleFavorite") {
    e.stopPropagation();
    if (!account()) return open("login");
    saving = true;
    try {
      const res = await call("toggleFavorite", { bookId: id });
      await syncStateOnly();
      toast(res.message);
      if (S.view === "catalog") catalogUpdate(true);
      if (S.view === "favorites") render();
      if ($("#modal").open && M?.kind === "detail" && M?.record?.id === id)
        open("detail", id, { preserveScroll: true });
    } catch (err) {
      toast(err.message, true);
    } finally {
      saving = false;
    }
    return;
  }
  if (action === "requestBook" || action === "reserveBook") {
    e.stopPropagation();
    if (!account()) {
      S.pendingBookId = id;
      return open("login", id);
    }
    saving = true;
    button.disabled = true;
    try {
      const res = await call(action, { bookId: id });
      await syncStateOnly();
      if (S.view === "catalog") {
        catalogUpdate(true);
        syncSidebarNavBadges();
      } else {
        const prevY = window.scrollY;
        render();
        window.scrollTo({ top: prevY, behavior: "instant" });
      }
      if ($("#modal")?.open && M?.kind === "detail" && M?.record?.id === id) {
        open("detail", id, { preserveScroll: true });
      }
      toast(res.message);
    } catch (err) {
      button.disabled = false;
      toast(err.message, true);
    } finally {
      saving = false;
    }
    return;
  }
  if (action === "deleteReview") {
    S.confirmDeleteReviewId = id;
    if (M?.record?.id) open("detail", M.record.id, { preserveScroll: true });
    return;
  }
  if (action === "cancelDeleteReview") {
    S.confirmDeleteReviewId = "";
    if (M?.record?.id) open("detail", M.record.id, { preserveScroll: true });
    return;
  }
  if (action === "confirmDeleteReview") {
    saving = true;
    try {
      const bookId = M?.record?.id;
      const res = await call("deleteReview", { reviewId: id });
      S.confirmDeleteReviewId = "";
      await syncStateOnly();
      if (S.view === "catalog") catalogUpdate(true);
      toast(res.message);
      if (bookId) open("detail", bookId, { preserveScroll: true });
    } catch (err) {
      toast(err.message, true);
    } finally {
      saving = false;
    }
    return;
  }
  if (action === "printCard") {
    const s = (id && D.students.find((x) => x.id === id)) || D.students[0];
    if (s) triggerPrint(studentLibraryCard(s));
    return;
  }
  if (action === "doPrint") {
    const [kind, targetId] = id.split(":");
    triggerPrint(
      kind === "printLoan"
        ? buildLoanSlipHtml(targetId)
        : buildFineSlipHtml(targetId),
    );
    return;
  }
  if (action === "togglePassword") {
    const field = button.parentElement.querySelector("input"),
      show = field.type === "password";
    field.type = show ? "text" : "password";
    button.setAttribute("aria-pressed", String(show));
    button.setAttribute("aria-label", show ? "Ẩn mật khẩu" : "Hiện mật khẩu");
    return;
  }
  if (action === "menu") {
    menu(!$(".main-nav").classList.contains("open"));
    return;
  }
  if (action === "export") {
    exportCsv();
    if (S.exportMenuOpen) {
      S.exportMenuOpen = false;
      syncExportMenu();
    }
    return;
  }
  if (action === "exportBooks") {
    exportBooksCsv();
    if (S.exportMenuOpen) {
      S.exportMenuOpen = false;
      syncExportMenu();
    }
    return;
  }
  if (action === "exportFines") {
    exportFinesCsv();
    if (S.exportMenuOpen) {
      S.exportMenuOpen = false;
      syncExportMenu();
    }
    return;
  }
  if (action === "exportStudents") return exportStudentsCsv();
  if (action === "exportAudits") return exportAuditsCsv();
  if (action === "browseJump") {
    $("#browse-cats")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  if (action === "catalogPrev" || action === "catalogNext") {
    S.catalogPage += action === "catalogNext" ? 1 : -1;
    catalogUpdate(true);
    $("#catalog-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  if (action === "clearCatalog") {
    Object.assign(S, {
      q: "",
      field: "all",
      yearFrom: "",
      yearTo: "",
      category: "",
      onlyAvailable: false,
      onlyFavorites: false,
      sort: "default",
      catalogPage: 1,
    });
    const inp = $("#search-input");
    if (inp) inp.value = "";
    const fieldSel = $("#search-field");
    if (fieldSel) fieldSel.value = "all";
    catalogUpdate(true);
    $("#search-input")?.focus();
    return;
  }
  if (action === "borrowPage") {
    $("#modal").close();
    S.circTab = "counter";
    goto("circulation");
    const f = $("#copy-filter");
    if (f) {
      f.value = id;
      f.dispatchEvent(new Event("input", { bubbles: true }));
      f.focus();
    }
    return;
  }
  if (action === "logout") {
    saving = true;
    button.disabled = true;
    try {
      const result = await call("logout");
      D.account = null;
      S.notifOpen = false;
      S.exportMenuOpen = false;
      Object.assign(S, {
        view: "catalog",
        q: "",
        category: "",
        onlyAvailable: false,
        onlyFavorites: false,
        sort: "default",
        catalogPage: 1,
        loanFilter: "active",
        circTab: "counter",
        requestTab: "requests",
        myBooksTab: "loans",
        myLoanScope: "active",
        myReqScope: "active",
        booksTab: "books",
        studentsTab: "students",
        reportsTab: "stats",
        reportRankTab: "books",
        rulesTab: "rules",
        requestFilter: "all",
        resFilter: "all",
        copyStatusFilter: "all",
        fineFilter: "all",
        bookCatFilter: "all",
        bookStatusFilter: "all",
        studentFilter: "all",
        auditActionFilter: "all",
        reportDays: 14,
        pendingBookId: "",
        citationOpen: false,
        confirmDeleteReviewId: "",
        editingAccountId: "",
        showQuickAddAccount: false,
      });
      D.students = [];
      D.copies = [];
      D.accounts = [];
      D.audits = [];
      D.loans = [];
      D.requests = [];
      D.reservations = [];
      D.fines = [];
      D.favorites = [];
      D.notifications = [];
      D.books = catalogBooks();
      render();
      await refresh(result.message);
    } catch (err) {
      toast(err.message, true);
    } finally {
      saving = false;
      button.disabled = false;
    }
    return;
  }
  open(action, id);
});

/* Keyboard Shortcuts & ARIA Navigation */
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
    if (S.view === "rules" && S.rulesTab === "site" && $("#site-editor-form")) {
      e.preventDefault();
      $("#site-editor-form").requestSubmit();
      return;
    }
    if (S.view === "rules" && S.rulesTab === "rules" && $("#inline-rules-form")) {
      e.preventDefault();
      $("#inline-rules-form").requestSubmit();
      return;
    }
  }
  if (e.key === "Enter" && e.target.id === "search-input" && S.view === "catalog") {
    e.preventDefault();
    $("#catalog-results")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  if (e.key === "Enter" && e.target.id === "quick-return-input") {
    e.preventDefault();
    handleQuickReturn();
    return;
  }
  if (e.target.closest?.("#inline-acc-row")) {
    if (e.key === "Enter" && e.target.matches?.("input, select")) {
      e.preventDefault();
      $('#inline-acc-row [data-action="saveAccountInline"]')?.click();
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      const accId = S.editingAccountId;
      S.editingAccountId = "";
      render();
      if (accId)
        document
          .querySelector(
            '[data-action="editAccountInline"][data-id="' +
              CSS.escape(accId) +
              '"]',
          )
          ?.focus();
      return;
    }
  }
  if (
    (e.key === "ArrowLeft" || e.key === "ArrowRight") &&
    e.target.getAttribute?.("role") === "tab"
  ) {
    const list = e.target.closest('[role="tablist"]');
    const tabs = list ? [...list.querySelectorAll('[role="tab"]')] : [];
    const idx = tabs.indexOf(e.target);
    if (idx !== -1 && tabs.length > 1) {
      e.preventDefault();
      const next =
        tabs[(idx + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
      next.focus();
      next.click();
      return;
    }
  }
  if (
    ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key) &&
    e.target.dataset?.action === "pickStar"
  ) {
    const picker = e.target.closest(".star-picker");
    const stars = picker
      ? [...picker.querySelectorAll('[data-action="pickStar"]')]
      : [];
    const idx = stars.indexOf(e.target);
    if (idx !== -1 && stars.length) {
      e.preventDefault();
      const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : -1;
      const next = stars[Math.max(0, Math.min(stars.length - 1, idx + step))];
      next.focus();
      next.click();
      return;
    }
  }
  if (
    e.key === "/" &&
    !e.ctrlKey &&
    !e.metaKey &&
    !e.altKey &&
    !$("#modal")?.open &&
    !["INPUT", "TEXTAREA", "SELECT"].includes(e.target?.tagName) &&
    !e.target?.isContentEditable
  ) {
    const inp = $("#search-input");
    if (inp) {
      e.preventDefault();
      inp.focus();
      inp.select?.();
      return;
    }
  }
  if (e.key === "Escape") {
    if ($("#catalog-suggestions") && !$("#catalog-suggestions").hidden) {
      closeCatalogSuggestions();
    }
    if ($("#student-suggestions") && !$("#student-suggestions").hidden) {
      closeStudentSuggestions();
    }
    if (S.exportMenuOpen) {
      S.exportMenuOpen = false;
      syncExportMenu();
      $('[data-action="toggleExportMenu"]')?.focus();
    }
    if (S.notifOpen) {
      S.notifOpen = false;
      syncNotifPopover();
      $('[data-action="toggleNotif"]')?.focus();
    }
    if ($(".main-nav.open")) menu(false);
  }
});

function searchUpdate(e) {
  if (e.target.dataset?.siteColor) {
    const key = e.target.dataset.siteColor;
    const val = e.target.value;
    document
      .querySelectorAll('[data-site-color="' + key + '"]')
      .forEach((el) => {
        if (el !== e.target) el.value = val;
      });
    const nextCfg = { ...siteCfg(), [key]: val };
    document.querySelectorAll(".color-preset-btn").forEach((el) => {
      el.classList.toggle(
        "active",
        el.dataset.brand === nextCfg.brandColor.toLowerCase() &&
          el.dataset.accent === nextCfg.accentColor.toLowerCase(),
      );
    });
    applySiteTheme(nextCfg);
    return;
  }
  if (e.target.id === "student-picker") {
    syncStudentPicker(e.target, true);
    return;
  }
  if (e.target.id === "copy-filter") {
    const q = fold(e.target.value.trim());
    const items = document.querySelectorAll("[data-copy-search]");
    let found = 0;
    items.forEach((l) => {
      l.hidden = !l.dataset.copySearch.includes(q);
      if (!l.hidden) found++;
    });
    const noRes = $("#copy-no-results");
    if (noRes) noRes.hidden = found > 0 || !q || !items.length;
    return;
  }
  if (e.target.name === "category" && e.target.closest("#dialog-form") && M?.kind === "book") {
    const shelfInp = e.target.closest("#dialog-form").elements?.initialShelf;
    if (shelfInp && shelfInp.dataset.autoShelf === "1") {
      shelfInp.value = suggestShelf(e.target.value);
    }
    return;
  }
  if (
    (e.target.name === "initialShelf" || e.target.name === "shelf") &&
    e.target.closest("#dialog-form")
  ) {
    delete e.target.dataset.autoShelf;
    return;
  }
  if (e.target.name === "count" && e.target.closest("#dialog-form") && M?.kind === "addCopies") {
    const f = e.target.closest("#dialog-form");
    const statusSel = f.elements?.status;
    const hint = $("#add-copies-status-hint");
    const multi = (Number(e.target.value) || 1) > 1;
    if (statusSel) {
      if (multi) statusSel.value = "available";
      statusSel.disabled = multi;
    }
    if (hint) hint.hidden = !multi;
    return;
  }
  if (S.view === "catalog" && ["yearFrom", "yearTo"].includes(e.target.dataset.state)) {
    S[e.target.dataset.state] = e.target.value;
    S.catalogPage = 1;
    catalogUpdate(true);
    return;
  }
  if (e.target.dataset.state === "q") {
    S.q = e.target.value;
    S.catalogPage = 1;
    const clearBtn = $("#search-clear");
    if (clearBtn) clearBtn.hidden = !S.q;
    if (!updateScopedListView()) render();
    if (S.view === "catalog") renderCatalogSuggestions();
  }
}
document.addEventListener("focusin", (e) => {
  if (e.target.id === "student-picker") {
    const f = $("#borrow-form");
    const hasSelected = !!f?.elements?.studentId?.value;
    renderStudentSuggestions(e.target.value, hasSelected);
  }
  if (e.target.id === "search-input" && S.view === "catalog" && S.q.trim().length >= 2) {
    renderCatalogSuggestions();
  }
});
document.addEventListener("input", (e) => {
  if (!e.isComposing) searchUpdate(e);
});
document.addEventListener("compositionend", searchUpdate);

document.addEventListener("change", (e) => {
  const key = e.target.dataset.state;
  if (key && key !== "q") {
    S[key] = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    if (S.view === "catalog") {
      S.catalogPage = 1;
      catalogUpdate(true);
    } else if (!updateScopedListView()) render();
    return;
  }
  if (e.target.id === "student-picker") {
    syncStudentPicker(e.target, false);
    return;
  }
  if (e.target.closest("#borrow-form")) borrowSummary();
  if (e.target.name === "bookId" && e.target.closest("#dialog-form") && M?.kind === "addCopies") {
    const f = e.target.closest("#dialog-form");
    const shelfInp = f.elements?.shelf;
    const bk = bookById(e.target.value);
    if (shelfInp && shelfInp.dataset.autoShelf === "1" && bk) {
      shelfInp.value = bk.shelves?.split("\n")[0] || suggestShelf(bk.category);
    }
  }
  if (e.target.name === "count" && e.target.closest("#dialog-form") && M?.kind === "addCopies") {
    const f = e.target.closest("#dialog-form");
    const statusSel = f.elements?.status;
    const hint = $("#add-copies-status-hint");
    const multi = (Number(e.target.value) || 1) > 1;
    if (statusSel) {
      if (multi) statusSel.value = "available";
      statusSel.disabled = multi;
    }
    if (hint) hint.hidden = !multi;
  }
  if (e.target.name === "role" && e.target.closest("#inline-add-account-form")) {
    const f = $("#inline-add-account-form");
    const isStu = e.target.value === "student";
    if (f?.elements?.studentId) {
      f.elements.studentId.disabled = !isStu;
      f.elements.studentId.required = isStu;
    }
  }
  if (e.target.dataset?.inlineAcc === "role") {
    const row = $("#inline-acc-row");
    const sid = row?.querySelector('[data-inline-acc="studentId"]');
    if (sid) sid.disabled = e.target.value !== "student";
  }
  if (e.target.name === "condition" && e.target.closest("#dialog-form")) {
    const val = e.target.value;
    const extra = $("#damage-extra");
    if (extra) extra.hidden = val !== "damaged" && val !== "lost";
    const feeLbl = $("#damage-fee-label");
    const noteLbl = $("#damage-note-label");
    const noteInp = e.target.closest("#dialog-form").elements?.damageNote;
    if (val === "lost") {
      if (feeLbl) feeLbl.textContent = "Phí bồi thường mất sách (VNĐ)";
      if (noteLbl) noteLbl.textContent = "Ghi chú báo mất & biên bản bồi thường";
      if (noteInp)
        noteInp.placeholder = "Vd: Mất sách, thu tiền bồi thường theo giá bìa...";
    } else {
      if (feeLbl) feeLbl.textContent = "Phí bồi thường hư hỏng (VNĐ, tùy chọn)";
      if (noteLbl) noteLbl.textContent = "Ghi chú tình trạng hư hỏng";
      if (noteInp) noteInp.placeholder = "Vd: Rách bìa, ướt trang...";
    }
  }
  if (e.target.id === "csv-import-file" && e.target.closest("#dialog-form")) {
    const file = e.target.files?.[0];
    const preview = $("#csv-import-preview");
    if (!preview) return;
    if (!file) {
      preview.hidden = true;
      preview.innerHTML = "";
      M.csvItems = [];
      return;
    }
    if (file.size > 1048576) {
      toast("Tệp CSV tối đa 1 MB.", true);
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const items = mapCsvRowsToBooks(String(reader.result || ""));
      M.csvItems = items;
      if (!items.length) {
        preview.innerHTML =
          '<div class="notice warning compact" style="margin:0">Không đọc thấy dòng dữ liệu hợp lệ nào trong tệp CSV.</div>';
        preview.hidden = false;
        return;
      }
      preview.innerHTML =
        '<div class="csv-preview-head"><strong>Tìm thấy ' +
        items.length +
        " dòng đầu sách</strong><span>Hiển thị tối đa 5 dòng đầu</span></div><ul>" +
        items
          .slice(0, 5)
          .map(
            (x) =>
              "<li><code>" +
              esc(x.id || "?") +
              "</code> <strong>" +
              esc(x.title || "(Chưa có tên)") +
              "</strong> <small>· " +
              esc(x.author || "—") +
              " (" +
              esc(x.year || "—") +
              ")</small></li>",
          )
          .join("") +
        "</ul>";
      preview.hidden = false;
    };
    reader.readAsText(file, "utf-8");
  }
  if (e.target.name === "coverFile" && e.target.closest("#dialog-form")) {
    const file = e.target.files?.[0];
    const preview = $("#cover-preview");
    if (!preview || !file) return;
    if (file.size > 1048576) {
      toast("Ảnh bìa tối đa 1 MB.", true);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      preview.src = String(reader.result || "");
      preview.hidden = false;
    };
    reader.readAsDataURL(file);
  }
});

/* Form Submissions */
document.addEventListener("submit", async (e) => {
  const formId = e.target.getAttribute("id");

  if (formId === "inline-rules-form") {
    e.preventDefault();
    if (saving) return;
    saving = true;
    try {
      const body = Object.fromEntries(new FormData(e.target));
      const res = await call("settings", body);
      await refresh(res.message);
    } catch (err) {
      toast(err.message, true);
    } finally {
      saving = false;
    }
    return;
  }

  if (formId === "inline-add-account-form") {
    e.preventDefault();
    if (saving) return;
    saving = true;
    try {
      const body = Object.fromEntries(new FormData(e.target));
      body.edit = false;
      body.status = "active";
      const res = await call("saveAccount", body);
      S.showQuickAddAccount = false;
      await refresh(res.message);
    } catch (err) {
      toast(err.message, true);
    } finally {
      saving = false;
    }
    return;
  }

  if (formId === "site-editor-form") {
    e.preventDefault();
    if (saving) return;
    saving = true;
    try {
      const body = Object.fromEntries(new FormData(e.target));
      const res = await call("saveSite", body);
      await refresh(res.message);
    } catch (err) {
      toast(err.message, true);
    } finally {
      saving = false;
    }
    return;
  }

  if (formId === "review-form") {
    e.preventDefault();
    if (saving || !M?.record?.id) return;
    saving = true;
    try {
      const bookId = M.record.id;
      const fd = new FormData(e.target);
      const res = await call("saveReview", {
        bookId,
        rating: Number(fd.get("rating") || 5),
        comment: String(fd.get("comment") || ""),
      });
      await syncStateOnly();
      if (S.view === "catalog") catalogUpdate(true);
      toast(res.message);
      open("detail", bookId, { preserveScroll: true });
    } catch (err) {
      toast(err.message, true);
    } finally {
      saving = false;
    }
    return;
  }

  if (!["borrow-form", "dialog-form"].includes(formId)) return;
  e.preventDefault();
  if (saving) return;
  const form = e.target,
    submit = form.querySelector('[type="submit"]'),
    errEl = form.querySelector(".form-error");
  saving = true;
  submit.disabled = true;
  errEl.hidden = true;
  const body = Object.fromEntries(new FormData(form));
  try {
    let action;
    if (formId === "borrow-form") {
      action = "borrow";
      body.copyIds = new FormData(form).getAll("copyIds");
    } else {
      const k = M.kind,
        b = M.record;
      action = {
        login: "login",
        book: "saveBook",
        deleteBook: "deleteBook",
        copy: "saveCopy",
        addCopies: "addCopiesBatch",
        importBooks: "importBooks",
        student: "saveStudent",
        password: "password",
        return: "return",
        renew: "renew",
        fulfillRequest: k,
        declineRequest: k,
        cancelRequest: k,
        fulfillReservation: k,
        cancelReservation: k,
        createFine: k,
        payFine: k,
        waiveFine: k,
      }[k];
      body.edit = !!b.id;
      if (k === "importBooks") {
        let items = Array.isArray(M.csvItems) ? M.csvItems : [];
        if (!items.length) {
          const file = form.elements?.csvFile?.files?.[0];
          if (!file) throw Error("Vui lòng chọn tệp CSV trước khi nhập.");
          const text = await file.text();
          items = mapCsvRowsToBooks(text);
        }
        if (!items.length) throw Error("Tệp CSV chưa có dòng dữ liệu hợp lệ.");
        delete body.csvFile;
        delete body.edit;
        body.items = items;
      }
      if (k === "addCopies") {
        const count = Number(body.count) || 1;
        const copyStatus = count > 1 ? "available" : body.status || "available";
        if (count === 1 && copyStatus !== "available") {
          const existingIds = new Set(D.copies.map((c) => c.id));
          let seq = D.copies.filter((c) => c.book_id === body.bookId).length + 1;
          while (existingIds.has(body.bookId + "-" + seq)) seq++;
          action = "saveCopy";
          body.id = body.bookId + "-" + seq;
          body.status = copyStatus;
          body.edit = false;
          delete body.count;
        } else {
          action = "addCopiesBatch";
          body.count = count;
          delete body.status;
          delete body.edit;
        }
      }
      if (k === "book") {
        body.active = body.active === "1";
        const file = body.coverFile;
        delete body.coverFile;
        if (file?.size) {
          if (file.size > 1048576) throw Error("Ảnh bìa tối đa 1 MB.");
          body.coverData = await new Promise((done, fail) => {
            const reader = new FileReader();
            reader.onload = () => done(reader.result);
            reader.onerror = () => fail(Error("Không đọc được tệp ảnh."));
            reader.readAsDataURL(file);
          });
        }
      }
      if (k === "return" || k === "renew") body.itemId = b.id;
      if (k === "deleteBook") body.bookId = b.id;
      if (k.endsWith("Request")) body.requestId = b.id;
      if (k.endsWith("Reservation")) body.reservationId = b.id;
      if (k === "payFine" || k === "waiveFine") body.fineId = b.id;
      if (k === "password" && body.newPassword !== body.confirmPassword)
        throw Error("Mật khẩu nhập lại chưa khớp.");
    }
    const result = await call(action, body);
    const pendingBook = action === "login" ? S.pendingBookId : "";
    if (action === "login") S.pendingBookId = "";
    if (formId === "dialog-form") $("#modal").close();
    else {
      form.reset();
      if (form.elements?.studentId) form.elements.studentId.value = "";
      const picker = $("#student-picker");
      if (picker) picker.value = "";
      const clearBtn = $("#student-picker-clear");
      if (clearBtn) clearBtn.hidden = true;
      borrowSummary();
    }
    if (action === "login") {
      await syncStateOnly();
      if (role() === "student") {
        S.view = "catalog";
        render();
        toast(result.message);
        if (pendingBook && bookById(pendingBook)) {
          open("detail", pendingBook);
        }
      } else {
        S.view = "overview";
        render();
        toast(result.message);
      }
    } else {
      await refresh(result.message);
      if (action === "borrow" && result.loanId) {
        open("printLoan", result.loanId);
      }
    }
  } catch (err) {
    errEl.hidden = false;
    errEl.textContent =
      err.status === 401 && D.account
        ? "Phiên đã hết hạn. Hãy tải lại trang và đăng nhập để tiếp tục."
        : err.message;
    errEl.scrollIntoView({ block: "nearest" });
  } finally {
    saving = false;
    submit.disabled = false;
    if (formId === "borrow-form") borrowSummary();
  }
});

$("#modal").addEventListener("cancel", (e) => {
  if (saving) e.preventDefault();
});
$("#modal").addEventListener("click", (e) => {
  if (!saving && e.target === $("#modal")) $("#modal").close();
});

load().catch((err) => {
  $("#app").innerHTML =
    '<div class="loading"><h2>Chưa tải được Thư viện Đại học</h2><p>' +
    esc(err.message) +
    '</p><button type="button" class="button" id="retry">Thử lại</button></div>';
  $("#retry")?.addEventListener("click", () => location.reload());
});
