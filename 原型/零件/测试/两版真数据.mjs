// 「标准 / 极简」两版（工单 35、37）：拨右下角的开关、点第二张标签、按 2 都是换左边——换到极简，小人全收走，左边铺满长河，第二张标签在原地
// 从「动态」换成「会场」；再换回来，小人落回座位。两版的右边一模一样，都站在早会侧栏那块玻璃上，五张标签一张不挪，翻来翻去左边一点不动。
// 拨在哪边记得住。左边铺满以后怎么摆，在 极简左边.mjs。
// node 原型/零件/测试/两版真数据.mjs（要先装浏览器控制工具，见 README；工具/跑检查.sh 的「走查两版」会跑它）
import { 走几段, 里面, 框在, 停稳, 到头, 两版 } from './走查底子.mjs';

const 三页 = ['用量', '出问题', '定时'], 标准时 = '进行中,动态,用量,出问题,定时', 极简时 = '进行中,会场,用量,出问题,定时'; // 后两样：五张标签上写着什么
const 方 = (哪) => 哪.evaluate((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(); });
const 记着的 = (p) => p.evaluate(() => localStorage.getItem('hioffice.版'));
// 左边报的一串数，差不到百分之一都算没动：镜头滑到离终点千分之二就停下，再取一次景会补上那一点，画面上差不到十分之一个像素
const 没动 = (甲, 乙) => 甲.split(',').every((x, i) => Math.abs(x - 乙.split(',')[i]) < 0.01);
// 三页挨个翻一遍，记下右边每样东西在哪、有没有不对的；取左：左边现在什么样，翻完一页就再看一眼
async function 翻三页(p, 取左) {
  const 原来 = await 取左(), 在 = {}, 不对 = [];
  for (const 号 of 三页) {
    await p.locator(`#tab-${号}`).click();
    await 里面(p, 号).locator('.card').first().waitFor({ timeout: 30000 });
    await 到头(p);
    const 里 = await 框在(p, 号).evaluate((框) => {
      const d = 框.contentDocument, 看得见 = (e) => e.getClientRects().length, 圆 = (r) => [r.x, r.y, r.width, r.height].map(Math.round).join();
      return { 框: 圆(框.getBoundingClientRect()), 卡: [...d.querySelectorAll('.card')].map((e) => 圆(e.getBoundingClientRect())).join(' '),
        横: d.documentElement.scrollWidth - 框.clientWidth, 脸: [...d.querySelectorAll('.face')].some(看得见) };
    });
    在[号] = [await 方(p.locator('#leaf')), 里.框, 里.卡].join(' | ');
    if (里.横 > 0) 不对.push(`${号} 横着多出 ${里.横}`);
    if (里.脸) 不对.push(`${号} 有小人头像`);
    const 这时 = await 取左();
    if (!没动(原来, 这时)) 不对.push(`${号} 左边动了 ${原来} → ${这时}`);
  }
  await p.keyboard.press('Escape');
  return { 在, 不对 };
}
// 连着快拨五下：还在淡的、还在装的都算上，停在哪边就是哪边，旧的一样不留
const 快拨 = (停在, 该是) => async ({ p, 会, 拨, 等到, 到极简, 到标准, 左边, 在哪版, check }) => {
  await (停在 === '极简' ? 到标准 : 到极简)(); // 从另一边、摆好了的时候拨起
  for (let i = 5; i > 0; i--) { await 拨(i % 2 ? 停在 : 停在 === '极简' ? '标准' : '极简'); await p.waitForTimeout(i * 40); }
  await p.waitForTimeout(600);
  await 等到(会.locator('.look-layer'), 1);
  check(await 左边() === 该是 && await 在哪版() === 停在, `连着快拨 5 下停在${停在}：左边就是${停在}，旧的不留`, await 左边());
};

// 分给两台时一台走单数段、一台走双数段：「翻来翻去」最久，和几段短的排在一台
await 走几段({
  // —— 两版各开一页，同时翻那三页，翻完再比：左边都一点不动，右边两版一像素不差 ——
  翻来翻去: async ({ p, 错, 会, 台上, 镜头停了, check }) => {
    const 先都翻一下 = async (页) => { // 三页趁左边在搭的时候一起装
      // 网页报「打开了」时这一页可能还没搭完：头像那份要先把 3D 装好才放行（零件/共用/头像.js）
      await 页.waitForFunction(() => window.__办公室);
      await 页.evaluate((三页) => { for (const 号 of [...三页, '早会']) window.__办公室.去(号); }, 三页);
    };
    const 标准一遍 = async () => {
      await 先都翻一下(p);
      await Promise.all(['#people canvas', '#content .card'].map((选) => 会.locator(选).first().waitFor({ timeout: 30000 })));
      await 到头(p); await 镜头停了();
      const 镜头 = () => 台上('[m.meeting.stage.renderer.domElement.clientWidth, ...m.meeting.stage.camera.position.toArray().map((x) => x.toFixed(3))].join()');
      const 侧 = await 会.locator('#content').evaluate((e) => { // 侧栏那块玻璃，去掉边上那圈亮线
        const r = e.getBoundingClientRect();
        return [r.x + 1, r.y + 1, r.width - 2, r.height - 2].map(Math.round).join();
      });
      return { 侧, ...await 翻三页(p, 镜头) };
    };
    const 极简一遍 = async () => {
      const 页 = await p.context().newPage(), 另 = 两版(页), 址 = new URL(p.url()); // 看板首页会跳一下，跳的时候丢掉 ? 后面的，用跳过去以后的
      页.on('pageerror', (e) => 错.push(e.message));
      址.search = '?版=极简';
      await 页.goto(址.href);
      await 先都翻一下(页);
      await 另.到极简(); await 到头(页);
      const 翻的 = await 翻三页(页, () => 方(框在(页, '动态')));
      if (await 另.河.locator('.face').evaluateAll((们) => 们.some((e) => e.getClientRects().length))) 翻的.不对.push('长河有小人头像');
      return 翻的;
    };
    const [标准的, 极简的] = await Promise.all([标准一遍(), 极简一遍()]);
    check(!标准的.不对.length, '标准：翻到用量、出问题、定时，会场不变窄、镜头不动，也没有小人头像、不横着多出来', 标准的.不对.join('；'));
    check(三页.every((号) => 标准的.在[号].startsWith(标准的.侧)), '那三页正好站在侧栏那块玻璃里，一像素不差', `${标准的.侧} · ${标准的.在.用量}`);
    check(!极简的.不对.length, '极简：翻到用量、出问题、定时，长河一点不动，哪一页都没有小人头像', 极简的.不对.join('；'));
    const 两样的 = 三页.filter((号) => 极简的.在[号] !== 标准的.在[号]);
    check(!两样的.length, '两版的右边一模一样：玻璃、里面那一页、每张白卡片都在同一个地方', 两样的.map((号) => `${号} ${标准的.在[号]} → ${极简的.在[号]}`).join('；'));
  },

  // —— 手机那么窄：站不下开关，点第二张标签来回换 ——
  手机那么窄: [{ 版: '极简', 大小: [390, 844] }, async ({ p, 到极简, 到标准, 标签们, check }) => {
    await 到极简();
    check(!(await p.locator('#mode').isVisible()), '390 宽：五张标签占满，不放开关');
    await p.locator('#tab-动态').click(); await 到标准(); await 到头(p);
    const 回来 = await 标签们();
    await p.locator('#tab-动态').click(); await 到极简(); await 到头(p);
    check(回来 === 标准时 && await 标签们() === 极简时, '390 宽：点第二张换回标准，再点又到极简', `${回来} → ${await 标签们()}`);
  }],

  // —— 记得住 ——
  关掉再开: async ({ p, 会, 河, 拨, 在哪版, 左边, check }) => {
    await 拨('极简');
    await p.reload();
    await 河.locator('.lane').first().waitFor({ timeout: 30000 });
    check(await 在哪版() === '极简' && await 会.locator('#people canvas').count() === 0, '关掉再开：还是极简，3D 那一套从头到尾没装', await 左边());
  },

  // —— 点「动态」就是换到极简；五张标签一张都不挪，数字键也不变 ——
  点动态: async ({ p, 会, 在哪版, 标签们, 签在, 翻在, 左边, 到极简, check }) => {
    await 会.locator('#people canvas').waitFor({ timeout: 30000 });
    check(await 在哪版() === '标准' && await 标签们() === 标准时, '头一回打开是标准：第二张标签写着「动态」', await 标签们());
    await p.locator('#tab-定时').click();
    const 定时在 = async () => { await 里面(p, '定时').locator('.card').first().waitFor({ timeout: 30000 }); await 到头(p); return 方(框在(p, '定时')); };
    const 换之前 = await 定时在(), 签 = await 签在();
    await p.evaluate(() => { // 一帧一帧记：五张标签站过哪些地方
      window.__站过 = new Set();
      const 在 = (x) => { const r = x.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].join(); };
      const 记 = () => {
        window.__站过.add([...document.querySelectorAll('#tabs .tab')].map(在).join(' '));
        if (!window.__够了) requestAnimationFrame(记);
      };
      记();
    });
    await 会.locator('body').evaluate(() => { // 一帧一帧记：左边最实的那一层有多实
      window.__实 = [];
      const 记 = () => {
        const 们 = [...document.querySelectorAll('.look-layer')].map((e) => Number(getComputedStyle(e).opacity));
        window.__实.push(Math.max(0, ...们));
        if (!window.__够了) requestAnimationFrame(记);
      };
      requestAnimationFrame(记);
    });
    await p.locator('#tab-动态').dblclick(); // 连点两下：只算一下，不能又换回去
    check(await 在哪版() === '极简' && await 翻在() === '早会', '点「动态」：开关滑到「极简」，右边回「进行中」；手快连点两下也只换一次', `${await 在哪版()} ${await 翻在()}`);
    await 到极简();
    const 实 = await 会.locator('body').evaluate(() => { window.__够了 = true; return window.__实; });
    check(Math.min(...实) >= 0.4, '换过去的时候左边一刻也不空：旧的还在，新的才盖上来', `${实.length} 帧里最淡的一帧 ${Math.min(...实).toFixed(2)}`);
    check(await 左边() === '画布 0，长河 1，层 1', '小人那一套 3D 整个收走，换成长河', await 左边());
    await 到头(p);
    const 站过 = await p.evaluate(() => { window.__够了 = true; return [...window.__站过]; });
    check(await 标签们() === 极简时 && 站过.length === 1 && 站过[0] === 签, '第二张标签在原地换成「会场」，从头到尾五张标签一张都没挪过', `${await 标签们()}；站过 ${站过.length} 种`);
    check(!(await 会.locator('.waits').isVisible()), '顶上那一叠不摆了：在等你的写在侧栏里');
    // 连点的第二下可能点进左边那个框，键就按在框里、再捎到外面来（共用/捎话.js），要隔一小会儿：等它真的翻到
    const 翻到了 = (号) => p.waitForFunction((号) => window.__办公室.现 === 号, 号, { timeout: 5000 }).then(() => true, () => false);
    const 焦点 = await p.evaluate(() => document.activeElement.title || document.activeElement.id || document.activeElement.tagName);
    await p.keyboard.press('3');
    const 三 = await 翻到了('用量');
    await p.keyboard.press('Escape');
    const 退 = await 翻到了('早会');
    check(三 && 退, '数字键两版一样：按 3 都是「用量」，Esc 回「进行中」', `${await 翻在()}，焦点在 ${焦点}`);
    await p.keyboard.press('5');
    const 换之后 = await 翻到了('定时') && await 定时在();
    check(换之前 === 换之后, '换过去以后，右边那一页还在原来的地方，一像素不差', `${换之前} → ${换之后}`);
  },

  带着井号打开: [{ 版: '标准', 井号: '动态' }, async ({ p, 会, 河, 在哪版, 翻在, check }) => {
    await 河.locator('.lane').first().waitFor({ timeout: 30000 });
    const 带着井号 = [await 在哪版(), await 翻在(), await 会.locator('#people canvas').count(), await 记着的(p)].join();
    check(带着井号 === '极简,早会,0,极简', '网址带着「#动态」打开：直接是极简，右边是「进行中」，也记住', 带着井号);
  }],

  快拨停在标准: [{ 版: '极简' }, 快拨('标准', '画布 1，长河 0，层 1')],

  // —— 用键盘换：2 来回换；方向键走到第二张先停着，回车才换 ——
  用键盘换: async ({ p, 会, 在哪版, check }) => {
    await 会.locator('#people canvas').waitFor({ timeout: 30000 });
    for (let i = 0; i < 4; i++) await p.keyboard.down('2'); // 不松手接着按下，就是按住不放；每下都算的话，四下又换回去了
    await p.keyboard.up('2');
    check(await 在哪版() === '极简', '按 2 换到极简；按住不放只算一下，不来回闪', await 在哪版());
    await p.locator('#tab-早会').focus(); await p.keyboard.press('ArrowDown');
    const 停在 = [await p.evaluate(() => document.activeElement.id), await 在哪版()].join();
    await p.keyboard.press('Enter');
    const 回车后 = await 在哪版();
    await p.keyboard.press('2');
    check(停在 === 'tab-动态,极简' && 回车后 === '标准' && await 在哪版() === '极简', '方向键走到第二张只是停在上面，按回车才换；再按 2 又换过去', `${停在}；${回车后}`);
  },

  快拨停在极简: 快拨('极简', '画布 0，长河 1，层 1'),

  // —— 拨回标准：键盘也能拨 ——
  拨回标准: [{ 版: '极简' }, async ({ p, 会, 到极简, 到标准, 左边, 标签们, 翻在, check }) => {
    await 到极简();
    await 会.locator('body').evaluate(() => { // 顶上那一叠开始淡的那一下记一笔：小人搭好了没有。一帧一帧看的话，电脑慢时一帧都赶不上
      const 叠 = document.querySelector('.waits');
      window.__淡 = [];
      叠.addEventListener('transitionrun', (e) => {
        if (e.target === 叠 && e.propertyName === 'opacity') window.__淡.push(!!document.querySelector('#people canvas'));
      });
    });
    await p.locator('#tab-定时').click(); // 翻着别的页时拨，也要回「进行中」
    await p.locator('#mode button[aria-checked="true"]').focus();
    await p.keyboard.press('ArrowUp');
    await 到标准(); await 停稳(p);
    check(await 左边() === '画布 1，长河 0，层 1' && await 标签们() === 标准时, '拨回标准（按上箭头）：小人回来，长河收走，第二张标签又写「动态」', `${await 左边()}；${await 标签们()}`);
    check(await 会.locator('.waits').isVisible() && await 翻在() === '早会', '顶上那一叠也回来了，右边停在「进行中」', await 翻在());
    const 淡 = await 会.locator('body').evaluate(() => window.__淡);
    check(淡.join() === 'true', '小人搭好了那一叠才淡进来，不先压在左边第一行上', `淡了 ${淡.length} 回：${淡.join()}`);
    check(await 记着的(p) === '标准', '拨回标准也记住');
  }],
}, { 头一份: {}, 大小: [1951, 1308], 同时: 6 });
