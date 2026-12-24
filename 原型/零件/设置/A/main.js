// 设置 A · 分类盒子：右边玻璃里翻出一页，一类一个盒子，把项目的名字牌拖进哪个盒子就归哪一类；左边真会场当场跟着换座位。
// 盒子里点名字改名、右上角删、抓着盒头调先后；最后一个虚线框加一类；点牌子冒小卡（归哪一类、搬到几楼、收掉）。
import { esc } from '../../共用/写法.js';
import { 办公室 } from '../共用/办公室.js';
import { 小卡 } from '../共用/小卡.js';
import { 快照 } from '../共用/样例.js';
import { 在类, 没分类, 名字行 } from '../共用/楼类.js';
import { 滑, 缩放 } from './动.js';
import { 能排 } from './排类.js';
import { 能拖牌 } from './拖牌.js';
import { 造牌, 写牌 } from './牌.js';

const { 本, 叶 } = 办公室({ 快照, 占右边: true });
叶.innerHTML = `<div class="wrap"><header class="top"><h2>设置</h2><p></p></header><div class="boxes"></div></div>`;
const 版 = 叶.querySelector('.wrap'), 句 = 叶.querySelector('.top p'), 栏 = 叶.querySelector('.boxes');

const 叉 = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7"/></svg>';
const 造 = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
const 盒们 = new Map(), 牌们 = new Map(); // 同一个项目、同一类一直是同一个元素：滑得过去，焦点也不丢
const 槽 = 造(`<section class="box tray" data-slide="box" data-kind="${没分类}" aria-label="${没分类}">
  <header class="khead plain"><h3 class="kname">${没分类}</h3><span class="kn"></span></header><div class="tags"></div></section>`);
const 添 = 造('<section class="box addbox" data-slide="box" data-add><div class="slotin"></div><p class="kerr" role="alert" hidden></p></section>');

let 改 = null, 加 = null, 画着 = false; // 改 = 正在改名的那一类；加 = 正在填新类名

const 造盒 = () => 造(`<section class="box card cat" data-slide="box">
  <header class="khead"><span class="kslot"></span><span class="kn"></span><button class="kx">${叉}</button></header>
  <p class="kerr" role="alert" hidden></p><div class="tags"></div></section>`);

// 子元素照这个顺序摆好；已经在位子上的一动不动，免得焦点被挪丢
function 排好(父, 子们) {
  子们.forEach((el, i) => { if (父.children[i] !== el) 父.insertBefore(el, 父.children[i] ?? null); });
  while (父.children.length > 子们.length) 父.lastElementChild.remove();
}
const 报错 = (p, 话) => { p.textContent = 话 || ''; p.hidden = !话; };

function 写盒(el, 类) {
  el.dataset.kind = 类;
  el.setAttribute('aria-label', 类);
  const 位 = el.querySelector('.kslot'), 正改 = 改?.类 === 类;
  if (正改 && !位.querySelector('input')) {
    位.innerHTML = `<input class="kin" maxlength="8" aria-label="给这一类起名" value="${esc(改.值)}">`;
  } else if (!正改 && 位.querySelector('button')?.textContent !== 类) {
    位.innerHTML = `<button class="kname" title="点一下改名；Alt 加上下键调先后">${esc(类)}</button>`;
  }
  el.querySelector('.kx').setAttribute('aria-label', `删掉「${类}」这一类`);
  报错(el.querySelector('.kerr'), 正改 && 改.错);
}

function 写添() {
  const 里 = 添.querySelector('.slotin');
  if (加 && !里.querySelector('input')) 里.innerHTML = '<input class="ain" maxlength="8" placeholder="新的一类叫什么" aria-label="新的一类叫什么">';
  else if (!加 && !里.querySelector('button')) 里.innerHTML = '<button class="add">＋ 加一类</button>';
  报错(添.querySelector('.kerr'), 加?.错);
}

function 写页() {
  const 局 = 本.局, 未 = 在类(局, 没分类).length, 总 = 局.楼们.length;
  句.textContent = 未 ? `${总} 个项目，${未} 个还没分类` : `${总} 个项目都分好类了`;
  for (const [类, el] of 盒们) if (!局.类们.includes(类)) { el.remove(); 盒们.delete(类); }
  const 盒 = 局.类们.map((类) => {
    const el = 盒们.get(类) ?? 盒们.set(类, 造盒()).get(类);
    el.style.transition = 'none'; el.style.translate = ''; // 拖着换先后留下的挪动，重画时一起收掉（从那儿滑过去）
    return el;
  });
  盒.forEach((el, i) => 写盒(el, 局.类们[i]));
  写添();
  排好(栏, [...盒, 添, 槽]);
  for (const [名, el] of 牌们) {
    if (局.楼们.some((x) => x.名 === 名)) continue;
    const 邻 = el.nextElementSibling ?? el.previousElementSibling; // 收掉了：小卡关上以后焦点没处放，落到旁边那块上
    setTimeout(() => {
      const 焦 = document.activeElement;
      if (焦 === document.body || 焦?.closest('#pc[hidden]')) 邻?.focus({ preventScroll: true });
    });
    el.remove(); 牌们.delete(名);
  }
  const 牌 = (x) => {
    const el = 牌们.get(x.名) ?? 牌们.set(x.名, 造牌(x)).get(x.名);
    写牌(el, x);
    return el;
  };
  for (const [el, 类] of [...盒.map((el, i) => [el, 局.类们[i]]), [槽, 没分类]]) {
    const 们 = 在类(局, 类);
    el.querySelector('.kn').textContent = 们.length || '';
    排好(el.querySelector('.tags'), 们.map(牌));
  }
  版.classList.remove('tight'); // 一屏放不下就排紧一点
  if (叶.scrollHeight > 叶.clientHeight + 1) 版.classList.add('tight');
  for (const el of 盒) el.style.transition = '';
}

function 画(要落) {
  const 焦 = document.activeElement;
  画着 = true;
  const 落 = 滑(叶, 写页, 要落);
  画着 = false;
  if (焦 && 焦 !== document.activeElement && 焦.isConnected && 叶.contains(焦)) 焦.focus({ preventScroll: true });
  const 要焦 = 改?.要焦 ? 盒们.get(改.类)?.querySelector('input') : 加?.要焦 ? 添.querySelector('input') : null;
  if (要焦) { 要焦.focus({ preventScroll: true }); 要焦.select(); (改 ?? 加).要焦 = false; }
  return 落;
}
画();

let 要落 = null, 落点 = null; // 拖着的牌子松手时要知道飞到哪
本.听(() => { 落点 = 画(要落); 要落 = null; });
addEventListener('resize', () => 画());

const 卡 = 小卡(本, { 锚: (名) => 牌们.get(名)?.getBoundingClientRect() });

// —— 改名、加、删、调先后 ——
const 定改名 = (值) => {
  if (!改) return;
  const 旧 = 改.类;
  try {
    const 新 = 名字行(本.局, 值, 旧);
    改 = null;
    if (新 === 旧) return 画();
    盒们.set(新, 盒们.get(旧)); 盒们.delete(旧);
    本.做('改类名', 旧, 新);
  } catch (e) { 改.错 = e.message; 改.值 = 值; 画(); }
};
const 定加类 = (值) => {
  if (!加) return;
  if (!值.trim()) { 加 = null; return 画(); }
  try {
    const 新 = 名字行(本.局, 值);
    加 = null;
    本.做('加类', 新);
  } catch (e) { 加.错 = e.message; 画(); }
};
const 挪 = (类, 到) => { const 前 = 本.局; 本.做('挪类', 类, 到); if (本.局 === 前) 画(); };
const 新类名 = () => {
  let 名 = '新的一类';
  for (let i = 2; 本.局.类们.includes(名); i++) 名 = i < 10 ? `新一类${i}` : `新类${i}`;
  return 名;
};

叶.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const 类 = b.closest('.cat')?.dataset.kind;
  if (b.matches('.tag')) 卡.开(b.dataset.name, b);
  else if (b.matches('.kname')) { 改 = { 类, 值: 类, 要焦: true }; 画(); }
  else if (b.matches('.kx')) {
    const 位 = 本.局.类们.indexOf(类);
    本.做('删类', 类);
    const 下 = 盒们.get(本.局.类们[Math.min(位, 本.局.类们.length - 1)]);
    (下?.querySelector('.kname') ?? 添.querySelector('button'))?.focus({ preventScroll: true });
  } else if (b.matches('.add')) { 加 = { 要焦: true }; 画(); }
});
叶.addEventListener('keydown', (e) => {
  const 框 = e.target.closest('.kin, .ain');
  if (框) {
    const 盒 = 框.closest('.cat'); // 定完这个框就拆掉了，先记住它在哪一盒
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); 框.matches('.kin') ? 定改名(框.value) : 定加类(框.value); }
    else if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      const 类 = 改?.类;
      改 = null; 加 = null; 画();
      (类 ? 盒们.get(类)?.querySelector('.kname') : 添.querySelector('button'))?.focus({ preventScroll: true });
      return;
    }
    if (e.key !== 'Enter') return;
    // 定好了焦点回到这一类的名字上，接着用键盘
    if (!改 && !加) (盒?.querySelector('.kname') ?? 添.querySelector('button'))?.focus({ preventScroll: true });
    return;
  }
  const 盒 = e.target.closest('.cat'), 步 = { ArrowUp: -1, ArrowDown: 1 }[e.key];
  if (盒 && e.altKey && 步 && e.target.closest('.khead')) {
    e.preventDefault();
    挪(盒.dataset.kind, 本.局.类们.indexOf(盒.dataset.kind) + 步);
  }
});
叶.addEventListener('focusout', (e) => { // 点别处也算定
  if (画着 || !e.target.isConnected) return;
  if (e.target.matches('.kin')) 定改名(e.target.value);
  else if (e.target.matches('.ain')) 定加类(e.target.value);
});
能排(栏, { 比: () => 缩放(叶), 定: 挪 });

能拖牌({
  叶, 栏, 添, 拿起: () => 卡.关(),
  落下: (牌, 盒) => {
    要落 = 牌;
    if (盒 === 添) { // 拖到「加一类」上：新开一类收下它，名字框开着等填
      const 新 = 新类名();
      改 = { 类: 新, 值: 新, 要焦: true };
      本.做(['加类', 新], ['归类', 牌.dataset.name, 新]);
    } else 本.做('归类', 牌.dataset.name, 盒.dataset.kind);
    return 落点;
  },
});
