// C 明信片：每做成一件，那个小人就寄来一张。一个项目一叠，最新的在最上面；点一下翻到下一张，「摊开」看这一叠全部
import { 天们, 新的, 按项目, 时分, 哪天, esc } from '../共用/样例.js';
import { 头像 } from '../../共用/头像.js';

const root = document.getElementById('root');
let 第几天 = 0, 摊着 = null;
const 翻到 = new Map();

const 邮戳 = (天, x) => `<svg class="mark" viewBox="0 0 112 64" aria-hidden="true"><circle cx="32" cy="32" r="28"/><circle cx="32" cy="32" r="22"/>
  <text x="32" y="30">${天.月}.${天.日}</text><text x="32" y="42">${时分(x.做完于)}</text>
  ${[16, 26, 36, 46].map((y) => `<path d="M64 ${y}q6-5 12 0t12 0 12 0 8 -2"/>`).join('')}</svg>`;

const 一张 = (天, x, 小 = false) => `<div class="card" style="--c:var(--color-group-${x.色})">
    <div class="msg"><small>你说「${esc(x.答)}」</small><p${x.话.length > 60 ? ' class="long"' : ''}>${esc(x.话)}</p></div>
    <div class="stamp"><div><img src="${头像(x.样子, { px: 小 ? 56 : 72 })}" alt=""><b class="num">${x.楼}F</b></div></div>${邮戳(天, x)}
    <footer><b>${esc(x.名)}</b><time class="num">${时分(x.做完于)}</time>${新的(x) ? '<em>新到</em>' : ''}</footer></div>`;

function 一叠(天, g) {
  const 信 = g.件.filter((x) => x.做完于), i = (翻到.get(g.项目) ?? 0) % Math.max(1, 信.length), 路上 = g.在做 ? `还在路上 ${g.在做} 张` : '';
  const 新 = 信.filter(新的).length, 厚 = Math.min(2, 信.length - 1);
  return `<section class="pile" data-name="${esc(g.项目)}"><header><h3>${esc(g.项目)}</h3><span>${信.length} 张${新 ? `，新到 ${新}` : ''}</span></header>
    ${信.length ? `<button class="stack" data-next="${esc(g.项目)}" data-thick="${厚}" aria-label="${esc(g.项目)}，第 ${i + 1} 张，共 ${信.length} 张，点一下看下一张">
      ${厚 > 1 ? '<i class="b2"></i>' : ''}${厚 > 0 ? '<i class="b1"></i>' : ''}${一张(天, 信[i])}</button>` : '<div class="stack empty">还没寄到</div>'}
    <div class="foot"><span>${信.length > 1 ? `<b class="num">${i + 1}</b> / <span class="num">${信.length}</span>` : ''}${路上 ? `<em>${路上}</em>` : ''}</span>
      ${信.length > 1 ? `<button class="pill" data-open="${esc(g.项目)}" aria-pressed="${摊着 === g.项目}">
        ${摊着 === g.项目 ? '收回去' : '摊开'}</button>` : ''}</div></section>`;
}

function 画(动 = null) {
  const 天 = 天们[第几天], 组 = 按项目(天.件), 信 = 天.件.filter((x) => x.做完于), 开 = 组.find((g) => g.项目 === 摊着);
  root.innerHTML = `<header class="top"><h2>${信.length ? `${哪天(天)}寄到 <span class="num">${信.length}</span> 张` : `${哪天(天)}没有信`}</h2>
      <nav aria-label="看哪一天">${天们.slice(0, 7).reverse().map((d) => {
    const i = 天们.indexOf(d);
    return `<button class="d" data-day="${i}" aria-pressed="${i === 第几天}"><small>${i === 0 ? '今天' : `周${d.周}`}</small><b class="num">${d.日}</b></button>`;
  }).join('')}</nav></header>
    ${组.length ? `<div class="table">${组.map((g) => 一叠(天, g)).join('')}</div>` : '<p class="none">信箱是空的，这天没有做成的事。</p>'}
    ${开 ? `<section class="spread" aria-label="${esc(摊着)}这一天的全部"><h3>${esc(摊着)}<small>从新到旧</small></h3>
      <div>${开.件.filter((x) => x.做完于).map((x) => 一张(天, x, true)).join('')}</div></section>` : ''}`;
  if (动) root.querySelector(`[data-next="${动}"] .card`)?.classList.add('in');
}

root.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const { day, next, open } = b.dataset;
  if (day != null) { 第几天 = +day; 摊着 = null; 翻到.clear(); 画(); root.querySelector(`[data-day="${day}"]`).focus(); }
  if (next) { 翻到.set(next, (翻到.get(next) ?? 0) + 1); 画(next); root.querySelector(`[data-next="${next}"]`).focus({ preventScroll: true }); }
  if (open) {
    摊着 = 摊着 === open ? null : open; 画();
    root.querySelector(`[data-open="${open}"]`).focus({ preventScroll: true });
    if (摊着) root.querySelector('.spread').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
});
画();
