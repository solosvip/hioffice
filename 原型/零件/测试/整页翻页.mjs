// 「我的办公室」右边翻来翻去，别的都不动：三页的名字、那句话、白卡都在原处，白卡离玻璃都是 16；窗口拉宽拉窄，标签和早会是同一种排法；翻一页会场的画布一次都不换大小；
// 翻着别的页点会场里的小人，翻回来看的就是他那一组。标签上写的对不对在 整页真数据.mjs，两版换来换去在 两版真数据.mjs。
// node 原型/零件/测试/整页翻页.mjs（要先装浏览器控制工具，见 README；工具/跑检查.sh 的「走查翻页」会跑它）
import { 走几段, 里面, 框在, 场框, 停稳, 到头 } from './走查底子.mjs';

const 会场好了 = (会) => Promise.all(['#people canvas', '#content .card'].map((选) => 会.locator(选).first().waitFor({ timeout: 30000 })));

await 走几段({
  // 三页都站在侧栏那块玻璃上：内容多高就多高，长出来的在玻璃里面滚，白卡离玻璃边都是 16
  三页的白卡: async ({ p, check }) => {
    const 高们 = [];
    for (const 号 of ['用量', '出问题', '定时']) {
      await p.click(`#tab-${号}`); await 里面(p, 号).locator('.card').first().waitFor({ timeout: 30000 }); await 到头(p);
      const { 离, 高 } = await 框在(p, 号).evaluate((框) => {
        const 外 = 框.getBoundingClientRect(), 叶 = document.getElementById('leaf').getBoundingClientRect(), 比 = 外.width / 框.offsetWidth;
        const 卡们 = [...框.contentDocument.querySelectorAll('.card')].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect()); // 藏着的不算
        const 左 = 外.left + Math.min(...卡们.map((r) => r.left)) * 比, 右 = 外.left + Math.max(...卡们.map((r) => r.right)) * 比;
        const 圆 = (x) => Math.round(x * 10) / 10;
        const 见 = (选) => [...框.contentDocument.querySelectorAll(选)].find((e) => e.getClientRects().length)?.getBoundingClientRect();
        const 高 = ['.top h2', '.sum', '.card'].map(见).map((r) => (r ? 圆(外.top - 叶.top + r.top * 比) : '没有')).join();
        return { 离: [左 - 叶.left, 叶.right - 右].map(圆), 高 };
      });
      check(离.every((x) => Math.abs(x - 16) <= 0.5), `${号}：白卡离玻璃左右都是 16，和「进行中」的卡片对齐`, 离.join());
      高们.push(高);
    }
    check(高们.every((高) => 高 === '16,64,100'), '翻来翻去，三页的名字、那句话、白卡都在同一个高度', 高们.join('；'));
  },

  // 外面和早会自己是同一种排法。1000～1047 宽时出过岔子——标签到了底下，早会却还是左右排
  窗口拉宽拉窄: async ({ p, 会, check }) => {
    await 会场好了(会);
    for (const [宽, 高, 该] of [[1020, 1250, 'wide,lr'], [980, 1250, 'tall,tb'], [960, 640, 'wide,lr'], [1440, 900, 'wide,lr']]) {
      await p.setViewportSize({ width: 宽, height: 高 }); await 到头(p);
      const 排 = [await p.evaluate(() => document.documentElement.dataset.form), await 会.locator('#board').getAttribute('data-layout')].join();
      check(排 === 该, `${宽}×${高}：标签和早会是同一种排法`, 排);
    }
  },

  // 翻一页，会场不让位：画布一次都不重画大小（应用里换一次画布大小要卡一下）
  画布不换大小: async ({ p, 会, check }) => {
    const 画布 = 会.locator('#people canvas').first(), 多出 = () => 画布.evaluate((c) => c.clientWidth - c.parentElement.clientWidth);
    await 会场好了(会); await 停稳(p);
    for (let 回 = 0; 回 < 100 && await 多出(); 回++) await p.waitForTimeout(100);
    await 画布.evaluate((c) => {
      window.__换 = 0;
      new MutationObserver(() => window.__换++).observe(c, { attributes: true, attributeFilter: ['width', 'height'] });
    });
    await p.click('#tab-用量'); await 停稳(p); await p.waitForTimeout(700); // 会场要是真变窄了，画布过半秒才跟着换
    const 布 = { 换了: await 画布.evaluate(() => window.__换), 多出: await 多出() };
    check(!布.换了 && !布.多出, '翻一页，会场的画布一次都不换大小，正好和会场一样宽', JSON.stringify(布));
  },

  点会场里的小人: async ({ p, 会, 镜头停了, check }) => {
    await 会场好了(会);
    await p.click('#tab-用量'); await 到头(p); await 镜头停了();
    const 他 = await 会.locator('body').evaluate(() => {
      const { meeting } = window.__m, 组 = meeting.seats.at(-1).g.id, { x, y } = meeting.where(组);
      return { 组, 在: [x, y] };
    });
    const 框角 = await p.locator(场框).boundingBox();
    await p.mouse.click(框角.x + 他.在[0], 框角.y + 他.在[1]);
    await p.locator('#tab-早会[aria-selected="true"]').waitFor({ timeout: 10000 }).catch(() => {});
    const 看着 = [await p.locator('.tab[aria-selected="true"]').getAttribute('id'), await 会.locator('body').evaluate(() => window.__m.meeting.speaker)].join();
    check(看着 === `tab-早会,${他.组}`, '翻着「用量」点会场里的小人：翻回来，看的就是他那一组', 看着);
    await 会.locator('body').press('Escape');
    const 全部 = await 会.locator('#content[data-mode="all"]').waitFor({ timeout: 10000 }).then(() => true, () => false);
    check(全部 && !(await 会.locator('body').evaluate(() => window.__m.meeting.speaker)), '再按 Esc：他回座位，侧栏回到全部');
  },
});
