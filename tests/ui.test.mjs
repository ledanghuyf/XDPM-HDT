import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { createLibraryServer } from "../server.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");

test("Kiểm tra tĩnh HTML/CSS/JS, khởi tạo giao diện chống chớp, thương hiệu và sơ đồ Mermaid tài liệu", () => {
  const indexHtml = read("public/index.html");
  const themeInitJs = read("public/theme-init.js");
  const appJs = read("public/app.js");
  const styleCss = read("public/style.css");

  // HTML nạp đồng bộ /theme-init.js trong <head>, #toast dùng popover="manual", không có inline handler
  assert.match(indexHtml, /<head>[\s\S]*?<script src="\/theme-init\.js"><\/script>[\s\S]*?<\/head>/i);
  assert.match(indexHtml, /<div id="toast"[^>]*popover="manual"/i);
  assert.equal(/\son[a-z]+\s*=/i.test(indexHtml), false);

  // theme-init.js đặt data-theme chuẩn cho dark/light/trống
  for (const [saved, expected] of [
    ["dark", "dark"],
    ["light", "light"],
    [null, "light"],
  ]) {
    const doc = { documentElement: { dataset: {} } };
    const ctx = vm.createContext({
      localStorage: { getItem: (k) => (k === "unilib_theme" ? saved : null) },
      document: doc,
    });
    vm.runInContext(themeInitJs, ctx);
    assert.equal(doc.documentElement.dataset.theme, expected);
  }

  // Không có trình xử lý sự kiện nội tuyến trong mẫu HTML của app.js (tuân thủ CSP script-src 'self')
  assert.equal(
    appJs.match(/\son(?:click|change|input|submit|keydown|keyup|load|error|mouseover|focus|blur)\s*=/gi),
    null,
  );
  // Không còn dùng <details> cho menu Xuất CSV trong public/app.js
  assert.equal(/<details\b/i.test(appJs), false, "Không được còn thẻ <details> trong public/app.js");

  // CSS cân bằng dấu ngoặc nhọn và chứa đầy đủ lớp tính năng mới, tủ sách GPU, thống kê 3 tầng & in ấn
  assert.equal((styleCss.match(/\{/g) || []).length, (styleCss.match(/\}/g) || []).length);
  for (const cls of [
    ".code39-svg",
    ".trend-svg",
    ".selected-copy-chips",
    ".lib-card",
    ".slip-preview",
    ".shelf-viewport",
    ".shelf-track",
    ".shelf-book",
    ".admin-catalog-return",
    ".student-catalog-bar",
    ".book-card-body",
    ".mini-stats",
    ".mini-stat",
    ".scope-bar",
    ".seg-switch",
    ".mybooks-stack",
    ".mybooks-section",
    ".borrow-form-head",
    ".borrow-policy-pill",
    ".borrow-form-grid",
    ".borrow-col",
    ".student-picker-wrap",
    ".student-suggestions",
    ".student-sug-item",
    ".student-summary-empty",
    ".catalog-suggestions",
    ".catalog-sug-item",
    ".due-progress",
    ".detail-floor-map",
    ".shelf-map-svg",
    ".csv-import-bar",
    ".csv-import-preview",
    ".rules-groups",
    ".rules-group",
    ".rules-group-head",
    ".rule-row",
    ".export-menu",
    ".export-menu.open",
    ".export-menu-list",
    ".export-menu-list.align-left",
    ".rpt-kpis",
    ".rpt-charts-grid",
    ".rpt-bottom-grid",
    ".rpt-right-col",
    ".rpt-rank-card",
    ".rpt-rank-tabs",
    ".rpt-donut-svg",
    ".rpt-donut-arc",
    ".rpt-bar-borrow",
    ".rpt-bar-return",
    ".rpt-fine-compact",
    ".rpt-fine-stack",
    ".rpt-fine-tiles",
    ".rpt-fine-tiles-3",
    ".rpt-rank-list",
    ".rpt-reader-avatar",
    ".rpt-overdue-panel",
    ".rpt-overdue-list",
    ".rpt-overdue-item",
    ".rpt-overdue-right",
    ".rpt-overdue-more",
    ".rpt-empty-ok",
    "@media print",
    "#toast",
  ]) {
    assert.ok(styleCss.includes(cls), `Thiếu định nghĩa CSS: ${cls}`);
  }

  // Bảo vệ chống lỗi menu thả xuống bị chìm dưới thẻ KPI (stacking context)
  assert.match(
    styleCss,
    /\.page-intro\s*\{[^}]*position:\s*relative;[^}]*z-index:\s*\d+;/s,
    ".page-intro phải có position: relative và z-index để menu Xuất CSV luôn nổi trên thẻ KPI",
  );
  assert.doesNotMatch(
    styleCss,
    /\.main-content\.page-enter\s*>\s*\*\s*\{[^}]*animation:[^;}]*\bboth\b/s,
    ".main-content.page-enter>* không được dùng animation fill-mode 'both' gây kẹt stacking context",
  );

  // Mọi lớp rpt-* và seg-* dùng trong public/app.js đều phải có định nghĩa trong public/style.css
  const reportClasses = [...new Set(appJs.match(/\b(?:rpt|seg)-[a-z0-9-]+\b/g) || [])];
  assert.ok(reportClasses.length >= 30, `Số lớp thống kê rpt-*/seg-* quá ít: ${reportClasses.length}`);
  for (const cls of reportClasses) {
    assert.ok(styleCss.includes("." + cls), `Thiếu định nghĩa CSS cho lớp giao diện thống kê .${cls}`);
  }

  // Xác nhận đã loại bỏ giỏ mượn, đổi Lưới/Danh sách, .hero-facts, .borrow-guide, chế độ Sửa trực tiếp và tùy chọn sắp xếp "Nhiều bản sẵn"
  for (const removed of [
    "saveCart",
    "S.cart",
    "inCart",
    "toggleCart",
    "removeFromCart",
    "submitCart",
    "unilib_cart",
    "catalogLayout",
    "setLayout",
    "list-view",
    "hero-facts",
    "borrow-guide",
    "toggleEditMode",
    "openLiveEdit",
    "admin-edit-bar",
    "contenteditable",
    "Sửa trực tiếp",
  ]) {
    assert.equal(appJs.includes(removed), false, `Không được còn thành phần đã lược bỏ "${removed}" trong public/app.js`);
  }
  for (const removedCss of [
    ".hero-facts",
    ".borrow-guide",
    ".cart-list",
    ".cart-row",
    ".book-grid.list-view",
    ".export-menu > summary",
    ".export-menu[open]",
    ".admin-edit-bar",
    ".live-editable",
  ]) {
    assert.equal(styleCss.includes(removedCss), false, `Không được còn CSS đã lược bỏ "${removedCss}" trong public/style.css`);
  }
  assert.equal(appJs.includes('value="avail"'), false, 'Không được còn option value="avail" trong app.js');
  assert.equal(appJs.includes("Nhiều bản sẵn"), false, 'Không được còn nhãn "Nhiều bản sẵn" trong app.js');
  assert.equal(/S\.sort\s*===\s*["']avail["']/.test(appJs), false, 'Không được còn nhánh sắp xếp S.sort === "avail"');

  // Tủ sách nổi bật dùng GPU translate3d, không backdrop-filter trong thẻ sách, không glare/spotlight, nội dung mới
  const shelfCssStart = styleCss.indexOf(".new-shelf {");
  const shelfCssEnd = styleCss.indexOf(".catalog-controls {");
  assert.ok(shelfCssStart > 0 && shelfCssEnd > shelfCssStart, "Không tìm thấy khối CSS .new-shelf");
  const shelfCss = styleCss.slice(shelfCssStart, shelfCssEnd);
  assert.match(shelfCss, /will-change:\s*transform/i);
  assert.match(shelfCss, /translate3d\(/i);
  assert.equal(/backdrop-filter/i.test(shelfCss), false, "Không được dùng backdrop-filter bên trong .new-shelf/.shelf-book");
  assert.equal(/\b(?:glare|spotlight|light-sweep)\b/i.test(styleCss.replace(/\/\*[\s\S]*?\*\//g, "")), false);
  assert.ok(appJs.includes("Sách được đánh giá cao"));
  assert.equal(appJs.includes("TỦ SÁCH CHỌN LỌC"), false, "Không còn nhãn in hoa kiểu quảng cáo trên kệ sách");
  assert.equal(appJs.includes("Ấn bản mới & Giáo trình tiêu biểu"), false);

  // Chữ không gãy khúc: số, đơn vị và ký hiệu một chữ cái dính với từ đứng cạnh
  const glueSrc = appJs.match(/const GLUE_SPACE = \/(.+)\/g;/);
  assert.ok(glueSrc, "Thiếu quy tắc GLUE_SPACE trong public/app.js");
  const glue = (text) => text.replace(new RegExp(glueSrc[1], "g"), "_");
  assert.equal(glue("B003-1 · PM003 · Kệ C · Tầng 1"), "B003-1_· PM003_· Kệ_C_· Tầng_1");
  assert.equal(glue("Phạt quá hạn 2.000 đ/ngày"), "Phạt quá hạn_2.000_đ/ngày");
  assert.equal(glue("Còn 2 / 3 bản"), "Còn_2_/_3_bản");
  assert.equal(glue("Nguyễn Thanh Lan"), "Nguyễn Thanh Lan");
  const dashSrc = appJs.match(/const GLUE_DASH = \/(.+)\/g;/);
  assert.ok(dashSrc, "Thiếu quy tắc GLUE_DASH trong public/app.js");
  const dashRaw = (text) => text.replace(new RegExp(dashSrc[1], "g"), "$1\u2060");
  const dash = (text) => dashRaw(text).replaceAll("\u2060", "+");
  assert.equal(dash("Thứ 2–6 (07:00–17:00)"), "Thứ 2–+6 (07:00–+17:00)");
  assert.equal(dash("Object-Oriented"), "Object-+Oriented");
  assert.equal(dash(dashRaw("Top-Down")), "Top-+Down", "Chạy lại nhiều lần không chèn thêm ký tự");

  // Kiểm tra toán học độ tương phản WCAG AA+ (>= 4.5:1) cho cả Chế độ Sáng & Tối
  const parseColor = (str) => {
    const s = str.trim();
    if (s.startsWith("#")) {
      const h = s.length === 4 ? s.slice(1).split("").map((c) => c + c).join("") : s.slice(1);
      return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: 1 };
    }
    const m = s.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
    assert.ok(m, `Không đọc được mã màu CSS: ${str}`);
    return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  };
  const blend = (fg, bg) => ({
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
    a: 1,
  });
  const lum = ({ r, g, b }) => {
    const [R, G, B] = [r, g, b].map((v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * R + 0.7152 * G + 0.0722 * B;
  };
  const contrast = (fgStr, bgStr, underStr) => {
    let bg = parseColor(bgStr);
    if (bg.a < 1 && underStr) bg = blend(bg, parseColor(underStr));
    let fg = parseColor(fgStr);
    if (fg.a < 1) fg = blend(fg, bg);
    const l1 = lum(fg);
    const l2 = lum(bg);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const readVars = (re) => {
    const m = styleCss.match(re);
    assert.ok(m, `Thiếu khối biến CSS: ${re}`);
    return Object.fromEntries([...m[1].matchAll(/(--[a-z0-9-]+)\s*:\s*([^;]+);/gi)].map((x) => [x[1], x[2].trim()]));
  };
  const L = readVars(/:root\s*\{([\s\S]*?)\n\}/);
  const D = readVars(/\[data-theme="dark"\]\s*\{([\s\S]*?)\n\}/);
  for (const [label, fg, bg, under] of [
    ["Light --text/--paper", L["--text"], L["--paper"]],
    ["Light --muted/--paper", L["--muted"], L["--paper"]],
    ["Light --muted/--canvas", L["--muted"], L["--canvas"]],
    ["Light --brand/--paper", L["--brand"], L["--paper"]],
    ["Light btn primary", "#f6f9ff", L["--brand-fill"]],
    ["Light btn gold", "#1c1405", L["--gold"]],
    ["Light btn danger", "#ffffff", L["--danger"]],
    ["Light badge success", L["--success"], L["--success-bg"]],
    ["Light badge warning", L["--warning"], L["--warning-bg"]],
    ["Light badge danger", L["--danger"], L["--danger-bg"]],
    ["Light badge info", L["--info"], L["--info-bg"]],
    ["Light badge gold", L["--gold-ink"], L["--gold-soft"]],
    ["Light rpt --text/--paper-2", L["--text"], L["--paper-2"]],
    ["Light rpt --muted/--paper-2", L["--muted"], L["--paper-2"]],
    ["Light rpt avatar tone-0", L["--brand-dark"], L["--brand-soft"], L["--paper"]],
    ["Light rpt medal base", L["--brand-dark"], L["--accent"]],
    ["Light rpt medal r3", "#6b3b14", "#f4e6d8"],
    ["Dark --text/--paper", D["--text"], D["--paper"]],
    ["Dark --text/--paper-2", D["--text"], D["--paper-2"]],
    ["Dark --muted/--paper", D["--muted"], D["--paper"]],
    ["Dark --muted/--paper-2", D["--muted"], D["--paper-2"]],
    ["Dark --brand/--paper", D["--brand"], D["--paper"]],
    ["Dark btn primary", "#f6f9ff", D["--brand-fill"]],
    ["Dark btn gold", "#1c1405", D["--gold"]],
    ["Dark btn danger", "#fff6f5", "#b8423b"],
    ["Dark badge success", D["--success"], D["--success-bg"], D["--paper"]],
    ["Dark badge warning", D["--warning"], D["--warning-bg"], D["--paper"]],
    ["Dark badge danger", D["--danger"], D["--danger-bg"], D["--paper"]],
    ["Dark badge info", D["--info"], D["--info-bg"], D["--paper"]],
    ["Dark badge gold", D["--gold-ink"], D["--gold-soft"], "#212630"],
    ["Dark rpt avatar tone-0", D["--brand-dark"], D["--brand-soft"], D["--paper"]],
    ["Dark rpt medal base", D["--brand-dark"], D["--accent"]],
    ["Dark rpt medal r3", "#f0be92", "rgba(208, 142, 88, 0.22)", D["--paper"]],
  ]) {
    const ratio = contrast(fg, bg, under);
    assert.ok(ratio >= 4.5, `Độ tương phản ${label} chỉ đạt ${ratio.toFixed(2)}:1 (< 4.5:1)`);
  }

  // Không rò rỉ thương hiệu cũ trên toàn bộ mã nguồn và tài liệu
  const filesToScan = [
    "server.mjs",
    "database/schema.sql",
    "src/domain.mjs",
    "src/repository.mjs",
    "src/library-service.mjs",
    "src/security.mjs",
    "src/seed.mjs",
    "public/index.html",
    "public/theme-init.js",
    "public/app.js",
    "public/style.css",
    "README.md",
    "THIET_KE_OOP.md",
    "KICH_BAN_DEMO.md",
  ];
  for (const rel of filesToScan) {
    if (!existsSync(path.join(ROOT, rel))) continue;
    const text = read(rel);
    for (const pat of [/\bTVU\b/i, /Trung tâm Học liệu/i, /Nguyễn Thiện Thành/i]) {
      assert.equal(pat.test(text), false, `Rò rỉ thương hiệu ${pat} tại ${rel}`);
    }
    if (rel !== "src/seed.mjs") {
      const lines = text.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        if (/Trà Vinh/i.test(lines[i])) {
          assert.ok(
            /B021|Văn hóa Khmer Nam Bộ/i.test(lines[i]),
            `Nhắc tên thương hiệu cũ tại ${rel}:${i + 1}: ${lines[i].trim()}`,
          );
        }
      }
    }
  }

  // Kiểm tra cú pháp Mermaid hợp lệ trên tài liệu (không thẻ HTML, có ngoặc kép cho nhãn chứa dấu ngoặc)
  const allowedStarts =
    /^(flowchart\s+(LR|RL|TD|TB|BT)|graph\s+(LR|RL|TD|TB|BT)|sequenceDiagram|stateDiagram-v2|stateDiagram|classDiagram|erDiagram|xychart-beta)\b/;
  for (const docRel of ["README.md", "THIET_KE_OOP.md", "KICH_BAN_DEMO.md"]) {
    const md = read(docRel);
    const mermaidBlocks = [...md.matchAll(/```mermaid\r?\n([\s\S]*?)```/g)];
    if (docRel === "THIET_KE_OOP.md") {
      assert.equal(mermaidBlocks.length, 7, `THIET_KE_OOP.md cần đúng 7 sơ đồ Mermaid, hiện có ${mermaidBlocks.length}`);
      const joined = mermaidBlocks.map((m) => m[1]).join("\n");
      assert.match(joined, /flowchart\s+LR/);
      assert.match(joined, /stateDiagram-v2/);
      assert.match(joined, /classDiagram/);
      assert.match(joined, /erDiagram/);
      assert.match(joined, /sequenceDiagram/);
    }
    for (let idx = 0; idx < mermaidBlocks.length; idx++) {
      const body = mermaidBlocks[idx][1].trim();
      const firstLine = body.split(/\r?\n/).find((l) => l.trim() && !l.trim().startsWith("%%")) || "";
      assert.match(firstLine.trim(), allowedStarts, `${docRel} Mermaid #${idx + 1} sai loại sơ đồ: ${firstLine}`);
      assert.equal(
        /<\/?(?:br|b|i|strong|em|span|div|small|sub|sup)\b[^>]*>/i.test(body),
        false,
        `${docRel} Mermaid #${idx + 1} chứa thẻ HTML`,
      );
      if (/^(?:flowchart|graph)\b/.test(firstLine.trim())) {
        for (const line of body.split(/\r?\n/)) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith("%%") || trimmed.startsWith("subgraph ") || trimmed === "end") continue;
          // Bỏ qua nhãn đã đặt trong dấu ngoặc kép (vd: id["..."], id[("...")], id(["..."]))
          const stripped = trimmed.replace(/"[^"]*"/g, '""');
          assert.equal(
            /\b[A-Za-z0-9_]+\[(?!")[^"\]]*[()][^\]]*\]/.exec(stripped.replace(/\[\(""\)\]/g, '[""]')),
            null,
            `${docRel} Mermaid #${idx + 1} thiếu ngoặc kép cho nhãn chứa (): ${trimmed}`,
          );
        }
      }
    }
  }
});

test("Kiểm thử giao diện SPA qua Mock DOM cho đủ 4 vai trò, Code 39 SVG, biểu đồ xu hướng SVG và hộp thoại trả mất", async (t) => {
  const appJs = read("public/app.js");
  const { server, closeDatabase } = createLibraryServer(":memory:");
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => {
    server.close();
    closeDatabase();
  });
  const baseUrl = "http://127.0.0.1:" + server.address().port;

  const makeClassList = () => {
    const set = new Set();
    return {
      add: (...c) => c.forEach((x) => set.add(x)),
      remove: (...c) => c.forEach((x) => set.delete(x)),
      toggle: (c, force) => {
        if (force === undefined) return set.has(c) ? (set.delete(c), false) : (set.add(c), true);
        force ? set.add(c) : set.delete(c);
        return !!force;
      },
      contains: (c) => set.has(c),
      toString: () => [...set].join(" "),
    };
  };
  const makeEl = (id = "", tag = "div") => {
    const attrs = new Map();
    const el = {
      id,
      tagName: tag.toUpperCase(),
      innerHTML: "",
      textContent: "",
      value: "",
      hidden: false,
      disabled: false,
      open: false,
      checked: false,
      scrollTop: 0,
      scrollLeft: 0,
      offsetWidth: 100,
      scrollWidth: 400,
      clientWidth: 200,
      dataset: {},
      style: { display: "", setProperty() {}, removeProperty() {} },
      classList: makeClassList(),
      _popoverShown: 0,
      _children: [],
      _focused: 0,
      _clicked: 0,
      _removed: false,
      showModal() {
        this.open = true;
      },
      close() {
        this.open = false;
      },
      showPopover() {
        this._popoverShown++;
      },
      hidePopover() {},
      focus() {
        this._focused++;
      },
      blur() {},
      click() {
        this._clicked++;
      },
      reset() {},
      scrollIntoView() {},
      appendChild(child) {
        this._children.push(child);
        return child;
      },
      remove() {
        this._removed = true;
      },
      getBoundingClientRect() {
        return { left: 0, right: 400, top: 0, bottom: 40, width: 120, height: 40 };
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
      },
      getAttribute(k) {
        return attrs.get(k) ?? null;
      },
      removeAttribute(k) {
        attrs.delete(k);
      },
      hasAttribute(k) {
        return attrs.has(k);
      },
      toggleAttribute(k, force) {
        if (force === undefined) return attrs.has(k) ? (attrs.delete(k), false) : (attrs.set(k, ""), true);
        force ? attrs.set(k, "") : attrs.delete(k);
        return !!force;
      },
      addEventListener() {},
      removeEventListener() {},
      querySelector() {
        return null;
      },
      querySelectorAll() {
        return [];
      },
      closest() {
        return null;
      },
    };
    return el;
  };

  const els = {
    "#app": makeEl("app", "div"),
    "#content": makeEl("content", "main"),
    "#modal": makeEl("modal", "dialog"),
    "#toast": makeEl("toast", "div"),
    "#print-root": makeEl("print-root", "div"),
  };
  els["#content"].getBoundingClientRect = () => ({ left: 256, right: 1280, top: 60, bottom: 900, width: 1024, height: 840 });
  const exportMenuBtn = makeEl("", "button");
  exportMenuBtn.dataset.action = "toggleExportMenu";
  const exportMenuList = makeEl("", "div");
  exportMenuList.hidden = true;
  const exportMenuWrap = makeEl("", "div");
  let exportMenuRectRight = 400;
  exportMenuWrap.getBoundingClientRect = () => ({
    left: exportMenuRectRight - 120,
    right: exportMenuRectRight,
    top: 80,
    bottom: 114,
    width: 120,
    height: 34,
  });
  exportMenuWrap.querySelector = (sel) => {
    if (sel === '[data-action="toggleExportMenu"]') return exportMenuBtn;
    if (sel === ".export-menu-list") return exportMenuList;
    return null;
  };
  const hasExportMenuRendered = () => els["#content"].innerHTML.includes('class="export-menu');
  const csvDownloads = [];
  const docListeners = {};
  const makeStorage = () => {
    const map = new Map();
    return {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k),
      clear: () => map.clear(),
    };
  };
  const documentObj = {
    title: "",
    activeElement: null,
    documentElement: makeEl("", "html"),
    body: makeEl("", "body"),
    querySelector: (sel) => {
      if (els[sel]) return els[sel];
      if (sel === ".export-menu" && hasExportMenuRendered()) return exportMenuWrap;
      if (sel === '[data-action="toggleExportMenu"]' && hasExportMenuRendered()) return exportMenuBtn;
      return null;
    },
    querySelectorAll: () => [],
    getElementById: (id) => els["#" + id] || null,
    createElement: (tag) => {
      const node = makeEl("", tag);
      if (String(tag).toLowerCase() === "a") {
        node.click = () => {
          node._clicked++;
          csvDownloads.push({
            download: node.download,
            href: node.href,
            display: node.style.display,
            appended: documentObj.body._children.includes(node),
            node,
          });
        };
      }
      return node;
    },
    addEventListener(ev, fn) {
      (docListeners[ev] ||= []).push(fn);
    },
    async dispatch(ev, payload = {}) {
      for (const fn of docListeners[ev] || []) await fn(payload);
    },
    execCommand: () => true,
  };
  const localStorage = makeStorage();
  const sessionStorage = makeStorage();
  const windowObj = {
    innerWidth: 1280,
    scrollY: 0,
    scrollTo() {},
    print() {},
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    addEventListener() {},
    location: { reload() {} },
  };

  let cookieHeader = "";
  const mockFetch = async (urlPath, opts = {}) => {
    const full = String(urlPath).startsWith("http") ? urlPath : baseUrl + urlPath;
    const headers = { ...(opts.headers || {}) };
    if (cookieHeader) headers.cookie = cookieHeader;
    const res = await fetch(full, { ...opts, headers });
    const sc = res.headers.get("set-cookie");
    if (sc) {
      const pair = sc.split(";")[0];
      cookieHeader = pair.endsWith("=") ? "" : pair;
    }
    return res;
  };

  const timers = [];
  t.after(() => timers.forEach((id) => clearTimeout(id)));
  const ctx = vm.createContext({
    console,
    setTimeout: (fn, ms) => {
      const id = setTimeout(fn, ms);
      id.unref?.();
      timers.push(id);
      return id;
    },
    clearTimeout: (id) => clearTimeout(id),
    setInterval: () => 0,
    clearInterval: () => {},
    requestAnimationFrame: () => 0,
    cancelAnimationFrame: () => {},
    AbortSignal,
    AbortController,
    fetch: mockFetch,
    URL: Object.assign(URL, { createObjectURL: () => "blob:mock", revokeObjectURL: () => {} }),
    Blob,
    FormData: class {},
    FileReader: class {},
    HTMLElement: class {},
    navigator: { clipboard: { writeText: async () => {} } },
    location: windowObj.location,
    window: windowObj,
    document: documentObj,
    localStorage,
    sessionStorage,
  });

  const harness =
    "\n;globalThis.__QA = { getD: () => D, S, role, navs, canAccessView, goto, render, load, syncStateOnly, syncExportMenu, exportCsv, exportBooksCsv, exportFinesCsv, open, call, filteredCatalogBooks, barcodeSvg, studentLibraryCard, circulationTrendChartHtml, reportRankCardHtml, toast };";
  vm.runInContext(appJs + harness, ctx, { filename: "public/app.js" });
  const QA = ctx.__QA;
  await QA.load();
  const fullHtml = () => els["#app"].innerHTML + "\n" + els["#content"].innerHTML;

  const assertCompactBookCards = (html) => {
    assert.equal(html.includes("hero-facts"), false, "Không được còn .hero-facts trong hero banner");
    assert.equal(html.includes('data-action="setLayout"'), false, "Không được còn nút đổi Lưới/Danh sách");
    assert.equal(html.includes("list-view"), false, "Không được còn lớp .list-view");
    assert.equal(html.includes('data-action="cart"'), false, "Không được còn nút Giỏ mượn");
    assert.equal(html.includes('data-action="toggleCart"'), false, "Không được còn nút toggleCart");
    assert.ok(html.includes("book-card-body"), "Thẻ sách phải có vùng .book-card-body bấm mở chi tiết");
    const cardActions = [...html.matchAll(/<div class="book-card-actions">([\s\S]*?)<\/div>/g)];
    assert.ok(cardActions.length > 0, "Cần hiển thị ít nhất 1 thẻ sách");
    for (const [, inner] of cardActions) {
      assert.equal((inner.match(/<button\b/g) || []).length, 1, "Mỗi thẻ sách chỉ được có đúng 1 nút chính");
      assert.equal(/>Chi tiết<\/button>/.test(inner), false, 'Không được còn nút "Chi tiết" thừa trên thẻ sách');
    }
  };

  // 1. Khách vãng lai (1 mục điều hướng), tủ sách GPU mới, thẻ sách gọn 1 nút, tìm kiếm tiếng Việt & ISBN, trích dẫn APA/IEEE, sách liên quan
  assert.deepEqual([...QA.navs()], ["catalog"]);
  assert.ok(fullHtml().includes("Thư viện Đại học"));
  assert.ok(fullHtml().includes("Sách được đánh giá cao"));
  assert.ok(fullHtml().includes('id="shelf-viewport"') && fullHtml().includes('id="shelf-track"'));
  assert.ok(fullHtml().includes('id="sort-select"'));
  assert.equal(fullHtml().includes('value="avail"'), false);
  assert.equal(fullHtml().includes("Nhiều bản sẵn"), false);
  assertCompactBookCards(fullHtml());
  assert.equal(/\bundefined\b|\bNaN\b|\[object Object\]/.test(fullHtml()), false);

  // Mô phỏng chuyển động GPU translate3d ở 60Hz và 144Hz: tăng tốc mượt, giảm tốc biên, đảo chiều ping-pong, dừng/chạy khi hover và nút prev/next
  for (const fps of [60, 144]) {
    let simTime = 1000;
    let nextRafId = 0;
    const rafQueue = new Map();
    let scrollLeftModified = false;
    const mkShelfEl = (id) => {
      const listeners = {};
      const cls = new Set();
      let sl = 0;
      return {
        id,
        hidden: false,
        open: false,
        isConnected: true,
        clientWidth: 1000,
        scrollWidth: 2200,
        dataset: {},
        style: { transform: "", setProperty() {}, removeProperty() {} },
        classList: {
          add: (...c) => c.forEach((x) => cls.add(x)),
          remove: (...c) => c.forEach((x) => cls.delete(x)),
          toggle: (c, f) => (f ? cls.add(c) : cls.delete(c)),
          contains: (c) => cls.has(c),
        },
        get scrollLeft() { return sl; },
        set scrollLeft(v) {
          if (id === "shelf-viewport") scrollLeftModified = true;
          sl = v;
        },
        scrollTo({ left }) { sl = left; },
        addEventListener(ev, fn) { (listeners[ev] ||= []).push(fn); },
        dispatch(ev, payload = {}) { (listeners[ev] || []).forEach((fn) => fn(payload)); },
        contains: () => false,
        querySelector: () => null,
        querySelectorAll: () => [],
        closest: () => null,
        toggleAttribute() {},
      };
    };
    const simEls = {
      "#new-shelf": mkShelfEl("new-shelf"),
      "#shelf-viewport": mkShelfEl("shelf-viewport"),
      "#shelf-track": mkShelfEl("shelf-track"),
      "#modal": mkShelfEl("modal"),
      "#app": mkShelfEl("app"),
      "#content": mkShelfEl("content"),
      "#toast": mkShelfEl("toast"),
    };
    const simDocListeners = {};
    const simDoc = {
      hidden: false,
      documentElement: mkShelfEl("html"),
      body: mkShelfEl("body"),
      querySelector: (s) => simEls[s] || null,
      querySelectorAll: () => [],
      getElementById: (id) => simEls["#" + id] || null,
      createElement: () => mkShelfEl("tmp"),
      addEventListener(ev, fn) { (simDocListeners[ev] ||= []).push(fn); },
      dispatch(ev, p) { (simDocListeners[ev] || []).forEach((fn) => fn(p)); },
    };
    const simCtx = vm.createContext({
      console,
      performance: { now: () => simTime },
      setTimeout: () => 0,
      clearTimeout: () => {},
      setInterval: () => 0,
      clearInterval: () => {},
      requestAnimationFrame: (fn) => {
        const id = ++nextRafId;
        rafQueue.set(id, fn);
        return id;
      },
      cancelAnimationFrame: (id) => rafQueue.delete(id),
      AbortSignal,
      AbortController,
      fetch: () => new Promise(() => {}),
      URL,
      Blob,
      FormData: class {},
      FileReader: class {},
      HTMLElement: class {},
      navigator: { clipboard: { writeText: async () => {} } },
      location: { reload() {} },
      window: { innerWidth: 1280, scrollY: 0, scrollTo() {}, print() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {}, location: { reload() {} } },
      document: simDoc,
      localStorage: makeStorage(),
      sessionStorage: makeStorage(),
    });
    vm.runInContext(
      appJs + "\n;globalThis.__SIM={initShelfAutoScroll,state:()=>({shelfPos,shelfVel,shelfDir,shelfManualTarget})};",
      simCtx,
      { filename: "public/app.js" },
    );
    const step = () => {
      simTime += 1000 / fps;
      const cbs = [...rafQueue.entries()];
      rafQueue.clear();
      for (const [, fn] of cbs) fn(simTime);
    };
    simCtx.__SIM.initShelfAutoScroll();
    step();
    for (let i = 0; i < Math.round(1.4 * fps); i++) step();
    assert.match(simEls["#shelf-track"].style.transform, /^translate3d\(-\d+\.\d{3}px, 0, 0\)$/);
    assert.equal(scrollLeftModified, false);
    assert.ok(simCtx.__SIM.state().shelfVel > 48 && simCtx.__SIM.state().shelfVel <= 52.5);

    // Dừng mượt khi hover và tăng tốc mượt khi rời chuột
    simEls["#new-shelf"].dispatch("pointerenter");
    for (let i = 0; i < Math.round(0.8 * fps); i++) step();
    assert.equal(simCtx.__SIM.state().shelfVel, 0);
    simEls["#new-shelf"].dispatch("pointerleave");
    for (let i = 0; i < Math.round(1.0 * fps); i++) step();
    assert.ok(simCtx.__SIM.state().shelfVel > 45);

    // Chạy hết 1 vòng ping-pong 0 -> max (1200) -> 0 -> max kèm giảm tốc biên
    let decelAtEdge = false;
    let hitMax1 = false;
    let hitZero = false;
    let hitMax2 = false;
    for (let i = 0; i < Math.round(90 * fps); i++) {
      step();
      const st = simCtx.__SIM.state();
      if (!hitMax1 && st.shelfPos > 1104 && st.shelfPos < 1195 && st.shelfVel > 0 && st.shelfVel < 40) decelAtEdge = true;
      if (!hitMax1 && st.shelfPos >= 1200 && st.shelfDir === -1) hitMax1 = true;
      if (hitMax1 && !hitZero && st.shelfPos <= 0 && st.shelfDir === 1) hitZero = true;
      if (hitZero && st.shelfPos >= 1200 && st.shelfDir === -1) {
        hitMax2 = true;
        break;
      }
    }
    assert.ok(decelAtEdge && hitMax1 && hitZero && hitMax2, `Ping-pong ${fps}Hz không hoàn tất`);

    // Nút shelfPrev / shelfNext trượt mượt 408px và đồng bộ chiều
    const fireBtn = (action) => {
      const btn = { dataset: { action }, closest: (s) => (s === "[data-action]" ? btn : null) };
      simDoc.dispatch("click", { target: btn });
    };
    fireBtn("shelfPrev");
    assert.equal(simCtx.__SIM.state().shelfManualTarget?.to, 792);
    for (let i = 0; i < Math.round(0.55 * fps); i++) step();
    assert.ok(Math.abs(simCtx.__SIM.state().shelfPos - 792) < 0.05);
    fireBtn("shelfNext");
    for (let i = 0; i < Math.round(0.55 * fps); i++) step();
    assert.ok(Math.abs(simCtx.__SIM.state().shelfPos - 1200) < 0.05);
    assert.equal(simCtx.__SIM.state().shelfDir, -1);
  }
  for (const q of ["thuật toán", "cấu trúc dữ liệu", "cơ sở dữ liệu", "hướng đối tượng", "978-0-262-04630-5"]) {
    QA.S.q = q;
    assert.ok(QA.filteredCatalogBooks().length > 0, `Tìm kiếm "${q}" phải trả kết quả`);
  }
  QA.S.q = "";
  QA.open("detail", "B001");
  assert.ok(els["#modal"].innerHTML.includes("Sách liên quan"));
  assert.ok(els["#modal"].innerHTML.includes("APA") && els["#modal"].innerHTML.includes("IEEE"));
  assert.ok(els["#modal"].innerHTML.includes("Đăng nhập để mượn"));
  QA.open("login");
  assert.ok(els["#modal"].innerHTML.includes("Mượn sách 1 chạm &amp; Hàng đợi đặt trước") || els["#modal"].innerHTML.includes("Mượn sách 1 chạm & Hàng đợi đặt trước"));
  els["#modal"].close();

  // Mã vạch Code 39 chuẩn ISO (*PM001* = 7 ký tự × 5 vạch đen = 35 <rect>)
  const svg39 = QA.barcodeSvg("PM001");
  assert.ok(svg39.includes('class="code39-svg"'));
  assert.ok(svg39.includes('aria-label="Mã vạch Code 39: PM001"'));
  assert.equal((svg39.match(/<rect /g) || []).length, 35);

  // Toast popover top-layer
  QA.toast("Thông báo kiểm thử");
  assert.ok(els["#toast"]._popoverShown >= 1);

  const signIn = async (username) => {
    await QA.call("login", { username, password: "Demo@2026" });
    await QA.syncStateOnly();
    QA.S.view = QA.role() === "student" ? "catalog" : "overview";
    QA.render();
  };

  // 2. Sinh viên (3 mục điều hướng), mặc định vào catalog, mượn 1 chạm, Sách của tôi 3 tab, thẻ Code 39
  await signIn("sinhvien");
  assert.equal(QA.role(), "student");
  assert.deepEqual([...QA.navs()], ["catalog", "favorites", "mybooks", "profile"]);
  assert.equal(QA.S.view, "catalog", "Sinh viên đăng nhập phải vào mặc định trang catalog");
  assert.equal(QA.canAccessView("overview"), false);
  assert.equal(els["#app"].innerHTML.includes('data-action="cart"'), false, "Không được còn nút giỏ mượn trên thanh topbar");

  // Thẻ sách 1 chạm cho Sinh viên (requestBook / reserveBook, không nút Chi tiết thừa, không giỏ mượn)
  assertCompactBookCards(fullHtml());
  assert.ok(fullHtml().includes("Đang mượn"));
  assert.ok(fullHtml().includes('data-action="requestBook"'), "Thẻ sách còn bản của Sinh viên phải có nút mượn 1 chạm requestBook");
  assert.equal(fullHtml().includes('value="avail"'), false);
  assert.equal(fullHtml().includes("Nhiều bản sẵn"), false);

  QA.open("detail", "B001");
  assert.ok(els["#modal"].innerHTML.includes("Đang mượn"));
  assert.equal(els["#modal"].innerHTML.includes("toggleCart"), false);

  const stuState = QA.getD();
  const borrowedBookIds = new Set(stuState.loans.filter((l) => !l.returned_at).map((l) => l.book_id));
  const pendingReqIds = new Set(stuState.requests.filter((r) => r.status === "pending").map((r) => r.book_id));
  const activeResIds = new Set(stuState.reservations.filter((r) => ["waiting", "ready"].includes(r.status)).map((r) => r.book_id));
  const availBook = stuState.books.find(
    (b) => b.active && Number(b.free_available ?? b.available ?? 0) > 0 && !borrowedBookIds.has(b.id) && !pendingReqIds.has(b.id) && !activeResIds.has(b.id),
  );
  assert.ok(availBook, "Cần có ít nhất 1 đầu sách sẵn có để kiểm tra nút Mượn sách ngay");
  QA.open("detail", availBook.id);
  assert.ok(els["#modal"].innerHTML.includes('data-action="requestBook"') && els["#modal"].innerHTML.includes("Mượn sách ngay"));

  // Kiểm tra thẻ sách & hộp thoại chi tiết hết bản hiển thị nút 1 chạm reserveBook ("Đặt trước")
  const origAvail = availBook.available;
  const origFree = availBook.free_available;
  try {
    availBook.available = 0;
    availBook.free_available = 0;
    QA.S.q = availBook.id;
    QA.render();
    assertCompactBookCards(fullHtml());
    assert.ok(fullHtml().includes('data-action="reserveBook"'), "Thẻ sách hết bản của Sinh viên phải có nút đặt trước 1 chạm reserveBook");
    QA.open("detail", availBook.id);
    assert.ok(els["#modal"].innerHTML.includes('data-action="reserveBook"') && els["#modal"].innerHTML.includes("Đặt trước"));
  } finally {
    availBook.available = origAvail;
    availBook.free_available = origFree;
    QA.S.q = "";
  }
  els["#modal"].close();

  // Sách của tôi (3 tab: loans, requests, fines) + tương thích ngược goto()
  assert.equal(QA.goto("mybooks"), true);
  assert.equal(QA.S.view, "mybooks");
  assert.equal(QA.S.myBooksTab, "loans");
  assert.equal(QA.S.myLoanScope, "active");
  for (const subTab of ["loans", "requests", "fines"]) {
    assert.ok(
      fullHtml().includes('data-tab="myBooksTab" data-id="' + subTab + '"'),
      `Trang Sách của tôi thiếu tab ${subTab}`,
    );
  }
  assert.equal((fullHtml().match(/<button[^>]*class="mini-stat(?:\s|")/g) || []).length, 4, "Sách của tôi cần có 4 thẻ chỉ số mini");
  assert.ok(fullHtml().includes('data-action="setMyLoanScope" data-id="active"'));
  assert.ok(fullHtml().includes('data-action="setMyLoanScope" data-id="all"'));

  assert.equal(QA.goto("history"), true);
  assert.equal(QA.S.view, "mybooks");
  assert.equal(QA.S.myBooksTab, "loans");
  assert.equal(QA.S.myLoanScope, "all");

  assert.equal(QA.goto("overview"), true);
  assert.equal(QA.S.view, "mybooks");
  assert.equal(QA.S.myBooksTab, "loans");
  assert.equal(QA.S.myLoanScope, "active");

  assert.equal(QA.goto("requests"), true);
  assert.equal(QA.S.view, "mybooks");
  assert.equal(QA.S.myBooksTab, "requests");
  assert.ok(fullHtml().includes("mybooks-stack") && fullHtml().includes("mybooks-section"));
  assert.ok(fullHtml().includes("3 ngày"), "Tab Yêu cầu & Đặt trước cần nhắc quy định tự hủy sau 3 ngày");

  assert.equal(QA.goto("reservations"), true);
  assert.equal(QA.S.view, "mybooks");
  assert.equal(QA.S.myBooksTab, "requests");

  assert.equal(QA.goto("fines"), true);
  assert.equal(QA.S.view, "mybooks");
  assert.equal(QA.S.myBooksTab, "fines");

  // Trang Sách yêu thích liệt kê đúng các đầu sách sinh viên đã lưu
  QA.getD().favorites = [QA.getD().books[0].id];
  assert.equal(QA.goto("favorites"), true);
  assert.equal(QA.S.view, "favorites");
  assert.ok(els["#content"].innerHTML.includes("Sách yêu thích"));
  assert.equal((els["#content"].innerHTML.match(/class="book-card"/g) || []).length, 1);
  assert.ok(els["#content"].innerHTML.includes(QA.getD().books[0].title.slice(0, 12)));
  QA.getD().favorites = [];
  assert.equal(QA.goto("favorites"), true);
  assert.ok(els["#content"].innerHTML.includes("Chưa lưu sách nào"));

  for (const view of ["catalog", "favorites", "mybooks", "profile"]) {
    assert.equal(QA.goto(view), true);
    assert.ok(els["#content"].innerHTML.length > 100);
    assert.equal(/\bundefined\b|\bNaN\b|\[object Object\]/.test(fullHtml()), false);
  }

  // Tìm theo từng trường và lọc năm xuất bản
  assert.equal(QA.goto("catalog"), true);
  assert.ok(els["#content"].innerHTML.includes('id="search-field"'));
  assert.ok(els["#content"].innerHTML.includes('class="facets"'));
  assert.ok(els["#content"].innerHTML.includes('id="browse-cats"'));
  Object.assign(QA.S, { q: "Martin", field: "author" });
  const byAuthor = QA.filteredCatalogBooks();
  assert.ok(byAuthor.length > 0 && byAuthor.every((b) => b.author.includes("Martin")));
  QA.S.field = "title";
  assert.equal(QA.filteredCatalogBooks().some((b) => !b.title.includes("Martin")), false);
  Object.assign(QA.S, { q: "", field: "all", yearFrom: "2020", yearTo: "2021" });
  const byYear = QA.filteredCatalogBooks();
  assert.ok(byYear.length > 0 && byYear.every((b) => b.year >= 2020 && b.year <= 2021));
  Object.assign(QA.S, { yearFrom: "", yearTo: "" });

  // Trang Hướng dẫn mở được với mọi vai trò, có 4 bước, bảng hạn mức và nội quy
  assert.equal(QA.goto("guide"), true);
  assert.ok(els["#app"].innerHTML.includes('data-nav="guide"'));
  assert.equal((els["#content"].innerHTML.match(/class="step-no"/g) || []).length, 4);
  assert.ok(els["#content"].innerHTML.includes("Giảng viên") && els["#content"].innerHTML.includes("policy-content"));

  QA.open("policy");
  assert.ok(els["#modal"].innerHTML.includes("10 ngày"));
  assert.ok(els["#modal"].innerHTML.includes("6 tháng"));
  assert.ok(els["#modal"].innerHTML.includes("50.000 đ"));
  assert.ok(els["#modal"].innerHTML.includes("1 chạm"));

  QA.open("password");
  assert.equal((els["#modal"].innerHTML.match(/data-action="togglePassword"/g) || []).length, 3);

  const cardHtml = QA.studentLibraryCard(QA.getD().students[0]);
  assert.ok(cardHtml.includes("lib-card"));
  assert.ok(cardHtml.includes("code39-svg"));
  const lockedCardHtml = QA.studentLibraryCard({
    ...QA.getD().students[0],
    status: "blocked",
    locked_until: "2027-06-05",
  });
  assert.ok(lockedCardHtml.includes("Khóa đến 05/06/2027"));
  QA.goto("profile");
  assert.ok(fullHtml().includes("lib-card") && fullHtml().includes("code39-svg"));
  els["#modal"].close();

  const assertRedesignedReports = (html) => {
    // Menu Xuất CSV dùng <div class="export-menu"> điều khiển bằng state (không còn <details>)
    assert.equal(/<details\b/i.test(html), false, "Trang thống kê không được còn thẻ <details>");
    assert.ok(html.includes('<div class="export-menu'), 'Thiếu khung menu <div class="export-menu">');
    assert.ok(
      html.includes('data-action="toggleExportMenu"') && html.includes('aria-haspopup="menu"'),
      'Thiếu nút mở menu data-action="toggleExportMenu" có aria-haspopup="menu"',
    );
    assert.ok(
      html.includes('class="export-menu-list"') && html.includes('role="menu"'),
      'Thiếu danh sách .export-menu-list có role="menu"',
    );
    assert.ok(
      html.includes('data-action="export"') &&
        html.includes('data-action="exportBooks"') &&
        html.includes('data-action="exportFines"'),
      "Menu Xuất CSV thiếu đủ 3 tùy chọn xuất",
    );
    // Tầng 1: KPIs
    assert.ok(html.includes("rpt-kpis") && html.includes("rpt-kpi"));
    // Tầng 2: 2 biểu đồ SVG (Xu hướng & Donut kho bản sách)
    assert.ok(html.includes("rpt-charts-grid"), "Thiếu tầng 2 biểu đồ .rpt-charts-grid");
    assert.ok(html.includes("trend-svg"), "Thiếu biểu đồ xu hướng SVG");
    assert.ok(html.includes("rpt-bar-borrow") && html.includes("rpt-bar-return"), "Thiếu cột kép Mượn/Trả");
    assert.ok(html.includes("rpt-summary-pill"), "Thiếu pill tổng hợp Mượn/Trả");
    assert.ok(html.includes("rpt-donut-svg") && html.includes("rpt-donut-arc"), "Thiếu biểu đồ SVG Donut");
    assert.ok(html.includes("rpt-donut-center") && html.includes("rpt-donut-legend"), "Thiếu tâm/chú giải biểu đồ Donut");
    assert.ok(html.includes("Tình trạng kho bản sách"));
    // Tầng 3: .rpt-bottom-grid gồm #rank-card-wrap (3 tab setReportRankTab) + .rpt-right-col (thu phạt gọn + quá hạn)
    assert.ok(html.includes("rpt-bottom-grid"), "Thiếu tầng 3 .rpt-bottom-grid");
    assert.ok(html.includes('id="rank-card-wrap"'), "Thiếu khung #rank-card-wrap");
    for (const rTab of ["books", "readers", "categories"]) {
      assert.ok(
        html.includes('data-action="setReportRankTab" data-id="' + rTab + '"'),
        `Thiếu nút chuyển tab xếp hạng setReportRankTab:${rTab}`,
      );
    }
    assert.ok(
      html.includes("rpt-fine-compact") && html.includes("rpt-fine-stack") && html.includes("rpt-fine-tiles-3"),
      "Thiếu khối tổng hợp thu phạt gọn .rpt-fine-compact",
    );
    assert.ok(html.includes("rpt-overdue-panel"), "Thiếu khung sách quá hạn");
    assert.equal(/\bundefined\b|\bNaN\b|\[object Object\]/.test(html), false);

    // Kiểm tra đủ 3 tab nội dung trong #rank-card-wrap
    const prevRank = QA.S.reportRankTab;
    QA.S.reportRankTab = "books";
    const booksRank = QA.reportRankCardHtml();
    assert.ok(booksRank.includes("rpt-rank-list") && booksRank.includes("mini-cover"), "Tab Top sách thiếu ảnh bìa .mini-cover");
    QA.S.reportRankTab = "readers";
    const readersRank = QA.reportRankCardHtml();
    assert.ok(readersRank.includes("rpt-reader-avatar"), "Tab Top bạn đọc thiếu avatar chữ cái .rpt-reader-avatar");
    QA.S.reportRankTab = "categories";
    const catsRank = QA.reportRankCardHtml();
    assert.ok(catsRank.includes("rpt-cat-list") && catsRank.includes("rpt-cat-row"), "Tab Chuyên ngành thiếu biểu đồ tỷ trọng .rpt-cat-list");
    QA.S.reportRankTab = prevRank;
  };

  const makeActionTarget = (action, inExportMenu = true) => {
    const target = {
      dataset: { action, id: "" },
      closest: (sel) => {
        if (sel === "[data-action]") return target;
        if (sel === ".export-menu") return inExportMenu ? exportMenuWrap : null;
        return null;
      },
    };
    return target;
  };

  const verifyExportMenuBehavior = async (roleLabel) => {
    assert.equal(QA.S.view, "reports", `${roleLabel}: phải đang ở trang reports`);
    assert.equal(QA.S.exportMenuOpen, false, `${roleLabel}: menu Xuất CSV mặc định phải đóng`);

    // 1. Bấm toggleExportMenu mở menu và kiểm tra syncExportMenu + căn lề align-left
    exportMenuRectRight = 400; // 400 - 256 = 144 < 224 => bật align-left
    await documentObj.dispatch("click", { target: makeActionTarget("toggleExportMenu", true) });
    assert.equal(QA.S.exportMenuOpen, true, `${roleLabel}: click toggleExportMenu phải mở S.exportMenuOpen`);
    assert.equal(exportMenuWrap.classList.contains("open"), true, `${roleLabel}: .export-menu phải có class .open`);
    assert.equal(exportMenuBtn.getAttribute("aria-expanded"), "true", `${roleLabel}: aria-expanded phải là "true"`);
    assert.equal(exportMenuList.hidden, false, `${roleLabel}: .export-menu-list phải hiển thị khi mở`);
    assert.equal(exportMenuList.classList.contains("align-left"), true, `${roleLabel}: phải bật .align-left khi hẹp trái`);

    exportMenuRectRight = 900; // 900 - 256 = 644 >= 224 => tắt align-left
    QA.syncExportMenu();
    assert.equal(exportMenuList.classList.contains("align-left"), false, `${roleLabel}: phải tắt .align-left khi đủ rộng`);

    // 2. Bấm toggleExportMenu lần nữa để đóng
    await documentObj.dispatch("click", { target: makeActionTarget("toggleExportMenu", true) });
    assert.equal(QA.S.exportMenuOpen, false, `${roleLabel}: click toggleExportMenu lần 2 phải đóng menu`);
    assert.equal(exportMenuWrap.classList.contains("open"), false);
    assert.equal(exportMenuBtn.getAttribute("aria-expanded"), "false");
    assert.equal(exportMenuList.hidden, true);

    // 3. Mở menu rồi click ra ngoài để đóng
    await documentObj.dispatch("click", { target: makeActionTarget("toggleExportMenu", true) });
    assert.equal(QA.S.exportMenuOpen, true);
    await documentObj.dispatch("click", { target: { dataset: {}, closest: () => null } });
    assert.equal(QA.S.exportMenuOpen, false, `${roleLabel}: click ngoài phải đóng menu Xuất CSV`);
    assert.equal(exportMenuList.hidden, true);

    // 4. Mở menu rồi nhấn Escape để đóng và trả focus về nút mở menu
    await documentObj.dispatch("click", { target: makeActionTarget("toggleExportMenu", true) });
    assert.equal(QA.S.exportMenuOpen, true);
    const focusBeforeEsc = exportMenuBtn._focused;
    await documentObj.dispatch("keydown", { key: "Escape", target: exportMenuBtn, preventDefault() {} });
    assert.equal(QA.S.exportMenuOpen, false, `${roleLabel}: nhấn Escape phải đóng menu Xuất CSV`);
    assert.equal(exportMenuBtn._focused, focusBeforeEsc + 1, `${roleLabel}: Escape phải focus lại nút toggleExportMenu`);

    // 5. Click đủ 3 mục xuất CSV (export, exportBooks, exportFines) => tải file + đóng menu
    for (const [action, prefix] of [
      ["export", "thu-vien-giao-dich-"],
      ["exportBooks", "thu-vien-danh-muc-sach-"],
      ["exportFines", "thu-vien-phi-phat-"],
    ]) {
      await documentObj.dispatch("click", { target: makeActionTarget("toggleExportMenu", true) });
      assert.equal(QA.S.exportMenuOpen, true);
      const beforeCount = csvDownloads.length;
      await documentObj.dispatch("click", { target: makeActionTarget(action, true) });
      assert.equal(csvDownloads.length, beforeCount + 1, `${roleLabel}: click ${action} phải tạo lượt tải CSV`);
      const dl = csvDownloads.at(-1);
      assert.ok(
        dl.download.startsWith(prefix) && dl.download.endsWith(".csv"),
        `${roleLabel}: tên tệp CSV sai (${dl.download})`,
      );
      assert.equal(dl.display, "none", `${roleLabel}: thẻ <a> tải CSV phải đặt display:none`);
      assert.equal(dl.appended, true, `${roleLabel}: thẻ <a> tải CSV phải gắn vào document.body trước khi click`);
      assert.equal(dl.node._removed, true, `${roleLabel}: thẻ <a> tải CSV phải được remove() sau khi click`);
      assert.equal(QA.S.exportMenuOpen, false, `${roleLabel}: sau khi xuất ${action} menu phải tự đóng`);
      assert.equal(exportMenuList.hidden, true);
    }

    // 6. Gọi trực tiếp exportCsv / exportBooksCsv / exportFinesCsv không lỗi
    const directBefore = csvDownloads.length;
    QA.exportCsv();
    QA.exportBooksCsv();
    QA.exportFinesCsv();
    assert.equal(csvDownloads.length, directBefore + 3, `${roleLabel}: gọi trực tiếp 3 hàm export*Csv() phải tải đủ 3 tệp`);

    // 7. Mở menu rồi chuyển trang bằng goto() => S.exportMenuOpen phải reset về false
    await documentObj.dispatch("click", { target: makeActionTarget("toggleExportMenu", true) });
    assert.equal(QA.S.exportMenuOpen, true);
    assert.equal(QA.goto("overview"), true);
    assert.equal(QA.S.exportMenuOpen, false, `${roleLabel}: chuyển trang goto() phải đóng menu Xuất CSV`);
    assert.equal(QA.goto("reports"), true);
    assert.equal(QA.S.exportMenuOpen, false);
  };

  // 3. Thủ thư (5 mục điều hướng, KHÔNG có catalog), Quầy 2 tab + student-picker, Thêm bản sách gộp, Thống kê 3 tầng
  await signIn("thuthu");
  assert.equal(QA.role(), "librarian");
  assert.deepEqual([...QA.navs()], ["overview", "circulation", "books", "students", "reports"]);
  assert.equal(QA.navs().includes("catalog"), false, "Thủ thư không được có mục catalog trong điều hướng");
  assert.equal(QA.canAccessView("catalog"), false);
  assert.equal(QA.goto("catalog"), false, 'goto("catalog") phải trả về false với Thủ thư');
  assert.ok(els["#app"].innerHTML.includes('data-nav="overview"'), "Nút thương hiệu của Thủ thư phải trỏ về overview");
  for (const view of ["overview", "circulation", "requests", "reservations", "overdue", "books", "copies", "students", "fines", "reports"]) {
    assert.equal(QA.goto(view), true);
    assert.ok(els["#content"].innerHTML.length > 100);
    assert.equal(/\bundefined\b|\bNaN\b|\[object Object\]/.test(fullHtml()), false);
  }

  // Quầy Mượn & Trả: 2 tab (counter, requests) + #student-picker + #student-suggestions (tìm tiếng Việt không dấu), bỏ .borrow-guide
  assert.equal(QA.goto("circulation"), true);
  assert.equal(QA.S.circTab, "counter");
  assert.ok(fullHtml().includes('data-tab="circTab" data-id="counter"'));
  assert.ok(fullHtml().includes('data-tab="circTab" data-id="requests"'));
  assert.ok(fullHtml().includes('id="quick-return-input"'));
  assert.ok(fullHtml().includes('id="student-picker"'), "Quầy mượn phải dùng #student-picker gộp tìm & chọn SV");
  assert.ok(fullHtml().includes('id="student-suggestions"'), 'Quầy mượn phải có danh sách gợi ý #student-suggestions hỗ trợ tiếng Việt không dấu');
  assert.ok(fullHtml().includes('id="student-picker-clear"'));
  assert.ok(fullHtml().includes('type="hidden" name="studentId"'));
  assert.ok(fullHtml().includes("borrow-form-grid"));
  assert.equal(fullHtml().includes("borrow-guide"), false, "Không được còn hộp .borrow-guide thừa");
  assert.equal(fullHtml().includes('id="student-filter"'), false, "Không được còn ô #student-filter cũ");

  // Gợi ý mã tự động & loại bạn đọc đa hình + Nhập CSV + Sơ đồ kệ SVG + Nhắc trả sách
  QA.open("book", "");
  assert.match(els["#modal"].innerHTML, /name="id"[^>]*value="B\d{3,}"/, "Thêm sách mới phải gợi ý sẵn mã đầu sách kế tiếp");
  QA.open("student", "");
  assert.match(els["#modal"].innerHTML, /name="id"[^>]*value="SV\d+"/, "Thêm sinh viên mới phải gợi ý sẵn MSSV kế tiếp");
  assert.ok(els["#modal"].innerHTML.includes('name="patronType"') && els["#modal"].innerHTML.includes('value="lecturer"'), "Form bạn đọc phải có chọn loại Sinh viên / Giảng viên");
  QA.open("importBooks");
  assert.ok(els["#modal"].innerHTML.includes('id="csv-import-file"') && els["#modal"].innerHTML.includes('data-action="downloadBookCsvTemplate"'), "Modal nhập CSV phải có chọn tệp và nút tải file mẫu");
  QA.open("detail", "B001");
  assert.ok(els["#modal"].innerHTML.includes("detail-floor-map") && els["#modal"].innerHTML.includes("shelf-map-zone active"), "Chi tiết sách phải có sơ đồ vị trí kệ SVG tô sáng đúng khu");
  QA.goto("books");
  assert.ok(fullHtml().includes('data-action="importBooks"'), "Kho sách phải có nút Nhập CSV");
  QA.goto("circulation");
  assert.ok(fullHtml().includes('data-action="remindOverdue"'), "Quầy Mượn & Trả phải có nút Nhắc trả sách khi có lượt quá hạn/sắp hạn");

  assert.equal(QA.goto("requests"), true);
  assert.equal(QA.S.view, "circulation");
  assert.equal(QA.S.circTab, "requests");
  assert.equal(QA.S.requestTab, "requests");
  assert.equal(QA.goto("reservations"), true);
  assert.equal(QA.S.view, "circulation");
  assert.equal(QA.S.circTab, "requests");
  assert.equal(QA.S.requestTab, "reservations");
  assert.equal(QA.goto("overdue"), true);
  assert.equal(QA.S.view, "circulation");
  assert.equal(QA.S.circTab, "counter");
  assert.equal(QA.S.loanFilter, "overdue");

  // Kho sách tab Bản sách: 1 nút gộp "Thêm bản sách" (data-action="addCopies")
  assert.equal(QA.goto("copies"), true);
  assert.equal(QA.S.view, "books");
  assert.equal(QA.S.booksTab, "copies");
  const copiesHeaderMatch = fullHtml().match(/<div class="page-intro-actions">([\s\S]*?)<\/div>/);
  assert.ok(copiesHeaderMatch, "Tab Bản sách cần có khối .page-intro-actions");
  assert.equal((copiesHeaderMatch[1].match(/<button\b/g) || []).length, 1, "Tab Bản sách chỉ có đúng 1 nút gộp Thêm bản sách");
  assert.ok(copiesHeaderMatch[1].includes('data-action="addCopies"') && copiesHeaderMatch[1].includes("Thêm bản sách"));
  QA.open("addCopies", "B001");
  assert.ok(els["#modal"].innerHTML.includes('name="bookId"'));
  assert.ok(els["#modal"].innerHTML.includes('name="count"'));
  assert.ok(els["#modal"].innerHTML.includes('name="shelf"'));
  assert.ok(els["#modal"].innerHTML.includes('name="status"'));
  assert.ok(els["#modal"].innerHTML.includes('id="add-copies-status-hint"'));

  QA.open("return", "CT001");
  assert.ok(els["#modal"].innerHTML.includes('value="lost"'));
  assert.ok(els["#modal"].innerHTML.includes('id="damage-extra"'));

  QA.open("printLoan", "PM001");
  assert.ok(els["#modal"].innerHTML.includes("slip-preview"));
  assert.ok(els["#modal"].innerHTML.includes("code39-svg"));

  QA.open("studentDetail", "SV001");
  assert.ok(els["#modal"].innerHTML.includes('data-action="printCard"'));

  QA.goto("reports");
  assertRedesignedReports(fullHtml());
  await verifyExportMenuBehavior("Thủ thư");
  QA.S.reportDays = 30;
  assert.ok(QA.circulationTrendChartHtml().includes("30 ngày gần nhất"));
  els["#modal"].close();

  // 4. Quản trị viên (5 mục điều hướng), quyền catalog = true, Quy định 3 nhóm / 9 input, Thống kê 3 tầng, sao lưu 1 chạm
  await signIn("admin");
  assert.equal(QA.role(), "admin");
  assert.deepEqual([...QA.navs()], ["overview", "books", "accounts", "rules", "reports"]);
  assert.equal(QA.canAccessView("catalog"), true, 'Quản trị viên vẫn phải có quyền canAccessView("catalog") === true');
  for (const view of ["overview", "catalog", "books", "copies", "accounts", "rules", "site", "reports", "logs"]) {
    assert.equal(QA.goto(view), true);
    assert.ok(els["#content"].innerHTML.length > 100);
    assert.equal(/\bundefined\b|\bNaN\b|\[object Object\]/.test(fullHtml()), false);
  }
  QA.goto("catalog");
  assert.ok(fullHtml().includes('id="catalog-suggestions"'), "Trang Tra cứu phải có hộp gợi ý tìm kiếm tức thì #catalog-suggestions");
  assert.ok(fullHtml().includes("admin-catalog-return") && fullHtml().includes("Quay lại Quản trị"));
  assert.ok(fullHtml().includes("Sửa sách"));
  assert.equal(fullHtml().includes('value="avail"'), false);
  assertCompactBookCards(fullHtml());

  QA.goto("overview");
  assert.ok(fullHtml().includes(" cuốn"));
  assert.ok(fullHtml().includes('data-nav="logs"'));

  // Xác nhận khóa tài khoản cần hộp thoại confirmLockAccount
  QA.open("confirmLockAccount", QA.getD().accounts.find((a) => a.role === "librarian")?.id || "");
  assert.ok(els["#modal"].innerHTML.includes('data-action="confirmLockAccountNow"'), "Khóa tài khoản phải yêu cầu xác nhận");
  els["#modal"].close();

  QA.goto("rules");
  assert.ok(fullHtml().includes('data-action="downloadBackup"'));
  assert.ok(fullHtml().includes("rules-groups"), "Tab Quy định phải dùng bố cục nhóm .rules-groups");
  assert.equal((fullHtml().match(/class="panel rules-group"/g) || []).length, 3, "Tab Quy định phải có đúng 3 nhóm .rules-group");
  assert.equal((fullHtml().match(/class="rule-row"/g) || []).length, 9, "Tab Quy định phải có đúng 9 dòng .rule-row");
  assert.ok(fullHtml().includes("Lưu thay đổi quy định"));
  for (const field of [
    "maxBooks",
    "loanDays",
    "maxRenewals",
    "finePerDay",
    "overdueLockDays",
    "lockMonths",
    "maxUnpaidFine",
    "requestHoldDays",
    "reservationHoldDays",
  ]) {
    assert.ok(fullHtml().includes('name="' + field + '"'), `Thiếu trường cấu hình ${field} trong tab Quy định`);
  }

  QA.goto("site");
  assert.ok(fullHtml().includes('id="site-editor-form"'), "Tab Chỉnh sửa trang web phải có biểu mẫu #site-editor-form");
  assert.ok(
    fullHtml().includes('data-nav="catalog"') && fullHtml().includes("Xem trang chủ"),
    "Tab Chỉnh sửa trang web phải có nút Xem trang chủ",
  );
  assert.equal(fullHtml().includes("toggleEditMode"), false, "Không được còn nút Sửa trực tiếp trên giao diện Quản trị");

  QA.goto("reports");
  assertRedesignedReports(fullHtml());
  assert.ok(fullHtml().includes('data-action="downloadBackup"'));
  await verifyExportMenuBehavior("Quản trị viên");

  QA.goto("logs");
  assert.ok(fullHtml().includes('data-action="exportAudits"'));

  QA.open("deleteBook", "B001");
  assert.ok(els["#modal"].innerHTML.includes("B001"));
  els["#modal"].close();
});
