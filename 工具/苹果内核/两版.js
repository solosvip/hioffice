// 「标准 / 极简」两版，在应用自己的网页内核里换过去（点「动态」、拨开关都行）、用一用、再拨回来。怎么跑、每一步怎么写，见 跑.sh 开头：
//   zsh 工具/苹果内核/跑.sh 工具/苹果内核/两版.js [存图的文件夹]
({
  页: '我的办公室/index.html', 宽: 1951, 高: 1308,
  先: () => {
    if (window !== top) return;
    window.会场 = () => document.querySelector('#scene iframe').contentDocument;
    window.长河 = () => 会场().querySelector('iframe[title="每个项目走到哪了"]')?.contentDocument;
    const 露着 = (e) => getComputedStyle(e).opacity === '1', 签 = () => [...document.querySelectorAll('.tab')];
    window.标签们 = () => 签().map((x) => [...x.querySelectorAll('.name b')].filter(露着).map((b) => b.textContent).join('/')).join(); // 五张上写着什么
    window.签在 = () => 签().map((x) => { const r = x.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].join(); }).join(' ');
    window.筒 = () => getComputedStyle(document.querySelector('.mic')).visibility;
    window.在看 = () => `${document.getElementById('mode').dataset.on} ${document.querySelector('.tab[aria-selected="true"]').dataset.id}`;
    window.左边 = () => {
      const 几个 = (选) => 会场().querySelectorAll(选).length;
      return `画布 ${几个('#people canvas')}，层 ${几个('.look-layer')}，长河 ${长河()?.querySelectorAll('.lane').length ?? 0} 条`;
    };
    window.几条 = () => 长河()?.querySelectorAll('.lane').length;
    window.藏着的 = () => `${几条()} 条，${长河()?.querySelector('.hid')?.innerText.trim() ?? '一条没藏'}`;
    // 长河铺满了没有：不横着多出来，里面的内容没被框截掉
    window.看河 = () => {
      const d = 长河()?.documentElement;
      if (!长河()?.querySelector('.lane')) return '还没画出来';
      if (d.scrollWidth > d.clientWidth) return `横着多出 ${d.scrollWidth - d.clientWidth}`;
      return d.scrollHeight <= d.clientHeight + 1 || `被截掉 ${d.scrollHeight - d.clientHeight}`;
    };
  },
  步: [
    ['等到', () => document.querySelectorAll('.page.ready').length === 3],
    ['按', '5'], ['等', 0.6], ['问', () => { window.原签 = 签在(); return `标签在 ${原签}`; }], ['录', '点动态', ['点', () => document.getElementById('tab-动态')], 900],
    ['该', '点「动态」：开关滑到极简，右边回「进行中」', () => 在看() === '极简 早会' || 在看()],
    ['该', '小人整个收走，只剩长河', () => /^画布 0，层 1，长河 [1-9]/.test(左边()) || 左边()],
    ['该', '长河铺满，没被截', () => 看河()],
    ['该', '第二张标签在原地换成「会场」', () => 标签们() === '进行中,会场,用量,出问题,定时' || 标签们()],
    ['该', '五张标签一张没挪', () => 签在() === 原签 || 签在()],
    ['等', 0.6], ['拍', '极简'],
    ['按', '3'], ['该', '按 3 翻到「用量」', () => document.querySelector('.tab[aria-selected="true"]').dataset.id === '用量'], ['等', 0.6], ['拍', '极简-用量'],
    ['按', 'Escape'], ['该', '按 Esc 回到「进行中」', () => document.querySelector('.tab[aria-selected="true"]').dataset.id === '早会'], ['等', 0.6],
    ['点', () => 会场().querySelector('#content .c-open')],
    ['该', '点在等你的一组，那件事直接打开', () => !!document.querySelector('#scene iframe').contentWindow.__m.answer?.current || '没打开'],
    ['该', '话筒沉到窗口底下，不压着它', () => 筒() === 'hidden' || 筒()], ['等', 0.8], ['拍', '极简-打开一件'],
    ['按', 'Escape'], ['该', 'Esc 关掉那件事', () => !document.querySelector('#scene iframe').contentWindow.__m.answer?.current || '还开着'],
    ['该', '话筒又回来了', () => 筒() === 'visible' || 筒()],
    ['点', () => 长河().querySelectorAll('.lane .water')[1]],
    ['该', '点长河里的一条，右边换成那个项目', () => 会场().getElementById('content').dataset.mode === 'group' || 会场().getElementById('content').dataset.mode],
    ['问', () => { window.原来 = 几条(); return `${原来} 条河，藏头一条`; }],
    ['点', () => 长河().querySelector('.lane .eye')],
    ['该', '点名字旁边的眼睛：那条河收走，底下留一句', () => 藏着的() === `${原来 - 1} 条，藏了 1 个` || 藏着的()],
    ['等', 0.6], ['拍', '极简-藏了一个'],
    ...[[1440, 900], [960, 640], [900, 1250]].flatMap(([宽, 高]) => [
      ['大小', 宽, 高], ['等', 1], ['该', `${宽}×${高}：长河没被截、不横着多出来`, () => 看河()], ['拍', `极简-${宽}`],
    ]),
    ['大小', 1951, 1308], ['等', 0.6],
    ['点', () => 长河().querySelector('.hid-n')], ['点', () => 长河().querySelector('.back button')],
    ['该', '点开那句、点它的名字：回来了', () => 藏着的() === `${原来} 条，一条没藏` || 藏着的()], ['等', 0.6],
    ['录', '拨回标准的样子', ['点', () => document.querySelector('#mode [data-mode="标准"]')], 1500],
    ['该', '拨回标准：小人回来，长河收走', () => 左边() === '画布 1，层 1，长河 0 条' || 左边()],
    ['该', '窗口拉窄又拉宽过，标签上的字还是竖着一列', () => [...document.querySelectorAll('.tab .name b')].every((b) => b.offsetWidth < 24) || '折成两列了'],
    ['该', '第二张标签又写「动态」', () => 标签们() === '进行中,动态,用量,出问题,定时' || 标签们()],
    ['该', '小人都站回来了', () => 会场().querySelectorAll('.seat').length >= 5 || `只有 ${会场().querySelectorAll('.seat').length} 组`], ['等', 1.5], ['拍', '拨回标准'],
    ['点', () => document.querySelector('#mode [data-mode="极简"]')],
    ['该', '拨开关也一样', () => (/^画布 0，层 1，长河 [1-9]/.test(左边()) && 在看() === '极简 早会') || `${左边()}；${在看()}`],
  ],
})
