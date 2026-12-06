/* 02-online-ranking.js — 닉네임 · 온라인 랭킹 · 명예의 전당 (Supabase 서버)
   ※ index.html에 적힌 순서대로 불러와야 함 (앞 파일의 변수·함수를 뒤 파일이 씀) */

/* ==========================================
   닉네임 + 온라인 랭킹 (Supabase)
   ========================================== */
const SUPABASE_URL = 'https://hfqolkpghockqytdjjfn.supabase.co';
const SUPABASE_KEY = 'sb_publishable_JI7cXLrmqgorDWvvi8ZmSw_Ny8WmicQ'; // 공개용 키 (읽기 + 등록 함수만 허용)
const COURSE_NAMES = { morning: '출근길', evening: '퇴근길', night: '소풍길' };
const CAR_NAME_BY_ID = Object.fromEntries(CAR_DB.map(c => [c.id, c.name]));

// 기기 고유 ID (남에게 보이지 않음) + 4자리 태그 (#1234, 랭킹에 표시)
function ensureIdentity() {
    if (!userData.deviceId) {
        const b = new Uint8Array(16); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(b) : b.forEach((_, i) => b[i] = Math.random() * 256);
        userData.deviceId = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
    }
    if (!/^\d{4}$/.test(userData.tag || '')) userData.tag = String(Math.floor(1000 + Math.random() * 9000));
    if (!userData.best) userData.best = { morning: 0, evening: 0, night: 0 };
    if (!userData.fameDone) userData.fameDone = {};
    if (!userData.endlessBest || typeof userData.endlessBest !== 'object') userData.endlessBest = {};
    ['morning', 'evening', 'night'].forEach(k => { if (!Number.isFinite(userData.endlessBest[k])) userData.endlessBest[k] = 0; });
    if (!userData.endlessPending || typeof userData.endlessPending !== 'object') userData.endlessPending = {};
    if (!userData.fameNames || typeof userData.fameNames !== 'object') userData.fameNames = {};
    if (!userData.pending) userData.pending = {};
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = s => (Math.floor(Number(s) * 10) / 10).toFixed(1) + '초';
const fmtDate = iso => { const d = new Date(iso); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; };
// 날짜 + 시간 (보는 사람 휴대폰 시간대 기준)
const fmtDateTime = iso => { const d = new Date(iso); return `${fmtDate(iso)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
// 명예의 전당용 짧은 날짜: 10.01 10:00 (연도 없이)
const fmtShortDateTime = iso => { const d = new Date(iso); return `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
// 기록을 세운 차량: 색깔 점만 (이름은 길게 누르거나 마우스를 올리면 보임)
function carDotHtml(id) {
    const c = CAR_DB.find(x => x.id === id);
    if (!c) return '<span class="inline-block w-2.5 h-2.5 shrink-0"></span>';
    const hex = '#' + c.color.toString(16).padStart(6, '0');
    return `<span class="inline-block w-2.5 h-2.5 rounded-full shrink-0" title="${esc(c.name)}" aria-label="${esc(c.name)}" style="background:${hex};box-shadow:0 0 0 1px rgba(255,255,255,0.35)"></span>`;
}

// 이름 검사: 2~10자, 한글/영문/숫자/공백/_.- 만, 기본 금칙어
const BAD_WORDS = ['시발', '씨발', 'ㅅㅂ', '병신', 'ㅂㅅ', '좆', '존나', '개새', '새끼', '미친놈', '미친년', '지랄', '닥쳐', '꺼져', '섹스', '보지', '자지', 'fuck', 'shit', 'bitch', 'sex', 'admin', '운영자', '관리자'];
function checkName(raw) {
    const n = String(raw || '').trim().replace(/\s+/g, ' ');
    if (n.length < 2 || n.length > 10) return { ok: false, msg: '2~10자로 입력해 주세요.' };
    if (!/^[가-힣A-Za-z0-9 _.\-]+$/.test(n)) return { ok: false, msg: '한글, 영문, 숫자만 쓸 수 있어요.' };
    const flat = n.toLowerCase().replace(/[\s_.\-0-9]/g, '');
    if (BAD_WORDS.some(w => flat.includes(w))) return { ok: false, msg: '사용할 수 없는 단어가 들어 있어요.' };
    return { ok: true, name: n };
}

// ---- 옛 09시 Supabase 통신 (6초 넘으면 실패 처리) ----
// 🏓 2-4(ready-smash commute.md 6장): 랭킹·명예의 전당·무한 기록은 탁구 서버로 옮김 → 옛 서버는 관리자 화면(admin_…)만 부름
async function sb(path, opts = {}) {
    const ctrl = window.AbortController ? new AbortController() : null;
    const timer = setTimeout(() => ctrl && ctrl.abort(), 6000);
    try {
        const res = await fetch(SUPABASE_URL + '/rest/v1/' + path, {
            method: opts.body ? 'POST' : 'GET',
            headers: Object.assign({ apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, opts.headers || {}),
            body: opts.body ? JSON.stringify(opts.body) : undefined,
            signal: ctrl ? ctrl.signal : undefined
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const txt = await res.text();
        return txt ? JSON.parse(txt) : null;
    } finally { clearTimeout(timer); }
}
const rpc = (fn, args) => /^admin_/.test(fn) ? sb('rpc/' + fn, { body: args }) : Promise.reject(new Error('moved'));

/* ---- 🏓 탁구 서버 (smash-link.js Smash) ----
   판 시작·끝은 Smash.start·Smash.finish가 탁구 서버에 알림 → 서버가 판 시간을 확인해서
   TOP 10·코스별 최고 기록·명예의 전당 무한 기록을 저절로 고침 (브라우저 숫자는 안 믿음).
   여기서는 정산(Smash.fin)이 끝나길 기다렸다가 코스 하나의 TOP 10·명예의 전당·내 순위(board)를 불러와 보여 주기만.
   명예의 전당 이름 남기기·바꾸기만 따로 부름. 손님은 보기만, /until09/를 따로 열면 못 봄. */
const inPlaza = () => !!(window.Smash && Smash.inPlaza);
const isAcct = () => !!(window.Smash && Smash.acct);
async function fetchBoard(course) {
    if (!inPlaza()) { const e = new Error('standalone'); e.standalone = true; throw e; }
    const b = await Smash.board(course);
    if (!b) throw new Error('board');
    userData.fameDone[course] = !!b.me_fame;
    return b;
}
const afterFinish = () => (window.Smash && Smash.fin ? Smash.fin.catch(() => null) : Promise.resolve(null));
// 예전 판 기록 함수들 (10-destination.js·17-gacha.js가 부름) — 이제 할 일 없음
function beginRun() {}
function endRun() { return Promise.resolve(null); }
function logPlay() {}
function flushRuns() {}
function flushPlays() {}
function flushPending() {}
function flushEndless() { return Promise.resolve(); }

// ---- 화면 조각 ----
// 이름: 탁구 계정 줄은 탁구 닉네임, 옛 09시 줄은 '닉네임#태그'
const whoHtml = r => `${esc(r.name)}${r.tag ? `<span class="text-gray-500 text-xs">#${esc(r.tag)}</span>` : ''}`;
function topListHtml(rows) {
    if (!rows || rows.length === 0) return '<p class="text-gray-400 text-sm py-2 text-center">아직 기록이 없어요. 첫 기록의 주인공이 되어보세요!</p>';
    return '<ol class="space-y-1">' + rows.map((r, i) => {
        const me = !!r.me;
        const medal = `<span class="inline-block w-5 text-center text-gray-400 font-mono">${r.rank || i + 1}</span>`;   // 클리어 못 한 기록이라 메달 없음
        return `<li class="flex items-center justify-between gap-2 px-2 py-1 rounded ${me ? 'gm-me bg-emerald-900 bg-opacity-60 text-emerald-200 font-bold' : 'text-gray-200'}">
            <span class="flex items-center gap-2 min-w-0"><span class="shrink-0">${medal}</span><span class="truncate">${whoHtml(r)}</span></span>
            <span class="font-mono shrink-0">${fmtTime(r.secs)}</span></li>`;
    }).join('') + '</ol>';
}
function myRankHtml(b) {
    if (!isAcct()) return '<p class="text-xs text-gray-400 mt-2 text-center">🏓 탁구에 로그인하면 랭킹에 이름이 올라가요.</p>';
    const mr = b && b.me_top;
    if (!mr) return '<p class="text-xs text-gray-400 mt-2 text-center">아직 이 코스에 등록된 내 기록이 없어요.</p>';
    return `<p class="text-sm text-center mt-2 text-gray-300">내 순위 <b class="text-yellow-300">${mr.rank}위</b> / ${b.top_total}명 · 최고 ${fmtTime(mr.secs)}</p>`;
}
function fameListHtml(rows) {
    if (!rows || rows.length === 0) return '<p class="text-gray-400 text-sm py-2 text-center">아직 60초를 버틴 사람이 없어요.</p>';
    return '<ol class="space-y-1">' + rows.map((r, i) => {
        const me = !!r.me;
        // 한 줄: 순위 · 차량 색 점 · 이름 · 날짜 · 기록
        return `<li class="flex items-center gap-2 px-2 py-1.5 rounded ${me ? 'gm-me bg-yellow-900 bg-opacity-50 text-yellow-200' : 'text-gray-200'}">
            <span class="shrink-0 text-yellow-400 font-mono text-xs w-8 text-center">${r.rank || i + 1}</span>
            ${carDotHtml(r.car)}
            <span class="truncate min-w-0 flex-1 ${me ? 'font-bold' : ''}" title="${esc(r.name)}${r.tag ? '#' + esc(r.tag) : ''}">${esc(r.fame_name)}</span>
            <span class="font-mono text-xs text-gray-500 shrink-0">${fmtShortDateTime(r.endless_at || r.cleared_at)}</span>
            <span class="font-mono font-bold text-yellow-300 shrink-0">${fmtTime(r.endless_best != null ? r.endless_best : 60)}</span></li>`;
    }).join('') + '</ol>';
}
const errorHtml = '<p class="text-red-300 text-sm py-2 text-center">랭킹을 불러올 수 없어요.<br><span class="text-xs text-gray-400">인터넷 연결을 확인해 주세요.</span></p>';
const standaloneHtml = '<p class="text-gray-400 text-sm py-2 text-center">🏓 광장 🚗 주차장에서 열면<br>랭킹·명예의 전당을 볼 수 있어요.</p>';
const failHtml = e => (e && e.standalone ? standaloneHtml : errorHtml);
const loadingHtml = '<p class="text-gray-400 text-sm py-2 text-center">불러오는 중…</p>';
const guestFameNote = '<p class="text-xs text-gray-400 mb-2 text-center">🏓 탁구에 로그인하면 명예의 전당에 이름을 남길 수 있어요.</p>';

// ---- 결과 화면 온라인 영역 ----
let resultToken = 0;
// 늦게 도착한 응답이 이미 바뀐 화면에 쓰지 않도록 (다시 시도를 빨리 누른 경우 등)
function setHtml(id, html, token) {
    if (token !== resultToken) return;
    const el = document.getElementById(id); if (el) el.innerHTML = html;
}
async function renderResultOnline(isWin, seconds, justRegistered) {
    const token = ++resultToken;
    const box = document.getElementById('onlinePanel');
    const course = selectedTheme, cname = COURSE_NAMES[course];
    const fameHead = `<h3 class="text-yellow-300 text-sm font-bold mb-2"><svg class="ic gold" aria-hidden="true"><use href="#i-crown"/></svg> ${cname} 명예의 전당</h3>`;
    if (isWin) {
        box.innerHTML = fameHead + `<p id="fameNote" class="text-xs text-gray-300 mb-2 text-center">기록을 확인하는 중…</p><div id="fameMini" class="max-h-40 overflow-y-auto">${loadingHtml}</div>`;
        let b;
        try { await afterFinish(); b = await fetchBoard(course); }
        catch (e) { setHtml('fameNote', '', token); setHtml('fameMini', failHtml(e), token); return; }
        if (token !== resultToken) return;
        if (b.me_fame || !isAcct() || !b.cleared) {   // 이미 이름이 있음 · 손님 · 서버가 확인 못 한 판 → 목록만
            const mine = b.fame.find(r => r.me);
            setHtml('fameNote', !isAcct() ? guestFameNote
                : !b.me_fame ? '<span class="text-gray-400">이 판은 서버에서 확인되지 않아 등록할 수 없어요. 인터넷 연결을 확인하고 다시 60초를 버텨 주세요.</span>'
                : (justRegistered === 'ok' ? '등록 완료! ' : '') + (mine ? `명예의 전당 <b class="text-yellow-300">${mine.rank}위</b> · ` : '')
                  + (COURSE_INFO[course].endlessOnly ? '' : '<svg class="ic" aria-hidden="true"><use href="#i-infinity"/></svg> 무한모드가 열렸어요!'), token);
            setHtml('fameMini', fameListHtml(b.fame), token);
            return;
        }
        box.innerHTML = `<h3 class="text-yellow-300 text-sm font-bold mb-1"><svg class="ic gold" aria-hidden="true"><use href="#i-crown"/></svg> ${cname} 명예의 전당 등록</h3>
            <p class="text-xs text-gray-300 mb-2">60초를 버텼어요! 명예의 전당에 남길 이름을 적어주세요. (코스당 1번)</p>
            <div class="flex gap-2"><input id="fameName" maxlength="10" placeholder="이름 (2~10자)" class="flex-1 min-w-0 px-3 py-2 rounded-lg bg-gray-800 border border-gray-600 text-white text-sm focus:outline-none focus:border-yellow-400" value="${esc(userData.nickname || '')}">
            <button id="fameBtn" onclick="submitFame()" class="gm-go px-4 py-2 rounded-lg bg-yellow-500 text-black font-black text-sm">등록</button></div>
            <p id="fameMsg" class="text-xs mt-1 h-4 text-red-300"></p>`;
        return;
    }
    // 게임 오버: 서버가 판을 확인하면 TOP 10에 저절로 올라감 → 순위 표시
    box.innerHTML = `<h3 class="text-white text-sm font-bold mb-2">😭 ${cname} 아깝게 놓친 TOP 10 <span class="text-xs text-gray-400 font-normal">60초 직전까지 버틴 기록</span></h3><div id="topMini">${loadingHtml}</div><div id="rankMini"></div>`;
    try {
        const fin = await afterFinish();
        const b = await fetchBoard(course);
        const lost = isAcct() && seconds >= 0.1 && !fin;
        setHtml('topMini', topListHtml(b.top), token);
        setHtml('rankMini', myRankHtml(b) + (lost ? '<p class="text-xs text-gray-500 text-center mt-1">인터넷이 끊겨서 이번 기록은 랭킹에 올리지 못했어요.</p>' : ''), token);
    } catch (e) {
        setHtml('topMini', failHtml(e), token);
    }
}
async function submitFame() {
    const input = document.getElementById('fameName'), msg = document.getElementById('fameMsg'), btn = document.getElementById('fameBtn');
    const c = checkName(input.value);
    if (!c.ok) { msg.textContent = c.msg; return; }
    btn.disabled = true; btn.textContent = '등록 중'; msg.textContent = '';
    const course = selectedTheme;
    try {
        const r = await Smash.fameJoin(course, c.name);
        const st = r && r.status;
        if (st === 'bad_name') { btn.disabled = false; btn.textContent = '등록'; msg.textContent = '사용할 수 없는 이름이에요.'; return; }
        if (st === 'not_cleared') { btn.disabled = false; btn.textContent = '등록'; msg.textContent = '이 판은 서버에서 확인되지 않아 등록할 수 없어요.'; return; }
        if (st !== 'ok' && st !== 'exists') throw new Error(st || 'error');
        userData.fameDone[course] = true;
        if (st === 'ok') userData.fameNames[course] = r.name || c.name;
        saveData();
        showToast(st === 'exists' ? '이미 명예의 전당에 등록되어 있어요' : `👑 명예의 전당에 "${r.name || c.name}" 등록 완료!`);
        if (lastEndless) renderEndlessOnline(lastEndless.secs, lastEndless.isRecord);   // 무한모드 기록이 있으면 서버가 이미 함께 올림
        else renderResultOnline(true, 60, st);
    } catch (e) {
        if (!document.body.contains(btn)) return;
        btn.disabled = false; btn.textContent = '등록';
        msg.textContent = '등록하지 못했어요. 인터넷 연결을 확인하고 다시 눌러주세요.';
    }
}

// ---- 무한모드 기록 (명예의 전당의 내 기록을 더 좋을 때만 교체 — 서버가 판 끝에서 저절로) ----
let lastEndless = null;   // 방금 끝난 무한모드 판 { secs, isRecord } (일반 모드 판이면 null)
async function renderEndlessOnline(secs, isRecord) {
    const token = ++resultToken;
    const box = document.getElementById('onlinePanel');
    const course = selectedTheme, cname = COURSE_NAMES[course];
    const head = `<h3 class="text-yellow-300 text-sm font-bold mb-2"><svg class="ic" aria-hidden="true"><use href="#i-infinity"/></svg> ${cname} 무한모드 · 명예의 전당</h3>`;
    if (secs < 60 && COURSE_INFO[course].endlessOnly) return renderResultOnline(false, secs);   // 네온 출근길: 60초 전이면 😭 아깝게 놓친 TOP 10 (서버 75)
    if (secs < 60) {
        box.innerHTML = head + `<p class="text-xs text-gray-300 text-center">60초를 넘겨야 무한모드 기록이 남아요.<br><span class="text-gray-400">지각 시계가 돌기 시작하면 그때부터 기록이에요!</span></p>`;
        return;
    }
    box.innerHTML = head + `<p id="endlessNote" class="text-xs text-gray-300 mb-2 text-center">기록을 올리는 중…</p><div id="endlessRename"></div><div id="fameMini" class="max-h-40 overflow-y-auto">${loadingHtml}</div>`;
    try {
        const fin = await afterFinish();
        const b = await fetchBoard(course);
        if (token !== resultToken) return;
        if (isAcct() && !b.me_fame && b.cleared) { renderResultOnline(true, 60); return; }   // 명예의 전당 이름부터 (등록하면 이 기록도 함께 올라감)
        setHtml('fameMini', fameListHtml(b.fame), token);
        const mine = b.fame.find(r => r.me);
        if (mine && mine.fame_name) { userData.fameNames[course] = mine.fame_name; saveData(); }
        const rec = fin ? !!fin.rec : isRecord;
        if (!isAcct()) { setHtml('endlessNote', `내 무한 기록 <b class="text-yellow-300">${fmtTime(secs)}</b>` + guestFameNote, token); return; }
        if (isRecord && !fin) {   // 서버에 판 끝을 못 알림: 명예의 전당엔 못 올림
            setHtml('endlessNote', `🎉 무한 기록 <b class="text-yellow-300">${fmtTime(secs)}</b><br><span class="text-gray-500">인터넷이 끊겨서 명예의 전당엔 올리지 못했어요.</span>`, token);
            return;
        }
        setHtml('endlessNote', rec
            ? `🎉 무한 기록 갱신! <b class="text-yellow-300">${fmtTime(secs)}</b>` + (mine ? ` · 명예의 전당 <b class="text-yellow-300">${mine.rank}위</b>` : '')
            : `내 무한 기록 <b class="text-yellow-300">${fmtTime(mine && mine.endless_best != null ? mine.endless_best : userData.endlessBest[course])}</b>` + (mine ? ` · ${mine.rank}위` : ''), token);
        if (rec && mine && b.me_fame && b.me_fame.rename) setHtml('endlessRename', `<p class="text-xs text-gray-400 mb-1">기록을 세웠으니 명예의 전당 이름을 바꿀 수 있어요 (선택)</p>
            <div class="flex gap-2 mb-1"><input id="renameFameInput" maxlength="10" class="flex-1 min-w-0 px-3 py-2 rounded-lg bg-gray-800 border border-gray-600 text-white text-sm focus:outline-none focus:border-yellow-400" value="${esc(mine.fame_name)}">
            <button id="renameFameBtn" onclick="renameFame()" class="gm-go px-4 py-2 rounded-lg bg-yellow-500 text-black font-black text-sm">변경</button></div>
            <p id="renameFameMsg" class="text-xs mb-2 h-4 text-red-300"></p>`, token);
    } catch (e) {
        setHtml('endlessNote', e && e.standalone ? '' : '기록을 불러오지 못했어요.', token);
        setHtml('fameMini', failHtml(e), token);
    }
}
async function renameFame() {
    const input = document.getElementById('renameFameInput'), msg = document.getElementById('renameFameMsg'), btn = document.getElementById('renameFameBtn');
    const c = checkName(input.value);
    if (!c.ok) { msg.textContent = c.msg; return; }
    btn.disabled = true; btn.textContent = '변경 중'; msg.textContent = '';
    try {
        const r = await Smash.fameRename(selectedTheme, c.name);
        if (r && r.status === 'ok') {
            userData.fameNames[selectedTheme] = r.name || c.name; saveData();
            showToast(`👑 명예의 전당 이름을 "${r.name || c.name}"(으)로 바꿨어요`);
            const b = await fetchBoard(selectedTheme);
            const el = document.getElementById('fameMini'); if (el) el.innerHTML = fameListHtml(b.fame);
            btn.textContent = '완료';
        } else {
            btn.disabled = false; btn.textContent = '변경';
            msg.textContent = r && r.status === 'bad_name' ? '사용할 수 없는 이름이에요.' : '기록을 세운 직후(30분 안)에만 바꿀 수 있어요.';
        }
    } catch (e) {
        if (!document.body.contains(btn)) return;
        btn.disabled = false; btn.textContent = '변경';
        msg.textContent = '바꾸지 못했어요. 인터넷 연결을 확인하고 다시 눌러주세요.';
    }
}

// ---- 전체 랭킹 창 (로비·결과 화면에서) ----
let rankCourse = 'morning';
function openRanking(course) {
    rankCourse = course || selectedTheme;
    document.getElementById('rankModal').classList.remove('hidden');
    loadRankingTab();
}
function closeRanking() { document.getElementById('rankModal').classList.add('hidden'); }
async function loadRankingTab() {
    ['morning', 'evening', 'night', 'gaiden'].forEach(c => {   // gaiden = 네온 출근길(75)
        const b = document.getElementById('rtab-' + c);
        b.className = 'gm-tab flex-1 py-2 rounded-lg text-sm font-bold whitespace-nowrap ' + (c === rankCourse ? 'sel bg-emerald-500 text-black' : 'bg-gray-800 text-gray-300');
    });
    const course = rankCourse;
    const fameEl = document.getElementById('rankFame'), topEl = document.getElementById('rankTop'), meEl = document.getElementById('rankMe');
    fameEl.innerHTML = topEl.innerHTML = loadingHtml; meEl.innerHTML = '';
    document.getElementById('rankFameCount').textContent = '';
    let b = null, err = null;
    try { b = await fetchBoard(course); } catch (e) { err = e; }
    if (course !== rankCourse) return; // 탭을 바꾼 사이 도착한 응답은 버림
    if (!b) { fameEl.innerHTML = failHtml(err); topEl.innerHTML = err && err.standalone ? '' : errorHtml; return; }
    fameEl.innerHTML = fameListHtml(b.fame);
    topEl.innerHTML = topListHtml(b.top);
    meEl.innerHTML = myRankHtml(b);
    document.getElementById('rankFameCount').textContent = `${b.fame.length}명`;
}

// ---- 닉네임 ----
// 🏓 2-4: 랭킹 이름은 탁구 닉네임(계정) → 계정이면 바꾸는 창 대신 안내 · 손님은 처음에 묻지 않음(랭킹에 안 올라가서)
function openNickname(first) {
    if (isAcct()) { if (!first) showToast('🏓 랭킹에는 탁구 닉네임으로 올라가요'); return; }
    if (first) return;
    const m = document.getElementById('nickModal');
    document.getElementById('nickInput').value = userData.nickname || '';
    document.getElementById('nickMsg').textContent = '';
    document.getElementById('nickTitle').textContent = first ? '닉네임을 정해주세요' : '닉네임 변경';
    document.getElementById('nickCancel').classList.toggle('hidden', !!first);
    m.classList.remove('hidden');
    setTimeout(() => document.getElementById('nickInput').focus(), 50);
}
function saveNickname() {
    const c = checkName(document.getElementById('nickInput').value);
    if (!c.ok) { document.getElementById('nickMsg').textContent = c.msg; return; }
    userData.nickname = c.name; saveData();
    document.getElementById('nickModal').classList.add('hidden');
    showToast(`반가워요, ${c.name}#${userData.tag} 님!`);
}
function updateNickUI() {
    const el = document.getElementById('nickLabel');
    if (el && isAcct() && Smash.me) { el.textContent = Smash.me.nick; return; }   // 탁구 닉네임 (태그 없음)
    if (el) el.innerHTML = userData.nickname ? `${esc(userData.nickname)}<span class="text-gray-400 text-xs">#${userData.tag}</span>` : '닉네임 설정';
}


function showToast(msg) {
    const toast = document.getElementById('toastMsg');
    // 🪙 → 탁구 코인 동그라미(.coin-dot, 탁구 게임과 같은 모양). 나머지 글자는 그대로 글자로
    toast.textContent = '';
    String(msg).split('🪙').forEach((part, i) => {
        if (i) { const c = document.createElement('i'); c.className = 'coin-dot'; toast.append(c); }
        toast.append(part);
    });
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 2000);
}

