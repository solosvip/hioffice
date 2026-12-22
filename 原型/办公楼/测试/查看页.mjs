// 楼层页的「查看」对话框：从右上「在等你」点开，看页面、点推荐选项会先倒数（能撤回）、自己写几句回车发出，
// 发出后这人回去干活、对话框关上；页面还没做好的先看原话；Esc 关；手机上也能打开。截图存在 测试/截图/。
// 先开预览（README），在仓库根目录运行：node 原型/办公楼/测试/查看页.mjs
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const { chromium } = createRequire(`${S}/pw/package.json`)('playwright-core');
const browser = await chromium.launch({ channel: 'chrome' });
const PAGE = 'http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html';
const res = [];
const check = (ok, what, extra = '') => res.push([!!ok, what, extra]);
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(PAGE, { timeout: 90000 }); await p.waitForFunction(() => window.__office, null, { timeout: 60000 }); await p.waitForTimeout(2500);
await p.evaluate(() => { window.__office.crew.demo = false; });
const need = () => p.evaluate(() => [...document.querySelectorAll('[data-sec="need"] .need b')].map((b) => b.textContent));
const open = async (name) => { await p.click(`[data-sec="need"] .need:has(b:text-is("${name}")) .go`); await p.waitForTimeout(2500); };
const shut = () => p.evaluate(() => document.getElementById('ask').hidden);

// 1. 在等你：示例数据里问你的三个（等组长的不在这里）
const list = await need();
check(['主控', 'papyrus-next-10', 'Claude 3'].every((n) => list.includes(n)) && !list.includes('papyrus-next-codex-3'),
  '在等你：主控、papyrus-next-10、Claude 3；等组长的 codex-3 不在', list.join('、'));
await p.screenshot({ path: `${S}/截图/查看-0列表.png` });

// 2. 点 papyrus-next-10 → 打开 CI 页
await open('papyrus-next-10');
const st = await p.evaluate(() => { const a = document.getElementById('ask'); return { open: !a.hidden, who: a.querySelector('.who b').textContent, small: a.querySelector('.who small').textContent, send: a.querySelector('[data-send]').textContent, src: a.querySelector('iframe')?.dataset.src ?? '' }; });
check(st.open && st.who === 'papyrus-next-10' && st.small.startsWith('8F papyrus-next') && st.send === '发给 papyrus-next-10'
  && st.src.endsWith('asks/ci.html'), '点开：对话框写谁、几楼，按钮「发给 papyrus-next-10」，里面是 CI 那页', JSON.stringify(st));
await p.screenshot({ path: `${S}/截图/查看-1CI页.png` });

// 3. 页面里点推荐的选项 → 先倒数，再撤回
await p.frameLocator('#ask iframe').locator('.opt.pick button').click();
const count = await p.evaluate(() => ({ shown: !document.querySelector('.ask-sending').hidden, txt: document.querySelector('.ask-sending .txt').textContent }));
check(count.shown && /秒后发给 papyrus-next-10/.test(count.txt), '点推荐选项：先倒数几秒再发', count.txt);
await p.evaluate(() => document.querySelector('[data-undo]').click());
check(await p.evaluate(() => !document.getElementById('ask').hidden && document.querySelector('.ask-sending').hidden), '撤回：倒数条没了，对话框还开着');

// 4. 自己写一句，回车，马上发
await p.fill('.ask-reply textarea', '用云端吧，时间不够我再想办法');
await p.keyboard.press('Enter');
await p.screenshot({ path: `${S}/截图/查看-2倒数.png` });
await p.evaluate(() => document.querySelector('[data-now]')?.click());
await p.waitForTimeout(1200);
const after = await p.evaluate(() => {
  const b = window.__office.board, m = b.member('papyrus-next', 'papyrus-next-10');
  return { status: m.status, ask: m.ask, log: b.activity[0].text, notice: document.getElementById('notice').textContent.trim() };
});
check(after.status === 'working' && after.ask === null && after.log.includes('用云端吧'), '发出后：这人回去干活，问题清了，流水里记着你回的话', `${after.status} · ${after.log}`);
check(await shut() && after.notice.startsWith('已发给 papyrus-next-10'), '发出后：对话框关上，提示已发给他', after.notice);
check(!(await need()).includes('papyrus-next-10'), '发出后：在等你里没有他了');

// 5. 查看页还没做好的：先看原话，「整理后」点不了
await p.evaluate(() => { const m = window.__office.board.member('hioffice', '主控'); m.ask = { ...m.ask, page: null }; });
await open('主控');
const raw = await p.evaluate(() => ({ wait: !document.querySelector('.ask-wait').hidden, txt: document.querySelector('.ask-raw .txt').textContent, pageOff: document.querySelector('[data-mode="page"]').disabled }));
check(raw.wait && raw.txt.startsWith('不一定非要切过去') && raw.pageOff, '没做好查看页的：写「页面还在整理」，先看原话，「整理后」点不了', raw.txt.slice(0, 20));
await p.screenshot({ path: `${S}/截图/查看-3原话.png` });

// 6. 只有你能点的确认（Claude 3）：打开它那页；Esc 关
await open('Claude 3');
check(await p.evaluate(() => document.querySelector('#ask .who b').textContent === 'Claude 3' && document.querySelector('#ask iframe').dataset.src.endsWith('asks/permit.html')), 'Claude 3：打开要你点允许的那页');
await p.screenshot({ path: `${S}/截图/查看-页-Claude 3.png` });
await p.keyboard.press('Escape');
check(await shut(), 'Esc 关上对话框');
await p.close();

// 7. 手机：点第一件的「查看」也能打开
const q = await browser.newPage({ viewport: { width: 390, height: 844 } });
q.on('pageerror', (e) => errs.push('手机 ' + e.message));
await q.goto(PAGE, { timeout: 90000 }); await q.waitForFunction(() => window.__office, null, { timeout: 60000 }); await q.waitForTimeout(2500);
await q.click('[data-sec="need"] .need .go');
await q.waitForTimeout(2500);
check(await q.evaluate(() => !document.getElementById('ask').hidden), '手机：点「查看」打开对话框');
await q.screenshot({ path: `${S}/截图/查看-手机.png` });
check(!errs.length, '页面没有报错', errs.join('；'));
await browser.close();

for (const [ok, what, extra] of res) console.log(`${ok ? '✓' : '✗'} ${what}${extra ? `  · ${extra}` : ''}`);
const bad = res.filter((r) => !r[0]).length;
console.log(bad ? `━━ ${bad} 条没通过` : `━━ 全部 ${res.length} 条通过`);
process.exitCode = bad ? 1 : 0;
