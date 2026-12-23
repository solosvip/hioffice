// 「我的办公室」在应用自己的网页内核里点一遍：五页都装得出来、内容看得全、按键和标签都翻得动、点会场里的人会翻回来、全程不报错。
// 三种窗口大小：用户平时的 1951×1308、普通笔记本的 1440×900、应用最小的 960×640。怎么跑、每一步怎么写，见 跑.sh 开头。
const 翻一圈 = (宽, 高) => [
  ['大小', 宽, 高], ['等', 1], ['该', `${宽}×${高}：五张标签都在窗口里、都点得到`, () => 看标签()], ['拍', `${宽}-在等你`],
  ...['动态', '用量', '出问题', '定时'].flatMap((号, i) => [
    ['按', `${i + 2}`], ['该', `${宽}×${高}：按 ${i + 2} 翻到「${号}」，内容看得全`, `看页('${号}')`], ['拍', `${宽}-${号}`],
  ]),
];
({
  页: '我的办公室/index.html', 宽: 1951, 高: 1308,
  先: () => {
    if (window !== top) return;
    // 翻到了、册子不动了、里面有字、没被截，才算好；不对就说哪儿不对。平时的窗口要一眼看全，小窗口放不下时要滚得到底
    window.看页 = (号) => {
      const 在 = document.querySelector('.tab[aria-selected="true"]')?.dataset.id, 面 = document.getElementById('leaf');
      if (在 !== 号) return `还在「${在}」`;
      if (面.getAnimations({ subtree: true }).some((x) => x.playState === 'running')) return '册子还在动、旧的一页还没淡完';
      const 露 = getComputedStyle(面).opacity;
      if (号 === '早会') return 露 === '0' || `册子还露着 ${露}`;
      if (露 !== '1') return `册子只露出 ${露}`;
      const 台 = document.querySelector(`#page-${号} .host`), 里 = 台.querySelector('iframe').contentDocument, 根 = 里.documentElement;
      if (里.body.innerText.trim().length < 20) return '里面是空的';
      if (根.scrollHeight > 根.clientHeight + 1) return '里面的内容比框高，被截了';
      if (根.scrollWidth > 根.clientWidth + 1 || 台.scrollWidth > 台.clientWidth + 1) return '里面的内容比框宽，右边被截了';
      if (台.scrollHeight <= 台.clientHeight + 1) return true;
      if (innerHeight >= 1300) return '框比册子高，要滚才看得全';
      if (!/auto|scroll/.test(getComputedStyle(台).overflowY)) return '框比册子高，又不能滚';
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
    window.撑高 = (号) => { // 样例里东西少，都放得下：在里面加一截空白，像内容多了那样
      const 里 = document.querySelector(`#page-${号} iframe`).contentDocument, 空 = 里.createElement('div');
      空.style.height = '700px';
      里.querySelector('.wrap').append(空);
      return true;
    };
    window.滚了吗 = (号) => document.querySelector(`#page-${号} .host`).scrollTop > 0 || '没滚动';
    window.会场 = () => document.querySelector('#scene iframe').contentDocument;
    window.台上 = () => document.querySelector('#scene iframe').contentWindow.__m.meeting.speaker;
  },
  步: [
    ['等到', () => document.querySelectorAll('.page.ready').length === 4],
    ['该', '会场里的人都到了', () => 会场().querySelectorAll('.seat').length >= 5 || `只有 ${会场().querySelectorAll('.seat').length} 组`],
    ...翻一圈(1951, 1308),
    ['点', () => document.querySelector('#page-定时 iframe')],
    ['该', '点进里面那一页，焦点跟着进去', () => document.activeElement.tagName === 'IFRAME' || document.activeElement.tagName],
    ['按', '2'], ['该', '焦点在里面时按 2 照样翻', `看页('动态')`],
    ['按', 'Escape'], ['该', '按 Esc 回到「进行中」', `看页('早会')`],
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
