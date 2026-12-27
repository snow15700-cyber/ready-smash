// 📲 앱 설치 = 바탕화면·홈 화면 바로가기 (docs/dev/plaza.md 10-3 ③, 사용자 확정 12/1)
//  · 광장 왼쪽 위 알약 줄(🔊 · ⛶ 옆) '📱 설치' 단추
//    - 크롬·엣지·안드로이드: 브라우저가 '설치할 수 있어요'(beforeinstallprompt)라고 알려 줄 때만 보임 → 누르면 브라우저 설치 창
//    - 아이폰·아이패드(사파리): 설치 창이 없어서 누르면 '공유 → 홈 화면에 추가' 안내 창
//    - 이미 설치한 앱 창에서 열었거나, 설치를 끝냈으면 숨김
//  · 광장에 들어올 때마다(페이지를 열 때마다) 단추 밑에 말풍선 '📲 이 단추로 바탕화면에 설치하면…' 5초 (다른 창이 닫힌 뒤)
//  · 설치 정보는 public/manifest.webmanifest + public/icons/ ('빠른 매치' 단추 모양, scripts/app-icon.cjs)
import { $ } from './state.js';
import { playUI } from '../audio.js';
import { hud } from './hud.js';
import { registerAddon } from './plazaAddons.js';
import { watchIcons } from '../emojiIcons.js';

const btn = $('pz-install'), tip = $('pz-install-tip');
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; // 설치한 앱 창에서 열었음
const isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let prompt = null; // 브라우저가 준 설치 창 (한 번 쓰면 끝)
let installed = standalone();

function paint() { btn?.classList.toggle('hidden', installed || !(prompt || isIOS)); }
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; paint(); }); // 브라우저 기본 띠 대신 우리 단추로
addEventListener('appinstalled', () => { installed = true; prompt = null; paint(); hideTip(); hud.toast('📲 설치 끝! 이제 바탕화면 🏓 아이콘으로 바로 들어와요', 3200); });

let iosBox = null;
function iosGuide() {
  iosBox?.remove();
  iosBox = document.createElement('div');
  iosBox.className = 'howto-pop gx pz-install-pop';
  iosBox.innerHTML = `<div class="howto">
    <b class="howto-title">📱 홈 화면에 추가하기</b>
    <ol class="pz-install-steps"><li>아래(아이패드는 위)의 <b>공유</b> 단추 <span class="share"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="m16 6-4-4-4 4"/><path d="M12 2v13"/></svg></span>를 눌러요</li><li><b>'홈 화면에 추가'</b>를 골라요</li><li>오른쪽 위 <b>'추가'</b>를 누르면 끝!</li></ol>
    <p class="pz-install-sub">홈 화면의 🏓 아이콘으로 링크 없이 바로 들어와요</p>
    <button class="big pz-install-ok">알겠어요</button></div>`;
  document.body.appendChild(iosBox); watchIcons(iosBox);
  iosBox.addEventListener('pointerdown', (e) => e.stopPropagation());
  iosBox.querySelector('.pz-install-ok').onclick = () => { playUI('click'); iosBox.remove(); iosBox = null; };
}
async function install() {
  hideTip();
  if (prompt) {
    const p = prompt;
    prompt = null; // 설치 창은 한 번만 쓸 수 있음 (취소하면 브라우저가 나중에 다시 줌)
    paint();
    try { await p.prompt(); const r = await p.userChoice; if (r?.outcome !== 'accepted') hud.toast('언제든 📱 단추로 다시 설치할 수 있어요', 2200); } catch {}
    return;
  }
  if (isIOS) { iosGuide(); return; }
  hud.toast('브라우저 주소창 오른쪽의 설치 아이콘이나 메뉴(⋮)의 \'앱 설치\'로 설치해요', 3200);
}
if (tip && matchMedia('(pointer: coarse)').matches) tip.innerHTML = '이 단추로 <b>홈 화면에 추가</b>하면<br>링크 없이 아이콘으로 바로 들어와요!'; // 휴대폰은 '홈 화면'
if (btn) {
  btn.addEventListener('pointerdown', (e) => e.stopPropagation()); // 광장 걷기로 안 넘어가게
  btn.addEventListener('click', (e) => { e.stopPropagation(); playUI('click'); install(); btn.blur(); });
  paint();
}

// 들어올 때마다 말풍선 5초 (페이지마다 한 번 · 다른 창이 다 닫히고 광장이 보인 뒤 1.5초)
let tipDone = installed, seenAt = 0, tipT = 0;
const t0 = performance.now();
function hideTip() { tip?.classList.add('hidden'); clearTimeout(tipT); }
function frame() {
  if (tipDone || !btn || !tip) return;
  if (btn.classList.contains('hidden')) { if (performance.now() - t0 > 60000) tipDone = true; return; } // 설치 창 알림이 늦게 올 수도 있어서 1분까지 기다림
  if (document.querySelector('.howto-pop:not(.hidden)')) { seenAt = 0; return; }
  const now = performance.now();
  if (!seenAt) seenAt = now;
  if (now - seenAt < 1500) return;
  tipDone = true;
  tip.classList.remove('hidden');
  tipT = setTimeout(hideTip, 5000);
}
registerAddon({ id: 'installTip', order: 61, frame, hidden: hideTip });

export const installDebug = { get prompt() { return prompt; }, get installed() { return installed; }, fakePrompt() { prompt = { prompt: async () => {}, userChoice: Promise.resolve({ outcome: 'accepted' }) }; paint(); }, tipAgain() { tipDone = false; seenAt = 0; }, iosGuide };
