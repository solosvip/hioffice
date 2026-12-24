// 走查「跟总控说」：起样例模式的看板服务，开浏览器，在「我的办公室」里真的点开随身话筒、说一句、等它答（要先装浏览器控制工具，见 README）。
// 只查规则、不开浏览器：node 跟总控说.mjs --只规则。命令行带 --拍 <夹> 就把每种样子在几种窗口里各拍一张。
import { 排版, 一行字 } from '../跟总控说/共用/答的.js';
import { 走几段, 停稳, 里面, 场框, 样例 } from './走查底子.mjs';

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
  样('一起答', { 件们: [...平常, 件('丙', '今天做成了什么？', 2, '做完', { 答: '和下面那句一起答了。', 并: true }), 件('丁', '额度还够用吗？', 1)] }),
  样('缺程序', { 态: '没开', 可看: false, 等什么: '这台电脑上没找到 Claude Code，它该在 /Users/you/.local/bin/claude' }),
  样('第一次', { 件们: [] }),
  样('五十件', { 件们: Array.from({ length: 50 }, (_, i) => 件(`第${i}`, `第 ${i + 1} 句`, (50 - i) * 40)) }),
  样('派了人', { 件们: [...平常, 件('派', '把首页换成新样子，安排两个人，小禾当组长', 3, '做完', { 窗: [ // 头一位在岗，早会上有他；后一位离岗了
    { 名: '小禾', 全名: '音乐盒-g7', 项目: '音乐盒' }, { 名: '小满', 全名: '首页-小满', 项目: '音乐盒' }] })] }),
  样('话很长', { 件们: [...平常, 件('长', '很长的一句，一口气写四千字。'.repeat(290), 3),
    件('长答', '细说一下', 1, '做完', { 答: 长答, 步: Array.from({ length: 24 }, (_, i) => `第 ${i + 1} 步`) })] }),
];
const 窗们 = [[1951, 1308], [1440, 900], [960, 640], [980, 1250]]; // 最后一个是上下排

// 有没有挤出格：话筒在会场里、正中，没伸到册子上（和标签、齿轮、开关排在一条里时，右边和册子对齐；册子从那圈 1 像素的亮线里面量起）；里面的都在这一张里头；横着没多出来
const 量 = () => {
  const r = (e) => e.getBoundingClientRect(), 筒 = document.querySelector('.mic'), 框 = r(筒), 段 = 筒.querySelector('.turns'), 出 = [];
  const [正中, 会场] = ['--mic-x', '--stage-w'].map((x) => parseFloat(document.documentElement.style.getPropertyValue(x)));
  if (框.left < 0 || 框.right > 会场 || 框.top < 0 || 框.bottom > innerHeight) 出.push('话筒出了会场');
  const 并着 = document.documentElement.hasAttribute('data-row'), [册, 签, 齿, 关] = ['leaf', 'tabs', 'gear', 'mode'].map((x) => r(document.getElementById(x)));
  if (Math.abs(并着 ? 框.right - 册.right - 1 : (框.left + 框.right) / 2 - 正中) > 1) 出.push(并着 ? '右边没和册子对齐' : '没在正中');
  if (并着 && !筒.hasAttribute('data-open')) {
    const 一排 = [签, 齿, 关, 框];
    if (一排.slice(1).some((x, i) => Math.abs(x.left - 一排[i].right - 8) > 1)) 出.push('标签、齿轮、开关、话筒之间隔的不是 8');
    if ([齿, 关].some((x) => Math.abs(x.top + x.bottom - 框.top - 框.bottom) > 1)) 出.push('齿轮、开关没和话筒对着同一条中线');
  }
  if (段.scrollWidth > 段.clientWidth) 出.push(`对话横着多出 ${段.scrollWidth - 段.clientWidth}`);
  for (const e of 筒.querySelectorAll('.turn > *, .ans > *, .shut > *, header > *, .note')) {
    if (r(e).width && (r(e).left < 框.left || r(e).right > 框.right + .5)) 出.push(`出格 ${e.className || e.tagName}`);
  }
  return 出;
};

// —— 真的点一遍 ——
// 话筒站在外面这一页上，和嵌着的那几块不相干：只看话筒的几段，那几块留着白纸，省下装会场、装那几页的工夫。拍图时照样装
const 白纸 = () => Object.defineProperty(HTMLIFrameElement.prototype, 'src', { set() {}, get: () => '' });
const 手 = ({ p, 写 }) => {
  const 等 = (选, 话) => p.locator(选, 话 ? { hasText: 话 } : {}).first().waitFor({ timeout: 30000 });
  const 态 = (s) => p.waitForFunction((x) => document.querySelector('.mic')?.dataset.s === x, s, { timeout: 30000 });
  const 开 = async (要) => { await p.evaluate((x) => window.__办公室.筒.开(x), 要); await 停稳(p); };
  const 摆上 = async (哪样) => {
    const { 摆 } = 样子.find((x) => x.名 === 哪样); 写({ 总控: 摆 }); await 态(摆.态);
    await p.waitForFunction((n) => document.querySelectorAll('.turn').length === n, 摆.件们.length, { timeout: 30000 });
    return 摆;
  };
  const 重开 = async (名) => { await p.evaluate(() => window.__办公室.筒.开(false)); const 摆 = await 摆上(名); await 开(true); return 摆; };
  return { 等, 态, 开, 摆上, 重开, 筒: p.locator('.mic'), 句: p.locator('.turn'), 框: p.locator('.mic textarea') };
};
// 一段：窗 是 窗们 里的第几个，整页 是连嵌着的几块一起装
const 段 = (窗, 做, { 整页 = false, ...参 } = {}) => [{
  头一份: { 总控: 样子[2].摆 }, 大小: 窗们[窗], ...参,
  async 先(p) {
    const 推送 = [], 拦下 = [];
    p.on('console', (m) => { if (m.text().includes('Content Security Policy')) 拦下.push(m.text().slice(0, 160)); });
    p.on('request', (r) => { if (r.url().includes('/api/events')) 推送.push(r.url().split('/').at(-1)); });
    if (!整页 && !拍到) await p.context().addInitScript(白纸);
    return { 推送, 拦下 };
  },
}, async (场) => { const 们 = 手(场); await 们.态('闲'); await 做({ ...场, ...们 }); }];

// 样例的查看页是现排的一段网页塞进框里，跟着外面这页的规矩走：样式拿到了没有、点了选项发不发得出话
const 开查看页 = async (哪) => {
  const { pageFor } = await import(`/原型/零件/${哪}/查看页.js`), 框 = document.createElement('iframe');
  框.srcdoc = pageFor({ who: '相册-a1', q: '删不删旧图', why: '占地方', project: '相册', options: [{ label: '删', note: '' }, { label: '留', note: '' }], pick: 1 }).srcdoc;
  await new Promise((好) => { 框.onload = 好; document.body.append(框); });
  const 里 = 框.contentDocument, 圆 = parseFloat(getComputedStyle(里.querySelector('.opt')).borderRadius);
  const 话 = await new Promise((收) => {
    addEventListener('message', (e) => 收(e.data.text), { once: true }); setTimeout(收, 3000, '没发出来'); 里.querySelector('[data-reply]').click();
  });
  框.remove();
  return `${哪} ${圆 > 0 ? '有样式' : '没样式'} ${话}`;
};

const 嵌着的几块 = async ({ p, check, 推送, 拦下, 框 }) => {
  await 里面(p, '定时').locator('.river li').first().waitFor({ state: 'attached', timeout: 30000 });
  check(推送.join() === 'events?boss=1', '整页一条收数据的连接，从头就带着总控', 推送.join('、'));
  await p.click('#tab-定时'); await 里面(p, '定时').locator('body').evaluate(() => window.focus());
  await p.keyboard.press('/');
  check(await p.locator('.mic[data-open]').waitFor({ timeout: 5000 }).then(() => true, () => false) && await 框.evaluate((x) => x === document.activeElement),
    '焦点在嵌着的那几块里，按斜杠也点得开，光标回到框里');
  await p.keyboard.type('2'); // 打的字归框，不会翻页
  check(await 框.inputValue() === '2' && await p.locator('#tab-定时[aria-selected="true"]').count() === 1, '在框里打数字：是在打字，册子不翻');
  const 查看 = [await p.evaluate(开查看页, '拍板/D'), await p.evaluate(开查看页, '进度/M-备份')];
  check(查看.every((x) => x.endsWith(' 有样式 删')), '从看板服务打开样例的查看页：有样式，点了选项发得出话', 查看.join('；'));
  check(!拦下.length, '防混进来的那一道没拦着我们自己的：整页和嵌着的几块，脚本一句都没被拦下', 拦下.join(' | '));
};

// 别的 AI 写的话里夹着一段脚本：项目名、在等你的问题、定时任务的名字、总控的回答都写成这样。哪一页里跑起来了，那一页就留下 __混进来
const 脏 = '<img src=x onerror="window.__混进来=1"><script>window.__混进来=1</script>', 夹着 = ['相册', '播放条放在底部还是左边', '收推文'];
const 脏快照 = () => JSON.parse(夹着.reduce((文, 词) => 文.replaceAll(词, 词 + JSON.stringify(脏).slice(1, -1)), JSON.stringify(样例)));
const 跑了 = async (p) => (await Promise.all(p.frames().map((f) => f.evaluate(() => window.__混进来 && decodeURI(location.pathname))))).filter(Boolean);
// 真塞进网页里，当哪处漏了转义。这样塞的 <script> 本来会跑；用 innerHTML 塞的本来就不跑，试不出拦没拦
const 塞进去 = (话) => new Promise((好) => {
  const 片 = document.createRange().createContextualFragment(话);
  片.querySelector('img').addEventListener('error', () => setTimeout(好));
  document.body.append(片);
});
const 混进来的 = async ({ p, check, 写, 等, 开 }) => {
  写({ ...脏快照(), 总控: { ...样子[2].摆, 件们: [件('脏', '看看', 1, '做完', { 答: 脏 })] } });
  await 开(true); await 等('.turn', '<img src=x');
  const 早会 = p.frameLocator(场框);
  await 里面(p, '定时').locator('.sw [data-v="脚本"]').evaluate((钮) => 钮.click()); // 夹着脚本的那个名字在「脚本」那边
  for (const [块, 词] of [[早会, 夹着[0]], [早会, 夹着[1]], [里面(p, '定时'), 夹着[2]]]) {
    await 块.getByText(`${词}<img src=x`).first().waitFor({ state: 'attached', timeout: 30000 });
  }
  const 话里的 = await 跑了(p);
  check(!话里的.length, '项目名、问题、定时任务、总控的回答里夹着脚本：照字写出来，没有跑', 话里的.join('、'));
  for (const f of p.frames()) await f.evaluate(塞进去, 脏);
  const 塞的 = await 跑了(p);
  check(p.frames().length > 1 && !塞的.length, '哪处漏了转义、脚本真进了网页：外面这页、嵌着的几块里都跑不起来', 塞的.join('、'));
};

const 打开收起 = async ({ p, check, 框 }) => {
  await p.keyboard.press('/');
  check(await 框.evaluate((x) => x === document.activeElement) && await 框.inputValue() === '', '按斜杠点开，光标在框里，斜杠没打进去');
  await p.keyboard.press('Escape');
  const 收了 = await p.evaluate(() => document.activeElement === document.body);
  await p.locator('.mic .open').focus();
  for (const 键 of ['Tab', 'Shift+Tab', 'Enter', 'Escape']) await p.keyboard.press(键);
  check(收了 && await p.locator('.mic .open').evaluate((x) => x === document.activeElement), '收起时光标还回原处：按斜杠开的，话筒上不留焦点框；用 Tab 走到它、按回车开的，回到它身上');
};

// 说出去的话都从这儿过，平时照发。从头到尾只装一个，不用「只拦一次」的：那种用完就撤，正撞上页面在刷新，会把它整个冻住（240 遍里 8 遍）
async function 把着(p) {
  let 下回 = null;
  await p.route('**/api/boss/say', async (r) => { const 做 = 下回; 下回 = null; await (做 ? 做(r) : r.continue()); });
  return {
    扣住: () => { let 放行; const 拦 = new Promise((好) => { 放行 = 好; }); 下回 = async (r) => { await 拦; await r.continue(); }; return 放行; },
    不收: (status, 错) => { 下回 = (r) => r.fulfill({ status, json: { 错 } }); },
  };
}

const 说一句 = async ({ p, 错, check, 等, 态, 筒, 句, 框 }) => {
  await p.keyboard.press('/');
  // —— 马上摆上，只有一条，答回来 ——
  const 话 = await 把着(p), 放行 = 话.扣住(), 前 = await 句.count();
  await 框.fill('现在谁在等我？'); await p.keyboard.press('Enter');
  await 等('.turn[data-s="送着"]', '现在谁在等我？');
  check(await 框.inputValue() === '', '服务还没回，这句已经摆上，框空了');
  放行(); await 等('.turn[data-s="做完"]', '现在谁在等我？');
  check(await 句.count() === 前 + 1, '它答回来了，这句还是一条', `${await 句.count()} 条`);

  // —— 没收下、口令换了 ——
  话.不收(409, '它停在一处等你。点完再说');
  await 框.fill('这句先别收'); await p.keyboard.press('Enter');
  await 等('.note[data-bad]', '点完再说');
  check(await 框.inputValue() === '这句先别收' && await 句.count() === 前 + 1, '没收下：字回到框里，说清为什么，对话里不留一条');
  话.不收(401, '口令不对');
  await Promise.all([p.waitForEvent('load'), p.keyboard.press('Enter')]);
  await 态('闲');
  check(await 筒.getAttribute('data-open') !== null && await 框.inputValue() === '这句先别收', 'hioffice 重开过、口令换了：刷新一次，那句还在框里');
  await p.keyboard.press('Enter'); await 等('.turn[data-s="做完"]', '这句先别收');
  check(true, '再按一下回车就送到了');
  const 别的 = 错.filter((x) => !/^(409|401) .*\/api\/boss\/say$/.test(x));
  check(错.length === 2 && !别的.length, '除了故意不收的那两回，全程没有报错', 错.join('；'));
};

// 关掉应用再开还在。新开的一页拿不到这一页临时记着的，和重开应用一样
const 打了一半 = async ({ p, 网址, check, 框 }) => {
  await p.keyboard.press('/'); await 框.fill('我打到一半'); await p.keyboard.press('Escape');
  const 牌 = await p.locator('.mic .open b').textContent(), 新页 = await p.context().newPage();
  await 新页.goto(网址); await 新页.locator('.mic[data-s="闲"]').waitFor({ timeout: 30000 });
  const 新的 = await 新页.locator('.mic').evaluate((m) => {
    const 框里 = m.querySelector('textarea').value;
    return [框里, m.querySelector('.open b').textContent, m.hasAttribute('data-open')].join();
  });
  check(牌 === '还有半句没说完' && 新的 === `我打到一半,${牌},false`, '打了一半收起来、关掉应用再开：那半句还在，话筒上写着', `${牌}；${新的}`);
  await 新页.locator('.mic .open').click(); await 新页.locator('.mic textarea').fill('');
  await 新页.reload(); await 新页.locator('.mic[data-s="闲"]').waitFor({ timeout: 30000 });
  check(await 新页.locator('.mic textarea').inputValue() === '', '清掉了就不再回来');
};

const 收着时答完 = async ({ p, check, 等, 筒, 框 }) => {
  const 放行 = (await 把着(p)).扣住(); // 收起来了才许它答
  await p.keyboard.press('/'); await 框.fill('收起来等它'); await p.keyboard.press('Enter'); await p.keyboard.press('Escape');
  放行(); await 等('.toast:not([hidden])', '收起来等它');
  check(await 筒.getAttribute('data-unread') !== null, '你没开着它答完了：冒一句，话筒上留个点');
  await p.locator('.toast').click();
  check(await 筒.getAttribute('data-unread') === null && await p.locator('.toast').isHidden(), '点那句就打开，点和那句都收掉');
};

// 只看停下来以后摆得对不对，所以开着系统的「减少动态效果」走，不用等动画；真的一样都不动，也在这儿查
const 开了就看谁在动 = (要) => {
  window.__办公室.筒.开(要);
  return document.getAnimations().filter((a) => a.effect.target.closest('.mic')).map((a) => a.animationName ?? a.transitionProperty);
};
const 每样都摆 = async ({ p, w, h, check, 摆上 }) => {
  const 出 = [], 动 = new Set();
  for (const { 名 } of 样子) {
    await 摆上(名);
    for (const 开着 of [true, false]) {
      for (const x of await p.evaluate(开了就看谁在动, 开着)) 动.add(x);
      await 停稳(p);
      出.push(...(await p.evaluate(量)).map((x) => `${名}${开着 ? '' : '收着'} ${x}`));
      if (拍到 && (开着 || w === 1440)) await p.screenshot({ path: `${拍到}/${名}-${开着 ? '点开' : '收着'}-${w}.jpg`, quality: 82 });
    }
  }
  check(!出.length, `${w}×${h}：${样子.length} 种样子，点开、收着都摆得下`, 出.join('；'));
  check(!动.size, `${w}×${h}：系统设了「减少动态效果」，点开、收着都直接到位`, [...动].join('、'));
};

const 打不了字 = async ({ p, check, 等, 重开, 框 }) => {
  await 重开('没开着');
  const 纸上 = await p.locator('.sheet').innerText();
  check(await 框.isHidden() && 纸上.split('没开着').length === 2, '总控没开着：只说一遍，打字的地方写着它来了能干什么', (await p.locator('.shut').innerText()).replace(/\s+/g, ' '));
  for (const 名 of ['等你点', '缺程序']) {
    const { 等什么 } = await 重开(名);
    check(await 框.isHidden() && (await p.locator('.shut span').textContent()) === 等什么, `${名}：打不了字，写着 ${等什么.slice(0, 12)}…`);
  }
  await 重开('没送到');
  const 请 = p.waitForRequest('**/api/boss/say'); await p.locator('.again').click();
  const 身 = (await 请).postDataJSON(); await 等('.turn[data-s="做完"]', '删掉旧截图');
  check(身.替 === '丙' && 身.说 === '删掉旧截图' && await p.locator('.miss').count() === 0, '点「再说一遍」：顶掉没送到的那条，不多出一条');
};

const 话很长 = async ({ p, 写, check, 等, 重开 }) => {
  await 重开('一起答');
  const 底下 = (们) => 们.slice(-2).map((x) => `${x.querySelectorAll('.ans').length} ${x.firstElementChild.textContent}`);
  const 两句 = await p.locator('.turn .it').evaluateAll(底下);
  check(两句[0] === '0 和下面那句一起答了。' && /^1 .*今天做成 2 件/.test(两句[1]), '连着问的两句一起答：答案只在后一句下面，前一句留一句话', 两句.join('｜'));
  await 重开('话很长');
  const 露 = await p.evaluate(() => {
    const o = document.querySelector('.turns'); return o.lastElementChild.getBoundingClientRect().top - o.getBoundingClientRect().top;
  });
  check(Math.abs(露 - 16) < 2, '它答得比一屏长：点开停在你问的那句，从头读起', `离顶 ${露}`);
  await p.locator('.full').click(); await p.locator('.turn:last-child summary').click(); await 停稳(p);
  const 展开 = await p.evaluate(量);
  check(!展开.length, '展开全部四千字、点开二十几步，也不出格', 展开.join('；'));
  const 名字 = decodeURIComponent(await p.locator('.turn:last-child a.who').first().getAttribute('href'));
  check(名字.endsWith('/办公楼/office.html#相册'), '答里提到的组带着小人，点了去它那一层', 名字);

  const 五十 = await 重开('五十件');
  await p.evaluate(() => { document.querySelector('.turns').scrollTop = 40; });
  写({ 总控: { ...五十, 件们: [...五十.件们.slice(1), 件('新来的', '', 0)] } });
  await 等('.turn', '它自己说的');
  check(await p.evaluate(() => document.querySelector('.turns').scrollTop) < 400, '往上翻着看的时候来了新的，不把你拽到底下');
};

// 派出去的人交了活，总控自己开口。上一段答得长，停在开头给你读着：不跟过去，也得让你知道下面有新的
const 下面有新的 = async ({ p, 写, check, 重开, 框 }) => {
  const 颗 = p.locator('.below'), 滚到 = () => p.evaluate(() => document.querySelector('.turns').scrollTop);
  const 长 = await 重开('话很长'), 原来 = await 滚到();
  check(await 颗.isHidden(), '答得比框长、没有别的新话：不冒「下面有新的」');
  const 新话 = [...长.件们, 件('醒了', '', 0)];
  写({ 总控: { ...长, 件们: 新话 } });
  await 颗.waitFor(); await 停稳(p);
  const 位置 = await p.evaluate(() => {
    const [r, 纸] = ['.below', '.sheet'].map((x) => document.querySelector(x).getBoundingClientRect());
    const 边上 = document.elementFromPoint(r.x + r.width / 2, r.y - 3)?.matches('.below'), 字宽 = r.width < 纸.width / 2; // 撑满一行也算居中，得另外量
    return [Math.round((r.left + r.right - 纸.left - 纸.right) / 2), Math.round(纸.bottom - r.bottom), 边上, 字宽].join();
  });
  check(await 滚到() === 原来 && 位置 === '0,12,true,true', '总控自己又说了：你读着的不挪，底下正中冒一颗「下面有新的」，只有字那么宽，边上多 4 也点得到', 位置);
  await 颗.click();
  const 露全了 = await p.waitForFunction(() => {
    const [r, 段] = ['.turn:last-child', '.turns'].map((x) => document.querySelector(x).getBoundingClientRect()); return r.top >= 段.top && r.bottom <= 段.bottom;
  }, null, { timeout: 10000 }).then(() => true, () => false);
  check(露全了 && await 颗.isHidden() && await 框.evaluate((x) => x === document.activeElement), '点一下就滚过去，那颗收走，接着就能打字');
  await p.keyboard.press('Escape');
  写({ 总控: { ...长, 件们: [...新话, 件('又醒了', '', 0)] } });
  await p.locator('.turn').nth(新话.length).waitFor({ state: 'attached' });
  await p.keyboard.press('/'); await 停稳(p);
  check(await 颗.isHidden(), '收着的时候来的，一点开就在眼前，不用再冒');
  await p.evaluate(() => { const 段 = document.querySelector('.turns'); 段.style.cssText = `flex: none; height: ${段.lastElementChild.offsetHeight + 10}px`; });
  await p.keyboard.press('Escape'); await p.keyboard.press('/'); await 停稳(p);
  const 头 = await p.evaluate(() => ['.turn:last-child', '.turns'].map((x) => document.querySelector(x).getBoundingClientRect().top).reduce((甲, 乙) => 甲 - 乙));
  check(Math.abs(头 - 16) < 2, '框只比那句高十个像素：从头一行露起，不切掉它', `离顶 ${头}`);
};

// 后台只给名字，长什么样由画面认：漏了这一步，一派人，整段对话都画不出来
const 派了人 = async ({ p, check, 重开 }) => {
  const { 窗 } = (await 重开('派了人')).件们.at(-1);
  const 画的 = await p.locator('.turn:last-child .crew i').evaluateAll((们) => 们.map((i) => `${i.textContent} ${i.querySelector('img').naturalWidth > 0}`));
  check(画的.join() === '小禾 true,小满 true', '派了两个人：那句话下面画得出两个小人和名字', 画的.join());
  // GitHub 的机器没有显卡，拍出来的小人都是白片，比图片比不出是谁：比认成了哪个样子
  const [认的, 早会上] = await p.evaluate(async ({ 项目, 全名 }) => {
    const 拿 = (x) => import(new URL(`../${x}`, location.href).href);
    const [{ subscribe, looksOf }, { 真总控 }] = await Promise.all(['办公楼/office/feed.js', '零件/跟总控说/共用/真总控.js'].map(拿));
    const 快照 = await new Promise((好) => { subscribe(好); });
    return [真总控().看().件们.at(-1).窗.map((w) => w.样.join()), looksOf(快照.组.find((g) => g.名 === 项目)).get(全名).join()];
  }, 窗[0]);
  check(认的[0] === 早会上 && 认的[1] !== 早会上, '在岗的那位，和早会上是同一个小人', `${认的.join('；')}，早会上 ${早会上}`);
};

const 由谁当 = async ({ p, 写, check, 等, 重开 }) => {
  const 头回 = await 重开('第一次');
  await p.locator('.role .now').click(); await 停稳(p);
  const 全 = await p.evaluate(() => {
    const 单 = document.querySelector('.role-menu'), r = 单.getBoundingClientRect(), 中 = r.left + r.width / 2;
    return [r.top + 8, r.bottom - 8].every((y) => 单.contains(document.elementFromPoint(中, y)));
  });
  check(全, '还没说过话，纸很矮：「由谁当」的单子不被切掉');
  await p.locator('[data-m="Haiku"]').click(); await 等('.role-menu p', '换成 Haiku');
  check((await p.locator('.role .now').textContent()).startsWith('下次'), '换成 Haiku：写着下次开它时换');
  await p.setViewportSize({ width: 1440, height: 900 });
  写({ 总控: { ...头回, 件们: 样子.at(-1).摆.件们 } }); await 等('.turn', '细说一下'); await 停稳(p);
  check(await p.evaluate(() => document.querySelector('.role-menu').getBoundingClientRect().top) >= 8, '单子开着时来了长长一段话：单子跟着换个方向弹，不跑出窗口');
  await p.evaluate(() => { window.__办公室.筒.开(false); window.__办公室.筒.开(true); });
  check(await p.locator('.role-menu').isHidden(), '收起话筒，单子也收了：再点开不会还摊着');
};

// 在会场里打开一件事来答：面板一直铺到窗口底，「提交给 AI」就在话筒那一带。话筒沉到窗口底下让开，要用时按斜杠照样叫得出来
const 答题时 = async ({ p, 会, 台上, check, 筒 }) => {
  await 会.locator('#content .card').first().waitFor({ timeout: 30000 }); await 停稳(p);
  const 看 = () => p.evaluate(() => {
    const 筒 = document.querySelector('.mic'), r = 筒.getBoundingClientRect(), 看得见 = getComputedStyle(筒).visibility === 'visible';
    return 看得见 && r.top >= 0 && r.bottom <= innerHeight ? `站在 ${Math.round(r.left)},${Math.round(r.bottom)}` : !看得见 && r.top >= innerHeight ? '沉下去了' : '半露着';
  });
  const 原来 = await 看(), 走 = [];
  const 等样 = async (要开着题) => { // 题开、关了，话隔一层捎出来，等话筒动完再看
    await p.waitForFunction((要) => document.querySelector('.mic').hasAttribute('data-aside') === 要, 要开着题, { timeout: 5000 }).catch(() => {});
    await 停稳(p); 走.push(await 看());
  };
  const 点查看 = () => 台上('(m.look(m.waits.order[0]), 1)'); // 顶上那一叠最前面那张的「查看」
  await 点查看();
  await 等样(true);
  const 题 = await 会.locator('.answer').boundingBox(), 占着 = await 台上('!!m.answer.current');
  await p.keyboard.press('/'); await 停稳(p); 走.push((await 看()).startsWith('站在') ? '叫出来了' : '没出来');
  await p.keyboard.press('Escape'); await 等样(true);
  await p.keyboard.press('Escape'); await 等样(false);
  check(占着 && 走.join() === `沉下去了,叫出来了,沉下去了,${原来}`, '开着一件事来答：话筒沉下去让开；按斜杠叫得出来，收起又沉回去；关了题它回到原处', `${原来} → ${走.join(' → ')}`);
  await p.keyboard.press('Escape'); await 会.locator('#content[data-mode="all"]').waitFor();
  await p.setViewportSize({ width: 980, height: 1250 }); await 停稳(p);
  const 底下 = await 看();
  await 点查看(); await 会.locator('.answer').waitFor(); await p.waitForTimeout(400); await 停稳(p);
  check(await 看() === 底下 && await 筒.isVisible(), '上下排时话筒站在标签那一条里，本来就不挡着：开着题也不动', `${底下} → ${await 看()}；题 ${JSON.stringify(题)}`);
};

const 翻册子 = async ({ p, check, 断开, 态, 开, 摆上 }) => {
  await 摆上('话很长');
  const 挤 = [], 退 = [];
  for (const 号 of ['动态', '用量', '早会']) {
    await p.evaluate((x) => window.__办公室.去(x), 号);
    for (const 开着 of [true, false]) {
      await 开(开着);
      挤.push(...(await p.evaluate(量)).map((x) => `${号} ${x}`));
      if (拍到 && 号 === '动态') await p.screenshot({ path: `${拍到}/翻到动态-${开着 ? '点开' : '收着'}-1440.jpg`, quality: 82 });
    }
  }
  check(!挤.length, '册子翻到哪一页，话筒都站在会场正中，点开不压到册子', 挤.join('；'));
  await p.evaluate(() => window.__办公室.去('用量')); await 开(true);
  for (let i = 0; i < 2; i++) { await p.keyboard.press('Escape'); 退.push(await p.evaluate(() => `${window.__办公室.现} ${window.__办公室.筒.开着() ? '开着' : '收着'}`)); }
  check(退.join() === '用量 收着,早会 收着', '右边翻着别的、话筒又开着：按一次 Esc 只收话筒，再按一次才收右边', 退.join('，'));

  断开(); await 态('断了');
  check(await p.locator('.send').isDisabled(), '和看板断开了：话筒上写着，这会儿发不出去');
  if (拍到) for (const [width, height] of 窗们) {
    await p.setViewportSize({ width, height }); await 开(true);
    await p.screenshot({ path: `${拍到}/断开了-点开-${width}.jpg`, quality: 82 });
  }
};

const 少动 = { 间: { reducedMotion: 'reduce' } };
await 走几段({ // 久的写在前面
  '嵌着的几块': 段(1, 嵌着的几块, { 整页: true }),
  混进来的: 段(1, 混进来的, { 整页: true, 许错: true }),
  答题时: 段(1, 答题时, { 整页: true }),
  ...Object.fromEntries(窗们.map(([w, h], i) => [`每样都摆：${w}×${h}`, 段(i, 每样都摆, 少动)])),
  翻册子: 段(1, 翻册子),
  说一句: 段(1, 说一句, { 许错: true }),
  话很长: 段(3, 话很长),
  打不了字: 段(3, 打不了字),
  由谁当: 段(3, 由谁当),
  派了人: 段(1, 派了人),
  下面有新的: 段(3, 下面有新的),
  打了一半: 段(1, 打了一半),
  收着时答完: 段(1, 收着时答完),
  打开收起: 段(1, 打开收起),
}, { 同时: 8 });
