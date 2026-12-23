// 复制(话) → 成没成。嵌在别的网页里时浏览器可能不给用剪贴板，换老办法再试一次
export async function 复制(话) {
  try { await navigator.clipboard.writeText(话); return true; } catch { /* 往下走老办法 */ }
  const 框 = Object.assign(document.createElement('textarea'), { value: 话 });
  document.body.append(框);
  框.select();
  const 成 = document.execCommand('copy');
  框.remove();
  return 成;
}
