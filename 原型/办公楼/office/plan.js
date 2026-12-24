// 总计划：画面正下方一条，点开往上展开整组的计划表（组长维护，看板只读）。
//   收起时：计划名、每项一个小圆点、做到第几项、有几件等你定
//   展开时：一项一行，做完的打勾、正在做的展开；每项下面挂着「等你定」（点了打开查看页）和「定过的事」
// 跟着右边本层卡片看的那一层走；手机上贴在底部抽屉上面
import { needsYou, clock } from './board.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const MARK = {
  done: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 12.4l3.4 3.4L17.2 8.6"/></svg>',
  doing: '<i></i>',
  you: '<i></i>',
};
const chev = '<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14l5-5 5 5"/></svg>';

export function setupPlan({ board, bounds, onLook, onShow }) {
  const el = document.getElementById('plan');
  let floorId = board.current;
  let open = false;
  const opened = new Set(); // 展开着的那几项（「楼层:第几项」）；没点过的，正在做的默认展开
  const touched = new Set();

  const waiting = (f, i) => f.members.filter((m) => needsYou(m) && m.ask?.item === i);

  function render() {
    const f = board.floor(floorId);
    const plan = f?.plan;
    onShow?.(f, (i) => waiting(f, i).length); // 大屏跟着显示同一层的计划
    el.classList.toggle('open', open && !!plan);
    if (!f) { paint(''); return; } // 没有可看的层（一个项目都没有）
    if (!plan) {
      paint(`<div class="plan-bar empty"><span class="pl-t">总计划</span><span class="pl-now">${esc(f.planNote ?? `${f.label} 还没有总计划，组长建好后显示在这里`)}</span></div>`);
      return;
    }
    const items = plan.items;
    const done = items.filter((it) => it.status === 'done').length;
    const nowIdx = items.findIndex((it) => it.status === 'doing');
    const nextIdx = items.findIndex((it) => it.status === 'todo');
    // 这一项做完几件 / 一共几件；问答台上在等你的那段写「等你 N 件」、画橙色，和它的「进度」一个样
    const count = (it) => (it.you ? `等你 ${it.you} 件` : it.count ? `${it.count[0]}/${it.count[1]} 件` : '');
    const look = (it) => (it.you ? 'you' : it.status);
    const needN = f.members.filter((m) => needsYou(m) && m.ask?.item !== undefined).length;
    const dots = items.map((it, i) => `<i data-s="${look(it)}" title="第 ${i + 1} 项：${esc(it.title)}${it.count ? `（${count(it)}）` : ''}"></i>`).join('');
    const now = nowIdx >= 0 ? `现在：第 ${nowIdx + 1} 项 ${items[nowIdx].title}${items[nowIdx].count ? ` · ${count(items[nowIdx])}` : ''}`
      : nextIdx >= 0 ? `下一项：第 ${nextIdx + 1} 项 ${items[nextIdx].title}` : '全部做完了';

    const bar = `
      <button class="plan-bar" aria-expanded="${open}" style="--n:${items.length}">
        <span class="pl-t">总计划</span><b class="pl-name${plan.title === f.name ? ' dup' : ''}" title="${esc(plan.title)}">${esc(plan.title)}</b>
        <span class="pl-dots">${dots}</span><span class="pl-n"><b>${done}</b>/${items.length}</span>
        <span class="pl-now" title="${esc(now)}">${esc(now)}</span>
        ${needN ? `<span class="pl-need">${needN} 件等你</span>` : ''}${chev}
      </button>`;

    const list = items.map((it, i) => {
      const key = `${floorId}:${i}`;
      const isOpen = touched.has(key) ? opened.has(key) : it.status === 'doing';
      const asks = waiting(f, i);
      const detail = (asks.length || it.decisions.length || it.note) ? `
        <div class="pl-detail">
          ${it.note ? `<p class="pl-note">${esc(it.note)}</p>` : ''}
          ${asks.map((m) => `
            <div class="pl-ask"><i class="dot" data-status="${m.status}"></i>
              <span><b>${esc(m.name)}</b> ${m.ask?.permit ? '要你确认' : '等你定'}<small>${esc(m.doing)}</small></span>
              <button class="go" data-look data-floor="${esc(floorId)}" data-name="${esc(m.name)}">查看</button></div>`).join('')}
          ${it.decisions.length ? `<p class="pl-sub">定过的事</p><ul class="pl-dec">${it.decisions.map((d) => `
            <li><time>${clock(d.at)}</time><span title="${esc(d.text)}">${esc(d.text)}${
              d.to ? `<small> · 回给 ${esc(d.to)}</small>` : ''}</span></li>`).join('')}</ul>` : ''}
        </div>` : '';
      return `
        <li class="pl-item" data-s="${look(it)}" data-open="${isOpen && !!detail}">
          <button class="pl-row" data-item="${i}" ${detail ? '' : 'disabled'}>
            <span class="pl-mark">${MARK[look(it)] ?? i + 1}</span>
            <span class="pl-title" title="${esc(it.title)}"><small>第 ${i + 1} 项</small>${esc(it.title)}</span>
            ${asks.length ? `<span class="pl-pip">${asks.length} 件等你</span>` : ''}
            ${it.who.length ? `<span class="pl-who">${it.who.map(esc).join('、')}</span>` : ''}
            ${it.count ? `<span class="pl-who pl-count">${count(it)}</span>` : ''}
            ${detail ? chev : it.count ? '<span class="chev"></span>' : ''}
          </button>${detail}
        </li>`;
    }).join('');

    // 定过的事不分项（真数据）：排在各项后面
    const decided = plan.decided?.length ? `<li class="pl-decided"><p class="pl-sub">定过的事</p><ul class="pl-dec">${plan.decided.map((d) => `
      <li><time>${esc(d.time)}</time><span title="${esc(d.text)}">${esc(d.text)}</span></li>`).join('')}</ul></li>` : '';
    const where = [f.label, plan.title === f.name ? '' : f.name].filter(Boolean).join(' '); // 计划名就是项目名时不写两遍

    paint(`
      <div class="plan-panel" ${open ? '' : 'hidden'}>
        <header><div><small>${esc(where)} · 总计划 · 组长维护</small><h2>${esc(plan.title)}</h2></div>
          <span class="pl-prog"><b>${done}</b> / ${items.length} 项做完</span></header>
        <div class="track">${items.map((it) => `<i data-s="${look(it)}"></i>`).join('')}</div>
        <ol class="pl-list">${list}${decided}</ol>
      </div>${bar}`);
  }

  // 看板上别处一有变化就会叫 render；内容没变就不碰，免得整块重画、毛玻璃闪一下。
  // 真要重画时（比如一项做完了），保住列表滚到的位置
  let last = '';
  function paint(html) {
    if (html === last) return;
    const top = el.querySelector('.pl-list')?.scrollTop ?? 0;
    el.innerHTML = last = html;
    const list = el.querySelector('.pl-list');
    if (list) list.scrollTop = top;
  }

  el.addEventListener('click', (e) => {
    const look = e.target.closest('[data-look]');
    if (look) { onLook(look.dataset.floor, look.dataset.name); return; }
    const row = e.target.closest('[data-item]');
    if (row) {
      const key = `${floorId}:${row.dataset.item}`;
      const li = row.closest('.pl-item');
      const now = li.dataset.open !== 'true';
      touched.add(key);
      if (now) opened.add(key); else opened.delete(key);
      li.dataset.open = String(now);
      return;
    }
    if (e.target.closest('.plan-bar:not(.empty)')) setOpen(!open);
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && open && !document.body.classList.contains('ask-open')) { open = false; render(); } });

  function setOpen(v) {
    if (v && !board.floor(floorId)?.plan) return;
    open = v; render(); place();
    if (open) el.querySelector('.plan-panel')?.classList.add('enter'); // 只在点开的这一下浮上来
  }

  // 摆在两栏中间那块的正下方
  function place() {
    if (matchMedia('(max-width: 760px)').matches) { el.style.left = el.style.right = ''; return; }
    const B = bounds();
    el.style.left = `${B.left + 16}px`;
    el.style.right = `${innerWidth - B.right + 16}px`;
    // 长到顶时上沿和两栏齐：高度从底条上边 8px 算到两栏上沿（底条被收起时按它平常的高度估）
    const bar = el.querySelector('.plan-bar')?.getBoundingClientRect();
    el.style.setProperty('--plan-max', `${Math.max(240, (bar?.height ? bar.top - 8 : B.bottom - 72) - B.top)}px`);
  }
  addEventListener('resize', place);
  board.subscribe(render);

  return {
    setFloor(id) { if (id !== floorId) { floorId = id; render(); } },
    place,
    open: () => setOpen(true),
  };
}
