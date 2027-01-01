// 📦 쉿, 낚시 금지 — 사장님 이야기 창 (docs/dev/stealth-fishing.md 3장). 그림 자리는 임시(3D 사장님을 찍은 것) → 3단계에서 큰 그림으로 바꿈
import { makeCharacter } from '../../scene.js';
import { dressBoss } from '../bigfish/boss.js';
import { hidePaddle } from '../fishing/world.js';
import { snap } from '../../items.js';

// 편마다 [맡길 때, 끝났을 때]. 말투 = 진지한 첩보물, 하는 일 = 회 배달
export const STORY = [
  [['왔나. 문 닫게.', '안쪽 바다에 물고기가 산다. 문제는, 거기가 낚시 금지라는 거지.', '옆에 있는 빈 상자를 쓰게. 경비는 움직이는 상자만 의심한다.', '한 마리면 된다. 살아서 돌아오게. 물고기도, 자네도.'],
    ['싱싱하군. 경비는 눈치 못 챘겠지?', '좋아. 자네를 정식 요원으로 인정하지.', '월급은 없다.']],
  [['첫 주문이 들어왔다. 손님은 빵집 주인.', '빵만 30년 구운 사람이 회를 찾는다. 이유는 묻지 마라.', '호수 들머리를 경비가 지키기 시작했다. 어제 일로 예민해진 모양이야.', '문 앞에 내려놓고 사라지게. 인사는 필요 없다.'],
    ['방금 빵집에서 연락이 왔다.', '"회가 도착했다. 빵보다 부드럽다."', '단골 한 명 확보. 작전은 계속된다.']],
  [['이번엔 부동산이다. 찻길을 건너 서쪽으로.', '운전자들은 상자를 못 본다. 상자도 운전자를 못 보지.', '3분. 그 뒤로는 회가 미지근해진다.', '미지근한 회는 회가 아니다. 그건 그냥 슬픔이다.'],
    ['차갑게 도착했다는군. 완벽해.', '부동산 사장이 접시를 안 돌려준다. 다음 작전에서 회수한다.', '푹 쉬게. 곧 더 큰 일이 온다.']],
];

let shot = ''; // 사장님 상반신 (한 번만 찍음)
function portrait() {
  if (shot) return shot; try { const c = makeCharacter('#e0333c'); dressBoss(c, 'c'); hidePaddle(c); c.setTag?.(null); c.hands.setShown(false); c.group.rotation.y = Math.PI - 0.3; shot = snap(c.group, 640, 1.02, 0.86); c.group.removeFromParent(); } catch (e) { console.warn('[쉿, 낚시 금지] 사장님 그림', e); }
  return shot;
}
let now = null; // { L, i, done, box }
export const talking = () => !!now;
/* ui = #stealth 안에 그림. head = '작전 1 · 빈 상자'. 다 읽거나 건너뛰면 done() */
export function talk(ui, head, lines, done) {
  const box = document.createElement('div'); box.className = 'st-talk'; box.innerHTML = '<img alt=""><h3></h3><div class="st-say"><b>사장님</b><p></p><small><kbd>Space</kbd>다음 <kbd>Esc</kbd>건너뛰기</small></div>';
  const src = portrait(), img = box.querySelector('img'); if (src) img.src = src; else img.hidden = true; box.querySelector('h3').textContent = head; box.onclick = () => next(); ui.append(box); now = { L: lines, i: -1, done, box }; next();
}
export function next() { if (!now) return; if (++now.i >= now.L.length) { skip(); return; } const p = now.box.querySelector('p'); p.textContent = now.L[now.i]; p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; }
export function skip() { if (!now) return; const { done } = now; hush(); done(); }
export function hush() { now?.box.remove(); now = null; } // 이야기 없이 치움 (불려 감)
