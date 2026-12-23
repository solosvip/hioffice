// 楼层页墙上那块牌子：写这一层真的项目名和楼层；没数据、没项目只留 hioffice；长名字缩小、再放不下用省略号。
// 自己开看板服务（--样例，读一份临时的快照，不碰问答台）：node 原型/办公楼/测试/墙上的牌子.mjs
// 在 WebKit 里跑（Mac 应用用的内核）：加 ENGINE=webkit PW_DIR=<装着配得上的 playwright-core 的目录>
import { 分段走 } from './分段.mjs';
import { 开浏览器 } from './开浏览器.mjs';
import { 样例快照, 起看板 } from './样例看板.mjs';
import { 起小服务 } from './小服务.mjs';

const browser = await 开浏览器();
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const three = (name, 楼) => ['hioffice', name, `${楼}F · 工作楼层`];
const 样例 = 样例快照(), [first, second] = 样例.组;

/** 开一页，带上量牌子的几样。走完叫 done()：报没报错算一条，顺手把这间关了，不然它的画面还占着处理器。 */
async function open(check, url) {
  const room = await browser.newContext({ viewport: { width: 1440, height: 900 } }), page = await room.newPage(), errors = [];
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
  await page.goto(url);
  const last = () => page.evaluate(() => window.__sign.at(-1) ?? []);
  const lines = async () => (await last()).map((l) => l.text);
  const history = () => page.evaluate(() => window.__sign.map((v) => v.map((l) => l.text)));
  /** 等牌子换成 `want` 这几行；等不到就照实说现在写的是什么。 */
  async function expectSign(want, what) {
    await page.waitForFunction((w) => JSON.stringify((window.__sign.at(-1) ?? []).map((l) => l.text)) === w, JSON.stringify(want), { timeout: 15000 })
      .catch(() => {});
    const got = await lines();
    check(same(got, want), what, same(got, want) ? '' : JSON.stringify(got));
  }
  /** 三行字各自最左边那一列像素在哪（牌子贴图上量）：字号、首字不一样，看上去也要齐。 */
  async function expectAligned(what) {
    const got = await page.evaluate(() => {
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
    check(Math.min(...got) > 0 && Math.max(...got) - Math.min(...got) <= 2, `${what}——三行左边对齐`, got.join(' / '));
  }
  const done = async () => { check(errors.length === 0, '页面没有报错', errors.join(' | ')); await room.close(); };
  return { page, last, lines, history, expectSign, expectAligned, done };
}

await 分段走({
  // 原型的示例数据那条路（网页直接打开，没有看板服务）
  示例和重建: async ({ check }) => {
    const 台 = await 起小服务(), { page, lines, history, expectSign, done } = await open(check, `${台.根}/办公楼/office.html`);
    await expectSign(three('hioffice', 12), '示例数据下写示例里这一层的名字和楼层');
    // 换主题色时整层重搭：字沿用，旧贴图还回去
    const drawnBefore = (await history()).length;
    await page.waitForFunction(() => window.__office);
    await page.evaluate(() => {
      let face;
      window.__office.scene.traverse((o) => { const i = o.material?.map?.image; if (i?.width === 1024 && i.height === 512) face = o; });
      window.__released = false;
      face.material.map.addEventListener('dispose', () => { window.__released = true; });
      document.querySelector('#segAccent button[aria-pressed="false"]').click();
    });
    check((await history()).length > drawnBefore && same(await lines(), three('hioffice', 12)), '楼层重建后牌子还是这一层的字', JSON.stringify(await lines()));
    check(await page.evaluate(() => window.__released), '楼层重建时旧贴图还回去了');
    await done();
  },

  长名字: async ({ check }) => {
    const ROOM = 1024 - 66 - 70;
    const 名们 = ['年度总结与明年预算表', 'hioffice-desktop-companion-app 桌面端重做第二版与安装包'];
    const 台 = await 起看板({ ...样例, 组: 样例.组.map((g, i) => ({ ...g, 名: 名们[i] ?? g.名 })) });
    const { page, last, expectAligned, done } = await open(check, 台.网址(名们[0]));
    for (const [名, 字重, 省略, what] of [
      [名们[0], '600', false, '长一点的中文名：缩小，写全'],
      [名们[1], '650', true, '特别长的名字：末尾省略号'],
    ]) {
      await page.evaluate((x) => { location.hash = encodeURIComponent(x); }, 名);
      await page.waitForFunction((两字) => { const 行 = window.__sign.at(-1); return window.__office && 行?.length === 3 && 行[1].text.startsWith(两字); },
        名.slice(0, 2), { timeout: 15000 }).catch(() => {});
      const line = (await last())[1] ?? { text: '', font: '', width: 0 };
      const size = Number(line.font.match(/([\d.]+)px/)?.[1]);
      const shortened = line.text.endsWith('…') && 名.startsWith(line.text.slice(0, -1));
      check(省略 ? shortened : line.text === 名, what, line.text);
      check(line.width <= ROOM && size >= 72 && size < 120, `${what}——不出牌子、不小于 72`, `宽 ${Math.round(line.width)} 字号 ${size}`);
      check(line.font.startsWith(`${字重} `), `${what}——字重 ${字重}`, line.font);
      await expectAligned(what);
    }
    await done();
  },

  真数据: async ({ check }) => {
    const 台 = await 起看板(样例), { page, last, history, expectSign, expectAligned, done } = await open(check, 台.网址(''));
    await expectSign(three(first.名, first.楼), '写的是正在看这一层的项目名和楼层');
    check(same((await history())[0], ['hioffice']), '数据到之前只有 hioffice 一行', JSON.stringify((await history())[0]));
    const normal = (await last())[1];
    check(normal?.font.startsWith('600 120px') && normal.y === 300, '放得下的名字照原来的字号和位置', `${normal?.font} y=${normal?.y}`);
    await page.evaluate((id) => { location.hash = encodeURIComponent(id); }, second.名);
    await expectSign(three(second.名, second.楼), '换层后牌子跟着换');
    check(!(await history()).flat().some((t) => t === '示例项目' || t === '12F · 工作楼层'), '真数据下从头到尾没出现过示例的字');
    await page.waitForFunction(() => window.__office);
    await expectAligned('短名字');
    await done();
  },

  没有项目: async ({ check }) => {
    const 台 = await 起看板({ ...样例, 组: [] }), { page, lines, done } = await open(check, 台.网址(''));
    await page.locator('#stateCard[data-kind="none"]').waitFor(); // 「现在没有项目在岗」：数据到了，牌子也已经照它写过
    check(same(await lines(), ['hioffice']), '没有项目时只留 hioffice', JSON.stringify(await lines()));
    await done();
  },
});
