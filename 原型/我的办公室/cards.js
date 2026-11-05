// 左右两栏的卡片：需要你拍板、出问题、等你验收、各条线进度。只管把数据画成网页，点了什么交给 main.js（按钮带 data-act）
// 带 data-floor 的行：鼠标放上去，沙盘里那层楼会亮一下
// 对外：drawNeeds、drawProblems、drawAccepts、drawLines（都是 (卡片元素, 状态) → 画好）
import { esc, ago, floorTag, floorName } from './fmt.js';

const body = (card) => card.querySelector('.body');
const count = (card, n) => { card.querySelector('.count').textContent = n ? String(n) : ''; };
const empty = (text) => `<p class="empty">${text}</p>`;
const where = (s, it) => `${floorTag(s.floors, it.floor)}<span class="who">${esc(floorName(s.floors, it.floor))} · ${esc(it.who)}</span><i class="tag">${esc(it.tool)}</i>`;

export function drawNeeds(card, s) {
  count(card, s.needs.length);
  body(card).innerHTML = s.needs.length ? s.needs.map((n) => `
    <article class="nd${n.urgent ? ' urgent' : ''}" data-floor="${n.floor}" data-id="${n.id}">
      <div class="nd-top">${where(s, n)}<i class="tag">${esc(n.kind)}</i><time>等了 ${ago(n.since, s.now)}</time></div>
      <h3>${esc(n.title)}</h3>
      <p>${esc(n.why)}</p>
      <div class="btns">
        ${n.options.map((o, i) => `<button class="btn${i === n.rec ? ' rec' : ''}" data-act="decide" data-id="${n.id}" data-o="${i}">${esc(o)}${i === n.rec ? '<small>推荐</small>' : ''}</button>`).join('')}
        <button class="btn go" data-act="go" data-floor="${n.floor}">去那层看看</button>
      </div>
    </article>`).join('') : empty('没有要你拍板的事，楼里都在自己干活。');
}

const LEVEL = { error: ['error', '!'], stuck: ['waiting', '…'], quota: ['waiting', '%'] };
export function drawProblems(card, s) {
  count(card, s.problems.length);
  body(card).innerHTML = s.problems.length ? s.problems.map((p) => {
    const [st, mark] = LEVEL[p.level];
    return `
    <article class="pb" data-status="${st}" data-floor="${p.floor}">
      <span class="ic">${mark}</span>
      <h3>${esc(p.title)}<time>${ago(p.since, s.now)}</time></h3>
      <p>${esc(p.detail)}　<span class="fix">${esc(p.fix)}</span></p>
      <div class="btns"><button class="btn rec" data-act="fix" data-id="${p.id}">按建议办</button><button class="btn go" data-act="go" data-floor="${p.floor}">去看看</button></div>
    </article>`;
  }).join('') : empty('没有出问题的。');
}

export function drawAccepts(card, s) {
  count(card, s.accepts.length);
  body(card).innerHTML = s.accepts.length ? s.accepts.map((a) => `
    <article class="ac" data-floor="${a.floor}">
      <h3>${floorTag(s.floors, a.floor)}<span>${esc(a.title)}</span></h3>
      <p><span>${esc(a.who)} · ${ago(a.since, s.now)}前做完</span><span>怎么验：${esc(a.how)}</span></p>
      <div class="btns"><button class="btn rec" data-act="pass" data-id="${a.id}">验收通过</button><button class="btn go" data-act="go" data-floor="${a.floor}">去看看</button></div>
    </article>`).join('') : empty('没有等你验收的。');
}

export function drawLines(card, s) {
  body(card).innerHTML = s.lines.map((g) => `
    <div class="ln-g"><h4>${esc(g.name)}</h4>
      ${g.items.map((it) => `
        <div class="ln" data-floor="${it.floor}" data-act="go" data-full="${it.done >= it.total}" role="button" tabindex="0">
          <b>${esc(it.title)}</b><em>${it.done}/${it.total}</em>
          <span class="bar"><i style="width:${Math.round((100 * it.done) / it.total)}%"></i></span>
          <small>${it.done >= it.total ? '✓ ' : '正在做：'}${esc(it.now)}</small>
        </div>`).join('')}
    </div>`).join('');
}
