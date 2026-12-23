// 「由谁当」：一颗写着现在是哪个工具、哪个模型的小按钮，点开能换。能选哪些是总控推过来的，还不能选的灰着，写明为什么。
// 由谁当(host, 总) → { 收() }：把单子收起来
import { esc } from '../../共用/写法.js';

const 勾 = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" '
  + 'aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

export function 由谁当(host, 总) {
  host.classList.add('role');
  host.innerHTML = '<button type="button" class="now" aria-haspopup="true" aria-expanded="false"></button><div class="role-menu" hidden></div>';
  const 钮 = host.querySelector('.now'), 单 = host.querySelector('.role-menu');
  let 画的 = '', 回话 = '';
  function 画() {
    const { 由谁, 能选 = [] } = 总.看();
    host.hidden = !由谁; if (!由谁) return;
    const 一个 = (工具, 说, m) => {
      const 是 = 由谁.工具 === 工具 && 由谁.模型 === m;
      return `<button type="button" data-t="${esc(工具)}" data-m="${esc(m)}" aria-pressed="${是}"${说 ? ' disabled' : ''}>${esc(m)}${是 ? 勾 : ''}</button>`;
    };
    const 话 = 回话 ? `${回话}。` : `下次开它时换${由谁.下次 ? `成 ${由谁.模型}` : ''}，说过的话都在。`;
    const 文 = `<h3>由谁当总控</h3>${能选.map(({ 工具, 模型们, 说 }) => `<h4>${esc(工具)}${说 ? `，${esc(说)}` : ''}</h4>
      <div class="set">${模型们.map((m) => 一个(工具, 说, m)).join('')}</div>`).join('')}<p role="status">${esc(话)}</p>`;
    钮.textContent = `${由谁.下次 ? '下次 ' : ''}${由谁.工具} ${由谁.模型}`;
    if (文 === 画的) return;
    const 手上 = 单.contains(document.activeElement) && document.activeElement.dataset.m; // 单子里的字换了，光标还在原来那一颗上
    单.innerHTML = 画的 = 文;
    if (手上) 单.querySelector(`[data-m="${CSS.escape(手上)}"]`)?.focus();
  }
  const 朝哪 = () => { // 往下放不下，就往上弹
    单.removeAttribute('data-up');
    单.toggleAttribute('data-up', 钮.getBoundingClientRect().bottom + 8 + 单.offsetHeight > innerHeight - 8);
  };
  const 开关 = (开) => {
    单.hidden = !开; 钮.setAttribute('aria-expanded', 开);
    if (开) 朝哪(); else { 回话 = ''; 画(); }
  };
  const 再看 = () => { if (!单.hidden) requestAnimationFrame(朝哪); }; // 开着的时候，对话变长了、窗口变了
  总.变(() => { 画(); 再看(); });
  addEventListener('resize', 再看);
  钮.onclick = () => 开关(单.hidden);
  单.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-m]'); if (!b) return;
    const { 错, 话 } = await 总.换({ 工具: b.dataset.t, 模型: b.dataset.m });
    回话 = 错 ?? 话 ?? ''; 画();
    单.querySelector('[aria-pressed="true"]')?.focus();
  });
  addEventListener('pointerdown', (e) => { if (!单.hidden && !e.composedPath().includes(host)) 开关(false); });
  host.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !单.hidden) { e.stopPropagation(); 开关(false); 钮.focus(); } });
  return { 收: () => { if (!单.hidden) 开关(false); } };
}
