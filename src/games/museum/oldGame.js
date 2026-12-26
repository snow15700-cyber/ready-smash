// 🕹️ 옛 버전 켜기 — 지금 게임과 완전히 떼어 놓은 덮개 (docs/dev/museum.md 4장)
// sandbox에 allow-same-origin을 넣지 않는 것이 핵심: 옛 게임은 이 사이트의 저장 칸(코인·기록·로그인)을 읽지도 쓰지도 못함.
export const OLD = {
  until09: { name: '첫날의 09시', date: '2026년 11월 3일', src: '/museum/until09-v1/index.html' },
  smash: { name: '첫날의 탁구', date: '2026년 11월 16일', src: '/museum/smash-v1/index.html' },
  plaza: { name: '옛 광장', date: '2026년 11월 25일', src: '/museum/plaza-v1/index.html' },
};
export function openOld(id, onClose = () => {}) {
  const o = OLD[id], w = document.createElement('div'); w.className = 'og';
  w.innerHTML = `<header><b>${o.name}</b><span>${o.date}, 그날 모습 그대로. 여기 기록은 저장되지 않아요</span><button type="button">전시관으로</button></header>`;
  const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-scripts'); f.allow = 'autoplay'; f.title = o.name; f.src = o.src; w.append(f); document.body.append(w);
  f.onload = () => f.focus();
  const close = () => { w.remove(); removeEventListener('keydown', esc); onClose(); }, esc = (e) => { if (e.key === 'Escape') close(); };
  w.querySelector('button').onclick = close; addEventListener('keydown', esc); return close;
}
