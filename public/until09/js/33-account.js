/* 33-account.js — 🔑 09시 안에서 가입·로그인·PIN 찾기·로그아웃 (docs/dev/commute/launch.md 2단계)
   · 광장 없이 /until09/ 로 바로 연 창에서만 켜짐(Account.on). 광장 덮개 안에서는 광장 로그인을 그대로 씀
   · 계정은 탁구와 하나: 서버 부르기 = src/games/commute/direct.js (Smash.api)
   · 로그인이 바뀌면 화면을 새로 엶 — 차·기록·저장 칸을 계정 것으로 바꾸는 길이 하나뿐이게(smash-link.js) */
window.Account = (() => {
    const api = window.Smash && Smash.api;
    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const IN = 'w-full px-3 py-3 mb-2 rounded-lg bg-gray-800 border border-gray-600 text-white focus:outline-none focus:border-emerald-400';
    const GO = 'gm-go w-full py-3 rounded-lg bg-emerald-500 text-black font-black', SUB = 'gm-sub w-full py-3 mt-2 rounded-lg bg-gray-700 text-white font-bold';
    const LINK = 'gm-link text-sm text-gray-300 py-2 px-2';
    let busy = false, changed = false, mode = '', why = '', keep = '';   // changed = 로그인이 바뀜(닫으면 새로 엶) · keep = 탭을 바꿔도 남는 닉네임

    const wait = s => (s >= 60 ? `${Math.ceil(s / 60)}분` : `${s}초`);
    const until = r => { const d = new Date(r.until); return r.forever || !r.until || isNaN(d) ? '이용이 정지된 계정이에요 (무기한)' : `이용이 정지된 계정이에요 (${d.getMonth() + 1}월 ${d.getDate()}일 ${d.getHours()}시까지)`; };
    const say = r => ({
        taken: '이미 있는 닉네임이에요. 내 계정이면 위의 로그인을 눌러 주세요.',
        bad_nick: '쓸 수 없는 닉네임이에요. 1~10자로, 나쁜 말 없이 정해 주세요.',
        bad_pin: 'PIN은 숫자 4자리예요.',
        no_user: '그런 닉네임이 없어요. 처음이면 위의 가입을 눌러 주세요.',
        wrong_pin: `PIN이 틀렸어요. ${r.left}번 더 틀리면 잠시 잠겨요.`,
        wrong_code: `복구 코드가 틀렸어요. ${r.left}번 더 틀리면 잠시 잠겨요.`,
        no_code: '복구 코드를 만든 적이 없는 계정이에요. 아래 문의로 알려 주세요.',
        locked: `여러 번 틀려서 잠겼어요. ${wait(r.wait)} 뒤에 다시 해 주세요.`,
        banned: until(r),
    }[r.status] || '서버에 연결하지 못했어요. 잠시 뒤 다시 해 주세요.');

    const pin = (id, ph, ac) => `<input id="${id}" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="${ac}" placeholder="${ph}" class="${IN}">`;
    const nick = () => `<input id="acNick" maxlength="10" autocomplete="username" autocapitalize="off" placeholder="닉네임" value="${esc(keep)}" class="${IN}">`;
    const msg = '<p id="acMsg" role="alert" class="text-xs text-red-300 mb-2" style="min-height:2.4em"></p>';
    const tabs = () => `<div class="flex gap-2 mb-4">${[['signup', '처음이에요'], ['login', '로그인']].map(([m, t]) => `<button type="button" data-go="${m}" class="gm-tab flex-1 py-2 rounded-lg text-sm font-bold ${m === mode ? 'sel bg-emerald-500 text-black' : 'bg-gray-800 text-gray-300'}">${t}</button>`).join('')}</div>`;
    const title = (t, p) => `<h2 class="text-white text-lg font-black mb-1" style="padding-right:36px">${t}</h2><p class="text-sm text-gray-300 mb-4">${p}</p>`;
    const VIEW = {
        signup: () => title(why || (Smash.guest ? `${fmtTime(Smash.guest.secs)} 기록을 랭킹에 올려요` : '가입하고 기록을 남겨요'), '이메일·전화번호 없이, 닉네임과 숫자 4자리면 끝!') + tabs()
            + nick() + pin('acPin', 'PIN (숫자 4자리)', 'new-password') + msg + `<button class="${GO}">가입하기</button>`
            + '<p class="text-xs text-gray-400 mt-3 text-center">랭킹에 보이니 실명은 쓰지 마세요.<br>만 14세 미만은 보호자 동의를 받아 주세요.<br><a href="/privacy.html" target="_blank" rel="noopener" style="text-decoration:underline">개인정보처리방침</a> · <a href="/terms.html" target="_blank" rel="noopener" style="text-decoration:underline">이용약관</a></p>',
        login: () => title('로그인', "'준비하시고, 스매시!'에서 쓰던 계정도 그대로 돼요.") + tabs()
            + nick() + pin('acPin', 'PIN (숫자 4자리)', 'current-password') + msg + `<button class="${GO}">로그인</button>`
            + `<div class="text-center mt-1"><button type="button" data-go="recover" class="${LINK}">PIN을 잊었어요</button></div>`,
        recover: () => title('PIN 다시 정하기', '가입할 때 받은 복구 코드 8글자가 필요해요.')
            + nick() + `<input id="acCode" maxlength="9" autocomplete="off" autocapitalize="characters" placeholder="복구 코드 (예: K7QM-3XPA)" class="${IN}">` + pin('acPin', '새 PIN (숫자 4자리)', 'new-password') + msg
            + `<button class="${GO}">PIN 바꾸고 로그인</button><div class="text-center mt-1"><button type="button" data-go="login" class="${LINK}">로그인으로</button><a href="/contact.html" target="_blank" rel="noopener" class="${LINK}">문의</a></div>`,
        me: () => title(esc(Smash.me ? Smash.me.nick : ''), '랭킹에 이 닉네임으로 올라가요.') + msg + `<button class="${GO}">로그아웃</button>`,
    };
    function draw(m) {
        const n = $('acNick'); if (n) keep = n.value;
        mode = m;
        $('acBody').innerHTML = VIEW[m]();
        const f = $(keep && $('acPin') ? 'acPin' : 'acNick'); if (f && matchMedia('(hover: hover)').matches) setTimeout(() => f.focus(), 50);   // 휴대폰은 자판이 창을 가리지 않게 누를 때만
    }
    function build() {
        if ($('acModal')) return;
        const el = document.createElement('div');
        el.id = 'acModal';
        el.className = 'gm hidden absolute inset-0 bg-black bg-opacity-80 flex items-center justify-center px-4';
        el.style.cssText = 'z-index:95;overflow-y:auto';
        el.innerHTML = '<form class="gm-box w-full max-w-sm bg-gray-900 border border-gray-700 rounded-2xl p-5" style="position:relative;margin:auto" novalidate><button type="button" id="acX" class="gm-x text-gray-300 text-2xl leading-none" aria-label="닫기" style="position:absolute;top:8px;right:8px;width:44px;height:44px">×</button><div id="acBody"></div></form>';
        $('nickModal').after(el);
        el.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g && !busy) draw(g.dataset.go); });
        el.firstChild.addEventListener('submit', e => { e.preventDefault(); submit(); });
        $('acX').addEventListener('click', close);
    }
    function open(m, text) {
        build(); why = text || ''; keep = keep || (userData.nickname || '');
        Smash.hold = true;
        $('acModal').classList.remove('hidden');
        draw(m);
    }
    function close() {
        if (busy) return;
        if (changed) { location.reload(); return; }
        $('acModal').classList.add('hidden');
        Smash.hold = false; Smash.refresh();
    }
    async function submit() {
        if (busy) return;
        const out = t => { $('acMsg').textContent = t; };
        const m = mode, v = id => ($(id) ? $(id).value.trim() : '');
        if (m !== 'me') {
            if (!v('acNick')) return out('닉네임을 적어 주세요.');
            if (m === 'recover' && v('acCode').replace(/[^0-9A-Za-z]/g, '').length !== 8) return out('복구 코드는 8글자예요.');
            if (!/^[0-9]{4}$/.test(v('acPin'))) return out('PIN은 숫자 4자리예요.');
        }
        busy = true; out('확인 중…');
        const a = document.activeElement; if (a && a.blur) a.blur();
        let r;
        try {
            r = m === 'me' ? (await api.logout(), { status: 'ok' })
                : m === 'recover' ? await api.recover(v('acNick'), v('acCode'), v('acPin'))
                : await api[m](v('acNick'), v('acPin'));
        } catch (e) { r = { status: 'error' }; }
        if (r.status !== 'ok' && r.status !== 'no_store') { busy = false; out(say(r)); return; }
        changed = true;
        // 손님으로 방금 끝낸 판을 이 계정에 (계정마다 한 번, 서버가 정함)
        let c = null;
        if (m !== 'me' && Smash.guest) { out('기록을 올리는 중…'); try { c = await api.claim(Smash.guest.id); } catch (e) { c = { status: 'error' }; } Smash.guest = null; }
        try { await api.me(); } catch (e) {}   // 새로 열 때 바로 이 계정으로 그리게 (smash-cm-who)
        busy = false;
        if (m === 'me' || (m === 'login' && !c)) { location.reload(); return; }
        done(m, r, c);
    }
    // 다 됐어요: 올라간 기록 + 복구 코드(지금 한 번만 보임)
    function done(m, r, c) {
        mode = 'done';
        const NAME = typeof COURSE_NAMES === 'object' ? COURSE_NAMES : {};
        const rec = !c ? '' : c.status === 'ok'
            ? `<p class="text-sm text-gray-100 mb-3">${esc(NAME[c.course] || '')} <b class="text-yellow-300">${fmtTime(c.secs)}</b> 기록을 ${c.secs >= 60 ? (c.fame ? '명예의 전당에' : '내 기록에') : '랭킹에'} 올렸어요. <i class="coin-dot"></i> +${c.coins}</p>`
            : c.status === 'used' ? '<p class="text-sm text-gray-300 mb-3">손님 기록은 계정마다 한 번만 올릴 수 있어요. 다음 판부터는 저절로 올라가요.</p>'
            : '<p class="text-sm text-gray-300 mb-3">방금 기록은 올리지 못했어요. 다음 판부터는 저절로 올라가요.</p>';
        const code = r.code ? `<p class="text-sm text-gray-300 mb-2">PIN을 잊었을 때 쓰는 <b>복구 코드</b>예요. 지금만 보이니 화면을 캡처해 두세요.</p>
            <p id="acRec" class="text-white text-2xl font-black text-center py-3 mb-2 rounded-lg" style="background:rgba(0,0,0,.28);letter-spacing:.08em;user-select:all;-webkit-user-select:all">${esc(r.code)}</p>` : '';
        const warn = r.status === 'no_store' ? '<p class="text-xs text-red-300 mb-2">이 브라우저는 로그인을 기억하지 못해요. 크롬이나 사파리에서 열어 주세요.</p>' : '';
        $('acBody').innerHTML = `<h2 class="text-white text-lg font-black mb-2" style="padding-right:36px">${m === 'signup' ? `반가워요, ${esc(r.player.nick)}님` : `어서 와요, ${esc(r.player.nick)}님`}</h2>${rec}${code}${warn}<button type="button" id="acOk" class="${GO}">${r.code ? '캡처했어요' : '좋아요'}</button>`
            + (r.code && navigator.clipboard ? `<button type="button" id="acCopy" class="${SUB}">코드 복사</button>` : '');
        $('acOk').addEventListener('click', close);
        const cp = $('acCopy'); if (cp) cp.addEventListener('click', () => navigator.clipboard.writeText(r.code).then(() => { cp.textContent = '복사했어요'; }, () => { cp.textContent = '길게 눌러 복사해 주세요'; }));
    }
    // 결과 화면: 손님에게 '이 기록을 랭킹에' (g = null이면 숨김)
    function offer(g) {
        const el = $('joinOffer'); if (!el) return;
        el.classList.toggle('hidden', !g || !api);
        if (!g || !api) { el.innerHTML = ''; return; }
        el.innerHTML = `<p class="text-sm text-gray-100 font-bold mb-1">가입하면 이 기록이 랭킹에 올라가요</p><p class="text-xs text-gray-300 mb-3">이메일·전화번호 없이, 닉네임과 숫자 4자리면 끝!</p><button type="button" class="${GO}">${fmtTime(g.secs)} 기록 올리기</button>`;
        el.querySelector('button').addEventListener('click', () => open('signup'));
    }
    return { on: !!api, open, offer };
})();
