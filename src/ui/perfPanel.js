// 🔎 렉 찾기 판 (optimization.md 9번, 12/12): 주소에 ?fps=1을 붙이면 화면 위 가운데에 뜬다 (일반 사용자에게는 안 보임)
//  ① 숫자: 초당 프레임 · 가장 느린 프레임 · 계산(JS) / 그리기 명령 / 그래픽카드 시간 · 무거운 계산 1~3위
//  ② 🔧 껐다 켜기: 광장의 덩어리(사람·고양이·바다·연말 장식…)와 설정(그림자·선명도·색보정·유리 흐림)을 하나씩 꺼 보며 fps가 얼마나 오르는지
//     '▶ 전부 자동으로 재기' = 하나씩 3초씩 껐다 켜며 재서 표로 (카메라를 가만히 둔 채)
//  ③ ⚡ 끊김 기록: 50ms보다 오래 걸린 프레임마다 그 프레임에 무엇이 시간을 썼는지 / 무슨 일이 있었는지 (새 셰이더·그림자 다시 그림·새 그림 올림·프레임 밖 긴 작업)
//  📋 복사 = 위 내용을 글로 복사 → 대화창에 붙여 주면 원인을 찾는다
// 끄기는 '그리는 순간에만' 숨겼다가 바로 되돌림 → 게임 상태는 그대로 (보이기만 잠깐 다름)
import { lap, events, hold, marks } from '../perfProbe.js';
import { look, lite, pxRatio } from '../plazaLook.js';
import { SHADOW_MODE } from '../scene.js';
import { prepBusy, prepLeft } from '../matchPrep.js';

const SPIKE_MS = 50;
const byName = (...names) => (scene) => { const out = []; scene.traverse((o) => { if (names.includes(o.name)) out.push(o); }); return out; };
const byPrefix = (pre) => (scene) => { const out = []; scene.traverse((o) => { if (o.name.startsWith(pre) && !o.parent?.name.startsWith(pre)) out.push(o); }); return out; };

// 껐다 켜 볼 것들. objs = 그리는 동안 숨길 덩어리, on/off = 설정 바꾸기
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
  { id: 'px', label: '🔍 화면 선명도 절반', set: (on, w) => w.renderer.setPixelRatio(on ? Math.max(0.5, pxRatio() / 2) : pxRatio()) },
  { id: 'glass', label: '🪟 창 뒤 흐림(유리)', set: (on) => document.documentElement.classList.toggle('lite-glass', on || GLASS0), ok: () => !GLASS0 },
  { id: 'shadow', label: '🌑 그림자 (누르면 잠깐 멈칫)', settle: 3, set: (on, w) => { const s = sun(w); if (s) s.castShadow = !on; }, ok: () => SHADOW_MODE !== 'off' },
  { id: 'all3d', label: '🖼️ 3D 전부 안 그리기', skip: true },
];
let GLASS0 = false;
const sun = (w) => w.scene.children.find((o) => o.isDirectionalLight);

export function createPerfPanel(world) {
  look.level0 = look.level;
  GLASS0 = document.documentElement.classList.contains('lite-glass');
  const gl = world.renderer.getContext();
  const tq = gl.getExtension?.('EXT_disjoint_timer_query_webgl2');
  let gpuName = '';
  try { const dbg = gl.getExtension('WEBGL_debug_renderer_info'); gpuName = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : ''; } catch {}
  gpuName = String(gpuName).replace(/^ANGLE \((.*)\)$/, '$1').replace(/, (OpenGL|Direct3D|D3D)[^,]*$/i, '').replace(/\s*\(0x[0-9a-f]+\)/gi, '').slice(0, 80);

  // ── 화면
  const el = document.createElement('div');
  el.id = 'perf-panel';
  el.style.cssText = 'position:fixed;left:50%;top:8px;transform:translateX(-50%);z-index:9999;padding:7px 10px;border-radius:10px;background:rgba(10,14,22,.82);color:#fff;font:12px/1.5 ui-monospace,Menlo,Consolas,monospace;max-width:min(560px,96vw);max-height:80vh;overflow:auto;box-shadow:0 4px 18px rgba(0,0,0,.35)';
  el.innerHTML = `<div data-k="nums" style="white-space:pre"></div>
<div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:5px">
<button data-b="tog">🔧 껐다 켜기</button><button data-b="spk">⚡ 끊김 기록</button><button data-b="copy">📋 복사</button><button data-b="min">－</button></div>
<div data-k="tog" style="display:none;margin-top:6px"></div>
<div data-k="spk" style="display:none;margin-top:6px;white-space:pre-wrap"></div>`;
  const css = document.createElement('style');
  css.textContent = `#perf-panel button{font:12px/1.2 inherit;font-family:inherit;padding:4px 8px;border-radius:7px;border:1px solid rgba(255,255,255,.25);background:rgba(255,255,255,.1);color:#fff;cursor:pointer}
#perf-panel button.on{background:#e8553d;border-color:#ff9a85}#perf-panel button:disabled{opacity:.35;cursor:default}
#perf-panel table{border-collapse:collapse;margin-top:6px;width:100%}#perf-panel td{padding:1px 6px 1px 0;white-space:nowrap}
#perf-panel .bar{display:inline-block;height:8px;background:#5fd38a;border-radius:3px;vertical-align:middle}`;
  document.head.appendChild(css);
  document.body.appendChild(el);
  for (const ev of ['pointerdown', 'pointerup', 'click', 'wheel', 'touchstart', 'mousedown']) el.addEventListener(ev, (e) => e.stopPropagation()); // 광장 걷기로 안 넘어가게
  const $k = (k) => el.querySelector(`[data-k="${k}"]`);
  const numsEl = $k('nums'), togEl = $k('tog'), spkEl = $k('spk');
  let minimized = false, openTab = '';

  // ── 재기 상태
  const on = new Set(); // 지금 꺼 둔 것
  let objCache = new Map(), objT = -9;
  let lastBegin = 0, frameN = 0, curRec = null, frameEndMs = 0;
  const win = { t0: 0, n: 0, worst: 0, js: 0, rd: 0, gpu: 0, gpuN: 0, laps: new Map() }; // 0.5초 묶음
  const shown = { fps: 0, worst: 0, js: 0, rd: 0, gpu: null, laps: [] };
  const spikes = []; // 최근 끊김
  const longTasks = [];
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) { longTasks.push({ s: e.startTime, d: e.duration }); if (longTasks.length > 60) longTasks.shift(); } }).observe({ type: 'longtask', buffered: false }); } catch {}
  const pend = []; // 그래픽카드 시간 재기 (EXT_disjoint_timer_query_webgl2 — 없는 브라우저도 있음)
  let q = null;
  // 자동 재기
  let auto = null, results = null;

  function objsOf(t, now) {
    if (now - objT > 1) { objCache = new Map(); objT = now; } // 새로 생긴 것(연말 장식 등)도 잡게 1초마다 다시 찾음
    if (!objCache.has(t.id)) objCache.set(t.id, t.objs(world.scene));
    return objCache.get(t.id);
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
        if (dt > SPIKE_MS && curRec?.plaza) addSpike(curRec, dt, ms); // curRec = 방금 끝난 프레임 (그 프레임의 일이 이번 begin을 늦춤)
        if (auto) auto.acc.push(dt);
      }
    }
    lastBegin = ms;
    curRec = { id: ++frameN, t0: performance.now(), laps: null, rd: 0, gpu: null, ev: [], plaza: false };
    lap.clear(); events.clear();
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
        const n = a?.name || m.type;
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
        win.gpu += p.rec.gpu; win.gpuN++;
        if (auto) auto.gpu.push(p.rec.gpu);
      }
      gl.deleteQuery(p.q); pend.splice(i, 1);
    }
    if (pend.length > 30) { for (const p of pend.splice(0, pend.length - 30)) gl.deleteQuery(p.q); }
  }
  // loop 맨 끝
  function frame(nowS, inPlaza) {
    const r = curRec;
    r.plaza = inPlaza;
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
    if (auto) stepAuto(nowS);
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
    if (spikes.length > 30) spikes.shift();
  }
  function causeOf(s) {
    const gpu = s.rec.gpu;
    if (s.near?.some((n) => /창으로|탭 /.test(n))) return '창·탭을 바꿈 (게임 탓 아님)';
    if (s.ev.some((e) => e.startsWith('새 셰이더'))) return '새 그림 준비(셰이더 만들기)';
    if (gpu != null && gpu > s.ms * 0.5) return '그래픽카드' + (s.ev.includes('그림자 다시 그림') ? ' (그림자 다시 그린 프레임)' : '');
    if (s.rd > s.ms * 0.5) return '그리기 명령' + (s.ev.some((e) => e.startsWith('새 그림')) ? ' (새 그림 올리기)' : '');
    if (s.js > s.ms * 0.4) return '계산: ' + (s.laps[0]?.[0] || '기타');
    if (s.outside > s.ms * 0.4) return '브라우저 쪽 긴 작업(화면 내보내기·그래픽 기다림·통신·메모리 정리 등)' + (s.ev.includes('그림자 다시 그림') ? ' · 그림자 다시 그린 프레임' : '');
    return '알 수 없음(그래픽카드 기다림·메모리 정리·다른 프로그램 등)' + (s.ev.includes('그림자 다시 그림') ? ' · 그림자 다시 그린 프레임' : '');
  }
  const f1 = (v) => (v == null ? '-' : v.toFixed(1));
  function spikeLine(s) {
    return `${s.at}  ${s.ms.toFixed(0)}ms → ${causeOf(s)}\n   계산 ${f1(s.js)} · 그리기 명령 ${f1(s.rd)} · 그래픽카드 ${f1(s.rec.gpu)} · 브라우저 쪽 ${f1(s.outside)}ms`
      + (s.laps.length ? `\n   계산 1~3위: ${s.laps.map(([k, v]) => `${k} ${v.toFixed(1)}`).join(' · ')}` : '')
      + (s.ev.length ? `\n   일어난 일: ${s.ev.join(' · ')}` : '')
      + (s.near?.length ? `\n   그 전 1.5초: ${s.near.join(' · ')}` : '');
  }
  const recentCount = () => { const t = performance.now(); return spikes.filter((s) => t - s.t < 60000).length; };
  function drawSpk() {
    const list = spikes.slice(-10).reverse();
    spkEl.textContent = list.length ? `최근 끊김(50ms↑) ${list.length}개 — 위가 최신\n\n` + list.map(spikeLine).join('\n\n') : '아직 끊김이 없어요. 광장을 돌아다니다가 툭 끊기면 여기에 쌓여요.';
  }

  // ── 숫자
  function drawNums(nowS) {
    if (minimized) { numsEl.textContent = `${shown.fps.toFixed(0)} fps · 끊김 ${recentCount()}`; return; }
    const shadowLbl = { soft: '부드럽게', hard: '딱딱하게', off: '끔' }[SHADOW_MODE];
    numsEl.textContent = `${shown.fps.toFixed(0)} fps  (가장 느린 프레임 ${shown.worst.toFixed(0)}ms) · 끊김(50ms↑) 최근 1분 ${recentCount()}번\n`
      + `계산 ${f1(shown.js)}ms · 그리기 명령 ${f1(shown.rd)}ms · 그래픽카드 ${tq ? f1(shown.gpu) + 'ms' : '(못 잼)'}\n`
      + `그리기 ${world.renderer.info.render.calls}회 · 삼각형 ${(world.renderer.info.render.triangles / 1000).toFixed(0)}k · 선명도 ×${world.renderer.getPixelRatio().toFixed(2)} · 가볍게 ${lite.step}단계 · 그림자 ${shadowLbl}\n`
      + (shown.laps.length ? `무거운 계산: ${shown.laps.map(([k, v]) => `${k} ${v.toFixed(1)}`).join(' · ')}` : '무거운 계산: -')
      + (prepBusy() ? `\n🎒 경기 준비물 가방: 남은 준비 ${prepLeft()}묶음` : '')
      + (on.size ? `\n⚠️ 꺼 둔 것: ${[...on].map((id) => TOGGLES.find((t) => t.id === id).label).join(', ')}` : '')
      + (auto ? `\n⏱️ 자동으로 재는 중… ${auto.label} (${auto.i + 1}/${auto.steps.length}) — 마우스·키보드를 만지지 마세요` : '');
  }

  // ── 껐다 켜기 화면
  function drawTog() {
    if (openTab !== 'tog') return;
    const btns = TOGGLES.map((t) => `<button data-t="${t.id}" class="${on.has(t.id) ? 'on' : ''}" ${t.ok && !t.ok() ? 'disabled' : ''} ${auto ? 'disabled' : ''}>${t.label}</button>`).join(' ');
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
    const usable = TOGGLES.filter((t) => !t.ok || t.ok());
    const steps = [{ base: true, label: '켜 둔 그대로' }, ...usable.map((t) => ({ t, label: t.label })), { base: true, label: '켜 둔 그대로(확인)' }];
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
    results = { base, rows, capped: base.fps > 55 && rows.every((r) => r.fps < base.fps + 5), at: new Date().toLocaleString('ko-KR') };
    drawTog();
  }

  // ── 복사
  function copyText() {
    const lines = [`🔎 렉 찾기 기록 (${new Date().toLocaleString('ko-KR')})`,
      `화면 ${innerWidth}×${innerHeight} · 화면 배율 ${devicePixelRatio} · 선명도 ×${world.renderer.getPixelRatio().toFixed(2)} · 가볍게 ${lite.step}단계 · 분위기 ${'ABCD'[look.level0] || '?'} · 그래픽카드 ${gpuName || '알 수 없음'}`,
      `지금: ${shown.fps.toFixed(0)}fps · 가장 느린 프레임 ${shown.worst.toFixed(0)}ms · 계산 ${f1(shown.js)} · 그리기 명령 ${f1(shown.rd)} · 그래픽카드 ${f1(shown.gpu)}ms · 그리기 ${world.renderer.info.render.calls}회 · 끊김 최근 1분 ${recentCount()}번`,
      `무거운 계산: ${shown.laps.map(([k, v]) => `${k} ${v.toFixed(1)}`).join(' · ') || '-'}`];
    if (results) {
      lines.push('', `📊 껐다 켜기 결과 (${results.at}) — 켜 둔 그대로 ${results.base.fps.toFixed(0)}fps / ${results.base.ms.toFixed(1)}ms / 카드 ${f1(results.base.gpu)}ms`);
      for (const r of results.rows.slice().sort((a, b) => b.gain - a.gain)) lines.push(`  ${r.label}: ${r.fps.toFixed(0)}fps (프레임 ${r.gain >= 0 ? '−' : '+'}${Math.abs(r.gain).toFixed(1)}ms${r.gpuGain != null ? `, 카드 −${r.gpuGain.toFixed(1)}ms` : ''})`);
    }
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
      togEl.style.display = openTab === 'tog' ? '' : 'none';
      spkEl.style.display = openTab === 'spk' ? '' : 'none';
      el.querySelector('[data-b="tog"]').classList.toggle('on', openTab === 'tog');
      el.querySelector('[data-b="spk"]').classList.toggle('on', openTab === 'spk');
      if (openTab === 'tog') drawTog(); else if (openTab === 'spk') drawSpk();
    } else if (k === 'copy') copyText();
    else if (k === 'min') { minimized = !minimized; b.textContent = minimized ? '＋' : '－'; }
    else if (k === 'auto') startAuto();
    else if (k === 'alloff') for (const id of [...on]) setToggle(TOGGLES.find((x) => x.id === id), false);
  });

  return { begin, beforeRender, afterRender, frame, get skip3D() { return on.has('all3d'); } };
}
