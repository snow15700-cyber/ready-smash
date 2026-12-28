/* 🏓 '준비하시고, 스매시!' 탁구 계정 잇기 (ready-smash docs/dev/commute.md 6장 — 2-1 코인 · 2-2 차·반려동물 · 2-4 랭킹·명예의 전당 · 2-5 이사 링크)
   광장 🚗 주차장의 덮개(iframe) 안에서 열리면, 탁구 광장 페이지(window.parent)의 smashCommute로 탁구 계정·서버를 부른다.
   (같은 주소라 바로 닿음 · /until09/를 바로 열면 /until09-direct.js(src/games/commute/direct.js)로 서버와 직접 이어짐, commute/launch.md)
   · 판 시작 → 서버 판 번호 · 판 끝 → 서버가 버틴 초를 확인해 탁구 코인 (1.5초에 1, 일반 모드 60초까지 = 최대 40 · 무한모드는 계속)
   · 크레딧은 없앰: 위 알약·뽑기·입양은 탁구 코인. 가진 차·반려동물·이름·함께 달린 시간·입양 조건 기록은 서버(탁구 계정)에
   · 업적(2-3)은 서버가 정함 → 여기는 '🏅 업적 … 달성!' 알림만 · 처음 클리어·무한 신기록 광장 알림은 광장 쪽(plazaCommute.js)이 보냄
   · 손님(로그인 안 함): 기본 로드스터 + 웰시코기만, 코인·뽑기·입양 없음
   · 로그인했으면 이 브라우저 저장 칸도 계정마다 따로('racingGameData@선수번호') — 최고 기록·닉네임 등
   ⚠️ 코인·차·반려동물은 서버가 정함. 여기는 받아서 보여 주기만. */
(function () {
    function bridge() {
        try { const p = window.parent; if (p && p !== window && p.smashCommute) return p.smashCommute; } catch (e) {}
        try { const o = window.opener; if (o && o !== window && o.smashCommute) return o.smashCommute; } catch (e) {} // 🔗 광장 '새 탭에서 열기'(12/11)
        return null;
    }
    const q = new URLSearchParams(location.search);
    /* 🔗 광장 없이 바로 연 창: 서버와 직접. 로비를 바로 그려야 해서 '지난번에 누구였나'를 WHO 칸에 적어 두고 먼저 쓰고,
       서버 답(refresh)이 다르면 새로 엶(광장에서 계정이 바뀌었을 때와 같은 길) */
    const TAIL = q.get('acct') ? '-' + q.get('acct') : '', WHO = 'smash-cm-who' + TAIL;
    function direct() {
        let load = null;
        const mod = () => load || (load = import('/until09-direct.js').then(() => window.smashDirect).catch(e => { load = null; throw e; }));
        const via = fn => (...a) => mod().then(m => m[fn](...a));
        const o = { direct: true,
            who() { try { return localStorage.getItem('smash-token' + TAIL) ? JSON.parse(localStorage.getItem(WHO) || 'null') : null; } catch (e) { return null; } },
            async me() {
                const m = await via('me')();
                try { if (m) localStorage.setItem(WHO, JSON.stringify(m)); else localStorage.removeItem(WHO); } catch (e) {}
                return m;
            } };
        ['start', 'finish', 'gacha', 'adopt', 'pet', 'board', 'fameJoin', 'fameRename', 'login', 'signup', 'recover', 'logout', 'guestStart', 'guestFinish', 'claim'].forEach(f => { o[f] = via(f); });
        return o;
    }
    const api = bridge() || direct();
    window.XMAS_ON = !!(api && api.xmas) || q.get('xmas') === '1';
    window.SLEIGH_PREVIEW = q.get('sleigh') === '1';   // 🎄 시승 스위치(?sleigh=1): 미보유여도 루돌프 썰매·루돌프 시승
    const first = api && api.who();
    const S = window.Smash = { inPlaza: !api.direct, acct: first ? first.id : null, run: null, me: first || null, st: null, serverCars: null, serverPets: null };
    S.api = api.direct ? api : null;   // 바로 연 창에서만: 가입·로그인 창(33-account.js)이 씀
    S.guest = null;                    // 손님의 방금 한 판 { id, secs, course } — 가입하면 랭킹에 올림 (SQL 177)
    // 🎬 광장 '지각이다!' 연출(src/games/commute/lateCut.js)에 알림: 첫 그림 3장을 그리면 warm = 준비 끝 → 줄무늬가 걷힘 (14-race-intro.js gameLoop)
    let drawn = 0;
    S.drew = function () { if (!S.warm && ++drawn > 3 && (drawn > 90 || !TunedCar.busy)) S.warm = true; };   // 강화한 내 차 모양을 받는 중이면 조금 더
    S.dataKey = S.acct ? 'racingGameData@' + S.acct : null;
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const has = () => typeof userData === 'object' && userData;

    // 입양 조건 기록: 계정이면 서버가 쌓은 것, 손님이면 이 브라우저 것 (08-pets.js PET_INFO가 씀)
    window.cmSt = function () {
        if (S.acct && S.st) return S.st;
        const st = (has() && userData.stats) || {};
        return { mclear: has() && (userData.best.morning || 0) >= 60, ee: st.eveningEndless || 0, jumps: st.jumps || 0,
                 quotes: (st.quotes || []).length, slows: st.slows || 0 };
    };

    function applyPreview() {
        if (!window.SLEIGH_PREVIEW || !has()) return;
        if (!userData.ownedCars.includes('sleigh')) userData.ownedCars.push('sleigh');
        if (!userData.pets.includes('rudolph')) userData.pets.push('rudolph');
    }

    // 서버에서 받은 차·반려동물·코인을 화면 데이터에 (quiet = 저장·다시 그리기 안 함)
    S.apply = function (save, coins, quiet) {
        if (!has()) return;
        const keepPreviewPet = window.SLEIGH_PREVIEW && userData.pet === 'rudolph';
        if (coins != null) userData.credits = coins;
        if (save) {
            S.serverCars = (save.cars || ['roadster']).slice();
            S.serverPets = (save.pets || ['corgi']).slice();
            userData.ownedCars = S.serverCars.slice();
            userData.pets = S.serverPets.slice();
            userData.pet = save.pet && userData.pets.includes(save.pet) ? save.pet : null;
            userData.petNames = Object.assign({}, save.names || {});
            userData.petTime = Object.assign({}, save.time || {});
            S.st = save.st || null;
            // 54(2-4): 코스별 최고 기록·무한 최고·무한모드 열림(= 서버의 클리어)도 서버 값으로
            if (save.best && userData.best) {
                ['morning', 'evening', 'night', 'gaiden'].forEach(k => {   // gaiden = 네온 출근길(75)
                    const cleared = (save.clears || []).includes(k);
                    userData.best[k] = Math.max(Number(save.best[k]) || 0, cleared ? 60 : 0);
                    userData.endlessBest[k] = Number((save.eb || {})[k]) || 0;
                    userData.fameDone[k] = userData.fameDone[k] && cleared;
                });
            }
        }
        applyPreview();
        if (keepPreviewPet && userData.pets.includes('rudolph')) userData.pet = 'rudolph';
        if (!quiet) saveData();
    };
    // 손님: 기본 로드스터 + 웰시코기만, 코인 없음 (시승 스위치 땐 루돌프 썰매·루돌프 포함)
    function applyGuest() {
        userData.credits = 0;
        userData.ownedCars = ['roadster'];
        userData.pets = ['corgi'];
        if (userData.pet !== null) userData.pet = 'corgi';
        applyPreview();
    }
    // 01-data.js loadData 끝에서 부름
    S.afterLoad = function () {
        if (!S.acct) { applyGuest(); return; }
        // 처음 열면 09시 닉네임(랭킹 이름)을 탁구 닉네임으로 — '닉네임을 정해주세요' 창을 안 띄움 (이미 있으면 그대로)
        const n = String(S.me.nick || '').replace(/[^0-9A-Za-z가-힣]/g, '').slice(0, 10);
        if (!userData.nickname && n.length >= 2) userData.nickname = n;
        if (S.me && S.me.save) S.apply(S.me.save, S.me.coins, true);
        else { userData.credits = (S.me && S.me.coins) || 0; applyPreview(); }
    };

    // 로비 제목 아래 알약: '🏓 닉네임 · 오늘 30/1000' (코인은 위 왼쪽 알약)
    function pill() {
        const el = document.getElementById('smashWho');
        if (!el) return;
        const m = S.me;
        el.innerHTML = !m ? '🏓 손님 · 로그인하면 탁구 코인·뽑기·입양'
            : `🏓 <b>${esc(m.nick)}</b>${m.day ? ` · 오늘 받은 코인 ${m.day.coins}` : ''}`;
    }
    S.refresh = async function () {
        S.loadEnds();
        // 바로 연 창: 달리는 중엔 묻지 않고 로비로 돌아오면 (판이 끊기거나 그 판 계정이 바뀌지 않게)
        const busy = () => api.direct && typeof gameState === 'string' && gameState !== 'LOBBY';
        const later = () => { clearTimeout(S.again); S.again = setTimeout(S.refresh, 1500); };
        if (S.hold) return;            // 가입·로그인 창이 열려 있음(33-account.js) — 닫으면 다시 물어봄
        if (busy()) { later(); return; }
        let m = null;
        try { m = await api.me(); } catch (e) { m = S.me; }
        if (S.hold) return;
        // 다른 계정으로 바뀌었으면(광장에서 로그아웃·로그인) 처음부터 다시
        if ((m ? m.id : null) !== S.acct) { if (busy()) later(); else if (!api.direct || (api.who() || { id: null }).id !== S.acct) location.reload(); return; }
        S.me = m; pill();
        if (m && m.save && !S.run) S.apply(m.save, m.coins);
    };

    // 🏅 새 업적 알림 (2-3): 2.4초 간격으로 차례로 (광장 쪽 '업적 달성!' 창은 광장으로 돌아간 뒤에)
    const achQ = [];
    let achBusy = false;
    function achNext() {
        const a = achQ.shift();
        if (!a) { achBusy = false; return; }
        achBusy = true;
        showToast(`🏅 업적 「${a.name}」 달성! 칭호 '${a.title}' · 🪙 +${a.coins}`);
        setTimeout(achNext, 2400);
    }
    S.ach = function (list) {
        if (!Array.isArray(list) || !list.length) return;
        achQ.push(...list.filter(a => a && a.name));
        if (!achBusy) setTimeout(achNext, 700);
    };

    // 서버 부르기 (계정일 때만) → 받은 차·반려동물·코인을 바로 반영 · 새 업적 알림
    function call(fn, ...args) {
        if (!api || !S.acct) return Promise.resolve(null);
        return Promise.resolve(api[fn](...args)).then(r => {
            if (r && (r.save || r.player)) S.apply(r.save, r.player ? r.player.coins : null);
            if (r) S.ach(fn === 'finish' ? r.new : r.ach);
            return r;
        }).catch(() => null);
    }
    S.gacha = () => call('gacha');
    S.adopt = id => call('adopt', id);
    S.pet = (what, id, name) => {
        // 🎄 시승 스위치로만 열린 미보유 루돌프는 서버에 보내지 않음 (보내면 not_owned로 선택이 풀림)
        if (window.SLEIGH_PREVIEW && id && (!S.serverPets || !S.serverPets.includes(id))) return Promise.resolve(null);
        return call('pet', what, id, name == null ? null : name);
    };

    // ❄️ 마지막 퇴근길 (152, 이야기 코스): 본 엔딩 번호들 → 로비 카드 ●●○○. 계정이면 서버 것, 손님·연결 안 됨이면 이 브라우저 것 (lastride-link.js가 적음)
    S.ends = [];
    if (api && api.storyOn) api.storyOn(false);
    S.loadEnds = async function () {
        let l = [];
        try { l = JSON.parse(localStorage.getItem('lastride_ends_v1' + (S.acct ? '@' + S.acct : '')) || '[]'); } catch (e) {}
        if (api && S.acct && api.storyMe) try { const r = await api.storyMe(); if (r && r.status === 'ok') l = r.ends; } catch (e) {}
        l = [1, 2, 3, 4].filter(n => Array.isArray(l) && l.includes(n));
        if (String(l) === String(S.ends)) return;
        S.ends = l;
        if (typeof gameState === 'string' && gameState === 'LOBBY' && lobbyTab === 'course') renderLobbyPanel();
        if (typeof storyWho === 'function') storyWho();
    };
    // 이야기 화면은 따로 된 쪽(lastride-look.html) — 이 창에서 바꿔 열고, 끝나면 돌아옴(09시 3D와 겹쳐 돌지 않게)
    S.openStory = function () {
        if (typeof gameState === 'string' && gameState !== 'LOBBY') return;
        if (typeof stopAllMusic === 'function') stopAllMusic(0.25);
        document.getElementById('lobbyFade').classList.add('on');
        setTimeout(() => location.replace('lastride-look.html?play=1&back=' + encodeURIComponent(location.search)), 280);
    };

    // 판 시작 (10-destination.js beginRun 옆)
    S.start = function (course, mode, car, pet) {
        const st = has() ? userData.stats : {};
        const previewOnly = window.SLEIGH_PREVIEW && S.serverCars && !S.serverCars.includes(car);
        const r = { id: null, p: null, preview: previewOnly, j: st.jumps || 0, sl: st.slows || 0, q: (st.quotes || []).length };
        S.run = r;
        S.guest = null;
        if (api.direct && !S.acct) {   // 손님: 서버가 시간만 재 둠 (네온 출근길은 계정에서만)
            if (course !== 'gaiden') r.p = api.guestStart(course, mode).then(x => (x && x.status === 'ok' ? x.run : null)).catch(() => null);
            return;
        }
        if (!api || !S.acct || previewOnly) return;
        r.p = Promise.resolve(api.start(course, mode, car, pet || null)).then(x => (r.id = x && x.status === 'ok' ? x.run : null)).catch(() => null);
    };

    // 54(2-4): 🏆 랭킹·명예의 전당은 탁구 서버 (손님도 보기는 됨)
    S.fin = Promise.resolve(null);   // 마지막 판 정산 결과 (랭킹은 이게 끝난 뒤에 불러옴)
    S.board = course => Promise.resolve(api.board(course));
    S.fameJoin = (course, name) => api && S.acct ? Promise.resolve(api.fameJoin(course, name)) : Promise.resolve({ status: 'guest' });
    S.fameRename = (course, name) => api && S.acct ? Promise.resolve(api.fameRename(course, name)) : Promise.resolve({ status: 'guest' });

    // 판 끝 (결과 화면): 서버 정산을 기다려 '🏓 탁구 코인' 줄에 보여 줌 · 이번 판 점프·감속·새 대사 수도 같이 (서버가 판마다 상한)
    S.finish = function (secs) {
        const r = S.run; S.run = null;
        S.fin = Promise.resolve(null);
        const row = document.getElementById('smashCoin');
        const show = (h, cls) => { if (row) { row.innerHTML = h; row.className = 'font-bold ' + (cls || 'text-gray-400'); } showParts('-'); };
        const pRow = document.getElementById('smashParts');   // ⚙️ 강화 부품 (155 · 얼마를 줄지는 서버가 정함)
        const showParts = (h, cls) => { if (pRow) { pRow.innerHTML = h; pRow.className = 'font-bold ' + (cls || 'text-gray-400'); } };
        if (!S.acct) {
            show('로그인하면 받아요');
            if (window.Account) Account.offer(null);
            if (r && r.p && secs >= 1) (async () => {
                const id = await r.p, x = id && await api.guestFinish(id, secs);
                if (!x || x.status !== 'ok' || S.run) return;   // 서버가 못 잰 판·벌써 다음 판이면 권하지 않음
                S.guest = { id, secs: x.secs };
                if (window.Account) Account.offer(S.guest);
            })().catch(() => {});
            return;
        }
        if (r && r.preview) { show('🎄 시승 모드 (미보유 차량)'); return; }
        if (!r || !r.p) { show('인터넷 연결을 확인해 주세요'); return; }
        const st = userData.stats || {};
        const stat = { j: Math.max(0, (st.jumps || 0) - r.j), sl: Math.max(0, (st.slows || 0) - r.sl), q: Math.max(0, (st.quotes || []).length - r.q) };
        show('계산 중…');
        S.fin = r.p.then(id => (id ? call('finish', id, secs, stat) : null)).catch(() => null);
        S.fin.then(x => {
            if (!x || (x.status !== 'ok' && x.status !== 'done')) { show('받지 못했어요 (연결 확인)'); return; }
            show(`+${x.coins} <i class="coin-dot"></i>${x.day_coins != null ? ` <span class="text-gray-400 font-normal">(오늘 ${x.day_coins})</span>` : ''}`, 'text-yellow-300');
            const w = x.parts;   // { n 받은 부품, pct 강화 덤 %, day 오늘 받은 것, max 하루 한도 } — 아직 서버에 없으면 '-'
            if (w && !w.n && w.max && w.day >= w.max) showParts(`오늘 한도(${w.max})를 다 받았어요`, 'text-amber-300');
            else if (w) { const more = [w.pct ? `강화 덤 ${w.pct}%` : '', w.max ? `오늘 ${w.day}/${w.max}` : ''].filter(Boolean).join(', '); showParts(`+${w.n}${more ? ` <span class="text-gray-400 font-normal">(${more})</span>` : ''}`, w.n ? 'text-yellow-300' : ''); }
            if (x.day_coins != null && S.me) S.me.day = { coins: x.day_coins };
            pill();
        }).catch(() => show('받지 못했어요 (연결 확인)'));
    };

    // 📦 옛 09시에서 이사 확인 창은 광장에서 (plazaCommute.js moveAsk, commute.md 7장 ①)
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', S.refresh); else S.refresh();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) S.refresh(); });
})();
