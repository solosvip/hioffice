// D 长河：一个小方块就是一件事。每个项目一条河，从左到右是过去、今天、前面：
//   前几天每天一摞（点哪天就展开哪天），展开的那天照「一天的河」画，「现在」右边是还没做的。点一个项目，下面是它的路线图（路线.js）
import { 天们, 现在, 不在, 按项目, 最后, 时分, 多久, 哪天, beijing, esc } from '../共用/样例.js';
import { 进度 } from '../共用/进度样例.js';
import { 头像 } from '../共用/头像.js';
import { 摆, 排行, 行高, 格 } from './摆.js';
import { 路线图, 方块, 态名 } from './路线.js';

const 时 = 36e5, root = document.getElementById('root');
let 展开 = 0, 看着 = null, 条们 = [], 指着 = null;
root.innerHTML = `<header class="top"><button class="pill arrow" id="prev" aria-label="前一天"><svg viewBox="0 0 16 16"><path d="M10 4L6 8l4 4"/></svg></button>
    <h2></h2><button class="pill arrow" id="next" aria-label="后一天">
      <svg viewBox="0 0 16 16"><path d="M6 4l4 4-4 4"/></svg></button><ul class="nums"></ul></header>
  <div class="river" tabindex="0" role="group" aria-label="这一天的事，按左右键一件一件看"></div>
  <section class="route" aria-live="polite"></section><div class="tip" role="status" hidden></div>`;
const $ = (s) => root.querySelector(s), 河 = $('.river'), 牌 = $('.tip');

// 所有出现过的项目固定排法：楼层高的在前，换哪天都不挪位置
const 项目们 = 按项目(天们.flatMap((d) => d.件)).sort((a, b) => b.楼 - a.楼);
const 那天的件 = (g, i) => 天们[i].件.filter((x) => x.项目 === g.项目);
const 那天做完 = (g, i) => { // 开了「进度」的数工单；没开的数问答台里做成的事
  const p = 进度(g.项目);
  return p ? p.件.filter((x) => x.完 === i) : 那天的件(g, i).filter((x) => x.做完于).map((x) => ({ 名: x.话, 段: '', 态: '做完', 完: i }));
};
const 前面的 = (g) => {
  const 次 = ['在做', '等你', '可做', '没说清'];
  return (进度(g.项目)?.件 ?? []).filter((x) => 次.includes(x.态)).sort((a, b) => 次.indexOf(a.态) - 次.indexOf(b.态));
};
const 收尾 = (x) => x.做完于 ?? (展开 === 0 ? 现在 : 最后(x) + 时 / 2);

function 一条(g, 区, 到像素) {
  const p = 进度(g.项目), { 们, 高 } = 排行(那天的件(g, 展开), 到像素, 收尾), 前 = 前面的(g);
  const 行数 = (n, 宽) => Math.ceil(n / Math.floor(宽 / 格));
  const 摞高 = Math.max(区.前面 ? 行数(前.length, 区.前面.宽) : 0, ...Object.keys(区.天).map((i) => 行数(那天做完(g, +i).length, 区.天[i].宽))) * 格 - 2;
  const 总高 = Math.ceil((Math.max(44, 高, 摞高) + 16) / 4) * 4, 起 = Math.round((总高 - 高) / 2);
  条们.push(...们);
  const 有效 = p?.件.filter((x) => x.态 !== '不做') ?? [], 完 = 有效.filter((x) => x.态 === '做完').length;
  const 做到 = p ? `<span class="segs">${p.段.map((s) => `<i data-s="${s.态}"></i>`).join('')}</span>
      <small class="num">${完} / ${有效.length} 件</small>` : '<small>没开进度</small>';
  const 摞 = (件, z) => `<div class="heap" style="left:${z.左}px;width:${z.宽}px">${件.map(方块).join('')}</div>`;
  return `<div class="lane" data-name="${esc(g.项目)}" style="--c:var(--color-group-${g.色});height:${总高}px" ${看着 === g.项目 ? 'data-on' : ''}>
    <button class="who" ${p ? '' : 'disabled'} aria-pressed="${看着 === g.项目}" aria-label="看${esc(g.项目)}的路线图">
      <img class="face" src="${头像(g.组长, { px: 40 })}" width="40" height="40" alt=""><span><b>${esc(g.项目)}</b>${做到}</span></button>
    <div class="water">${Object.entries(区.天).map(([i, z]) => 摞(那天做完(g, +i), z)).join('')}
      <div class="flow" style="left:${区.河.左}px;width:${区.河.宽}px">${们.map((f) => `<i class="fish" data-id="${f.x.号}"
        data-st="${f.x.做完于 ? 'done' : f.x.答于 ? 'doing' : 'wait'}"
        style="left:${f.左}px;top:${起 + f.行 * 行高}px;width:${f.右 - f.左}px;--w:${f.中 - f.左}px"><i></i><u></u></i>`).join('')}</div>
      ${区.前面 ? 摞(前, 区.前面) : ''}</div></div>`;
}

function 画() {
  const 天 = 天们[展开], 宽窗 = 河.clientWidth, 窄 = 宽窗 < 700, 名宽 = 窄 ? 60 : 192;
  let 区;
  for (let 几天 = 窄 ? 1 : 8; !区 || (区.河.宽 < 360 && 几天 > 0); 几天--) { // 能放几天放几天，先保证展开的那天够宽
    const 从 = Math.max(0, 展开 - 几天 + 1), 天数 = Array.from({ length: 几天 }, (_, k) => 从 + 几天 - 1 - k).filter((i) => i < 天们.length);
    if (!天数.includes(0) && !窄) 天数.push(0); // 今天总在最右边，挨着「现在」
    区 = 摆({
      宽: 宽窗 - 名宽 - 16, 天数, 展开, 前面上限: 窄 ? 4 : 宽窗 < 1000 ? 10 : 16, 每天上限: 窄 ? 4 : 宽窗 < 1000 ? 5 : 8,
      每天最多: (i) => Math.max(...项目们.map((g) => 那天做完(g, i).length)), 前面最多: Math.max(...项目们.map((g) => 前面的(g).length)),
    });
  }
  const 有 = 天.件.length, 头 = 有 ? Math.min(...天.件.map((x) => x.问于)) : 0, 尾 = 展开 === 0 ? 现在 : Math.max(0, ...天.件.map(收尾));
  const 起点 = Math.floor(头 / 时) * 时, 到像素 = (t) => ((t - 起点) / (尾 - 起点)) * 区.河.宽, 隔 = 区.河.宽 / ((尾 - 起点) / 时) < 28 ? 3 : 1;
  const 钟 = [];
  for (let t = 起点; 有 && t <= 尾; t += 时) if (beijing(t).时 % 隔 === 0) 钟.push(`<span class="num" style="left:${到像素(t)}px">${beijing(t).时}</span>`);
  $('h2').innerHTML = `${哪天(天)}<small>${展开 < 3 ? `${天.月} 月 ${天.日} 日 周${天.周}` : `周${天.周}，${展开} 天前`}</small>`;
  $('#prev').disabled = 展开 === 天们.length - 1; $('#next').disabled = 展开 === 0;
  const 等 = 项目们.reduce((n, g) => n + 前面的(g).filter((x) => x.态 === '等你').length, 0), 做成 = 项目们.reduce((n, g) => n + 那天做完(g, 展开).length, 0);
  $('.nums').innerHTML = [[天.件.filter((x) => x.答于).length, '你定了'], [做成, '做完了'], [等, '在等你']].map(([n, 话]) => `<li><b class="num">${n}</b>${话}</li>`).join('');
  条们 = [];
  河.style.setProperty('--lab', `${名宽}px`);
  const 写日子 = Object.entries(区.天).filter(([i]) => +i !== 展开 && !(+i === 0 && 区.前面)); // 今天的写在「现在」那条线上
  河.innerHTML = `<div class="axis">${写日子.map(([i, z]) => `<button data-day="${i}" class="num" style="left:${z.左}px;width:${z.宽}px"
        aria-label="展开${哪天(天们[i])}">${天们[i].日}<small>${天们[i].周}</small></button>`).join('')}
      <div class="hours" style="left:${区.河.左}px;width:${区.河.宽}px"><b>${哪天(天)}</b>${钟.join('')}</div>
      ${区.前面 ? `<b class="next" style="left:${区.前面.左}px">前面</b>` : ''}</div>
    <div class="away" style="left:${名宽 + 区.河.左}px;width:${区.河.宽}px">${不在(天).map((w) => {
    const 攒 = 天.件.filter((x) => x.问于 > w.从 && x.问于 < w.到 && x.答于 >= w.到).length;
    return `<div style="left:${到像素(w.从)}px;width:${到像素(w.到) - 到像素(w.从)}px"><span><i>你不在 ${多久(w.到 - w.从)}</i>${攒 ? `<b>攒了 ${攒} 件</b>` : ''}</span></div>`;
  }).join('')}</div>
    <div class="lanes">${项目们.map((g) => 一条(g, 区, 到像素)).join('')}</div>
    ${区.前面 ? `<div class="now" style="left:${名宽 + 区.现在}px">${展开 === 0 ? '<span>现在</span>' : '<button data-day="0" aria-label="展开今天">今天</button>'}</div>` : ''}
    ${有 ? '' : `<p class="calm" style="left:${名宽 + 区.河.左}px;width:${区.河.宽}px">这天没有动静</p>`}`;
  for (const el of 河.querySelectorAll('.away span')) { // 放得下就两行都写，窄了只写攒了几件，再窄不写
    if (el.offsetWidth > el.parentNode.clientWidth - 8) el.querySelector('i').remove();
    if (!el.childElementCount || el.offsetWidth > el.parentNode.clientWidth - 8) el.remove();
  }
  河.toggleAttribute('data-say', !!河.querySelector('.away span'));
  收牌();
}

function 看(名) { 看着 = 名; const g = 项目们.find((x) => x.项目 === 名); $('.route').innerHTML = 路线图(g, 进度(名), 头像(g.组长, { px: 40 })); }

// —— 指着哪个，旁边冒一张小牌讲它 ——
function 收牌() { 牌.hidden = true; 指着?.removeAttribute('data-on'); 指着 = null; }
function 冒牌(el) {
  if (el === 指着) return;
  收牌();
  指着 = el; el.setAttribute('data-on', '');
  if (el.classList.contains('fish')) {
    const x = 天们[展开].件.find((y) => y.号 === el.dataset.id), 态 = x.做完于 ? 'done' : x.答于 ? 'working' : 'waiting';
    const 定了 = x.答于 ? `你选了「${esc(x.答)}」<small>等了 ${多久(x.答于 - x.问于)}</small>` : `在等你，已经 ${多久(现在 - x.问于)}`;
    牌.innerHTML = `<header><img class="face" src="${头像(x.样子, { px: 40, 状态: 态 })}" width="40" height="40" alt="">
        <div><b>${esc(x.名)}</b><small>${x.楼}F ${esc(x.项目)}</small></div></header>
      <ol><li class="ask"><time class="num">${时分(x.问于)}</time><p>${esc(x.问)}</p></li>
      <li class="say"><time class="num">${x.答于 ? 时分(x.答于) : '现在'}</time><p>${定了}</p></li>
      ${x.答于 ? `<li class="did"><time class="num">${x.做完于 ? 时分(x.做完于) : '现在'}</time><p>${x.做完于 ? esc(x.话) : '正在做'}</p></li>` : ''}</ol>`;
  } else {
    const { n, s, d } = el.dataset, 天 = d && 天们[d];
    const 态 = 天 ? `${哪天(天)}做完` : 态名[el.dataset.t];
    牌.innerHTML = `<p class="one">${esc(n)}</p><small class="st"><i class="tile" data-t="${el.dataset.t}"></i>${态}${s ? ` · ${esc(s)}` : ''}</small>`;
  }
  牌.hidden = false;
  const r = el.getBoundingClientRect(), w = 牌.offsetWidth, h = 牌.offsetHeight, 上 = r.top - h - 12;
  牌.style.left = `${Math.round(Math.min(innerWidth - w - 12, Math.max(12, r.left + r.width / 2 - w / 2)))}px`;
  牌.style.top = `${Math.round(上 >= 12 ? 上 : Math.min(innerHeight - h - 12, r.bottom + 12))}px`;
}
root.addEventListener('pointerover', (e) => { const el = e.target.closest('.fish, .tile[data-n]'); if (el) 冒牌(el); else if (!e.target.closest('.tip')) 收牌(); });
root.addEventListener('pointerleave', 收牌);
addEventListener('scroll', 收牌, { passive: true });

const 展 = (i) => { 展开 = i; 画(); };
$('#prev').addEventListener('click', () => 展(展开 + 1));
$('#next').addEventListener('click', () => 展(展开 - 1));
河.addEventListener('click', (e) => {
  const 天 = e.target.closest('[data-day]'), 道 = e.target.closest('.lane');
  if (天) { 展(+天.dataset.day); 河.focus({ preventScroll: true }); 收牌(); } else if (道 && 进度(道.dataset.name)) {
    看(道.dataset.name);
    for (const x of 河.querySelectorAll('.lane')) { x.toggleAttribute('data-on', x === 道); x.querySelector('.who').setAttribute('aria-pressed', x === 道); }
  }
});
河.addEventListener('keydown', (e) => {
  const 步 = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (e.key === 'Escape') 收牌();
  if (!步 || !条们.length || e.target !== 河) return;
  e.preventDefault();
  const 顺 = 条们.map((f) => f.x).sort((a, b) => a.问于 - b.问于), 在 = 顺.findIndex((x) => x.号 === 指着?.dataset.id);
  const 去 = 在 < 0 ? (步 > 0 ? 0 : 顺.length - 1) : Math.min(顺.length - 1, Math.max(0, 在 + 步));
  冒牌(河.querySelector(`[data-id="${顺[去].号}"]`));
});
看(按项目(天们[0].件).find((g) => 进度(g.项目)).项目);
let 宽过 = 0;
new ResizeObserver(() => { if (河.clientWidth !== 宽过) { 宽过 = 河.clientWidth; 画(); } }).observe(河);
