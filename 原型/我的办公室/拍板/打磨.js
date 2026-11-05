// 拍板这一块正在打磨的细节：每一项是一组让用户挑的选项（面板见 ../调一调.js）。定稿后写死进代码、删掉这一项。
// 已定（2026-11-05）：小人亮度 → 楼层页那套光（stage.js）；换人走多快 → 快（main.js 的 STEP）；拍完怎么离开 → 蹦出画面（离场.js）
import { mountPolish } from '../调一调.js';

export function polish() {
  mountPolish('拍板', []);
}
