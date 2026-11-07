// 发言区：台上的人在说什么。三样东西轮着出现在这一格里（都在原地打开，用户给拍板挑的「原地放大」）：
//   发言   谁在说（哪层、哪组、总计划第几项）＋字幕一个字一个字打出来；有事要你定，字幕下面接拍板卡片（选项、查看详情）
//   会议记录  这组的总计划、前因后果、最近做完、去那一层（detail.js）
//   查看页  要你定的那件事讲全的一页；在里面点选项也算定了
// 对外：createTalk(area, { onChoose(i), onCtl(action) }) → { show(g, { text, next, left, keep }), record(g), close(), chosen(i), paused(b), view }
import { esc, colorOf } from './shell.js';
import { detailHTML } from './detail.js';
import { pageFor, optionOf } from './查看页.js';
import { current, indexOfCurrent, lead, stateOf, ago } from './model.js';

const ST = { need: '等你', stuck: '停了', moving: '在动', done: '做完了' };

// 要你定的事，按拍板卡片和查看页要的样子整理一下
export function askOf(g) {
  const c = current(g), L = lead(g);
  return { ...g.need, who: L.name, tool: L.tool, project: `${g.floor} ${g.name}`, plan: c ? `第 ${indexOfCurrent(g) + 1} 项 · ${c.t}` : '' };
}

export function createTalk(area, { onChoose, onCtl }) {
  let g = null, view = 'talk', typing = null, frame = null, loaded = null, isPaused = false;

  const whoHTML = (next, left) => {
    const st = stateOf(g), c = current(g);
    return `<div class="who" style="--g:${colorOf(g)}"><span class="fl">${g.floor}</span><b>${esc(g.name)}</b>
        <span class="role">组长 ${esc(lead(g).name)}</span><span class="st ${st}">${ST[st]}</span></div>
      <div class="from">${c ? `总计划第 ${indexOfCurrent(g) + 1} 项 · ${esc(c.t)}` : '总计划都做完了'}${next ? `<span class="nx">下一个：${esc(next.name)}</span>` : ''}${left ? `<span class="left">还有 ${left} 件要你定</span>` : ''}</div>`;
  };
  const askHTML = (a) => `
    <div class="ask">
      <h2 class="p-q">${esc(a.q)}</h2>
      <p class="p-why"><b>为什么问</b>${esc(a.why)}</p>
      <div class="p-opts">${a.options.map((o, i) => `
        <button class="p-opt" data-i="${i}" data-rec="${i === a.pick}"><kbd>${i + 1}</kbd><span><b>${esc(o.label)}</b><small>${esc(o.note)}</small></span>${i === a.pick ? '<em>推荐</em>' : ''}</button>`).join('')}
      </div>
      <div class="p-foot"><button class="p-detail" data-detail>查看详情</button><span class="p-hint">按 1~${a.options.length} 直接选 · ${ago(a.since).replace('前', '')}在等</span></div>
    </div>`;
  const ctlHTML = () => `
    <div class="ctl">
      <button data-a="prev" aria-label="上一个发言">‹ <span>上一个</span></button>
      <button data-a="pause" aria-pressed="${isPaused}">${isPaused ? '接着开' : '暂停'}</button>
      <button data-a="next" aria-label="下一个发言"><span>下一个</span> ›</button>
      <button data-a="record" class="more">会议记录</button>
    </div>`;

  let last = {};
  function show(group, { text = '', next = null, left = 0, keep = false } = {}) {
    const same = g === group;
    g = group; last = { text, next, left };
    if (!keep || view === 'talk' || !same) view = 'talk';
    if (view !== 'talk') return; // 开着会议记录或查看页时，只记下新的发言，不打断你看
    draw(!same || !keep);
  }
  function draw(retype = true) {
    clearInterval(typing);
    frame = null;
    const { text, next, left } = last;
    area.innerHTML = `<section class="talk glass">${whoHTML(next, left)}
      <p class="say" aria-live="polite"><span></span></p>${stateOf(g) === 'need' ? askHTML(askOf(g)) : ''}${ctlHTML()}</section>`;
    const say = area.querySelector('.say span'), box = area.querySelector('.say');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!retype || reduce) { say.textContent = text; say.classList.add('end'); }
    else {
      let n = 0;
      typing = setInterval(() => { n += 3; say.textContent = text.slice(0, n); box.scrollTop = box.scrollHeight; if (n >= text.length) { clearInterval(typing); say.classList.add('end'); } }, 55);
    }
    if (retype) area.firstElementChild.animate([{ opacity: 0, transform: 'translateY(8px) scale(0.985)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)' });
  }
  function record() {
    view = 'record';
    clearInterval(typing); frame = null;
    area.innerHTML = `<section class="rec glass" style="--g:${colorOf(g)}"><p class="minutes">会议记录</p>${detailHTML(g)}</section>`;
    area.querySelector('.d-close').textContent = '← 回到发言';
    area.querySelector('.d-close').focus();
  }
  function openPage() {
    view = 'page';
    clearInterval(typing);
    const a = askOf(g);
    area.innerHTML = `<section class="view glass"><header class="v-head"><div>${whoHTML(null, 0)}</div><button class="v-close" data-close>← 回到发言</button></header><iframe title="查看页：${esc(a.q)}"></iframe></section>`;
    const f = frame = area.querySelector('iframe'), p = pageFor(a);
    loaded = null;
    f.addEventListener('load', () => { if (frame === f) loaded = f; });
    if (p.src) f.src = p.src; else f.srcdoc = p.srcdoc;
  }
  function close() {
    if (view === 'talk') return false;
    view = 'talk'; draw(false); return true;
  }

  area.addEventListener('click', (e) => {
    const o = e.target.closest('.p-opt');
    if (o) return onChoose(Number(o.dataset.i));
    if (e.target.closest('[data-detail]')) return openPage();
    if (e.target.closest('[data-close], .d-close')) { close(); return onCtl('closed'); }
    const a = e.target.closest('.ctl button')?.dataset.a;
    if (a === 'record') { record(); return onCtl('record'); }
    if (a) onCtl(a);
  });
  addEventListener('message', (e) => {
    if (!g || !frame || e.source !== frame.contentWindow || loaded !== frame) return;
    if (e.data?.hioffice !== 'reply' || typeof e.data.text !== 'string' || !g.need) return;
    const i = optionOf(g.need, e.data.text);
    if (i >= 0) onChoose(i);
  });

  return {
    show, record, close,
    chosen(i) { area.querySelector(`.p-opt[data-i="${i}"]`)?.classList.add('chosen'); },
    paused(b) { isPaused = b; const p = area.querySelector('[data-a="pause"]'); if (p) { p.setAttribute('aria-pressed', String(b)); p.textContent = b ? '接着开' : '暂停'; } },
    get view() { return view; },
  };
}
