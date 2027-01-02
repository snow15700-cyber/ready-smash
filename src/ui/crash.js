// 🛟 그래픽 실패·오류 안내 (docs/public-launch/HANDOVER.md L-15)
//  ① 3D(WebGL2)를 켤 수 없음 → 큰 안내 창 (state.js가 부름, showFatal)
//  ② 게임 중 그래픽이 멈춤(webglcontextlost) → 새로고침 안내 · 저절로 돌아오면 사라짐 (watchGL)
//  ③ 예상 못 한 오류(window error · unhandledrejection) → 아래 작은 알림 (1분에 한 번까지)
//  ④ 새 버전이 올라와 화면 조각을 못 불러옴(vite:preloadError) → 첫 화면을 다시 받아 견줘 보고 진짜일 때만 '새 버전이 나왔어요'
//  최근 오류 20개는 localStorage 'smash-errs'에 모아 둔다 (나중에 에러 추적 서비스로 보낼 자리 = report)
//  다른 파일을 불러오지 않는다: main.js 맨 처음에 불러와서, 다른 파일이 터져도 이 안내는 뜨게.
const CSS = `
.sm-crash{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;background:rgba(11,16,32,.72);font-family:var(--font-ui,'Pretendard Variable',system-ui,sans-serif)}
.sm-crash.soft{background:rgba(11,16,32,.55)}
.sm-card{width:min(340px,calc(100vw - 32px));box-sizing:border-box;padding:22px 22px 18px;border-radius:20px;text-align:center;color:#fff;background:rgba(28,38,66,.94);border:1px solid rgba(255,255,255,.32);box-shadow:0 16px 40px rgba(0,0,0,.3)}
.sm-card .em{font-size:40px;line-height:1}
.sm-card h2{margin:8px 0 6px;font-size:20px;font-weight:700;color:#fff}
.sm-card p{margin:0 0 4px;font-size:14px;line-height:1.55;color:#dfe6f5}
.sm-card small{display:block;margin-top:8px;font-size:12px;color:#9fb0cf}
.sm-btns{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:14px}
.sm-b{cursor:pointer;border:0;border-radius:999px;padding:9px 18px;font:700 15px var(--font-ui,'Pretendard Variable',system-ui,sans-serif);color:#fff;background:linear-gradient(135deg,#ff9a52,#f06a1f);box-shadow:0 6px 18px rgba(200,90,20,.35)}
.sm-b.g{background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.32);box-shadow:none}
.sm-pill{position:fixed;left:50%;bottom:22px;z-index:100000;transform:translate(-50%,8px);opacity:0;transition:opacity .25s,transform .25s;display:flex;align-items:center;gap:10px;max-width:calc(100vw - 24px);box-sizing:border-box;padding:8px 8px 8px 16px;border-radius:999px;color:#fff;font:14px var(--font-ui,'Pretendard Variable',system-ui,sans-serif);background:rgba(28,38,66,.92);border:1px solid rgba(255,255,255,.3);box-shadow:0 8px 22px rgba(0,0,0,.25)}
.sm-pill.show{opacity:1;transform:translate(-50%,0)}
.sm-pill .sm-b{padding:6px 12px;font-size:13px;white-space:nowrap}
.sm-pill .x{cursor:pointer;opacity:.7;padding:0 6px;font-size:16px;background:none;border:0;color:#fff}
`;
let styled = false;
export function style() { // 안내 창 모양(.sm-crash·.sm-card·.sm-b)
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = CSS;
  document.head.appendChild(s);
}
const reload = () => location.reload();
export const plain = (t) => (/quiet-(hud|m)\b/.test(document.documentElement.className) ? t.replace(/^[^\p{L}\p{N}]+/u, '') : t); // 🌙 조용한 화면: 글 앞 그림 글자 없이

// ── 오류 모아 두기 (최근 20개) — 나중에 Sentry 같은 서비스를 정하면 여기서 보낸다
const ERR_KEY = 'smash-errs';
export function report(kind, err) {
  try {
    const e = { t: new Date().toISOString(), kind, msg: String(err?.message || err || '').slice(0, 300), stack: String(err?.stack || '').slice(0, 600), url: location.pathname + location.search };
    const list = JSON.parse(localStorage.getItem(ERR_KEY) || '[]');
    list.push(e);
    localStorage.setItem(ERR_KEY, JSON.stringify(list.slice(-20)));
  } catch { /* 저장 못 해도 그만 */ }
}

// ── ① 3D를 켤 수 없음 (다른 안내보다 먼저 — 이게 뜨면 아래 알림은 안 띄움)
let fatal = false;
export function showFatal(err) {
  report('webgl', err);
  if (fatal) return;
  fatal = true;
  style();
  const d = document.createElement('div');
  d.className = 'sm-crash';
  // 12/14: 브라우저(크롬·엣지)는 그래픽이 한 번 멈추면 그 사이트 3D를 잠깐 막음 → 새로고침으론 안 풀리고 창을 모두 닫았다 열어야 풀림.
  //  09시도 3D라서 '09시 출근하기만 하기' 버튼은 뺌 (09시 쪽 같은 안내 = public/until09/index.html noGL)
  d.innerHTML = `<div class="sm-card"><div class="em">🖥️</div><h2>3D 화면을 켤 수 없어요</h2>
<p style="text-align:left">1. 크롬·엣지 창을 <b>모두 닫고</b> 다시 열어 주세요<br>2. 그래도 안 되면 브라우저 설정에서<br>&nbsp;&nbsp;&nbsp;&nbsp;<b>'그래픽 가속 사용'</b>을 켜 주세요</p>
<small>엣지: 설정 → 시스템 및 성능 · 크롬: 설정 → 시스템</small>
<div class="sm-btns"><button class="sm-b" data-a="re">${plain('🔄 다시 시도')}</button></div></div>`;
  d.querySelector('[data-a=re]').onclick = reload;
  document.body.appendChild(d);
}
// 렌더러를 만들기 전에 WebGL2가 되는지 미리 본다 (Three.js는 WebGL2만 씀). 본 뒤엔 바로 놓아 준다.
export function canWebGL2() {
  try {
    const g = document.createElement('canvas').getContext('webgl2');
    if (!g) return false;
    g.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch { return false; }
}

// ── ② 게임 중 그래픽이 멈춤 (메인 캔버스) — 저절로 돌아오면 창을 걷는다
//  뽑기 연출 중(body.gacha-on·pz-gacha)에는 창을 띄우지 않는다: 연출은 2D라 끝까지 볼 수 있고, 그동안 뒤의 3D는 쉬는 중.
//  연출이 끝났을 때도 3D가 안 돌아왔으면 그때 창을 띄운다 (12/15, 뽑기 중 새로고침 → 결과를 못 보던 문제)
let lostEl = null, glLost = false, held = false;
// 🔎 원인 찾기 기록 (12/15): 그래픽이 꺼진 순간 무엇을 하던 중인지 — 창 아래 작은 글씨로 보여 줌 → 사용자가 사진만 보내면 됨
const glEvents = [];
let gpuName = '';
const MODE_KO = { idle: '시작 전', turn: '손잡이 돌리는', pick: '캡슐 집는', open: '캡슐 두드리는', mythCut: '신화 컷신', wait: '전설 등장 뒤', drop: '공 떨어지는', tap: '공 깨기', busy: '공 깨지는', legend: '전설 등장', legendWait: '전설 등장 뒤', done: '결과 보기' };
function phaseNow() {
  const g = window.__gachaInfo?.();
  if (g?.active) return `뽑기 ${g.n}회 '${MODE_KO[g.mode] || g.mode}' 중(연 지 ${g.t}초)${g.exiting ? ' · 나가는 중' : ''}`;
  if (document.body.classList.contains('pz-gacha')) return '뽑기방 들어가는 중';
  return '뽑기 밖';
}
export function noteGL(kind) { // kind: '3D 꺼짐' | '2D 리셋' | '3D 돌아옴' (gachaShop.js·gachaShow.js도 부름)
  const e = `${kind} · ${phaseNow()} · ${Math.round(performance.now() / 1000)}초`;
  glEvents.push(e);
  report('glNote', e);
  if (lostEl) fillWhy();
}
function browserName() {
  const ua = navigator.userAgent;
  const m = ua.match(/Edg\/(\d+)/) || ua.match(/Whale\/(\d+)/) || ua.match(/Chrome\/(\d+)/) || ua.match(/Firefox\/(\d+)/);
  return m ? `${m[0].split('/')[0].replace('Edg', 'Edge')} ${m[1]}` : '';
}
function fillWhy() {
  const el = lostEl?.querySelector('.why');
  if (!el) return;
  el.textContent = ['기록: ' + glEvents.slice(-4).join(' / '), [gpuName, browserName(), `화면 배율 ${devicePixelRatio}`].filter(Boolean).join(' · ')].join('\n');
}
const covered = () => document.body.classList.contains('gacha-on') || document.body.classList.contains('pz-gacha'); // 뽑기 기계 연출 ~ 뽑기 화면 나가기까지
export function watchGL(canvas) {
  try { // 그래픽 칩 이름 (기록용)
    const gl = canvas.getContext('webgl2'), x = gl?.getExtension('WEBGL_debug_renderer_info');
    gpuName = String((x && gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) || '').replace(/^ANGLE \((.*)\)$/, '$1').replace(/Direct3D.*$/, '').replace(/,\s*$/, '').slice(0, 60);
  } catch { /* 몰라도 그만 */ }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); // 브라우저가 다시 살려 줄 수 있게
    noteGL('3D 꺼짐');
    glLost = true;
    report('glLost', covered() ? 'webglcontextlost (gacha)' : 'webglcontextlost');
    if (covered()) { held = true; return; }
    showLost();
  });
  canvas.addEventListener('webglcontextrestored', () => { noteGL('3D 돌아옴'); glLost = false; held = false; lostEl?.remove(); lostEl = null; });
  // 뽑기 연출이 닫히면: 아직 3D가 꺼져 있을 때만 안내 (조금 기다려 저절로 돌아올 틈을 줌)
  new MutationObserver(() => {
    if (!held || covered()) return;
    held = false;
    setTimeout(() => { if (glLost && !covered()) showLost(); else if (glLost) held = true; }, 1500);
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
}
function showLost() {
  if (fatal || lostEl) return;
  style();
  lostEl = document.createElement('div');
  lostEl.className = 'sm-crash soft';
  lostEl.innerHTML = `<div class="sm-card"><div class="em">⏸️</div><h2>화면이 잠깐 멈췄어요</h2>
<p>컴퓨터가 잠시 바빴나 봐요.<br>새로고침하면 다시 이어서 놀 수 있어요.<br>(코인·기록은 그대로예요)</p>
<div class="sm-btns"><button class="sm-b">${plain('🔄 새로고침')}</button></div>
<small>저절로 돌아오면 이 창은 사라져요</small>
<small class="why" style="white-space:pre-line;opacity:.6;font-size:11px;margin-top:10px;user-select:text"></small></div>`;
  lostEl.querySelector('button').onclick = reload;
  document.body.appendChild(lostEl);
  fillWhy();
}

// ── ③④ 아래 작은 알림 (6초 뒤 사라짐)
let pill = null, pillT = 0, lastErrAt = -Infinity, newVerShown = false;
function showPill(text) {
  style();
  pill?.remove();
  clearTimeout(pillT);
  const p = pill = document.createElement('div');
  p.className = 'sm-pill';
  p.setAttribute('role', 'status');
  p.innerHTML = `<span></span><button class="sm-b">${plain('🔄 새로고침')}</button><button class="x" aria-label="닫기">✕</button>`;
  p.firstChild.textContent = plain(text);
  p.querySelector('.sm-b').onclick = reload;
  const hide = () => { p.classList.remove('show'); setTimeout(() => p.remove(), 300); if (pill === p) pill = null; };
  p.querySelector('.x').onclick = hide;
  document.body.appendChild(p);
  requestAnimationFrame(() => p.classList.add('show'));
  pillT = setTimeout(hide, 6000);
}
// 화면 조각을 못 받음: 정말 새 버전이 올라왔을 수도, 잠깐 못 받은 것뿐일 수도 있음(서버의 보안 확인·인터넷) → 첫 화면을 다시 받아 지금 것과 견줘 봄 (1/2)
//  접속 화면이 떠 있는 동안이면 안내 대신 한 번 저절로 다시 엶 (1분에 한 번, index.html의 🩹와 같은 표시 'smash-refetch')
const entries = (html) => (html.match(/\/assets\/[^"'\s]+\.js/g) || []).sort().join();
async function newVersion(err) {
  report('chunk', err);
  if (fatal || newVerShown) return;
  newVerShown = true;
  const bad = String(err?.message || '').match(/\/assets\/[^"'\s)]+/)?.[0];
  const get = (u, cache) => fetch(u, { cache }).then((r) => (r.ok ? r.text() : null), () => null);
  const now = [...document.querySelectorAll('script[src*="/assets/"],link[rel="modulepreload"][href*="/assets/"]')].map((e) => e.src || e.href);
  const html = await get(location.pathname, 'no-store');
  const main = html && entries(html).split(',').filter(Boolean), same = !!main?.length && main.every((u) => now.some((x) => x.endsWith(u)));
  if (same && bad) await get(bad, 'reload'); // 잘못 저장된 것을 버리고 새로
  const early = document.querySelector('.entry-splash:not(.hidden)');
  if (html && main?.length && early) {
    try { if (Date.now() - (sessionStorage.getItem('smash-refetch') || 0) > 60000) { sessionStorage.setItem('smash-refetch', Date.now()); location.reload(); return; } } catch { /* 표시를 못 남기면 저절로 다시 열지 않음 */ }
  }
  showPill(same || !html ? '게임 파일 하나를 못 받았어요 · 이상하면 새로고침해 주세요' : '✨ 새 버전이 나왔어요 · 새로고침하면 바로 적용돼요');
  if (same || !html) newVerShown = false; // 나중에 진짜 새 버전이 나오면 알림
}
// 게임과 상관없거나 이미 다른 곳에서 안내하는 오류는 조용히 넘긴다
const IGNORE = /ResizeObserver loop|AbortError|NotAllowedError|play\(\) request was interrupted|The play\(\) request|Fullscreen|fullscreen|cancelled|canceled|NetworkError when attempting|Load failed$/i;
const CHUNK = /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS/i;
function onError(err, kind) {
  const msg = String(err?.message || err || '');
  const stack = String(err?.stack || '');
  if (CHUNK.test(msg)) return newVersion(err);
  if (!msg || msg === 'Script error.' || IGNORE.test(msg) || /chrome-extension:|moz-extension:|safari-extension:/.test(stack)) return;
  report(kind, err);
  if (fatal) return;
  const now = performance.now();
  if (now - lastErrAt < 60000) return; // 1분에 한 번까지
  lastErrAt = now;
  showPill('⚠️ 앗, 오류가 났어요 · 이상하면 새로고침해 주세요');
}
addEventListener('error', (e) => onError(e.error || e.message, 'error'));
addEventListener('unhandledrejection', (e) => onError(e.reason, 'promise'));
addEventListener('vite:preloadError', (e) => newVersion(e.payload));

export const crashDebug = { showFatal, showPill, newVersion, onError, lost: () => document.getElementById('c')?.dispatchEvent(new Event('webglcontextlost', { cancelable: true })), restored: () => document.getElementById('c')?.dispatchEvent(new Event('webglcontextrestored')), get errs() { try { return JSON.parse(localStorage.getItem(ERR_KEY) || '[]'); } catch { return []; } } };
