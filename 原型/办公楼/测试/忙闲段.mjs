// 真数据楼层.mjs 里「忙闲」那几段，跟那一份一起走：每种状态各写什么字、小人什么神态，点小人切过去，没切成的那句话。
//   忙闲段(on, same) → { 段名: 段 }；on 是那一份里开一间页的办法
import { 忙闲样例 } from './样例看板.mjs';

export const 忙闲段 = (on, same) => ({
  // —— 忙闲：这一层和各块的字照真状态写，没有的那种不露 ——
  忙闲怎么写: on(async ({ page, check, open, wait, crewNow, frames, text, push, group }) => {
    await open('相册');
    await check(await text('#stats') === '5 等你 2 在忙 1 停住 1 刚忙完 1 闲着', '顶上数的是人：一个人只算一处，几样加起来是总人数', await text('#stats'));
    // 一行：项目名、几件等你（小圆牌，没有就不写）、几分之几或几个人
    const floors = await page.$$eval('[data-sec="floors"] .floor', (l) => l.map((f) => {
      const pip = f.querySelector('.pip')?.textContent ?? '-';
      const ratio = [...f.querySelector('.ratio').childNodes].filter((n) => !n.classList?.contains('pip')).map((n) => n.textContent).join('').trim();
      return `${f.querySelector('b').textContent} ${pip} ${ratio}`;
    }));
    await check(same(floors, ['小工具 - 1 人', '音乐盒 1 1/2', '记账本 - 1 人', '天气调研 - 1 人', '相册 3 1/4', '读书笔记 1 1 人']),
      '楼层行：有人在忙写几分之几，没人写几个人', floors.join('｜'));
    const big = await text('.fl-big'), sub = await text('.fl-sub');
    await check(big === '1 在忙' && sub === '3 等你', '这一层的大字和小字，没有的那种不写；加起来是这一层的人数', `${big} / ${sub}`);
    const row = (n) => text(`[data-sec="floor"] .row[data-name="${n}"] small`);
    const rows = [await row('相册-a1'), await row('相册-b2'), await row('相册-d4')];
    await check(/^等你 · [^·]+ · /.test(rows[0]) && /^在忙 · [^·]+ · /.test(rows[1]) && /^等你点头 · [^·]+ · 想做一件事，等你准不准$/.test(rows[2]),
      '每行写状态和多久了，等点头的写为什么', rows.join('｜'));
    const need = await page.$$eval('[data-sec="need"] .need', (l) => l.map((n) => {
      const look = n.querySelector('[data-look]') ? ' 可看' : '';
      return `${n.querySelector('b').textContent} ${n.querySelector('.go').textContent}${look}`;
    }));
    await check(same(need, ['读书笔记-j0 查看 可看', '音乐盒-f6 查看 可看', '相册-a1 查看 可看', '相册-c3 查看 可看', '相册-d4 切过去']),
      '在等你：终端里等点头的只能切过去', need.join('｜'));
    // 同一个人问着两件：顶上的「等你」还是按人数，「在等你」那张卡数件
    const 原 = group('相册').在等你.slice();
    group('相册').在等你.push({ ...原.find((x) => x.谁 === '相册-a1'), 号: '又一件', 问: '另外一件事' });
    push();
    await wait(() => document.querySelector('[data-sec="need"] .count').textContent === '6');
    await check((await text('#stats')).startsWith('5 等你 ') && (await text('[data-sec="need"] .count')) === '6', '两个数法各归各的：人和件', await text('#stats'));
    group('相册').在等你 = 原;
    push();
    await wait(() => document.querySelector('[data-sec="need"] .count').textContent === '5');
    const c = await crewNow(), moods = c.map((m) => `${m.name} ${m.status}${m.quiet ? ' 不挂牌' : ''}`);
    await check(same(moods, ['相册-a1 waiting', '相册-b2 working', '相册-c3 waiting', '相册-d4 waiting']), '小人照真状态站，头顶挂牌子', moods.join('｜'));
    // 应用最小的窗口：顶上四样数还居在正中，没把「实时」挤出去
    await page.setViewportSize({ width: 960, height: 640 });
    await frames();
    const top = await page.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect();
      const stats = box('.stats');
      return { live: box('.live-pill').right, mid: (stats.left + stats.right) / 2, title: box('.lead-bar .title').right, stats: stats.left };
    });
    await check(top.live <= 944 && Math.abs(top.mid - 480) <= 1 && top.stats > top.title, '最小窗口：顶上一排放得下、数居中', JSON.stringify(top));
    // 六种都有人的时候（多一个看不出忙闲的）：上下两层排开，还是居中、不挤掉「实时」
    group('小工具').人.push({ ...group('小工具').人[0], 名: '看不出的', 状态: '在岗', 忙: null, 组长: false });
    push();
    await wait(() => document.querySelectorAll('.stat').length === 6);
    await frames();
    const 六 = await page.evaluate(() => {
      const box = (s) => document.querySelector(s).getBoundingClientRect(), s = box('.stats');
      return { mid: (s.left + s.right) / 2, live: box('.live-pill').right, title: box('.lead-bar .title').right, left: s.left, high: s.height };
    });
    await check(六.live <= 944 && Math.abs(六.mid - 480) <= 1 && 六.left > 六.title && 六.high <= 46, '最小窗口六种都有：排得下、居中', JSON.stringify(六));
  }, { snap: 忙闲样例() }),

  忙闲各层: on(async ({ page, check, open, wait, crewNow, step, text, push, group }) => {
    await open('记账本');
    const look = async (floor) => {
      await page.click(`[data-sec="floors"] [data-view="${floor}"]`);
      await wait((id) => window.__office.board.current === id, floor);
      const mood = (await crewNow()).map((m) => `${m.status}${m.quiet ? ' 不挂牌' : ''}`).join(',');
      return { big: await text('.fl-big'), row: await text('[data-sec="floor"] .row small'), mood };
    };
    const stuck = { big: await text('.fl-big'), row: await text('[data-sec="floor"] .row small') };
    await check(stuck.big === '1 停住' && /^停住了 · [^·]+ · 5 小时的额度用完了，16:40 清零$/.test(stuck.row) && (await crewNow())[0].status === 'error',
      '停住的：写为什么，小人抖', JSON.stringify(stuck));
    const idle = await look('小工具');
    await check(idle.big === '1 闲着' && /^闲着 · .+ · 后台还有东西在跑$/.test(idle.row) && idle.mood === 'idle', '闲着的：后台还有东西没跑完的写明', JSON.stringify(idle));
    const done = await look('天气调研');
    await check(done.big === '1 刚忙完' && done.row.startsWith('刚忙完 · ') && done.mood === 'done', '刚忙完的', JSON.stringify(done));
    const unknown = await look('读书笔记');
    await check(unknown.big === '1 等你' && unknown.row === '等你 · 请你试一下划线自动归类', '看不出忙闲的人问着你的算「等你」，不写多久', JSON.stringify(unknown));
    await look('相册');
    // 组员闲下来：起身去休息区；换层再回来直接就在那儿
    Object.assign(group('相册').人.find((p) => p.名 === '相册-b2'), { 状态: '闲着', 忙: false });
    push();
    await wait(() => window.__office.crew.byName('相册-b2').status === 'idle');
    await step(12);
    const at = () => page.evaluate(() => { const p = window.__office.crew.byName('相册-b2').place; return p.spot ?? (p.moving ? '路上' : `工位 ${p.seat}`); });
    await check(!(await at()).startsWith('工位'), '闲下来就起身', await at());
    await look('记账本');
    await look('相册');
    await check(/^(sofa|arm|stool|bar|pantry)/.test(await at()), '换层回来，闲着的已经在休息区', await at());
    const zero = await page.evaluate(() => ['#stats', '.fl-sub', '[data-sec="floors"]'].map((s) => document.querySelector(s).innerText).join(' '));
    await check(!/(^|\D)0 ?(在忙|闲着|停住|刚忙完|人)/.test(zero), '没有的那种不写 0', zero.replace(/\s+/g, ' '));
    // 又有人停在终端里等点头：顶上弹提醒，没有「查看」
    group('记账本').在等你.push({ 号: '准:记账本-e5:1', 问: '想跑一条命令，等你准不准', 谁: '记账本-e5', 从: 1, 急: false, 高危: false, 版本: 1, 去: '记账本-e5' });
    Object.assign(group('记账本').人[0], { 状态: '等准', 话: '想跑一条命令，等你准不准' });
    push();
    await wait(() => !document.querySelector('#notice').hidden);
    const popped = [await text('#notice .txt'), ...await page.$$eval('#notice button:not(.x)', (l) => l.map((b) => b.textContent))];
    await check(popped[0].includes('记账本-e5 等你点头') && popped[0].includes('想跑一条命令') && same(popped.slice(1), ['切过去']),
      '等点头的提醒条：只有「切过去」', popped.join('｜'));
  }, { snap: 忙闲样例() }),

  // —— 总计划：问答台上在等你的那段写「等你 N 件」、画橙色，和它的「进度」一个样 ——
  总计划等你的段: on(async ({ page, check, open, text, push, group, wait }) => {
    await open('相册');
    await check((await text('.pl-now')) === '现在：第 2 项 找得到 · 等你 1 件', '底下那条写「等你 N 件」', await text('.pl-now'));
    await page.click('.plan-bar');
    const rows = await page.$$eval('.pl-item:not(.pl-decided)', (l) => l.map((x) => `${x.dataset.s} ${x.querySelector('.pl-count').textContent}`));
    await check(same(rows, ['done 2/2 件', 'you 等你 1 件', 'todo 0/2 件']), '展开的列表里也一样', rows.join('｜'));
    const 橙 = await page.evaluate(() => {
      const 色 = (令牌) => {
        const i = document.body.appendChild(document.createElement('i'));
        i.style.color = `var(${令牌})`;
        const v = getComputedStyle(i).color;
        i.remove();
        return v;
      };
      const 底 = (选) => getComputedStyle(document.querySelector(选)).backgroundColor;
      return [底('.pl-dots i[data-s="you"]') === 色('--st-waiting'), 底('.plan-panel .track i[data-s="you"]') === 色('--st-waiting'),
        getComputedStyle(document.querySelector('.pl-item[data-s="you"] .pl-count')).color === 色('--ink-heed')];
    });
    await check(same(橙, [true, true, true]), '小圆点、进度条那一格、那一行的件数都是橙的', `${橙}`);
    const 大屏 = await page.evaluate(() => window.__画过的字.filter((x) => /找得到|件|^\d+\/\d+\|/.test(x)));
    await check(大屏.includes('等你 1 件|#f4a21f') && !大屏.some((x) => x.startsWith('1/3|')), '3D 里那块大屏也写「等你 N 件」、橙色', 大屏.join(' '));
    group('相册').定过的事[0].话 = `${'导出照片时要不要顺手带上拍摄地点和时间：'.repeat(4)}选了「都带上」`;
    push();
    await wait(() => document.querySelector('.pl-decided li span')?.title.includes('都带上'));
    const 定 = await page.$eval('.pl-decided li span', (s) => [s.offsetHeight, s.title === s.textContent]);
    await check(定[0] <= 42 && 定[1], '定过的事一条最多两行，停上去看全', `${定}`);
  }, {
    snap: 忙闲样例(),
    before: (page) => page.addInitScript(() => { // 大屏是画在画布上的字：记下画过什么、什么颜色
      const 原 = CanvasRenderingContext2D.prototype.fillText;
      window.__画过的字 = [];
      CanvasRenderingContext2D.prototype.fillText = function (字, ...x) { window.__画过的字.push(`${字}|${this.fillStyle}`); return 原.call(this, 字, ...x); };
    }),
  }),

  // —— 点小人就切过去；问着你的和切不过去的不切 ——
  点小人就切过去: on(async ({ page, check, open, wait, text, tap, jumps, settled }) => {
    const calls = await jumps();
    const bubbleOf = () => text('#bubble .name b');
    await open('相册');
    await tap('相册-d4');
    await settled(calls, 1);
    await check(await bubbleOf() === '相册-d4' && same(calls, ['相册-d4']), '点小人：冒气泡，同时切过去', `${await bubbleOf()} ${calls}`);
    await tap('相册-a1');
    await settled(calls, 1);
    const asking = await page.$$eval('#bubble .acts button', (l) => l.map((b) => b.textContent));
    await check(await bubbleOf() === '相册-a1' && calls.length === 1 && same(asking, ['查看它在问什么', '切过去']), '问着你的不自己切；「查看」在前', `${asking} ${calls}`);
    await page.click('[data-sec="floor"] .row[data-name="相册-b2"]');
    await settled(calls, 1);
    await check(await bubbleOf() === '相册-b2' && calls.length === 1, '点名单里的一行只冒气泡', `${calls}`);
    await page.click('[data-sec="floors"] [data-view="音乐盒"]');
    await wait(() => window.__office.board.current === '音乐盒');
    await tap('音乐盒-g7');
    await settled(calls, 1);
    const buttons = await page.$$eval('#bubble [data-go]', (l) => l.length);
    await check(await bubbleOf() === '音乐盒-g7' && calls.length === 1 && buttons === 0, '切不过去的：不切，也不露「切过去」', `${await bubbleOf()} ${calls}`);
  }, { snap: 忙闲样例() }),

  没切成: on(async ({ page, check, open, wait, text, tap, jumps, settled, push }) => {
    const calls = await jumps(() => ({ 错: '那个窗口刚关了，没切过去' }));
    const miss = () => text('#bubble .miss');
    await open('记账本');
    await tap('记账本-e5');
    await settled(calls, 1);
    await wait(() => document.querySelector('#bubble .miss'));
    await check(same(calls, ['记账本-e5']) && await miss() === '那个窗口刚关了，没切过去', '没切成的那句话写在气泡里', `${calls} ${await miss()}`);
    push();
    await page.waitForTimeout(400);
    await check(await miss() === '那个窗口刚关了，没切过去', '来了新快照那句话还在', await miss());
    await page.click('#bubble .x');
    await page.click('[data-sec="floor"] .row[data-name="记账本-e5"]');
    await check(await miss() === '', '关掉气泡再开，旧话不留着', await miss());
  }, { snap: 忙闲样例() }),

  切过去的样子: on(async ({ page, check, open, wait, text, jumps, settled }) => {
    let done = null; // 第一次的回话先压着，看正在切的样子
    const calls = await jumps((name) => (name === '相册-d4' ? new Promise((r) => { done = () => r({}); }) : {}));
    const where = () => page.$$eval('[data-go]', (l) => l.map((b) => `${b.closest('#bubble') ? '气泡' : '在等你'} ${b.textContent}${b.ariaBusy ? ' 忙' : ''}`));
    const state = async () => (await where()).sort();
    const idle = () => wait(() => !document.querySelector('[data-go][aria-busy]'));
    await open('相册');
    await page.click('[data-sec="need"] [data-go]');
    await settled(calls, 1);
    await check(same(await state(), ['在等你 正在切 忙', '气泡 正在切 忙']), '正在切：两处按钮都看得出', (await state()).join('｜'));
    await page.click('#bubble [data-go]', { force: true });
    await page.click('[data-sec="need"] [data-go]', { force: true });
    await settled(calls, 1);
    await check(same(calls, ['相册-d4']), '正在切的时候连点不算', `${calls}`);
    done?.();
    await check(await idle() && same(await state(), ['在等你 切过去', '气泡 切过去']), '切完恢复', (await state()).join('｜'));
    await page.click('#bubble .x');
    // 只用键盘：停在名单一行上按回车，焦点跟进气泡的按钮，再按回车切过去
    await page.focus('[data-sec="floor"] .row[data-name="相册-b2"]');
    await page.keyboard.press('Enter');
    await check(await page.evaluate(() => document.activeElement.matches('#bubble [data-go]')), '键盘打开的气泡，焦点落在按钮上');
    await page.keyboard.press('Enter');
    await settled(calls, 2);
    await check(await idle() && same(calls, ['相册-d4', '相册-b2']) && await text('#bubble .miss') === '', '键盘按得动，切成了不多话', `${calls}`);
  }, { snap: 忙闲样例() }),
});
