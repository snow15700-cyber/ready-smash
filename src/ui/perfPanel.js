// 🔎 렉 찾기 판 (optimization.md 9번, 12/12): 주소에 ?fps=1을 붙이면 화면 위 가운데에 뜬다 (일반 사용자에게는 안 보임)
//  ① 숫자: 초당 프레임 · 가장 느린 프레임 · 계산(JS) / 그리기 명령 / 그래픽카드 시간 · 무거운 계산 1~3위
//  ② 🔧 껐다 켜기: 광장의 덩어리(사람·고양이·바다·연말 장식…)와 설정(그림자·선명도·색보정·유리 흐림)을 하나씩 꺼 보며 fps가 얼마나 오르는지
//     '▶ 전부 자동으로 재기' = 하나씩 3초씩 껐다 켜며 재서 표로 (카메라를 가만히 둔 채)
//  ③ ⚡ 끊김 기록: 50ms보다 오래 걸린 프레임마다 그 프레임에 무엇이 시간을 썼는지 / 무슨 일이 있었는지 (새 셰이더·그림자 다시 그림·새 그림 올림·프레임 밖 긴 작업)
//  🏓 경기 기록 (graphics.md 0단계): 경기 화면에서는 한 줄로 작아지고, 한 판이 끝날 때마다 평균을 저절로 적어 둠(최근 6판, 새로고침해도 남음)
//     '고사양으로 재기' = 화질 0단계로 다시 열기(기억된 단계는 그대로) · 경기에서의 껐다 켜기는 배경·탁구대·선수·관중·그림자
//  🏠 내 집·마을·가구점 (graphics.md 5-5장): 그 화면은 그림판이 따로라 homeView.js가 매 프레임 use()로 알려 주면 그쪽을 잼 · [📍 같은 자리에서 재기] = 마을의 정해 둔 자리(lookSpots.js)를 돌며 평균
//  📋 복사 = 위 내용을 글로 복사 → 대화창에 붙여 주면 원인을 찾는다
// 끄기는 '그리는 순간에만' 숨겼다가 바로 되돌림 → 게임 상태는 그대로 (보이기만 잠깐 다름)
import { lap, events, hold, marks, pmark, entryLog } from '../perfProbe.js';
import { look, lite, pxRatio, shadowSize } from '../plazaLook.js';
import { SHADOW_MODE } from '../scene.js';
import { prepBusy, prepLeft } from '../matchPrep.js';
import { createStall, stallText } from './perfStall.js';
import { LOOK_SPOTS } from '../games/village/lookSpots.js';

const SPIKE_MS = 50;
const byName = (...names) => (scene) => { const out = []; scene.traverse((o) => { if (names.includes(o.name)) out.push(o); }); return out; };
const byPrefix = (pre) => (scene) => { const out = []; scene.traverse((o) => { if (o.name.startsWith(pre) && !o.parent?.name.startsWith(pre)) out.push(o); }); return out; };

// 껐다 켜 볼 것들. objs = 그리는 동안 숨길 덩어리, set = 설정 바꾸기 · at: 'm' 경기에서만, 'pm' 둘 다, 없으면 광장에서만 · 'h' = 내 집·마을
const TOGGLES = [
  { id: 'people', label: '🧍 사람(나 포함)', objs: byName('plaza-people') },
  { id: 'cats', label: '🐱 고양이', objs: byName('plazaCats') },
  { id: 'friends', label: '🦀 박자 친구들', objs: byName('beatFriend') },
  { id: 'boats', label: '⛵ 배(대어잡이·항구)', objs: byName('bfPlazaBoat', 'harborBoat') },
  { id: 'sea', label: '🌊 바다·돌고래', objs: byName('sea', 'dolphins') },
  { id: 'xmas', label: '🎄 연말 장식', objs: byPrefix('xmas-') },
  { id: 'weather', label: '🌧️ 비·눈·먼지', objs: byName('rain2', 'snow2', 'plaza-dust') },
  { id: 'props', label: '🌳 나무·소품 모델', objs: byName('props', 'plaza-inner', 'plaza-extras') },
  { id: 'parking', label: '🚗 주차장', objs: byName('parking-lot') },
  { id: 'grade', label: '🎨 색보정·구석 그늘', set: (on) => { look.level = on ? Math.min(look.level, 1) : look.level0; }, ok: () => look.level0 >= 2 },
  { id: 'mfreeze', at: 'm', label: '🌑 그림자 매번 다시 그리기만 멈춤', freeze: true, ok: () => SHADOW_MODE !== 'off' },
  { id: 'marena', at: 'm', label: '🏟️ 경기장 배경', objs: (s, w) => [w.arena?.root].filter(Boolean) },
  { id: 'mtable', at: 'm', label: '🏓 탁구대', objs: byName('game-table') },
  { id: 'mteam', at: 'm', label: '🧍 선수', objs: (s, w) => w.team.flat().map((c) => c.group) },
  { id: 'mcrowd', at: 'm', label: '👏 관중석', objs: byName('crowd') },
  { id: 'vsnow', at: 'h', label: '🌨️ 내리는 눈', objs: byName('vill-snow') },
  { id: 'vtree', at: 'h', label: '🌲 나무', objs: byName('vill-trees') },
  { id: 'vglow', at: 'h', label: '🏮 바닥 빛·등불 번짐', objs: byName('vill-pool', 'vill-halo') },
  { id: 'vsky', at: 'h', label: '🌌 하늘·별·오로라', objs: byName('vill-sky') },
  { id: 'vtown', at: 'h', label: '🏘️ 마을 전체', objs: byName('winter-village') },
  { id: 'px', at: 'pmh', label: '🔍 화면 선명도 절반', set: (on, w) => { const b = w.px?.() || pxRatio(); w.renderer.setPixelRatio(on ? Math.max(0.5, b / 2) : b); } },
  { id: 'glass', at: 'pm', label: '🪟 창 뒤 흐림(유리)', set: (on) => document.documentElement.classList.toggle('lite-glass', on || GLASS0), ok: () => !GLASS0 },
  { id: 'shadow', at: 'pmh', label: '🌑 그림자 끔 (누르면 잠깐 멈칫)', settle: 3, set: (on, w) => { if (on) { sunOff = sun(w); if (sunOff) sunOff.castShadow = false; } else if (sunOff) { sunOff.castShadow = true; sunOff = null; } }, ok: () => SHADOW_MODE !== 'off' },
  { id: 'all3d', at: 'pmh', label: '🖼️ 3D 전부 안 그리기', skip: true },
];
let GLASS0 = false, sunOff = null; // sunOff = 그림자를 꺼 둔 해 (집 안 ↔ 마을처럼 장면이 바뀌어도 그 해를 다시 켬)
const HOME = { home: '집 안', vill: '마을', store: '가구점' }, PLACE = { plaza: '광장', match: '경기', start: '경기 시작', ...HOME };
const group = (k) => (HOME[k] ? 'h' : k === 'match' ? 'm' : 'p');
const Q = new URLSearchParams(location.search), HIGH = Q.get('lite') === '0';
const RUN_KEY = 'smash-perf-runs', RUN_MIN = 10; // 10초보다 짧은 판은 안 적음
const loadRuns = () => { try { const a = JSON.parse(localStorage.getItem(RUN_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
const sun = (w) => w.scene.children.find((o) => o.isDirectionalLight);

export function createPerfPanel(world) {
  const main = world; // world = 지금 재는 화면 (광장·경기 = main, 내 집·마을 = homeView.js가 준 것)
  // 그림자용 그리기 횟수: three가 한 프레임 안에서 그림자를 그리는 순간만 따로 셈 (info의 횟수에는 둘이 합쳐져 있음)
  let info = world.renderer.info;
  const hooked = new WeakSet();
  function hook(r) {
    if (hooked.has(r)) return; hooked.add(r);
    const smap = r.shadowMap, was = smap.render;
    smap.render = (...a) => { const c = r.info.render.calls; was.apply(smap, a); if (curRec) curRec.sh += r.info.render.calls - c; };
  }
  hook(world.renderer);
  look.level0 = look.level;
  GLASS0 = document.documentElement.classList.contains('lite-glass');
  let gl = world.renderer.getContext();
  let tq = gl.getExtension?.('EXT_disjoint_timer_query_webgl2');
  let gpuName = '';
  try { const dbg = gl.getExtension('WEBGL_debug_renderer_info'); gpuName = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : ''; } catch {}
  gpuName = String(gpuName).replace(/^ANGLE \((.*)\)$/, '$1').replace(/, (OpenGL|Direct3D|D3D)[^,]*$/i, '').replace(/\s*\(0x[0-9a-f]+\)/gi, '').slice(0, 80);

  // ── 화면
  const el = document.createElement('div');
  el.id = 'perf-panel';
  el.style.cssText = 'position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:9999;padding:7px 10px;border-radius:10px;background:rgba(10,14,22,.82);color:#fff;font:12px/1.5 ui-monospace,Menlo,Consolas,monospace;max-width:min(560px,96vw);max-height:80vh;overflow:auto;box-shadow:0 4px 18px rgba(0,0,0,.35)';
  el.innerHTML = `<div data-k="nums" style="white-space:pre"></div>
<div data-k="bar" style="display:flex;gap:5px;flex-wrap:wrap;margin-top:5px">
<button data-b="tog">🔧 껐다 켜기</button><button data-b="spk">⚡ 끊김 기록</button><button data-b="copy">📋 복사</button><button data-b="high">${HIGH ? '↩️ 원래 화질로' : '🔝 고사양으로 재기'}</button><button data-b="min">－</button></div>
<div data-k="runs" style="display:none;margin-top:6px;white-space:pre-wrap"></div>
<div data-k="tour" style="display:none;margin-top:6px"></div>
<div data-k="tog" style="display:none;margin-top:6px"></div>
<div data-k="spk" style="display:none;margin-top:6px;white-space:pre-wrap"></div>`;
  const css = document.createElement('style');
  css.textContent = `#perf-panel button{font-size:12px!important;line-height:1.2;font-family:inherit;box-shadow:none!important;margin:0 0 4px;padding:4px 8px!important;min-height:0;border-radius:7px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:#fff;cursor:pointer}
#perf-panel button.on{background:#e8553d;border-color:#ff9a85}#perf-panel button:disabled{opacity:.35;cursor:default}
#perf-panel table{border-collapse:collapse;margin-top:6px;width:100%}#perf-panel td{padding:1px 6px 1px 0;white-space:nowrap}
#perf-panel .bar{display:inline-block;height:8px;background:#5fd38a;border-radius:3px;vertical-align:middle}`;
  document.head.appendChild(css);
  document.body.appendChild(el);
  for (const ev of ['pointerdown', 'pointerup', 'click', 'wheel', 'touchstart', 'mousedown']) el.addEventListener(ev, (e) => e.stopPropagation()); // 광장 걷기로 안 넘어가게
  const $k = (k) => el.querySelector(`[data-k="${k}"]`);
  const numsEl = $k('nums'), togEl = $k('tog'), spkEl = $k('spk'), tourEl = $k('tour');
  let minimized = false, openTab = '';
  const runsEl = $k('runs'), barEl = $k('bar');
  // ── 🏓 경기 기록: 한 판(3·2·1과 결과 화면은 빼고) 평균
  let where = 'plaza', run = null, runs = loadRuns(), mOpen = false; // mOpen = 경기 중에 펼침
  const usable = (t) => (t.at || 'p').includes(group(where));
  function newRun(game) {
    return { at: Date.now(), mode: game?.spectator ? '관전' : game?.mode === 'ai' ? '김제빵' : world.team[0][1].group.visible ? '2대2' : '사람 대결', arena: world.arenaId, step: lite.step, high: HIGH, px: world.renderer.getPixelRatio(), sh: shadowSize(), size: [innerWidth, innerHeight, devicePixelRatio],
      n: 0, t: 0, h: {}, js: 0, rd: 0, m: 0, gpu: 0, gpuN: 0, calls: 0, callsMax: 0, shc: 0, tri: 0, spk: 0, spkL: [], lap: {}, skip: 0 };
  }
  function runFrame(r) { // 그 프레임에서 센 것
    const inf = info.render;
    run.m++; run.js += r.js - r.rd; run.rd += r.rd; run.calls += inf.calls; run.callsMax = Math.max(run.callsMax, inf.calls); run.shc += r.sh; run.tri += inf.triangles;
    for (const [k, v] of r.laps) if (k[0] !== '_') run.lap[k] = (run.lap[k] || 0) + v;
  }
  function sumRun(r) { // 한 판(치는 중이면 지금까지) → 평균. 너무 짧으면 null
    if (!r || r.t < RUN_MIN * 1000 || !r.m) return null;
    const m = r.m, q = (p) => { let left = r.n * p; for (const k of Object.keys(r.h).map(Number).sort((a, b) => b - a)) { left -= r.h[k]; if (left <= 0) return k; } return 0; };
    return { at: r.at, mode: r.mode, arena: r.arena, step: r.step, step2: lite.step, high: r.high, px: r.px, sh: r.sh, size: r.size, sec: r.t / 1000, fps: r.n / (r.t / 1000), p1: q(0.01), p5: q(0.05), js: r.js / m, rd: r.rd / m, gpu: r.gpuN ? r.gpu / r.gpuN : null,
      calls: r.calls / m, callsMax: r.callsMax, shc: r.shc / m, tri: r.tri / m, spk: r.spk, why: whyOf(r.spkL), skip: r.skip, lap: Object.entries(r.lap).map(([k, v]) => [k, v / m]).sort((a, b) => b[1] - a[1]).slice(0, 3) };
  }
  function endRun() {
    const s = sumRun(run); run = null;
    if (!s) return;
    runs = [...runs, s].slice(-6);
    try { localStorage.setItem(RUN_KEY, JSON.stringify(runs)); } catch {}
    drawRuns();
  }
  const runLine = (r, i) => `${i + 1}) ${new Date(r.at).toTimeString().slice(0, 5)} ${r.mode} · 배경 ${r.arena} · 화질 ${r.step}단계${r.step2 !== r.step ? `→${r.step2}` : ''}${r.high ? '(고사양으로 재기)' : ''} · ${r.sec.toFixed(0)}초\n`
    + `   평균 ${r.fps.toFixed(1)}fps · 느린 5% ${r.p5}ms · 느린 1% ${r.p1}ms · 끊김(50ms↑) ${r.spk}번\n`
    + `   계산 ${f1(r.js)} · 그리기 명령 ${f1(r.rd)} · 그래픽카드 ${f1(r.gpu)}ms\n`
    + `   그리기 ${r.calls.toFixed(0)}회(최대 ${r.callsMax}), 그중 그림자 ${r.shc.toFixed(0)}회 · 삼각형 ${(r.tri / 1000).toFixed(0)}k · 선명도 ×${r.px.toFixed(2)} · 그림자 ${r.sh} · 화면 ${r.size[0]}×${r.size[1]} 배율 ${r.size[2]}`
    + (r.lap.length ? `\n   무거운 계산: ${r.lap.map(([k, v]) => `${k} ${v.toFixed(1)}`).join(' · ')}` : '')
    + (r.spk ? `\n   끊김 까닭: ${Object.entries(r.why).map(([k, v]) => `${k} ${v}번`).join(' · ')}` : '')
    + (r.skip > 60 ? `\n   (껐다 켜기를 쓴 ${r.skip}프레임은 뺌)` : '');
  function drawRuns() {
    const show = runs.length && !(where === 'match' || where === 'start') && !minimized;
    runsEl.style.display = show ? '' : 'none';
    if (show) { const r = runs[runs.length - 1]; runsEl.innerHTML = `🏓 경기 기록 ${runs.length}판 — 마지막 판: 화질 ${r.step}단계 · ${r.fps.toFixed(0)}fps · 끊김 ${r.spk}번 <button data-b="clr">기록 지우기</button>`; }
  }
  function setWhere(k, game) {
    if (k === where) return;
    const was = where; where = k;
    if (run && k !== 'match') endRun(); // 결과 화면·나가기
    if (k === 'match' && !run) run = newRun(game);
    if (k !== 'match' && k !== 'start') mOpen = false;
    if (k !== 'start') { // 그 화면에 없는 것은 다시 켬 · 재던 것은 그만
      if (auto) { auto = null; results = null; }
      for (const id of [...on]) { const t = TOGGLES.find((x) => x.id === id); if (group(was) !== group(k) || group(k) === 'h') setToggle(t, false); }
      hold.on = on.size > 0;
    }
    layout();
  }
  // 경기 중에는 왼쪽 아래 한 줄 (점수판·공을 안 가리게), ＋를 누르면 펼침
  function layout() {
    const m = where === 'match' || where === 'start', small = m ? !mOpen : minimized;
    el.style.left = m ? '8px' : '50%'; el.style.top = m ? 'auto' : '8px'; el.style.bottom = m ? '8px' : 'auto'; el.style.transform = m ? 'none' : 'translateX(-50%)';
    for (const b of barEl.children) b.style.display = small && b.dataset.b !== 'min' ? 'none' : '';
    barEl.querySelector('[data-b="min"]').textContent = small ? '＋' : '－';
    el.style.display = small ? 'flex' : ''; el.style.gap = small ? '8px' : ''; el.style.alignItems = small ? 'center' : ''; barEl.style.marginTop = small ? '0' : '5px';
    togEl.style.display = !small && openTab === 'tog' ? '' : 'none'; spkEl.style.display = !small && openTab === 'spk' ? '' : 'none';
    drawTog(); drawRuns(); drawTour(); drawNums();
  }

  // ── 재기 상태
  const on = new Set(); // 지금 꺼 둔 것
  let objCache = new Map(), objT = -9;
  let lastBegin = 0, frameN = 0, curRec = null, frameEndMs = 0;
  const win = { t0: 0, n: 0, worst: 0, js: 0, rd: 0, gpu: 0, gpuN: 0, laps: new Map() }; // 0.5초 묶음
  const shown = { fps: 0, worst: 0, js: 0, rd: 0, gpu: null, laps: [] };
  const spikes = []; // 최근 끊김
  const longTasks = [];
  // 브라우저가 알려 주는 긴 일은 끊김을 적은 '뒤에' 도착함 → 겹치는 끊김에 나중에라도 채움 (12/26: 늘 0으로 나오던 것)
  const over = (s, e) => e.startTime < s.t && e.startTime + e.duration > s.t - s.ms;
  const watch = (type, f) => { try { new PerformanceObserver((l) => l.getEntries().forEach(f)).observe({ type, buffered: false }); } catch { /* 없는 브라우저 */ } };
  watch('longtask', (e) => {
    longTasks.push({ s: e.startTime, d: e.duration }); if (longTasks.length > 60) longTasks.shift();
    for (const s of spikes) if (!s.outside && e.startTime > s.rec.t0 + s.rec.js - 1 && e.startTime < s.t) s.outside = e.duration;
  });
  // 매 프레임 그리기 밖에서 돈 우리 코드(누르기·타이머·통신 받기)의 이름과 시간 (크롬·엣지만)
  watch('long-animation-frame', (e) => {
    const top = e.scripts.filter((x) => !/FrameRequest/.test(x.invoker)).sort((a, b) => b.duration - a.duration)[0];
    if (!top || top.duration < 15) return;
    for (const s of spikes) if (over(s, e)) s.task = { name: `${top.invoker} ${top.sourceFunctionName || ''} ${(top.sourceURL || '').split(/[?#]/)[0].split('/').slice(-2).join('/')}`.replace(/\s+/g, ' ').trim().slice(0, 120), ms: top.duration };
  });
  const stall = createStall();
  const stallOf = (s) => stall(s.t - s.ms, s.t);
  // 끊기기 바로 전에 무엇을 눌렀나 (끊김과 짝짓기용)
  addEventListener('pointerdown', (e) => pmark(e.target.tagName === 'CANVAS' ? '바닥·3D 누름' : '단추 누름'), true);
  addEventListener('keydown', (e) => { if (!e.repeat && !/INPUT|TEXTAREA/.test(e.target.tagName)) pmark(`키 ${e.code}`); }, true);
  const pend = []; // 그래픽카드 시간 재기 (EXT_disjoint_timer_query_webgl2 — 없는 브라우저도 있음)
  let q = null;
  // 자동 재기
  let auto = null, results = null;

  function objsOf(t, now) {
    if (now - objT > 1) { objCache = new Map(); objT = now; } // 새로 생긴 것(연말 장식 등)도 잡게 1초마다 다시 찾음
    if (!objCache.has(t.id)) objCache.set(t.id, t.objs(world.scene, world));
    return objCache.get(t.id);
  }
  // 🏠 재는 화면 바꾸기: 꺼 둔 것은 그 화면에서 다시 켜고, 그래픽카드 시간도 그쪽 그림판으로
  function use(w = main) {
    if (w === world) return;
    if (auto) { auto = null; results = null; }
    endTour();
    for (const id of [...on]) setToggle(TOGGLES.find((t) => t.id === id), false);
    for (const p of pend.splice(0)) gl.deleteQuery(p.q);
    world = w; info = w.renderer.info; gl = w.renderer.getContext(); tq = gl.getExtension?.('EXT_disjoint_timer_query_webgl2'); q = null; objT = -9; lastBegin = 0; curRec = null;
    hook(w.renderer); info.autoReset = w === main; // 집 안은 한 프레임을 여러 번 나눠 그림 → 횟수를 합쳐서 셈
    Object.assign(win, { t0: 0, n: 0, worst: 0, js: 0, rd: 0, gpu: 0, gpuN: 0 }); win.laps.clear();
  }
  // 📍 같은 자리에서 재기: 마을의 정해 둔 자리마다 카메라를 세우고 1.5초 쉬었다가 6초 평균 (바꾸기 전·후 비교용)
  let tour = null, tourRows = [];
  function startTour() {
    if (where !== 'vill' || !world.fix) return;
    for (const id of [...on]) setToggle(TOGGLES.find((t) => t.id === id), false);
    tour = { ids: Object.keys(LOOK_SPOTS), i: -1, until: 0, phase: 'next', rows: [] }; hold.on = true;
  }
  function endTour() { if (!tour) return; tour = null; world.fix?.(null); hold.on = on.size > 0 || !!auto; }
  function stepTour(nowS) {
    const a = tour;
    if (where !== 'vill') return endTour();
    if (a.phase === 'next') {
      if (++a.i >= a.ids.length) { tourRows = [...tourRows, { at: Date.now(), tail: location.search, time: world.time?.() || '', px: world.renderer.getPixelRatio(), step: world.step?.() ?? lite.step, rows: a.rows }].slice(-4); endTour(); drawTour(); return; }
      world.fix(LOOK_SPOTS[a.ids[a.i]]); a.phase = 'settle'; a.until = nowS + 1.5;
    } else if (a.phase === 'settle' && nowS >= a.until) { a.phase = 'go'; a.until = nowS + 6; a.dt = []; a.gpu = []; a.rd = 0; a.js = 0; a.n = 0; }
    else if (a.phase === 'go') {
      a.n++; a.rd += curRec.rd; a.js += curRec.js - curRec.rd; a.calls = info.render.calls; a.tri = info.render.triangles;
      if (nowS < a.until) return;
      const avg = (l) => (l.length ? l.reduce((x, y) => x + y, 0) / l.length : null);
      a.rows.push({ name: LOOK_SPOTS[a.ids[a.i]][0], fps: 1000 / (avg(a.dt) || 1000), worst: Math.max(0, ...a.dt), gpu: avg(a.gpu), rd: a.rd / a.n, js: a.js / a.n, calls: a.calls, tri: a.tri }); a.phase = 'next';
    }
  }
  const tourText = (t) => `📍 같은 자리에서 재기 ${new Date(t.at).toTimeString().slice(0, 5)} · 때 ${t.time} · 가볍게 ${t.step}단계 · 선명도 ×${t.px.toFixed(2)} · 주소 ${t.tail}\n` + t.rows.map((r) => `  ${r.name}: ${r.fps.toFixed(0)}fps · 그래픽카드 ${f1(r.gpu)}ms · 가장 느린 프레임 ${r.worst.toFixed(0)}ms · 계산 ${f1(r.js)} · 그리기 명령 ${f1(r.rd)} · 그리기 ${r.calls}회 · 삼각형 ${(r.tri / 1000).toFixed(0)}k`).join('\n');
  function drawTour() {
    const show = where === 'vill' && !minimized; tourEl.style.display = show ? '' : 'none';
    if (show) tourEl.innerHTML = `<button data-b="tour" ${tour ? 'disabled' : ''}>${tour ? '📍 재는 중… 만지지 마세요' : '📍 같은 자리에서 재기 (30초)'}</button>${tourRows.length ? `<div style="white-space:pre-wrap">${tourRows.map(tourText).join('\n').replace(/</g, '&lt;')}</div>` : ''}`;
  }
  function setToggle(t, v) {
    if (v === on.has(t.id)) return;
    v ? on.add(t.id) : on.delete(t.id);
    t.set?.(v, world);
    hold.on = on.size > 0 || !!auto;
    drawTog();
  }

  // ── 매 프레임: loop 맨 앞 (지난 프레임이 얼마나 걸렸나 → 끊김이면 지난 프레임 기록을 남김)
  function begin(nowS) {
    const ms = nowS * 1000;
    pollGpu();
    if (lastBegin) {
      const dt = ms - lastBegin;
      if (dt < 1500) { // 탭을 다녀왔거나 화면이 덮였다 걷힌 건 빼고
        win.n++; win.worst = Math.max(win.worst, dt);
        const cr = curRec?.run;
        if (cr) { cr.n++; cr.t += dt; const b = Math.min(500, Math.round(dt)); cr.h[b] = (cr.h[b] || 0) + 1; }
        if (dt > SPIKE_MS && (curRec?.plaza || curRec?.where === 'match' || HOME[curRec?.where])) addSpike(curRec, dt, ms); // curRec = 방금 끝난 프레임 (그 프레임의 일이 이번 begin을 늦춤)
        if (auto) auto.acc.push(dt);
        if (tour?.phase === 'go') tour.dt.push(dt);
      }
    }
    lastBegin = ms;
    curRec = { id: ++frameN, t0: performance.now(), laps: null, rd: 0, gpu: null, ev: [], plaza: false, where: '', run: null, sh: 0 };
    lap.clear(); events.clear();
    if (!info.autoReset) info.reset();
  }
  // 그리기 바로 앞·뒤: 꺼 둔 덩어리를 숨겼다가 되돌림 + 그래픽카드 시간 재기 시작/끝
  let saved = [];
  let info0 = null, progs0 = new Set();
  function beforeRender(nowS) {
    saved = [];
    for (const id of on) {
      const t = TOGGLES.find((x) => x.id === id);
      if (!t.objs) continue;
      for (const o of objsOf(t, nowS)) { saved.push([o, o.visible]); o.visible = false; }
    }
    const inf = world.renderer.info;
    info0 = [inf.programs?.length || 0, inf.memory.textures, inf.memory.geometries];
    progs0 = new Set(inf.programs || []);
    if (on.has('mfreeze')) world.renderer.shadowMap.autoUpdate = false; // main.js가 매 프레임 다시 정하므로 끄기만 하면 됨
    curRec.rs = performance.now();
    if (tq && !q) { q = gl.createQuery(); gl.beginQuery(tq.TIME_ELAPSED_EXT, q); }
    return !on.has('all3d');
  }
  function afterRender() {
    if (q) { gl.endQuery(tq.TIME_ELAPSED_EXT); pend.push({ q, rec: curRec }); q = null; }
    curRec.rd = performance.now() - curRec.rs;
    for (const [o, v] of saved) o.visible = v;
    saved = [];
    const inf = world.renderer.info;
    const d = [(inf.programs?.length || 0) - info0[0], inf.memory.textures - info0[1], inf.memory.geometries - info0[2]];
    if (d[0] > 0) curRec.ev.push(`새 셰이더 ${d[0]}개 준비 (${whoUses(new Set(inf.programs.filter((p) => !progs0.has(p))))})`);
    if (d[1] > 0) curRec.ev.push(`새 그림 ${d[1]}장 올림`);
    if (d[2] > 2) curRec.ev.push(`새 모양 ${d[2]}개 올림`);
  }
  // 새로 만든 셰이더를 쓰는 물건 이름 (가장 가까운 이름 있는 조상, 없으면 재질 종류) — 새 셰이더가 생긴 프레임에만 (드묾)
  function whoUses(newProgs) {
    const names = new Map();
    world.scene.traverse((o) => {
      if (!o.material) return;
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        const pr = world.renderer.properties.get(m)?.currentProgram;
        if (!pr || !newProgs.has(pr)) continue;
        let a = o; while (a && !a.name) a = a.parent;
        let n = a?.name || m.type;
        if (n === 'plaza-people') { const up = []; for (let q = o; q !== a && up.length < 4; q = q.parent) up.push(q.type + (q.children.length > 1 ? q.children.length : '')); n += ` [${up.join('<')} · ${(o.geometry?.type || '').replace('Geometry', '')}${o.geometry?.attributes.position?.count || ''} · ${m.type.replace('Material', '')}${m.map ? '+그림' : ''}${m.transparent ? '+투명' : ''}${m.color ? ' #' + m.color.getHexString() : ''}]`; } // 사람·고양이·놀이 물건이 다 이 묶음이라 어느 것인지까지
        names.set(n, (names.get(n) || 0) + 1);
      }
    });
    const list = [...names].sort((x, y) => y[1] - x[1]).slice(0, 5).map(([n]) => n);
    return list.length ? list.join(', ') : '미리 준비한 것 · 화면 밖';
  }
  function pollGpu() {
    if (!tq) return;
    const disjoint = gl.getParameter(tq.GPU_DISJOINT_EXT);
    for (let i = pend.length - 1; i >= 0; i--) {
      const p = pend[i];
      if (!gl.getQueryParameter(p.q, gl.QUERY_RESULT_AVAILABLE)) continue;
      if (!disjoint) {
        p.rec.gpu = gl.getQueryParameter(p.q, gl.QUERY_RESULT) / 1e6;
        win.gpu += p.rec.gpu; win.gpuN++; if (p.rec.run) { p.rec.run.gpu += p.rec.gpu; p.rec.run.gpuN++; }
        if (auto) auto.gpu.push(p.rec.gpu);
        if (tour?.phase === 'go') tour.gpu.push(p.rec.gpu);
      }
      gl.deleteQuery(p.q); pend.splice(i, 1);
    }
    if (pend.length > 30) { for (const p of pend.splice(0, pend.length - 30)) gl.deleteQuery(p.q); }
  }
  // loop 맨 끝
  // kind = 'plaza' 광장 · 'start' 경기 시작 물결·소개 · 'match' 경기 중 · 'over' 결과 화면 · 'etc' 그 밖
  function frame(nowS, kind, game) {
    const r = curRec, inPlaza = kind === 'plaza' || kind === 'match' || !!HOME[kind];
    setWhere(kind, game);
    r.plaza = kind === 'plaza'; r.where = kind;
    r.js = performance.now() - r.t0;
    r.laps = new Map(lap);
    let named = 0; for (const [k, v] of r.laps) if (k[0] !== '_') named += v;
    const rest = r.js - r.rd - named; if (rest > 0.3) r.laps.set('이름 없는 계산', rest);
    for (const e of events) r.ev.push(e);
    frameEndMs = performance.now();
    if (inPlaza) {
      win.js += r.js - r.rd; win.rd += r.rd;
      for (const [k, v] of r.laps) if (k[0] !== '_') win.laps.set(k, (win.laps.get(k) || 0) + v);
    }
    if (kind === 'match' && run) { if (on.size || auto) run.skip++; else { r.run = run; runFrame(r); } }
    if (auto) stepAuto(nowS);
    if (tour) { const p = tour.phase, i = tour.i; stepTour(nowS); if (tour && (tour.phase !== p || tour.i !== i) && p === 'next') drawTour(); }
    if (!win.t0) win.t0 = nowS;
    if (nowS - win.t0 >= 0.5) {
      const n = Math.max(1, win.n);
      shown.fps = win.n / (nowS - win.t0); shown.worst = win.worst;
      shown.js = win.js / n; shown.rd = win.rd / n; shown.gpu = win.gpuN ? win.gpu / win.gpuN : null;
      shown.laps = [...win.laps].map(([k, v]) => [k, v / n]).sort((a, b) => b[1] - a[1]).slice(0, 3);
      Object.assign(win, { t0: nowS, n: 0, worst: 0, js: 0, rd: 0, gpu: 0, gpuN: 0 }); win.laps.clear();
      drawNums(nowS);
      if (openTab === 'spk') drawSpk();
    }
  }

  // ── 끊김 기록
  function addSpike(rec, dt, nowMs) {
    const laps = [...rec.laps].filter(([k]) => k[0] !== '_').sort((a, b) => b[1] - a[1]).slice(0, 3);
    const js = rec.js - rec.rd;
    const outside = longTasks.filter((t) => t.s > (rec.t0 + rec.js) - 1 && t.s < nowMs).reduce((a, t) => a + t.d, 0);
    const d = new Date();
    const near = marks.filter((m) => m.t > nowMs - dt - 1500 && m.t <= nowMs).map((m) => m.name);
    spikes.push({ near, at: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:${String(d.getSeconds()).padStart(2, '0')}`, t: nowMs, ms: dt, js, rd: rec.rd, rec, laps, ev: rec.ev.slice(), outside });
    const s = spikes[spikes.length - 1]; s.where = rec.where;
    if (rec.run) { rec.run.spk++; rec.run.spkL.push(s); }
    if (spikes.length > 30) spikes.shift();
  }
  function whyOf(list) { const o = {}; for (const s of list) { const w = causeOf(s).replace(/ \(.*|: .*/, ''); o[w] = (o[w] || 0) + 1; } return o; }
  function causeOf(s) {
    const gpu = s.rec.gpu;
    if (s.near?.some((n) => /창으로|탭 /.test(n))) return '창·탭을 바꿈 (게임 탓 아님)';
    if (s.ev.some((e) => e.startsWith('새 셰이더'))) return '새 그림 준비(셰이더 만들기)';
    if (gpu != null && gpu > s.ms * 0.5) return '그래픽카드' + (s.ev.includes('그림자 다시 그림') ? ' (그림자 다시 그린 프레임)' : '');
    if (s.rd > s.ms * 0.5) return '그리기 명령' + (s.ev.some((e) => e.startsWith('새 그림')) ? ' (새 그림 올리기)' : '');
    if (s.task && s.task.ms > s.ms * 0.4) return `누르기·타이머 등 따로 돈 계산: ${s.task.name} ${s.task.ms.toFixed(0)}ms`;
    if (s.js > s.ms * 0.4) return '계산: ' + (s.laps[0]?.[0] || '기타');
    if (s.outside > s.ms * 0.4) return '브라우저 쪽 긴 작업(화면 내보내기·그래픽 기다림·통신·메모리 정리 등)' + (s.ev.includes('그림자 다시 그림') ? ' · 그림자 다시 그린 프레임' : '');
    return stallText(s.ms, stallOf(s)) + (s.ev.includes('그림자 다시 그림') ? ' · 그림자 다시 그린 프레임' : '');
  }
  const f1 = (v) => (v == null ? '-' : v.toFixed(1));
  function spikeLine(s) {
    return `${s.at} [${PLACE[s.where] || '광장'}] ${s.ms.toFixed(0)}ms → ${causeOf(s)}\n   계산 ${f1(s.js)} · 그리기 명령 ${f1(s.rd)} · 그래픽카드 ${f1(s.rec.gpu)} · 브라우저 쪽 ${f1(s.outside)}ms · 멈춘 시계: 화면 ${stallOf(s).main.toFixed(0)} / 일꾼 ${stallOf(s).work?.toFixed(0) ?? '-'}ms`
      + (s.laps.length ? `\n   계산 1~3위: ${s.laps.map(([k, v]) => `${k} ${v.toFixed(1)}`).join(' · ')}` : '')
      + (s.ev.length ? `\n   일어난 일: ${s.ev.join(' · ')}` : '')
      + (s.near?.length ? `\n   그 전 1.5초: ${s.near.join(' · ')}` : '');
  }
  const recentCount = () => { const t = performance.now(); return spikes.filter((s) => t - s.t < 60000).length; };
  function drawSpk() {
    const list = spikes.slice(-10).reverse();
    spkEl.textContent = list.length ? `최근 끊김(50ms↑) ${list.length}개 — 위가 최신\n\n` + list.map(spikeLine).join('\n\n') : '아직 끊김이 없어요. 광장을 돌아다니거나 경기하다가 툭 끊기면 여기에 쌓여요.';
  }

  // ── 숫자
  function drawNums(nowS) {
    if ((where === 'match' || where === 'start') && !mOpen) { numsEl.textContent = where === 'match' ? `● 재는 중  ${shown.fps.toFixed(0)}fps · 끊김 ${run?.spk || 0} · 화질 ${lite.step}단계` : '경기가 시작되면 재요'; return; }
    if (minimized) { numsEl.textContent = `${shown.fps.toFixed(0)} fps · 끊김 ${recentCount()}`; return; }
    const shadowLbl = { soft: '부드럽게', hard: '딱딱하게', off: '끔' }[SHADOW_MODE];
    numsEl.textContent = `${shown.fps.toFixed(0)} fps  (가장 느린 프레임 ${shown.worst.toFixed(0)}ms) · 끊김(50ms↑) 최근 1분 ${recentCount()}번\n`
      + `계산 ${f1(shown.js)}ms · 그리기 명령 ${f1(shown.rd)}ms · 그래픽카드 ${tq ? f1(shown.gpu) + 'ms' : '(못 잼)'}\n`
      + `그리기 ${world.renderer.info.render.calls}회${curRec?.sh ? `(그중 그림자 ${curRec.sh})` : ''} · 삼각형 ${(world.renderer.info.render.triangles / 1000).toFixed(0)}k · 선명도 ×${world.renderer.getPixelRatio().toFixed(2)} · 가볍게 ${world.step?.() ?? lite.step}단계 · 그림자 ${shadowLbl}\n`
      + (shown.laps.length ? `무거운 계산: ${shown.laps.map(([k, v]) => `${k} ${v.toFixed(1)}`).join(' · ')}` : '무거운 계산: -')
      + (prepBusy() ? `\n🎒 경기 준비물 가방: 남은 준비 ${prepLeft()}묶음` : '')
      + (on.size ? `\n⚠️ 꺼 둔 것: ${[...on].map((id) => TOGGLES.find((t) => t.id === id).label).join(', ')}` : '')
      + (auto ? `\n⏱️ 자동으로 재는 중… ${auto.label} (${auto.i + 1}/${auto.steps.length}) — 마우스·키보드를 만지지 마세요` : '');
  }

  // ── 껐다 켜기 화면
  function drawTog() {
    if (openTab !== 'tog') return;
    const btns = TOGGLES.filter(usable).map((t) => `<button data-t="${t.id}" class="${on.has(t.id) ? 'on' : ''}" ${t.ok && !t.ok() ? 'disabled' : ''} ${auto ? 'disabled' : ''}>${t.label}</button>`).join(' ');
    let res = '';
    if (results) {
      const base = results.base;
      const rows = results.rows.slice().sort((a, b) => (b.gain - a.gain));
      const maxG = Math.max(1, ...rows.map((r) => r.gain));
      res = `<div style="margin-top:8px">📊 결과 (켜 둔 그대로 ${base.fps.toFixed(0)}fps · 프레임 ${base.ms.toFixed(1)}ms${base.gpu != null ? ` · 그래픽카드 ${base.gpu.toFixed(1)}ms` : ''})${results.capped ? '<br>※ 이미 화면 최고 속도라 fps 차이가 작게 나와요 → 그래픽카드 ms 줄어든 것을 보세요' : ''}</div>
<table>${rows.map((r) => `<tr><td>${r.label}</td><td>${r.fps.toFixed(0)}fps</td><td>${r.gain >= 0 ? '−' : '+'}${Math.abs(r.gain).toFixed(1)}ms</td><td>${r.gpuGain != null ? `카드 −${r.gpuGain.toFixed(1)}` : ''}</td><td><span class="bar" style="width:${Math.max(0, (r.gain / maxG) * 90).toFixed(0)}px"></span></td></tr>`).join('')}</table>`;
    }
    togEl.innerHTML = `<div style="opacity:.8;margin-bottom:5px">누르면 그것만 꺼요(다시 누르면 켜짐). 위 fps가 얼마나 오르는지 보세요.</div>${btns}
<div style="margin-top:7px"><button data-b="auto" ${auto ? 'disabled' : ''}>▶ 전부 자동으로 재기 (약 1분, 가만히 두기)</button> ${on.size && !auto ? '<button data-b="alloff">모두 다시 켜기</button>' : ''}</div>${res}`;
  }

  // ── 자동 재기: 처음 그대로 → 하나씩 끄고 재기 → 다시 처음 그대로
  function startAuto() {
    for (const id of [...on]) setToggle(TOGGLES.find((t) => t.id === id), false);
    const list = TOGGLES.filter((t) => usable(t) && (!t.ok || t.ok()));
    const steps = [{ base: true, label: '켜 둔 그대로' }, ...list.map((t) => ({ t, label: t.label })), { base: true, label: '켜 둔 그대로(확인)' }];
    auto = { steps, i: -1, phase: 'next', until: 0, acc: [], gpu: [], label: '', out: [] };
    hold.on = true;
    results = null;
    drawTog();
  }
  function stepAuto(nowS) {
    const a = auto;
    if (a.phase === 'next') {
      a.i++;
      if (a.i >= a.steps.length) return finishAuto();
      const s = a.steps[a.i];
      a.label = s.label;
      if (s.t) setToggle(s.t, true);
      a.phase = 'settle'; a.until = nowS + (s.t?.settle || 1.2);
    } else if (a.phase === 'settle' && nowS >= a.until) {
      a.acc = []; a.gpu = []; a.phase = 'measure'; a.until = nowS + 3;
    } else if (a.phase === 'measure' && nowS >= a.until) {
      const s = a.steps[a.i];
      const sorted = a.acc.slice().sort((x, y) => x - y);
      const ms = sorted.length ? sorted.reduce((x, y) => x + y, 0) / sorted.length : 0;
      const gpu = a.gpu.length ? a.gpu.reduce((x, y) => x + y, 0) / a.gpu.length : null;
      a.out.push({ s, ms, fps: ms ? 1000 / ms : 0, gpu });
      if (s.t) setToggle(s.t, false);
      a.phase = s.t?.settle ? 'cool' : 'next'; a.until = nowS + (s.t?.settle || 0);
    } else if (a.phase === 'cool' && nowS >= a.until) a.phase = 'next';
  }
  function finishAuto() {
    const a = auto;
    auto = null; hold.on = on.size > 0;
    const bases = a.out.filter((o) => o.s.base);
    const base = { ms: bases.reduce((x, o) => x + o.ms, 0) / bases.length, gpu: bases[0].gpu != null ? bases.reduce((x, o) => x + (o.gpu || 0), 0) / bases.length : null };
    base.fps = 1000 / base.ms;
    const rows = a.out.filter((o) => !o.s.base).map((o) => ({ label: o.s.label, fps: o.fps, gain: base.ms - o.ms, gpuGain: base.gpu != null && o.gpu != null ? base.gpu - o.gpu : null }));
    results = { base, rows, capped: base.fps > 55 && rows.every((r) => r.fps < base.fps + 5), at: new Date().toLocaleString('ko-KR'), where };
    drawTog();
  }

  // ── 복사
  function copyText() {
    const lines = [`🔎 렉 찾기 기록 (${new Date().toLocaleString('ko-KR')}) · 버전 ${__BUILD__}`,
      `화면 ${innerWidth}×${innerHeight} · 화면 배율 ${devicePixelRatio} · 선명도 ×${world.renderer.getPixelRatio().toFixed(2)} · 가볍게 ${world.step?.() ?? lite.step}단계 · 분위기 ${'ABCD'[look.level0] || '?'} · 그래픽카드 ${gpuName || '알 수 없음'}`,
      `지금 [${PLACE[where] || where}${where === 'plaza' || HOME[where] ? ` 카메라 ${['x', 'y', 'z'].map((k) => world.camera.position[k].toFixed(0)).join(',')}` : ''}]: ${shown.fps.toFixed(0)}fps · 가장 느린 프레임 ${shown.worst.toFixed(0)}ms · 계산 ${f1(shown.js)} · 그리기 명령 ${f1(shown.rd)} · 그래픽카드 ${f1(shown.gpu)}ms · 그리기 ${world.renderer.info.render.calls}회 · 끊김 최근 1분 ${recentCount()}번`,
      `무거운 계산: ${shown.laps.map(([k, v]) => `${k} ${v.toFixed(1)}`).join(' · ') || '-'}`];
    const cur = sumRun(run), all = cur ? [...runs, cur] : runs; // 경기 중에 복사해도 지금 판이 들어가게
    if (tourRows.length) lines.push('', ...tourRows.map(tourText));
    if (all.length) lines.push('', `🏓 경기 기록 ${all.length}판${cur ? ' (마지막은 치는 중)' : ''}`, ...all.map(runLine));
    if (results) {
      lines.push('', `📊 껐다 켜기 결과 [${PLACE[results.where] || '광장'}] (${results.at}) — 켜 둔 그대로 ${results.base.fps.toFixed(0)}fps / ${results.base.ms.toFixed(1)}ms / 카드 ${f1(results.base.gpu)}ms`);
      for (const r of results.rows.slice().sort((a, b) => b.gain - a.gain)) lines.push(`  ${r.label}: ${r.fps.toFixed(0)}fps (프레임 ${r.gain >= 0 ? '−' : '+'}${Math.abs(r.gain).toFixed(1)}ms${r.gpuGain != null ? `, 카드 −${r.gpuGain.toFixed(1)}ms` : ''})`);
    }
    if (entryLog.length) { lines.push('', '🚪 접속 기록 (주소를 연 뒤 초 · 앞 단계부터 걸린 초)'); entryLog.forEach((e, i) => lines.push(`  ${(e.t / 1000).toFixed(1)}  +${((e.t - (i ? entryLog[i - 1].t : 0)) / 1000).toFixed(1)}  ${e.name}`)); }
    if (spikes.length) { lines.push('', `⚡ 끊김 최근 ${Math.min(15, spikes.length)}개`); for (const s of spikes.slice(-15)) lines.push(spikeLine(s)); }
    if (marks.length) { lines.push('', '🕒 있었던 일 (최근 20개)'); for (const m of marks.slice(-20)) { const d = new Date(Date.now() - (performance.now() - m.t)); lines.push(`  ${d.toTimeString().slice(0, 8)}  ${m.name}`); } }
    const txt = lines.join('\n');
    const done = () => { copyBtn.textContent = '✅ 복사됨'; setTimeout(() => (copyBtn.textContent = '📋 복사'), 1500); };
    (navigator.clipboard?.writeText(txt) || Promise.reject()).then(done, () => { // 복사가 막힌 브라우저: 글 상자를 띄워 직접 복사
      const ta = document.createElement('textarea'); ta.value = txt; ta.style.cssText = 'width:100%;height:160px;margin-top:6px;font:11px monospace';
      el.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch {}
    });
  }
  const copyBtn = el.querySelector('[data-b="copy"]');

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const t = TOGGLES.find((x) => x.id === b.dataset.t);
    if (t) { setToggle(t, !on.has(t.id)); return; }
    const k = b.dataset.b;
    if (k === 'tog' || k === 'spk') {
      openTab = openTab === k ? '' : k;
      layout();
      el.querySelector('[data-b="tog"]').classList.toggle('on', openTab === 'tog');
      el.querySelector('[data-b="spk"]').classList.toggle('on', openTab === 'spk');
      if (openTab === 'tog') drawTog(); else if (openTab === 'spk') drawSpk();
    } else if (k === 'copy') copyText();
    else if (k === 'min') { if (where === 'match' || where === 'start') mOpen = !mOpen; else minimized = !minimized; layout(); }
    else if (k === 'high') { const u = new URL(location.href); for (const n of ['lite', 'glass']) u.searchParams.delete(n); if (!HIGH) { u.searchParams.set('lite', '0'); u.searchParams.set('glass', '1'); } location.href = u; }
    else if (k === 'clr') { runs = []; try { localStorage.removeItem(RUN_KEY); } catch {} drawRuns(); }
    else if (k === 'auto') startAuto();
    else if (k === 'tour') { startTour(); drawTour(); }
    else if (k === 'alloff') for (const id of [...on]) setToggle(TOGGLES.find((x) => x.id === id), false);
  });

  drawRuns();
  return { use, begin, beforeRender, afterRender, frame, get skip3D() { return on.has('all3d'); } };
}
