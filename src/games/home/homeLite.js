// 🪶 내 집·마을 아끼기 (graphics.md 5-5장): 선명도 상한 1.5배 · 집 그림자는 움직일 때만 · 느리면 저절로 낮추기. ?save=0 = 예전처럼(비교용)
// 낮춘 단계는 이 화면만 따로 기억(smash-lite-home) → 집이 무거워도 광장 화질은 안 내려감. 실제 단계 = 광장 단계와 둘 중 더 가벼운 쪽
// ⚙️ 설정에서 고사양(0)을 고르면 이쪽도 처음부터. 마을 그림자는 원래 때가 바뀔 때만 다시 그림(village/sky.js)
import { lite } from '../../plazaLook.js';
import { hold, pmark } from '../../perfProbe.js';

const Q = new URLSearchParams(location.search), KEY = 'smash-lite-home', FORCED = /^[0-4]$/.test(Q.get('lite') || '');
export const SAVE = Q.get('save') !== '0';
let own = 0; try { own = FORCED || !SAVE ? 0 : Math.min(4, Math.max(0, parseInt(localStorage.getItem(KEY), 10) || 0)); } catch { /* 저장이 막힌 브라우저 */ }
export const homeStep = () => Math.max(lite.step, own);
// 단계별 값은 광장(plazaLook.js pxRatio·shadowSize)과 같음
const ratioAt = (s) => { const base = Math.min(devicePixelRatio || 1, 1.5); return base <= 1 || s < 2 ? base : s >= 3 ? 1 : Math.min(1.2, Math.max(1, base * 0.8)); };
const shadowAt = (s) => (s >= 4 ? 512 : s >= 1 ? 1024 : 2048);
export const homeRatio = () => (SAVE ? ratioAt(homeStep()) : Math.min(devicePixelRatio, 2));
export const homeShadow = () => (SAVE ? shadowAt(homeStep()) : 2048);

const subs = new Set(), tell = () => subs.forEach((f) => f());
export function onHomeStep(f) { if (!SAVE) return () => {}; subs.add(f); return () => subs.delete(f); }
addEventListener('smash-lite-change', () => { if (lite.step === 0 && own) { own = 0; try { localStorage.removeItem(KEY); } catch { /* */ } } tell(); });

/* 매 프레임: 2초씩 세 번 연달아 44fps 아래면 한 단계 (광장 liteGuard와 같은 방법, 툭 끊긴 몇 장은 뺌). 장소가 바뀌면 처음부터 다시 잼 */
const G = { place: '', last: 0, on0: 0, t0: 0, d: [], slow: 0 };
export function homeGuard(now, place) {
  if (!SAVE || FORCED || homeStep() >= 4) return;
  if (hold.on) { G.last = 0; return; }
  const dt = now - G.last; G.last = now;
  if (dt > 1.5 || place !== G.place) { Object.assign(G, { place, on0: now, t0: 0, d: [], slow: 0 }); return; }
  if (now - G.on0 < 3) return; // 막 들어온 직후(그림 준비)는 뺌
  if (!G.t0) { G.t0 = now; G.d = []; return; }
  G.d.push(dt); if (now - G.t0 < 2) return;
  const n = G.d.length, d = G.d.sort((a, b) => a - b).slice(0, Math.max(1, n - Math.max(2, Math.ceil(n * 0.05)))), fps = d.length / d.reduce((a, b) => a + b, 0);
  G.t0 = now; G.d = []; G.slow = fps < 44 ? G.slow + 1 : 0;
  if (G.slow < 3) return;
  G.slow = 0; G.t0 = 0; G.on0 = now;
  const was = [homeRatio(), homeShadow()].join(); own = homeStep();
  do own++; while (own < 4 && [homeRatio(), homeShadow()].join() === was);
  try { localStorage.setItem(KEY, String(own)); } catch { /* */ }
  pmark(`내 집·마을 화질을 ${own}단계로 낮춤 (${fps.toFixed(0)}fps)`); tell();
}

/* 그림자를 드리우는 것이 지난번 그림자 때와 달라졌을 때만 다시 그림: 크게 움직임·생김·사라짐 = 바로 · 숨쉬기 같은 작은 흔들림 = 1초에 8번까지 */
export function shadowKeeper(sun) {
  if (!SAVE) return { check() {}, force() {} };
  const sh = sun.shadow; sh.autoUpdate = false; sh.needsUpdate = true;
  const was = new Map(); let must = 3, at = -9, seen = 0;
  return {
    force() { must = 2; },
    check(scene, now) {
      let big = must > 0, small = false; const run = ++seen, list = [];
      scene.traverseVisible((o) => {
        if (!o.isMesh || !o.castShadow) return;
        const m = o.matrixWorld.elements, w = was.get(o); list.push(o);
        if (!w) { big = true; return; }
        w.run = run; if (big) return;
        for (let i = 0; i < 15; i++) { const d = Math.abs(m[i] - w.m[i]); if (d > (i < 12 ? 0.12 : 0.05)) { big = true; return; } if (d > 0.012) small = true; }
      });
      if (!big) for (const w of was.values()) if (w.run !== run) { big = true; break; } // 사라진 것
      if (!big && !(small && now - at > 0.12)) return;
      if (must > 0) must--;
      at = now; sh.needsUpdate = true; was.clear();
      for (const o of list) was.set(o, { run, m: o.matrixWorld.elements.slice() });
    },
  };
}
