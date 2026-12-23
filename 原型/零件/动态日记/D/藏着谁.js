// 长河里藏起来的是哪几个项目。只管这张图和它的件数：右边侧栏照样写它，有事照样提醒。
// 记在这台电脑里，下次打开还藏着；一阵子没动静、不在单子上了也先记着，回来时还是藏着的
import { 取, 存 } from '../../共用/存着.js';

const 钥匙 = 'hioffice.藏起来的项目';
let 原文 = null, 们 = new Set();

function 现在() { // 每次都看一眼存着的：嵌在别处的另一条长河可能刚改过
  const 存着 = 取(钥匙) ?? 原文;
  if (存着 !== 原文) {
    原文 = 存着;
    try { 们 = new Set(JSON.parse(存着)); } catch { 们 = new Set(); }
  }
  return 们;
}

export const 藏着 = (名) => 现在().has(名);

export function 藏(名, 要 = true) {
  const 新 = 现在();
  if (要) 新.add(名); else 新.delete(名);
  原文 = JSON.stringify([...新]);
  存(钥匙, 原文);
}
