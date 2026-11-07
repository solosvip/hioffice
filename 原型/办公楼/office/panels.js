// 信息面板：只回答三个问题，其余收起来。
//   1. 现在有谁要我管：右上「在等你」（等你 + 出错，等得最久的在前），点一行就打开「查看」页，在里面回它
//   2. 各层忙不忙：「楼层」每层一行，3/7 = 7 个人里 3 个在干活
//   3. 这一层谁在干嘛：「在等你」下面一张窄卡片，顶上大字写几个在干活，下面每人一行
//   已完成、占用白板平时收成一行（白板有人排队时标题变暖、写「有人排队」）；活动流水在左栏底部，只留最近 5 条。
// 手机上两栏合成底部抽屉，用页签切换（摆法全在 panels.css）。
// 只读看板快照（board.js）；点到人时调用 onSelect（看详情）或 onGo（切过去），镜头和气泡由外面管
import { STATUS_NAME } from '../badge.js';
import { ago, clock, needsYou, waitsLead, statusText } from './board.js';
import { HOME } from './sample.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const dot = (status) => `<i class="dot" data-status="${status}"></i>`;
const TABS = [['need', '在等你'], ['floor', '本层'], ['floors', '楼层'], ['activity', '动态'], ['finished', '完成'], ['locks', '白板']];
const ORDER = { waiting: 0, error: 1, working: 2, done: 3, idle: 4 };
const ACTIVITY_SHOWN = 5;
const PHONE = '(max-width: 760px)';

export function setupPanels({ board, onSelect, onGo, onLook, onView, onInsets }) {
  const $ = (id) => document.getElementById(id);
  const root = $('panels');
  const sec = (k) => root.querySelector(`[data-sec="${k}"]`);
  const body = (k) => sec(k).querySelector('.body');
  const count = (k) => sec(k).querySelector('.count');
  let view = board.current; // 右边卡片在看哪一层
  let picked = null;        // 气泡正开着的那个人，在列表里高亮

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
      (go ? onGo : onSelect)(el.dataset.floor, el.dataset.name, el.closest('.row, .need, .log')?.getBoundingClientRect());
    } else if (fold) {
      const s = fold.closest('.card-p');
      s.classList.toggle('open');
      fold.setAttribute('aria-expanded', String(s.classList.contains('open')));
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
    const here = board.floor(board.current); // 标题跟 3D 画面走
    $('floorTitle').textContent = `${here.name} · ${here.label}`;
    // 顶部：等你 = 只有你能处理的；等组长 = 组员交了活在等审
    const all = board.all, c = board.counts(all);
    const top = [['working', c.working, '在干活'], ['waiting', board.attention.length, '等你'], ['lead', all.filter(waitsLead).length, '等组长'],
      ['error', c.error, '出错'], ['idle', c.idle, '空闲']];
    $('stats').innerHTML = top.map(([s, n, t]) => `<span class="stat" data-status="${s}" data-zero="${!n}">${dot(s)}<b>${n}</b>${t}</span>`).join('');

    // 1. 在等你
    const need = board.attention;
    sec('need').classList.toggle('hot', need.length > 0);
    count('need').textContent = need.length || '';
    body('need').innerHTML = need.length ? need.map((m) => `
      <div class="need" data-status="${m.status}" aria-current="${isPicked(m.floor, m.name)}">
        <button class="hit" data-look data-floor="${esc(m.floor)}" data-name="${esc(m.name)}">
          <span class="who">${dot(m.status)}<b>${esc(m.name)}</b>${m.floor !== board.current ? `<em class="tag">${esc(floorLabel(m.floor))}</em>` : ''}</span>
          <span class="why">${m.ask?.permit ? '要你确认' : STATUS_NAME[m.status]} · ${ago(m.since, now)}</span>
          <small>${esc(m.doing)}</small>
        </button>
        <button class="go" data-look data-floor="${esc(m.floor)}" data-name="${esc(m.name)}">查看</button>
      </div>`).join('')
      : '<p class="calm"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>没人在等你</p>';

    // 2. 楼层
    body('floors').innerHTML = board.floors.map((f) => {
      const k = board.counts(f.members);
      const urgent = f.members.filter(needsYou).length;
      return `<button class="floor" data-view="${esc(f.id)}" aria-current="${f.id === view}">
        <span class="lv">${esc(f.label)}</span>
        <span class="main"><b>${esc(f.name)}</b><span class="dots">${f.members.map((m) => dot(m.status)).join('')}</span></span>
        <span class="ratio">${urgent ? `<i class="pip" data-status="waiting">${urgent}</i>` : ''}<b>${k.working}</b>/${f.members.length}</span>
      </button>`;
    }).join('');

    // 3. 这一层
    const vf = board.floor(view);
    const vk = board.counts(vf.members);
    sec('floor').querySelector('.fl-name').textContent = `${vf.label} · ${vf.name}`;
    sec('floor').querySelector('.fl-big').innerHTML = `<b>${vk.working}</b> 在干活`;
    const you = vf.members.filter(needsYou).length, lead = vf.members.filter(waitsLead).length;
    sec('floor').querySelector('.fl-sub').innerHTML = [['waiting', you, '等你'], ['lead', lead, '等组长'], ['error', vk.error, '出错'], ['done', vk.done, '做完了'], ['idle', vk.idle, '空闲']]
      .filter(([, n]) => n).map(([s, n, t]) => `<span data-status="${s}">${dot(s)}${n} ${t}</span>`).join('');
    const ms = [...vf.members].sort((a, b) => (b.lead - a.lead) || ORDER[a.status] - ORDER[b.status]);
    body('floor').innerHTML = (view !== HOME ? '<p class="note">这一层的 3D 画面还没做，多楼层适配时接上</p>' : '') +
      ms.map((m) => `
      <button class="row" data-floor="${esc(vf.id)}" data-name="${esc(m.name)}" aria-current="${isPicked(vf.id, m.name)}">
        ${dot(m.status)}<span class="main"><b>${esc(m.name)}${m.lead ? '<em class="tag lead">组长</em>' : ''}</b>
        <small><span class="st" data-status="${waitsLead(m) ? 'lead' : m.status}">${statusText(m)}</span> · ${esc(m.doing)}</small></span>
      </button>`).join('');

    // 收起来的：已完成、占用白板
    count('finished').textContent = board.finished.length;
    body('finished').innerHTML = board.finished.map((d) => `
      <button class="row" data-floor="${esc(d.floor)}" data-name="${esc(d.name)}">
        ${dot('done')}<span class="main"><b>${esc(d.name)}</b><small>${esc(d.what)}</small></span>
        <span class="meta">${ago(d.at, now)}${d.at < now - 50000 ? '前' : ''}</span></button>`).join('') || '<p class="empty">还没有人做完</p>';
    const queued = board.locks.some((l) => l.queue?.length);
    const locks = sec('locks');
    const waitingFor = board.locks.reduce((n, l) => n + (l.queue?.length ?? 0), 0);
    count('locks').textContent = queued ? `${board.locks.length} · ${waitingFor} 人排队` : board.locks.length;
    locks.classList.toggle('hot', queued);
    body('locks').innerHTML = board.locks.map((l) => `
      <div class="lock"><b>${esc(l.res)}</b>
        <span>${esc(l.holder)} · 到 ${esc(l.until)}</span>
        ${l.queue?.length ? `<small class="queue">排队：${l.queue.map(esc).join('、')}</small>` : ''}</div>`).join('') || '<p class="empty">没有人占用共享资源</p>';

    // 活动流水：最近 5 条
    body('activity').innerHTML = board.activity.slice(0, ACTIVITY_SHOWN).map((a) => `
      <button class="log" data-floor="${esc(a.floor)}" data-name="${esc(a.name)}">
        <time>${clock(a.at)}</time>${dot(a.status)}<span><b>${esc(a.name)}</b> ${esc(a.text)}${a.floor !== board.current ? ` <small>${esc(floorLabel(a.floor))}</small>` : ''}</span></button>`).join('');

    tabs.querySelector('[data-tab="need"] .n').textContent = need.length || '';
  }

  // —— 告诉 3D 画面四周被面板挡住多少，好把办公室摆在中间露出来的那块 ——
  function measure() {
    requestAnimationFrame(() => {
      const top = $('hudTop').getBoundingClientRect().bottom;
      // 面板从顶栏实际底边往下摆，间距和栏里卡片之间一样
      const stack = parseFloat(getComputedStyle(root.querySelector('.col-left')).rowGap) || 8;
      document.documentElement.style.setProperty('--top-h', `${Math.round(top + stack)}px`);
      if (matchMedia(PHONE).matches) {
        onInsets({ top, bottom: innerHeight - root.getBoundingClientRect().top, left: 0, right: 0 });
      } else {
        const L = root.querySelector('.col-left').getBoundingClientRect();
        const R = root.querySelector('.col-right').getBoundingClientRect();
        onInsets({ top, bottom: 0, left: L.right, right: innerWidth - R.left });
      }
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
    setPicked(p) { picked = p; render(); },
    get view() { return view; },
  };
}
