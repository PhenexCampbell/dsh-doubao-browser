/**
 * 通过真实浏览器页面（CDP）让豆包出图。
 * 前提：Edge 以 --remote-debugging-port=<port> 启动且已登录豆包。
 * 返回 { ok:true, bytes, width, height, url } 或 { ok:false, kind, message }。
 */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function generateViaCdp({ port = 9335, prompt, timeoutMs = 170000, captchaWaitMs = 0 } = {}) {
  if (!prompt || !String(prompt).trim()) return { ok: false, kind: "empty-prompt", message: "提示词为空" };
  const text = String(prompt);

  let list;
  try {
    const r = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error(`http ${r.status}`);
    list = await r.json();
  } catch (e) {
    return { ok: false, kind: "no-browser", message: `连不上 CDP 端口 ${port}（该账号浏览器没起或未登录）：${e && e.message ? e.message : e}` };
  }

  const page = list.find((t) => t.type === "page" && /doubao\.com/.test(t.url || "")) || list.find((t) => t.type === "page");
  if (!page) return { ok: false, kind: "no-page", message: "浏览器里没有可用页面" };

  let ws;
  try {
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error("ws connect timeout")), 8000);
      ws.addEventListener("open", () => { clearTimeout(t); res(); }, { once: true });
      ws.addEventListener("error", () => { clearTimeout(t); rej(new Error("ws connect error")); }, { once: true });
    });
  } catch (e) {
    return { ok: false, kind: "no-browser", message: `连不上页面调试通道：${e && e.message ? e.message : e}` };
  }

  let id = 0;
  const pend = new Map();
  ws.addEventListener("message", (e) => {
    let m;
    try { m = JSON.parse(typeof e.data === "string" ? e.data : Buffer.from(e.data).toString("utf8")); } catch { return; }
    if (m.id && pend.has(m.id)) {
      const p = pend.get(m.id);
      pend.delete(m.id);
      if (m.error) p.reject(new Error(m.error.message || "cdp error"));
      else p.resolve(m.result);
    }
  });
  const send = (method, params = {}, opts = {}) =>
    new Promise((resolve, reject) => {
      const i = ++id;
      const t = setTimeout(() => { pend.delete(i); reject(new Error(`cdp timeout ${method}`)); }, opts.timeoutMs || 30000);
      pend.set(i, {
        resolve: (v) => { clearTimeout(t); resolve(v); },
        reject: (e) => { clearTimeout(t); reject(e); },
      });
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  const ev = async (expr) => {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true }, { timeoutMs: 20000 });
    if (r && r.exceptionDetails) return undefined;
    return r && r.result ? r.result.value : undefined;
  };

  try {
    await send("Page.enable").catch(() => {});
    await send("Runtime.enable").catch(() => {});
    await send("Page.bringToFront").catch(() => {});
    try { await send("Emulation.setFocusEmulationEnabled", { enabled: true }); } catch { /* older builds */ }

    const FIND_ED = `(()=>{const eds=[...document.querySelectorAll('[contenteditable="true"], textarea')].filter(e=>{const r=e.getBoundingClientRect();return r.width>40&&r.height>10&&r.top<window.innerHeight;}); if(!eds.length) return 'no'; eds[0].focus(); return 'ok';})()`;
    const focusOnce = async () => { let r = "no"; for (let i = 0; i < 15; i++) { r = await ev(FIND_ED); if (r === "ok") break; await sleep(1000); } return r; };
    // 先切到「图片生成」技能：页面可能默认停在「视频生成」，那样提示词会被做成视频。
    // 注意文案节点里带换行/空白，必须归一化后再比对（直接 trim 严格相等会一个都匹配不到）；
    // 且真正的按钮一般是它的 BUTTON 祖先，用「最短外层」的反向筛选取最内层再上溯。
    await ev(`(()=>{const norm=s=>(s||'').replace(/\\s+/g,'').trim();
      let c=[...document.querySelectorAll('*')].filter(x=>norm(x.textContent)==='图片生成');
      if(!c.length) return 'none';
      c=c.filter(x=>!c.some(y=>y!==x&&x.contains(y)));
      const t=c[c.length-1]; const btn=t.closest('button,[role="button"],[role="tab"]')||t;
      btn.click(); return 'ok';})()`);
    await sleep(1200);
    let ed = await focusOnce();
    if (ed !== "ok") {
      // 页面可能停在「我的创作」相册页、没有创作输入框 → 回主对话页重试
      await send("Page.navigate", { url: "https://www.doubao.com/chat/" }).catch(() => {});
      await sleep(5000);
      await send("Page.bringToFront").catch(() => {});
      ed = await focusOnce();
    }
    if (ed !== "ok") {
      const body = String((await ev("document.body.innerText.replace(/\\s+/g,' ').slice(0,200)")) || "");
      const captcha = /人机验证|安全验证|拖动滑块|滑块验证/.test(body);
      return { ok: false, kind: captcha ? "captcha" : "no-editor", message: captcha ? "页面在要求人机校验，请在弹出的浏览器窗口里手动完成后再试" : `找不到输入框（未登录/改版/拦截）。页面：${body}` };
    }

    await ev(`(()=>{const e=[...document.querySelectorAll('[contenteditable="true"], textarea')].filter(x=>{const r=x.getBoundingClientRect();return r.width>40&&r.height>10;})[0]; if(e){ if(e.tagName==='TEXTAREA'){e.value='';} else { const s=getSelection(); const r=document.createRange(); r.selectNodeContents(e); s.removeAllRanges(); s.addRange(r); document.execCommand('delete'); } return 'ok';} return 'no';})()`);
    await sleep(300);
    await send("Input.insertText", { text });
    await sleep(700);

    // 优先用真实 Enter 键提交（tiptap 输入框对 DOM click 不敏感，这是之前"文本留在输入框没发出去"的原因）
    await send("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
    await send("Input.dispatchKeyEvent", { type: "char", text: "\r", key: "Enter", unmodifiedText: "\r", windowsVirtualKeyCode: 13 });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Enter", code: "Enter", windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13 });
    await sleep(700);

    await ev(`(()=>{const vis=e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0;}; let bs=[...document.querySelectorAll('button')].filter(b=>vis(b)&&/^(生成|发送|Send|立即生成|生成图片)$/.test((b.innerText||'').trim())); if(!bs.length){bs=[...document.querySelectorAll('button')].filter(b=>vis(b)&&/生成|发送/.test((b.innerText||'').trim())&&!/图片生成/.test((b.innerText||'').trim()));} if(!bs.length){const svg=[...document.querySelectorAll('button')].filter(b=>vis(b)&&b.querySelector('svg')); svg.sort((a,b)=>b.getBoundingClientRect().x-a.getBoundingClientRect().x); if(svg.length) bs=[svg[0]];} if(!bs.length) return 'none'; bs[bs.length-1].click(); return 'clicked';})()`);

    const SRCQ = `JSON.stringify([...document.querySelectorAll('img')].map(i=>({s:i.currentSrc||i.src,w:i.naturalWidth,h:i.naturalHeight})).filter(x=>/byteimg/.test(x.s)))`;
    const before = new Set(((JSON.parse((await ev(SRCQ)) || "[]"))).map((x) => x.s));

    let found = null;
    let genClicked = false;
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      await sleep(3500);
      if ((await ev("/(人机验证|安全验证|拖动滑块|请完成.{0,4}验证|滑块验证)/.test(document.body.innerText)")) === true) {
        if (captchaWaitMs > 0) {
          // 人工校验模式：窗口必须真的显示在屏幕上（由 openVisible 保证），拉到前台后等用户过验证
          await send("Page.bringToFront").catch(() => {});
          const until = Date.now() + captchaWaitMs;
          while (Date.now() < until) {
            await sleep(2000);
            const still = await ev("/(人机验证|安全验证|拖动滑块|请完成.{0,4}验证|滑块验证)/.test(document.body.innerText)");
            if (still !== true) break;
          }
          continue;
        }
        await send("Page.bringToFront").catch(() => {});
        return { ok: false, kind: "captcha", message: "豆包弹出了人机校验。当前是无头窗口，没法手动点击——请点「人工校验」，届时会以**屏幕内的可见窗口**重开浏览器并发起一次生成，你过完验证后继续出图。" };
      }
      const g = await ev(`(()=>{const norm=s=>(s||'').replace(/\\s+/g,'').trim();
        const bs=[...document.querySelectorAll('button')].filter(b=>norm(b.innerText)==='生成'&&b.getBoundingClientRect().width>0);
        if(bs.length){bs[bs.length-1].click(); return 'clicked';} return 'no';})()`);
      if (g === "clicked" && !genClicked) genClicked = true;
      const arr = (JSON.parse((await ev(SRCQ)) || "[]")).filter((x) => !before.has(x.s) && x.w >= 480 && x.s.indexOf("/rc/icon/") < 0);
      if (arr.length) { arr.sort((a, b) => b.w * b.h - a.w * a.h); found = arr[0]; break; }
      const tail = String((await ev("document.body.innerText.replace(/\\s+/g,' ').slice(-160)")) || "");
      if (/很抱歉|无法直接生成|生成失败|没办法/.test(tail)) return { ok: false, kind: "refused", message: tail };
    }
    if (!found) return { ok: false, kind: "timeout", message: `等待出图超时（${Math.round(timeoutMs / 1000)}s），可能是 headless 被降级或页面改版` };

    const resp = await fetch(found.s);
    if (!resp.ok) return { ok: false, kind: "download-failed", message: `下载图片失败 http ${resp.status}` };
    const bytes = Buffer.from(await resp.arrayBuffer());
    return { ok: true, bytes, width: found.w, height: found.h, url: found.s };
  } catch (e) {
    return { ok: false, kind: "error", message: String((e && e.message) || e) };
  } finally {
    try { ws.close(); } catch { /* closed */ }
  }
}
