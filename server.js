const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, "public");
const DATA_DIR = path.join(ROOT, "data");
const COMMENTS_FILE = path.join(DATA_DIR, "comments.json");

const PORT = process.env.PORT || 3000;
const ADMIN_USER = process.env.ADMIN_USER || "admin";
const ADMIN_PASS = process.env.ADMIN_PASS || "admin123";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
};

// ---- 评论存储（JSON 文件，启动时加载，变更即落盘） ----
function loadComments() {
  try {
    return JSON.parse(fs.readFileSync(COMMENTS_FILE, "utf-8"));
  } catch {
    return [];
  }
}
function saveComments(list) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(COMMENTS_FILE, JSON.stringify(list, null, 2));
}
let comments = loadComments();

// ---- 管理员 token（内存中，重启失效，符合"只登录+删评论"的最小实现） ----
const tokens = new Set();

function send(res, status, body, type = "application/json; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type });
  if (Buffer.isBuffer(body)) return res.end(body);
  res.end(typeof body === "string" ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (c) => (data += c));
    req.on("end", () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function authToken(req) {
  const h = req.headers["authorization"] || "";
  return h.startsWith("Bearer ") ? h.slice(7) : "";
}

// ---- 静态文件 ----
function serveStatic(req, res, urlPath) {
  let rel = urlPath === "/" ? "/index.html" : urlPath;
  const filePath = path.join(PUBLIC, path.normalize(rel).replace(/^(\.\.[/\\])+/, ""));
  if (!filePath.startsWith(PUBLIC)) return send(res, 403, { error: "forbidden" });
  fs.readFile(filePath, (err, buf) => {
    if (err) return send(res, 404, { error: "not found" });
    const ext = path.extname(filePath).toLowerCase();
    send(res, 200, buf, MIME[ext] || "application/octet-stream");
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = url.pathname;

  // 个人信息
  if (p === "/api/about" && req.method === "GET") {
    return send(res, 200, require("./config").about);
  }
  // 作品列表 / 单个作品
  if (p === "/api/works" && req.method === "GET") {
    return send(res, 200, require("./config").works);
  }
  if (p === "/api/works/all" && req.method === "GET") {
    return send(res, 200, require("./config").works);
  }

  // 评论：按作品查询
  if (p === "/api/comments" && req.method === "GET") {
    const workId = url.searchParams.get("workId");
    const list = comments
      .filter((c) => !workId || c.workId === workId)
      .sort((a, b) => a.time - b.time);
    return send(res, 200, list);
  }

  // 评论：提交（无需登录，直接展示）
  if (p === "/api/comments" && req.method === "POST") {
    const body = await readBody(req);
    const nickname = String(body.nickname || "").trim().slice(0, 30) || "匿名";
    const content = String(body.content || "").trim().slice(0, 500);
    const workId = String(body.workId || "").trim();
    if (!content) return send(res, 400, { error: "评论内容不能为空" });
    if (!workId) return send(res, 400, { error: "缺少作品 ID" });
    const comment = {
      id: crypto.randomUUID(),
      workId,
      nickname,
      content,
      time: Date.now(),
    };
    comments.push(comment);
    saveComments(comments);
    return send(res, 201, comment);
  }

  // 管理员登录
  if (p === "/api/login" && req.method === "POST") {
    const body = await readBody(req);
    if (body.username === ADMIN_USER && body.password === ADMIN_PASS) {
      const token = crypto.randomBytes(24).toString("hex");
      tokens.add(token);
      return send(res, 200, { token });
    }
    return send(res, 401, { error: "账号或密码错误" });
  }

  // 管理员：查看全部评论
  if (p === "/api/admin/comments" && req.method === "GET") {
    if (!tokens.has(authToken(req))) return send(res, 401, { error: "未登录" });
    return send(res, 200, comments.slice().sort((a, b) => b.time - a.time));
  }

  // 管理员：删除评论
  if (p.startsWith("/api/admin/comments/") && req.method === "DELETE") {
    if (!tokens.has(authToken(req))) return send(res, 401, { error: "未登录" });
    const id = p.split("/").pop();
    const before = comments.length;
    comments = comments.filter((c) => c.id !== id);
    if (comments.length === before) return send(res, 404, { error: "评论不存在" });
    saveComments(comments);
    return send(res, 200, { ok: true });
  }

  // 其余走静态文件
  if (req.method === "GET") return serveStatic(req, res, p);
  return send(res, 404, { error: "not found" });
});

server.listen(PORT, () => {
  console.log(`个人主页运行中： http://localhost:${PORT}`);
  console.log(`管理员账号：${ADMIN_USER} / 密码：${ADMIN_PASS}（可用环境变量 ADMIN_PASS 修改）`);
});
