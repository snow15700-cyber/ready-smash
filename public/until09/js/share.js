/* share.js — 기록 카드 저장 · 카톡 도전장 보내기 · 도전장 받기
   - 보낼 그림: 게임 장면 위에 큰 글자와 그 길의 종이(시각·이름·기록·차·반려동물)
   - 도전장: 내 기록이 담긴 링크를 공유 → 친구가 열면 "○○님의 도전장" 창 → 같은 코스로 도전
   - 결과 화면에서 도전 성공/실패를 알려주고, 결과로 답장할 수 있음
   ※ 10-destination.js 의 결과 처리 끝에서 window.lastResult 를 채우고 onResultShown() 을 부름 */
(function () {
    var COURSES = ['morning', 'evening', 'night'];
    var CH_KEY = 'racingChallenge';
    var cardFile = null, cardFor = null;   // 미리 만들어 둔 기록 카드 (공유 버튼을 누르는 즉시 쓰려고)

    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function nickText() { var n = (userData.nickname || '').trim(); return n ? n : '익명의 직장인'; }
    function fmt(s) { return (Math.round(s * 10) / 10).toFixed(1); }
    function gameUrl() { return location.origin + location.pathname.replace(/index\.html$/, ''); }
    function getChallenge() { try { return JSON.parse(sessionStorage.getItem(CH_KEY) || 'null'); } catch (e) { return null; } }
    function setChallenge(c) { try { if (c) sessionStorage.setItem(CH_KEY, JSON.stringify(c)); else sessionStorage.removeItem(CH_KEY); } catch (e) {} }

    /* ---------------- 보낼 그림 (1080 x 1350): 큰 글자 + 그 길의 종이 ---------------- */
    var SHEET = { morning: ['#dce6d3', '#22553f', '#c5271d', '출근카드'], evening: ['#fdf3a9', '#2a2d3a', '#c5271d', '늦으면 전화해'], night: ['#ffffff', '#12283f', '#0d6fc4', '09항공 탑승권'], gaiden: ['#17181b', '#e4e6e8', '#ff6a5c', '출근카드'] };
    function fitText(g, text, maxW, size, font) { var s = size; do { g.font = font.replace('{s}', s); s -= 2; } while (g.measureText(text).width > maxW && s > 12); }
    function drawCard() {
        var R = window.lastResult; if (!R) return Promise.resolve(null);
        var W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        var g = cv.getContext('2d'), S = SHEET[R.course], BF = "{w} {s}px 'Pretendard Variable', -apple-system, sans-serif", f = function (w) { return BF.replace('{w}', w); };
        // 1) 게임 장면: 차가 종이 위로 보이게 위쪽 2/3에
        try {
            renderer.render(scene, camera);
            var src = renderer.domElement, sw = src.width, sh = src.height, k = Math.max(W / sw, 760 / sh);
            g.drawImage(src, (W - sw * k) / 2, 0, sw * k, sh * k);
        } catch (e) { g.fillStyle = '#33363b'; g.fillRect(0, 0, W, H); }
        // 2) 큰 글자
        var ok = R.win || (R.endless && R.secs >= 60 && R.course !== 'gaiden');
        g.save(); g.translate(W / 2, 270); g.rotate(-6 * Math.PI / 180); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        fitText(g, R.title, W * .86, 400, "{s}px 'Black Han Sans', sans-serif");
        g.strokeStyle = '#fff'; g.lineWidth = 34; g.strokeText(R.title, 0, 0); g.fillStyle = ok ? '#1a4fb4' : '#d8281a'; g.fillText(R.title, 0, 0); g.restore();
        // 3) 종이
        g.save(); g.translate(W / 2, 1010); g.rotate(-1.3 * Math.PI / 180);
        g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 40; g.fillStyle = S[0]; g.fillRect(-490, -330, 980, 900); g.shadowBlur = 0; g.shadowColor = 'transparent';
        g.textBaseline = 'alphabetic'; g.fillStyle = S[1]; g.textAlign = 'left'; g.font = f(800).replace('{s}', 50); g.fillText(S[3], -430, -240);
        g.textAlign = 'right'; g.font = f(650).replace('{s}', 38); g.fillText(COURSE_NAMES[R.course] + (R.endless && R.course !== 'gaiden' ? ' 연장근무' : ''), 430, -242);
        g.fillRect(-430, -212, 860, 3);
        g.textAlign = 'left'; g.fillStyle = S[2]; g.font = "150px DotGothic16, monospace"; g.fillText(Result.clock(R.course, R.secs), -436, -60);
        var car = (CAR_DB[currentCarIndex] || {}).name || '', pet = userData.pet ? petDisplayName(userData.pet) : '';
        [['이름', nickText()], ['달린 시간', fmt(R.secs) + '초' + (R.isRecord ? ', 최고 기록' : '')], ['차', car + (pet ? ', ' + pet + ' 태움' : '')]].forEach(function (r, i) {
            var y = 24 + i * 66; g.fillStyle = S[1]; g.textAlign = 'left'; g.font = f(500).replace('{s}', 36); g.fillText(r[0], -430, y);
            g.textAlign = 'right'; fitText(g, r[1], 620, 40, f(700)); g.fillText(r[1], 430, y);
        });
        g.textAlign = 'left'; g.fillStyle = S[1]; g.font = f(650).replace('{s}', 34); g.fillText('09시까지 출근하세요', -430, 268);
        g.textAlign = 'right'; g.font = f(500).replace('{s}', 28); g.fillText(location.host, 430, 266); g.restore();
        return new Promise(function (res) { cv.toBlob(function (b) { res(b); }, 'image/png'); });
    }
    function prepareCard() {
        var R = window.lastResult; if (!R) return Promise.resolve(null);
        if (cardFile && cardFor === R) return Promise.resolve(cardFile);
        var fontsReady = document.fonts && document.fonts.load ? Promise.all([document.fonts.load("100px 'Black Han Sans'", R.title), document.fonts.load('100px DotGothic16', '09:.'), document.fonts.load("600 36px 'Pretendard Variable'", '출근')]).catch(function () {}) : Promise.resolve();
        return fontsReady.then(drawCard).then(function (blob) {
            if (!blob) return null;
            var name = '09시까지출근하세요_' + (COURSE_NAMES[R.course] || '') + '_' + (R.endless ? '연장_' : '') + fmt(R.secs) + '초.png';
            try { cardFile = new File([blob], name, { type: 'image/png' }); } catch (e) { cardFile = blob; cardFile.name = name; }
            cardFor = R; return cardFile;
        });
    }
    function download(file) {
        var url = URL.createObjectURL(file), a = document.createElement('a');
        a.href = url; a.download = file.name || 'record.png'; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
        showToast('사진으로 저장했어요');
    }
    function shareFile(file) {
        if (navigator.canShare && navigator.share) {
            try {
                if (navigator.canShare({ files: [file] })) {
                    navigator.share({ files: [file] }).catch(function (e) { if (!e || e.name !== 'AbortError') download(file); });
                    return;
                }
            } catch (e) {}
        }
        download(file);
    }
    // 결과 화면 '기록 카드 저장' 버튼 (기존 함수 이름 그대로 덮어씀)
    window.shareScreenshot = function () {
        var R = window.lastResult;
        if (cardFile && cardFor === R) { shareFile(cardFile); return; }   // 미리 만들어 둔 카드 → 바로 공유창
        prepareCard().then(function (f) { if (f) shareFile(f); else showToast('그림을 만들지 못했어요'); });
    };

    /* ---------------- 도전장 보내기 ---------------- */
    function challengeLink(R) {
        var q = '?c=' + R.course + '&t=' + fmt(R.secs) + (R.endless ? '&e=1' : '') + '&by=' + encodeURIComponent(nickText().slice(0, 12));
        return gameUrl() + q;
    }
    window.sendChallenge = function () {
        var R = window.lastResult; if (!R) return;
        var ch = getChallenge(), reply = ch && ch.c === R.course && !!ch.e === !!R.endless;
        var course = COURSE_NAMES[R.course] + (R.endless ? ' 연장근무' : '');
        var text = reply
            ? (R.secs === ch.t ? '🤝 ' + ch.by + '님이랑 ' + course + ' ' + fmt(R.secs) + '초 동점! 승부를 가리자!' : R.secs > ch.t ? '😎 ' + ch.by + '님 도전장 받고 ' + course + ' ' + fmt(R.secs) + '초 버텼어요! 다시 깨 볼 수 있어?' : '😤 ' + course + ' ' + fmt(R.secs) + '초… ' + ch.by + '님 기록 ' + fmt(ch.t) + '초 못 넘었어요. 다시 간다!')
            : '⏰ ' + nickText() + '님이 ' + course + '에서 ' + fmt(R.secs) + '초 버텼어요! 이 기록 깰 수 있어? 🔥';
        var url = challengeLink(R);
        if (navigator.share) {
            navigator.share({ title: '09시까지 출근하세요 도전장', text: text, url: url }).catch(function (e) { if (!e || e.name !== 'AbortError') copy(text + '\n' + url); });
        } else copy(text + '\n' + url);
    };
    function copy(s) {
        function ok() { showToast('도전장 링크를 복사했어요! 카톡에 붙여넣기 해 주세요'); }
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(ok, fallback); else fallback();
        function fallback() {
            var ta = document.createElement('textarea'); ta.value = s; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
            try { document.execCommand('copy'); ok(); } catch (e) { showToast('복사하지 못했어요'); } ta.remove();
        }
    }

    /* ---------------- 도전장 받기 ---------------- */
    var incoming = null;
    (function readLink() {
        try {
            var p = new URLSearchParams(location.search), c = p.get('c'), t = parseFloat(p.get('t')), by = (p.get('by') || '').trim().slice(0, 12);
            if (COURSES.indexOf(c) >= 0 && isFinite(t) && t > 0 && t < 10000) incoming = { c: c, t: Math.round(t * 10) / 10, e: p.get('e') === '1', by: by || '친구' };
            if (incoming || p.has('c')) {   // 주소창에서 도전장 정보 지우기 (새로고침해도 다시 안 뜨게)
                ['c', 't', 'e', 'by'].forEach(function (k) { p.delete(k); });
                var qs = p.toString(); history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
            }
        } catch (e) {}
    })();
    var modal = document.createElement('div'); modal.className = 'sh-modal hidden'; modal.id = 'challengeModal';
    modal.innerHTML = '<div class="sh-box"><p class="sh-icon">🔥</p><h3>도전장이 도착했어요!</h3><p class="sh-text" id="chText"></p>' +
        '<button type="button" class="sh-btn" id="chGo">도전하기</button><button type="button" class="sh-btn ghost" id="chLater">나중에</button></div>';
    document.body.appendChild(modal);
    function lobbyFree() {
        if (typeof gameState === 'undefined' || gameState !== 'LOBBY' || intro) return false;
        var lob = document.getElementById('lobbyScreen'); if (!lob || lob.classList.contains('hidden')) return false;
        return !['tieModal', 'newsModal', 'noticeModal', 'nickModal', 'rankModal', 'adoptModal', 'gachaModal', 'adminModal', 'challengeModal'].some(function (id) { var m = document.getElementById(id); return m && !m.classList.contains('hidden'); });
    }
    if (incoming) {
        var waitT = setInterval(function () {
            if (!lobbyFree()) return;
            clearInterval(waitT);
            var I = incoming, endlessOk = I.e && endlessUnlocked(I.c);
            document.getElementById('chText').innerHTML = '<b>' + esc(I.by) + '</b>님이 <b>' + COURSE_NAMES[I.c] + (I.e ? ' 연장근무' : '') + '</b>에서<br><span class="sh-time">' + fmt(I.t) + '초</span><br>버텼어요. 이 기록을 넘어 보세요!' +
                (I.e && !endlessOk ? '<br><small>연장근무는 아직 안 열려서 정시까지만 달려요</small>' : '');
            modal.classList.remove('hidden');
            document.getElementById('chGo').onclick = function () {
                modal.classList.add('hidden');
                setChallenge({ c: I.c, t: I.t, e: !!endlessOk, by: I.by });
                try { invited = I.c; closeApp(); selectTheme(I.c); } catch (e) {}
                setTimeout(function () { try { setEndless(!!endlessOk); } catch (e) {} showToast('🔥 ' + I.by + '님의 ' + fmt(I.t) + '초를 넘어라!'); }, 400);
            };
            document.getElementById('chLater').onclick = function () { modal.classList.add('hidden'); };
        }, 400);
    }

    /* ---------------- 결과 화면이 뜰 때 ---------------- */
    window.onResultShown = function () {
        var R = window.lastResult, ch = getChallenge(), box = document.getElementById('challengeResult'), btn = document.getElementById('challengeBtnText');
        cardFile = null;
        if (box) {
            if (ch && ch.c === R.course && !!ch.e === !!R.endless) {
                var diff = Math.abs(R.secs - ch.t);
                box.className = '';
                box.innerHTML = '<span>' + (R.secs === ch.t ? esc(ch.by) + '님과 똑같이 ' + fmt(ch.t) + '초'
                    : esc(ch.by) + '님보다 ' + fmt(diff) + '초 ' + (R.secs > ch.t ? '더 갔어요' : '모자라요')) + '</span><button type="button" onclick="sendChallenge()">답장</button>';
                if (btn) btn.textContent = '답장 보내기';
            } else { box.className = 'hidden'; box.innerHTML = ''; if (btn) btn.textContent = '도전장 보내기'; }
        }
        Result.layout();
        setTimeout(prepareCard, 1600);   // 종이가 다 올라온 뒤 미리 만들어 둠
    };
})();
