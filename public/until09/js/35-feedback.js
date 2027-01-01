/* 35-feedback.js — 건의·버그 제보 창 (12/31, docs/dev/feedback.md)
   광장의 제보(src/ui/feedback.js)와 같은 서버 함수·같은 규칙: 로그인한 사람만, 2~500자, 하루 10개. 관리자 화면 '건의·버그'에 같이 쌓임
   버그일 때만, 켜 둔 경우 기기 정보와 이 창에서 난 오류를 같이 보냄 (늘리면 public/privacy.html도 고치기) */
const Feedback = (function () {
    const $ = id => document.getElementById(id), MAX = 500;
    const KINDS = [['bug', '버그', '어디서 무엇을 하다가 어떻게 됐는지 적어 주세요.\n예: 퇴근길에서 점프했는데 화면이 멈췄어요.'], ['idea', '건의', '있으면 좋겠는 것, 바꿨으면 하는 것을 적어 주세요.'], ['etc', '기타', '하고 싶은 말을 적어 주세요.']];
    const SAY = { already: '같은 글을 오늘 이미 보냈어요.', too_many: '하루에 10개까지 보낼 수 있어요. 내일 다시 보내 주세요.', bad: '글은 2자에서 500자까지 쓸 수 있어요.', no_session: '로그인이 풀렸어요. 다시 로그인한 뒤 보내 주세요.', guest: '로그인하면 보낼 수 있어요.' };
    const d = { kind: 'bug', text: '', info: true };   // 닫거나 못 보내도 쓰던 글은 남음
    let busy = false, done = false;

    const info = () => ({ ua: navigator.userAgent.slice(0, 300), screen: `${innerWidth}×${innerHeight}`, place: `09시 ${PATCH_VERSION}, ${COURSE_NAMES[selectedTheme] || selectedTheme}, 그래픽 ${GFX[gfxLevel][0]}`,
        errors: Use.errs().map(m => ({ t: new Date().toISOString(), kind: '09시', msg: m.slice(0, 200), stack: '' })) });
    function sync() {
        const b = $('fbkSend'); if (!b) return;
        $('fbkN').textContent = `${d.text.length} / ${MAX}`; b.disabled = busy || d.text.trim().length < 2; b.textContent = busy ? '보내는 중' : '보내기'; $('fbkText').readOnly = busy;
    }
    function draw(msg) {
        const el = $('fbkBody');
        if (done) { el.innerHTML = '<p role="status">잘 받았어요. 운영자가 직접 읽어 볼게요. 답장은 따로 가지 않아요.</p><button type="button" class="gm-go" data-act="close">닫기</button>'; return; }
        if (!isAcct()) {
            const on = window.Account && Account.on;
            el.innerHTML = `<p>${on ? '가입하거나 로그인하면 보낼 수 있어요.' : '광장에서 로그인하면 보낼 수 있어요.'}</p>` + (on ? '<button type="button" class="gm-go" data-act="join">가입, 로그인</button>' : ''); return;
        }
        el.innerHTML = `<div class="gm-tabs">${KINDS.map(([k, t]) => `<button type="button" data-kind="${k}" aria-pressed="${k === d.kind}">${t}</button>`).join('')}</div>`
            + `<textarea id="fbkText" maxlength="${MAX}" aria-label="내용"></textarea><p id="fbkN" class="fbk-n"></p>`
            + (d.kind === 'bug' ? `<label class="fbk-info"><input type="checkbox" id="fbkInfo"${d.info ? ' checked' : ''}><span>기기 정보와 최근 오류 같이 보내기<small>브라우저 종류, 화면 크기, 달리던 길, 최근 오류예요. 운영자만 봐요.</small></span></label>` : '')
            + '<p class="err" role="alert" id="fbkMsg"></p><button class="gm-go" id="fbkSend">보내기</button>';
        $('fbkText').placeholder = KINDS.find(k => k[0] === d.kind)[2]; $('fbkText').value = d.text; $('fbkMsg').textContent = msg || ''; sync();
    }
    async function send() {
        if (busy || !$('fbkText') || d.text.trim().length < 2) return;
        busy = true; $('fbkMsg').textContent = ''; sync();
        let r = null;
        try { r = await Smash.friend('feedback', d.kind, d.text, d.kind === 'bug' && d.info ? info() : null); } catch (e) {}
        busy = false;
        if (r && r.status === 'ok') { done = true; d.text = ''; }
        draw(done ? '' : SAY[r && r.status] || '보내지 못했어요. 쓴 글은 그대로 있으니 잠시 뒤 다시 눌러 주세요.');
    }
    function open() { done = false; draw(); $('fbkModal').classList.remove('hidden'); }
    function close() { $('fbkModal').classList.add('hidden'); }
    const M = $('fbkModal');
    M.addEventListener('click', e => {
        if (e.target === M) { if (!d.text.trim()) close(); return; }   // 바깥을 누르면 닫기 (쓰던 글이 있으면 그대로)
        const b = e.target.closest('button'); if (!b || busy) return;
        if (b.dataset.kind) { d.kind = b.dataset.kind; draw(); }
        else if (b.dataset.act === 'close') close();
        else if (b.dataset.act === 'join') { close(); Account.open('login'); }
    });
    M.addEventListener('input', e => { if (e.target.id === 'fbkText') { d.text = e.target.value; $('fbkMsg').textContent = ''; sync(); } else if (e.target.id === 'fbkInfo') d.info = e.target.checked; });
    M.firstElementChild.addEventListener('submit', e => { e.preventDefault(); send(); });
    return { open, close };
})();
