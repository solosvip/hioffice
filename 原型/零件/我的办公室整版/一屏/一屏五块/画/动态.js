// 动态和日记（小样）：今天几个项目各一条水道，从今天头一件事流到现在；上面三个数是你定了、做完了、等你。
// 画(料, { 宽, 高 }, 头) → 网页；料和完整那块（动态日记/D）要的一样，宽高是能画多大：地方够就画粗、多叠几行，
//   不够就画细，再不够只画最忙的几个、写上还有几个；头(样子, px) 给一张小人照片
// 小图(料, 头) → 只剩名字和一句话时，左边放今天最忙的三条
import { 排行 } from '../../../../动态日记/D/摆.js';
import { 前面的, 那天做完 } from '../../../../动态日记/D/数.js';
import { 在那天, esc, 时 } from '../../../../共用/写法.js';

const 名宽 = 72, 空 = 4, 数高 = 40, 说高 = 20; // 项目名多宽；水道四边和两条之间各空多少；上面的数、底下那句各占多高
const 最多加 = 40; // 地方有多时一条水道最多再加高多少；都加满了还有剩，这张就矮一点，不空着
const 没动静的人 = ['egg', 'haze'];
const 排法们 = [ // [一条最多叠几行, 一行多高, 条多粗]，从最粗的试起，哪种放得下用哪种
  [9, 24, 12], [9, 20, 12], [9, 16, 12], [8, 12, 8], [5, 12, 8], [3, 12, 8], [4, 8, 4], [3, 8, 4], [2, 8, 4], [1, 8, 4],
].map(([叠, 行高, 粗]) => ({ 叠, 行高, 粗 }));

// 今天有事的项目，每个一条：{ g, 件数, 们, 行 }
function 今天的(料, 河宽) {
  const { 现在, 项目们, 天们: [今] } = 料;
  const 头一件 = Math.min(现在 - 时, ...今.件.flatMap((x) => [x.问于, x.答于]).filter((t) => 在那天(t, 今)));
  const 到像素 = (t) => Math.min(1, Math.max(0, (t - 头一件) / (现在 - 头一件))) * 河宽;
  return 项目们.map((g) => ({ g, 件: 今.件.filter((x) => x.项目 === g.项目) })).filter((x) => x.件.length).map(({ g, 件 }) => {
    const { 们 } = 排行(件, 到像素, (x) => Math.min(现在, x.做完于 ?? 现在));
    return { g, 件数: 件.length, 们, 行: Math.max(...们.map((f) => f.行)) + 1 };
  });
}
const 要高 = (道们, { 叠, 行高 }) => 道们.reduce((n, d) => n + Math.min(d.行, 叠) * 行高 + 空 * 2, 0) + 空 * (道们.length - 1);

function 一条({ g, 们, 行 }, { 叠, 行高, 粗 }, 河宽, 加, i, 写名 = true) {
  const 几行 = Math.min(行, 叠), 高 = 几行 * 行高 + 空 * 2 + 加, 顶 = Math.floor((高 - (几行 * 行高 - (行高 - 粗))) / 2);
  const 条们 = 们.map((f) => {
    const 左 = Math.min(Math.round(f.左), 河宽 - 粗), 宽 = Math.max(粗, Math.min(Math.round(f.右), 河宽) - 左); // 贴着「现在」的几件不出水道
    const 等 = Math.min(Math.round(f.中 - f.左), 宽 - (f.x.做完于 ? 粗 : 粗 / 2)); // 等你答的那截；后面至少留得下做完的那一点
    return `<i data-st="${f.x.做完于 ? 'done' : f.x.答于 ? 'doing' : 'wait'}" style="left:${空 + 左}px;top:${顶 + Math.min(f.行, 几行 - 1) * 行高}px;
      width:${宽}px;height:${粗}px;--w:${等 < 粗 / 2 ? 0 : 等}px"></i>`; // 不到半个圆头的不画，免得留一丝边
  }).join('');
  return `<li style="--c:var(--color-group-${g.色});--i:${i}">${写名 ? `<small>${esc(g.项目)}</small>` : ''}
    <div class="lane" style="height:${高}px"><div>${条们}</div></div></li>`;
}

export function 画(料, { 宽, 高 }, 头) {
  const { 项目们, 天们: [今] } = 料, 加起来 = (数) => 项目们.reduce((n, g) => n + 数(g), 0);
  const 等你 = 加起来((g) => 前面的(料, g).filter((x) => x.态 === '等你').length);
  const 数们 = [[今.件.filter((x) => 在那天(x.答于, 今)).length, '你定了'], [加起来((g) => 那天做完(料, g, 0).length), '做完了'], [等你, '等你<s>试或定</s>', 'wait']];
  const 数 = `<ul class="nums">${数们.map(([n, 话, 态]) => `<li${态 && n ? ` data-s="${态}"` : ''}><b>${n}</b><small>${话}</small></li>`).join('')}</ul>`;

  const 河宽 = 宽 - 名宽 - 空 * 2, 能高 = 高 - 数高;
  let 道们 = 今天的(料, 河宽), 没画 = 0;
  if (!道们.length) return `${数}<div class="calm">${头(没动静的人, 48)}<p><b>今天还没有动静</b></p></div>`;
  const 法 = 排法们.find((f) => 要高(道们, f) <= 能高) ?? 排法们.at(-1), 占 = () => 要高(道们, 法) + (没画 ? 说高 : 0);
  while (道们.length > 1 && 占() > 能高) { // 画到最细也放不下：留最忙的几个，底下写还有几个
    const 最闲 = 道们.reduce((a, b) => (b.件数 <= a.件数 ? b : a));
    道们 = 道们.filter((d) => d !== 最闲); 没画++;
  }
  const 余 = Math.max(0, 能高 - 占()), 矮 = 余 > 最多加 * 道们.length, 每条 = 矮 ? 最多加 : Math.floor(余 / 道们.length), 零头 = 矮 ? 0 : 余 - 每条 * 道们.length;
  return `${数}<ol class="lanes"${矮 ? ' data-short' : ''}>${道们.map((d, i) => 一条(d, 法, 河宽, 每条 + (i < 零头 ? 1 : 0), i)).join('')}</ol>
    ${没画 ? `<p class="more">还有 ${没画} 个项目今天也有动静</p>` : ''}`;
}

export function 小图(料, 头) {
  const 道们 = 今天的(料, 36), 忙 = [...道们].sort((a, b) => b.件数 - a.件数).slice(0, 3);
  if (!忙.length) return 头(没动静的人, 40);
  return `<ol class="lanes">${道们.filter((d) => 忙.includes(d)).map((d, i) => 一条(d, { 叠: 1, 行高: 4, 粗: 4 }, 36, 0, i, false)).join('')}</ol>`;
}
