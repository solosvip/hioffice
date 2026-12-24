// 会场里那几块分类圆牌上能点的：点名字改名、指着冒出叉来删掉、按住拖到别处调先后；台子中间那块「加一类」也在这儿点。
// 圆牌本身画在 3D 里（会场的 圆牌.js、这边的 地上.js），这里只在它上面盖一层看不见的按钮，每帧跟着它走。
// 圆牌们(会, 台, { 局(), 做(...步), 地, 落(x, y) → 屏幕上这一点落在地上哪儿 }) → { 对() 类变了, 每帧(), 等着改(名) 这一类一露面就开着框等你起名, 开(要不要) }
import { esc } from '../../共用/写法.js';
import { 能拖 } from '../共用/拖.js';
import { 改名框, 起个名 } from '../共用/改名框.js';

const 叉 = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>';
const 造 = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };

export function 圆牌们(会, 台, { 局, 做, 地, 落 }) {
  const { THREE, camera, scene } = 会.stage, _v = new THREE.Vector3();
  const 层 = 造('<div class="on-badges" hidden></div>'), 加 = 造('<button class="on-add" aria-label="加一类"></button>'), 们 = new Map();
  层.append(加); 台.append(层);
  let 等改 = null;

  function 对() {
    for (const [类, el] of 们) if (!局().类们.includes(类)) { el.remove(); 们.delete(类); }
    for (const 类 of 局().类们) {
      if (们.has(类)) continue;
      const el = 造(`<div class="on-badge" data-kind="${esc(类)}" data-far><button class="kd" aria-label="${esc(类)}，点一下改名"></button>
        <button class="x" data-nodrag aria-label="删掉「${esc(类)}」">${叉}</button></div>`);
      们.set(类, el); 层.insertBefore(el, 加);
    }
  }
  const 改名 = (类) => {
    const 牌 = 们.get(类);
    改名框({ 牌, 原: 牌?.querySelector('.kd'), 类, 局, 定: (新) => { 做(['改类名', 类, 新]); } });
  };

  // —— 跟着圆牌走：挪了四分之一像素以上才动它 ——
  const 在哪 = new WeakMap();
  function 跟(el, at) {
    _v.copy(at).project(camera);
    const x = ((_v.x + 1) / 2) * 台.clientWidth, y = ((1 - _v.y) / 2) * 台.clientHeight, 前 = 在哪.get(el);
    if (前 && Math.hypot(前[0] - x, 前[1] - y) < 0.25) return;
    在哪.set(el, [x, y]);
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
  }
  function 每帧() {
    跟(加, 会.layout.stage);
    const 看见 = new Map(会.badges().map((b) => [b.name, b.at]));
    for (const [类, el] of 们) {
      const at = 看见.get(类);
      el.toggleAttribute('data-far', !at);
      if (at) 跟(el, at);
    }
    if (等改 && 看见.has(等改)) { const 类 = 等改; 等改 = null; 改名(类); }
  }

  层.addEventListener('click', (e) => {
    const 类 = e.target.closest('.on-badge')?.dataset.kind;
    if (e.target.closest('.x')) return 做(['删类', 类]);
    if (e.target.closest('.kd')) return 改名(类);
    if (e.target.closest('.on-add')) { const 新 = 起个名(局()); 等改 = 新; 做(['加类', 新]); }
  });
  for (const [事, 是] of [['pointerenter', true], ['pointerleave', false], ['focus', true], ['blur', false]]) 加.addEventListener(事, () => 地.指加(是));
  // 不会拖的：手停在一块圆牌上，Alt 加左右键挪先后
  层.addEventListener('keydown', (e) => {
    const 类 = e.target.closest('.on-badge')?.dataset.kind, 步 = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (类 && 步 && e.altKey) { e.preventDefault(); 做(['挪类', 类, 局().类们.indexOf(类) + 步]); }
  });

  // —— 调先后：手里拿着一块一样的牌子，原来那块淡掉，要插进去的地方画一道 ——
  const 原牌 = (类) => { // 会场自己画的那几块，和它的分类一个对一个（会议.js 照这个先后建的）
    const i = window.__m.model.lines.findIndex((l) => l.id === 类);
    return scene.children.filter((o) => o.isSprite && o.renderOrder === -1 && !o.userData.加)[i];
  };
  let 动着 = null;
  function 插哪(点) { // → { 位 排第几, 线 画在哪（位置没变就不画） }
    const { 类 } = 动着, 旁 = 局().类们.filter((x) => x !== 类), L = 会.layout, 弧 = L.kind === 'arc';
    const 片 = (名) => { const l = L.lines.find((x) => x.line === 名); return 弧 ? [l.a0, l.a1] : [l.x0, l.x1]; };
    const p = 落(点.x, 点.y) ?? L.stage, 手 = 弧 ? Math.atan2(p.x / L.wide, -p.z / L.deep) : p.x; // 马蹄形照绕台子转到哪算，一排照左右算
    const 中 = (名) => { const [a, b] = 片(名); return (a + b) / 2; };
    const 位 = 旁.filter((名) => 中(名) < 手).length;
    if (位 === 局().类们.indexOf(类)) return { 位, 线: null };
    const 前 = 位 ? 片(旁[位 - 1])[1] : null, 后 = 位 < 旁.length ? 片(旁[位])[0] : null, 隙 = 弧 ? 0.06 : 0.12;
    return { 位, 线: 前 == null ? 后 - 隙 : 后 == null ? 前 + 隙 : (前 + 后) / 2 };
  }
  能拖(层, {
    选: '.on-badge',
    拿(el) {
      if (el.querySelector('input')) return null;
      动着 = { 类: el.dataset.kind, 牌: 原牌(el.dataset.kind) };
      if (动着.牌) 动着.牌.material.opacity = 0.3;
      return { 影: 造(`<div class="in-hand">${esc(动着.类)}</div>`), 框: el.getBoundingClientRect() };
    },
    移(点) { 地.插(插哪(点).线); },
    放(点) {
      const { 位, 线 } = 插哪(点), { 类 } = 动着;
      if (线 == null) return null;
      做(['挪类', 类, 位]);
      return { left: 点.x - 42, top: 点.y - 42 };
    },
    完() { if (动着?.牌) 动着.牌.material.opacity = 1; 动着 = null; 地.插(null); },
  });

  return { 对, 每帧, 等着改(名) { 等改 = 名; }, 开(要) { 层.hidden = !要; if (!要) 等改 = null; } };
}
