/* 🏓 '준비하시고, 스매시!' 탁구 계정 잇기 (ready-smash docs/dev/commute.md 6장 — 2-1)
   광장 🚗 주차장의 덮개(iframe) 안에서 열리면, 탁구 광장 페이지(window.parent)의 smashCommute로 탁구 계정·코인 서버를 부른다.
   (같은 주소라 바로 닿음 · /until09/를 따로 열면 탁구 계정과 안 이어짐 → 코인 없음 안내만)
   판 시작 → 서버 판 번호 · 판 끝 → 서버가 버틴 초를 확인해 탁구 코인 (2초에 1, 60초까지 = 최대 30, 하루 1000까지).
   ⚠️ 코인 숫자는 서버가 정함. 여기는 보여 주기만. */
(function () {
    function bridge() {
        try { const p = window.parent; if (p && p !== window && p.smashCommute) return p.smashCommute; } catch (e) {}
        return null;
    }
    const api = bridge();
    const S = window.Smash = { inPlaza: !!api, run: null, me: null };
    // 탁구에 로그인한 채로 처음 열면 09시 닉네임(랭킹에 쓰는 이름)을 탁구 닉네임으로 — '닉네임을 정해주세요' 창을 안 띄움 (이미 있으면 그대로)
    try {
        const w = api && api.who();
        const n = w && String(w.nick || '').replace(/[^0-9A-Za-z가-힣]/g, '').slice(0, 10);
        if (n && n.length >= 2 && typeof userData === 'object' && !userData.nickname) { userData.nickname = n; saveData(); }
    } catch (e) {}
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

    // 로비 제목 아래 알약: '🏓 닉네임 · 🪙 1234 · 오늘 30/1000'
    function pill() {
        const el = document.getElementById('smashWho');
        if (!el) return;
        const m = S.me;
        el.innerHTML = !api ? '🏓 광장 🚗 주차장에서 열면 탁구 코인을 받아요'
            : !m ? '🏓 손님 · 로그인하면 탁구 코인을 받아요'
            : `🏓 <b>${esc(m.nick)}</b> · 🪙 ${m.coins}${m.day ? ` · 오늘 ${m.day.coins}/${m.day.cap}` : ''}`;
    }
    S.refresh = async function () {
        if (!api) { pill(); return; }
        S.me = api.who(); pill();
        try { S.me = await api.me(); } catch (e) {}
        pill();
    };

    // 판 시작 (10-destination.js beginRun 옆)
    S.start = function (course, mode, car) {
        const r = { id: null, p: null };
        S.run = r;
        if (!api || !api.who()) return;
        r.p = Promise.resolve(api.start(course, mode, car)).then(x => (r.id = x && x.status === 'ok' ? x.run : null)).catch(() => null);
    };

    // 판 끝 (결과 화면): 서버 정산을 기다려 '🏓 탁구 코인' 줄에 보여 줌
    S.finish = function (secs) {
        const r = S.run; S.run = null;
        const row = document.getElementById('smashCoin');
        const show = (h, cls) => { if (row) { row.innerHTML = h; row.className = 'font-bold ' + (cls || 'text-gray-400'); } };
        if (!api) { show('광장 주차장에서 열면 받아요'); return; }
        if (!api.who()) { show('로그인하면 받아요'); return; }
        if (!r || !r.p) { show('인터넷 연결을 확인해 주세요'); return; }
        show('계산 중…');
        r.p.then(id => (id ? api.finish(id, secs) : null)).then(x => {
            if (!x || (x.status !== 'ok' && x.status !== 'done')) { show('받지 못했어요 (연결 확인)'); return; }
            if (x.status === 'ok' && x.capped && !x.coins) show(`오늘 한도(${x.day_max})를 다 받았어요`, 'text-amber-300');
            else show(`+${x.coins} 🪙${x.day_max ? ` <span class="text-gray-400 font-normal">(오늘 ${x.day_coins}/${x.day_max})</span>` : ''}`, 'text-yellow-300');
            S.refresh();
        }).catch(() => show('받지 못했어요 (연결 확인)'));
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', S.refresh); else S.refresh();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) S.refresh(); });
})();
