import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const errors = []; p.on('pageerror', (e) => errors.push(e.message));
await p.goto('http://127.0.0.1:8794/办公楼/office.html');
await p.waitForTimeout(5000);
await p.screenshot({ path: `${S}/截图/计划-手机.png`, timeout: 180000 });
await p.click('.plan-bar');
await p.waitForTimeout(1500);
await p.screenshot({ path: `${S}/截图/计划-手机展开.png`, timeout: 180000 });
console.log('errors', errors);
await b.close();
