// 🤝 매칭 성공 → 3·2·1 → GO 순간이동 (docs/dev/modes.md 6장) — ⚡ 빠른 매치(ui/quickMatch.js)가 짝을 정하면 여기서 이어받음
// (예전 '🔀 랜덤 매칭'의 줄서기·칩·자동 짝 정하기·탁구대/배에서 모으기는 12/8 빠른 매치로 바뀌며 없앰 — 이 파일은 '이동' 부분만 남김)
//  · 성공: 판 자리에 '🏓 매칭 성공!' + '하던 일을 마무리해 주세요' 3초 → 3·2·1(1초씩, '삐') → GO → 이동 — 주황 테두리 깜박 + 파동
//  · 상태 칸 rq: {r: {t, s, at}} = 그 탁구대 자리 예약 / {r: {b: 1, s, at}} = 🐋 배 자리 예약 (⚠️ 칸 이름 'rq' 바꾸지 않기 — ui/plaza.js tableState·plazaCrew가 봄)
//  · 이동 직전(2.5초·GO) 같은 판 사람이 모두 같은 자리를 예약했는지 확인 → 아니면(다른 매칭과 겹침) 빠른 매치 모집/참가를 되살림(quickMatch matchFail)
//  · 15초 안에 경기가 안 시작되거나 '상대와 연결하지 못했어요'면 내려옴 + '다시 ⚡ 빠른 매치를 눌러 주세요'
import { audioNow, playCountdown } from '../audio.js';
import { PLAZA } from '../arena-plaza.js';
import { hud } from './hud.js';
import { addon, plazaApi, registerAddon } from './plazaAddons.js';
import { IS_MOBILE } from './state.js';
import { noIcon } from './nearPin.js';
import { QUIET_PC as QUIET } from '../quietTag.js';
import { qIcon } from './quietIcons.js';
import { myEquip } from '../account.js';
import { prepHeavy, prepStart, stop as prepStop } from '../matchPrep.js';

// 🐋 대어잡이 배 (games/bigfish/plazaCrew.js 콘센트): rmPlace(r, ids) 배 위로 순간이동
const crewAd = () => addon('bigfishCrew');
const PLACE_WAIT = 15000; // 순간이동하고 이만큼 경기가 안 시작되면 내려옴
const NT = PLAZA.tables.length;
// st: 'idle' | 'hit'(성공 ~ GO) | 'go'(어두워지는 중) · found: 성공 정보 · rsv: 예약된 자리 탁구 {t, s, at} · 🐋 배 {b: 1, s: 배 자리 0~2, at} · placed: 순간이동한 때 {t, at}
export const rm = { st: 'idle', found: null, rsv: null, placed: null };

const css = document.createElement('style');
css.textContent = `
#rm { position: fixed; z-index: 11; top: var(--rm-top, 74px); left: var(--rm-left, clamp(16px, 2.2vw, 28px)); display: flex; flex-direction: column; align-items: flex-start; gap: 6px;
  font-family: var(--font-ui, 'Pretendard Variable', system-ui, sans-serif); color: #fff; pointer-events: none; }
#rm.hidden { display: none; }
body:not(.fishing-on):not(.cover-on):not(.home-on):has(#lobby .howto-pop:not(.hidden), #pz-who:not(.hidden)) #rm:not(.hit) { visibility: hidden; } /* 광장 안내 창·사람 목록이 뜨면 비켜 줌 (매칭 성공 알림은 그대로) */
#rm > * { pointer-events: auto; }
/* 매칭 성공: 주황 테두리 깜박 */
#rm .rm-hit { position: relative; display: flex; align-items: center; gap: 12px; padding: 12px 16px 12px 14px; border-radius: 20px; min-width: 260px;
  background: rgba(28,38,66,.9); border: 3px solid #ff8a2a; animation: rmBlink .5s ease-in-out infinite alternate; backdrop-filter: blur(8px); }
#rm .rm-hit .rm-n { width: 52px; height: 52px; flex: none; display: grid; place-items: center; border-radius: 50%; font-weight: 900; font-size: 30px; font-family: inherit;
  background: #f26b1d; box-shadow: inset 0 -3px 0 rgba(0,0,0,.18); }
#rm .rm-hit .rm-n.ico { font-size: 26px; }
#rm .rm-hit .rm-n span { display: inline-block; animation: rmPop .35s cubic-bezier(.3,1.6,.5,1); }
#rm .rm-hit .rm-t1 { font-weight: 900; font-size: 19px; font-family: inherit; }
#rm .rm-hit .rm-t2 { font-size: 14px; font-weight: 700; color: #ffc27a; margin-top: 2px; }
#rm .rm-hit .rm-t3 { font-size: 12px; font-weight: 600; opacity: .75; margin-top: 2px; }
@keyframes rmBlink { from { border-color: #ff8a2a; box-shadow: 0 0 0 0 rgba(255,138,42,.0), 0 10px 26px rgba(0,0,0,.3); } to { border-color: rgba(255,138,42,.25); box-shadow: 0 0 0 6px rgba(255,138,42,.35), 0 10px 26px rgba(0,0,0,.3); } }
@keyframes rmPop { from { transform: scale(1.8); opacity: 0; } to { transform: none; opacity: 1; } }
/* 매칭 성공 파동 (12/3 사용자): 알림 원에서 퍼져 화면 끝까지 — 성공 순간 세 겹 · 3·2·1마다 한 겹 · GO는 굵게 */
#rm-wave { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 11; pointer-events: none; display: none; }
#rm-wave.on { display: block; }
body.cover-on #rm-wave { z-index: 259; }
body.home-on #rm-wave { z-index: 61; } /* 🏠 내 집·마을 화면(열쇠 화면까지) 위 */
/* GO 뒤 ~ 경기 소개 전: 클릭이 광장 바닥(걷기)으로 새서 탁구대를 벗어나지 않게 막음 (12/3 사용자) */
#rm-block { position: fixed; inset: 0; z-index: 301; cursor: progress; display: none; }
#rm-block.on { display: block; }
#rm-block span { position: absolute; left: 50%; top: 18px; transform: translateX(-50%); padding: 8px 16px; border-radius: 999px; white-space: nowrap;
  font: 700 14px var(--font-ui, 'Pretendard Variable', system-ui, sans-serif); color: #fff; background: rgba(28,38,66,.82); border: 1px solid rgba(255,255,255,.22); }
/* 낚시 중: 왼쪽 위 장르·잡은 수·채팅 아래로 / 09시 덮개 위: 맨 위 구석 */
body.fishing-on #rm { --rm-top: 12px; --rm-left: 16px; }
body.cover-on #rm { --rm-top: 12px; --rm-left: 12px; z-index: 260; } /* 09시 덮개(z 200) 위 */
body.home-on #rm { z-index: 62; }
`;
document.head.appendChild(css);

// 파동은 투명 그림판(canvas) 하나에 직접 그림 (12/6 렉 고침): 예전엔 원 크기(수천 px)를 매 프레임 바꾸고 번지는 그림자(blur)까지 다시 그려 무거웠음.
// 지금은 파동이 있을 때만 선 몇 줄을 그리고, 번지는 빛은 blur 대신 굵고 연한 선을 겹쳐서 흉내 → 모양은 같고 훨씬 가벼움
const waveEl = Object.assign(document.createElement('canvas'), { id: 'rm-wave' }); // 알림 카드 밑에
document.body.appendChild(waveEl);
const el = Object.assign(document.createElement('div'), { id: 'rm', className: 'hidden' });
document.body.appendChild(el);
const wctx = waveEl.getContext('2d');
const rings = []; // { x, y, r, w, d(초), t0 }
let waveRaf = 0, waveDpr = 1;
// CSS cubic-bezier(.3,.5,.45,1)과 같은 부드러운 감속
const bez = (a, b, t) => 3 * a * (1 - t) * (1 - t) * t + 3 * b * (1 - t) * t * t + t * t * t;
function ease(x) {
  let lo = 0, hi = 1, t = x;
  for (let k = 0; k < 18; k++) { t = (lo + hi) / 2; if (bez(.3, .45, t) < x) lo = t; else hi = t; }
  return bez(.5, 1, t);
}
const tint = (c, a) => `rgba(${QUIET() ? '239,224,194' : c},${a})`; // 🌙 조용한 화면은 크림색 파동
function waveFrame(now) {
  const W = waveEl.width, H = waveEl.height, k = waveDpr;
  wctx.clearRect(0, 0, W, H);
  for (let n = rings.length - 1; n >= 0; n--) {
    const g = rings[n], f = (now - g.t0) / (g.d * 1000);
    if (f >= 1) { rings.splice(n, 1); continue; }
    if (f < 0) continue;
    const R = ease(f) * g.r * k; // 반지름 (그림판 픽셀)
    const a = f < .75 ? 1 - .45 * (f / .75) : .55 * (1 - (f - .75) / .25); // 1 → .55 → 0 (예전 keyframes 그대로)
    if (R < 1) continue;
    const x = g.x * k, y = g.y * k, w = g.w * k;
    wctx.globalAlpha = a;
    // 안쪽 연한 주황 (예전 radial-gradient: 반지름 55%부터 가장자리로 진해짐) — 안쪽 45% 띠만 칠함
    const band = R * .45, rin = R - band / 2;
    const gr = wctx.createRadialGradient(x, y, R * .55, x, y, R);
    gr.addColorStop(0, tint('255,138,42', 0)); gr.addColorStop(.67, tint('255,138,42', .14)); gr.addColorStop(1, tint('255,170,90', .28));
    wctx.strokeStyle = gr; wctx.lineWidth = band;
    wctx.beginPath(); wctx.arc(x, y, rin, 0, Math.PI * 2); wctx.stroke();
    // 번지는 빛 (blur 대신 굵고 연한 선 세 겹)
    wctx.strokeStyle = tint('255,138,42', .06); wctx.lineWidth = w + 26 * k; wctx.stroke();
    wctx.strokeStyle = tint('255,138,42', .12); wctx.lineWidth = w + 14 * k; wctx.stroke();
    wctx.strokeStyle = tint('255,138,42', .22); wctx.lineWidth = w + 6 * k; wctx.stroke();
    // 고리 (테두리 선은 원 안쪽으로 붙어 있었으므로 반 두께만큼 안으로)
    wctx.beginPath(); wctx.arc(x, y, Math.max(1, R - w / 2), 0, Math.PI * 2);
    wctx.strokeStyle = tint('255,150,60', .95); wctx.lineWidth = w; wctx.stroke();
  }
  wctx.globalAlpha = 1;
  if (rings.length) waveRaf = requestAnimationFrame(waveFrame);
  else { waveRaf = 0; wctx.clearRect(0, 0, W, H); waveEl.classList.remove('on'); }
}
// 매칭 성공 파동: 알림의 둥근 숫자에서 시작해 화면에서 가장 먼 구석까지 퍼짐 (12/3 사용자 — 낚시·09시 중에도 매칭된 걸 알아채게)
function wave(o = {}) {
  if (document.hidden || el.classList.contains('hidden')) return;
  const b = el.querySelector('.rm-n')?.getBoundingClientRect();
  if (!b) return;
  const x = b.left + b.width / 2, y = b.top + b.height / 2;
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 40;
  if (!waveRaf) { // 처음 시작할 때만 그림판 크기 맞춤 (선명도는 최대 1.5배까지만 — 큰 화면에서 가볍게)
    waveDpr = Math.min(devicePixelRatio || 1, 1.5);
    const W = Math.round(innerWidth * waveDpr), H = Math.round(innerHeight * waveDpr);
    if (waveEl.width !== W || waveEl.height !== H) { waveEl.width = W; waveEl.height = H; }
    waveEl.classList.add('on');
  }
  rings.push({ x, y, r, w: o.w || 4, d: o.d || 1.2, t0: performance.now() });
  if (!waveRaf) waveRaf = requestAnimationFrame(waveFrame);
}
function waves(n) {
  if (n === '🏓' || n === '🐋') [0, 220, 440].forEach((ms) => setTimeout(() => { if (rm.st === 'hit') wave(); }, ms)); // 성공 순간 세 겹
  else if (n === 'GO') { wave({ w: 7, d: 1 }); setTimeout(() => wave({ w: 3, d: 1 }), 120); }
  else wave();
}

const MODE_TXT = { '1v1': '1대1', '2v2': '2대2' };
// 기다리는 동안 심심하지 않게 — 5초마다 바뀌는 재밌는 문구 [세계관 50 · 개발자 유머 30 · 가짜 팁 20 · 매칭 10 · 김제빵(섬뜩) 8 · 개발자 TMI] (사용자 12/3) — ⚡ 빠른 매치 카드에서 씀
// 기다리는 동안 심심하지 않게 — 5초마다 바뀌는 재밌는 문구 [세계관 50 · 개발자 유머 30 · 가짜 팁 20 · 매칭 10 · 김제빵(섬뜩) 8 · 개발자 TMI] (사용자 12/3). 매칭 시작마다 순서를 섞음
export const FUN = [ // ⚡ 빠른 매치(ui/quickMatch.js)도 같이 씀
  // 세계관 묘사 (50)
  '김제빵이 반죽 치대면서 손목 푸는 중...',
  '김제빵이 오븐 타이머 맞춰 놓고 탁구채 드는 중...',
  '김제빵이 \'오늘은 봐줄게\' 말하는 연습 중...',
  '탁구대 위에서 낮잠 자는 고양이 깨우는 중...',
  '고양이가 네트 밑으로 공 굴리는 중...',
  '광장 고양이들이 오늘 우승자 내기하는 중...',
  '고양이가 쓰다듬어 달라고 줄 서는 중...',
  '분수대에 동전이 쌓여 소원 처리가 밀리는 중...',
  '자판기가 이온음료를 시원하게 식히는 중...',
  '푸드트럭 사장님이 떡볶이 불 줄이는 중...',
  '빵집 앞 줄이 탁구대 앞 줄보다 길어지는 중...',
  '관중석 맨 앞자리 맡아 두는 중...',
  '응원단이 막대풍선에 바람 넣는 중...',
  '거품 속 관전자들이 팝콘 준비하는 중...',
  '강당 조명 하나씩 켜는 중...',
  '탁구대 위 낙엽 쓸어 내는 중...',
  '탁구대 번호판 다시 붙이는 중...',
  '탁구공들이 상자 안에서 줄 서는 중...',
  '찬스볼이 높이 뜰 타이밍 재는 중...',
  '네트가 팽팽한지 손가락으로 튕겨 보는 중...',
  '상대 선수가 신발 끈 묶는 중...',
  '2대2 짝꿍이 하이파이브 연습하는 중...',
  '랭킹판 1등 이름이 반짝이는 중...',
  '지난 경기 명장면 재방송하는 중...',
  '공 소리가 광장 끝까지 퍼지는 중... 딱, 딱...',
  '재즈 물가 물고기들이 즉흥 연주하는 중...',
  '록 물가 물고기가 헤드뱅잉하는 중...',
  '발라드 물가 물고기가 첫 소절 부르는 중...',
  '박자 친구들이 메트로놈 맞추는 중...',
  '횟집 수조 물고기들이 탁구 중계 보는 중...',
  '오늘 고등어 시세가 출렁이는 중...',
  '선착장 갈매기가 낚싯대 노리는 중...',
  '파도가 공 소리에 맞춰 철썩이는 중...',
  '도감 빈칸 바라보며 한숨 쉬는 중...',
  '가방 속 물고기들이 자리싸움하는 중...',
  '주차장 웰시코기가 차 지키는 중...',
  '09시 출근길 신호등이 일제히 빨간불로 바뀌는 중...',
  '지각한 자동차가 주차 자리 찾는 중...',
  '비가 언제 그칠지 하늘 올려다보는 중...',
  '눈 쌓인 바닥에서 하얀 탁구공 찾는 중...',
  '광장 가로등이 하나씩 켜지는 중...',
  '떠 있는 손이 탁구채 고쳐 잡는 중...',
  '떠 있는 손이 들고 있던 간식 내려놓는 중...',
  '상점 뽑기 기계가 몸 푸는 중... 덜컹덜컹...',
  '코인 저금통이 묵직해지는 중...',
  '칭호 장인이 새 이름표 새기는 중...',
  '\'다 같이 목표\' 게이지가 조금 차오르는 중...',
  '쉬는 시간 종이 언제 울릴지 눈치 보는 중...',
  '교육장 창문 너머로 탁구 소리가 새어 나가는 중...',
  '광장 벤치에서 누군가 어제 경기 얘기하는 중...',
  // 개발자 유머 · 제4의 벽 (30)
  '개발자가 어젯밤 급하게 고친 코드 돌리는 중...',
  '버그가 아니길 기도하는 중...',
  '서버 햄스터에게 해바라기씨 주는 중...',
  '서버 햄스터가 쳇바퀴 속도 올리는 중...',
  '서버가 커피 타러 가는 중...',
  '콘솔에 빨간 글씨 안 뜨게 숨 참는 중...',
  '개발자가 새로고침 누르며 기도하는 중...',
  '\'내 컴퓨터에선 됐는데\' 중얼거리는 중...',
  '매칭 코드가 \'아마 될 거야\' 하며 돌아가는 중...',
  '패치 노트에 안 적은 버그 숨기는 중...',
  '탁구공 물리 계산에서 소수점 아래를 슬쩍 버리는 중...',
  '무료 서버 한도 아껴 쓰는 중...',
  '1월 말까지 버티는 중... 파이팅...',
  '버그 아니고 기능입니다. 정말로.',
  '이 대기 시간은 연출입니다. 아마도요.',
  '개발자도 아직 김제빵을 못 이겼습니다.',
  '이 문구는 개발자가 쉬는 시간에 썼습니다.',
  '이 줄 쓰다가 개발자 혼자 웃었습니다.',
  '업데이트 내역에 이 문구는 안 적었습니다.',
  '사실 이 게임 테스트는 여러분이 하고 계십니다.',
  '지금 화면을 캡처하면 버그 제보처럼 보입니다.',
  '방금 딴짓하려던 거 다 압니다.',
  '지금 다른 탭 보고 있는 거 다 압니다.',
  '취소 버튼 누르려던 손, 잠깐만요.',
  '뒤에 강사님 서 계십니다. (농담)',
  '이번 판은 왠지 느낌이 좋네요. (아마도)',
  '이 문구들 중 몇 개나 봤어요?',
  '이 문구는 5초 뒤에 사라집니다. 아쉬워하지 마세요.',
  '다음 문구가 더 웃깁니다. (보장 못 함)',
  '모니터 너머로 손 흔드는 중...',
  // 가짜 팁 (20)
  '팁: 이기는 가장 좋은 방법은 지지 않는 것입니다.',
  '팁: 상대보다 한 점 더 내면 이깁니다.',
  '팁: 지고 있다면 이기고 있지 않은 것입니다.',
  '팁: 공은 탁구채로 치는 게 가장 효과적입니다.',
  '팁: 헛스윙하면 공에 맞지 않습니다.',
  '팁: 네트에 걸린 공은 넘어가지 않습니다.',
  '팁: 찬스볼은 기회입니다. 이름이 그렇거든요.',
  '팁: 눈을 감고 치면 공이 잘 안 보입니다.',
  '팁: 탁구공은 먹으면 안 됩니다.',
  '팁: 화면을 노려본다고 매칭이 빨라지진 않습니다.',
  '팁: 매칭이 안 잡히면 조금 더 기다려 보세요. (진짜 팁)',
  '팁: 물고기는 물에 삽니다.',
  '팁: 가방이 꽉 차면 더 들어가지 않습니다.',
  '팁: 코인이 없으면 아무것도 살 수 없습니다.',
  '팁: 09시가 지나서 도착하면 지각입니다.',
  '팁: 김제빵은 빵을 굽습니다. 아마도요.',
  '팁: 고양이는 쓰다듬으면 좋아합니다. 대부분은요.',
  '팁: 쉬는 시간이 끝나면 수업이 시작됩니다.',
  '팁: 인터넷이 끊기면 연결이 끊깁니다.',
  '팁: 공이 안 보이면 공을 찾아보세요.',
  // 매칭 (10, 12/3 사용자 추가)
  '이 매칭을 정말 잡아도 될지 고민하는 중...',
  '상대방과의 밸런스가 맞는지 저울질하는 중...',
  '비슷한 실력의 상대를 체로 거르는 중...',
  '1대1이 좋을지 2대2가 좋을지 회의하는 중...',
  '운명의 라이벌을 점쳐 보는 중...',
  '최대한 접전이 되도록 대진표 다시 짜는 중...',
  '상대가 쉬는 시간인지 확인하는 중...',
  '상대에게 마음의 준비를 시키는 중...',
  '비어 있는 탁구대 하나 찾는 중...',
  '줄 선 사람들 순서 다시 세는 중...',
  // 김제빵 이스터에그 — 살짝 섬뜩하게 (8, 12/3 사용자)
  '김제빵이 만드는 건 정말 빵일까요...?',
  '김제빵네 가게가 밀가루를 산 기록은 없습니다.',
  '김제빵에게 진 사람들은 다 어디로 갔을까요...?',
  '김제빵은 지금 이 화면을 보고 있습니다.',
  '밤이 되면 김제빵네 오븐에서 탁구공 튀는 소리가 납니다.',
  '김제빵은 한 번도 눈을 깜박인 적이 없습니다.',
  '김제빵의 웃는 얼굴은 언제나 같은 각도입니다.',
  '김제빵네 가게 뒷문은 열어 보지 마세요.',
  // 개발자 TMI (12/3 사용자)
  '이 게임을 만든 사람은 사실 코딩을 잘 모릅니다.',
  '개발자의 신장은 188입니다. (아마도)',
  '개발자의 벤치프레스 1RM은 85kg입니다.',
  '개발자의 본가에는 3살 된 고양이 후추가 있습니다.',
  '개발자는 커피를 잘 내립니다... (아마도)',
  '개발자는 자기 전에 레티놀 에센스·더마 크림을 바릅니다.',
  '개발자는 굉장히 내향적입니다......',
  '개발자의 MBTI는 ISFP입니다.',
];

function render() {
  el.classList.toggle('hit', rm.st === 'hit');
  if (IS_MOBILE || rm.st !== 'hit') { el.innerHTML = ''; return; } // 휴대폰: 아무것도 안 보임
  const f = rm.found || {}, n = hitNum();
  el.innerHTML = `<div class="rm-hit"><div class="rm-n${n === '🏓' || n === '🐋' ? ' ico' : ''}"><span>${n === '🏓' && QUIET() ? qIcon('bat', 40) : n}</span></div><div>`
    + `<div class="rm-t1">${noIcon(`${f.boat ? '🐋' : '🏓'} 매칭 성공!`)}</div><div class="rm-t2">하던 일을 마무리해 주세요</div>`
    + (f.boat ? `<div class="rm-t3">${noIcon('🐋 대어잡이 배')} · ${f.n}명${f.vs ? ` · 같이 ${f.vs}` : ''} — 곧 배로 이동해요</div></div></div>`
      : `<div class="rm-t3">${f.t || 1}번 탁구대 · ${MODE_TXT[f.mode] || '1대1'}${f.pro ? ' · 숙련자' : ''}${f.vs ? ` · vs ${f.vs}` : ''} — 곧 이동해요</div></div></div>`);
}

// 매칭 성공 뒤 시간표(12/2 사용자 확정): 0초 알림 → 3초 '3' → 4초 '2' → 5초 '1' → 6초 GO(이동). 참고 소리처럼 1초 간격
export const HIT_WARN = 3, HIT_COUNT = 3, HIT_GO = HIT_WARN + HIT_COUNT, HIT_END = HIT_GO + 0.5;
const HIT_CHECK = 2.5; // 같은 판 사람들이 모두 이 탁구대를 예약했나 보는 때 (GO 직전에도 한 번 더)
const hitEl = () => (performance.now() - rm.found.at) / 1000;
function hitNum() {
  const e = rm.found ? hitEl() : 0;
  if (e < HIT_WARN) return rm.found?.boat ? '🐋' : '🏓';
  if (e < HIT_GO) return String(HIT_COUNT - Math.floor(e - HIT_WARN));
  return 'GO';
}
function hitStart(found) {
  rm.st = 'hit'; rm.found = { ...found, at: performance.now() };
  plazaApi.sendInfo?.();
  blinkTitle();
  const t0 = audioNow(); // 소리는 처음에 한꺼번에 예약 → 탭이 뒤에 있어도 박자가 안 밀림
  const snd = rm.found.snd = [playCountdown('found', t0)];
  for (let i = 0; i < HIT_COUNT; i++) snd.push(playCountdown('beep', t0 + HIT_WARN + i));
  snd.push(playCountdown('go', t0 + HIT_GO));
  shownN = '🏓';
  render();
  waves('🏓');
}


let shownN = '';
function loop() {
  if (rm.st !== 'hit' || rm.found.frozen) return;
  if (hitEl() >= HIT_CHECK && !rm.found.checked && rm.found.ids) { // 카운트다운 소리 전에 한 번 (상태가 오가기 충분한 때)
    rm.found.checked = true;
    if (!matchOk()) { fail(); return; }
  }
  if (hitEl() >= HIT_END) done();
  else { const n = hitNum(); if (n !== shownN) { shownN = n; render(); waves(n); } }
}
setInterval(loop, 50); // rAF 말고 타이머: 탭이 뒤에 있어도(느리게라도) 넘어감

// 매칭이 깨짐(다른 매칭과 같은 자리) → 예약한 소리 끄고, 빠른 매치 모집/참가를 원래 시각 그대로 되살림
function fail() {
  prepStop(); // 🎒 준비물 가방 내려놓기
  for (const o of rm.found?.snd || []) try { o?.disconnect(); } catch { /* 이미 끝남 */ } // 미리 예약한 3·2·1·GO 소리 끄기
  rm.st = 'idle'; rm.found = null; rm.rsv = null; rm.placed = null;
  render(); plazaApi.sendInfo?.();
  addon('quickMatch')?.matchFail?.('같이 할 사람이 다른 매칭과 겹쳐서 다시 모집 중이에요');
}

// GO: 예약된 자리로 순간이동 (ui/plaza.js rmPlace — 낚시·09시·창은 닫힘, 준비 완료)
// 화면이 잠깐 어두워졌다 탁구대 앞에서 밝아짐 (사용자 12/2 — 툭 바뀌지 않게, 낚시 카메라가 되돌아가는 움직임과 안 섞이게)
const fadeEl = Object.assign(document.createElement('div'), { id: 'rm-fade' });
fadeEl.style.cssText = 'position:fixed;inset:0;z-index:300;background:#0b1020;opacity:0;pointer-events:none;transition:opacity .22s ease-in';
document.body.appendChild(fadeEl);
const FADE_IN = 220, FADE_HOLD = 160;
// GO 직후 ~ 경기 소개(intro)가 나올 때까지 클릭 막기 (12/3 사용자 — 이동하자마자 누른 클릭이 바닥 걷기가 돼 탁구대를 벗어나던 문제)
// 상대가 늦으면 BLOCK_MAX 뒤 풀림 (그 뒤는 예전처럼 15초 기다렸다 다시 줄 섬)
const blockEl = Object.assign(document.createElement('div'), { id: 'rm-block', innerHTML: '<span>🏓 탁구대로 왔어요 · 곧 경기가 시작돼요</span>' });
const BLOCK_TXT = { t: '🏓 탁구대로 왔어요 · 곧 경기가 시작돼요', b: '🐋 배에 탔어요 · 선원이 모이면 바로 출항해요' };
for (const ev of ['pointerdown', 'pointerup', 'click', 'contextmenu', 'wheel']) blockEl.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
document.body.appendChild(blockEl);
const BLOCK_MAX = 4000;
let blockAt = 0;
function block(on, boat = false) { blockAt = on ? Date.now() : 0; blockEl.classList.toggle('on', on); if (on) blockEl.firstChild.textContent = noIcon(BLOCK_TXT[boat ? 'b' : 't']); }
setInterval(() => { // 풀기: 경기 소개 시작 · 시간 넘김 · 탁구대에서 내려옴(연결 실패 등) · 🐋 출항(덮개)·배에서 내림
  const there = plazaApi.seat?.() || crewAd()?.aboard?.();
  if (blockAt && (document.body.classList.contains('intro') || document.body.classList.contains('cover-on') || Date.now() - blockAt > BLOCK_MAX || (rm.st !== 'go' && !there))) block(false);
}, 100);
function done() {
  if (!matchOk()) { fail(); return; }
  const r = rm.rsv;
  if (!r) { rm.st = 'idle'; rm.found = null; rm.rsv = null; render(); plazaApi.sendInfo?.(); return; }
  rm.st = 'go'; // 어두워지는 동안에도 예약은 그대로 보임 (다른 PC의 이동 전 확인)
  const ids = rm.found?.ids || [];
  block(true, !!r.b);
  fadeEl.style.transition = 'opacity .22s ease-in'; fadeEl.style.opacity = '1';
  setTimeout(() => {
    if (!r.b) prepHeavy(); // 🎒 화면이 까만 동안 무거운 준비(방장 배경 짓기·탁구대·공·선수 꾸미기) — 순간이동 전에 (matchPrep.js)
    rm.st = 'idle'; rm.found = null; rm.rsv = null;
    render();
    if (r.b) { if (!crewAd()?.rmPlace?.(r, ids)) { block(false); hud.toast('🐋 배로 가지 못했어요', 2600); } } // 🐋 배 위 자리로 (오지 않는 선원은 plazaCrew가 기다림)
    else if (plazaApi.place?.({ ...r, pro: r.pro ? 1 : 0 })) rm.placed = { t: r.t, at: Date.now() };
    else { block(false); hud.toast('경기 중이라 매칭된 탁구대로 가지 못했어요', 2600); }
    plazaApi.sendInfo?.();
    setTimeout(() => { // 그사이 낚시가 멈추며 걸어 둔 카메라 되돌리기를 끊고 탁구대 뒤 카메라로
      plazaApi.resetCam?.();
      fadeEl.style.transition = 'opacity .4s ease-out'; fadeEl.style.opacity = '0';
    }, FADE_HOLD);
  }, FADE_IN);
}

// 🐋 배로 가는 짝 → 배 자리 예약 + '🐋 매칭 성공!' (배 자리 시각 = 짝 정한 시각 + 차례 → 먼저 기다린 사람이 선장)
function acceptBoat(m) {
  const me = plazaApi.myId?.(), s = m.p.indexOf(me);
  if (s < 0) return;
  const ppl = plazaApi.people?.(), nick = (id) => ppl?.get(id)?.nick || '?';
  const others = m.p.filter((id) => id && id !== me);
  rm.rsv = { b: 1, s, at: m.at + [1, 0, 2].indexOf(s) };
  hitStart({ boat: true, n: m.p.filter(Boolean).length, vs: others.map(nick).join('·'), ids: others, mAt: m.at });
}
// 짝이 정해짐 → 자리 예약 + '매칭 성공!'. 0칸 사람이 방장(자리 시각이 가장 이름)
function accept(m) {
  const me = plazaApi.myId?.(), i = m.p.indexOf(me);
  if (i < 0) return;
  const ppl = plazaApi.people?.(), nick = (id) => ppl?.get(id)?.nick || '?';
  const side = (s) => (s < 2 ? 0 : 1);
  const opp = [0, 1, 2, 3].filter((s) => side(s) !== side(i) && m.p[s]);
  const mate = [0, 1, 2, 3].find((s) => s !== i && side(s) === side(i) && m.p[s]);
  rm.rsv = { t: m.t, s: i, at: m.at + i, ...(m.pro ? { pro: 1 } : {}) };
  // 🎒 경기 준비물 가방 (matchPrep.js): 선수 명단은 ui/plaza.js goPlay와 같은 규칙 · 방장 = 자리 시각이 가장 이른 사람(가장 앞 칸)
  const mode = m.p.filter(Boolean).length === 2 ? '1v1' : '2v2';
  const players = [0, 1, 2, 3].filter((s) => m.p[s]).map((s) => ({ id: m.p[s], side: side(s), slot: mode === '2v2' ? s % 2 : 0, me: s === i }));
  const looks = new Map(players.map((p) => [p.id, p.me ? myEquip() : ppl?.get(p.id)?.look || {}]));
  prepStart({ players, looks, hostId: players[0].id, mode });
  hitStart({ t: m.t + 1, mode: m.p.filter(Boolean).length === 2 ? '1v1' : '2v2', ...(m.pro ? { pro: 1 } : {}), vs: opp.map((s) => nick(m.p[s])).join('·') + (mate != null ? ` (우리 팀 ${nick(m.p[mate])})` : ''), ids: m.p.filter((id) => id && id !== me), mAt: m.at });
}
// 이동 직전 확인: 같은 판 사람이 모두 이 탁구대를 예약했나 (짝 정하기가 두 PC에서 겹쳐 한 사람이 다른 매칭으로 갔을 때)
// 같은 탁구대를 다른 매칭이 잡았으면 늦게 정해진 쪽이 물러남
function matchOk() {
  const f = rm.found, r = rm.rsv, ppl = plazaApi.people?.();
  if (!f?.ids || !r || !ppl) return true;
  if (r.b) { // 🐋 같은 배 사람이 모두 배 자리를 예약했거나 벌써 배 위 · 배 자리를 다른 매칭이 먼저 잡았으면 물러남
    for (const id of f.ids) { const o = ppl.get(id); if (!o?.rq?.r?.b && !(o?.bf && !o.bf.o)) return false; }
    for (const p of ppl.values()) {
      const o = p.rq?.r;
      if (!o?.b || f.ids.includes(p.id)) continue;
      const oAt = o.at - [1, 0, 2].indexOf(o.s); // 그 매칭을 정한 시각 — 배는 한 척이라 먼저 정해진 쪽이 감
      if (oAt < f.mAt || (oAt === f.mAt && p.id < plazaApi.myId?.())) return false;
    }
    return crewAd()?.rmBoat?.()?.open !== false;
  }
  for (const id of f.ids) { // 예약했거나, 먼저 GO가 와서 벌써 그 탁구대에 섰거나 (짝 정한 PC가 조금 먼저 성공을 받음)
    const o = ppl.get(id);
    if (o?.rq?.r?.t !== r.t && o?.seat?.t !== r.t) return false;
  }
  for (const p of ppl.values()) {
    const o = p.rq?.r;
    if (!o || o.t !== r.t || f.ids.includes(p.id)) continue;
    const oAt = o.at - o.s;
    if (oAt < f.mAt || (oAt === f.mAt && p.id < plazaApi.myId?.())) return false;
  }
  return true;
}
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
function cleanRq(v) {
  const r = v?.r;
  if (!r || typeof r !== 'object' || !fin(r.at) || !Number.isInteger(r.s)) return null;
  if (r.b) return r.s >= 0 && r.s < 3 ? { r: { b: 1, s: r.s, at: r.at } } : null; // 🐋 배 자리 예약
  return Number.isInteger(r.t) && r.t >= 0 && r.t < NT && r.s >= 0 && r.s < 4 ? { r: { t: r.t, s: r.s, at: r.at, ...(r.pro ? { pro: 1 } : {}) } } : null;
}

// 매칭 성공인데 탭이 뒤에 있으면 탭 제목 깜박
let blinkT = 0, title0 = '';
function blinkTitle() {
  if (!document.hidden || blinkT) return;
  title0 = document.title;
  let on = false;
  blinkT = setInterval(() => {
    if (!document.hidden || rm.st !== 'hit') { clearInterval(blinkT); blinkT = 0; document.title = title0; return; }
    on = !on; document.title = on ? '🏓 매칭 성공!' : title0;
  }, 800);
}

registerAddon({
  id: 'randomMatch',
  beat: true,
  key: 'rq', // 광장 상태 메시지의 칸 이름 (바꾸지 않기) — 예약만 실음
  state: () => ((rm.st === 'hit' || rm.st === 'go') && rm.rsv ? { r: rm.rsv } : null),
  clean: cleanRq,
  reserve: (p) => { const r = p ? p.rq?.r ?? null : rm.st === 'hit' || rm.st === 'go' ? rm.rsv : null; return r?.b ? null : r; }, // 예약된 탁구대 자리 (ui/plaza.js tableState) — 🐋 배 예약은 빼고
  // 🐋 배 예약 (games/bigfish/plazaCrew.js가 부름)
  boatRsv: (p) => (p ? (p.rq?.r?.b ? p.rq.r : null) : (rm.st === 'hit' || rm.st === 'go') && rm.rsv?.b ? rm.rsv : null),
  beforeBoard: () => (rm.st === 'hit' || rm.st === 'go' ? { no: rm.rsv?.b ? '⚡ 곧 매칭된 배로 이동해요' : '⚡ 곧 매칭된 탁구대로 이동해요' } : null), // 매칭 성공 뒤엔 배에 직접 못 탐
  beforeSit: () => (rm.st === 'hit' || rm.st === 'go' ? '⚡ 곧 매칭된 탁구대로 이동해요' : ''),
  noWalk: () => rm.st === 'hit' || rm.st === 'go' || !!blockAt, // ⌨️ 매칭 성공 ~ 클릭 막기(#rm-block)가 풀릴 때까지 WASD도 막음
  // 빠른 매치로 온 판이 '상대와 연결하지 못했어요'(ui/room.js timeout)로 끝나면 내려옴
  roomEnd: (r, why) => {
    const pl = rm.placed;
    if (!pl || r.pt !== pl.t) return;
    rm.placed = null;
    if (why !== 'timeout' || rm.st !== 'idle') return;
    if (plazaApi.seat?.()?.t === pl.t) plazaApi.stepOff?.();
    hud.toast('상대와 연결하지 못했어요 · 다시 ⚡ 빠른 매치를 눌러 주세요', 3000);
  },
});

// 순간이동했는데 경기가 안 시작되면 (상대가 안 옴) → 내려옴
setInterval(() => {
  if (!rm.placed || rm.st !== 'idle') return;
  if (plazaApi.inGame?.()) rm.placed = null;
  else if (plazaApi.busy?.()) { /* 경기 채널에 들어가는 중 — 안 되면 roomEnd */ }
  else if (Date.now() - rm.placed.at > PLACE_WAIT) {
    const t = rm.placed.t; rm.placed = null;
    if (plazaApi.seat?.()?.t === t) { plazaApi.stepOff?.(); hud.toast('상대가 오지 않았어요 · 다시 ⚡ 빠른 매치를 눌러 주세요', 3000); }
  }
}, 500);

el.addEventListener('pointerdown', (e) => e.stopPropagation()); // 광장 바닥 클릭(걷기)으로 새지 않게

// 보이기: 광장 화면 · 낚시 중 · 09시 덮개 위. 경기·대기 화면에선 숨김 (자리는 ⚡ 빠른 매치 판 자리 — ui/quickMatch.js가 --rm-left/top을 맞춤)
const plazaOn = (lobby) => lobby && lobby.classList.contains('plaza-on') && !lobby.classList.contains('hidden') && !document.body.classList.contains('intro');
function vis() {
  const lobby = document.getElementById('lobby');
  el.classList.toggle('hidden', IS_MOBILE || !(document.body.classList.contains('cover-on') || plazaOn(lobby))); // 휴대폰은 늘 숨김
}
setInterval(vis, 300);
vis();
render();

// ⚡ 빠른 매치(ui/quickMatch.js)가 짝을 정하면 여기로
// m = 탁구 { t, p: [0~3칸 id | null], at } · 🐋 배 { b: 1, p: [배 자리 0~2 id | null], at }
export function rmQuick(m) {
  if (rm.st !== 'idle') return false;
  if (m.b) acceptBoat(m); else accept(m);
  return rm.st === 'hit';
}
export const rmBusy = () => rm.st === 'hit' || rm.st === 'go';

// 시안 확인용: __smash.rm.demo('hit' | 'idle', { t, mode, vs, el: 성공 뒤 몇 초, freeze })
export const rmDebug = {
  rm, matchOk,
  demo(st = 'hit', o = {}) {
    if (st === 'hit') {
      hitStart({ t: o.t ?? 2, mode: o.mode ?? '1v1', vs: o.vs ?? '김철수' });
      if (o.el != null) rm.found.at = performance.now() - o.el * 1000;
      if (o.freeze) rm.found.frozen = true;
    } else { rm.st = 'idle'; rm.found = null; }
    render();
  },
};
