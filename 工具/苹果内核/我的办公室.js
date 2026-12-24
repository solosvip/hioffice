// 「我的办公室」在应用自己的网页内核里点一遍（标准那版；极简在 两版.js）：右边三页都装得出来、内容看得全、按键和标签都翻得动、
// 点会场里的人，他从传送门上台、右边翻回来，全程不报错。三种窗口大小：用户平时的 1951×1308、普通笔记本的 1440×900、应用最小的 960×640。
// 怎么跑、每一步怎么写，见 跑.sh 开头。
const 翻一圈 = (宽, 高) => [
  ['大小', 宽, 高], ['等', 1], ['该', `${宽}×${高}：五张标签都在窗口里、都点得到`, () => 看标签()], ['拍', `${宽}-进行中`],
  ['该', `${宽}×${高}：顶上那一叠不碰窗口左上角的三个系统按钮`, () => 看那叠()],
  ...['用量', '出问题', '定时'].flatMap((号, i) => [
    ['按', `${i + 3}`], ['该', `${宽}×${高}：按 ${i + 3} 翻到「${号}」，内容看得全，左边不动`, `看页('${号}')`], ['拍', `${宽}-${号}`],
  ]),
];
({
  页: '我的办公室/index.html', 宽: 1951, 高: 1308,
  先: () => {
    if (window !== top) return;
    // 翻到了、不动了、里面有字、没被截，才算好；不对就说哪儿不对。放不下时要滚得到底。玻璃和侧栏是同一块，翻到哪页会场都不让位
    window.看页 = (号) => {
      const 在 = document.querySelector('.tab[aria-selected="true"]')?.dataset.id, 面 = document.getElementById('leaf');
      if (在 !== 号) return `还在「${在}」`;
      if (面.getAnimations({ subtree: true }).some((x) => x.playState === 'running')) return '还在动、旧的一页还没淡完';
      const 露着 = [...document.querySelectorAll('.page')].filter((x) => getComputedStyle(x).visibility === 'visible').map((x) => x.id.slice(5)).join();
      const 字 = getComputedStyle(会场().querySelector('#content > *')).visibility;
      if (号 === '早会') return (!露着 && 字 === 'visible') || `玻璃上还露着「${露着}」，侧栏的字 ${字}`;
      if (露着 !== 号 || 字 !== 'hidden') return `玻璃上露着「${露着}」，侧栏的字 ${字}`;
      const 侧 = 会场().getElementById('content').getBoundingClientRect(), 叶 = 面.getBoundingClientRect();
      if (Math.abs(侧.left + 1 - 叶.left) > 1 || Math.abs(侧.bottom - 1 - 叶.bottom) > 1) return `和侧栏那块玻璃对不上：${叶.left}、${侧.left}`;
      const 台 = document.querySelector(`#page-${号} .host`), 里 = 台.querySelector('iframe').contentDocument, 根 = 里.documentElement;
      if (里.body.innerText.trim().length < 20) return '里面是空的';
      if (根.scrollHeight > 根.clientHeight + 1) return '里面的内容比框高，被截了';
      if (根.scrollWidth > 根.clientWidth + 1 || 台.scrollWidth > 台.clientWidth + 1) return '里面的内容比框宽，右边被截了';
      if (台.scrollHeight <= 台.clientHeight + 1) return true;
      if (!/auto|scroll/.test(getComputedStyle(台).overflowY)) return '里面比玻璃高，又不能滚';
      const 原 = 台.scrollTop;
      台.scrollTop = 台.scrollHeight;
      const 差 = 台.scrollHeight - 台.clientHeight - 台.scrollTop;
      台.scrollTop = 原;
      return 差 <= 1 || `滚到底还差 ${Math.round(差)}`;
    };
    window.看标签 = () => {
      const 不行 = [...document.querySelectorAll('.tab')].filter((t) => {
        const r = t.getBoundingClientRect(), 中 = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return r.x < 0 || r.y < 0 || r.right > innerWidth || r.bottom > innerHeight || !t.contains(中);
      });
      return !不行.length || `${不行.map((t) => t.dataset.id).join('、')} 出了窗口或被挡住`;
    };
    window.看字线 = () => { // 竖着排的标签名，一个个量字的正中：有没有件数都得在同一条竖线上
      const 中 = [...document.querySelectorAll('.tab .name b')].map((b) => {
        const 围 = document.createRange();
        围.selectNodeContents(b);
        const r = 围.getBoundingClientRect();
        return r.x + r.width / 2;
      });
      return Math.max(...中) - Math.min(...中) < 0.5 || `五张的正中在 ${中.map((x) => x.toFixed(1)).join('、')}`;
    };
    window.看那叠 = () => { // 系统的三个按钮占左上角 78×28
      const 叠 = 会场().querySelector('.waits'), r = 叠.getBoundingClientRect();
      return !(r.width && r.left < 78 && r.top < 28) || `从左边 ${Math.round(r.left)}、顶上 ${Math.round(r.top)} 开始，压着了`;
    };
    window.撑高 = (号) => { // 样例里东西少，都放得下：在里面加一截空白，像内容多了那样
      const 里 = document.querySelector(`#page-${号} iframe`).contentDocument, 空 = 里.createElement('div');
      空.style.height = '700px';
      里.querySelector('.wrap').append(空);
      return true;
    };
    window.滚了吗 = (号) => document.querySelector(`#page-${号} .host`).scrollTop > 0 || '没滚动';
    window.会场 = () => document.querySelector('#scene iframe').contentDocument;
    window.台上 = () => document.querySelector('#scene iframe').contentWindow.__m.meeting.speaker;
    window.看会场 = (该有人) => { // 地一块块摞着；谁也没卡在传送门里；台上有没有人
      const { meeting } = document.querySelector('#scene iframe').contentWindow.__m;
      if (meeting.忙) return '还有人在门里，或者地还在滑';
      const 上们 = [...会场().querySelectorAll('.field')].map((e) => e.getBoundingClientRect().top);
      if (上们.length < 2 || new Set(上们).size < 2) return `地没有一块块摞着：${上们.map(Math.round).join('、')}`;
      const 没影 = meeting.seats.flatMap((s) => [s.boss, ...s.members]).filter((f) => !f.root.visible).length;
      return 没影 ? `${没影} 个人不见了` : !!台上() === 该有人 || `台上${台上() ? '有' : '没'}人`;
    };
  },
  步: [
    ['等到', () => document.querySelectorAll('.page.ready').length === 3],
    ['该', '会场里的人都到了', () => 会场().querySelectorAll('.seat').length >= 5 || `只有 ${会场().querySelectorAll('.seat').length} 组`],
    ['该', '一类一块地往下摞，人都从门里出来站稳了', () => 看会场(false)],
    ['点', () => 会场().querySelector('.seat')], ['该', '点一组：组长传到台上站稳', () => 看会场(true)], ['拍', '上台'],
    ['按', 'Escape'], ['该', '按 Esc：他传回座位', () => 看会场(false)],
    ['该', '一打开，标签上的字就在同一条竖线上', () => 看字线()],
    ['大小', 390, 844], ['等', 1], ['大小', 1951, 1308], ['等', 1], ['该', '拉窄（标签横过来）再拉宽，字还在同一条竖线上', () => 看字线()],
    ...翻一圈(1951, 1308),
    ['点', () => document.querySelector('#page-定时 iframe').contentDocument.querySelector('h2')], // 点标题：正中间是一行样例，点了会开话筒
    ['该', '点进里面那一页，焦点跟着进去', () => document.activeElement.tagName === 'IFRAME' || document.activeElement.tagName],
    ['按', '3'], ['该', '焦点在里面时按 3 照样翻', `看页('用量')`],
    ['按', 'Escape'], ['该', '按 Esc 回到「进行中」', `看页('早会')`],
    // 「定时」任务空着时的样例行：应用的内核里点一下，那句话进话筒、光标跟过去；Esc 先收话筒，再一下才回「进行中」
    ['按', '5'], ['该', '再翻到「定时」', `看页('定时')`],
    ['点', () => document.querySelector('#page-定时 iframe').contentDocument.querySelector('.take')],
    ['该', '点一行样例：那句话进了话筒，光标在框里', () => {
      const 话 = document.querySelector('.mic textarea');
      return (document.activeElement === 话 && 话.value.startsWith('每天晚上八点')) || `焦点 ${document.activeElement.tagName}，框里「${话.value.slice(0, 8)}」`;
    }],
    ['按', 'Escape'], ['该', 'Esc 先收话筒，还停在「定时」', () => (!document.querySelector('.mic').hasAttribute('data-open') && 看页('定时'))],
    ['按', 'Escape'], ['该', '再按才回「进行中」', `看页('早会')`],
    ...翻一圈(1440, 900), ['按', 'Escape'], ['该', '1440×900：按 Esc 回到「进行中」', `看页('早会')`],
    ...翻一圈(960, 640),
    ['该', '960×640：内容多到放不下，也滚得到底', () => (window.撑过 ??= 撑高('定时'), 看页('定时'))],
    ['滑', () => document.querySelector('#page-定时 iframe'), 0, 400], ['该', '960×640：两指往上推，往下滚', () => 滚了吗('定时')],
    ['按', 'Escape'], ['该', '960×640：按 Esc 回到「进行中」', `看页('早会')`],
    ['点', () => document.getElementById('tab-用量')], ['该', '点标签翻到「用量」', `看页('用量')`],
    ['点', () => 会场().querySelector('.seat')], ['该', '点会场里的一组，翻回「进行中」', `看页('早会')`],
    // Esc 一次退一层：先收右边，再请台上的人回座位；焦点在会场里、在外面都一样（工单 34）
    ['按', '5'], ['该', '焦点在会场里，按 5 翻到「定时」', `看页('定时')`],
    ['按', 'Escape'], ['该', '按一次 Esc 就回「进行中」', `看页('早会')`], ['该', '台上的人还在', () => !!台上() || '台上没人了'],
    ['点', () => document.getElementById('tab-用量')], ['该', '点标签翻到「用量」，焦点在外面', `看页('用量')`],
    ['按', 'Escape'], ['该', '按 Esc 回「进行中」', `看页('早会')`],
    ['按', 'Escape'], ['该', '再按一次，台上的人回座位', () => !台上() || '人还在台上'],
  ],
})
