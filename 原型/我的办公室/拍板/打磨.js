// 拍板这一块正在打磨的细节：每一项是一组让用户挑的选项（面板见 ../调一调.js）。定稿后写死进代码、删掉这一项。
// 已定：小人亮度 → 楼层页那套光（2026-11-05，写进 stage.js）
import { mountPolish } from '../调一调.js';

// tune：main.js 里正在打磨的几样数，挑了哪个就改哪个，下一次动作就用新的
export function polish(tune) {
  mountPolish('拍板', [
    {
      key: '转圈速度', title: '换人时走多快', note: '待定、点队里的人时整圈一起转；也管定了之后大家往前挪',
      value: '1.0',
      choices: [{ v: '0.7', label: '慢' }, { v: '1.0', label: '中' }, { v: '1.4', label: '快' }],
      apply: (v) => { tune.step = +v; },
    },
    {
      key: '离场', title: '拍完了怎么离开', note: '选一项定下来，看舞台上那个人怎么走',
      value: 'back',
      choices: [{ v: 'back', label: '1 开心回去干活' }, { v: 'out', label: '2 蹦出画面' }, { v: 'pop', label: '3 变成彩纸' }],
      apply: (v) => { tune.leave = v; },
    },
  ]);
}
