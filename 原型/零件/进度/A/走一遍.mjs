// 自测：node 临时/面板方案/进度/A/走一遍.mjs A|B|C [shot]
// 四种窗口（宽、方、竖、小）各开一次：有没有报错、有没有东西超出格子；再把「进度」要做到的几条走一遍。shot 时存截图
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
const require = createRequire('/Users/solos/Documents/myproject/hioffice/原型/办公楼/测试/pw/package.json');
const { chromium } = require('playwright-core');

const which = process.argv[2] ?? 'A', shot = process.argv.includes('shot');
const dir = fileURLToPath(new URL(`../${which}/`, import.meta.url));
const url = `http://127.0.0.1:8796/临时/面板方案/进度/${which}/index.html`;
const SIZES = [[1440, 900], [900, 900], [600, 900], [720, 440]];
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (c, msg) => { console.log(`${c ? 'ok ' : 'BAD'} ${msg}`); if (!c) bad++; };

for (const [w, h] of SIZES) {
  for (const bare of [false, true]) {
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await page.goto(url + (bare ? '?bare' : ''), { waitUntil: 'load' });
    await page.waitForTimeout(1800);
    const tag = `${w}×${h}${bare ? ' bare' : ''}`;
    // 超出：格子里看得见的东西都在格子里面；页面不出滚动条
    const out = await page.evaluate(() => {
      const b = document.getElementById('board').getBoundingClientRect();
      const res = [];
      for (const el of document.querySelectorAll('#board *')) {
        if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
        // 被会裁切的父层（自己能滚、或 overflow:hidden）挡住的不算
        let p = el.parentElement, clip = false;
        while (p && p.id !== 'board') { const o = getComputedStyle(p); if (o.overflow !== 'visible' && o.overflowX !== 'visible') { clip = true; break; } p = p.parentElement; }
        if (clip) continue;
        const r = el.getBoundingClientRect();
        if (r.width && (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1)) res.push(el.className || el.tagName);
      }
      // 会裁切的父层里，子元素被裁掉一截也算（不能滚的父层）
      for (const el of document.querySelectorAll('#board *')) {
        const o = getComputedStyle(el);
        if (o.overflow === 'hidden' && el.getClientRects().length && !el.closest('#detail') && !el.classList.contains('labels') && el.id !== 'stage' && (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2)
          && [...el.children].some((c) => c.getClientRects().length && getComputedStyle(c).position !== 'absolute' && (c.getBoundingClientRect().bottom > el.getBoundingClientRect().bottom + 2))) res.push('裁掉:' + (el.className || el.tagName));
      }
      const sc = [...document.querySelectorAll('#board *')].filter((el) => { const o = getComputedStyle(el); return /auto|scroll/.test(o.overflowY) && el.scrollHeight > el.clientHeight + 2; }).map((el) => el.id || el.className);
      return { res: [...new Set(res)].slice(0, 6), page: document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight, sc };
    });
    ok(!out.res.length, `${tag} 没有东西超出格子 ${out.res.join(' ')}`);
    ok(!out.page, `${tag} 页面没有滚动条`);
    if (out.sc.length) console.log(`    （要滚动才看全：${out.sc.join(', ')}）`);
    if (!bare) {
      const r = await page.evaluate(async () => {
        const m = window.__model, P = window.__probe;
        const before = P.snapshot();
        // 走到「做完一项换下一项」为止
        let fin = null;
        for (let i = 0; i < 4 && !fin; i++) { const e = m.next(); if (e?.kind === 'finish') fin = e; }
        await new Promise((r) => setTimeout(r, 1700));
        const after = P.snapshot();
        return { before, after, fin };
      });
      ok(r.before.groups === 7 && r.before.lines === 3, `${tag} 一眼看全局：7 组、3 条线（${r.before.groups}/${r.before.lines}）`);
      ok(r.before.need >= 1 && r.before.stuck >= 1, `${tag} 看得出需要你 ${r.before.need} 组、停了 ${r.before.stuck} 组`);
      ok(!!r.fin && r.after.changed, `${tag} 进度在变：${r.fin?.item} → ${r.fin?.next}`);
      const d = await page.evaluate(() => window.__probe.openFirst());
      await page.waitForTimeout(600);
      const dv = await page.evaluate(() => window.__probe.detail());
      ok(dv.plan >= 3 && dv.why && dv.floor && dv.recent, `${tag} 展开一组：总计划 ${dv.plan} 项、为什么做 ${dv.why}、前面定过 ${dv.dec}、最近做完 ${dv.recent}、去那层 ${dv.floor}、谁 ${dv.who}`);
      if (shot && w === 1440) await page.screenshot({ path: dir + '展开.png' });
      await page.keyboard.press('Escape');
      await page.waitForTimeout(400);
      ok(await page.evaluate(() => !window.__probe.detail().open), `${tag} Esc 收起`);
      // 键盘：Tab 能走到一组，回车展开
      await page.evaluate(() => document.activeElement?.blur());
      for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); if (await page.evaluate(() => window.__probe.isGroup(document.activeElement))) break; }
      await page.keyboard.press('Enter');
      await page.waitForTimeout(500);
      ok(await page.evaluate(() => window.__probe.detail().open), `${tag} 键盘 Tab + 回车能展开`);
      await page.keyboard.press('Escape');
      const small = await page.evaluate(() => window.__probe.tapTargets());
      ok(!small.length, `${tag} 能点的地方够大 ${small.join(' ')}`);
      void d;
    }
    ok(!errs.length, `${tag} 页面无报错 ${errs.slice(0, 2).join(' | ')}`);
    if (shot && !bare) {
      await page.waitForTimeout(500);
      await page.screenshot({ path: dir + (w === 1440 ? '截图.png' : `截图-${w}x${h}.png`) });
    }
    await page.close();
  }
}
await browser.close();
console.log(bad ? `\n${bad} 条没过` : '\n全部通过');
process.exit(bad ? 1 : 0);
