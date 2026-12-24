// 长河：一个小方块就是一件事。每个项目一条河，从左到右是过去、今天、前面：
//   前几天每天一摞（点哪天就展开哪天），展开的那天照「一天的河」画，「现在」右边是还没做的。点一个项目，下面是它的路线图（路线.js）。
//   鼠标停在项目名上冒出一只眼睛，点了这条河收走；最底下留一句「藏了几个」，点开随时放回来（藏.js）
// 长河(root, { 点了(项目) }) → { 换(料), 说(话), 看项目(名), 指着(名), 匀开() }：料长什么样见 真料.js 开头；换一份就重画，
//   展开着哪天、看着哪个项目、指着哪件都不变。说(话) 是料还没来时先写一句；匀开：给的地方（--least）比内容高，每条河都长高一点填满
import * as 数 from './数.js';
import { 不在, 在那天, 最后, 多久, 叫哪天, esc, 时, 日 } from '../../共用/写法.js';
import { beijing } from '../../../办公楼/office/feed.js';
import { 头像 } from '../../共用/头像.js';
import { 摆满, 排行, 行高, 格 } from './摆.js';
import { 路线图, 方块, 段样, 按事 } from './路线.js';
import { 小牌 } from './小牌.js';
import { 藏, 藏着 } from './藏着谁.js';
import { 眼睛, 藏了几句, 都藏了 } from './藏.js';
import { 挪 } from './挪.js';

const { 还没做的 } = 数;
const 架子 = `<p class="off" role="status" hidden></p>
  <header class="top"><button class="pill arrow" id="prev" aria-label="前一天"><svg viewBox="0 0 16 16"><path d="M10 4L6 8l4 4"/></svg></button>
    <h2></h2><button class="pill arrow" id="next" aria-label="后一天">
      <svg viewBox="0 0 16 16"><path d="M6 4l4 4-4 4"/></svg></button><ul class="nums"></ul></header>
  <div class="river" tabindex="0" role="group" aria-label="这一天的事，按左右键一件一件看"></div>
  <section class="route" aria-live="polite"></section><div class="tip" role="status" hidden></div>`;

export function 长河(root, { 点了 } = {}) {
  root.innerHTML = 架子;
  let 料 = null, 段 = null, 展开 = 0, 看着 = null, 条们 = [], 宽过 = 0, 翻开 = false; // 段：河里正画着的那段时间，翻到哪天就是哪天，今天的是最近 24 小时
  const $ = (s) => root.querySelector(s), 河 = $('.river');
  const 牌 = 小牌($('.tip'), (号) => 段.件.find((x) => x.号 === 号), () => 料);
  const 铺满 = () => document.documentElement.classList.contains('fill'); // 铺在极简版的左边（极简/长河铺开），右边是侧栏
  const 日末 = () => Math.min(料.现在, 料.天们[展开].零点 + 日);
  const 露着 = () => 料.项目们.filter((g) => !藏着(g.项目)), 藏了的 = () => 料.项目们.map((g) => g.项目).filter(藏着);

  const 那天做完 = (g, i) => 数.那天做完(料, g, i), 前面的 = (g) => 数.前面的(料, g);
  const 收尾 = (x) => Math.min(日末(), x.做完于 ?? (x.答于 && !在那天(x.答于, 料.天们[展开]) ? Infinity : 展开 === 0 ? Infinity : 最后(x) + 时 / 2));
  const 那时 = (x) => (x.做完于 && x.做完于 <= 日末() ? 'done' : x.答于 && x.答于 <= 日末() ? 'doing' : 'wait'); // 翻到那天，只说那天走到哪

  function 一条(g, 区, 到像素) {
    const p = 料.进度(g.项目), { 们, 高 } = 排行(段.件.filter((x) => x.项目 === g.项目), 到像素, 收尾), 前 = 前面的(g);
    const 行数 = (n, 宽) => Math.ceil(n / Math.floor(宽 / 格));
    const 摞高 = Math.max(区.前面 ? 行数(前.length, 区.前面.宽) : 0, ...Object.keys(区.天).map((i) => 行数(那天做完(g, +i).length, 区.天[i].宽))) * 格 - 2;
    const 总高 = Math.ceil((Math.max(44, 高, 摞高) + 16) / 4) * 4, 起 = Math.round((总高 - 高) / 2);
    条们.push(...们);
    const 事 = p?.段.map(按事) ?? [], 共 = 事.reduce((n, x) => n + x.共, 0), 好 = 事.reduce((n, x) => n + x.好, 0); // 按事数，和项目卡、问答台同一个数
    const 做到 = p ? `<span class="segs">${事.map((x) => `<i data-s="${段样[x.态] ?? '在做'}"></i>`).join('')}</span>
        <small class="num">${好} / ${共} 件</small>` : '<small>没开进度</small>';
    const 摞 = (件, z) => `<div class="heap" style="left:${z.左}px;width:${z.宽}px">${件.map(方块).join('')}</div>`;
    return `<div class="lane" data-name="${esc(g.项目)}" style="--c:var(--color-group-${g.色});--h:${总高}px"
        ${看着 === g.项目 ? 'data-on' : ''} ${p ? '' : 'data-bare'}>
      <button class="who" ${p || 铺满() ? '' : 'disabled'} aria-pressed="${看着 === g.项目}" aria-label="看${esc(g.项目)}的路线图">
        <img class="face" src="${头像(g.组长, { px: 40 })}" width="40" height="40" alt=""><span><b>${esc(g.项目)}</b>${做到}</span></button>
      ${眼睛(g.项目)}
      <div class="water">${Object.entries(区.天).map(([i, z]) => 摞(那天做完(g, +i), z)).join('')}
        <div class="flow" style="left:${区.河.左}px;width:${区.河.宽}px">${们.map((f) => `<i class="fish" data-id="${esc(f.x.号)}" data-st="${那时(f.x)}"
          style="left:${f.左}px;top:${起 + f.行 * 行高}px;width:${f.右 - f.左}px;--w:${f.中 - f.左}px"><i></i><u></u></i>`).join('')}</div>
        ${区.前面 ? 摞(前, 区.前面) : ''}</div></div>`;
  }

  const 说 = (话) => { $('.off').textContent = 话; $('.off').hidden = !话; root.toggleAttribute('data-empty', !料?.项目们.length); };
  function 画顶上(天, 几件) {
    说(料.说);
    $('h2').innerHTML = `${叫哪天(天, 料.天们[0])}<small>${展开 < 3 ? `${天.月} 月 ${天.日} 日 周${天.周}` : `周${天.周}，${展开} 天前`}</small>`;
    $('#prev').disabled = 展开 === 料.天们.length - 1; $('#next').disabled = 展开 === 0;
    $('.nums').innerHTML = 几件.filter(Boolean).map(([n, 话, 类 = '']) => `<li class="${类}"><b class="num">${n}</b>${话}</li>`).join('');
  }

  function 时间轴(河宽) { // 从那段时间里第一次有动静的整点起，到最后一次（今天到现在）；更早留下来的从左边沿接着画，不把轴往前拉
    const 动静 = 段.件.flatMap((x) => [x.问于, x.答于, x.做完于]).filter((t) => 在那天(t, 段));
    const 尾 = 展开 === 0 ? 料.现在 : Math.min(段.零点 + 日, Math.max(段.零点 + 时, ...动静, ...段.件.map(收尾)));
    const 起点 = Math.max(段.零点, Math.floor(Math.min(尾 - 时, ...动静) / 时) * 时), 长 = Math.max(时, 尾 - 起点);
    const 到像素 = (t) => Math.min(1, Math.max(0, (t - 起点) / 长)) * 河宽, 隔 = [1, 2, 3, 6].find((n) => (河宽 / (长 / 时)) * n >= 28) ?? 12, 钟 = [];
    for (let t = Math.ceil(起点 / 时) * 时; 段.件.length && t <= 起点 + 长; t += 时) {
      const 几点 = beijing(t).时, 左 = 到像素(t);
      if (几点 % 隔 === 0 && 左 <= 河宽 - 12) 钟.push(`<span class="num" ${左 < 8 ? 'data-first' : ''} style="left:${左}px">${几点}</span>`);
    }
    const 零点 = 料.天们[0].零点; // 今天的河里还有昨天的，零点那儿画一道细线
    return { 到像素, 钟, 过零: 展开 === 0 && 起点 < 零点 ? Math.round(到像素(零点)) : null };
  }

  function 画(淡入 = false) { // 淡入：换了一天，河里的条重新淡进来；只是料变了、收走一条，不淡，免得整片闪一下
    if (!料) return;
    const { 天们 } = 料, 项目们 = 露着(), 藏了 = 藏了的(), 天 = 天们[展开], 指着 = 牌.在();
    const 全段 = 展开 ? 天 : 数.近一天(料), 露 = (x) => !藏着(x.项目);
    段 = { ...全段, 件: 全段.件.filter(露) };
    const 多 = (数) => Math.max(0, ...项目们.map(数)), 加 = (数) => 项目们.reduce((n, g) => n + 数(g), 0);
    const 旁边有 = 铺满(); // 铺满时右边侧栏一直在，头一块写着几件在等你、今天定了几件：算法不一样，不在同一屏上再写一个对不上的数
    画顶上(天, [!(旁边有 && 展开 === 0) && [天.件.filter((x) => 露(x) && 在那天(x.答于, 天)).length, '你定了'], [加((g) => 那天做完(g, 展开).length), '做完了'],
      !旁边有 && [加((g) => 前面的(g).filter((x) => x.态 === '等你').length), '等你试或定', 'heed']]);
    条们 = [];
    牌.收();
    河.hidden = !料.项目们.length; $('.route').hidden = !看着;
    河.toggleAttribute('data-none', !项目们.length);
    if (!项目们.length) { 河.innerHTML = 都藏了(藏了); return; }
    const 宽窗 = 河.clientWidth, 窄 = 宽窗 < 700, 素 = document.documentElement.classList.contains('plain');
    const 名宽 = 素 ? (窄 ? 112 : 160) : 窄 ? 60 : 192; // 要等上面几句把河露出来再量，藏着时量到的是 0
    const 区 = 摆满({
      宽: 宽窗 - 名宽 - 16, 窄, 展开, 共几天: 天们.length, 前面上限: 窄 ? 4 : 宽窗 < 1000 ? 10 : 16, 每天上限: 窄 ? 4 : 宽窗 < 1000 ? 5 : 8,
      每天最多: (i) => 多((g) => 那天做完(g, i).length), 前面最多: 多((g) => 前面的(g).length),
    });
    const { 到像素, 钟, 过零 } = 时间轴(区.河.宽), 河左 = 名宽 + 区.河.左;
    const 哪天们 = 过零 === null ? `<b>${叫哪天(天, 天们[0])}</b>` // 过零：昨天站在最左边（放得下才写），「今天」骑在零点那道线顶上
      : `${过零 >= 48 ? `<b>${叫哪天(天们[1], 天们[0])}</b>` : ''}<b class="midnight" style="left:${Math.max(13, 过零)}px">今天</b>`;
    河.style.setProperty('--lab', `${名宽}px`);
    const 写日子 = Object.entries(区.天).filter(([i]) => +i !== 展开 && !(+i === 0 && 区.前面)); // 今天的写在「现在」那条线上
    河.innerHTML = `<div class="axis">${写日子.map(([i, z]) => `<button data-day="${i}" class="num" style="left:${z.左}px;width:${z.宽}px"
          aria-label="展开${叫哪天(天们[i], 天们[0])}">${天们[i].日}<small>${天们[i].周}</small></button>`).join('')}
        <div class="hours" style="left:${区.河.左}px;width:${区.河.宽}px">${哪天们}${钟.join('')}
          ${段.件.length ? '' : `<p class="calm">${展开 ? '这天' : '最近一天'}没有动静</p>`}</div>
        ${区.前面 ? `<b class="next" style="left:${区.前面.左}px">前面</b>` : ''}</div>
      ${过零 === null ? '' : `<i class="midnight" style="left:${河左 + 过零}px"></i>`}
      <div class="away" style="left:${河左}px;width:${区.河.宽}px">${不在(全段).map((w) => {
      const 攒 = 段.件.filter((x) => x.问于 > w.从 && x.问于 < w.到 && x.答于 >= w.到).length, 左 = 到像素(w.从);
      return `<div style="left:${左}px;width:${到像素(w.到) - 左}px"><span><i>你不在 ${多久(w.到 - w.从)}</i>${攒 ? `<b>攒了 ${攒} 件</b>` : ''}</span></div>`;
    }).join('')}</div>
      <div class="lanes">${项目们.map((g) => 一条(g, 区, 到像素)).join('')}</div>
      ${区.前面 ? `<div class="now" style="left:${名宽 + 区.现在}px">
        ${展开 === 0 ? '<span>现在</span>' : '<button data-day="0" aria-label="展开今天">今天</button>'}</div>` : ''}
      ${藏了.length ? 藏了几句(藏了, 翻开) : ''}`;
    河.toggleAttribute('data-hid', !!藏了.length);
    河.toggleAttribute('data-enter', 淡入);
    for (const el of 河.querySelectorAll('.away span')) { // 放得下就两行都写，窄了只写攒了几件，再窄不写
      if (el.offsetWidth > el.parentNode.clientWidth - 8) el.querySelector('i').remove();
      if (!el.childElementCount || el.offsetWidth > el.parentNode.clientWidth - 8) el.remove();
    }
    河.toggleAttribute('data-say', !!河.querySelector('.away span'));
    const 还在 = 指着 && 条们.some((f) => f.x.号 === 指着);
    if (还在) 牌.冒(河.querySelector(`[data-id="${CSS.escape(指着)}"]`));
    匀开();
  }
  function 匀开() {
    const 要 = parseFloat(getComputedStyle(root).getPropertyValue('--least')) || 0, 道们 = 河.querySelectorAll('.lane').length;
    河.style.setProperty('--more', '0px');
    if (!铺满() || !道们) return;
    root.style.minHeight = '0'; // 先按内容量，再把多出来的分给每条河；分不匀的那几个像素归白卡
    const 多 = 要 - root.getBoundingClientRect().height;
    root.style.minHeight = '';
    河.style.setProperty('--more', `${Math.max(0, Math.min(64, Math.floor(多 / 道们 / 2) * 2))}px`); // 双数：河里的条正好在中间，不落在半个像素上
  }

  // 没说看哪个，就看最近一天最忙的那个；能看的是开了进度的，铺满时正看着的没开也算
  function 看谁(名) {
    const 近 = 数.近一天(料).件, 件数 = (g) => 近.filter((x) => x.项目 === g.项目).length, 在 = 料.项目们.find((g) => g.项目 === 名);
    if (在 && (料.进度(名) || 铺满())) return 名;
    return 露着().filter((g) => 料.进度(g.项目)).sort((a, b) => 件数(b) - 件数(a))[0]?.项目 ?? null;
  }
  function 收放(名, 要藏) {
    藏(名, 要藏);
    翻开 &&= 藏了的().length > 0;
    挪(河, () => {
      if (要藏 ? 名 === 看着 : !看着) 看(看谁(null)); // 收走的正是底下说着的，或者全藏了又放回来一个：底下重新挑一个说
      画();
      ($('.hid-n') ?? 河).focus({ preventScroll: true });
    });
  }
  function 看(名) {
    const g = 料.项目们.find((x) => x.项目 === 名), 图 = $('.route'), 滑到 = 名 === 看着 ? 图.querySelector('ol')?.scrollLeft : null;
    看着 = 名;
    图.hidden = !g;
    图.style.minHeight = g && !料.进度(名) && 图.childElementCount ? `${图.offsetHeight}px` : ''; // 没开进度的，卡片照样留原来那么高，上面的河不跟着跳
    图.innerHTML = g ? 路线图(g, 料.进度(名), 头像(g.组长, { px: 40 }), 数.最近做成(料, g)) : '';
    if (滑到 == null) 对准(); else 图.querySelector('ol')?.scrollTo(滑到, 0); // 只是料变了重画：停在原处
  }
  function 对准() { // 路线图窄得要横着滑时，先露出走到的那一段
    const 路 = $('.route ol'), 到了 = 路?.querySelector('li:not([data-s="做完"])') ?? 路?.lastElementChild;
    if (到了) 路.scrollLeft = 到了.offsetLeft + (到了.offsetWidth - 路.clientWidth) / 2;
  }

  root.addEventListener('pointerover', (e) => {
    const el = e.target.closest('.fish, .tile[data-n]');
    if (el) 牌.冒(el); else if (!e.target.closest('.tip')) 牌.收();
  });
  root.addEventListener('pointerleave', 牌.收);
  addEventListener('scroll', 牌.收, { passive: true, capture: true }); // 路线图自己横着滑也算

  const 展 = (i) => { 展开 = i; 画(true); };
  function 选(名) { // 没开进度的没有路线图可看，原来看着谁还看着谁；铺满时右边已经换成它了，这里也得圈着它
    if (!料?.进度(名) && !(铺满() && 料?.项目们.some((g) => g.项目 === 名))) return;
    看(名);
    for (const x of 河.querySelectorAll('.lane')) {
      const 是 = x.dataset.name === 名;
      x.toggleAttribute('data-on', 是); x.querySelector('.who').setAttribute('aria-pressed', 是);
    }
    匀开();
  }
  $('#prev').addEventListener('click', () => 展(展开 + 1));
  $('#next').addEventListener('click', () => 展(展开 - 1));
  河.addEventListener('click', (e) => {
    const 点着 = (选) => e.target.closest(选), 天 = 点着('[data-day]'), 道 = 点着('.lane'), 回来 = 点着('[data-show]');
    if (点着('.eye')) 收放(道.dataset.name, true);
    else if (回来) 收放(回来.dataset.show, false);
    else if (点着('.hid-n')) {
      翻开 = !翻开;
      $('.hid').outerHTML = 藏了几句(藏了的(), 翻开);
      $('.hid-n').focus({ preventScroll: true });
    } else if (天) { 展(+天.dataset.day); 河.focus({ preventScroll: true }); 牌.收(); } else if (道) {
      选(道.dataset.name);
      点了?.(道.dataset.name);
    }
  });
  河.addEventListener('keydown', (e) => {
    const 步 = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (e.key === 'Escape' && 牌.在()) { e.preventDefault(); 牌.收(); }
    if (!步 || !条们.length || e.target !== 河) return;
    e.preventDefault();
    const 顺 = 条们.map((f) => f.x).sort((a, b) => a.问于 - b.问于), 在 = 顺.findIndex((x) => x.号 === 牌.在());
    const 去 = 在 < 0 ? (步 > 0 ? 0 : 顺.length - 1) : Math.min(顺.length - 1, Math.max(0, 在 + 步));
    牌.冒(河.querySelector(`[data-id="${CSS.escape(顺[去].号)}"]`));
  });
  // 下一帧再重画：就在回调里画的话，它自己的高矮跟着变，Mac 的网页内核会报一句「ResizeObserver loop」
  const 跟宽 = () => { if (河.clientWidth && 河.clientWidth !== 宽过) { 宽过 = 河.clientWidth; 画(); 对准(); } };
  new ResizeObserver(() => requestAnimationFrame(跟宽)).observe(河);

  return {
    说, 匀开, 看项目: 选,
    指着(名) { for (const x of 河.querySelectorAll('.lane')) x.toggleAttribute('data-eager', x.dataset.name === 名); },
    换(新) {
      const 头一回 = !料;
      料 = 新;
      展开 = Math.min(展开, 料.天们.length - 1);
      看(看谁(看着));
      画(头一回);
    },
  };
}
