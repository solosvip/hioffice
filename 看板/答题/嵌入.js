/* 嵌在看板「查看」面板里的问答台网页：只露出一件事。题目、选项、草稿、提交都是问答台自己的代码在办，这里只做：
   1. 只把这一件事的数据交给它：别的事根本不进页面，⌘↵ 这些快捷键也就交不到看不见的事上；
   2. 不响铃、不弹提醒（看板自己会叫），固定浅色；
   3. 交成了、这件没了、内容高矮、要放大看原型、按了 Esc、草稿变了，告诉外面的看板（原型/办公楼/office/answer.js）。
   这段在问答台自己的脚本之前跑（它们在 <body> 末尾）。认的是问答台的接口地址和几个类名，问答台改了名字只影响这一层。 */
(() => {
  const 号 = new URLSearchParams(location.search).get('one') || '';
  const 看板 = location.ancestorOrigins?.[0] || '*';
  const 说 = (事, 带 = {}) => { if (parent !== window) parent.postMessage({ hioffice: '答题', 号, 事, ...带 }, 看板); };

  /* —— 草稿各记各的 ——
     问答台把填到一半的都记在一个名字下，不在待处理里的事会被它清掉；这一页只认得一件事，不分开就会清掉别的事的 */
  const 草稿 = '问答台草稿';
  for (const 名 of ['getItem', 'setItem', 'removeItem']) {
    const 原 = Storage.prototype[名];
    Storage.prototype[名] = function (k, ...余) {
      if (k !== 草稿) return 原.call(this, k, ...余);
      if (名 === 'setItem') 说('草稿', { 值: 余[0] });
      return 原.call(this, `${草稿}·${号}`, ...余);
    };
  }
  // Mac 应用（WebKit）里，嵌进来的网页（端口不同）存的东西只在内存，退出应用就没了；看板那一页的留得住。
  // 所以看板替这里存一份，建这一页时经 window.name 带回来：只在自己这边什么都没有时用
  if (window.name.startsWith('{') && localStorage.getItem(草稿) === null) localStorage.setItem(草稿, window.name);
  let 扫过 = false;
  function 扫旧草稿(等着的) {
    if (扫过) return;
    扫过 = true;
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(`${草稿}·`) && !等着的.has(k.slice(草稿.length + 1))) localStorage.removeItem(k);
    }
  }

  /* —— 固定浅色：看板是浅色的 —— */
  const 浅 = () => { delete document.documentElement.dataset.theme; };
  浅();
  new MutationObserver(浅).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  /* —— 数据：只给这一件 —— */
  let 看过 = false, 在等 = false, 交了 = false, 通 = true;
  const 连 = (好) => { if (好 !== 通) { 通 = 好; 说('连', { 通 }); } };
  const 原取 = window.fetch.bind(window);
  const 换身 = async (回, 改) => new Response(JSON.stringify(改(await 回.json())), { status: 回.status, headers: { 'Content-Type': 'application/json' } });
  // 本机网址的原型，问答台另开一个口转给网页好钉批注；那个口里的批注脚本认不得这里多套的一层。去掉它，直接开原网址，批注按屏幕位置记
  const 不绕 = (单) => ({ ...单, 卡片: 单.卡片.map((c) => (c.选项 ? { ...c, 选项: c.选项.map(({ 代理, ...o }) => o) } : c)) });
  function 只这件(d) {
    扫旧草稿(new Set(d.待处理.map((b) => b.号)));
    const 件 = d.待处理.filter((b) => b.号 === 号).map(不绕);
    看过 = true;
    在等 = 件.length > 0;
    return { ...d, 待处理: 件, 项目: d.项目.filter((p) => 件.some((b) => b.项目 === p.名)), 已提交: d.已提交.filter((x) => x.号 === 号),
      在等: 件.filter((b) => b.在等).length, 进度: [], 设置: { ...d.设置, 提醒: '静音' } };
  }
  window.fetch = async (址, 项) => {
    const 路 = new URL(址, location.href).pathname;
    const 交 = /^\/api\/(submit|ask)\/(.+)$/.exec(路);
    if (交 && 交[2] !== 号) return new Response(JSON.stringify({ 错: '这里只能交打开着的这一件' }), { status: 403 });
    let 回;
    try { 回 = await 原取(址, 项); } catch (e) { 连(false); throw e; }
    if (路 === '/api/state') { 连(回.ok); if (回.ok) return 换身(回, 只这件); }
    if (路.startsWith('/api/item/') && 回.ok) return 换身(回, (d) => ({ ...d, 单子: 不绕(d.单子) }));
    if (交?.[1] === 'submit' && 回.ok) { 交了 = true; 换成('交了'); 说('交了'); }
    return 回;
  };

  /* —— 实时推送：面板收起来时断开，打开再连 —— */
  const 原推 = window.EventSource;
  let 推 = null, 藏着 = false, 见过 = false;
  window.EventSource = class extends 原推 {
    constructor(...a) {
      super(...a);
      推 = this;
      this.addEventListener('断了', () => 连(false));
      this.addEventListener('通了', () => 连(true));
    }
  };

  /* —— 整块换成一句话 —— */
  const 话 = {
    交了: ['交出去了', 'AI 会自己收到，接着干活'],
    没了: ['这件刚在问答台里答掉了', '不用再答了'],
    撤了: ['AI 撤回了这件事', '不用答了'],
    找不到: ['找不到这件事了', '可能是太久以前的，或者已经删掉了'],
  };
  let 牌 = null;
  function 换成(状态, 哪句 = 状态) {
    document.body.dataset.hio = 状态;
    if (!话[哪句]) return;
    牌 ||= document.body.appendChild(Object.assign(document.createElement('div'), { className: 'hio-card' }));
    const 图 = 状态 === '找不到' ? '<path d="M12 8v5"/><path d="M12 16.5h.01"/>' : '<path d="M20 6 9 17l-5-5"/>';
    牌.innerHTML = `<i><svg viewBox="0 0 24 24">${图}</svg></i><b>${话[哪句][0]}</b><span>${话[哪句][1]}</span>`;
    量();
  }

  /* —— 这一件现在是什么情况：问答台每重画一次看一眼 —— */
  let 查着 = false, 好过 = false, 摆过 = false;   // 摆过：当时的回答只让问答台摆一次，它每重画一次都会叫到这里
  const 报好 = () => { if (!好过) { 好过 = true; 说('好了'); } };
  async function 看着办() {
    if (!看过 || 交了 || 查着) return;
    const 列表 = document.getElementById('feedIn');
    if (在等) {
      见过 = true;
      摆过 = false;
      delete document.body.dataset.hio;
      if (列表.querySelector('.batch')) 报好();
      return;
    }
    if (摆过) {
      if (列表.querySelector('.batch.ro')) 报好();
      return;
    }
    查着 = true;
    const 件 = await 原取(`/api/item/${号}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    查着 = false;
    if (在等) return;
    const 撤了 = 件?.状态 === '已撤回';
    if (见过) {                                            // 正看着的时候没的：说一声，外面把面板收掉
      见过 = false;
      换成('没了', 撤了 ? '撤了' : '没了');
      说('没了', { 原因: 撤了 ? '撤回' : '答过' });
    } else if (件 && 件.状态 !== '等你处理') {                 // 打开时就答过了：写明答的什么
      摆过 = true;
      document.body.dataset.hio = 撤了 ? '撤回' : '答过';
      window.openDetail?.(号);
    } else if (!件) {
      摆过 = true;
      换成('找不到');
      报好();
    }
  }

  /* —— 内容多高、要不要放大 —— */
  let 上次高 = 0, 大着 = false, 窄开 = false;
  function 量() {
    const 列表 = document.getElementById('feedIn');
    if (!列表) return;
    const 框 = getComputedStyle(列表.parentElement);
    const 换了 = ['交了', '没了', '找不到'].includes(document.body.dataset.hio);
    const 高 = 换了 ? 240 : Math.ceil(列表.getBoundingClientRect().height + parseFloat(框.paddingTop) + parseFloat(框.paddingBottom));
    if (高 !== 上次高 && 列表.firstElementChild) { 上次高 = 高; 说('高', { 高 }); }
  }
  function 盖着() {
    const 开 = !document.getElementById('viewer').hidden || !!document.querySelector('.zoom');
    if (开 === 大着) return;
    大着 = 开;
    // 面板还窄时点开的原型，问答台按手机宽度摆；放大以后换回桌面宽度
    窄开 = 开 && matchMedia('(max-width: 720px)').matches && typeof S !== 'undefined' && S.viewer?.w === 390;
    说('放大', { 开 });
  }
  addEventListener('resize', () => {
    if (!窄开 || innerWidth <= 720 || typeof S === 'undefined' || !S.viewer) return;
    窄开 = false;
    if (S.viewer.w === 390) { S.viewer.w = 1440; window.renderViewer?.(); }
  });

  // 中文输入法打字时按的键归输入法：回车是选字、Esc 是不要这串拼音，页面一个都不该当真。
  // Mac 应用里（WebKit）选字那下回车排在 compositionend 后面，isComposing 已经是 false，只有 keyCode 229 认得出
  addEventListener('keydown', (e) => {
    if (e.isComposing || e.keyCode === 229) e.stopImmediatePropagation();
  }, true);

  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!document.getElementById('viewer').hidden || document.querySelector('.zoom, .npop')) return;   // 问答台自己关它开着的那层
    e.preventDefault();
    e.stopPropagation();
    if (e.target.matches?.('textarea, input')) e.target.blur(); else 说('关');
  }, true);

  addEventListener('message', (e) => {
    if (e.source !== parent || e.data?.hioffice !== '答题') return;
    if (e.data.事 === '藏') { 藏着 = true; 见过 = false; 推?.close(); }
    if (e.data.事 === '显' && 藏着) { 藏着 = false; window.connect?.(); }
  });

  document.addEventListener('DOMContentLoaded', () => {
    const 列表 = document.getElementById('feedIn');
    new MutationObserver(() => { 看着办(); 量(); }).observe(列表, { childList: true });
    new ResizeObserver(量).observe(列表);
    new MutationObserver(盖着).observe(document.getElementById('viewer'), { attributes: true, attributeFilter: ['hidden'] });
    new MutationObserver(盖着).observe(document.body, { childList: true });
    看着办();
  });
})();
