// 楼层页的面板交互：点「在等你」里的人打开查看对话框，点本层的人气泡跟着他；在气泡里换状态，在等你跟着变；有人开始等你时顶上弹提醒；
// 别的楼层的人点「切过去」只给提示；展开已完成、点 8F 换成看 8F；手机上点本层的人出气泡。截图存在 测试/截图/。
// 先开预览（README），在仓库根目录运行：node 原型/办公楼/测试/面板交互2.mjs
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const { chromium } = createRequire(`${S}/pw/package.json`)('playwright-core');
const browser = await chromium.launch({ channel: 'chrome' });
const PAGE = 'http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html';
const res = [], errs = [];
const check = (ok, what, extra = '') => res.push([!!ok, what, extra]);
const shot = (p, n) => p.screenshot({ path: `${S}/截图/面板2-${n}.png` });
const q = (p, f, a) => p.evaluate(f, a);
const ready = async (p) => { await p.goto(PAGE, { timeout: 90000 }); await p.waitForFunction(() => window.__office, null, { timeout: 60000 }); await p.waitForTimeout(2500); };
let p = await browser.newPage({ viewport: { width: 1440, height: 860 } });
p.on('pageerror', (e) => errs.push(e.message));
await ready(p);
await q(p, () => { window.__office.crew.demo = false; });
await shot(p, '开场');
// 0. 两栏一样宽；右上的实时、我的办公室、调试排一行，字不折行（用户 11-07：原来挤成两行）
const top = await q(p, () => ({ L: document.querySelector('.col-left').getBoundingClientRect().width, R: document.querySelector('.col-right').getBoundingClientRect().width,
  btn: [...document.querySelector('.live').children].map((e) => e.getBoundingClientRect()).map((r) => ({ top: Math.round(r.top), h: Math.round(r.height) })) }));
check(top.L === top.R && top.btn.every((b) => b.h <= 44 && b.top === top.btn[0].top), '左右两栏一样宽，右上几个按钮排一行、字不折行', JSON.stringify(top));
const need = () => q(p, () => [...document.querySelectorAll('[data-sec="need"] .hit')].map((e) => e.dataset.name));

// 1. 点「在等你」里的 Claude 3：打开他的「查看」对话框
await p.click('[data-sec="need"] .hit[data-name="Claude 3"]');
await p.waitForTimeout(2500);
await shot(p, '点在等你');
check(await q(p, () => !document.getElementById('ask').hidden && document.querySelector('#ask .who b').textContent === 'Claude 3'), '点在等你里的 Claude 3：打开他的查看对话框');
await p.keyboard.press('Escape');

// 本层名单里点 Claude 3：镜头飞过去，气泡跟着他
await p.click('[data-sec="floor"] [data-name="Claude 3"]');
await p.waitForTimeout(6000);
const bub = await q(p, () => ({ open: !document.getElementById('bubble').hidden, who: document.querySelector('#bubble b')?.textContent }));
check(bub.open && bub.who === 'Claude 3', '本层里点 Claude 3：气泡跟着他', JSON.stringify(bub));

// 2. 在气泡里把他换成在干活（调试用的小圆点，打开「调试」才显示）：在等你里就没有他了
await q(p, () => document.body.classList.add('debug-on'));
await p.click('#bubble [data-s="working"]'); await p.waitForTimeout(400);
const after = await need();
check(!after.includes('Claude 3') && /在干活/.test(await q(p, () => document.querySelector('#bubble .state')?.textContent ?? '')), '气泡里换成在干活：在等你里没有他了，气泡写在干活', after.join('、'));

// 3. 组长开始等你：顶上弹提醒
await q(p, () => { const c = window.__office.crew, m = c.byName('主控'); c.setStatus(m, 'working'); c.setStatus(m, 'waiting'); });
await p.waitForTimeout(600);
await shot(p, '提醒');
const tip = await q(p, () => ({ shown: !document.getElementById('notice').hidden, txt: document.getElementById('notice').innerText.replace(/\s+/g, ' ') }));
check(tip.shown && tip.txt.includes('主控'), '组长开始等你：顶上弹提醒', tip.txt);

// 4. 别的楼层的人：打开查看，点上面的「切过去」，只给提示（原型里还不能切分屏）
await p.click('[data-sec="need"] .go[data-name="histyle-next-10"]'); await p.waitForTimeout(1500);
await p.click('#ask [data-go]'); await p.waitForTimeout(600);
await shot(p, '切过去别层');
const go = await q(p, () => document.getElementById('notice').innerText);
check(go.includes('还不能切分屏'), '别层的人点切过去：提示原型里还不能切', go.replace(/\s+/g, ' '));

// 5. 楼层里点 8F：本层那块换成看 8F
await p.keyboard.press('Escape');
await p.click('[data-view="histyle-next"]'); await p.waitForTimeout(400);
const f8 = await q(p, () => document.querySelector('.fl-name').innerText);
check(f8.includes('histyle-next'), '点楼层里的 8F：换成看 8F', f8);
await shot(p, '8F');
await p.close();

// 6. 手机：本层那页点 Claude 3，出气泡
p = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
p.on('pageerror', (e) => errs.push('手机 ' + e.message));
await ready(p);
await shot(p, '手机');
await p.tap('#sheetTabs [data-tab="floor"]'); await p.waitForTimeout(800);
await shot(p, '手机-本层');
await p.tap('[data-sec="floor"] [data-name="Claude 3"]'); await p.waitForTimeout(1500);
await shot(p, '手机-气泡');
check(await q(p, () => !document.getElementById('bubble').hidden && document.querySelector('#bubble b')?.textContent === 'Claude 3'), '手机：本层里点 Claude 3 出他的气泡');
check(!errs.length, '页面没有报错', errs.join('；'));
await browser.close();

for (const [ok, what, extra] of res) console.log(`${ok ? '✓' : '✗'} ${what}${extra ? `  · ${extra}` : ''}`);
const bad = res.filter((r) => !r[0]).length;
console.log(bad ? `━━ ${bad} 条没通过` : `━━ 全部 ${res.length} 条通过`);
process.exitCode = bad ? 1 : 0;
