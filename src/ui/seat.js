// 🪑 중복 접속 막기: 같은 아이디는 나중에 켠 화면만 남는다 (docs/dev/accounts.md 1-2, 서버 SQL 151)
//  · 로그인되면 이 화면이 '자리'를 가져가고(서버), 같은 아이디 채널로 "자리 바뀜"을 알림
//  · 알림은 '서버에 물어봐라'는 신호일 뿐 — 멈출지는 서버 대답(taken)으로만 정함 (가짜 알림으로 남을 못 멈추게)
//  · 멈출 때는 가벼운 /elsewhere.html로 옮겨 감 → 소리·3D·통신·덮개가 통째로 꺼짐. [여기서 이어하기] = 게임을 다시 켜기 = 자리 가져오기
//  · 사람과 하는 경기·🐋 대어잡이 중이면 끝난 뒤에 멈춤 (상대·동료에게 피해 안 가게)
//  · 게임 화면(index)만 — 📝 필기 노트·🚗 09시 따로 연 탭은 상관없음. 서버에 못 물어보면(인터넷·SQL 실행 전) 막지 않음
import { account, seatCall } from '../account.js';
import { joinSeat } from '../net.js';
import { bfAtSea } from '../games/bigfish/plazaCrew.js';
import { hud } from './hud.js';
import { room } from './room.js';

const ID = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
const CHECK_MS = 60000; // 알림을 놓쳤을 때를 위해 가끔 물어보기
const HINT_GAP = 2000; // 알림이 몰려와도 이 간격으로만 물어보기
const AFTER_MS = 6000; // 경기·대어잡이가 끝난 뒤 결과가 저장될 틈

let pid = null, link = null, held = false, asking = false, lastAsk = 0, wantAsk = false, lost = false, freeAt = 0, gone = false;

const busy = () => !!room || bfAtSea();

async function ask() {
  if (asking || lost || pid == null) return;
  asking = true; wantAsk = false; lastAsk = Date.now();
  const who = pid, take = !held;
  const r = await seatCall(ID, take);
  asking = false;
  if (who !== pid) return; // 그사이 로그아웃·다른 계정
  if (r.status === 'taken') lose();
  else if (take && r.status === 'ok') { held = true; hello(); }
}
const hello = () => { if (held) link?.send({ k: 'seat', s: ID }); };

function lose() {
  lost = true;
  freeAt = busy() ? 0 : Date.now();
  if (!freeAt) hud.toast('다른 곳에서 접속했어요. 이번 판이 끝나면 여기는 멈춰요', 4000);
}

function tick() {
  if (gone) return;
  const now = account.loggedIn ? account.player?.id ?? null : null;
  if (now !== pid) {
    link?.leave(); link = null;
    pid = now; held = false; lost = false; wantAsk = false;
    if (pid != null) {
      // 채널에 막 붙었을 때도 알림: 자리를 먼저 가져온 뒤 붙었으면 그때 처음 전해짐
      link = joinSeat(pid, hello, (m) => { if (m?.k === 'seat' && m.s !== ID) wantAsk = true; });
      ask();
    }
    return;
  }
  if (pid == null) return;
  if (lost) {
    if (busy()) { freeAt = 0; return; }
    if (!freeAt) freeAt = Date.now() + AFTER_MS;
    if (Date.now() >= freeAt) { gone = true; location.replace('/elsewhere.html' + location.search); }
    return;
  }
  const since = Date.now() - lastAsk;
  if ((wantAsk && since > HINT_GAP) || since > CHECK_MS) ask();
}
setInterval(tick, 500);
// 잠들었던 노트북·뒤로 가 있던 휴대폰이 돌아오면 바로 확인
document.addEventListener('visibilitychange', () => { if (!document.hidden) wantAsk = true; });
