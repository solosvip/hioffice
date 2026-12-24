// 点一个项目冒出来的小卡：左边归哪一类，右边一块电梯按钮搬到几楼，没人的还能收掉。不会拖、不想拖的，在这儿都做得成。
// 小卡(本, { 锚(名) → 那块牌子在屏幕上的框，没了给 null；最右() → 卡最多站到哪儿，不给就是窗口边 }) → { 开(名), 关(), 开着谁 }
//   改一下当场生效，卡不关，跟着那块牌子走；点别处、按 Esc 关上
import { 头像 } from '../../共用/头像.js';
import { esc } from '../../共用/写法.js';
import { 在楼, 没分类, 最低, 最高, 名字行 } from './楼类.js';

const 一排 = 4, 边 = 16;
const 勾 = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.4l3 3 6-6.6"/></svg>';

export function 小卡(本, { 锚, 最右 = () => innerWidth }) {
  document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" href="${new URL('./小卡.css', import.meta.url).href}">`);
  const 卡 = document.createElement('div');
  卡.id = 'pc'; 卡.setAttribute('role', 'dialog'); 卡.hidden = true;
  document.body.append(卡);
  let 名 = null, 加着 = false, 从哪 = null;
  const 项目 = () => 本.局.楼们.find((x) => x.名 === 名);

  // 电梯按钮：最底下一排最低，往上越来越高；比最高那层再多给两层，凑满一排
  function 楼板(我) {
    const 顶 = Math.max(...本.局.楼们.map((x) => x.楼)) + 2, 几排 = Math.ceil((顶 - 最低 + 1) / 一排);
    return Array.from({ length: 几排 }, (_, i) => 几排 - 1 - i).flatMap((排) => Array.from({ length: 一排 }, (_, j) => 最低 + 排 * 一排 + j))
      .map((楼) => {
        if (楼 > 最高) return '<span></span>';
        const 谁 = 在楼(本.局, 楼), 说 = 谁 === 我 ? '就住这一层' : 谁 ? `住着${谁.名}，点了两家对调` : '空着，点了就搬过去';
        const 记号 = 谁 === 我 ? ' aria-current="true"' : 谁 ? ' data-lived' : '';
        return `<button class="fl" data-floor="${楼}" data-say="${楼} 楼${esc(说)}"${记号} aria-label="${楼} 楼，${esc(说)}">${楼}</button>`;
      }).join('');
  }
  function 画() {
    const 我 = 项目();
    if (!我) return 关();
    const 类们 = [...本.局.类们, 没分类];
    卡.setAttribute('aria-label', `${我.名}：归哪一类、住几楼`);
    卡.innerHTML = `<header><img class="face" src="${头像(我.样, { px: 44 })}" width="44" height="44" alt=""><b>${esc(我.名)}</b><small>${esc(我.说)}</small></header>
      <section><h3>归哪一类</h3><div class="ks" role="radiogroup" aria-label="归哪一类">${类们.map((类) => {
    const 是 = (我.类 || 没分类) === 类;
    return `<button role="radio" aria-checked="${是}" data-kind="${esc(类)}">${esc(类)}${是 ? 勾 : ''}</button>`;
  }).join('')}${加着 ? '<input maxlength="8" placeholder="名字，最多 4 个字" aria-label="新的一类叫什么">' : '<button class="add" data-add>＋ 加一类</button>'}</div></section>
      <section><h3>搬到几楼</h3><div class="fls">${楼板(我)}</div></section>
      <footer><span class="how">住在 ${我.楼} 楼</span>${我.能收 ? '<button class="gone" data-gone>收掉</button>' : ''}</footer>`;
    卡.querySelector('input')?.focus();
    卡.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }
  function 摆(头一回) {
    const r = 名 && 锚(名);
    if (!r) return;
    const W = 卡.offsetWidth, H = 卡.offsetHeight, 夹 = (x, 大) => Math.max(边, Math.min(大 - 边, x));
    // 牌子底下放得下就放底下，不然放上面；左右先和牌子对齐，再收进窗口
    const 下 = r.bottom + 8 + H <= innerHeight - 边, 上 = 下 ? r.bottom + 8 : r.top - 8 - H;
    卡.style.setProperty('--dy', 下 ? '-8px' : '8px');
    if (头一回) 卡.style.transition = 'none';
    卡.style.left = `${Math.round(夹(r.left, 最右() - W))}px`;
    卡.style.top = `${Math.round(Math.max(边, Math.min(innerHeight - 边 - H, 上)))}px`;
    if (头一回) { void 卡.offsetWidth; 卡.style.transition = ''; }
  }
  function 开(谁, 焦点) {
    if (名 === 谁) return 关();
    名 = 谁; 加着 = false; 从哪 = 焦点 ?? document.activeElement;
    卡.hidden = false;
    画(); 摆(true);
    卡.classList.remove('in'); void 卡.offsetWidth; 卡.classList.add('in');
    卡.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true });
  }
  function 关() {
    if (!名) return;
    名 = null; 卡.hidden = true;
    if (从哪?.isConnected) 从哪.focus({ preventScroll: true });
  }
  const 说 = (话) => { 卡.querySelector('.how').textContent = 话; };
  const 不行 = (e) => { 说(e.message); 卡.querySelector('.how').classList.add('bad'); return false; };
  const 试 = (...步) => { try { 本.做(...步); return true; } catch (e) { return 不行(e); } };

  卡.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.kind) 试('归类', 名, b.dataset.kind);
    else if (b.dataset.floor) 试('换楼', 名, +b.dataset.floor);
    else if ('gone' in b.dataset) { if (试('收掉', 名)) 关(); }
    else if ('add' in b.dataset) { 加着 = true; 画(); }
  });
  卡.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && e.target.matches('input')) {
      try { const 新 = 名字行(本.局, e.target.value); 加着 = false; 本.做(['加类', 新], ['归类', 名, 新]); } catch (错) { 不行(错); }
    }
    const 圈 = e.target.closest('.ks') && { ArrowDown: 1, ArrowUp: -1 }[e.key];
    const 板 = e.target.closest('.fls') && { ArrowDown: 一排, ArrowUp: -一排, ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!圈 && !板) return;
    e.preventDefault();
    const 们 = [...e.target.parentElement.querySelectorAll('button')];
    们[们.indexOf(e.target) + (圈 || 板)]?.focus();
  });
  addEventListener('keydown', (e) => { // 开着就先关它，不管手在哪；整页的 Esc 轮不到
    if (e.key !== 'Escape' || !名) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (加着) { 加着 = false; 画(); 卡.querySelector('.add').focus(); } else 关();
  }, true);
  for (const 事 of ['pointerover', 'focusin']) 卡.addEventListener(事, (e) => {
    const b = e.target.closest('[data-say]'), 我 = 项目();
    if (我) { 说(b ? b.dataset.say : `住在 ${我.楼} 楼`); 卡.querySelector('.how').classList.remove('bad'); }
  });
  addEventListener('pointerdown', (e) => { if (名 && !卡.contains(e.target) && !e.target.closest?.('[data-name], #say')) 关(); }, true);
  addEventListener('blur', () => { if (document.activeElement?.tagName === 'IFRAME') 关(); }); // 点到左边会场里去了
  addEventListener('resize', () => 摆());
  本.听(() => {
    if (!名) return;
    const 前 = 卡.contains(document.activeElement) ? document.activeElement.dataset : null;
    画();
    if (前?.floor) 卡.querySelector('[aria-current]')?.focus({ preventScroll: true });
    else if (前) 卡.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true });
    setTimeout(() => 摆(), 30); // 等牌子换好地方
  });
  return { 开, 关, 摆, get 开着谁() { return 名; } };
}
