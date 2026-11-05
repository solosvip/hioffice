// 示例数据：楼里有哪几组、每组几个人、各在什么状态。只给原型用，以后整份换成汇总程序给的真实快照。
// 和用什么 AI 工具无关：每条只带一个 tool 字段写明是在哪个工具里干的（Claude Code、Codex、Grok Bot、MUSE、Rex……）
// 对外：sample(now) → { floors, needs, arrivals, problems, accepts, progress, routines, feed, quota, week }；demoFeed(push)
// 每组一间办公室（「我的办公室」不是其中一间，是看这一切的那一屏）。line 是这组属于哪条工作线
const floors = [
  { id: 'hioffice', label: '12F', name: 'hioffice', line: '项目开发', accent: 'sage', members: [
    { name: '主控', tool: 'Claude Code', status: 'waiting', doing: '「从看板回复」做到哪一步，等你定', lead: true },
    { name: 'Claude 2', tool: 'Claude Code', status: 'working', doing: '写汇总程序：读 Rex 分屏列表' },
    { name: 'Codex 1', tool: 'Codex', status: 'waiting', doing: '「查看」页交了，等主控审' },
    { name: 'Codex 2', tool: 'Codex', status: 'working', doing: '画楼层平面图和走位路网' },
    { name: 'Claude 3', tool: 'Claude Code', status: 'waiting', doing: '想关掉占着 8794 的程序，要你点允许' },
    { name: 'Codex 3', tool: 'Codex', status: 'working', doing: '整理在岗登记的字段' },
    { name: '测试', tool: 'Claude Code', status: 'idle', doing: '空闲，等下一件要测的' },
  ] },
  { id: 'histyle', label: '8F', name: 'histyle-next', line: '项目开发', accent: 'ocean', members: [
    { name: 'histyle-10', tool: 'Codex', status: 'waiting', doing: 'CI 放在哪跑，等你定', lead: true },
    { name: 'codex-3', tool: 'Codex', status: 'done', doing: '工单 097 第三批交了 PR #118' },
    { name: 'codex-2', tool: 'Codex', status: 'working', doing: '复制卡在第 8 项：隔离环境复现' },
    { name: '测试', tool: 'Claude Code', status: 'working', doing: '测试站手动测试' },
  ] },
  { id: 'lab', label: '6F', name: '研究室', line: '探索研究', accent: 'lavender', members: [
    { name: '研究员', tool: 'Claude Code', status: 'working', doing: 'AI 编程工具横评：第 4 家', lead: true },
    { name: 'Grok 调研', tool: 'Grok Bot', status: 'working', doing: '抓 3D 微缩场景的参考作品' },
    { name: 'MUSE', tool: 'MUSE', status: 'done', doing: '本地语音识别方案对比写完了' },
  ] },
  { id: 'xiaohu', label: '5F', name: 'XiaoHuAI_OS', line: '项目开发', accent: 'apricot', members: [
    { name: 'xiaohu-79', tool: 'Claude Code', status: 'idle', doing: '等你下一步指示', lead: true },
  ] },
  { id: 'library', label: '3F', name: '资料馆', line: '知识库整理', accent: 'sage', members: [
    { name: '馆长', tool: 'Claude Code', status: 'waiting', doing: '5 篇推文拿不准分到哪类', lead: true },
    { name: '入库员', tool: 'Codex', status: 'working', doing: '给新推文打标签：23/37' },
  ] },
  { id: 'duty', label: '1F', name: '值班室', line: '定时任务', accent: 'ocean', members: [
    { name: '推文保存', tool: '本机定时', status: 'error', doing: '凌晨 3:00 那次失败：登录过期' },
    { name: '每日情报', tool: 'Grok Bot', status: 'done', doing: '今天的情报 8:00 发了' },
    { name: 'mytv 发布', tool: '本机定时', status: 'idle', doing: '下一次 21:00' },
  ] },
];

const MIN = 60 * 1000;

export function sample(now = Date.now()) {
  const ago = (m) => now - m * MIN;
  const at = (h, m = 0) => { const d = new Date(now); d.setHours(h, m, 0, 0); return d.getTime(); };
  return {
    floors,
    // 等你拍板：排队的顺序就是这里的顺序（越急越靠前）。options 是选项，rec 是推荐的那个
    needs: [
      { id: 'n1', floor: 'hioffice', who: 'Claude 3', tool: 'Claude Code', kind: '权限', since: ago(2), urgent: true,
        title: '要关掉占着 8794 端口的程序，允许吗？', why: '不关的话新预览起不来；那个程序是旧预览，没人在用。',
        options: ['允许', '不允许'], rec: 0 },
      { id: 'n2', floor: 'histyle', who: 'histyle-10', tool: 'Codex', kind: '拍板', since: ago(6),
        title: 'CI 放在哪跑？', why: '云端免费额度够用、不占家里电脑；家里测试机能测真实复制。',
        options: ['云端', '家里测试机', '两边都跑'], rec: 0 },
      { id: 'n3', floor: 'hioffice', who: '主控', tool: 'Claude Code', kind: '拍板', since: ago(18),
        title: '「从看板回复」先做文字回复，还是连选项按钮一起做？', why: '只做文字两天能用上；带按钮要多一周。',
        options: ['先做文字', '一起做'], rec: 0 },
      { id: 'n4', floor: 'library', who: '馆长', tool: 'Claude Code', kind: '看一眼', since: ago(41),
        title: '5 篇推文拿不准分到哪类', why: '都是讲 AI 做 3D 的，可能放「设计」也可能放「AI 工具」。',
        options: ['都放设计', '都放 AI 工具', '我来分'], rec: 2 },
      { id: 'n5', floor: 'lab', who: 'Grok 调研', tool: 'Grok Bot', kind: '花钱', since: ago(95),
        title: '要订一个 $20/月 的素材网站吗？', why: '能下高清参考图；不订也能用免费的低清图。',
        options: ['订', '不订'], rec: 1 },
    ],
    // 演示：过一会儿又有人来找你
    arrivals: [
      { id: 'n6', floor: 'xiaohu', who: 'xiaohu-79', tool: 'Claude Code', kind: '拍板',
        title: '合同模板先做门店版，还是总部版？', why: '门店版下周就要用；总部版字段多，要再等一周。',
        options: ['先做门店版', '先做总部版'], rec: 0 },
      { id: 'n7', floor: 'histyle', who: 'codex-3', tool: 'Codex', kind: '权限',
        title: '要往测试站推一次新版本，允许吗？', why: '只推测试站，不碰正式站；推完会自动跑一遍检查。',
        options: ['允许', '先别推'], rec: 0, urgent: true },
    ],
    // 出问题：报错、卡住、定时任务失败、额度快用完
    problems: [
      { id: 'p1', floor: 'duty', who: '推文保存', tool: '本机定时', level: 'error', since: at(3), title: '凌晨 3:00 保存推文失败',
        detail: '登录过期，已自动重试 2 次', fix: '要你重新登录一次' },
      { id: 'p2', floor: 'histyle', who: 'codex-2', tool: 'Codex', level: 'stuck', since: ago(42), title: '42 分钟没有新动静',
        detail: '一直在跑同一个测试', fix: '叫它停下汇报' },
      { id: 'p3', floor: null, who: 'Codex', tool: 'Codex', level: 'quota', since: ago(10), title: 'Codex 本周额度只剩 8%',
        detail: '照现在的速度明天中午用完', fix: '把 2 个不急的活挪到 Claude Code' },
    ],
    // 刚做完、等你验收的
    accepts: [
      { id: 'a1', floor: 'hioffice', who: '主控', since: ago(25), title: 'v0.0.18 玻璃电梯夜里亮灯', how: '打开楼层，拖到夜里看电梯' },
      { id: 'a2', floor: 'histyle', who: 'codex-3', since: ago(55), title: 'PR #118 新手引导第三批', how: '测试站走一遍新手引导' },
      { id: 'a3', floor: 'lab', who: 'MUSE', since: ago(130), title: '报告：本地语音识别方案对比', how: '读结论页，定用哪个' },
    ],
    // 各组进度：总计划做完几项、一共几项、正在做什么
    progress: [
      { floor: 'hioffice', done: 3, total: 8, now: '「我的办公室」原型' },
      { floor: 'histyle', done: 2, total: 6, now: 'CI、复制卡在第 8 项' },
      { floor: 'lab', done: 8, total: 13, now: 'AI 编程工具横评' },
      { floor: 'xiaohu', done: 5, total: 9, now: '停着，等你下一步' },
      { floor: 'library', done: 25, total: 40, now: '给新推文打标签' },
    ],
    // 定时任务：今天每次运行的时间（小时、分）和结果；没到的没有结果
    routines: [
      { name: '推文保存', tool: '本机定时', runs: [[0, 0, 'ok'], [3, 0, 'fail'], [6, 0, 'ok'], [9, 0, 'ok'], [12, 0, 'ok'], [15, 0], [18, 0], [21, 0]] },
      { name: '每日情报', tool: 'Grok Bot', runs: [[8, 0, 'ok'], [20, 0]] },
      { name: 'mytv 发布', tool: '本机定时', runs: [[9, 0, 'ok'], [21, 0]] },
      { name: '知识库体检', tool: 'Claude Code', runs: [[2, 0, 'ok'], [14, 0]] },
      { name: '恢复拉取', tool: '本机定时', runs: [[0, 30, 'ok'], [4, 30, 'ok'], [8, 30, 'ok'], [12, 30, 'ok'], [16, 30], [20, 30], [23, 30]] },
    ],
    // 动态：楼里刚发生的事，最新的在上面
    feed: [
      { at: ago(1), floor: 'hioffice', who: 'Claude 2', status: 'working', text: '开始读 Rex 分屏列表' },
      { at: ago(2), floor: 'hioffice', who: 'Claude 3', status: 'waiting', text: '要你点允许' },
      { at: ago(4), floor: 'lab', who: 'Grok 调研', status: 'working', text: '找到 12 个微缩场景参考' },
      { at: ago(6), floor: 'histyle', who: 'histyle-10', status: 'waiting', text: '问你 CI 放在哪跑' },
      { at: ago(9), floor: 'library', who: '入库员', status: 'working', text: '打完第 23 篇标签' },
      { at: ago(12), floor: 'hioffice', who: 'Codex 2', status: 'done', text: '走位路网做完一轮' },
      { at: ago(25), floor: 'hioffice', who: '主控', status: 'done', text: 'v0.0.18 合进主线' },
      { at: ago(42), floor: 'histyle', who: 'codex-2', status: 'error', text: '同一个测试跑了 42 分钟' },
    ],
    // AI 用量：每个工具的额度还剩多少（left 0~1）
    quota: [
      { tool: 'Claude Code', left: 0.62, note: '5 小时窗口，2:10 后重置' },
      { tool: 'Codex', left: 0.08, note: '本周，周一重置' },
      { tool: 'Grok Bot', left: 0.9, note: '本月' },
    ],
    // 这 7 天每天做完几件（最后一个是今天）
    week: [9, 14, 7, 16, 11, 5, 12],
  };
}

// 演示：隔一会儿冒一条新动态
const DEMO = [
  ['hioffice', 'Codex 3', 'working', '在岗登记加了「在做」一栏'],
  ['lab', '研究员', 'working', '横评第 4 家：跑完 3 个用例'],
  ['library', '入库员', 'working', '打完第 24 篇标签'],
  ['histyle', '测试', 'done', '测试站第 6 项通过'],
  ['hioffice', 'Codex 2', 'working', '开始画休息区走位'],
];
export function demoFeed(push, every = 7000) {
  let i = 0;
  return setInterval(() => {
    const [floor, who, status, text] = DEMO[i++ % DEMO.length];
    push({ at: Date.now(), floor, who, status, text });
  }, every);
}
