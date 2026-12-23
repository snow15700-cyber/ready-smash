// 🎁 막(눈보라·열쇠) 뒤에서 3D 그림 준비를 조금씩 (docs/dev/optimization.md 15번)
//  그래픽 카드 일감 줄은 하나라, 집·마을을 한 번에 올리면 그동안 막의 CSS 움직임(눈·와이퍼)도 같이 멈춤 → 한 프레임에 조금씩 올려 사이사이 막이 그려지게 함
//  ① 셰이더 주문(재질 몇 개씩) → 다 될 때까지 그리지 않고 기다림 ② 물체를 몇 개씩 구석 1점에만 그려 모양·그림을 올림 ③ 그림자 한 번
import * as THREE from 'three';

const NOW = 31, REST = 30; // 이번에 올릴 것 · 아직 아닌 것 (레이어 번호, 끝나면 되돌림)
const SLICE = { ms: 5, bytes: 1.2e6, count: 24, prog: 2 }; // 한 프레임 몫: 셰이더 주문 시간 · 올리는 크기 · 물체 수 · 처음 쓰는 셰이더 수
const READY_MAX = 5000; // 셰이더를 기다리는 가장 긴 시간(ms) — 넘으면 그냥 그림
export const nextFrame = () => new Promise((r) => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 200); }); // 창이 가려져 있어도 이어서

const drawable = (o) => (o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.material;
const sizeOf = (g) => { let n = g?.index?.array.byteLength || 0; for (const a of Object.values(g?.attributes || {})) n += (a.array || a.data?.array)?.byteLength || 0; return n; };

const isNew = (o) => !o.geometry?._listeners?.dispose?.length || [].concat(o.material).some((m) => m.map && !m.map._listeners?.dispose?.length); // 그래픽 카드에 아직 안 올라간 것 (three가 올릴 때 'dispose' 듣개를 닮)
const fr = new THREE.Frustum(), pm = new THREE.Matrix4();
// 이번에 준비할 것. view = 이미 쓰던 장면(광장): 카메라에 보이는 것 중 새것만
function pick(scene, cam, view) {
  const l = []; scene.traverseVisible((o) => { if (drawable(o) && (!view || o.layers.test(cam.layers))) l.push(o); });
  if (!view) return l;
  cam.updateMatrixWorld(); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  return l.filter((o) => isNew(o) && (!o.frustumCulled || (o.isSprite ? fr.intersectsSprite(o) : fr.intersectsObject(o))));
}

/* list = [{ scene, cam, view }] · alive() = false면 그만둠 */
export async function warmScenes(ren, list, alive = () => true) {
  for (const q of list) {
    const { scene, cam } = q; scene.updateMatrixWorld();
    const seen = new Set(); let t = performance.now(), objs = [];
    if (q.view) objs = q.objs = pick(scene, cam, true); else scene.traverse((o) => { if (drawable(o)) objs.push(o); }); // 처음 보는 장면은 숨긴 것(탈것·놀이 도구)의 셰이더까지
    for (const o of objs) {
      const mats = [].concat(o.material), key = mats.map((m) => m.uuid).join() + (o.receiveShadow ? 1 : 0) + (o.isInstancedMesh ? 1 : 0) + (o.isSkinnedMesh ? 1 : 0) + Object.keys(o.geometry?.attributes || {});
      if (seen.has(key)) continue;
      seen.add(key);
      const kids = o.children; o.children = []; // 이 물체 하나만
      try { ren.compile(o, cam, scene); } finally { o.children = kids; }
      if (performance.now() - t > SLICE.ms) { await nextFrame(); if (!alive()) return; t = performance.now(); }
    }
  }
  for (const t0 = performance.now(); performance.now() - t0 < READY_MAX && !ren.info.programs.every((p) => p.isReady());) { await nextFrame(); if (!alive()) return; }
  for (const q of list) if (!(await upload(ren, q, alive))) return;
}

async function upload(ren, { scene, cam, view, objs = pick(scene, cam) }, alive) {
  const all = view ? pick(scene, cam) : objs, was = all.map((o) => [o, o.layers.mask, o.frustumCulled]), camMask = cam.layers.mask, auto = ren.shadowMap.autoUpdate, clear = ren.autoClear, used = new Set();
  const draw = (shadow) => { // 그 자리에서 켜고 끄기까지 (사이에 다른 그리기가 끼어도 그대로)
    cam.layers.enable(NOW); ren.shadowMap.autoUpdate = shadow; ren.autoClear = false;
    ren.setScissor(0, 0, 1, 1); ren.setScissorTest(true);
    try { ren.render(scene, cam); } finally { ren.setScissorTest(false); ren.shadowMap.autoUpdate = auto; ren.autoClear = clear; cam.layers.mask = camMask; }
  };
  try {
    for (const o of all) o.layers.set(REST);
    for (const o of objs) o.frustumCulled = false;
    for (let i = 0; i < objs.length;) {
      const now = []; let bytes = 0, prog = 0;
      while (i < objs.length && now.length < SLICE.count && bytes < SLICE.bytes && prog < SLICE.prog) {
        const o = objs[i++]; now.push(o); o.layers.set(NOW);
        if (!used.has(o.geometry)) { used.add(o.geometry); bytes += sizeOf(o.geometry); }
        for (const m of [].concat(o.material)) { const p = ren.properties.get(m).currentProgram || m; if (!used.has(p)) { used.add(p); prog++; } if (m.map && !used.has(m.map)) { used.add(m.map); bytes += (m.map.image?.width * m.map.image?.height * 4) || 0; } }
      }
      draw(false);
      for (const o of now) o.layers.set(REST);
      await nextFrame();
      if (!alive()) return false;
    }
    if (!view && objs.some((o) => o.castShadow)) { for (const o of objs) o.layers.set(NOW); draw(true); await nextFrame(); } // 그림자 그림 (물체는 이미 다 올라가 있음)
  } finally { for (const [o, m, f] of was) { o.layers.mask = m; o.frustumCulled = f; } }
  return alive();
}
