// AI 用量（小样）：四家各一个 10×10 的方阵，一格是 1%，和点开后的大块一个形状；旁边写今天还能用多少。
// 画({ 家们, 现在 }, { 宽, 高, 一行 }) → 网页；料和完整那块（用量/C）要的一样，宽高是能画多大（不写高就是要多高有多高），
//   一行放几家：4 或 2。2 的时候方阵大一号，字写在方阵右边、多一句哪天重置；太窄就和 4 一样写在下面
// 小图(料) → 只剩名字和一句话时，左边放四根小柱子，有多高是用掉多少，红的是用超的
import { 算, 百分 } from '../../../../用量/共用/算.js';
import { 哪天 } from '../../../../定时/D/说.js';
import { esc, 日 } from '../../../../共用/写法.js';

const 色 = { claude: 'apricot', antigravity: 'ocean', grok: 'haze', codex: 'grape', gemini: 'teal', cursor: 'cocoa' }; // 和完整那块一样
const 别家色 = ['mint', 'peach', 'matcha', 'lemon'];
export const 画几家 = 4;
const 这家色 = (p, i) => `var(--color-group-${色[p.编号] ?? 别家色[i % 别家色.length]})`;
const 哪种 = (i, 用, 预) => (i < Math.min(用, 预) ? 'used' : i < 用 ? 'over' : i < 预 ? 'today' : 'later');
const 短话 = {
  spare: () => '先用它', out: () => '用完了', wait: () => '歇一会', none: (量, p) => (p.读不到 ? '没读到' : '等新数'),
  over: (量) => `超 ${百分(-量.今天剩)}`, ok: (量) => 百分(Math.max(0, 量.今天剩)),
};

function 哪天的事(p, 量, 现在) { // 「明天重置」「周四见底」：完整那块说到几点，这里只说哪天
  if (量.态 === 'none') return '';
  const 起 = p.止 - p.天数 * 日, 见底 = 起 + ((现在 - 起) * 100) / Math.max(p.用, 0.01); // 和 算.js 一个算法
  const [t, 怎样] = { spare: [p.止, '清零'], out: [p.止, '恢复'], wait: [p.五时?.止, '恢复'], over: 见底 < p.止 ? [见底, '见底'] : [p.止, '重置'] }[量.态] ?? [p.止, '重置'];
  if (!t) return '';
  const 天 = 哪天(t, 现在);
  return `${天}${天.includes('/') ? ' ' : ''}${怎样}`;
}

function 一家(p, i, 现在, 写哪天) {
  const 量 = 算(p, 现在), 用 = Math.round(量.用), 预 = Math.round(量.预算);
  const 块 = Array.from({ length: 100 }, (_, n) => `<i data-t="${哪种(n, 用, 预)}"></i>`).join('');
  return `<li data-s="${量.态}" style="--c:${这家色(p, i)};--i:${i}"><div class="cells" aria-hidden="true">${块}</div>
    <small>${esc(p.名)}</small><b>${短话[量.态](量, p)}</b>${写哪天 ? `<em>${哪天的事(p, 量, 现在)}</em>` : ''}</li>`;
}

// 一格连空几像素、每家从哪开始都取整：落在半个像素上，方块的边就糊了。左右两头正好顶到边
const 字宽 = 48, 名高 = 16, 两行字 = 44; // 方阵右边的字多宽；上面的名字多高；写在下面的名字、数连空多高
const 几格 = (地方) => Math.min(7, Math.floor((地方 + 1) / 10));
export function 画({ 家们, 现在 }, { 宽, 高 = Infinity, 一行 }) {
  const 一家宽 = Math.floor((宽 - (一行 === 4 ? 36 : 16)) / 一行);
  const 右 = 一行 === 2 ? 几格(Math.min(一家宽 - 8 - 字宽, (高 - 8) / 2 - 名高)) : 0, 下 = 几格(Math.min(一家宽, (高 - 16) / 2 - 两行字));
  const 旁 = 一行 === 2 && (高 === Infinity || 右 > 下), 格 = 旁 ? 右 : 下;
  const 起 = Array.from({ length: 一行 }, (_, i) => Math.round((i * (宽 - (一行 === 4 ? 格 * 10 - 1 : 一家宽))) / (一行 - 1)));
  const 列们 = 起.map((x, i) => `${(起[i + 1] ?? 宽) - x}px`).join(' ');
  return `<ul class="four"${旁 ? ' data-side' : ''} style="--cell:${格 - 1}px;grid-template-columns:${列们}">${
    家们.slice(0, 画几家).map((p, i) => 一家(p, i, 现在, 旁)).join('')}</ul>`;
}

export const 小图 = ({ 家们, 现在 }) => `<span class="bars">${家们.slice(0, 画几家).map((p, i) => {
  const 量 = 算(p, 现在), 高 = Math.round(Math.min(100, 量.用) * 0.32), 超 = 量.今天剩 < 0 ? Math.round(-量.今天剩 * 0.32) : 0;
  return `<i style="--c:${这家色(p, i)};--h:${高}px;--o:${超}px"></i>`;
}).join('')}</span>`;
