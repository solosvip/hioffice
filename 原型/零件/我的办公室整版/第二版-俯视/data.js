// 示例数据：楼里有哪几组、每组几个人、各在什么状态。只给原型用，以后整份换成汇总程序给的真实快照。
// 面板用的数据（拍板、出问题、验收、定时任务、动态、日记、用量）随面板一起先撤掉了，要用时从 v0.0.19 拿回来
// 和用什么 AI 工具无关：每条只带一个 tool 字段写明是在哪个工具里干的（Claude Code、Codex、Grok Bot、MUSE、Rex……）
// 对外：sample() → { floors }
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
  { id: 'papyrus', label: '8F', name: 'papyrus-next', line: '项目开发', accent: 'ocean', members: [
    { name: 'papyrus-10', tool: 'Codex', status: 'waiting', doing: 'CI 放在哪跑，等你定', lead: true },
    { name: 'codex-3', tool: 'Codex', status: 'done', doing: '工单 097 第三批交了 PR #118' },
    { name: 'codex-2', tool: 'Codex', status: 'working', doing: '复制卡在第 8 项：隔离环境复现' },
    { name: '测试', tool: 'Claude Code', status: 'working', doing: '测试站手动测试' },
  ] },
  { id: 'lab', label: '6F', name: '研究室', line: '探索研究', accent: 'lavender', members: [
    { name: '研究员', tool: 'Claude Code', status: 'working', doing: 'AI 编程工具横评：第 4 家', lead: true },
    { name: 'Grok 调研', tool: 'Grok Bot', status: 'working', doing: '抓 3D 微缩场景的参考作品' },
    { name: 'MUSE', tool: 'MUSE', status: 'done', doing: '本地语音识别方案对比写完了' },
  ] },
  { id: 'xiaolu', label: '5F', name: 'XiaoLuZi_OS', line: '项目开发', accent: 'apricot', members: [
    { name: 'xiaolu-79', tool: 'Claude Code', status: 'idle', doing: '等你下一步指示', lead: true },
  ] },
  { id: 'library', label: '3F', name: '资料馆', line: '知识库整理', accent: 'sage', members: [
    { name: '馆长', tool: 'Claude Code', status: 'waiting', doing: '5 篇推文拿不准分到哪类', lead: true },
    { name: '入库员', tool: 'Codex', status: 'working', doing: '给新推文打标签：23/37' },
  ] },
  { id: 'duty', label: '1F', name: '值班室', line: '定时任务', accent: 'ocean', members: [
    { name: '推文保存', tool: '本机定时', status: 'error', doing: '凌晨 3:00 那次失败：登录过期' },
    { name: '每日情报', tool: 'Grok Bot', status: 'done', doing: '今天的情报 8:00 发了' },
    { name: 'kino 发布', tool: '本机定时', status: 'idle', doing: '下一次 21:00' },
  ] },
];

export const sample = () => ({ floors });
