// 进度的示例数据：7 个组（一组一层楼、一个项目），三条线都有，每组一份总计划。
// 时间都按「打开页面这一刻往前推多少分钟」写，页面一打开就是活的。
// 人的状态：working 在干活 / you 等你 / lead 等组长 / idle 空闲 / error 出错

export const LINES = [
  { id: 'dev', name: '项目开发' },
  { id: 'research', name: '探索研究' },
  { id: 'kb', name: '知识库整理' },
];
export const PERSON_STATE = { working: '在干活', you: '等你', lead: '等组长', idle: '空闲', error: '出错' };
export const STALL_MIN = 60; // 超过这么多分钟没有推进，算「好久没动」

const M = 60e3;
const p = (name, tool, status, doing, lead = false) => ({ name, tool, status, doing, lead });

function raw() {
  return [
    {
      id: 'hioffice', floor: '12F', name: 'hioffice', line: 'dev', goal: '看板第一版', last: 4,
      need: { who: '主控', what: '六个进度方案拼好了，请你挑一个' },
      people: [
        p('主控', 'Claude Code', 'you', '等你挑进度方案', true),
        p('Claude 2', 'Claude Code', 'working', '做进度方案 A、B、C'),
        p('Claude 3', 'Claude Code', 'working', '做进度方案 D、E、F'),
        p('Codex 1', 'Codex', 'lead', '「查看」页交了，等主控审'),
      ],
      plan: [
        { t: '定 3D 画面用什么做', s: 'done', at: 4300, why: '整栋楼要画成 3D，先定技术' },
        { t: '楼层页原型', s: 'done', at: 2900, why: '先看清一层楼里的人和事长什么样' },
        { t: '总计划条和展开面板', s: 'done', at: 1600, why: '每层楼要能看到自己的总计划' },
        { t: '我的办公室：拍板', s: 'done', at: 1240, why: '要你定的事集中到一处挨个拍' },
        { t: '我的办公室：进度', s: 'doing', since: 70, why: '拍板定了，「我的办公室」一块一块做，这次轮到进度',
          before: ['11-05 拍板选了方案 D', '11-06 两个 AI 各做三个方案，你来挑'] },
        { t: '我的办公室：出的问题', s: 'todo', why: '出错、卡住的 AI 要集中看到' },
        { t: '接上 Rex 真数据', s: 'todo', why: '示例数据换成真的 AI 状态' },
        { t: '第一版验收', s: 'todo', why: '全部做完，你从头点一遍' },
      ],
      recent: [
        { t: '拍板换成选人区和内容区', who: '主控', at: 1240 },
        { t: '进度方案 D 的数据和格子', who: 'Claude 3', at: 18 },
        { t: '进度方案 A 的第一版', who: 'Claude 2', at: 9 },
      ],
    },
    {
      id: 'histyle', floor: '8F', name: 'histyle-next', line: 'dev', goal: '规格-04：样式库后台', last: 12,
      need: { who: 'histyle-next-10', what: 'CI 放在哪台机器上跑？' },
      people: [
        p('histyle-next-10', 'Claude Code', 'you', '问你 CI 放哪跑', true),
        p('codex-3', 'Codex', 'idle', '待命'),
        p('codex-4', 'Codex', 'idle', '待命'),
        p('测试助手', 'Claude Code', 'working', '汇总 4 张工单的测试结论'),
      ],
      plan: [
        { t: '后台登录与权限', s: 'done', at: 3100, why: '后台只给你自己用' },
        { t: '样式上传和预览', s: 'done', at: 2200, why: '新样式要先看效果再上架' },
        { t: '批量导入旧样式', s: 'done', at: 900, why: '旧库里 70 多套要搬过来' },
        { t: '审查整改', s: 'doing', since: 260, why: 'd2 审查提了 6 个问题，M4 要在你后台示范前修好',
          before: ['11-02 工单 059～069 已部署待验收', '11-05 105 号合并部署'] },
        { t: '接上 CI', s: 'todo', why: '每晚合好几个 PR，手动跑检查会漏' },
        { t: '你在后台示范一遍', s: 'todo', why: '按你的真实用法走一遍' },
        { t: '发版', s: 'todo', why: '给团队推送更新' },
      ],
      recent: [
        { t: '105 号工单合并部署', who: 'histyle-next-10', at: 1300 },
        { t: '097、103 测试结论', who: '测试助手', at: 40 },
        { t: '104 测试结论', who: '测试助手', at: 12 },
      ],
    },
    {
      id: 'rongyue', floor: '9F', name: '荣悦台', line: 'dev', goal: '三端设计原型', last: 190, need: null,
      people: [
        p('荣悦台主控', 'Claude Code', 'idle', '上一项交了，没接下一件', true),
        p('设计助手', 'Codex', 'idle', '空闲'),
      ],
      plan: [
        { t: '六种风格各做一版', s: 'done', at: 6200, why: '先铺开看哪种风格合适' },
        { t: '对比度全部达标', s: 'done', at: 5800, why: '老人也要看得清' },
        { t: '电脑端精修', s: 'done', at: 900, why: '电脑端是主力' },
        { t: '辨认测试', s: 'doing', since: 190, why: '原生精工和 Material 太像，要找人认一认',
          before: ['10-22 六种风格验收通过', '辨认测试谁来看还没定'] },
        { t: '定稿交给开发', s: 'todo', why: '风格定了才能开工' },
      ],
      recent: [
        { t: '电脑端精修', who: '荣悦台主控', at: 900 },
        { t: '辨认测试的题目', who: '设计助手', at: 195 },
      ],
    },
    {
      id: 'vc', floor: '6F', name: '信息图收集', line: 'kb', goal: 'Visual Capitalist 全站信息图', last: 1, need: null,
      people: [p('xiaohuai-os-codex-2', 'Codex', 'working', '去重下载第 3 批', true)],
      plan: [
        { t: '摸清网站目录', s: 'done', at: 120, why: '先知道一共有多少张' },
        { t: '写下载和去重规则', s: 'done', at: 75, why: '同一张图常在几个栏目重复出现' },
        { t: '分批下载', s: 'doing', since: 50, why: '一次全下会被网站拦，分批慢慢下',
          before: ['优先直接下，受阻再用 Ego 后台浏览器'] },
        { t: '核对来源和索引', s: 'todo', why: '每张图要能找回原文' },
        { t: '整理进知识库', s: 'todo', why: '以后写文章能直接搜到' },
        { t: '抽查 50 张', s: 'todo', why: '确认没有下坏、下重' },
      ],
      recent: [
        { t: '第 1 批 400 张', who: 'xiaohuai-os-codex-2', at: 38 },
        { t: '第 2 批 400 张', who: 'xiaohuai-os-codex-2', at: 14 },
        { t: '去掉 37 张重复', who: 'xiaohuai-os-codex-2', at: 1 },
      ],
    },
    {
      id: 'xhai', floor: '5F', name: 'XiaoHuAI_OS', line: 'kb', goal: '推文入库', last: 115, need: null,
      people: [
        p('小虎组长', 'Claude Code', 'idle', '等组员', true),
        p('入库助手', 'Codex', 'error', 'Ego 登录失效，抓不到推文'),
      ],
      plan: [
        { t: '整理作者目录', s: 'done', at: 2600, why: '按作者归档，好找' },
        { t: '本周推文入库', s: 'doing', since: 300, why: '每周一次，把收藏的推文存进库',
          before: ['推文存成 md，按作者放'] },
        { t: '刷新语义搜索', s: 'todo', why: '新入库的要能搜到' },
        { t: '挑本周选题', s: 'todo', why: '从新素材里找能写的' },
      ],
      recent: [
        { t: '入库 62 条', who: '入库助手', at: 130 },
        { t: '整理作者目录', who: '小虎组长', at: 2600 },
      ],
    },
    {
      id: 'models', floor: '3F', name: '新模型横评', line: 'research', goal: '本月新模型横评', last: 9, need: null,
      people: [
        p('研究组长', 'Claude Code', 'working', '写横评提纲', true),
        p('跑分助手', 'Codex', 'working', '跑长文本测试'),
        p('资料助手', 'Claude Code', 'lead', '官方资料汇总交了，等组长看'),
      ],
      plan: [
        { t: '定要比的模型和题目', s: 'done', at: 400, why: '只比读者用得上的' },
        { t: '跑长文本测试', s: 'doing', since: 95, why: '读者最常问「能不能读完一本书」',
          before: ['题目用你上周收藏的三本书'] },
        { t: '跑做图和写作测试', s: 'todo', why: '这两项读者也常用' },
        { t: '写横评文章', s: 'todo', why: '结论要普通人看得懂' },
        { t: '你过一遍再发', s: 'todo', why: '发之前你定稿' },
      ],
      recent: [
        { t: '官方资料汇总', who: '资料助手', at: 30 },
        { t: '长文本第 1 本书', who: '跑分助手', at: 9 },
      ],
    },
    {
      id: 'topics', floor: '2F', name: '选题孵化', line: 'research', goal: '长期选题母体', last: 22, need: null,
      people: [p('选题助手', 'Claude Code', 'working', '从知识库里找能长期写的方向', true)],
      plan: [
        { t: '把近一个月素材聚成几堆', s: 'doing', since: 40, why: '先看素材自己长成什么样',
          before: ['只用知识库里你收藏过的'] },
        { t: '每堆起一个母题', s: 'todo', why: '一个母题能写好几篇' },
        { t: '你挑三个', s: 'todo', why: '你定写哪几个' },
      ],
      recent: [{ t: '聚出 5 堆', who: '选题助手', at: 22 }],
    },
  ];
}

// 把「多少分钟前」换成真时间
export function sample(now = Date.now()) {
  return raw().map((g) => ({
    ...g,
    last: now - g.last * M,
    plan: g.plan.map((it) => ({ ...it, at: it.at && now - it.at * M, since: it.since && now - it.since * M })),
    recent: g.recent.map((r) => ({ ...r, at: now - r.at * M })).sort((a, b) => b.at - a.at),
  }));
}

// —— 从一组的数据读出常用的几样 ——
export const doing = (g) => g.plan.find((it) => it.s === 'doing') ?? null;
export const doneCount = (g) => g.plan.filter((it) => it.s === 'done').length;
export const lead = (g) => g.people.find((x) => x.lead);
export const members = (g) => g.people.filter((x) => !x.lead);
export const stalled = (g, now = Date.now()) => !!doing(g) && now - g.last > STALL_MIN * M;
// 一组现在属于哪一类：you 等你 / stall 好久没动 / done 全做完 / move 在推进
export function state(g, now = Date.now()) {
  if (g.need) return 'you';
  if (!doing(g)) return 'done';
  if (stalled(g, now)) return 'stall';
  return 'move';
}
export const STATE_NAME = { you: '等你', stall: '好久没动', move: '在推进', done: '全做完' };

export function ago(t, now = Date.now()) {
  const m = Math.max(0, Math.round((now - t) / M));
  if (m < 1) return '刚刚';
  if (m < 60) return `${m} 分钟前`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} 小时${m % 60 >= 30 ? '半' : ''}前`;
  return `${Math.floor(h / 24)} 天前`;
}
export function dur(t, now = Date.now()) {
  const m = Math.max(1, Math.round((now - t) / M));
  if (m < 60) return `${m} 分钟`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} 小时${m % 60 >= 30 ? '半' : ''}` : `${Math.floor(h / 24)} 天`;
}
export const lineName = (id) => LINES.find((l) => l.id === id)?.name ?? id;
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// 去那一层楼：楼层页还不能直接跳到某一层，先带上楼层号打开
export const floorUrl = (g) => `../../../../原型/办公楼/office.html#${encodeURIComponent(g.floor)}`;
