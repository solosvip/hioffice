// 楼层页上两处原来写死示例的地方：电梯门上的楼层屏要跟着这一层走、一位两位数都居中、没数据不写数字；
// 脚本还没跑起来时，页面上不能有示例的字。
// 自己开看板服务（--样例，读一份拷出来改着用的快照，不碰问答台）：node 原型/办公楼/测试/电梯屏和标题.mjs
// 在 WebKit 里跑（Mac 应用用的内核）：加 ENGINE=webkit PW_DIR=<装着配得上的 playwright-core 的目录>
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const 这里 = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, '');
const ROOT = `${这里}/../../..`;
const require = createRequire(`${process.env.PW_DIR || `${这里}/pw`}/package.json`);
const { chromium, webkit } = require('playwright-core');

const OUT = `${这里}/截图/电梯屏和标题`;
mkdirSync(OUT, { recursive: true });
const FILE = `${OUT}/快照.json`;
const BASE = JSON.parse(readFileSync(`${ROOT}/看板/测试/样例快照.json`, 'utf8'));
const write = (snap) => { writeFileSync(`${FILE}.新`, JSON.stringify(snap)); renameSync(`${FILE}.新`, FILE); };
write(BASE);

let bad = 0;
const check = (ok, what, extra = '') => { if (!ok) bad++; console.log(ok ? '通过' : '不对', what, extra); };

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
// 楼层屏是唯一一张 256×96 的画布：记下它现在写着什么、这一页里写过什么
await page.addInitScript(() => {
  const written = (window.__lift = []);
  const { fillText, clearRect } = CanvasRenderingContext2D.prototype;
  const isScreen = (g) => g.canvas.width === 256 && g.canvas.height === 96;
  CanvasRenderingContext2D.prototype.clearRect = function (...args) { if (isScreen(this)) this.canvas.__text = ''; return clearRect.apply(this, args); };
  CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
    if (isScreen(this)) { this.canvas.__text = String(text); written.push(String(text)); }
    return fillText.call(this, text, ...rest);
  };
});

const PAGE = ['原型', '办公楼', 'office.html'].map(encodeURIComponent).join('/');
const url = (hash) => `http://127.0.0.1:${port}/${PAGE}${hash ? `#${encodeURIComponent(hash)}` : ''}`;
/** 两部电梯门上各一块屏：写着什么，和画出来的东西横向占了哪几段（箭头一段、每个数字一段）。 */
const screens = () => page.evaluate(() => {
  const out = [];
  window.__office?.scene.traverse((o) => {
    const c = o.material?.map?.image;
    if (c?.width !== 256 || c.height !== 96) return;
    const d = c.getContext('2d').getImageData(0, 0, 256, 96).data;
    const runs = []; // 每段 [左, 右, 上, 下]
    for (let x = 0; x < 256; x++) {
      const ys = []; // 底色很暗，亮一些的就是字和箭头
      for (let y = 0; y < 96; y++) { const i = (y * 256 + x) * 4; if (d[i + 3] > 200 && (d[i] > 70 || d[i + 1] > 70)) ys.push(y); }
      if (!ys.length) continue;
      const last = runs.at(-1);
      if (last && x - last[1] === 1) runs[runs.length - 1] = [last[0], x, Math.min(last[2], ys[0]), Math.max(last[3], ys.at(-1))];
      else runs.push([x, x, ys[0], ys.at(-1)]);
    }
    out.push({ text: c.__text ?? '', runs });
  });
  return out;
});
/** 两块屏都写成 `want`（空串是只有箭头），而且画出来的整组居中。 */
async function shows(want, what) {
  await page.waitForFunction((w) => {
    let n = 0, right = 0;
    window.__office?.scene.traverse((o) => {
      const c = o.material?.map?.image;
      if (c?.width === 256 && c.height === 96) { n++; if ((c.__text ?? '') === w) right++; }
    });
    return n === 2 && right === 2;
  }, want, { timeout: 8000 }).catch(() => {});
  const got = await screens();
  check(got.length === 2 && got.every((s) => s.text === want), what, JSON.stringify(got.map((s) => s.text)));
  const mids = got.map((s) => (s.runs.length ? (s.runs[0][0] + s.runs.at(-1)[1] + 1) / 2 : NaN));
  const detail = `中线 ${mids.join(' / ')}（应是 128） 各段 ${JSON.stringify(got[0]?.runs)}`;
  check(mids.every((m) => Math.abs(m - 128) <= 1), `${what}——横着居中`, detail);
  const heights = got.flatMap((s) => s.runs.map((r) => (r[2] + r[3] + 1) / 2)); // 箭头和每个数字都在屏的正中
  check(heights.every((m) => Math.abs(m - 48) <= 1), `${what}——上下居中`, `各段中线 ${heights.slice(0, got[0]?.runs.length).join(' / ')}（应是 48）`);
  if (!want) check(got.every((s) => s.runs.length === 1), `${what}——只剩箭头`, JSON.stringify(got[0]?.runs));
}

// —— 真数据这条路 ——
const [first, second] = BASE.组;
await page.goto(url());
await shows(String(first.楼), '写的是正在看这一层的楼层号（一位数）');
await page.evaluate((id) => { location.hash = encodeURIComponent(id); }, second.名);
await shows(String(second.楼), '换层后跟着换');
check(!(await page.evaluate(() => window.__lift)).includes('12'), '真数据下从头到尾没写过 12', JSON.stringify(await page.evaluate(() => window.__lift)));
await serve({ ...BASE, 组: [{ ...first, 楼: 23 }, ...BASE.组.slice(1)] });
await page.goto(url(first.名));
await page.reload();
await shows('23', '两位数');
await serve({ ...BASE, 组: [] });
await page.goto(url());
await page.reload();
await page.waitForTimeout(2500);
await shows('', '没有项目时不写数字');

// —— 屏是圆角的：画布圆角外面是空的，不挑掉的话会画成黑角，看着是个方块 ——
const [corner, inside] = await page.evaluate(() => {
  const { scene, renderer, camera } = window.__office;
  renderer.setAnimationLoop(null);
  let face;
  scene.traverse((o) => { const i = o.material?.map?.image; if (i?.width === 256 && i.height === 96) face = o; });
  face.geometry.computeBoundingBox();
  const box = face.geometry.boundingBox.clone().setFromObject(face); // 世界坐标里：x 朝外、y 上下、z 左右
  const cam = camera.clone();
  cam.clearViewOffset();
  const at = box.getCenter(camera.position.clone());
  cam.position.set(at.x + 1.2, at.y, at.z);
  cam.lookAt(at);
  cam.updateProjectionMatrix();
  renderer.render(scene, cam);
  const gl = renderer.getContext();
  const read = (y, z) => {
    const p = camera.position.clone().set(box.max.x, y, z).project(cam);
    const px = new Uint8Array(4);
    gl.readPixels(Math.round((p.x + 1) / 2 * gl.drawingBufferWidth), Math.round((p.y + 1) / 2 * gl.drawingBufferHeight), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return [...px].slice(0, 3);
  };
  return [read(box.max.y - 0.003, box.max.z - 0.003), read(box.max.y - 0.02, box.max.z - 0.06)];
});
check(Math.max(...corner) > 60 && Math.max(...inside) < 60, '楼层屏四个角是圆的：角上露出墙面，里面是深色屏', `角 ${corner} 里面 ${inside}`);

// —— 脚本还没跑起来的那一下 ——
const bare = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await bare.route('**/*.js', (route) => route.abort());
await serve(BASE);
await bare.goto(url());
const seen = await bare.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
check(!/12F|示例/.test(seen), '脚本没跑起来时，页面上没有示例的字', seen);
await bare.close();

// —— 原型的示例数据那条路（网页直接打开，没有看板服务） ——
await page.route('http://proto.local/**', (route) => {
  const path = decodeURIComponent(new URL(route.request().url()).pathname);
  return route.fulfill({ path: `${ROOT}${path}` });
});
await page.goto(`http://proto.local/${PAGE}`);
await shows('12', '示例页照旧写 12');
const title = await page.evaluate(() => [document.getElementById('floorTitle').textContent, document.querySelector('.hud-top .eyebrow').textContent]);
check(title[0] === 'hioffice · 12F' && title[1].includes('示例数据'), '示例页的标题照旧', JSON.stringify(title));

check(errors.length === 0, '页面没有报错', errors.join(' | '));
await browser.close();
service.kill('SIGTERM');
console.log(bad ? `${bad} 条不对` : '全部通过');
process.exit(bad ? 1 : 0);
