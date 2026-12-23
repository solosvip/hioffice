// 总计划走一遍：展开 → 从计划里点「查看」答两件 → 那一项过一会儿做完 → 答 8F 的 CI，下一件先整理中、再出页面。
// 自己开一个只读的静态服务（端口随机），不用开预览。只在 GitHub 上跑：python3 工具/云上跑.py 走查总计划
// 页面里的事靠「等到它真的发生」，不数秒：机器忙的时候数秒不够，点早了答题网页还没加载完，点的那一下会白点。
// 「过一会儿」是页面自己的钟，长短见 office/sample-source.js 开头：拨过去（fastForward 让到点的事各发生一次），不干等。
// 要多拨两秒：机器忙的时候 playwright 的假钟会往回退一小截，正好拨那么久会差几毫秒没到点；到点的事只发生一次，多拨不会多做什么
import { 起小服务 } from './小服务.mjs';
import { 开浏览器 } from './开浏览器.mjs';
import { 分段走 } from './分段.mjs';
import { 在一间里, 走到头 } from './一间页.mjs';

const SLACK = 2000, ITEM_DONE = 9000 + SLACK, NEXT_ASK = 7000 + SLACK, PAGE_MADE = 4500 + SLACK;
const [browser, server] = await Promise.all([开浏览器(), 起小服务()]);
const PAGE = `${server.根}/${encodeURIComponent('办公楼')}/office.html`;

const walk = (t) => 在一间里(browser, t, '总计划', { viewport: { width: 1440, height: 900 } }, async ({ page: p, check }) => {
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.clock.install();
  await p.goto(PAGE);
  await p.waitForFunction(() => window.__office?.board.floors.length > 0 && document.querySelector('.plan-bar'));
  await p.evaluate(() => {
    window.__office.crew.demo = false;
    // 答题网页在隔离框里：框的 load 到了，面板才认它发来的选择。记下最后一次加载完的是哪一页
    const f = document.querySelector('#ask iframe'); f.addEventListener('load', () => { f.dataset.ready = f.dataset.src; });
  });
  const askReady = () => p.waitForFunction(() => { const { ready, src } = document.querySelector('#ask iframe').dataset; return !!ready && ready === src; });
  const sending = (text, timeout) => p.waitForFunction((x) => document.querySelector('.ask-sending .txt').textContent.includes(x), text, { timeout })
    .then(() => true, () => false);
  // 点答题页里的选项。面板正浮上来、框里正往下滚的时候点，量到的是动之前的位置，那一下会落空：先让它们停稳。没看到倒数就再点
  const pick = async (selector, text) => {
    await askReady();
    await 走到头(p, '#ask');
    const button = p.frameLocator('#ask iframe').locator(selector);
    await button.scrollIntoViewIfNeeded();
    await button.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    for (let i = 1; i <= 4; i++) {
      await button.click();
      if (await sending(text, 1000)) { if (i > 1) t.说(`点到第 ${i} 下才发出去：${selector}`); return; }
    }
    await check(false, '点了 4 次都没发出去', selector);
  };
  const sendNow = () => p.evaluate(() => document.querySelector('[data-now]')?.click());

  t.说(JSON.stringify(await p.evaluate(() => {
    const q = (s) => [...document.querySelectorAll(s)].map((e) => e.textContent.replace(/\s+/g, ' ').trim());
    return { 统计: q('#stats .stat'), 在等你: q('[data-sec="need"] .need b'), 计划条: q('.plan-bar')[0], 本层: q('.fl-sub span') };
  })));
  await p.click('.plan-bar');
  t.说('展开', JSON.stringify(await p.evaluate(() => ({
    项: [...document.querySelectorAll('.pl-item')]
      .map((li) => `${li.dataset.s}${li.dataset.open === 'true' ? '·开' : ''} ${li.querySelector('.pl-title').textContent}`),
    等你: [...document.querySelectorAll('.pl-ask b')].map((b) => b.textContent),
  }))));
  // 从计划里点「查看」→ 主控
  await p.click('.pl-ask:has(b:text-is("主控")) .go');
  await p.waitForSelector('#ask:not([hidden])');
  t.说('对话框', JSON.stringify(await p.evaluate(() => ({
    谁: document.querySelector('#ask .who b').textContent, 位置: document.querySelector('.ask-crumb').textContent.replace(/\s+/g, ' ').trim(),
    计划藏起: getComputedStyle(document.getElementById('plan')).display,
  }))));
  await p.fill('.ask-reply textarea', '选 B，第一版就做回复');
  await p.keyboard.press('Enter');
  await sendNow();
  // 再答 Claude 3 的确认，第 4 项就没有等你的了 → 过一会儿做完
  await p.click('[data-sec="need"] .need:has(b:text-is("Claude 3")) .go');
  await pick('.opt.pick button', 'Claude 3');
  await sendNow();
  const decided = await p.evaluate(() => window.__office.board.floor('hioffice').plan.items[3].decisions.map((d) => `${d.text}${d.to ? `→${d.to}` : ''}`));
  await check(decided.includes('选 B，第一版就做回复→主控') && decided.some((x) => x.endsWith('→Claude 3')), '两件答复都记到第 4 项上', JSON.stringify(decided));
  await p.clock.fastForward(ITEM_DONE);
  const later = await p.evaluate(() => {
    const items = window.__office.board.floor('hioffice').plan.items;
    return { 第4项: items[3].status, 第5项: items[4].status, 计划条: document.querySelector('.plan-bar').textContent.replace(/\s+/g, ' ').trim() };
  });
  await check(later.第4项 === 'done' && later.第5项 === 'doing' && later.计划条.includes('4/8'), '过一会儿第 4 项做完、第 5 项开始', JSON.stringify(later));

  // 8F：答 CI → 过一会儿来下一件（导出），页面先整理中
  // 8F 那位按「他问的是 CI 那一页」找，组名人名不写进脚本
  const ci = await p.evaluate(() => { const m = window.__office.board.all.find((x) => x.ask?.page === 'asks/ci.html'); return [m.floor, m.name]; });
  const asking = () => p.evaluate((who) => {
    const m = window.__office.board.member(...who);
    return { 状态: m.status, 页面: m.ask?.page, 第几项: m.ask?.item };
  }, ci);
  await p.click(`[data-sec="need"] .need:has(b:text-is("${ci[1]}")) .go`);
  await pick('.opt.pick button:text-is("就用测试机")', `发给 ${ci[1]}`); // 倒数里写的是发出去的原话，不是按钮上的字，认收件人
  t.说('倒数', await p.evaluate(() => document.querySelector('.ask-sending .txt').textContent));
  await sendNow();
  await p.clock.fastForward(NEXT_ASK);
  const next = await asking();
  await check(next.状态 === 'waiting' && next.页面 === null && next.第几项 === 3, '8F 答完 CI 接着来下一件，页面先整理中', JSON.stringify(next));
  await p.clock.fastForward(PAGE_MADE);
  const made = await asking();
  await check(made.页面 === 'asks/export.html', '页面过一会儿做好', JSON.stringify(made));
  const still = await p.evaluate(() => [...document.querySelectorAll('[data-sec="need"] .need b')].map((b) => b.textContent));
  await check(still.length === 1 && still[0] === ci[1], '在等你只剩 8F 这一件', JSON.stringify(still));
  await check(!errs.length, '页面没有报错', errs.slice(0, 3).join(' | '));
});

await 分段走({ 从头走到尾: walk });
