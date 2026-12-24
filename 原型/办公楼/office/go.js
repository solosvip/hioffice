// 「切过去」：让 Rex 站到前面、翻到这个人那一格。只翻过去，不往里打字。快照里「能去」是真的才有得切。
// goTo(名) → 空的是到了；别的是一句话，说清为什么没到（系统在问许不许、那个窗口刚关了……），页面照着写给用户看
import { post } from './post.js';

export async function goTo(name) {
  try {
    const back = await post('/api/people/show', { 名: name });
    return back.错 ?? back.话 ?? '';
  } catch {
    return '和看板断开了，没切过去';
  }
}
