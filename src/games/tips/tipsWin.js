// 📖 팁 창 (docs/dev/tips.md) — 초급·중급·고급 탭, 한 장에 그림 + 제목 + 한 줄 세 개. '조용한 모양'(design.md 0장)
import './tipsWin.css';

const S = (d) => `<svg viewBox="0 0 132 92" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`, bob = (x, y) => `<path d="M${x - 9} ${y}a9 9 0 0 1 18 0z" class="r"/><path d="M${x - 9} ${y}a9 9 0 0 0 18 0M${x} ${y - 9}v-8"/>`, sea = (y) => `<path class="w" d="M8 ${y}q9-7 18 0t18 0 18 0 18 0 18 0 18 0 8-3"/>`;
const fish = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path class="f" d="M-22 0Q-4-17 16 0 -4 17-22 0zM15 0l12-9v18z"/><path d="M-13-2h.1"/></g>`, star = (x, y, r) => `<path class="g" d="${Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5 - Math.PI / 2, q = i % 2 ? r * 0.45 : r; return `${i ? 'L' : 'M'}${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`; }).join('')}z"/>`;
export const TIPS = {
  fishing: { name: '낚시', levels: [
    ['초급', [
      [S(`<path d="M14 78 52 20"/><path d="M52 20Q100 8 106 58" stroke-dasharray="1 7"/>${bob(106, 66)}<rect x="14" y="8" width="34" height="9" rx="2"/><path class="g" d="M16 12.500h22" stroke-width="5"/>`), '꾹 누르고 있다가 떼요', '오래 누를수록 멀리 날아가요. 뗀 순간 누르던 쪽으로 던져요.'],
      [S(`${bob(34, 46)}${sea(56)}<path d="m66 40 10 6-10 6" class="d"/>${bob(100, 66)}<path class="g" d="M100 14v18M100 40v.1" stroke-width="6"/>`), '톡톡은 가짜, 쑥은 진짜', "찌가 톡톡 움직일 땐 참아요. 쑥 들어가고 '!'가 뜨면 바로 눌러요."],
      [S('<circle cx="66" cy="46" r="15" class="f"/><circle cx="66" cy="46" r="22" class="gl"/><circle cx="66" cy="46" r="36" stroke-dasharray="4 7" class="d"/><path d="m30 20 8 6M102 20l-8 6M30 72l8-6M102 72l-8-6"/>'), '두 원이 겹칠 때 눌러요', '줄어드는 원이 가운데 원과 겹치는 순간이에요. 끝까지 맞추면 잡혀요.'],
    ]],
    ['중급', [
      [S(`${sea(34)}<circle cx="60" cy="66" r="6" class="f"/><circle cx="76" cy="52" r="8" class="f"/><circle cx="70" cy="78" r="4" class="f"/><circle cx="88" cy="70" r="5" class="f"/>${bob(76, 24)}`), '기포가 보이면 거기로', '좋은 물고기가 잘 물어요. 30초쯤 지나면 사라지니 서둘러요.'],
      [S(`${star(30, 50, 17)}${star(66, 38, 21)}${star(102, 50, 17)}`), '정확할수록 별이 붙어요', '딱 맞게 누를수록 별이 늘어요. 별 셋이면 1.3배로 팔려요.'],
      [S(`<path d="M22 40h88l-8-20H30zM28 40v36h76V40M56 76V54h20v22"/><path class="r" d="M22 40a11 9 0 0 0 22 0 11 9 0 0 0 22 0 11 9 0 0 0 22 0 11 9 0 0 0 22 0z"/>`), '횟집까지 가서 팔아요', '가방에서 바로 팔면 싼 도매가예요. 횟집은 오늘 시세에 별 값까지 줘요.'],
    ]],
    ['고급', [
      [S('<path d="M18 12v66h100" class="d"/><path d="m24 62 20-10 16 12 20-30 14 8 18-24"/><circle cx="112" cy="18" r="6" class="g"/>'), '비쌀 때까지 기다려요', '물고기 값은 쉬는 시간마다 바뀌어요. 가방에 30마리까지 모아 두세요.'],
      [S(`<path d="M20 26h92v16H96v34H80V42H52v34H36V42H20z" class="d"/>${fish(30, 62, 0.6)}${fish(68, 62, 0.6)}${fish(112, 62, 0.6)}`), '자리마다 물고기가 달라요', '서쪽 팔은 발라드, 가운데는 재즈, 동쪽 팔은 록 물고기가 잘 나와요.'],
      [S('<path class="r2" d="m12 34 16-20 16 34 18-40 18 36 18-32 20 26"/><path class="w" d="M12 72q14-8 28 0t28 0 28 0 22 0"/>'), '록은 출렁, 발라드는 잔잔', '록 물고기는 값이 크게 오르내려요. 기다렸다 팔 거라면 록이 좋아요.'],
    ]],
  ] },
};
export function openTips(host, id, { level = 0, onClose } = {}) {
  const T = TIPS[id], root = document.createElement('div'); let cur = level; root.className = 'tp'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', `${T.name} 길잡이`); host.append(root);
  root.innerHTML = `<div class="tp-win"><h2>${T.name} 길잡이</h2><button type="button" class="tp-x" aria-label="닫기">×</button><div class="tp-tabs">${T.levels.map(([n], i) => `<button type="button" data-i="${i}">${n}</button>`).join('')}</div><ol class="tp-list"></ol><button type="button" class="tp-go"></button></div>`;
  const close = () => { removeEventListener('keydown', key); root.remove(); onClose?.(); }, last = () => cur === T.levels.length - 1;
  const draw = () => { root.querySelectorAll('.tp-tabs button').forEach((b, i) => { b.classList.toggle('on', i === cur); b.setAttribute('aria-pressed', i === cur); }); root.querySelector('.tp-list').innerHTML = T.levels[cur][1].map(([p, t, d]) => `<li>${p}<div><b>${t}</b><p>${d}</p></div></li>`).join(''); root.querySelector('.tp-go').textContent = last() ? '다 봤어요' : `${T.levels[cur + 1][0]} 보기`; };
  const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } }; addEventListener('keydown', key);
  root.addEventListener('click', (e) => { const b = e.target.closest('button'); if (e.target === root || b?.classList.contains('tp-x')) close(); else if (b?.dataset.i) { cur = +b.dataset.i; draw(); } else if (b) { if (last()) close(); else { cur++; draw(); } } });
  draw(); return { close };
}
