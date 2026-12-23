// 走查的一段（分段.mjs）开一间自己的页：各有各的 newContext，互不相干；走完马上关，不然它的画面循环还占着核。
//   await 在一间里(浏览器, t, '存图的夹', { viewport: { width, height } }, async ({ page, check }) => { … });
//   await check(对不对, 条, 附)   和 t.check 一样记一条，后面多写一句这一段走到第几秒，哪一步慢一看就知道；
//                                 没过就当场拍一张，存进 截图/<存图的夹>/（GitHub 上那一轮的网页里能下载）。过了的不拍，一张要两三百毫秒
//   走到一半抛了错，也拍一张再往外抛
// await 走到头(page, 选)   先让摆位置的两帧过去，再把「选」里头会结束的动画直接走到最后一格（一直循环的呼吸灯不管）：量到的就是停稳的样子，不干等
import { fileURLToPath } from 'node:url';

const 图 = fileURLToPath(new URL('./截图', import.meta.url));
let 没走完的 = 0;

export async function 在一间里(浏览器, t, 夹, 设置, 走) {
  const 从 = performance.now(), 间 = await 浏览器.newContext(设置), page = await 间.newPage();
  const 拍 = (名) => page.screenshot({ path: `${图}/${夹}/${名.replace(/[^\p{L}\p{N}]+/gu, '_').slice(0, 60)}.png`, timeout: 5000 }).catch(() => {});
  const check = async (对, 条, 附 = '') => {
    const 过 = t.check(对, 条, `${附} @${((performance.now() - 从) / 1000).toFixed(1)}s`.trim());
    if (!过) await 拍(条);
    return 过;
  };
  try {
    await 走({ page, check });
  } catch (e) {
    await 拍(`没走完 ${没走完的 += 1}`);
    throw e;
  } finally { await 间.close(); }
}

export const 走到头 = (page, 选 = 'body') => page.evaluate(async (选) => {
  const 一帧 = () => new Promise((好) => requestAnimationFrame(好));
  await 一帧(); await 一帧();
  for (const 动 of document.querySelector(选).getAnimations({ subtree: true })) if (Number.isFinite(动.effect.getComputedTiming().endTime)) 动.finish();
  await 一帧();
}, 选);
