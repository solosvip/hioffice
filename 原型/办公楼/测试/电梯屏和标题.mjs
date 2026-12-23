// 楼层页上两处原来写死示例的地方：电梯门上的楼层屏要跟着这一层走、一位两位数都居中、没数据不写数字；
// 脚本还没跑起来时，页面上不能有示例的字。
// 自己开看板服务（--样例，读一份临时的快照，不碰问答台）：node 原型/办公楼/测试/电梯屏和标题.mjs
// 在 WebKit 里跑（Mac 应用用的内核）：加 ENGINE=webkit PW_DIR=<装着配得上的 playwright-core 的目录>
import { 分段走 } from './分段.mjs';
import { 开浏览器 } from './开浏览器.mjs';
import { 样例快照, 起看板 } from './样例看板.mjs';
import { 起小服务 } from './小服务.mjs';

const browser = await 开浏览器(), 大小 = { viewport: { width: 1440, height: 900 } };
const 样例 = 样例快照(), [first, second] = 样例.组;

/** 开一页，带上量楼层屏的几样。走完叫 done()：报没报错算一条，顺手把这间关了，不然它的画面还占着处理器。 */
async function open(check, url) {
  const room = await browser.newContext(大小), page = await room.newPage(), errors = [];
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
  await page.goto(url);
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
  const done = async () => { check(errors.length === 0, '页面没有报错', errors.join(' | ')); await room.close(); };
  return { page, shows, done };
}

await 分段走({
  // 原型的示例数据那条路（网页直接打开，没有看板服务）
  示例: async ({ check }) => {
    const 台 = await 起小服务(), { page, shows, done } = await open(check, `${台.根}/办公楼/office.html`);
    await shows('12', '示例页照旧写 12');
    const title = await page.evaluate(() => [document.getElementById('floorTitle').textContent, document.querySelector('.hud-top .eyebrow').textContent]);
    check(title[0] === 'hioffice · 12F' && title[1].includes('示例数据'), '示例页的标题照旧', JSON.stringify(title));
    await done();
  },

  真数据: async ({ check }) => {
    const 台 = await 起看板(样例), 没脚本 = await browser.newContext(大小), bare = await 没脚本.newPage();
    await bare.route('**/*.js', (route) => route.abort()); // 脚本还没跑起来的那一下
    await bare.goto(台.网址(''));
    const seen = await bare.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
    check(!/12F|示例/.test(seen), '脚本没跑起来时，页面上没有示例的字', seen);
    await 没脚本.close();

    const { page, shows, done } = await open(check, 台.网址(''));
    await shows(String(first.楼), '写的是正在看这一层的楼层号（一位数）');
    await page.evaluate((id) => { location.hash = encodeURIComponent(id); }, second.名);
    await shows(String(second.楼), '换层后跟着换');
    const 写过 = await page.evaluate(() => window.__lift);
    check(!写过.includes('12'), '真数据下从头到尾没写过 12', JSON.stringify(写过));
    await done();
  },

  两位数: async ({ check }) => {
    const 台 = await 起看板({ ...样例, 组: [{ ...first, 楼: 23 }, ...样例.组.slice(1)] }), { shows, done } = await open(check, 台.网址(first.名));
    await shows('23', '两位数');
    await done();
  },

  没有项目: async ({ check }) => {
    const 台 = await 起看板({ ...样例, 组: [] }), { page, shows, done } = await open(check, 台.网址(''));
    await page.locator('#stateCard[data-kind="none"]').waitFor(); // 「现在没有项目在岗」：数据到了，楼层屏也已经照它写过
    await shows('', '没有项目时不写数字');
    await done();
  },
});
