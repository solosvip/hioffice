// 招牌就是分类：点了改名，拖着调先后，叉掉就删；中间那条缝点了加一类。不用鼠标的：停在招牌上，按住 Alt 按左右键挪先后。
// 招牌(场) → { 改名(类), 先后() 现在该照什么先后排（正拖着一块时是要插进去的样子） }   场：一栋楼.js 里大家共用的那一包
import { 能拖 } from '../共用/拖.js';
import { 改名框, 起个名 } from '../共用/改名框.js';

export function 招牌(场) {
  const { 本, 左, 加, 几个, 试, 重排, 楼里, 场地 } = 场;
  const 牌们 = 左.querySelector('.signs'), 牌 = (类) => 几个.get(`牌${类}`);
  const 焦 = (el) => el?.focus({ preventScroll: true });
  let 手 = null; // { 类, 位 } 拖着哪块、要排第几（还没挪动时是空的）
  const 旁 = () => 本.局.类们.filter((x) => x !== 手.类);
  const 先后 = () => (手?.位 == null || !本.局.类们.includes(手.类) ? 本.局.类们 : 旁().toSpliced(手.位, 0, 手.类));

  function 改名(类) {
    改名框({
      牌: 牌(类), 原: 牌(类)?.querySelector('.kd'), 类, 局: () => 本.局,
      定: async (新, 回车) => { const 成 = await 试('改类名', 类, 新); if (回车) 焦(牌(成 ? 新 : 类)?.querySelector('.kd')); },
    });
  }
  async function 删(类) {
    const 停在这 = 牌(类).contains(document.activeElement), 第 = 本.局.类们.indexOf(类);
    if (await 试('删类', 类) && 停在这) 焦(牌(本.局.类们[第] ?? 本.局.类们.at(-1))?.querySelector('.kd') ?? 加);
  }
  牌们.addEventListener('click', (e) => {
    const 类 = e.target.closest('.sign[data-kind]')?.dataset.kind;
    if (e.target.closest('.x')) 删(类); else if (e.target.closest('.kd')) 改名(类);
  });
  牌们.addEventListener('keydown', (e) => {
    const 类 = e.target.closest('.sign[data-kind]')?.dataset.kind, 步 = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!类 || !步 || !e.altKey) return;
    e.preventDefault();
    const 到 = 本.局.类们.indexOf(类) + 步;
    if (到 >= 0) 试('挪类', 类, 到);
  });
  加.addEventListener('click', async () => { const 新 = 起个名(本.局); if (await 试('加类', 新)) 改名(新); });

  const 拖 = 能拖(牌们, {
    选: '.sign[data-kind]',
    拿(el) {
      if (el.querySelector('input')) return null;
      手 = { 类: el.dataset.kind, 位: null };
      const { left, top, width, height } = el.getBoundingClientRect();
      return { 影: el.cloneNode(true), 框: { left, top, width, height } };
    },
    移({ x }) {
      if (!本.局.类们.includes(手.类)) return 拖.算了(); // 拖着的时候，这一类在别处被删了
      const [px] = 楼里({ x, y: 0 }), { 列宽, 井 } = 场.到;
      const 位 = Math.min(旁().length, Math.max(0, Math.floor((px - 井[1]) / 列宽)));
      if (位 !== (手.位 ?? 本.局.类们.indexOf(手.类))) { 手.位 = 位; 重排(); }
    },
    async 放() {
      const { 类, 位 } = 手;
      if (位 == null || !await 试('挪类', 类, 位)) return null;
      const 段 = 场.到.列.get(类), r = 场地.getBoundingClientRect();
      return 段 && { left: r.left + (段[0] + 段[1]) / 2 - 牌(类).offsetWidth / 2, top: r.top + 场.到.顶 - 67 };
    },
    完() { 手 = null; 重排(); },
  });
  return { 改名, 先后 };
}
