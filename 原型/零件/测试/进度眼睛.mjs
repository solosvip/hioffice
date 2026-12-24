// 进度（围坐看进度）里小人的眼睛跟鼠标：跟着走、慢慢转不乱跳、鼠标移出 3D 区就不跟了。
// 先开预览（README），在仓库根目录运行：node 原型/零件/测试/进度眼睛.mjs
import { createRequire } from 'node:module';
const T = decodeURIComponent(new URL('../../办公楼/测试/', import.meta.url).pathname).replace(/\/$/, '');
const { chromium } = createRequire(`${T}/pw/package.json`)('playwright-core');
const PAGE = 'http://127.0.0.1:8794/%E9%9B%B6%E4%BB%B6/%E8%BF%9B%E5%BA%A6/M/index.html?embed&bare';
// 用本机的 Chrome 和显卡画：软件模拟显卡太慢，小人入场的动画几秒内走不完
const browser = await chromium.launch({ channel: 'chrome' });
const p = await browser.newPage({ viewport: { width: 1500, height: 860 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(PAGE, { timeout: 90000 });
await p.waitForFunction(() => window.__m, null, { timeout: 60000 });
await p.evaluate(() => { let id = setTimeout(() => {}, 0); while (id--) { clearTimeout(id); clearInterval(id); } });
await p.waitForTimeout(3000);
// 等所有小人走到位（地上的位置连着半秒没变；原地蹦不算），再开始量。
// 判断要写成同步的：waitForFunction 不等 async 函数，会把它返回的 Promise 直接当成「已满足」
await p.evaluate(() => { window.__still = null; });
await p.waitForFunction(() => { const m = window.__m.meeting, a = m.seats.flatMap((s) => [s.boss, ...s.members]).map((f) => `${f.root.position.x.toFixed(3)},${f.root.position.z.toFixed(3)}`).join(), w = window.__still, now = performance.now(); if (!w || w.a !== a) { window.__still = { a, t: now }; return false; } return now - w.t > 500; }, null, { timeout: 60000, polling: 100 });
const res = [];
const check = (ok, what, extra = '') => res.push([!!ok, what, extra]);
// 12F 组长头顶在屏幕上的位置；它现在眼睛往左右看多少（-1 最左，1 最右）
const head = () => p.evaluate(async () => { const THREE = await import('three'); const m = window.__m.meeting, f = m.seats.find((s) => s.g.floor === '12F').boss;
  const v = new THREE.Vector3(0, f.shape.center.y + 0.12, 0); f.root.localToWorld(v);
  const q = v.project(m.stage.camera), r = m.stage.renderer.domElement.parentElement.getBoundingClientRect(); // 量会场，不量画布：窗口刚变大小时画布晚半秒才跟上
  return { x: r.left + (q.x + 1) / 2 * r.width, y: r.top + (1 - q.y) / 2 * r.height }; });
const lookAt = async (x, y) => { await p.mouse.move(x, y, { steps: 2 }); await p.waitForTimeout(450); return p.evaluate(() => window.__m.meeting.seats.find((s) => s.g.floor === '12F').boss.lookTarget.x); };
const h = await head();
const far = { l: await lookAt(h.x - 50, h.y), r: await lookAt(h.x + 50, h.y) };
check(far.r - far.l > 0.3, '鼠标从组长左边 50px 移到右边 50px，眼睛跟着往右转', `${far.l.toFixed(2)} → ${far.r.toFixed(2)}`);
const near = { l: await lookAt(h.x - 10, h.y), r: await lookAt(h.x + 10, h.y) };
check(Math.abs(near.r - near.l) < 1, '鼠标在头边上左右晃 10px，眼睛只挪一点、不从一边跳到另一边（改之前差 2）', `${near.l.toFixed(2)} → ${near.r.toFixed(2)}`);
// 鼠标移到侧栏：等你的组长转回来看镜头
const side = await p.evaluate(() => { const r = document.querySelector('.side, #side, aside').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 200 }; });
await p.mouse.move(side.x, side.y, { steps: 8 }); await p.waitForTimeout(1500);
// 看镜头该往哪边转：坐在马蹄形开口两边的人身子朝着台子，看镜头要把眼睛往一边转（11-07：12F 也在等你后发现，原来按「眼睛居中」查不对）
const waiting = await p.evaluate(() => { const m = window.__m.meeting, cam = m.stage.camera;
  return m.seats.filter((s) => s.boss.status === 'waiting').map((s) => { const f = s.boss, v = cam.position.clone(); f.root.updateMatrixWorld(); f.root.worldToLocal(v); v.y -= f.shape.center.y + 0.12;
    const want = Math.max(-1, Math.min(1, Math.atan2(v.x, Math.max(v.z, 0.05)) / 0.75)); return [s.g.floor, f.lookTarget.x, want]; }); });
check(waiting.length && waiting.every(([, x, want]) => Math.abs(x - want) < 0.12), '鼠标移到侧栏，等你的组长都转过来看镜头（不再盯着侧栏方向）', waiting.map(([f, x, w]) => `${f} ${x.toFixed(2)}/${w.toFixed(2)}`).join('，'));
check(!errs.length, '页面没有报错', errs.join('；'));
await browser.close();
for (const [ok, what, extra] of res) console.log(`${ok ? '✓' : '✗'} ${what}${extra ? `  · ${extra}` : ''}`);
const failed = res.filter(([ok]) => !ok).length;
console.log(failed ? `━━ ${failed} 条没通过` : `━━ 全部 ${res.length} 条通过`);
process.exit(failed ? 1 : 0);
