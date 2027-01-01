// 📦 쉿, 낚시 금지 — 사장님 이야기 창 (docs/dev/stealth-fishing.md 3장). 그림 자리는 임시(3D 사장님을 찍은 것) → 3단계에서 큰 그림으로 바꿈
import { makeCharacter } from '../../scene.js';
import { dressBoss } from '../bigfish/boss.js';
import { hidePaddle } from '../fishing/world.js';
import { snap } from '../../items.js';

// 그림 파일: pics/boss-<표정>.webp · guard-<표정>.webp · cut-<편><a·b·c>.webp (프롬프트 = docs/dev/stealth-prompts.md). 없으면 3D로 찍은 사장님 / 검은 화면에 글만
const PICS = Object.fromEntries(Object.entries(import.meta.glob('./pics/*.webp', { eager: true, query: '?url', import: 'default' })).map(([k, v]) => [k.slice(7, -5), v]));
export const guardPic = (how) => PICS[how === 'lift' ? 'guard-proud' : 'guard-angry'] || ''; // lift = 상자를 들춰서 잡음 · 나머지 = 쫓아와서 잡음
// 한 줄 = [표정, 말] 또는 { cut: 그림 이름, say: 내레이션 }. 표정: calm 진지 · glint 눈 번뜩 · proud 만족 · sweat 식은땀 · miss 그리움 · laugh 큰 웃음
// 편마다 [맡길 때, 끝났을 때]. 말투 = 진지한 첩보물, 하는 일 = 회 배달
export const STORY = [
  [[{ cut: '1a', say: '새벽 다섯 시. 항구에는 칼 가는 소리만 남아 있었다.' }, ['calm', '왔나. 문 닫게.'], ['glint', '안쪽 바다에 물고기가 산다. 문제는, 거기가 낚시 금지라는 거지.'], { cut: '1b', say: '그리고 그곳에, 상자 하나가 있었다.' }, ['calm', '저 상자를 쓰게. 경비는 움직이는 상자만 의심한다.'], ['glint', '한 마리면 된다. 더 욕심내는 건 자네 자유지만, 욕심낸 요원치고 돌아온 사람이 없다.']],
    [{ cut: '1c', say: '그날 아침, 횟집에 첫 물고기가 들어왔다.' }, ['proud', '싱싱하군. 경비는 눈치 못 챘겠지?'], ['proud', '좋아. 자네를 정식 요원으로 인정하지.'], ['calm', '월급은 없다.']]],
  [[{ cut: '2a', say: '전화벨이 울렸다. 이 가게 전화가 울린 건 3년 만이었다.' }, ['glint', '첫 주문이 들어왔다. 손님은 빵집 주인.'], ['calm', '빵만 30년 구운 사람이 회를 찾는다. 이유는 묻지 마라.'], { cut: '2b', say: '호수에는 벌써 손전등 불빛이 늘어나 있었다.' }, ['sweat', '어제 일로 예민해진 모양이야. 세 명이나 돌고 있다.'], ['calm', '문 앞에 내려놓고 사라지게. 인사는 필요 없다.']],
    [{ cut: '2c', say: '빵집 주인은 한 점을 먹고, 한참 동안 말이 없었다.' }, ['calm', '방금 빵집에서 연락이 왔다.'], ['proud', '"빵보다 부드럽다"는군.'], ['laugh', '단골 한 명 확보! 작전은 계속된다.']]],
  [[['calm', '이번엔 부동산이다. 찻길을 건너 서쪽으로.'], { cut: '3a', say: '운전자들은 상자를 못 본다. 상자도 운전자를 못 본다.' }, ['glint', '3분. 그 뒤로는 회가 미지근해진다.'], { cut: '3b', say: '미지근한 회는 회가 아니다. 그건 그냥 슬픔이다.' }, ['calm', '양쪽을 보고 건너게. 그건 첩보가 아니라 상식이야.']],
    [{ cut: '3c', say: '부동산에는 깨끗하게 빈 접시 하나가 남았다.' }, ['proud', '차갑게 도착했다는군. 완벽해.'], ['sweat', '그런데 접시를 안 돌려준다. 다음 작전에서 회수한다.'], ['miss', '호수 쪽은... 별일 없던가. 아니, 아무것도 아니다. 푹 쉬게.']]],
];
export const MANY = [['sweat', '한 마리라고 했을 텐데. 이게 다 몇 마리인가.'], ['laugh', '잘했다. 정말 잘했다.']]; // 세 마리 넘게 가져왔을 때

let shot = ''; // 사장님 상반신 (한 번만 찍음)
function portrait() {
  if (shot) return shot; try { const c = makeCharacter('#e0333c'); dressBoss(c, 'c'); hidePaddle(c); c.setTag?.(null); c.hands.setShown(false); c.group.rotation.y = Math.PI - 0.3; shot = snap(c.group, 640, 1.02, 0.86); c.group.removeFromParent(); } catch (e) { console.warn('[쉿, 낚시 금지] 사장님 그림', e); }
  return shot;
}
let now = null; // { L, i, done, box }
export const talking = () => !!now;
/* ui = #stealth 안에 그림. head = '작전 1 · 빈 상자'. 다 읽거나 건너뛰면 done() */
export function talk(ui, head, lines, done) {
  const box = document.createElement('div'); box.className = 'st-talk'; box.innerHTML = '<img class="st-cut" alt=""><img class="st-face" alt=""><h3></h3><div class="st-say"><b>사장님</b><p></p><small><kbd>Space</kbd>다음 <kbd>Esc</kbd>건너뛰기</small></div>';
  for (const q of lines) { const u = PICS[q.cut ? `cut-${q.cut}` : `boss-${q[0]}`]; if (u) new Image().src = u; } // 미리 받아 둠
  box.querySelector('h3').textContent = head; box.onclick = () => next(); ui.append(box); now = { L: lines, i: -1, done, box }; next();
}
const replay = (q) => { q.style.animation = 'none'; void q.offsetWidth; q.style.animation = ''; };
export function next() {
  if (!now) return; if (++now.i >= now.L.length) { skip(); return; } const { box } = now, q = now.L[now.i], p = box.querySelector('p'); box.classList.toggle('cut', !!q.cut); p.textContent = q.cut ? q.say : q[1]; replay(p);
  if (q.cut) { const im = box.querySelector('.st-cut'), u = PICS[`cut-${q.cut}`]; if (u) { im.src = u; replay(im); } else im.removeAttribute('src'); }
  else { const im = box.querySelector('.st-face'), u = PICS[`boss-${q[0]}`] || PICS['boss-calm'] || portrait(); im.hidden = !u; if (u) im.src = u; }
}
export function skip() { if (!now) return; const { done } = now; hush(); done(); }
export function hush() { now?.box.remove(); now = null; } // 이야기 없이 치움 (불려 감)
