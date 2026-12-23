// 随身话筒：窗口底下正中一直有一颗，总控站在上面；点开变宽，往上长出整段对话。
// 它答完而你没开着时，冒一句话出来。斜杠键随时叫开，Esc 收起。
// 话筒(总) → { el, 框, 开(要), 开着() }；页面要引 话筒.css，想挪地方就在页面上设 --mic-x（默认正中）
import { esc } from '../../共用/写法.js';
import { createModel } from '../../进度/M/model.js';
import { 认名, 对话, 态话 } from '../共用/话.js';
import { 小台 } from '../共用/小台.js';
import { 说话框, 问问看 } from '../共用/说话框.js';
import { 由谁当 } from '../共用/由谁当.js';

export function 话筒(总, { 认 = 认名(createModel().groups) } = {}) {
  const el = document.createElement('section');
  el.className = 'mic'; el.setAttribute('aria-label', '跟总控说');
  el.innerHTML = `<div class="sheet"><header><h2>总控</h2><em></em><div class="role"></div><button class="fold" aria-label="收起"></button></header>
    <ol class="turns"></ol><div class="tips">${问问看.map((x) => `<button type="button">${x}</button>`).join('')}</div></div>
    <button class="toast" hidden></button>
    <div class="dock"><div class="fig" aria-hidden="true"></div><button class="open"><b>跟总控说</b><kbd>/</kbd></button><div class="mouth"></div></div>`;
  document.body.append(el);
  const 选 = (s) => el.querySelector(s), 段 = 选('.turns'), 条 = 选('.toast');
  小台(选('.fig'), 总, { 脚下: 0.6 });
  const 框 = 说话框(选('.mouth'), 总);
  由谁当(选('.role'), 总);

  const 开着 = () => el.dataset.open !== undefined;
  function 开(要) {
    el.toggleAttribute('data-open', 要);
    选('.sheet').inert = 选('.mouth').inert = !要; 选('.open').inert = 要;
    if (要) { 条.hidden = true; 段.scrollTop = 段.scrollHeight; 框.box.focus({ preventScroll: true }); } else 框.box.blur();
  }
  选('.open').onclick = 条.onclick = () => 开(true);
  选('.fold').onclick = () => 开(false);
  选('.tips').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) 总.说(b.textContent); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && 开着()) 开(false);
    if (e.key === '/' && !开着() && !e.target.closest('input, textarea')) { e.preventDefault(); 开(true); }
  });
  addEventListener('pointerdown', (e) => { if (开着() && !el.contains(e.target) && !e.target.closest('.scenes')) 开(false); });
  // 点到嵌着的画面上，这一页收不到那一下，只看得到焦点进了框里：也算点在外面
  addEventListener('blur', () => { if (开着() && document.activeElement?.tagName === 'IFRAME') 开(false); });

  let 完了 = null, 收 = 0;
  总.变((现) => {
    const 完 = 现.件们.filter((x) => x.态 === '做完'), 做 = 现.件们.find((x) => x.态 === '在做');
    const 新 = 完了 !== null && 完.length > 完了 ? 完.at(-1) : null;
    const 牌 = { 忙: 做?.步.at(-1) ?? '在想', 等准: '它等你点一下', 没开: '总控没开着' };
    完了 = 完.length;
    el.dataset.s = 现.态;
    选('header em').textContent = 现.态 === '等准' ? 现.等什么 : 态话[现.态];
    选('.open b').textContent = 牌[现.态] ?? '跟总控说';
    段.innerHTML = 对话(现.件们, 认); 段.scrollTop = 段.scrollHeight;
    选('.tips').hidden = 现.件们.length > 0;
    if (新 && !开着()) {
      条.innerHTML = `<small>${esc(新.说)}</small><p>${认(新.答)}</p>`; 条.hidden = false;
      clearTimeout(收); 收 = setTimeout(() => { 条.hidden = true; }, 12000);
    }
  });
  开(false);
  return { el, 框, 开, 开着 };
}
