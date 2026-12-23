// B 一天的河：横着是时间，一个项目一条水道。橙的一截是在等你，后面一截是它在做，圆点是做成了；
// 竖着的灰带是你不在的时候，看得出攒了几件。指着哪一件，下面就讲它的来龙去脉
import { 天们, 现在, 不在, 按项目, 最后, 时分, 多久, 哪天, beijing, esc } from '../共用/样例.js';
import { 头像 } from '../../共用/头像.js';

const 时 = 36e5, 行高 = 12, 上下留 = 16, 最矮 = 60, 最短 = 6;
const root = document.getElementById('root');
let 第几天 = 0, 选中 = null, 排好 = [];

root.innerHTML = `<header class="top"><button class="pill arrow" id="prev" aria-label="前一天"><svg viewBox="0 0 16 16"><path d="M10 4L6 8l4 4"/></svg></button>
    <h2></h2><button class="pill arrow" id="next" aria-label="后一天"><svg viewBox="0 0 16 16"><path d="M6 4l4 4-4 4"/></svg></button>
    <ul class="nums"></ul></header>
  <div class="river" tabindex="0" role="group" aria-label="这一天的事，按左右键一件一件看"></div>
  <section class="story" aria-live="polite"></section>`;
const $ = (s) => root.querySelector(s), 河 = $('.river');

function 收尾(x) { return x.做完于 ?? (第几天 === 0 ? 现在 : 最后(x) + 时 / 2); }

function 排行(件们, 到像素) { // 时间上叠着的往下一行放
  const 行尾 = [];
  return [...件们].sort((a, b) => a.问于 - b.问于).map((x) => {
    const 左 = 到像素(x.问于), 右 = Math.max(到像素(收尾(x)), 左 + 最短 * 2);
    let 行 = 行尾.findIndex((尾) => 尾 + 8 <= 左);
    if (行 < 0) 行 = 行尾.push(0) - 1;
    行尾[行] = 右;
    return { x, 左, 右, 中: x.答于 ? Math.max(到像素(x.答于), 左 + 2) : 右, 行 };
  });
}

function 画() {
  const 天 = 天们[第几天], 章 = 按项目(天.件).sort((a, b) => b.楼 - a.楼), 成 = 天.件.filter((x) => x.做完于).length;
  const 走 = 不在(天);
  $('h2').innerHTML = `${哪天(天)}<small>${天.月} 月 ${天.日} 日 周${天.周}</small>`;
  $('#prev').disabled = 第几天 === 天们.length - 1; $('#next').disabled = 第几天 === 0;
  $('.nums').innerHTML = 天.件.length ? `<li><b class="num">${天.件.filter((x) => x.答于).length}</b>你定了</li><li><b class="num">${成}</b>做成了</li>
    <li><b class="num">${章.length}</b>个项目</li>` : '';
  if (!章.length) { 河.innerHTML = '<p class="none">这天没有动静，河是静的。</p>'; $('.story').innerHTML = ''; 排好 = []; return; }

  const 头 = Math.min(...天.件.map((x) => x.问于)), 尾 = 第几天 === 0 ? 现在 : Math.max(...天.件.map(收尾));
  const 从 = Math.floor(头 / 时) * 时, 到 = Math.ceil((尾 + 时 / 6) / 时) * 时;
  const 标签宽 = 河.clientWidth < 700 ? 60 : 164, 宽 = 河.clientWidth - 标签宽 - 24, 到像素 = (t) => ((t - 从) / (到 - 从)) * 宽;
  const 隔 = 宽 / ((到 - 从) / 时) < 44 ? 3 : 1;
  const 钟 = [];
  for (let t = 从; t <= 到; t += 时) {
    if (beijing(t).时 % 隔 || (第几天 === 0 && Math.abs(到像素(t) - 到像素(现在)) < 36)) continue; // 现在那块黑牌盖着的钟点不写
    钟.push(`<span class="num" style="left:${到像素(t)}px">${beijing(t).时}</span>`);
  }
  排好 = [];
  const 水道 = 章.map((g) => {
    const 们 = 排行(g.件, 到像素), 行数 = Math.max(...们.map((p) => p.行)) + 1, 高 = Math.max(最矮, 行数 * 行高 + 上下留 * 2 - 4);
    const 起 = Math.round((高 - (行数 * 行高 - 4)) / 2);
    排好.push(...们);
    return `<div class="lane" style="--c:var(--color-group-${g.色});height:${高}px"><div class="who">
        <img class="face" src="${头像(g.组长, { px: 40 })}" width="40" height="40" alt="">
        <div><b>${esc(g.项目)}</b><small><span class="num">${g.楼}F</span> · ${g.件.length} 件</small></div></div>
      <div class="water">${们.map((p) => `<button class="fish" tabindex="-1" data-id="${p.x.号}" data-st="${p.x.做完于 ? 'done' : p.x.答于 ? 'doing' : 'wait'}"
        style="left:${p.左}px;top:${起 + p.行 * 行高}px;width:${p.右 - p.左}px;--w:${p.中 - p.左}px"
        aria-label="${esc(p.x.问)}"><i></i><u></u></button>`).join('')}</div></div>`;
  }).join('');
  河.style.setProperty('--lab', `${标签宽}px`);
  河.innerHTML = `<div class="clock">${钟.join('')}</div>
    <div class="away">${走.map((w) => {
    const 攒 = 天.件.filter((x) => x.问于 > w.从 && x.问于 < w.到 && x.答于 >= w.到).length;
    return `<div style="left:${到像素(w.从)}px;width:${到像素(w.到) - 到像素(w.从)}px"><span><i>你不在 ${多久(w.到 - w.从)}</i>${攒 ? `<b>攒了 ${攒} 件</b>` : ''}</span></div>`;
  }).join('')}</div>
    <div class="lanes">${水道}</div>
    ${第几天 === 0 ? `<div class="now" style="left:${标签宽 + 到像素(现在)}px"><span class="num">${时分(现在)}</span></div>` : ''}`;
  for (const el of 河.querySelectorAll('.away span')) { // 放得下就两行都写，窄了只写攒了几件，再窄不写
    if (el.offsetWidth > el.parentNode.clientWidth - 8) el.querySelector('i').remove();
    if (!el.childElementCount || el.offsetWidth > el.parentNode.clientWidth - 8) el.remove();
  }
  河.toggleAttribute('data-say', !!河.querySelector('.away span')); // 有字才给它留地方
  选(天.件.find((x) => x.做完于) ?? 天.件[0]);
}

function 选(x) {
  选中 = x;
  for (const el of 河.querySelectorAll('.fish')) el.toggleAttribute('data-on', el.dataset.id === x.号);
  const 步 = [[x.问于, '问你', x.问, 'ask'],
    [x.答于, x.答于 ? `你定了，等了 ${多久(x.答于 - x.问于)}` : `在等你，已经 ${多久(现在 - x.问于)}`, x.答 && `「${x.答}」`, 'say'],
    x.答于 && [x.做完于, x.做完于 ? `做成了，用了 ${多久(x.做完于 - x.答于)}` : '正在做', x.话, 'did']].filter(Boolean);
  const 神态 = x.做完于 ? 'done' : x.答于 ? 'working' : 'waiting';
  $('.story').innerHTML = `<div class="by"><img class="face" src="${头像(x.样子, { px: 96, 状态: 神态 })}" width="96" height="96" alt="">
      <b>${esc(x.名)}</b><small><span class="num">${x.楼}F</span> ${esc(x.项目)}</small></div>
    <ol>${步.map(([t, 头, 话, 类]) => `<li class="${类}">
      <div><time class="num">${t ? 时分(t) : '现在'}</time><span>${头}</span></div>${话 ? `<p>${esc(话)}</p>` : ''}</li>`).join('')}</ol>`;
}

const 找 = (e) => { const el = e.target.closest('.fish'); return el && 天们[第几天].件.find((x) => x.号 === el.dataset.id); };
河.addEventListener('pointerover', (e) => { const x = 找(e); if (x && x !== 选中) 选(x); });
河.addEventListener('click', (e) => { const x = 找(e); if (x) { 选(x); 河.focus({ preventScroll: true }); } });
河.addEventListener('keydown', (e) => {
  const 步 = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!步 || !排好.length) return;
  e.preventDefault();
  const 顺 = 排好.map((p) => p.x).sort((a, b) => a.问于 - b.问于);
  选(顺[Math.min(顺.length - 1, Math.max(0, 顺.indexOf(选中) + 步))]);
});
$('#prev').addEventListener('click', () => { 第几天++; 画(); });
$('#next').addEventListener('click', () => { 第几天--; 画(); });
let 宽过 = 0;
new ResizeObserver(() => { if (河.clientWidth !== 宽过) { 宽过 = 河.clientWidth; const 原 = 选中; 画(); if (原) 选(原); } }).observe(河);
