// 「由谁当」：一颗写着现在是哪个工具、哪个模型的小按钮，点开能换。样例里的模型是编的几档，接真的以后照电脑上装了什么列
import { esc } from '../../共用/写法.js';

const 能选 = { 'Claude Code': ['Fable', 'Opus', 'Sonnet', 'Haiku'], Codex: ['GPT Terra', 'GPT Luna'] };
const 勾 = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" '
  + 'aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

export function 由谁当(host, 总) {
  host.classList.add('role');
  host.innerHTML = '<button type="button" class="now" aria-haspopup="true" aria-expanded="false"></button><div class="role-menu" hidden></div>';
  const 钮 = host.querySelector('.now'), 单 = host.querySelector('.role-menu');
  const 开关 = (开) => { 单.hidden = !开; 钮.setAttribute('aria-expanded', 开); };
  总.变(({ 由谁 }) => {
    钮.textContent = `${由谁.工具} ${由谁.模型}`;
    单.innerHTML = `<h3>由谁当总控</h3>${Object.entries(能选).map(([工具, 模型们]) => `<h4>${esc(工具)}</h4><div class="set">${模型们.map((m) => {
      const 是 = 由谁.工具 === 工具 && 由谁.模型 === m;
      return `<button type="button" data-t="${esc(工具)}" data-m="${esc(m)}" aria-pressed="${是}">${esc(m)}${是 ? 勾 : ''}</button>`;
    }).join('')}</div>`).join('')}<p>换了以后开一个新的，先把之前聊过的要点交给它。</p>`;
  });
  钮.onclick = () => 开关(单.hidden);
  单.addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) { 总.换({ 工具: b.dataset.t, 模型: b.dataset.m }); 开关(false); 钮.focus(); } });
  addEventListener('pointerdown', (e) => { if (!host.contains(e.target)) 开关(false); });
  host.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !单.hidden) { e.stopPropagation(); 开关(false); 钮.focus(); } });
}
