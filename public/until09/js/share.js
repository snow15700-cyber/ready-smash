/* share.js — 기록 카드 저장 · 카톡 도전장 보내기 · 도전장 받기
   - 보낼 그림: 사고 장면 + 오늘의 지각 사유 문자
   - 도전장: 내 기록이 담긴 링크를 공유 → 친구가 열면 첫 화면이 바로 그 길, 이겨야 할 기록이 크게 (03b-front.js)
   - 결과 화면에서 도전 성공/실패를 알려주고, 결과로 답장할 수 있음
   ※ 10-destination.js 의 결과 처리 끝에서 window.lastResult 를 채우고 onResultShown() 을 부름 */
(function () {
    var COURSES = ['morning', 'evening', 'night', 'gaiden'];
    var CH_KEY = 'racingChallenge';
    var cardFile = null, cardFor = null;   // 미리 만들어 둔 기록 카드 (공유 버튼을 누르는 즉시 쓰려고)

    function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function nickText() { return (window.Smash && Smash.me && Smash.me.nick) || '친구'; }   // 이름은 계정 닉네임만 (손님 = 친구)
    function fmt(s) { return (Math.round(s * 10) / 10).toFixed(1); }
    function gameUrl() { return location.origin + location.pathname.replace(/index\.html$/, ''); }
    function getChallenge() { try { return JSON.parse(sessionStorage.getItem(CH_KEY) || 'null'); } catch (e) { return null; } }
    function setChallenge(c) { try { if (c) sessionStorage.setItem(CH_KEY, JSON.stringify(c)); else sessionStorage.removeItem(CH_KEY); } catch (e) {} }

    /* ---------------- 보낼 그림 (1080 x 1350): 사고 장면 + 문자 ---------------- */
    var CHAT = { morning: ['#b4c6d3', '#fff', '#15181a', '#40525f'], evening: ['#e2cbb5', '#fff', '#15181a', '#6b5341'], night: ['#bcdcec', '#fff', '#15181a', '#3c5a6b'], gaiden: ['#1f1b30', '#37314f', '#f1eefb', '#a9a1c8'] };
    function drawCard() {
        var R = window.lastResult; if (!R || !R.chat) return Promise.resolve(null);
        var W = 1080, H = 1350, FOOT = 128, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        var g = cv.getContext('2d'), S = CHAT[R.course], f = function (w, s) { return w + ' ' + s + "px 'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', sans-serif"; };
        // 말풍선: 줄을 나눠 크기를 먼저 셈
        g.font = f(550, 42);
        var L = R.chat.nags.slice(-1).map(function (t) { return [0, t]; }).concat(R.chat.me.map(function (t) { return [1, t]; }), [[0, R.chat.reply]]).map(function (m) {
            var rows = [''];
            m[1].split(' ').forEach(function (w) { var t = rows[rows.length - 1], n = t ? t + ' ' + w : w; if (g.measureText(n).width > 760 && t) rows.push(w); else rows[rows.length - 1] = n; });
            return { me: m[0], rows: rows, w: Math.max.apply(null, rows.map(function (r) { return g.measureText(r).width; })) + 72, h: rows.length * 56 + 40 };
        });
        var chatH = L.reduce(function (a, m) { return a + m.h + 18; }, 0) + 118, top = H - FOOT - chatH;
        // 사고 장면: 문자에 가리지 않은 부분만
        try {
            renderer.render(scene, camera);
            var src = renderer.domElement, box = document.getElementById('endScreen'), P = document.getElementById('resPanel'), wide = box.classList.contains('wide');
            var sw = src.width * (wide ? 1 - P.offsetWidth / box.clientWidth : 1), sh = src.height * (wide ? 1 : 1 - P.offsetHeight / box.clientHeight), k = Math.max(W / sw, top / sh);
            g.drawImage(src, (sw - W / k) / 2, (sh - top / k) / 2, W / k, top / k, 0, 0, W, top);
        } catch (e) { g.fillStyle = '#33363b'; g.fillRect(0, 0, W, top); }
        g.fillStyle = S[0]; g.fillRect(0, top, W, chatH); g.textBaseline = 'middle';
        g.fillStyle = S[3]; g.font = f(750, 42); g.fillText(R.chat.name, 52, top + 58);
        g.textAlign = 'right'; g.font = f(600, 36); g.fillText(COURSE_NAMES[R.course], W - 52, top + 58); g.textAlign = 'left';
        var y = top + 100;
        L.forEach(function (m) {
            var x = m.me ? W - 48 - m.w : 48, r = 40; g.fillStyle = m.me ? '#ffdc42' : S[1];
            g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + m.w, y, x + m.w, y + m.h, r); g.arcTo(x + m.w, y + m.h, x, y + m.h, r); g.arcTo(x, y + m.h, x, y, r); g.arcTo(x, y, x + m.w, y, r); g.fill();
            g.fillStyle = m.me ? '#15181a' : S[2]; g.font = f(550, 42); m.rows.forEach(function (t, i) { g.fillText(t, x + 36, y + 50 + i * 56); }); y += m.h + 18;
        });
        g.fillStyle = '#14181c'; g.fillRect(0, H - FOOT, W, FOOT); g.fillStyle = '#ffd23c'; g.font = "56px 'Black Han Sans', sans-serif"; g.fillText('09시까지 출근하세요', 48, H - FOOT / 2 + 4);
        g.textAlign = 'right'; g.fillStyle = '#eef1f3'; g.font = f(550, 30); g.fillText(location.host, W - 48, H - FOOT / 2 + 4);
        return new Promise(function (res) { cv.toBlob(function (b) { res(b); }, 'image/png'); });
    }
    function prepareCard() {
        var R = window.lastResult; if (!R) return Promise.resolve(null);
        if (cardFile && cardFor === R) return Promise.resolve(cardFile);
        var fontsReady = document.fonts && document.fonts.load ? Promise.all([document.fonts.load("56px 'Black Han Sans'", '09시까지 출근하세요'), document.fonts.load("600 36px 'Pretendard Variable'", '출근')]).catch(function () {}) : Promise.resolve();
        return fontsReady.then(drawCard).then(function (blob) {
            if (!blob) return null;
            var name = '09시까지출근하세요_' + (COURSE_NAMES[R.course] || '') + '_' + fmt(R.secs) + '초.png';
            try { cardFile = new File([blob], name, { type: 'image/png' }); } catch (e) { cardFile = blob; cardFile.name = name; }
            cardFor = R; return cardFile;
        });
    }
    /* 카톡·인스타 안 브라우저: 파일 내려받기·공유창이 막혀 있음 → 그림이나 글을 창에 띄워 길게 눌러 저장·복사 */
    var UA = navigator.userAgent || '', inApp = /KAKAOTALK|Instagram|FBAN|FBAV|Barcelona|NAVER\(|Line\/|DaumApps|Twitter|; wv\)/i.test(UA);
    function holdBox(title, note, node, done) {
        var el = document.createElement('div'); el.className = 'gm hold'; Smash.hold = true;
        el.innerHTML = '<div class="gm-box" role="dialog" aria-label="' + title + '"><div class="gm-bar"><h2>' + title + '</h2><button type="button" class="gm-x">닫기</button></div><div class="gm-body"><p>' + note + '</p></div></div>';
        el.querySelector('.gm-body').append(node); document.body.append(el);
        function close() { el.remove(); Smash.hold = false; if (done) done(); }
        el.onclick = function (e) { if (e.target === el) close(); }; el.querySelector('.gm-x').onclick = close;
    }
    function showPic(file) {
        var url = URL.createObjectURL(file), im = new Image(); im.alt = '오늘의 지각 사유'; im.src = url;
        holdBox('사진 저장', '사진을 길게 누르면 저장할 수 있어요.', im, function () { URL.revokeObjectURL(url); });
    }
    // 크롬·사파리에서 열기 (설정 창). 되는 길이 있을 때만: 카톡 = 카톡이 주는 주소, 안드로이드 = intent
    window.openOutside = !inApp || Smash.inPlaza ? null : /KAKAOTALK/i.test(UA) ? function () { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(gameUrl()); }
        : /Android/.test(UA) ? function () { location.href = 'intent://' + gameUrl().replace(/^https?:\/\//, '') + '#Intent;scheme=https;action=android.intent.action.VIEW;end'; } : null;
    function download(file) {
        if (inApp) { showPic(file); return; }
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
        Use.log('send');
        var R = window.lastResult;
        if (cardFile && cardFor === R) { shareFile(cardFile); return; }   // 미리 만들어 둔 카드 → 바로 공유창
        prepareCard().then(function (f) { if (f) shareFile(f); else showToast('그림을 만들지 못했어요'); });
    };

    /* ---------------- 도전장 보내기 ---------------- */
    // code = 서버에 맡긴 유령 차 번호 (이름은 서버가 알려 줌). 못 맡겼으면 초와 이름만 → 숫자로만 겨룸
    function challengeLink(R, code) {
        var q = '?c=' + R.course + '&t=' + fmt(R.secs) + (code ? '&g=' + code : '&by=' + encodeURIComponent(nickText().slice(0, 12))) + (Friends.code ? '&f=' + Friends.code : '');
        return gameUrl() + q;
    }
    // 유령 차 맡기기: 판마다 한 번. 보내기 창을 열 때 미리 불러서(10c-result.js) 누르면 바로 공유창이 뜨게
    var saving = null;   // { key, p }
    function saveGhost(R) {
        if (!R || !R.trail || !R.run) return Promise.resolve(null);
        if (R.code) return Promise.resolve(R.code);
        if (saving && saving.key === R.trail) return saving.p;
        var p = Promise.resolve(R.run).then(function (id) { return id ? Smash.ghostSave(id, R.seed, R.trail, '') : null; })
            .then(function (x) { if (x && x.status === 'ok') { R.code = x.code; return x.code; } return null; }).catch(function () { return null; })
            .then(function (c) { if (!c) saving = null; return c; });
        saving = { key: R.trail, p: p }; return p;
    }
    window.readyGhost = function () { saveGhost(window.lastResult); };
    // 내 최고 판의 자취는 이 기기에 남겨 둠 (첫 화면 '친구 도전'이 씀)
    function keepBest(R) {
        if (!R.isRecord || !R.trail) return;
        R.run.then(function (id) {
            if (!id) return;
            var all = userData.farGhost || (userData.farGhost = {});
            if (all[R.course] && all[R.course].secs > R.secs) return;
            all[R.course] = { secs: R.secs, run: id, seed: R.seed, trail: R.trail }; saveData();
        });
    }
    window.sendChallenge = function () { send(window.lastResult); };
    // 첫 화면 '친구 도전': 지금 보이는 길에서 가장 멀리 간 기록으로
    window.sendMyBest = function () {
        var s = myBest(selectedTheme);
        if (s < 1) { showToast('한 번 달리면 기록을 보낼 수 있어요'); return; }
        var g = (userData.farGhost || {})[selectedTheme];   // 옛 기록이면 자취가 없음 → 초만
        if (g && Math.abs(g.secs - s) < 0.05) send(Object.assign(g, { course: selectedTheme })); else send({ course: selectedTheme, secs: s });
    };
    function send(R) {
        if (!R) return;
        Use.log('send');
        var ch = getChallenge(), reply = ch && ch.c === R.course, road = COURSE_NAMES[R.course], me = nickText(), s = fmt(R.secs);
        var text = !reply ? (me === '친구' ? '' : me + '님이 ') + road + '에서 ' + s + '초까지 갔어요. 더 멀리 갈 수 있어요?'
            : R.secs > ch.t ? road + ' ' + s + '초. ' + ch.by + '님보다 ' + fmt(R.secs - ch.t) + '초 더 갔어요'
            : road + ' ' + s + '초. ' + ch.by + '님까지 ' + fmt(ch.t - R.secs) + '초 모자랐어요. 다시 갈게요';
        // 1.5초 안에 못 맡기면 초만 담아서 보냄 (오래 기다리면 공유창이 막힘)
        Promise.race([saveGhost(R), new Promise(function (f) { setTimeout(f, 1500, null); })]).then(function (code) { open(text, challengeLink(R, code)); });
    }
    window.gameUrl = gameUrl; window.shareLink = open;   // 친구 초대 (02b-friends.js)
    function open(text, url, done) {
        if (navigator.share) {
            navigator.share({ title: '09시까지 출근하세요', text: text, url: url }).catch(function (e) { if (!e || e.name !== 'AbortError') copy(text + '\n' + url, done); });
        } else copy(text + '\n' + url, done);
    }
    function copy(s, done) {
        function ok() { showToast((done || '도전장을') + ' 복사했어요. 카톡에 붙여 넣으세요'); }
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(s).then(ok, fallback); else fallback();
        function fallback() {
            var ta = document.createElement('textarea'); ta.value = s; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
            var y = false; try { y = document.execCommand('copy'); } catch (e) {} ta.remove();
            if (y) { ok(); return; }
            ta.style.cssText = ''; ta.readOnly = true; holdBox(done ? '초대 링크' : '도전장 보내기', '글을 길게 눌러 복사한 다음 카톡에 붙여 넣으세요.', ta);
        }
    }

    /* ---------------- 도전장 받기 ---------------- */
    var incoming = null, code = '';
    (function readLink() {
        try {
            var p = new URLSearchParams(location.search), c = p.get('c'), t = parseFloat(p.get('t')), by = (p.get('by') || '').trim().slice(0, 12), g = p.get('g') || '';
            if (COURSES.indexOf(c) >= 0 && isFinite(t) && t > 0 && t < 10000) incoming = { c: c, t: Math.round(t * 10) / 10, by: by || '친구' };
            if (/^[0-9A-Za-z]{10}$/.test(g)) code = g;
            if (incoming || p.has('c') || p.has('g')) {   // 주소창에서 도전장 정보 지우기 (새로고침해도 다시 안 뜨게)
                ['c', 't', 'e', 'by', 'g'].forEach(function (k) { p.delete(k); });
                var qs = p.toString(); history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
            }
        } catch (e) {}
    })();
    // 창으로 묻지 않고 바로 그 길을 보여 줌. 새로 온 게 없으면 이 창에서 아까 받은 것
    if (incoming) { setChallenge(incoming); Story.show(false); selectedTheme = userData.lastCourse = incoming.c; }
    challenge = getChallenge();
    if (challenge && (COURSES.indexOf(challenge.c) < 0 || !isFinite(challenge.t))) challenge = null;
    if (incoming) { applyTheme(); RoadCars.fill(); LiveRank.load(selectedTheme); }
    if (challenge) updateLobbyUI();
    // 유령 차 받기: 오는 동안에도 초로 겨룰 수 있음. 기록·이름은 서버 것이 맞음
    if (code) Promise.resolve().then(function () { return Smash.ghostGet(code); }).then(function (x) {
        if (!x || x.status !== 'ok' || COURSES.indexOf(x.course) < 0 || !Trail.read(x.trail)) return;
        challenge = { c: x.course, t: Number(x.secs), by: String(x.name || '친구').slice(0, 12), g: code, car: x.car, seed: Number(x.seed), trail: x.trail };
        setChallenge(challenge);
        if (gameState === 'LOBBY') updateLobbyUI();
    }).catch(function () {});
    window.dropChallenge = function () { challenge = null; setChallenge(null); updateLobbyUI(); };

    /* ---------------- 바로 연 창: 3판째부터 한 판 걸러 [주차타워 구경 가기] (launch.md), 나머지 판은 가입 권하기. 한 번 누르면 더 안 권함. 도전 결과가 있으면 그것만 보임(result.css) ---------------- */
    function plazaOffer() {
        var el = document.getElementById('plazaOffer'), n = 0; if (!el || Smash.inPlaza) return;
        try { n = Number(localStorage.getItem('cm-runs')) || 0; if (n >= 0) localStorage.setItem('cm-runs', ++n); } catch (e) {}
        el.classList.toggle('hidden', n < 3 || n % 2 === 0);
    }
    window.goPlaza = function () {
        try { localStorage.setItem('cm-runs', -1); } catch (e) {}
        var a = new URLSearchParams(location.search).get('acct');
        location.href = '/?start=plaza&cm_go=1' + (a ? '&acct=' + encodeURIComponent(a) : '');
    };

    /* ---------------- 결과 화면이 뜰 때 ---------------- */
    window.onResultShown = function () {
        var R = window.lastResult, ch = getChallenge(), box = document.getElementById('challengeResult'), btn = document.getElementById('challengeBtnText');
        cardFile = null; keepBest(R);
        if (box) {
            if (ch && ch.c === R.course) {
                var diff = Math.abs(R.secs - ch.t);
                box.className = '';
                box.innerHTML = '<span>' + (R.secs === ch.t ? esc(ch.by) + '님과 똑같이 ' + fmt(ch.t) + '초'
                    : esc(ch.by) + '님보다 ' + fmt(diff) + '초 ' + (R.secs > ch.t ? '더 갔어요' : '모자라요')) + '</span><button type="button" onclick="sendChallenge()">답장</button>';
                if (btn) btn.textContent = '답장 보내기';
            } else { box.className = 'hidden'; box.innerHTML = ''; if (btn) btn.textContent = '도전장 보내기'; }
        }
        plazaOffer();
        Result.layout();
        setTimeout(prepareCard, 3200);   // 문자가 다 올라온 뒤 미리 만들어 둠
    };
})();
