// 墙上写项目名的牌子、电梯门上的楼层屏都是圆角的：画布圆角外面是空的，不挑掉的话会画成四个小黑块，看着是个方块。
// 只有这一份走查要真的画出 3D 来读像素，所以单独放：GitHub 的机器没有显卡，画一帧要好几秒，平时的每一帧都先不画，查的时候才各画一帧。
// node 原型/办公楼/测试/圆角.mjs（要先装浏览器控制工具，见 README；在 GitHub 上叫「走查圆角」）
import { 开浏览器 } from './开浏览器.mjs';
import { 起小服务 } from './小服务.mjs';

let 坏 = 0;
const check = (ok, what, extra = '') => { if (!ok) 坏++; console.log(ok ? '通过' : '不对', what, extra); };
const 台 = await 起小服务(), b = await 开浏览器({ 真画: true });
try {
  const page = await b.newPage({ viewport: { width: 1440, height: 900 } }), 错 = [];
  page.on('pageerror', (e) => 错.push(e.message));
  await page.addInitScript(() => { // 环境光是搭场景时画出来的，得让它画；搭好了（页面把 __office 交出来）就停笔
    let 停笔 = false, 场;
    for (const 名 of ['clear', 'drawArrays', 'drawElements', 'drawRangeElements', 'drawArraysInstanced', 'drawElementsInstanced', 'blitFramebuffer']) {
      const 原来 = WebGL2RenderingContext.prototype[名];
      WebGL2RenderingContext.prototype[名] = function (...话) { if (!停笔) 原来.apply(this, 话); };
    }
    window.__停笔 = (停) => { 停笔 = 停; };
    Object.defineProperty(window, '__office', { get: () => 场, set: (v) => { 场 = v; 停笔 = true; } });
  });
  await page.goto(`${台.根}/办公楼/office.html`);
  await page.waitForFunction(() => {
    const 有 = new Set();
    window.__office?.scene.traverse((o) => 有.add(o.material?.map?.image?.width));
    return 有.has(1024) && 有.has(256);
  }, null, { timeout: 60000 });

  // 正对着那块牌子画一帧，读几个点的颜色。点写成 [离上沿几米, 离边几米]，离边不写就是正中
  const 读 = (宽, 高, 退几米, 点们) => page.evaluate(([宽, 高, 退几米, 点们]) => {
    const { scene, renderer, camera } = window.__office;
    renderer.setAnimationLoop(null);
    let face;
    scene.traverse((o) => { const i = o.material?.map?.image; if (i?.width === 宽 && i.height === 高) face = o; });
    face.geometry.computeBoundingBox();
    const box = face.geometry.boundingBox.clone().setFromObject(face); // 世界坐标里：x 朝外、y 上下、z 左右
    const at = box.getCenter(camera.position.clone()), cam = camera.clone();
    cam.clearViewOffset();
    cam.position.set(at.x + 退几米, at.y, at.z);
    cam.lookAt(at);
    cam.updateProjectionMatrix();
    window.__停笔(false);
    renderer.render(scene, cam);
    window.__停笔(true);
    const gl = renderer.getContext();
    return 点们.map(([离上, 离边]) => {
      const p = camera.position.clone().set(box.max.x, box.max.y - 离上, 离边 == null ? at.z : box.max.z - 离边).project(cam), px = new Uint8Array(4);
      gl.readPixels(Math.round((p.x + 1) / 2 * gl.drawingBufferWidth), Math.round((p.y + 1) / 2 * gl.drawingBufferHeight), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return [...px].slice(0, 3);
    });
  }, [宽, 高, 退几米, 点们]);

  // 圆角外面露出来的是后面的格栅或牌子的白底，都行；只要不是那块黑
  const [牌角, 牌边] = await 读(1024, 512, 2.4, [[0.003, 0.003], [0.006]]);
  check(Math.max(...牌角) > 40 && Math.max(...牌边) > 100, '牌子四个角是圆的，没有黑块', `角 ${牌角} 边 ${牌边}`);
  const [屏角, 屏里] = await 读(256, 96, 1.2, [[0.003, 0.003], [0.02, 0.06]]);
  check(Math.max(...屏角) > 60 && Math.max(...屏里) < 60, '楼层屏四个角是圆的：角上露出墙面，里面是深色屏', `角 ${屏角} 里面 ${屏里}`);
  check(!错.length, '页面没有报错', 错.join(' | '));
} finally { await b.close(); 台.关(); }
console.log(坏 ? `${坏} 条不对` : '全部通过');
process.exit(坏 ? 1 : 0);
