// 极简版的左边（工单 35、37）：长河铺满，哪种窗口都不横着多出来、不伸到话筒底下、滚到底看得全，开关和五张标签各站各的；段多件多的路线图待在卡片里；
// 点侧栏、点长河，两边说的是同一组；连不上问答台时照实说。怎么换过来的在 两版真数据.mjs，长河自己写什么在 长河真数据.mjs。
// node 原型/零件/测试/极简左边.mjs（要先装浏览器控制工具，见 README；工具/跑检查.sh 的「走查极简」会跑它）
import { 走几段, 样例, 河框, 到头 } from './走查底子.mjs';

// 段多件多的项目：十段，走到第七段
const 十段 = [36, 26, 41, 184, 26, 28, 46, 40, 62, 22].map((几件, i) => ({
  名: `第${'一二三四五六七八九十'[i]}段事`, 态: i < 6 ? '做完' : i === 6 ? '在做' : '等你',
  件: Array.from({ length: 几件 }, (_, k) => ({ 名: `第 ${k} 件`, 态: i < 6 || k % 7 ? '做完' : '等你', 完: null })),
}));
// 窗口变了大小：等停稳，长河那个框也跟上它里面的高
async function 改窗口(p, 框, [w, h]) {
  await p.setViewportSize({ width: w, height: h });
  await 到头(p);
  const 差 = () => 框.evaluate((x) => x.contentDocument.documentElement.scrollHeight - x.offsetHeight), 到 = Date.now() + 5000;
  while (await 差() > 0 && Date.now() < 到) await p.waitForTimeout(50);
}

await 走几段({
  // —— 顶上的数；点侧栏、点长河，两边说的是同一组 ——
  点来点去: async ({ p, 会, 河, 台上, 等到, 到极简, check }) => {
    await 到极简();
    await 会.locator('#content .card').first().waitFor({ timeout: 30000 });
    const 顶上数 = () => 河.locator('.nums li').evaluateAll((们) => 们.map((x) => x.lastChild.textContent).join());
    check(await 顶上数() === '做完了', '长河顶上只写今天做完几件：几件在等你、定了几件右边写着，不摆两个对不上的数', await 顶上数());
    await 河.locator('#prev').click();
    check(await 顶上数() === '你定了,做完了', '翻到前一天：那天你定了几件、做完几件都写', await 顶上数());
    await 河.locator('#next').click();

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
  },

  各种窗口: async ({ p, 会, 到极简, check }) => {
    await 到极简();
    await 会.locator('#content .card').first().waitFor({ timeout: 30000 });
    for (const [w, h] of [[1951, 1308], [1573, 1304], [1440, 900], [960, 640], [900, 1250], [640, 900], [390, 844]]) {
      await 改窗口(p, 会.locator(河框), [w, h]);
      const 位 = await p.evaluate(() => {
        const 方 = (e) => e.getBoundingClientRect(), 碰 = (a, c) => a.left < c.right && c.left < a.right && a.top < c.bottom && c.top < a.bottom;
        const 开关 = 方(document.getElementById('mode')), 侧 = 方(document.querySelector('#scene iframe').contentDocument.getElementById('content'));
        const 签们 = [...document.querySelectorAll('.tab')], 签 = 签们.map(方), 竖 = 签[1].top > 签[0].top + 9;
        const 隔 = new Set(签.slice(1).map((r, i) => Math.round(竖 ? r.top - 签[i].bottom : r.left - 签[i].right)));
        const 歪 = 签们.filter((张, i) => { // 名字和件数都在自己那张标签里，横排时踩着同一条中线
          const 字 = [...张.querySelectorAll('.name b, .n[data-on]')].map(方), 框 = 签[i];
          return 字.some((r) => r.top < 框.top + 4 || r.bottom > 框.bottom - 4 || r.left < 框.left || r.right > 框.right)
            || (!竖 && 字.some((r) => Math.abs((r.top + r.bottom) / 2 - 框.top - 20) > 1));
        });
        const 最窄 = innerWidth < 600 ? 0 : 40;
        return { 碰: 签.some((r) => 碰(开关, r)) || 碰(开关, 侧), 出: 开关.right > innerWidth || 开关.bottom > innerHeight || 开关.width < 最窄,
          底: innerHeight - 开关.bottom, 右: innerWidth - 开关.right, 隔: [...隔].join('、'), 歪: 歪.map((张) => 张.dataset.id).join('、'),
          筒顶: 方(document.querySelector('.mic')).top };
      });
      const 量 = await 会.locator(河框).evaluate(async (框, 筒顶) => {
        const d = 框.contentDocument.documentElement, 卷 = 框.parentNode, 底 = (e) => e.getBoundingClientRect().bottom;
        const 藏着 = Math.min(32, 卷.scrollHeight - 卷.clientHeight);
        const 滚到 = async (多少) => { // 上、下两头各淡了多长
          卷.scrollTop = 多少;
          await new Promise((好) => { requestAnimationFrame(() => requestAnimationFrame(好)); });
          return ['--up', '--down'].map((x) => Math.round(parseFloat(卷.style.getPropertyValue(x)))).join();
        };
        const 尾 = await 滚到(1e6), 出 = 框.getBoundingClientRect().top + 底(框.contentDocument.querySelector('.route')) - 底(卷), 头 = await 滚到(0);
        return { 横: d.scrollWidth - 框.clientWidth, 切: d.scrollHeight - 框.offsetHeight, 出: Math.round(出), 离筒: Math.round(筒顶 - 底(卷)),
          淡对了: 头 === `0,${藏着}` && 尾 === `${藏着},0`, 头, 尾 };
      }, 位.筒顶);
      check(!位.碰 && !位.出, `${w}×${h}：开关整个在窗口里（手机那么窄不放），不压标签和侧栏`, `离底 ${位.底}，离右 ${位.右}`);
      check(位.隔 === '4' && !位.歪, `${w}×${h}：五张标签挨着，各隔 4；名字和件数都站在自己那张正中`, `隔 ${位.隔} ${位.歪}`);
      check(量.横 <= 0 && 量.切 <= 0 && 量.出 <= 0, `${w}×${h}：长河不横着多出来，滚到底看得全`, JSON.stringify(量));
      check(量.离筒 >= 8 && 量.淡对了, `${w}×${h}：长河到话筒上面就收住；哪头还有没看到的，哪头淡掉一截，到头全露出来`, JSON.stringify(量));
    }
  },

  // 路线图整个待在卡片里，再窄就横着滑、先露出走到的那一段；「现在」和「前面」一样高，竖线从它正中垂下来
  十段的路线图: [{ 头一份: { 日记: { ...样例.日记, 进度: { ...样例.日记.进度, 相册: 十段 } } } }, async ({ p, 会, 河, 到极简, check }) => {
    await 到极简();
    await 河.locator('.segs i').nth(9).waitFor({ timeout: 30000 });
    await 河.locator('.lane[data-name="相册"] .who').click();
    await 河.locator('.route li').nth(9).waitFor();
    for (const [w, h] of [[1951, 1308], [1573, 1304], [1440, 900], [960, 640]]) {
      await 改窗口(p, 会.locator(河框), [w, h]);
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
  }],

  // —— 断开了照实说 ——
  连不上问答台: async ({ 河, 写, 到极简, check }) => {
    await 到极简();
    写({ 连上: false, 日记: { ...样例.日记, 连上: false, 印: '断' } });
    await 河.locator('.off:not([hidden])', { hasText: '连不上问答台' }).waitFor({ timeout: 30000 });
    check(await 河.locator('.fish[data-st="wait"]').count() === 0, '连不上问答台：左边照实说，不留旧的在等你');
    写(样例);
    check(await 河.locator('.off').waitFor({ state: 'hidden', timeout: 30000 }).then(() => true, () => false), '又连上了，那句话自己收走');
  },
}, { 大小: [1951, 1308], 井号: '动态' });
