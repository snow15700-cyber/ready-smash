import { account } from '../account.js';
import { TITLE_FX, titleText } from '../achievements.js';
import { seriesTitle } from '../titleColors.js';
import { createWorld } from '../scene.js';
import { SOLO } from '../solo/flag.js';
import { canWebGL2, showFatal, watchGL } from './crash.js';

// 치는 방법 창을 본 적 있는지 (처음 온 사람에게 한 번 자동으로 띄움). login.js가 불려 오는 순간 바로 쓰므로 여기에 둠 —
// screen.js에 있을 땐 서로 불러오는 순서 때문에 아직 없는 값이라 오류 → 모두 '원래 하던 사람'이 됐음 (12/23 고침)
export const HOWTO_KEY = 'smash-howto-seen';
export const $ = (id) => document.getElementById(id);
// 🛟 3D를 못 켜면 빈 화면 대신 안내 (HANDOVER L-15, ui/crash.js) — 안내를 띄운 뒤 그대로 멈춘다(throw)
function makeWorld() {
  const cv = $('c');
  if (!canWebGL2()) { showFatal('webgl2 없음'); throw new Error('WebGL2를 켤 수 없음'); }
  let w;
  try { w = createWorld(cv); } catch (e) { showFatal(e); throw e; }
  watchGL(cv);
  return w;
}
export const world = makeWorld();
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// 칭호 알약 (이름표 위. 보통 칭호는 모두 같은 남색 — 2v2 '다음에 칠 사람' 노란 강조와 겹치지 않게). id = 업적 id
// 금빛 칭호(GOLD_TITLES, 🤝 [드림팀])는 금색 + 반짝이 별 (style.css .tpill.gold)
// ❄️ 'last' = '퇴근 완료했습니다' (plaza.css .tpill.last)
const srPill = (s, text) => `<span class="tpill sr s${s.n}" style="--tc:${s.c.join(',')};--tg:${s.glow}">${esc(text)}</span>`; // 🎨 시리즈 칭호 = 색 글자
export const pillHtml = (id, text, off = false) => (off ? `<span class="tpill off">${esc(text)}</span>`
  : seriesTitle(text) ? srPill(seriesTitle(text), text)
  : TITLE_FX[id] === 'last' ? `<span class="tpill last"><i class="sn"></i><i class="cap"></i><span class="tx">${esc(text)}</span></span>`
  : ['snow', 'stars'].includes(TITLE_FX[id]) ? `<span class="tpill ${TITLE_FX[id]}">${esc(text)}</span>` // 🧭 숨은 단골들의 두 칭호
  : TITLE_FX[id] === 'gold'
  ? `<span class="tpill gold">${esc(text)}<i class="gs a">✦</i><i class="gs b">✦</i></span>`
  : `<span class="tpill">${esc(text)}</span>`);
export const tpill = (id, x) => (titleText(id, x) ? pillHtml(id, titleText(id, x)) : '');
export const myNemesis = () => account.player?.nemesis || null; // 천적 칭호에 들어갈 닉네임
// 휴대폰·태블릿(마우스 없음): 광장·혼자 하기·관전만, 사람 대결 탁구대 자리에는 못 선다. 주소에 ?mobile=1 이면 PC에서도 흉내.
// 갤럭시 등은 S펜 때문에 'any-pointer: fine'으로 나와서, 브라우저가 알려 주는 기기 종류(UA)도 함께 본다.
const UA = navigator.userAgent || '';
export const IS_MOBILE = new URLSearchParams(location.search).has('mobile')
  || navigator.userAgentData?.mobile === true
  || /Android|iPhone|iPad|iPod|Mobile|SamsungBrowser|KAKAOTALK|NAVER/i.test(UA)
  || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1) // 아이패드(데스크톱 모드)
  || (matchMedia('(pointer: coarse)').matches && !matchMedia('(hover: hover)').matches);
export const QUIET_M = IS_MOBILE && new URLSearchParams(location.search).get('hud') !== 'old'; // 🌙 휴대폰 조용한 모양 (?hud=old = 예전 모양)
if (IS_MOBILE) {
  document.body.classList.add('mobile');
  if (QUIET_M) document.documentElement.classList.add('quiet-m'); // 🌙 휴대폰 조용한 모양 (docs/dev/quiet-mobile.md)
}
// 🏓 탁구 입구의 손님은 이름을 안 적고 들어옴 → 이 탭 동안 '손님 37' (사람 대결에서 서로 구별되게)
let guestNick = '';
const guest = () => { if (!guestNick) { try { guestNick = sessionStorage.getItem('smash-guest-nick') || ''; } catch { /* 저장 안 됨 */ } guestNick ||= `손님 ${10 + ((Math.random() * 90) | 0)}`; try { sessionStorage.setItem('smash-guest-nick', guestNick); } catch { /* 저장 안 됨 */ } } return guestNick; };
export const myNick = () => account.nick || (SOLO ? guest() : '플레이어');
export const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// 여러 화면이 함께 바꾸는 것 (다른 파일에서는 setGame 등으로 바꾼다)
export let game = null;
export let match = null;
export let preview = null; // 꾸미기에서 입어 보는 중 { look } (null이면 로비 화면)
export const setGame = (g) => (game = g);
export const setMatch = (m) => (match = m);
export const setPreview = (p) => (preview = p);

