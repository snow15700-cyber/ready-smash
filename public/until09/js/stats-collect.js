/* stats-collect.js — 이용 기록과 오류 모으기 (docs/dev/commute/endless.md 3-11, 서버 = SQL 184, 보기 = 관리자 '09시 이용' 칸)
   · 보내는 때: 열었음 open · 첫 화면이 나옴 ready · 이 창에서 첫 출발 go · 한 판 끝 run · 가입 signup · 보내기 send · 오류 err
   · 누구인지는 안 보냄(계정·닉네임 없음). 이 브라우저가 만든 무작위 번호(cm-visit)로 '또 왔나'만 앎. 추적 거부를 켠 브라우저는 아무것도 안 보냄
   · 못 보내도 게임에는 영향 없음. 광장 덮개 안에서도 같은 파일(/until09-direct.js)로 보냄
   ※ 10-destination.js · 11-effects.js · 12-background-update.js · 14-race-intro.js 에서 RS 값을 올림
   ※ 받는 것을 늘리면 개인정보 안내(public/privacy.html)도 같이 고치기 */
let RS = null;   // 이번 판 기록 (Run Stats)
const Use = (function () {
    const ua = navigator.userAgent || '', q = new URLSearchParams(location.search);
    const pf = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(ua) ? 'android' : /Windows|Macintosh|Linux|CrOS/.test(ua) ? 'pc' : 'etc';
    const app = /KAKAOTALK/i.test(ua) ? 'kakao' : /Instagram/i.test(ua) ? 'insta' : /NAVER\(inapp/i.test(ua) ? 'naver' : /Barcelona/i.test(ua) ? 'threads' : /FBAN|FBAV|Line\/|DaumApps|Twitter|; wv\)/i.test(ua) ? 'etc' : '';
    let vid = null;
    if (!navigator.globalPrivacyControl && navigator.doNotTrack !== '1') try {
        vid = localStorage.getItem('cm-visit');
        if (!/^[0-9a-f-]{36}$/.test(vid || '')) {
            const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
            const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
            vid = [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-');
            localStorage.setItem('cm-visit', vid);
        }
    } catch (e) { vid = null; }   // 저장이 막힌 브라우저는 '또 왔나'를 알 수 없어 안 보냄
    let mod = null;
    function log(kind, info) {
        if (!vid) return;
        const x = Object.assign({ pf, app, v: PATCH_VERSION }, info);
        (mod || (mod = import('/until09-direct.js').then(() => window.smashDirect))).then(m => m.log(vid, kind, x)).catch(() => {});
    }
    // 오류: 창 하나에서 서로 다른 것 5개까지. 주소 뒤(?…)는 뗌
    const seen = new Set();
    function err(msg) {
        msg = String(msg || '').replace(/https?:\/\/[^\s/]+/g, '').replace(/\?[^\s:)]*/g, '').slice(0, 240);
        if (!msg || seen.has(msg) || seen.size >= 5) return;
        seen.add(msg); log('err', { msg });
    }
    const early = window.__errs || []; window.__errs = { push: err }; early.forEach(err);   // index.html이 먼저 모아 둔 것
    window.addEventListener('unhandledrejection', e => { const r = e.reason; if (r && r.name !== 'AbortError' && r.name !== 'NotAllowedError') err('약속 실패: ' + (r.message || r)); });
    // 들어온 길: 광장 안 · 도전장 링크 · 홍보 링크(?from=이름)
    log('open', { src: window.parent !== window ? 'plaza' : q.get('c') ? 'challenge' : q.get('from') || '' });
    const hide = window.__hideSplash; let ready = false, went = false;
    if (hide) window.__hideSplash = function () { if (!ready && !window.__noGL) { ready = true; log('ready', { secs: (performance.now() / 1000).toFixed(1) }); } hide(); };
    return { log, err, errs: () => [...seen], go() { if (!went) { went = true; log('go', { course: selectedTheme }); } } };
})();
// 판 시작 (initGame)
function statRunStart() { RS = { j: 0, sl: 0, sh: 0, lc: 0, ov: 0, cr: 0, hit: '', fr: 0, ft: 0 }; Use.go(); }
// 매 프레임 (달리는 중에만)
function statFrame(dt) { if (RS && gameState === 'PLAYING') { RS.fr++; RS.ft += dt; } }
// 판 끝 (onGameOver)
function statRunEnd(course, secs) {
    const r = RS; RS = null; if (!r) return;
    Use.log('run', { course, secs, fps: r.ft > 1 ? Math.round(r.fr / r.ft) : '', gfx: gfxLevel, hit: r.hit });
}
