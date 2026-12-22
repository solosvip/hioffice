// 楼层页墙上那块牌子：写这一层真的项目名和楼层；没数据、没项目只留 hioffice；长名字缩小、再放不下用省略号。
// 自己开看板服务（--样例，读一份拷出来改着用的快照，不碰问答台）：node 原型/办公楼/测试/墙上的牌子.mjs
// 在 WebKit 里跑（Mac 应用用的内核）：加 ENGINE=webkit PW_DIR=<装着配得上的 playwright-core 的目录>
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const 这里 = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, '');
const ROOT = `${这里}/../../..`;
const require = createRequire(`${process.env.PW_DIR || `${这里}/pw`}/package.json`);
const { chromium, webkit } = require('playwright-core');

const OUT = `${这里}/截图/墙上的牌子`;
mkdirSync(OUT, { recursive: true });
const FILE = `${OUT}/快照.json`;
const BASE = JSON.parse(readFileSync(`${ROOT}/看板/测试/样例快照.json`, 'utf8'));
const write = (snap) => { writeFileSync(`${FILE}.新`, JSON.stringify(snap)); renameSync(`${FILE}.新`, FILE); };
write(BASE);

let bad = 0;
const check = (ok, what, extra = '') => { if (!ok) bad++; console.log(ok ? '通过' : '不对', what, extra); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const service = spawn('python3', ['-B', `${ROOT}/看板/服务.py`, '--样例', FILE, '--端口', process.env.PORT || '0'], { stdio: ['ignore', 'pipe', 'pipe'] });
service.stderr.on('data', (d) => process.stderr.write(d));
process.on('exit', () => service.kill()); // 中途抛错退出也收掉，不留看板服务进程
const port = await new Promise((done, fail) => {
  createInterface({ input: service.stdout }).once('line', (line) => done(JSON.parse(line).端口));
  service.once('exit', () => fail(new Error('看板服务没起来')));
});
/** 换一份数据，等服务真的换上了再回来。不等的话，机器一慢页面打开时读到的还是旧的，新项目不在里面，就落到默认那层了。 */
async function serve(snap) {
  write(snap);
  const now = async () => JSON.stringify((await (await fetch(`http://127.0.0.1:${port}/api/board`)).json())?.组);
  for (let i = 0; i < 100 && await now() !== JSON.stringify(snap.组); i++) await new Promise((r) => setTimeout(r, 100));
}

const browser = process.env.ENGINE === 'webkit' ? await webkit.launch() : await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
// 记下牌子每画一版写了哪几行：第一行总是 (70, 140) 的 hioffice，认这一笔认出是哪张画布
await page.addInitScript(() => {
  const signs = new WeakSet(), drawn = (window.__sign = []);
  const fill = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...rest) {
    if (text === 'hioffice' && x === 70 && y === 140 && this.canvas.width === 1024) { signs.add(this.canvas); drawn.push([]); }
    if (signs.has(this.canvas)) drawn.at(-1).push({ text, x, y, font: this.font, width: this.measureText(text).width });
    return fill.call(this, text, x, y, ...rest);
  };
});

const PAGE = ['原型', '办公楼', 'office.html'].map(encodeURIComponent).join('/');
const url = (hash) => `http://127.0.0.1:${port}/${PAGE}${hash ? `#${encodeURIComponent(hash)}` : ''}`;
const lines = () => page.evaluate(() => (window.__sign.at(-1) ?? []).map((l) => l.text));
const last = () => page.evaluate(() => window.__sign.at(-1) ?? []);
const history = () => page.evaluate(() => window.__sign.map((v) => v.map((l) => l.text)));
/** 等牌子换成 `want` 这几行；等不到就照实返回现在写的。 */
async function shows(want) {
  await page.waitForFunction((w) => JSON.stringify((window.__sign.at(-1) ?? []).map((l) => l.text)) === w, JSON.stringify(want), { timeout: 15000 })
    .catch(() => {});
  return lines();
}
const three = (name, 楼) => ['hioffice', name, `${楼}F · 工作楼层`];
async function expectSign(want, what) {
  const got = await shows(want);
  check(same(got, want), what, same(got, want) ? '' : JSON.stringify(got));
}

// —— 真数据这条路 ——
const [first, second] = BASE.组;
await page.goto(url());
await expectSign(three(first.名, first.楼), '写的是正在看这一层的项目名和楼层');
check(same((await history())[0], ['hioffice']), '数据到之前只有 hioffice 一行', JSON.stringify((await history())[0]));
await page.evaluate((id) => { location.hash = encodeURIComponent(id); }, second.名);
await expectSign(three(second.名, second.楼), '换层后牌子跟着换');
check(!(await history()).flat().some((t) => t === '示例项目' || t === '12F · 工作楼层'), '真数据下从头到尾没出现过示例的字');

/** 三行字各自最左边那一列像素在哪（牌子贴图上量）：字号、首字不一样，看上去也要齐。 */
const lefts = () => page.evaluate(() => {
  let face;
  window.__office.scene.traverse((o) => { const i = o.material?.map?.image; if (i?.width === 1024 && i.height === 512) face = o; });
  const g = face.material.map.image.getContext('2d');
  const white = g.getImageData(30, 30, 1, 1).data[0];
  return [[90, 160], [180, 345], [360, 430]].map(([top, bottom]) => {
    const d = g.getImageData(0, top, 300, bottom - top).data;
    for (let x = 30; x < 300; x++) for (let y = 0; y < bottom - top; y++) if (white - d[(y * 300 + x) * 4] > 40) return x;
    return -1;
  });
});
async function expectAligned(what) {
  const got = await lefts();
  check(Math.min(...got) > 0 && Math.max(...got) - Math.min(...got) <= 2, `${what}——三行左边对齐`, got.join(' / '));
}
await expectAligned('短名字');

// —— 长名字 ——
const ROOM = 1024 - 66 - 70;
for (const [名, 字重, 省略, what] of [
  ['年度总结与明年预算表', '600', false, '长一点的中文名：缩小，写全'],
  ['hioffice-desktop-companion-app 桌面端重做第二版与安装包', '650', true, '特别长的名字：末尾省略号'],
]) {
  await serve({ ...BASE, 组: [{ ...first, 名 }, ...BASE.组.slice(1)] });
  await page.goto(url(名));
  await page.reload();
  await page.waitForFunction(() => (window.__sign.at(-1) ?? []).length === 3, null, { timeout: 15000 }).catch(() => {});
  const line = (await last())[1] ?? { text: '', font: '', width: 0 };
  const size = Number(line.font.match(/([\d.]+)px/)?.[1]);
  const shortened = line.text.endsWith('…') && 名.startsWith(line.text.slice(0, -1));
  check(省略 ? shortened : line.text === 名, what, line.text);
  check(line.width <= ROOM && size >= 72 && size < 120, `${what}——不出牌子、不小于 72`, `宽 ${Math.round(line.width)} 字号 ${size}`);
  check(line.font.startsWith(`${字重} `), `${what}——字重 ${字重}`, line.font);
  await expectAligned(what);
}
await serve(BASE);
await page.goto(url(first.名));
await page.reload();
await shows(three(first.名, first.楼));
const normal = (await last())[1];
check(normal?.font.startsWith('600 120px') && normal.y === 300, '放得下的名字照原来的字号和位置', `${normal?.font} y=${normal?.y}`);

// —— 四个角：画布圆角外面是空的，不挑掉的话会画成四个小黑块 ——
const [corner, edge] = await page.evaluate(() => {
  const { scene, renderer, camera } = window.__office;
  renderer.setAnimationLoop(null);
  let face;
  scene.traverse((o) => { const i = o.material?.map?.image; if (i?.width === 1024 && i.height === 512) face = o; });
  face.geometry.computeBoundingBox();
  const box = face.geometry.boundingBox.clone().setFromObject(face); // 世界坐标里：x 朝外、y 上下、z 左右
  const { min, max } = box;
  const cam = camera.clone();
  cam.clearViewOffset();
  const at = box.getCenter(camera.position.clone());
  cam.position.set(at.x + 2.4, at.y, at.z);
  cam.lookAt(at);
  cam.updateProjectionMatrix();
  renderer.render(scene, cam);
  const gl = renderer.getContext();
  const read = (y, z) => {
    const p = camera.position.clone().set(max.x, y, z).project(cam);
    const px = new Uint8Array(4);
    gl.readPixels(Math.round((p.x + 1) / 2 * gl.drawingBufferWidth), Math.round((p.y + 1) / 2 * gl.drawingBufferHeight), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return [...px].slice(0, 3);
  };
  return [read(max.y - 0.003, max.z - 0.003), read(max.y - 0.006, (min.z + max.z) / 2)]; // 角上那一点在圆角外面
});
// 圆角外面露出来的是后面的格栅或牌子的白底，都行；只要不是那块黑
check(Math.max(...corner) > 40 && Math.max(...edge) > 100, '牌子四个角是圆的，没有黑块', `角 ${corner} 边 ${edge}`);

// —— 没有项目 ——
await serve({ ...BASE, 组: [] });
await page.goto(url());
await page.reload();
await page.waitForTimeout(3000);
check(same(await lines(), ['hioffice']), '没有项目时只留 hioffice', JSON.stringify(await lines()));

// —— 原型的示例数据那条路（网页直接打开，没有看板服务） ——
await page.route('http://proto.local/**', (route) => {
  const path = decodeURIComponent(new URL(route.request().url()).pathname);
  return route.fulfill({ path: `${ROOT}${path}` });
});
await page.goto(`http://proto.local/${PAGE}`);
await expectSign(three('hioffice', 12), '示例数据下写示例里这一层的名字和楼层');

// —— 楼层重建（换主题色时整层重搭）：字沿用，旧贴图还回去 ——
const drawnBefore = (await history()).length;
await page.evaluate(() => {
  let face;
  window.__office.scene.traverse((o) => { const i = o.material?.map?.image; if (i?.width === 1024 && i.height === 512) face = o; });
  window.__released = false;
  face.material.map.addEventListener('dispose', () => { window.__released = true; });
  document.querySelector('#segAccent button[aria-pressed="false"]').click();
});
check((await history()).length > drawnBefore && same(await lines(), three('hioffice', 12)), '楼层重建后牌子还是这一层的字', JSON.stringify(await lines()));
check(await page.evaluate(() => window.__released), '楼层重建时旧贴图还回去了');

check(errors.length === 0, '页面没有报错', errors.join(' | '));
await browser.close();
service.kill('SIGTERM');
console.log(bad ? `${bad} 条不对` : '全部通过');
process.exit(bad ? 1 : 0);
