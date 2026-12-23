// 三个方案一样的几样：顶上一句话、「复制给 AI」按钮、演示用的「看看没事的时候」。画什么由各方案自己给
import { 毛病, 都好的 } from './样例.js';

export const 复制钮 = (i) => `<button class="pill ask" data-i="${i}">复制给 AI</button>`;

async function 复制(话) { // 嵌在别的网页里时浏览器可能不给用剪贴板，换老办法再试一次
  try { await navigator.clipboard.writeText(话); return true; } catch { /* 往下走老办法 */ }
  const 框 = Object.assign(document.createElement('textarea'), { value: 话 });
  document.body.append(框);
  框.select();
  const 成 = document.execCommand('copy');
  框.remove();
  return 成;
}

// 开(画)：画({ 毛病, 都好的 }) 返回下面那一块的网页片段
export function 开(画) {
  const root = document.getElementById('root'), 全 = 毛病.length + 都好的.length;
  let 没事 = false;
  const 重画 = () => {
    const 有 = 没事 ? [] : 毛病, 好们 = 没事 ? [...毛病.map((x) => ({ 类: x.类, 名: x.名, 态: 'ok' })), ...都好的] : 都好的;
    root.innerHTML = `<header class="top"><h2>${有.length ? '出问题了' : '都好着'}</h2>
        <p>${有.length ? `${有.length} 样要管，另外 ${全 - 有.length} 样都好着` : `一直看着 ${全} 样，没有要管的`}</p>
        <button class="pill demo">${没事 ? '看看出了问题的时候' : '看看没事的时候'}</button></header>${画({ 毛病: 有, 都好的: 好们 })}`;
  };
  root.addEventListener('click', async (e) => {
    if (e.target.closest('.demo')) { 没事 = !没事; 重画(); return; }
    const 钮 = e.target.closest('.ask');
    if (!钮) return;
    钮.textContent = await 复制(毛病[钮.dataset.i].办) ? '已复制' : '没复制成';
    setTimeout(() => { 钮.textContent = '复制给 AI'; }, 1600);
  });
  重画();
}
