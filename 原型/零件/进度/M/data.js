// 示例数据：7 个组（一组一层楼、一个项目），分在三条线上；每组的总计划 3～8 项。
// plan 每项：t 名字、st done/doing/todo、at 做完的时间；正在做的那项多几样：
//   steps 这一项分几步、step 做到第几步、why 为什么做、decided 前面定过的事（你定过的事）、who 谁在做
// need 是「在等你」：组长在问你的事（问题、为什么问、选项、推荐哪个；page 有手工做好的查看页）；later 是回复完这件之后它接着要问的；lastMove 最近一次有进展的时间，好久没动就算「停了」
// SCRIPT 是演示用的进展顺序：每隔一会儿（或点「快进一步」）走一条
const MIN = 60 * 1000;

// 工作分类：名字最多 4 个字（用户 11-07：写在会场的圆牌中间）
export const LINES = [
  { id: 'dev', name: '项目开发' },
  { id: 'research', name: '探索研究' },
  { id: 'kb', name: '知识库' },
];

export function sample(now = Date.now()) {
  const ago = (m) => now - m * MIN;
  const done = (t, m) => ({ t, st: 'done', at: ago(m) });
  const todo = (t) => ({ t, st: 'todo' });
  return [
    {
      id: 'hioffice', floor: '12F', name: 'hioffice', line: 'dev', title: '看板第一版', color: 'coral',
      people: [
        { name: '主控', tool: 'Claude Code', lead: true, look: ['dango', 'coral'] },
        { name: 'Claude 2', tool: 'Claude Code', look: ['sphere', 'teal'] },
        { name: 'Claude 3', tool: 'Claude Code', look: ['sphere', 'ocean'] },
        { name: 'Codex 1', tool: 'Codex', look: ['cube', 'lavender'] },
      ],
      plan: [
        done('3D 画面技术选型', 2900), done('小人外观', 1500), done('楼层页', 400), done('我的办公室 · 拍板', 150),
        { t: '我的办公室 · 进度', st: 'doing', steps: 5, step: 2, who: ['Claude 2', 'Claude 3'],
          why: '你要在一屏里看清各组做到哪了。拍板定下来之后，按「一块一块做」的顺序轮到这一块。',
          decided: [{ at: ago(150), text: '拍板选了方案 D「横排选角」' }, { at: ago(1300), text: '我的办公室一块一块做，每块先出几个方案再挑' }] },
        todo('我的办公室 · 出问题'), todo('从看板回复 AI'), todo('汇总程序接上真数据'),
      ],
      now: '两个 AI 各做三种进度方案', lastMove: ago(4), need: { since: ago(10), page: 'reply',
        q: '从看板回复 AI，第一版做不做？',
        why: '现在要回 AI 得切到它的终端里敲字。看板能直接回会省很多事，但送回终端有送错人、和你手上的字混在一起、安全三样风险。',
        options: [
          { label: '只看不回', note: '最稳；回复照旧去终端' },
          { label: '看和回一起做', note: '最省事；三样风险都要第一版就解决' },
          { label: '分两步', note: '第一版只看，汇总程序跑稳后再加回复' },
        ], pick: 2 },
      recent: [{ t: '拍板去掉「待定」和「搁置」', at: ago(150) }, { t: '拍板换人改成直线走', at: ago(260) }, { t: '楼层页加上电梯', at: ago(400) }],
    },
    {
      id: 'histyle', floor: '8F', name: 'histyle-next', line: 'dev', title: '排版和公众号复制', color: 'ocean',
      people: [
        { name: 'histyle-next-10', tool: 'Claude Code', lead: true, look: ['cube', 'ocean'] },
        { name: 'codex-2', tool: 'Codex', look: ['pill', 'matcha'] },
        { name: 'codex-3', tool: 'Codex', look: ['egg', 'apricot'] },
        { name: '测试', tool: 'Claude Code', look: ['mochi', 'haze'] },
      ],
      plan: [
        done('新手引导', 300), done('压缩包导入', 900),
        { t: '接上 CI', st: 'doing', steps: 4, step: 1, who: ['histyle-next-10'],
          why: '一晚上合了 4 个 PR，把关全靠本机手动跑检查，会漏错。',
          decided: [{ at: ago(320), text: '先接 CI，再部署正式站' }] },
        todo('复制卡在第 8 项'), todo('排版版本绑定当时的文章'), todo('部署正式站'),
      ],
      now: '定 CI 放在哪台机器上跑', lastMove: ago(6), need: { since: ago(6), page: 'ci',
        q: 'CI 放在哪台机器上跑？',
        why: '一晚上合了 4 个 PR，把关全靠本机手动跑检查，会漏错。要接 CI，先定检查放在哪里跑。',
        options: [
          { label: '家里的测试机', note: '不花钱，环境和测试站一样；跑检查时测试站会慢一点', reply: 'CI 放在家里的测试机上跑，按你的推荐写工单。' },
          { label: 'GitHub 云端', note: '最干净、几乎不用管；免费时长可能不够', reply: 'CI 放在 GitHub 云端跑，时间不够我再想办法。' },
          { label: '先不接', note: '什么都不用改；有两类问题还会漏', reply: 'CI 先不接，等窗口多了、本机排队拖慢进度时再说。' },
        ], pick: 0 },
      // 回复完 CI 那件，接着问你下一件（和楼层页一样：答完一件，过一会儿来下一件）
      later: [{ page: 'export', q: '帮忙导出那个卡住的项目包？',
        why: '复制卡在第 8 项，要确认是什么，得拿到当时那个项目的原样数据。只在本机读，修完就删。',
        options: [{ label: '我去导出', note: '在那个项目里点「导出项目」' }, { label: '先不导', note: '让它先按现有线索查' }], pick: 0 }],
      recent: [{ t: '工单 105 合并部署', at: ago(70) }, { t: '新手引导第三批', at: ago(300) }],
    },
    {
      id: 'xiaohuai', floor: '5F', name: '小坏 OS', line: 'dev', title: '小坏 OS 第一版', color: 'grape',
      people: [
        { name: 'xiaohuai-os-79', tool: 'Claude Code', lead: true, look: ['egg', 'grape'] },
        { name: 'xiaohuai-codex', tool: 'Codex', look: ['cube', 'peach'] },
      ],
      plan: [
        done('需求整理', 2000), done('窗口管理', 700),
        { t: '消息中心', st: 'doing', steps: 4, step: 1, who: ['xiaohuai-codex'],
          why: '各个 App 的提醒要汇到一个地方，不然每个窗口都要点进去看。',
          decided: [{ at: ago(720), text: '提醒按 App 分组，不按时间混排' }] },
        todo('设置页'), todo('打包发布'),
      ],
      now: '组长在等组员交消息中心的接口', lastMove: ago(95), need: null,
      recent: [{ t: '窗口管理：拖动吸附', at: ago(700) }],
    },
    {
      id: 'video', floor: '3F', name: '视频工具横评', line: 'research', title: '五款视频工具横评', color: 'lemon',
      people: [
        { name: '研究-组长', tool: 'Codex', lead: true, look: ['onigiri', 'lemon'] },
        { name: '研究-1', tool: 'Codex', look: ['sphere', 'mint'] },
        { name: '研究-2', tool: 'Claude Code', look: ['drop', 'cherry'] },
      ],
      plan: [
        done('定评测维度', 1100), done('实测 Runway 和可灵', 60),
        { t: '写报告', st: 'doing', steps: 4, step: 0, who: ['研究-组长'],
          why: '两家都测完了，要先出一份能发的报告，读者等着看对比。',
          decided: [{ at: ago(1100), text: '只比画质、速度、价格三样' }] },
        todo('出对比图'),
      ],
      now: '报告先写哪家，等你定', lastMove: ago(22), need: { since: ago(22),
        q: '报告先写可灵还是 Runway？',
        why: '两家都测完了，一次只能先写好一家。先写的那家下周一能发出去。',
        options: [
          { label: '先写可灵', note: '国内读者多，数据更全；Runway 晚一周' },
          { label: '先写 Runway', note: '更多人在问；可灵有两项要补测' },
          { label: '两家合成一篇', note: '读者一次看全；要晚一周才能发' },
        ], pick: 0 },
      recent: [{ t: '可灵实测 40 条', at: ago(60) }, { t: 'Runway 实测 40 条', at: ago(200) }],
    },
    {
      id: 'infogfx', floor: '4F', name: '信息图收集', line: 'research', title: '收齐公开信息图', color: 'teal',
      people: [{ name: 'xiaohuai-os-codex-2', tool: 'Codex', lead: true, look: ['marshmallow', 'teal'] }],
      plan: [
        done('列出全站目录', 50),
        { t: '下载全站信息图', st: 'doing', steps: 5, step: 3, who: ['xiaohuai-os-codex-2'],
          why: '做信息图选题要一个能搜的参考库，先把公开的都存下来、记清来源。',
          decided: [{ at: ago(55), text: '优先直接下载，受阻再用浏览器' }] },
        todo('去重和建索引'),
      ],
      now: '已下 1,240 张，还剩约 800 张', lastMove: ago(2), need: null,
      recent: [{ t: '全站目录 2,031 条', at: ago(50) }],
    },
    {
      id: 'library', floor: '2F', name: '资料库', line: 'kb', title: '推文资料库', color: 'mint',
      people: [
        { name: '资料-整理', tool: 'Claude Code', lead: true, look: ['mochi', 'mint'] },
        { name: '资料-codex', tool: 'Codex', look: ['pill', 'oat'] },
      ],
      plan: [
        done('推文按作者归档', 3000), done('刷新作者映射', 2400), done('去重', 800),
        { t: '打标签', st: 'doing', steps: 3, step: 2, who: ['资料-codex'],
          why: '去重之后 6 千多条，没有标签就只能按作者翻，找不到同一个话题的。',
          decided: [{ at: ago(780), text: '标签用固定的 30 个，不让 AI 自己造' }] },
        todo('语义搜索建索引'), todo('提炼选题母体'), todo('每周回写'),
      ],
      now: '给剩下 900 条打标签', lastMove: ago(12), need: null,
      recent: [{ t: '去重：合并 412 条', at: ago(800) }],
    },
    {
      id: 'memory', floor: '1F', name: '记忆系统', line: 'kb', title: '记忆整理', color: 'cocoa',
      people: [{ name: '记忆-整理', tool: 'Claude Code', lead: true, look: ['star', 'cocoa'] }],
      plan: [
        done('碎片过一遍', 600),
        { t: '升级铁律', st: 'doing', steps: 3, step: 1, who: ['记忆-整理'],
          why: '观察中的碎片攒了 40 条，有几条已经反复被验证，该写进铁律手册了。',
          decided: [{ at: ago(600), text: '一条碎片至少被验证 3 次才升级' }] },
        todo('交接文档精简'), todo('决策日志补索引'),
      ],
      now: '挑出 6 条可以升级的碎片', lastMove: ago(30), need: null,
      recent: [{ t: '碎片过一遍：留 31 条', at: ago(600) }],
    },
  ];
}

// 演示顺序。do：step 往前一步、finish 这一项做完换下一项、need 冒出一件在等你的事、answer 你定了
export const SCRIPT = [
  { id: 'infogfx', do: 'step', now: '已下 1,640 张，还剩约 400 张' },
  { id: 'library', do: 'finish', now: '把 6 千条推文切块、算向量' },
  { id: 'xiaohuai', do: 'step', now: '组员交了一半接口' },
  { id: 'hioffice', do: 'step', now: '主控把六个方案拼成对比页' },
  { id: 'xiaohuai', do: 'step', now: '组员交了接口，组长在审' },
  { id: 'infogfx', do: 'finish', now: '按图片指纹去重' },
  { id: 'memory', do: 'step', now: '6 条碎片写进铁律手册' },
  { id: 'histyle', do: 'step', now: '第一次在测试机上跑通检查' },
  { id: 'hioffice', do: 'need', now: '对比页拼好了，等你挑', ask: {
    q: '进度方案拼好了，挑哪一个接着打磨？',
    why: '两轮十二个方案和合起来的 M 都放进了对比页。挑定一个，才好放进「我的办公室」往细里做。',
    options: [
      { label: '挑 M：围坐看进度', note: '进度和拍板合成一块，围坐汇报、当场定事' },
      { label: '先留着，再做一轮', note: '都还不够，换个思路再来三套' },
    ], pick: 0 } },
  { id: 'library', do: 'step', now: '向量算完一半' },
  { id: 'memory', do: 'finish', now: '交接文档删掉过期的几段' },
  { id: 'xiaohuai', do: 'finish', now: '开始画设置页' },
];
