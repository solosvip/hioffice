// 示例：6 个在等你拍板的 AI，外加 2 个过一会儿新来的。look 是身形和颜色（12F 的人和楼层页一致）
// project 哪个项目、plan 属于总计划哪一项；page 是手工做好的查看页（没有的由 查看页.js 按这里的内容现排一页）
// 选项的 reply 是选了它会发给 AI 的那句话（查看页里点选项发的就是这句，按它对回是哪个选项）
const MIN = 60 * 1000;
const ask = (o) => o;

export function sample(now = Date.now()) {
  const ago = (m) => now - m * MIN;
  return [
    ask({
      id: 'ci', who: 'histyle-next-10', tool: 'Claude Code', lead: true, floor: '8F histyle-next', since: ago(6), look: ['cube', 'ocean'],
      project: 'histyle-next', plan: '第 4 项 · 接上 CI', page: '../../../办公楼/asks/ci.html',
      q: 'CI 放在哪台机器上跑？',
      why: '一晚上合了 4 个 PR，把关全靠本机手动跑检查，会漏错。要接 CI，先定检查放在哪里跑。',
      options: [
        { label: '家里的测试机', note: '不花钱，环境和测试站一样；跑检查时测试站会慢一点', reply: 'CI 放在家里的测试机上跑，按你的推荐写工单。' },
        { label: 'GitHub 云端', note: '最干净、几乎不用管；免费时长可能不够', reply: 'CI 放在 GitHub 云端跑，时间不够我再想办法。' },
        { label: '先不接', note: '什么都不用改；有两类问题还会漏', reply: 'CI 先不接，等窗口多了、本机排队拖慢进度时再说。' },
      ], pick: 0,
    }),
    ask({
      id: 'img', who: '主控', tool: 'Claude Code', lead: true, floor: '12F hioffice', since: ago(14), look: ['dango', 'coral'],
      project: 'hioffice', plan: '第 3 项 · 从看板回复 AI',
      q: '「从看板回复」第一版要不要能发图片？',
      why: '你常截图给 AI 看问题。能发图片要多做一周；不做的话，第一版只能打字回复。',
      options: [
        { label: '第一版先只能打字', note: '早一周能用；截图还是去终端里贴' },
        { label: '第一版就能发图片', note: '晚一周；回复一次到位' },
      ], pick: 0,
    }),
    ask({
      id: 'port', who: 'Claude 3', tool: 'Claude Code', floor: '12F hioffice', since: ago(3), look: ['sphere', 'ocean'], permit: true,
      project: 'hioffice', plan: '第 2 项 · 楼层页打磨', page: '../../../办公楼/asks/permit.html',
      q: '可以关掉占着 8794 端口的程序吗？',
      why: '它要用 8794 跑页面检查，但楼层页的预览正占着；关掉的话，你开着的楼层页会断。',
      options: [
        { label: '不允许，换个端口', note: '你开着的页面不受影响；顺手让脚本以后自动找空端口', reply: '不允许。别动 8794，换个空闲端口跑页面检查，顺手把脚本改成自动找空闲端口。' },
        { label: '允许这一次', note: '楼层页的预览会断，要重新打开', reply: '允许这一次。' },
        { label: '不允许，先跳过检查', note: '交付时写清楚没跑', reply: '不允许。页面检查先跳过，交付时写清楚没跑。' },
      ], pick: 0,
    }),
    ask({
      id: 'report', who: '研究-组长', tool: 'Codex', lead: true, floor: '3F 研究室', since: ago(22), look: ['egg', 'grape'],
      project: '视频工具横评', plan: '第 2 项 · 写报告',
      q: '视频工具横评，报告先写哪个？',
      why: '两家都测完一半。可灵本周刚更新，读者更关心；Runway 的素材已经齐了，写得快。',
      options: [
        { label: '先写可灵', note: '赶上这周的热度；还要再测两天' },
        { label: '先写 Runway', note: '明天就能交初稿' },
      ], pick: 0,
    }),
    ask({
      id: 'merge', who: 'Codex 1', tool: 'Codex', floor: '12F hioffice', since: ago(9), look: ['cube', 'lavender'],
      project: 'hioffice', plan: '第 3 项 · 从看板回复 AI',
      q: '「查看」页的两种排版，用哪种？',
      why: '一种选项放最底下、先读完再选；一种选项一直浮在右边，随时能点。两种都做好了，等你挑。',
      options: [
        { label: '选项放最底下', note: '逼你先看完再定，适合要想一想的事' },
        { label: '选项浮在右边', note: '随时能定，适合一眼就知道的事' },
        { label: '按事情难易自动切', note: '最灵活；多做一天' },
      ], pick: 0,
    }),
    ask({
      id: 'dedupe', who: '资料-整理', tool: 'Claude Code', floor: '2F 资料室', since: ago(31), look: ['marshmallow', 'peach'],
      project: '推文知识库', plan: '第 1 项 · 本周入库',
      q: '重复的推文要合并还是都留着？',
      why: '本周有 9 篇内容几乎一样，只是转发的人不同。合并后库里干净；都留着能看出谁转了。',
      options: [
        { label: '合并成一篇', note: '转发的人记在备注里' },
        { label: '都留着', note: '库里会多出 8 篇重复的' },
      ], pick: 0,
    }),
  ];
}

// 过一会儿新来的（演示按钮也从这里拿）
export const INCOMING = [
  {
    id: 'sync', who: 'xiaohuai-os-codex', tool: 'Codex', lead: true, floor: '5F XiaoHuAI_OS', look: ['pill', 'mint'],
    project: 'XiaoHuAI_OS', plan: '第 5 项 · 合同正文',
    q: '合同正文现在同步到测试站吗？',
    why: '本地验收都过了。同步后测试站的人马上能用；你要是还想自己再点一遍，可以先不同步。',
    options: [{ label: '现在同步', note: '测试站今晚就能用' }, { label: '我先自己点一遍', note: '本地 15197 还开着' }], pick: 0,
  },
  {
    id: 'cover', who: '内容-codex', tool: 'Codex', floor: '6F 内容组', look: ['onigiri', 'lemon'],
    project: '公众号', plan: '第 2 项 · 本周推文',
    q: '这篇的封面用哪张？',
    why: '两张都按你的风格出好了：一张大字标题，一张只有画面。大字的点开率一般更高。',
    options: [{ label: '大字标题那张', note: '点开率高，略吵' }, { label: '只有画面那张', note: '好看，信息少' }], pick: 0,
  },
];

export function waited(t, now = Date.now()) {
  const m = Math.max(0, Math.round((now - t) / MIN));
  return m < 1 ? '刚刚' : m < 60 ? `${m} 分钟` : `${Math.floor(m / 60)} 小时 ${m % 60} 分`;
}
