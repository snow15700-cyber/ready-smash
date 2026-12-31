/* 02b-friends.js — 👥 친구: 닉네임으로 신청 · 초대 링크 · 받은 신청 (SQL 187, docs/dev/commute/endless.md 3-12)
   · 서로 받아들여야 친구. 친구끼리의 순위는 순위 창 '친구' 칸 (02-online-ranking.js)
   · 초대 링크 = ?f=번호. 열면 창이 떠서 [친구 되기]. 손님이면 가입부터 하고, 가입하면 이어서 뜸
   · 도전장 링크에도 내 번호가 같이 감 → 창은 안 띄우고, 친구 창을 열면 맨 위에 보임 */
const Friends = (function () {
    const $ = id => document.getElementById(id), KEY = 'cm-friend';
    let D = null, pend = null, busy = false, arm = '', msg = '', ok = false, loading = null;   // pend = 받은 초대 { code, auto 창 띄우기, nick }
    const keep = () => { try { if (pend) localStorage.setItem(KEY, JSON.stringify({ code: pend.code, auto: pend.auto })); else localStorage.removeItem(KEY); } catch (e) {} };
    (function read() {
        try {
            const p = new URLSearchParams(location.search), f = p.get('f') || '';
            if (/^[0-9A-Za-z]{10}$/.test(f)) { pend = { code: f, auto: !p.has('c') }; keep(); }
            else { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && /^[0-9A-Za-z]{10}$/.test(s.code)) pend = s; }
            if (p.has('f')) { p.delete('f'); const q = p.toString(); history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash); }
        } catch (e) {}
    })();
    const shown = () => !$('friendModal').classList.contains('hidden');

    async function load() {
        if (!isAcct()) { D = null; return; }
        try { const r = await Smash.friend('friends'); D = r && r.status === 'ok' ? r : D; } catch (e) {}
    }
    // 초대한 사람 이름. 내 링크·이미 친구·없는 번호면 초대는 끝. 서버에 못 물어봤으면 다음에 다시
    async function look() {
        if (!pend || pend.nick) return;
        try {
            const r = await Smash.friend('friendCode', pend.code, false);
            if (r.status === 'peek') pend.nick = r.nick; else if (['self', 'already', 'none'].includes(r.status)) { pend = null; keep(); }
        } catch (e) {}
    }
    async function start() {
        loading = Promise.all([load(), look()]); await loading;
        if (gameState === 'LOBBY') renderLobbyPanel();
        if (pend && pend.nick && pend.auto && gameState === 'LOBBY' && !intro) open();
    }

    const row = (n, btns) => `<div class="fd-row"><span>${esc(n)}</span>${btns}</div>`;
    const btn = (act, n, t, cls) => `<button type="button" data-act="${act}" data-n="${esc(n)}" class="${cls || ''}">${t}</button>`;
    function draw() {
        const el = $('fdBody'), old = $('fdNick') ? $('fdNick').value : '', inv = pend && pend.nick, note = `<p class="${ok ? '' : 'err'}" role="status" id="fdMsg">${esc(msg)}</p>`;
        const hail = inv ? `<p><b>${esc(pend.nick)}</b>님이 친구로 초대했어요.${isAcct() ? '' : ' 친구가 되면 서로의 기록이 순위에 모여요.'}</p>` : '';
        if (!isAcct()) {
            const on = window.Account && Account.on;
            el.innerHTML = (hail || '<p>친구를 추가하면 친구들 기록만 모아서 볼 수 있어요.</p>') + (on ? '<button type="button" class="gm-go" data-act="join">가입하고 친구 추가</button>' : '<p>광장에서 로그인하면 친구를 추가할 수 있어요.</p>');
            return;
        }
        if (!D) { el.innerHTML = '<p>친구 목록을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.</p>'; return; }
        el.innerHTML = `<div class="fd">${hail ? hail + '<button type="button" class="gm-go" data-act="accept">친구 되기</button>' : ''}`
            + (D.asks.length ? `<h3>받은 신청</h3>${D.asks.map(n => row(n, btn('no', n, '거절') + btn('yes', n, '받기', 'yes'))).join('')}` : '')
            + `<h3>친구 추가</h3><input id="fdNick" maxlength="10" autocomplete="off" autocapitalize="off" placeholder="친구 닉네임" aria-label="친구 닉네임" value="${esc(old)}">${note}`
            + `<button class="${inv ? 'gm-sub' : 'gm-go'}">친구 신청</button><button type="button" class="gm-sub" data-act="link">초대 링크 보내기</button>`
            + (D.sent.length ? `<h3>기다리는 중</h3>${D.sent.map(n => row(n, btn('drop', n, '취소'))).join('')}` : '')
            + `<h3>내 친구 ${D.friends.length}</h3>${D.friends.map(n => row(n, btn('cut', n, arm === n ? '한 번 더 누르면 끊어요' : '끊기', arm === n ? 'arm' : ''))).join('') || '<p>아직 없어요. 링크를 보내면 친구가 누르기만 해도 돼요.</p>'}</div>`;
    }
    const say = (t, good) => { msg = t; ok = !!good; };
    const SAY = { no_user: '그런 닉네임이 없어요. 띄어쓰기까지 확인해 주세요.', self: '내 닉네임이에요.', already: '이미 친구예요.', full: '친구는 100명까지예요.', many: '기다리는 신청이 30개예요. 먼저 몇 개를 취소해 주세요.', no: '이 링크로는 친구가 될 수 없어요.', none: '이미 사라진 신청이에요.', no_session: '로그인이 풀렸어요. 다시 로그인해 주세요.' };
    // 서버에 시키고 → 목록을 새로 받아 그림
    async function run(fn, args, done) {
        if (busy) return; busy = true; arm = '';
        let r = null;
        try { r = await Smash.friend(fn, ...args); } catch (e) {}
        const st = r && r.status;
        say(done[st] || SAY[st] || '서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.', !!done[st]);
        if (st === 'ok' || st === 'sent') { const i = $('fdNick'); if (i) i.value = ''; }
        await load(); busy = false; if (shown()) draw();
        if (st === 'ok') LiveRank.load(selectedTheme);   // 친구가 늘거나 줄었음
        if (gameState === 'LOBBY') renderLobbyPanel();
        return st;
    }
    async function act(a, n) {
        if (a === 'join') { close(true); Account.open('signup', pend && pend.nick ? `${pend.nick}님과 친구가 돼요` : '가입하면 친구를 추가할 수 있어요'); }
        else if (a === 'link') shareLink('09시까지 출근하세요에서 친구가 되면 서로 기록을 볼 수 있어요', gameUrl() + '?f=' + D.code, '초대 링크를');
        else if (a === 'accept') { const w = pend.nick, st = await run('friendCode', [pend.code, true], { ok: `${w}님과 친구가 됐어요`, already: `${w}님과 이미 친구예요` }); if (st && st !== 'error' && st !== 'no_session') { pend = null; keep(); if (shown()) draw(); } }
        else if (a === 'yes') run('friendAnswer', [n, true], { ok: `${n}님과 친구가 됐어요` });
        else if (a === 'no') run('friendAnswer', [n, false], { no: '신청을 거절했어요' });
        else if (a === 'drop') run('friendDrop', [n], { ok: '신청을 취소했어요' });
        else if (a === 'cut') { if (arm !== n) { arm = n; draw(); } else run('friendDrop', [n], { ok: `${n}님과 친구를 끊었어요` }); }
    }
    async function open() {
        say(''); arm = ''; $('friendModal').classList.remove('hidden');
        if (D || !isAcct()) draw(); else $('fdBody').innerHTML = '<p>불러오는 중</p>';
        await Promise.all([load(), look()]); if (shown() && !busy) draw();
    }
    // later = 가입하러 감: 가입한 뒤 다시 뜨게 초대를 그대로 둠
    function close(later) {
        $('friendModal').classList.add('hidden');
        if (pend && later !== true) { pend.auto = false; keep(); }
        if (!$('rankModal').classList.contains('hidden')) loadRankingTab();
    }
    $('friendModal').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && !busy) act(b.dataset.act, b.dataset.n); });
    $('friendModal').firstElementChild.addEventListener('submit', e => {
        e.preventDefault(); const i = $('fdNick'); if (!i || busy) return;
        const n = i.value.trim(); if (!n) { say('닉네임을 적어 주세요.'); draw(); return; }
        run('friendAsk', [n], { sent: `${n}님에게 신청했어요. 받아 주면 친구가 돼요`, ok: `${n}님과 친구가 됐어요` });
    });
    return { start, open, close, any: () => !!(D && D.friends.length), get n() { return D ? D.asks.length : 0; }, get code() { return D ? D.code : ''; } };
})();
