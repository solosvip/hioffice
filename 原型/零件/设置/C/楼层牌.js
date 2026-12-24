// 右边那块楼层牌：和大楼大堂里那种一样，一层一行，高的在上；左边一列是几楼，钉死不动，动的是住在里头的项目。
// 拖一行到别的楼就搬过去，有人住着的当场让出来（两家对调）；空着的楼画成虚线，最上头总多留一层给你搬。
// 楼层牌(叶, 本, { 点(名, 元素), 指(名｜null) }) → { 框(名) 那一行在屏幕上哪儿, 亮(名｜null, 去) 左边会场指着谁、要去哪一类 }
import { 头像 } from '../../共用/头像.js';
import { esc } from '../../共用/写法.js';
import { 在楼, 没分类, 最低, 最高 } from '../共用/楼类.js';
import { 能拖 } from '../共用/拖.js';
import { 坐稳 } from '../共用/坐稳.js';

const 行高 = [48, 64]; // 一行最矮、最高（含行间那 4）：窗口高就松一点
const 造 = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

export function 楼层牌(叶, 本, { 点, 指 }) {
  叶.innerHTML = `<div class="wrap"><header class="top"><h2>设置</h2><p>拖一行换楼层，那层住着别家就两家对调</p></header>
    <div class="shaft"><div class="lvs" aria-hidden="true"></div></div></div>`;
  const 井 = 叶.querySelector('.shaft'), 层们 = 叶.querySelector('.lvs'), 住户 = new Map();
  let 先看 = null, 顶 = 0, 高 = 0, 外头 = null; // 先看：正拖着，要是放在这儿会怎样 { 名, 楼 }；外头：左边会场指着谁 { 名, 去 }
  const 比 = () => 叶.getBoundingClientRect().width / 叶.offsetWidth || 1; // 窗口窄时整页缩小过一点
  const 谁 = (名) => 本.局.楼们.find((x) => x.名 === 名);
  const 几楼 = (x) => (!先看 ? x.楼 : x.名 === 先看.名 ? 先看.楼 : x.楼 === 先看.楼 ? 谁(先看.名).楼 : x.楼);

  function 摆() {
    const 局 = 本.局, 最上 = Math.min(最高, Math.max(最低, ...局.楼们.map((x) => x.楼)) + 1), 几层 = 最上 - 最低 + 1;
    const 剩 = 叶.clientHeight - 井.offsetTop - 20; // 20 是底下留白
    const 要高 = Math.max(行高[0], Math.min(行高[1], Math.floor(剩 / 几层)));
    if (最上 !== 顶 || 要高 !== 高) {
      [顶, 高] = [最上, 要高];
      井.style.setProperty('--h', `${高}px`); 井.style.height = `${几层 * 高}px`; 井.toggleAttribute('data-low', 高 < 56);
      层们.innerHTML = Array.from({ length: 几层 }, (_, i) => `<div class="lv" data-floor="${顶 - i}"><b>${顶 - i}F</b><i></i></div>`).join('');
    }
    for (const [名, el] of 住户) if (!谁(名)) { el.remove(); 住户.delete(名); }
    for (const x of 局.楼们) {
      let el = 住户.get(x.名);
      if (!el) {
        el = 造(`<button class="home" data-name="${esc(x.名)}"><i class="sit"><img src="${头像(x.样, { px: 48, 状态: x.在 ? 'waiting' : 'idle' })}" alt=""></i>
          <span><b>${esc(x.名)}</b><small></small></span><em></em></button>`);
        住户.set(x.名, el); 井.append(el);
        坐稳(el.querySelector('img')); // 要先进了页面才读得到照片
      }
      el.style.setProperty('--i', 顶 - 几楼(x));
      el.toggleAttribute('data-off', !x.在);
      el.querySelector('small').textContent = x.说;
      el.setAttribute('aria-label', `${x.名}，${x.楼} 楼，${x.类 || 没分类}，${x.说}`);
      写类(x, el);
    }
    // 读屏、Tab 照从高到低走
    [...局.楼们].sort((a, b) => b.楼 - a.楼).forEach((x, i) => {
      const el = 住户.get(x.名);
      if (井.children[i + 1] !== el) 井.insertBefore(el, 井.children[i + 1] ?? null);
    });
    亮层();
  }
  function 写类(x, el = 住户.get(x.名)) {
    const 牌 = el.lastElementChild, 要去 = 外头?.名 === x.名 ? 外头.去 : null, 字 = 要去 ?? (x.类 || 没分类);
    if (牌.textContent && 牌.textContent !== 字 && !要去 && !牌.hasAttribute('data-go')) { 牌.classList.remove('new'); void 牌.offsetWidth; 牌.classList.add('new'); }
    牌.textContent = 字;
    牌.toggleAttribute('data-go', !!要去); 牌.toggleAttribute('data-none', !要去 && !x.类);
  }
  let 指着 = null;
  function 亮层() { // 指着哪一家、拖到哪一层，那层的楼号就是黑的
    const 层 = 先看?.楼 ?? 谁(外头?.名 ?? 指着)?.楼;
    for (const el of 层们.children) el.toggleAttribute('data-on', +el.dataset.floor === 层);
    for (const [名, el] of 住户) el.toggleAttribute('data-on', 名 === 外头?.名);
  }

  井.addEventListener('pointerover', (e) => {
    const 名 = e.target.closest('.home')?.dataset.name ?? null;
    if (名 !== 指着 && !先看) { 指着 = 名; 亮层(); 指(名); }
  });
  井.addEventListener('pointerleave', () => { 指着 = null; 亮层(); 指(null); });
  井.addEventListener('click', (e) => { const b = e.target.closest('.home'); if (b) 点(b.dataset.name, b); });
  井.addEventListener('keydown', (e) => { // 不会拖的：Alt 加上下键一层一层搬
    const b = e.target.closest('.home'), 步 = { ArrowUp: 1, ArrowDown: -1 }[e.key];
    if (!b || !步) return;
    e.preventDefault();
    const x = 谁(b.dataset.name);
    if (e.altKey) { if (x.楼 + 步 >= 最低 && x.楼 + 步 <= 最高) { 本.做('换楼', x.名, x.楼 + 步); b.focus(); } } else {
      const 们 = [...井.querySelectorAll('.home')];
      们[们.indexOf(b) - 步]?.focus();
    }
  });

  const 哪层 = ({ x, y }) => { // 手在哪一层；离开这块牌子就是不搬了
    const r = 井.getBoundingClientRect();
    if (x < r.left - 24 || x > r.right + 24 || y < r.top - 24 || y > r.bottom + 24) return null;
    return Math.max(最低, Math.min(顶, 顶 - Math.floor((y - r.top) / (高 * 比()))));
  };
  let 影字 = null;
  能拖(井, {
    选: '.home', 滚: 叶,
    拿(el) {
      const 影 = 造('<div class="lift"></div>'), 副 = el.cloneNode(true);
      副.removeAttribute('data-name'); 副.classList.remove('new');
      副.style.cssText = `position:static;transform:none;transition:none;width:${el.offsetWidth}px;height:${el.offsetHeight}px;`
        + `scale:${比()};transform-origin:0 0`;
      影.append(副); 影字 = 副.lastElementChild; 影字.className = '';
      return { 影, 框: el.getBoundingClientRect() };
    },
    移(点, el) {
      const x = 谁(el.dataset.name), 楼 = 哪层(点), 他 = 楼 && 在楼(本.局, 楼);
      先看 = { 名: x.名, 楼: 楼 ?? x.楼 };
      影字.textContent = 他 && 他 !== x ? `和${他.名}对调` : 楼 && 楼 !== x.楼 ? `搬到 ${楼} 楼` : x.类 || 没分类;
      影字.toggleAttribute('data-go', !!楼 && 楼 !== x.楼); 影字.toggleAttribute('data-none', false);
      摆();
    },
    放(点, el) {
      const 楼 = 哪层(点), x = 谁(el.dataset.name);
      先看 = null;
      if (楼 && 楼 !== x.楼) 本.做('换楼', x.名, 楼); else 摆();
      const r = 井.getBoundingClientRect(), k = 比(), 到 = 楼 ?? x.楼;
      return { left: el.getBoundingClientRect().left, top: r.top + (顶 - 到) * 高 * k };
    },
    完() { 先看 = null; 摆(); },
  });

  本.听(() => { 先看 = null; 摆(); });
  addEventListener('resize', () => 摆());
  摆();
  return {
    框: (名) => 住户.get(名)?.getBoundingClientRect(),
    亮(名, 去) {
      const 前 = 外头?.名;
      外头 = 名 ? { 名, 去 } : null;
      for (const n of [前, 名]) if (n && 谁(n)) 写类(谁(n));
      亮层();
    },
  };
}
