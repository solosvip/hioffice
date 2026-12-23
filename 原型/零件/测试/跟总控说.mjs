// 走查「跟总控说」：起样例模式的看板服务，开浏览器，在「我的办公室」里真的点开随身话筒、说一句、等它答（要先装浏览器控制工具，见 README）。
// 只查规则、不开浏览器：node 跟总控说.mjs --只规则。命令行带 --拍 <夹> 就把每种样子在三种窗口里各拍一张。
import { 排版, 一行字 } from '../跟总控说/共用/答的.js';
import { 开场 } from './走查底子.mjs';

const 拍到 = process.argv.includes('--拍') ? process.argv[process.argv.indexOf('--拍') + 1] : null;

// —— 它答的话怎么排版 ——
const 规则 = [
  ['话里带着网页标签，只当字，不会跑起来', 排版('<img src=x onerror=alert(1)> **<b>粗</b>** `<i>`'),
    '<p>&lt;img src=x onerror=alert(1)&gt; <strong>&lt;b&gt;粗&lt;/b&gt;</strong> <code>&lt;i&gt;</code></p>'],
  ['空一行是另起一段，挨着的两行还在一段', 排版('甲\n乙\n\n丙'), '<p>甲<br>乙</p><p>丙</p>'],
  ['列表：数字的照它写的号，里面那层往里缩，接着写的那行跟着上一条', 排版('1. 甲\n   接着甲\n   - 里头\n2、乙'),
    '<ul><li data-l="0"><i>1.</i><span>甲<br>接着甲</span></li><li data-l="1"><i>•</i><span>里头</span></li><li data-l="0"><i>2、</i><span>乙</span></li></ul>'],
  ['3.5 小时、-5 度不是列表', 排版('3.5 小时\n-5 度'), '<p>3.5 小时<br>-5 度</p>'],
  ['代码块里的记号都不认；没写完的一直到底', 排版('```sh\n# 甲\n**乙**'), '<pre tabindex="0"><code># 甲\n**乙**</code></pre>'],
  ['小表格', 排版('| 哪家 | 用掉 |\n| --- | ---: |\n| Claude | 82% |'),
    '<div class="tbl" tabindex="0"><table><tr><th>哪家</th><th>用掉</th></tr><tr><td>Claude</td><td>82%</td></tr></table></div>'],
  ['网址点得开，后面的句号不算；不是网址的不当链接', 排版('看 https://a.cn/b。[坏的](javascript:alert)'),
    '<p>看 <a href="https://a.cn/b" target="_blank" rel="noopener">https://a.cn/b</a>。[坏的](javascript:alert)</p>'],
  ['冒出来的那句：记号都去掉，并成一行', 一行字('## 小结\n- **甲** 做完了\n- 看 [这里](https://a.cn)\n```\n码\n```'), '小结 甲 做完了 看 这里 码'],
];
const 坏 = 规则.filter(([说, 得, 该]) => { console.log(`${得 === 该 ? '✓' : '✗'} ${说}${得 === 该 ? '' : `\n    得到 ${得}\n    该是 ${该}`}`); return 得 !== 该; });
if (process.argv.includes('--只规则') || 坏.length) {
  console.log(坏.length ? `\n${坏.length} 条没通过` : `\n全部 ${规则.length} 条通过`);
  process.exit(坏.length ? 1 : 0);
}

// —— 每种样子 ——
const 现 = Date.now(), 分 = 6e4;
const 件 = (号, 说, 前, 态 = '做完', 多 = {}) => ({ 号, 说, 几时: 现 - 前 * 分, 态, 步: ['看看板'], 答: 态 === '做完' ? '相册 今天做成 2 件，别的都在动。' : '', 用秒: 9, 提: [], 窗: [], ...多 });
const 平常 = [件('甲', '昨晚都做了什么？', 60 * 26), 件('乙', '有没有卡住的？', 9)];
const 长答 = `先说结论：**今天能收尾的有两组**。\n\n1. 相册：剩一块要你看。\n   - 细的在 \`待定标签.md\`\n\n| 哪家 | 用掉 | 清零 | 说明 |\n| --- | --- | --- | --- |\n${
  '| Claude | 82% | 今天 16:00 | 这一格写得特别特别长，长到一屏放不下，要能横着滚 |\n'.repeat(3)}\n\`\`\`\npython3 整理.py --只看 ${'--项目 hioffice '.repeat(12)}\n\`\`\`\n\n${
  '这一段很长，写满好几行，看看会不会挤出格。'.repeat(30)}https://example.com/${'很长的路'.repeat(30)}`;
const 样 = (名, 改) => ({ 名, 摆: { 态: '闲', 等什么: '', 可看: true, 件们: 平常, ...改 } });
const 样子 = [
  样('没开着', { 态: '没开', 可看: false }), 样('正在开', { 态: '正在开' }), 样('闲着', {}),
  样('在忙', { 态: '忙', 件们: [...平常, 件('丙', '谁在等我？', 0, '在做')] }),
  样('排着三句', { 态: '忙', 件们: [...平常, 件('丙', '谁在等我？', 1, '在做'), ...[1, 2, 3].map((n) => 件(`排${n}`, `排着的第 ${n} 句`, 0, '排着', { 步: [] }))] }),
  样('等你点', { 态: '等准', 等什么: '它想做一件要你点头的事，准不准去 Rex 里点', 件们: [...平常, 件('丙', '删掉旧截图', 1, '在做')] }),
  样('没送到', { 件们: [...平常, 件('丙', '删掉旧截图', 1, '没送到', { 步: [], 答: '它的记录里一直没有这一句。去 Rex 里看看它的输入框。' })] }),
  样('缺程序', { 态: '没开', 可看: false, 等什么: '这台电脑上没找到 Claude Code，它该在 /Users/you/.local/bin/claude' }),
  样('第一次', { 件们: [] }),
  样('五十件', { 件们: Array.from({ length: 50 }, (_, i) => 件(`第${i}`, `第 ${i + 1} 句`, (50 - i) * 40)) }),
  样('话很长', { 件们: [...平常, 件('长', '很长的一句，一口气写四千字。'.repeat(290), 3),
    件('长答', '细说一下', 1, '做完', { 答: 长答, 步: Array.from({ length: 24 }, (_, i) => `第 ${i + 1} 步`) })] }),
];
const 窗们 = [[1951, 1308], [1440, 900], [960, 640]];

// 有没有挤出格：话筒在窗口里、正中；里面的都在这一张里头；横着没多出来
const 量 = () => {
  const r = (e) => e.getBoundingClientRect(), 筒 = document.querySelector('.mic'), 框 = r(筒), 段 = 筒.querySelector('.turns'), 出 = [];
  if (框.left < 0 || 框.right > innerWidth || 框.top < 0 || 框.bottom > innerHeight) 出.push('话筒出了窗口');
  if (Math.abs(框.left + 框.right - document.documentElement.clientWidth) > 2) 出.push('没在正中');
  if (段.scrollWidth > 段.clientWidth) 出.push(`对话横着多出 ${段.scrollWidth - 段.clientWidth}`);
  for (const e of 筒.querySelectorAll('.turn > *, .ans > *, .shut > *, header > *, .note')) {
    if (r(e).width && (r(e).left < 框.left || r(e).right > 框.right + .5)) 出.push(`出格 ${e.className || e.tagName}`);
  }
  return 出;
};

const { b, 网址, 写, check, 断开, 收拾, 结账 } = await 开场({ 总控: 样子[2].摆 });
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }), 错 = [], 推送 = [];
  p.on('pageerror', (e) => 错.push(e.message));
  p.on('request', (r) => { if (r.url().includes('/api/events')) 推送.push(r.url().split('/').at(-1)); });
  await p.goto(网址);
  const 筒 = p.locator('.mic'), 句 = p.locator('.turn'), 框 = p.locator('.mic textarea');
  const 等 = (选, 话) => p.locator(选, 话 ? { hasText: 话 } : {}).first().waitFor({ timeout: 30000 });
  const 态 = (s) => p.waitForFunction((x) => document.querySelector('.mic')?.dataset.s === x, s, { timeout: 30000 });
  await 态('闲');
  await p.frameLocator('[data-block="定时任务"] iframe').locator('.river li').first().waitFor({ timeout: 30000 });
  check(推送.join() === 'events?boss=1', '整页一条收数据的连接，从头就带着总控', 推送.join('、'));

  // —— 打开、收起 ——
  await p.keyboard.press('/');
  check(await 框.evaluate((x) => x === document.activeElement) && await 框.inputValue() === '', '按斜杠点开，光标在框里，斜杠没打进去');
  await p.keyboard.press('Escape');
  await p.locator('[data-block="定时任务"] iframe').evaluate((f) => {
    f.contentWindow.focus(); f.contentWindow.dispatchEvent(new f.contentWindow.KeyboardEvent('keydown', { key: '/' }));
  });
  check(await 筒.getAttribute('data-open') !== null, '焦点在嵌着的那几块里，按斜杠也点得开');

  // —— 说一句：马上摆上，只有一条，答回来 ——
  let 放行; const 拦 = new Promise((好) => { 放行 = 好; }), 前 = await 句.count(), 发的 = [];
  await p.route('**/api/boss/say', async (r) => { 发的.push(r.request().postDataJSON()); await 拦; await r.continue(); });
  await 框.fill('现在谁在等我？'); await p.keyboard.press('Enter');
  await 等('.turn[data-s="送着"]', '现在谁在等我？');
  check(await 框.inputValue() === '', '服务还没回，这句已经摆上，框空了');
  放行(); await 等('.turn[data-s="做完"]', '现在谁在等我？');
  check(await 句.count() === 前 + 1, '它答回来了，这句还是一条', `${await 句.count()} 条`);
  await p.unroute('**/api/boss/say');

  // —— 没收下、口令换了 ——
  await p.route('**/api/boss/say', (r) => r.fulfill({ status: 409, json: { 错: '它停在一处等你。点完再说' } }), { times: 1 });
  await 框.fill('这句先别收'); await p.keyboard.press('Enter');
  await 等('.note[data-bad]', '点完再说');
  check(await 框.inputValue() === '这句先别收' && await 句.count() === 前 + 1, '没收下：字回到框里，说清为什么，对话里不留一条');
  await p.route('**/api/boss/say', (r) => r.fulfill({ status: 401, json: { 错: '口令不对' } }), { times: 1 });
  await Promise.all([p.waitForEvent('load'), p.keyboard.press('Enter')]);
  await 态('闲');
  check(await 筒.getAttribute('data-open') !== null && await 框.inputValue() === '这句先别收', 'hioffice 重开过、口令换了：刷新一次，那句还在框里');
  await p.keyboard.press('Enter'); await 等('.turn[data-s="做完"]', '这句先别收');
  check(true, '再按一下回车就送到了');

  // —— 收着的时候答完：冒一句，留一个点 ——
  await 框.fill('收起来等它'); await p.keyboard.press('Enter'); await p.keyboard.press('Escape');
  await 等('.toast:not([hidden])', '收起来等它');
  check(await 筒.getAttribute('data-unread') !== null, '你没开着它答完了：冒一句，话筒上留个点');
  await p.locator('.toast').click();
  check(await 筒.getAttribute('data-unread') === null && await p.locator('.toast').isHidden(), '点那句就打开，点和那句都收掉');

  // —— 每种样子，三种窗口 ——
  for (const { 名, 摆 } of 样子) {
    写({ 总控: 摆 });
    await 态(摆.态); await p.waitForFunction((n) => document.querySelectorAll('.turn').length === n, 摆.件们.length, { timeout: 30000 });
    const 出 = [];
    for (const [w, h] of 窗们) {
      await p.setViewportSize({ width: w, height: h });
      for (const 开 of [true, false]) {
        await p.evaluate((x) => window.__话筒.开(x), 开); await p.waitForTimeout(350);
        出.push(...(await p.evaluate(量)).map((x) => `${w} ${x}`));
        if (拍到 && (开 || w === 1440)) await p.screenshot({ path: `${拍到}/${名}-${开 ? '点开' : '收着'}-${w}.jpg`, quality: 82 });
      }
    }
    check(!出.length, `${名}：三种窗口都摆得下`, 出.join('；'));
    await p.evaluate(() => window.__话筒.开(true));
    if (名 === '等你点' || 名 === '缺程序') check(await 框.isHidden() && (await p.locator('.shut span').textContent()) === 摆.等什么, `${名}：打不了字，写着 ${摆.等什么.slice(0, 12)}…`);
    if (名 === '没送到') {
      const 请 = p.waitForRequest('**/api/boss/say'); await p.locator('.again').click();
      const 身 = (await 请).postDataJSON(); await 等('.turn[data-s="做完"]', '删掉旧截图');
      check(身.替 === '丙' && 身.说 === '删掉旧截图' && await p.locator('.miss').count() === 0, '点「再说一遍」：顶掉没送到的那条，不多出一条');
    }
    if (名 === '话很长') {
      await p.evaluate(() => { window.__话筒.开(false); window.__话筒.开(true); }); await p.waitForTimeout(500);
      const 露 = await p.evaluate(() => {
        const o = document.querySelector('.turns'); return o.lastElementChild.getBoundingClientRect().top - o.getBoundingClientRect().top;
      });
      check(Math.abs(露 - 16) < 2, '它答得比一屏长：点开停在你问的那句，从头读起', `离顶 ${露}`);
      await p.locator('.full').click(); await p.locator('.turn:last-child summary').click();
      check(!(await p.evaluate(量)).length, '展开全部四千字、点开二十几步，也不出格');
      const 名字 = await p.locator('.turn:last-child a.who').first().getAttribute('href');
      check(decodeURIComponent(名字).endsWith('/办公楼/office.html#相册'), '答里提到的组带着小人，点了去它那一层', decodeURIComponent(名字));
    }
    if (名 === '第一次') {
      await p.locator('.role .now').click();
      const 全 = await p.evaluate(() => {
        const 单 = document.querySelector('.role-menu'), r = 单.getBoundingClientRect(), 中 = r.left + r.width / 2;
        return [r.top + 8, r.bottom - 8].every((y) => 单.contains(document.elementFromPoint(中, y)));
      });
      check(全, '还没说过话，纸很矮：「由谁当」的单子不被切掉');
      await p.locator('[data-m="Haiku"]').click(); await 等('.role-menu p', '换成 Haiku');
      check((await p.locator('.role .now').textContent()).startsWith('下次'), '换成 Haiku：写着下次开它时换');
      await p.keyboard.press('Escape');
    }
    if (名 === '五十件') {
      await p.evaluate(() => { const t = document.querySelector('.turns'); t.scrollTop = 40; });
      写({ 总控: { ...摆, 件们: [...摆.件们.slice(1), 件('新来的', '', 0)] } });
      await 等('.turn', '它自己说的');
      check(await p.evaluate(() => document.querySelector('.turns').scrollTop) < 400, '往上翻着看的时候来了新的，不把你拽到底下');
    }
  }
  check(!错.length, '全程没有报错', 错.join('；'));
  断开(); await 态('断了');
  check(await p.locator('.send').isDisabled(), '和看板断开了：话筒上写着，这会儿发不出去');
  if (拍到) for (const [w, h] of 窗们) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(350);
    await p.screenshot({ path: `${拍到}/断开了-点开-${w}.jpg`, quality: 82 });
  }
} finally { await 收拾(); }
结账();
