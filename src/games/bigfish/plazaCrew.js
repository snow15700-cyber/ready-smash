// 🐋 대어잡이 ② 광장 배에 타기 → 선장 '⛵ 출항' → 덮개로 대어잡이 (docs/dev/bigfish.md 8-7, 사용자 확정 12/6)
//  · 부두의 배를 누르면 부두로 걸어가 배 위 빈자리(1 → 0 → 2, 선장 = 먼저 탄 사람)에 섬. 내 걷기 자리는 부두(배 옆)에 두고,
//    캐릭터만 배 위 자리에 그림(다른 사람 화면도 같게 — 상태 칸 'bf' { s: 자리, t: 탄 시각(서버 시계) })
//  · 걸어가면(다른 곳을 누르면) 내림. 배 위 2명 이상이면 선장이 '⛵ 출항' → 광장 소식(방 코드 + 선원) → 선원마다 덮개(iframe bigfish.html?plaza=…)
//  · 덮개 안 대어잡이가 장면을 알려 줌(postMessage 'bf'): 출항 장면 = 광장에서 배가 떠남 → 하얗게 → 대어잡이 / 귀항 장면 = 광장에서 배가 들어옴 → 하얗게 → 기념사진·결과
//    → 결과 창 '🏠 광장으로' = 덮개 걷고 배 옆 부두에 섬
//  · 다른 사람에게 출항·귀항 보이기·표지판·알림은 ③ (지금은 나간 선원을 숨기기만)
import { BF_BOAT, BF_DOCK } from '../../campusLayout.js';
import { plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { boatGo, boatReset, boatTrip, seatAt } from './plazaBoat.js';
import { makeCode } from '../../net.js';
import { srvNow, account } from '../../account.js';
import { hud } from '../../ui/hud.js';
import { esc, myNick } from '../../ui/state.js';
import { playUI } from '../../audio.js';
import { BIG_FISH } from './fish.js';

const SEAT_ORDER = [1, 0, 2]; // 먼저 탄 사람 = 1(가운데·선장), 다음 0 → 2 (대어잡이 online.js와 같음)
const DOCK_AT = [BF_DOCK[1].x0 + 0.7, BF_BOAT.z]; // 배 옆 부두 (탄 사람의 걷기 자리 · 내린 자리)
const me = { s: null, t: 0, o: 0 }; // 내 자리 · 탄 시각 · 1 = 나가 있음(덮개)
let panel = null, cover = null, white = null, frameEl = null, launchT = 0, scene = null, sceneT = 0;

// ── 배 위 사람들 (나 포함): [{ id, nick, s, t, me }] — 자리가 겹치면 먼저 탄 사람
function crew() {
  const out = [], my = plazaApi.myId?.();
  for (const [id, p] of plazaApi.people?.() || []) if (id !== my && p.bf && !p.bf.o) out.push({ id, nick: p.nick || '선원', s: p.bf.s, t: p.bf.t });
  if (me.s != null && !me.o) out.push({ id: my, nick: myNick(), s: me.s, t: me.t, me: true });
  out.sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1));
  const used = new Set(), list = [];
  for (const c of out) if (!used.has(c.s)) { used.add(c.s); list.push(c); }
  return list;
}
const captain = (list = crew()) => list[0] || null;

function board() {
  if (me.s != null) return;
  if (boatTrip()) return hud.toast('🐋 배가 바다에 나가 있어요 · 돌아오면 탈 수 있어요', 2400);
  if (plazaApi.busy?.()) return;
  const taken = new Set(crew().map((c) => c.s)), s = SEAT_ORDER.find((x) => !taken.has(x));
  if (s == null) return hud.toast('🐋 배가 꽉 찼어요 (3명)', 2000);
  me.s = s; me.t = srvNow(); me.o = 0;
  playUI('click');
  plazaApi.sendInfo?.();
  hud.toast(taken.size ? '🐋 배에 탔어요!' : '🐋 배에 탔어요! 먼저 탄 사람이 👑 선장이에요', 2000);
}
function leaveBoat(msg) {
  if (me.s == null) return;
  me.s = null; me.o = 0;
  plazaApi.sendInfo?.();
  if (msg) hud.toast(msg, 1600);
}

// ── 배 앞 작은 창 (배에 탄 동안)
{ const st = document.createElement('style'); st.textContent = 'body.bf-on #rm, body.bf-on #rm-wave { display: none !important; }'; document.head.appendChild(st); }
function ensurePanel() {
  if (panel) return panel;
  panel = document.createElement('div');
  panel.id = 'bf-panel';
  panel.style.cssText = 'position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:60;min-width:270px;max-width:92vw;padding:12px 14px;border-radius:18px;'
    + 'background:rgba(255,255,255,.86);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 8px 28px rgba(20,40,80,.25);font:600 14px var(--font-ui,system-ui);color:#22303f;text-align:center';
  panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.k === 'go') depart();
    if (b.dataset.k === 'off') { playUI('click'); leaveBoat('⬇️ 배에서 내렸어요'); }
  });
  document.body.appendChild(panel);
  return panel;
}
let panelKey = '';
function drawPanel(list) {
  const on = me.s != null && !me.o;
  if (!on) { if (panel) panel.style.display = 'none'; panelKey = ''; return; }
  const p = ensurePanel(), cap = captain(list), amCap = cap?.me, n = list.length;
  const key = JSON.stringify([list.map((c) => [c.nick, c.s, c.me]), amCap]);
  p.style.display = '';
  if (key === panelKey) return;
  panelKey = key;
  const seat = (s) => { const c = list.find((x) => x.s === s); return `<div style="flex:1;padding:6px 4px;border-radius:10px;background:${c ? (c.me ? '#ffe6c7' : '#e6f0ff') : 'rgba(0,0,0,.05)'};font-size:13px">${c ? `${c === cap ? '👑' : '🙋'} ${esc(c.nick)}` : '<span style="opacity:.55">🍣 빈자리</span>'}</div>`; };
  const btn = (k, t, dis, main) => `<button data-k="${k}" ${dis ? 'disabled' : ''} style="margin:8px 4px 0;padding:8px 16px;border:0;border-radius:99px;font:700 14px var(--font-ui,system-ui);cursor:${dis ? 'default' : 'pointer'};background:${main ? (dis ? '#f3c79c' : '#FF8A1F') : '#e8edf3'};color:${main ? '#fff' : '#3a4656'}">${t}</button>`;
  p.innerHTML = `<div style="font-size:15px;font-weight:800">🐋 다 같이 대어잡이 배 <small style="font-weight:600;opacity:.7">${n}/3</small></div>`
    + `<div style="display:flex;gap:6px;margin-top:8px">${[0, 1, 2].map(seat).join('')}</div>`
    + `<div style="margin-top:7px;font-size:12.5px;opacity:.8">${amCap ? (n < 2 ? '2명 이상이면 출항할 수 있어요 · 친구를 불러 보세요' : '빈자리는 횟집 사장님이 채워요') : '선장(👑)이 출항하면 다 같이 떠나요'}${account.loggedIn ? '' : '<br>손님은 업적을 못 받아요'}</div>`
    + (amCap ? btn('go', '⛵ 출항', n < 2, true) : '') + btn('off', '⬇️ 내리기', false, false);
}

// ── ⛵ 출항: 선장 → 광장 소식 (방 코드 + 선원 id) → 선원마다 launch
function depart() {
  const list = crew(), cap = captain(list);
  if (!cap?.me || list.length < 2 || me.o) return;
  playUI('click');
  const m = { k: 'bf', a: 'go', c: makeCode(), crew: list.map((c) => c.id) }; // 맨 앞 = 선장
  plazaApi.send?.(m);
  launch(m.c, true, list.length);
}
function onMsg(m, p) {
  if (m.a !== 'go' || typeof m.c !== 'string' || !/^[A-Z0-9]{4}$/.test(m.c) || !Array.isArray(m.crew)) return;
  if (me.s == null || me.o || !m.crew.includes(plazaApi.myId?.())) return;
  if (!p?.bf || m.crew[0] !== m.id) return; // 선장(먼저 탄 사람 = 선원 목록 맨 앞)이 보낸 것만
  launch(m.c, false, m.crew.length);
}

// ── 덮개 (09시와 같은 방식, games/commute/plazaCommute.js): 처음엔 투명 — 광장 장면이 끝나면 하얗게 번지며 보임
function launch(code, host, n) {
  if (cover) return;
  me.o = 1; plazaApi.sendInfo?.();
  drawPanel([]);
  hud.toast('⛵ 출항 준비! 선원들이 자리를 잡아요', 2200);
  plazaApi.view?.setInput?.(false); // 장면 동안 광장 클릭 막기
  cover = document.createElement('div');
  cover.id = 'bf-cover';
  cover.style.cssText = 'position:fixed;inset:0;z-index:200;background:#0b1020;opacity:0;pointer-events:none;transition:opacity .5s';
  frameEl = document.createElement('iframe');
  const q = new URLSearchParams({ plaza: '1', room: code, host: host ? '1' : '0', n: String(n), nick: myNick() });
  frameEl.src = '/bigfish.html?' + q;
  frameEl.title = '다 같이 대어잡이';
  frameEl.allow = 'autoplay; fullscreen';
  frameEl.style.cssText = 'display:block;width:100%;height:100%;border:0;background:#0b1020';
  cover.appendChild(frameEl);
  white = document.createElement('div');
  white.style.cssText = 'position:fixed;inset:0;z-index:201;background:#fff;opacity:0;pointer-events:none;transition:opacity .7s';
  document.body.append(cover, white);
  launchT = performance.now();
  scene = 'wait';
}
function showGame(on) {
  if (!cover) return;
  cover.style.opacity = on ? '1' : '0';
  cover.style.pointerEvents = on ? 'auto' : 'none';
  document.body.classList.toggle('cover-on', on); // main.js: 덮개가 보이는 동안 광장 3D는 쉼
  document.body.classList.toggle('bf-on', on); // 🔀 랜덤 매칭 알약은 숨김 (09시와 달리 대어잡이 도중엔 기다리지 않음 — ④에서 다시)
  if (on) { try { frameEl.contentWindow.focus(); } catch { /* 안 됨 */ } }
}
const flash = (on) => { if (white) white.style.opacity = on ? '1' : '0'; };
function closeCover(msg) {
  if (!cover) return;
  const c = cover, w = white;
  cover = white = frameEl = null; scene = null;
  document.body.classList.remove('cover-on', 'bf-on');
  c.style.opacity = '0'; w.style.opacity = '0';
  setTimeout(() => { c.remove(); w.remove(); }, 600);
  plazaApi.view?.setInput?.(true);
  me.s = null; me.o = 0;
  plazaApi.walkTo?.(DOCK_AT); // 배 옆 부두에 섬
  plazaApi.sendInfo?.();
  if (msg) hud.toast(msg, 2600);
}
// 덮개 안 대어잡이 → { smash: 'bf', ev, ... }
//  ev 'scene': s = 'out'(출항 장면, left초 뒤 끝) · 'home'(귀항 장면, fish = 물고기 id | null) · null(대어잡이 화면)
//  ev 'back' = 결과 창 '🏠 광장으로' · ev 'abort' = 사람이 모자라 출항 못 함
addEventListener('message', (e) => {
  if (e.origin !== location.origin || e.data?.smash !== 'bf' || !cover || e.source !== frameEl?.contentWindow) return;
  const d = e.data;
  if (d.ev === 'abort') { boatReset(); return closeCover(d.why || '⛵ 선원이 모이지 않아 출항을 못 했어요'); }
  if (d.ev === 'back') return closeCover('🏠 선착장으로 돌아왔어요');
  if (d.ev !== 'scene' || d.s === scene) return;
  const prev = scene; scene = d.s; sceneT = performance.now();
  const left = Math.max(1, Math.min(30, +d.left || 6));
  if (d.s === 'out') { // 광장에서 배가 떠남 → 끝나기 조금 전에 하얗게
    showGame(false);
    boatGo('out', null, { len: Math.max(left + 3, 9) });
    setTimeout(() => scene === 'out' && flash(true), (left - 1.1) * 1000);
  } else if (d.s === 'home') { // 하얗게 → 광장(배가 들어옴) → 하얗게 → 기념사진
    flash(true);
    const fish = BIG_FISH.some((f) => f.id === d.fish) ? d.fish : null;
    setTimeout(() => {
      if (scene !== 'home') return;
      showGame(false); flash(false);
      boatGo('home', fish, { u0: 0.42, len: Math.max(4, left - 4 - 0.8 - 1.2) }); // 항구 앞바다부터 · 끝에 4초 돌아 묶임 (plazaBoat SPIN)
      setTimeout(() => scene === 'home' && flash(true), (left - 0.8 - 1.1) * 1000);
    }, 800);
  } else { // 대어잡이 화면 (막·투표·사진·결과)
    if (prev === 'wait') flash(true);
    setTimeout(() => { if (scene === d.s) { showGame(true); flash(false); } }, prev === 'out' || prev === 'home' || prev === 'wait' ? 500 : 0);
  }
});

// ── 매 프레임: 배 위 사람 캐릭터를 배 자리에 (배가 움직이면 같이) · 내가 걸어가면 내림 · 창
function frame(now, p, walking) {
  if (me.s != null && !me.o && walking) leaveBoat('⬇️ 배에서 내렸어요');
  if (me.s != null && !me.o && plazaApi.busy?.()) leaveBoat();
  const list = crew();
  // 자리가 겹쳤는데 내가 늦게 탔으면 빈자리로 · 없으면 내림
  if (me.s != null && !me.o && !list.some((c) => c.me)) {
    const taken = new Set(list.map((c) => c.s)), s = SEAT_ORDER.find((x) => !taken.has(x));
    if (s == null) leaveBoat('🐋 배가 꽉 찼어요 (3명)'); else { me.s = s; plazaApi.sendInfo?.(); }
  }
  drawPanel(list);
  const figs = plazaApi.view?.figs; if (!figs) return;
  const my = plazaApi.myId?.();
  const put = (id, s) => {
    const f = figs.get(id), at = seatAt(s); if (!f || !at) return;
    f.c.group.position.set(at.x, at.y, at.z);
    f.c.group.rotation.y = f.yaw = at.yaw;
    f.c.group.visible = at.shown;
  };
  for (const c of list) put(c.id, c.s);
  if (me.o && me.s != null) { // 나간 동안(광장 출항·귀항 장면): 나와 같이 나간 선원은 배와 같이
    put(my, me.s);
    for (const [id, q] of plazaApi.people?.() || []) if (id !== my && q.bf?.o) put(id, q.bf.s);
  } else for (const [id, q] of plazaApi.people?.() || []) if (id !== my && q.bf?.o) { const f = figs.get(id); if (f) f.c.group.visible = false; } // ③ 전까지: 나간 사람은 숨김
  // 출항 소식을 받고도 대어잡이가 너무 오래 시작 안 하면 (덮개 안이 멈춤) 접기
  if (cover && scene === 'wait' && now && performance.now() - launchT > 25000) { boatReset(); closeCover('⛵ 출항을 못 했어요 (연결 확인)'); }
}

registerAddon({
  id: 'bigfishCrew',
  order: 51, // 배(plazaBoat, 50)가 움직인 뒤에 사람을 얹음
  key: 'bf', // 광장 상태 칸 (⚠️ 바꾸지 않기) — 배 위 자리
  state: () => (me.s != null ? { s: me.s, t: Math.round(me.t), o: me.o } : null),
  clean: (v) => (v && typeof v === 'object' && [0, 1, 2].includes(v.s) && Number.isFinite(v.t) ? { s: v.s, t: v.t, o: v.o === 1 ? 1 : 0 } : null),
  msgKind: 'bf',
  onMsg,
  spots: { bfboat: () => plazaApi.walkNear(DOCK_AT, board) },
  noEmote: (q) => ((q ? q.bf : me.s != null) ? '배 위에서는 감정표현을 할 수 없어요' : null),
  frame,
  hidden: () => { if (me.s != null && !me.o) leaveBoat(); drawPanel([]); },
});

export const bfCrewDebug = { me, crew, board, depart, launch, closeCover, get scene() { return scene; } };
