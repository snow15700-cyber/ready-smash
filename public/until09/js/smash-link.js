/* 🏓 '준비하시고, 스매시!' 탁구 계정 잇기 (ready-smash docs/dev/commute.md 6장 — 2-1 코인 · 2-2 차·반려동물 · 2-4 랭킹·명예의 전당 · 2-5 이사 링크)
   광장 🚗 주차장의 덮개(iframe) 안에서 열리면, 탁구 광장 페이지(window.parent)의 smashCommute로 탁구 계정·서버를 부른다.
   (같은 주소라 바로 닿음 · /until09/를 따로 열면 탁구 계정과 안 이어짐 = 손님)
   · 판 시작 → 서버 판 번호 · 판 끝 → 서버가 버틴 초를 확인해 탁구 코인 (2초에 1, 60초까지 = 최대 30, 하루 1000까지)
   · 크레딧은 없앰: 위 알약·뽑기·입양은 탁구 코인. 가진 차·반려동물·이름·함께 달린 시간·입양 조건 기록은 서버(탁구 계정)에
   · 업적(2-3)은 서버가 정함 → 여기는 '🏅 업적 … 달성!' 알림만 · 처음 클리어·무한 신기록 광장 알림은 광장 쪽(plazaCommute.js)이 보냄
   · 손님(로그인 안 함·따로 연 창): 기본 로드스터 + 웰시코기만, 코인·뽑기·입양 없음
   · 로그인했으면 이 브라우저 저장 칸도 계정마다 따로('racingGameData@선수번호') — 최고 기록·닉네임 등
   ⚠️ 코인·차·반려동물은 서버가 정함. 여기는 받아서 보여 주기만. */
(function () {
    function bridge() {
        try { const p = window.parent; if (p && p !== window && p.smashCommute) return p.smashCommute; } catch (e) {}
        return null;
    }
    const api = bridge();
    const first = api && api.who();
    const S = window.Smash = { inPlaza: !!api, acct: first ? first.id : null, run: null, me: first || null, st: null };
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

    // 서버에서 받은 차·반려동물·코인을 화면 데이터에 (quiet = 저장·다시 그리기 안 함)
    S.apply = function (save, coins, quiet) {
        if (!has()) return;
        if (coins != null) userData.credits = coins;
        if (save) {
            userData.ownedCars = (save.cars || ['roadster']).slice();
            userData.pets = (save.pets || ['corgi']).slice();
            userData.pet = save.pet && userData.pets.includes(save.pet) ? save.pet : null;
            userData.petNames = Object.assign({}, save.names || {});
            userData.petTime = Object.assign({}, save.time || {});
            S.st = save.st || null;
            // 54(2-4): 코스별 최고 기록·무한 최고·무한모드 열림(= 서버의 클리어)도 서버 값으로
            if (save.best && userData.best) {
                ['morning', 'evening', 'night'].forEach(k => {
                    const cleared = (save.clears || []).includes(k);
                    userData.best[k] = Math.max(Number(save.best[k]) || 0, cleared ? 60 : 0);
                    userData.endlessBest[k] = Number((save.eb || {})[k]) || 0;
                    userData.fameDone[k] = userData.fameDone[k] && cleared;
                });
            }
        }
        if (!quiet) saveData();
    };
    // 손님: 기본 로드스터 + 웰시코기만, 코인 없음
    function applyGuest() {
        userData.credits = 0;
        userData.ownedCars = ['roadster'];
        userData.pets = ['corgi'];
        if (userData.pet !== null) userData.pet = 'corgi';
    }
    // 01-data.js loadData 끝에서 부름
    S.afterLoad = function () {
        if (!S.acct) { applyGuest(); return; }
        // 처음 열면 09시 닉네임(랭킹 이름)을 탁구 닉네임으로 — '닉네임을 정해주세요' 창을 안 띄움 (이미 있으면 그대로)
        const n = String(S.me.nick || '').replace(/[^0-9A-Za-z가-힣]/g, '').slice(0, 10);
        if (!userData.nickname && n.length >= 2) userData.nickname = n;
        if (S.me && S.me.save) S.apply(S.me.save, S.me.coins, true);
        else userData.credits = (S.me && S.me.coins) || 0;
    };

    // 로비 제목 아래 알약: '🏓 닉네임 · 오늘 30/1000' (코인은 위 왼쪽 알약)
    function pill() {
        const el = document.getElementById('smashWho');
        if (!el) return;
        const m = S.me;
        el.innerHTML = !api ? '🏓 광장 🚗 주차장에서 열면 탁구 계정으로 달려요'
            : !m ? '🏓 손님 · 로그인하면 탁구 코인·뽑기·입양'
            : `🏓 <b>${esc(m.nick)}</b>${m.day ? ` · 오늘 받은 코인 ${m.day.coins}/${m.day.cap}` : ''}`;
    }
    S.refresh = async function () {
        if (!api) { pill(); return; }
        let m = null;
        try { m = await api.me(); } catch (e) { m = S.me; }
        // 다른 계정으로 바뀌었으면(광장에서 로그아웃·로그인) 처음부터 다시
        if ((m ? m.id : null) !== S.acct) { location.reload(); return; }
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
    S.pet = (what, id, name) => call('pet', what, id, name == null ? null : name);

    // 판 시작 (10-destination.js beginRun 옆)
    S.start = function (course, mode, car, pet) {
        const st = has() ? userData.stats : {};
        const r = { id: null, p: null, j: st.jumps || 0, sl: st.slows || 0, q: (st.quotes || []).length };
        S.run = r;
        if (!api || !S.acct) return;
        r.p = Promise.resolve(api.start(course, mode, car, pet || null)).then(x => (r.id = x && x.status === 'ok' ? x.run : null)).catch(() => null);
    };

    // 54(2-4): 🏆 랭킹·명예의 전당은 탁구 서버 (손님도 보기는 됨 · /until09/를 따로 열면 못 봄)
    S.fin = Promise.resolve(null);   // 마지막 판 정산 결과 (랭킹은 이게 끝난 뒤에 불러옴)
    S.board = course => api ? Promise.resolve(api.board(course)) : Promise.reject(new Error('standalone'));
    S.fameJoin = (course, name) => api && S.acct ? Promise.resolve(api.fameJoin(course, name)) : Promise.resolve({ status: 'guest' });
    S.fameRename = (course, name) => api && S.acct ? Promise.resolve(api.fameRename(course, name)) : Promise.resolve({ status: 'guest' });

    // 판 끝 (결과 화면): 서버 정산을 기다려 '🏓 탁구 코인' 줄에 보여 줌 · 이번 판 점프·감속·새 대사 수도 같이 (서버가 판마다 상한)
    S.finish = function (secs) {
        const r = S.run; S.run = null;
        S.fin = Promise.resolve(null);
        const row = document.getElementById('smashCoin');
        const show = (h, cls) => { if (row) { row.innerHTML = h; row.className = 'font-bold ' + (cls || 'text-gray-400'); } };
        if (!api) { show('광장 주차장에서 열면 받아요'); return; }
        if (!S.acct) { show('로그인하면 받아요'); return; }
        if (!r || !r.p) { show('인터넷 연결을 확인해 주세요'); return; }
        const st = userData.stats || {};
        const stat = { j: Math.max(0, (st.jumps || 0) - r.j), sl: Math.max(0, (st.slows || 0) - r.sl), q: Math.max(0, (st.quotes || []).length - r.q) };
        show('계산 중…');
        S.fin = r.p.then(id => (id ? call('finish', id, secs, stat) : null)).catch(() => null);
        S.fin.then(x => {
            if (!x || (x.status !== 'ok' && x.status !== 'done')) { show('받지 못했어요 (연결 확인)'); return; }
            if (x.status === 'ok' && x.capped && !x.coins) show(`오늘 한도(${x.day_max})를 다 받았어요`, 'text-amber-300');
            else show(`+${x.coins} 🪙${x.day_max ? ` <span class="text-gray-400 font-normal">(오늘 ${x.day_coins}/${x.day_max})</span>` : ''}`, 'text-yellow-300');
            if (x.day_max && S.me) S.me.day = { coins: x.day_coins, cap: x.day_max };
            pill();
        }).catch(() => show('받지 못했어요 (연결 확인)'));
    };

    // 55(2-5): 📦 옛 09시에서 이사 — 광장이 이사 링크를 받아 두었으면 확인 창 (옮기기·합치기는 서버가)
    const COURSE = { morning: '출근길', evening: '퇴근길', night: '소풍길' };
    let moveAsked = false;
    // 💰 옛 크레딧 반값 환전 줄 (56): give = 이번에 받을 코인 · srv = 옛 서버에 남은 이 기기 크레딧(null = 아직 못 찾음)
    function creditLine(c, again) {
        if (!c || !(c.link > 0)) return '';
        const box = t => `<span class="text-yellow-300 font-bold">💰 ${t}</span><br>`;
        if (c.srv == null) return box('크레딧 환전은 옛 서버 기록을 아직 못 찾았어요') + '<span class="text-gray-400 text-xs">기록이 들어오면 다시 옮겨서 받을 수 있어요</span><br>';
        if (c.give > 0) {
            const base = Math.min(c.link, c.srv);
            return box(`크레딧 ${base.toLocaleString()} → 🪙 ${c.give.toLocaleString()}코인`)
                + (c.paid + c.give >= c.max || c.give < Math.floor(base / 2) ? `<span class="text-gray-400 text-xs">(반값 · 계정 하나에 ${c.max}코인까지${again ? ' · 전에 받은 만큼 빼고' : ''})</span><br>` : '');
        }
        return box(c.paid >= c.max ? `크레딧 환전은 이미 ${c.max}코인을 다 받았어요` : again ? '이 기기 크레딧은 이미 받았어요' : '바꿀 크레딧이 없어요');
    }
    async function moveCheck() {
        if (moveAsked || !api || !S.acct || !api.movePending || !api.movePending()) return;
        moveAsked = true;
        let r = null;
        try { r = await api.movePeek(); } catch (e) {}
        const st = r && r.status;
        if (st === 'used' || st === 'full' || st === 'bad') {
            api.moveLater();
            showToast(st === 'used' ? '📦 이 기기 데이터는 이미 다른 탁구 계정으로 옮겼어요'
                : st === 'full' ? '📦 이 계정에는 이미 기기 3대를 옮겼어요 (옮긴 기기는 다시 옮길 수 있어요)'
                : '📦 이사 데이터가 깨졌어요. 옛 09시에서 다시 눌러 주세요');
            return;
        }
        if (st !== 'ok') { moveAsked = false; showToast('📦 서버에 닿지 않아요. 잠시 뒤 다시 열어 주세요'); return; }
        const d = r.data || {}, cars = (d.cars || []).filter(c => c !== 'roadster'), pets = (d.pets || []).filter(p => p !== 'corgi');
        const clears = (d.clears || []).map(c => COURSE[c]).filter(Boolean);
        const parts = [
            cars.length ? `🚗 차 ${cars.length}대` : '', pets.length ? `🐾 반려동물 ${pets.length}마리` : '',
            clears.length ? `🏁 클리어 ${clears.join('·')}` : '',
            r.top ? `😭 TOP 10 기록 ${r.top}개` : '', r.fame ? `👑 명예의 전당 ${r.fame}개` : ''
        ].filter(Boolean);
        document.getElementById('moveBody').innerHTML =
            (r.again ? '전에 옮긴 이 기기의 <b>새 기록</b>을 다시 합쳐요.<br>' : '')
            + `옛 09시 기록을 탁구 계정 <b class="text-yellow-300">${esc(S.me.nick)}</b>에 합쳐요.<br>`
            + (parts.length ? parts.join(' · ') + '<br>' : '')
            + creditLine(r.credit, r.again)
            + '<span class="text-gray-400 text-xs">최고 기록·무한 기록·반려동물 이름·입양 조건 기록도 같이 (이미 있는 건 더 좋은 쪽으로)</span>';
        document.getElementById('moveWarn').innerHTML = '⚠️ 이 기기 데이터는 이 계정에만 들어가요 (다른 계정으로는 못 옮겨요).<br>'
            + (r.again ? '' : `기기는 3대까지 옮길 수 있어요 — 이번이 ${(r.devices || 0) + 1}번째 (휴대폰 등 다른 기기도 나중에 더 옮겨도 돼요).<br>`)
            + '크레딧은 반값으로 탁구 코인이 돼요 (계정 하나에 1000코인까지).';
        const modal = document.getElementById('moveModal'), go = document.getElementById('moveGo'), later = document.getElementById('moveLater');
        go.disabled = false; go.textContent = '옮기기';
        later.onclick = () => { modal.classList.add('hidden'); api.moveLater(); showToast('📦 옛 09시에서 📦 이사하기를 다시 누르면 언제든 옮길 수 있어요'); };
        go.onclick = async () => {
            go.disabled = true; go.textContent = '옮기는 중…';
            let x = null;
            try { x = await api.moveGo(); } catch (e) {}
            if (!x || !['ok', 'used', 'full', 'bad'].includes(x.status)) { go.disabled = false; go.textContent = '다시 시도'; showToast('📦 옮기지 못했어요 (연결 확인)'); return; }
            modal.classList.add('hidden');
            if (x.save || x.player) S.apply(x.save, x.player ? x.player.coins : null);
            const plus = x.credit && x.credit.give > 0 ? ` · 🪙 +${x.credit.give}` : '';
            showToast(x.status === 'ok' ? (x.again ? '📦 새 기록까지 다시 합쳤어요!' : '📦 이사 끝! 옛 09시 차·반려동물·기록이 왔어요') + plus
                : x.status === 'used' ? '📦 이미 다른 탁구 계정으로 옮긴 데이터예요'
                : x.status === 'full' ? '📦 이 계정에는 이미 기기 3대를 옮겼어요' : '📦 이사 데이터가 깨졌어요');
            setTimeout(() => S.ach(x.ach), 1800);   // 이사 끝 알림을 먼저 보이고 업적
        };
        modal.classList.remove('hidden');
    }
    const refresh0 = S.refresh;
    S.refresh = async function () { await refresh0(); moveCheck(); };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', S.refresh); else S.refresh();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) S.refresh(); });
})();
