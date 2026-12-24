// 随身话筒：窗口底下正中一直有一颗，总控站在上面，它在干嘛就写在上面；点开变宽，往上长出整段对话。
// 它答完、或者哪句没送到，而你没开着时，冒一句话出来；没点它，过一会儿收成话筒上的一个小点。斜杠键随时叫开，Esc 收起。
// 话筒(总) → { el, 框, 开(要), 开着(), 放进(句), 让(要) }；页面要引 话筒.css，想挪地方就在页面上设 --mic-x（默认正中）。
//   让：它底下有别的要点（会场那块开着题，「提交给 AI」就在它那儿），先沉到窗口底下；斜杠键照样叫得出来，收起又沉回去
import { live, subscribe } from '../../../办公楼/office/feed.js';
import { esc } from '../../共用/写法.js';
import { createModel } from '../../进度/M/model.js';
import { translate } from '../../进度/M/真数据.js';
import { 一行字 } from '../共用/答的.js';
import { 认名, 摆对话, 态话, 盯着完的 } from '../共用/话.js';
import { 小台 } from '../共用/小台.js';
import { 说话框, 问问看 } from '../共用/说话框.js';
import { 由谁当 } from '../共用/由谁当.js';

const 楼层页 = new URL('../../../办公楼/office.html', import.meta.url).pathname;
const 去那层 = (g) => `${楼层页}#${encodeURIComponent(live ? g.name : g.floor)}`;
// 有哪些组、组长长什么样：真的从快照里来，变了才说一声；单独打开的原型用示例的
function 组们(fn) {
  if (!live) { fn(createModel().groups); return; }
  let 上回 = '';
  subscribe((快照) => {
    const 列 = translate(快照).groups.filter((g) => g.people.length), 印 = JSON.stringify(列.map((g) => [g.name, g.people.map((p) => p.look)]));
    if (印 !== 上回) { 上回 = 印; fn(列); }
  });
}

export function 话筒(总) {
  const el = document.createElement('section');
  el.className = 'mic'; el.setAttribute('aria-label', '跟总控说');
  el.innerHTML = `<div class="sheet"><header><h2>总控</h2><em></em><div class="role"></div><button class="fold" aria-label="收起"></button></header>
    <ol class="turns" tabindex="0" aria-label="说过的话"></ol><div class="tips">${问问看.map((x) => `<button type="button">${x}</button>`).join('')}</div>
      <button class="go below" hidden>下面有新的</button></div>
    <button class="toast" hidden></button>
    <div class="dock"><div class="fig" aria-hidden="true"></div><button class="open"><b>跟总控说</b><kbd>/</kbd></button>
      <button class="go act" hidden></button><div class="mouth"></div></div>`;
  document.body.append(el);
  const 选 = (s) => el.querySelector(s), 段 = 选('.turns'), 条 = 选('.toast'), 去 = 选('.act'), 下面 = 选('.below');
  小台(选('.fig'), 总, { 脚下: 0.6 });
  const 框 = 说话框(选('.mouth'), 总), 摆 = 摆对话(段, (有) => { 下面.hidden = !有; });
  const 角 = 由谁当(选('.role'), 总);

  const 开着 = () => el.dataset.open !== undefined;
  let 原处 = null; // 点开前光标在哪，收起时还回去；用鼠标点开的没有，免得收起后话筒上留一圈焦点框
  function 开(要) {
    const 焦点 = document.activeElement, 在里头 = el.contains(焦点);
    if (要 && !开着()) 原处 = 焦点?.matches(':focus-visible') ? 焦点 : null;
    el.toggleAttribute('data-open', 要);
    选('.sheet').inert = 选('.mouth').inert = !要; 选('.open').inert = 去.inert = 要; 写牌();
    if (!要) {
      角.收();
      if (在里头) { 焦点.blur(); 原处?.focus({ preventScroll: true }); }
      return;
    }
    条.hidden = true; delete el.dataset.unread;
    摆.到底(); 框.box.focus({ preventScroll: true });
  }
  选('.open').onclick = 条.onclick = () => 开(true);
  选('.fold').onclick = () => 开(false);
  下面.onclick = () => { 摆.去看(); 框.box.focus({ preventScroll: true }); };
  // 没点开也能直接「去看」「叫它来」；没成、或者有话要告诉你，就点开了写在框上
  去.onclick = async () => {
    if (总.看().态 !== '等准') { 开(true); el.querySelector('.call').click(); return; }
    const 果 = await 框.办(总.去看());
    if (果.错 || 果.话) 开(true);
  };
  选('.tips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) 框.办(总.说(b.textContent)); });
  段.addEventListener('click', (e) => {
    const 件 = e.target.closest('.again') && 总.看().件们.find((x) => String(x.号) === e.target.closest('.again').dataset.n);
    if (件) 框.办(总.说(件.说, 件.号));
  });

  // 替他把一句话写进框里，不发：点开；框里已经有字就接在后面另起一行。它没开着时框收着，说一声字没丢
  function 放进(句) {
    window.focus(); // 他多半是在嵌着的那一页里点的：焦点先回到这一页
    开(true);
    const 有 = 框.box.value.trimEnd();
    框.填(有 ? `${有}\n${句}` : 句);
    if (['没开', '等准'].includes(el.dataset.s)) 框.说明('这句先放在框里了，它来了就看得见');
  }
  const 键 = (e) => {
    if (e.key === 'Escape' && !e.isComposing && 开着()) 开(false);
    if (e.key === '/' && !开着() && !e.isComposing && !e.metaKey && !e.ctrlKey && !e.altKey && !e.target.closest?.('input, textarea, [contenteditable]')) {
      e.preventDefault(); window.focus(); 开(true);
    }
  };
  addEventListener('keydown', 键);
  addEventListener('pointerdown', (e) => { if (开着() && !e.composedPath().includes(el) && !e.target.closest('.scenes')) 开(false); });
  // 点到嵌着的画面上，这一页收不到那一下，只看得到焦点进了框里：也算点在外面
  addEventListener('blur', () => { if (开着() && document.activeElement?.tagName === 'IFRAME') 开(false); });

  const 新完的 = 盯着完的();
  let 认 = esc, 认牌 = esc, 收 = 0;
  function 冒(件) {
    条.innerHTML = `<small>${件.态 === '没送到' ? '没送到：' : ''}${esc(件.说 || '它自己来说一声')}</small><p>${认牌(一行字(件.答))}</p>`;
    条.hidden = false; el.dataset.unread = '';
    clearTimeout(收); 收 = setTimeout(() => { 条.hidden = true; }, 12000);
  }
  function 写牌() {
    const { 态, 件们 } = 总.看(), 做 = 件们.find((x) => x.态 === '在做');
    选('.open b').textContent = { 忙: 做?.步.at(-1) ?? '在想', 等准: '它等你点一下', 没开: '总控没开着', 正在开: '总控正在来', 断了: '和看板断开了' }[态]
      ?? (框.box.value.trim() ? '还有半句没说完' : '跟总控说');
  }
  function 画(现) {
    const 件 = 新完的(现);
    el.dataset.s = 现.态;
    选('header em').textContent = 态话[现.态] ?? '';
    写牌();
    去.hidden = !['等准', '没开'].includes(现.态); 去.textContent = 现.态 === '等准' ? '去看' : '叫它来';
    摆(现.件们, 认);
    选('.tips').hidden = 现.件们.length > 0 || ['没开', '等准', '断了'].includes(现.态);
    if (件 && !开着()) 冒(件);
  }
  组们((列) => { 认 = 认名(列, 去那层); 认牌 = 认名(列); 画(总.看()); });
  总.变(画);
  const { 字, 按过 } = 总.没说完的;
  if (字) 框.填(字);
  开(!!按过);
  if (按过) 框.说明('hioffice 刚重开过，这句还没送出去，再按一下回车');
  return { el, 框, 开, 开着, 放进, 让: (要) => el.toggleAttribute('data-aside', 要) };
}
