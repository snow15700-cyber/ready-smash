/* 02-online-ranking.js — 닉네임 · 순위 (Supabase 서버)
   ※ index.html에 적힌 순서대로 불러와야 함 (앞 파일의 변수·함수를 뒤 파일이 씀) */

/* ==========================================
   닉네임 + 온라인 랭킹 (Supabase)
   ========================================== */
const SUPABASE_URL = 'https://hfqolkpghockqytdjjfn.supabase.co';
const SUPABASE_KEY = 'sb_publishable_JI7cXLrmqgorDWvvi8ZmSw_Ny8WmicQ'; // 공개용 키 (읽기 + 등록 함수만 허용)
const COURSE_NAMES = { morning: '출근길', evening: '퇴근길', night: '여행길' };
const CAR_NAME_BY_ID = Object.fromEntries(CAR_DB.map(c => [c.id, c.name]));

// 기기 고유 ID (남에게 보이지 않음) + 4자리 태그 (#1234, 랭킹에 표시)
function ensureIdentity() {
    if (!userData.deviceId) {
        const b = new Uint8Array(16); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(b) : b.forEach((_, i) => b[i] = Math.random() * 256);
        userData.deviceId = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
    }
    if (!/^\d{4}$/.test(userData.tag || '')) userData.tag = String(Math.floor(1000 + Math.random() * 9000));
    if (!userData.best) userData.best = { morning: 0, evening: 0, night: 0 };
    if (!userData.endlessBest || typeof userData.endlessBest !== 'object') userData.endlessBest = {};
    ['morning', 'evening', 'night'].forEach(k => { if (!Number.isFinite(userData.endlessBest[k])) userData.endlessBest[k] = 0; });
    if (!userData.far || typeof userData.far !== 'object') userData.far = {};   // 길마다 가장 멀리 간 초 (60초가 안 돼도, 이 기기)
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = s => (Math.floor(Number(s) * 10) / 10).toFixed(1) + '초';
const fmtDate = iso => { const d = new Date(iso); return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`; };
// 날짜 + 시간 (보는 사람 휴대폰 시간대 기준)
const fmtDateTime = iso => { const d = new Date(iso); return `${fmtDate(iso)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
// 명예의 전당용 짧은 날짜: 10.01 10:00 (연도 없이)
const fmtShortDateTime = iso => { const d = new Date(iso); return `${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
// 기록을 세운 차: 차 창과 같은 색 네모 (이름은 길게 누르거나 마우스를 올리면 보임)
function carDotHtml(id) {
    const c = CAR_DB.find(x => x.id === id);
    return c ? `<i class="car" title="${esc(c.name)}" style="background:#${c.color.toString(16).padStart(6, '0')}"></i>` : '<i class="car"></i>';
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

/* ---- 순위 (SQL 180, docs/dev/commute/endless.md 3-6) ----
   길마다 한 사람 한 줄, 가장 멀리 간 초. 60초를 넘겼든 못 넘겼든 한 표. 이번 주(월요일마다 새로)와 전체.
   판이 끝나면 서버가 시간을 확인해서 닉네임으로 저절로 올림 → 여기서는 불러와 보여 주기만. 손님은 보기만. */
const isAcct = () => !!(window.Smash && Smash.acct);
async function fetchRank(course, week) {
    const b = await Smash.rank(course, week);
    if (!b) throw new Error('rank');
    return b;   // { rows 100줄, total, secs 남의 초들, me: { rank, secs, up: { name, secs } } | null }
}
const afterFinish = () => (window.Smash && Smash.fin ? Smash.fin.catch(() => null) : Promise.resolve(null));

// ---- 화면 조각 ----
// 이름: 탁구 계정 줄은 탁구 닉네임, 옛 09시 줄은 '닉네임#태그'
const whoHtml = r => esc(r.name) + (r.tag ? `<small>#${esc(r.tag)}</small>` : '');
const rowHtml = r => `<li${r.me ? ' class="me"' : ''}><span class="n">${r.rank}</span>${carDotHtml(r.car)}<span class="w">${whoHtml(r)}</span>${rankWeek ? '' : `<span class="d">${fmtShortDateTime(r.at).split(' ')[0]}</span>`}<span class="t">${fmtTime(r.secs)}</span></li>`;
const errorHtml = '<p class="none">순위를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>';
const loadingHtml = '<p class="none">불러오는 중</p>';
const loginWord = () => (window.Account && Account.on ? '로그인하면' : '탁구에 로그인하면');

// ---- 순위 창 (첫 화면·결과에서) ----
let rankCourse = 'morning', rankWeek = true;
const RANK_TABS = { morning: '출근길', evening: '퇴근길', night: '여행길', gaiden: '네온' };
function openRanking(course) {
    document.getElementById('rankModal').classList.remove('hidden');
    pickRank(course || selectedTheme);
}
function closeRanking() { document.getElementById('rankModal').classList.add('hidden'); }
function pickRank(course, week) { rankCourse = course || rankCourse; if (week != null) rankWeek = week; loadRankingTab(); }
// 맨 아랫줄: 내 자리와 바로 위 사람까지 남은 초
function rankMeHtml(b) {
    if (!isAcct()) return `<span>${loginWord()} 순위에 이름이 올라가요</span>${window.Account && Account.on ? '<button type="button" onclick="closeRanking();Account.open(\'signup\')">가입</button>' : ''}`;
    const m = b.me;
    if (!m) return `<span>${rankWeek ? '이번 주에는 아직 이 길을 안 달렸어요' : '아직 이 길에 내 기록이 없어요'}</span>`;
    return `<b>${m.rank}위 ${fmtTime(m.secs)}</b><span>${m.up ? `바로 위 ${esc(m.up.name)}님까지 ${fmtTime(Math.max(.1, m.up.secs - m.secs))}` : rankWeek ? '이번 주 이 길 1위예요' : '지금 이 길 1위예요'}</span>`;
}
let rankAsk = 0;
async function loadRankingTab() {
    const course = rankCourse, ask = ++rankAsk, list = document.getElementById('rankList'), me = document.getElementById('rankMe'), over = gameState === 'GAMEOVER';
    document.getElementById('rankTabs').innerHTML = Object.keys(RANK_TABS).map(k => `<button type="button" aria-pressed="${k === course}" onclick="pickRank('${k}')">${RANK_TABS[k]}</button>`).join('');
    document.getElementById('rankSpan').innerHTML = [[true, '이번 주'], [false, '전체']].map(([w, t]) => `<button type="button" aria-pressed="${w === rankWeek}" onclick="pickRank(null, ${w})">${t}</button>`).join('');
    list.innerHTML = loadingHtml; me.innerHTML = '';
    let b = null, fin = null;
    try { fin = await afterFinish(); b = await fetchRank(course, rankWeek); } catch (e) {}
    if (ask !== rankAsk) return;   // 탭을 바꾼 사이 도착한 응답은 버림
    if (!b) { list.innerHTML = errorHtml; return; }
    const lost = over && isAcct() && !fin ? '<p class="none">연결이 끊겨서 이번 기록은 못 올렸어요.</p>' : '';
    list.innerHTML = lost + (b.rows.length ? `<ol class="rk">${b.rows.map(rowHtml).join('')}</ol>` : `<p class="none">${rankWeek ? '이번 주에는 아직 아무도 안 달렸어요. 순위는 월요일마다 새로 시작해요.' : '아직 기록이 없어요'}</p>`)
        + (over && Result.payText ? `<p class="none">${Result.payText}</p>` : '');
    me.innerHTML = rankMeHtml(b);
    const mine = list.querySelector('.me'); list.scrollTop = 0;
    if (mine && mine.offsetTop + mine.offsetHeight > list.offsetTop + list.clientHeight) list.scrollTop = mine.offsetTop - list.offsetTop - list.clientHeight / 2;   // 내 줄이 아래에 있으면 거기부터
}

// ---- 닉네임 ----
// 🏓 2-4: 랭킹 이름은 탁구 닉네임(계정) → 계정이면 바꾸는 창 대신 안내 · 손님은 처음에 묻지 않음(랭킹에 안 올라가서)
function openNickname(first) {
    if (isAcct()) { if (!first && window.Account && Account.on) Account.open('me'); else if (!first) showToast('순위에는 탁구 닉네임으로 올라가요'); return; }
    if (first) return;
    if (window.Account && Account.on) { Account.open('signup'); return; }   // 바로 연 창: 닉네임만 정하는 대신 가입·로그인 (33-account.js)
    const m = document.getElementById('nickModal');
    document.getElementById('nickInput').value = userData.nickname || '';
    document.getElementById('nickMsg').textContent = '';
    m.classList.remove('hidden');
    setTimeout(() => document.getElementById('nickInput').focus({ preventScroll: true }), 50);
}
function closeNickname() { document.getElementById('nickModal').classList.add('hidden'); }
function saveNickname() {
    const c = checkName(document.getElementById('nickInput').value);
    if (!c.ok) { document.getElementById('nickMsg').textContent = c.msg; return; }
    userData.nickname = c.name; saveData();
    closeNickname();
    showToast(`반가워요, ${c.name}#${userData.tag} 님!`);
}
function updateNickUI() {
    const el = document.getElementById('nickLabel');
    if (el && !isAcct() && window.Account && Account.on) { el.textContent = '로그인'; return; }
    if (el && isAcct() && Smash.me) { el.textContent = Smash.me.nick; return; }   // 탁구 닉네임 (태그 없음)
    if (el) el.innerHTML = userData.nickname ? `${esc(userData.nickname)}<span class="text-gray-400 text-xs">#${userData.tag}</span>` : '닉네임 설정';
}


let toastTimer = 0;
function showToast(msg) {
    const toast = document.getElementById('toastMsg');
    // 🪙 → 탁구 코인 동그라미(.coin-dot). 그 밖의 그림 글자는 뺌
    toast.textContent = '';
    String(msg).split('🪙').forEach((part, i) => {
        if (i) { const c = document.createElement('i'); c.className = 'coin-dot'; toast.append(c); }
        const t = part.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, ''); toast.append(i ? t : t.trimStart());
    });
    toast.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

