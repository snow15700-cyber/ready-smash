// 🚗 09시 계정 연동 (docs/dev/commute/move.md 8장, 12/27 사용자): 옛 09시 데이터를 한 번도 안 가져온 계정 = 메뉴에 빨간 '09시 계정 연동'
//  · 했는지는 서버만 앎(SQL 170). 아직 모르거나 서버에 함수가 없으면 표시 안 함 · 옛 09시를 안 해 본 사람은 '해 본 적 없어요'로 끔(이 브라우저, 닉네임마다)
//  · 옮기는 일은 그대로: 옛 사이트 → 이사 링크로 돌아옴 → 확인 창(games/commute/plazaCommute.js moveAsk)
import { account, commuteLinked, store } from '../account.js';
import { playUI } from '../audio.js';
import { hud } from './hud.js';

const UNTIL09_OLD = 'https://until09-5zhx.vercel.app/';
const SKIP = () => `smash-cm-nolink-${account.nick || ''}`;
let of = null, linked = null, box = null;

function ask() {
  const id = account.player?.id;
  if (!account.loggedIn || !id || of === id) return;
  of = id; linked = null;
  commuteLinked().then((r) => { if (of === id && r?.status === 'ok') linked = !!r.linked; }).catch(() => {});
}
export const cmLinked = () => { ask(); return account.loggedIn ? linked : null; }; // true 했음 · false 안 했음 · null 모름
export const cmLinkDue = () => cmLinked() === false && !store.get(SKIP());
export const cmLinkDone = () => { of = account.player?.id; linked = true; }; // 방금 연동함

const close = () => { box?.remove(); box = null; };
export function openCmLink() {
  if (!account.loggedIn) { hud.toast('로그인하면 연동할 수 있어요', 2200); return; }
  close();
  const again = cmLinked() === true;
  box = document.createElement('div');
  box.className = 'howto-pop gx cm-move cm-link';
  box.innerHTML = `<div class="howto" role="dialog" aria-label="09시 계정 연동">
    <b class="howto-title">09시 계정 연동</b>
    <p class="cm-move-sub">${again ? '이미 연동했어요. 옛 09시에서 더 모은 것이 있으면 다시 합칠 수 있어요.' : '옛 09시에서 모은 차와 반려동물, 기록을 가져와요. 크레딧은 코인으로 바뀌어요(최대 1,000코인).'}</p>
    <ol class="cm-steps">
      <li><b>연동하러 가기</b>를 누르면 옛 09시가 열려요</li>
      <li>옛 09시에서 <b>이사하기</b>, <b>수락하고 이사 가기</b>를 눌러요</li>
      <li>여기로 돌아오면 <b>연동하기</b>를 눌러요</li>
    </ol>
    <p class="cm-move-warn">옛 09시를 하던 기기의 같은 브라우저에서 눌러 주세요</p>
    <button type="button" class="big" data-a="go">연동하러 가기</button>
    <button type="button" class="cm-move-later" data-a="later">나중에</button>
    ${again ? '' : '<button type="button" class="cm-move-later" data-a="skip">옛 09시를 해 본 적 없어요</button>'}</div>`;
  box.addEventListener('click', (e) => {
    const a = e.target === box ? 'later' : e.target.closest('[data-a]')?.dataset.a;
    if (!a) return;
    playUI('click');
    if (a === 'go') { location.href = `${UNTIL09_OLD}?smash=${encodeURIComponent(location.origin)}`; return; }
    if (a === 'skip') { store.set(SKIP(), '1'); hud.toast('빨간 표시를 껐어요. 업데이트 창에서 언제든 연동할 수 있어요', 3000); }
    close();
  });
  document.body.appendChild(box);
}
