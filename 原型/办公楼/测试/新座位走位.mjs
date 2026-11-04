// 新座位能不能走到：让小人从工位出发，依次走到站立圆桌的三张凳子和窗边吧台的四张凳子，检查都坐上去了
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');

const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html');
await page.waitForTimeout(3000);
await page.evaluate(() => { window.__office.crew.demo = false; });
const SPOTS = ['stool0', 'stool1', 'stool2', 'bar0', 'bar1', 'bar2', 'bar3'];
const results = [];
for (const spot of SPOTS) {
  // 找一个坐在工位上的人，让它走过去
  const who = await page.evaluate((spot) => {
    const c = window.__office.crew;
    const m = c.members.find((x) => x.place?.seat !== undefined && !x.legs.length && !x.leg);
    if (!m) return null;
    c.setStatus(m, 'idle'); // 空闲才待在休息位，不会马上走回工位
    m.idleSpot = spot;
    c.go(m, { spot });
    return m.name;
  }, spot);
  let ok = false, at = null;
  for (let t = 0; t < 40 && who; t++) {
    await page.waitForTimeout(500);
    at = await page.evaluate(([name, spot]) => {
      const m = window.__office.crew.byName(name);
      const p = m.f.root.position;
      return { arrived: m.place?.spot === spot && !m.leg && !m.legs.length, x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) };
    }, [who, spot]);
    if (at.arrived) { ok = true; break; }
  }
  results.push([`${who ?? '没人可派'} 走到 ${spot}`, ok, JSON.stringify(at)]);
  // 走回工位，给下一个座位腾人
  if (who) await page.evaluate((name) => { const c = window.__office.crew; c.setStatus(c.byName(name), 'working'); }, who);
}
results.push(['没有报错', errors.length === 0, errors.join(' | ')]);
for (const [n, ok, v] of results) console.log(`${ok ? '通过' : '失败'}  ${n}  ${v}`);
await browser.close();
process.exit(results.every((r) => r[1]) ? 0 : 1);
