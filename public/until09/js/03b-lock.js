/* 03b-lock.js — 📱 잠금화면 로비 (12/28 사용자 확정, docs/dev/commute/rework.md 3-6장)
   ※ 03-lobby-ui.js 바로 뒤. updateLobbyUI()가 부를 때마다 lockDraw()가 시각·알림·아이콘을 다시 그림
   · 이야기 = 금 아침(출근길) → 금 저녁(퇴근길) → 토 낮(여행길). 세 길을 한 번씩 달리면(지각해도) '자유 출근'(월요일)
   · 처음 온 사람은 순서대로 하나씩 열리고, 첫 판을 마치기 전엔 앱 아이콘이 없음. 하던 사람은 모두 그대로 열림
   · 앱 = 달력(길 고르기) · 헌차 · 반려동물 · 근태(랭킹 창) · 설정. 앱 화면은 아래에서 올라오는 lobbySheet */
const DAYS = ['morning', 'evening', 'night'];
const dayDone = k => (userData.best[k] || 0) >= 60;
const dayRan = k => (userData.best[k] || 0) > 0;
const allDone = () => DAYS.every(dayRan);
const anyRun = () => userData.stats.runs > 0 || COURSE_KEYS.some(k => (userData.best[k] || 0) > 0);

/* ---- 순서대로 열기: 하던 사람(oldie)은 잠그지 않음. 계정 저장 칸마다 처음 한 번만 정해 둠 ---- */
function isOldie() {
    if (typeof userData.oldie === 'boolean') return userData.oldie;
    let fresh = null; try { fresh = localStorage.getItem('until09-fresh'); } catch (e) {}
    const past = anyRun(), wide = ['evening', 'night', 'gaiden'].some(k => (userData.best[k] || 0) > 0);
    userData.oldie = past && (wide || fresh !== '1');   // 이 기기에서 처음 온 사람이 가입한 것이면(출근길 기록만 있음) 그대로 순서대로
    try { if (!past && fresh === null) localStorage.setItem('until09-fresh', '1'); localStorage.setItem(dataKey(), JSON.stringify(userData)); } catch (e) {}
    return userData.oldie;
}
let invited = null;   // 도전장으로 받은 길은 잠겨 있어도 달릴 수 있음 (share.js)
[['evening', 'morning', '출근길'], ['night', 'evening', '퇴근길']].forEach(([k, prev, name]) => {
    COURSE_INFO[k].unlock = () => isOldie() || invited === k || dayRan(prev) || dayRan(k);
    COURSE_INFO[k].lockText = () => `${name}을 한 번 달리면 열려요`;
});
const nextDay = () => DAYS.find(k => !dayRan(k)) || 'morning';

/* 결과 화면 → 로비: 처음 도착한 길이면 다음 날로. 지각이면 그날에 그대로 있고, 다음 일정 알림을 누르면 넘어감 */
let before = null;
function lockMarkRun() { Ending.justBack = false; before = { done: DAYS.filter(dayDone).join(), all: allDone() }; }
function lockAfterRun() {
    if (!before || storySel) return;
    if (DAYS.filter(dayDone).join() !== before.done && dayDone(selectedTheme) && !before.all) { selectedTheme = nextDay(); defaultEndless(true); }
    before = null;
}

/* ---- 잠금화면 글 ---- [앱, 언제, 보낸 사람, 첫 줄, 둘째 줄] */
const FLIGHT = { morning: ['09항공', '어제', '', '내일 12:00 제주, 3명 예약됨'], evening: ['09항공', '오후 3:00', '', '내일 12:00 제주, 체크인 완료'], night: ['09항공', '방금', '', '12:00 제주, 곧 탑승 마감'] };
const TALK = {
    morning: { day: '금요일, 비', free: '월요일, 비', t: '8:59', go: '출근', who: '김부장',
        first: ['어디야', '9시 회의인 거 알지? 다들 앉아 있어'],
        again: [['다 왔다며', '아까부터 다 왔다며'], ['차가 막혀?', '나도 그 길로 왔는데'], ['회의 5분 미뤘다', '더는 못 미뤄'], ['커피 식는다', '정대리 것도 시켰는데']],
        later: [['잘 쉬었지?', '9시 회의'], ['어디야', '오늘은 핑계 없기다'], ['자리에 가방은 있던데', '정대리 거 맞아?']],
        second: ['시계', '19분 전', '', '놓친 알람 6개'] },
    evening: { day: '금요일, 맑음', free: '월요일, 맑음', t: '17:59', go: '퇴근', who: '와이프',
        first: ['출발했어?', '오늘은 진짜 일찍 온다며. 짐 싸야지'],
        again: [['또 회의야?', '찌개 다 졸았어'], ['지금 어디쯤', '아이가 안 자고 기다려'], ['짐은 내가 쌀게', '몸만 와']],
        later: [['오늘은 몇 시', '밥 해 놓는다'], ['올 때 두부 하나만', '찌개용으로'], ['칼퇴 한다며', '믿어도 돼?']],
        second: ['메시지', '2분 전', '김부장', '정대리 잠깐 나 좀'] },
    night: { day: '토요일, 맑음', free: '토요일, 맑음', t: '11:59', go: '출발', who: '우리 아이',
        first: ['아빠 비행기 가버려', '나 화장실도 가야 돼'],
        again: [['아빠 왜 안 와', '엄마가 이름 부르는 거 들었대'], ['문 닫는대', '빨리빨리빨리'], ['나 비행기 처음인데', '아빠아']],
        later: [['아빠 또 가자', '이번엔 내가 창가'], ['수영복 챙겼어?', '내 거 말고 아빠 거'], ['아직 멀었어?', '나 다 준비했는데']],
        second: ['메시지', '5분 전', '김부장', '토요일에 미안한데'] },
    gaiden: { day: '금요일 밤', free: '일요일 밤', t: '8:59', go: '출근', who: '김부장.exe',
        first: ['출근하세요', '출근하세요 출근하세요'], again: [['출근하세요', '아직 안 일어났어요']], later: [['출근하세요', '출근하세요 출근하세요']],
        second: ['시계', '지금', '', '알람이 꺼지지 않습니다'] }
};
function lockNotis() {
    const k = selectedTheme, T = TALK[k], R = window.lastResult, free = allDone();
    const missed = R && R.course === k && R.secs < 60, pool = missed ? T.again : T.later;
    const top = Ending.justBack && free && k === 'morning' ? T.later[0] : !free && !missed ? T.first : pool[userData.stats.runs % pool.length];
    const best = userData.endlessBest[k] || 0, out = [['메시지', '지금', T.who, top[0], top[1]]];
    out.push(missed ? ['근태', '방금', '', `${T.go === '출발' ? '비행기' : T.go}까지 ${Math.max(0.1, 60 - R.secs).toFixed(1)}초 모자람`] : T.second);
    const nx = DAYS[DAYS.indexOf(k) + 1];
    if (missed && nx && !dayRan(nx)) out.push(['달력', TALK[nx].t, '', `다음 일정, ${COURSE_NAMES[nx]}`, '', nx]);
    else if (free && k === 'morning' && best < 60) out.push(['전화', '토요일', '김부장', '부재중 31통']);
    else if (best >= 60) out.push(['근태', '최고 기록', '', `${COURSE_NAMES[k]} 연장근무 ${best.toFixed(1)}초`]);
    else if (FLIGHT[k] && !free) out.push(FLIGHT[k]);
    return out;
}
const esc1 = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const APPS = { course: '달력', car: '헌차', pet: '반려동물', set: '설정' };

let lockHtml = '';
function lockDraw() {
    const L = document.getElementById('lobbyScreen'), T = TALK[selectedTheme], $ = id => document.getElementById(id);
    L.dataset.k = storySel ? 'story' : selectedTheme;
    $('lobbyTitle').textContent = storySel ? '눈 오는 저녁' : allDone() ? T.free : T.day;
    $('lockClock').textContent = storySel ? '18:00' : T.t;
    const notis = (storySel ? [['마지막 퇴근길', `엔딩 ${window.Smash ? Smash.ends.length : 0}/4`, '', storyLine()]] : lockNotis())
        .map(([app, when, who, a, b, to]) => `<div class="lk-noti"${to ? ` role="button" tabindex="0" onclick="selectTheme('${to}')"` : ''}><div class="h"><span>${app}</span><span>${when}</span></div><p>${who ? `<b>${esc1(who)}</b>` : ''}${esc1(a)}</p>${b ? `<p class="sub">${esc1(b)}</p>` : ''}</div>`).join('');
    if (notis !== lockHtml) $('lockNotis').innerHTML = lockHtml = notis;   // 같은 글이면 다시 안 그림(내려오는 움직임이 되풀이되지 않게)
    $('lobbyGoSub').textContent = storySel ? '밀어서 퇴근' : endlessMode && !COURSE_INFO[selectedTheme].endlessOnly ? '밀어서 연장근무' : '밀어서 ' + T.go;
    $('lockDock').classList.toggle('hidden', !isOldie() && !anyRun());
    $('appDay').textContent = storySel ? '눈' : (allDone() ? T.free : T.day)[0];
    const pet = $('appPet'); pet.className = userData.pet ? '' : 'none'; pet.style.backgroundImage = userData.pet ? `url(img/pets/${userData.pet}.jpg)` : '';
    $('appPetName').textContent = userData.pet ? petDisplayName(userData.pet) : '반려동물';
    $('appSet').classList.toggle('dot', typeof hasNewPatch === 'function' && hasNewPatch());
    $('appTitle').textContent = APPS[lobbyTab];
    $('appCoin').classList.toggle('hidden', lobbyTab !== 'car' && lobbyTab !== 'pet');
}

/* ---- 앱 열고 닫기 ---- */
let appOpen = false;
function setLobbyTab(k) {
    if (gameState !== 'LOBBY' || intro) return;
    lobbyTab = k; appOpen = true;
    if (k === 'pet' && !userData.renameHintSeen && userData.pets.length) {   // 처음 한 번만: 이름을 지을 수 있다는 안내
        renameHintPet = userData.pets.includes('corgi') ? 'corgi' : userData.pets[0]; userData.renameHintSeen = true;
        try { localStorage.setItem(dataKey(), JSON.stringify(userData)); } catch (e) {}
    }
    updateLobbyUI();
    document.getElementById('lobbyPanel').scrollTop = 0;
    document.getElementById('lobbyScreen').classList.add('app');
    if (k === 'pet' && PetKit.current) lobbyCut(1, true); else lobbyCut(0);
}
function closeApp() {
    if (!appOpen) return;
    appOpen = false; lobbyTab = 'course'; renameHintPet = null;
    document.getElementById('lobbyScreen').classList.remove('app');
    updateLobbyUI();
}

/* ---- 앱 화면 속 줄 ---- */
const lkRow = (o) => `<${o.fn ? 'button type="button"' : 'div'} class="lk-row${o.sel ? ' sel' : ''}${o.off ? ' off' : ''}"${o.fn ? ` onclick="${o.fn}"` : ''}>${o.lead || ''}<span class="tx"><b>${o.b}</b><small>${o.s}</small></span>${o.end ? `<span class="en">${o.end}</span>` : ''}</${o.fn ? 'button' : 'div'}>`;
const coin = n => `<i class="coin-dot"></i> ${n}`;
const PANEL = {
    course() {
        const rows = [['금', 'morning'], ['금', 'evening'], ['꿈', 'gaiden'], ['토', 'night']].map(([d, k]) => {
            const ci = COURSE_INFO[k], best = userData.best[k] || 0, eb = userData.endlessBest[k] || 0, lock = courseLocked(k);
            const rec = lock ? ci.lockText(true) : eb >= 60 ? `연장근무 최고 ${eb.toFixed(1)}초` : best >= 60 ? '도착' : best > 0 ? `최고 ${best.toFixed(1)}초` : '아직 안 가 봄';
            return lkRow({ lead: `<i class="dy">${d}</i>`, b: COURSE_NAMES[k], s: rec, off: lock, sel: !storySel && k === selectedTheme, fn: `selectTheme('${k}')`, end: k === 'gaiden' ? '' : TALK[k].t });
        }).join('');
        const st = lkRow({ lead: '<i class="dy">눈</i>', b: '마지막 퇴근길', s: `이야기, 약 11분. 엔딩 ${window.Smash ? Smash.ends.length : 0}/4`, sel: storySel, fn: 'selectStory()' });
        const open = endlessUnlocked(selectedTheme), only = COURSE_INFO[selectedTheme].endlessOnly;
        const mode = storySel || only || !open ? '' : `<div class="lk-seg" role="radiogroup" aria-label="얼마나 달릴까"><button type="button" role="radio" aria-checked="${!endlessMode}" onclick="setEndless(false)">정시까지</button><button type="button" role="radio" aria-checked="${endlessMode}" onclick="setEndless(true)">연장근무</button></div>`;
        return rows + st + mode;
    },
    car() {
        const list = CAR_DB.map((c, i) => ({ c, i })).filter(({ c }) => !c.seasonal || userData.ownedCars.includes(c.id) || (c.seasonal === 'xmas' && window.XMAS_ON));
        const rows = list.map(({ c, i }) => {
            const own = userData.ownedCars.includes(c.id);
            return lkRow({ lead: `<i class="sw" style="background:${hex6(c.color)}"></i>`, b: esc(c.name), s: own ? esc(c.desc) : c.seasonal === 'xmas' ? '크리스마스 이벤트' : '뽑기에서 나와요', off: !own, sel: i === currentCarIndex, fn: own ? `selectCar(${i})` : '', end: i === currentCarIndex ? '타는 중' : '' });
        }).join('');
        const n = BASE_CARS.filter(c => userData.ownedCars.includes(c.id)).length;
        return rows + `<button type="button" class="lk-go lb-gacha" onclick="rollGacha()">뽑기 ${coin(`<span id="gachaCostLabel">${GACHA_COST}</span>`)}</button><p class="lk-note">${n}/${BASE_CARS.length}대 가짐. 이미 있는 차가 나오면 ${GACHA_REFUND} 돌려받아요${window.Smash && Smash.acct ? '' : `. ${loginWord().replace('🏓 ', '')} 뽑을 수 있어요`}</p>`;
    },
    pet() {
        const list = PET_INFO.filter(p => !p.seasonal || userData.pets.includes(p.id) || (p.seasonal === 'xmas' && window.XMAS_ON));
        return list.map(p => {
            const own = userData.pets.includes(p.id), sel = userData.pet === p.id, pic = `<i class="pc" style="background-image:url(img/pets/${p.id}.jpg)"></i>`;
            if (own) {
                const t = userData.petTime[p.id] || 0;
                return `<div class="lk-pet">${lkRow({ lead: pic, b: esc(petDisplayName(p.id)), s: `${p.species}${t >= 1 ? `, 함께 ${fmtPetTime(t)}` : ''}`, sel, fn: `selectPet('${p.id}')`, end: sel ? '타는 중' : '' })}<button type="button" class="nm" onclick="renamePet('${p.id}')" aria-label="${esc(petDisplayName(p.id))} 이름 바꾸기">이름</button>${renameHintPet === p.id ? '<span class="lk-tip">이름을 지어 줄 수 있어요</span>' : ''}</div>`;
            }
            const met = p.met(), price = met ? p.price : p.direct, arm = adoptArm === p.id;
            return lkRow({ lead: pic, b: p.species, s: met ? '조건을 채워서 싸게 데려올 수 있어요' : `${p.cond}, ${p.progress()}`, off: true, end: `<button type="button" class="lk-buy lb-adopt${arm ? ' arm' : ''}" onclick="adoptPet('${p.id}')">${arm ? '데려오기 ' : ''}${coin(price)}</button>` });
        }).join('') + `<p class="lk-note">${userData.pet ? '타는 중인 친구를 한 번 더 누르면 내려요' : '지금은 혼자 달려요'}</p>`;
    },
    set() {
        const me = window.Smash && Smash.me, news = hasNewPatch();
        return lkRow({ b: '내 이름', s: me ? '랭킹에 이 이름으로 올라가요' : '랭킹에 이름을 올리려면', fn: 'openNickname(false)', end: esc(me ? me.nick : userData.nickname || (window.Account && Account.on ? '가입, 로그인' : '정하기')) })
            + lkRow({ b: '그래픽', s: '느리면 낮춰 보세요', fn: 'cycleGfx();renderLobbyPanel()', end: GFX[gfxLevel][0] })
            + lkRow({ b: '소리', s: '음악과 효과음', fn: 'toggleMute();renderLobbyPanel()', end: isMuted ? '꺼짐' : '켜짐' })
            + lkRow({ b: '업데이트 소식', s: news ? '새로 바뀐 것이 있어요' : '그동안 바뀐 것', fn: 'openUpdates()', end: news ? '<em>새 소식</em>' : '' });
    }
};

/* ---- 밀어서 출근 (마우스·손가락 끌기, 키보드 Enter) ---- */
function slideGo(b, tx, go) {   // 비행기 엔딩의 '밀어서 비행기 모드'(10d)도 씀
    const k = b.querySelector('.knob');
    let x0 = null, dx = 0;
    const room = () => b.clientWidth - k.offsetWidth;
    const put = v => { dx = v; k.style.transform = v ? `translateX(${v}px)` : ''; tx.style.opacity = v ? String(Math.max(0, 1 - v / room() * 1.6)) : ''; };
    b.addEventListener('pointerdown', e => { if (e.button > 0 || b.disabled) return; x0 = e.clientX; b.classList.add('drag'); try { b.setPointerCapture(e.pointerId); } catch (er) {} });
    b.addEventListener('pointermove', e => { if (x0 !== null) put(clampTo(e.clientX - x0, 0, room())); });
    const end = done => { if (x0 === null) return; const ok = done && dx > room() * 0.7, tap = dx < 6; x0 = null; b.classList.remove('drag'); put(0);
        if (ok) go(); else if (done && tap) { b.classList.remove('hint'); void b.offsetWidth; b.classList.add('hint'); } };   // 누르기만 하면 손잡이가 움찔 = 밀라는 뜻
    b.addEventListener('pointerup', () => end(true)); b.addEventListener('pointercancel', () => end(false));
    b.addEventListener('click', e => { if (e.detail === 0) go(); });   // 키보드·화면 읽기 도구
}
slideGo(document.getElementById('startBtn'), document.getElementById('lobbyGoSub'), () => startRace());
/* 앱 화면 닫기: 위쪽 줄을 아래로 끌기 · 바깥 누르기 · Esc */
(function appClose() {
    const bar = document.getElementById('appBar'); let y0 = null;
    bar.addEventListener('pointerdown', e => { y0 = e.clientY; }); bar.addEventListener('pointercancel', () => { y0 = null; });
    addEventListener('pointerup', e => { if (y0 !== null && e.clientY - y0 > 40) closeApp(); y0 = null; });
    addEventListener('keydown', e => { if (e.key === 'Escape' && appOpen && gameState === 'LOBBY' && !document.querySelector('.gm:not(.hidden),.adopt-modal:not(.hidden)')) closeApp(); });
})();

/* ---- 카메라: 잠금화면에선 차 앞에서 낮게 고정(살짝 숨 쉬듯), 앱을 열면 원래 로비 카메라 4컷 ---- */
let lockK = 1;   // 1 = 잠금화면, 0 = 앱
function lockCam(dt, pos, tgt) {
    const w = container.clientWidth, h = container.clientHeight, a = w / h, want = appOpen ? 0 : 1;
    lockK += clampTo(want - lockK, -dt * 2.6, dt * 2.6);
    const e = easeIO(lockK), wide = clamp01((a - 1.1) / 0.3), s = Math.sin(lobbyT * 0.35);
    const p1 = V3(-3.6 + s * 0.12, 1.9 + Math.cos(lobbyT * 0.27) * 0.05, -10.4), t1 = V3(0.25, 2.75 - wide * 0.95, 0);
    const f1 = a < 390 / 844 ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(27)) * (390 / 844) / a)) : 54 - wide * 14;
    pos.lerp(p1, e); tgt.lerp(t1, e);
    return { e, fov: f1, offX: -w * 0.17 * wide * e };
}
