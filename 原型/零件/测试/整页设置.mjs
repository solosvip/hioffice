// 「设置」的外层：齿轮开和关的各种走法、从哪一页开回哪一页、`#设置`、早会让位停住不画、开着的题收起来、几种窗口大小里齿轮不压着别的。
// 设置那一页自己（那栋楼）这里拿一张占位页顶着，只照约定发话、收话：它自己的规矩另有走查（设置真数据.mjs）；只有键盘进出那一段用真页面。
// node 原型/零件/测试/整页设置.mjs（要先装浏览器控制工具，见 README；工具/跑检查.sh 的「走查设置」会跑它）
import { 样例, 走几段, 停稳 } from './走查底子.mjs';

const 占位页 = (迟) => `<!doctype html><meta charset="utf-8"><body style="margin:0;background:transparent">
<button id="里面" type="button">占位</button>
<script type="module">
  import { 捎出去 } from '../../共用/捎话.js';
  捎出去();
  window.__亮相 = 0;
  addEventListener('message', (e) => { if (e.data?.设置 === '亮相') window.__亮相 += 1; });
  setTimeout(() => parent.postMessage({ 设置: '好了' }, '*'), ${迟});
</script>`;
const 顶上 = (迟 = 100) => ({ 先: (p) => p.route((u) => decodeURIComponent(u.pathname).endsWith('/设置/B/index.html'),
  (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: 占位页(迟) })) });

const 会场好了 = (p) => p.waitForFunction(() => document.querySelector('#scene iframe')?.contentWindow.__m?.meeting?.stage, null, { timeout: 30000 });
const 亮了 = (p) => p.waitForFunction(() => document.querySelector('#settings iframe')?.contentWindow.__亮相, null, { timeout: 30000 });
const 收完 = (p) => p.waitForFunction(() => !document.querySelector('#settings iframe'), null, { timeout: 30000 });
const 看得见左边 = (p, 要) => p.waitForFunction((要) => {
  const 页 = document.querySelector('#scene iframe').contentDocument;
  return getComputedStyle(页.getElementById('people')).visibility === 要;
}, 要 ? 'visible' : 'hidden', { timeout: 30000 });
// 现在是什么样：看哪一页、哪张标签亮着、齿轮按没按下、设置那张框在不在、话筒让没让开
const 样子 = (p) => p.evaluate(() => ({
  现: window.__办公室.现,
  签: document.querySelector('.tab[aria-selected="true"]').id.replace('tab-', ''),
  齿: document.getElementById('gear').getAttribute('aria-pressed') === 'true',
  框: !!document.querySelector('#settings iframe'),
  筒让: document.querySelector('.mic').hasAttribute('data-aside'),
  歇: document.querySelector('#scene iframe').contentDocument.getElementById('board').hasAttribute('data-rest'),
}));
const 画了几帧 = (p) => p.evaluate(() => document.querySelector('#scene iframe').contentWindow.__m.meeting.stage.renderer.info.render.frame);
const 说 = (x) => JSON.stringify(x);
const 开 = async (p) => { await p.click('#gear'); await 亮了(p); };
const 首 = '早会'; // 「进行中」那张标签的号
const 关着在 = (s, 页) => s.现 === 页 && s.签 === 页 && !s.齿 && !s.歇;

await 走几段({
  齿轮开和关: [顶上(), async ({ p, check }) => {
    await 会场好了(p);
    await p.click('#tab-用量');
    await 开(p);
    await 看得见左边(p, false);
    let s = await 样子(p);
    check(s.现 === '设置' && s.签 === 首 && s.齿 && s.框 && s.筒让 && s.歇, '点齿轮：开着设置，右边是「进行中」，左边的会场让开，话筒让到底下', 说(s));
    const 址 = await p.getAttribute('#settings iframe', 'src');
    check(decodeURIComponent(址).endsWith('设置/B/index.html?embed&nopolish&等'), '框的网址带着约定的三样', 址);
    check(await p.evaluate(() => document.querySelector('#settings iframe').contentWindow.__亮相) === 1, '露出来时叫它亮相，只叫一次');
    await p.click('#gear');
    await 收完(p);
    s = await 样子(p);
    check(关着在(s, '用量') && !s.筒让, '再点齿轮：回到开之前的「用量」，框拿掉', 说(s));
  }],

  按键关上和叫话筒: [顶上(), async ({ p, check }) => {
    await 会场好了(p);
    await 开(p);
    await p.keyboard.press('Escape');
    await 收完(p);
    await 看得见左边(p, true);
    const s = await 样子(p);
    check(关着在(s, 首), '按 Esc 关上，会场回来', 说(s));
    check(await p.evaluate(() => document.activeElement === document.body), '用鼠标点开的，关上后齿轮不留蓝圈和提示卡');
    await 开(p);
    await p.frameLocator('#settings iframe').locator('#里面').click();
    await p.keyboard.press('Escape');
    await 收完(p);
    check(关着在(await 样子(p), 首), '焦点在设置那一页里：它没用掉的 Esc 捎出来，照样关上');
    await 开(p);
    await p.keyboard.press('/');
    await p.waitForSelector('.mic[data-open]');
    check(await p.locator('.mic').isVisible(), '开着设置按 /：话筒照样叫得出来');
  }],

  点别处也关上: [顶上(), async ({ p, check }) => {
    await 会场好了(p);
    await 开(p);
    await p.click('#tab-出问题');
    await 收完(p);
    check(关着在(await 样子(p), '出问题'), '点别的标签：去那一页，设置关上');
    await 开(p);
    await p.keyboard.press('1');
    await 收完(p);
    check(关着在(await 样子(p), 首), '数字键和点标签一样');
    await 开(p);
    await p.click(`#tab-${首}`);
    await 收完(p);
    check(关着在(await 样子(p), 首), '点「进行中」也关上');
  }],

  开关和第二张标签: [顶上(), async ({ p, check }) => {
    await 会场好了(p);
    await 开(p);
    await p.click('#mode [data-mode="极简"]');
    await 收完(p);
    const 极简 = () => p.evaluate(() => window.__办公室.版.极简);
    check(await 极简() && 关着在(await 样子(p), 首), '拨「极简」：左边照常换，设置关上');
    await 开(p);
    await 看得见左边(p, false);
    check((await 样子(p)).歇, '极简里开设置：长河也让开');
    await p.click('#gear');
    await 看得见左边(p, true);
    check(await 极简(), '关上：长河回来');
    await 开(p);
    await p.click('#tab-动态');
    await 收完(p);
    check(!(await 极简()) && 关着在(await 样子(p), 首), '点第二张标签（这会儿写着「会场」）：换回标准，设置关上');
  }],

  网址带设置: [{ ...顶上(), 井号: '设置' }, async ({ p, check }) => {
    await 亮了(p);
    await 会场好了(p);
    const 井 = () => p.evaluate(() => location.hash);
    let s = await 样子(p);
    check(s.现 === '设置' && s.齿 && s.签 === 首, '带着 #设置 打开：一上来就开着', 说(s));
    check(await 井() === '', '认过就把 # 清掉');
    await p.evaluate(() => { document.querySelector('#settings iframe').dataset.记 = '原来那张'; location.hash = '设置'; });
    await p.waitForFunction(() => location.hash === '');
    check(await p.getAttribute('#settings iframe', 'data-记') === '原来那张' && (await 样子(p)).齿, '开着时又来一次：什么都不变');
    await p.click('#gear');
    await 收完(p);
    await p.evaluate(() => { location.hash = '设置'; }); // Mac 菜单的 ⌘, 走的就是这一下
    await 亮了(p);
    check((await 样子(p)).齿 && await 井() === '', '网页开着时改 #：打开设置');
    await p.reload();
    await 会场好了(p);
    check(关着在(await 样子(p), 首), '重新载入不会又开');
  }],

  会场停住不画: [顶上(), async ({ p, check, 写 }) => {
    await 会场好了(p);
    const 起 = await 画了几帧(p);
    await p.waitForTimeout(600);
    check(await 画了几帧(p) > 起, '开设置之前会场一直在画');
    await 开(p);
    await p.waitForTimeout(500); // 淡完才停
    const 停 = await 画了几帧(p);
    await p.waitForTimeout(700);
    check(await 画了几帧(p) === 停, '淡完以后一帧都不画', `${停} → ${await 画了几帧(p)}`);
    写({ 等你几件: 样例.等你几件 + 1 });
    await p.setViewportSize({ width: 1200, height: 800 });
    await p.waitForTimeout(900);
    check(await 画了几帧(p) === 停, '停着时改窗口大小、来了新快照，也不画', `${停} → ${await 画了几帧(p)}`);
    await p.keyboard.press('Escape');
    await p.evaluate(() => new Promise(requestAnimationFrame));
    check(await 画了几帧(p) > 停, '关上：先画好一帧');
    await 看得见左边(p, true);
    const 回 = await p.evaluate(() => {
      const 页 = document.querySelector('#scene iframe'), 布 = 页.contentDocument.querySelector('#people canvas').getBoundingClientRect();
      const 人 = 页.contentWindow.__m.meeting.stage.figures;
      return { 盖满: 布.width >= 页.contentDocument.getElementById('people').clientWidth - 1, 还在走: 人.filter((x) => x.path).length };
    });
    check(回.盖满 && !回.还在走, '回来时画布照新窗口铺好，没有人还走在半路上', 说(回));
  }],

  右边的卡和开着的题: [顶上(), async ({ p, check }) => {
    await 会场好了(p);
    const 会 = p.frameLocator('#scene iframe');
    const 题 = () => p.evaluate(() => document.querySelector('#scene iframe').contentWindow.__m.answer.current);
    const 等题 = () => p.waitForFunction(() => document.querySelector('#scene iframe').contentWindow.__m.answer.current !== null);
    await 开(p);
    const 卡 = 会.locator('#content .card').last(), 组 = await 卡.getAttribute('data-id');
    await 卡.click({ position: { x: 20, y: 20 } });
    await 收完(p);
    const 看着 = await p.evaluate(() => document.querySelector('#scene iframe').contentWindow.__m.side.current);
    check(看着 === 组 && 关着在(await 样子(p), 首), '点右边一张卡：关上设置，看那一组', `${组} / ${看着}`);
    await 会.locator('#content [data-back]').click();
    await 会.locator('.waits button:visible', { hasText: '查看' }).first().click();
    await 等题();
    const 件 = await 题();
    await p.evaluate(() => { location.hash = '设置'; });
    await 亮了(p);
    check(await 题() === null, '开设置时，开着的题收起来');
    await p.evaluate((件) => { location.hash = `查看=${件}`; }, 件); // 点系统通知进来
    await 收完(p);
    await 等题();
    check(await 题() === 件 && 关着在(await 样子(p), 首), '开着设置时点通知进来：关上设置，那道题打开', `${件} / ${await 题()}`);
  }],

  还没装好就点开: [顶上(1500), async ({ p, check }) => {
    await 会场好了(p);
    await p.hover('#gear');
    await p.waitForSelector('#settings iframe', { state: 'attached' });
    check(!(await 样子(p)).齿, '手停上齿轮就先装着，不露出来');
    await p.mouse.move(10, 10);
    await 收完(p);
    check(true, '只是路过：过一会儿拿掉');
    await p.click('#gear');
    await p.waitForTimeout(700);
    const 早 = await p.evaluate(() => ({
      话: getComputedStyle(document.getElementById('settings'), '::before').content,
      亮: document.querySelector('#settings iframe').contentWindow.__亮相 ?? 0,
      透: getComputedStyle(document.querySelector('#settings iframe')).opacity,
    }));
    check(早.话 === '"正在打开"' && !早.亮 && 早.透 === '0', '没装好：说一声「正在打开」，不叫它亮相', 说(早));
    await 亮了(p);
    check(await p.evaluate(() => getComputedStyle(document.getElementById('settings'), '::before').content) === 'none', '装好了才亮相，那句话收掉');
  }],

  减少动态时立刻拿掉: [{ ...顶上(), 间: { reducedMotion: 'reduce' } }, async ({ p, check }) => {
    await 会场好了(p);
    await 开(p);
    const 在 = await p.evaluate(() => { document.getElementById('gear').click(); return !!document.querySelector('#settings iframe'); });
    check(!在, '关上的当下框就拿掉了');
  }],

  // 这一段用真的那栋楼，不顶占位页：手能不能进得去、出得来，要看真页面
  只用键盘开关: async ({ p, check }) => {
    await 会场好了(p);
    await p.focus('#gear');
    await p.keyboard.press('Enter');
    const 灯亮了 = () => document.querySelector('#settings iframe')?.contentDocument.getElementById('left')?.classList.contains('in');
    await p.waitForFunction(灯亮了, null, { timeout: 30000 });
    await p.keyboard.press('Tab');
    const 手在 = () => p.evaluate(() => {
      const 框 = document.querySelector('#settings iframe'), 里 = document.activeElement === 框 ? 框.contentDocument.activeElement : null;
      return 里 ? `楼里 ${里.tagName} ${里.className}` : `外面 ${document.activeElement.id || document.activeElement.tagName}`;
    });
    const 在 = await 手在();
    check(在.startsWith('楼里 BUTTON room'), '齿轮上按回车打开：Tab 第一下就落在楼里一扇窗上', 在);
    await p.keyboard.press('Escape');
    await 收完(p);
    check(await p.evaluate(() => document.activeElement.id) === 'gear', '在楼里按 Esc 关上：手回到齿轮上', await 手在().catch(() => ''));
  },

  几种窗口大小: [顶上(), async ({ p, check }) => {
    await 会场好了(p);
    for (const [width, height] of [[960, 640], [1100, 760], [1440, 900], [900, 900], [700, 1000], [1579, 1567]]) {
      await p.setViewportSize({ width, height });
      await 停稳(p, true);
      const 量 = await p.evaluate(() => {
        const 框 = (e) => e.getBoundingClientRect(), 量框 = (id) => 框(document.getElementById(id));
        const 齿 = 量框('gear'), 层 = 量框('settings'), 叶 = 量框('leaf');
        const 隔 = (b) => Math.max(b.left - 齿.right, 齿.left - b.right, b.top - 齿.bottom, 齿.top - b.bottom); // 负的就是叠上了
        const 签 = [...document.querySelectorAll('.tab')];
        return {
          齿宽: 齿.width, 出界: 齿.right > innerWidth || 齿.bottom > innerHeight,
          离: Math.min(...[...签, document.getElementById('mode'), document.querySelector('.mic')].map((e) => 隔(框(e)))),
          字放不下: 签.filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map((e) => e.id),
          层压玻璃: !(层.right <= 叶.left || 层.bottom <= 叶.top),
        };
      });
      check(量.齿宽 === 40 && !量.出界 && 量.离 >= 7.5, `${width}×${height}：齿轮离标签、开关、话筒都有 8`, 说(量));
      check(!量.字放不下.length && !量.层压玻璃, `${width}×${height}：标签的字放得下，设置那一层不压着右边的玻璃`, 说(量));
    }
    await p.setViewportSize({ width: 560, height: 900 });
    await 停稳(p, true);
    check(await p.evaluate(() => getComputedStyle(document.getElementById('gear')).display) === 'none', '手机那么窄：和开关一样收起来');
  }],
});
