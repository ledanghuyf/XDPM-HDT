import http from "node:http";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFile, writeFile, rm, mkdir } from "node:fs/promises";
import { readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LibraryRepository } from "./src/repository.mjs";
import { LibraryService } from "./src/library-service.mjs";
import { seed } from "./src/seed.mjs";
import { DomainError, authorize, today } from "./src/domain.mjs";
const entry = fileURLToPath(import.meta.url),
  root = path.dirname(entry);
export function createLibraryServer(
  dbPath = process.env.LIBRARY_DB || path.join(root, "data", "library.sqlite"),
  coversDir = path.join(root, "public", "covers"),
) {
  const repository = new LibraryRepository(dbPath);
  seed(repository);
  const service = new LibraryService(repository),
    attempts = new Map();
  const errors = {
    COPY_UNAVAILABLE: "Bản sách không còn sẵn có.",
    LIMIT_EXCEEDED: "Vượt giới hạn số sách chưa trả.",
    STUDENT_BLOCKED: "Sinh viên bị khóa quyền mượn.",
    OVERDUE_BOOKS: "Sinh viên còn sách quá hạn.",
    INVALID_RETURN: "Lượt mượn đã trả hoặc thông tin trả không hợp lệ.",
  };
  function json(res, status, data, headers = {}) {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers,
    });
    res.end(JSON.stringify(data));
  }
  function session(req) {
    return (
      /(?:^|;\s*)unilib_session=([a-f0-9]{64})(?:;|$)/.exec(
        req.headers.cookie || "",
      )?.[1] || null
    );
  }
  const files = {
    "/": "index.html",
    "/index.html": "index.html",
    "/app.js": "app.js",
    "/theme-init.js": "theme-init.js",
    "/style.css": "style.css",
    "/favicon.svg": "favicon.svg",
  };
  // Ảnh bìa: ảnh chụp/tải lên (jpg, png, webp) được ưu tiên hơn bìa minh họa svg.
  // Chỉ phục vụ file nằm trong danh sách này nên đường dẫn không thoát ra ngoài thư mục.
  const photoTypes = ["jpg", "png", "webp"],
    versions = new Map();
  let covers;
  try {
    covers = new Set(readdirSync(coversDir));
  } catch {
    covers = new Set();
  }
  const coverOf = (id) => {
    const file = [...photoTypes, "svg"]
      .map((e) => id + "." + e)
      .find((f) => covers.has(f));
    return file
      ? "/covers/" +
      file +
      (versions.has(file) ? "?v=" + versions.get(file) : "")
      : null;
  };
  function readCover(data) {
    if (typeof data !== "string")
      throw new DomainError("Ảnh bìa phải là tệp JPG, PNG hoặc WebP.");
    const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(
      data,
    );
    if (!m) throw new DomainError("Ảnh bìa phải là tệp JPG, PNG hoặc WebP.");
    const bytes = Buffer.from(m[2], "base64"),
      ext = { jpeg: "jpg", png: "png", webp: "webp" }[m[1]];
    if (bytes.length > 1048576)
      throw new DomainError("Ảnh bìa tối đa 1 MB.", 413);
    const valid =
      ext === "jpg"
        ? bytes.length >= 3 &&
          bytes[0] === 0xff &&
          bytes[1] === 0xd8 &&
          bytes[2] === 0xff
        : ext === "png"
          ? bytes.length >= 8 &&
            bytes
              .subarray(0, 8)
              .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
          : bytes.length >= 12 &&
            bytes.subarray(0, 4).toString("ascii") === "RIFF" &&
            bytes.subarray(8, 12).toString("ascii") === "WEBP";
    if (!valid)
      throw new DomainError("Tệp ảnh bìa bị lỗi hoặc không đúng định dạng.");
    return { bytes, ext };
  }
  async function saveCover(id, { bytes, ext }) {
    await mkdir(coversDir, { recursive: true });
    const target = id + "." + ext;
    await writeFile(path.join(coversDir, target), bytes);
    covers.add(target);
    versions.set(target, Math.max(Date.now(), (versions.get(target) || 0) + 1));
    for (const e of photoTypes) {
      const old = id + "." + e;
      if (old !== target && covers.delete(old)) {
        versions.delete(old);
        await rm(path.join(coversDir, old), { force: true });
      }
    }
  }
  const server = http.createServer(async (req, res) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'",
    );
    try {
      let expectedOrigin, url;
      try {
        expectedOrigin = new URL("http://" + (req.headers.host || "localhost")).origin;
        if (!req.url || !req.url.startsWith("/") || req.url.startsWith("//"))
          throw new Error("invalid path");
        url = new URL(req.url, expectedOrigin);
      } catch {
        throw new DomainError("Đường dẫn yêu cầu không hợp lệ.", 400);
      }
      if (url.pathname === "/api/backup") {
        if (req.method !== "GET") {
          json(res, 405, { error: "Phương thức không được hỗ trợ." });
          return;
        }
        if (req.headers["sec-fetch-site"] === "cross-site")
          throw new DomainError("Nguồn yêu cầu không hợp lệ.", 403);
        const actor = service.account(session(req));
        authorize(actor, ["admin"]);
        const filename = "thu-vien-backup-" + today() + ".sqlite";
        const tempFile = path.join(
          tmpdir(),
          "unilib-backup-" + randomUUID() + ".sqlite",
        );
        let bytes;
        try {
          repository.backupTo(tempFile);
          bytes = await readFile(tempFile);
        } finally {
          await rm(tempFile, { force: true });
        }
        service.audit(actor, "Sao lưu CSDL", filename);
        res.writeHead(200, {
          "Content-Type": "application/x-sqlite3",
          "Content-Disposition": 'attachment; filename="' + filename + '"',
          "Content-Length": String(bytes.length),
          "Cache-Control": "no-store",
        });
        res.end(bytes);
        return;
      }
      if (url.pathname === "/api/library") {
        const sid = session(req);
        if (req.method === "GET") {
          const state = service.state(service.account(sid));
          for (const b of state.books) b.cover = coverOf(b.id);
          json(res, 200, state);
          return;
        }
        if (req.method !== "POST") {
          json(res, 405, { error: "Phương thức không được hỗ trợ." });
          return;
        }
        const origin = req.headers.origin;
        if (origin && origin !== expectedOrigin)
          throw new DomainError("Nguồn yêu cầu không hợp lệ.", 403);
        if (req.headers["sec-fetch-site"] === "cross-site")
          throw new DomainError("Nguồn yêu cầu không hợp lệ.", 403);
        if (
          !String(req.headers["content-type"] || "")
            .toLowerCase()
            .startsWith("application/json")
        )
          throw new DomainError("Dữ liệu phải ở định dạng JSON.", 415);
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          // Đủ cho ảnh bìa 1 MB đã mã hóa base64 kèm thông tin sách.
          if (size > 1500000)
            throw new DomainError("Dữ liệu gửi quá lớn.", 413);
          chunks.push(chunk);
        }
        const raw = Buffer.concat(chunks).toString("utf8");
        let b;
        try {
          b = JSON.parse(raw);
        } catch {
          throw new DomainError("Dữ liệu JSON không hợp lệ.");
        }
        if (!b || typeof b !== "object" || Array.isArray(b))
          throw new DomainError("Dữ liệu không hợp lệ.");
        if (b.action === "login") {
          const ip = req.socket.remoteAddress,
            key = ip || "local",
            now = Date.now(),
            prior = attempts.get(key);
          if (attempts.size > 500) {
            for (const [k, v] of attempts)
              if (now - v.time >= 60000) attempts.delete(k);
          }
          if (prior && now - prior.time < 60000 && prior.count >= 15)
            throw new DomainError(
              "Đăng nhập quá nhiều lần. Thử lại sau một phút.",
              429,
            );
          attempts.set(key, {
            time: prior && now - prior.time < 60000 ? prior.time : now,
            count: prior && now - prior.time < 60000 ? prior.count + 1 : 1,
          });
          const id = service.login(b.username, b.password);
          attempts.delete(key);
          service.logout(sid);
          json(
            res,
            200,
            { message: "Đăng nhập thành công." },
            {
              "Set-Cookie":
                "unilib_session=" +
                id +
                "; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800",
            },
          );
          return;
        }
        if (b.action === "logout") {
          service.logout(sid);
          json(
            res,
            200,
            { message: "Đã đăng xuất." },
            {
              "Set-Cookie":
                "unilib_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0",
            },
          );
          return;
        }
        const actor = service.account(sid);
        let upload = null;
        if (b.action === "saveBook" && b.coverData != null) {
          authorize(actor, ["librarian", "admin"]);
          if (!/^[A-Za-z0-9_-]{1,40}$/.test(String(b.id ?? "").trim()))
            throw new DomainError("Mã đầu sách chỉ gồm chữ, số, dấu - và _.");
          upload = readCover(b.coverData);
          delete b.coverData;
        }
        // Quyền và dữ liệu sách được kiểm tra trước; chỉ ghi ảnh khi lưu sách thành công.
        const result = service.execute(actor, b);
        if (upload) await saveCover(String(b.id).trim(), upload);
        if (
          result?.deletedBookId &&
          /^[A-Za-z0-9_-]{1,40}$/.test(result.deletedBookId)
        ) {
          for (const e of [...photoTypes, "svg"]) {
            const fname = result.deletedBookId + "." + e;
            if (covers.delete(fname)) {
              versions.delete(fname);
              await rm(path.join(coversDir, fname), { force: true });
            }
          }
        }
        json(res, 200, result);
        return;
      }
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405);
        res.end();
        return;
      }
      const cover = /^\/covers\/([A-Za-z0-9_-]+\.(?:jpg|png|webp|svg))$/.exec(
        url.pathname,
      )?.[1];
      const name =
        files[url.pathname] ?? (cover && covers.has(cover) ? cover : undefined);
      if (!name) {
        res.writeHead(404);
        res.end("Không tìm thấy trang.");
        return;
      }
      let bytes;
      try {
        bytes = await readFile(
          files[url.pathname]
            ? path.join(root, "public", name)
            : path.join(coversDir, name),
        );
      } catch (err) {
        if (err?.code === "ENOENT") {
          if (cover) {
            covers.delete(cover);
            versions.delete(cover);
          }
          res.writeHead(404);
          res.end("Không tìm thấy trang.");
          return;
        }
        throw err;
      }
      const ext = path.extname(name),
        types = {
          ".html": "text/html; charset=utf-8",
          ".js": "application/javascript; charset=utf-8",
          ".css": "text/css; charset=utf-8",
          ".svg": "image/svg+xml",
          ".jpg": "image/jpeg",
          ".png": "image/png",
          ".webp": "image/webp",
        };
      res.writeHead(200, {
        "Content-Type": types[ext],
        "Cache-Control": "no-cache",
      });
      res.end(req.method === "HEAD" ? undefined : bytes);
    } catch (e) {
      let message =
        e instanceof DomainError ? e.message : "Không thể hoàn tất thao tác.",
        status = e instanceof DomainError ? e.status : 500;
      for (const [key, value] of Object.entries(errors))
        if (e?.message?.includes(key)) {
          message = value;
          status = 409;
        }
      if (e?.message?.includes("UNIQUE constraint")) {
        message = "Mã hoặc tên đăng nhập đã tồn tại.";
        status = 409;
      }
      if (status === 500) console.error(e);
      if (!res.headersSent) json(res, status, { error: message });
      else res.end();
    }
  });
  return { server, closeDatabase: () => repository.close() };
}
if (process.argv[1] && path.resolve(process.argv[1]) === entry) {
  const { server, closeDatabase } = createLibraryServer();
  const port = Number(process.env.PORT || 3000);
  server.listen(port, "127.0.0.1", () => {
    const url = "http://127.0.0.1:" + server.address().port;
    console.log("Thư viện Đại học đang chạy: " + url);
    if (process.argv.includes("--open") && process.platform === "win32")
      execFile(
        "powershell.exe",
        [
          "-NoProfile",
          "-WindowStyle",
          "Hidden",
          "-Command",
          "Start-Process -FilePath '" + url + "'",
        ],
        { windowsHide: true },
        () => { },
      );
  });
  server.on("error", (e) => {
    console.error(
      e.code === "EADDRINUSE"
        ? "Cổng đang được sử dụng. Đổi biến PORT để chạy ở cổng khác."
        : e,
    );
    process.exitCode = 1;
  });
  for (const signal of ["SIGINT", "SIGTERM"])
    process.on(signal, () =>
      server.close(() => {
        closeDatabase();
        process.exit(0);
      }),
    );
}
