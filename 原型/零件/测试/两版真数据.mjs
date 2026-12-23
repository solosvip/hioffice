// 「标准 / 极简」两版（工单 35、37）：拨右下角的开关、点「动态」、按 2 都是换到极简——小人全收走，左边铺满长河，那张标签也收起来；
// 拨回来，小人落回座位。两版的右边一模一样，都站在早会侧栏那块玻璃上，翻来翻去左边一点不动。拨在哪边记得住。
// node 原型/零件/测试/两版真数据.mjs（要先装浏览器控制工具，见 README；工具/跑检查.sh 的「走查两版」会跑它）
import { 开场, 样例, 里面, 框在, 场框 as 场, 河框, 停稳 } from './走查底子.mjs';

const { b, 网址, 写, check, 断开, 收拾, 结账 } = await 开场(样例), 错 = [];
const 大 = { width: 1951, height: 1308 }, 三页 = ['用量', '出问题', '定时'];
try {
  const p = await b.newPage({ viewport: 大 });
  p.on('pageerror', (e) => 错.push(e.message));
  p.on('response', (r) => { if (r.status() >= 400) 错.push(`${r.status()} ${decodeURI(r.url())}`); });
  const 会 = p.frameLocator(场), 河 = 里面(p, '动态');
  const 拨 = (版) => p.locator(`#mode button[data-mode="${版}"]`).click();
  const 标签们 = () => p.locator('#tabs .tab').evaluateAll((们) => 们.filter((x) => getComputedStyle(x).visibility === 'visible').map((x) => x.id.slice(4)).join());
  const 方 = (哪) => 哪.evaluate((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(); });
  const 在哪版 = () => p.locator('#mode').getAttribute('data-on'), 翻在 = () => p.evaluate(() => window.__办公室.现);
  const 台上 = (取) => p.locator(场).evaluate((框, 取) => new Function('m', `return ${取}`)(框.contentWindow.__m), 取);
  const 等到 = async (选, 几, 多久 = 15000) => { // 等到正好有几个；到时候还不是，就照实说现在几个
    const 到 = Date.now() + 多久;
    while (await 选.count() !== 几 && Date.now() < 到) await p.waitForTimeout(50);
    return 选.count();
  };
  const 左边 = async () => `画布 ${await 会.locator('#people canvas').count()}，长河 ${await 会.locator(河框).count()}，层 ${await 会.locator('.look-layer').count()}`;

  const 到极简 = async () => { await 河.locator('.lane').first().waitFor({ timeout: 30000 }); await 等到(会.locator('.look-layer'), 1); };
  const 到标准 = async () => { await 会.locator('#people canvas').waitFor({ timeout: 30000 }); await 等到(会.locator('.look-layer'), 1); };
  // 三页挨个翻一遍，记下右边每样东西在哪、有没有不对的；取左：左边现在什么样，翻完一页就再看一眼
  async function 翻三页(取左) {
    const 原来 = await 取左(), 在 = {}, 不对 = [];
    for (const 号 of 三页) {
      await p.locator(`#tab-${号}`).click();
      await 里面(p, 号).locator('.card').first().waitFor({ timeout: 30000 });
      await 停稳(p);
      const 里 = await 框在(p, 号).evaluate((框) => {
        const d = 框.contentDocument, 看得见 = (e) => e.getClientRects().length, 圆 = (r) => [r.x, r.y, r.width, r.height].map(Math.round).join();
        return { 框: 圆(框.getBoundingClientRect()), 卡: [...d.querySelectorAll('.card')].map((e) => 圆(e.getBoundingClientRect())).join(' '),
          横: d.documentElement.scrollWidth - 框.clientWidth, 脸: [...d.querySelectorAll('.face')].some(看得见) };
      });
      在[号] = [await 方(p.locator('#leaf')), 里.框, 里.卡].join(' | ');
      if (里.横 > 0) 不对.push(`${号} 横着多出 ${里.横}`);
      if (里.脸) 不对.push(`${号} 有小人头像`);
      if (await 取左() !== 原来) 不对.push(`${号} 左边动了 ${原来} → ${await 取左()}`);
    }
    await p.keyboard.press('Escape');
    return { 在, 不对 };
  }

  // —— 头一回打开是标准：右边翻来翻去，会场一点不动 ——
  await p.goto(网址);
  await 会.locator('#people canvas').waitFor({ timeout: 30000 });
  check(await 在哪版() === '标准' && await 标签们() === '早会,动态,用量,出问题,定时', '头一回打开是标准：五张标签', await 标签们());
  await 会.locator('#content .card').first().waitFor();
  await 停稳(p);
  const 镜头 = () => 台上('[m.meeting.stage.renderer.domElement.clientWidth, ...m.meeting.stage.camera.position.toArray().map((x) => x.toFixed(3))].join()');
  const 侧 = await 会.locator('#content').evaluate((e) => { // 侧栏那块玻璃，去掉边上那圈亮线
    const r = e.getBoundingClientRect();
    return [r.x + 1, r.y + 1, r.width - 2, r.height - 2].map(Math.round).join();
  });
  const 标准的 = await 翻三页(镜头);
  check(!标准的.不对.length, '标准：翻到用量、出问题、定时，会场不变窄、镜头不动，也没有小人头像、不横着多出来', 标准的.不对.join('；'));
  check(三页.every((号) => 标准的.在[号].startsWith(侧)), '那三页正好站在侧栏那块玻璃里，一像素不差', `${侧} · ${标准的.在.用量}`);

  // —— 点「动态」就是换到极简 ——
  const 动态签 = p.locator('#tab-动态');
  await p.locator('#tab-定时').click();
  await 会.locator('body').evaluate(() => { // 一帧一帧记：左边最实的那一层有多实
    window.__实 = [];
    const 记 = () => {
      const 们 = [...document.querySelectorAll('.look-layer')].map((e) => Number(getComputedStyle(e).opacity));
      window.__实.push(Math.max(0, ...们));
      if (!window.__够了) requestAnimationFrame(记);
    };
    requestAnimationFrame(记);
  });
  await 动态签.dblclick(); // 连点两下：第二下不能落到顶上来的「用量」上
  check(await 在哪版() === '极简' && await 翻在() === '早会', '点「动态」：开关滑到「极简」，右边回「进行中」；手快连点两下也不会误开「用量」', `${await 在哪版()} ${await 翻在()}`);
  await 到极简();
  const 实 = await 会.locator('body').evaluate(() => { window.__够了 = true; return window.__实; });
  check(Math.min(...实) >= 0.4, '换过去的时候左边一刻也不空：旧的还在，新的才盖上来', `${实.length} 帧里最淡的一帧 ${Math.min(...实).toFixed(2)}`);
  check(await 左边() === '画布 0，长河 1，层 1', '小人那一套 3D 整个收走，换成长河', await 左边());
  await 停稳(p);
  check(await 标签们() === '早会,用量,出问题,定时', '「动态」就在左边铺着，标签剩四张', await 标签们());
  check(await p.evaluate(() => document.getElementById('tab-动态').inert), '收起来的那张，键盘和读屏也走不到');
  check(!(await 会.locator('.waits').isVisible()), '顶上那一叠不摆了：在等你的写在侧栏里');

  const 顶上数 = () => 河.locator('.nums li').evaluateAll((们) => 们.map((x) => x.lastChild.textContent).join());
  check(await 顶上数() === '做完了', '长河顶上只写今天做完几件：几件在等你、定了几件右边写着，不摆两个对不上的数', await 顶上数());
  await 河.locator('#prev').click();
  check(await 顶上数() === '你定了,做完了', '翻到前一天：那天你定了几件、做完几件都写', await 顶上数());
  await 河.locator('#next').click();

  // —— 右边翻来翻去，长河一点不动；和标准那版一像素不差 ——
  const 极简的 = await 翻三页(() => 方(框在(p, '动态')));
  if (await 河.locator('.face').evaluateAll((们) => 们.some((e) => e.getClientRects().length))) 极简的.不对.push('长河有小人头像');
  check(!极简的.不对.length, '极简：翻到用量、出问题、定时，长河一点不动，哪一页都没有小人头像', 极简的.不对.join('；'));
  const 两样的 = 三页.filter((号) => 极简的.在[号] !== 标准的.在[号]);
  check(!两样的.length, '两版的右边一模一样：玻璃、里面那一页、每张白卡片都在同一个地方', 两样的.map((号) => `${号} ${标准的.在[号]} → ${极简的.在[号]}`).join('；'));

  // —— 键盘照剩下的四张数；Esc 回来 ——
  await p.keyboard.press('2');
  const 二 = await 翻在();
  await p.keyboard.press('Escape');
  check(二 === '用量' && await 翻在() === '早会', '按 2 是第二张标签「用量」，Esc 回「进行中」', 二);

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
  check(await 在哪版() === '极简' && await 会.locator('#people canvas').count() === 0, '关掉再开：还是极简，3D 那一套从头到尾没装', await 左边());
  await p.evaluate(() => localStorage.setItem('hioffice.版', '标准'));
  await p.goto(`${网址}#${encodeURIComponent('动态')}`); await p.reload();
  await 河.locator('.lane').first().waitFor({ timeout: 30000 });
  const 带着井号 = [await 在哪版(), await 翻在(), await 会.locator('#people canvas').count(), await p.evaluate(() => localStorage.getItem('hioffice.版'))].join();
  check(带着井号 === '极简,早会,0,极简', '网址带着「#动态」打开：直接是极简，右边是「进行中」，也记住', 带着井号);
  await p.goto(网址);
  await 河.locator('.lane').first().waitFor({ timeout: 30000 });

  // —— 各种窗口大小 ——
  for (const [w, h] of [[1951, 1308], [1573, 1304], [1440, 900], [960, 640], [900, 1250], [640, 900], [390, 844]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.waitForTimeout(700);
    const 位 = await p.evaluate(() => {
      const 方 = (e) => e.getBoundingClientRect(), 碰 = (a, c) => a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom;
      const 开关 = 方(document.getElementById('mode')), 侧 = 方(document.querySelector('#scene iframe').contentDocument.getElementById('content'));
      const 签们 = [...document.querySelectorAll('.tab:not([data-away])')], 签 = 签们.map(方), 竖 = 签[1].top > 签[0].top + 9;
      const 隔 = new Set(签.slice(1).map((r, i) => Math.round(竖 ? r.top - 签[i].bottom : r.left - 签[i].right))); // 收走一张，剩下的合拢了没有
      const 歪 = 签们.filter((张, i) => { // 名字和件数都在自己那张标签里，横排时踩着同一条中线
        const 字 = [...张.querySelectorAll('.name b, .n[data-on]')].map(方), 框 = 签[i];
        return 字.some((r) => r.top < 框.top + 4 || r.bottom > 框.bottom - 4 || r.left < 框.left || r.right > 框.right)
          || (!竖 && 字.some((r) => Math.abs((r.top + r.bottom) / 2 - 框.top - 20) > 1));
      });
      return { 碰: 签.some((r) => 碰(开关, r)) || 碰(开关, 侧), 出: 开关.right > innerWidth || 开关.bottom > innerHeight || 开关.width < 40,
        底: innerHeight - 开关.bottom, 右: innerWidth - 开关.right, 隔: [...隔].join('、'), 歪: 歪.map((张) => 张.dataset.id).join('、') };
    });
    const 量 = await 会.locator(河框).evaluate((框) => {
      const d = 框.contentDocument.documentElement, 卷 = 框.parentNode, 末 = 框.contentDocument.querySelector('.route').getBoundingClientRect();
      卷.scrollTop = 1e6;
      const 底 = 框.getBoundingClientRect().top + 末.bottom, 出 = 底 - 卷.getBoundingClientRect().bottom;
      卷.scrollTop = 0;
      return { 横: d.scrollWidth - 框.clientWidth, 切: d.scrollHeight - 框.offsetHeight, 出: Math.round(出) };
    });
    check(!位.碰 && !位.出, `${w}×${h}：开关整个在窗口里，不压标签和侧栏`, `离底 ${位.底}，离右 ${位.右}`);
    check(位.隔 === '4' && !位.歪, `${w}×${h}：收走一张以后，剩下四张还是挨着，各隔 4；名字和件数都站在自己那张正中`, `隔 ${位.隔} ${位.歪}`);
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
  await p.locator('#tab-定时').click(); // 翻着别的页时拨，也要回「进行中」
  await p.locator('#mode button[aria-checked="true"]').focus();
  await p.keyboard.press('ArrowUp');
  await 到标准();
  check(await 左边() === '画布 1，长河 0，层 1' && await 标签们() === '早会,动态,用量,出问题,定时', '拨回标准（按上箭头）：小人回来，长河收走，五张标签', `${await 左边()}；${await 标签们()}`);
  check(await 会.locator('.waits').isVisible() && await 翻在() === '早会', '顶上那一叠也回来了，右边停在「进行中」', await 翻在());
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

  // —— 标签刚换过位置的那一下：鼠标底下、数字键上都已经是别的了，先不认 ——
  await p.waitForTimeout(400);
  const 手快 = await p.evaluate(() => { // 两下写在一起，谁的电脑慢都一样快
    const 按2 = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '2', bubbles: true }));
    按2(); 按2();
    document.getElementById('tab-用量').click();
    return [document.getElementById('mode').dataset.on, window.__办公室.现].join();
  });
  check(手快 === '极简,早会', '按 2 也是换到极简；紧跟着再按 2、再点标签，那一下不算', 手快);
  await p.waitForTimeout(400);
  await p.keyboard.press('2');
  check(await 翻在() === '用量', '过一会儿就照常认了', await 翻在());
  await 到极简();

  // —— 手机那么窄：五张标签都在时放不下开关，拨过去少了一张才放得下——得拨得回来 ——
  await p.setViewportSize({ width: 390, height: 844 });
  await 拨('标准');
  await 到标准();
  check(!(await p.locator('#mode').isVisible()) && await 标签们() === '早会,动态,用量,出问题,定时', '390 宽：标准时五张标签占满，不放开关', await 标签们());
  await 动态签.click();
  await 到极简();
  check(await p.locator('#mode').isVisible() && await 标签们() === '早会,用量,出问题,定时', '390 宽：点「动态」拨过去，开关站在空出来的地方，拨得回来', await 标签们());
  断开();
  check(!错.length, '全程没有报错', 错.join('；'));
} finally { await 收拾(); }
结账();
