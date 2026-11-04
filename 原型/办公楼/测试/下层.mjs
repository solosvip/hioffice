// 下面那层：不渲染、快进模拟，逐条核对。先开预览，再 node 原型/办公楼/测试/下层.mjs
//   下层是看板里紧挨着的下一层（12F 下面是 8F），人从看板那层来，不显示名字
//   看板里那层的人换状态、进来、离开 → 下层的小人跟着动（坐电梯上来、走回电梯离开）
//   下层先坐靠玻璃那排；被上层楼板挡着的人藏起状态牌、点不到；镜头压低看得见的人能点，点了冒出他的气泡
//   上下两层的电梯各管各的
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, '');
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html', { timeout: 90000 });
await page.waitForTimeout(3000);

const r = await page.evaluate(async () => {
  let seed = 11; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const { floorBelow, LOWER_Y } = await import('./office/lower-floor.js');
  const { FLOOR } = await import('./office/layout.js');
  const O = window.__office, board = O.board, low = O.lower.crew, up = O.crew;
  O.renderer.setAnimationLoop(null);
  up.demo = false;
  const out = [];
  const check = (ok, what, extra = '') => out.push(`${ok ? '通过' : '不对'} ${what} ${extra}`);
  const dt = 1 / 30;
  const step = (sec, every) => { for (let t = 0; t < sec; t += dt) { O.step(dt); every?.(); } };
  const until = (cond, max, every) => { let t = 0; while (!cond() && t < max) { step(dt, every); t += dt; } return t; };
  const all = () => [low.lead, ...low.members].filter(Boolean);
  const seated = (m) => m.place?.seat === m.seat && !m.leg && !m.legs.length;
  const F = board.floor(low.floorId);

  // —— 下层是哪一层、里面有谁 ——
  check(F?.label === '8F', '12F 下面是 8F', F?.label);
  check(floorBelow(board, 'xiaohuai-os') === null, '最底下一层下面没有楼层（画一间空办公室）');
  check(Math.abs(low.scene.position.y - LOWER_Y) < 1e-6 && Math.abs(LOWER_Y + FLOOR.h + FLOOR.slab) < 1e-6, '下层的地面在上层楼板下面一层高');
  const names = all().map((m) => m.name).sort().join(',');
  check(names === F.members.map((m) => m.name).sort().join(','), '下层的人就是看板里 8F 的人', names);
  check(low.lead?.name === F.members.find((m) => m.lead)?.name, '8F 的组长坐组长桌', low.lead?.name);
  check(all().every((m) => m.tag.element.hidden), '下层不显示名字');
  check(low.members.every((m) => [3, 4, 5].includes(m.seat)), '下层先坐靠玻璃那排', low.members.map((m) => m.seat).join(','));
  check(all().every((m) => m.status === F.members.find((d) => d.name === m.name).status), '下层的人状态和看板一样');

  // —— 看板换状态：下层的人跟着走 ——
  const who = low.members.find(seated);
  board.setStatus(F.id, who.name, 'idle');
  until(() => who.place?.spot && !who.leg, 40);
  check(who.status === 'idle' && !!who.place?.spot, '看板里那人闲下来：下层的他离开工位去休息', JSON.stringify(who.place));
  board.setStatus(F.id, who.name, 'working');
  until(() => seated(who), 40);
  check(seated(who), '看板里那人又干活了：回到工位');

  // —— 看板里有人进来、离开：坐电梯 ——
  const lowLift = low.lifts.up;
  let rode = false, upperOpened = false;
  const upLift = up.lifts.up;
  board.join(F.id, { name: 'histyle-next-新人', tool: 'codex', status: 'working', doing: '' });
  const t1 = until(() => { const m = low.byName('histyle-next-新人'); return m && seated(m); }, 60, () => {
    if (lowLift.riders.length) rode = true;
    if (upLift.open > 0) upperOpened = true;
  });
  check(!!low.byName('histyle-next-新人') && seated(low.byName('histyle-next-新人')) && rode, '看板里有人进来：坐下层的电梯上来、坐到工位', `${t1.toFixed(0)} 秒`);
  check(!upperOpened, '下层来人时上层的电梯不动');
  board.leave(F.id, 'histyle-next-新人');
  const t2 = until(() => !low.byName('histyle-next-新人'), 60);
  check(!low.byName('histyle-next-新人'), '看板里有人走了：下层的他坐电梯离开', `${t2.toFixed(0)} 秒`);

  // —— 被楼板挡着的藏牌子；镜头压低看得见的能点 ——
  O.goView('all', true);
  step(0.2);
  const hiddenOk = all().every((m) => (m.f.badgeEl.style.visibility === 'hidden') === !!m.occluded);
  check(hiddenOk && low.lead.occluded, '被上层楼板挡着的人：状态牌藏起来（组长桌在最里面，一直挡着）');
  const c = O.controls;
  c.minPolarAngle = c.maxPolarAngle = 1.2;
  c.update();
  step(0.2);
  const seen = low.members.find((m) => !m.occluded && seated(m));
  check(!!seen && seen.f.badgeEl.style.visibility === '', '镜头压低：靠玻璃那排的人露出来，状态牌也显示', seen?.name);
  // 算出他在画面上的位置，交给外面用真鼠标点
  let at = null;
  if (seen) {
    O.renderer.render(O.scene, O.camera);
    const v = seen.f.body.getWorldPosition(seen.f.root.position.clone()).project(O.camera);
    at = { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight, name: seen.name };
  }
  out.at = at;
  return { out, at: out.at };
});
const { out, at } = r;
if (at) {
  await page.mouse.click(at.x, at.y);
  const picked = await page.evaluate(() => { const b = document.getElementById('bubble'); return b.hidden ? '' : b.textContent.replace(/\s+/g, ' '); });
  out.push(`${picked.includes(at.name) ? '通过' : '不对'} 点下层看得见的人：冒出他的气泡 ${picked.slice(0, 40)}`);
} else out.push('不对 点下层看得见的人：没有看得见的人');
for (const line of out) console.log(line);
console.log('报错', errors);
const bad = out.filter((l) => l.startsWith('不对')).length + errors.length;
await browser.close();
process.exit(bad ? 1 : 0);
