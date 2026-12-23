// 示例里五块各自最要紧的一句：要紧[号] = { 句, 补, 数, 色 }，怎么算、每样是什么见 算要紧.js
import { createModel } from '../../../进度/M/model.js';
import { 家们, 现在 as 用量时 } from '../../../用量/共用/样例.js';
import { 毛病, 现在 as 出事时 } from '../../../出问题/共用/样例.js';
import { 们 as 班们 } from '../../../定时/D/样例.js';
import { 样例料 } from '../../../动态日记/D/样例料.js';
import { 算要紧 } from './算要紧.js';

export const 要紧 = 算要紧({
  早会: { 等你: createModel().groups.filter((g) => g.need).length },
  动态: 样例料,
  用量: { 家们, 现在: 用量时 },
  出问题: { 行们: 毛病, 现在: 出事时, 说: '' },
  定时: { 们: 班们, 说: '' },
});
