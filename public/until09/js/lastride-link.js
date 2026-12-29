/* 마지막 퇴근길 ↔ 09시 로비·탁구 계정 (docs/dev/commute/lastride.md 11장)
   · ?play=1 = 09시 로비에서 들어온 것: 장면 단추를 숨기고 [나가기]·[09시 로비로]를 보임. 주소만 열면(시험용) 장면 단추가 그대로
   · 엔딩을 보면 서버(supabase/152)가 처음 한 번만 200코인·업적을 줌. 여기는 받은 것을 보여 주기만
   · 본 엔딩 번호는 이 브라우저에도 적음 → 손님 카드의 ●●○○ */
const LINK = (() => {
    const $ = id => document.getElementById(id), q = new URLSearchParams(location.search), play = q.get('play') === '1';
    let api = null, run = null, seq = 0;
    try { if (parent !== window && parent.smashCommute) api = parent.smashCommute; } catch (e) {}
    try { if (!api && opener && opener.smashCommute) api = opener.smashCommute; } catch (e) {}   // 광장 '새 탭에서 열기'
    // 09시를 바로 연 창: 서버와 직접 (smash-link.js direct와 같은 길). 로그인 확인이 끝나기 전엔 손님으로 봄
    if (play && !api) import('/until09-direct.js').then(async () => { const d = window.smashDirect, m = await d.me(); if (m) api = { who: () => m, storyStart: d.storyStart, storyFinish: d.storyFinish }; }).catch(() => {});
    const me = () => { try { return api && api.who(); } catch (e) { return null; } }, sleep = s => new Promise(r => setTimeout(r, s * 1000));
    async function ask(fn) { // 연결이 잠깐 끊겨도 세 번까지
        for (let i = 0; i < 3; i++) { try { const r = await fn(); if (r && r.status && r.status !== 'error') return r; } catch (e) {} if (i < 2) await sleep(2 + i * 3); }
        return null;
    }
    function keep(n) { // 이 브라우저에 적기 → 본 엔딩들
        const m = me(), key = 'lastride_ends_v1' + (m ? '@' + m.id : ''); let l = [];
        try { l = JSON.parse(localStorage.getItem(key)) || []; } catch (e) {}
        if (!l.includes(n)) l.push(n);
        try { localStorage.setItem(key, JSON.stringify(l)); } catch (e) {}
        return l;
    }
    const lines = list => $('got').replaceChildren(...list.map(t => { const p = document.createElement('p'); p.textContent = t; return p; }));
    const hints = seen => { // 못 본 엔딩 힌트를 받은 것 아래에 (글 = lastride-hints.js)
        const l = lastrideHints(seen); if (!l.length) return;
        const d = document.createElement('div'); d.className = 'hints';
        d.append(...['못 본 엔딩 힌트', ...l.map(t => `“${t}”`)].map((t, i) => { const e = document.createElement(i ? 'span' : 'b'); e.textContent = t; return e; })); $('got').append(d);
    };
    const back = () => { const b = q.get('back') || ''; location.replace('./' + (b[0] === '?' ? b : '')); };
    if (play) {
        let armed = 0;
        if (parent !== window && api && api.storyOn) api.storyOn(true);
        // 광장 빠른 매치 띠가 떠 있으면(모집·참가 중) 왼쪽 위 단추를 그 아래로
        if (parent !== window) setInterval(() => { try { const e = parent.document.getElementById('qm'), h = e && !e.classList.contains('hidden') ? e.getBoundingClientRect().bottom : 0; $('looks').style.top = (h > 0 ? h + 8 : 10) + 'px'; } catch (x) {} }, 500);
        $('home').onclick = $('c-home').onclick = back;
        $('out').onclick = () => { $('out').blur(); if (armed) return back(); armed = 1; $('out').textContent = '한 번 더 누르면 나가요'; setTimeout(() => { armed = 0; $('out').textContent = '나가기'; }, 2500); };
    }
    return {
        start() { seq++; lines([]); document.body.classList.remove('ended'); run = play && me() && api.storyStart ? ask(() => api.storyStart()) : null; },
        async finish(n, hits) {
            if (!play) return;
            const id = seq, seen = keep(n), left = l => `본 엔딩 ${l.length}/4`;
            if (!me()) { lines([left(seen), '로그인하면 처음 보는 엔딩마다 코인과 칭호를 받아요']); hints(seen); return; }
            lines([left(seen)]);
            const r0 = await run, r = r0 && r0.run ? await ask(() => api.storyFinish(r0.run, n, hits)) : null;
            if (id !== seq) return;
            if (!r || !['ok', 'done'].includes(r.status)) { lines([left(seen), '기록을 보내지 못했어요 (연결 확인)']); hints(seen); return; }
            lines([(r.coins ? `처음 본 엔딩 · 코인 +${r.coins} · ` : '') + left(r.ends), ...(r.new || []).map(a => `업적 「${a.name}」 · 칭호 '${a.title}' · 코인 +${a.coins}`)]); hints(r.ends);
        }
    };
})();
