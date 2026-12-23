// B · 随身话筒：窗口底下一直有一条，翻到哪一块都在。平时小小一颗，它站在上面；点开变宽，往上长出整段对话。
// 它答完而你没开着时，冒一句话出来；点一下看整段。斜杠键随时叫开，Esc 收起。
import { esc } from '../../共用/写法.js';
import { createModel } from '../../进度/M/model.js';
import { 假总控 } from '../共用/假总控.js';
import { 认名, 对话, 态话 } from '../共用/话.js';
import { 小台 } from '../共用/小台.js';
import { 说话框, 问问看 } from '../共用/说话框.js';
import { 由谁当 } from '../共用/由谁当.js';
import { 示例开关 } from '../共用/示例开关.js';
import { 铺底 } from '../共用/底.js';

const 总 = 假总控(), 认 = 认名(createModel().groups);
铺底(document.getElementById('back'));
const el = document.createElement('section');
el.className = 'mic'; el.setAttribute('aria-label', '跟总控说');
el.innerHTML = `<div class="sheet"><header><h2>总控</h2><em></em><div class="role"></div><button class="fold" aria-label="收起"></button></header>
  <ol class="turns"></ol><div class="tips">${问问看.map((x) => `<button type="button">${x}</button>`).join('')}</div></div>
  <button class="toast" hidden></button>
  <div class="dock"><div class="fig" aria-hidden="true"></div><button class="open"><b>跟总控说</b><kbd>/</kbd></button><div class="mouth"></div></div>`;
document.body.append(el);
const 选 = (s) => el.querySelector(s), 段 = 选('.turns'), 条 = 选('.toast');
小台(选('.fig'), 总);
const 框 = 说话框(选('.mouth'), 总);
由谁当(选('.role'), 总); 示例开关(总);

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

let 完了 = null, 收 = 0;
总.变((现) => {
  const 完 = 现.件们.filter((x) => x.态 === '做完'), 新 = 完了 !== null && 完.length > 完了 ? 完.at(-1) : null, 做 = 现.件们.find((x) => x.态 === '在做');
  完了 = 完.length;
  el.dataset.s = 现.态;
  选('header em').textContent = 现.态 === '等准' ? 现.等什么 : 态话[现.态];
  选('.open b').textContent = 现.态 === '忙' ? 做?.步.at(-1) ?? '在想' : 现.态 === '等准' ? '它等你点一下' : 现.态 === '没开' ? '总控没开着' : '跟总控说';
  段.innerHTML = 对话(现.件们, 认); 段.scrollTop = 段.scrollHeight;
  选('.tips').hidden = 现.件们.length > 0;
  if (新 && !开着()) {
    条.innerHTML = `<small>${esc(新.说)}</small><p>${认(新.答)}</p>`; 条.hidden = false;
    clearTimeout(收); 收 = setTimeout(() => { 条.hidden = true; }, 12000);
  }
});
开(false);
window.__总 = { 总, 框, 开 };
