import test from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { createLibraryServer } from "../server.mjs";

test("API dùng cookie phiên, phân quyền và đọc đúng tiếng Việt qua các gói dữ liệu", async (t) => {
  const { server, closeDatabase } = createLibraryServer(":memory:");
  t.after(closeDatabase);
  function send(action, fields = {}, headers = {}, split = false) {
    const body = action
      ? Buffer.from(JSON.stringify({ action, ...fields }))
      : null;
    // Send one byte at a time so multibyte characters cross chunk boundaries.
    const chunks = !body
      ? []
      : split
        ? Array.from(body, (byte) => Buffer.from([byte]))
        : [body];
    const req = Object.assign(Readable.from(chunks), {
      url: "/api/library",
      method: action ? "POST" : "GET",
      socket: { remoteAddress: "127.0.0.1" },
      headers: {
        host: "127.0.0.1:3000",
        "content-type": "application/json",
        ...headers,
      },
    });
    return new Promise((resolve, reject) => {
      const res = {
        headers: {},
        headersSent: false,
        setHeader(name, value) {
          this.headers[name.toLowerCase()] = value;
        },
        writeHead(status, headers = {}) {
          this.status = status;
          this.headersSent = true;
          for (const [name, value] of Object.entries(headers))
            this.setHeader(name, value);
        },
        end(body) {
          resolve({
            status: this.status,
            headers: this.headers,
            json: JSON.parse(body),
          });
        },
      };
      server.listeners("request")[0](req, res).catch(reject);
    });
  }
  const credentials = { username: "thuthu", password: "Demo@2026" };
  assert.equal(
    (await send("login", credentials, { origin: "https://example.invalid" }))
      .status,
    403,
  );
  const signed = await send("login", credentials, {
    origin: "http://127.0.0.1:3000",
  });
  assert.equal(signed.status, 200);
  assert.match(signed.headers["set-cookie"], /HttpOnly; SameSite=Strict/);
  const cookie = signed.headers["set-cookie"].split(";")[0];
  const title = "Giáo trình tiếng Việt – thử nghiệm";
  const add = {
    id: "HTTP01",
    title,
    author: "Đỗ An",
    category: "Giáo trình",
    publisher: "NXB Giáo dục",
    year: 2025,
    active: true,
  };
  assert.equal((await send("saveBook", add)).status, 401);
  assert.equal((await send("saveBook", add, { cookie }, true)).status, 200);
  const data = await send(null, {}, { cookie });
  assert.equal(data.headers["cache-control"], "no-store");
  assert.equal(data.json.books.find((b) => b.id === "HTTP01").title, title);
  assert.equal((await send("logout", {}, { cookie })).status, 200);
  assert.equal((await send(null, {}, { cookie })).json.account, null);
});

test("Chống giả mạo Origin/Sec-Fetch-Site, chuẩn hóa Content-Type và tiêu đề bảo mật HTTP", async (t) => {
  const { server, closeDatabase } = createLibraryServer(":memory:");
  t.after(closeDatabase);
  function rawSend({ url = "/api/library", method = "POST", rawBody = "{}", headers = {} }) {
    const chunks = rawBody === null ? [] : [Buffer.from(rawBody)];
    const req = Object.assign(Readable.from(chunks), {
      url,
      method,
      socket: { remoteAddress: "127.0.0.1" },
      headers: {
        host: "127.0.0.1:3000",
        "content-type": "application/json",
        ...headers,
      },
    });
    return new Promise((resolve, reject) => {
      const res = {
        headers: {},
        headersSent: false,
        setHeader(name, value) {
          this.headers[name.toLowerCase()] = value;
        },
        writeHead(status, h = {}) {
          this.status = status;
          this.headersSent = true;
          for (const [k, v] of Object.entries(h)) this.setHeader(k, v);
        },
        end(body) {
          resolve({ status: this.status, headers: this.headers, body: String(body || "") });
        },
      };
      server.listeners("request")[0](req, res).catch(reject);
    });
  }

  // Đường dẫn protocol-relative (//evil.com/...) bị chặn 400
  assert.equal((await rawSend({ url: "//evil.com/api/library", method: "GET", rawBody: null })).status, 400);
  // Sec-Fetch-Site: cross-site bị chặn 403
  assert.equal(
    (await rawSend({
      rawBody: JSON.stringify({ action: "login", username: "thuthu", password: "Demo@2026" }),
      headers: { "sec-fetch-site": "cross-site" },
    })).status,
    403,
  );
  // Content-Type không phân biệt hoa thường vẫn hợp lệ
  const ci = await rawSend({
    rawBody: JSON.stringify({ action: "login", username: "thuthu", password: "Demo@2026" }),
    headers: { "content-type": "APPLICATION/JSON; charset=utf-8" },
  });
  assert.equal(ci.status, 200);
  assert.equal(ci.headers["x-content-type-options"], "nosniff");
  assert.equal(ci.headers["x-frame-options"], "DENY");
  assert.match(ci.headers["content-security-policy"], /script-src 'self'/);
  // JSON lỗi cú pháp hoặc mảng bị từ chối 400; sai Content-Type trả 415
  assert.equal((await rawSend({ rawBody: "{broken" })).status, 400);
  assert.equal((await rawSend({ rawBody: "[1,2]" })).status, 400);
  assert.equal((await rawSend({ rawBody: "{}", headers: { "content-type": "text/plain" } })).status, 415);
});

test("GET /api/backup phân quyền chặt, xuất tệp SQLite hợp lệ kèm nhật ký và phục vụ /theme-init.js", async (t) => {
  const { server, closeDatabase } = createLibraryServer(":memory:");
  t.after(closeDatabase);
  function reqSend({ url = "/api/library", method = "GET", body = null, headers = {} }) {
    const chunks = body === null ? [] : [Buffer.from(body)];
    const req = Object.assign(Readable.from(chunks), {
      url,
      method,
      socket: { remoteAddress: "127.0.0.1" },
      headers: {
        host: "127.0.0.1:3000",
        ...(body !== null ? { "content-type": "application/json" } : {}),
        ...headers,
      },
    });
    return new Promise((resolve, reject) => {
      const res = {
        headers: {},
        headersSent: false,
        setHeader(name, value) {
          this.headers[name.toLowerCase()] = value;
        },
        writeHead(status, h = {}) {
          this.status = status;
          this.headersSent = true;
          for (const [k, v] of Object.entries(h)) this.setHeader(k, v);
        },
        end(payload) {
          const buf =
            payload == null
              ? Buffer.alloc(0)
              : Buffer.isBuffer(payload)
                ? payload
                : Buffer.from(String(payload));
          resolve({ status: this.status, headers: this.headers, buf, text: buf.toString("utf8") });
        },
      };
      server.listeners("request")[0](req, res).catch(reject);
    });
  }
  const loginCookie = async (username) => {
    const r = await reqSend({
      url: "/api/library",
      method: "POST",
      body: JSON.stringify({ action: "login", username, password: "Demo@2026" }),
    });
    assert.equal(r.status, 200);
    return r.headers["set-cookie"].split(";")[0];
  };

  // Kiểm tra GET /theme-init.js trả về 200 JS hợp lệ
  const themeJs = await reqSend({ url: "/theme-init.js", method: "GET" });
  assert.equal(themeJs.status, 200);
  assert.equal(themeJs.headers["content-type"], "application/javascript; charset=utf-8");
  assert.match(themeJs.text, /unilib_theme/);
  assert.match(themeJs.text, /dataset\.theme/);

  // Phân quyền GET /api/backup: khách 401, sinh viên 403, thủ thư 403, POST 405, cross-site 403
  assert.equal((await reqSend({ url: "/api/backup", method: "GET" })).status, 401);
  const studentCookie = await loginCookie("sinhvien");
  const staffCookie = await loginCookie("thuthu");
  const adminCookie = await loginCookie("admin");
  assert.equal((await reqSend({ url: "/api/backup", method: "GET", headers: { cookie: studentCookie } })).status, 403);
  assert.equal((await reqSend({ url: "/api/backup", method: "GET", headers: { cookie: staffCookie } })).status, 403);
  assert.equal((await reqSend({ url: "/api/backup", method: "POST", headers: { cookie: adminCookie } })).status, 405);
  assert.equal(
    (await reqSend({
      url: "/api/backup",
      method: "GET",
      headers: { cookie: adminCookie, "sec-fetch-site": "cross-site" },
    })).status,
    403,
  );

  // Admin tải sao lưu SQLite thành công với header SQLite format 3\0 và ghi nhật ký
  const backup = await reqSend({ url: "/api/backup", method: "GET", headers: { cookie: adminCookie } });
  assert.equal(backup.status, 200);
  assert.equal(backup.headers["content-type"], "application/x-sqlite3");
  assert.equal(backup.headers["cache-control"], "no-store");
  assert.match(
    backup.headers["content-disposition"],
    /^attachment; filename="thu-vien-backup-\d{4}-\d{2}-\d{2}\.sqlite"$/,
  );
  assert.ok(backup.buf.length > 4096);
  assert.equal(backup.buf.subarray(0, 16).toString("latin1"), "SQLite format 3\0");

  const adminState = JSON.parse(
    (await reqSend({ url: "/api/library", method: "GET", headers: { cookie: adminCookie } })).text,
  );
  assert.ok(
    adminState.audits.some(
      (u) => u.action === "Sao lưu CSDL" && /^thu-vien-backup-\d{4}-\d{2}-\d{2}\.sqlite$/.test(u.detail),
    ),
  );
});
