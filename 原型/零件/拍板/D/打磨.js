// 拍板这一块正在打磨的细节：每一项是一组让用户挑的选项（面板见 ../../调一调.js）。定稿后写死进代码、删掉这一项。
// 已定（2026-11-05）：小人亮度 → 楼层页那套光（stage.js）；换人走多快 → 快（选人区.js 的 STEP）；拍完怎么离开 → 蹦出画面（离场.js）
import { mountPolish } from '../../调一调.js';

// set：main.js 给的几个开关，挑了哪个就调哪个
export function polish(set) {
  mountPolish('拍板', [
    {
      key: '排布', title: '人和内容怎么摆', note: '「自动」：格子宽就左右，格子竖就上下',
      value: 'auto',
      choices: [
        { v: 'auto', label: '自动' }, { v: 'lr', label: '人左 内容右' }, { v: 'rl', label: '内容左 人右' },
        { v: 'tb', label: '内容上 人下' }, { v: 'bt', label: '人上 内容下' }, { v: 'over', label: '叠层（现在这样）' },
      ],
      apply: set.layout,
    },
    {
      key: '层数', title: '点到一个人，先看到什么',
      value: '2',
      choices: [{ v: '2', label: '两层：先卡片，可查看详情' }, { v: '1', label: '一层：直接是查看页' }],
      apply: set.layers,
    },
    {
      key: '查看页', title: '「查看详情」怎么打开', note: '只在两层时有用',
      value: 'inplace',
      choices: [{ v: 'inplace', label: '原地放大' }, { v: 'cover', label: '盖住整块' }, { v: 'drawer', label: '右边抽屉' }],
      apply: set.open,
    },
    {
      key: '格子', title: '放进不同形状的格子看看', note: '只是演示：以后办公室分给这一块的格子',
      value: 'full',
      choices: [{ v: 'full', label: '铺满' }, { v: 'wide', label: '宽 16:9' }, { v: 'square', label: '方' }, { v: 'tall', label: '竖' }, { v: 'small', label: '小格子' }],
      apply: set.shape,
    },
  ]);
}
