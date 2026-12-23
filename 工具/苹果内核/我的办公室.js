// 「我的办公室」在应用自己的网页内核里点一遍：五页都装得出来、内容没被截、按键和标签都翻得动、点会场里的人会翻回来、全程不报错。
// 怎么跑、每一步怎么写，见 跑.sh 开头。
({
  页: '我的办公室/index.html', 宽: 1951, 高: 1308,
  先: () => {
    if (window !== top) return;
    // 翻到了、册子不动了、里面有字、没被截，才算好；不对就说哪儿不对
    window.看页 = (号) => {
      const 在 = document.querySelector('.tab[aria-selected="true"]')?.dataset.id, 面 = document.getElementById('leaf');
      if (在 !== 号) return `还在「${在}」`;
      if (面.getAnimations().length) return '册子还在动';
      const 露 = getComputedStyle(面).opacity;
      if (号 === '早会') return 露 === '0' || `册子还露着 ${露}`;
      if (露 !== '1') return `册子只露出 ${露}`;
      const 台 = document.querySelector(`#page-${号} .host`), 里 = 台.querySelector('iframe').contentDocument;
      if (里.body.innerText.trim().length < 20) return '里面是空的';
      if (里.documentElement.scrollHeight > 里.documentElement.clientHeight + 1) return '里面的内容比框高，被截了';
      return 台.scrollHeight <= 台.clientHeight + 1 || '框比册子高，露不全';
    };
    window.会场 = () => document.querySelector('#scene iframe').contentDocument;
  },
  步: [
    ['等到', () => document.querySelectorAll('.page.ready').length === 4],
    ['该', '会场里的人都到了', () => 会场().querySelectorAll('.seat').length >= 5 || `只有 ${会场().querySelectorAll('.seat').length} 组`],
    ['等', 1], ['拍', '在等你'],
    ...['动态', '用量', '出问题', '定时'].flatMap((号, i) => [
      ['按', `${i + 2}`], ['该', `按 ${i + 2} 翻到「${号}」，内容露全了`, `看页('${号}')`], ['拍', 号],
    ]),
    ['点', () => document.querySelector('#page-定时 iframe')],
    ['该', '点进里面那一页，焦点跟着进去', () => document.activeElement.tagName === 'IFRAME' || document.activeElement.tagName],
    ['按', '2'], ['该', '焦点在里面时按 2 照样翻', `看页('动态')`],
    ['按', 'Escape'], ['该', '按 Esc 回到「在等你」', `看页('早会')`],
    ['点', () => document.getElementById('tab-用量')], ['该', '点标签翻到「用量」', `看页('用量')`],
    ['点', () => 会场().querySelector('.seat')], ['该', '点会场里的一组，翻回「在等你」', `看页('早会')`],
  ],
})
