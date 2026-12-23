// 走查都从这里开浏览器：开浏览器(参数) → playwright 的 browser（参数照 chromium.launch 的写）
// GitHub 的 Linux 机器没有显卡，靠处理器一个点一个点涂 3D，一秒画不到几帧，点什么都等不到停稳。走查看的是字、位置、点不点得到，
// 所以在 Linux 上不真的涂：three.js 照样装场景、算位置、编着色器，只有最后「画上去」那一步是空的。真的画得对不对，Mac 上的「走查内核」看。
// 换成 Mac 应用用的内核（WebKit）跑：环境里写 ENGINE=webkit PW_DIR=<装着配得上的 playwright-core 的目录>
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const 夹 = process.env.PW_DIR ?? fileURLToPath(new URL('./pw', import.meta.url));
const 不真画 = () => {
  const 们 = ['clear', 'drawArrays', 'drawElements', 'drawRangeElements', 'drawArraysInstanced', 'drawElementsInstanced', 'blitFramebuffer', 'generateMipmap'];
  for (const 笔 of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    for (const 名 of 们) if (笔?.prototype[名]) 笔.prototype[名] = () => {};
  }
};

export async function 开浏览器(参数 = {}) {
  const { chromium, webkit } = createRequire(`${夹}/package.json`)('playwright-core');
  if (process.env.ENGINE === 'webkit') return webkit.launch();
  const b = await chromium.launch({ channel: 'chrome', ...参数 });
  if (process.platform !== 'linux') return b;
  const 开一间 = b.newContext.bind(b); // newPage 里头也是先开一间，换这一处两种开法都管到
  b.newContext = async (...话) => {
    const 间 = await 开一间(...话);
    await 间.addInitScript(不真画);
    return 间;
  };
  return b;
}
