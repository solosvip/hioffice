// 「等你拍板」这一块：要找你拍板的 AI 排成一列（小人在 lineup.js，排队规则在 queue.js）。
//   站第一个的放大站在左边，右边是他的问题面板：直接点选项就定了（键盘 1、2、3 也行），定完自动轮到下一个
//   待定（D）：他去队尾，这一轮其他人处理完再轮到他；搁置（S）：他缩小进搁置栏，不再轮转，点他回到队尾
//   点队里任何一个人：直接跳到他的问题
// 对外：mountDecide(card, { floors, needs, looks, onDecided, onGo }) → { arrive(need), queue }
import { createQueue } from './queue.js';
import { createLineup } from './lineup.js';
import { esc, ago, floorTag, floorOf } from './fmt.js';

const SHOW = 7; // 队里最多画几个人，多的写「还有 N 个」

export function mountDecide(card, { floors, needs, looks, onDecided, onGo }) {
  const byId = new Map(needs.map((n) => [n.id, n]));
  const q = createQueue(needs.map((n) => n.id));
  card.innerHTML = `
    <header><h2>等你拍板</h2><span class="count" data-k="count"></span><span class="round" data-k="round"></span></header>
    <div class="hero-body">
      <div class="lineup" data-k="gl"></div>
      <div class="pick"><div class="spot-main" data-k="main"></div><div class="who-main" data-k="who"></div></div>
      <article class="ask-p" data-k="ask" aria-live="polite"></article>
      <div class="line" data-k="line" aria-label="排队的人"></div>
      <div class="shelf" data-k="shelf"><h3>搁置</h3><div class="chips" data-k="chips"></div></div>
    </div>`;
  const $ = (k) => card.querySelector(`[data-k="${k}"]`);
  const lineup = createLineup($('gl'), looks);
  let shown = null;

  function draw() {
    const now = Date.now(), cur = q.current ? byId.get(q.current) : null;
    $('count').textContent = q.order.length ? `${q.order.length} 人在排队` : '';
    $('round').textContent = q.order.length ? `第 ${q.round} 轮 · 这一轮还剩 ${q.left}` : '';
    // 站第一个的人和他的问题
    $('who').innerHTML = cur ? `<b>${esc(cur.who)}</b><span>${floorTag(floors, cur.floor)} ${esc(floorOf(floors, cur.floor)?.name ?? '')} · ${esc(cur.tool)}</span>
      <time class="${cur.urgent ? 'hot' : ''}">等了 ${ago(cur.since, now)}</time>` : '';
    if (!cur) {
      $('ask').innerHTML = '<div class="ask-done"><span class="ok">✓</span><h3>都处理完了</h3><p>有人来找你拍板时，他会排到这里。</p></div>';
      shown = null;
    } else if (shown !== cur.id) {
      shown = cur.id;
      $('ask').innerHTML = `
        <div class="ask-meta"><i class="tag kind${cur.urgent ? ' hot' : ''}">${esc(cur.kind)}</i>${q.isDeferred(cur.id) ? '<i class="tag">待定过</i>' : ''}</div>
        <h3>${esc(cur.title)}</h3>
        <p>${esc(cur.why)}</p>
        <div class="opts">${cur.options.map((o, i) => `<button class="opt${i === cur.rec ? ' rec' : ''}" data-act="decide" data-o="${i}"><kbd>${i + 1}</kbd>${esc(o)}${i === cur.rec ? '<small>推荐</small>' : ''}</button>`).join('')}</div>
        <div class="later">
          <button class="soft" data-act="defer"><kbd>D</kbd>待定</button>
          <button class="soft" data-act="shelve"><kbd>S</kbd>搁置</button>
          <button class="soft go" data-act="go">去那层看看</button>
        </div>`;
      $('ask').classList.remove('in'); void $('ask').offsetWidth; $('ask').classList.add('in');
    }
    // 后面排队的人
    const rest = q.order.slice(1);
    $('line').innerHTML = rest.slice(0, SHOW).map((id) => {
      const n = byId.get(id);
      return `<button class="slot${q.isDeferred(id) ? ' later' : ''}${n.urgent ? ' hot' : ''}" data-act="select" data-id="${id}" aria-label="${esc(n.who)}：${esc(n.title)}">
        <span class="spot" data-spot="${id}"></span><b>${esc(n.who)}</b><small>${q.isDeferred(id) ? '待定' : `等了 ${ago(n.since, now)}`}</small></button>`;
    }).join('') + (rest.length > SHOW ? `<span class="more">还有 ${rest.length - SHOW} 个</span>` : '');
    // 搁置栏
    $('shelf').dataset.empty = String(!q.shelf.length);
    $('chips').innerHTML = q.shelf.map((id) => {
      const n = byId.get(id);
      return `<button class="chip-s" data-act="restore" data-id="${id}" title="点一下回到队尾：${esc(n.title)}"><i style="--c:${looks[id]?.hex ?? '#ccc'}"></i>${esc(n.who)}</button>`;
    }).join('');
    // 小人按位置站好
    const spots = [];
    // 站第一个的人：不超过留给他那块的七成高、六成宽；排队的人 70 像素高
    if (cur) { const m = $('main'); spots.push([cur.id, m, Math.min(170, m.clientHeight * 0.72, m.clientWidth * 0.62)]); }
    for (const id of rest.slice(0, SHOW)) spots.push([id, card.querySelector(`[data-spot="${id}"]`), 70]);
    lineup.sync(spots);
  }

  const act = {
    decide(o) {
      const n = byId.get(q.current);
      lineup.leave(n.id, 'done');
      q.decide(n.id);
      onDecided?.(n, n.options[o]);
    },
    defer() { if (q.current) q.defer(q.current); },
    shelve() {
      const id = q.current;
      if (!id) return;
      q.shelve(id);
      lineup.leave(id, 'shelf', $('chips').lastElementChild ?? $('shelf'));
    },
    restore(id) { const chip = card.querySelector(`.chip-s[data-id="${id}"]`); lineup.arrive(id, chip); q.restore(id); },
    select(id) { q.select(id); },
    go() { const n = byId.get(q.current); if (n) onGo?.(n.floor); },
  };
  q.onChange = draw;
  card.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const k = b.dataset.act;
    if (k === 'decide') act.decide(+b.dataset.o);
    else if (k === 'restore' || k === 'select') act[k](b.dataset.id);
    else act[k]?.();
  });
  // 键盘：1、2、3 选项，D 待定，S 搁置（在输入框里打字时不算）
  addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea') || e.metaKey || e.ctrlKey || e.altKey || !q.current) return;
    const n = byId.get(q.current), k = e.key.toLowerCase();
    if (/^[1-9]$/.test(k) && +k <= n.options.length) act.decide(+k - 1);
    else if (k === 'd') act.defer();
    else if (k === 's') act.shelve();
  });
  // 等了多久：每半分钟刷新一次
  setInterval(draw, 30000);
  draw();
  // 卡片大小一变（窗口变、字体晚到、排版挪了），小人重新按网页上的位置站
  let pending = 0;
  new ResizeObserver(() => { cancelAnimationFrame(pending); pending = requestAnimationFrame(draw); }).observe(card.querySelector('.hero-body'));

  return {
    queue: q, lineup,
    arrive(n) { byId.set(n.id, { since: Date.now(), ...n }); lineup.arrive(n.id); q.arrive(n.id); },
  };
}
