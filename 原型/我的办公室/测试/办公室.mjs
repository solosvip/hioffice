// 我的办公室：每块信息都画出来、数字对得上；点选项真的定了；鼠标指哪层沙盘里哪层滑出来；
// 点一层飞进楼层页，再从楼层页回来，镜头从那层飞回全景；窄屏不横向溢出。先开预览，再 node 原型/我的办公室/测试/办公室.mjs
import { createRequire } from 'node:module';
const require = createRequire(decodeURIComponent(new URL('../../办公楼/测试/pw/package.json', import.meta.url).pathname));
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const BASE = 'http://127.0.0.1:8794/';
const ROOM = BASE + encodeURI('我的办公室/index.html');
const res = [], errors = [];
const check = (ok, what, extra = '') => res.push([!!ok, what, extra]);
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
p.on('pageerror', (e) => errors.push(e.message));
await p.goto(ROOM, { timeout: 90000 });
await p.waitForFunction(() => window.__room, null, { timeout: 30000 });
await p.waitForTimeout(1500);

// 一、每块都画出来了，顶栏数字和卡片对得上
const n = await p.evaluate(() => {
  const q = (s) => document.querySelectorAll(s).length;
  const stat = (label) => [...document.querySelectorAll('.stat')].find((e) => e.textContent.includes(label))?.querySelector('b').textContent;
  return { needs: q('.nd'), problems: q('.pb'), accepts: q('.ac'), lines: q('.ln'), routines: q('.tl-row[data-floor]'), feed: q('.fd'), diary: q('.dy'),
    sNeed: stat('要你拍板'), sProb: stat('出问题'), sAcc: stat('等验收'), sDone: stat('今天做完'), tags: q('.tagf'), hot: q('.tagf[data-hot="true"]'), err: q('.tagf[data-err="true"]'), quota: q('.q') };
});
check(n.needs === 5 && n.problems === 3 && n.accepts === 4, '拍板、出问题、验收三块都有内容', `${n.needs}/${n.problems}/${n.accepts}`);
check(n.lines === 8 && n.routines === 6 && n.feed >= 8 && n.diary === 3 && n.quota === 3, '各条线、定时任务、动态、日记、用量都画出来', JSON.stringify(n));
check(n.sNeed === '5' && n.sProb === '3' && n.sAcc === '4', '顶栏数字和卡片条数一致', `${n.sNeed}/${n.sProb}/${n.sAcc}`);
check(n.tags === 7 && n.hot === 3 && n.err === 1, '沙盘每层一个名牌：有人等你的 3 层亮黄圈，出错的 1 层亮红圈', `${n.tags} 个名牌，${n.hot} 黄 ${n.err} 红`);

// 二、鼠标放在卡片里某行上：沙盘里那层滑出来、名牌亮
await p.hover('.nd:nth-child(2)');
await p.waitForTimeout(300);
const hv = await p.evaluate(() => { const b = window.__room.sandbox.model.byId; return { pull: b.histyle.pullTo, other: b.hioffice.pullTo, on: document.querySelector('.tagf[data-floor="histyle"]').classList.contains('on') }; });
check(hv.pull === 1 && hv.other === 0 && hv.on, '指着 8F 的那条：8F 滑出来、名牌亮，别层不动', JSON.stringify(hv));

// 三、点推荐的选项：这条没了、记进日记、动态里有、问的那个人回去干活
await p.click('.nd:nth-child(2) .btn.rec');
await p.waitForTimeout(800);
const d = await p.evaluate(() => {
  const s = window.__room.s;
  return { needs: document.querySelectorAll('.nd').length, stat: [...document.querySelectorAll('.stat')][0].querySelector('b').textContent,
    diary: s.diary.decided.at(-1), feed: document.querySelector('.fd span').textContent, who: s.floors.find((f) => f.id === 'histyle').members[0].status,
    hot: document.querySelector('.tagf[data-floor="histyle"]').dataset.hot };
});
check(d.needs === 4 && d.stat === '4', '定了以后少一条，顶栏跟着变', `${d.needs}/${d.stat}`);
check(/CI 放在哪跑：云端/.test(d.diary), '定的事记进今日日记', d.diary);
check(d.who === 'working' && d.hot === 'false', '问的那个人回去干活，8F 不再亮黄圈', `${d.who} ${d.hot}`);

// 四、按建议办、验收通过
await p.click('.pb .btn.rec');
await p.click('.ac .btn.rec');
await p.waitForTimeout(900);
const f = await p.evaluate(() => ({ pb: document.querySelectorAll('.pb').length, ac: document.querySelectorAll('.ac').length, done: [...document.querySelectorAll('.stat')].find((e) => e.textContent.includes('今天做完')).querySelector('b').textContent }));
check(f.pb === 2 && f.ac === 3 && f.done === '13', '按建议办少一条问题；验收通过少一条、今天做完 +1', JSON.stringify(f));

// 五、跟总控说一句：动态里马上有，过一会儿总控回话
await p.fill('#askInput', '把推文保存修好');
await p.press('#askInput', 'Enter');
await p.waitForTimeout(1600);
const fd = await p.evaluate(() => [...document.querySelectorAll('.fd span')].slice(0, 2).map((e) => e.textContent));
check(fd.some((t) => t.includes('把推文保存修好')) && fd.some((t) => t.includes('总控')), '说的话进动态，总控回了一句', fd.join(' | '));

// 六、画面开销
const calls = await p.evaluate(() => window.__room.sandbox.renderer.info.render.calls);
check(calls < 400, '沙盘每帧画的次数不超过 400', String(calls));

// 七、点 12F 名牌：飞进去，跳到楼层页；楼层页上「我的办公室」带着从哪层回来
await p.click('.tagf[data-floor="hioffice"]');
await p.waitForURL(/office\.html\?from=office&floor=hioffice/, { timeout: 30000, waitUntil: 'commit' });
await p.waitForSelector('#toRoom');
const back = await p.getAttribute('#toRoom', 'href');
check(/from=hioffice$/.test(back), '楼层页有「我的办公室」，带着从哪层回去', back);
await p.click('#toRoom');
await p.waitForURL(/from=hioffice/, { timeout: 30000, waitUntil: 'commit' });
await p.waitForFunction(() => window.__room, null, { timeout: 30000 });
const near = await p.evaluate(() => window.__room.sandbox.camera.position.length());
await p.waitForFunction(() => !window.__room.sandbox.flying, null, { timeout: 20000 }); // 测试环境画得慢，等它飞完
const far = await p.evaluate(() => window.__room.sandbox.camera.position.length());
check(far > near + 3, '回到办公室：镜头从那层飞出来回到全景', `${near.toFixed(1)} → ${far.toFixed(1)}`);

// 八、版面：宽屏不溢出、几块不互相压；窄屏一列往下排，不横向溢出
const lay = await p.evaluate(() => {
  const r = (s) => document.querySelector(s).getBoundingClientRect();
  const l = r('.col-l'), m = r('.sand'), rr = r('.col-r');
  return { over: document.documentElement.scrollWidth > innerWidth, apart: l.right <= m.left && m.right <= rr.left, bottom: r('.bottom').bottom <= innerHeight };
});
check(!lay.over && lay.apart && lay.bottom, '宽屏：左中右三块不重叠，底下一排在屏幕里', JSON.stringify(lay));
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(500);
const narrow = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, sand: document.querySelector('.sand').getBoundingClientRect().height }));
check(narrow.over <= 0 && narrow.sand > 300, '手机宽度：不横向溢出，沙盘还在', JSON.stringify(narrow));

for (const [ok, what, extra] of res) console.log(ok ? '通过' : '不对', what, extra);
console.log('报错', errors);
await browser.close();
process.exit(res.every((r) => r[0]) && !errors.length ? 0 : 1);
