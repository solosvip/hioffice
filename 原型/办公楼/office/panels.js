// 信息面板：只回答三个问题，其余收起来。
//   1. 现在有谁要我管：右上「在等你」（等你 + 出错，等得最久的在前），点一行就打开「查看」页，在里面回它
//   2. 各层忙不忙：「楼层」每层一行，3/7 = 7 个人里 3 个在干活
//   3. 这一层谁在干嘛：「在等你」下面一张窄卡片，顶上大字写几个在干活，下面每人一行
//   已完成、占用白板平时收成一行（白板有人排队时标题变暖、写「有人排队」）；活动流水在左栏底部，只留最近 5 条。
// 手机上两栏合成底部抽屉，用页签切换（摆法全在 panels.css）。
// 只读看板快照（board.js）；点到人时调用 onSelect（看详情）或 onGo（切过去），镜头和气泡由外面管
// 真数据的说法不一样（下面 WORDS），看板快照的 mode 决定用哪一套
import { ago, clock, needsYou, waitsLead, statusText } from './board.js';
import { busyOf } from './moods.js';
import { goButton } from './jumps.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const dot = (status) => `<i class="dot" data-status="${status}"></i>`;
const TABS = [['need', '在等你'], ['floor', '本层'], ['floors', '楼层'], ['activity', '动态'], ['finished', '完成'], ['locks', '白板']];
const ORDER = { waiting: 0, error: 1, working: 2, done: 3, idle: 4, duty: 5 };
const ACTIVITY_SHOWN = 5;
const PHONE = '(max-width: 760px)';

// 真数据这一层有哪几样、各几个，没有的不列。在忙数的是「忙」不是状态：问着你的人多半还在忙别的
const levels = (members, c, you) => [['working', busyOf(members).busy, '在忙'], ['waiting', you, '等你'], ['error', c.error, '停住'],
  ['done', c.done, '刚忙完'], ['idle', c.idle, '闲着']].filter(([, n]) => n);

const WORDS = {
  full: {
    stats: (b, all, c) => [['working', c.working, '在干活'], ['waiting', b.attention.length, '等你'], ['lead', all.filter(waitsLead).length, '等组长'],
      ['error', c.error, '出错'], ['idle', c.idle, '空闲']],
    needCount: (b, need) => need.length,
    more: () => '',
    ratio: (members, c) => `<b>${c.working}</b>/${members.length}`,
    big: (members, c) => `<b>${c.working}</b> 在干活`,
    sub: (c, you, lead) => [['waiting', you, '等你'], ['lead', lead, '等组长'], ['error', c.error, '出错'], ['done', c.done, '做完了'], ['idle', c.idle, '空闲']],
    calm: () => '没人在等你',
    missing: () => false, // 名单里找不到的人，行照样能点
  },
  // 看得出忙闲的写几个在忙、闲着、停住；一个都看不出来，照旧只写几个在岗
  duty: {
    stats: (b, all, c) => {
      const you = ['waiting', b.blind ? '—' : b.waitingItems, '等你'];
      const { busy, known } = busyOf(all);
      if (!known) return [you, ['duty', b.blind === 'wait' ? '—' : all.length, '在岗']];
      return [you, ...[['working', busy, '在忙'], ['idle', c.idle, '闲着'], ['error', c.error, '停住']].filter(([, n]) => n)];
    },
    needCount: (b) => b.waitingItems,
    more: (m) => (m.queue?.length ? ` · 共 ${m.queue.length + 1} 件` : ''),
    ratio: (members) => {
      const { busy } = busyOf(members);
      return busy ? `<span><b>${busy}</b>/${members.length}</span>` : `<b>${members.length}</b> 人`; // 包一层，斜杠两边不被撑开
    },
    // 大字是在忙的个数；没人在忙，下一样顶上来，下面那行小字里就不再重复它
    big: (members, c, you) => {
      const top = busyOf(members).known && levels(members, c, you)[0];
      return top ? `<b>${top[1]}</b> ${top[2]}` : `<b>${members.length}</b> 在岗`;
    },
    sub: (c, you, lead, members) => (busyOf(members).known ? levels(members, c, you).slice(1) : [['waiting', you, '等你']]),
    calm: (b) => ({ desk: '连不上问答台，看不到谁在等你', lost: '和看板断开了，看不到谁在等你' })[b.blind] ?? '没人在等你',
    missing: (b, floor, name) => !b.member(floor, name),
  },
};

export function setupPanels({ board, jumps, onSelect, onGo, onLook, onView, onInsets }) {
  const $ = (id) => document.getElementById(id);
  const root = $('panels');
  const sec = (k) => root.querySelector(`[data-sec="${k}"]`);
  const body = (k) => sec(k).querySelector('.body');
  const count = (k) => sec(k).querySelector('.count');
  let view = board.current; // 右边卡片在看哪一层
  let picked = null;        // 气泡正开着的那个人，在列表里高亮
  // 内容没变就不碰，免得整块重画、毛玻璃闪一下；真要重画时保住滚到的位置
  const painted = new WeakMap();
  const twin = (a, b) => a.className === b.className && ['floor', 'name', 'view'].every((k) => a.dataset[k] === b.dataset[k]);
  function paint(el, html) {
    if (painted.get(el) === html) return;
    const top = el.scrollTop;
    const held = el.contains(document.activeElement) ? document.activeElement : null; // 键盘停在哪个按钮上，重画完还停在那
    painted.set(el, html);
    el.innerHTML = html;
    el.scrollTop = top;
    if (held) [...el.querySelectorAll('button')].find((b) => twin(b, held))?.focus({ preventScroll: true });
  }

  // —— 手机抽屉 ——
  const tabs = $('sheetTabs');
  tabs.innerHTML = TABS.map(([k, n]) => `<button role="tab" data-tab="${k}">${n}<span class="n"></span></button>`).join('');
  tabs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setTab(b.dataset.tab, true); });
  $('sheetGrip').addEventListener('click', () => { root.classList.toggle('open'); measure(); });
  function setTab(k, open = false) {
    root.dataset.tab = k;
    tabs.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === k)));
    if (open) root.classList.add('open');
    measure();
  }
  setTab(board.attention.length ? 'need' : 'floor');

  // 列表装不下时底下那截淡出去（样子在 real.css）：看得出下面还有，也不像是被切坏了
  const fade = (box) => box.classList.toggle('more', box.scrollHeight - box.scrollTop - box.clientHeight > 1);
  root.addEventListener('scroll', (e) => { if (e.target.classList?.contains('body')) fade(e.target); }, true);
  const fadeAll = () => root.querySelectorAll('.card-p > .body').forEach(fade);
  // 左栏四块里活动流水最不要紧：别的摆完还剩多少地方就放几整行，一行都放不下就整块收起，不露半行
  function fitLog() {
    const card = sec('activity');
    const rows = [...body('activity').children];
    card.hidden = false;
    for (const row of rows) row.hidden = false;
    if (matchMedia(PHONE).matches) return fadeAll();
    const col = card.parentElement;
    const gap = parseFloat(getComputedStyle(col).rowGap) || 0;
    let free = col.clientHeight;
    for (const other of col.children) {
      if (other === card || other.hidden) continue;
      const inner = other.querySelector('.body');
      free -= other.offsetHeight - inner.clientHeight + inner.scrollHeight + gap; // 按它不被挤时的高度算
    }
    let shown = rows.length;
    while (shown && card.offsetHeight > free) rows[--shown].hidden = true;
    card.hidden = !shown;
    fadeAll(); // 各块的高低定了，再看谁装不下
  }
  // 楼层那块挤矮了也要看得见正看着的那一层。只在布局变了、换了层时挪，平时不动人家滚到的位置
  function showCurrent() {
    const box = body('floors');
    const cur = box.querySelector('[aria-current="true"]');
    if (!cur) return;
    const a = box.getBoundingClientRect(), b = cur.getBoundingClientRect();
    if (b.top < a.top) box.scrollTop -= a.top - b.top;
    else if (b.bottom > a.bottom) box.scrollTop += b.bottom - a.bottom;
  }

  root.addEventListener('click', (e) => {
    const look = e.target.closest('[data-look]');
    const go = e.target.closest('[data-go]');
    const hit = e.target.closest('[data-name]');
    const fold = e.target.closest('[data-fold]');
    const fl = e.target.closest('[data-view]');
    if (look) {
      if (root.classList.contains('open')) { root.classList.remove('open'); measure(); }
      onLook(look.dataset.floor, look.dataset.name);
    } else if (go || hit) {
      const el = go || hit;
      if (root.classList.contains('open')) { root.classList.remove('open'); measure(); }
      const rect = el.closest('.row, .need, .log')?.getBoundingClientRect();
      (go ? onGo : onSelect)(el.dataset.floor, el.dataset.name, rect, { keys: e.detail === 0 }); // 键盘按的：气泡冒出来后焦点跟过去
    } else if (fold) {
      // 「已完成」「占用白板」一次只开一个，两个都开着会把楼层挤没
      const s = fold.closest('.card-p');
      const opening = !s.classList.contains('open');
      for (const other of root.querySelectorAll('.card-p.fold')) {
        const on = opening && other === s;
        other.classList.toggle('open', on);
        other.querySelector('[data-fold]').setAttribute('aria-expanded', String(on));
      }
      fitLog();
      showCurrent();
    } else if (fl) {
      view = fl.dataset.view;
      onView?.(view);
      render();
      if (root.dataset.tab === 'floors') setTab('floor');
    }
  });

  const floorLabel = (id) => board.floor(id)?.label ?? id;
  const isPicked = (floor, name) => !!picked && picked.floor === floor && picked.name === name;

  function render() {
    const now = Date.now();
    const words = WORDS[board.mode];
    const here = board.floor(board.current) ?? { name: 'hioffice', label: '' }; // 标题跟 3D 画面走
    const title = [here.name, here.label].filter(Boolean).join(' · ');
    $('floorTitle').textContent = title;
    $('floorTitle').title = title;
    // 顶部：等你 = 只有你能处理的；等组长 = 组员交了活在等审
    const all = board.all, c = board.counts(all);
    const stat = ([s, n, t]) => `<span class="stat" data-status="${s}" data-zero="${!n || n === '—'}">${dot(s)}<b>${n}</b>${t}</span>`;
    paint($('stats'), words.stats(board, all, c).map(stat).join(''));

    // 1. 在等你
    const need = board.attention;
    const waiting = board.blind === 'wait'; // 真数据还没到：没有数，也不能先说「没人在等你」
    sec('need').classList.toggle('hot', need.length > 0);
    count('need').textContent = words.needCount(board, need) || '';
    // 终端里等点头的（带去）没有可「查看」的：按钮是「切过去」，点整行只冒气泡
    const needRow = (m) => {
      const at = ` data-floor="${esc(m.floor)}" data-name="${esc(m.name)}"`, jump = !!m.ask?.去;
      const act = !jump ? `<button class="go" data-look${at}>查看</button>` : m.canGo ? goButton('go', jumps.going(m.name), at) : '';
      const said = jump ? m.ask.raw : m.doing;
      return `
      <div class="need${act ? '' : ' bare'}" data-status="${m.status}" aria-current="${isPicked(m.floor, m.name)}">
        <button class="hit"${jump ? '' : ' data-look'}${at}>
          <span class="who">${dot(m.status)}<b title="${esc(m.name)}">${esc(m.name)}</b>${
            m.floor !== board.current ? `<em class="tag">${esc(floorLabel(m.floor))}</em>` : ''}${m.ask?.高危 ? '<em class="tag risk">高危</em>' : ''}</span>
          <span class="why">${m.ask?.permit ? '要你确认' : statusText(m)} · ${ago(m.since, now)}${words.more(m)}</span>
          <small title="${esc(said)}">${esc(said)}</small>
        </button>
        ${act}
      </div>`;
    };
    paint(body('need'), need.length ? need.map(needRow).join('')
      : waiting ? '' : `<p class="calm"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>${words.calm(board)}</p>`);
    sec('need').classList.toggle('blind', !need.length && !!board.blind);

    // 2. 楼层
    paint(body('floors'), board.floors.map((f) => {
      const k = board.counts(f.members);
      const urgent = f.members.filter(needsYou).length;
      return `<button class="floor" data-view="${esc(f.id)}" aria-current="${f.id === view}">
        <span class="lv">${esc(f.label)}</span>
        <span class="main"><b title="${esc(f.name)}">${esc(f.name)}</b><span class="dots">${f.members.map((m) => dot(m.status)).join('')}</span></span>
        <span class="ratio">${urgent ? `<i class="pip" data-status="waiting">${urgent}</i>` : ''}${words.ratio(f.members, k)}</span>
      </button>`;
    }).join('') || (waiting ? '' : '<p class="empty">还没有项目</p>'));

    // 3. 这一层
    const vf = board.floor(view);
    sec('floor').hidden = !vf;
    if (vf) {
      const vk = board.counts(vf.members);
      sec('floor').querySelector('.fl-name').textContent = `${vf.label} · ${vf.name}`;
      const you = vf.members.filter(needsYou).length, lead = vf.members.filter(waitsLead).length;
      paint(sec('floor').querySelector('.fl-big'), words.big(vf.members, vk, you));
      paint(sec('floor').querySelector('.fl-sub'), words.sub(vk, you, lead, vf.members)
        .filter(([, n]) => n).map(([s, n, t]) => `<span data-status="${s}">${dot(s)}${n} ${t}</span>`).join(''));
      // 一个都看不出忙闲的层照名单原来的顺序，只把组长提上来
      const ranked = board.mode === 'full' || busyOf(vf.members).known;
      const ms = [...vf.members].sort((a, b) => (b.lead - a.lead) || (ranked ? ORDER[a.status] - ORDER[b.status] : 0));
      // 第二排：状态 · 多久了 · 停住、等点头的写为什么，别的写在做什么。看不出忙闲的不写多久
      const said = (m) => `${m.live && m.忙 !== null ? `${ago(m.since, now)} · ` : ''}${esc(m.reason || m.doing)}`;
      const note = view !== board.current ? '这一层的 3D 画面还没做，多楼层适配时接上' : vf.note;
      paint(body('floor'), (note ? `<p class="note">${esc(note)}</p>` : '') + ms.map((m) => `
      <button class="row" data-floor="${esc(vf.id)}" data-name="${esc(m.name)}" aria-current="${isPicked(vf.id, m.name)}">
        ${dot(m.status)}<span class="main"><b><span class="nm" title="${esc(m.name)}">${esc(m.name)}</span>${m.lead ? '<em class="tag lead">组长</em>' : ''}</b>
        <small title="${esc(m.reason ? `${m.reason}（在做：${m.doing}）` : m.doing)}"><span class="st" data-status="${waitsLead(m) ? 'lead' : m.status}">${
          statusText(m)}</span> · ${said(m)}</small></span>
      </button>`).join(''));
    }

    // 收起来的：已完成、占用白板
    const dead = (floor, name) => (words.missing(board, floor, name) ? ' disabled' : '');
    const today = board.doneToday; // 真数据：今天做完几件（null 是看不到）；示例数据没有这一项，数列表
    count('finished').textContent = today === undefined ? board.finished.length : today === null ? '' : `今天 ${today} 件`;
    paint(body('finished'), board.finished.map((d) => `
      <button class="row" data-floor="${esc(d.floor)}" data-name="${esc(d.name)}"${dead(d.floor, d.name)}>
        ${dot('done')}<span class="main"><b><span class="nm" title="${esc(d.name)}">${esc(d.name)}</span></b>
        <small title="${esc(d.what)}">${esc(d.what)}</small></span>
        <span class="meta">${ago(d.at, now)}${d.at <= now - 60000 ? '前' : ''}</span></button>`).join('') || '<p class="empty">还没有人做完</p>');
    const queued = board.locks.some((l) => l.queue?.length);
    const locks = sec('locks');
    const waitingFor = board.locks.reduce((n, l) => n + (l.queue?.length ?? 0), 0);
    count('locks').textContent = waiting ? '' : queued ? `${board.locks.length} · ${waitingFor} 人排队` : board.locks.length;
    locks.classList.toggle('hot', queued);
    paint(body('locks'), board.locks.map((l) => `
      <div class="lock"><b title="${esc(l.res)}">${esc(l.res)}</b>
        <span title="${esc([l.holder, l.note].filter(Boolean).join('：'))}">${esc(l.holder)}${l.until ? ` · 到 ${esc(l.until)}` : ''}</span>
        ${l.queue?.length ? `<small class="queue" title="${esc(l.queue.join('、'))}">排队：${l.queue.map(esc).join('、')}</small>` : ''}</div>`)
      .join('') || '<p class="empty">没有人占用共享资源</p>');

    // 活动流水：最近 5 条
    const where = (floor) => (floor !== board.current ? ` <small>${esc(floorLabel(floor))}</small>` : '');
    paint(body('activity'), board.activity.slice(0, ACTIVITY_SHOWN).map((a) => `
      <button class="log" data-floor="${esc(a.floor)}" data-name="${esc(a.name)}"${dead(a.floor, a.name)}>
        <time>${a.time ?? clock(a.at)}</time>${dot(a.status)}<span title="${esc(`${a.name} ${a.text}`)}"><b>${esc(a.name)}</b> ${
          esc(a.text)}${where(a.floor)}</span></button>`).join('') || '<p class="empty">还没有动静</p>');

    tabs.querySelector('[data-tab="need"] .n').textContent = words.needCount(board, need) || '';
    fitLog();
  }

  // —— 告诉 3D 画面四周被面板挡住多少，好把办公室摆在中间露出来的那块 ——
  function measure() {
    requestAnimationFrame(() => {
      const top = $('hudTop').getBoundingClientRect().bottom;
      // 面板从顶栏实际底边往下摆，间距和栏里卡片之间一样
      const stack = parseFloat(getComputedStyle(root.querySelector('.col-left')).rowGap) || 8;
      const panelTop = Math.round(top + stack); // 中间弹出来的几块（答题面板、总计划、气泡）也从这条线往下摆，上沿和两栏齐
      document.documentElement.style.setProperty('--top-h', `${panelTop}px`);
      if (matchMedia(PHONE).matches) {
        onInsets({ top, panelTop, bottom: innerHeight - root.getBoundingClientRect().top, left: 0, right: 0 });
      } else {
        const L = root.querySelector('.col-left').getBoundingClientRect();
        const R = root.querySelector('.col-right').getBoundingClientRect();
        onInsets({ top, panelTop, bottom: 0, left: L.right, right: innerWidth - R.left });
      }
      fitLog(); // 左栏有多高，要等顶上那条的高度定了才知道
      showCurrent();
    });
  }
  addEventListener('resize', measure);
  document.fonts?.ready.then(measure); // 字体加载完标题可能变高

  board.subscribe(render);
  setInterval(render, 20000); // 刷新「几分钟」
  const tickClock = () => { $('clock').textContent = clock(Date.now()); };
  tickClock();
  setInterval(tickClock, 5000);
  measure();
  return {
    redraw: render,
    setPicked(p) { picked = p; render(); },
    get view() { return view; },
    setView(id) { view = id; render(); showCurrent(); },
  };
}
