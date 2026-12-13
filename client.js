window.__ModuleLoader__.load({
  id: 'dsh-doubao-browser',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const useState = React.useState;
    const useEffect = React.useEffect;
    const useCallback = React.useCallback;
    const BASE = '/plugins/dsh-doubao-browser';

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
      acctWrap: { margin: '6px 0 16px', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 12, overflow: 'hidden' },
      acctRow: { display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderTop: '1px solid var(--dsw-alias-border-l1)', flexWrap: 'wrap' },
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
      const [port, setPort] = useState(9335);
      const [prompt, setPrompt] = useState('');
      const [busy, setBusy] = useState('');
      const [msg, setMsg] = useState('');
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
      const acctStat = (label) => { const l = items.filter((it) => it.account === label); return { total: l.length, today: l.filter((it) => dayKey(it.createdAt) === tk).length }; };
      const lastUsedOf = (p) => { const b = browsers.find((x) => x.port === p); return b ? b.lastUsedAt : 0; };
      const reachableOf = (p) => { const a = accounts.find((x) => x.port === p); const b = browsers.find((x) => x.port === p); return (a && a.reachable) || (b && b.reachable) || false; };

      const onGenerate = useCallback(() => {
        const p = prompt.trim(); if (!p || busy) return;
        setBusy('gen'); setMsg('生成中…（真实浏览器出图，约 20–60 秒）');
        fetch(`${BASE}/api/generate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: p, port }) })
          .then((r) => r.json()).then((j) => { if (j && j.ok) { setMsg('已出图 ✓'); setPrompt(''); load(); } else setMsg(`失败：${(j && (j.message || j.reason)) || '未知'}`); })
          .catch((e) => setMsg(`失败：${e && e.message ? e.message : e}`)).finally(() => setBusy(''));
      }, [prompt, port, busy, load]);

      const onLogin = useCallback((p) => {
        setBusy('login' + p); setMsg(`正在为端口 ${p} 打开浏览器…`);
        fetch(`${BASE}/api/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ port: p }) })
          .then((r) => r.json()).then((j) => setMsg(j && j.ok ? `已打开浏览器（端口 ${p}），请在弹出的窗口里扫码登录豆包，登录后回来点生成即可` : `打开失败：${(j && j.message) || ''}`))
          .catch((e) => setMsg(`失败：${e && e.message ? e.message : e}`)).finally(() => setBusy(''));
      }, []);

      const onVerify = useCallback((p) => {
        setBusy('verify' + p); setMsg(`已为端口 ${p} 打开浏览器并自动发起请求，请在弹出的窗口里完成人机校验…`);
        fetch(`${BASE}/api/verify`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ port: p, prompt: prompt.trim() || undefined }) })
          .then((r) => r.json()).then((j) => { if (j && j.ok) { setMsg('校验通过并已出图 ✓'); setPrompt(''); load(); } else setMsg(`未完成：${(j && (j.message || j.reason)) || ''}`); })
          .catch((e) => setMsg(`失败：${e && e.message ? e.message : e}`)).finally(() => setBusy(''));
      }, [prompt, load]);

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

      const list = accounts.length ? accounts : [{ port: 9335, label: '账号 9335', reachable: false }, { port: 9336, label: '账号 9336', reachable: false }];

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
          h('select', { style: css.select, value: port, disabled: !!busy, onChange: (e) => setPort(Number(e.target.value)) }, list.map((a) => h('option', { key: a.port, value: a.port }, `${a.label}${reachableOf(a.port) ? '' : '（未连）'}`))),
          h('button', { style: css.btn(true, !!busy), disabled: !!busy, onClick: onGenerate }, busy === 'gen' ? '生成中…' : '生成'),
        ),
        h('div', { style: css.status }, msg),

        h('div', { style: css.acctWrap }, list.map((a) => {
          const st = acctStat(a.label); const on = reachableOf(a.port); const lu = lastUsedOf(a.port);
          return h('div', { key: a.port, style: css.acctRow },
            h('span', { style: css.acctName }, a.label),
            h('span', { style: css.small }, h('span', { style: css.dot(on) }), on ? '在线' : '未连'),
            h('span', { style: css.small }, `今日 ${st.today}`),
            h('span', { style: css.small }, `累计 ${st.total}`),
            h('span', { style: css.small }, `最后使用 ${fmtTime(lu)}`),
            h('span', { style: { marginLeft: 'auto', display: 'flex', gap: 8 } },
              h('button', { style: css.btnSm(!!busy), disabled: !!busy, title: '拉起浏览器扫码登录（该账号 profile）', onClick: () => onLogin(a.port) }, busy === 'login' + a.port ? '打开中…' : '重新登录'),
              h('button', { style: css.btnSm(!!busy), disabled: !!busy, title: '打开浏览器自动发起请求，你完成人机校验后继续出图', onClick: () => onVerify(a.port) }, busy === 'verify' + a.port ? '等待校验…' : '人工校验'),
            ),
          );
        })),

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
