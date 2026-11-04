// 不动的零件合并以后：换主题色重建楼层不漏内存、位置标记还能开关、大屏还能点
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');

const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html');
await page.waitForTimeout(3000);
const stats = () => page.evaluate(() => {
  const o = window.__office, floor = o.scene.children.find((c) => c.isGroup && c.children.length > 50);
  let meshes = 0, markers = null;
  floor.traverse((x) => { if (x.isMesh) meshes++; if (x.userData.keep && x.isGroup) markers = x.visible; });
  return { 楼层网格: meshes, 几何体总数: o.renderer.info.memory.geometries, 每帧画几次: o.renderer.info.render.calls, 标记显示: markers };
});
const first = await stats();
const click = (sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
for (const k of ['ocean', 'apricot', 'lavender', 'sage', 'ocean', 'sage']) { await click(`#segAccent button[data-v="${k}"]`); await page.waitForTimeout(400); }
const after = await stats();
await click('#btnMarkers'); await page.waitForTimeout(300);
const shown = await stats();
await click('#btnMarkers'); await page.waitForTimeout(300);
const results = [
  ['合并后楼层网格少于 300 个', first.楼层网格 < 300, first.楼层网格],
  ['换 6 次主题色后网格数不变', after.楼层网格 === first.楼层网格, `${first.楼层网格} → ${after.楼层网格}`],
  ['换 6 次主题色后几何体没越攒越多', after.几何体总数 <= first.几何体总数 + 5, `${first.几何体总数} → ${after.几何体总数}`],
  ['位置标记默认藏着', first.标记显示 === false, first.标记显示],
  ['点按钮后位置标记出来', shown.标记显示 === true, shown.标记显示],
  ['没有报错', errors.length === 0, errors.join(' | ')],
];
for (const [n, ok, v] of results) console.log(`${ok ? '通过' : '失败'}  ${n}  (${v})`);
await browser.close();
process.exit(results.every((r) => r[1]) ? 0 : 1);
