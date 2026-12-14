// Tạo ảnh bìa minh họa (SVG) cho sách mẫu: node tools/generate-covers.mjs
// Chỉ vẽ cho sách chưa có ảnh bìa thật (jpg/png/webp) trong public/covers.
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { sampleBooks } from "../src/seed.mjs";

const out = new URL("../public/covers/", import.meta.url);
const GOLD = "#ffcb70";
// Họa tiết theo ngành, vẽ trên lưới 24×24.
const motifs = {
  "Công nghệ thông tin": "M8 6 2 12l6 6M16 6l6 6-6 6M14 4l-4 16",
  "Khoa học cơ bản": "M18 4H6l7 8-7 8h12",
  "Kinh tế – Quản trị": "M3 3v18h18M7 16l4-5 4 3 5-7M16 7h4v4",
  "Y – Dược": "M2 12h5l2-5 4 10 2-5h7",
  "Nông nghiệp – Thủy sản": "M3 11c4-6 12-6 16 0-4 6-12 6-16 0zM19 11l3-3v6zM2 20c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0",
  "Lý luận chính trị": "M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z",
  "Ngoại ngữ": "M4 4h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H9l-4 3v-3H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM19 8h1a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-1v3l-3-3h-4",
  "Kỹ năng": "M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z",
  "Văn hóa Khmer Nam Bộ": "M12 1v3M8 8l4-4 4 4M5 12l7-5 7 5M2 16l10-6 10 6M5 16v6h14v-6M10 22v-3h4v3",
};
const BOOK = "M12 6C8 3 5 3 2 4v15c3-1 6-1 10 2 4-3 7-3 10-2V4c-3-1-6-1-10 2zm0 0v15";

const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export function wrap(text, max, limit) {
  const lines = [];
  for (const word of text.split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && (last + " " + word).length <= max) lines[lines.length - 1] = last + " " + word;
    else lines.push(word);
  }
  if (lines.length > limit) {
    lines.length = limit;
    lines[limit - 1] = lines[limit - 1].replace(/\s*\S*$/, "") + "…";
  }
  return lines;
}

export function coverSvg([, title, author, category, publisher, year, , color]) {
  let size = 26, lines = wrap(title, 16, 5);
  if (lines.at(-1).endsWith("…")) (size = 21), (lines = wrap(title, 20, 6));
  const lh = Math.round(size * 1.2),
    authorY = 112 + lines.length * lh + 14,
    authors = wrap(author, 30, 2);
  const text = (x, y, s, attrs, value) =>
    `<text x="${x}" y="${y}" font-size="${s}" ${attrs}>${esc(value)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 420" width="300" height="420" font-family="'Segoe UI', 'Be Vietnam Pro', Arial, sans-serif">
<defs><linearGradient id="shade" x1="0" y1="0" x2=".45" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".14"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient></defs>
<rect width="300" height="420" fill="${color}"/><rect width="300" height="420" fill="url(#shade)"/>
<g transform="translate(132 196) scale(6.4)" fill="none" stroke="#fff" stroke-opacity=".17" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"><path d="${motifs[category] || BOOK}"/></g>
<circle cx="268" cy="388" r="70" fill="none" stroke="#fff" stroke-opacity=".12"/><circle cx="268" cy="388" r="46" fill="none" stroke="#fff" stroke-opacity=".12"/>
<rect width="16" height="420" fill="#000" opacity=".24"/><rect x="16" width="2" height="420" fill="#fff" opacity=".2"/>
${text(38, 56, 12, `font-weight="700" letter-spacing="1.6" fill="${GOLD}"`, category.toUpperCase())}
<rect x="38" y="68" width="46" height="3" rx="1.5" fill="${GOLD}"/>
${lines.map((l, i) => text(38, 112 + i * lh, size, 'font-weight="700" fill="#fff"', l)).join("\n")}
${authors.map((l, i) => text(38, authorY + i * 18, 13, 'fill="#fff" fill-opacity=".85"', l)).join("\n")}
<rect y="370" width="300" height="50" fill="#000" opacity=".2"/>
${text(38, 400, 12, 'fill="#fff" fill-opacity=".9" letter-spacing=".3"', publisher + " · " + year)}
</svg>
`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  mkdirSync(out, { recursive: true });
  const todo = sampleBooks.filter((b) => !["jpg", "png", "webp"].some((e) => existsSync(new URL(b[0] + "." + e, out))));
  for (const b of todo) writeFileSync(new URL(b[0] + ".svg", out), coverSvg(b));
  console.log("Đã tạo " + todo.length + " bìa minh họa cho sách chưa có ảnh thật.");
}
