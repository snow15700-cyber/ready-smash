// 여러 파일이 같이 쓰는 작은 도우미 함수 (계산식은 원래 것 그대로 옮김 — 바꾸면 무늬·판정이 달라져요)
import * as THREE from 'three';

// 결정론적 난수 (mulberry32, 같은 seed면 모든 PC에서 같은 결과)
// ⚠️ physics.js가 경기 판정에 씀 → 계산식을 바꾸지 말 것
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 결정론적 난수 (간단한 LCG — 배경·탁구대 무늬용, 위의 rng와 결과가 달라요)
export function seeded(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// 캔버스 그림 → 3D 무늬. anisotropy(비스듬히 볼 때 선명도)는 파일마다 원래 쓰던 값을 넘긴다.
export function canvasTex(w, h, draw, anisotropy = 4) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
}

// 부드럽게: 천천히 출발 → 천천히 멈춤 (0~1 밖은 자르지 않음)
export const smoothstep = (t) => t * t * (3 - 2 * t);
// 부드럽게: 빨리 출발 → 천천히 멈춤 (0~1로 자름)
export const easeOut = (k) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);

// ───── 다 쓴 3D 물체 버리기 (그래픽 카드 메모리에서 내림) ─────
// 여러 곳이 같이 쓰는 모양·재질·그림(캐시)은 shared()로 표시해 두면 disposeTree가 안 버린다
const SHARED = new WeakSet();
export const shared = (x) => (x && SHARED.add(x), x);
export const isShared = (x) => SHARED.has(x);
const matsOf = (o) => (o.material ? [].concat(o.material) : []);
function texOf(m) {
  const out = [];
  for (const v of Object.values(m)) if (v?.isTexture) out.push(v);
  if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u?.value?.isTexture) out.push(u.value);
  return out;
}
// obj 아래 모양·재질·그림을 버린다. keep(들) 아래에서 아직 쓰는 것과 shared 표시된 것은 그대로 둔다
export function disposeTree(obj, ...keep) {
  const used = new Set();
  for (const k of keep) k?.traverse((o) => {
    if (o.geometry) used.add(o.geometry);
    for (const m of matsOf(o)) { used.add(m); for (const t of texOf(m)) used.add(t); }
  });
  const skip = (x) => SHARED.has(x) || used.has(x);
  const done = new Set();
  const free = (x) => { if (!x || done.has(x) || skip(x)) return; done.add(x); x.dispose(); };
  obj.traverse((o) => {
    if (o.isInstancedMesh) o.dispose(); // 조각 자리 버퍼
    free(o.geometry);
    for (const m of matsOf(o)) { for (const t of texOf(m)) free(t); free(m); }
  });
}

// 🔍 화면 글자·창 크기 (design.md 6-2): 주소 ?ui= → 없으면 CSS --ui-scale(styles/uiScale.css, 0.8) → 없으면 1.
// 캔버스에 그리는 창·글자(낚시 결과 카드 등)가 DOM 창과 같은 비율로 줄게 씀
let UI_K;
export function uiScale() {
  if (UI_K) return UI_K;
  if (typeof document === 'undefined') return 1;
  const q = parseFloat(new URLSearchParams(location.search).get('ui'));
  const css = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ui-scale'));
  return (UI_K = q > 0.3 && q <= 1.5 ? q : css > 0 ? css : 1);
}
// 캔버스에서 (ax, ay)를 기준으로 k배로 그리기 시작 — 다 그리면 g.restore()
export function zoomAt(g, k, ax, ay) { g.save(); g.translate(ax, ay); g.scale(k, k); g.translate(-ax, -ay); }

// ⏱️ 연속 호출 묶기 (창 리사이즈·검색 입력 등)
export function debounce(fn, ms = 120) {
  let t = 0;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

// 🔢 숫자 카운트업 (코인·조각·보상 정산 등 — prefers-reduced-motion이면 즉시 최종값)
const countRafs = new WeakMap();
export function countUp(el, from, to, { ms = 420, fmt = (v) => Math.round(v).toLocaleString(), prefix = '', suffix = '', set } = {}) {
  if (!el) return;
  const write = set || ((txt) => { el.textContent = txt; });
  const prev = countRafs.get(el);
  if (prev) cancelAnimationFrame(prev);
  const a = Number(from), b = Number(to);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a === b || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    write(prefix + fmt(to) + suffix);
    return;
  }
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms);
    const v = a + (b - a) * easeOut(k);
    write(prefix + fmt(k >= 1 ? b : v) + suffix);
    if (k < 1) countRafs.set(el, requestAnimationFrame(step));
    else countRafs.delete(el);
  };
  write(prefix + fmt(a) + suffix);
  countRafs.set(el, requestAnimationFrame(step));
}

// ↔️ PC 마우스 휠 → 가로 스크롤 변환 (트랙패드 가로 스와이프는 그대로 둠)
export function enableWheelX(el) {
  if (!el || el._wheelX) return;
  el._wheelX = true;
  el.addEventListener('wheel', (e) => {
    if (el.scrollWidth <= el.clientWidth + 1) return;
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
    const prev = el.scrollLeft;
    el.scrollLeft += e.deltaY;
    if (el.scrollLeft !== prev) e.preventDefault();
  }, { passive: false });
}

// 🔀 FLIP 자리 이동 애니메이션 (필터·정렬·순위 변동 시, prefers-reduced-motion이면 즉시 교체)
export function flipList(container, selector, keyOf, mutate, { ms = 260, max = 40 } = {}) {
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!container || reduced) { mutate(); return; }
  const first = new Map();
  let n = 0;
  for (const el of container.querySelectorAll(selector)) {
    const k = keyOf(el);
    if (!k) continue;
    first.set(k, el.getBoundingClientRect());
    if (++n >= max) break;
  }
  mutate();
  if (!first.size) return;
  n = 0;
  for (const el of container.querySelectorAll(selector)) {
    const k = keyOf(el);
    const a = k && first.get(k);
    if (!a) continue;
    const b = el.getBoundingClientRect();
    const dx = a.left - b.left, dy = a.top - b.top;
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
    el.animate?.([{ transform: `translate3d(${dx}px, ${dy}px, 0)` }, { transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    if (++n >= max) break;
  }
}
