// 走查「捎话」（原型/零件/共用/捎话.js）：一页里嵌着早会和「动态和日记」，焦点在里面时，外面那页照样收得到翻页的几个键和两指横滑。
// 照问答台看原型的样子来：外面那页自己也关在隔离框里，里外互相读不到。
// 查：1～5、← →、Esc、/ 收得到；字母键、带 Command 的、打字时按的、竖着滚的不捎；早会里有动静时每一下都画（以前当成没人看，慢三倍）。
// 再查外层和早会来回说的话：点开一组外面收得到；叫它让出右边一大块，它照做，会场收窄了几块地也跟着收；
// 外面翻着别的页（show: false）时，侧栏里的字让开、按 Esc 先归外面；翻回来又归早会；外面递进来的 Esc 早会照办、不再捎回去。
import { 分段走 } from '../../办公楼/测试/分段.mjs';
import { 开浏览器 } from '../../办公楼/测试/开浏览器.mjs';
import { 起小服务 } from '../../办公楼/测试/小服务.mjs';

const 外 = `<!doctype html><meta charset="utf-8"><style>html, body { margin: 0; height: 100% } #a, #b { position: relative; height: 50%; overflow: auto }</style>
<div id="a"></div><div id="b"></div><script type="module">
import { 嵌早会, 装块 } from '/我的办公室/五块.js';
import { 递进去 } from '/零件/共用/捎话.js';
const 记 = (话) => parent.postMessage({ 收到: 话 }, '*');
addEventListener('keydown', (e) => 记(e.key));
addEventListener('wheel', (e) => 记('滑' + e.deltaX));
addEventListener('message', (e) => { if (e.data?.早会 === '看组') 记('看组'); });
window.早 = 嵌早会(document.getElementById('a'), { mic: true });
window.递 = (键) => 递进去(window.早.框, 键);
装块(document.getElementById('b'), '动态');
</script>`;
const 顶 = `<!doctype html><meta charset="utf-8"><style>html, body, iframe { display: block; margin: 0; width: 100%; height: 100%; border: 0 }</style>
<iframe sandbox="allow-scripts" src="/外"></iframe><script>window.收 = []; addEventListener('message', (e) => { if (e.data?.收到) 收.push(e.data.收到); });</script>`;

const 台 = await 起小服务({ '/顶': 顶, '/外': 外 }), b = await 开浏览器({ args: ['--window-size=1440,1000'] });

// 开一页，等里面两块都装好。走完叫 收()：报没报错算一条，顺手把这间关了
async function 开一页(check) {
  const 间 = await b.newContext({ viewport: null }), p = await 间.newPage(), 错 = []; // 让 playwright 改画面大小的话，隔离框最底下那截会点不到
  p.on('pageerror', (e) => 错.push(e.message));
  await p.goto(`${台.根}/顶`);
  const 找 = async (名) => { for (;;) { const f = p.frames().find((x) => decodeURI(x.url()).includes(名)); if (f) return f; await p.waitForTimeout(20); } };
  const 会 = await 找('进度/M'), 河 = await 找('动态日记/D');
  await Promise.all([会.waitForFunction(() => window.__m, null, { timeout: 60000 }), 河.locator('.lane').first().waitFor({ timeout: 60000 })]);

  // 在 框 里做一件事，听外面那页收到的是不是正好这几句。话是排着队来的：先等到该来的都来了（最多 10 秒），
  // 再在同一个框里按一下 1 当「到了」，前面要是多捎了一句，一定排在这个 1 的前头
  const 听 = async (框, 说, 该, 做) => {
    await p.evaluate(() => { 收.length = 0; });
    await 做();
    await p.waitForFunction((几句) => 收.length >= 几句, 该 ? 该.split(' ').length : 0, { timeout: 10000 }).catch(() => {});
    await 框.evaluate(() => { setTimeout(() => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true })), 50); });
    await p.waitForFunction(() => 收.includes('1'), null, { timeout: 10000 }).catch(() => {});
    const 收到 = await p.evaluate(() => 收.join(' '));
    check(收到 === `${该} 1`.trim(), 说, 收到);
  };
  return { p, 会, 河, 找, 听, 收: async () => { check(!错.length, '全程没有报错', 错.join('；')); await 间.close(); } };
}

await 分段走({
  台上有人: async ({ check }) => {
    const { p, 会, 找, 听, 收 } = await 开一页(check);
    const 开组 = () => 会.evaluate(() => window.__m.open(window.__m.model.groups[0].id));
    await 听(会, '在早会里点开一组：外面那页收得到，好翻回来看它', '看组', 开组);
    const 外页 = await 找('/外'), 台上 = () => 会.evaluate(() => window.__m.meeting.speaker);
    const 送到 = async (说) => { // 外面跟早会说一句：里外隔着一道，话要走一会儿，早会真的收到了才接着往下
      await 会.evaluate(() => { window.__送到 = new Promise((好) => addEventListener('message', () => setTimeout(好), { once: true })); });
      await 外页.evaluate(说);
      await 会.evaluate(() => window.__送到);
    };
    const 递Esc = () => 送到(() => { 递('Escape'); });
    const 侧栏 = async (该) => { // 侧栏里的字露不露：淡完才算，最多等 5 秒，到时候还不是就照实说
      await 会.waitForFunction((该) => getComputedStyle(document.querySelector('#content > *')).visibility === 该, 该, { timeout: 5000 }).catch(() => {});
      return 会.evaluate(() => getComputedStyle(document.querySelector('#content > *')).visibility);
    };
    await 送到(() => { window.早.让({ show: false }); });
    const 让开 = await 侧栏('hidden');
    check(让开 === 'hidden', '外面翻到别的页：侧栏里的字让开，玻璃还在', 让开);
    await 听(会, '外面右边翻着别的页：台上有人时按 Esc，先归外面', 'Escape', async () => {
      await 会.locator('#room').click({ position: { x: 3, y: 3 } });
      await p.keyboard.press('Escape');
    });
    check(await 台上(), '这一下台上的人不动', await 台上());
    await 送到(() => { window.早.让({ show: true }); });
    const 回来 = await 侧栏('visible');
    check(回来 === 'visible', '外面翻回来了：侧栏里的字也回来', 回来);
    await 听(会, '外面翻回来了：Esc 归早会，不往外捎', '', () => p.keyboard.press('Escape'));
    check(await 台上() === null, '台上的人回座位了');
    await 听(会, '再点开这一组，外面又收到一句', '看组', 开组);
    await 听(会, '焦点在外面时按的 Esc 递进去，不再捎回来', '', 递Esc);
    check(await 台上() === null, '递进去的 Esc 也请得动台上的人');
    await 听(会, '没什么可关的时候递进去，也不来回传', '', 递Esc);
    await 收();
  },

  按键和横滑: async ({ check }) => {
    const { p, 会, 河, 听, 收 } = await 开一页(check);
    for (const [名, 框, 点哪] of [['早会', 会, '#room'], ['动态和日记', 河, '.lane']]) {
      await 框.locator(点哪).first().click({ position: { x: 3, y: 3 } });
      await 听(框, `焦点在「${名}」里：能翻页的键外面都收到，别的不捎`, '2 5 ArrowRight Escape /', async () => {
        for (const k of ['2', '5', 'a', 'Meta+3', 'ArrowRight', 'Escape', '/']) await p.keyboard.press(k);
      });
      await 听(框, `在「${名}」上：两指横滑收到，竖着滚不捎`, '滑60', async () => { await p.mouse.wheel(0, 90); await p.mouse.wheel(60, 4); });
    }
    await 听(会, '正在打字时按的数字不捎', '', () => 会.evaluate(() => {
      const 框 = document.body.appendChild(document.createElement('input'));
      框.dispatchEvent(new KeyboardEvent('keydown', { key: '3', bubbles: true }));
      框.remove();
    }));
    await 收();
  },

  画和让: async ({ check }) => {
    const { 会, 河, 找, 收 } = await 开一页(check);
    await 河.locator('.lane').first().click({ position: { x: 3, y: 3 } }); // 焦点放到「动态和日记」里
    // 放着不动本来就画得稀（会场画几帧.js），先让会场里有东西在动
    const [画, 该画] = await 会.evaluate(() => new Promise((好) => {
      const { renderer, tween } = window.__m.meeting.stage, 数 = renderer.info.render, 起 = 数.frame;
      tween(60000, () => {});
      let n = 0;
      const 每 = () => { if (++n < 60) requestAnimationFrame(每); else 好([数.frame - 起, n]); };
      requestAnimationFrame(每);
    }));
    check(画 >= 该画 - 2, '隔离框里、焦点不在早会上：会场里有动静，它照样每一下都画', `屏幕刷新 ${该画} 下画了 ${画} 下`);
    check(await 会.evaluate(() => document.getElementById('board').style.getPropertyValue('--toast-bottom')) === '76px', '话筒在的时候，早会的飘字让到它上面');
    const 场 = () => 会.evaluate(() => { // 会场多宽，最靠边的一块地离左右两边各多远
      const 框 = document.getElementById('people').getBoundingClientRect(), 们 = [...document.querySelectorAll('.field')].map((e) => e.getBoundingClientRect());
      return [框.width, Math.min(...们.map((r) => r.left - 框.left)), Math.min(...们.map((r) => 框.right - r.right))].map(Math.round);
    });
    const 外页 = await 找('/外'), 平时 = await 场();
    const 栏 = await 会.evaluate(() => {
      const 右 = (号) => document.getElementById(号).getBoundingClientRect().right;
      return 右('room') - 右('people');
    });
    await 外页.evaluate((栏宽) => { // 侧栏还占它那么宽，剩给会场 480
      document.getElementById('a').style.height = '900px';
      window.早.让({ lay: 'lr', inset: [0, innerWidth - 480 - 栏宽, 0, 0] });
    }, 栏);
    const 收进来了 = () => [...document.querySelectorAll('.field')].every((e) => e.getBoundingClientRect().right <= 480);
    await 会.waitForFunction(收进来了, null, { timeout: 20000 }).catch(() => {});
    const 挤了 = await 场(), 正中 = ([, 左, 右]) => 左 >= 16 && Math.abs(左 - 右) <= 1;
    check(平时[0] > 480 && 挤了[0] === 480 && 正中(平时) && 正中(挤了), '外面让早会挤到又窄又高：几块地跟着收，还在正中间', `${平时} → ${挤了}`);
    check((await fetch(`${台.根}/..%2fREADME.md`)).status === 404, '走查用的小服务只给 原型/ 里的文件，外面的不给');
    await 收();
  },
});
