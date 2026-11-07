// 原型用的示例数据（编的，不是实时状态）
export const AI_TYPES = {
  claude: { label: 'Claude Code', shape: 'star' },
  codex: { label: 'Codex', shape: 'cube' },
  opencode: { label: 'OpenCode', shape: 'pill' },
};

export const STATUS = {
  working: { label: '在干活' },
  waiting: { label: '等你处理' },
  error: { label: '出错' },
  idle: { label: '空闲' },
  closed: { label: '已关闭' },
};

export const FLOORS = [
  { id: 'xiaohuai', name: 'XiaoHuAI_OS', tab: 'XIAOHU-AI' },
  { id: 'aioffice', name: 'ai-office', tab: 'XIAOHU-AI' },
  { id: 'histyle', name: 'histyle-next', tab: 'HI-STYLE' },
];

export function initialAgents() {
  return [
    { id: 'a1', name: 'histyle-next-10', type: 'claude', floor: 'histyle', status: 'working', task: '复核 PR87，准备部署测试站' },
    { id: 'a2', name: 'histyle-next-测试', type: 'claude', floor: 'histyle', status: 'waiting', task: '测试站手动测试：等你确认第 3 步' },
    { id: 'a3', name: 'histyle-next-codex', type: 'codex', floor: 'histyle', status: 'working', task: '094 第四批：后台清理，生产构建中' },
    { id: 'a4', name: 'histyle-next-codex-2', type: 'codex', floor: 'histyle', status: 'working', task: '084 全套检查复跑' },
    { id: 'a5', name: 'histyle-next-codex-3', type: 'codex', floor: 'histyle', status: 'error', task: '099 图片压缩：两条验收超时' },
    { id: 'a9', name: 'histyle-next-opencode', type: 'opencode', floor: 'histyle', status: 'idle', task: '空闲' },
    { id: 'a6', name: 'xiaohuai-os-79', type: 'claude', floor: 'xiaohuai', status: 'working', task: '初始化 ai-office，做设计方向原型' },
    { id: 'a7', name: 'xiaohuai-os-codex', type: 'codex', floor: 'xiaohuai', status: 'idle', task: '空闲' },
    { id: 'a8', name: 'ai-office-codex', type: 'codex', floor: 'aioffice', status: 'waiting', task: '等你决定楼层怎么分' },
    { id: 'a10', name: 'ai-office-opencode', type: 'opencode', floor: 'aioffice', status: 'closed', task: '窗口已关闭' },
  ];
}

export const FINISHED = [
  { name: 'histyle-next-codex-2', text: '091 已合 main，云端全绿', ago: '12 分钟前' },
  { name: 'xiaohuai-os-79', text: 'ai-office 建仓并锁住 main', ago: '20 分钟前' },
  { name: 'histyle-next-10', text: '部署 091 + 094 第一批', ago: '41 分钟前' },
];

export const OCCUPANCY = [
  { res: 'histyle-next check:all', who: 'histyle-next-codex-3', until: '07:37', queue: 1 },
  { res: 'histyle-next 测试站部署', who: 'histyle-next-10', until: '07:26', queue: 0 },
];

const NEXT = { working: ['idle', 'waiting', 'working'], waiting: ['working'], error: ['working'], idle: ['working'] };

// 模拟实时变化：随机挑一个没关的 AI 换个状态，返回活动记录
export function simulateStep(agents) {
  const live = agents.filter((a) => a.status !== 'closed');
  const a = live[Math.floor(Math.random() * live.length)];
  const options = NEXT[a.status];
  const next = options[Math.floor(Math.random() * options.length)];
  if (next === a.status) return null;
  const was = a.status;
  a.status = next;
  if (next === 'idle') a.task = '空闲';
  if (next === 'working' && (was === 'idle' || was === 'waiting')) a.task = '接到新任务，开始干活';
  if (next === 'waiting') a.task = '需要你确认下一步';
  return { agent: a, was, now: next };
}
