/* 10c-result.js — 결과 화면 = '오늘의 지각 사유' 문자 (12/29 사용자 확정, docs/dev/commute/endless.md 그림 2의 2번)
   · 부딪힌 장면을 화면 전체로 먼저 → 0.6초 뒤 문자가 아래에서 올라옴 (한 번 누르면 바로)
   · 그 판에 놓친 잔소리 → 내 변명(방금 난 사고) → 내 기록 → 상대의 대꾸(지난 변명을 기억해 놀림)
   · 코인·도전장·가입 권하기는 원래 파일(smash-link · share · 33)이 같은 id에 써 넣음. 여기는 글과 겉모습만 */
const Result = (function () {
    const $ = id => document.getElementById(id), box = $('endScreen'), talk = $('resTalk');
    const pick = a => a[Math.floor(Math.random() * a.length)];
    let R = null, chat = null, inAt = 0, k = 0, timer = 0, steps = [];

    /* ---- 부딪힌 순간 (11-effects.js startCrash가 부름) → 사고 이유 ---- */
    let hit = null;
    // 차 색 → 말로 부르는 색
    function colorWord(hex) {
        const h = {}; new THREE.Color(hex).getHSL(h); const d = h.h * 360;
        if (h.l < 0.13) return '검은'; if (h.l > 0.88) return '흰'; if (h.s < 0.16) return '회색';
        if (d >= 15 && d < 42 && h.l < 0.36) return '갈색';
        return d < 15 || d >= 345 ? '빨간' : d < 42 ? '주황색' : d < 68 ? '노란' : d < 165 ? '초록' : d < 200 ? '하늘색' : d < 255 ? '파란' : d < 292 ? '보라색' : '분홍';
    }
    function crashed(e, color) {
        const kind = e.kind || 'single', since = t => gameTime - (t == null ? -99 : t);
        const why = e.noJump ? 'bus' : kind === 'bike' ? kind : gameTime >= 6 && kind === 'cut' ? 'cut' : gameTime < 6 ? 'early' : since(player.landAt) < 0.6 ? 'jump' : since(player.laneAt) < 0.55 ? 'lane' : kind === 'triple' ? 'triple' : kind === 'pair' ? 'pair' : 'car';
        hit = { why, other: e.meshGroup, c: why === 'bus' || why === 'bike' ? '' : colorWord(color) };
        $('hud').classList.add('hidden'); hidePetBubble(); inAt = 0; k = 0;
    }

    // 두 번째로 화면을 나가서 끝난 판 (14b-leave.js): 부딪힌 차 없음
    function left() { hit = { why: 'left', other: player.meshGroup, c: '' }; hidePetBubble(); inAt = 0; k = 0; }

    /* ---- 글: {c} = '초록 차' ---- */
    const EXCUSE = {
        morning: {
            left: ['전화 받느라 잠깐 세웠다가 못 갔습니다', '휴대폰을 보다가 못 갔습니다'],
            car: ['{c}가 안 비켜줘서 못 갔습니다', '{c}가 하필 제 앞에 있었습니다', '{c}가 갑자기 느려져서 못 갔습니다'],
            pair: ['{c}가 옆 차랑 나란히 가서 못 갔습니다', '두 대가 길을 막아서 못 갔습니다'],
            triple: ['세 대가 한꺼번에 막아서 못 갔습니다', '빈 차선이 하나 있었는데 못 봤습니다'],
            jump: ['잘 뛰어넘었는데 내려온 자리에 {c}가 있었습니다', '점프는 좋았는데 {c} 위에 내렸습니다'],
            lane: ['옆 차선이 빨라 보였는데 {c}가 있었습니다', '차선을 바꾸자마자 {c}를 만났습니다'],
            early: ['출발하자마자 {c}를 만났습니다', '아직 집 앞입니다'],
            bus: ['버스가 앞을 막고 있었습니다', '버스는 뛰어넘을 수가 없었습니다']
        },
        evening: {
            left: ['전화 받느라 늦어', '휴대폰 보다가 늦었어'],
            car: ['{c}가 안 비켜줘서 늦어', '{c}가 내 앞에서 꾸물거렸어', '가고 있었는데 {c}가 막았어'],
            pair: ['{c}가 옆 차랑 나란히 가서 늦어', '두 대가 길을 막고 안 비켜'],
            triple: ['세 대가 한꺼번에 막았어', '빈 차선이 있었는데 못 봤어'],
            jump: ['뛰어넘었는데 내려온 자리에 {c}가 있었어', '점프는 잘했는데 {c} 위에 내렸어'],
            lane: ['옆 차선이 빨라 보여서 갔는데 {c}가 있었어', '차선 바꾸자마자 {c}를 만났어'],
            early: ['회사 앞에서 {c}를 만났어', '아직 회사 앞이야'],
            cut: ['{c}가 갑자기 끼어들었어', '{c}가 깜빡이 켜고 바로 들어왔어']
        },
        night: {
            left: ['아빠가 전화 받느라 못 갔어', '아빠가 휴대폰 보다가 못 갔어'],
            car: ['{c}가 안 비켜줘서 못 갔어', '아빠 앞에 {c}가 있었어', '{c}가 너무 천천히 갔어'],
            pair: ['{c}가 친구랑 나란히 가서 못 갔어', '두 대가 길을 막았어'],
            triple: ['차 세 대가 한꺼번에 막았어', '빈 길이 있었는데 아빠가 못 봤어'],
            jump: ['멋지게 뛰었는데 내려온 자리에 {c}가 있었어', '아빠가 {c} 위에 내렸어'],
            lane: ['옆길이 빨라 보였는데 {c}가 있었어', '비키자마자 {c}를 만났어'],
            early: ['출발하자마자 {c}를 만났어', '아빠 아직 집 앞이야']
        },
        gaiden: {
            left: ['전화를 받느라 꿈에서 나갔다 왔습니다', '휴대폰을 보다가 못 갔습니다'],
            car: ['{c}가 안 비켜줘서 못 갔습니다', '{c}가 박자를 놓쳤습니다'], pair: ['두 대가 길을 막아서 못 갔습니다'], triple: ['세 대가 한꺼번에 막아서 못 갔습니다'],
            jump: ['박자에 맞춰 뛰었는데 {c} 위에 내렸습니다'], lane: ['차선을 바꾸자마자 {c}를 만났습니다'], early: ['첫 박자부터 {c}를 만났습니다'],
            bus: ['버스가 길을 다 막았습니다', '버스는 점프로 못 넘었습니다'], bike: ['오토바이가 갑자기 차선을 바꿨습니다', '오토바이가 끼어들었습니다']
        }
    };
    const SCORE = {
        morning: (s, r) => R.isRecord && R.prevBest ? `${s}초면 제 최고 기록입니다` : r ? `${s}초 버텼는데 ${r}였습니다` : `그래도 ${s}초 버텼습니다`,
        evening: (s, r) => R.isRecord && R.prevBest ? `${s}초면 내 최고 기록이야` : r ? `${s}초 버텼는데 ${r}래` : `그래도 ${s}초 버텼어`,
        night: (s, r) => R.isRecord && R.prevBest ? `${s}초면 아빠 최고 기록이야` : r ? `${s}초 버텼는데 ${r}래` : `그래도 ${s}초 버텼어`
    };
    SCORE.gaiden = SCORE.morning;
    // 대꾸. w = 아까는 · 어제는 · 지난번엔 / p = 지난번 차 / c = 이번 차 / n = 같은 핑계를 댄 횟수
    const REPLY = {
        morning: {
            left: ['통화할 시간은 있었네', '휴대폰은 회사 와서 봐'],
            diff: ['{w} {p}라며', '{w} {p} 때문이라더니'], same: ['또 {c}야?', '{c}한테 뭐 잘못했나?'], again: ['그 핑계 {n}번째야', '{n}번 들었어. 다른 걸로 해 봐'],
            rec: ['기록 말고 출근을 하라고', '그 열정으로 일을 해 봐'], over: ['9시는 아까 지났어', '회사 지나친 거 아니야?', '점심은 먹고 올 거지?'], near: ['코앞에서 뭐 했어'], early: ['주차장은 나왔어?', '집 앞이잖아'],
            any: ['9시 회의라니까', '변명은 와서 해', '시말서에 그대로 써', '그래서 지금 어디야']
        },
        evening: {
            left: ['내 전화는 안 받더니', '누구 전화인데?'],
            diff: ['{w} {p}라며', '{w} {p} 때문이라고 했잖아'], same: ['또 {c}야? 아는 사이야?', '{c}랑 살아 그냥'], again: ['그 말 {n}번째야', '{n}번 들었어. 새로운 거 없어?'],
            rec: ['기록 세울 시간에 오지', '축하해. 설거지는 남겨 뒀어'], over: ['집 지나친 거 아니야?', '6시 넘었어', '밥 다 식었어'], near: ['다 와서 왜 그래'], early: ['출발은 했네', '아직 회사 앞이잖아'],
            any: ['찌개 다 졸았어', '밥은 냉장고에 있어', '나 먼저 먹는다', '걸어와도 그것보단 빠르겠다']
        },
        night: {
            left: ['아빠 또 휴대폰 봐', '나한텐 휴대폰 그만 보라며'],
            diff: ['{w} {p}라고 했잖아', '아빠 {w} {p}였어'], same: ['또 {c}야? 친구야?', '아빠 {c} 좋아해?'], again: ['아빠 그 말 {n}번 했어', '{n}번째야. 나 다 세고 있어'],
            rec: ['우와. 근데 비행기는?', '아빠 최고! 근데 여기 어디야?'], over: ['비행기 저기 날아간다', '공항 지나쳤어!', '저거 우리 비행기 아니야?'], near: ['공항 보였는데!'], early: ['아직 우리 집 보여', '엄마가 운전하래'],
            any: ['엄마가 운전하면 안 돼?', '나 화장실 가고 싶어', '비행기 갔잖아', '나 안 울었어']
        },
        gaiden: {
            left: ['자리 비움으로 표시됨', '꿈에서는 나갈 수 없습니다'],
            diff: ['{w} {p}였음. 기록 확인됨', '지난 변명과 일치하지 않음: {p}'], same: ['중복된 변명: {c}', '{c}, 또 {c}'], again: ['같은 변명 {n}회 감지'],
            rec: ['최고 기록 저장됨. 출근은 저장 안 됨'], over: ['9시를 찾을 수 없음', '퇴근 단추가 없습니다'], near: ['출근 99%에서 멈춤'], early: ['출근 1%에서 멈춤'],
            any: ['변명.txt를 열 수 없음', '출근하세요 출근하세요', '다시 시도하는 중', '이 꿈은 끝나지 않습니다']
        }
    };
    const day = off => { const d = new Date(); d.setDate(d.getDate() - off); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
    function write() {
        const c = R.course, h = hit || { why: 'car', c: '' }, car = h.c ? h.c + ' 차' : '앞차', E = EXCUSE[c], T = REPLY[c];
        const all = userData.excuse || (userData.excuse = {}), last = all[c], fill = (s, o) => s.replace(/\{(\w)\}/g, (_, x) => o[x]);
        const n = last && last.why === h.why ? (last.n || 1) + 1 : 1;
        const o = { c: car, n, p: last && last.c ? last.c + ' 차' : '', w: !last ? '' : last.day === day(0) ? '아까는' : last.day === day(1) ? '어제는' : '지난번엔' };
        // 지금 판에 맞는 대꾸를 모아 하나 (같은 말이 두 번 이어지지 않게)
        const may = [];
        if (h.c && last && last.c) may.push(last.c === h.c ? 'same' : 'diff', last.c === h.c ? 'same' : 'diff');
        if (h.why === 'left') may.push('left', 'left', 'left');
        if (n >= 3 && !h.c || n >= 4) may.push('again');
        if (R.isRecord && R.prevBest) may.push('rec', 'rec');
        if (R.secs >= 60) may.push('over'); else if (R.secs >= 55) may.push('near', 'near'); else if (R.secs < 6) may.push('early', 'early');
        may.push('any');
        const say = a => { const L = a.filter(s => !last || s !== last.said); return pick(L.length ? L : a); }, raw = say(T[pick(may)]);
        const ex = (E[h.why] || E.car).filter(s => !last || s !== last.ex), exRaw = pick(ex.length ? ex : E[h.why] || E.car);
        all[c] = { why: h.why, c: h.c, n, day: day(0), said: raw, ex: exRaw }; saveData();
        const lr = LiveRank.text(c, R.secs), rank = lr && `이번 주 ${lr}`;
        return { name: CHAR_INFO[c].name, nags: Drive.nags(), me: [fill(exRaw, o), SCORE[c](R.secs.toFixed(1), rank)], reply: fill(raw, o), pet: petAfter(h.why === 'left') };
    }

    /* ---- 화면 ---- */
    const bub = (who, t) => { const p = document.createElement('p'); p.className = who; p.textContent = t; talk.append(p); talk.scrollTop = 1e6; return p; };
    function show(r) {
        R = r; chat = write(); inAt = 0; k = 0;
        box.className = ''; box.dataset.k = r.course; closeSheet();
        $('resWho').textContent = chat.name; talk.textContent = ''; chat.nags.forEach(t => bub('you', t));
        $('smashCoin').textContent = $('smashParts').textContent = payText = '';
        $('joinOffer').classList.add('hidden');
        clearTimeout(timer); timer = setTimeout(rise, 600);
    }
    function rise() {
        clearTimeout(timer); if (inAt || !R) return; inAt = performance.now(); layout(); box.classList.add('in'); talk.scrollTop = 1e6;
        let dots = null;
        steps = [[420, () => bub('me', chat.me[0])], [620, () => bub('me', chat.me[1])], [350, () => { dots = bub('you dots', ''); dots.innerHTML = '<i></i><i></i><i></i>'; }], [800, () => { dots.remove(); bub('you', chat.reply); }]];
        if (chat.pet) steps.push([900, () => { const p = bub('pet', chat.pet.text), f = new Image(); f.src = `img/pets/${chat.pet.id}.jpg`; f.alt = ''; p.prepend(f); talk.scrollTop = 1e6; }]);
        next();
    }
    function next() { const s = steps[0]; if (s) timer = setTimeout(() => { steps.shift(); s[1](); next(); }, s[0]); }
    function rush() { clearTimeout(timer); steps.splice(0).forEach(s => s[1]()); }   // 문자를 누르면 남은 말이 한꺼번에
    box.addEventListener('pointerdown', e => { if (!R) return; if (!inAt) rise(); else if (steps.length && $('resPanel').contains(e.target) && !e.target.closest('button')) rush(); });

    /* ---- 단추 ---- */
    const ready = () => inAt && performance.now() - inAt > 300 && !fading;
    function main() { if (!inAt) rise(); else if (ready()) { clearTimeout(timer); startRace(); } }
    function home() { if (ready()) { clearTimeout(timer); backToLobby(); } }
    $('resSubA').onclick = send; $('resSubB').onclick = list; $('resSubC').onclick = home;

    /* ---- 문자가 가리지 않는 자리 한가운데로 사고 장면을 옮김 ---- */
    let free = { x: 0.5, y: 0.5 };
    function layout() {
        const W = box.clientWidth, H = box.clientHeight; if (!W || !R) return;
        const wide = W > H * 1.05; box.classList.toggle('wide', wide);
        const P = $('resPanel'); free = wide ? { x: (W - P.offsetWidth) / 2 / W, y: 0.55 } : { x: 0.5, y: (H - P.offsetHeight) * 0.6 / H };
        talk.scrollTop = 1e6;
    }
    window.addEventListener('resize', layout);
    const V = new THREE.Vector3();
    function tick(dt) {
        if (gameState !== 'GAMEOVER' || !inAt) return;
        k = Math.min(1, k + dt / 0.34);
        const e = 1 - Math.pow(1 - k, 3), W = container.clientWidth, H = container.clientHeight;
        camera.clearViewOffset(); camera.aspect = W / H; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
        V.copy(player.meshGroup.position); if (hit) V.lerp(hit.other.position, 0.42); V.y += 0.8;   // 두 차 사이
        V.project(camera);
        const s = 1 - 0.3 * e, x = (V.x + 1) / 2 * W * s, y = (0.5 - V.y / 2) * H * s;   // s배로 물러나 두 차가 다 들어오게
        camera.setViewOffset(W * s, H * s, (x - free.x * W) * e - W * (1 - s) / 2 * (1 - e), (y - free.y * H) * e - H * (1 - s) / 2 * (1 - e), W, H);
    }

    /* ---- 아래에서 올라오는 창: 보내기 · 순위 창은 첫 화면과 같은 것 (02-online-ranking.js) ---- */
    // 오늘 받은 것 (smash-link.js가 정산이 끝나면 부름) → 순위 창 맨 아래
    let payText = '';
    function pay(x) {
        const w = x.parts;
        payText = [x.day_coins != null ? `오늘 받은 코인 ${x.day_coins}` : '', w && w.max ? `강화 부품 ${w.day}/${w.max}` : '', w && w.pct ? `강화 덤 ${w.pct}%` : ''].filter(Boolean).join(', ');
    }
    function closeSheet() { $('resSheet').classList.add('hidden'); }
    const sheetOpen = () => !$('resSheet').classList.contains('hidden');
    function list() { if (ready()) openRanking(R.course); }
    function send() { if (ready()) { $('resSheet').classList.remove('hidden'); readyGhost(); } }
    window.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetOpen()) closeSheet(); });

    return { crashed, left, show, tick, main, list, send, closeSheet, sheetOpen, pay, layout, get payText() { return payText; }, get chat() { return chat; } };
})();
