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
// 장면에 있지만 달릴 때 처음 나타나는 것(소풍길 이정표·건널목·기차): 자리는 그대로 두고 잠깐 다 보이게 해서 한 번 그림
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
    if (t === 'night') jobs.push(() => { showOnce(natureMovers); return null; });
    jobs.push(() => {                                             // 출발할 때 prewarmFx가 하는 일(장면 전체 셰이더)도 지금
        try { renderer.compile(scene, camera); } catch (e) {} return null;
    });
    return jobs;
}
const _applyTheme = applyTheme;
applyTheme = function () { _applyTheme(); clearTimeout(timer); timer = setTimeout(run, 700); };

/* ---------- 로딩 화면 뒤에서 네 길을 한 번씩 (12/29) ----------
   길을 처음 넘길 때 풍경 만들기 + 그래픽카드 준비가 몰려 0.4~1.7초 멈추던 것을 여기서 미리 함. 지금 볼 길을 맨 먼저, 느린 기기는 6초까지만 */
const sleep = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
async function warmAll() {
    const mine = selectedTheme, t0 = performance.now(), i = COURSE_KEYS.indexOf(mine);
    try {
        for (const k of [0, 1, 3, 2].map(n => COURSE_KEYS[(i + n) % COURSE_KEYS.length])) {
            if (performance.now() - t0 > 6000 || gameState !== 'LOBBY') break;
            selectedTheme = k; applyTheme(); clearTimeout(timer); await sleep();   // 화면에도 한 번 그려짐 (로딩 화면이 가림)
            const now = key(); if (k === 'gaiden' ? !idle() : done.has(now)) { if (k === 'gaiden') prewarmFx(); continue; }
            if (k === 'gaiden') { NeonHi.warm(() => showOnce([])); prewarmFx(); }
            else { carJobs(k).forEach(f => { const o = f(); if (o) drawOnce(o); }); }
            done.add(now); await sleep();
        }
    } catch (e) { console.warn('미리 준비', e); }
    selectedTheme = mine; applyTheme(); clearTimeout(timer); RoadCars.fill(); updateLobbyUI(); if (currentMusic && gameState === 'LOBBY') playRadio(); await sleep();
    hiWarm.ms = Math.round(performance.now() - t0);
    if (window.__hideSplash) window.__hideSplash();
}
window.hiWarm = { done };
addEventListener('DOMContentLoaded', () => setTimeout(warmAll, 0));
})();
