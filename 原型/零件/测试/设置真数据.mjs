// 走查「设置」那一页（一栋楼）接真数据：起样例看板，用鼠标和键盘把每种改法走一遍。改了什么都问看板服务存成了什么，不只看画面。
// 跑法（要先装浏览器控制工具，见 README）：node 原型/零件/测试/设置真数据.mjs [--段 名]
import { 走几段, 样例 } from './走查底子.mjs';

const 页 = encodeURI('原型/零件/设置/B/index.html');
// 样例里六个项目都有人在：读书笔记 2 楼、相册 3、天气调研 4、记账本 5、音乐盒 6、小工具 7。添一个没人的，收得掉
const 楼层表 = { ...样例.楼层表, 菜谱: { 楼: 9, 分类: '没分类', 能收: true } };
const 房 = (名) => `.room[data-name="${名}"]`, 牌 = (类) => `.sign[data-kind="${类}"]`;
const 空页 = '<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,">';

// —— 问看板服务 ——
async function 账(场) {
  const j = await (await fetch(`${场.网址}api/board`)).json();
  return { 类: j.分类们.join(), 住: Object.fromEntries(Object.entries(j.楼层表).map(([名, x]) => [名, `${x.楼} ${x.分类}`])) };
}
// 要 = { 类: '甲,乙', 项目名: '楼 类' }；项目写 undefined 是该没了。到时候还不对，照实把读到的记下来
async function 查账(场, 条, 要) {
  const 取 = (x, k) => (k === '类' ? x.类 : x.住[k]), 合 = (x) => Object.entries(要).every(([k, v]) => 取(x, k) === v);
  const 到 = Date.now() + 5000;
  let x = await 账(场);
  while (!合(x) && Date.now() < 到) { await 场.p.waitForTimeout(30); x = await 账(场); }
  场.check(合(x), 条, Object.keys(要).map((k) => `${k}=${取(x, k) ?? '没有了'}`).join(' '));
}

// —— 看页面 ——
// 楼不动了：排法连着四帧没变；平常还要手上拎的那块收走了
const 稳 = (p, 拎着 = false) => p.waitForFunction((拎着) => new Promise((好) => {
  const 样 = () => { const f = window.__楼.法; return JSON.stringify([f.总高, [...f.行], [...f.列]]); };
  let 上 = 样(), 静 = 0;
  const 看 = () => {
    const 这 = 样();
    静 = 这 === 上 && (拎着 || !document.querySelector('.lifted')) ? 静 + 1 : 0;
    上 = 这;
    if (静 >= 4) 好(true); else requestAnimationFrame(看);
  };
  requestAnimationFrame(看);
}), 拎着, { timeout: 15000 });
async function 开(场) {
  await 场.p.goto(场.网址 + 页);
  await 场.p.waitForFunction(() => window.__楼?.法, null, { timeout: 30000 });
  await 稳(场.p);
}
const 话 = (p) => p.evaluate(() => { const s = document.getElementById('say'); return s.dataset.on === '1' ? s.querySelector('span').textContent : ''; });
async function 查话(场, 该) {
  await 场.p.waitForFunction((该) => document.querySelector('#say[data-on="1"] span')?.textContent === 该, 该, { timeout: 5000 }).catch(() => {});
  const 实 = await 话(场.p);
  场.check(实 === 该, `底下说：${该}`, 实 || '（没话）');
}
const 在焦点 = (p, 选) => p.evaluate((选) => !!document.activeElement?.matches(选), 选);
const 中 = async (p, 选) => { const r = await p.locator(选).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
// 某层某一类那一格的正中（屏幕上的）；类写「缝」是中间那条缝
const 格中 = (p, 楼, 类) => p.evaluate(([楼, 类]) => {
  const f = window.__楼.法, [a, b] = 类 === '缝' ? f.缝 : f.列.get(类), [c, d] = f.行.get(楼), r = document.querySelector('.site').getBoundingClientRect();
  return [r.left + (a + b) / 2, r.top + (c + d) / 2];
}, [楼, 类]);
// 画面和看板存的对一遍：每个项目的那扇窗落在它那一层那一类
async function 查画面(场, 条) {
  await 稳(场.p);
  const { 住 } = await 账(场);
  const 画 = await 场.p.evaluate(() => {
    const f = window.__楼.法, s = document.querySelector('.site').getBoundingClientRect();
    const 哪 = (表, v) => [...表].find(([, [a, b]]) => v >= a && v < b)?.[0];
    return Object.fromEntries([...document.querySelectorAll('.room')].map((e) => {
      const r = e.getBoundingClientRect();
      return [e.dataset.name, `${哪(f.行, r.top + r.height / 2 - s.top)} ${哪(f.列, r.left + r.width / 2 - s.left)}`];
    }));
  });
  const 错 = Object.keys({ ...住, ...画 }).filter((名) => 住[名] !== 画[名]);
  场.check(!错.length, 条, 错.map((名) => `${名} 画在 ${画[名]}、存的是 ${住[名]}`).join('；'));
}

// —— 动手 ——
// 按住甲拖到乙上头（先挪一小步：挪过 5 像素才算拖）
async function 拎(p, 甲, 乙) {
  await p.mouse.move(...甲);
  await p.mouse.down();
  await p.mouse.move(甲[0] + 12, 甲[1] - 12, { steps: 2 });
  await p.mouse.move(...乙, { steps: 6 });
}
async function 拖(p, 甲, 乙) { await 拎(p, 甲, 乙); await p.mouse.up(); await 稳(p); }
// 别处改：另一个窗口点的、总控改的，对这一页来说都是这样
const 别处 = (p, 料) => p.evaluate(async (料) => (await (await fetch('/api/floors', {
  method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hioffice-Key': window.__总控口令 }, body: JSON.stringify(料),
})).json()), 料);
const 等说 = (p, 名, 含) => p.waitForFunction(([名, 含]) => document.querySelector(`.room[data-name="${名}"]`)?.getAttribute('aria-label').includes(含), [名, 含]);

// 字不压字、不出窗口，每一列的字和人都离柱子一样远；楼再高，最高最低那层都滚得到
async function 看排版(场) {
  const { p, check, w, h } = 场;
  await 开(场);
  const { 高 } = await p.evaluate(() => ({ 高: window.__楼.法.总高 }));
  const 量 = () => p.evaluate(() => {
    const r = (e) => e.getBoundingClientRect(), 碰 = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const 压 = (们) => 们.flatMap((a, i) => 们.slice(i + 1).filter((b) => 碰(r(a), r(b))).map((b) => `${a.textContent}×${b.textContent}`));
    const 取 = (选) => [...document.querySelectorAll(选)].filter((e) => r(e).width && !e.hidden);
    const 字 = 取('.nm b, .nm small, .no b'), 招 = 取('.sign'); // 招牌滚的时候浮在楼上头，只和招牌比
    const { 家们, camera, renderer } = window.__楼.楼.看看, 宽 = renderer.domElement.clientWidth;
    const 柱 = (名) => r(document.querySelector(`.room[data-name="${名}"]`)).left, 差 = (数们) => Math.max(...数们) - Math.min(...数们);
    const 字离 = 取('.nm b').map((e) => r(e).left - 柱(e.textContent.replaceAll('\n', '')));
    const 人离 = [...家们].map(([名, 家]) => ((家.人们[0].root.position.clone().project(camera).x + 1) / 2) * 宽 - 柱(名));
    return {
      齐: Math.min(...字离) > 7 && 差(字离) < 0.5 && 差(人离) < 0.5 ? '' : `字离柱子 ${字离.map((x) => x.toFixed(1))}；人 ${人离.map((x) => x.toFixed(1))}`,
      压: [...压(字), ...压(招)],
      出: [...取('.nm b'), ...招].filter((e) => r(e).left < 0 || r(e).right > innerWidth).map((e) => e.textContent),
      截: 取('.nm b').filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent),
    };
  });
  const 查 = async (处) => {
    const x = await 量();
    check(!x.压.length && !x.出.length && !x.截.length, `${w}×${h} ${处}：字不压字、不出窗口、不截`, JSON.stringify(x));
    check(!x.齐, `${w}×${h} ${处}：每一列的字和人都离柱子一样远`, x.齐);
  };
  const 滚到 = async (上) => {
    await p.mouse.move(w / 2, h / 2);
    await p.mouse.wheel(0, 上 ? -9999 : 9999);
    await p.waitForFunction((上) => {
      const y = document.querySelector('.yard');
      return 上 ? y.scrollTop === 0 : Math.abs(y.scrollTop - (y.scrollHeight - y.clientHeight)) < 2;
    }, 上, { timeout: 3000 }).catch(() => {});
    await p.evaluate(() => new Promise((好) => requestAnimationFrame(() => requestAnimationFrame(好))));
  };
  const 全在 = (名) => p.evaluate(([名]) => {
    const 框 = (e) => e.getBoundingClientRect(), r = 框(document.querySelector(`.room[data-name="${名}"]`));
    const 顶 = Math.max(...[...document.querySelectorAll('.sign')].map((e) => 框(e).bottom));
    return { 对: r.top >= 顶 - 1 && r.bottom <= innerHeight, 量: `${Math.round(r.top)}～${Math.round(r.bottom)}，招牌到 ${Math.round(顶)}` };
  }, [名]);
  const 最高 = await p.evaluate(() => {
    const 上 = (e) => e.getBoundingClientRect().top;
    return [...document.querySelectorAll('.room')].sort((a, b) => 上(a) - 上(b))[0].dataset.name;
  });
  if (高 > h) {
    const 离底 = await p.evaluate(() => { const y = document.querySelector('.yard'); return y.scrollHeight - y.clientHeight - y.scrollTop; });
    check(Math.abs(离底) < 2, `楼比窗口高（${Math.round(高)} 对 ${h}）：一上来先看底下几层`, `离底 ${离底}`);
  }
  await 查('打开时');
  const 底 = await 全在('读书笔记');
  check(底.对, '最底下那层整间看得到', 底.量);
  await 滚到(true);
  await 查('滚到顶');
  const 上 = await 全在(最高);
  check(上.对, '最高那层整间看得到，没被招牌盖住', 上.量);
  await 滚到(false);
  const 回 = await 全在('读书笔记');
  check(回.对, '滚回底，最底下那层还在', 回.量);
}

await 走几段({
  打开: async (场) => {
    const { p, check } = 场;
    await 开(场);
    await 查画面(场, '每个项目都画在看板存的那一层、那一类');
    const 名们 = await p.evaluate(() => [...document.querySelectorAll('.nm b')].map((b) => b.textContent.replaceAll('\n', '')));
    check(名们.sort().join() === Object.keys(楼层表).sort().join(), '名字都写出来了', 名们.join());
    const 法 = await p.evaluate(() => ({ 楼们: window.__楼.法.楼们, 列: [...window.__楼.法.列] }));
    check(法.楼们[0] === 10 && 法.楼们.at(-1) === 2, '最底下是 2 楼，顶上多留一层空的', 法.楼们.join());
    const [末, 次] = [法.列.at(-1), 法.列.at(-2)];
    check(末[0] === '没分类' && 末[1][0] > 次[1][1], '「没分类」在最右，和主楼隔着一道缝', JSON.stringify(法.列));
  },
  拖人对调: async (场) => {
    const { p, check } = 场;
    await 开(场);
    await 拖(p, await 中(p, 房('读书笔记')), await 格中(p, 5, '项目开发'));
    await 查账(场, '拖到有人的楼：两家对调，拖的那家类也换了', { 读书笔记: '5 项目开发', 记账本: '2 项目开发' });
    await 查话(场, '读书笔记搬到 5 楼，和记账本对调了，归到「项目开发」了');
    await 查画面(场, '画面跟着换过来');
    // 「知识库」空了，牌子上没有数：名字还在牌子正中
    const 歪 = await p.evaluate(() => [...document.querySelectorAll('.sign')].map((e) => {
      const 牌 = e.getBoundingClientRect(), 字 = [...e.querySelectorAll('.kd, span, small')].map((x) => x.getBoundingClientRect()).filter((r) => r.width);
      return [e.textContent, Math.round(Math.min(...字.map((r) => r.left)) - 牌.left - (牌.right - Math.max(...字.map((r) => r.right))))];
    }).filter(([, 差]) => Math.abs(差) > 1));
    check(!歪.length, '招牌上的字左右留的一样多', JSON.stringify(歪));
    await p.click('#say button');
    await 查账(场, '点「撤销」：两家和类都回去', { 读书笔记: '2 知识库', 记账本: '5 项目开发' });
    await 查话(场, '改回来了');
  },
  撤销只退一步: async (场) => {
    const { p } = 场;
    await 开(场);
    await 拖(p, await 中(p, 房('读书笔记')), await 格中(p, 8, '知识库'));
    await 查账(场, '拖到空楼层：搬过去，类不变', { 读书笔记: '8 知识库' });
    await 查话(场, '读书笔记搬到 8 楼了');
    await 拖(p, await 中(p, 房('相册')), await 格中(p, 3, '探索研究'));
    await 查账(场, '同一层拖到别的类：只换类', { 相册: '3 探索研究' });
    await 查话(场, '相册归到「探索研究」了');
    await p.keyboard.press('Meta+z');
    await 查账(场, '⌘Z 只退最后那一下', { 相册: '3 项目开发', 读书笔记: '8 知识库' });
    await p.keyboard.press('Meta+z');
    await p.waitForTimeout(200);
    await 查账(场, '再按一次，不会接着往前退', { 相册: '3 项目开发', 读书笔记: '8 知识库' });
  },
  连着按撤销: async (场) => {
    const { p, check } = 场;
    await 开(场);
    await 拖(p, await 中(p, 房('读书笔记')), await 格中(p, 8, '知识库'));
    await 查账(场, '先搬一家', { 读书笔记: '8 知识库' });
    let 发了 = 0;
    // 让它回得慢：第二下一定赶在头一下回话之前
    await p.route('**/api/floors', async (r) => { 发了++; await new Promise((好) => setTimeout(好, 200)); await r.continue(); });
    await p.keyboard.press('Meta+z');
    await p.keyboard.press('Meta+z');
    await 查账(场, '⌘Z 连着按两下：退一步', { 读书笔记: '2 知识库' });
    await 查话(场, '改回来了');
    await p.waitForTimeout(300);
    check(发了 === 1 && await 话(p) === '改回来了', '第二下没什么可撤，不发出去，也不冒一句「退不回去」', `发了 ${发了} 次，${await 话(p)}`);
  },
  拖到缝里: async (场) => {
    const { p, check } = 场;
    await 开(场);
    await 拖(p, await 中(p, 房('天气调研')), await 格中(p, 4, '缝'));
    await 查账(场, '松在那条缝里：多开一类，人就在里头', { 类: '知识库,项目开发,探索研究,新的一类', 天气调研: '4 新的一类' });
    check(await 在焦点(p, `${牌('新的一类')} input`), '招牌上开着改名的框，手就在里头');
    await p.keyboard.type('客户');
    await p.keyboard.press('Enter');
    await 查账(场, '打字回车：改成了', { 类: '知识库,项目开发,探索研究,客户', 天气调研: '4 客户' });
    await p.waitForSelector(`${牌('客户')} .kd`);
    check(await 在焦点(p, `${牌('客户')} .kd`) && !(await p.locator('.sign input').count()), '手到那块招牌上，框收起来了');
    await 稳(p);
    await 拖(p, await 中(p, 房('小工具')), await 格中(p, 7, '缝'));
    await 查账(场, '再拖一个进缝：又多一类', { 小工具: '7 新的一类' });
    await p.keyboard.press('Enter');
    await p.waitForTimeout(200);
    check(await 在焦点(p, `${牌('新的一类')} .kd`) && !(await p.locator('.sign input').count()), '直接回车：名字照旧，同一下回车不会又把框点开');
  },
  松手和Esc: async (场) => {
    const { p, check } = 场;
    await 开(场);
    const 原 = JSON.stringify(await 账(场));
    const 没动 = async (条) => {
      await p.waitForTimeout(200);
      const 现 = JSON.stringify(await 账(场)), 说 = await 话(p);
      check(现 === 原 && !说, 条, 说 || (现 === 原 ? '' : 现));
    };
    await 拖(p, await 中(p, 房('音乐盒')), [6, 6]);
    await 没动('松在楼外面：什么都没改、不冒话');
    await 查画面(场, '人回到原来那扇窗');
    await 拎(p, await 中(p, 房('音乐盒')), await 格中(p, 3, '项目开发'));
    check(await p.locator('.lifted').count() === 1, '拖着的时候手上挂着一块牌子');
    await p.keyboard.press('Escape');
    await 稳(p);
    await p.mouse.up();
    await 没动('拖着按 Esc：什么都没改');
  },
  小卡: async (场) => {
    const { p, check } = 场;
    await 开(场);
    await p.click(房('天气调研'));
    await p.click('#pc [data-kind="知识库"]');
    await 查账(场, '小卡里换类', { 天气调研: '4 知识库' });
    await 查话(场, '天气调研归到「知识库」了');
    check(await p.isVisible('#pc'), '换完卡还开着');
    await p.click('#pc [data-floor="3"]');
    await 查账(场, '点楼层：和那一层住着的对调', { 天气调研: '3 知识库', 相册: '4 项目开发' });
    check(!(await p.locator('#pc [data-gone]').count()), '有人在的项目没有「收掉」');
    await p.click('#pc [data-add]');
    await p.keyboard.type('没分类');
    await p.keyboard.press('Enter');
    const 说 = () => p.locator('#pc .how').textContent();
    check((await 说()).includes('换一个名字'), '起了不让的名：卡里说为什么', await 说());
    await p.hover('#pc [data-floor="5"]');
    await p.hover('#pc header');
    check((await 说()).includes('换一个名字') && await p.inputValue('#pc input') === '没分类', '鼠标在卡里挪，那句话和写的字都还在', await 说());
    await p.fill('#pc input', '资料');
    await p.keyboard.press('Enter');
    await 查账(场, '换个名字就成了：多一类，项目也归进去', { 类: '知识库,项目开发,探索研究,资料', 天气调研: '3 资料' });
    await p.waitForSelector('#pc input', { state: 'detached' });
    await p.keyboard.press('Escape');
    check(!(await p.isVisible('#pc')), 'Esc 关上');
    await p.click(房('菜谱'));
    await p.click('#pc [data-gone]');
    await 查账(场, '没人的能收掉', { 菜谱: undefined });
    await p.waitForSelector('#pc', { state: 'hidden' });
    await 查话(场, '菜谱收掉了，9 楼空出来了');
    await p.click('#say button');
    await 查账(场, '收掉也撤得回来', { 菜谱: '9 没分类' });
  },
  只用键盘: async (场) => {
    const { p, check } = 场;
    await 开(场);
    await p.focus(房('相册'));
    await p.keyboard.press('Enter');
    check(await 在焦点(p, '#pc [aria-checked="true"]'), '回车打开小卡，手在现在这一类上');
    await p.keyboard.press('ArrowDown');
    await p.keyboard.press('Enter');
    await 查账(场, '方向键挑类、回车定', { 相册: '3 探索研究' });
    await p.waitForFunction(() => document.activeElement?.matches('#pc [data-kind="探索研究"][aria-checked="true"]'));
    for (let i = 0; i < 6 && !(await 在焦点(p, '#pc .fl')); i++) await p.keyboard.press('Tab');
    for (const 键 of ['ArrowDown', 'ArrowRight', 'ArrowRight', 'Enter']) await p.keyboard.press(键); // 从最上一排头一个（10 楼）走到 8 楼
    await 查账(场, '楼层按钮也能用方向键走、回车定', { 相册: '8 探索研究' });
    await p.waitForFunction(() => document.activeElement?.matches('#pc [data-floor="8"][aria-current]'));
    for (let i = 0; i < 16 && !(await 在焦点(p, '#pc .ks button')); i++) await p.keyboard.press('Shift+Tab');
    for (let i = 0; i < 6 && !(await 在焦点(p, '#pc [data-add]')); i++) await p.keyboard.press('ArrowDown');
    await p.keyboard.press('Enter');
    await p.keyboard.type('摄影');
    await p.keyboard.press('Enter');
    await 查账(场, '加一类也不用鼠标', { 类: '知识库,项目开发,探索研究,摄影', 相册: '8 摄影' });
    await p.waitForSelector('#pc [data-kind="摄影"][aria-checked="true"]');
    await p.keyboard.press('Escape');
    check(!(await p.isVisible('#pc')) && await 在焦点(p, 房('相册')), 'Esc 关上，手回到那扇窗上');
  },
  招牌: async (场) => {
    const { p, check } = 场;
    await 开(场);
    await p.click(`${牌('知识库')} .kd`);
    await p.keyboard.type('阅读');
    await p.keyboard.press('Enter');
    await 查账(场, '点招牌改名', { 类: '阅读,项目开发,探索研究', 读书笔记: '2 阅读' });
    await p.waitForSelector(`${牌('阅读')} .kd`);
    await 稳(p);
    await p.click(`${牌('阅读')} .kd`);
    await p.keyboard.type('项目开发');
    await p.keyboard.press('Enter');
    const 为什么 = await p.locator('.sign .no-good').textContent();
    check(为什么 === '已经有「项目开发」了' && await p.locator('.sign input').count() === 1, '撞名：框底下写着为什么，框还开着', 为什么);
    await p.keyboard.press('Escape');
    check(!(await p.locator('.sign input').count()) && await 在焦点(p, `${牌('阅读')} .kd`), 'Esc 不改，手回到招牌上');
    await 查账(场, '撞名和 Esc 都没改什么', { 类: '阅读,项目开发,探索研究' });
    await p.focus(`${牌('项目开发')} .kd`);
    await p.keyboard.press('Alt+ArrowLeft');
    await 查账(场, 'Alt+← 往左挪一个', { 类: '项目开发,阅读,探索研究' });
    await 稳(p);
    await 拖(p, await 中(p, `${牌('探索研究')} .kd`), await 中(p, 牌('项目开发')));
    await 查账(场, '拖着招牌换先后', { 类: '探索研究,项目开发,阅读' });
    await p.hover(牌('项目开发'));
    await p.click(`${牌('项目开发')} .x`);
    await 查账(场, '叉掉一类：里面的项目回「没分类」', { 类: '探索研究,阅读', 相册: '3 没分类', 记账本: '5 没分类', 音乐盒: '6 没分类' });
    await 查话(场, '「项目开发」删掉了，里面 3 个项目先不分类');
    await p.keyboard.press('Meta+z');
    await 查账(场, '⌘Z：类和里面的项目都回去', { 类: '探索研究,项目开发,阅读', 相册: '3 项目开发', 记账本: '5 项目开发', 音乐盒: '6 项目开发' });
  },
  别处改: async (场) => {
    const { p, check, 写 } = 场;
    await 开(场);
    const 回 = await 别处(p, { 做: '换楼', 项目: '相册', 楼: 8 });
    check(回.好, '别处改得成', JSON.stringify(回));
    await 等说(p, '相册', '8 楼');
    await 查画面(场, '页面跟着变');
    check(!(await 话(p)), '别处变的不冒话', await 话(p));
    await p.click(房('记账本'));
    await p.click('#pc [data-add]');
    await p.keyboard.type('半个');
    const 还在 = async () => await p.inputValue('#pc input') === '半个' && await 在焦点(p, '#pc input');
    await 别处(p, { 做: '加类', 名: '外面' });
    await p.waitForSelector(牌('外面'));
    check(await 还在(), '打着新类名时别处加了一类：写了一半的字还在');
    const 原说 = await p.getAttribute(房('相册'), 'aria-label');
    写({ 楼层表, 组: 样例.组.map((g) => (g.名 === '相册' ? { ...g, 人: g.人.slice(0, 1) } : g)) });
    await p.waitForFunction((原) => document.querySelector('.room[data-name="相册"]').getAttribute('aria-label') !== 原, 原说);
    check(await 还在(), '别家有人走了：写了一半的字还在');
    await p.keyboard.press('Escape');
    await p.keyboard.press('Escape');
    await p.click(房('菜谱'));
    await 别处(p, { 做: '收掉', 项目: '菜谱' });
    await p.waitForSelector('#pc', { state: 'hidden' });
    check(!(await p.locator(房('菜谱')).count()), '小卡开着的项目在别处收掉了：卡关上，窗也没了');
  },
  拖着时别处改: async (场) => {
    const { p, check } = 场;
    await 开(场);
    await 拎(p, await 中(p, 房('读书笔记')), await 格中(p, 8, '知识库'));
    await 别处(p, { 做: '换楼', 项目: '小工具', 楼: 10 });
    await 等说(p, '小工具', '10 楼');
    check(await p.locator('.lifted').count() === 1, '别处把楼加高了一层，手上拎的没丢');
    await 稳(p, true);
    await p.mouse.move(...await 格中(p, 8, '知识库'), { steps: 2 });
    await p.mouse.up();
    await 稳(p);
    await 查账(场, '松手照样落到指着的那一格', { 读书笔记: '8 知识库', 小工具: '10 没分类' });
    await 拎(p, await 中(p, 房('菜谱')), await 格中(p, 6, '没分类'));
    await 别处(p, { 做: '收掉', 项目: '菜谱' });
    await 稳(p);
    check(!(await p.locator('.lifted').count()), '拎着的项目在别处收掉了：手上那块收走');
    await p.mouse.up();
    await p.waitForTimeout(200);
    await 查账(场, '……松手也不再改什么', { 菜谱: undefined, 音乐盒: '6 项目开发' });
    await 拎(p, await 中(p, `${牌('知识库')} .kd`), await 中(p, 牌('探索研究')));
    await 别处(p, { 做: '删类', 名: '知识库' });
    await p.waitForSelector(`.signs ${牌('知识库')}`, { state: 'detached' }); // 手上拎的那块影子也叫这个名，不算
    await p.mouse.move(...await 中(p, 牌('项目开发')), { steps: 2 });
    await p.mouse.up();
    await 稳(p);
    await 查账(场, '拖着的招牌在别处删了：手一动就收走，先后不变', { 类: '项目开发,探索研究' });
  },
  不让改和够不着: [{ 许错: true }, async (场) => {
    const { p, check, 断开 } = 场;
    await 开(场);
    const 原 = JSON.stringify(await 账(场)), 前 = JSON.stringify(await p.locator(房('读书笔记')).boundingBox());
    const 原样 = async () => JSON.stringify(await p.locator(房('读书笔记')).boundingBox()) === 前;
    await p.route('**/api/floors', (r) => r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ 错: '这会儿不让改' }) }));
    await 拖(p, await 中(p, 房('读书笔记')), await 格中(p, 8, '知识库'));
    await 查话(场, '这会儿不让改');
    check(await 原样() && JSON.stringify(await 账(场)) === 原, '服务不答应：那栋楼原样，存的也没变');
    await p.unroute('**/api/floors');
    await 断开(); // 等它真走了：收工那一会儿，早先连着的还能办最后一件事
    await 拖(p, await 中(p, 房('读书笔记')), await 格中(p, 8, '知识库'));
    await 查话(场, '和看板断开了，没改成');
    check(await 原样(), '够不着服务：那栋楼原样');
    const 别的 = 场.错.filter((x) => !x.includes('api/floors'));
    check(!别的.length, '除了故意弄出来的，没有别的报错', 别的.join('；'));
  }],
  最小的窗口: [{ 大小: [552, 640], 头一份: { 楼层表: { ...楼层表, 旅行手册: { 楼: 16, 分类: '没分类', 能收: true } } } }, 看排版],
  又高又窄: [{ 大小: [1011, 1567] }, 看排版],
  嵌在别的页里: async (场) => {
    const { p, check } = 场;
    await p.route('**/outer.html', (r) => r.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `${空页}<script>window.got = []; addEventListener('message', (e) => got.push(JSON.stringify(e.data)));</script>
        <iframe src="/${页}?embed&nopolish&${encodeURIComponent('等')}" style="width: 900px; height: 700px; border: 0"></iframe>`,
    }));
    await p.goto(`${场.网址}outer.html`);
    const 好了 = await p.waitForFunction(() => window.got.includes('{"设置":"好了"}'), null, { timeout: 30000 }).then(() => true, () => false);
    check(好了, '画好了往外说一声「好了」');
    const f = p.frames()[1], 亮着 = () => f.evaluate(() => document.getElementById('left').classList.contains('in'));
    check(!(await 亮着()), '网址带「等」：先黑着');
    await p.evaluate(() => document.querySelector('iframe').contentWindow.postMessage({ 设置: '亮相' }, '*'));
    await f.waitForFunction(() => document.getElementById('left').classList.contains('in'), null, { timeout: 5000 }).catch(() => {});
    check(await 亮着(), '收到「亮相」才亮');
    const 捎到 = () => p.evaluate(() => window.got.filter((x) => x.includes('"键"')));
    await p.mouse.click(20, 690); // 手先进到里面那一页：点在楼外面的空地上
    for (const 键 of ['1', 'Meta+z', 'Escape']) await p.keyboard.press(键);
    await p.waitForFunction(() => window.got.some((x) => x.includes('Escape')), null, { timeout: 5000 }).catch(() => {});
    const 到了 = await 捎到();
    check(到了.join() === '{"键":"1","连":false},{"键":"Escape","连":false}', '自己没用掉的 1、Esc 捎给外面，⌘Z 不捎', 到了.join(' '));
    await f.focus('.room[data-name="相册"]');
    await p.keyboard.press('Enter');
    await f.waitForSelector('#pc');
    await p.keyboard.press('Escape');
    await f.waitForSelector('#pc', { state: 'hidden' });
    await p.waitForTimeout(100);
    check((await 捎到()).length === 到了.length, '小卡开着时 Esc 只关卡，不往外捎', (await 捎到()).join(' '));
  },
}, {
  头一份: { 楼层表 },
  // 底子先开根上那一页（整个「我的办公室」），这里用不着，换成空页，省下它的几秒
  先: async (p) => { await p.route((u) => u.pathname === '/', (r) => r.fulfill({ contentType: 'text/html', body: 空页 })); },
});
