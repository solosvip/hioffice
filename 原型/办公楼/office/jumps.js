// 切过去：记着谁正在切、谁没切成（那句话）。气泡、「在等你」、提醒条都照着这一份画，正在切的时候再点不算。
//   setupJumps({ changed, open, say })  changed()：状态变了，该重画；open(名)：这个人的气泡开着没有；say(话)：气泡没开着时换个地方说
//   → { going(名), failed(名), forget(名), to(名) }
import { goTo } from './go.js';

export function setupJumps({ changed, open, say }) {
  const going = new Set(), failed = new Map();
  return {
    going: (name) => going.has(name),
    failed: (name) => failed.get(name) ?? '',
    forget(name) { if (failed.delete(name)) changed(); },
    async to(name) {
      if (going.has(name)) return;
      going.add(name);
      failed.delete(name);
      changed();
      const why = await goTo(name); // 零点几秒到一两秒：系统要把 Rex 叫到前面再翻过去
      going.delete(name);
      // 没切成的那句话写在气泡里，一直留到关掉气泡或再切一次；气泡已经关了、换了人，就在顶上说一声
      if (why && open(name)) failed.set(name, why);
      else if (why) say(`${name}：${why}`);
      changed();
    },
  };
}

// 「切过去」那个按钮：三处长一个样。正在切时字换成「正在切」（一样宽，旁边的东西不挪），按钮还拿得住键盘焦点
export function goButton(cls, going, attrs = '') {
  return `<button class="${cls}" data-go${attrs}${going ? ' aria-busy="true" aria-disabled="true"' : ''}>${going ? '正在切' : '切过去'}</button>`;
}
