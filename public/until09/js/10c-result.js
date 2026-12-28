/* 10c-result.js — 결과 화면 (12/28 사용자 확정 '결과 합본 + 길마다 다른 종이', docs/dev/commute/rework.md 3-8장)
   · 부딪히거나 도착하면 큰 글자가 먼저 쾅(slam) → 0.95초 뒤 종이가 아래에서 올라옴(paper). 한 번 누르면 바로 올라옴
   · 종이 = 출근길 출근카드 / 퇴근길 냉장고 메모 / 여행길 탑승권 / 네온은 아직 안 정해서 검은 출근카드(임시)
   · 코인·순위·도전장·이름 올리기는 원래 파일(smash-link · 02 · share · 33)이 같은 id에 써 넣음. 여기는 겉모습과 단추만 */
const Result = (function () {
    const $ = id => document.getElementById(id), box = $('endScreen');
    const pick = a => a[userData.stats.runs % a.length];
    let slamAt = 0, inAt = 0, timer = 0, R = null, to = null, k = 0, paperTop = 0, wide = false, colW = 0;

    /* ---- 큰 글자 ---- */
    const WORD = { morning: ['지각', '정상 출근'], evening: ['또 늦음', '칼퇴'], night: ['놓침', '탑승'] };
    function word(win, secs, endless) {
        if (selectedTheme === 'gaiden') return [`${secs.toFixed(1)}초`, 'no edge'];
        if (endless && secs >= 60) return [`+${(secs - 60).toFixed(1)}초`, 'ok edge'];
        return [WORD[selectedTheme][win ? 1 : 0], win ? 'ok edge' : selectedTheme === 'morning' ? 'no' : 'no edge'];
    }
    const secsNow = win => win ? 60 : runEndless ? Math.floor(gameTime * 10) / 10 : Math.floor(Math.min(gameTime, 59.9) * 10) / 10;
    function slam(win) {
        clearTimeout(timer); inAt = 0; k = 0; slamAt = performance.now();
        const [t, cls] = word(win, secsNow(win), runEndless);
        $('hud').classList.add('hidden'); hidePetBubble();
        box.className = ''; $('resWord').className = 'rs-word ' + cls; $('resWord').firstElementChild.textContent = t;
        $('resPaper').innerHTML = ''; closeSheet(); fitWord();
        thump(0.22, 120, 42, 0.8);
        if (navigator.vibrate) try { navigator.vibrate(win ? 60 : 90); } catch (e) {}
    }

    /* ---- 종이 ---- */
    const pad = n => String(n).padStart(2, '0');
    const clock = (c, s) => { const h = COURSE_INFO[c].startH, over = s - 60, a = over < 0 ? s : over % 60; return `${pad(h + (over < 0 ? 0 : 1))}:${pad(over < 0 ? 59 : Math.floor(over / 60))}:${pad(Math.floor(a + 1e-6))}.${Math.floor(a * 10 + 1e-6) % 10}`; };
    const cell = (l, h) => `<div><small>${l}</small>${h}</div>`, row = (l, h) => `<div><span>${l}</span><span>${h}</span></div>`;
    const name = () => esc((window.Smash && Smash.acct && Smash.me && Smash.me.nick) || userData.nickname || '정대리');
    const best = () => R.best.toFixed(1) + '초', noBest = () => R.win || (!R.endless && R.best >= 60);   // 이미 도착해 본 길이면 '최고 60초'는 안 적음
    const bestOf = f => noBest() ? '' : R.isRecord ? f('기록', '<b class="new">최고 기록</b>') : f('내 최고', best());
    const COIN = '<span id="smashCoin">-</span>', PARTS = '<span id="smashParts"></span>', RANK = '<button type="button" class="rs-rank" onclick="Result.list()">-</button>';
    function pen() {
        if (R.course === 'gaiden') return '출근하세요 출근하세요';
        if (R.win) return pick(['1초만 늦었어 봐', '회사에서 잤어?', '이렇게만 해 봐']);
        if (R.secs >= 60) return pick(['9시는 아까 지났어', '회사 지나쳤잖아', '점심은 먹고 올 거지?']);
        if (R.secs >= 57) return '코앞에서 뭐 했어';
        if (R.isRecord && R.prevBest) return '빨라졌네. 그래도 지각';
        return R.last == null ? '9시 회의라니까' : R.secs < R.last ? '아까보다 더 늦네?' : '아까보단 낫네';
    }
    function card() {
        const L = R.log, n = L[L.length - 1].i, from = Math.max(1, n - 3), neon = R.course === 'gaiden';
        const rows = [0, 1, 2, 3, 4].map(j => { const x = L.find(o => o.i === from + j), c = x && !x.w && (neon || x.s < 60) ? 'p r' : 'p'; return `<tr><td>${from + j}</td><td class="${c}">${x ? clock(R.course, x.s) : ''}</td><td class="${c}">${x ? x.w ? '도착' : x.k : ''}</td></tr>`; }).join('');
        return `<div class="tc${neon ? ' neon' : ''}"><h2>출근카드</h2><div class="who"><span>성명</span><b>${name()}</b><span>날짜</span><b>${neon ? '꿈' : R.free ? '월요일' : '금요일'}</b></div>
            <table><tr><th>번째</th><th>찍은 시각</th><th>${neon ? '달린 거리' : '회사까지'}</th></tr>${rows}</table>
            <div class="st"><span class="pen">${pen()}</span><span>${noBest() ? '' : R.isRecord ? '<b class="new">최고 기록</b>' : '최고 ' + best()}</span></div><div class="st"><span>일당 ${COIN}${PARTS}</span><span>전체 ${RANK}</span></div></div>`;
    }
    const PLANE = '<svg width="58" height="40" viewBox="0 0 58 40" aria-hidden="true"><path d="M2 20l6-2 5 0-6-8 5 0 12 8h16c8 0 14 1 14 3s-6 3-14 3H28L18 38h-6l7-14h-7l-5 3H3z" fill="#0d6fc4"/></svg>';
    const KID = '<svg width="140" height="158" viewBox="0 0 140 158" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="5" aria-hidden="true"><circle cx="112" cy="30" r="11" stroke="#f2a01d"/><path d="M112 10v-3M130 18l4-3M94 18l-4-4M132 34l3 1" stroke="#f2a01d"/><path d="M18 74c18-18 66-24 92-10 8 5 3 13-8 14-32 5-62 6-84-4zM20 72L10 50l12 1 13 13M58 78l-12 24 13-1 24-24" stroke="#2f7fd0"/><path d="M50 67h1M66 65h1M82 65h1" stroke="#e23b2e" stroke-width="7"/><path d="M14 146c10-10 20-10 30 0M46 146c10-10 20-10 30 0M80 146c10-10 20-10 30 0" stroke="#39a35c"/><circle cx="34" cy="118" r="6" stroke="#e23b2e"/><circle cx="58" cy="115" r="7" stroke="#e23b2e"/><circle cx="82" cy="121" r="4.5" stroke="#e23b2e"/></svg>';
    const NOTE = {
        late: [['먼저 먹었어', '찌개 데워 먹어', '짐은 내가', '다 쌌다'], ['지금 몇 시야', '밥은 냉장고에', '아이는 잔다', '조용히 들어와'], ['또 부장님이야?', '찌개 다 졸았어', '물 넣고 끓여', '설거지도 해']],
        ok: [['웬일이래', '찌개 해놨어', '먹고 같이', '짐 싸자'], ['해가 떠 있네?', '손 씻고 와', '밥 먹자', '두부 넣었어']],
        over: [['드라이브 갔어?', '집 지나치더라', '찌개 식었어', '빨리 돌려']]
    };
    function fridge() {
        const s = R.win ? 'ok' : R.secs >= 60 ? 'over' : 'late', T = pick(NOTE[s]), end = R.free ? (R.win ? '내일도 일찍 와' : '내일은 일찍 와') : R.win ? '내일 12시!' : '내일 12시야!!';
        return `<div class="fridge"><div class="kid">${KID}</div><i class="mag" style="left:264px;top:22px;background:#2f9e5b"></i>
            <div class="note">${T.concat(end).join('<br>')}</div><i class="mag" style="left:94px;top:14px;background:#d8382b"></i><div class="ad">09치킨<small>9시까지 배달</small></div>
            <div class="slip"><b>${clock(R.course, R.secs)}</b>${row('집까지', R.win ? '도착' : R.km)}${row('늦은 횟수', R.lates + '번')}${row('일당', COIN)}${row('강화 부품', PARTS)}${bestOf(row)}${row('전체', RANK)}</div>
            <i class="mag" style="left:252px;top:200px;background:#2a5fc0"></i></div>`;
    }
    const BARS = (() => { let x = 0, s = ''; for (let i = 0; x < 300; i++) { const w = [3, 2, 2, 3, 6, 4, 5, 2, 2][i % 9]; s += `<rect x="${x}" width="${w}" height="46"/>`; x += w + [2, 5, 4, 3, 2, 3, 5][i % 7]; } return s; })();
    function pass() {
        const say = R.win ? pick(['창가 내 자리!', '아빠 최고']) : R.secs >= 60 ? '공항 지나쳤어!' : pick(['아빠 때문이야', '비행기 갔잖아', '나 안 울었어']);
        return `<div class="pass"><div class="p1"><div class="hd"><span>09항공</span><span>탑승권</span></div><div class="fr"><span>김포</span>${PLANE}<span>제주</span></div>
            <div class="g">${cell('이름', name() + ' 외 2명')}${cell('날짜', '토요일')}${cell('출발', '12:00')}${cell('좌석', '14A 14B 14C')}${cell('탑승구', '9')}</div><div class="crayon${R.win ? ' b' : ''}">${say}</div></div>
            <div class="p2"><div class="g2">${cell(R.win ? '도착' : '멈춤', clock(R.course, R.secs))}${R.win ? '' : cell('공항까지', R.km)}${cell('놓침', R.lates + '번')}${bestOf(cell)}</div>
            <div class="g2">${cell('일당', COIN)}${cell('강화 부품', PARTS)}${cell('전체', RANK)}</div><svg class="bars" width="314" height="34" viewBox="0 0 300 46" preserveAspectRatio="none" fill="#12283f" aria-hidden="true">${BARS}</svg></div></div>`;
    }
    const PAPER = { morning: card, gaiden: card, evening: fridge, night: pass };

    /* ---- 단추 ---- */
    const AGAIN = { morning: '다시 출근', evening: '다시 퇴근', night: '다시 공항으로', gaiden: '다시 출근' };
    const NEXT = { evening: '퇴근하기', night: '토요일로', morning: '월요일로' };
    const SEND = { morning: '카드', gaiden: '카드', evening: '메모', night: '탑승권' };
    // 도착했을 때 갈 다음 날: 처음 도착이면 아직 안 달린 날, 아니면 이어지는 날
    function nextOf() {
        if (!R.win || R.endless) return null;
        if (!R.free && !R.wasDone) return nextDay();
        return DAYS[(DAYS.indexOf(R.course) + 1) % 3];
    }
    const ready = () => inAt && performance.now() - inAt > 300 && !fading;
    const flight = () => to && R.course === 'night';   // 여행길 도착 → 비행기 모드 엔딩 (10d-ending.js)
    function main() {
        if (!inAt) { rise(); return; }
        if (!ready()) return;
        if (!to) { startRace(); return; }
        stopAllMusic(FADE_OUT);
        const home = () => { before = null; selectedTheme = to; defaultEndless(true); goLobby(); };
        fadeTransition(() => { if (flight()) Ending.play(home); else home(); });
    }
    function over() { if (!ready()) return; endlessMode = true; startRace(); }
    function phone() { if (ready()) backToLobby(); }

    // 판이 끝난 숫자를 받아 종이를 만들어 둠 (올라오는 것은 0.95초 뒤)
    function show(r) {
        const T = userData.tries || (userData.tries = {}), t = T[r.course] || (T[r.course] = { n: 0, late: 0, log: [] });
        const prev = t.log[t.log.length - 1];
        r.km = Drive.km(r.secs); r.last = prev ? prev.s : null; r.free = before ? before.all : allDone(); r.wasDone = before ? before.done.split(',').includes(r.course) : true;
        t.n++; if (!r.win && r.secs < 60) t.late++;
        t.log.push({ i: t.n, s: r.secs, k: r.km, w: r.win ? 1 : 0 }); t.log = t.log.slice(-4);
        r.lates = t.late; r.log = t.log; saveData();
        R = r; to = nextOf();
        if (!slamAt || performance.now() - slamAt > 5000) slam(r.win);
        box.className = ''; box.dataset.k = r.course;
        $('resPaper').innerHTML = PAPER[r.course]();
        $('resMain').textContent = flight() ? '비행기 타기' : to ? NEXT[to] : R.endless && R.course !== 'gaiden' ? '다시 연장근무' : AGAIN[r.course];
        $('resSubA').textContent = to ? '연장근무' : `${SEND[r.course]} 보내기`; $('resSubA').onclick = to ? over : send;
        $('resSubB').textContent = to ? `${SEND[r.course]} 보내기` : '폰으로'; $('resSubB').onclick = to ? send : phone;
        $('fameAsk').classList.add('hidden'); $('joinOffer').classList.add('hidden'); $('payDay').textContent = '';
        layout(); clearTimeout(timer);
        timer = setTimeout(rise, Math.max(0, 950 - (performance.now() - slamAt)));
        if (flight()) setTimeout(Ending.prep, 2200);   // 종이가 다 올라온 뒤 창밖 풍경을 미리 만들어 둠
    }
    function rise() { clearTimeout(timer); if (inAt || !R) return; inAt = performance.now(); layout(); box.classList.add('in'); }
    box.addEventListener('pointerdown', () => { if (!inAt && R && $('resPaper').firstChild && performance.now() - slamAt > 400) rise(); });

    /* ---- 크기 맞추기: 종이는 390칸 폭으로 그려 두고 통째로 키우고 줄임 ---- */
    const NEED = { morning: 446, gaiden: 446, evening: 446, night: 458 };
    function fitWord() {
        const w = $('resWord'), s = w.firstElementChild, W = box.clientWidth || container.clientWidth, H = box.clientHeight || container.clientHeight;
        const zw = wide ? W - colW : W, zh = wide ? H * 0.6 : paperTop || H * 0.3;
        w.style.width = zw + 'px'; s.style.fontSize = '100px';
        const f = Math.min(zw * 0.9 / s.offsetWidth * 100, zh * (/ok/.test(w.className) ? 0.56 : 0.68), 240);
        s.style.fontSize = f + 'px'; w.style.top = (wide ? H * 0.06 : Math.max(8, (zh - f) * 0.3)) + 'px';
    }
    function layout() {
        const W = box.clientWidth, H = box.clientHeight; if (!W || !R) return;
        wide = W > H * 1.05; box.classList.toggle('wide', wide);
        const foot = $('resFoot').offsetHeight, need = NEED[R.course];
        let s;
        if (wide) { s = Math.min(1.35, (H - 10) / (need + 14)); colW = 390 * s; paperTop = Math.max(8, (H - need * s) * 0.5); }
        else {
            const full = Math.min(W / 390, 1.5), room = H - foot, want = H * 0.318;
            s = Math.min(full, Math.max((room - want * 0.86) / need, W > 460 ? 0.5 : full * 0.84));   // 폰은 글씨가 작아지지 않게, PC 창은 종이가 다 보이게
            paperTop = Math.min(want, Math.max(H * 0.16, room - need * s));
            colW = 390 * s;
        }
        const P = $('resPaper'); P.style.top = paperTop + 'px'; P.style.width = '390px'; P.style.height = (H - paperTop) / s + 'px';
        P.style.left = (wide ? W - colW : (W - colW) / 2) + 'px'; P.style.setProperty('--s', s);
        $('resFoot').style.right = wide ? colW + 'px' : '0';
        fitWord();
    }
    window.addEventListener('resize', () => { if (!box.classList.contains('hidden')) { layout(); } });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!box.classList.contains('hidden')) fitWord(); });

    /* ---- 종이가 올라오면 장면도 같이 밀어 차가 종이 위로 보이게 ---- */
    const V = new THREE.Vector3();
    function tick(dt) {
        if (gameState !== 'GAMEOVER' && gameState !== 'WIN' || !inAt) return;
        k = Math.min(1, k + dt / 0.34);
        const e = 1 - Math.pow(1 - k, 3), W = container.clientWidth, H = container.clientHeight;
        camera.clearViewOffset(); camera.aspect = W / H; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
        V.copy(player.meshGroup.position); V.y += 0.8; V.project(camera);
        // 차가 종이 위쪽 가장자리에 오게. 도착했을 땐 목적지까지 보이게 조금 물러난 것처럼(z배 넓게)
        const win = gameState === 'WIN', z = 1 + (win ? 0.45 : 0.12) * e, x = (V.x + 1) / 2 * W, y = (0.5 - V.y / 2) * H;
        const tx = wide ? (W - colW) / 2 : W / 2, ty = wide ? H * (win ? 0.62 : 0.55) : paperTop * (win ? 0.9 : 0.8);
        camera.setViewOffset(W, H, (x - tx * z) * e, Math.max(0, y - ty * z) * e, W * z, H * z);
    }

    /* ---- 아래에서 올라오는 창: 명단 · 보내기 ---- */
    function openSheet(title, which) { $('resSheetT').textContent = title; $('onlinePanel').classList.toggle('hidden', which !== 'list'); $('resSend').classList.toggle('hidden', which !== 'send'); $('payDay').classList.toggle('hidden', which !== 'list' || !$('payDay').textContent); $('resSheet').classList.remove('hidden'); }
    // 오늘 받은 것 (smash-link.js가 정산이 끝나면 부름) → 명단 창 맨 아래
    function pay(x) {
        const w = x.parts, a = [x.day_coins != null ? `오늘 받은 코인 ${x.day_coins}` : '', w && w.max ? `강화 부품 ${w.day}/${w.max}` : '', w && w.pct ? `강화 덤 ${w.pct}%` : ''].filter(Boolean);
        $('payDay').textContent = a.join(', ');
    }
    function closeSheet() { $('resSheet').classList.add('hidden'); }
    const sheetOpen = () => !$('resSheet').classList.contains('hidden');
    function list() { if (ready()) openSheet('회사 명단', 'list'); }
    function send() { if (ready()) openSheet(`${SEND[R.course]} 보내기`, 'send'); }
    window.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetOpen()) closeSheet(); });

    // 02-online-ranking.js가 순위를 알면 부름 · ask = 명단에 이름을 남길 수 있음
    function rank(n, ask) {
        const b = box.querySelector('.rs-rank'); if (b) b.textContent = n ? `${n}번째` : '명단 보기';
        $('fameAsk').classList.toggle('hidden', !ask); layout();
    }

    // 손글씨·찍힌 숫자 글꼴: 위에 적힌 글에 쓰는 글자만 받아 둠
    const uniq = s => encodeURIComponent([...new Set(s)].sort().join(''));
    const say = [card, pen, pass, fridge].map(String).join('') + JSON.stringify(NOTE);
    [['Nanum+Pen+Script', say], ['Gaegu:wght@700', String(pass) + '아빠 다 왔어?'], ['DotGothic16', '0123456789:.+km도착']].forEach(([f, t]) => {
        const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `https://fonts.googleapis.com/css2?family=${f}&text=${uniq(f[0] === 'D' ? t : t.replace(/[^가-힣0-9 .,!?]/g, ''))}&display=swap`;
        l.onload = () => { const n = f.split(':')[0].replace(/\+/g, ' '); document.fonts.load(`${/:/.test(f) ? 700 : 400} 30px '${n}'`, f[0] === 'D' ? t : '아빠').catch(() => {}); };
        document.head.appendChild(l);
    });

    return { KID, slam, show, tick, main, list, send, closeSheet, sheetOpen, rank, pay, layout, word: () => $('resWord').textContent.trim(), clock };
})();
