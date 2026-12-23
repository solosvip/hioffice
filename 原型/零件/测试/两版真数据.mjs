// 右下角「标准 / 极简」那个开关（工单 35）：拨到极简，小人全收走、左边铺满长河；拨回来，小人落回座位；拨在哪边记得住。
// node 原型/零件/测试/两版真数据.mjs（要先装浏览器控制工具，见 README；工具/跑检查.sh 的「走查两版」会跑它）
import { 开场, 样例, 里面, 框在 } from './走查底子.mjs';

const { b, 网址, 写, check, 断开, 收拾, 结账 } = await 开场(样例), 错 = [];
const 大 = { width: 1951, height: 1308 };
const 场 = '#scene iframe', 河框 = 'iframe[title="每个项目走到哪了"]';
try {
  const p = await b.newPage({ viewport: 大 });
  p.on('pageerror', (e) => 错.push(e.message));
  p.on('response', (r) => { if (r.status() >= 400) 错.push(`${r.status()} ${decodeURI(r.url())}`); });
  const 会 = p.frameLocator(场), 河 = 会.frameLocator(河框);
  const 拨 = (版) => p.locator(`#mode button[data-mode="${版}"]`).click();
  const 标签们 = () => p.locator('#tabs [role="tab"]:not([hidden])').evaluateAll((们) => 们.map((x) => x.id.slice(4)).join());
  const 方 = (选) => p.locator(选).evaluate((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(); });
  const 台上 = (取) => p.locator(场).evaluate((框, 取) => new Function('m', `return ${取}`)(框.contentWindow.__m), 取);
  const 等到 = async (选, 几, 多久 = 15000) => { // 等到正好有几个；到时候还不是，就照实说现在几个
    const 到 = Date.now() + 多久;
    while (await 选.count() !== 几 && Date.now() < 到) await p.waitForTimeout(50);
    return 选.count();
  };
  const 左边 = async () => `画布 ${await 会.locator('#people canvas').count()}，长河 ${await 会.locator(河框).count()}，层 ${await 会.locator('.look-layer').count()}`;

  // —— 头一回打开是标准；拨到极简 ——
  await p.goto(网址);
  await 会.locator('#people canvas').waitFor({ timeout: 30000 });
  check(await p.locator('#mode').getAttribute('data-on') === '标准' && await 标签们() === '早会,动态,用量,出问题,定时', '头一回打开是标准：五张标签', await 标签们());
  await 会.locator('#content .card').first().waitFor();
  await 拨('极简');
  await 河.locator('.lane').first().waitFor({ timeout: 30000 });
  await 等到(会.locator('.look-layer'), 1);
  check(await 左边() === '画布 0，长河 1，层 1', '拨到极简：3D 那一套整个收走，换成长河', await 左边());
  check(await 标签们() === '早会,用量,出问题,定时', '「动态」就在左边铺着，标签剩四张', await 标签们());
  check(!(await 会.locator('.waits').isVisible()), '顶上那一叠不摆了：在等你的写在侧栏里');

  const 顶上数 = () => 河.locator('.nums li').evaluateAll((们) => 们.map((x) => x.lastChild.textContent).join());
  check(await 顶上数() === '做完了', '长河顶上只写今天做完几件：几件在等你、定了几件右边写着，不摆两个对不上的数', await 顶上数());
  await 河.locator('#prev').click();
  check(await 顶上数() === '你定了,做完了', '翻到前一天：那天你定了几件、做完几件都写', await 顶上数());
  await 河.locator('#next').click();

  // —— 右边翻来翻去，左边一点不动 ——
  const 侧 = await 会.locator('#content').evaluate((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(); });
  const 量左 = () => 会.locator(河框).evaluate((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(); });
  const 原来 = await 量左(), 动过 = [], 宽了 = [], 有脸 = [];
  for (const 号 of ['用量', '出问题', '定时']) {
    await p.locator(`#tab-${号}`).click();
    await 里面(p, 号).locator('.card').first().waitFor({ timeout: 30000 });
    await p.waitForTimeout(700);
    if (await 量左() !== 原来) 动过.push(`${号} ${await 量左()}`);
    if (await 方('#leaf') !== 侧) 宽了.push(`${号} ${await 方('#leaf')}`);
    const 横 = await p.locator(框在(号)).evaluate((框) => 框.contentDocument.documentElement.scrollWidth - 框.clientWidth);
    if (横 > 0) 宽了.push(`${号} 横着多出 ${横}`);
    if (await 里面(p, 号).locator('.face').evaluateAll((们) => 们.some((e) => e.getClientRects().length))) 有脸.push(号);
  }
  if (await 河.locator('.face').evaluateAll((们) => 们.some((e) => e.getClientRects().length))) 有脸.push('长河');
  check(!动过.length, '翻到用量、出问题、定时：左边的长河一点不动', 动过.join('；') || 原来);
  check(!宽了.length, '那三页和侧栏一样宽、一样高，里面不横着多出来', 宽了.join('；') || 侧);
  check(!有脸.length, '哪一页都没有小人头像', 有脸.join('、'));

  // —— 键盘照剩下的四张数；Esc 回来 ——
  await p.keyboard.press('Escape'); await p.keyboard.press('2');
  const 二 = await p.evaluate(() => window.__办公室.现);
  await p.keyboard.press('Escape');
  check(二 === '用量' && await p.evaluate(() => window.__办公室.现) === '早会', '按 2 是第二张标签「用量」，Esc 回「进行中」', 二);

  // —— 点侧栏、点长河 ——
  await p.waitForTimeout(500);
  const 等的 = await 会.locator('#content .card').first().getAttribute('data-id'); // 侧栏头一段就是在等你的
  await 会.locator(`#content .card[data-id="${等的}"] .c-open`).click();
  const 开着 = await 台上('[m.answer?.current ?? "没开", m.waits.order[0], m.side.current].join()');
  const [哪件, , 哪组] = 开着.split(',');
  check(哪组 === 等的 && await 台上(`m.model.waits.some((w) => w.id === "${哪件}" && w.group === "${等的}")`), '点侧栏里在等你的一组：那件事直接在左边打开', 开着);
  await p.keyboard.press('Escape');
  check(await 台上('m.answer?.current ?? "关了"') === '关了', 'Esc 先关掉那件事');
  await p.keyboard.press('Escape');
  await 会.locator('#content[data-mode="all"]').waitFor();
  const 道 = 河.locator('.lane').nth(1), 哪条 = await 道.getAttribute('data-name');
  await 道.locator('.water').click({ position: { x: 4, y: 4 } });
  await 会.locator('#content[data-mode="group"]').waitFor();
  check((await 会.locator('#content h2').innerText()).startsWith(哪条), '点长河里的一条：右边换成那个项目', 哪条);
  const 圈着 = await 河.locator('.lane[data-on]').evaluateAll((们) => 们.map((x) => x.dataset.name).join()), 路 = await 河.locator('.route h3').innerText();
  check(圈着 === 哪条 && 路.startsWith(哪条), '左边圈着的、下面路线图说的也是它，没开进度的照实说一句', `${圈着} · ${路.replace(/\s+/g, ' ')}`);
  await p.keyboard.press('Escape');
  await 会.locator('#content[data-mode="all"]').waitFor();
  const 卡 = 会.locator('#content .card', { hasText: 哪条 }).first();
  await 卡.hover();
  check(await 等到(河.locator(`.lane[data-name="${哪条}"][data-eager]`), 1) === 1, '指着侧栏里的一张卡：左边那条河亮一下', 哪条);

  // —— 记得住 ——
  await p.reload();
  await 河.locator('.lane').first().waitFor({ timeout: 30000 });
  check(await p.locator('#mode').getAttribute('data-on') === '极简' && await 会.locator('#people canvas').count() === 0, '关掉再开：还是极简，3D 那一套从头到尾没装', await 左边());
  await p.goto(`${网址}#${encodeURIComponent('动态')}`); await p.reload();
  await 河.locator('.lane').first().waitFor({ timeout: 30000 });
  check(await p.evaluate(() => window.__办公室.现) === '早会', '极简时带着「#动态」打开：落在「进行中」，不翻到一页没有标签的', await p.evaluate(() => window.__办公室.现));

  // —— 各种窗口大小 ——
  for (const [w, h] of [[1951, 1308], [1440, 900], [960, 640], [900, 1250], [640, 900]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(700);
    const 位 = await p.evaluate(() => {
      const 们 = Object.fromEntries(['mode', 'tabs'].map((x) => [x, document.getElementById(x).getBoundingClientRect()])), { mode: m, tabs: t } = 们;
      const 内 = document.querySelector('#scene iframe').contentDocument, 侧 = 内.getElementById('content').getBoundingClientRect();
      const 碰 = (a, c) => a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom;
      return { 碰: 碰(m, t) || 碰(m, 侧), 出: m.right > innerWidth || m.bottom > innerHeight || m.width < 40, 底: innerHeight - m.bottom, 右: innerWidth - m.right };
    });
    const 量 = await 会.locator(河框).evaluate((框) => {
      const d = 框.contentDocument.documentElement, 卷 = 框.parentNode, 末 = 框.contentDocument.querySelector('.route').getBoundingClientRect();
      卷.scrollTop = 1e6;
      const 底 = 框.getBoundingClientRect().top + 末.bottom, 出 = 底 - 卷.getBoundingClientRect().bottom;
      卷.scrollTop = 0;
      return { 横: d.scrollWidth - 框.clientWidth, 切: d.scrollHeight - 框.offsetHeight, 出: Math.round(出) };
    });
    check(!位.碰 && !位.出, `${w}×${h}：开关整个在窗口里，不压标签和侧栏`, `离底 ${位.底}，离右 ${位.右}`);
    check(量.横 <= 0 && 量.切 <= 0 && 量.出 <= 0, `${w}×${h}：长河不横着多出来，滚到底看得全`, JSON.stringify(量));
  }

  // —— 段多件多的项目：路线图整个待在卡片里，再窄就横着滑、先露出走到的那一段；「现在」和「前面」一样高，竖线从它正中垂下来 ——
  const 十段 = [36, 26, 41, 184, 26, 28, 46, 40, 62, 22].map((几件, i) => ({
    名: `第${'一二三四五六七八九十'[i]}段事`, 态: i < 6 ? '做完' : i === 6 ? '在做' : '等你',
    件: Array.from({ length: 几件 }, (_, k) => ({ 名: `第 ${k} 件`, 态: i < 6 || k % 7 ? '做完' : '等你', 完: null })),
  }));
  写({ ...样例, 日记: { ...样例.日记, 印: '十段', 进度: { ...样例.日记.进度, 相册: 十段 } } });
  await 河.locator('.segs i').nth(9).waitFor({ timeout: 30000 });
  await 河.locator('.lane[data-name="相册"] .who').click();
  await 河.locator('.route li').nth(9).waitFor();
  for (const [w, h] of [[1951, 1308], [1573, 1304], [1440, 900], [960, 640]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(700);
    const 量 = await 会.locator(河框).evaluate((框) => {
      const q = (选) => 框.contentDocument.querySelector(选), r = (选) => q(选).getBoundingClientRect();
      const 横中 = (x) => x.left + x.width / 2, 竖中 = (x) => x.top + x.height / 2;
      const 路 = q('.route ol'), 框内 = r('.route ol'), 在做 = r('.route li[data-s="在做"] .stop'), 囊 = r('.now span'), 前 = r('.next');
      const 偏 = [...路.children].map((li) => 横中(li.querySelector('.pile').getBoundingClientRect()) - 横中(li.querySelector('.stop').getBoundingClientRect()));
      return {
        出卡: Math.round(框内.right - r('.route').right), 要滑: 路.scrollWidth - 路.clientWidth, 露着: 在做.left > 框内.left && 在做.right < 框内.right,
        偏: Math.max(...偏.map(Math.abs)), 高低: 竖中(囊) - 竖中(前), 线偏: 横中(囊) - 横中(r('.now')), 离前面: 前.left - 囊.right,
      };
    });
    check(量.出卡 <= 0 && 量.露着 && 量.偏 < 0.5 && (w < 1440 || !量.要滑), `${w}×${h}：十段的路线图不出卡片，走到的那段看得见，方块正对圆圈`, JSON.stringify(量));
    check(!量.高低 && !量.线偏 && 量.离前面 === 8, `${w}×${h}：「现在」和「前面」在一行上，骑在竖线正中`);
  }
  await p.setViewportSize(大);

  // —— 断开了照实说 ——
  写({ 连上: false, 日记: { ...样例.日记, 连上: false, 印: '断' } });
  await 河.locator('.off:not([hidden])', { hasText: '连不上问答台' }).waitFor({ timeout: 30000 });
  check(await 河.locator('.fish[data-st="wait"]').count() === 0, '连不上问答台：左边照实说，不留旧的在等你');
  写(样例);
  await 河.locator('.off').waitFor({ state: 'hidden', timeout: 30000 });

  // —— 拨回标准：键盘也能拨 ——
  await 会.locator('body').evaluate(() => { // 一帧一帧记：顶上那一叠有多实、左边是不是还只有旧的
    window.__帧 = [];
    const 完 = performance.now() + 5000;
    const 记 = () => {
      const 叠 = getComputedStyle(document.querySelector('.waits'));
      window.__帧.push([叠.visibility === 'visible' ? Number(叠.opacity) : 0, !document.querySelector('#people canvas')]);
      if (performance.now() < 完) requestAnimationFrame(记);
    };
    requestAnimationFrame(记);
  });
  await p.locator('#mode button[aria-checked="true"]').focus();
  await p.keyboard.press('ArrowUp');
  await 会.locator('#people canvas').waitFor({ timeout: 30000 });
  await 等到(会.locator('.look-layer'), 1);
  check(await 左边() === '画布 1，长河 0，层 1' && await 标签们() === '早会,动态,用量,出问题,定时', '拨回标准（按上箭头）：小人回来，长河收走，五张标签', `${await 左边()}；${await 标签们()}`);
  check(await 会.locator('.waits').isVisible(), '顶上那一叠也回来了');
  const 帧 = await 会.locator('body').evaluate(() => window.__帧), 早 = 帧.filter(([实, 还是旧的]) => 实 && 还是旧的).length;
  check(!早 && 帧.some(([实]) => 实 > 0 && 实 < 1), '小人搭好了那一叠才淡进来，不先压在左边第一行上', `早了 ${早} 帧，一共 ${帧.length} 帧`);
  check(await p.evaluate(() => localStorage.getItem('hioffice.版')) === '标准', '拨回标准也记住');
  // 连着快拨：还在淡的、还在装的都算上，停在哪边就是哪边，旧的一样不留
  for (const [几下, 停在, 该是] of [[5, '极简', '画布 0，长河 1，层 1'], [5, '标准', '画布 1，长河 0，层 1']]) {
    for (let i = 几下; i > 0; i--) { await 拨(i % 2 ? 停在 : 停在 === '极简' ? '标准' : '极简'); await p.waitForTimeout(i * 40); }
    await p.waitForTimeout(600);
    await 等到(会.locator('.look-layer'), 1);
    check(await 左边() === 该是 && await p.locator('#mode').getAttribute('data-on') === 停在, `连着快拨 ${几下} 下停在${停在}：左边就是${停在}，旧的不留`, await 左边());
  }
  await p.locator('#tab-动态').click();
  await 里面(p, '动态').locator('.lane .face').first().waitFor({ timeout: 30000 });
  check(true, '标准版「动态」那页的小人头像还在');
  断开();
  check(!错.length, '全程没有报错', 错.join('；'));
} finally { await 收拾(); }
结账();
