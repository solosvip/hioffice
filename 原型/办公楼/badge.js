// 头顶状态牌：只用图标，不写字；状态变了会轻轻弹一下
const ICON = {
  working: '<span class="b-dots"><i></i><i></i><i></i></span>',
  waiting: '<svg viewBox="0 0 24 24"><path d="M12 6.5v7.2"/><circle cx="12" cy="17.6" r="0.4"/></svg>',
  done: '<svg viewBox="0 0 24 24"><path d="M7 12.4l3.4 3.4L17.2 8.6"/></svg>',
  idle: '<span class="b-z"><i>z</i><i>z</i></span>',
  error: '<svg viewBox="0 0 24 24"><path d="M8.4 8.4l7.2 7.2M15.6 8.4l-7.2 7.2"/></svg>',
};

export const STATUS_NAME = { working: '在干活', waiting: '等你', done: '做完了', idle: '空闲', error: '出错' };

export function makeBadge(status) {
  const el = document.createElement('div');
  el.className = 'fig-badge';
  setBadge(el, status);
  return el;
}

export function setBadge(el, status) {
  if (el.dataset.status === status) return;
  el.dataset.status = status;
  el.innerHTML = `<span class="b-face">${ICON[status]}</span>`;
  el.setAttribute('aria-label', STATUS_NAME[status]);
}
