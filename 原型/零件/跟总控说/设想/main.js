// 常驻总控的设想：四个场景换着看，左边你说什么、中间总控做什么、右边 Rex 里多出什么。名字和活都是编的
import { 头像 } from '../../共用/头像.js';
import { esc } from '../../共用/写法.js';

const 总控样 = ['onigiri', 'apricot'];
const 人 = {
  小禾: [['egg', 'mint'], 'Claude Code'], 小满: [['cube', 'ocean'], 'Codex'], 小雨: [['mochi', 'peach'], 'Claude Code'], 日报: [['pill', 'grape'], 'Codex'],
};
const 场景 = {
  问进度: {
    说: [['我', '今天做成了什么？有没有谁卡着？'], ['它', '做成 3 件：官网首页、两篇周报、照片备份。'], ['它', '没人卡着。有 1 件在等你拍板：首页的主图用哪张。']],
    做: ['看一眼各组的进度', '看问答台里谁在等你', '用两句话告诉你'], 夹: '没开新窗口', 窗: [],
  },
  派一个小组: {
    说: [['我', '把官网首页换成新样子，安排三个人，小禾当组长。'], ['它', '安排好了：小禾分工和验收，小满写页面，小雨配图、测手机。只动官网这一个文件夹。'], ['它', '第一版出来了，小禾在验。验完我把验收单放到问答台。']],
    做: ['写好任务单：谁做什么、能动哪里', '在 Rex 里开三个窗口', '看着进度，谁停了就去问', '做完发验收单给你'],
    夹: '标签页「官网首页」', 窗: [['小禾', '组长', '正在验第一版', 'working'], ['小满', '组员', '首页写好了', 'done'], ['小雨', '组员', '正在用手机试', 'working']],
  },
  到点开工: {
    说: [['点', '20:00，你没说话'], ['它', '今天的日报写好了，放在「动态和日记」里。']],
    做: ['到 20:00，开一个窗口', '把「写日报」这件活交给它', '做完关掉窗口，记一笔跑成了'],
    夹: '标签页「定时的活」', 窗: [['日报', '到点来，做完走', '正在把今天的事理成一页', 'working']],
  },
  有人卡住: {
    说: [['点', '15:20，小满 30 分钟没动静'], ['它', '小满停下了：它要删掉旧首页才能往下做。这件得你点头，问题已经放到问答台。'], ['它', '另外两个不受影响，照常做。']],
    做: ['发现有人停太久', '去看它停在哪一步', '自己能解决的直接解决', '要你点头的才来问你'],
    夹: '标签页「官网首页」', 窗: [['小禾', '组长', '先验小雨的图', 'working'], ['小满', '组员', '等你点头', 'waiting'], ['小雨', '组员', '图配好了', 'done']],
  },
};
const 步 = [
  ['能说话', '「我的办公室」多出一块，打字就能问它、交代它。各组进度、等你拍板的事、额度、定时任务，它都看得到。'],
  ['能派人', '你说要做什么、要几个人、谁当组长，它开好窗口，写好任务单，看着做完。'],
  ['到点自己开工', '你说一句「每天 20:00 写日报」就行。到点开窗口，做完关掉，成没成记在「定时任务」里。'],
];
const 规矩 = [
  ['窗口都是真的', '全在 Rex 里，你随时能自己进去看、插话、关掉。关了 hioffice，它们照样在干活。'],
  ['规则照样管着', '你电脑上写给 AI 的规则，每个窗口都会读。删数据、花钱、对外发东西，还是先问你。'],
  ['用你自己的登录', '跑的都是官方原版程序。合不合规看的是这一点和用量正不正常，和在不在 Rex 里跑没关系。'],
];
const 脸 = (样子, px, 状态) => `<img class="face" src="${头像(样子, { px, 状态 })}" width="${px}" height="${px}" alt="">`;
const 牌 = { working: '在做', waiting: '等你', done: '好了', idle: '歇着' };
const 根 = document.getElementById('root');
根.innerHTML = `<header class="top"><h2>常驻总控</h2><p>一直开着的一个 AI，住在 Rex 里。你在 hioffice 跟它说，它去开窗口、派人、看着、收尾。</p></header>
  <nav aria-label="场景">${Object.keys(场景).map((k) => `<button class="pill" data-k="${k}">${k}</button>`).join('')}</nav>
  <div class="stage" id="stage" aria-live="polite"></div>
  <h2 class="sec">分三步做，每一步做完就能用</h2>
  <ol class="three step">${步.map(([名, 话], i) => `<li class="card"><b>${i + 1}</b><h3>${名}</h3><p>${话}</p></li>`).join('')}</ol>
  <h2 class="sec">一直不变的</h2>
  <ul class="three">${规矩.map(([名, 话]) => `<li><h3>${名}</h3><p>${话}</p></li>`).join('')}</ul>`;

function 看(k) {
  const { 说, 做, 夹, 窗 } = 场景[k]; let i = 0;
  for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-pressed', b.dataset.k === k);
  document.getElementById('stage').innerHTML = `
    <section class="card talk"><h3>你在 hioffice 里</h3>
      <div class="say">${说.map(([谁, 话]) => `<p data-w="${谁}" style="--i:${i++}">${esc(话)}</p>`).join('')}</div>
      <div class="box" aria-hidden="true">跟总控说一句</div></section>
    <section class="boss">${脸(总控样, 128, 'working')}<h3>总控</h3><p class="kind">一直开着</p>
      <ol>${做.map((x, n) => `<li style="--i:${n * 1.4 + 1}">${x}</li>`).join('')}</ol></section>
    <section class="rex"><h3>Rex 里<span>${夹}</span></h3>
      <ul>${窗.map(([名, 角, 话, 状态], n) => `<li style="--i:${n + 2}">${脸(人[名][0], 48, 状态)}<div><h4>${名}<small>${角} · ${人[名][1]}</small></h4><p>${话}</p></div>
        <em data-s="${状态}">${牌[状态]}</em></li>`).join('')}
        <li class="self" style="--i:0">${脸(总控样, 48, 'working')}<div><h4>总控<small>一直开着</small></h4>
          <p>${窗.length ? '看着上面这几个' : '自己就能答，不用叫人'}</p></div><em data-s="working">在做</em></li></ul></section>`;
}
document.querySelector('nav').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) 看(b.dataset.k); });
看('派一个小组');
