// 早会接真数据的规则（工单 20），只用 node：看板快照翻成早会认的样子——谁在等你、几件、先后、做到哪，连不上时不冒充。
// 走法：node 原型/零件/测试/真数据早会.mjs --只规则（在画面里真点一遍的是 真数据早会.mjs 的另外几段）
import { translate, createLiveModel } from '../进度/M/真数据.js';
import { createModel, stateOf, progress, counts, ago } from '../进度/M/model.js';
import * as 侧栏 from '../进度/M/侧栏数据.js';
import { arrange } from '../进度/M/在等你排队.js';
import { spreadTags } from '../进度/半圆/名字牌让位.js';
import { 样例, 照抄 } from './早会底子.mjs';

export async function 规则({ check }) {
  const eq = 照抄(check);
  const t = translate(样例());
  eq(t.link, 'ok', '快照正常：连接正常');
  eq(t.lines.map((l) => l.id), ['知识库', '项目开发', '探索研究', '没分类'], '工作分类按楼层从低到高排，「没分类」排最后');
  eq(t.groups.map((g) => [g.name, g.floor, g.line]), [
    ['读书笔记', '2F', '知识库'], ['相册', '3F', '项目开发'], ['天气调研', '4F', '探索研究'],
    ['记账本', '5F', '项目开发'], ['音乐盒', '6F', '项目开发'], ['小工具', '7F', '没分类']], '组按楼层从低到高（新项目往后添，别人不用挪）');
  eq(t.groups.map((g) => stateOf(g)), ['need', 'need', 'moving', 'moving', 'need', 'moving'], '一组只分在等你、在岗、做完了：没总计划、久没动静都算在岗');
  const photo = t.groups.find((g) => g.name === '相册');
  eq(counts(photo), { done: 1, total: 3 }, '总计划按段数：做完 1 段，共 3 段');
  eq(Math.round(progress(photo) * 1000), 444, '进度：做完的段算 1，在做的段按做完几件算（1/3）');
  eq(progress(t.groups.find((g) => g.name === '小工具')), 0, '没开进度的项目：进度 0，不是算不出来');
  eq(photo.people.map((p) => [p.name, p.lead, p.st === 'waiting']),
    [['相册-a1', true, true], ['相册-b2', false, false], ['相册-c3', false, true], ['相册-d4', false, false]], '组长在前；等你的是自己有事问着的人');
  check(photo.people.every((p) => Array.isArray(p.look) && p.look.length === 2), '每个人都有样子（形状、颜色）');
  eq(t.waits.map((w) => w.id.slice(-4)), ['aaaa', 'bbbb', 'dddd', 'cccc'], '在等你的先后：急的在前，同样急的等得久的在前');
  eq(t.waits.filter((w) => w.risk).map((w) => w.id.slice(-4)), ['bbbb'], '高危看得出来');
  eq(t.today, { need: 4, duty: 10, busy: 0, known: 0, decided: 2, done: 1 }, '今天几个数：在等你几件、在岗几个 AI（一个都看不出忙不忙）、定了几件、做完几件');
  eq(t.news.slice(0, 2).map((n) => [n.floor, n.name, n.kind]), [['3F', '相册', 'need'], ['3F', '相册', 'need']], '「刚刚」来自动态，问的算要你定');

  // 全做完、又没人在问：做完了
  const all = 样例();
  const nb = all['组'].find((g) => g['名'] === '读书笔记');
  nb['在等你'] = []; nb['人'][0]['状态'] = '在岗';
  eq(stateOf(translate(all).groups.find((g) => g.name === '读书笔记')), 'done', '总计划每段都做完、没人在问：做完了');

  eq(translate({ ...样例(), 分类们: ['探索研究', '知识库', '项目开发'] }).lines.map((l) => l.id), ['探索研究', '知识库', '项目开发', '没分类'],
    '设置页里排过先后：照排的来，不再看楼层');

  // 一个项目都还没分过类：不画分区和圆牌
  const none = 样例();
  for (const g of none['组']) g['分类'] = '没分类';
  eq(translate(none).lines, [{ id: '没分类', name: '没分类', quiet: true }], '全是没分类：只有一类，地上不画分区和圆牌');

  // 「几分钟前」和问答台一样舍掉零头（答题面板里并排摆着两边的时间）
  const 过了 = (分) => 1000 * 60e3 - 分 * 60e3;
  eq([ago, 侧栏.ago].map((f) => [0.9, 3.7, 59.9, 119.9].map((分) => f(过了(分), 1000 * 60e3))),
    [['刚刚', '3 分钟前', '59 分钟前', '1 小时前'], ['刚刚', '3 分钟前', '59 分钟前', '1 小时半前']], '几分钟前、几小时前：零头舍掉，不四舍五入');
  eq([3.7, 59.9].map((分) => 侧栏.dur(过了(分), 1000 * 60e3)), ['3 分钟', '59 分钟'], '已经多久：也舍掉零头');

  // 连不上问答台、和看板断开：旧的「在等你」不当真的
  for (const [name, patch, link] of [['连不上问答台', { 连上: false }, 'down'], ['和看板断开', { 断了: true }, 'lost']]) {
    const r = translate({ ...样例(), ...patch });
    eq(r.link, link, `${name}：认得出`);
    check(!r.waits.length && r.groups.every((g) => stateOf(g) !== 'need' && g.people.every((p) => p.st === 'duty')), `${name}：一件在等你的都不摆出来`);
    eq([r.today.need, r.today.decided, r.today.done], [null, null, null], `${name}：靠问答台的三个数写不出来，不写 0 冒充`);
  }
  eq(translate(null).groups, [], '快照还没到：一个组都没有，没有示例数据');
  eq(translate(null).link, 'wait', '快照还没到：写明在接');

  // 断线又连上：一直在等你的那几组不算新冒出来的，刚做好的也不算又做好一遍；连着的时候真来了新的才跳
  for (const [name, patch] of [['连不上问答台', { 连上: false }], ['和看板断开', { 断了: true }]]) {
    const m = createLiveModel(), off = { ...样例(), ...patch };
    for (const g of off['组']) g['最近'] = [];
    m.load(样例());
    m.load(off);
    const back = m.load(样例());
    eq([back.raised, back.cheered], [[], []], `${name}又恢复：没有新事，谁都不跳`);
    const more = 样例(), g = more['组'][0];
    g['在等你'] = [...g['在等你'], { ...more['组'].flatMap((x) => x['在等你'])[0], 号: '新来的' }];
    eq(m.load(more).raised, [g['名']], `${name}又恢复以后：真来了新的，那一组跳一下`);
  }
  // 看板刚起来时各项目的进度晚几秒才读到：头一次有不算刚做完，往后真做完一件才算
  {
    const m = createLiveModel(), bare = 样例(), more = 样例(), g = more['组'].find((x) => x['名'] === '相册');
    for (const x of bare['组']) x['总计划'] = x['最近'] = [];
    m.load(bare);
    eq(m.load(样例()).cheered, [], '进度头一次读到：不算刚做完，谁都不跳');
    g['最近'] = [{ 话: '刚写回来的那一件', 时间: more.时间 }, ...g['最近']];
    eq(m.load(more).cheered, ['相册'], '往后真做完一件：那一组跳一下');
  }

  // 半圆的旧会场（进度/半圆）里名字牌挤在一起：不挤的不动，挤的让开，出画面的收回来
  {
    const tag = (x, y) => ({ x, y, w: 100, h: 24 });
    const box = ([t, [dx, dy]]) => ({ l: t.x + dx - 50, r: t.x + dx + 50, t: t.y + dy, b: t.y + dy + 24 });
    const apart = (a, b) => a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
    eq(spreadTags([tag(100, 0), tag(300, 0)], [], 800).map(([, m]) => m), [[0, 0], [0, 0]], '名字牌不挤：一张都不挪');
    const tight = spreadTags([tag(200, 0), tag(230, 10), tag(260, 0)], [], 800).map(box);
    check(tight.every((a, i) => tight.every((b, j) => i === j || apart(a, b))), '三张名字牌挤在一起：让开以后谁也不压谁');
    const [edge] = spreadTags([tag(20, 0)], [], 800).map(box);
    check(edge.l >= 3, '名字牌伸出画面：收回来');
    eq(spreadTags([], [], 800), [], '一张名字牌都没有：不出错');
    const kept = spreadTags([tag(200, 0), { ...tag(299, 0), last: [0, 0] }], [], 800).map(box);
    check(apart(...kept), '上回的位置和别的名字牌叠着 1 像素：不沿用');
    const head = { l: 140, r: 260, t: 20, b: 120, of: 'b', give: 2 }; // 别组的头顶伸到牌子底下，横着挪不出它的范围
    eq(spreadTags([{ ...tag(200, 0), id: 'a' }], [head], 800).map(([, m]) => m), [[0, -8]], '横着、往下都躲不开别人的头：往上提一点，不压它');
    const few = (pts) => spreadTags([{ ...tag(200, 0), id: 'a' }], [{ l: 230, r: 260, t: 10, b: 40, of: 'b', give: 1, pts }], 800, { gentle: true })[0][1];
    eq([few([[255, 30]]), few([[245, 12]])[0] < 0], [[0, 0], true], '组少时照老办法摆：方框碰到、真身没盖到就不挪；真盖到了才躲');
    const by = (x, pts) => ({ l: x + 30, r: x + 60, t: 10, b: 40, of: 'z', give: 1, pts }); // 牌子右下角旁边站着别组的人
    const two = spreadTags([{ ...tag(200, 0), id: 'a' }, { ...tag(500, 0), id: 'c' }], [by(200, [[245, 12]]), by(500, [[555, 30]])], 800, { gentle: true });
    const moveOf = (id) => two.find(([t]) => t.id === id)[1];
    eq([moveOf('a')[0] < 0, moveOf('c')], [true, [0, 0]], '组少时只挪真盖到人的那一块，只是方框碰到的原地不动');
  }

  eq(arrange(['a'], [{ id: 'a', since: 1 }, { id: 'b', since: 2, urgent: true }]), ['b', 'a'], '新来的急事插到不急的前面');
  eq(arrange(['a'], [{ id: 'a', since: 1 }, { id: 'b', since: 2, urgent: true }], 'a'), ['a', 'b'], '正开着的那件不被新来的急事顶掉');
  eq(arrange(['u', 'a'], [{ id: 'u', since: 1, urgent: true }, { id: 'a', since: 2 }, { id: 'v', since: 3, urgent: true }]),
    ['u', 'v', 'a'], '急事排在急事后面');
  eq(arrange([], [{ id: 'x', since: 5 }, { id: 'y', since: 9, urgent: true }]), ['y', 'x'], '第一次看到：急的在前');

  // 示例数据那条路照旧
  const demo = createModel();
  const dh = demo.byId('hioffice');
  eq([stateOf(dh), Math.round(progress(dh) * 1000), demo.groups.length], ['need', 550, 7], '示例数据的状态和进度和以前一样');
}
