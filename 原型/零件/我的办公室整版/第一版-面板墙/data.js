// 示例数据：我的办公室里看到的一切。只给原型用，以后整份换成汇总程序给的真实快照。
// 和用什么 AI 工具无关：每条只带一个 tool 字段写明是在哪个工具里干的（Claude Code、Codex、Grok Bot、MUSE、Rex……）
// 对外：sample(now) → { floors, needs, problems, accepts, lines, routines, feed, diary, quota }
const MIN = 60 * 1000;

// 楼里的每一层（从上往下），顶层是我的办公室。line 是这层属于哪条工作线
const floors = [
  { id: 'me', label: '顶层', name: '我的办公室', line: '总控', accent: 'apricot', members: [
    { name: '总控', tool: 'Rex', status: 'working', doing: '巡楼：汇总各层进度' },
  ] },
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

export function sample(now = Date.now()) {
  const ago = (m) => now - m * MIN;
  const at = (h, m = 0) => { const d = new Date(now); d.setHours(h, m, 0, 0); return d.getTime(); };
  return {
    floors,
    // 需要你：只有你能拍板的事，越急越靠前。options 直接给出选项，不用点进去就能定；rec 是推荐的那个
    needs: [
      { floor: 'hioffice', who: 'Claude 3', tool: 'Claude Code', kind: '权限', since: ago(2), urgent: true,
        title: '要关掉占着 8794 端口的程序，允许吗？', why: '不关的话新预览起不来；那个程序是旧预览，没人在用',
        options: ['允许', '不允许'], rec: 0 },
      { floor: 'histyle', who: 'histyle-10', tool: 'Codex', kind: '拍板', since: ago(6),
        title: 'CI 放在哪跑？', why: '云端免费额度够用、不占家里电脑；家里测试机能测真实复制',
        options: ['云端', '家里测试机', '两边都跑'], rec: 0 },
      { floor: 'hioffice', who: '主控', tool: 'Claude Code', kind: '拍板', since: ago(18),
        title: '「从看板回复」先做文字回复，还是连选项按钮一起做？', why: '只做文字两天能用上；带按钮要多一周',
        options: ['先做文字', '一起做'], rec: 0 },
      { floor: 'library', who: '馆长', tool: 'Claude Code', kind: '看一眼', since: ago(41),
        title: '5 篇推文拿不准分到哪类', why: '都是讲 AI 做 3D 的，可能放「设计」也可能放「AI 工具」',
        options: ['都放设计', '都放 AI 工具', '我来分'], rec: 2 },
      { floor: 'lab', who: 'Grok 调研', tool: 'Grok Bot', kind: '花钱', since: ago(95),
        title: '要订一个 $20/月 的素材网站吗？', why: '能下高清参考图；不订也能用免费的低清图',
        options: ['订', '不订'], rec: 1 },
    ],
    // 出问题：报错、卡住、定时任务失败、额度快用完
    problems: [
      { floor: 'duty', who: '推文保存', tool: '本机定时', level: 'error', since: at(3), title: '凌晨 3:00 保存推文失败',
        detail: '登录过期，已自动重试 2 次都没成', fix: '要你重新登录一次' },
      { floor: 'histyle', who: 'codex-2', tool: 'Codex', level: 'stuck', since: ago(42), title: '42 分钟没有新动静',
        detail: '一直在跑同一个测试，可能卡死了', fix: '总控建议：叫它停下汇报' },
      { floor: 'me', who: 'Codex', tool: 'Codex', level: 'quota', since: ago(10), title: 'Codex 本周额度只剩 8%',
        detail: '照现在的速度明天中午用完', fix: '总控建议：把 2 个不急的活挪到 Claude Code' },
    ],
    // 刚做完、等你验收的
    accepts: [
      { floor: 'hioffice', who: '主控', tool: 'Claude Code', since: ago(25), title: 'v0.0.18 玻璃电梯夜里亮灯', how: '打开楼层，拖到夜里看电梯' },
      { floor: 'histyle', who: 'codex-3', tool: 'Codex', since: ago(55), title: 'PR #118 新手引导第三批', how: '测试站走一遍新手引导' },
      { floor: 'lab', who: 'MUSE', tool: 'MUSE', since: ago(130), title: '报告：本地语音识别方案对比', how: '读结论页，定用哪个' },
      { floor: 'library', who: '入库员', tool: 'Codex', since: ago(200), title: '本周入库 46 篇，生成 2 个选题母体', how: '扫一眼选题母体' },
    ],
    // 各条工作线：每条下面几件事和进度（done/total），now 是正在做的那一项
    lines: [
      { name: '项目开发', items: [
        { floor: 'hioffice', title: 'hioffice 看板第一版', done: 3, total: 8, now: '「我的办公室」原型' },
        { floor: 'histyle', title: 'histyle-next 排版与复制', done: 2, total: 6, now: 'CI、复制卡在第 8 项' },
        { floor: 'xiaohu', title: 'XiaoHuAI_OS', done: 5, total: 9, now: '停着，等你下一步' },
      ] },
      { name: '探索研究', items: [
        { floor: 'lab', title: 'AI 编程工具横评', done: 3, total: 5, now: '第 4 家' },
        { floor: 'lab', title: '3D 微缩场景做法', done: 1, total: 4, now: '找参考作品' },
        { floor: 'lab', title: '本地语音识别', done: 4, total: 4, now: '写完了，等你看' },
      ] },
      { name: '知识库整理', items: [
        { floor: 'library', title: '本周推文入库', done: 23, total: 37, now: '打标签' },
        { floor: 'library', title: '选题母体孵化', done: 2, total: 3, now: '第 3 个在长' },
      ] },
    ],
    // 定时任务：今天每次运行的时间和结果（已过的有结果，没到的是 next）
    routines: [
      { floor: 'duty', name: '推文保存', tool: '本机定时', runs: [[0, 'ok'], [3, 'fail'], [6, 'ok'], [9, 'ok'], [12, 'ok'], [15], [18], [21]] },
      { floor: 'duty', name: '每日情报', tool: 'Grok Bot', runs: [[8, 'ok'], [20]] },
      { floor: 'duty', name: 'mytv 发布', tool: '本机定时', runs: [[9, 'ok'], [21]] },
      { floor: 'library', name: '知识库体检', tool: 'Claude Code', runs: [[2, 'ok'], [14]] },
      { floor: 'duty', name: '备份记忆', tool: '本机定时', runs: [[1, 'ok'], [13, 'ok']] },
      { floor: 'histyle', name: '恢复拉取', tool: '本机定时', runs: [[0, 'ok'], [4, 'ok'], [8, 'ok'], [12, 'ok'], [16], [20]] },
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
    // 今日日记：总控每隔一阵替你写一段；decided 是今天你定过的事
    diary: {
      parts: [
        { when: '上午', text: '电梯改成玻璃外挂，夜里亮灯，合进主线（v0.0.16–18）。histyle 新手引导第三批交了 PR #118。' },
        { when: '中午', text: '研究室写完本地语音识别对比报告；资料馆整理了 46 篇推文。' },
        { when: '下午', text: '开始做「我的办公室」。凌晨推文保存失败，还没处理。' },
      ],
      decided: ['只显示单层，电梯外挂', '电梯框架用墙体色', '先做办公室，再接真实数据'],
      tomorrow: ['推文保存重新登录', 'Codex 额度不够时怎么分活'],
    },
    // AI 用量：每个工具的额度还剩多少（left 0~1）
    quota: [
      { tool: 'Claude Code', left: 0.62, note: '5 小时窗口，2:10 后重置' },
      { tool: 'Codex', left: 0.08, note: '本周，周一重置' },
      { tool: 'Grok Bot', left: 0.9, note: '本月' },
    ],
  };
}

// 自动演示：隔一会儿冒一条新动态，让页面活起来
const DEMO = [
  ['hioffice', 'Codex 3', 'working', '在岗登记加了「在做」一栏'],
  ['lab', '研究员', 'working', '横评第 4 家：跑完 3 个用例'],
  ['library', '入库员', 'working', '打完第 24 篇标签'],
  ['histyle', '测试', 'done', '测试站第 6 项通过'],
  ['hioffice', 'Codex 2', 'working', '开始画休息区走位'],
  ['me', '总控', 'working', '巡完 12F，汇总进度'],
];
export function demoFeed(push) {
  let i = 0;
  setInterval(() => {
    const [floor, who, status, text] = DEMO[i++ % DEMO.length];
    push({ at: Date.now(), floor, who, status, text });
  }, 7000);
}
