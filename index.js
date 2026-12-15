/**
 * dsh-doubao-browser — Host 半。
 * 注册一组同源 HTTP 路由给 Web 面板用：
 *   GET  /plugins/dsh-doubao-browser/api/gallery    列画廊
 *   POST /plugins/dsh-doubao-browser/api/gallery    画廊操作（remove/clear/favorite/upsert）
 *   GET  /plugins/dsh-doubao-browser/api/accounts   列出默认账号端口与可达性
 *   GET  /plugins/dsh-doubao-browser/api/browser    浏览器状态（可达/最近使用/空闲阈值）
 *   POST /plugins/dsh-doubao-browser/api/browser    手动优雅关闭（{action:"close",port}）
 *   POST /plugins/dsh-doubao-browser/api/generate   通过 CDP 让豆包出图并入库（按需自动启动屏幕外浏览器）
 *   GET  /plugins/dsh-doubao-browser/api/image?f=x|h=<sha256>  取图（裸字节）
 *   GET  /plugins/dsh-doubao-browser/api/download?f=x&name=y  下载（attachment 头 + 可指定文件名）
 *   POST /plugins/dsh-doubao-browser/api/import     立刻并入「模型接口出图」历史
 */
import { mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { basename, join } from "node:path";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";

import { createGalleryStore } from "./lib/gallery-store.mjs";
import { importLegacyGallery, attachmentPath, hexOf } from "./lib/legacy-import.mjs";
import { generateViaCdp } from "./lib/browser-gen.mjs";
import { ensureBrowser, openVisible, touch, closeBrowser, lastUsed, startIdleCloser, portProfile } from "./lib/browser-manager.mjs";

export const name = "doubao-browser";
export const inject = ["webServer"];

const BASE = "/plugins/dsh-doubao-browser";
/** 首次运行时的默认端口；之后以 accounts.json 为准（可在面板里增删）。 */
const DEFAULT_PORTS = [9335, 9336];
/** 运行期实时列表：空闲清理器直接迭代这个数组，增删账号后立刻生效。 */
const activePorts = DEFAULT_PORTS.slice();

const accountsFile = () => join(storeDir(), "accounts.json");
function sanitizePorts(list) {
  const out = [];
  for (const v of Array.isArray(list) ? list : []) {
    const n = Number(v);
    if (Number.isInteger(n) && n >= 9000 && n <= 65000 && out.indexOf(n) < 0) out.push(n);
  }
  return out.sort((a, b) => a - b);
}
async function readPorts() {
  try {
    const j = JSON.parse(await readFile(accountsFile(), "utf8"));
    const ports = sanitizePorts(j && j.ports);
    if (ports.length) return ports;
  } catch { /* 首次运行没有文件 */ }
  return DEFAULT_PORTS.slice();
}
async function writePorts(ports) {
  await mkdir(storeDir(), { recursive: true });
  await writeFile(accountsFile(), JSON.stringify({ ports: sanitizePorts(ports) }, null, 2), "utf8");
}
function syncActivePorts(ports) {
  activePorts.length = 0;
  for (const p of sanitizePorts(ports)) activePorts.push(p);
}
/** 找下一个空闲端口：从 9335 起取第一个没被占用的整数。 */
function nextFreePort(ports) {
  let p = 9335;
  const set = new Set(ports);
  while (set.has(p)) p += 1;
  return p;
}

function homeDir() {
  const e = process.env.DSH_HOME;
  if (typeof e === "string" && e.trim() !== "") return e.trim();
  return join(homedir(), ".dsh");
}
const storeDir = () => join(homeDir(), "storages", "dsh-doubao-browser");
const imagesDir = () => join(storeDir(), "images");

/** 按文件头嗅探图片类型（附件库里没有扩展名） */
function sniffImage(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ct: "image/jpeg", ext: ".jpg" };
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return { ct: "image/png", ext: ".png" };
  if (buf.length > 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return { ct: "image/webp", ext: ".webp" };
  if (buf.length > 6 && buf.toString("ascii", 0, 3) === "GIF") return { ct: "image/gif", ext: ".gif" };
  return { ct: "application/octet-stream", ext: "" };
}
const ctOfExt = (f) => (f.endsWith(".png") ? "image/png" : f.endsWith(".webp") ? "image/webp" : f.endsWith(".gif") ? "image/gif" : "image/jpeg");

/**
 * 取图：?h=<sha256 hex> 走 DSH 附件库；?f=<文件名> 走本插件 images 目录。
 * 两条来源在画廊里分别是 {att} 与 {output}。
 */
async function resolveImage(params) {
  const h = String(params.get("h") || "").trim();
  if (h) {
    const p = attachmentPath(homeDir(), h);
    if (!p) return { ok: false, code: 400, reason: "invalid-attachment" };
    try {
      const data = await readFile(p);
      return Object.assign({ ok: true, data, name: h }, sniffImage(data));
    } catch {
      return { ok: false, code: 404, reason: "image-unavailable" };
    }
  }
  const safe = basename(params.get("f") || "");
  if (!/^[A-Za-z0-9._-]+$/.test(safe)) return { ok: false, code: 400, reason: "invalid-file" };
  try {
    const data = await readFile(join(imagesDir(), safe));
    return { ok: true, data, name: safe, ct: ctOfExt(safe), ext: safe.slice(safe.lastIndexOf(".")) };
  } catch {
    return { ok: false, code: 404, reason: "image-unavailable" };
  }
}

function sendJson(res, code, obj) {
  const body = Buffer.from(JSON.stringify(obj));
  res.writeHead(code, {
    "content-type": "application/json; charset=utf-8",
    "content-length": String(body.length),
    "cache-control": "no-store",
  });
  res.end(body);
}

function readBody(req, limit = 1_000_000) {
  return new Promise((resolve, reject) => {
    let n = 0;
    const chunks = [];
    req.on("data", (c) => {
      n += c.length;
      if (n > limit) { reject(new Error("body too large")); req.destroy(); }
      else chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

/** 同源校验：无 Origin（服务端调用）或 Origin 主机与 Host 一致才放行。 */
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.host; } catch { return false; }
}

const IDLE_CLOSE_MS = Number(process.env.DOUBAO_IDLE_CLOSE_MS || 10 * 60 * 1000);
/** 旧画廊（模型接口出图）增量并入的扫描间隔，默认 2 分钟。 */
const IMPORT_SWEEP_MS = Number(process.env.DOUBAO_IMPORT_SWEEP_MS || 120 * 1000);

export function apply(ctx) {
  const gallery = createGalleryStore(join(storeDir(), "gallery.json"));
  const log = (m) => { try { if (ctx && ctx.logger && ctx.logger.info) ctx.logger.info(m); } catch { /* no logger */ } };

  // 空闲自动关闭：连续生图会不断 touch，不会误关；空闲超时后优雅关闭浏览器。
  ctx.effect(() => {
    const timer = startIdleCloser({ ports: activePorts, idleMs: IDLE_CLOSE_MS, log });
    return () => clearInterval(timer);
  }, "doubao-browser: idle closer");

  /* 启动时把 persisted 账号列表读进 activePorts（增删后同步写回） */
  ctx.effect(() => {
    let cancelled = false;
    readPorts().then((ports) => { if (!cancelled) syncActivePorts(ports); }).catch(() => {});
    return () => { cancelled = true; };
  }, "doubao-browser: load accounts");

  const route = (path, handler, label) => {
    const wrapped = async (req, res) => {
      if (!sameOrigin(req)) return sendJson(res, 403, { ok: false, reason: "origin-rejected" });
      try {
        await handler(req, res);
      } catch (error) {
        if (res.headersSent) { res.destroy(); return; }
        sendJson(res, 200, { ok: false, reason: "handler-error", message: String((error && error.message) || error) });
      }
    };
    ctx.effect(() => ctx.webServer.register({ kind: "exact", path, handler: wrapped }), `doubao-browser: ${label}`);
  };

  /* 画廊：GET 列表 / POST 操作（同一路径，按 method 分流） */
  route(`${BASE}/api/gallery`, async (req, res) => {
    if (req.method === "GET") {
      const r = await gallery.read();
      if (!r.ok) return sendJson(res, 200, { ok: false, reason: r.reason, message: r.message });
      return sendJson(res, 200, { ok: true, items: r.items });
    }
    if (req.method !== "POST") return sendJson(res, 405, { ok: false, reason: "method-not-allowed" });
    let body;
    try { body = JSON.parse(await readBody(req, 300_000)); } catch { return sendJson(res, 400, { ok: false, reason: "invalid-json" }); }
    const op = body && body.op;
    let r;
    if (op === "remove") r = await gallery.remove(String(body.id || ""));
    else if (op === "clear") r = await gallery.clear();
    else if (op === "favorite") r = await gallery.setFavorite(String(body.id || ""), body.isFavorite === true);
    else if (op === "upsert") r = await gallery.upsert(body.item);
    else return sendJson(res, 400, { ok: false, reason: "unknown-op" });
    return sendJson(res, 200, Object.assign({ ok: Boolean(r && r.ok) }, r || {}));
  }, "gallery");

  /* 账号列表：GET 列出（含可达性）；POST op=add / op=remove 增删 */
  route(`${BASE}/api/accounts`, async (req, res) => {
    if (req.method === "GET") {
      const ports = await readPorts();
      const out = [];
      for (const port of ports) {
        let reachable = false;
        try {
          const c = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(1500) });
          reachable = c.ok;
        } catch { /* not reachable */ }
        out.push({ port, label: `账号 ${port}`, reachable, profile: portProfile(port) });
      }
      return sendJson(res, 200, { ok: true, accounts: out });
    }
    if (req.method !== "POST") return sendJson(res, 405, { ok: false, reason: "method-not-allowed" });
    let body = {};
    try { body = JSON.parse(await readBody(req, 10_000)); } catch { return sendJson(res, 400, { ok: false, reason: "invalid-json" }); }
    const op = String((body && body.op) || "");
    const ports = await readPorts();

    if (op === "add") {
      const p = body.port ? Number(body.port) : nextFreePort(ports);
      if (!Number.isInteger(p) || p < 9000 || p > 65000) return sendJson(res, 200, { ok: false, reason: "bad-port" });
      if (ports.indexOf(p) >= 0) return sendJson(res, 200, { ok: false, reason: "duplicate", message: `端口 ${p} 已经是账号了` });
      ports.push(p);
      await writePorts(ports);
      syncActivePorts(ports);
      log(`doubao-browser: 新增账号端口 ${p}（profile ${portProfile(p)}）`);
      return sendJson(res, 200, { ok: true, port: p, profile: portProfile(p), ports: sanitizePorts(ports) });
    }

    if (op === "remove") {
      const p = Number(body.port);
      if (ports.length <= 1) return sendJson(res, 200, { ok: false, reason: "last-one", message: "至少要留一个账号" });
      const i = ports.indexOf(p);
      if (i < 0) return sendJson(res, 200, { ok: false, reason: "not-found", message: `列表里没有端口 ${p}` });
      ports.splice(i, 1);
      await writePorts(ports);
      syncActivePorts(ports);
      try { await closeBrowser(p); } catch { /* 没起就算了 */ }
      let purged = false;
      if (body.purge === true) {
        const dir = portProfile(p);
        // 只允许删 C:\tmp\doubao-cdp* 这一族，别误删别处
        if (/^C:\\tmp\\doubao-cdp/i.test(dir)) {
          try { await rm(dir, { recursive: true, force: true }); purged = true; } catch { purged = false; }
        }
      }
      log(`doubao-browser: 删除账号端口 ${p}${purged ? "（profile 已删除）" : ""}`);
      return sendJson(res, 200, { ok: true, ports: sanitizePorts(ports), purged });
    }

    return sendJson(res, 400, { ok: false, reason: "unknown-op" });
  }, "accounts");

  /* POST 重新登录：拉起可见浏览器，用户扫码登录 */
  route(`${BASE}/api/login`, async (req, res) => {
    if (req.method !== "POST") return sendJson(res, 405, { ok: false, reason: "method-not-allowed" });
    let body = {};
    try { body = JSON.parse(await readBody(req, 10_000)); } catch { return sendJson(res, 400, { ok: false, reason: "invalid-json" }); }
    const port = Number((body && body.port) || DEFAULT_PORTS[0]);
    const r = await openVisible(port, "https://www.doubao.com/chat/");
    return sendJson(res, 200, { ok: Boolean(r && r.ok), port, visible: true, windowVisible: Boolean(r && r.windowVisible), message: r && r.message });
  }, "login");

  /* POST 人工校验：拉起可见浏览器并自动发起一次生成，等用户过验证后继续出图 */
  route(`${BASE}/api/verify`, async (req, res) => {
    if (req.method !== "POST") return sendJson(res, 405, { ok: false, reason: "method-not-allowed" });
    let body = {};
    try { body = JSON.parse(await readBody(req, 300_000)); } catch { return sendJson(res, 400, { ok: false, reason: "invalid-json" }); }
    const port = Number((body && body.port) || DEFAULT_PORTS[0]);
    const prompt = String((body && body.prompt) || "画一张：一只橘猫坐在窗台上晒太阳，水彩风格").trim();
    const vis = await openVisible(port, "https://www.doubao.com/chat/");
    if (!vis.ok) return sendJson(res, 200, { ok: false, reason: "no-browser", message: vis.message });
    touch(port);
    const gen = await generateViaCdp({ port, prompt, captchaWaitMs: 240000, timeoutMs: 420000 });
    if (!gen.ok) return sendJson(res, 200, { ok: false, reason: gen.kind || "verify-failed", message: gen.message });
    await mkdir(imagesDir(), { recursive: true });
    const fileName = `${Date.now()}-${randomUUID().slice(0, 8)}.png`;
    await writeFile(join(imagesDir(), fileName), gen.bytes);
    const item = { id: randomUUID(), prompt, provider: "doubao", model: "seedream-5.5", kind: "image", source: "browser", account: `端口 ${port}`, output: fileName, savedTo: join(imagesDir(), fileName), width: gen.width, height: gen.height, createdAt: Date.now() };
    await gallery.upsert(item);
    return sendJson(res, 200, { ok: true, item });
  }, "verify");

  /* 浏览器状态 / 手动关闭 */
  route(`${BASE}/api/browser`, async (req, res) => {
    if (req.method === "GET") {
      const out = [];
      for (const port of DEFAULT_PORTS) {
        let reachable = false;
        try { reachable = (await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(1500) })).ok; } catch { /* */ }
        out.push({ port, reachable, lastUsedAt: lastUsed(port) || null });
      }
      return sendJson(res, 200, { ok: true, idleCloseMs: IDLE_CLOSE_MS, browsers: out });
    }
    if (req.method !== "POST") return sendJson(res, 405, { ok: false, reason: "method-not-allowed" });
    let body;
    try { body = JSON.parse(await readBody(req, 10_000)); } catch { return sendJson(res, 400, { ok: false, reason: "invalid-json" }); }
    if (String(body && body.action) !== "close") return sendJson(res, 400, { ok: false, reason: "unknown-action" });
    const port = Number((body && body.port) || DEFAULT_PORTS[0]);
    const ok = await closeBrowser(port);
    return sendJson(res, 200, { ok, port });
  }, "browser");

  /* POST 生成 */
  route(`${BASE}/api/generate`, async (req, res) => {
    if (req.method !== "POST") return sendJson(res, 405, { ok: false, reason: "method-not-allowed" });
    if (!String(req.headers["content-type"] || "").toLowerCase().startsWith("application/json")) {
      return sendJson(res, 415, { ok: false, reason: "json-required" });
    }
    const t0 = Date.now();
    let body;
    try { body = JSON.parse(await readBody(req, 300_000)); } catch { return sendJson(res, 400, { ok: false, reason: "invalid-json" }); }
    const prompt = String((body && body.prompt) || "").trim();
    if (!prompt) return sendJson(res, 400, { ok: false, reason: "empty-prompt", message: "提示词为空" });
    const port = Number((body && body.port) || DEFAULT_PORTS[0]);

    // 豆包拿到提示词后常先回「要我现在生成吗 + 生成按钮」。加一句直接生成指令，
    // 尽量避免二次确认（浏览器端也会自动点「生成」兜底）。
    const ASK_SUFFIX = "（直接生成图片，不要询问是否生成）";
    const finalPrompt = /直接生成|不要询问|不用问|立即生成/.test(prompt) ? prompt : prompt + ASK_SUFFIX;

    // 按需：没起浏览器就起一个屏幕外的，已有则复用；每次生成重置空闲计时。
    const ensured = await ensureBrowser(port);
    if (!ensured.ok) return sendJson(res, 200, { ok: false, reason: "no-browser", message: `无法启动/连接端口 ${port} 的浏览器：${ensured.message || ""}` });
    touch(port);

    const gen = await generateViaCdp({ port, prompt: finalPrompt });
    if (!gen.ok) return sendJson(res, 200, { ok: false, reason: gen.kind || "generate-failed", message: gen.message });

    await mkdir(imagesDir(), { recursive: true });
    const fileName = `${Date.now()}-${randomUUID().slice(0, 8)}.png`;
    await writeFile(join(imagesDir(), fileName), gen.bytes);
    const item = {
      id: randomUUID(),
      prompt,
      provider: "doubao",
      model: "seedream-5.5",
      kind: "image",
      source: "browser",
      account: `端口 ${port}`,
      output: fileName,
      savedTo: join(imagesDir(), fileName),
      width: gen.width,
      height: gen.height,
      createdAt: Date.now(),
    };
    await gallery.upsert(item);
    return sendJson(res, 200, { ok: true, item, timing: { total: Date.now() - t0 } });
  }, "generate");

  /* GET 取图（?h= 附件库 / ?f= 本地 images） */
  route(`${BASE}/api/image`, async (req, res) => {
    if (req.method !== "GET") return sendJson(res, 405, { ok: false, reason: "method-not-allowed" });
    const params = new URL(req.url || "/", "http://127.0.0.1").searchParams;
    const r = await resolveImage(params);
    if (!r.ok) return sendJson(res, r.code, { ok: false, reason: r.reason });
    res.writeHead(200, { "content-type": r.ct, "content-length": String(r.data.length), "cache-control": "private, max-age=31536000, immutable", "x-content-type-options": "nosniff" });
    res.end(r.data);
  }, "image");

  /* GET 下载（与 /api/image 同源取图，但带 attachment 让浏览器另存为） */
  route(`${BASE}/api/download`, async (req, res) => {
    if (req.method !== "GET") return sendJson(res, 405, { ok: false, reason: "method-not-allowed" });
    const params = new URL(req.url || "/", "http://127.0.0.1").searchParams;
    const r = await resolveImage(params);
    if (!r.ok) return sendJson(res, r.code, { ok: false, reason: r.reason });
    // 文件名：优先用前端传来的 name（已剥掉路径与非法字符），否则退回存储名
    const rawName = String(params.get("name") || "").trim();
    const cleaned = basename(rawName).replace(/[\\/:*?"<>|\r\n]/g, "_").slice(0, 120);
    let fileName = cleaned || r.name;
    if (!/\.[A-Za-z0-9]{2,5}$/.test(fileName)) fileName += r.ext || ".png";
    // RFC 5987：中文名走 filename*，ASCII 兜底走 filename
    const ascii = fileName.replace(/[^\x20-\x7E]/g, "_");
    res.writeHead(200, {
      "content-type": r.ct,
      "content-length": String(r.data.length),
      "cache-control": "private, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
      "content-disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    });
    res.end(r.data);
  }, "download");

  /* POST /api/import —— 把「模型接口出图」的历史（旧 dsh-doubao-image 画廊）并进来 */
  route(`${BASE}/api/import`, async (req, res) => {
    if (req.method !== "POST") return sendJson(res, 405, { ok: false, reason: "method-not-allowed" });
    const r = await importLegacyGallery({ homeDir: homeDir(), gallery });
    return sendJson(res, 200, r);
  }, "import");

  /* 启动时自动并入一次，之后每隔一段时间再扫一次。
     旧插件 dsh-doubao-image（模型接口出图）若还在写自己的 gallery.json，
     这里会把它新出的图持续并进来 —— 保证「所有经该接口出的图都在这个画廊里」。 */
  ctx.effect(() => {
    let cancelled = false;
    let timer = null;

    const sweep = async (why) => {
      if (cancelled) return;
      try {
        const r = await importLegacyGallery({ homeDir: homeDir(), gallery });
        if (cancelled) return;
        if (r.ok && r.imported > 0) log(`doubao-browser: ${why}并入历史出图 ${r.imported} 张（扫描 ${r.scanned}）`);
        else if (!r.ok) log(`doubao-browser: ${why}历史出图导入失败 ${r.reason || ""} ${r.message || ""}`);
      } catch (e) {
        if (!cancelled) log(`doubao-browser: ${why}历史出图导入异常 ${String((e && e.message) || e)}`);
      }
    };

    sweep("启动时");
    timer = setInterval(() => { sweep("定时"); }, IMPORT_SWEEP_MS);
    if (timer.unref) timer.unref();
    return () => { cancelled = true; if (timer) clearInterval(timer); };
  }, "doubao-browser: legacy import");
}
