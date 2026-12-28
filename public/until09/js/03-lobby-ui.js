/* 03-lobby-ui.js — 로비 화면 · 코스/차량/반려동물 탭 · 뽑기 버튼
   ※ index.html에 적힌 순서대로 불러와야 함 (앞 파일의 변수·함수를 뒤 파일이 씀) */

/* ==========================================
   2. 로비 UI 및 가챠 로직
   ========================================== */
let currentCarIndex = 0;
let selectedTheme = 'morning';
let storySel = false;   // ❄️ '마지막 퇴근길'을 골라 둠 (selectedTheme은 그대로 — 기록·랭킹·음악 표에 없는 이야기 코스라 따로)

// 코스별 제목 · 시계 · 기다리는 사람
const COURSE_INFO = {
    morning: { title: '09시까지 출근하세요', who: '김부장이 기다려요', goal: '출근', startH: 8,  level: '쉬움', swatch: '#2563eb' },
    evening: { title: '18시까지 퇴근하세요', who: '와이프가 기다려요', goal: '퇴근', startH: 17, level: '중간', swatch: '#ea580c' },
    night:   { title: '12시까지 출국하세요', who: '우리 아이가 재촉해요', goal: '출국', startH: 11, level: '어려움', swatch: '#16a34a' }
};
let lobbyTab = 'course';
const hex6 = n => '#' + n.toString(16).padStart(6, '0');

function updateLobbyUI() {
    document.getElementById('lobbyCredit').textContent = userData.credits;
    updateNewsBadge();   // 새 패치노트가 있으면 '업데이트 소식' 버튼 반짝임
    updateNickUI();
    if (!userData.ownedCars.includes(CAR_DB[currentCarIndex].id)) currentCarIndex = 0;   // 잠긴 차는 고를 수 없음
    const car = CAR_DB[currentCarIndex], ci = COURSE_INFO[selectedTheme];
    if (endlessMode && !endlessUnlocked(selectedTheme)) endlessMode = false;   // 클리어 안 한 코스로 바꾸면 일반 모드로
    if (ci.endlessOnly) endlessMode = true;   // 무한모드만 있는 코스
    if (window.previewReady) updatePreviewCar();
    document.getElementById('lobbyTitle').textContent = ci.title;
    document.getElementById('lobbyWho').textContent = `${COURSE_NAMES[selectedTheme]} · ${ci.who}`;
    document.getElementById('lobbyGoSub').innerHTML = `${COURSE_NAMES[selectedTheme]} · ${endlessMode ? '<svg class="ic" aria-hidden="true"><use href="#i-infinity"/></svg> 무한모드' : (ci.normalText || '60초 버티기')}`;
    document.getElementById('lsub-course').innerHTML = COURSE_NAMES[selectedTheme] + (endlessMode ? ' <svg class="ic" aria-hidden="true"><use href="#i-infinity"/></svg>' : '');
    document.getElementById('lsub-car').textContent = car.name;
    document.getElementById('lsub-pet').textContent = userData.pet ? petDisplayName(userData.pet) : '없음';
    const pt = userData.pet ? (userData.petTime[userData.pet] || 0) : 0;
    document.getElementById('lobbyPetTime').textContent = !userData.pet ? ''
        : pt >= 1 ? `${PET_EMOJI[userData.pet]} ${josaWa(petDisplayName(userData.pet))} 함께한 시간 ${fmtPetTime(pt)}`
        : `${PET_EMOJI[userData.pet]} ${josaWa(petDisplayName(userData.pet))} 첫 주행을 기다리는 중`;
    storyFilm.show();
    if (storySel) {
        document.getElementById('lobbyPetTime').textContent = '';   // 이 코스엔 반려동물이 안 탐
        document.getElementById('lobbyTitle').textContent = '마지막 퇴근길';
        storyWho();
        document.getElementById('lobbyGoSub').textContent = '마지막 퇴근길 · 약 11분';
        document.getElementById('lsub-course').textContent = '마지막 퇴근길';
    }
    document.getElementById('startBtn').disabled = !storySel && !userData.ownedCars.includes(car.id);
    ['course', 'car', 'pet'].forEach(k => document.getElementById('ltab-' + k).classList.toggle('sel', k === lobbyTab));
    renderLobbyPanel();
    refreshLobbyCar();
}

function renderLobbyPanel() {
    const panel = document.getElementById('lobbyPanel');
    let html = '';
    if (lobbyTab === 'course') {
        html = '<div class="lb-grid three">' + COURSE_KEYS.map(k => {   // gaiden = 네온 출근길(21-gaiden.js, 2개 클리어하면 열림)
            const ci = COURSE_INFO[k], best = userData.best[k] || 0, eb = userData.endlessBest[k] || 0;
            const nc = (ci.neon ? ' neon' : '') + (ci.cls ? ' ' + ci.cls : '');   // 네온 출근길: 네온 상자 (출근길 아래 칸) · cls = 코스가 정한 덧붙일 모양
            if (courseLocked(k)) return `<button type="button" class="lb-card locked${nc}" onclick="selectTheme('${k}')"><i class="sw" style="background:${ci.swatch}"></i><b><svg class="ic" aria-hidden="true"><use href="#i-lock"/></svg> ${COURSE_NAMES[k]}</b><span>${ci.lockText(true)}</span></button>`;
            const rec = ci.recText ? ci.recText() : ci.endlessOnly ? (eb >= 60 ? `<svg class="ic" aria-hidden="true"><use href="#i-infinity"/></svg> ${eb.toFixed(1)}s` : best > 0 ? `최고 ${best.toFixed(1)}s` : '기록 없음') : best >= 60 ? (eb >= 60 ? `<svg class="ic" aria-hidden="true"><use href="#i-infinity"/></svg> ${eb.toFixed(1)}s` : '클리어 ✓') : best > 0 ? `최고 ${best.toFixed(1)}s` : '기록 없음';
            return `<button type="button" class="lb-card${nc} ${k === selectedTheme && !storySel ? 'sel' : ''}" onclick="selectTheme('${k}')"><i class="sw" style="background:${ci.swatch}"></i><b>${COURSE_NAMES[k]}</b><span>${ci.level} · ${rec}</span></button>`;
        }).join('') + storyCard() + '</div>';
        // 모드 선택: 일반(60초) / 무한모드 (그 코스를 클리어해야 열림)
        const open = endlessUnlocked(selectedTheme), eb = userData.endlessBest[selectedTheme] || 0;
        html += storySel ? '<div class="lb-mode"><div class="lb-modebtn sel" style="grid-column:1/-1;cursor:default;text-align:center">스토리 모드<small>고르는 답에 따라 엔딩이 달라져요</small></div></div>' : `<div class="lb-mode" role="radiogroup" aria-label="모드">
            ${COURSE_INFO[selectedTheme].endlessOnly ? '' : `<button type="button" role="radio" aria-checked="${!endlessMode}" class="lb-modebtn ${!endlessMode ? 'sel' : ''}" onclick="setEndless(false)">일반 모드<small>${COURSE_INFO[selectedTheme].normalText || '60초 버티기'}</small></button>`}
            <button type="button" role="radio" aria-checked="${endlessMode}" class="lb-modebtn ${endlessMode ? 'sel endless' : ''} ${open ? '' : 'locked'}"${COURSE_INFO[selectedTheme].endlessOnly ? ' style="grid-column:1/-1"' : ''} onclick="setEndless(true)">${open ? '<svg class="ic" aria-hidden="true"><use href="#i-infinity"/></svg> 무한모드' : '<svg class="ic" aria-hidden="true"><use href="#i-lock"/></svg> 무한모드'}<small>${open ? (COURSE_INFO[selectedTheme].endlessOnly ? (eb >= 60 ? `내 기록 ${eb.toFixed(1)}s · 곡이 돌 때마다 빨라져요` : '곡이 한 바퀴 돌 때마다 빨라져요') : eb >= 60 ? `내 기록 ${eb.toFixed(1)}s` : (COURSE_INFO[selectedTheme].endlessText || '지각해도 계속 달려요')) : `${COURSE_NAMES[selectedTheme]} 클리어하면 열려요`}</small></button>
        </div>`;
    } else if (lobbyTab === 'car') {
        const visibleCars = CAR_DB.map((c, i) => ({ c, i })).filter(({ c }) => !c.seasonal || userData.ownedCars.includes(c.id) || (c.seasonal === 'xmas' && window.XMAS_ON));
        const baseOwned = BASE_CARS.filter(c => userData.ownedCars.includes(c.id)).length;
        html = '<div class="lb-grid">' + visibleCars.map(({ c, i }) => {
            const own = userData.ownedCars.includes(c.id);
            if (!own) return `<div class="lb-card locked" aria-disabled="true"><i class="sw" style="background:${hex6(c.color)}"></i><b><svg class="ic" aria-hidden="true"><use href="#i-lock"/></svg> ${esc(c.name)}</b><span>${c.seasonal === 'xmas' ? '🎄 크리스마스 이벤트로 얻을 수 있어요' : '뽑기로 얻을 수 있어요'}</span></div>`;
            return `<button type="button" class="lb-card ${i === currentCarIndex ? 'sel' : ''}" onclick="selectCar(${i})"><i class="sw" style="background:${hex6(c.color)}"></i><b>${esc(c.name)}</b><span>${esc(c.desc)}</span></button>`;
        }).join('') + `<button type="button" class="lb-gacha" onclick="rollGacha()"><svg class="ic" aria-hidden="true"><use href="#i-dices"/></svg> 차량 뽑기 (<i class="coin-dot"></i> <span id="gachaCostLabel">${GACHA_COST}</span>)</button>` +
            `<p class="lb-note">기본 차량 ${baseOwned}/${BASE_CARS.length} · 중복이면 <i class="coin-dot"></i> ${GACHA_REFUND} 돌려받아요${window.Smash && Smash.acct ? '' : ` · ${loginWord()} 뽑을 수 있어요`}</p></div>`;
    } else {
        const visiblePets = PET_INFO.filter(p => !p.seasonal || userData.pets.includes(p.id) || (p.seasonal === 'xmas' && window.XMAS_ON));
        html = '<div class="lb-grid">' + visiblePets.map(p => {
            const own = userData.pets.includes(p.id), dot = hex6(PetKit.cushionOf(p.id));
            if (own) {
                const sel = userData.pet === p.id;
                // 처음 반려동물 탭을 열면 한 번만: ✏️ 옆에 "이름을 지어줄 수 있어요" 말풍선
                const hint = p.id === renameHintPet;
                return `<div class="lb-petwrap"><button type="button" class="lb-card ${sel ? 'sel' : ''}" onclick="selectPet('${p.id}')"><i class="sw" style="background:${dot}"></i>${sel ? '<span class="tag">탑승 중</span>' : ''}<b>${esc(petDisplayName(p.id))}</b><span>${sel ? '한 번 더 누르면 내려요' : p.species + ' · ' + p.persona}</span><span class="ptime">⏱ 함께한 시간 ${fmtPetTime(userData.petTime[p.id])}</span></button>` +
                    `<button type="button" class="lb-pen" onclick="renamePet('${p.id}')" aria-label="${esc(petDisplayName(p.id))} 이름 바꾸기"><svg class="ic" aria-hidden="true"><use href="#i-pencil"/></svg></button>` +
                    (hint ? `<span class="lb-penhint" id="renameHint">이름을 지어줄 수 있어요!</span>` : '') + `</div>`;
            }
            const met = p.met(), price = met ? p.price : p.direct, armed = adoptArm === p.id;
            const label = armed ? `한 번 더 누르면 입양 (<i class="coin-dot"></i> ${price})` : met ? `입양하기 · <i class="coin-dot"></i> ${price}` : `바로 입양 · <i class="coin-dot"></i> ${price}`;
            return `<div class="lb-card locked"><i class="sw" style="background:${dot}"></i><b><svg class="ic" aria-hidden="true"><use href="#i-lock"/></svg> ${p.species}</b>` +
                `<span class="prog ${met ? 'ok' : ''}">${met ? '🎯 조건 달성! 할인가로 입양' : p.cond + ' · ' + p.progress()}</span>` +
                `<button type="button" class="lb-adopt ${armed ? 'arm' : met ? 'deal' : ''}" onclick="adoptPet('${p.id}')">${label}</button></div>`;
        }).join('') + `<p class="lb-note">${userData.pet ? '조건을 달성하면 할인된 가격으로 입양할 수 있어요' : '지금은 반려동물 없이 달려요 · 카드를 누르면 태울 수 있어요'}</p></div>`;
    }
    panel.innerHTML = html;
}

// ❄️ 5번째 '마지막 퇴근길' = 이야기 코스 (누구나 바로, 12/22 사용자 확정): 카드를 누르면 고르고, 아래 [출발!]을 누르면 그 화면으로(startRace). 못 본 엔딩은 이름을 숨기고 ●○로 몇 개인지만
function storyCard() {
    const n = window.Smash ? Smash.ends.length : 0;
    return `<button type="button" class="lb-card story ${storySel ? 'sel' : ''}" onclick="selectStory()"><i class="sn far" aria-hidden="true"></i><i class="sn" aria-hidden="true"></i><i class="cap" aria-hidden="true"></i><b>마지막 퇴근길</b><span class="mode">- 스토리 모드 -</span><span>엔딩 ${n}/4 <i class="dots" aria-hidden="true">${'●'.repeat(n)}${'○'.repeat(4 - n)}</i></span></button>`;
}
/* 고르면 로비 뒤에 깔리는 배경 = 실제 게임 화면을 찍은 21초 반복 영상(시내 → 외곽 → 다리, 12/22 사용자). 영상이 보이는 동안 로비 3D는 쉼.
   차량·반려동물 탭에선 고른 차가 보이게 3D(눈길)로 돌아감. 장면을 바꾸면 scripts/lastride-preview.cjs로 다시 찍기 */
const storyFilm = {
    el: null, on: false, next: 0, h: 0,
    load() {
        if (this.el) return;
        const v = this.el = document.createElement('video'); v.className = 'lb-film'; v.muted = v.loop = v.playsInline = true; v.preload = 'auto'; v.poster = 'img/lastride-loop.jpg'; v.src = 'img/lastride-loop.mp4';
        v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.disablePictureInPicture = true;
        document.getElementById('lobbyScreen').prepend(v);
    },
    show() {
        const on = storySel && lobbyTab === 'course'; if (on) this.load();
        if (!this.el || on === this.on) return;
        this.on = on; this.h = 0; this.el.classList.toggle('on', on); if (on) { this.next = 0; hidePetBubble(); } else this.el.pause();
    },
    tick(dt) {   // 로비 매 프레임: 아래 패널에 안 가린 자리만큼만 채움. true면 3D를 안 그려도 됨
        if (!this.on || gameState !== 'LOBBY') return false;
        const want = Math.round(container.clientHeight - document.getElementById('lobbySheet').offsetHeight + 40);
        const h = this.h ? this.h + (want - this.h) * Math.min(1, dt * 8) : want;
        if (Math.abs(h - this.h) > 0.3) { this.h = h; this.el.style.height = h + 'px'; }
        if (this.el.paused && performance.now() > this.next) { this.next = performance.now() + 1000; this.el.play().catch(() => {}); }   // 절전 모드로 못 틀면 첫 장면 사진만 보임
        return true;
    }
};
setTimeout(() => { new Image().src = 'img/lastride-loop.jpg'; }, 4000);   // 눌렀을 때 바로 보이게 첫 장면만 미리
// 제목 아래 한 줄: 처음이면 소개, 엔딩을 하나라도 봤으면 못 본 엔딩 힌트를 5초마다 돌아가며 (글 = lastride-hints.js)
let storyHintN = 0;
function storyWho() {
    if (!storySel) return;
    const l = lastrideHints(window.Smash ? Smash.ends : []);
    document.getElementById('lobbyWho').textContent = l.length ? `못 본 엔딩 힌트 · “${l[storyHintN % l.length]}”` : '내일이 오지 않는 저녁, 그에게 가는 길';
}
setInterval(() => { if (storySel && gameState === 'LOBBY') { storyHintN++; storyWho(); } }, 5000);
function selectStory() {
    if (storySel || pendingTheme) return;
    storyFilm.load();
    pendingTheme = 'story';   // 화면이 바뀌는 0.28초 동안엔 다른 코스·출발을 받지 않음
    lobbyFade(() => { pendingTheme = null; if (gameState !== 'LOBBY') return; storySel = true; applyTheme(); updateLobbyUI(); });
}

// ---- 잠긴 코스 (네온 출근길: 다른 코스 2개 클리어하면 열림, COURSE_INFO[k].unlock) ----
const COURSE_KEYS = ['morning', 'evening', 'night', 'gaiden'];
const courseLocked = k => !!(COURSE_INFO[k] && COURSE_INFO[k].unlock && !COURSE_INFO[k].unlock());

// ---- 무한모드 (코스를 클리어한 사람만) ----
let endlessMode = false;
const endlessUnlocked = k => COURSE_INFO[k] && COURSE_INFO[k].endlessOpen ? COURSE_INFO[k].endlessOpen() : !!(COURSE_INFO[k] && COURSE_INFO[k].endlessOnly) || (userData.best[k] || 0) >= 60;   // endlessOpen = 코스가 직접 정함   // endlessOnly = 무한모드만 있는 코스(네온 출근길)
// 클리어한 코스는 무한모드가 기본값
//  force: 접속할 때 · 코스를 바꿀 때 → 클리어했으면 무한모드로
//  아니면(결과 화면 → 로비): 이 코스를 방금 처음 클리어했을 때만 무한모드로 바꾸고, 직접 고른 모드는 유지
const endlessAuto = {};
function defaultEndless(force) {
    const k = selectedTheme;
    if (!endlessUnlocked(k)) { endlessMode = false; return; }
    if (force || !endlessAuto[k]) endlessMode = true;
    endlessAuto[k] = true;
}
function setEndless(v) {
    if (v && !endlessUnlocked(selectedTheme)) { showToast(`🔒 ${COURSE_NAMES[selectedTheme]}을 60초 클리어하면 열려요`); return; }
    if (!v && COURSE_INFO[selectedTheme] && COURSE_INFO[selectedTheme].endlessOnly) { showToast(`♾️ ${COURSE_NAMES[selectedTheme]}은 무한모드만 있어요`); return; }
    if (endlessMode === v) return;
    endlessMode = v; updateLobbyUI();
    if (v) showToast('♾️ 무한모드: 09시가 지나도 계속 달려요');
}

function setLobbyTab(k) {
    lobbyTab = k;
    // 반려동물 탭을 처음 열 때 한 번만 ✏️ 안내 (기본 웰시코기 — 이름을 지을 기회가 없었으니)
    if (k === 'pet' && !userData.renameHintSeen && userData.pets.length) {
        const target = userData.pets.includes('corgi') ? 'corgi' : userData.pets[0];
        renameHintPet = target; userData.renameHintSeen = true;
        try { localStorage.setItem('racingGameData', JSON.stringify(userData)); } catch (e) {}
        setTimeout(() => {
            const h = document.getElementById('renameHint');
            if (h) h.classList.add('bye');
            setTimeout(() => { if (renameHintPet === target) renameHintPet = null; const h2 = document.getElementById('renameHint'); if (h2) h2.remove(); }, 400);
        }, 4500);
    }
    if (!document.getElementById('lobbySheet').classList.contains('open')) toggleLobbySheet(true);
    updateLobbyUI();
}
function toggleLobbySheet(force) {
    const sh = document.getElementById('lobbySheet');
    const open = typeof force === 'boolean' ? force : !sh.classList.contains('open');
    sh.classList.toggle('open', open);
    document.getElementById('lobbyHandle').setAttribute('aria-expanded', String(open));
}
/* ---- 패널 스와이프: 손잡이·탭 줄을 위아래로 끌면 손가락을 따라 열리고 닫힘 ----
   - 손을 떼면 반 넘게 열렸으면 열기, 아니면 닫기 / 빠르게 튕기면 그 방향으로
   - 살짝 누르기만 하면(8px 미만) 원래처럼 손잡이 열고닫기 · 탭 선택 */
(function setupSheetSwipe() {
    const sheet = document.getElementById('lobbySheet'), panel = document.getElementById('lobbyPanel');
    const DRAG_START = 8, FLICK = 0.45;   // px, px/ms
    let st = null, suppressClick = false;
    const openHeight = () => Math.min(panel.scrollHeight, window.innerHeight * 0.34);
    function down(e) {
        if (e.button > 0 || st) return;
        st = { id: e.pointerId, y0: e.clientY, t0: performance.now(), h0: sheet.classList.contains('open') ? panel.offsetHeight : 0,
               openH: openHeight(), drag: false, samples: [[performance.now(), e.clientY]], el: e.currentTarget };
    }
    function move(e) {
        if (!st || e.pointerId !== st.id) return;
        const dy = e.clientY - st.y0;
        if (!st.drag) {
            if (Math.abs(dy) < DRAG_START) return;
            st.drag = true;
            try { st.el.setPointerCapture(st.id); } catch (err) {}
            sheet.classList.add('dragging');
            panel.style.transition = 'none'; panel.style.overflow = 'hidden';
        }
        const h = Math.max(0, Math.min(st.openH, st.h0 - dy));
        panel.style.maxHeight = h + 'px';
        st.samples.push([performance.now(), e.clientY]);
        if (st.samples.length > 6) st.samples.shift();
        e.preventDefault();
    }
    function up(e) {
        if (!st || e.pointerId !== st.id) return;
        const s = st; st = null;
        if (!s.drag) return;                       // 그냥 누르기 → 원래 클릭 동작
        suppressClick = true; setTimeout(() => { suppressClick = false; }, 350);
        // 손 떼기 직전 속도 (위로가 음수)
        const a = s.samples[0], b = s.samples[s.samples.length - 1];
        const v = (b[1] - a[1]) / Math.max(1, b[0] - a[0]);
        const cur = panel.offsetHeight;
        const open = e.type === 'pointercancel' ? s.h0 > 0 : v < -FLICK ? true : v > FLICK ? false : cur > s.openH / 2;
        sheet.classList.remove('dragging');
        // 지금 높이에서 목표 높이까지 0.3초 애니메이션, 끝나면 원래 CSS에 맡김
        panel.style.transition = '';
        panel.offsetHeight;   // 현재 높이 확정 (애니메이션 시작점)
        panel.style.maxHeight = (open ? s.openH : 0) + 'px';
        toggleLobbySheet(open);
        setTimeout(() => { if (!st) { panel.style.maxHeight = ''; panel.style.overflow = ''; } }, 320);
    }
    [document.getElementById('lobbyHandle'), sheet.querySelector('.lb-tabs')].forEach(el => {
        el.addEventListener('pointerdown', down);
        el.addEventListener('pointermove', move);
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
    });
    // 끌기로 끝난 손동작 뒤에 따라오는 클릭(손잡이 토글·탭 선택)은 무시
    sheet.addEventListener('click', e => { if (suppressClick) { suppressClick = false; e.stopPropagation(); e.preventDefault(); } }, true);
})();

