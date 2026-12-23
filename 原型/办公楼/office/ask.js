// 「查看」：在 3D 画面那块打开一页，说清这个 AI 在问你什么，你点选项或写几句，就发回给它。
//   页面（做页面的 AI 按规则做的 HTML）放在隔离框里，只能告诉看板「用户选了这句」；
//   发给谁、发什么由看板自己显示：底部输入框写明「发给 Codex 1」，发出前有几秒可以撤回。
//   页面还没做好时，先显示它在终端里的原话；随时可以切到「原话」核对。
import { ago, statusText } from './board.js';

const UNDO_SECS = 4;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// 原话里只认两样排版：**加粗** 和换行；其余照原样显示
const rawHtml = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

export function setupAsk({ board, bounds, onSend, onGo, onClose }) {
  const el = document.getElementById('ask');
  el.innerHTML = `
    <header class="ask-h">
      <i class="dot"></i>
      <span class="who"><b></b><small></small></span>
      <div class="seg-s" role="tablist">
        <button role="tab" data-mode="page">整理后</button><button role="tab" data-mode="raw">原话</button>
      </div>
      <button class="ghost-s" data-go>切过去</button>
      <button class="x" aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
    </header>
    <div class="ask-crumb" hidden></div>
    <div class="ask-body">
      <iframe sandbox="allow-scripts" title="它在问你什么"></iframe>
      <div class="ask-raw"><p class="ask-wait">页面还在整理，先看它的原话</p><div class="txt"></div></div>
    </div>
    <footer class="ask-reply">
      <textarea rows="1" placeholder="自己写几句（回车发送）"></textarea>
      <button class="go" data-send></button>
    </footer>
    <div class="ask-sending" hidden>
      <span class="txt"></span>
      <button class="ghost-s" data-undo>撤回</button><button class="go" data-now>马上发</button>
      <i class="bar"></i>
    </div>`;
  const $ = (q) => el.querySelector(q);
  const frame = $('iframe'), raw = $('.ask-raw'), box = $('textarea'), sending = $('.ask-sending'), reply = $('.ask-reply');
  let cur = null;     // { floor, name, mode }
  let pending = null; // { text, fromBox, timer, left }
  let loaded = null;  // 隔离框里当前加载完的是哪一页

  function header() {
    const m = board.member(cur.floor, cur.name);
    const f = board.floor(cur.floor);
    if (!m) return;
    $('.ask-h .dot').dataset.status = m.status;
    $('.who b').textContent = m.name;
    $('.who small').textContent = `${f.label} ${f.name} · ${m.tool} · ${m.ask?.permit ? '要你确认' : statusText(m)} ${ago(m.since)}`;
    // 这件事在总计划里的位置
    const plan = f.plan, i = m.ask?.item;
    const crumb = $('.ask-crumb');
    crumb.hidden = !(plan && i !== undefined && plan.items[i]);
    if (!crumb.hidden) {
      crumb.innerHTML = `<span class="pl-dots">${plan.items.map((it, k) => `<i data-s="${it.status}"${k === i ? ' data-here' : ''}></i>`).join('')}</span>
        <span>总计划 · <b>第 ${i + 1} 项</b> / 共 ${plan.items.length} 项 · ${esc(plan.items[i].title)}</span>`;
    }
    $('[data-send]').textContent = `发给 ${m.name}`;
  }

  function show(mode) {
    const ask = board.member(cur.floor, cur.name)?.ask ?? {};
    if (!ask.page) mode = 'raw';
    cur.mode = mode;
    el.querySelectorAll('[data-mode]').forEach((b) => {
      b.setAttribute('aria-selected', String(b.dataset.mode === mode));
      b.disabled = b.dataset.mode === 'page' && !ask.page;
    });
    frame.hidden = mode !== 'page';
    raw.hidden = mode !== 'raw';
    if (mode === 'page' && frame.dataset.src !== ask.page) { loaded = null; frame.dataset.src = ask.page; frame.src = ask.page; }
    $('.ask-wait').hidden = !!ask.page;
    $('.txt').innerHTML = rawHtml(ask.raw ?? board.member(cur.floor, cur.name)?.doing);
  }

  function open(floor, name) {
    if (pending) cancel();
    const same = cur && cur.floor === floor && cur.name === name;
    cur = { floor, name, mode: 'page' };
    if (!same) box.value = '';
    el.hidden = false;
    document.body.classList.add('ask-open');
    header();
    show('page');
    place();
    el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
  }
  function close() {
    if (!cur) return;
    if (pending) cancel();
    const was = cur;
    cur = null;
    el.hidden = true;
    document.body.classList.remove('ask-open');
    onClose?.(was);
  }

  // —— 发送：先倒数几秒，可以撤回 ——
  function queue(text, fromBox = false) {
    text = text.trim();
    if (!text || !cur) return;
    if (pending) cancel();
    pending = { text, fromBox, left: UNDO_SECS };
    if (fromBox) box.value = '';
    sending.hidden = false;
    reply.hidden = true;
    sending.style.setProperty('--secs', `${UNDO_SECS}s`);
    sending.classList.remove('run'); void sending.offsetWidth; sending.classList.add('run');
    tick();
    pending.timer = setInterval(tick, 1000);
  }
  function tick() {
    if (!pending) return;
    if (pending.left <= 0) { send(); return; }
    sending.querySelector('.txt').innerHTML = `<b>${pending.left} 秒后</b>发给 ${esc(cur.name)}：「${esc(pending.text)}」`;
    pending.left -= 1;
  }
  function cancel() {
    clearInterval(pending.timer);
    if (pending.fromBox) box.value = pending.text;
    pending = null;
    sending.hidden = true;
    reply.hidden = false;
  }
  function send() {
    if (!pending) return; // 倒数刚好走完时又点了「马上发」
    const { text } = pending;
    clearInterval(pending.timer);
    pending = null;
    sending.hidden = true;
    reply.hidden = false;
    const to = cur;
    close();
    onSend(to.floor, to.name, text);
  }

  el.addEventListener('click', (e) => {
    if (e.target.closest('.x')) close();
    else if (e.target.closest('[data-go]')) onGo(cur.floor, cur.name);
    else if (e.target.closest('[data-mode]')) show(e.target.closest('[data-mode]').dataset.mode);
    else if (e.target.closest('[data-send]')) queue(box.value, true);
    else if (e.target.closest('[data-undo]')) { if (pending) cancel(); }
    else if (e.target.closest('[data-now]')) send();
  });
  box.addEventListener('keydown', (e) => {
    // 中文输入法选字时的回车不算发送
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); queue(box.value, true); }
  });
  box.addEventListener('input', () => { box.style.height = 'auto'; box.style.height = `${Math.min(box.scrollHeight, 140)}px`; });
  // 页面里点了选项：只认这一个隔离框、而且是当前这一页加载完之后发来的消息
  // （换人时旧页面还没换掉的那一下，点到的选项不能算到新的人头上）
  frame.addEventListener('load', () => { loaded = frame.dataset.src; });
  addEventListener('message', (e) => {
    if (!cur || e.source !== frame.contentWindow || loaded !== frame.dataset.src || cur.mode !== 'page') return;
    if (e.data?.hioffice === 'reply' && typeof e.data.text === 'string') queue(e.data.text);
  });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !cur) return;
    e.preventDefault(); // 这一下归它：嵌在别的页面里时不再往外捎
    if (pending) cancel(); else close();
  });

  // 摆在 3D 画面那一块（两栏中间），不挡左右两栏
  function place() {
    if (!cur || matchMedia('(max-width: 760px)').matches) { el.style.left = el.style.right = el.style.top = ''; return; }
    const B = bounds();
    el.style.left = `${B.left + 16}px`;
    el.style.right = `${innerWidth - B.right + 16}px`;
    el.style.top = `${B.top}px`;
  }
  addEventListener('resize', place);
  board.subscribe(() => {
    if (!cur) return;
    header();
    const ask = board.member(cur.floor, cur.name)?.ask;
    if (ask?.page && frame.dataset.src !== ask.page && cur.mode === 'raw' && $('[data-mode="page"]').disabled) show('page');
  });

  return { open, close, place, get current() { return cur; } };
}
