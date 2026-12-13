/**
 * 浏览器生命周期管理：按需起「屏幕外有头」Edge、空闲优雅关闭、复用同一个对话页。
 * - ensureBrowser(port): 端口没起就起一个（屏幕外、不弹到屏幕），已在就复用。
 * - touch(port): 每次生成时调用，重置空闲计时（连续生图不会被关）。
 * - closeBrowser(port): 通过 CDP Browser.close 优雅关闭（不 taskkill）。
 * - startIdleCloser({ports,idleMs}): 定时器，空闲超时后优雅关闭。
 */
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const EDGE_CANDIDATES = [
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
];
function edgePath() {
  for (const p of EDGE_CANDIDATES) if (existsSync(p)) return p;
  return null;
}

/** 端口 -> profile 目录（沿用已有登录态）。9335→doubao-cdp、9336→doubao-cdp2，其余 doubao-cdp-<port>。 */
export function portProfile(port) {
  if (port === 9335) return "C:\\tmp\\doubao-cdp";
  if (port === 9336) return "C:\\tmp\\doubao-cdp2";
  return `C:\\tmp\\doubao-cdp-${port}`;
}

const state = new Map(); // port -> { lastUsedAt, launching }

/** 无头模式：默认开（不弹窗口）。设 DOUBAO_HEADLESS=0 可恢复屏幕外有头。 */
export function headlessEnabled() {
  const v = String(process.env.DOUBAO_HEADLESS ?? "1").trim().toLowerCase();
  return !(v === "0" || v === "false" || v === "no");
}

/** 无头下也伪装成常规桌面 Chrome，降低被识别概率。 */
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0";

async function isUp(port) {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(1200) });
    return r.ok;
  } catch { return false; }
}

export async function ensureBrowser(port) {
  const rec = state.get(port) || {};
  state.set(port, rec);
  if (await isUp(port)) return { ok: true, launched: false };
  if (rec.launching) { try { await rec.launching; } catch { /* fallthrough */ } return { ok: await isUp(port), launched: true }; }

  rec.launching = (async () => {
    const exe = edgePath();
    if (!exe) throw new Error("找不到 msedge.exe");
    const headless = headlessEnabled();
    const args = [
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${portProfile(port)}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--window-size=1280,900",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows",
      "--hide-crash-restore-bubble",
      "--disable-session-crashed-bubble",
    ];
    if (headless) {
      // 新版无头（Chromium 112+ 与真实浏览器同渲染路径，识别点比 --headless=old 少）
      args.push("--headless=new", "--disable-gpu", "--mute-audio", `--user-agent=${UA}`);
      args.push("--window-position=0,0");
    } else {
      args.push("--window-position=-32000,-32000");
    }
    args.push("https://www.doubao.com/chat/");
    const child = spawn(exe, args, { detached: true, stdio: "ignore", windowsHide: headless });
    child.unref();
    for (let i = 0; i < 50; i++) {
      await sleep(500);
      if (await isUp(port)) return;
    }
    throw new Error(`浏览器启动后 CDP ${port} 未就绪`);
  })();

  try { await rec.launching; } catch (e) { return { ok: false, message: String((e && e.message) || e) }; }
  finally { rec.launching = null; }
  return { ok: await isUp(port), launched: true };
}

export function touch(port) {
  const rec = state.get(port) || {};
  rec.lastUsedAt = Date.now();
  state.set(port, rec);
}

export function lastUsed(port) {
  const rec = state.get(port);
  return rec && rec.lastUsedAt ? rec.lastUsedAt : 0;
}

/** 优雅关闭：CDP Browser.close（让 Chromium 正常退出、落盘 profile）。 */
export async function closeBrowser(port) {
  let wsUrl;
  try {
    const v = await (await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(1500) })).json();
    wsUrl = v.webSocketDebuggerUrl;
  } catch { return false; }
  if (!wsUrl) return false;
  await new Promise((resolve) => {
    let done = false;
    const fin = () => { if (!done) { done = true; resolve(); } };
    const t = setTimeout(fin, 4000);
    try {
      const ws = new WebSocket(wsUrl);
      ws.addEventListener("open", () => { try { ws.send(JSON.stringify({ id: 1, method: "Browser.close" })); } catch { /* ignore */ } });
      ws.addEventListener("message", () => { clearTimeout(t); fin(); });
      ws.addEventListener("close", () => { clearTimeout(t); fin(); });
      ws.addEventListener("error", () => { clearTimeout(t); fin(); });
    } catch { clearTimeout(t); fin(); }
  });
  return true;
}

/** 等端口真正 down 掉（关浏览器后进程退出要几百 ms，没退干净就启新实例会「假成功」）。 */
async function waitDown(port, ms = 9000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (!(await isUp(port))) return true;
    await sleep(250);
  }
  return !(await isUp(port));
}

/** 把页面窗口提到最前（headless 下无效；有头时让用户一眼看到）。 */
export async function bringToFront(port) {
  // ① CDP 层：把标签页提到该窗口的最前
  try {
    const list = await (await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(1500) })).json();
    const page = (list || []).find((t) => t.type === "page" && t.webSocketDebuggerUrl);
    if (page) {
      await new Promise((resolve) => {
        let done = false;
        const fin = () => { if (!done) { done = true; resolve(); } };
        const t = setTimeout(fin, 2000);
        const ws = new WebSocket(page.webSocketDebuggerUrl);
        ws.addEventListener("open", () => { try { ws.send(JSON.stringify({ id: 1, method: "Page.bringToFront" })); } catch { /* */ } });
        ws.addEventListener("message", () => { clearTimeout(t); fin(); try { ws.close(); } catch { /* */ } });
        ws.addEventListener("error", () => { clearTimeout(t); fin(); });
        ws.addEventListener("close", () => { clearTimeout(t); fin(); });
      });
    }
  } catch { /* ignore */ }

  // ② 操作系统层：Page.bringToFront 只能把标签页提到「它所在窗口」的最前，
  //    窗口本身仍被别的窗口盖住。必须用 Win32 把这个窗口真的浮到桌面最上层。
  //    （本机 DSH/Edge 抢焦点会失败，所以走 topmost→notopmost，不需要抢前台焦点。）
  const r = await raiseWindowViaPowerShell(port);
  return Boolean(r && r.ok);
}

function runPwsh(script, args) {
  return new Promise((resolve) => {
    try {
      const ps = join(dirname(fileURLToPath(import.meta.url)), script);
      const child = spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps, ...args], {
        stdio: ["ignore", "pipe", "ignore"],
        windowsHide: true,
      });
      let out = "";
      child.stdout.on("data", (c) => { out += String(c); });
      const t = setTimeout(() => { try { child.kill(); } catch { /* */ } resolve({ ok: false, out, timeout: true }); }, 15000);
      child.on("close", () => { clearTimeout(t); resolve({ ok: true, out: out.trim() }); });
      child.on("error", () => { clearTimeout(t); resolve({ ok: false, out }); });
    } catch (e) {
      resolve({ ok: false, out: String((e && e.message) || e) });
    }
  });
}

/**
 * 用 PowerShell `Start-Process -WindowStyle Normal` 拉起可见浏览器。
 * 不能用 node spawn：DSH host 进程自身可能带 SW_HIDE 的 STARTUPINFO，子进程继承后
 * Chromium 建出的第一个窗口是隐藏的（IsWindowVisible=false），用户既看不见也点不到。
 */
async function launchVisibleViaPowerShell(port, url) {
  const r = await runPwsh("launch-visible.ps1", [
    "-Port", String(port),
    "-Profile", portProfile(port),
    "-Url", url,
    "-Pos", VISIBLE_POS,
  ]);
  return { out: r.out, ok: /^launched:/m.test(r.out || "") };
}

function raiseWindowViaPowerShell(port) {
  return runPwsh("raise-window.ps1", ["-Port", String(port)]).then((r) => ({ ...r, ok: /^raised:/m.test(r.out || "") }));
}

/** 有头窗口的落点：刻意给一个屏幕内的位置，避免沿用 profile 里上次存的屏幕外坐标。 */
const VISIBLE_POS = process.env.DOUBAO_VISIBLE_POS || "120,80";

/**
 * 打开「可见」浏览器（重新登录 / 人工校验用）：先把已有实例优雅关掉，
 * 再用同一 profile 起一个**屏幕内**的正常窗口（用户能扫码、能点验证码）。
 *
 * 三个必须做对的点：
 * 1. 关掉旧实例必须等它真的退出 —— 同一 user-data-dir 二次启动只会给老进程开个新标签，
 *    参数全被忽略，看起来 ok 其实窗口还是无头/屏幕外。
 * 2. 显式给 --window-position，否则 Chromium 会复用 profile 里保存的窗口位置，
 *    上次若落在 -32000 就还是看不见。
 * 3. 起来后 Page.bringToFront，避免窗口被别的窗口盖住。
 */
export async function openVisible(port, url = "https://www.doubao.com/chat/") {
  try { if (await isUp(port)) await closeBrowser(port); } catch { /* ignore */ }
  if (!(await waitDown(port))) {
    // 再关一次（有时首个 Browser.close 落在启动竞态里），仍不行就明确报错，别给假成功
    try { await closeBrowser(port); } catch { /* ignore */ }
    if (!(await waitDown(port, 6000))) {
      return { ok: false, message: `端口 ${port} 上的旧浏览器没退出，新窗口无法显示（同一 profile 二次启动会被老进程吞掉）。请先手动关掉该窗口再重试。` };
    }
  }
  const exe = edgePath();
  if (!exe) return { ok: false, message: "找不到 msedge.exe" };
  // 必须走 PowerShell Start-Process -WindowStyle Normal：见 launchVisibleViaPowerShell 注释
  const launched = await launchVisibleViaPowerShell(port, url);
  if (!launched.ok) return { ok: false, message: `启动可见浏览器失败：${launched.out || "unknown"}` };
  for (let i = 0; i < 50; i++) {
    await sleep(500);
    if (await isUp(port)) {
      const shown = await verifyWindowVisible(port);
      await bringToFront(port);
      return { ok: true, windowVisible: shown };
    }
  }
  return { ok: false, message: `浏览器启动后 CDP ${port} 未就绪` };
}

/** 用 Win32 确认「有标题且可见」的窗口确实存在（防「假成功」：CDP 起来了但窗口是隐藏的）。 */
async function verifyWindowVisible(port) {
  const r = await runPwsh("probe-window.ps1", ["-Port", String(port)]);
  return /^visible:/m.test(r.out || "");
}

export function startIdleCloser({ ports, idleMs, log }) {
  const tick = Math.min(60000, Math.max(5000, Math.floor(idleMs / 3)));
  const timer = setInterval(async () => {
    for (const port of ports) {
      const lu = lastUsed(port);
      if (!lu) continue;
      if (Date.now() - lu > idleMs && (await isUp(port))) {
        const ok = await closeBrowser(port);
        const rec = state.get(port) || {};
        rec.lastUsedAt = 0;
        state.set(port, rec);
        if (log) log(`[doubao-browser] 端口 ${port} 空闲超过 ${Math.round(idleMs / 1000)}s，已优雅关闭浏览器（${ok ? "ok" : "skip"}）`);
      }
    }
  }, tick);
  if (timer.unref) timer.unref();
  return timer;
}
