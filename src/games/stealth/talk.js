// 📦 쉿, 낚시 금지 — 사장님 이야기 창 (docs/dev/stealth-fishing.md 3장). 그림 자리는 임시(3D 사장님을 찍은 것) → 3단계에서 큰 그림으로 바꿈
import { makeCharacter } from '../../scene.js';
import { dressBoss } from '../bigfish/boss.js';
import { hidePaddle } from '../fishing/world.js';
import { snap } from '../../items.js';
import { loadSays, sayLine } from './sound.js';

// 그림 파일: pics/boss-<표정>.webp · guard-<표정>.webp · cut-<편><a·b·c>.webp (프롬프트 = docs/dev/stealth-prompts.md). 없으면 3D로 찍은 사장님 / 검은 화면에 글만
const PICS = Object.fromEntries(Object.entries(import.meta.glob('./pics/*.webp', { eager: true, query: '?url', import: 'default' })).map(([k, v]) => [k.slice(7, -5), v]));
export const guardPic = (how) => PICS[how === 'lift' ? 'guard-proud' : 'guard-angry'] || ''; // lift = 상자를 들춰서 잡음 · 나머지 = 쫓아와서 잡음
// 한 줄 = [표정, 말] · { guard: 표정(proud·angry·soft), say: 경비 아저씨의 말, who: 다른 이름, pic: 그림 파일이 없을 때 쓸 주소 } · { cut: 그림 이름, say: 내레이션 }. 표정: calm 진지 · glint 눈 번뜩 · proud 만족 · sweat 식은땀 · miss 그리움 · laugh 큰 웃음
// 편마다 [맡길 때, 끝났을 때]. 말투 = 진지한 첩보물, 하는 일 = 회 배달
export const STORY = [
  [[{ cut: '1a', say: '새벽 다섯 시. 항구에는 칼 가는 소리만 남아 있었다.' }, ['calm', '왔나. 문 닫게.'], ['glint', '안쪽 바다에 물고기가 산다. 문제는, 거기가 낚시 금지라는 거지.'], { cut: '1b', say: '그리고 그곳에, 상자 하나가 있었다.' }, ['calm', '저 상자를 쓰게. 경비는 움직이는 상자만 의심한다.'], ['glint', '한 마리면 된다. 더 욕심내는 건 자네 자유지만, 욕심낸 요원치고 돌아온 사람이 없다.']],
    [{ cut: '1c', say: '그날 아침, 횟집에 첫 물고기가 들어왔다.' }, ['proud', '싱싱하군. 경비는 눈치 못 챘겠지?'], ['proud', '좋아. 자네를 정식 요원으로 인정하지.'], ['calm', '월급은 없다.']]],
  [[{ cut: '2a', say: '전화벨이 울렸다. 이 가게 전화가 울린 건 3년 만이었다.' }, ['glint', '첫 주문이 들어왔다. 손님은 빵집 주인.'], ['calm', '빵만 30년 구운 사람이 회를 찾는다. 이유는 묻지 마라.'], { cut: '2b', say: '호수에는 벌써 손전등 불빛이 늘어나 있었다.' }, ['sweat', '어제 일로 예민해진 모양이야. 세 명이나 돌고 있다.'], ['calm', '문 앞에 내려놓고 사라지게. 인사는 필요 없다.']],
    [{ cut: '2c', say: '빵집 주인은 한 점을 먹고, 한참 동안 말이 없었다.' }, ['calm', '방금 빵집에서 연락이 왔다.'], ['proud', '"빵보다 부드럽다"는군.'], ['laugh', '단골 한 명 확보! 작전은 계속된다.']]],
  [[['calm', '이번엔 부동산이다. 찻길을 건너 서쪽으로.'], { cut: '3a', say: '운전자들은 상자를 못 본다. 상자도 운전자를 못 본다.' }, ['glint', '3분. 그 뒤로는 회가 미지근해진다.'], { cut: '3b', say: '미지근한 회는 회가 아니다. 그건 그냥 슬픔이다.' }, ['calm', '양쪽을 보고 건너게. 그건 첩보가 아니라 상식이야.']],
    [{ cut: '3c', say: '부동산에는 깨끗하게 빈 접시 하나가 남았다.' }, ['proud', '차갑게 도착했다는군. 완벽해.'], ['sweat', '그런데 접시를 안 돌려준다. 다음 작전에서 회수한다.'], ['miss', '호수 쪽은... 별일 없던가. 아니, 아무것도 아니다. 푹 쉬게.']]],
  [[{ cut: '4a', say: '경비실 벽에 그림 한 장이 붙었다. 네모난 종이 상자였다.' }, ['sweat', '큰일이다. 상자가 수배됐다.'], ['calm', '이제 벽 옆에 있어도 코앞에서 오래 보면 들춰 본다.'], ['glint', '그래서 새 기술을 준비했지. 뒤로 다가가서, 푹 씌워라.'], ['calm', '단, 상자는 하나뿐이다. 씌우면 자네는 맨몸이다.'], ['calm', '이번엔 두 마리. 단체 손님이다.']],
    [{ cut: '4b', say: '그날 밤, 경비 한 명은 집에 가서도 상자 이야기를 했다.' }, ['laugh', '상자를 씌웠다고? 정말로?'], ['proud', '두 마리 확인. 단체 손님은 두 명이었다.'], ['calm', '둘이면 단체다.']]],
  [[['calm', '이번 손님은 명예의 전당. 트로피를 닦다 배가 고프다는군.'], { cut: '5a', say: '어둠 속에서 두 눈이 빛났다. 경비가 아니었다.' }, ['sweat', '호숫가에 고양이가 있다. 회 냄새를 맡으면 따라와서 운다.'], ['glint', '녀석은 지루한 걸 못 견딘다. 상자를 쓰고 가만히 있으면 싫증을 내지.'], ['sweat', '절대 한 점 주지 마라. 나도 그렇게 시작했다.']],
    [{ cut: '5b', say: '1등 시상대 위에 회 한 접시가 올라갔다.' }, ['proud', '"우승한 맛"이라는군. 벽에 걸겠다는 걸 말렸다.'], ['calm', '그런데 자네, 뒤에 고양이가 따라왔는데.'], ['miss', '...한 점만 줘서 보내게.']]],
  [[['glint', '역사관에서 급한 연락이 왔다. 가게에 들를 시간이 없다.'], ['calm', '낚아서 바로 가져가게. 손질은 그쪽에서 한다.'], { cut: '6a', say: '눈 위에 그림자가 두 개. 하나는 물가에, 하나는 문 앞에 있었다.' }, ['sweat', '한 명을 따돌려도 한 명이 남는다. 동쪽 찻길로 돌아가는 수도 있지.'], ['calm', '상자는 두 번까지 씌울 수 있다. 아껴 쓰게.']],
    [{ cut: '6b', say: '역사관 창고에서 오래된 사진 한 장이 나왔다.' }, ['proud', '잘 도착했다는군. 답례로 옛날 사진을 보내왔다.'], ['miss', '...이 호수도, 옛날엔 낚시 금지가 아니었지.'], ['calm', '사진은 내가 보관하겠다. 묻지 마라.']]],
  [[['calm', '섬 반대편, 뽑기방이다. 길은 두 개.'], { cut: '7a', say: '갈림길. 한쪽은 짧고, 한쪽은 길었다.' }, ['glint', '호숫가는 가깝다. 대신 경비가 둘이나 지킨다.'], ['calm', '서쪽 마을은 멀다. 경비는 없지만 자동차와 고양이가 있다.'], ['glint', '어느 쪽이 빠른지는, 잡혀 보면 안다.']],
    [{ cut: '7b', say: '뽑기 기계에서 나온 캡슐 안에는 쪽지가 들어 있었다.' }, ['proud', '뽑기방 주인이 답장을 보냈다. "꽝 아님."'], ['laugh', '최고의 칭찬이다!'], ['sweat', '그런데 쪽지가 하나 더 있다. 경비 아저씨가 보낸 거다.'], ['miss', '"상자 주인에게. 나는 누군지 안다."']]],
  [[{ cut: '8a', say: '사이렌이 울렸다. 섬의 모든 손전등이 한꺼번에 켜졌다.' }, ['sweat', '비상 경계다. 쪽지 때문에 들킨 모양이야.'], ['calm', '그런데 하필 주문이 두 집이다. 옷장, 그다음 빵집.'], ['glint', '경비는 처음부터 예민하다. 대신 상자는 세 번 씌울 수 있다.'], ['calm', '취소하자고? 배달에 취소는 없다.']],
    [{ cut: '8b', say: '사이렌이 멎었을 때, 빈 접시 두 개가 나란히 놓여 있었다.' }, ['laugh', '두 집 모두 성공! 섬 전체를 따돌렸군.'], ['proud', '이제 자네에게 진짜 작전을 맡길 수 있겠다.'], ['miss', '...이 가게를 연 이유이기도 하지.']]],
  [[{ cut: '9a', say: '호수 깊은 곳에서, 금빛 무언가가 천천히 몸을 돌렸다.' }, ['calm', '이번 목표는 한 마리. 이름은 순자다.'], ['glint', '금빛 비단잉어. 경비 아저씨가 가장 아끼는 물고기지.'], ['sweat', '잡는 순간 모두가 쫓아온다. 숨을 곳부터 봐 두게.'], ['miss', '그리고... 살살 다뤄 주게. 꼭.']],
    [{ cut: '9b', say: '사장님은 칼을 들지 않았다. 물을 채운 큰 대야를 꺼냈다.' }, ['miss', '...순자야. 많이 컸구나.'], ['calm', '팔 거냐고? 이 아이를? 말도 안 되는 소리.'], { cut: '9c', say: '오래된 사진 속에는 두 친구와, 손바닥만 한 금빛 물고기가 있었다.' }, ['miss', '그 경비와 나는 단짝이었다. 순자는 우리가 같이 키웠지.'], ['miss', '내가 횟집을 열던 날, 그 친구는 호수에 팻말을 세웠다. "낚시 금지."'], ['sweat', '나는 그냥, 한 번 보고 싶었던 거야.'], ['calm', '자, 봤으니 됐다. 오늘 밤에 도로 놓아주게.']]],
  [[{ cut: '10a', say: '그날 밤, 순자는 호수로 돌아갔다. 사장님은 처음으로 칼을 천천히 갈았다.' }, ['calm', '마지막 작전이다. 손님은... 경비 초소.'], ['miss', '20년 만에 그 친구에게 회를 썬다.'], ['sweat', '문제는 다른 경비들이 이 사정을 모른다는 거지.'], ['glint', '1분 30초. 가장 차가울 때, 가장 먼저 그 친구에게.']],
    [{ cut: '10b', say: '초소의 창문에 불이 켜졌다. 경비 아저씨는 접시를 오래 내려다보았다.' }, { guard: 'proud', say: '...이 칼솜씨. 그 녀석이군.' }, { guard: 'soft', say: '순자를 데려간 것도, 밤에 돌려놓은 것도 다 봤다.' }, { guard: 'soft', say: '맛은 그대로네. 바보 같은 녀석.' }, { cut: '10c', say: '그날, 횟집에는 의자가 하나 더 놓였다.' }, ['miss', '왔나. ...앉게.'], { guard: 'proud', say: '회는 회고, 규칙은 규칙이다. 낚시는 금지야.' }, { guard: 'angry', say: '그리고 거기 상자! 너는 거기 서!' }, ['laugh', '뛰게! 작전은 계속된다!']]],
];
export const MANY = [['sweat', '한 마리라고 했을 텐데. 이게 다 몇 마리인가.'], ['laugh', '잘했다. 정말 잘했다.']]; // 세 마리 넘게 가져왔을 때

// 자유 배송을 맡길 때 한마디 (이야기를 끝낸 뒤라 짧게)
export const FREE = { give: [['calm', '주문이다. 식기 전에 부탁하네.'], ['glint', '손님은 배고프고, 경비는 부지런하다. 늘 하던 대로.'], ['proud', '자네라면 눈 감고도 가겠지. 눈은 뜨고 가게.'], ['miss', '초소 쪽을 지나거든, 손은 흔들지 말게. 들킨다.']], steal: [['calm', '수조가 비었다. 무슨 뜻인지 알겠지.'], ['glint', '욕심은 자네 몫, 계산은 내 몫이다.'], ['sweat', '순자는 건드리지 말게. 다른 녀석으로.']] };

// 📻 이동하는 동안 사장님이 무전으로 하는 말 (초안). 언제 나오는지 = plazaStealth.js의 call()
export const RADIO = {
  steal: ['들리나. 여기는 횟집. 물가까지 조용히 가게.', '무전 상태 좋군. 물고기는 자네를 기다린다.'], give: ['들리나. 여기는 횟집. 접시를 기울이지 말게.', '무전 상태 좋군. 손님이 젓가락을 들었다.'],
  caught: ['잡았군. 이제 조용히 돌아오게.', '좋아. 비린내가 여기까지 난다.'], go: ['잡았군. 바로 배달하게.'], greed: ['욕심은 금물이다. 한 마리만 더.', '더 잡는다고? 말리지는 않겠다.'], sunja: ['순자는, 순자는 무사한가?'],
  seen: ['들켰다! 뛰게. 아니, 숨게!', '상자를 쓰게! 상자!', '무전은 끊겠다. 농담이다. 뛰게!'], lost: ['따돌렸군. 나는 안 떨었다.', '훌륭하다. 숨 좀 돌리게.'], near: ['거의 다 왔다. 방심하지 말게.', '문 앞이 보이나. 마지막이 제일 위험하다.'],
  box: ['자네, 상자 안에서 자는 건 아니지?', '조용하군. 상자가 편한가?'], car: ['방금 쿵 소리는 뭔가. 회는 무사한가?', '차는 피하라고 했을 텐데.'], cover: ['상자를 씌웠군. 내가 다 뿌듯하다.'], cat: ['고양이 소리가 들린다. 한 점도 주지 말게.'],
};

export const PEEK = ['주위에 아무도 없지?']; // 상자에 처음 말 걸 때 (enter.js)
let shot = ''; // 사장님 상반신 (한 번만 찍음)
function portrait() {
  if (shot) return shot; try { const c = makeCharacter('#e0333c'); dressBoss(c, 'c'); hidePaddle(c); c.setTag?.(null); c.hands.setShown(false); c.group.rotation.y = Math.PI - 0.3; shot = snap(c.group, 640, 1.02, 0.86); c.group.removeFromParent(); } catch (e) { console.warn('[쉿, 낚시 금지] 사장님 그림', e); }
  return shot;
}
let now = null; // { L, i, done, box }
export const talking = () => !!now;
/* ui = #stealth 안에 그림. head = '작전 1 · 빈 상자'. 다 읽거나 건너뛰면 done() */
export function talk(ui, head, lines, done) {
  const box = document.createElement('div'); box.className = 'st-talk'; box.innerHTML = '<img class="st-cut" alt=""><div class="st-who"><img class="st-face" alt=""></div><h3></h3><div class="st-say"><b>사장님</b><p></p><small><kbd>Space</kbd>다음 <kbd>Esc</kbd>건너뛰기</small></div>';
  const pre = lines.map((q) => { const u = PICS[q.cut ? `cut-${q.cut}` : q.guard ? `guard-${q.guard}` : `boss-${q[0]}`]; if (!u) return null; const im = new Image(); im.src = u; return im; }); // 미리 받아 둠
  document.fonts?.load("700 33px 'Gowun Batang'", lines.map((q) => q.say || q[1]).join('')).catch(() => {}); // 글꼴 조각도 (줄마다 새로 받으면 그때 멈칫)
  loadSays(lines.map((q) => (q.cut ? '' : q.say || q[1]))); box.querySelector('h3').textContent = head; box.onclick = () => next(); ui.append(box); now = { L: lines, i: -1, done, box, pre }; next();
}
/* 그림은 뒤에서 다 푼 다음에 갈아 끼움 (바로 src를 바꾸면 푸는 동안 화면이 멈칫) */
function swap(old, u) {
  const me = now, i = now.i, n = new Image(); n.className = old.className; n.alt = ''; n.src = u;
  n.decode().catch(() => {}).then(() => { if (now === me && now.i === i) { n.dataset.want = u; old.replaceWith(n); } });
}
const replay = (q) => { q.style.animation = 'none'; void q.offsetWidth; q.style.animation = ''; };
export function next() {
  if (!now) return; if (++now.i >= now.L.length) { skip(); return; } const { box } = now, q = now.L[now.i], p = box.querySelector('p'); box.classList.toggle('cut', !!q.cut); p.textContent = q.say || q[1]; box.querySelector('b').textContent = q.who || (q.guard ? '경비 아저씨' : '사장님'); replay(p); sayLine(q.cut ? '' : p.textContent);
  if (q.cut) { const im = box.querySelector('.st-cut'), u = PICS[`cut-${q.cut}`]; im.removeAttribute('src'); if (u) swap(im, u); }
  else { const im = box.querySelector('.st-face'), u = q.guard ? PICS[`guard-${q.guard}`] || q.pic || PICS['guard-proud'] : PICS[`boss-${q[0]}`] || PICS['boss-calm'] || portrait(); im.hidden = !u; if (u && !(im.dataset.want === u && im.src)) swap(im, u); }
  document.body.classList.toggle('st-cut', !!q.cut); now.pre[now.i + 1]?.decode().catch(() => {}); // st-cut = 그림이 화면을 다 덮음 → main.js가 뒤 3D를 안 그림
}
export function skip() { if (!now) return; const { done } = now; hush(); done(); }
export function hush() { document.body.classList.remove('st-cut'); if (now) sayLine(''); now?.box.remove(); now = null; } // 이야기 없이 치움 (불려 감)
