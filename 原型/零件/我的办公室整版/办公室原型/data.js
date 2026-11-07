// 原型用的假数据：名字参照本机现有窗口，状态和内容都是编的，不是实时数据
import { CARDS } from './cards.js';

export const AI_TYPES = {
  claude: { label: 'Claude Code', color: 0xe8794a, head: 'ball' },
  codex: { label: 'Codex', color: 0x3b82f6, head: 'cube' },
  opencode: { label: 'OpenCode', color: 0x14b86f, head: 'pill' },
};

export const STATUS = {
  working: { label: '在干活', color: '#22a55b' },
  waiting: { label: '在你办公室排队', color: '#e8930c' },
  error: { label: '出错', color: '#e0474c' },
  idle: { label: '空闲', color: '#8b93a3' },
};

// 楼层引导板上的顺序；connected=false 的显示为「未接入」
export const FLOORS = [
  { id: 'histyle', name: 'HiStyle', sub: 'histyle-next', connected: true, tint: 0xeef2fb, done: 18, total: 31 },
  { id: 'xiaohu', name: '小互 AI', sub: 'XiaoHuAI_OS', connected: true, tint: 0xf4efe6, done: 6, total: 14 },
  { id: 'hioffice', name: 'hioffice', sub: '本看板', connected: true, tint: 0xeef6ef, done: 2, total: 9 },
  { id: 'grok', name: 'Grok Bot', sub: '云端助手', connected: false },
  { id: 'muse', name: 'Muse', sub: '云端助手', connected: false },
];

export function initialAgents() {
  return [
    { id: 'h10', name: 'histyle-next-10', type: 'claude', floor: 'histyle', lead: true, status: 'waiting', task: '复核 PR93+94，准备部署测试站' },
    { id: 'hc1', name: 'histyle-next-codex', type: 'codex', floor: 'histyle', status: 'working', task: '087 接回：读交接、合最新 main' },
    { id: 'hc2', name: 'histyle-next-codex-2', type: 'codex', floor: 'histyle', status: 'working', task: '100 首提交，类型检查通过' },
    { id: 'hc3', name: 'histyle-next-codex-3', type: 'codex', floor: 'histyle', status: 'working', task: '083 文件夹拖入：双轴审查中' },
    { id: 'ht', name: 'histyle-next-测试', type: 'claude', floor: 'histyle', status: 'idle', task: '等你一起手动测试测试站' },
    { id: 'x79', name: 'xiaohuai-os-79', type: 'claude', floor: 'xiaohu', lead: true, status: 'working', task: '整理小互 AI 本周选题' },
    { id: 'xc', name: 'xiaohuai-os-claude', type: 'claude', floor: 'xiaohu', status: 'waiting', task: '要删 node_modules 重装依赖' },
    { id: 'xo', name: 'xiaohuai-os-opencode', type: 'opencode', floor: 'xiaohu', status: 'error', task: '抓取脚本超时三次' },
    { id: 'ha', name: 'hioffice-aa', type: 'claude', floor: 'hioffice', lead: true, status: 'working', task: '做办公室原型给你看' },
    { id: 'hx', name: 'hioffice-codex', type: 'codex', floor: 'hioffice', status: 'idle', task: '空闲' },
  ];
}

// 审批：一开始就在排队的两条 + 点「模拟来审批」依次进来的几条
export function initialApprovals() {
  return [
    { id: 'p1', agent: 'h10', kind: 'plan', ...CARDS.deploy },
    { id: 'p2', agent: 'xc', kind: 'permission', ...CARDS.removeModules },
  ];
}

export const INCOMING = [
  { id: 'p3', agent: 'hx', kind: 'question', ...CARDS.floorRule },
  { id: 'p4', agent: 'hc3', kind: 'text', ...CARDS.dragFolder },
  { id: 'p5', agent: 'xo', kind: 'permission', ...CARDS.retryFetch },
];

export const KIND_LABEL = {
  permission: '权限请求',
  question: '选择题',
  plan: '计划审批',
  text: '要你拍板',
};

export const FINISHED = [
  { who: 'histyle-next-codex', text: '094 全单 8 批已合并', ago: '6 分钟前' },
  { who: 'histyle-next-codex-3', text: '082 导入预判已合并', ago: '18 分钟前' },
  { who: 'hioffice-aa', text: '项目改名为 hioffice', ago: '1 小时前' },
];
