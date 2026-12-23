// 长河里的项目可以藏起来（工单 39）：停在名字上冒出一只眼睛，点了这条河收走，最底下留一句「藏了几个」，点开随时放回来。
// 只管左边这张图和它的件数，右边侧栏照样写它；记在这台电脑里，关掉再开还藏着。
// node 原型/零件/测试/藏项目.mjs（要先装浏览器控制工具，见 README；工具/跑检查.sh 的「走查藏项目」会跑它）
import { 走几段, 样例, 河框, 到头 } from './走查底子.mjs';

const 名们 = (河) => 河.locator('.lane').evaluateAll((们) => 们.map((x) => x.dataset.name));
const 那条 = (河, 名) => 河.locator(`.lane[data-name="${名}"]`);
// 点名字右边那只眼睛，等它收走
async function 藏掉({ p, 河, 等到 }, 名) {
  const 剩 = await 河.locator('.lane').count() - 1;
  await 那条(河, 名).locator('.who').hover();
  await 那条(河, 名).locator('.eye').click();
  await 等到(河.locator('.lane'), 剩);
  await 到头(p);
}
// 顶上写的「做完了」几件，和露着的河里今天做完的方块数
const 对数 = (河) => 河.locator('body').evaluate((d) => [
  [...d.querySelectorAll('.nums li')].find((x) => x.textContent.endsWith('做完了')).querySelector('b').textContent,
  d.querySelectorAll('.lane .tile[data-t="today"]').length].map(Number));
// 白卡里各样东西站在哪：眼睛离名字、离进度条右头多远，最底下那行压没压到河和竖线，有没有跑出白卡
const 量 = (河) => 河.locator('body').evaluate((d) => {
  const r = (e) => e.getBoundingClientRect(), q = (选) => d.querySelector(选);
  const 卡 = r(q('.river')), 行 = q('.hid') && r(q('.hid')), 末 = [...d.querySelectorAll('.lane')].at(-1);
  const 名们 = [...d.querySelectorAll('.hid-n, .back button')].map(r), 线们 = [...d.querySelectorAll('.now, .river > .midnight')].map(r);
  return {
    压: !!行 && (r(末).bottom > 行.top || 线们.some((x) => x.bottom > 行.top)),
    出: 名们.some((x) => x.top < 卡.top || x.bottom > 卡.bottom) || (!!行 && (行.right > 卡.right || 行.left < 卡.left)),
    歪: 名们.length ? Math.max(...名们.map((x) => Math.abs((x.top + x.bottom) / 2 - (名们[0].top + 名们[0].bottom) / 2))) : 0,
    横: d.scrollWidth - d.clientWidth,
  };
});

await 走几段({
  藏一条再放回来: async (场) => {
    const { p, 会, 河, 写, 等到, 到极简, check } = 场;
    await 到极简();
    await 会.locator('#content .card').first().waitFor({ timeout: 30000 });
    const 原来 = await 名们(河), 名 = 原来[1];
    const 看得见 = () => 河.locator('.eye').evaluateAll((们) => 们.filter((e) => getComputedStyle(e).opacity === '1').length);
    await p.mouse.move(1, 1);
    check(await 看得见() === 0 && await 河.locator('.hid').count() === 0, '平时看不出有这回事：没有眼睛，底下也不多一行');
    await 那条(河, 名).locator('.who').hover();
    await 到头(p);
    const 位 = await 那条(河, 名).evaluate((道) => {
      const r = (选) => 道.querySelector(选).getBoundingClientRect(), 图 = r('.eye svg'), 眼 = r('.eye'), 字 = r('.who b'), 范 = document.createRange();
      范.selectNodeContents(道.querySelector('.who b'));
      const 字尾 = Math.min(范.getBoundingClientRect().right, 字.right - 24);
      return { 高低: Math.abs((眼.top + 眼.bottom) / 2 - (字.top + 字.bottom) / 2), 压字: 字尾 > 图.left, 右头: r('.who').right - 图.right };
    });
    check(await 看得见() === 1 && 位.高低 < 1 && !位.压字 && 位.右头 === 16, '停在一个名字上：只有它冒出眼睛，和名字一行，不压字', JSON.stringify(位));

    const { 日记 } = 样例, 此刻 = Date.now(), 分 = 6e4; // 给它添一件刚做完的，藏起来才看得出顶上少了一件
    const 刚做完 = { ...日记.件[0], 号: '刚做完', 项目: 名, 问于: 此刻 - 20 * 分, 答: '选了甲', 答于: 此刻 - 9 * 分, 话: '好了', 做完于: 此刻 };
    写({ 日记: { ...日记, 印: '多一件', 件: [刚做完, ...日记.件] } });
    await 那条(河, 名).locator('.tile[data-t="today"]').waitFor();
    const 前 = await 对数(河);
    await 藏掉(场, 名);
    const 后 = await 对数(河), 剩 = await 名们(河);
    check(剩.join() === 原来.filter((x) => x !== 名).join(), '点眼睛：这条河收走，别的一条不少、次序不变', 剩.join('、'));
    check(前[0] === 前[1] && 后[0] === 后[1] && 后[0] === 前[0] - 1, '顶上「做完了」几件，只数露着的', `${前} → ${后}`);
    const 底 = await 量(河);
    check(await 河.locator('.hid').innerText() === '藏了 1 个' && !底.压 && !底.出, '最底下留一句「藏了 1 个」，河和竖线都停在它上面', JSON.stringify(底));

    const 卡 = 会.locator('#content .card', { hasText: 名 }).first();
    check(await 卡.count() === 1, '右边侧栏照样写着它', 名);
    await 卡.click();
    await 会.locator('#content[data-mode="group"]').waitFor();
    await 河.locator('.route h3', { hasText: 名 }).waitFor(); // 右边先换，隔一句话的工夫传到左边
    check(await 河.locator('.lane').count() === 剩.length, '在右边点它：底下说的是它，左边照样藏着');
    await p.keyboard.press('Escape');

    await p.reload();
    await 到极简();
    check((await 名们(河)).join() === 剩.join(), '关掉再开：还藏着');
    await 河.locator('.hid-n').click();
    await 到头(p);
    const 开 = await 量(河);
    check(await 河.locator('.back button').count() === 1 && !开.压 && !开.出 && 开.歪 < 1, '点开那一句：写着藏了谁，和那句站在一行', JSON.stringify(开));
    await 河.locator('.back button').click();
    await 等到(河.locator('.lane'), 原来.length);
    await 到头(p);
    check((await 名们(河)).join() === 原来.join() && await 河.locator('.hid').count() === 0, '点它的名字：回到原来的位置，底下那句也收走');
  },

  全藏了: async (场) => {
    const { p, 河, 等到, 到极简, check } = 场;
    await 到极简();
    const 看着 = () => 河.locator('.lane[data-on]').evaluateAll((们) => 们.map((x) => x.dataset.name).join());
    const 路 = async () => (await 河.locator('.route h3').innerText()).split('\n')[0];
    const 原来 = await 名们(河), 原 = await 看着();
    await 藏掉(场, 原);
    check(await 看着() && await 看着() !== 原 && await 路() === await 看着(), '藏的正是底下说着的那个：换成露着的里最忙的一个', `${原} → ${await 看着()}`);
    for (const 名 of 原来.filter((x) => x !== 原)) await 藏掉(场, 名);
    const 话 = await 河.locator('.river').innerText(), 底 = await 量(河);
    check(话.includes('都藏起来了') && 原来.every((名) => 话.includes(名)) && !底.出 && 底.横 <= 0, '全藏了：不留一片白，说一句，名字都摆着', 话.replace(/\s+/g, ' '));
    check(!(await 河.locator('.route').isVisible()) && await 河.locator('.now, .axis').count() === 0, '没有河了，时间轴、竖线和底下的路线图也不留');
    const 那句 = p.locator('#tab-动态 .tip strong');
    check(await 那句.textContent() === '今天做完 0 件', '标准版「动态」那张标签上的话当场跟着改，不等下一份新数据', await 那句.textContent());
    await 河.locator(`[data-show="${原}"]`).click();
    await 等到(河.locator('.lane'), 1);
    await 到头(p);
    const 说着 = await 河.locator('.route').isVisible() && await 河.locator('.route h3').innerText();
    check((await 名们(河)).join() === 原 && 说着 && 说着.startsWith(原), '点一个，它就回来，底下说的也是它', 说着);
  },

  新的事来了: async (场) => {
    const { p, 会, 河, 写, 等到, 到极简, check } = 场;
    await 到极简();
    const 原来 = await 名们(河), 名 = 原来[0], 露着 = 原来.length - 1, { 日记 } = 样例;
    await 藏掉(场, 名);
    const 没它 = { ...日记, 印: '没它', 件: 日记.件.filter((x) => x.项目 !== 名), 进度: Object.fromEntries(Object.entries(日记.进度).filter(([x]) => x !== 名)) };
    写({ 日记: 没它 });
    check(await 等到(河.locator('.hid'), 0) === 0 && await 河.locator('.lane').count() === 露着, '它一阵子没动静、不在单子上了：底下那句也不写');
    写({ 日记: { ...日记, 印: '又来了' } });
    check(await 等到(河.locator('.hid'), 1) === 1 && await 河.locator('.lane').count() === 露着, '它又有了动静：还是藏着的，不自己冒出来');
    for (const 名 of (await 名们(河)).slice(0, 2)) await 藏掉(场, 名);
    await 河.locator('.hid-n').click();
    for (const [width, height] of [[1951, 1308], [1440, 900], [960, 640], [390, 844]]) {
      await p.setViewportSize({ width, height });
      await 到头(p);
      const 底 = await 量(河), 框 = await 会.locator(河框).evaluate((x) => x.contentDocument.documentElement.scrollHeight - x.offsetHeight);
      check(!底.压 && !底.出 && 底.歪 < 1 && 底.横 <= 0 && 框 <= 0, `${width}×${height}：点开的那一行不压河、不出白卡`, JSON.stringify({ ...底, 框 }));
    }
  },
}, { 井号: '动态' });
