// 🎬 챌린지의 시작과 끝 (docs/dev/kimch.md 4장, 기획 = stealth-fishing.md 9장 4단계). 광장 쪽 연출만, 내 화면에만(소식 0건)
//  menu = 고르는 창: 카메라가 김제빵에게, 김제빵은 손을 멈추고 나를 봄
//  take = 골랐음: 반죽을 내려놓고 프라이팬을 집음 → (그 뒤 💡 불 꺼짐은 ui/plazaBubble.js)
//  back = 💡 불이 꺼졌다 켜지며 돌아옴: 탁구대 앞에서 한마디 → 프라이팬을 내려놓고 다시 반죽. 9·10단계는 광장이 밤이었다가 밝아짐
//  카메라는 광장의 camera() 갈고리로만. 시각은 진짜 시계. 아무 키·누르기로 넘김
import { SOLO } from '../../solo/flag.js'; // 광장이 없으면 연출 없이 바로
import { PLAZA } from '../../arena-plaza.js';
import { skyHold } from '../../plazaSky.js';
import { plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { matchWaveDebug } from '../../ui/plazaBubble.js';
import { curScreen } from '../../ui/screen.js';
import { night } from '../stealth/night.js';
import { prog, save } from './progress.js';
import { say } from './ui.js';

const now = () => performance.now() / 1000, K = PLAZA.kim.chef, wide = () => innerWidth > innerHeight * 1.25 && innerWidth > 900;
// ⚙️ 초. take = 프라이팬 집기 [처음, 다음부터] · hold = 집은 뒤 잠깐 · dark = 밤인 채로 가만히 · line = 한마디 · put = 내려놓기 · stay = 처음엔 내려놓는 것까지 봄
const T = { take: [1.5, 0.9], hold: 0.15, dark: 0.9, line: 2.5, put: 1.3, stay: [1.1, 0], dawn: 3 };
const POS = [K[0] - 2.35, 1.5, K[1] + 0.75], LOOK = [K[0], 0.92, K[1]], RIGHT = [0.304, 0.953]; // 카메라에서 본 오른쪽 (창이 뜨는 쪽)

// ── 돌아와서 하는 말 ──
const WIN = ['오늘은 제가 졌네요. 빵이나 다시 구워야겠어요.', '많이 느셨네요. 저도 반죽하면서 연습할게요.', '졌지만 재미있었어요. 또 오세요.'];
const LOSE = ['아쉬워 마세요. 빵도 한 번에 안 부풀어요.', '다음엔 더 잘하실 거예요. 기다릴게요.', '괜찮아요. 반죽도 여러 번 치대야 맛있어요.'];
const ODD = { 9: ['일찍 오셨네요. 저는 방금 출근했어요.', '어젯밤이요? 저는 일찍 잤는데요.'], 10: ['접시가 하나 깨져 있네요. 혹시 보셨어요?', '오늘따라 빵이 하나 많네요. 이상하다.'] }; // [이김, 짐] 낮의 김제빵은 아무것도 모름
export const lineOf = (r) => (r.kind === 'lesson' ? '배운 건 금방 손에 익어요. 또 오세요.' : ODD[r.n]?.[r.win ? 0 : 1] || (r.win ? WIN : LOSE)[r.n % 3]);

let phase = '', t0 = 0, done = null, back = null; // phase = '' · menu · take · back
const duel = (d) => plazaApi.view?.setKimDuel(d), body = (on) => document.body.classList.toggle('trip-on', on); // trip-on = 광장 단추 숨김 (home.css)
const first = (k) => { const s = prog().seen; if (s[k]) return false; s[k] = 1; save(); return true; };

/* 고르는 창이 뜸. quit = 창을 닫아야 할 때(빠른 매치가 잡힘 등) 부름 */
let quit = null;
export function kimMenu(onQuit) { if (SOLO || !plazaApi.view) return; phase = 'menu'; quit = onQuit; t0 = now(); duel({ kind: 'look' }); body(true); }
/* 골랐음 → 프라이팬을 들면 끝나는 약속 (true = 이어서 시작, false = 중간에 그만둠) */
export function kimTake() {
  if (phase !== 'menu') return Promise.resolve(true);
  const sec = T.take[first('cutIn') ? 0 : 1]; phase = 'take'; t0 = now(); duel({ kind: 'take', t0, sec });
  return new Promise((ok) => { done = { at: t0 + sec + T.hold, ok }; });
}
/* 경기 화면으로 넘어갔거나 창을 닫음 */
export function kimOff() { const d = done; done = null; phase = ''; quit = null; duel(null); body(false); d?.ok(false); }
/* 광장으로 돌아가기 직전 (경기를 끝내고). r = { kind, n, win, dark } */
export function kimBack(r) {
  if (SOLO || !plazaApi.view) return;
  phase = 'back'; t0 = now(); back = { ...r, at: 0, step: 0, stay: T.stay[first('cutOut') ? 0 : 1] }; body(true);
  duel({ kind: 'pan', t0, sec: 1 }); if (r.dark) { skyHold('ops'); night(true); } // 광장이 보이기 전이라 바로 밤
}
function endBack(quick) {
  const b = back; if (!b) return; back = null; phase = ''; say(''); body(false);
  if (b.dark && b.step < 2) night(false, quick ? 1.5 : T.dawn);
  if (b.step < 3) duel({ kind: 'put', t0: now(), sec: T.put });
}
function frame() {
  if (phase && curScreen !== 'lobby') { stop(); return; }
  const t = now();
  if (phase === 'take' && done && t >= done.at) { const d = done; done = null; d.ok(true); return; }
  if (phase !== 'back') return;
  const b = back, w = matchWaveDebug();
  if (!b.at) { if (w.on ? w.q > 0.62 : t - t0 > 0.4) b.at = t; else return; } // 고리가 김제빵을 지나간 뒤부터
  if (b.skip && !w.on) { endBack(true); return; }
  const u = t - b.at - (b.dark ? T.dark : 0);
  if (b.step < 1 && u >= 0) { b.step = 1; say(lineOf(b)); duel({ kind: 'pan', t0: t, sec: 1, mood: b.kind === 'lesson' ? '' : b.win ? 'bow' : 'proud' }); if (b.dark) { b.step = 2; night(false, T.dawn); } }
  if (b.step < 3 && u >= T.line) { b.step = 3; duel({ kind: 'put', t0: t, sec: T.put }); }
  if (u >= T.line + b.stay) endBack();
}
function stop() { if (phase === 'menu') { const q = quit; kimOff(); q?.(); } else if (phase === 'take') { const q = quit; kimOff(); q?.(); } else if (phase === 'back') endBack(true); }

/* 넘기기: 처음 0.35초는 누르고 있던 글쇠로 넘어가지 않게 */
const skip = () => { if (now() - t0 < 0.35) return; if (phase === 'take' && done) { done.at = 0; } else if (back) back.skip = true; };
const live = () => phase === 'take' || phase === 'back';
addEventListener('keydown', (e) => { if (!live() || /^F\d+$/.test(e.code) || e.ctrlKey || e.metaKey) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) skip(); }, true);
addEventListener('pointerdown', () => { if (live()) skip(); }, true);

registerAddon({
  id: 'kimCut', order: 70, frame, hidden: () => { if (phase === 'menu' || phase === 'take') stop(); else if (back && now() - t0 > 1) endBack(true); }, yieldTo: stop,
  camera() {
    if (!phase) return null;
    const s = phase === 'menu' && wide() ? 0.95 : 0; // 창이 오른쪽에 뜨는 동안 김제빵은 왼쪽에
    return { pos: POS, look: [LOOK[0] + RIGHT[0] * s, LOOK[1], LOOK[2] + RIGHT[1] * s], rate: 5, dur: 0.8, now: phase === 'back' };
  },
  nearE: () => !!phase, noKeys: () => !!phase, noWalk: () => !!phase, noBubble: () => !!phase,
});
if (import.meta.env.DEV) window.__kimCut = { get phase() { return phase; }, get back() { return back; } };
