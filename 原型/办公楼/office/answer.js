// 「查看」：点开一件在等你的事，面板里直接答。题目是问答台自己的（经 看板/转接.py 嵌进来），提交照旧由问答台存、叫醒 AI。
// 面板的样子、位置、开合照原来的 ask.js（用户定过）。对外约定见 .scratch/看板第一版/真数据接口.md：
//   const answer = setupAnswer({ bounds, onSent, onClose, onShow });   onShow(开)：面板露出来了、收掉了各说一声
//   answer.open(号, { 项目, 楼, 窗口 }) / answer.close() / answer.place() / answer.current
// 开过的每件各留一张网页（切走、收起都不扔），填到一半的东西就不会丢；交掉、没了的才扔。
import { answerPort } from './feed.js';

const 等多久 = 8000;   // 这么久没把题目摆出来，就说连不上
const 草稿键 = (号) => `答题草稿·${号}`;   // 填到一半的替答题那一页留一份（为什么见 看板/答题/嵌入.js）

export function setupAnswer({ bounds, onSent, onClose, onShow }) {
  const el = document.createElement('section');
  el.className = 'answer';
  el.hidden = true;
  el.setAttribute('aria-label', '回答');
  el.innerHTML = `
    <header class="answer-h">
      <i class="dot" data-status="waiting"></i><b></b><small></small>
      <button class="x answer-x" type="button" aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </header>
    <div class="answer-lost" role="status" hidden>连不上问答台，正在重连；你填的还在</div>
    <div class="answer-body">
      <div class="answer-wait" hidden><i></i><i></i><i></i></div>
      <div class="answer-off" hidden><b>连不上问答台</b><span></span><button class="go" type="button">再试一次</button></div>
    </div>`;
  document.body.append(el);
  const $ = (q) => el.querySelector(q);
  const head = $('.answer-h'), lost = $('.answer-lost'), body = $('.answer-body'), wait = $('.answer-wait'), off = $('.answer-off');

  const 页们 = new Map();   // 事号 → { f, info, 好, 高, 大, 通, 坏, 完, 交了, 表, 收 }
  let cur = null, 走 = null;   // 走：最后一件交完、正在露脸要收的 { 号, 表 }
  let 露着 = false;
  const 报 = () => queueMicrotask(() => { if (露着 === !el.hidden) return; 露着 = !el.hidden; onShow?.(露着); });   // 收了又马上开的，不算收过
  const 源 = `${location.protocol}//${location.hostname}:${answerPort}`;
  const 发 = (页, 事) => { 页.f.contentWindow?.postMessage({ hioffice: '答题', 事 }, 源); };

  function 造(号, info) {
    const f = document.createElement('iframe');
    f.title = '这件事的题目';
    f.name = localStorage.getItem(草稿键(号)) ?? '';
    f.src = `${源}/?one=${encodeURIComponent(号)}`;
    body.append(f);
    const 页 = { f, info, 好: false, 高: 0, 大: false, 通: true, 坏: false, 完: false };
    页.表 = setTimeout(() => { if (!页.好) { 页.坏 = true; 样子(); } }, 等多久);
    页们.set(号, 页);
    return 页;
  }

  function 扔(号) {
    const 页 = 页们.get(号);
    if (!页) return;
    clearTimeout(页.表);
    clearTimeout(页.收);
    页.f.remove();
    页们.delete(号);
  }

  // 收起这一件：答掉、没了的整张扔掉；还没答的藏起来留着，让它断开实时推送
  function 放下(号) {
    const 页 = 页们.get(号);
    if (!页) return;
    if (页.完 || 页.坏) return 扔(号);
    页.f.classList.remove('on', 'arrive');
    发(页, '藏');
  }

  // 收起来没答的那几张一直占着内存（它们断了实时推送，自己不知道别处答掉、撤回了）：
  // 每次点开、收起时对一下看板快照，不再等你、又没开在眼前的拿掉。填到一半的字另外存着，扔掉网页不跟着丢
  async function 清() {
    if (![...页们.keys()].some((号) => 号 !== cur)) return;
    const 快 = await fetch('/api/board').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (!快?.连上) return;   // 问不到就不动：连不上时快照里一件在等的都没有
    const 在等 = new Set(快.组.flatMap((组) => 组.在等你.map((x) => x.号)));
    for (const 号 of [...页们.keys()]) if (号 !== cur && 号 !== 走?.号 && !在等.has(号)) 扔(号);
  }

  function 样子() {
    const 页 = 页们.get(cur);
    const 坏 = !answerPort || !!页?.坏;
    off.hidden = !坏;
    off.querySelector('span').textContent = answerPort ? '你填过的东西还留着。问答台开着时再点一次就好' : '答题那一页没开起来，先到问答台网页上答';
    off.querySelector('button').hidden = !answerPort;
    wait.hidden = 坏 || !!页?.好;
    lost.hidden = !(页 && 页.好 && !页.通);
    页?.f.classList.toggle('ready', 页.好 && !坏);
    页?.f.classList.toggle('on', !坏);
  }

  function 抬头(info) {
    head.querySelector('b').textContent = info.项目 ?? info.窗口 ?? '';
    head.querySelector('small').textContent = [info.楼 != null && `${info.楼}F`, info.窗口].filter(Boolean).join(' · ');
  }

  function open(号, info = {}) {
    if (号 === cur && !页们.get(号)?.坏) { 抬头(info); return; }   // 连不上的那件再点一次 = 重试
    if (走) 收起();
    const 原 = cur, 换 = 原 !== null, 刚交 = !!页们.get(原)?.交了;
    cur = 号;
    if (换) 放下(原);
    抬头(info);
    head.querySelector('.answer-sent')?.remove();
    if (刚交) 报交了();
    let 页 = 页们.get(号);
    if (页?.坏) { 扔(号); 页 = null; }
    const 新 = !页 && !!answerPort;
    if (新) 页 = 造(号, info);
    if (el.hidden) {
      el.hidden = false;
      el.classList.remove('sized', 'big', 'in');
      void el.offsetWidth;
      el.classList.add('in');
      document.body.classList.add('ask-open');   // 和原来的「查看」一样：开着时手机上藏两栏、收起总计划
      报();
    }
    el.classList.toggle('big', !!页?.大);
    if (页) {
      页.info = info;
      页.f.classList.add('on');
      if (换) { 页.f.classList.remove('arrive'); void 页.f.offsetWidth; 页.f.classList.add('arrive'); }
      if (!新) 发(页, '显');
      页.f.focus({ preventScroll: true });
    }
    样子();
    place();
    清();
  }

  // 真的收掉：把正露着脸的那件放下，面板藏起来
  function 收起(号 = 走?.号) {
    clearTimeout(走?.表);
    走 = null;
    // 焦点还在题目里时，那张网页一扔，浏览器就当整页不在眼前（3D 会一直画得稀）：把焦点还给页面。用户已经切到别的窗口就不抢
    const 还 = document.hasFocus() && el.contains(document.activeElement);
    放下(号);
    el.hidden = true;
    报();
    if (还) window.focus();
    el.classList.remove('big', 'sized', 'leaving');
    head.querySelector('.answer-sent')?.remove();
  }

  function close() {
    if (cur === null) return;
    const 原 = cur, 露脸 = !!页们.get(原)?.交了 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    cur = null;
    document.body.classList.remove('ask-open');
    if (露脸) {
      el.classList.remove('in', 'big');
      el.classList.add('leaving');
      走 = { 号: 原, 表: setTimeout(收起, 1100) };
    } else 收起(原);
    清();
  }

  // 用户自己关的（或者这件在别处答掉了）要告诉页面
  function 关掉() {
    const 号 = cur;
    if (号 === null) return;
    close();
    onClose?.(号);
  }

  function place() {
    if (el.hidden || cur === null) return;
    if (el.classList.contains('big') || matchMedia('(max-width: 760px)').matches) {
      el.style.left = el.style.right = el.style.top = el.style.height = '';
      return;
    }
    const B = bounds();
    const gap = parseFloat(getComputedStyle(el).getPropertyValue('--gap')) || 16;
    const 能 = Math.min(innerHeight - gap, B.bottom ?? innerHeight) - B.top;
    el.style.left = `${B.left + 16}px`;
    el.style.right = `${innerWidth - B.right + 16}px`;
    el.style.top = `${B.top}px`;
    // 内容多高面板就多高；还不知道时先给一个中等的
    const 内 = 页们.get(cur)?.高;
    const 要 = 内 ? Math.max(内 + head.offsetHeight + (lost.hidden ? 0 : lost.offsetHeight) + 2, 300) : 460;
    el.style.height = `${Math.round(Math.min(能, 要))}px`;
  }

  // 第一次摆好以后，高度和位置的变化才走过渡（不然一打开就从别处滑过来）
  const 定下 = () => requestAnimationFrame(() => el.classList.add('sized'));

  // 铺满和缩回一下到位：跟着过渡一帧帧变大，里面的原型要不停重排，圆角处还会留下没重画的方角
  function 放大(开) {
    if (el.classList.contains('big') === 开) return place();
    el.classList.remove('sized');
    el.classList.toggle('big', 开);
    place();
    void el.offsetWidth;
    定下();
  }

  function 报交了() {
    const 牌 = document.createElement('span');
    牌.className = 'answer-sent';
    牌.setAttribute('role', 'status');
    牌.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>交出去了';
    牌.addEventListener('animationend', () => 牌.remove());
    head.insertBefore(牌, head.querySelector('.answer-x'));
  }

  addEventListener('message', (e) => {
    if (!answerPort || e.origin !== 源 || e.data?.hioffice !== '答题') return;
    const 找 = [...页们].find(([, x]) => x.f.contentWindow === e.source);
    if (!找) return;
    const [号, 页] = 找, { 事 } = e.data, 眼前 = 号 === cur;
    if (事 === '好了') {
      页.好 = true;
      页.坏 = false;
      clearTimeout(页.表);
      if (眼前) { 样子(); place(); 定下(); 页.f.focus({ preventScroll: true }); }
    } else if (事 === '高') {
      页.高 = e.data.高;
      if (眼前) place();
    } else if (事 === '连') {
      页.通 = !!e.data.通;
      if (眼前) { 样子(); place(); }
    } else if (事 === '连不上') {
      页.坏 = true;
      clearTimeout(页.表);
      if (眼前) 样子();
    } else if (事 === '放大') {
      页.大 = !!e.data.开;
      if (眼前) 放大(页.大);
    } else if (事 === '草稿') {
      if (!页.完) localStorage.setItem(草稿键(号), e.data.值);   // 交掉、没了以后那一页还会清一次自己的，那次不记
    } else if (事 === '交了') {
      页.完 = 页.交了 = true;
      localStorage.removeItem(草稿键(号));
      onSent?.(号);
    } else if (事 === '没了') {
      页.完 = true;
      localStorage.removeItem(草稿键(号));
      if (眼前) 页.收 = setTimeout(() => { if (cur === 号) 关掉(); }, 1600);   // 让人看清那句话再收
      else 扔(号);
    } else if (事 === '关' && 眼前) 关掉();
  });

  head.querySelector('.answer-x').addEventListener('click', 关掉);
  off.querySelector('button').addEventListener('click', () => {
    const 号 = cur, info = 页们.get(号)?.info ?? {};
    扔(号);
    cur = null;
    open(号, info);
  });
  // 焦点在外层时的 Esc；焦点在题目里时由嵌进来的那一页传话
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || cur === null || e.isComposing) return;
    e.stopPropagation();
    if (e.target.matches?.('input, textarea, select, [contenteditable]')) return e.target.blur();
    e.preventDefault();
    关掉();
  }, true);
  addEventListener('resize', place);

  return { open, close, place, get current() { return cur; } };
}
