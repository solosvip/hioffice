// 自动把原型的主要操作点一遍，截图并检查有没有报错
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');

const PAGE = 'http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html';
const out = (n) => `${S}/截图/${n}.png`;
const results = [];
const check = (name, ok, extra = '') => results.push(`${ok ? '通过' : '失败'}  ${name}${extra ? '  ' + extra : ''}`);

const browser = await chromium.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

const wait = (ms) => page.waitForTimeout(ms);
const pt = (kind, id) => page.evaluate(([k, i]) => window.__office.point(k, i), [kind, id]);
const clickAt = async (p) => { await page.mouse.move(p[0], p[1]); await page.mouse.down(); await page.mouse.up(); };
const visible = (sel) => page.locator(sel).isVisible();

await page.goto(PAGE);
await wait(2500);
await page.screenshot({ path: out('01-办公室') });
check('打开就是我的办公室', (await page.textContent('#where')) === '我的办公室');
check('排队提示显示 2 个', (await page.textContent('#queueHint')).includes('2'));

await clickAt(await pt('agent', 'h10'));
await wait(600);
check('点排队的主管弹出审批单', await visible('#layer'));
check('审批单是计划审批', (await page.textContent('.chip.kind')) === '计划审批');
await wait(400);
await page.screenshot({ path: out('02-审批单-部署') });
await page.click('[data-act="ok"]');
await wait(2600);
await page.screenshot({ path: out('03-主管回楼层') });
check('批准后队伍剩 1 个', (await page.evaluate(() => window.__office.state.approvals.length)) === 1);
check('主管状态变成在干活', (await page.evaluate(() => window.__office.state.agents.find((a) => a.id === 'h10').status)) === 'working');

await page.click('#btnDemo');
await wait(5500);
await page.screenshot({ path: out('04-新来一个排队') });
check('模拟来审批后队伍变 2 个', (await page.evaluate(() => window.__office.state.approvals.length)) === 2);
const hx = await pt('agent', 'hx');
await clickAt(hx);
await wait(800);
await page.screenshot({ path: out('05-选择题') });
check('选择题有两个选项按钮', (await page.locator('.opt').count()) === 2);
await page.click('.opt >> nth=0');
await wait(400);

await clickAt(await pt('agent', 'xc'));
await wait(600);
await page.fill('.say textarea', '先备份再删');
await page.click('[data-act="say"]');
await wait(3500);
check('都处理完办公室变干净', await visible('#empty'));
await page.screenshot({ path: out('06-办公室干净') });

await clickAt(await pt('phone'));
await wait(500);
check('点电话弹出打电话派任务', (await page.textContent('.sheet-head h2')) === '打电话派任务');
await page.screenshot({ path: out('07-电话') });
await page.click('.sheet-head .x');

await clickAt(await pt('panel'));
await wait(400);
await page.click('.picker button >> text=小互 AI');
await page.fill('.say textarea', '整理本周选题，周五前给我');
await page.screenshot({ path: out('08-控制板派任务') });
await page.click('[data-act="send"]');
await wait(500);
check('派任务后出现提示', (await page.locator('.toast').last().textContent()).includes('xiaohuai-os-79'));

await clickAt(await pt('screen'));
await wait(500);
await page.screenshot({ path: out('09-大屏放大') });
await page.click('.sheet-head .x');

await page.click('#btnGuide');
await wait(400);
await page.screenshot({ path: out('10-楼层引导') });
check('Grok Bot 显示未接入且点不了', await page.locator('.floor-btn[data-id="grok"]').isDisabled());
await page.click('.floor-btn[data-id="histyle"]');
await wait(1500);
await page.screenshot({ path: out('11-HiStyle楼层') });
check('进入 HiStyle 层', (await page.textContent('#where')) === 'HiStyle 层');
await clickAt(await pt('agent', 'h10'));
await wait(500);
check('点主管弹出名片且能派任务', await visible('[data-act="task"]'));
await page.screenshot({ path: out('12-主管名片') });
await page.click('.sheet-head .x');
await page.click('#btnBack');
await wait(600);
check('回到我的办公室', (await page.textContent('#where')) === '我的办公室');

await page.setViewportSize({ width: 390, height: 844 });
await wait(1200);
await page.screenshot({ path: out('13-手机宽度') });
const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
check('手机宽度没有横向滚动', !overflow);

check('没有网页报错', errors.length === 0, errors.slice(0, 5).join(' | '));
console.log(results.join('\n'));
await browser.close();
