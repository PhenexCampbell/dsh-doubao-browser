window.__ModuleLoader__.load({
  id: 'dsh-doubao-browser',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const useState = React.useState;
    const useEffect = React.useEffect;
    const useCallback = React.useCallback;
    const useRef = React.useRef;
    const BASE = '/plugins/dsh-doubao-browser';
    /* 账号端口列表存在浏览器 localStorage，加/删立刻生效，不需要重启 DSH。
       宿主侧的 storages/dsh-doubao-browser/accounts.json 只在下次启动时作为初值。 */
    const PORTS_KEY = 'dbb.ports';
    function readLocalPorts() {
      try {
        const raw = window.localStorage && window.localStorage.getItem(PORTS_KEY);
        if (raw) {
          const arr = JSON.parse(raw);
          const out = [];
          for (const v of Array.isArray(arr) ? arr : []) {
            const n = Number(v);
            if (Number.isInteger(n) && n >= 9000 && n <= 65000 && out.indexOf(n) < 0) out.push(n);
          }
          if (out.length) return out.sort((a, b) => a - b);
        }
      } catch { /* ignore */ }
      return [9335, 9336];
    }
    function writeLocalPorts(ports) { try { window.localStorage.setItem(PORTS_KEY, JSON.stringify(ports)); } catch { /* ignore */ } }

    const css = {
      page: { padding: '18px 20px 28px', color: 'var(--dsw-alias-label-primary)', fontSize: 13, maxWidth: 1080, margin: '0 auto', width: '100%', boxSizing: 'border-box' },
      header: { display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 4, flexWrap: 'wrap' },
      title: { fontWeight: 700, fontSize: 17 },
      subtitle: { color: 'var(--dsw-alias-label-secondary)', fontSize: 12 },
      count: { marginLeft: 'auto', color: 'var(--dsw-alias-label-secondary)', fontSize: 12 },
      stats: { display: 'flex', gap: 10, margin: '10px 0 4px', flexWrap: 'wrap' },
      stat: { flex: '0 0 auto', padding: '8px 14px', borderRadius: 10, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-1)' },
      statN: { fontSize: 18, fontWeight: 700 },
      statL: { fontSize: 11, color: 'var(--dsw-alias-label-secondary)' },
      form: { display: 'flex', gap: 8, alignItems: 'center', margin: '12px 0 6px', flexWrap: 'wrap', padding: 12, borderRadius: 12, border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-1)' },
      input: { flex: '1 1 360px', minWidth: 200, height: 34, padding: '0 12px', border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 8, background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)', outline: 'none', fontSize: 13 },
      select: { height: 34, padding: '0 8px', borderRadius: 8, border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)', fontSize: 13 },
      btn: (primary, disabled) => ({ height: 34, padding: '0 16px', borderRadius: 8, cursor: disabled ? 'default' : 'pointer', fontSize: 13, border: primary ? 'none' : '1px solid var(--dsw-alias-border-l2)', background: primary ? '#1890ff' : 'transparent', color: primary ? '#fff' : 'var(--dsw-alias-label-primary)', opacity: disabled ? 0.6 : 1 }),
      btnSm: (disabled) => ({ height: 28, padding: '0 10px', borderRadius: 7, cursor: disabled ? 'default' : 'pointer', fontSize: 12, border: '1px solid var(--dsw-alias-border-l2)', background: 'transparent', color: 'var(--dsw-alias-label-primary)', opacity: disabled ? 0.6 : 1 }),
      status: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)', minHeight: 18, margin: '2px 0 12px' },
      statusTone: (tone) => ({ fontSize: 12, minHeight: 18, margin: '2px 0 12px', fontWeight: tone === 'ok' || tone === 'err' ? 600 : 400, color: tone === 'err' ? '#e5484d' : tone === 'ok' ? '#1a9d5a' : 'var(--dsw-alias-label-secondary)' }),
      toast: (tone) => ({ position: 'fixed', left: '50%', bottom: 26, transform: 'translateX(-50%)', zIndex: 9998, maxWidth: 'min(660px, 86vw)', padding: '10px 20px', borderRadius: 999, fontSize: 13, lineHeight: 1.5, fontWeight: 600, textAlign: 'center', whiteSpace: 'pre-wrap', pointerEvents: 'none', color: '#fff', background: tone === 'err' ? '#c93a3f' : tone === 'ok' ? '#17855a' : '#33343a', boxShadow: '0 10px 34px rgba(0,0,0,0.4)' }),
      acctWrap: { margin: '6px 0 16px', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 12, overflow: 'hidden' },
      acctRow: { display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderTop: '1px solid var(--dsw-alias-border-l1)', flexWrap: 'wrap' },
      acctOn: { background: 'rgba(24,144,255,0.09)' },
      badge: { fontSize: 11, color: '#1890ff', border: '1px solid rgba(24,144,255,0.45)', borderRadius: 6, padding: '0 6px', lineHeight: '18px', whiteSpace: 'nowrap' },
      dot: (on) => ({ width: 8, height: 8, borderRadius: 4, background: on ? '#22c55e' : '#9ca3af', display: 'inline-block', marginRight: 6 }),
      acctName: { fontWeight: 600, minWidth: 90 },
      small: { color: 'var(--dsw-alias-label-secondary)', fontSize: 12 },
      grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 14 },
      card: { position: 'relative', borderRadius: 12, overflow: 'hidden', border: '1px solid var(--dsw-alias-border-l1)', background: 'var(--dsw-alias-bg-layer-2)' },
      img: { display: 'block', width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', background: 'var(--dsw-alias-bg-base)' },
      cap: { padding: '8px 10px', fontSize: 12, lineHeight: 1.4 },
      capPrompt: { color: 'var(--dsw-alias-label-primary)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' },
      meta: { color: 'var(--dsw-alias-label-secondary)', marginTop: 4, display: 'flex', justifyContent: 'space-between', gap: 6 },
      del: { position: 'absolute', top: 8, right: 8, width: 24, height: 24, borderRadius: 12, border: 'none', background: 'rgba(0,0,0,0.55)', color: '#fff', cursor: 'pointer', fontSize: 15, lineHeight: '24px', padding: 0 },
      empty: { color: 'var(--dsw-alias-label-secondary)', fontSize: 12, padding: '18px 0' },
      ovMask: { position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, backdropFilter: 'blur(2px)' },
      ovBox: { position: 'relative', display: 'flex', flexDirection: 'column', background: '#1b1c1f', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, boxShadow: '0 18px 60px rgba(0,0,0,0.6)', width: 'min(880px, 88vw)', maxHeight: '84vh', overflow: 'hidden' },
      ovClose: { position: 'absolute', top: 8, right: 8, zIndex: 2, width: 30, height: 30, borderRadius: 15, border: '1px solid rgba(255,255,255,0.22)', background: 'rgba(255,255,255,0.1)', color: '#fff', cursor: 'pointer', fontSize: 15, lineHeight: '28px', padding: 0 },
      ovTop: { display: 'flex', alignItems: 'center', gap: 10, padding: '10px 46px 10px 14px', color: '#fff', fontSize: 12, flex: '0 0 auto', borderBottom: '1px solid rgba(255,255,255,0.09)' },
      ovPrompt: { flex: '1 1 auto', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', opacity: 0.9 },
      ovBody: { flex: '0 1 auto', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', minHeight: 0, padding: '10px 12px' },
      ovImg: { maxWidth: '100%', maxHeight: 'calc(84vh - 168px)', objectFit: 'contain', borderRadius: 8, background: '#000', display: 'block' },
      ovBar: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '8px 14px 10px', flexWrap: 'wrap', flex: '0 0 auto' },
      ovBtn: (primary) => ({ height: 32, padding: '0 14px', borderRadius: 8, cursor: 'pointer', fontSize: 12, border: primary ? 'none' : '1px solid rgba(255,255,255,0.28)', background: primary ? '#1890ff' : 'rgba(255,255,255,0.08)', color: '#fff' }),
      ovIcon: { position: 'absolute', top: '50%', transform: 'translateY(-50%)', width: 40, height: 64, borderRadius: 10, border: 'none', background: 'rgba(255,255,255,0.1)', color: '#fff', fontSize: 22, cursor: 'pointer', lineHeight: 1 },
      ovMeta: { color: 'rgba(255,255,255,0.55)', fontSize: 11, padding: '0 14px 10px', textAlign: 'center', flex: '0 0 auto' },
    };

    const p2 = (n) => String(n).padStart(2, '0');
    function fmtTime(ms) { if (!ms) return '—'; const d = new Date(ms); return `${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`; }
    function dayKey(ms) { const d = new Date(ms); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; }

    function View() {
      const [items, setItems] = useState([]);
      const [accounts, setAccounts] = useState([]);
      const [browsers, setBrowsers] = useState([]);
      /* 上次选的账号记在 localStorage，刷新后不再永远回到第一个 */
      const [port, setPort] = useState(() => { try { const v = Number(window.localStorage.getItem('dbb.port')); return v > 0 ? v : 9335; } catch { return 9335; } });
      const pickPort = useCallback((p) => {
        setPort(p);
        try { window.localStorage.setItem('dbb.port', String(p)); } catch { /* ignore */ }
        /* 顺手把这个选择同步给「角色生成器」(127.0.0.1:3211)，让它出图也用同一个号；它没开就算了 */
        try { fetch('http://127.0.0.1:3211/api/doubao-port', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ port: p }) }).catch(() => {}); } catch { /* ignore */ }
      }, []);
      /* 账号列表（端口）—— 面板上可自增自删，存 localStorage */
      const [portList, setPortList] = useState(readLocalPorts);
      const [prompt, setPrompt] = useState('');
      const [busy, setBusy] = useState('');
      const [msg, setMsg] = useState('');
      const [tone, setTone] = useState('');
      const [toast, setToast] = useState(null);
      const toastTimer = useRef(0);
      const showToast = useCallback((text, tk) => {
        setToast({ text, tone: tk || '' });
        try { clearTimeout(toastTimer.current); } catch { /* ignore */ }
        toastTimer.current = setTimeout(() => setToast(null), tk === 'err' ? 7000 : 3500);
      }, []);
      useEffect(() => () => { try { clearTimeout(toastTimer.current); } catch { /* ignore */ } }, []);
      const el = (t0) => `${((Date.now() - t0) / 1000).toFixed(1)}s`;
      const [view, setView] = useState(null); // 大图预览的下标，null = 关闭

      const load = useCallback(() => {
        fetch(`${BASE}/api/gallery`, { headers: { accept: 'application/json' } }).then((r) => r.json()).then((j) => { if (j && j.ok) setItems((j.items || []).slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))); }).catch(() => {});
        fetch(`${BASE}/api/accounts`, { headers: { accept: 'application/json' } }).then((r) => r.json()).then((j) => { if (j && j.ok) setAccounts(j.accounts || []); }).catch(() => {});
        fetch(`${BASE}/api/browser`, { headers: { accept: 'application/json' } }).then((r) => r.json()).then((j) => { if (j && j.ok) setBrowsers(j.browsers || []); }).catch(() => {});
      }, []);
      useEffect(() => { load(); }, [load]);

      const tk = dayKey(Date.now());
      const total = items.length;
      const today = items.filter((it) => dayKey(it.createdAt) === tk).length;
      /* 画廊里 account 存的是「端口 9335」，界面标签是「账号 9335」——两种都认，否则统计恒为 0 */
      const acctStat = (label, p) => { const keys = [label, `端口 ${p}`, `账号 ${p}`]; const l = items.filter((it) => keys.indexOf(it.account) >= 0); return { total: l.length, today: l.filter((it) => dayKey(it.createdAt) === tk).length }; };
      const lastUsedOf = (p) => { const b = browsers.find((x) => x.port === p); return b ? b.lastUsedAt : 0; };
      const reachableOf = (p) => { const a = accounts.find((x) => x.port === p); const b = browsers.find((x) => x.port === p); return (a && a.reachable) || (b && b.reachable) || false; };

      /* 当前选的号掉线时自动挪到还活着的那个（只在有账号状态后跑） */
      useEffect(() => {
        if (!accounts.length && !browsers.length) return;
        if (reachableOf(port)) return;
        const alt = accounts.find((a) => a.port !== port && reachableOf(a.port));
        if (alt) pickPort(alt.port);
      }, [accounts, browsers]); // eslint-disable-line react-hooks/exhaustive-deps

      /* 手动切换账号：点一下就定住（写 localStorage），刷新也不丢 */
      const onPick = useCallback((p, label) => { pickPort(p); setMsg(`已切换到「${label}」，下次生成就用这个号`); }, [pickPort]);

      /* 新增账号：拿一个空闲端口加进列表（存 localStorage），再拉起浏览器扫码登录 */
      const onAddAcct = useCallback(() => {
        const cur = portList || [];
        let p = 9335;
        const used = new Set(cur);
        while (used.has(p)) p += 1;
        const nx = cur.concat([p]).sort((a, b) => a - b);
        setPortList(nx);
        writeLocalPorts(nx);
        setBusy('add');
        setMsg(`已新增账号 ${p}，正在弹出浏览器，扫二维码登录豆包即可`);
        fetch(`${BASE}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ port: p }) })
          .then((r) => r.json()).then((k) => { if (!k || !k.ok) setMsg(`账号 ${p} 已加入列表，但浏览器没弹出来：${(k && k.message) || ''}，可点该行的「重新登录」重试`); })
          .catch((e) => setMsg(`账号 ${p} 已加入列表，但弹浏览器失败：${e && e.message ? e.message : e}`))
          .finally(() => setBusy(''));
      }, [portList]);

      /* 删除账号：只从列表移除，浏览器 profile 目录保留（登录态还在，加回来能直接用） */
      const onRemoveAcct = useCallback((p, label) => {
        const cur = portList || [];
        if (cur.length <= 1) { setMsg('至少要留一个账号'); return; }
        if (!window.confirm(`确定从列表删除「${label}」？\n\n只移除这个账号，浏览器 profile 目录会保留；以后再加回来，登录态还在。`)) return;
        const nx = cur.filter((x) => x !== p);
        setPortList(nx);
        writeLocalPorts(nx);
        setMsg(`已从列表删除「${label}」`);
        if (port === p && nx.length) pickPort(nx[0]);
      }, [portList, port, pickPort]);

      const onGenerate = useCallback(() => {
        const p = prompt.trim(); if (!p || busy) return;
        const t0 = Date.now();
        setBusy('gen'); setTone(''); setMsg('生成中…（真实浏览器出图，约 20–60 秒）');
        fetch(`${BASE}/api/generate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: p, port }) })
          .then((r) => r.json()).then((j) => {
            if (j && j.ok) {
              const it = j.item || {}; const tp = j.timing || {};
              const parts = [`${tp.total != null ? (tp.total / 1000).toFixed(1) : el(t0)}s`];
              if (it.width && it.height) parts.push(`${it.width}×${it.height}`);
              if (it.account) parts.push(it.account);
              const t = `已出图 ✓ 用时 ${parts.join(' · ')}`;
              setTone('ok'); setMsg(t); showToast(t, 'ok'); setPrompt(''); load(); return;
            }
            const why = String((j && (j.message || j.reason)) || '未知');
            const limited = /上限|限额|额度|次数.{0,6}(用完|已达|不足)|今日.{0,8}(上限|用完)/.test(why);
            const alt = accounts.find((a) => a.port !== port);
            if (limited && alt) { pickPort(alt.port); const t = `失败：${why}　→ 这个号额度用完了，已自动切到「${alt.label}」，再点一次「生成」即可`; setTone('err'); setMsg(t); showToast(t, 'err'); return; }
            const t = `失败（${el(t0)}）：${why}`;
            setTone('err'); setMsg(t); showToast(t, 'err');
          })
          .catch((e) => { const t = `失败（${el(t0)}）：${e && e.message ? e.message : e}`; setTone('err'); setMsg(t); showToast(t, 'err'); }).finally(() => setBusy(''));
      }, [prompt, port, busy, load, accounts, pickPort, showToast]);

      const onLogin = useCallback((p) => {
        setBusy('login' + p); setMsg(`正在为端口 ${p} 打开浏览器…`);
        fetch(`${BASE}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ port: p }) })
          .then((r) => r.json()).then((j) => setMsg(j && j.ok ? `已打开浏览器（端口 ${p}），请在弹出的窗口里扫码登录豆包，登录后回来点生成即可` : `打开失败：${(j && j.message) || ''}`))
          .catch((e) => setMsg(`失败：${e && e.message ? e.message : e}`)).finally(() => setBusy(''));
      }, []);

      const onVerify = useCallback((p) => {
        const t0 = Date.now();
        setBusy('verify' + p); setTone(''); setMsg(`已为端口 ${p} 打开浏览器并自动发起请求，请在弹出的窗口里完成人机校验…`);
        fetch(`${BASE}/api/verify`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ port: p, prompt: prompt.trim() || undefined }) })
          .then((r) => r.json()).then((j) => { if (j && j.ok) { const t = `校验通过并已出图 ✓ 用时 ${el(t0)}`; setTone('ok'); setMsg(t); showToast(t, 'ok'); setPrompt(''); load(); } else { const t = `未完成（${el(t0)}）：${(j && (j.message || j.reason)) || ''}`; setTone('err'); setMsg(t); showToast(t, 'err'); } })
          .catch((e) => { const t = `失败（${el(t0)}）：${e && e.message ? e.message : e}`; setTone('err'); setMsg(t); showToast(t, 'err'); }).finally(() => setBusy(''));
      }, [prompt, load, showToast]);

      const onDelete = useCallback((id) => {
        fetch(`${BASE}/api/gallery`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'remove', id }) }).then(() => load()).catch(() => {});
      }, [load]);

      /* 下载文件名：提示词前 40 字（去非法字符）+ 时间戳 */
      const fileNameOf = (it) => {
        const t = new Date(it.createdAt || Date.now());
        const stamp = `${t.getFullYear()}${p2(t.getMonth() + 1)}${p2(t.getDate())}-${p2(t.getHours())}${p2(t.getMinutes())}${p2(t.getSeconds())}`;
        const head = String(it.prompt || '豆包生图').replace(/[\\/:*?"<>|\r\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) || '豆包生图';
        return `${head}-${stamp}.png`;
      };
      /* 取图地址：att = DSH 附件库（模型接口出图），output = 本插件生成的文件 */
      const srcOf = (it) => (it && it.att)
        ? `${BASE}/api/image?h=${encodeURIComponent(it.att)}`
        : `${BASE}/api/image?f=${encodeURIComponent((it && it.output) || '')}`;
      const dlOf = (it) => (it && it.att)
        ? `${BASE}/api/download?h=${encodeURIComponent(it.att)}&name=${encodeURIComponent(fileNameOf(it))}`
        : `${BASE}/api/download?f=${encodeURIComponent((it && it.output) || '')}&name=${encodeURIComponent(fileNameOf(it))}`;
      const onDownload = useCallback((it) => {
        const a = document.createElement('a');
        a.href = dlOf(it);
        a.download = fileNameOf(it);
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
      }, []);

      /* 预览层：Esc 关闭、左右箭头切换 */
      const closeView = useCallback(() => setView(null), []);
      const stepView = useCallback((d) => setView((v) => {
        if (v == null || items.length === 0) return v;
        return (v + d + items.length) % items.length;
      }), [items.length]);
      useEffect(() => {
        if (view == null) return undefined;
        const onKey = (e) => {
          if (e.key === 'Escape') { e.preventDefault(); closeView(); }
          else if (e.key === 'ArrowLeft') { e.preventDefault(); stepView(-1); }
          else if (e.key === 'ArrowRight') { e.preventDefault(); stepView(1); }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, [view, closeView, stepView]);

      const list = (portList || []).map((p) => ({ port: p, label: `账号 ${p}`, reachable: !!reachableOf(p) }));

      return h('div', { style: css.page },
        h('div', { style: css.header },
          h('span', { style: css.title }, '🎨 豆包生图'),
          h('span', { style: css.subtitle }, '真实浏览器出图 · 多账号 · 自动记入画廊'),
          h('span', { style: css.count }, `${items.length} 张`),
        ),
        h('div', { style: css.stats },
          h('div', { style: css.stat }, h('div', { style: css.statN }, String(total)), h('div', { style: css.statL }, '累计生成')),
          h('div', { style: css.stat }, h('div', { style: css.statN }, String(today)), h('div', { style: css.statL }, '今日生成')),
          h('div', { style: css.stat }, h('div', { style: css.statN }, String(list.filter((a) => reachableOf(a.port)).length)), h('div', { style: css.statL }, '在线账号')),
        ),
        h('div', { style: css.form },
          h('input', { style: css.input, placeholder: '输入提示词，例如：一只橘猫坐在窗台上晒太阳，水彩风格', value: prompt, disabled: !!busy, onChange: (e) => setPrompt(e.target.value), onKeyDown: (e) => { if (e.key === 'Enter') onGenerate(); } }),
          h('select', { style: css.select, value: port, disabled: !!busy, onChange: (e) => pickPort(Number(e.target.value)) }, list.map((a) => h('option', { key: a.port, value: a.port }, `${a.label}${reachableOf(a.port) ? '' : '（未连）'}`))),
          h('button', { style: css.btnSm(!!busy || list.length < 2), disabled: !!busy || list.length < 2, title: '手动切换到下一个账号（记住选择）', onClick: () => { const i = list.findIndex((a) => a.port === port); const nx = list[(i + 1) % list.length] || list[0]; if (nx) onPick(nx.port, nx.label); } }, '⇄ 换号'),
          h('button', { style: css.btn(true, !!busy), disabled: !!busy, onClick: onGenerate }, busy === 'gen' ? '生成中…' : '生成'),
        ),
        h('div', { style: css.statusTone(tone) }, msg),
        toast ? h('div', { style: css.toast(toast.tone) }, toast.text) : null,

        h('div', { style: css.acctWrap }, list.map((a) => {
          const st = acctStat(a.label, a.port); const on = reachableOf(a.port); const lu = lastUsedOf(a.port); const cur = a.port === port;
          return h('div', { key: a.port, style: cur ? Object.assign({}, css.acctRow, css.acctOn) : css.acctRow },
            h('span', { style: css.acctName }, a.label),
            cur ? h('span', { style: css.badge }, '当前使用') : null,
            h('span', { style: css.small }, h('span', { style: css.dot(on) }), on ? '在线' : '未连'),
            h('span', { style: css.small }, `今日 ${st.today}`),
            h('span', { style: css.small }, `累计 ${st.total}`),
            h('span', { style: css.small }, `最后使用 ${fmtTime(lu)}`),
            h('span', { style: { marginLeft: 'auto', display: 'flex', gap: 8 } },
              h('button', { style: css.btnSm(!!busy || cur), disabled: !!busy || cur, title: '把出图账号切换到这个号（刷新后仍然记得）', onClick: () => onPick(a.port, a.label) }, cur ? '正在用' : '切换到这个号'),
              h('button', { style: css.btnSm(!!busy), disabled: !!busy, title: '拉起浏览器扫码登录（该账号 profile）', onClick: () => onLogin(a.port) }, busy === 'login' + a.port ? '打开中…' : '重新登录'),
              h('button', { style: css.btnSm(!!busy), disabled: !!busy, title: '打开浏览器自动发起请求，你完成人机校验后继续出图', onClick: () => onVerify(a.port) }, busy === 'verify' + a.port ? '等待校验…' : '人工校验'),
              h('button', { style: css.btnSm(!!busy), disabled: !!busy, title: '从这个列表移除该账号（浏览器 profile 目录保留）', onClick: () => onRemoveAcct(a.port, a.label) }, busy === 'rm' + a.port ? '删除中…' : '删除'),
            ),
          );
        }).concat([
          h('div', { key: '__add', style: Object.assign({}, css.acctRow, { alignItems: 'center' }) },
            h('span', { style: css.small }, '还要更多豆包号？加一个端口，用另一个号扫码登录就行。'),
            h('span', { style: { marginLeft: 'auto', display: 'flex', gap: 8 } },
              h('button', { style: css.btnSm(!!busy), disabled: !!busy, title: '用一个新的浏览器 profile 端口新增账号', onClick: onAddAcct }, busy === 'add' ? '新增中…' : '+ 新增账号'),
            ),
          ),
        ])),

        items.length === 0
          ? h('div', { style: css.empty }, '还没有绘图记录。生成后会自动记进画廊。')
          : h('div', { style: css.grid }, items.map((it, i) => h('div', { key: it.id, style: css.card },
              h('img', { style: Object.assign({}, css.img, { cursor: 'zoom-in' }), src: srcOf(it), alt: it.prompt || '图', loading: 'lazy', title: '点击看大图', onClick: () => setView(i) }),
              h('button', { style: css.del, title: '删除', onClick: () => { if (view != null) setView(null); onDelete(it.id); } }, '×'),
              h('div', { style: css.cap },
                h('div', { style: css.capPrompt, title: it.prompt || '' }, it.prompt || ''),
                h('div', { style: css.meta }, h('span', null, fmtTime(it.createdAt)), h('span', null, it.att ? '模型接口' : (it.account || (it.width && it.height ? `${it.width}×${it.height}` : '')))),
              ),
            ))),

        /* 大图预览层（居中对话框，尺寸受限，关闭按钮固定在框内右上角） */
        view != null && items[view]
          ? h('div', { style: css.ovMask, onClick: (e) => { if (e.target === e.currentTarget) closeView(); } },
              h('div', { style: css.ovBox, onClick: (e) => e.stopPropagation() },
                h('button', { style: css.ovClose, onClick: closeView, title: '关闭（Esc）' }, '✕'),
                h('div', { style: css.ovTop },
                  h('span', { style: css.ovPrompt, title: items[view].prompt || '' }, items[view].prompt || ''),
                  h('span', { style: { opacity: 0.65, flex: '0 0 auto' } }, `${view + 1} / ${items.length}`),
                ),
                h('div', { style: css.ovBody },
                  items.length > 1 ? h('button', { style: Object.assign({}, css.ovIcon, { left: 6 }), onClick: () => stepView(-1), title: '上一张（←）' }, '‹') : null,
                  h('img', { style: css.ovImg, src: srcOf(items[view]), alt: items[view].prompt || '图', onClick: (e) => e.stopPropagation() }),
                  items.length > 1 ? h('button', { style: Object.assign({}, css.ovIcon, { right: 6 }), onClick: () => stepView(1), title: '下一张（→）' }, '›') : null,
                ),
                h('div', { style: css.ovBar },
                  h('button', { style: css.ovBtn(true), onClick: () => onDownload(items[view]) }, '⬇ 下载'),
                  h('button', {
                    style: css.ovBtn(false),
                    onClick: () => { const w = window.open(srcOf(items[view]), '_blank'); if (w) w.focus(); },
                  }, '↗ 新标签打开'),
                  h('button', {
                    style: css.ovBtn(false),
                    title: '复制图片到剪贴板（可粘贴进任意程序）',
                    onClick: () => {
                      const src = `${location.origin}${srcOf(items[view])}`;
                      fetch(src).then((r) => r.blob()).then((blob) => navigator.clipboard.write([new ClipboardItem({ [blob.type || 'image/png']: blob })]))
                        .then(() => setMsg('已复制图片到剪贴板 ✓'))
                        .catch((e) => setMsg(`复制失败：${e && e.message ? e.message : e}（可用下载）`));
                    },
                  }, '⧉ 复制图片'),
                  h('button', { style: css.ovBtn(false), onClick: closeView }, '✕ 关闭'),
                ),
                h('div', { style: css.ovMeta }, `${fmtTime(items[view].createdAt)} · ${items[view].account || ''}${items[view].width ? ` · ${items[view].width}×${items[view].height}` : ''}`),
              ),
            )
          : null,
      );
    }

    function PanelIcon(props) {
      const edge = props && typeof props.size === 'number' && props.size > 0 ? props.size : 16;
      return h('span', { style: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: edge, height: edge, fontSize: Math.max(10, Math.round(edge * 0.72)), lineHeight: 1 }, 'aria-hidden': 'true' }, '🎨');
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        const slots = ctx.slots;
        if (!slots || typeof slots.inject !== 'function') { console.error('[dsh-doubao-browser] slots unavailable'); return; }
        const ds = [];
        const reg = (slot, opts, Comp) => { try { ds.push(slots.inject(slot, () => slots.register(opts, Comp))); } catch (e) { console.error('[dsh-doubao-browser] register ' + slot, e); } };
        // 会话顶部页签
        reg('conversation.view', { name: 'conversation.view', id: 'doubao-gallery', order: 20, label: () => '豆包生图' }, View);
        // 左侧边栏入口 + 主面板（两半 id/key 必须同名）
        reg('sidebar.panellist', { name: 'sidebar.panellist', id: 'doubao-browser', order: 6, label: '豆包生图' }, PanelIcon);
        reg('main', { name: 'main', key: 'doubao-browser', priority: 10 }, View);
        ctx.effect(() => () => { for (const d of ds) { try { d && d(); } catch { /* ignore */ } } });
      },
    };
  },
});
