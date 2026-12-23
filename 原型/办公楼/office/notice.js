// 画面正上方的提醒条：有人刚开始等你或刚出错时弹出来，带「查看」「切过去」；9 秒后自己收起。
// 也用来显示一句提示（比如没切过去、而气泡已经关了）
import { goButton } from './jumps.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const STAY = 9000;
const HINT_STAY = 4200;

export function setupNotice({ onLook, onGo }) {
  const el = document.getElementById('notice');
  let timer = 0, cur = null;

  function close() { el.hidden = true; cur = null; clearTimeout(timer); }
  function open(html, stay) {
    el.innerHTML = html;
    el.hidden = false;
    el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
    clearTimeout(timer);
    timer = setTimeout(close, stay);
  }

  el.addEventListener('click', (e) => {
    if (e.target.closest('.x')) { close(); return; }
    if (!cur) return;
    const { floor, name } = cur;
    if (e.target.closest('[data-look]')) { close(); onLook(floor, name); }
    else if (e.target.closest('[data-go]')) { close(); onGo(floor, name); }
  });
  // 鼠标停在上面时不收起
  el.addEventListener('pointerenter', () => clearTimeout(timer));
  el.addEventListener('pointerleave', () => { if (!el.hidden) timer = setTimeout(close, STAY / 2); });

  return {
    // 有人在等你：m 是看板里的成员，floorLabel 是楼层号
    need(floor, m, floorLabel) {
      cur = { floor, name: m.name };
      el.dataset.kind = 'need';
      el.dataset.status = m.status;
      const jump = !!m.ask?.去; // 终端里等点头：没有可「查看」的
      const what = m.ask?.permit ? '要你确认' : m.status === 'error' ? '出错了' : jump ? '等你点头' : '在等你';
      const said = jump ? m.ask.raw : m.doing;
      open(`<i class="dot" data-status="${m.status}"></i>
        <span class="txt"><b title="${esc(m.name)}">${esc(m.name)}</b> ${what}<small title="${esc(said)}">${
          esc(floorLabel)} · ${esc(said)}</small></span>
        ${!m.live || m.canGo ? goButton(jump ? 'go' : 'ghost-s', false) : ''}${jump ? '' : '<button class="go" data-look>查看</button>'}
        <button class="x" aria-label="关闭"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`, STAY);
    },
    hint(text) {
      cur = null;
      el.dataset.kind = 'hint';
      delete el.dataset.status;
      open(`<span class="txt">${esc(text)}</span>`, HINT_STAY);
    },
  };
}
