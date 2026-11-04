import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
const B = 'http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/asks/';
const [w, tag] = process.argv[2] === 'phone' ? [390, '手机'] : [808, '宽'];
for (const n of (process.argv[3] ? [process.argv[3]] : ['ci', 'export', 'reply', 'port'])) {
  const p = await browser.newPage({ viewport: { width: w, height: 1500 } });
  await p.goto(B + n + '.html');
  // 模拟毛玻璃底色
  await p.addStyleTag({ content: 'html{background:linear-gradient(160deg,#efece6,#e6e9e4 50%,#ece7e1)}' });
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${S}/截图/全长-${tag}-${n}.png` });
  await p.close();
}
await browser.close();
