// 🔀 랜덤 매칭 (docs/dev/modes.md 6장, 12/2 사용자 확정) — 1단계: 버튼·칩·알림 모습 · 2단계: 대기열·순간이동 · ③' 짝 정하기 새로 짜기
// 왼쪽 위에 늘 떠 있는 알약. 광장·낚시 중·09시 덮개 위에서도 보임(body에 바로 붙여서 광장 글자 숨기기와 상관없음).
//  · 쉼: '🏓 랜덤 매칭' (휴대폰: '🔒 랜덤 매칭은 PC에서만')
//  · 기다림: '🔍 0:42 · 취소' + 칩 [아무거나·1대1 선호·2대2 선호] + 넓혀지는 때 안내('선호'만) + '현재 대기열 N명' (오래 기다려도 계속 흐름)
//  · 성공: '🏓 매칭 성공!' + '하던 일을 마무리해 주세요' 3초 → 3·2·1(1초씩, '삐') → GO → 이동 — 주황 테두리 깜박 (화면을 덮지 않고 왼쪽 위 작게)
// 따로 서버 없이 광장 채널로 (서버는 실력 숫자만, SQL 62):
//  · 기다리는 사람은 광장 상태 메시지에 rq: {p: 고른 것, at: 줄 선 시각, k: 지금 OK인 것(1대1 1 · 2대2 2), h: 탭이 뒤에 있음}
//    (ui/plazaAddons.js 콘센트, 칸 이름 'rq'는 바꾸지 않기). k는 각자 PC가 기다린 시간으로 정함(ui/rmRules.js okNow)
//  · 줄에서 가장 먼저 기다린 사람(탭이 앞에 있는)의 PC가 짝을 정함 → {k:'rmm', t, p:[0~3칸 id | null], at} 한 번 보냄 (규칙 ui/rmRules.js)
//  · 받으면 rq: {r: {t, s, at}} = 그 자리 예약(남이 못 섬, ui/plaza.js tableState) → 6초 뒤 GO에 순간이동 + 준비 완료
//    이동 직전에 같은 판 사람이 모두 같은 탁구대를 예약했는지 보고, 아니면(두 매칭이 겹침) 다시 줄 섬
//  · 15초 안에 경기가 안 시작되거나 '상대와 연결하지 못했어요'면 내려와서 다시 줄 섬
//  · 2분 동안 클릭·키보드가 없으면 줄에서 빠짐 · 탁구대에 직접 서거나 김제빵 경기를 시작하면 꺼짐 · 김제빵은 안 부름
//  · 🏓 탁구대에서 모으기: 방장만 자리 판 '🔀 랜덤으로 모으기' → rq에 g: 1 (at = 누른 시각, 상태의 seat가 그 탁구대)
//    혼자면 줄 선 사람과 같고(칩, 잡힌 사람이 내 탁구대로) · 2~3명이면 빈 칸만큼 먼저 채움(rmRules ①)
//    짝이 정해지면 그 탁구대에 서 있던 사람은 모두 바로 준비 완료 → 새로 온 사람이 GO에 서면 바로 시작
import { account, rmSkill } from '../account.js';
import { audioNow, playCountdown, playUI } from '../audio.js';
import { PLAZA } from '../arena-plaza.js';
import { hud } from './hud.js';
import { OK1, OK2, decidePairs, nextWiden, okNow } from './rmRules.js';
import { plazaApi, registerAddon } from './plazaAddons.js';
import { IS_MOBILE, game } from './state.js';

const PREFS = [['any', '아무거나'], ['1v1', '1대1 선호'], ['2v2', '2대2 선호']];
const PREF_KEYS = PREFS.map(([k]) => k);
const AFK_MS = 120000; // 기다리는 동안 2분 동안 클릭·키보드가 없으면 줄에서 빠짐 (1분이면 '1분 넓혀지기'와 같은 순간 빠져서 12/2 바꿈)
const PLACE_WAIT = 15000; // 순간이동하고 이만큼 경기가 안 시작되면 다시 줄 섬
const NT = PLAZA.tables.length;
// rsv: 예약된 자리 {t, s, at} (성공 ~ GO) · at: 줄 선 시각(Date.now, 다른 PC와 비교) · placed: 순간이동한 때 {t, at}
// ok: 지금 받아들일 수 있는 것 (OK1 | OK2, ui/rmRules.js okNow)
export const rm = { st: 'idle', pref: 'any', since: 0, at: 0, wait: 0, found: null, rsv: null, placed: null, lastAct: 0, ok: 0, home: null, regather: null };
// home: { t } = 내 탁구대로 사람 모으는 중 (방장만)

const css = document.createElement('style');
css.textContent = `
#rm { position: fixed; z-index: 11; top: var(--rm-top, 74px); left: var(--rm-left, clamp(16px, 2.2vw, 28px)); display: flex; flex-direction: column; align-items: flex-start; gap: 6px;
  font-family: var(--font-ui, 'Pretendard Variable', system-ui, sans-serif); color: #fff; pointer-events: none; }
#rm.hidden { display: none; }
body:not(.fishing-on):not(.cover-on):has(#lobby .howto-pop:not(.hidden), #pz-who:not(.hidden)) #rm:not(.hit) { visibility: hidden; } /* 광장 안내 창·사람 목록이 뜨면 비켜 줌 (매칭 성공 알림은 그대로) */
#rm > * { pointer-events: auto; }
#rm .rm-btn { display: inline-flex; align-items: center; gap: 8px; height: 44px; padding: 0 18px; border: 0; border-radius: 999px; cursor: pointer;
  font-weight: 800; font-size: 16px; font-family: inherit; color: #fff; background: linear-gradient(180deg, #ff9a3c, #f26b1d); box-shadow: 0 8px 22px rgba(242,107,29,.35), inset 0 1px 0 rgba(255,255,255,.35); }
#rm .rm-btn:hover { filter: brightness(1.06); }
#rm .rm-btn.lock { background: rgba(28,38,66,.62); box-shadow: 0 8px 22px rgba(0,0,0,.2); border: 1px solid rgba(255,255,255,.22); font-weight: 600; font-size: 14px; cursor: default; }
#rm .rm-card { display: flex; flex-direction: column; gap: 8px; padding: 10px 12px; border-radius: 18px; min-width: 232px;
  background: rgba(28,38,66,.82); border: 1px solid rgba(255,255,255,.22); box-shadow: 0 10px 26px rgba(0,0,0,.28); backdrop-filter: blur(8px); }
#rm .rm-row { display: flex; align-items: center; gap: 10px; }
#rm .rm-spin { width: 18px; height: 18px; border-radius: 50%; border: 3px solid rgba(255,255,255,.25); border-top-color: #ff9a3c; animation: rmSpin .9s linear infinite; flex: none; }
#rm .rm-time { font-weight: 800; font-size: 22px; font-family: inherit; font-variant-numeric: tabular-nums; letter-spacing: .5px; }
#rm .rm-lbl { font-size: 13px; font-weight: 600; opacity: .8; }
#rm .rm-x { margin-left: auto; height: 30px; padding: 0 12px; border: 0; border-radius: 999px; cursor: pointer; font-weight: 700; font-size: 13px; font-family: inherit; color: #fff; background: rgba(255,255,255,.14); }
#rm .rm-x:hover { background: rgba(224,51,60,.85); }
#rm .rm-chips { display: flex; gap: 4px; }
#rm .rm-chip { height: 28px; padding: 0 10px; border: 0; border-radius: 999px; cursor: pointer; font-weight: 700; font-size: 12.5px; font-family: inherit; color: rgba(255,255,255,.8); background: rgba(255,255,255,.1); }
#rm .rm-chip.on { color: #fff; background: #f26b1d; }
#rm .rm-hint { font-size: 12px; font-weight: 600; opacity: .7; margin-top: -2px; }
#rm .rm-hint:empty { display: none; }
#rm .rm-who { font-size: 12.5px; font-weight: 600; opacity: .85; }
#rm .rm-who b { color: #ffc27a; }
#rm .rm-fun { font-size: 12px; font-weight: 600; font-style: italic; color: #ffd9ae; opacity: .8; max-width: 232px; border-top: 1px dashed rgba(255,255,255,.16); padding-top: 6px; }
#rm .rm-fun span { display: inline-block; animation: rmFun .5s ease-out; }
@keyframes rmFun { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }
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
@keyframes rmSpin { to { transform: rotate(360deg); } }
@keyframes rmPop { from { transform: scale(1.8); opacity: 0; } to { transform: none; opacity: 1; } }
/* 낚시 중: 왼쪽 위 장르·잡은 수·채팅 아래로 / 09시 덮개 위: 맨 위 구석 */
body.fishing-on #rm { --rm-top: 12px; --rm-left: 16px; }
body.fishing-on #rm .rm-chips, body.fishing-on #rm .rm-who, body.fishing-on #rm .rm-fun, body.fishing-on #rm .rm-hint, body.fishing-on #rm .rm-lbl { display: none; } /* 낚시 중엔 한 줄로 (칩은 광장에서) */
body.fishing-on.rm-shown .fish-genre { top: 64px; } /* 알약 자리만큼 낚시 글자를 아래로 (잡은 물고기 수는 fishing/hud.js) */
body.fishing-on.rm-shown .fish-chat { top: 122px; }
body.cover-on #rm { --rm-top: 12px; --rm-left: 12px; z-index: 260; } /* 09시 덮개(z 200) 위 */
@media (max-width: 560px) { #rm { --rm-top: 60px; --rm-left: 10px; } #rm .rm-btn { height: 38px; font-size: 14px; padding: 0 14px; } }
`;
document.head.appendChild(css);

const el = Object.assign(document.createElement('div'), { id: 'rm', className: 'hidden' });
document.body.appendChild(el);

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const MODE_TXT = { '1v1': '1대1', '2v2': '2대2' };
const whoTxt = () => `현재 대기열 <b>${rm.wait}명</b>`; // 나 포함 (사용자 12/2: 1대1·2대2로 나누지 않음)
// 기다리는 동안 심심하지 않게 — 5초마다 바뀌는 재밌는 문구 (사용자 12/2). 매칭 시작마다 순서를 섞음
const FUN = [
  // 제4의 벽 뚫기
  '플레이어가 여기를 볼지 생각하는 중..',
  '낚시 그만하라고 말할지 고민하는 중..',
  '방금 이 글 읽은 거 다 봤는 중..',
  '플레이어가 취소 버튼 누를까 봐 조마조마한 중..',
  '이 문구가 재밌는지 눈치 보는 중..',
  '다음 문구 쓰는 중.. 아직 못 씀..',
  '화면 밖 플레이어 표정 상상하는 중..',
  '5초마다 말 바꾸는 게 힘들다고 느끼는 중..',
  '플레이어가 문구 다 모으려고 기다리는지 의심하는 중..',
  '모니터 너머로 손 흔드는 중..',
  '이 글씨가 작진 않은지 걱정하는 중..',
  '플레이어 뒤에 강사님 계신지 확인하는 중..',
  '쉬는 시간 끝나면 꺼질까 봐 불안한 중..',
  '개발자한테 문구 더 달라고 조르는 중..',
  '이 문구를 끝까지 본 사람이 있을지 궁금한 중..',
  '플레이어가 몇 번째 문구까지 봤는지 세는 중..',
  '화면을 보고 있는 당신에게 응원 보내는 중..',
  '플레이어 마우스가 어디 있는지 찾는 중..',
  '지금 다른 탭 보고 있는 거 알고 있는 중..',
  '이 문구들 누가 썼는지 모른 척하는 중..',
  // 매칭 관련
  '정정당당한 매칭을 잡기 위해 노력하는 중..',
  '과연 지금 잡아도 되나 고민하는 중..',
  '매칭을 잡는 척 하는 중..',
  '이길 확률 계산하는 중..',
  '플레이어의 위기 관리 능력 분석하는 중..',
  '나랑 딱 맞는 라이벌 찾는 중..',
  '상대가 쉬는 시간인지 확인하는 중..',
  '플레이어의 서브 습관 몰래 분석하는 중..',
  '비슷한 실력자를 체로 거르는 중..',
  '상대에게 마음의 준비를 시키는 중..',
  '1대1이 좋을지 2대2가 좋을지 회의하는 중..',
  '운명의 상대를 점쳐 보는 중..',
  '플레이어의 스매시 각도 측정하는 중..',
  '공정한 대진표 손으로 그리는 중..',
  '라이벌 관계도 업데이트하는 중..',
  '지난 경기 패배 원인 분석하는 중.. 아무 말도 안 할게요..',
  '오늘 컨디션 점수 매기는 중..',
  '연승 기록 세워 줄 상대 고르는 중..',
  '최대한 접전이 되도록 저울질하는 중..',
  '상대 탁구채 무게 재 보는 중..',
  '줄 선 사람들 순서 다시 세는 중..',
  '대기열이 왜 이렇게 짧은지 의아한 중..',
  '이번엔 꼭 이길 수 있는 상대 찾는 중.. 장담은 못 함..',
  '탁구대 하나 비워 두는 중..',
  '심판 호루라기 찾는 중..',
  '네트 높이를 1mm씩 재 보는 중..',
  '탁구대 닦는 중.. 반짝반짝..',
  '공이 탁구대 밑으로 굴러가서 찾는 중..',
  '찬스볼 몰래 준비하는 중..',
  '관중석 자리 닦아 두는 중..',
  // 유머
  '갑자기 웃긴 이야기 생각났는데 참는 중..',
  '점심 뭐 먹을지 고민하는 중..',
  '탁구공이 왜 동그란지 생각하는 중..',
  '라켓에 묻은 먼지 털어 주는 중..',
  '서브 연습 몰래 하는 중..',
  '스매시 각도를 계산하는 척하는 중..',
  '이번엔 이길 수 있다고 주문 거는 중..',
  '쉬는 시간이 몇 분 남았나 세어 보는 중..',
  '커피 한 잔 더 마실지 고민하는 중..',
  '졸음 참는 중.. 아니 안 졸았음..',
  '어제 꿈에서 탁구 친 거 떠올리는 중..',
  '핑과 퐁 중 누가 형인지 따지는 중..',
  '탁구공한테 이름 지어 주는 중..',
  '스트레칭 하는 중.. 하나 둘..',
  '다리 쥐 나서 잠깐 쉬는 중..',
  '하품 숨기는 중..',
  '오늘의 운세 확인하는 중.. 대길!',
  '퇴근까지 남은 시간 세다가 포기한 중..',
  '간식 서랍 열어 보는 중..',
  '이마에 붙은 탁구공 떼는 중..',
  // 광장 친구들
  '김제빵이 정말 빵을 만드는 게 맞나 고민하는 중..',
  '김제빵 몰래 빵 하나 집어 먹는 중..',
  '김제빵한테 탁구 비법 물어보는 중..',
  '고양이한테 누가 이길지 물어보는 중..',
  '고양이 쓰다듬느라 잠깐 바쁜 중..',
  '고양이가 탁구공 물고 도망가서 쫓는 중..',
  '푸드트럭 메뉴판 구경하는 중..',
  '자판기에서 음료 고르는 중..',
  '분수대에 동전 던지며 소원 비는 중..',
  '광장 비둘기랑 눈싸움하는 중..',
  // 09시 출근 · 낚시 연계
  '퇴근길은 왜 아무도 안 하는지 슬퍼하는 중..',
  '소풍길 다음은 뭐가 좋을지 고민하는 중..',
  '09시까지 출근할 수 있을지 계산하는 중..',
  '지각 사유서 미리 써 두는 중..',
  '출근길 신호등이 왜 다 빨간불인지 따지는 중..',
  '주차장에 빈자리 찾는 중..',
  '물고기들이 응원하는 중..',
  '물고기 시세 확인하는 중.. 오늘은 폭락..',
  '가방이 꽉 찼는데 뭘 버릴지 고민하는 중..',
  '횟집 사장님이랑 흥정하는 중..',
  '도감 빈칸 세면서 한숨 쉬는 중..',
  '재즈 물고기랑 록 물고기 싸움 말리는 중..',
  '박자 친구들이랑 리듬 맞추는 중..',
  '놓친 물고기가 생각나서 잠 못 드는 중..',
  '선착장에서 바다 멍 때리는 중..',
  // 다음 게임 이스터에그
  '다음 게임은 뭐가 좋을지 고민하는 중..',
  '광장 구석에 새 건물 자리 재 보는 중..',
  '비밀 게임 설계도 몰래 숨기는 중..',
  '탁구 말고 다른 공도 굴려 보는 중..',
  '개발자 메모장 훔쳐보는 중.. 쉿..',
];
let funOrder = [];
function shuffleFun() { funOrder = FUN.map((_, i) => i); for (let i = funOrder.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [funOrder[i], funOrder[j]] = [funOrder[j], funOrder[i]]; } }
shuffleFun();
const funTxt = (sec) => FUN[funOrder[Math.floor(sec / 5) % FUN.length]];

// '선호'·'아무거나'가 언제 넓혀지나 — '1분이 지나면 2대2도 잡혀요' → 지나면 '이제 2대2도 잡혀요'
function hintTxt() {
  const w = nextWiden(rm.pref);
  if (!w || rm.pref === 'any') return ''; // '아무거나'는 안내 없음 (사용자 12/2)
  const when = w.at >= 60000 ? `${w.at / 60000}분이` : `${w.at / 1000}초가`;
  return rm.ok & (w.mode === '1v1' ? OK1 : OK2) ? `이제 ${MODE_TXT[w.mode]}도 잡혀요` : `${when} 지나면 ${MODE_TXT[w.mode]}도 잡혀요`;
}

function render() {
  el.classList.toggle('hit', rm.st === 'hit');
  if (IS_MOBILE) { el.innerHTML = '<span class="rm-btn lock">🔒 랜덤 매칭은 PC에서만</span>'; return; }
  if (rm.st === 'idle') { el.innerHTML = '<button class="rm-btn" data-a="go" type="button">🏓 랜덤 매칭</button>'; return; }
  if (rm.st === 'wait') {
    const h = homeInfo(), lbl = !h ? '상대 찾는 중…' : h.alone ? `${h.t + 1}번 탁구대로 올 상대 찾는 중…` : `${h.t + 1}번 탁구대 · ${h.need}명 더 모으는 중…`;
    rm.homeKey = h ? `${h.alone}:${h.need}` : '';
    el.innerHTML = `<div class="rm-card"><div class="rm-row"><i class="rm-spin"></i><div><div class="rm-time">${mmss((performance.now() - rm.since) / 1000)}</div><div class="rm-lbl">${lbl}</div></div>`
      + '<button class="rm-x" data-a="stop" type="button">취소</button></div>'
      + (h && !h.alone ? '' : `<div class="rm-chips">${PREFS.map(([k, t]) => `<button class="rm-chip${rm.pref === k ? ' on' : ''}" data-p="${k}" type="button">${t}</button>`).join('')}</div>`)
      + `<div class="rm-hint">${hintTxt()}</div><div class="rm-who">${whoTxt()}</div>`
      + `<div class="rm-fun"><span>${funTxt((performance.now() - rm.since) / 1000)}</span></div></div>`;
    return;
  }
  const f = rm.found || {}, n = hitNum();
  el.innerHTML = `<div class="rm-hit"><div class="rm-n${n === '🏓' ? ' ico' : ''}"><span>${n}</span></div><div>`
    + `<div class="rm-t1">🏓 매칭 성공!</div><div class="rm-t2">하던 일을 마무리해 주세요</div>`
    + `<div class="rm-t3">${f.t || 1}번 탁구대 · ${MODE_TXT[f.mode] || '1대1'}${f.vs ? ` · vs ${f.vs}` : ''} — 곧 이동해요</div></div></div>`;
}

// 매칭 성공 뒤 시간표(12/2 사용자 확정): 0초 알림 → 3초 '3' → 4초 '2' → 5초 '1' → 6초 GO(이동). 참고 소리처럼 1초 간격
export const HIT_WARN = 3, HIT_COUNT = 3, HIT_GO = HIT_WARN + HIT_COUNT, HIT_END = HIT_GO + 0.5;
const HIT_CHECK = 2.5; // 같은 판 사람들이 모두 이 탁구대를 예약했나 보는 때 (GO 직전에도 한 번 더)
const hitEl = () => (performance.now() - rm.found.at) / 1000;
function hitNum() {
  const e = rm.found ? hitEl() : 0;
  if (e < HIT_WARN) return '🏓';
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
  render();
}

let tick = 0, shownSec = -1, shownN = '';
function loop() {
  if (rm.st === 'wait') {
    const s = Math.floor((performance.now() - rm.since) / 1000);
    if (s !== shownSec) {
      shownSec = s; const t = el.querySelector('.rm-time'); if (t) t.textContent = mmss(s);
      const f = el.querySelector('.rm-fun'), txt = funTxt(s); // 5초마다 문구 바꾸기 (바뀔 때만 다시 그려 살짝 떠오르게)
      if (f && f.textContent !== txt) f.innerHTML = `<span>${txt}</span>`;
    }
  } else if (rm.st === 'hit' && !rm.found.frozen) {
    if (hitEl() >= HIT_CHECK && !rm.found.checked && rm.found.ids) { // 카운트다운 소리 전에 한 번 (상태가 오가기 충분한 때)
      rm.found.checked = true;
      if (!matchOk()) { requeue('같이 칠 사람이 다른 매칭으로 가서 다시 랜덤 매칭을 기다려요'); return; }
    }
    if (hitEl() >= HIT_END) done();
    else { const n = hitNum(); if (n !== shownN) { shownN = n; render(); } }
  }
}
tick = setInterval(loop, 50); // rAF 말고 타이머: 탭이 뒤에 있어도(느리게라도) 넘어감

const DEMO = new URLSearchParams(location.search).has('rmdemo'); // 1단계 시험용: 주소 끝 ?rmdemo=1 → 누르고 5초 뒤 가짜 '매칭 성공!' (이동은 안 함)
function start(quiet = false) {
  rm.st = 'wait'; rm.since = performance.now(); rm.at = Date.now(); rm.lastAct = Date.now(); rm.placed = null; rm.ok = okNow(rm.pref, 0); shownSec = -1; shuffleFun();
  if (!quiet) playUI('click');
  countWait(); render(); plazaApi.sendInfo?.();
  if (DEMO) { const at = rm.since; setTimeout(() => { if (rm.st === 'wait' && rm.since === at) rmDebug.demo('hit'); }, 5000); }
}
// 왼쪽 위 '🏓 랜덤 매칭': 탁구대에 서 있으면 — 방장은 '🔀 랜덤으로 모으기'와 같음 · 아니면 걸어 나와서 줄 섬 (사용자 12/3)
function goBtn() {
  const seat = plazaApi.seat?.();
  if (!seat) { start(); return; }
  const st = plazaApi.table?.(seat.t);
  if (st?.host?.me && st.n < 4 && !st.kim && !st.rsv && !st.busy && !st.soon) { startGather(seat.t); return; }
  plazaApi.stepOff?.();
  start();
}
// 🏓 내 탁구대로 사람 모으기 (방장만, 자리 판 버튼)
function startGather(t) {
  rm.home = { t };
  start();
}
// 모으는 중인 내 탁구대: 혼자인가(칩 그대로 1대1·2대2) · 몇 명 더 필요한가
function homeInfo() {
  if (!rm.home) return null;
  const st = plazaApi.table?.(rm.home.t);
  if (!st) return null;
  return { t: rm.home.t, alone: st.n <= 1, need: 4 - st.n, st };
}
function stop(msg = '') {
  rm.st = 'idle'; rm.found = null; rm.rsv = null; rm.home = null;
  if (msg.trim()) hud.toast(msg, 2600); else if (!msg) playUI('click');
  render(); plazaApi.sendInfo?.();
}
// 매칭이 깨짐 → 원래 줄 선 시각 그대로 다시 기다림 (먼저 기다린 차례를 잃지 않게)
function requeue(msg) {
  for (const o of rm.found?.snd || []) try { o?.disconnect(); } catch { /* 이미 끝남 */ } // 미리 예약한 3·2·1·GO 소리 끄기
  rm.st = 'wait'; rm.found = null; rm.rsv = null; rm.placed = null; rm.lastAct = Date.now(); shownSec = -1;
  hud.toast(msg, 2800);
  render(); plazaApi.sendInfo?.();
}
// GO: 예약된 자리로 순간이동 (ui/plaza.js rmPlace — 낚시·09시·창은 닫힘, 준비 완료)
// 화면이 잠깐 어두워졌다 탁구대 앞에서 밝아짐 (사용자 12/2 — 툭 바뀌지 않게, 낚시 카메라가 되돌아가는 움직임과 안 섞이게)
const fadeEl = Object.assign(document.createElement('div'), { id: 'rm-fade' });
fadeEl.style.cssText = 'position:fixed;inset:0;z-index:300;background:#0b1020;opacity:0;pointer-events:none;transition:opacity .22s ease-in';
document.body.appendChild(fadeEl);
const FADE_IN = 220, FADE_HOLD = 160;
function done() {
  if (!matchOk()) { requeue('같이 칠 사람이 다른 매칭으로 가서 다시 랜덤 매칭을 기다려요'); return; }
  const r = rm.rsv;
  if (!r) { rm.st = 'idle'; rm.found = null; rm.rsv = null; render(); plazaApi.sendInfo?.(); return; }
  rm.st = 'go'; // 어두워지는 동안에도 예약은 그대로 보임 (다른 PC의 이동 전 확인)
  fadeEl.style.transition = 'opacity .22s ease-in'; fadeEl.style.opacity = '1';
  setTimeout(() => {
    rm.st = 'idle'; rm.found = null; rm.rsv = null;
    render();
    if (plazaApi.place?.(r)) rm.placed = { t: r.t, at: Date.now() };
    else hud.toast('경기 중이라 매칭된 탁구대로 가지 못했어요', 2600);
    plazaApi.sendInfo?.();
    setTimeout(() => { // 그사이 낚시가 멈추며 걸어 둔 카메라 되돌리기를 끊고 탁구대 뒤 카메라로
      plazaApi.resetCam?.();
      fadeEl.style.transition = 'opacity .4s ease-out'; fadeEl.style.opacity = '0';
    }, FADE_HOLD);
  }, FADE_IN);
}

// ───── 대기열 · 짝 정하기 (규칙은 ui/rmRules.js) ─────
const byAt = (a, b) => a.at - b.at || (a.id < b.id ? -1 : 1);
const recentT = new Map(); // 방금 짝을 보낸 탁구대 → 이 시각까지는 다시 안 고름
const recent = new Map(); // 방금 짝지어 보낸 사람 id → 이 시각까지는 다시 안 고름 (상태가 바뀌어 오기 전에 두 번 고르지 않게)
const waited = () => performance.now() - rm.since;
// 내 '지금 OK인 것'이 바뀌면(30초·1분) 상태로 알림 + 카드 안내 바꾸기
function refreshOk() {
  const k = okNow(rm.pref, waited());
  if (k === rm.ok) return;
  rm.ok = k;
  plazaApi.sendInfo?.();
  render();
}
// 지금 줄 선 사람들 (나 포함, 줄 선 순서). 휴대폰·김제빵 대결 중·탁구대에 선 사람은 빼고
// 탁구대에서 모으는 방장(rq.g)도 넣음: 혼자면 home(그 탁구대로 오게) · 2~3명이면 짝 정하기 차례만(only) — 그 탁구대는 rmRules ①
function queue() {
  const myId = plazaApi.myId?.();
  const q = [];
  const homeOf = (id, seat) => {
    const st = seat && plazaApi.table?.(seat.t);
    if (!st || st.host?.id !== id && !(st.host?.me && id === myId)) return null; // 방장만
    return st.n <= 1 ? { home: { t: seat.t, s: seat.s } } : { only: true };
  };
  if (rm.st === 'wait' && myId) {
    const h = rm.home ? homeOf(myId, plazaApi.seat?.()) : {};
    if (h) q.push({ id: myId, p: rm.pref, at: rm.at, ok: rm.ok, h: document.hidden, pid: account.loggedIn ? account.player?.id ?? null : null, me: true, ...h });
  }
  for (const p of plazaApi.people?.().values() ?? []) {
    if (!p.rq?.p || p.mob || p.kim || (p.seat && !p.rq.g)) continue;
    const h = p.rq.g ? homeOf(p.id, p.seat) : {};
    if (h) q.push({ id: p.id, p: p.rq.p, at: p.rq.at, ok: p.rq.k, h: !!p.rq.h, pid: p.pid, ...h });
  }
  return q.sort(byAt);
}
function countWait(q = queue()) {
  const n = q.filter((x) => !x.only).length;
  if (n === rm.wait) return;
  rm.wait = n;
  const b = el.querySelector('.rm-who');
  if (b) b.innerHTML = whoTxt();
}
// 실력 (SQL 62 pingpong_rm_skill, 0~1): 짝 정하는 PC만 서버에 물어봄. 손님·모르는 사람은 0.5(중간)
const skill = new Map(); // pid → { v, t }
let skillAsk = 0;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const skillOf = (x) => (x.pid && skill.get(String(x.pid))?.v) ?? 0.5;
function askSkill(q) {
  const now = Date.now();
  if (now - skillAsk < 3000) return;
  const ids = q.map((x) => x.pid && String(x.pid)).filter((id) => id && UUID.test(id) && !(now - (skill.get(id)?.t || 0) < 180000)).slice(0, 8);
  if (!ids.length) return;
  skillAsk = now;
  rmSkill(ids).then((r) => { const t = Date.now(); for (const id of ids) { const v = r?.[id]; skill.set(id, { v: typeof v === 'number' && v >= 0 && v <= 1 ? v : 0.5, t }); } });
}
// 줄 맨 앞 PC만 짝을 정한다 — 뒤로 숨은 탭은 건너뜀(브라우저가 숨은 탭 타이머를 늦춰서). 모두 숨었으면 맨 앞
function decide() {
  if (rm.st !== 'wait' || !plazaApi.connected?.()) return;
  const q = queue();
  countWait(q);
  if (!(q.find((x) => !x.h) || q[0])?.me) return;
  askSkill(q);
  const now = Date.now();
  const line = q.filter((x) => !x.only && !((recent.get(x.id) || 0) > now)).map((x) => ({ id: x.id, at: x.at, ok: x.ok, sk: skillOf(x), home: x.home }));
  const ppl = plazaApi.people?.();
  const tables = (plazaApi.tables?.() || []).map((st, t) => {
    if ((recentT.get(t) || 0) > now) return { free: false, gather: null }; // 방금 정한 탁구대 (예약이 오기 전)
    const h = st.host, g = h && (h.me ? (rm.home?.t === t && rm.st === 'wait' ? rm.at : null) : (ppl?.get(h.id)?.rq?.g ? ppl.get(h.id).rq.at : null));
    const ok = !st.busy && !st.soon && !st.kim && !st.rsv;
    return { free: ok && !st.n, gather: ok && g != null && st.n >= 2 && st.n < 4 ? { at: g, seats: st.seats.map((p) => p?.id ?? null) } : null };
  });
  const res = decidePairs(line, tables);
  if (!res) return;
  const m = { k: 'rmm', t: res.t, p: res.p, at: now };
  for (const id of res.add) recent.set(id, now + 10000);
  recentT.set(res.t, now + 3000);
  plazaApi.send?.(m);
  const me = plazaApi.myId?.();
  if (res.add.includes(me)) accept(m);
  else if (res.p.includes(me)) gathered(m);
}
// 짝이 정해짐 → 자리 예약 + '매칭 성공!'. 0칸 사람이 방장(자리 시각이 가장 이름)
function accept(m) {
  const me = plazaApi.myId?.(), i = m.p.indexOf(me);
  if (i < 0) return;
  const ppl = plazaApi.people?.(), nick = (id) => ppl?.get(id)?.nick || '?';
  const side = (s) => (s < 2 ? 0 : 1);
  const opp = [0, 1, 2, 3].filter((s) => side(s) !== side(i) && m.p[s]);
  const mate = [0, 1, 2, 3].find((s) => s !== i && side(s) === side(i) && m.p[s]);
  rm.rsv = { t: m.t, s: i, at: m.at + i };
  hitStart({ t: m.t + 1, mode: m.p.filter(Boolean).length === 2 ? '1v1' : '2v2', vs: opp.map((s) => nick(m.p[s])).join('·') + (mate != null ? ` (우리 팀 ${nick(m.p[mate])})` : ''), ids: m.p.filter((id) => id && id !== me), mAt: m.at });
}
// 이동 직전 확인: 같은 판 사람이 모두 이 탁구대를 예약했나 (짝 정하기가 두 PC에서 겹쳐 한 사람이 다른 매칭으로 갔을 때)
// 같은 탁구대를 다른 매칭이 잡았으면 늦게 정해진 쪽이 물러남
function matchOk() {
  const f = rm.found, r = rm.rsv, ppl = plazaApi.people?.();
  if (!f?.ids || !r || !ppl) return true;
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
function onMatchMsg(m, from) {
  if (!from?.rq) return; // 줄에 선 사람이 보낸 것만 (보낸 뒤 바로 예약 상태가 될 수 있음)
  if (!Array.isArray(m.p) || m.p.length !== 4 || !m.p.every((id) => id === null || (typeof id === 'string' && id.length <= 16))) return;
  const ids = m.p.filter(Boolean);
  if (ids.length < 2 || new Set(ids).size !== ids.length || !ids.includes(plazaApi.myId?.())) return;
  if (!Number.isInteger(m.t) || m.t < 0 || m.t >= NT || !fin(m.at)) return;
  if (ids.length !== 2 && ids.length !== 4) return;
  const seat = plazaApi.seat?.(), me = plazaApi.myId?.();
  if (seat?.t === m.t && m.p[seat.s] === me) { gathered(m); return; } // 내 탁구대로 사람이 옴
  if (rm.st === 'wait' && !rm.home) accept({ t: m.t, p: m.p, at: m.at });
}
// 🏓 탁구대에서 모으기: 짝이 정해짐 → 서 있던 사람은 모두 바로 준비 완료 (새로 온 사람이 GO에 서면 바로 시작)
function gathered(m) {
  plazaApi.setReady?.();
  const seats = plazaApi.table?.(m.t)?.seats || [];
  const n = m.p.filter((id) => id && !seats.some((p) => p?.id === id)).length; // 새로 오는 사람 수
  if (rm.home?.t === m.t) { rm.st = 'idle'; rm.home = null; rm.regather = { t: m.t }; render(); plazaApi.sendInfo?.(); } // 연결 못 하면 다시 모음 (roomEnd)
  playCountdown('found');
  hud.toast(`🔀 랜덤으로 ${n > 0 ? n + '명을 ' : ''}찾았어요! 곧 와요 (준비 완료로 바꿨어요)`, 3200);
}
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
function cleanRq(v) {
  if (!v || typeof v !== 'object') return null;
  if (v.r) { const r = v.r; return Number.isInteger(r.t) && r.t >= 0 && r.t < NT && Number.isInteger(r.s) && r.s >= 0 && r.s < 4 && fin(r.at) ? { r: { t: r.t, s: r.s, at: r.at } } : null; }
  return PREF_KEYS.includes(v.p) && fin(v.at) ? { p: v.p, at: v.at, k: Number.isInteger(v.k) ? v.k & (OK1 | OK2) : 0, h: v.h ? 1 : 0, g: v.g ? 1 : 0 } : null;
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
  key: 'rq', // 광장 상태 메시지의 칸 이름 (바꾸지 않기)
  state: () => (rm.st === 'wait' ? { p: rm.pref, at: rm.at, k: rm.ok, ...(document.hidden ? { h: 1 } : {}), ...(rm.home ? { g: 1 } : {}) } : (rm.st === 'hit' || rm.st === 'go') && rm.rsv ? { r: rm.rsv } : null),
  clean: cleanRq,
  msgKind: 'rmm',
  onMsg: onMatchMsg,
  reserve: (p) => (p ? p.rq?.r ?? null : rm.st === 'hit' || rm.st === 'go' ? rm.rsv : null), // 예약된 자리 (ui/plaza.js tableState)
  beforeSit: () => {
    if (rm.st === 'hit' || rm.st === 'go') return '🔀 곧 매칭된 탁구대로 이동해요';
    if (rm.st === 'wait') stop(rm.home ? '자리를 옮겨서 랜덤으로 모으기를 껐어요' : '탁구대에 직접 서서 랜덤 매칭을 껐어요');
    return '';
  },
  // 🏓 탁구대 자리 판: 방장만 '🔀 랜덤으로 모으기'(누르면 '모으기 취소'), 다른 사람은 모으는 중이라는 글
  panelExtra: (st) => {
    if (IS_MOBILE || !st || st.busy || st.soon) return '';
    const mine = rm.home?.t === st.t && rm.st === 'wait';
    if (st.host?.me) {
      if (mine) return '<button class="small" data-pzt="ad:randomMatch:gather">🔀 모으기 취소</button>';
      if (st.n < 4 && !st.kim && !st.rsv && rm.st !== 'hit') return '<button class="small" data-pzt="ad:randomMatch:gather">🔀 랜덤으로 모으기</button>';
      return '';
    }
    return gatheringAt(st) ? `<small class="pzt-kimtip">🔀 방장이 랜덤으로 ${4 - st.n}명 더 모으는 중 · 다 모이면 바로 시작해요</small>` : '';
  },
  // 경기 끝 자리 판: '🔁 한 판 더' 옆에 '🔀 다시 랜덤' → 탁구대에서 내려와 바로 랜덤 매칭
  afterBtn: (st, after) => (after && !IS_MOBILE && rm.st === 'idle' ? '<button class="big rm-again" data-pzt="ad:randomMatch:again">🔀 다시 랜덤</button>' : ''),
  panelClick: (k, st) => {
    if (k === 'again') { if (rm.st === 'idle') { plazaApi.stepOff?.(); start(); } return; }
    if (k !== 'gather' || !st?.host?.me) return;
    if (rm.home) stop(); else if (rm.st === 'idle') startGather(st.t);
  },
  longAfk: (t) => !!gatheringAt(plazaApi.table?.(t)), // 모으는 탁구대는 자리 비움 2분
  noAfk: (t) => rm.st !== 'idle' && rm.home?.t === t, // 모으는 방장 자신은 자리 비움 없음 (기다리는 건 자리를 비운 게 아님 — 2분 움직임 없으면 랜덤 매칭이 먼저 끔)
  // 랜덤으로 온 판이 '상대와 연결하지 못했어요'(ui/room.js timeout)로 끝나면 바로 다시 줄 섬
  roomEnd: (r, why) => {
    const rg = rm.regather;
    rm.regather = null;
    // 모아서 연 판이 '상대와 연결하지 못했어요'면 방장은 다시 모으기 (온 사람은 아래에서 다시 줄 섬)
    if (rg && rg.t === r.pt && why === 'timeout' && rm.st === 'idle' && plazaApi.seat?.()?.t === rg.t && plazaApi.table?.(rg.t)?.host?.me) {
      rm.home = { t: rg.t }; start(true); hud.toast('상대와 연결하지 못해서 다시 랜덤으로 모아요', 2800); return;
    }
    const pl = rm.placed;
    if (!pl || r.pt !== pl.t) return;
    rm.placed = null;
    if (why !== 'timeout' || rm.st !== 'idle') return;
    if (plazaApi.seat?.()?.t === pl.t) plazaApi.stepOff?.();
    start(true); hud.toast('상대와 연결하지 못해서 다시 랜덤 매칭을 기다려요', 2800);
  },
});
// 모으기가 아직 이어지나 — 내려왔거나·방장이 아니거나·다 찼거나·경기가 시작되면 끝
function homeOk() {
  const seat = plazaApi.seat?.(), h = homeInfo();
  if (!seat || seat.t !== rm.home.t || !h) { stop('탁구대에서 내려와서 랜덤으로 모으기를 껐어요'); return false; }
  if (!h.st.host?.me) { stop('방장이 아니라서 랜덤으로 모으기를 껐어요'); return false; }
  if (h.st.busy || h.st.soon || h.st.kim) { stop(' '); return false; }
  if (h.st.n >= 4) { stop('자리가 다 차서 랜덤으로 모으기를 마쳤어요'); return false; }
  if (`${h.alone}:${h.need}` !== rm.homeKey) render(); // 혼자 ↔ 여럿 바뀌면 카드 글·칩
  return true;
}
// 이 탁구대 방장이 랜덤으로 모으는 중인가
function gatheringAt(st) {
  const h = st?.host;
  if (!h) return false;
  if (h.me) return rm.st === 'wait' && rm.home?.t === st.t;
  return !!plazaApi.people?.().get(h.id)?.rq?.g;
}
document.addEventListener('visibilitychange', () => { if (rm.st === 'wait') plazaApi.sendInfo?.(); }); // 숨은 탭은 짝 정하는 역할을 넘김

// 짝 메시지를 놓쳐도(경기 뒤 광장 채널에 다시 들어가는 순간 등) 내 탁구대에 랜덤 예약이 보이면 '찾았어요'와 똑같이
// (랜덤 예약은 빈 탁구대·모으는 탁구대에만 생기니, 내가 서 있는 탁구대에 생겼다면 모으기로 온 사람)
let rsvSeen = '';
function rsvCheck() {
  const seat = plazaApi.seat?.(), st = seat && rm.st !== 'hit' ? plazaApi.table?.(seat.t) : null;
  const key = st?.rsv && !st.busy ? st.owners.filter((p) => p.rsv).map((p) => p.id).join() : '';
  if (key === rsvSeen) return;
  rsvSeen = key;
  if (!key) return;
  const sent = rm.home?.t === seat.t;
  if (sent) { rm.st = 'idle'; rm.home = null; rm.regather = { t: seat.t }; render(); plazaApi.sendInfo?.(); }
  if (sent || !plazaApi.isReady?.()) { plazaApi.setReady?.(); playCountdown('found'); hud.toast('🔀 랜덤으로 사람을 찾았어요! 곧 와요 (준비 완료로 바꿨어요)', 3200); }
}
setInterval(() => {
  rsvCheck();
  if (rm.regather && plazaApi.inGame?.()) rm.regather = null;
  if (rm.st === 'wait') {
    if (game) { stop('경기를 시작해서 랜덤 매칭을 껐어요'); return; }
    // 2분 자리 비움 (09시 중엔 덮개 안 게임 입력이 여기 안 잡혀서 빼고 셈)
    if (document.body.classList.contains('cover-on')) rm.lastAct = Date.now();
    else if (Date.now() - rm.lastAct > AFK_MS) { stop('2분 동안 움직임이 없어서 랜덤 매칭에서 빠졌어요'); return; }
    if (rm.home && !homeOk()) return;
    refreshOk();
    decide();
  }
  // 순간이동했는데 경기가 안 시작되면 (상대가 안 옴) → 내려와서 다시 줄 서기
  if (rm.placed && rm.st === 'idle') {
    if (plazaApi.inGame?.()) rm.placed = null;
    else if (plazaApi.busy?.()) { /* 경기 채널에 들어가는 중 — 안 되면 roomEnd */ }
    else if (Date.now() - rm.placed.at > PLACE_WAIT) {
      const t = rm.placed.t; rm.placed = null;
      if (plazaApi.seat?.()?.t === t) { plazaApi.stepOff?.(); start(true); hud.toast('상대가 오지 않아서 다시 랜덤 매칭을 기다려요', 2800); }
    }
  }
}, 500);
for (const ev of ['pointerdown', 'keydown', 'wheel']) addEventListener(ev, () => { rm.lastAct = Date.now(); }, { capture: true, passive: true });

el.addEventListener('click', (e) => {
  e.stopPropagation();
  const a = e.target.closest('[data-a]')?.dataset.a, p = e.target.closest('[data-p]')?.dataset.p;
  if (a === 'go') goBtn();
  else if (a === 'stop') stop();
  else if (p) { rm.pref = p; rm.ok = okNow(p, waited()); playUI('click'); render(); plazaApi.sendInfo?.(); }
});
el.addEventListener('pointerdown', (e) => e.stopPropagation()); // 광장 바닥 클릭(걷기)으로 새지 않게

// 보이기: 광장 화면 · 낚시 중 · 09시 덮개 위. 경기·대기 화면에선 숨김
const plazaOn = (lobby) => lobby && lobby.classList.contains('plaza-on') && !lobby.classList.contains('hidden') && !document.body.classList.contains('intro');
function vis() {
  const lobby = document.getElementById('lobby');
  const on = IS_MOBILE ? !document.body.classList.contains('fishing-on') && plazaOn(lobby) : document.body.classList.contains('cover-on') || plazaOn(lobby);
  el.classList.toggle('hidden', !on);
  document.body.classList.toggle('rm-shown', on && !IS_MOBILE);
}
setInterval(vis, 300);
vis();
render();

// 시안 확인용 (1단계): __smash.rm.demo('wait' | 'hit' | 'idle')
export const rmDebug = {
  rm, decide, skill, recent, queue, matchOk, // 점검용 (짝 정하기를 바로 한 번 · 실력 바꾸기)
  demo(st = 'hit', o = {}) {
    if (st === 'wait') { rm.st = 'wait'; rm.since = performance.now() - (o.sec ?? 42) * 1000; rm.wait = o.n ?? 3; if (o.freeze) clearInterval(tick); }
    else if (st === 'hit') { // o.el: 성공 뒤 몇 초인 모습으로 (스크린샷용, freeze와 같이)
      hitStart({ t: o.t ?? 2, mode: o.mode ?? '1v1', vs: o.vs ?? '김철수' });
      if (o.el != null) rm.found.at = performance.now() - o.el * 1000;
      if (o.freeze) rm.found.frozen = true;
    }
    else rm.st = 'idle';
    render();
  },
};
