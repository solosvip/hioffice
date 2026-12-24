// 极简版的左边：不放小人，把每个项目直接写出来。一行一个项目：叫什么、几个 AI、走到第几步、正在做什么；
// 在等你的那几行浮起来，写着问的那句，直接点「查看」。
// 对外和 进度/N/会场.js 的 createMeeting 一个样，早会那一页不用知道左边画的是人还是字：
//   清单(host, model, { onPick(组 id), onLook(事号), headroom }) →
//     { speaker, setSpeaker(id|null), eager(id|null), frame(), syncRoster(), syncAll(), raise(id), cheer(id), dispose() }
//   headroom 顶上空多少，不写就只让开系统按钮。底下浮着话筒时自己多空一截（--foot，shell.js 记的，和长河一样）
// 每行摆在哪由 排.js 算，每行写什么在 一行.js；内容用 原地换.js 只改变了的地方，行换位置、变高变矮都是滑过去
import { morph } from '../../进度/M/原地换.js';
import { 排, 分栏 } from './排.js';
import { 摆步名 } from './步名.js';
import { 一行, 问, 种, 浮 } from './一行.js';

const 样子 = new URL('./样子.css', import.meta.url).href;
const 顶上 = 48, 底下 = 32; // 左上角三个系统按钮占 28 高，拖窗口的带子也是 28 高：都让开
const 淡 = 300; // 答掉了的那句话淡出去要多久（毫秒），淡完才拿走

export function 清单(host, model, { onPick, onLook, headroom = 0 }) {
  const 纸 = document.createElement('div'), 行们 = new Map(); // 组 id → { 行, 文: 上回写的 html, 话: 在等你那句, 收: 淡出去的定时 }
  let 选中 = null, 指着 = null, 上回 = '', 上回高 = 0, 停 = 0;
  纸.className = 'pl';
  纸.setAttribute('role', 'list');
  纸.hidden = true; // 样式到了再露面，不先闪一下没样子的
  host.append(纸);

  // 新来的一行、新来的一件在等你：淡进来。一打开就在的不用
  function 淡进来(行, 哪种) {
    if (!纸.classList.contains('live')) return;
    行.classList.add(哪种);
    setTimeout(() => 行.classList.remove(哪种), 400);
  }
  // 返回这一行变没变：真数据几秒来一份，没变的一点都不碰
  function 写(g) {
    let 它 = 行们.get(g.id);
    if (!它) {
      const 行 = document.createElement('article');
      行.className = 'pl-row';
      行.dataset.id = g.id;
      行.setAttribute('role', 'listitem');
      纸.append(行);
      行们.set(g.id, 它 = { 行, 文: '', 话: '', 收: 0 });
      淡进来(行, 'new');
    } else if (浮(g) && !它.行.hasAttribute('data-up')) 淡进来(它.行, 'rise');
    if (浮(g)) { clearTimeout(它.收); 它.收 = 0; 它.话 = 问(g); }
    else if (它.话 && !它.收) 它.收 = setTimeout(() => { 它.话 = ''; 它.收 = 0; syncAll(); }, 淡);
    const 文 = 一行(g, 它.话), 变 = 文 !== 它.文 || 它.行.dataset.kind !== 种(g);
    if (!变) return false;
    它.文 = 文;
    它.行.dataset.kind = 种(g);
    它.行.toggleAttribute('data-up', 浮(g));
    morph(它.行, 文);
    return true;
  }
  // 楼层从低到高，定死不动（model 排好的）：新来的项目往后添，谁在等你就在原地浮起来，不满页乱跳
  function 摆(变了 = false) {
    const 宽 = host.clientWidth, 高 = host.clientHeight, 组们 = model.groups;
    if (纸.hidden || !宽 || !高) return;
    const 筒 = parseFloat(getComputedStyle(host).getPropertyValue('--foot')) || 0, 底空 = Math.max(底下, 筒 && 筒 + 8);
    const 位 = 排(高, Math.max(顶上, headroom), 底空, 组们.map(种)), 栏 = 分栏(宽, 位.档);
    const 记 = JSON.stringify([宽, 位, 栏]);
    if (记 === 上回 && !变了) return;
    上回 = 记;
    if (高 !== 上回高) { // 窗口变高变矮：直接到位；内容变了才滑过去
      上回高 = 高;
      纸.classList.add('sizing');
      clearTimeout(停); 停 = setTimeout(() => 纸.classList.remove('sizing'), 120);
    }
    纸.dataset.size = 位.档;
    纸.toggleAttribute('data-narrow', 栏.窄);
    纸.toggleAttribute('data-roll', 位.总 > 高);
    const 数 = { side: 栏.边, out: 栏.伸, who: 栏.名, gap: 栏.缝, end: 栏.尾, pad: 位.白, in: 位.缩 };
    for (const [k, v] of Object.entries(数)) 纸.style.setProperty(`--${k}`, `${v}px`);
    组们.forEach((g, i) => {
      const { 行 } = 行们.get(g.id), 下 = 组们[i + 1];
      行.style.top = `${位.行[i].上}px`; 行.style.height = `${位.行[i].高}px`;
      行.toggleAttribute('data-line', !!下 && !浮(g) && !浮(下)); // 浮起来的那行自己有边，挨着它的不画线
    });
    摆步名(纸, 宽 - 2 * 栏.边 - 栏.名 - 2 * 栏.缝 - 栏.尾);
  }
  function syncAll() {
    const 在 = new Set(model.groups.map((g) => g.id));
    let 变 = model.groups.map(写).includes(true);
    for (const [id, { 行, 收 }] of 行们) {
      if (在.has(id)) continue;
      变 = true;
      clearTimeout(收); 行们.delete(id); 行.classList.add('gone'); 行.inert = true;
      setTimeout(() => 行.remove(), 淡);
    }
    if (选中 && !在.has(选中)) 选中 = null;
    // 页面上的先后也照这个来：Tab 键一行一行往下走。已经在位的不挪（一挪，滑到半路的就断了），正在淡出去的不算
    let 前 = null;
    for (const g of model.groups) {
      const { 行 } = 行们.get(g.id);
      let 下 = 前 ? 前.nextElementSibling : 纸.firstElementChild;
      while (下?.classList.contains('gone')) 下 = 下.nextElementSibling;
      if (下 !== 行) 纸.insertBefore(行, 下);
      前 = 行;
    }
    标();
    摆(变);
  }
  function 标() {
    for (const [id, { 行 }] of 行们) {
      行.toggleAttribute('data-on', id === 选中);
      行.toggleAttribute('data-eager', id === 指着);
      const 钮 = 行.querySelector('.pl-open'), 按 = String(id === 选中);
      if (钮.getAttribute('aria-pressed') !== 按) 钮.setAttribute('aria-pressed', 按);
    }
  }
  // 轻轻亮一下：新来一件在等你（橙）、刚做完一步（绿）
  function 亮(id, 色) {
    const 行 = 行们.get(id)?.行;
    if (!行) return;
    行.classList.remove('lit'); 行.dataset.lit = 色;
    void 行.offsetWidth;
    行.classList.add('lit');
  }

  纸.addEventListener('click', (e) => {
    const 看 = e.target.closest('[data-look]'), 行 = e.target.closest('.pl-row');
    if (看) onLook?.(看.dataset.look);
    else if (行) onPick?.(行.dataset.id);
  });
  const 量 = new ResizeObserver(() => 摆());
  量.observe(host);
  syncAll();

  let 链 = document.querySelector(`link[href="${样子}"]`);
  if (!链) document.head.append(链 = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 样子 }));
  const 露面 = () => { 纸.hidden = false; 摆(true); requestAnimationFrame(() => requestAnimationFrame(() => 纸.classList.add('live'))); };
  if (链.sheet) 露面(); else 链.addEventListener('load', 露面, { once: true });

  return {
    get speaker() { return 选中; },
    setSpeaker(id) { 选中 = id ?? null; 标(); },
    eager(id) { 指着 = id ?? null; 标(); },
    frame: () => 摆(), syncRoster: syncAll, syncAll,
    raise: (id) => 亮(id, 'need'), cheer: (id) => 亮(id, 'done'),
    dispose() { 量.disconnect(); clearTimeout(停); for (const { 收 } of 行们.values()) clearTimeout(收); 纸.remove(); },
  };
}
