// 🚪 로딩 창 뒤에서 광장을 통째로 준비 (12/24, optimization.md 16번)
// 전에는 로딩 카메라에 보이는 것만 준비돼서, 입장하고 처음 둘러볼 때 나머지(모양 약 2/3 · 그림 약 50장)가 한꺼번에
// 그래픽 카드로 올라가며 멈칫했다. 여기서는 안 보이는 것까지 전부, 한 프레임에 조금씩 미리 올린다.
//  ① 늦게 도착한 소품 모델의 셰이더 준비(그래픽 카드가 뒤에서) + 그동안 ② 그림을 몇 장씩 → ③ 물건을 몇 개씩 아주 작은 칸(4점)에 그려 봄
//     (모양 데이터·셰이더 첫 사용·그림자까지 끝남). ③은 로딩 그림이 한창일 때를 피해 canDraw()가 참일 때부터
// 화면은 로딩 창이 다 덮고 있어 안 보임. 겉모습·빛·판정은 그대로 (바꾼 값은 그 자리에서 되돌림).
import * as THREE from 'three';
import { estep } from './perfProbe.js';

const LAYER = 30; // 이번에 그려 볼 것만 카메라에 보이게 하는 임시 층
const TEX_MS = 10, TEX_PX = 4e6; // 한 프레임에 그림: 10ms · 약 4백만 점까지 (접속 그림은 일꾼이 따로 그려 안 끊김)
const DRAW_MS = 7; // 한 프레임에 물건 그리기: 이보다 오래 걸리면 개수를 줄임
const GAP_MS = 45; // 지난 프레임부터 이보다 오래 걸렸으면 그래픽 카드가 밀린 것
const COMPILE_WAIT = 4000;

const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
const drawable = (o) => (o.isMesh || o.isSprite || o.isPoints || o.isLine) && o.material;

// skip = 준비 안 할 묶음들(경기 배경·선수·스매시 소품 — 경기 준비물 가방 matchPrep.js가 따로 함)
export function warmPlaza({ renderer, scene, camera, skip, canDraw = () => true, onProgress = () => {} }) {
  let stopped = false;
  const info = { tex: 0, objs: 0, steps: 0, ms: 0, slow: [] }; // slow = 20ms 넘게 걸린 단계 (점검용 __smash.world.plazaWarmInfo)
  const log = (k, t, n) => { const ms = performance.now() - t; if (ms > 20) info.slow.push([k, n, Math.round(ms), Math.round(t)]); };

  const slowest = () => info.slow.filter((s) => s[0] === '물건').sort((a, b) => b[2] - a[2]).slice(0, 4).map((s) => `${s[1]}개 ${s[2]}ms`).join(', ') || '없음';

  // 준비할 물건 모으기. 숨긴 것도 포함(멀어서·날씨·시간대 때문에 숨은 것) — 단, 숨은 묶음에 빛이 있으면 뺌(켜면 빛 개수가 달라져 셰이더를 다 새로 만듦)
  function collect() {
    const objs = [], hidden = [], lights = [], no = new Set(skip.filter(Boolean));
    const lit = (o) => { let y = false; o.traverse((c) => { if (c.isLight) y = true; }); return y; };
    const walk = (o) => {
      if (no.has(o)) return;
      if (!o.visible) { if (lit(o)) return; hidden.push(o); }
      if (o.isLight) lights.push(o);
      if (drawable(o)) objs.push(o);
      for (const c of o.children) walk(c);
    };
    walk(scene);
    return { objs, hidden, lights };
  }

  // part만 보이게 해서 한 번 그림 (shadow = 그림자 지도에도)
  const vp = new THREE.Vector4();
  function drawPart(part, { hidden, lights }, shadow) {
    const sm = renderer.shadowMap, keep = { auto: sm.autoUpdate, need: sm.needsUpdate, cam: camera.layers.mask };
    const vis = hidden.map((o) => o.visible), cull = part.map((o) => o.frustumCulled), lay = part.map((o) => o.layers.mask), ll = lights.map((o) => o.layers.mask);
    const sc = lights.map((o) => o.shadow?.camera).filter(Boolean), sl = sc.map((k) => k.layers.mask);
    for (const k of sc) k.layers.set(LAYER); // 그림자 카메라도 이번 것만 (평소엔 0층 + 그림자 전용 모형 1층)
    const geo = new Map(); // 모양 데이터는 통째로 올라가되 그리는 건 삼각형 하나만 (그래픽 카드가 할 일을 줄임)
    for (const o of part) if (o.geometry?.drawRange && !geo.has(o.geometry)) { geo.set(o.geometry, { ...o.geometry.drawRange }); o.geometry.setDrawRange(o.geometry.drawRange.start, Math.min(3, o.geometry.drawRange.count)); }
    renderer.getViewport(vp);
    for (const o of hidden) o.visible = true;
    for (const o of part) { o.frustumCulled = false; o.layers.enable(LAYER); }
    for (const o of lights) o.layers.enable(LAYER);
    camera.layers.set(LAYER);
    sm.autoUpdate = false; sm.needsUpdate = shadow;
    renderer.setViewport(0, 0, 4, 4);
    try { renderer.render(scene, camera); } catch (e) { console.warn('[광장 미리 준비]', e); } finally {
      renderer.setViewport(vp);
      camera.layers.mask = keep.cam;
      sm.autoUpdate = keep.auto; sm.needsUpdate = keep.need || shadow;
      hidden.forEach((o, i) => { o.visible = vis[i]; });
      part.forEach((o, i) => { o.frustumCulled = cull[i]; o.layers.mask = lay[i]; });
      lights.forEach((o, i) => { o.layers.mask = ll[i]; });
      for (const [g, r] of geo) g.setDrawRange(r.start, r.count);
      sc.forEach((k, i) => { k.layers.mask = sl[i]; });
    }
  }

  async function run() {
    const t0 = performance.now();
    // ① 주문만 해 두고, 그래픽 카드가 셰이더를 만드는 동안 ② 그림을 올림 (전에는 다 만들 때까지 아무것도 안 하고 기다렸음)
    let shaders = null;
    if (renderer.compileAsync) { const t = performance.now(); const p = renderer.compileAsync(scene, camera).catch(() => {}); log('셰이더 주문', t, 0); estep(`셰이더 주문 (모두 ${renderer.info.programs?.length}개)`); p.then(() => estep('셰이더 다 만들어짐')); shaders = Promise.race([p, new Promise((r) => setTimeout(r, COMPILE_WAIT))]); }
    // ② 그림: 재질에 붙은 그림 전부
    const c0 = collect(), texs = new Set();
    for (const o of c0.objs) for (const m of [].concat(o.material)) if (m) for (const k in m) if (m[k]?.isTexture && m[k].image) texs.add(m[k]);
    const tq = [...texs], total = tq.length || 1;
    while (tq.length && !stopped) {
      await nextFrame();
      if (stopped) return;
      const t = performance.now(); let px = 0;
      while (tq.length && performance.now() - t < TEX_MS && px < TEX_PX) {
        const x = tq.shift(); px += (x.image.width || 0) * (x.image.height || 0);
        try { renderer.initTexture(x); info.tex++; } catch (e) { console.warn('[광장 미리 준비 — 그림]', e); }
      }
      onProgress(0.3 * (1 - tq.length / total));
    }
    estep(`그림 ${info.tex}장 올림`);
    await shaders; if (stopped) return;
    estep('셰이더 기다리기 끝');
    while (!canDraw()) { if (stopped) return; await nextFrame(); }
    // ③ 물건: 몇 개씩. 빠르면 늘리고 느리면 줄임
    // 오래 막히는 건 처음 쓰는 셰이더뿐 → 셰이더마다 대표 하나씩 먼저(몇 개씩), 나머지는 모양 데이터만 올리면 되니 뒤에 많이씩.
    // 섞어 두면 막힐 때마다 개수를 확 줄였다 천천히 늘리느라 나머지까지 느려짐
    const c = collect(), first = [], rest = [], seen = new Set();
    for (const o of c.objs) {
      const key = [].concat(o.material).map((m) => `${(m && renderer.properties.get(m).currentProgram?.id) ?? m?.uuid}|${m?.transparent}|${m?.side}`).join() + Object.keys(o.geometry?.attributes || {});
      if (seen.has(key)) rest.push(o); else { seen.add(key); first.push(o); }
    }
    const list = /[?&]warmmix=1/.test(location.search) ? c.objs : [...first, ...rest]; // ?warmmix=1 = 예전 순서 (비교용)
    let n = 8, last = 0, late = 0;
    for (let i = 0; i < list.length;) {
      await nextFrame();
      if (stopped) return;
      const t = performance.now(), gap = last ? t - last : 16;
      last = t;
      if (gap > GAP_MS) late++;
      if (gap > GAP_MS) n = Math.max(2, Math.floor(n / 3)); // 그래픽 카드가 밀려 있음 → 확 줄여 로딩 그림이 안 끊기게
      else n = Math.min(64, Math.ceil(n * 1.4));
      const part = list.slice(i, i + n);
      drawPart(part, c, false);
      log('물건', t, part.length);
      if (i < first.length && i + part.length >= first.length) estep(`셰이더 대표 ${first.length}개 그려 봄`);
      i += part.length; info.objs = i; info.steps++;
      if (performance.now() - t > DRAW_MS * 1.5) n = Math.max(2, n >> 1);
      onProgress(0.3 + 0.65 * (i / list.length));
    }
    // 그림자 전용 모형(plazaShadow.js)·움직이는 그림자: 해 그림자 지도에 한 번
    estep(`물건 ${info.objs}개 그려 봄 (${info.steps}번에 · 밀림 ${late}번 · 느린 것 ${slowest()})`);
    const cast = list.filter((o) => o.castShadow);
    await nextFrame();
    if (stopped) return;
    if (cast.length) { const t = performance.now(); drawPart(cast, c, true); log('그림자', t, cast.length); }
    estep(`그림자 (셰이더 ${renderer.info.programs?.length}개)`);
    info.ms = Math.round(performance.now() - t0);
  }
  const done = run().catch((e) => console.warn('[광장 미리 준비]', e)).then(() => { onProgress(1); });
  return { done, info, stop() { stopped = true; } };
}
