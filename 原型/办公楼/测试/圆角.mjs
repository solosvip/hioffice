// 墙上写项目名的牌子、电梯门上的楼层屏都是圆角的：画布圆角外面是空的，不挑掉的话会画成四个小黑块，看着是个方块。
// 只有这一份走查要真的画出 3D 来读像素，所以单独放。GitHub 的机器没有显卡，画一整屏要十几秒，所以能不画的都不画：
//   页面自己的画面循环一上来就停掉；只画那几个点后面挨着的几样东西；一次只描点周围一小块。
// node 原型/办公楼/测试/圆角.mjs（要先装浏览器控制工具，见 README；在 GitHub 上叫「走查圆角」）
import { 分段走 } from './分段.mjs';
import { 开浏览器 } from './开浏览器.mjs';
import { 起小服务 } from './小服务.mjs';

const 台 = await 起小服务(), b = await 开浏览器({ 真画: true });

// 在网页里跑：正对着那块牌子站好，读几个点的颜色。点写成 [离上沿几米, 离边几米]，离边不写就是正中
async function 读([宽, 高, 退几米, 点们]) {
  const { Raycaster, Vector2 } = await import('three');
  const { scene, renderer, camera } = window.__office, gl = renderer.getContext(), 只画 = 7; // 只画挂在第 7 层上的
  scene.updateMatrixWorld(true); // 一帧都没画过，各样东西站在哪还没算
  let face;
  scene.traverse((o) => { const i = o.material?.map?.image; if (i?.width === 宽 && i.height === 高) face = o; if (o.isLight) o.layers.enable(只画); });
  face.geometry.computeBoundingBox();
  const box = face.geometry.boundingBox.clone().setFromObject(face); // 世界坐标里：x 朝外、y 上下、z 左右
  const at = box.getCenter(camera.position.clone()), cam = camera.clone(), 射 = new Raycaster();
  cam.clearViewOffset();
  cam.position.set(at.x + 退几米, at.y, at.z);
  cam.lookAt(at);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  const 屏上 = 点们.map(([离上, 离边]) => cam.position.clone().set(box.max.x, box.max.y - 离上, 离边 == null ? at.z : box.max.z - 离边).project(cam));
  for (const p of 屏上) { 射.setFromCamera(new Vector2(p.x, p.y), cam); for (const { object } of 射.intersectObject(scene)) object.layers.enable(只画); }
  cam.layers.set(只画);
  renderer.shadowMap.enabled = false;
  renderer.setScissorTest(true);
  return 屏上.map((p) => {
    const x = Math.round((p.x + 1) / 2 * gl.drawingBufferWidth), y = Math.round((p.y + 1) / 2 * gl.drawingBufferHeight), px = new Uint8Array(4);
    renderer.setScissor(x - 4, y - 4, 9, 9);
    renderer.render(scene, cam);
    gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return [...px].slice(0, 3);
  });
}

await 分段走({
  圆角: async (t) => {
    const 起 = performance.now(), 报 = (话) => t.说(`   ${((performance.now() - 起) / 1000).toFixed(1)} 秒 ${话}`);
    const page = await b.newPage({ viewport: { width: 1440, height: 900 } }), 错 = [];
    page.on('pageerror', (e) => 错.push(e.message));
    await page.addInitScript(() => { // 场景搭好、交出来的那一刻就停掉画面循环，一帧都没来得及画
      let 场;
      Object.defineProperty(window, '__office', { get: () => 场, set: (v) => { 场 = v; v.renderer.setAnimationLoop(null); window.__搭好 = performance.now(); } });
    });
    await page.goto(`${台.根}/办公楼/office.html`);
    await page.waitForFunction(() => window.__office, null, { timeout: 60000 });
    报(`场景搭好了，网页里算 ${Math.round(await page.evaluate(() => window.__搭好))} 毫秒`);
    await page.locator('#segLight [data-v="fixed"]').evaluate((x) => x.click()); // 天色平时跟着北京时间走，读出来的颜色白天夜里不一样：固定成白天

    // 圆角外面露出来的是后面的格栅或牌子的白底，都行；只要不是那块黑
    const [牌角, 牌边] = await page.evaluate(读, [1024, 512, 2.4, [[0.003, 0.003], [0.006]]]);
    报('牌子读完');
    t.check(Math.max(...牌角) > 40 && Math.max(...牌边) > 100, '牌子四个角是圆的，没有黑块', `角 ${牌角} 边 ${牌边}`);
    const [屏角, 屏里] = await page.evaluate(读, [256, 96, 1.2, [[0.003, 0.003], [0.02, 0.06]]]);
    报('楼层屏读完');
    t.check(Math.max(...屏角) > 60 && Math.max(...屏里) < 60, '楼层屏四个角是圆的：角上露出墙面，里面是深色屏', `角 ${屏角} 里面 ${屏里}`);
    t.check(!错.length, '页面没有报错', 错.join(' | '));

    // 【试】不挑掉空的会怎样：该是黑的，判断要拦得住
    for (const [名, 宽, 高, 退] of [['牌子', 1024, 512, 2.4], ['楼层屏', 256, 96, 1.2]]) {
      await page.evaluate(([宽, 高]) => window.__office.scene.traverse((o) => {
        const i = o.material?.map?.image; if (i?.width === 宽 && i.height === 高) { o.material.alphaTest = 0; o.material.needsUpdate = true; }
      }), [宽, 高]);
      const [角] = await page.evaluate(读, [宽, 高, 退, [[0.003, 0.003]]]);
      报(`试：不挑掉时，${名} 角 ${角}`);
    }
  },
});
