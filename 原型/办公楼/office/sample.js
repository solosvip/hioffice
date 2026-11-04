// 示例数据：几层楼、每个 AI 在做什么、每组的总计划、已完成、流水、占用白板。
// 只给原型用；接上汇总程序后整份换成真实快照。本层（hioffice）的人和 3D 里的小人一一对应
import { Board } from './board.js';
import { ASKS } from '../asks/index.js';

const MIN = 60 * 1000;

// 本层每个人「在做」的一句话（名字和 crew-ui.js 的名单对应）
export const DOING = {
  '主控': '「从看板回复」做到哪一步，等你定',
  'Claude 2': '写汇总程序：读 Rex 分屏列表',
  'Codex 1': '「查看」页交了，等主控审',
  'Codex 2': '画楼层平面图和走位路网',
  'Claude 3': '想关掉占着 8794 的程序，要你点允许',
  'Codex 3': '整理在岗登记的字段',
  '测试': '空闲，等下一件要测的',
};
export const toolOf = (name) => (/codex/i.test(name) ? 'Codex' : 'Claude Code');

export const HOME = 'hioffice';

// 某人现在问的那件，和回答完之后排着的
export const asksOf = (name) => {
  const [ask = null, ...queue] = ASKS[name] ?? [];
  return { ask, queue };
};

// 每组的总计划：组长维护，看板只读。decisions 是你在这一项里定过的事
const ago = (now, mins) => now - mins * MIN;
const plans = (now) => ({
  [HOME]: {
    title: '看板第一版',
    items: [
      { title: '3D 画面技术选型', status: 'done', who: ['主控'], decisions: [{ at: ago(now, 2900), text: '直接做 3D 办公室' }, { at: ago(now, 2880), text: '画面用 Three.js' }] },
      { title: '小人外观', status: 'done', who: ['Codex 2'], decisions: [{ at: ago(now, 1500), text: '哑光黏土小人、胶囊眼睛' }, { at: ago(now, 1490), text: '组长比组员大一号' }, { at: ago(now, 1400), text: '只做白天' }] },
      { title: '信息面板', status: 'done', who: ['Codex 2', 'Claude 2'], decisions: [{ at: ago(now, 400), text: '两侧分栏，「需要你」放右上' }, { at: ago(now, 380), text: '点人：飞过去，冒气泡' }] },
      { title: '「查看」页和从看板回复', status: 'doing', who: ['主控', 'Codex 1', 'Claude 3'], decisions: [{ at: ago(now, 90), text: '选项放在页面最下面' }, { at: ago(now, 40), text: '页面重新设计：毛玻璃、拉开层级' }] },
      { title: '楼层怎么分', status: 'todo', who: [], decisions: [] },
      { title: '状态钩子装在哪', status: 'todo', who: [], decisions: [] },
      { title: '登记钩子接上 Rex 分屏编号', status: 'todo', who: [], decisions: [] },
      { title: '端口、开机自启和手机访问', status: 'todo', who: [], decisions: [] },
    ],
  },
  'histyle-next': {
    title: '排版和公众号复制',
    items: [
      { title: '新手引导（工单-097）', status: 'done', who: ['histyle-next-codex-3'], decisions: [{ at: ago(now, 300), text: '引导跟着示范走' }] },
      { title: '压缩包导入（工单-079）', status: 'done', who: ['histyle-next-codex-3'], decisions: [] },
      { title: '接上 CI（工单-076）', status: 'doing', who: ['histyle-next-10'], decisions: [] },
      { title: '复制卡在第 8 项（工单-090）', status: 'doing', who: ['histyle-next-codex-2'], decisions: [{ at: ago(now, 70), text: '先在隔离环境里复现' }] },
      { title: '排版版本绑定当时的文章（工单-091）', status: 'todo', who: [], decisions: [{ at: ago(now, 60), text: '选哪个版本就用那个版本当时的文章' }] },
      { title: '部署正式站', status: 'todo', who: [], decisions: [] },
    ],
  },
});

export function sampleBoard(now = Date.now()) {
  const m = (name, status, minsAgo, doing, lead = false) => ({ name, tool: toolOf(name), status, since: now - minsAgo * MIN, doing, lead, ...asksOf(name) });
  const plan = plans(now);
  return new Board({
    current: HOME,
    floors: [
      { id: HOME, label: '12F', name: 'hioffice', members: [], plan: plan[HOME] }, // 人由 3D 里的小人填
      {
        id: 'histyle-next', label: '8F', name: 'histyle-next', accent: 'ocean', plan: plan['histyle-next'],
        members: [
          m('histyle-next-10', 'waiting', 6, 'CI 放在哪跑：云端还是家里的测试机', true),
          m('histyle-next-codex-3', 'waiting', 4, '工单 097 第三批已交 PR #118，等主控审定'),
          m('histyle-next-codex-2', 'working', 3, '复制卡在第 8 项：在隔离环境里复现'),
          m('histyle-next-测试', 'working', 15, '陪用户在测试站手动测试'),
        ],
      },
      {
        id: 'xiaohuai-os', label: '5F', name: 'XiaoHuAI_OS', accent: 'apricot',
        members: [m('xiaohuai-os-79', 'idle', 52, '等用户下一步指示', true)],
      },
    ],
    finished: [
      { name: 'Codex 2', floor: HOME, what: '走位路网：过道避让、电梯分流', at: now - 12 * MIN },
      { name: 'histyle-next-codex-2', floor: 'histyle-next', what: '工单 101：PR #115 已合并', at: now - 55 * MIN },
    ],
    activity: [
      { at: now - 4 * MIN, name: 'histyle-next-codex-3', floor: 'histyle-next', status: 'waiting', text: '在等你' },
      { at: now - 6 * MIN, name: 'histyle-next-10', floor: 'histyle-next', status: 'working', text: '开始干活' },
      { at: now - 12 * MIN, name: 'Codex 2', floor: HOME, status: 'done', text: '做完了一轮' },
      { at: now - 15 * MIN, name: 'histyle-next-测试', floor: 'histyle-next', status: 'working', text: '开始干活' },
    ],
    locks: [
      { res: 'hioffice 端口 8794', holder: 'hioffice-aa', until: '23:39', note: '办公楼原型本地预览', queue: [] },
      { res: '前台和键鼠', holder: 'histyle-next-测试', until: '23:10', note: '测试站手动测试', queue: ['histyle-next-10'] },
    ],
  });
}

// 自动演示：别的楼层隔一会儿也有人换状态（本层由小人自己的演示带动）
const NEXT = { working: ['waiting', 'done', 'idle'], waiting: ['working'], done: ['working', 'idle'], idle: ['working'], error: ['working'] };
export function demoOtherFloors(board, isOn) {
  const tick = () => {
    if (isOn()) {
      const others = board.floors.filter((f) => f.id !== HOME).flatMap((f) => f.members.filter((m) => !m.ask && !m.queue?.length).map((m) => [f.id, m]));
      if (!others.length) { setTimeout(tick, 9000); return; }
      const [fid, m] = others[Math.floor(Math.random() * others.length)];
      const next = NEXT[m.status];
      board.setStatus(fid, m.name, next[Math.floor(Math.random() * next.length)]);
    }
    setTimeout(tick, 9000 + Math.random() * 9000);
  };
  setTimeout(tick, 6000);
}
