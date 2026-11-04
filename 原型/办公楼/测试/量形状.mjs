// 在页面里量每种形状的宽、高、厚
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await browser.newPage();
await p.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/figures.html', { timeout: 90000 });
await p.waitForTimeout(1500);
console.log(await p.evaluate(() => window.__figs.figures.map((f) => {
  const b = f.shape.geometry.boundingBox;
  return `${f.shape.label}：宽 ${(b.max.x - b.min.x).toFixed(2)} 高 ${(b.max.y - b.min.y).toFixed(2)} 厚 ${(b.max.z - b.min.z).toFixed(2)}`;
}).join('\n')));
await browser.close();
