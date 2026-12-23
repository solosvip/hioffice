// 总控定的活，点开以后从发车牌底下抽出来的那张票：你当时怎么说的、最近几回成没成、活单在哪。数据是快照里的「自家」（看板/自家的活.py）
import { beijing } from '../../../办公楼/office/feed.js';
import { 复制 } from '../../共用/复制.js';
import { 叫哪天, esc } from '../../共用/写法.js';
import { 几时 } from './说.js';

const 那天 = (t, 现在) => 叫哪天(beijing(t), beijing(现在));
const 短 = (哪天) => 哪天.replace(/(\d+) 月 (\d+) 日/, '$1/$2'); // 排成一列的时候：12/19
const 一回 = (r, 现在) => `<li${r.成 ? '' : ' data-bad'}><i></i><time>${短(那天(r.始, 现在))} ${几时(r.始)}</time><span>${r.成 ? '' : '没成：'}${esc(r.话)}</span></li>`;

export const 票 = (x, 现在) => {
  const { 说过, 说于, 后来, 夹, 单错, 回们 } = x.自家, 说的 = (时, 怎样, 话) => `<section><h4>你${那天(时, 现在).replace(/^(?=\d)/, ' ')}${怎样}</h4><p>「${esc(话)}」</p></section>`;
  return `<li class="ticket" id="票-${esc(x.号)}"><div class="slot"><div class="paper">
      ${单错 ? `<section data-bad><h4>活单写得不对，下一回做不了</h4><p>${esc(单错)}</p></section>` : ''}
      ${说的(说于, '说的', 说过)}${后来 ? 说的(后来.时, '又改了', 后来.话) : ''}
      <section><h4>最近几回</h4>${回们.length ? `<ol class="runs">${回们.map((r) => 一回(r, 现在)).join('')}</ol>` : '<p>还没跑过</p>'}</section>
      <section><h4>活单</h4><div class="where"><p>做什么、能动哪几处都写在上面。能直接改，下一回照新的做</p>
        <button class="pill copy" data-key="抄:${esc(x.号)}" data-path="${esc(夹)}">复制位置</button></div></section>
      <p class="tip">改几点、不要了、马上试一回，跟总控说一句就行</p>
    </div></div></li>`;
};

// 开合(根, 找)：点一行就抽出来，再点收回去。找(号) 给出那一样现在的票；开着的记在还回来的那个 Set 里，重画时照它摆
export function 开合(根, 找) {
  const 开着 = new Set(), 完 = (e) => Promise.all(e.getAnimations().map((a) => a.finished.catch(() => {}))); // 关了动态效果的没有动画，马上就完
  const 抽 = async (行) => {
    const { 号 } = 行.dataset, 开 = !开着.has(号), 旧 = 行.nextElementSibling?.matches('.ticket') ? 行.nextElementSibling : null;
    开着[开 ? 'add' : 'delete'](号);
    行.querySelector('.more').setAttribute('aria-expanded', 开);
    if (!开) {
      旧?.classList.add('bye');
      if (旧) await 完(旧);
      if (!开着.has(号)) 旧?.remove();
      return;
    }
    旧?.remove(); // 正收着又点开
    行.insertAdjacentHTML('afterend', 找(号));
    const 新 = 行.nextElementSibling;
    新.classList.add('fresh');
    await 完(新);
    requestAnimationFrame(() => 新.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  };
  根.addEventListener('click', async (e) => {
    const 钮 = e.target.closest('.copy'), 行 = e.target.closest('.row[data-号]');
    if (行) 抽(行);
    if (!钮) return;
    钮.textContent = await 复制(钮.dataset.path) ? '已复制' : '没复制成';
    setTimeout(() => { 钮.textContent = '复制位置'; }, 1600);
  });
  return 开着;
}
