import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, readdirSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { wrap, coverSvg } from "../tools/generate-covers.mjs";
import { sampleBooks } from "../src/seed.mjs";
import { createLibraryServer } from "../server.mjs";

test("Ngắt dòng tên sách theo độ dài và cắt bằng dấu … khi quá số dòng", () => {
  assert.deepEqual(wrap("Clean Code", 16, 5), ["Clean Code"]);
  const lines = wrap("một hai ba bốn năm sáu bảy tám chín mười", 8, 2);
  assert.equal(lines.length, 2);
  assert.ok(lines.every((l) => l.length <= 9));
  assert.ok(lines[1].endsWith("…"));
});

test("Ảnh bìa SVG hợp lệ và thoát ký tự đặc biệt", () => {
  const pharma = sampleBooks.find((b) => b[1].includes("&"));
  const svg = coverSvg(pharma);
  assert.match(svg, /^<svg [^>]*viewBox="0 0 300 420"/);
  assert.ok(svg.includes("Basic &amp; Clinical"));
  assert.ok(!/&(?!amp;|lt;|gt;|quot;)/.test(svg));
});

// 1×1 PNG hợp lệ.
const PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

test("Ảnh thật được ưu tiên; thủ thư tải ảnh bìa lên an toàn", async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "covers-"));
  const real = new URL("../public/covers/", import.meta.url);
  copyFileSync(new URL("B001.jpg", real), path.join(dir, "B001.jpg"));
  copyFileSync(new URL("B009.svg", real), path.join(dir, "B009.svg"));
  const { server, closeDatabase } = createLibraryServer(":memory:", dir);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => (server.close(), closeDatabase(), rmSync(dir, { recursive: true, force: true })));
  const base = "http://127.0.0.1:" + server.address().port;
  const login = async (username) =>
    (
      await fetch(base + "/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", username, password: "Demo@2026" }),
      })
    ).headers
      .get("set-cookie")
      .split(";")[0];
  const post = async (cookie, body) => {
    const r = await fetch(base + "/api/library", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify(body),
    });
    return [r.status, await r.json()];
  };
  const books = async (cookie = "") =>
    (await (await fetch(base + "/api/library", { headers: { cookie } })).json()).books;

  let list = await books();
  assert.equal(list.find((b) => b.id === "B001").cover, "/covers/B001.jpg");
  assert.equal(list.find((b) => b.id === "B009").cover, "/covers/B009.svg");
  assert.equal(list.find((b) => b.id === "B002").cover, null);
  const img = await fetch(base + "/covers/B001.jpg");
  assert.equal(img.headers.get("content-type"), "image/jpeg");
  for (const bad of ["/covers/B999.jpg", "/covers/..%2Fapp.js", "/covers/../server.mjs"])
    assert.equal((await fetch(base + bad)).status, 404);

  const book = { action: "saveBook", id: "UP01", title: "Sách thử", author: "A", category: "C", publisher: "P", year: 2024, active: true };
  const student = await login("sinhvien"),
    staff = await login("thuthu");
  assert.equal((await post(student, { ...book, coverData: PNG }))[0], 403);
  assert.deepEqual(readdirSync(dir).sort(), ["B001.jpg", "B009.svg"]);
  const fake = "data:image/png;base64," + Buffer.from("not an image").toString("base64");
  assert.equal((await post(staff, { ...book, coverData: fake }))[0], 400);
  assert.equal((await post(staff, { ...book, id: "../x", coverData: PNG }))[0], 400);
  assert.equal((await post(staff, { ...book, isbn: "12-34" }))[0], 400);

  const [ok] = await post(staff, { ...book, isbn: "978-0-13-235088-4", coverData: PNG });
  assert.equal(ok, 200);
  list = await books(staff);
  const saved = list.find((b) => b.id === "UP01");
  assert.equal(saved.isbn, "9780132350884");
  assert.match(saved.cover, /^\/covers\/UP01\.png\?v=\d+$/);
  const up = await fetch(base + saved.cover);
  assert.equal(up.status, 200);
  assert.equal(up.headers.get("content-type"), "image/png");
});

// 1×1 JPEG tối thiểu hợp lệ (header FF D8 FF ... FF D9).
const JPG =
  "data:image/jpeg;base64," +
  Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9]).toString("base64");

test("Thay ảnh bìa xóa tệp cũ, xóa sách dọn sạch ảnh bìa và trả 404 khi tệp bìa bị mất trên đĩa", async (t) => {
  const dir = mkdtempSync(path.join(tmpdir(), "covers-reg-"));
  const { server, closeDatabase } = createLibraryServer(":memory:", dir);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => (server.close(), closeDatabase(), rmSync(dir, { recursive: true, force: true })));
  const base = "http://127.0.0.1:" + server.address().port;
  const login = async (username) =>
    (
      await fetch(base + "/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", username, password: "Demo@2026" }),
      })
    ).headers
      .get("set-cookie")
      .split(";")[0];
  const post = async (cookie, body) => {
    const r = await fetch(base + "/api/library", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify(body),
    });
    return [r.status, await r.json()];
  };
  const books = async (cookie) =>
    (await (await fetch(base + "/api/library", { headers: { cookie } })).json()).books;

  const admin = await login("admin");
  const baseBook = {
    action: "saveBook",
    id: "COV01",
    title: "Sách bìa kiểm thử",
    author: "Tác giả",
    category: "Công nghệ thông tin",
    publisher: "NXB",
    year: 2026,
    active: true,
  };
  assert.equal((await post(admin, { ...baseBook, coverData: PNG }))[0], 200);
  assert.deepEqual(readdirSync(dir), ["COV01.png"]);
  const v1 = (await books(admin)).find((b) => b.id === "COV01").cover;

  // Thay ảnh PNG bằng ảnh JPG -> xóa tệp PNG cũ và cập nhật đường dẫn mới
  assert.equal((await post(admin, { ...baseBook, edit: true, coverData: JPG }))[0], 200);
  assert.deepEqual(readdirSync(dir), ["COV01.jpg"]);
  const v2 = (await books(admin)).find((b) => b.id === "COV01").cover;
  assert.match(v2, /^\/covers\/COV01\.jpg\?v=\d+$/);
  assert.notEqual(v1, v2);

  // Xóa tệp trên đĩa thủ công -> máy chủ trả 404 gọn gàng thay vì 500
  rmSync(path.join(dir, "COV01.jpg"), { force: true });
  assert.equal((await fetch(base + "/covers/COV01.jpg")).status, 404);

  // Tải lại ảnh và xóa đầu sách -> tự động xóa sạch ảnh bìa trên đĩa
  assert.equal((await post(admin, { ...baseBook, edit: true, coverData: PNG }))[0], 200);
  assert.deepEqual(readdirSync(dir), ["COV01.png"]);
  assert.equal((await post(admin, { action: "deleteBook", bookId: "COV01" }))[0], 200);
  assert.deepEqual(readdirSync(dir), []);
});
