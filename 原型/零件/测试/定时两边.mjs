// 「定时」的两边（工单 43），在整个「我的办公室」里看：一打开停在「任务」；拨到「脚本」，换去别的标签再回来还在；
// 键盘左右拨，不捎给外面那一页；三句样例点一下，话筒打开、那句在框里（原来有字就接着另起一行），一句都没发出去。
// 一边里面排得对不对在 定时真数据.mjs。用法：node 原型/零件/测试/定时两边.mjs
import { 走几段, 里面 } from './走查底子.mjs';
import { 样子们 } from '../定时/D/样例行.js';

const 总控 = (态) => ({ 总控: { 态, 等什么: '', 可看: false, 件们: [] } });
const 手 = (p) => {
  const f = 里面(p, '定时'), 发过 = [];
  p.on('request', (r) => { if (new URL(r.url()).pathname === '/api/boss/say') 发过.push(r.postData()); });
  return { f, 发过, 边: (名) => f.locator(`.sw [data-v="${名}"]`), 停在: () => f.locator('.sw [aria-checked="true"]').getAttribute('data-v'),
    开好: () => f.locator('.eg').first().waitFor({ timeout: 30000 }), 框: p.locator('.mic textarea'),
    总控是: (态) => p.locator(`.mic[data-s="${态}"]`).waitFor({ state: 'attached', timeout: 30000 }),
    等框: (值) => p.waitForFunction((v) => document.querySelector('.mic textarea').value === v, 值, { timeout: 10000 }).catch(() => {}) };
};
const 在打字 = (框) => 框.evaluate((e) => e === document.activeElement);

await 走几段({
  换边: async ({ p, check }) => {
    const { f, 边, 停在, 开好 } = 手(p);
    await 开好();
    const 字 = async () => `${await 停在()} ${await f.locator('.eg').count()} ${await f.locator('.sw button').allTextContents()}`;
    check(await 字() === '任务 3 任务,脚本1', '一打开停在「任务」：一件任务都没有，摆三行样例；脚本坏了的数在「脚本」那一格', await 字());

    await f.locator('.stage').evaluate((台) => { // 数一数叠上来过几回旧的那一层
      window.__叠 = 0;
      new MutationObserver((改们) => 改们.forEach((改) => 改.addedNodes.forEach((n) => { if (n.classList?.contains('ghost')) window.__叠++; })))
        .observe(台, { childList: true });
    });
    const 叠 = () => f.locator('body').evaluate(() => window.__叠);
    const 翻着 = () => f.locator('.stage > .body:not(.ghost) .flap i').first().evaluate((e) => getComputedStyle(e).animationName);
    await 边('脚本').click();
    check(await 叠() === 1 && await 翻着() === 'flap', '换边：旧的一层淡出、新的淡进来，新的那边牌子翻一遍', `${await 叠()} ${await 翻着()}`);
    await f.locator('.ghost').waitFor({ state: 'detached' });
    check(await f.locator('.river ol h3', { hasText: '备份照片' }).count() === 1 && !(await f.locator('.eg').count()), '「脚本」那边是电脑上本来就有的');

    await p.click('#tab-用量');
    await p.click('#tab-定时');
    check(await 停在() === '脚本', '换去别的标签再回来，还停在拨到的那边', await 停在());

    await p.emulateMedia({ reducedMotion: 'reduce' });
    const 之前 = await 叠();
    await 边('任务').click();
    check(await 停在() === '任务' && await 叠() === 之前 && !(await f.locator('.ghost').count()), '关了动态效果：直接换，不叠那一层');
  },

  键盘: async ({ p, check }) => {
    const { f, 边, 停在, 开好 } = 手(p);
    await 开好();
    await p.evaluate(() => { window.__捎来 = []; addEventListener('message', (e) => { if (e.data?.键) window.__捎来.push(e.data.键); }); });
    await 边('任务').focus();
    await p.keyboard.press('ArrowRight');
    const 右 = await 停在(), 焦点 = await 边('脚本').evaluate((b) => b === document.activeElement);
    await p.keyboard.press('ArrowLeft');
    const 左 = await 停在();
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('3'); // 这个键拨片不用，会捎给外面翻到用量：它到了，前头的方向键有没有捎来就看得出来了
    await p.locator('#tab-用量[aria-selected="true"]').waitFor({ timeout: 10000 });
    const 捎来 = await p.evaluate(() => window.__捎来.join());
    check(左 === '任务' && 右 === '脚本' && 焦点 && 捎来 === '3', '键盘左右能拨，焦点跟着走；方向键拨片自己用掉，不捎给外面', `${左} ${右} ${焦点} 捎来 ${捎来}`);

    const 标 = p.locator('#tab-定时 strong'); // 标签上那句比这一页出来得晚：放最后查，不干等
    await 标.filter({ hasText: '还没有定时任务' }).waitFor({ state: 'attached', timeout: 10000 }).catch(() => {});
    check(await 标.textContent() === '还没有定时任务', '标签上只说任务：脚本坏了不算进来', await 标.textContent());
  },

  点样例: [{ 头一份: 总控('闲'), 版: '极简' }, async ({ p, check }) => {
    const { f, 发过, 开好, 框, 总控是, 等框 } = 手(p), 点 = (i) => f.locator('.take').nth(i), 句 = 样子们.map((x) => x.句);
    await Promise.all([开好(), 总控是('闲')]);
    await 点(0).click();
    await 等框(句[0]);
    check(await 框.inputValue() === 句[0] && await 在打字(框) && await p.locator('.mic[data-open]').count() === 1,
      '点一行样例：话筒打开，那句话在框里，光标也在', await 框.inputValue());
    await 点(1).click();
    await 等框(`${句[0]}\n${句[1]}`);
    check(await 框.inputValue() === `${句[0]}\n${句[1]}`, '框里已经有字：接在后面另起一行，不盖掉', await 框.inputValue());
    await p.keyboard.press('Escape');
    await p.locator('.mic:not([data-open])').waitFor({ timeout: 10000 });
    await 点(2).focus();
    await p.keyboard.down('Enter');
    await 等框(句.join('\n'));
    check(await 框.inputValue() === 句.join('\n') && await 在打字(框), '键盘停在那一行按回车，一样放进去', await 框.inputValue());
    await p.keyboard.down('Enter'); // 手没松，连出来的这下落在框里：不能当成发送
    await p.keyboard.up('Enter');
    check(await 框.inputValue() === 句.join('\n'), '回车按住不放，连出来的那下不发', await 框.inputValue());
    check(!发过.length && !(await p.locator('.mic .turn').count()) && !(await p.locator('.mic .note').isVisible()), '一句都没发出去', 发过.join());
  }],

  总控没开着: [{ 头一份: 总控('没开'), 版: '极简' }, async ({ p, check }) => {
    const { f, 发过, 开好, 框, 总控是 } = 手(p);
    await Promise.all([开好(), 总控是('没开')]);
    await f.locator('.take').first().click();
    const 注 = p.locator('.mic .note');
    await 注.waitFor({ timeout: 10000 });
    check(await 框.inputValue() === 样子们[0].句 && (await 注.textContent()) === '这句先放在框里了，它来了就看得见' && !发过.length,
      '总控没开着：那句先放进框里，说一声没丢，也没发', `${await 注.textContent()}｜${await 框.inputValue()}`);
  }],
}, { 井号: '定时', 大小: [1440, 900] });
