// 🟢 실시간 접속 모니터링 (읽기 전용 · 기본 꺼짐)
// Supabase Realtime 할당량을 아끼기 위해 관리자가 직접 켰을 때만 붙는다.
// 주의: ch.track()을 절대 호출하지 않는다 — 관리자 화면은 명단에 보이지 않고 선수에게 부하 0.
import { esc, num } from './ui.js';

const DEFAULT_ENV = import.meta.env.VITE_VERCEL_ENV === 'preview' ? 'test' : 'prod';
const CHIP_LIMIT = 200;

const CHANNEL_DEFS = [
  ['plaza', '광장'],
  ['lobby', '로비'],
  ['village-1', '마을 1동'],
];

const ENV_LABEL = {
  prod: '본 서비스',
  test: 'test',
};

const envPrefix = (env) => (env === 'test' ? 'pingpong-test-' : 'pingpong-');

let curEnv = DEFAULT_ENV;
let running = false;
let runGen = 0;
let activeClient = null;
let activeCard = null;
let activeGetClient = null;
let channels = []; // [{ key, label, ch }]
let observer = null;
let unloadBound = false;
let lastSyncAt = null;
let errorMsg = '';

const emptySnap = () => ({
  status: { plaza: 'idle', lobby: 'idle', 'village-1': 'idle' },
  plaza: [],
  lobby: [],
  village: [],
});
let snap = emptySnap();

const kstTime = (d) => (d
  ? d.toLocaleTimeString('ko-KR', { timeZone: 'Asia/Seoul', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
  : '—');

const pct = (part, total) => (total > 0 ? Math.round((part / total) * 100) : null);

function readPresence(ch) {
  const out = [];
  const state = ch?.presenceState?.() || {};
  for (const arr of Object.values(state)) {
    if (Array.isArray(arr) && arr[0]) out.push(arr[0]);
  }
  return out;
}

function dedupeBy(list, keyFn) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const k = keyFn(item);
    if (k) {
      if (seen.has(k)) continue;
      seen.add(k);
    }
    out.push(item);
  }
  return out;
}

function cleanPlayer(m) {
  if (!m || typeof m !== 'object') return null;
  const id = typeof m.id === 'string' ? m.id.slice(0, 64) : '';
  const nick = typeof m.nick === 'string' && m.nick.trim() ? m.nick.trim().slice(0, 16) : '플레이어';
  const at = typeof m.at === 'number' && Number.isFinite(m.at) ? m.at : 0;
  return { id, nick, g: !!m.g, mob: !!m.mob, kim: !!m.kim, at };
}

function sortPlayers(list) {
  return list.sort((a, b) => (a.at - b.at) || a.nick.localeCompare(b.nick, 'ko'));
}

function cleanRoom(r) {
  if (!r || typeof r.code !== 'string' || !/^[A-Z0-9]{4}$/.test(r.code)) return null;
  const mode = r.mode === '2v2' ? '2v2' : '1v1';
  const nick = typeof r.nick === 'string' && r.nick.trim() ? r.nick.trim().slice(0, 16) : '방장';
  const n = Math.max(0, r.n | 0);
  const cap = Math.max(1, (r.cap | 0) || (mode === '2v2' ? 4 : 2));
  const pt = Number.isInteger(r.pt) && r.pt >= 0 ? r.pt : null;
  const score = Array.isArray(r.score) && r.score.length === 2
    ? [Math.max(0, Math.min(99, r.score[0] | 0)), Math.max(0, Math.min(99, r.score[1] | 0))]
    : null;
  return { code: r.code, mode, nick, n, cap, play: !!r.play, score, pt };
}

function sortRooms(list) {
  return list.sort((a, b) => (Number(b.play) - Number(a.play)) || a.code.localeCompare(b.code));
}

function playerChipsHtml(list, emptyText) {
  if (!list.length) return `<p class="adm-dim">${esc(emptyText)}</p>`;
  const shown = list.slice(0, CHIP_LIMIT);
  const extra = list.length - shown.length;
  return `
    <div class="adm-chips">
      ${shown.map((p) => {
        const badges = [
          p.g ? '<span class="adm-pill off">손님</span>' : '',
          p.mob ? '<span class="adm-pill half">폰</span>' : '',
          p.kim ? '<span class="adm-pill on">🤖</span>' : '',
        ].join('');
        return `<span class="adm-chip adm-live-chip">${esc(p.nick)}${badges}</span>`;
      }).join('')}
      ${extra > 0 ? `<span class="adm-dim">외 ${num(extra)}명</span>` : ''}
    </div>`;
}

function statusPillHtml(label, st) {
  if (st === 'ok') return `<span class="adm-pill on">${esc(label)} · 연결됨</span>`;
  if (st === 'connecting') return `<span class="adm-pill half">${esc(label)} · 연결 중</span>`;
  if (st === 'error') return `<span class="adm-pill bad">${esc(label)} · 오류</span>`;
  return `<span class="adm-pill off">${esc(label)} · 대기</span>`;
}

function offBodyHtml(msg = '') {
  return `
    ${msg ? `<p class="adm-bad">${esc(msg)}</p>` : ''}
    <p class="adm-dim">Supabase Realtime 할당량을 아끼기 위해 <b>기본으로 꺼져 있어요</b>. 위에서 환경(<code>본 서비스</code> / <code>test</code>)을 확인한 뒤 <b>실시간 보기 켜기</b>를 누르면 광장·로비·겨울 마을 1동에 <b>읽기 전용</b>으로만 연결해요.</p>
    <p class="adm-dim">관리자는 명단에 보이지 않고(track 없음) 플레이어에게 아무 부하도 주지 않아요. 다른 탭으로 옮기거나 창을 닫으면 자동으로 꺼져요.</p>`;
}

function onBodyHtml() {
  const plaza = snap.plaza;
  const plazaGuests = plaza.filter((p) => p.g).length;
  const plazaMembers = plaza.length - plazaGuests;
  const plazaMob = plaza.filter((p) => p.mob).length;
  const plazaKim = plaza.filter((p) => p.kim).length;
  const mobPct = pct(plazaMob, plaza.length);

  const village = snap.village;
  const villageGuests = village.filter((p) => p.g).length;
  const villageMembers = village.length - villageGuests;

  const rooms = snap.lobby;
  const roomsPlaying = rooms.filter((r) => r.play).length;
  const roomsWaiting = rooms.length - roomsPlaying;

  const envBadge = curEnv === 'test'
    ? '<span class="adm-pill half">test 채널</span>'
    : '<span class="adm-pill on">본 서비스 채널</span>';

  return `
    ${errorMsg ? `<p class="adm-bad">${esc(errorMsg)}</p>` : ''}
    <div class="adm-live-bar">
      ${envBadge}
      ${CHANNEL_DEFS.map(([key, label]) => statusPillHtml(label, snap.status[key])).join('')}
      <span class="adm-dim">마지막 동기화: ${lastSyncAt ? kstTime(lastSyncAt) : '기다리는 중…'}</span>
    </div>

    <div class="adm-tiles">
      <div class="adm-tile">
        <span>광장 총 인원</span>
        <b>${num(plaza.length)}<span class="adm-dim"> 명</span></b>
        <span class="adm-dim">회원 ${num(plazaMembers)} · 손님 ${num(plazaGuests)}</span>
      </div>
      <div class="adm-tile">
        <span>모바일 비율 / 김제빵</span>
        <b>${mobPct == null ? '—' : `${mobPct}%`}</b>
        <span class="adm-dim">모바일 ${num(plazaMob)}명 · 🤖 대전 중 ${num(plazaKim)}명</span>
      </div>
      <div class="adm-tile">
        <span>겨울 마을 1동</span>
        <b>${num(village.length)}<span class="adm-dim"> 명</span></b>
        <span class="adm-dim">회원 ${num(villageMembers)} · 손님 ${num(villageGuests)}</span>
      </div>
      <div class="adm-tile">
        <span>열린 탁구 방</span>
        <b>${num(rooms.length)}<span class="adm-dim"> 개</span></b>
        <span class="adm-dim">진행 중 ${num(roomsPlaying)} · 대기 중 ${num(roomsWaiting)}</span>
      </div>
    </div>

    <h3 class="adm-subhead">🏓 열린 탁구 방 <span class="adm-dim">(${num(rooms.length)}개)</span></h3>
    ${rooms.length ? `
      <div class="adm-scroll"><table class="adm-tbl">
        <thead><tr><th>방 코드</th><th>모드</th><th>방장</th><th>인원</th><th>상태</th><th>점수</th></tr></thead>
        <tbody>${rooms.map((r) => `
          <tr class="${r.play ? 'live' : ''}">
            <td><code>${esc(r.code)}</code>${r.pt != null ? ` <span class="adm-dim">${r.pt < 8 ? `광장 #${r.pt + 1}` : `마을 #${r.pt}`}</span>` : ''}</td>
            <td>${esc(r.mode)}</td>
            <td>${esc(r.nick)}</td>
            <td>${num(r.n)} / ${num(r.cap)}</td>
            <td>${r.play ? '<span class="adm-pill on">진행 중</span>' : '<span class="adm-pill half">대기 중</span>'}</td>
            <td>${r.play && r.score ? `<b>${num(r.score[0])} : ${num(r.score[1])}</b>` : '<span class="adm-dim">—</span>'}</td>
          </tr>`).join('')}</tbody>
      </table></div>`
      : '<p class="adm-dim">지금 열린 탁구 방이 없어요.</p>'}

    <h3 class="adm-subhead">🌳 광장 접속자 <span class="adm-dim">(${num(plaza.length)}명)</span></h3>
    ${playerChipsHtml(plaza, '지금 광장에 있는 사람이 없어요.')}

    <h3 class="adm-subhead">❄️ 겨울 마을 1동 접속자 <span class="adm-dim">(${num(village.length)}명)</span></h3>
    ${playerChipsHtml(village, '지금 겨울 마을 1동에 있는 사람이 없어요.')}`;
}

export function liveCardHtml() {
  const isOn = running;
  return `
    <section class="adm-card" id="adm-live">
      <div class="adm-head">
        <h2>🟢 실시간 접속 <span class="adm-dim">(읽기 전용)</span></h2>
        <div class="adm-btns">
          <div class="adm-seg" role="radiogroup" aria-label="실시간 접속 환경">
            <label><input type="radio" name="adm-live-env" value="prod" ${curEnv === 'prod' ? 'checked' : ''}> ${ENV_LABEL.prod}</label>
            <label><input type="radio" name="adm-live-env" value="test" ${curEnv === 'test' ? 'checked' : ''}> ${ENV_LABEL.test}</label>
          </div>
          <button class="adm-btn ${isOn ? 'ghost' : 'blue'} sm" id="adm-live-toggle" type="button">${isOn ? '실시간 보기 끄기' : '실시간 보기 켜기'}</button>
        </div>
      </div>
      <div id="adm-live-body">${isOn ? onBodyHtml() : offBodyHtml(errorMsg)}</div>
    </section>`;
}

function renderCard() {
  if (!activeCard) return;
  if (!activeCard.isConnected) {
    stopLive();
    return;
  }
  const btn = activeCard.querySelector('#adm-live-toggle');
  if (btn) {
    btn.textContent = running ? '실시간 보기 끄기' : '실시간 보기 켜기';
    btn.className = `adm-btn ${running ? 'ghost' : 'blue'} sm`;
  }
  activeCard.querySelectorAll('[name="adm-live-env"]').forEach((el) => {
    el.checked = el.value === curEnv;
  });
  const body = activeCard.querySelector('#adm-live-body');
  if (body) body.innerHTML = running ? onBodyHtml() : offBodyHtml(errorMsg);
}

function teardownChannels() {
  const client = activeClient;
  const list = channels;
  channels = [];
  activeClient = null;
  if (!client || typeof client.removeChannel !== 'function') return;
  for (const item of list) {
    try { client.removeChannel(item.ch); } catch {}
  }
}

function disconnectObserver() {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
}

function watchDetach() {
  disconnectObserver();
  if (!activeCard || typeof MutationObserver !== 'function') return;
  const root = document.body;
  if (!root) return;
  observer = new MutationObserver(() => {
    if (running && (!activeCard || !activeCard.isConnected)) {
      stopLive();
    }
  });
  observer.observe(root, { childList: true, subtree: true });
}

function onBeforeUnload() {
  stopLive();
}

function syncPresence(key, ch) {
  const raw = readPresence(ch);
  if (key === 'plaza') {
    snap.plaza = sortPlayers(dedupeBy(raw.map(cleanPlayer).filter(Boolean), (p) => p.id));
  } else if (key === 'lobby') {
    snap.lobby = sortRooms(dedupeBy(raw.map(cleanRoom).filter(Boolean), (r) => r.code));
  } else if (key === 'village-1') {
    snap.village = sortPlayers(dedupeBy(raw.map(cleanPlayer).filter(Boolean), (p) => p.id));
  }
  lastSyncAt = new Date();
  renderCard();
}

function startLive() {
  if (!activeCard || !activeCard.isConnected) return;
  let client = null;
  try {
    client = typeof activeGetClient === 'function' ? activeGetClient() : null;
  } catch (e) {
    console.warn('[admin/live] getClient', e);
    client = null;
  }
  if (!client || typeof client.channel !== 'function') {
    errorMsg = '오프라인 상태이거나 Supabase 설정이 없어 실시간 접속을 볼 수 없어요.';
    running = false;
    renderCard();
    return;
  }

  teardownChannels();
  const gen = ++runGen;
  activeClient = client;
  running = true;
  errorMsg = '';
  lastSyncAt = null;
  snap = emptySnap();

  const prefix = envPrefix(curEnv);
  if (!unloadBound) {
    unloadBound = true;
    addEventListener('beforeunload', onBeforeUnload);
  }
  watchDetach();

  for (const [key, label] of CHANNEL_DEFS) {
    const chName = `${prefix}${key}`;
    snap.status[key] = 'connecting';
    try {
      // 완전 읽기 전용: track()을 절대 호출하지 않는다.
      const ch = client.channel(chName);
      channels.push({ key, label, ch });
      ch.on('presence', { event: 'sync' }, () => {
        if (gen !== runGen || !running) return;
        if (!activeCard || !activeCard.isConnected) {
          stopLive();
          return;
        }
        syncPresence(key, ch);
      });
      ch.subscribe((status, err) => {
        if (gen !== runGen || !running) return;
        if (!activeCard || !activeCard.isConnected) {
          stopLive();
          return;
        }
        if (status === 'SUBSCRIBED') {
          snap.status[key] = 'ok';
          syncPresence(key, ch);
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          snap.status[key] = 'error';
          console.warn('[admin/live]', chName, status, err);
          if (!errorMsg) errorMsg = '일부 채널 연결에 실패했어요. 잠시 뒤 다시 켜 주세요.';
          renderCard();
        } else if (status === 'CLOSED') {
          snap.status[key] = 'idle';
          renderCard();
        }
      });
    } catch (e) {
      snap.status[key] = 'error';
      console.warn('[admin/live]', chName, e);
      if (!errorMsg) errorMsg = '실시간 채널을 여는 중 오류가 났어요.';
    }
  }
  renderCard();
}

export function stopLive() {
  runGen++;
  const wasRunning = running;
  running = false;
  errorMsg = '';
  lastSyncAt = null;
  snap = emptySnap();
  disconnectObserver();
  if (unloadBound) {
    unloadBound = false;
    removeEventListener('beforeunload', onBeforeUnload);
  }
  teardownChannels();
  if (wasRunning && activeCard?.isConnected) {
    renderCard();
  }
}

export function bindLive(box, getClient) {
  const card = box?.querySelector('#adm-live');
  if (!card) return;
  activeCard = card;
  activeGetClient = getClient;

  const btn = card.querySelector('#adm-live-toggle');
  if (btn) {
    btn.onclick = () => {
      if (running) {
        errorMsg = '';
        stopLive();
      } else {
        startLive();
      }
    };
  }
  card.querySelectorAll('[name="adm-live-env"]').forEach((el) => {
    el.onchange = () => {
      const next = el.value === 'test' ? 'test' : 'prod';
      if (next === curEnv) return;
      curEnv = next;
      errorMsg = '';
      if (running) startLive();
      else renderCard();
    };
  });

  if (running) {
    watchDetach();
    renderCard();
  }
}
