// 真数据的四种特殊画面：连不上问答台、和看板断开、一层没人、一个项目都没有（外加刚打开还没拿到快照）。
//   断了和连不上是顶上一条（下面还看得到断开前的人）；没人可看是画面正中一张卡片。右上角的「实时」也跟着改口。
// 对外：setupRealState() → { show(stateOf 的结果), place(画面中间那块的四边) }
const BANNER = {
  desk: { text: '连不上问答台', note: '看不到谁在等你，问答台回来后自动接上', pill: '连不上问答台' },
  lost: { text: '和看板断开了，正在重连', note: '现在看不到谁在等你', pill: '正在重连' },
};
const CARD = {
  loading: { title: '正在接上看板…', note: '' },
  none: { title: '现在没有项目在岗', note: '有 AI 登记在岗、或有事等你时，会自动出现在这里' },
  empty: { title: '这一层现在没有人在岗', note: '左边换一层看看，有人回来时会自己坐电梯上来' },
};
const ICON = {
  loading: '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 9 9"/></svg>',
  none: '<svg viewBox="0 0 24 24"><path d="M5 21V4.5h10V21M15 9.5h4V21M8 8.5h3M8 12.5h3M8 16.5h3M3 21h18"/></svg>',
  empty: '<svg viewBox="0 0 24 24"><path d="M7 21v-8h10v8M9 13V5.5h6V13M5 17h14"/></svg>',
};

export function setupRealState() {
  const $ = (id) => document.getElementById(id);
  const banner = $('stateBanner'), card = $('stateCard'), pill = document.querySelector('.live-pill');
  let was = '';

  function show({ banner: kind, card: what }) {
    const key = `${kind}|${what}`;
    if (key === was) return; // 没变就别动，免得毛玻璃闪
    was = key;
    banner.hidden = !kind;
    if (kind) banner.innerHTML = `<i class="dot"></i><b>${BANNER[kind].text}</b><span>${BANNER[kind].note}</span>`;
    card.hidden = !what;
    if (what) {
      card.dataset.kind = what;
      card.innerHTML = `${ICON[what]}<b>${CARD[what].title}</b>${CARD[what].note ? `<p>${CARD[what].note}</p>` : ''}`;
    }
    pill.classList.toggle('off', !!kind);
    pill.querySelector('.live-word').textContent = kind ? BANNER[kind].pill : '实时';
    document.body.classList.toggle('stale', kind === 'lost');
  }

  // 卡片和横条摆在两栏中间那块
  function place(B) {
    for (const el of [banner, card]) {
      el.style.left = matchMedia('(max-width: 760px)').matches ? '' : `${B.left + 16}px`;
      el.style.right = matchMedia('(max-width: 760px)').matches ? '' : `${innerWidth - B.right + 16}px`;
    }
    card.style.top = `${(B.top + B.bottom) / 2}px`;
  }

  return { show, place };
}
