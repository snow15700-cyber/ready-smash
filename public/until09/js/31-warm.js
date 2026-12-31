/* 31-warm.js — 달리기 전에 미리 준비 (12/27, docs/dev/commute/hi-look.md)
   그래픽카드는 어떤 모양을 처음 그리는 순간 준비를 하느라 느려짐 → 달릴 때 나올 것(상대 차·충돌 효과)을 로비에 있는 동안
   하나씩, 32칸짜리 안 보이는 그림판에 미리 그려 둠. 코스·그래픽 단계마다 한 번. 네온 출근길은 네 장면만(차·버스·입자는 21-gaiden.js prewarmFx) */
(function () {
if (typeof createEnemyCar === 'undefined') return;
const target = new THREE.WebGLRenderTarget(32, 32), done = new Set(), kept = {};
let timer = 0;
const key = () => selectedTheme + gfxLevel;
const idle = () => gameState === 'LOBBY' && (selectedTheme !== 'gaiden' || window.NeonHi && NeonHi.on);
// 재질을 지우면 준비한 것도 같이 지워지므로 만든 것은 버리지 않고 둠 (코스마다 몇 개뿐)
const make = (k, fn) => kept[k] || (kept[k] = fn());
function drawOnce(o) {
    o.position.set(0, 0, 2000); const cull = []; o.traverse(c => { if (c.frustumCulled) { cull.push(c); c.frustumCulled = false; } });
    scene.add(o); const was = renderer.getRenderTarget();
    try { renderer.setRenderTarget(target); renderer.render(scene, camera); } catch (e) {} finally { renderer.setRenderTarget(was); scene.remove(o); cull.forEach(c => { c.frustumCulled = true; }); }
}
// 장면에 있지만 달릴 때 처음 나타나는 것(길 토막·소풍길 이정표·건널목): 자리는 그대로 두고 잠깐 다 보이게 해서 한 번 그림
function showOnce(list) {
    const back = []; list.forEach(r => r.traverse(c => { back.push([c, c.visible, c.frustumCulled]); c.visible = true; c.frustumCulled = false; }));
    const was = renderer.getRenderTarget();
    try { renderer.setRenderTarget(target); renderer.render(scene, camera); } catch (e) {} finally { renderer.setRenderTarget(was); back.forEach(([c, v, f]) => { c.visible = v; c.frustumCulled = f; }); }
}
function fx() {
    const g = new THREE.Group(), M = (geo, m) => g.add(new THREE.Mesh(geo, m));
    M(FX_BALL, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9 })); M(FX_BALL, new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.85, roughness: 1, flatShading: true }));
    M(FX_BOX, new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.3 })); M(new THREE.RingGeometry(0.8, 1, 8), new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide }));
    g.add(new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, fog: false }))); return g;
}
function run() {
    const k = key(); if (!idle() || done.has(k)) return;
    if (selectedTheme === 'gaiden') { NeonHi.warm(() => showOnce([])); done.add(k); return; }
    const jobs = carJobs(selectedTheme);
    const step = () => {
        if (!idle() || key() !== k) return;                       // 출발했거나 코스를 바꿈 → 다음 로비에서 다시
        const o = jobs.shift()(); if (o) drawOnce(o); if (jobs.length) timer = setTimeout(step, 90); else done.add(k);
    };
    step();
}
function carJobs(t) {
    const jobs = [...new Set(BASE_CARS.map(c => c.model))].map(m => () => make('car' + m, () => createEnemyCar(m, 0x8899aa).mesh));
    jobs.push(() => make('fx', fx));
    if (t !== 'gaiden') jobs.push(() => { showOnce((t === 'night' ? natureMix : cityMix).all()); return null; });   // 아직 차례가 안 온 길 토막까지
    jobs.push(() => {                                             // 출발할 때 prewarmFx가 하는 일(장면 전체 셰이더)도 지금
        try { renderer.compile(scene, camera); } catch (e) {} return null;
    });
    return jobs;
}
const _applyTheme = applyTheme;
applyTheme = function () { _applyTheme(); clearTimeout(timer); timer = setTimeout(run, 700); };

/* ---------- 로딩 화면 뒤에서는 지금 볼 길만, 나머지 길은 첫 화면이 떠 있는 동안 (12/31) ----------
   네 길을 다 준비한 뒤 열었더니 처음 온 사람(그래픽카드에 저장된 것이 없음)은 10초쯤 걸림 → 한 길만 하고 바로 엶.
   나머지는 재질을 하나씩, 한 번에 25ms쯤만. 길을 바꿔 그리고 같은 순간에 되돌리므로 화면에는 안 보임.
   다 되기 전에 길을 넘겨도 됨: 준비하는 동안 지금 화면의 사진이 가려 줌 (03b-front.js goCourse). 잠긴 네온은 준비하지 않음 */
const sleep = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
const seen = new Set();         // 길 + 재질: 한 번 그려 본 것
let touched = 0;
['pointerdown', 'pointermove', 'keydown', 'wheel'].forEach(t => addEventListener(t, () => { touched = performance.now(); }, { passive: true, capture: true }));
const calm = () => gameState === 'LOBBY' && !intro && !pendingTheme && !Story.on && !document.hidden && performance.now() - touched > 700;
// 그 길로 잠깐 바꿔 fn을 하고 되돌림
function visit(k, fn) {
    const mine = selectedTheme, auto = renderer.shadowMap.autoUpdate;
    try { selectedTheme = k; applyTheme(); renderer.shadowMap.autoUpdate = false; return fn(); }
    finally { renderer.shadowMap.autoUpdate = auto; selectedTheme = mine; applyTheme(); clearTimeout(timer); }
}
// 지금 길에서 아직 안 그려 본 재질을 하나씩 그림. 남은 것이 없으면 true
function paintNew(k, ms) {
    const all = [], t0 = performance.now(), was = renderer.getRenderTarget(); let left = false;
    scene.traverseVisible(o => { if (o.material && (o.isMesh || o.isPoints || o.isLine || o.isSprite)) all.push([o, o.layers.mask]); });
    const id = o => k + (o.isInstancedMesh ? 'i' : '') + (Array.isArray(o.material) ? o.material : [o.material]).map(m => m.uuid).join();
    try {
        renderer.setRenderTarget(target); all.forEach(([o]) => { o.layers.mask = 0; });
        for (const [o, mask] of all) {
            const n = id(o); if (seen.has(n)) continue;
            if (performance.now() - t0 > ms) { left = true; break; }
            const cull = o.frustumCulled; o.frustumCulled = false; o.layers.mask = mask;
            try { renderer.render(scene, camera); } finally { o.layers.mask = 0; o.frustumCulled = cull; }
            seen.add(n);
        }
    } finally { all.forEach(([o, m]) => { o.layers.mask = m; }); renderer.setRenderTarget(was); }
    return !left;
}
async function warmRest() {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    await wait(1200);
    for (const k of COURSE_KEYS) {
        if (courseLocked(k)) continue;
        let step = 0, jobs = null, name = '';
        for (;;) {
            await wait(calm() ? 60 : 400);
            if (!calm()) continue;
            if (name !== k + gfxLevel) { name = k + gfxLevel; step = 0; jobs = null; seen.clear(); }   // 그래픽을 바꿨으면 처음부터
            if (k === selectedTheme || done.has(name)) break;   // 지금 길은 run()이 함
            hiWarm.at = performance.now();   // 이 사이 느려진 것은 '끊김'으로 안 셈 (34-smooth.js)
            try {
                visit(k, () => {
                    if (step === 0) step = 1;                                    // 풍경 만들기만
                    else if (step === 1) { if (paintNew(name, 25)) step = 2; }
                    else if (k === 'gaiden') { if (step++ === 2) prewarmFx(); else { NeonHi.on && NeonHi.warm(() => showOnce([])); done.add(name); } }
                    else { jobs = jobs || carJobs(k); const o = jobs.shift()(); if (o) drawOnce(o); if (!jobs.length) done.add(name); }
                });
            } catch (e) { console.warn('미리 준비', e); done.add(name); }
        }
    }
    hiWarm.all = true;
}
async function warmAll() {
    const t0 = performance.now(), k = key();
    try {
        clearTimeout(timer); await sleep();
        if (selectedTheme === 'gaiden') { if (window.NeonHi && NeonHi.on) { NeonHi.warm(() => showOnce([])); done.add(k); } prewarmFx(); }
        else if (!done.has(k)) { carJobs(selectedTheme).forEach(f => { const o = f(); if (o) drawOnce(o); }); done.add(k); }
        await sleep();
    } catch (e) { console.warn('미리 준비', e); }
    hiWarm.ms = Math.max(1, Math.round(performance.now() - t0));
    if (window.__hideSplash) window.__hideSplash();
    warmRest();
}
window.hiWarm = { done, at: -999, all: false };
addEventListener('DOMContentLoaded', () => setTimeout(warmAll, 0));
})();
