// 示例：6 个在等你拍板的 AI，外加 2 个过一会儿新来的。look 是身形和颜色（12F 的人和楼层页一致）
const MIN = 60 * 1000;
const ask = (o) => o;

export function sample(now = Date.now()) {
  const ago = (m) => now - m * MIN;
  return [
    ask({
      id: 'ci', who: 'histyle-next-10', tool: 'Claude Code', lead: true, floor: '8F histyle-next', since: ago(6), look: ['cube', 'ocean'],
      q: 'CI 放在哪跑？',
      why: '每个 PR 都要跑全套检查。云端每月的免费额度快用完了；家里的测试机不花钱，但它一关机检查就卡住。',
      options: [
        { label: '测试机为主，云端兜底', note: '不花钱，关机时自动换云端；要多配半天' },
        { label: '只用云端', note: '最省心；这个月可能超额，要付一点钱' },
        { label: '只用家里测试机', note: '不花钱；关机或断网时 PR 合不进去' },
      ], pick: 0,
    }),
    ask({
      id: 'img', who: '主控', tool: 'Claude Code', lead: true, floor: '12F hioffice', since: ago(14), look: ['dango', 'coral'],
      q: '「从看板回复」第一版要不要能发图片？',
      why: '你常截图给 AI 看问题。能发图片要多做一周；不做的话，第一版只能打字回复。',
      options: [
        { label: '第一版先只能打字', note: '早一周能用；截图还是去终端里贴' },
        { label: '第一版就能发图片', note: '晚一周；回复一次到位' },
      ], pick: 0,
    }),
    ask({
      id: 'port', who: 'Claude 3', tool: 'Claude Code', floor: '12F hioffice', since: ago(3), look: ['sphere', 'ocean'], permit: true,
      q: '可以关掉占着 8794 端口的程序吗？',
      why: '它要用 8794 开预览，但楼层页的预览正占着；关掉的话，你开着的楼层页会断。',
      options: [
        { label: '不关，让它换个端口', note: '你开着的页面不受影响' },
        { label: '允许关掉', note: '楼层页的预览会断，要重新打开' },
      ], pick: 0,
    }),
    ask({
      id: 'report', who: '研究-组长', tool: 'Codex', lead: true, floor: '3F 研究室', since: ago(22), look: ['egg', 'grape'],
      q: '视频工具横评，报告先写哪个？',
      why: '两家都测完一半。可灵本周刚更新，读者更关心；Runway 的素材已经齐了，写得快。',
      options: [
        { label: '先写可灵', note: '赶上这周的热度；还要再测两天' },
        { label: '先写 Runway', note: '明天就能交初稿' },
      ], pick: 0,
    }),
    ask({
      id: 'merge', who: 'Codex 1', tool: 'Codex', floor: '12F hioffice', since: ago(9), look: ['cube', 'lavender'],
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
    q: '合同正文现在同步到测试站吗？',
    why: '本地验收都过了。同步后测试站的人马上能用；你要是还想自己再点一遍，可以先不同步。',
    options: [{ label: '现在同步', note: '测试站今晚就能用' }, { label: '我先自己点一遍', note: '本地 15197 还开着' }], pick: 0,
  },
  {
    id: 'cover', who: '内容-codex', tool: 'Codex', floor: '6F 内容组', look: ['onigiri', 'lemon'],
    q: '这篇的封面用哪张？',
    why: '两张都按你的风格出好了：一张大字标题，一张只有画面。大字的点开率一般更高。',
    options: [{ label: '大字标题那张', note: '点开率高，略吵' }, { label: '只有画面那张', note: '好看，信息少' }], pick: 0,
  },
];

export function waited(t, now = Date.now()) {
  const m = Math.max(0, Math.round((now - t) / MIN));
  return m < 1 ? '刚刚' : m < 60 ? `${m} 分钟` : `${Math.floor(m / 60)} 小时 ${m % 60} 分`;
}
