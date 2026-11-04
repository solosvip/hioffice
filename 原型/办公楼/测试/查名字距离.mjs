// 走一圈时反复量：名字中心到小人脚底（屏幕上）的距离，看是否稳定
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const PAGE = 'http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/figures.html';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = []; p.on('pageerror', (e) => errors.push(String(e)));
await p.goto(PAGE, { timeout: 90000 }); await p.waitForTimeout(2000);
await p.click('#btnWalk');
const samples = [];
for (let k = 0; k < 40; k++) {
  await p.waitForTimeout(150);
  samples.push(await p.evaluate(() => window.__figs.figures.map((f) => {
    const r = f.labelObj.element.querySelector('.in').getBoundingClientRect();
    const v = f.root.position.clone(); v.project(window.__figs.camera);
    const fx = (v.x + 1) / 2 * innerWidth, fy = (1 - v.y) / 2 * innerHeight;
    return [r.left + r.width / 2 - fx, r.top - fy];
  })));
}
await p.screenshot({ path: `${S}/截图/08-走路名字.png` });
for (let i = 0; i < 6; i++) {
  const dx = samples.map((s) => s[i][0]), dy = samples.map((s) => s[i][1]);
  const span = (a) => (Math.max(...a) - Math.min(...a)).toFixed(1);
  console.log(`小人${i + 1}：名字横向偏移范围 ${span(dx)}px，纵向 ${span(dy)}px`);
}
console.log(errors.length ? errors.join('\n') : '没有网页报错');
await browser.close();
