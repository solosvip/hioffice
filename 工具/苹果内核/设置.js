// 「设置」在应用自己的网页内核里用一遍：点齿轮打开、抓小人换扇窗、拖招牌、⌘Z、点开小卡、Esc 关上、只用键盘再开一次。
// 拖东西、⌘ 开头的键，Chrome 里好好的不等于应用里对。3D 画没画出来它也问一句；和网页上的字对不对得齐，要在自己电脑上跑、看拍的图。每种改法存没存对，细的在 原型/零件/测试/设置真数据.mjs。
// 三种窗口大小：用户平时的 1579×1567、普通笔记本的 1440×900、应用最小的 960×640。怎么跑、每一步怎么写，见 跑.sh 开头。
({
  页: '我的办公室/index.html', 宽: 1579, 高: 1567,
  先: () => {
    if (window !== top) return;
    const 框 = () => document.querySelector('#settings iframe');
    window.里 = () => 框()?.contentDocument;
    window.房 = (名) => 里().querySelector(`.room[data-name="${名}"]`);
    window.牌 = (类) => 里().querySelector(`.signs .sign[data-kind="${类}"] .kd`);
    window.格 = (楼, 类) => { // 那一层那一类的正中，从窗口左上角算起
      const { 行, 列 } = 框().contentWindow.__楼.法, [a, b] = 列.get(类), [c, d] = 行.get(楼);
      const 外 = 框().getBoundingClientRect(), 地 = 里().querySelector('.site').getBoundingClientRect();
      return [外.left + 地.left + (a + b) / 2, 外.top + 地.top + (c + d) / 2];
    };
    window.说的 = () => { const s = 里().getElementById('say'); return (s.dataset.on === '1' && s.querySelector('span').textContent) || '（没话）'; };
    window.存的 = async (名) => { // 问看板服务：这个项目在哪；不写名字就是分类的先后
      const { 楼层表, 分类们 } = await (await fetch('/api/board')).json();
      return 名 ? `${楼层表[名].楼} ${楼层表[名].分类}` : 分类们.join();
    };
    // 3D 画出来没有：看一阵画布上有多少地方不是空的。GitHub 的 Mac 上拍的图里没有 3D，只能这样问
    window.画了 = (框) => new Promise((好) => {
      const 布 = 框.contentDocument.querySelector('canvas'), 笔 = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }).getContext('2d');
      const 芯 = 布.getContext('webgl2'), 卡 = 芯.getExtension('WEBGL_debug_renderer_info');
      let 回 = 0, 多 = 0;
      const 看 = () => {
        笔.clearRect(0, 0, 64, 64);
        笔.drawImage(布, 0, 0, 64, 64);
        多 = Math.max(多, 笔.getImageData(0, 0, 64, 64).data.filter((v, i) => i % 4 === 3 && v > 0).length);
        if (++回 < 12) return 框.contentWindow.requestAnimationFrame(看);
        好(`3D ${多 ? `画出来了，占 ${Math.round(多 / 40.96)}%` : '没画出来，只有字'}；显卡 ${卡 ? 芯.getParameter(卡.UNMASKED_RENDERER_WEBGL) : '不知道'}`);
      };
      框.contentWindow.requestAnimationFrame(看);
    });
    // 亮好了、名字都写全了（没被截、没叠在一起）、招牌都在左边那一块里
    window.看楼 = () => {
      if (!document.getElementById('settings').classList.contains('ready')) return '还没露出来';
      const 方 = (e) => e.getBoundingClientRect(), 取 = (选) => [...里().querySelectorAll(选)].filter((e) => 方(e).width);
      const 名 = 取('.nm b'), 招 = 取('.sign'), 碰 = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      if (名.length < 6) return `只写了 ${名.length} 个名字`;
      if (名.some((e) => getComputedStyle(e.parentNode).opacity !== '1')) return '名字还没亮好';
      const 截 = 名.filter((e) => e.scrollWidth > e.clientWidth + 1), 出 = 招.filter((e) => 方(e).left < 0 || 方(e).right > 框().offsetWidth);
      const 叠 = [名, 招].flatMap((们) => 们.flatMap((a, i) => 们.slice(i + 1).filter((b) => 碰(方(a), 方(b)))));
      return !(截.length + 出.length + 叠.length) || `截了 ${截.map((e) => e.textContent)}，出去了 ${出.map((e) => e.textContent)}，叠着 ${叠.map((e) => e.textContent)}`;
    };
  },
  步: [
    ['等到', () => document.querySelectorAll('.page.ready').length === 3], ['等', 0.5],
    ['录', '设置-点齿轮', ['点', () => document.getElementById('gear')], 1600],
    ['该', '点齿轮：左边换成那栋楼，名字都写全', () => 看楼()], ['等', 0.5], ['拍', '设置-1579'], ['问', () => 画了(document.querySelector('#settings iframe'))],
    ['录', '设置-拖小人', ['拖', () => 房('读书笔记'), () => 格(8, '探索研究')], 700],
    ['该', '抓起小人放到 8 楼「探索研究」：看板存成了', async () => (await 存的('读书笔记')) === '8 探索研究' || 存的('读书笔记')],
    ['该', '底下说改了什么', () => 说的() === '读书笔记搬到 8 楼了，归到「探索研究」了' || 说的()],
    ['等', 0.5], ['拍', '设置-换了窗'],
    ['按', '⌘z'], ['该', '⌘Z：楼层和分类都回去', async () => (await 存的('读书笔记')) === '2 知识库' || 存的('读书笔记')],
    ['等', 0.8], ['录', '设置-拖招牌', ['拖', () => 牌('知识库'), () => 牌('探索研究')], 700],
    ['该', '拖着招牌换先后', async () => (await 存的()) === '项目开发,探索研究,知识库' || 存的()],
    ['按', '⌘z'], ['该', '⌘Z：先后也回去', async () => (await 存的()) === '知识库,项目开发,探索研究' || 存的()], ['等', 0.8],
    ['点', () => 牌('知识库')],
    ['该', '点招牌：当场改名，手在框里', () => !!里().activeElement?.matches('.sign input') || 里().activeElement?.outerHTML],
    ['按', 'Escape'], ['该', 'Esc 不改名，设置还开着', () => (!里().querySelector('.sign input') && 看楼()) || '框还在'],
    ['点', () => 房('相册')], ['该', '点一间屋子：小卡冒出来，整张在窗口里', () => {
      const r = 里().getElementById('pc')?.getBoundingClientRect();
      return !!r?.width && r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight;
    }], ['等', 0.4], ['拍', '设置-小卡'],
    ['按', 'Escape'],
    ['该', 'Esc 先关小卡', () => { const 卡 = 里().getElementById('pc'); return !卡 || getComputedStyle(卡).visibility === 'hidden' || !卡.offsetWidth; }],
    ...[[1440, 900], [960, 640]].flatMap(([宽, 高]) => [
      ['大小', 宽, 高], ['等', 1], ['该', `${宽}×${高}：名字都写全，不叠`, () => 看楼()], ['拍', `设置-${宽}`],
    ]),
    ['滑', () => 房('天气调研'), 0, -900], ['等', 0.6], ['拍', '设置-960-往上滚'],
    ['大小', 1579, 1567], ['等', 1],
    ['录', '设置-关上', ['按', 'Escape'], 1000],
    ['该', '再按 Esc：设置关上，鼠标点开的不在齿轮上留蓝圈', () => (!里() && document.activeElement === document.body) || `框还在 ${!!里()}，手在 ${document.activeElement.id}`],
    ['该', '小人都回来了', () => document.querySelector('#scene iframe').contentDocument.querySelectorAll('.seat').length >= 5], ['拍', '设置-关上以后'],
    ['按', '3'], ['该', '关上以后按 3 照样翻页', () => window.__办公室.现 === '用量' || window.__办公室.现], ['按', '1'], ['等', 0.6],
    ['问', () => { document.getElementById('gear').focus(); return '手放到齿轮上'; }],
    ['按', 'Enter'], ['该', '只用键盘：齿轮上回车又打开', () => 看楼()],
    ['按', 'Tab'], ['该', 'Tab 第一下就在楼里的屋子上', () => !!里().activeElement?.matches('.room') || document.activeElement.id || document.activeElement.tagName],
    ['按', 'Escape'],
    ['该', '键盘开的，Esc 关上：手回到齿轮', () => (!里() && document.activeElement.id === 'gear') || document.activeElement.id || document.activeElement.tagName],
  ],
})
