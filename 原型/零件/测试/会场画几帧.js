// 会场画得多勤的走查（真数据早会.mjs --画几帧，单独一份叫「走查画几帧」，工单 36）：放着不动时画得稀，不是当前窗口时更稀，看不见时不画；一有动静马上每一下都画。
import { 节拍 } from '../../办公楼/测试/节拍.mjs';

export async function walkFrames({ openPage, push, settled, step, check, eq, sample }) {
  const { ctx, page, f } = await openPage(undefined, 节拍);
  await push(f, sample());
  await settled(f);
  await f.evaluate(() => window.__接拍());
  // 推这么多拍，看它画了几下、画面里的时间一共走了几秒、一步最多迈多大
  const 走 = (几下, 每秒 = 60) => f.evaluate(async ([几下, 每秒]) => {
    const { renderer, onFrame } = window.__m.meeting.stage, 起 = renderer.info.render.frame, 步 = [], 记 = (dt) => 步.push(dt), 都记 = onFrame(记);
    await window.__走拍(几下, 每秒);
    都记.delete(记);
    return { 画了: renderer.info.render.frame - 起, 走了: +步.reduce((a, b) => a + b, 0).toFixed(2), 最大: +Math.max(0, ...步).toFixed(3) };
  }, [几下, 每秒]);
  const 说 = (x) => JSON.stringify(x);

  step('放着不动时画得稀');
  await 走(120);
  const 闲 = await 走(300); // 5 秒：等你的人这期间一定踮过脚，那一小下不该把整个会场叫回满帧
  check(闲.画了 >= 145 && 闲.画了 <= 152, '60 的屏幕：隔一下画一下，一秒 30 帧', 说(闲));
  check(Math.abs(闲.走了 - 5) < 0.1, '画得稀了，呼吸、眨眼不变慢', 说(闲));
  for (const [每秒, 该] of [[72, 36], [120, 40]]) {
    const 数 = await 走(每秒 * 2, 每秒);
    check(Math.abs(数.画了 - 该 * 2) <= 2, `${每秒} 的屏幕：一秒 ${该} 帧，隔得匀`, 说(数));
  }

  step('一有动静，马上每一下都画');
  const 框 = await (await f.frameElement()).boundingBox();
  const 他 = await f.evaluate(() => { const { meeting } = window.__m, 组 = meeting.seats.at(-1).g.id; return { 组, ...meeting.where(组) }; });
  await page.mouse.click(框.x + 他.x, 框.y + 他.y);
  await f.waitForFunction((组) => window.__m.meeting.speaker === 组, 他.组);
  const 走路 = await 走(30);
  check(走路.画了 >= 29, '点一个小人，他起身走上台：每一下都画', 说(走路));
  const 到了 = async () => { // 等人站定、镜头停住，再过一秒
    for (let i = 0; i < 40; i++) {
      if (await f.evaluate(() => window.__m.meeting.stage.figures.every((x) => !x.path && !(x.jump?.height > 0.15)))) return 走(60);
      await 走(30);
    }
    throw new Error('一直有人在走，没停下来');
  };
  await 到了();
  const 站定 = await 走(60);
  check(站定.画了 <= 31, '他在台上站定了：又画得稀', 说(站定));
  await page.mouse.move(框.x + 他.x + 40, 框.y + 他.y + 40);
  await page.mouse.move(框.x + 他.x + 60, 框.y + 他.y + 20);
  const 看鼠标 = await 走(20);
  check(看鼠标.画了 >= 19, '鼠标在会场上动：眼睛跟着转，每一下都画', 说(看鼠标));
  await 走(60);
  const 停手 = await 走(60);
  check(停手.画了 <= 31, '鼠标停在那儿不动：又画得稀', 说(停手));
  await f.evaluate((组) => window.__m.meeting.eager(组), 他.组);
  const 举手 = await 走(60);
  check(举手.画了 >= 58, '指着侧栏里一组，组长一下一下地蹦：每一下都画', 说(举手));
  await f.evaluate(() => window.__m.meeting.eager(null));
  await f.evaluate(() => window.__m.meeting.frame({ smooth: true, margin: 0.2 }));
  const 挪镜头 = await 走(20);
  check(挪镜头.画了 >= 19, '镜头在挪：每一下都画', 说(挪镜头));
  await f.evaluate(() => { window.__m.close(); window.__m.meeting.frame(); });
  await 到了();

  step('不是当前窗口时画得更稀（和楼层页一样 20 帧）');
  // 焦点在外层页面、在早会里的框里（像答题框）都算当前窗口：早会自己这一层会说没有焦点
  await page.evaluate(() => document.activeElement.blur());
  eq((await 走(60)).画了 > 25, true, '焦点在外层页面：算当前窗口');
  await f.evaluate(() => Object.assign(document.body.appendChild(document.createElement('iframe')), { id: 'probe' }).contentWindow.focus());
  eq((await 走(60)).画了 > 25, true, '焦点在早会里的框里（像答题框）：算当前窗口');
  await f.evaluate(() => { document.querySelector('#probe').remove(); window.focus(); }); // 答题框收走时自己把焦点还回来，见 答题面板.mjs
  await page.evaluate(() => { document.hasFocus = () => false; });
  await 走(6);
  const 旁边 = await 走(180);
  check(旁边.画了 >= 58 && 旁边.画了 <= 61, '不是当前窗口：还在动，一秒 20 帧', 说(旁边));
  check(Math.abs(旁边.走了 - 3) < 0.1, '画得更稀了，走路、转身、镜头也不变慢', 说(旁边));
  await f.evaluate((组) => window.__m.meeting.setSpeaker(组), 他.组);
  await page.evaluate(() => { delete document.hasFocus; });
  const 切回来 = await 走(30);
  check(切回来.画了 >= 27 && 切回来.最大 <= 0.051, '切回来时有人在走：马上每一下都画，第一下不猛跳', 说(切回来));
  await f.evaluate(() => window.__m.close());
  await 到了();

  step('头顶的牌子：算得省了，还是挂在原来那儿');
  // 和照整个小人身上每一个点老老实实算出来的比（以后给他戴顶帽子，这里会红）：每种身子、转到各个方向、歪着，头顶轮廓差多少像素
  const 差 = await f.evaluate(async () => {
    const [{ createCrown }, { SHAPE_KEYS }] = await Promise.all([import('./小人占位.js'), import('../../../办公楼/shapes.js')]);
    const { stage } = window.__m.meeting, 高 = document.querySelector('#people').clientHeight;
    const 头顶 = createCrown(stage.THREE, stage.camera), v = new stage.THREE.Vector3(), 差们 = {};
    for (const 形 of SHAPE_KEYS) {
      const 人 = stage.make({ look: [形, 'coral'], lead: true }), 块们 = [];
      人.hopper.traverse((o) => { if (o.isMesh && !o.material.transparent) 块们.push(o); });
      人.squash.rotation.set(0.075, 0, 0.08);
      差们[形] = 0;
      for (let 转 = 0; 转 < 6.28; 转 += 0.4) {
        人.root.rotation.y = 转;
        人.root.updateMatrixWorld(true);
        let 顶 = -1;
        for (const { geometry, matrixWorld } of 块们) {
          const 点 = geometry.attributes.position;
          for (let k = 0; k < 点.count; k++) 顶 = Math.max(顶, v.fromBufferAttribute(点, k).applyMatrix4(matrixWorld).project(stage.camera).y);
        }
        差们[形] = Math.max(差们[形], +((Math.abs(顶 - 头顶(人)) / 2) * 高).toFixed(3));
      }
      stage.remove(人);
    }
    return 差们;
  });
  check(Object.keys(差).length === 10 && Object.values(差).every((x) => x <= 0.01), '十种身子转一圈，头顶轮廓和逐点算的一样高', 说(差));
  // 攒到四分之一像素才挪一回：随便哪一刻看，牌子都没落下
  const 落下 = await f.evaluate(async () => {
    const { stage, seats } = window.__m.meeting, 场 = document.querySelector('#people').getBoundingClientRect(), v = new stage.THREE.Vector3();
    let 最多 = 0, 看了 = 0;
    window.__m.meeting.cheer(seats[0].g.id); // 有人蹦、有人只是呼吸
    for (let i = 0; i < 150; i++) {
      await window.__走拍(1);
      for (const { boss } of seats) {
        if (!boss.badge.visible) continue;
        const y = 场.top + ((1 - boss.badge.getWorldPosition(v).project(stage.camera).y) / 2) * 场.height;
        最多 = Math.max(最多, Math.abs(boss.badgeEl.getBoundingClientRect().bottom - y));
        看了++;
      }
    }
    return { 看了, 最多: +最多.toFixed(2) };
  });
  check(落下.看了 > 300 && 落下.最多 <= 0.3, '牌子一直跟着头顶，蹦的时候也没落下', 说(落下));
  await ctx.close();

  step('册子把会场整个盖住时');
  const 窄 = await openPage(undefined, 节拍);
  await 窄.page.setViewportSize({ width: 960, height: 640 });
  await push(窄.f, sample());
  await settled(窄.f);
  const 数 = () => 窄.f.evaluate(() => window.__m.meeting.stage.renderer.info.render.frame);
  await 窄.page.keyboard.press('2');
  await 窄.page.waitForFunction(() => getComputedStyle(document.getElementById('scene')).opacity === '0');
  const 盖上 = await 数();
  await 窄.page.waitForTimeout(1500);
  eq(await 数() - 盖上 <= 1, true, '册子盖满了，看不见会场：一帧都不画');
  await 窄.page.keyboard.press('1');
  await 窄.f.waitForFunction((x) => window.__m.meeting.stage.renderer.info.render.frame > x + 5, 盖上);
  check(true, '翻回来：接着画');
  await 窄.ctx.close();
}
