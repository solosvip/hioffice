// 册子边上竖着的五张标签：名字竖着写，要你管的带件数或色点；翻到的那张和册子连成一片，换页时它滑过去。
// 摆标签(nav, 去) → { 选(号), 摆(位), 写(要紧), 留(号们) }；写：换掉每张上的件数、色点、停上去看到的两句，没变的不动，要紧 见 算要紧.js；
//   留：只留这几张（极简版左边就是「动态」，不用再有它那张），数字键照剩下的重新数
import { 五块 } from './五块.js';

const 首 = 五块[0].号;
const 短名 = { 早会: '进行中', 动态: '动态', 用量: '用量', 出问题: '出问题', 定时: '定时' };

export function 摆标签(nav, 去) {
  nav.innerHTML = `<i class="ear" aria-hidden="true"></i>${五块.map(({ 号 }, i) => {
    const 管 = 号 === 首 ? '' : ` aria-controls="page-${号}"`;
    return `<button class="tab" role="tab" id="tab-${号}" data-id="${号}" aria-label="${短名[号]}"${管}>
      <span class="name"><i class="n" hidden></i><b>${短名[号]}</b></span>
      <span class="tip"><strong></strong><small hidden></small><kbd>${i + 1}</kbd></span></button>`;
  }).join('')}`;
  const 全 = [...nav.querySelectorAll('.tab')], 写着 = {};
  let 们 = 全, 选着 = 首;
  nav.addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (b) 去(b.dataset.id); });
  // 上下键在标签之间走，走到哪翻到哪
  nav.addEventListener('keydown', (e) => {
    const 步 = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key], 头尾 = { Home: 0, End: 们.length - 1 }[e.key];
    if (步 === undefined && 头尾 === undefined) return;
    e.preventDefault();
    const 到 = 们[头尾 ?? (们.indexOf(document.activeElement) + 步 + 们.length) % 们.length];
    到.focus(); 去(到.dataset.id);
  });
  return {
    留(号们) {
      们 = 全.filter((b) => 号们.includes(b.dataset.id));
      for (const b of 全) b.hidden = !们.includes(b);
      们.forEach((b, i) => { b.querySelector('kbd').textContent = i + 1; });
      this.选(选着);
    },
    写(要紧) {
      for (const b of 全) {
        const 号 = b.dataset.id, { 句, 补, 数, 色 } = 要紧[号], 记 = [句, 补, 数, 色].join('\n');
        if (写着[号] === 记) continue;
        写着[号] = 记;
        const 点 = b.querySelector('.n'), 小 = b.querySelector('small');
        点.hidden = !色; 点.dataset.s = 色; 点.textContent = 数 ? Math.min(99, 数) : '';
        b.querySelector('strong').textContent = 句;
        小.hidden = !补; 小.textContent = 补;
        b.setAttribute('aria-label', `${短名[号]}：${句}${补 ? `，${补}` : ''}`);
      }
    },
    选(号) {
      选着 = 号;
      nav.style.setProperty('--at', 们.findIndex((b) => b.dataset.id === 号));
      const 焦点在标签上 = nav.contains(document.activeElement);
      for (const b of 们) {
        const 是 = b.dataset.id === 号;
        b.setAttribute('aria-selected', 是); b.tabIndex = 是 ? 0 : -1;
        if (是 && 焦点在标签上) b.focus({ preventScroll: true }); // 用数字键翻页时，焦点圈跟着走
      }
    },
    摆({ 左, 上, 宽, 高, 每 }) {
      Object.assign(nav.style, { left: `${左}px`, top: `${上}px`, width: `${宽}px`, height: `${高}px` });
      nav.style.setProperty('--each', 每 ? `${每}px` : `${(宽 - 4 * (们.length - 1)) / 们.length}px`);
      nav.setAttribute('aria-orientation', 每 ? 'vertical' : 'horizontal');
    },
  };
}
