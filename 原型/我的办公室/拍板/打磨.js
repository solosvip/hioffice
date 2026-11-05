// 拍板这一块正在打磨的细节：每一项是一组让用户挑的选项（面板见 ../调一调.js）。定稿后写死进代码、删掉这一项。
import { mountPolish } from '../调一调.js';

// 小人亮度：几档光。env 环境反射、hemi 天光、sun 主光、fill 补光、exp 曝光、emi 小人自己发一点本色的光
const BASE = { env: 0, hemi: 1.45, sun: 2.3, fill: 0, exp: 0.95, emi: 0.08 };
const LIGHT = {
  1: { ...BASE },
  2: { ...BASE, env: 0.06 },
  3: { ...BASE, env: 0.12 },
  4: { ...BASE, env: 0.2 },
  5: { ...BASE, env: 0.35 },
  6: { env: 0.3, hemi: 0.72, sun: 2.2, fill: 0.42, exp: 0.86, emi: 0.1 },
};

export function polish(stage) {
  mountPolish('拍板', [
    {
      key: '亮度', title: '小人亮度', note: '1 最深（刚拿到时的样子），5 最亮（你说过了的那档）；6 是楼层页那一整套光',
      value: '3',
      choices: [
        { v: '1', label: '1 最深' }, { v: '2', label: '2' }, { v: '3', label: '3' }, { v: '4', label: '4' }, { v: '5', label: '5 最亮' },
        { v: '6', label: '6 楼层页的光' },
      ],
      apply: (v) => stage.setLight(LIGHT[v]),
    },
  ]);
}
