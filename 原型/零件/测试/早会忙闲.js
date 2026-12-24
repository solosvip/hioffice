// 早会分得清谁在忙、谁闲着，点小人就去找他（工单 41、42）：只用 node 的规则，和在画面里真点一遍的几段。由 真数据早会.mjs 走
import { translate, createLiveModel } from '../进度/M/真数据.js';
import { 找他, 指着说 } from '../进度/M/找他.js';
import { 样例, 忙闲样例, 照抄 } from './早会底子.mjs';
import { underBar } from './名字牌压人.js';

export async function 忙闲规则({ check }) {
  const eq = 照抄(check), t = translate(忙闲样例());
  const 组 = (名, d = t) => d.groups.find((g) => g.name === 名), 人 = (名, d = t) => d.groups.flatMap((g) => g.people).find((p) => p.name === 名);

  // 每个人的字、神态、头顶
  eq(t.groups.flatMap((g) => g.people.map((p) => [p.name, p.text, p.mood, p.badge])), [
    ['读书笔记-j0', '等你', 'waiting', true],
    ['相册-a1', '等你', 'waiting', true], ['相册-b2', '在忙', 'working', false], ['相册-c3', '等你', 'waiting', true], ['相册-d4', '等你点头', 'waiting', true],
    ['天气调研-h8', '刚忙完', 'done', true], ['记账本-e5', '停住了', 'error', true],
    ['音乐盒-f6', '等你', 'waiting', true], ['音乐盒-g7', '在忙', 'working', false], ['小工具-i9', '闲着', 'idle', true],
  ], '七种样子：字、神态、头顶挂不挂牌子');
  eq(t.groups.map((g) => [g.name, g.stateText, g.tone, g.mood, g.badge]), [
    ['读书笔记', '在等你', 'you', 'waiting', true], ['相册', '在等你', 'you', 'waiting', true], ['天气调研', '刚忙完', 'done', 'done', true],
    ['记账本', '停住了', 'stuck', 'error', true], ['音乐盒', '在等你', 'you', 'waiting', true], ['小工具', '闲着', 'stall', 'idle', true],
  ], '一组写哪几个字、组长头顶挂什么：有事等你最要紧，再照里面的人');
  eq([t.today.need, t.today.busy, t.today.known, t.today.duty], [5, 2, 9, 10], '停在终端里等点头的也算在等你；几个在忙（问着你的只算等你）、几个看得出');
  eq(['记账本-e5', '相册-d4', '小工具-i9', '相册-b2'].map((名) => 人(名).why),
    ['5 小时的额度用完了，16:40 清零', '想做一件事，等你准不准', '后台还有东西在跑', ''], '停住、等点头的说得出为什么；闲着的，后台还有东西没跑完也写明');
  const 远 = t.waits.filter((w) => w.far);
  eq(远.map((w) => [w.who, w.to]), [['相册-d4', '相册-d4']], '等点头的那件认得出：这里答不了，去找谁');

  // 组长自己在忙、组里没事等你：头顶「…」；看不出的照旧不挂；总计划全做完了，还有人忙就写在忙
  const 换 = (改) => { const s = 忙闲样例(); 改(s); return translate(s); };
  const 盒 = (d) => { const g = 组('音乐盒', d); return [g.stateText, g.mood, g.badge]; };
  const 没人问 = (s) => { for (const g of s.组) g.在等你 = []; };
  eq(盒(换(没人问)), ['在忙', 'working', true], '问的事撤下了：组长退回本来在忙，头顶「…」，这组写在忙');
  eq(人('音乐盒-f6', 换(没人问)).since, null, '退回来的，不知道从什么时候起，不写多久');
  eq(盒(换((s) => { 没人问(s); for (const g of s.组) for (const p of g.人) [p.状态, p.忙] = ['在岗', null]; })), ['在岗', 'done', false], '一个都看不出来：写在岗，不挂牌子');
  const 做完 = (状态, 忙) => 换((s) => {
    没人问(s);
    const g = s.组.find((x) => x.名 === '读书笔记');
    [g.人[0].状态, g.人[0].忙] = [状态, 忙];
  });
  eq([['在忙', true], ['闲着', false], ['在岗', null]].map(([a, b]) => { const g = 组('读书笔记', 做完(a, b)); return [g.stateText, g.mood, g.badge]; }),
    [['在忙', 'working', true], ['做完了', 'idle', true], ['做完了', 'done', true]], '总计划全做完：有人忙还是写在忙，没人忙才写做完了；看不出忙闲的组长挂勾');

  // 刚答掉、快照还没跟上：那个人退回他本来忙不忙
  const m = createLiveModel();
  m.load(忙闲样例());
  m.sent(m.waits.find((w) => w.who === '相册-c3').key);
  eq([人('相册-c3', m).text, 组('相册', m).stateText, m.today.need], ['闲着', '在等你', 4], '答掉一件：问的那个人退回闲着，组里还有别的就还是在等你');

  // 连不上问答台：终端里等点头的不靠它，照样摆；断开了：什么都不摆，字一律退成在岗，点了也不去
  const down = translate({ ...忙闲样例(), 连上: false }), lost = translate({ ...忙闲样例(), 断了: true });
  eq([down.waits.map((w) => w.who), down.today.need, down.today.busy, 人('相册-a1', down).text], [['相册-d4'], null, 4, '在忙'],
    '连不上问答台：只剩停在终端里等点头的，忙闲照样分得清');
  const 写着 = new Set(lost.groups.flatMap((g) => g.people.map((p) => p.text + p.why)));
  eq([lost.waits.length, [lost.today.busy, lost.today.known], [...写着]], [0, [0, 0], ['在岗']], '和看板断开：不拿旧的冒充，都写在岗');
  eq([lost, t].map((d) => d.groups.flatMap((g) => g.people).filter((p) => p.canGo).length), [0, 8], '断开了谁都切不过去；平常能切的八个');

  // 点他去哪
  const 到哪 = (g, 名) => { const 到 = 找他(g, 名); return 到.看?.slice(-4) ?? 到.去 ?? ''; };
  const 去哪 = (d) => Object.fromEntries(d.groups.flatMap((g) => g.people.map((p) => [p.name, 到哪(g, p.name)])));
  eq(去哪(t), {
    '读书笔记-j0': 'dddd', '相册-a1': 'bbbb', '相册-b2': '相册-b2', '相册-c3': 'cccc', '相册-d4': '相册-d4', '天气调研-h8': '天气调研-h8',
    '记账本-e5': '记账本-e5', '音乐盒-f6': 'aaaa', '音乐盒-g7': '', '小工具-i9': '小工具-i9',
  }, '点小人：问着你的看那件，别的翻到他那一格，切不过去的哪也不去');
  const 只留 = (谁) => 换((s) => {
    const g = s.组.find((x) => x.名 === '相册');
    g.在等你 = g.在等你.filter((w) => w.谁 === 谁); g.人[0].状态 = '在忙';
  });
  const 替 = 只留('相册-c3'), 只剩点头 = 只留('相册-d4');
  eq([去哪(替)['相册-a1'], 去哪(只剩点头)['相册-a1']], ['cccc', '相册-d4'], '组长头顶的「!」是替组员举的：点他就去看组员那件、去找那个组员');

  // 指着他冒的那一小条
  const 说 = (名, going, d = t) => {
    const s = 指着说(d.groups.find((g) => g.people.some((p) => p.name === 名)), 名, going);
    return [s.说.replace(/ · .*/, ' · 多久'), s.话, s.点];
  };
  eq(说('相册-b2'), ['在忙 · 多久', '', '点一下切过去'], '在忙的：忙了多久、点了会怎样');
  eq(说('记账本-e5'), ['停住了 · 多久', '5 小时的额度用完了，16:40 清零', '点一下切过去'], '停住的：为什么停');
  eq(说('相册-c3'), ['等你 · 多久', '搜索结果按时间排还是按相似度排', '点一下看它在问什么'], '问着你的：问的什么');
  eq(说('相册-d4', (名) => 名 === '相册-d4'), ['等你点头 · 多久', '想做一件事，等你准不准', '正在切过去'], '正在切的时候写着正在切');
  eq(说('天气调研-h8')[0], '刚忙完', '刚忙完的不写多久');
  eq(说('音乐盒-g7'), ['在忙 · 多久', '', ''], '切不过去、也没问什么的：不说点一下');
  eq(说('相册-a1', undefined, 替), ['在忙 · 多久', '相册-c3 在等你：搜索结果按时间排还是按相似度排', '点一下看它在问什么'], '组长替组员举着：说清是谁在等你');
  eq(说('相册-a1', undefined, 只剩点头)[2], '点一下切到 相册-d4', '点了是去找组员的：写明去谁那');
  eq(指着说(t.groups[0], '不在这组的人'), null, '人刚走：什么都不冒');

  // 组长自己停住了、组员还在问：点他、指着他都说他自己的，不替组员
  const 停 = 换(组长停住);
  const 要说 = ['停住了 · 多久', '5 小时的额度用完了，16:40 清零', '点一下切过去'];
  eq([去哪(停)['相册-a1'], 说('相册-a1', undefined, 停), 组('相册', 停).mood], ['相册-a1', 要说, 'waiting'], '组长停住：点下去翻到他自己那一格，小条说他为什么停');
}

// 相册的组长停住了，他自己问的那件没了；两个组员还在问
function 组长停住(s) {
  const g = s.组.find((x) => x.名 === '相册');
  Object.assign(g.人.find((p) => p.名 === '相册-a1'), { 状态: '停住', 忙: false, 话: '5 小时的额度用完了，16:40 清零' });
  g.在等你 = g.在等你.filter((w) => w.谁 !== '相册-a1');
}

// —— 在画面里真点一遍 ——
// 牌子不对、场上 整个函数交给页面去跑，里面不能引用外面的东西
// 头顶的牌子挂得对不对：谁的眼睛都不能挡；组员的贴着自己的头，在离组长远的那一边
function 牌子不对() {
  const { seats, stage, 小人地 } = window.__m.meeting, { left, top, width, height } = document.querySelector('#people').getBoundingClientRect();
  const v = new stage.THREE.Vector3(), 屏 = () => { v.project(stage.camera); return [left + ((v.x + 1) / 2) * width, top + ((1 - v.y) / 2) * height]; };
  const 都 = seats.flatMap((s) => [s.boss, ...s.members].map((f) => [f, s])), out = [];
  const 眼们 = 都.flatMap(([f]) => f.eyes.map((e) => { e.group.getWorldPosition(v); return [f.person.name, 屏()]; }));
  for (const [f, s] of 都) {
    if (!f.badge.visible) continue;
    const b = f.badgeEl.querySelector('.b-face').getBoundingClientRect(), r = b.width / 2, x = b.left + r, y = b.top + r, 名 = f.person.name;
    for (const [谁, [ex, ey]] of 眼们) if (Math.hypot(ex - x, ey - y) < r + 2) out.push(`${名}的牌子挡着${谁}的眼睛`);
    if (f === s.boss) continue;
    const a = f.body.geometry.attributes.position;
    let l = Infinity, 右 = -Infinity, 顶 = Infinity, 底 = -Infinity;
    for (let i = 0; i < a.count; i += 7) {
      v.fromBufferAttribute(a, i).applyMatrix4(f.body.matrixWorld);
      const [px, py] = 屏();
      l = Math.min(l, px); 右 = Math.max(右, px); 顶 = Math.min(顶, py); 底 = Math.max(底, py);
    }
    if (x < l - r || x > 右 + r || y < 顶 - r || y > (顶 + 底) / 2) out.push(`${名}的牌子没贴着他的头`);
    if ((x - (l + 右) / 2) * (小人地.get(f).x - 小人地.get(s.boss).x) < 0) out.push(`${名}的牌子挂到了靠组长那边`);
  }
  return out;
}
const 场上 = () => window.__m.meeting.seats.flatMap((s) => [s.boss, ...s.members]).map((f) => [
  f.person.name, f.status, f.badge.visible ? (f.badgeEl.classList.contains('mini') ? '小' : '大') + f.badgeEl.dataset.status : '',
]);

async function 看得出谁在忙({ f, eq, 推, 换大小, 拍 }) {
  await 推(样例());
  eq((await f.evaluate(场上)).filter(([, 态, 牌]) => 态 !== 'done' || 牌).sort(([a], [b]) => (a < b ? -1 : 1)),
    [['相册-a1', 'waiting', '大waiting'], ['相册-c3', 'waiting', '小waiting'], ['读书笔记-j0', 'waiting', '大waiting'], ['音乐盒-f6', 'waiting', '大waiting']],
    '看不出忙闲的：只有问着你的举着「!」，别人都安静坐着，不挂牌子');
  await 推(忙闲样例());
  const 该 = [
    ['小工具-i9', 'idle', '大idle'], ['天气调研-h8', 'done', '大done'], ['相册-a1', 'waiting', '大waiting'], ['相册-b2', 'working', ''],
    ['相册-c3', 'waiting', '小waiting'], ['相册-d4', 'waiting', '小waiting'], ['记账本-e5', 'error', '大error'], ['读书笔记-j0', 'waiting', '大waiting'],
    ['音乐盒-f6', 'waiting', '大waiting'], ['音乐盒-g7', 'working', ''],
  ];
  eq((await f.evaluate(场上)).sort(([a], [b]) => (a < b ? -1 : 1)), 该.sort(([a], [b]) => (a < b ? -1 : 1)), '每个人的神态、头顶挂什么：组员的牌子小一号，在忙的组员不挂');
  // 他又动了：还是那个人，换个神态，不是走了再来一个
  await f.evaluate(() => { for (const s of window.__m.meeting.seats) for (const x of s.members) x.记号 = x.person.name; });
  const 歇了 = 忙闲样例(), b2 = 歇了.组.find((g) => g.名 === '相册').人.find((p) => p.名 === '相册-b2');
  [b2.状态, b2.忙] = ['闲着', false];
  await 推(歇了);
  const 他 = () => window.__m.meeting.seats.flatMap((s) => s.members).filter((x) => x.person.name === '相册-b2').map((x) => [x.记号, x.status, x.badge.visible]);
  eq(await f.evaluate(他), [['相册-b2', 'idle', true]], '忙完歇下来：还是他，犯困、头顶「zz」');
  // 人人都挂牌子的时候最挤
  const 都闲 = 忙闲样例();
  for (const g of 都闲.组) for (const p of g.人) [p.状态, p.忙] = ['闲着', false];
  for (const 大小 of [[1440, 900], [1100, 760], [900, 900], [960, 640], [1280, 1307]]) {
    await 换大小(大小);
    for (const [叫, 快照] of [['七种样子', 忙闲样例()], ['人人闲着', 都闲]]) {
      await 推(快照);
      eq([await f.evaluate(牌子不对), await f.evaluate(underBar)], [[], []], `${大小.join('×')} ${叫}：牌子不挡谁的眼睛、贴着自己的头，都没被顶上那一叠压着`);
      await 拍(`9-忙闲-${叫}-${大小[0]}`);
    }
  }
}

async function 点小人({ page, f, check, eq, 推, 走, 拍 }) {
  const 叫过 = [], 回 = { 话: {} };
  await page.route('**/api/people/show', async (r) => { 叫过.push(r.request().postDataJSON().名); await r.fulfill({ json: await 回.话 }); }); // 不真叫 Rex
  await 推(忙闲样例());
  const 框 = await (await f.frameElement()).boundingBox();
  const 在哪 = async (名) => {
    const p = await f.evaluate((名) => {
      const { seats, stage } = window.__m.meeting;
      return stage.screenOf(seats.flatMap((s) => [s.boss, ...s.members]).find((x) => x.person.name === 名));
    }, 名);
    return [框.x + p.x, 框.y + p.y];
  };
  const 点 = async (名) => { await page.mouse.click(...await 在哪(名)); await 走(0.2); };
  const 等叫 = async (几回) => { for (let i = 0; i < 60 && 叫过.length < 几回; i++) await 走(0.05); await 走(0.1); };
  const 台上和题 = () => f.evaluate(() => [window.__m.meeting.speaker, window.__ans.log.map(([号]) => 号.slice(-4))]);
  const 条 = () => f.evaluate(() => {
    const el = document.querySelector('.point');
    if (el.hidden) return null;
    return { 字: [...el.querySelectorAll('b, p, small')].map((e) => e.innerText.replace(/ · .*/, '')), ...el.getBoundingClientRect().toJSON() };
  });

  // 指着：冒一小条，盖得住牌子、不出画面、不挡点
  await page.mouse.move(...await 在哪('相册-d4'));
  await 走(0.2);
  const d4 = await 条();
  eq(d4?.字, ['相册-d4等你点头', '想做一件事，等你准不准', '点一下切过去'], '指着停在终端里的那个：在等什么、点了会怎样');
  const 露着 = await f.evaluate(() => {
    const el = document.querySelector('.point'), r = el.getBoundingClientRect(), 们 = [el, ...document.querySelectorAll('.fig-badge, .fig-badge *')];
    for (const e of 们) e.style.pointerEvents = 'auto'; // 平常都不接鼠标，要问谁在最上面得先接一下
    const 点们 = [0.1, 0.3, 0.5, 0.7, 0.9].flatMap((x) => [0.15, 0.5, 0.85].map((y) => [r.left + r.width * x, r.top + r.height * y]));
    const 在 = 点们.every(([x, y]) => document.elementFromPoint(x, y)?.closest('.point'));
    for (const e of 们) e.style.pointerEvents = '';
    return 在;
  });
  check(露着 && d4.left >= 8 && d4.top >= 0, '那一小条盖在牌子上面，不出画面', JSON.stringify(d4));
  await 拍('9-指着');
  await page.mouse.move(框.x + 4, 框.y + 框.height - 4);
  await 走(0.2);
  eq(await 条(), null, '鼠标挪开就收起');

  // 点在忙的：翻到他那一格，不开答题；正在切的时候再点不算
  let 放 = null;
  回.话 = new Promise((好) => { 放 = 好; });
  await 点('相册-b2');
  await 等叫(1);
  await 点('相册-b2');
  eq([叫过, await 台上和题(), (await 条())?.字.at(-1)], [['相册-b2'], ['相册', []], '正在切过去'], '点在忙的：去叫他那一格，这组上台；连着点只算一回，写着正在切');
  放({});
  await 走(0.3);
  eq([await f.evaluate(() => document.querySelectorAll('.toast').length), (await 条())?.字.at(-1)], [0, '点一下切过去'], '切到了：不多说话');

  // 问着你的只开那件；切不过去的什么都不叫；名字牌只看这组；停在终端里的那件从哪点都是去切
  await 点('相册-c3');
  eq([叫过.length, await 台上和题()], [1, ['相册', ['cccc']]], '点问着你的：开他问的那件，不翻终端');
  await f.evaluate(() => window.__ans.close());
  await 点('音乐盒-g7');
  eq([叫过.length, (await 台上和题())[0], await 条().then((x) => x?.字)], [1, '音乐盒', ['音乐盒-g7在忙']], '切不过去的：只看这组，也不说「点一下」');
  await f.evaluate(() => document.querySelector('.seat[data-id="小工具"]').click());
  eq([叫过.length, (await 台上和题())[0]], [1, '小工具'], '点名字牌：只看这一组');
  await f.evaluate(() => window.__m.look(window.__m.model.waits.find((w) => w.far).id));
  await 等叫(2);
  eq([叫过.at(-1), await 台上和题()], ['相册-d4', ['相册', ['cccc']]], '「在等你」里要去终端点头的那件：直接切过去，不开答题');

  // 答完能答的，剩下要去终端里点头的：不替用户翻过去
  await f.evaluate(() => window.__m.look(window.__m.model.waits.find((w) => !w.far).id));
  for (let i = 0; i < 4; i++) { await f.evaluate(() => window.__ans.send()); await 走(0.2); }
  eq([叫过.length, await f.evaluate(() => [window.__m.answer.current, window.__m.waits.order.length])], [2, [null, 1]], '能答的都答完了：面板关掉，等点头的那件留着，不自己翻过去');

  // 没切成：飘字说清为什么，留得住；减弱动态效果时也看得见。答题那页先关掉：上面有哪条没过、把它留在那儿，会挡得点不着人
  await f.evaluate(() => window.__ans.close());
  for (const 减弱 of [false, true]) {
    await page.emulateMedia({ reducedMotion: 减弱 ? 'reduce' : 'no-preference' });
    回.话 = { 错: '他的窗口刚关掉，或者不在 Rex 里' };
    const 已 = 叫过.length;
    await 点('记账本-e5');
    await 等叫(已 + 1);
    const 飘 = await f.evaluate(() => {
      const el = document.querySelector('.toast'), 场 = document.querySelector('#people').getBoundingClientRect();
      if (!el) return null;
      const 动 = el.getAnimations(), 多浓 = (毫秒) => { for (const a of 动) { a.pause(); a.currentTime = 毫秒; } return +getComputedStyle(el).opacity; };
      const 浓 = [400, 5000].map(多浓), r = el.getBoundingClientRect();
      return [el.textContent, ...浓.map((x) => x > 0.9), r.left >= 场.left && r.right <= 场.right && r.bottom <= 场.bottom];
    });
    eq(飘, ['记账本-e5：他的窗口刚关掉，或者不在 Rex 里', true, true, true], `没切成${减弱 ? '（减弱动态效果）' : ''}：飘字说清为什么，留得住五秒`);
    await 走(6.5);
    eq(await f.evaluate(() => document.querySelectorAll('.toast').length), 0, '过一会儿自己收走');
  }
}

// —— 会场审出来的几处 ——
// 项目多的一份（12 组 34 人，各种样子掺着）：照忙闲样例现拼
function 项目多() {
  const s = 忙闲样例(), 模 = structuredClone(s.组.find((g) => g.名 === '相册'));
  const 态们 = [['在忙', true], ['闲着', false], ['刚忙完', false], ['在岗', null], ['停住', false]];
  ['旅行手账', '家常菜谱', '跑步记录', '家庭账单本', '播客剪辑台', '阳台种花提醒'].forEach((名, i) => s.组.push({
    ...structuredClone(模), 名, 楼: 8 + i, 在等你: [], 人: [0, 1, 2, 3].map((k) => ({ ...structuredClone(模.人[1]), 名: `${名}-${k}`, 组长: !k })),
  }));
  s.组.forEach((g, i) => g.人.forEach((p, k) => {
    if (['等你', '等准'].includes(p.状态)) return;
    const [状态, 忙] = 态们[(i + k) % 态们.length];
    Object.assign(p, { 状态, 忙, 话: 状态 === '停住' ? '5 小时的额度用完了，16:40 清零' : '' });
  }));
  return s;
}
// 整个函数交给页面去跑。指哪个小人得在页面里算好位置；回每个人的名字和他在框里的位置
const 人们 = () => {
  const { seats, stage } = window.__m.meeting;
  return seats.flatMap((s) => [s.boss, ...s.members]).map((f) => ({ 名: f.person.name, ...stage.screenOf(f) }));
};
// 眼下冒着的小条哪儿不对：出画面、碰着「在等你」那一叠、盖住他自己的脸
function 小条不对() {
  const el = document.querySelector('.point');
  if (el.hidden) return null;
  const { seats, stage } = window.__m.meeting, { left, top, width, height } = document.querySelector('#people').getBoundingClientRect();
  const r = el.getBoundingClientRect(), out = [];
  const 名 = [...el.querySelector('b').childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('');
  const 叠 = document.querySelector('.waits').getBoundingClientRect();
  if (r.left < 7 || r.right > innerWidth - 7 || r.top < 7 || r.bottom > innerHeight - 7) out.push(`${名}的小条出画面`);
  if (叠.height && Math.min(r.right, 叠.right) > Math.max(r.left, 叠.left) && Math.min(r.bottom, 叠.bottom) > Math.max(r.top, 叠.top)) out.push(`${名}的小条碰着在等你那一叠`);
  const f = seats.flatMap((s) => [s.boss, ...s.members]).find((x) => x.person.name === 名), v = new stage.THREE.Vector3();
  for (const e of f?.eyes ?? []) {
    e.group.getWorldPosition(v).project(stage.camera);
    const x = left + ((v.x + 1) / 2) * width, y = top + ((1 - v.y) / 2) * height;
    if (x > r.left && x < r.right && y > r.top && y < r.bottom) { out.push(`${名}的小条盖着他的脸`); break; }
  }
  return out;
}

async function 指一遍({ page, f, eq, 走, 换大小 }) {
  const 框 = async () => (await f.frameElement()).boundingBox();
  const 滚 = (deltaY) => f.evaluate((deltaY) => {
    document.querySelector('#people').dispatchEvent(new WheelEvent('wheel', { deltaY, bubbles: true, cancelable: true }));
    return document.querySelector('.waits').getBoundingClientRect().bottom; // 这一条以上是「在等你」，指不到人
  }, deltaY);
  for (const 大小 of [[1440, 900], [960, 640], [1280, 1307]]) {
    await 换大小(大小, 项目多());
    const o = await 框(), 坏 = [], 冒过 = new Set();
    for (const 推多少 of [-1e5, 260, 260, 1e5]) { // 放不下的窗口，滚一截指一截
      const 上 = await 滚(推多少);
      await 走(0.1);
      for (const p of await f.evaluate(人们)) {
        if (冒过.has(p.名) || p.y < 上 + 4 || p.y > o.height - 80) continue;
        await page.mouse.move(o.x + p.x, o.y + p.y);
        await 走(0.05);
        const 哪儿 = await f.evaluate(小条不对);
        if (哪儿) { 冒过.add(p.名); 坏.push(...哪儿); }
      }
    }
    eq([[...new Set(坏)], 冒过.size > 24], [[], true], `${大小.join('×')} 项目多：每个人指一遍，小条不碰那一叠、不出画面、不盖他的脸`);
  }
}

async function 停住和换人({ page, f, eq, 推, 走 }) {
  const 叫过 = [];
  await page.route('**/api/people/show', async (r) => { 叫过.push(r.request().postDataJSON().名); await r.fulfill({ json: {} }); });
  const 停 = 忙闲样例();
  组长停住(停);
  await 推(停);
  const 牌 = () => f.evaluate(() => {
    const s = window.__m.meeting.seats.find((t) => t.g.id === '相册');
    return [[s.boss, ...s.members].map((x) => (x.badge.visible ? x.badgeEl.dataset.status : '')), s.el.dataset.state];
  });
  eq(await 牌(), [['error', '', 'waiting', 'waiting'], 'need'], '组长停住、组员在问：组长头顶是他自己的「×」，组员的小牌和名字牌照旧在喊');
  const o = await (await f.frameElement()).boundingBox();
  const 中 = async (选) => { const r = await f.evaluate((选) => {
    const s = window.__m.meeting.seats.find((t) => t.g.id === '相册');
    const b = [s.boss, ...s.members].find((x) => x.person.name === 选).badgeEl.querySelector('.b-face').getBoundingClientRect();
    return [b.left + b.width / 2, b.top + b.height / 2];
  }, 选); return [o.x + r[0], o.y + r[1]]; };
  // 冒着的小条说的是谁：黑体那一行里直接写着的那几个字（后面跟的「怎样多久了」另套着一层）
  const 条 = () => f.evaluate(() => {
    const el = document.querySelector('.point');
    return el.hidden ? null : [...el.querySelector('b').childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('');
  });

  // 点牌子就是点他：大牌翻到组长那一格，小牌开那个组员问的那件
  await page.mouse.move(...await 中('相册-a1'));
  await 走(0.2);
  eq(await 条(), '相册-a1', '指着大牌冒的是他');
  await page.mouse.click(...await 中('相册-a1'));
  await 走(0.3);
  eq([叫过, await f.evaluate(() => window.__ans.log.length)], [['相册-a1'], 0], '点停住的组长的大牌：翻到他自己那一格，不开组员的题');
  await page.mouse.move(...await 中('相册-c3'));
  await 走(0.2);
  eq(await 条(), '相册-c3', '指着小牌冒的是那个组员');
  await page.mouse.click(...await 中('相册-c3'));
  await 走(0.3);
  eq(await f.evaluate(() => window.__ans.log.map(([号]) => 号.slice(-4))), ['cccc'], '点组员的小牌：开他问的那件');
  await f.evaluate(() => window.__ans.close());

  // 手不动，人走开了（他那个项目换了类，整组传到别的地上）：小条不能跟着他跑，指着谁说谁
  await 推(忙闲样例());
  const 在哪 = async () => (await f.evaluate(人们)).find((x) => x.名 === '相册-b2');
  const p = await 在哪();
  await page.mouse.move(o.x + p.x, o.y + p.y);
  await 走(0.2);
  eq(await 条(), '相册-b2', '指着 b2');
  const 换类 = 忙闲样例();
  换类.组.find((g) => g.名 === '相册').分类 = '没分类';
  await 推(换类);
  await 走(0.3);
  const q = await 在哪();
  eq([Math.hypot(q.x - p.x, q.y - p.y) > 40, await 条() === '相册-b2'], [true, false], '他挪走了：手不动，小条也换掉');
}

const 只会场 = { 只要会场: true, 只摆: true };
export const 忙闲的段 = {
  看得出谁在忙: [只会场, 看得出谁在忙], 点小人: [只会场, 点小人], 指一遍: [只会场, 指一遍], 停住和换人: [只会场, 停住和换人],
};
