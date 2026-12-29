/* 33-account.js — 🔑 09시 안에서 가입·로그인·PIN 찾기·로그아웃 (docs/dev/commute/launch.md 2단계)
   · 광장 없이 /until09/ 로 바로 연 창에서만 켜짐(Account.on). 광장 덮개 안에서는 광장 로그인을 그대로 씀
   · 계정은 탁구와 하나: 서버 부르기 = src/games/commute/direct.js (Smash.api)
   · 로그인이 바뀌면 화면을 새로 엶 — 차·기록·저장 칸을 계정 것으로 바꾸는 길이 하나뿐이게(smash-link.js) */
window.Account = (() => {
    const api = window.Smash && Smash.api;
    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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

    const pin = (id, ph, ac) => `<input id="${id}" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="${ac}" placeholder="${ph}" aria-label="${ph}">`;
    const nick = () => `<input id="acNick" maxlength="10" autocomplete="username" autocapitalize="off" placeholder="닉네임" value="${esc(keep)}" aria-label="닉네임">`;
    const msg = '<p id="acMsg" role="alert" class="err"></p>';
    const tabs = () => `<div class="gm-tabs">${[['signup', '처음이에요'], ['login', '로그인']].map(([m, t]) => `<button type="button" data-go="${m}" aria-pressed="${m === mode}">${t}</button>`).join('')}</div>`;
    const title = (t, p) => { $('acTitle').textContent = t; return `<p>${p}</p>`; };
    const VIEW = {
        signup: () => title(why || (Smash.guest ? `${fmtTime(Smash.guest.secs)} 기록을 순위에 올려요` : '가입하고 기록을 남겨요'), '이메일·전화번호 없이, 닉네임과 숫자 4자리면 돼요.') + tabs()
            + nick() + pin('acPin', 'PIN (숫자 4자리)', 'new-password') + msg + `<button class="gm-go">가입하기</button>`
            + '<p class="note">순위에 보이니 실명은 쓰지 마세요. 만 14세 미만은 보호자 동의를 받아 주세요.<br><a href="/privacy.html" target="_blank" rel="noopener">개인정보처리방침</a> · <a href="/terms.html" target="_blank" rel="noopener">이용약관</a></p>',
        login: () => title('로그인', "'준비하시고, 스매시!'에서 쓰던 계정도 그대로 돼요.") + tabs()
            + nick() + pin('acPin', 'PIN (숫자 4자리)', 'current-password') + msg + `<button class="gm-go">로그인</button>`
            + `<div class="gm-links"><button type="button" data-go="recover">PIN을 잊었어요</button></div>`,
        recover: () => title('PIN 다시 정하기', '가입할 때 받은 복구 코드 8글자가 필요해요.')
            + nick() + `<input id="acCode" maxlength="9" autocomplete="off" autocapitalize="characters" placeholder="복구 코드 (예: K7QM-3XPA)" aria-label="복구 코드">` + pin('acPin', '새 PIN (숫자 4자리)', 'new-password') + msg
            + `<button class="gm-go">PIN 바꾸고 로그인</button><div class="gm-links"><button type="button" data-go="login">로그인으로</button><a href="/contact.html" target="_blank" rel="noopener">문의</a></div>`,
        me: () => title(Smash.me ? Smash.me.nick : '', '순위에 이 닉네임으로 올라가요.') + msg + `<button class="gm-go">로그아웃</button>`,
    };
    function draw(m) {
        const n = $('acNick'); if (n) keep = n.value;
        mode = m;
        $('acBody').innerHTML = VIEW[m]();
        const f = $(keep && $('acPin') ? 'acPin' : 'acNick'); if (f && matchMedia('(hover: hover)').matches) setTimeout(() => f.focus({ preventScroll: true }), 50);   // 휴대폰은 자판이 창을 가리지 않게 누를 때만
    }
    function build() {
        if ($('acModal')) return;
        const el = document.createElement('div');
        el.id = 'acModal';
        el.className = 'gm hidden';
        el.innerHTML = '<form class="gm-box" role="dialog" aria-labelledby="acTitle" novalidate><div class="gm-bar"><h2 id="acTitle"></h2><button type="button" id="acX" class="gm-x">닫기</button></div><div id="acBody" class="gm-body"></div></form>';
        $('rankModal').after(el);
        el.addEventListener('click', e => { if (e.target === el && !changed) { close(); return; } const g = e.target.closest('[data-go]'); if (g && !busy) draw(g.dataset.go); });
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
        if (m === 'signup') Use.log('signup');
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
            ? `<p>${esc(NAME[c.course] || '')} <b>${fmtTime(c.secs)}</b> 기록을 순위에 올렸어요. <i class="coin-dot"></i> +${c.coins}</p>`
            : c.status === 'held' ? '<p>기록을 확인하고 있어요. 확인되면 순위와 코인에 들어가요.</p>'
            : c.status === 'used' ? '<p>손님 기록은 계정마다 한 번만 올릴 수 있어요. 다음 판부터는 저절로 올라가요.</p>'
            : '<p>방금 기록은 올리지 못했어요. 다음 판부터는 저절로 올라가요.</p>';
        const code = r.code ? `<p>PIN을 잊었을 때 쓰는 <b>복구 코드</b>예요. 지금만 보이니 화면을 캡처해 두세요.</p>
            <p id="acRec" class="gm-code">${esc(r.code)}</p>` : '';
        const warn = r.status === 'no_store' ? '<p class="err">이 브라우저는 로그인을 기억하지 못해요. 크롬이나 사파리에서 열어 주세요.</p>' : '';
        $('acTitle').textContent = `${m === 'signup' ? '반가워요' : '어서 와요'}, ${r.player.nick}님`;
        $('acBody').innerHTML = `${rec}${code}${warn}<button type="button" id="acOk" class="gm-go">${r.code ? '캡처했어요' : '좋아요'}</button>`
            + (r.code && navigator.clipboard ? `<button type="button" id="acCopy" class="gm-sub">코드 복사</button>` : '');
        $('acOk').addEventListener('click', close);
        const cp = $('acCopy'); if (cp) cp.addEventListener('click', () => navigator.clipboard.writeText(r.code).then(() => { cp.textContent = '복사했어요'; }, () => { cp.textContent = '길게 눌러 복사해 주세요'; }));
    }
    // 결과 화면: 손님에게 '이 기록을 랭킹에' (g = null이면 숨김)
    function offer(g) {
        const el = $('joinOffer'); if (!el) return;
        el.classList.toggle('hidden', !g || !api);
        if (!g || !api) { el.innerHTML = ''; return; }
        el.innerHTML = `<span>${g.secs >= 60 ? `가입하면 ${fmtTime(g.secs)} 기록이 순위에 남아요` : '가입하면 달린 만큼 코인을 받아요'}</span><button type="button">가입</button>`;
        el.querySelector('button').addEventListener('click', () => open('signup'));
        Result.layout();
    }
    return { on: !!api, open, offer };
})();
