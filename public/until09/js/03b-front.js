/* 03b-front.js — 첫 화면 = 이미 달리는 길 (12/29 사용자 확정, docs/dev/commute/endless.md)
   ※ 03-lobby-ui.js 바로 뒤. updateLobbyUI()가 부를 때마다 frontDraw()가 글을 다시 그림
   · 아무 데나 누르면 그대로 출발 · 옆으로 밀거나 화살표를 누르면 길이 통째로 바뀜 (PC는 방향키, 스페이스)
   · 평소엔 게임 이름, 도전장 링크로 왔으면 그 친구의 길에서만 이겨야 할 기록
   · 차·반려동물·설정은 아래에서 올라오는 창(lobbySheet) */

/* ---- 지금 순위: 순위표를 미리 받아 두고 기기에서 셈 (SQL 180·187). 이 길을 달린 친구가 있으면 친구끼리, 없으면 전체 ---- */
const LiveRank = (function () {
    const T = {};   // 길 → { who: '친구 중' | '전체', secs: 남의 기록(큰 것부터, 1000명까지), more: 그 아래에 사람이 더 있음, me: 내 순위 }
    async function load(k, after) {
        try {
            if (after) await after;
            let b = null, who = '친구 중';
            if (isAcct()) try { b = await fetchRank(k, true); } catch (e) {}
            if (!b || !b.secs.length) { who = '전체'; b = await fetchRank(k, false); }
            T[k] = { who, secs: b.secs, more: b.total - (b.me ? 1 : 0) > b.secs.length, me: b.me && b.me.rank };
            if (gameState === 'LOBBY') frontDraw();
        } catch (e) {}   // 못 받으면 순위 없이 초만
    }
    // t초까지 갔을 때 몇 위인지. 아직 모르면 '' · 표 밖이면 '전체 1000위 밖'
    function text(k, t) {
        const b = T[k]; if (!b) return '';
        const n = b.secs.findIndex(s => s <= t);
        return b.who + ' ' + (n < 0 && b.more ? `${b.secs.length}위 밖` : `${n < 0 ? b.secs.length + 1 : n + 1}위`);
    }
    return { load, text, mine: k => T[k] && T[k].me ? `${T[k].who} ${T[k].me}위` : '' };
})();

/* ---- ❄️ 마지막 퇴근길: 길 목록 맨 끝의 이야기. 광장에서 들어온 사람에게만(12/31 사용자: 광장 업적과 이어져 있어서). 주소로 바로 연 창에는 안 보임
   selectedTheme은 그대로 두고 따로 셈 (기록·순위·음악 표에 없는 길)
   뒤 배경 = 실제 게임 화면을 찍은 반복 영상(scripts/lastride-preview.cjs). 영상이 덮는 동안 3D는 쉼 */
const STORY_IN_LIST = !!(window.Smash && Smash.inPlaza);
const Story = {
    on: false, el: null, next: 0,
    load() {
        if (this.el) return;
        const v = this.el = document.createElement('video'); v.className = 'fr-film'; v.muted = v.loop = v.playsInline = true; v.poster = 'img/lastride-loop.jpg'; v.src = 'img/lastride-loop.mp4';
        v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.disablePictureInPicture = true; canvas.after(v);
    },
    show(on) { this.on = on; if (on) { this.load(); this.next = 0; hidePetBubble(); } if (this.el) { this.el.classList.toggle('on', on); if (!on) this.el.pause(); } },
    // 매 프레임 (14-race-intro.js): true면 3D를 안 그림. 절전 모드로 못 틀면 첫 장면 사진만 보임
    tick() {
        if (!this.on || gameState !== 'LOBBY' || !hiWarm.ms) return false;
        if (this.el.paused && performance.now() > this.next) { this.next = performance.now() + 1000; this.el.play().catch(() => {}); }
        return !pendingTheme;
    },
    snap(g, W, H) {   // 넘길 때 뜨는 사진 (화면을 꽉 채우게 가운데를 잘라서)
        const v = this.el, w = v.videoWidth || 780, h = v.videoHeight || 650, s = Math.max(W / w, H / h); g.fillStyle = '#0d1020'; g.fillRect(0, 0, W, H);
        if (v.readyState > 1) g.drawImage(v, (W - w * s) / 2, (H - h * s) / 2, w * s, h * s);
    }
};

/* ---- 글 ---- */
let challenge = null;   // 받은 도전장 { c 길, t 초, by 이름 · 유령 차가 있으면 g 번호, car, seed, trail } (share.js)
const rival = () => challenge && challenge.c === selectedTheme ? challenge : null;
let headHtml = '';
function frontDraw() {
    const $ = id => document.getElementById(id), k = selectedTheme, lock = !Story.on && courseLocked(k), R = Story.on ? null : rival(), best = myBest(k), rank = LiveRank.mine(k);
    $('lobbyScreen').dataset.k = Story.on ? 'story' : k;
    const h = Story.on ? `<h1>마지막<br>퇴근길</h1><p>이야기, 약 11분<br>본 엔딩 ${window.Smash ? Smash.ends.length : 0}/4</p>`
        : R ? `<h1 class="who">${esc(R.by)}님이<br>${R.t.toFixed(1)}초까지 갔어요</h1><p>${best ? `내 최고 ${best.toFixed(1)}초${rank ? ', ' + rank : ''}` : '더 멀리 가면 이겨요'}</p><button type="button" class="fr-solo" onclick="dropChallenge()">혼자 달리기</button>`
        : `<h1>${COURSE_INFO[k].title}</h1>`;
    if (h !== headHtml) $('frHead').innerHTML = headHtml = h;
    $('frName').textContent = Story.on ? '눈 오는 이야기 길' : COURSE_INFO[k].front;
    $('startBtn').textContent = lock ? COURSE_INFO[k].lockText() : Story.on ? '눌러서 시작' : '눌러서 출발';
    $('lobbyScreen').classList.toggle('locked', lock);
    $('frNew').classList.toggle('hidden', !hasNewPatch());
    $('appTitle').classList.toggle('hidden', lobbyTab !== 'set');
    $('appTabs').classList.toggle('hidden', lobbyTab === 'set');
    [...$('appTabs').children].forEach((b, i) => b.setAttribute('aria-pressed', String((i ? 'pet' : 'car') === lobbyTab)));
    $('appCoin').classList.toggle('hidden', lobbyTab === 'set');
}

/* ---- 길 바꾸기: 지금 화면을 사진으로 떠서 밀어내고, 새 길이 같은 쪽에서 들어옴 ---- */
const SLIDE = 380;
function goCourse(k, dir) {
    const story = k === 'story', was = Story.on;
    if (pendingTheme || gameState !== 'LOBBY' || intro || k === nowCourse() || !(story || COURSE_INFO[k])) return;
    pendingTheme = k; dir = dir || 1; if (currentMusic) { playHiss(); rampMusic(0, 0.1); } if (story) Story.load(); else prepareTrack(k); hidePetBubble();
    const cv = document.createElement('canvas'), W = canvas.width, H = canvas.height, s = Math.min(1, 900 / Math.max(W, H));
    cv.width = W * s; cv.height = H * s; cv.className = 'fr-old';
    try { const g = cv.getContext('2d'); if (was) Story.snap(g, cv.width, cv.height); else { renderer.render(scene, camera); g.drawImage(canvas, 0, 0, cv.width, cv.height); } } catch (e) {}
    (Story.el || canvas).after(cv);
    // 사진이 화면에 올라온 다음 길을 바꿈 (새 길을 짓는 동안 잠깐 멈춰도 사진이 가려 줌)
    requestAnimationFrame(() => setTimeout(() => {
        if (gameState === 'LOBBY') Story.show(story);
        if (gameState === 'LOBBY' && story) updateLobbyUI();
        else if (gameState === 'LOBBY') {
            selectedTheme = userData.lastCourse = k;
            try { localStorage.setItem(dataKey(), JSON.stringify(userData)); } catch (e) {}
            applyTheme(); RoadCars.fill(); updateLobbyUI(); LiveRank.load(k);
        }
        requestAnimationFrame(() => requestAnimationFrame(() => {
            const o = { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : SLIDE, easing: 'cubic-bezier(.25,.8,.3,1)' };
            (Story.on ? Story.el : canvas).animate([{ transform: `translateX(${dir * 100}%)` }, { transform: 'none' }], o);
            cv.animate([{ transform: 'none' }, { transform: `translateX(${-dir * 100}%)` }], o).onfinish = () => { cv.remove(); pendingTheme = null; };
            if (gameState === 'LOBBY' && currentMusic) playRadio(0.35);   // 라디오 채널도 새 길로
        }));
    }, 0));
}
const nowCourse = () => Story.on ? 'story' : selectedTheme;
function stepCourse(d) { const L = STORY_IN_LIST ? [...COURSE_KEYS, 'story'] : COURSE_KEYS, n = L.length; goCourse(L[(L.indexOf(nowCourse()) + d + n) % n], d); }

/* ---- 손가락·마우스: 빈 곳을 누르면 출발, 옆으로 밀면 길 바꾸기 ---- */
(function gesture() {
    const L = document.getElementById('lobbyScreen'), way = L.querySelector('.fr-way'); let x0 = null, y0 = 0, id = 0;
    const put = dx => { way.style.transform = dx ? `translateX(${dx}px)` : ''; };
    L.addEventListener('pointerdown', e => {
        if (e.button > 0 || appOpen || x0 !== null || e.target.closest('a, .fr-nav, .fr-set, .fr-solo')) return;
        x0 = e.clientX; y0 = e.clientY; id = e.pointerId;
    });
    addEventListener('pointermove', e => { if (x0 !== null && e.pointerId === id) put(clampTo((e.clientX - x0) * 0.5, -70, 70)); });
    addEventListener('pointerup', e => {
        if (x0 === null || e.pointerId !== id) return;
        const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null; put(0);
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { swiped = performance.now(); stepCourse(dx < 0 ? 1 : -1); }
        else if (Math.hypot(dx, dy) < 12 && !e.target.closest('button') && L.contains(e.target)) startRace();
    });
    addEventListener('pointercancel', e => { if (e.pointerId === id) { x0 = null; put(0); } });
    let swiped = 0;   // 단추 위에서 시작해 민 것이면 그 단추는 안 눌린 것으로
    L.addEventListener('click', e => { if (performance.now() - swiped < 60) { e.stopPropagation(); e.preventDefault(); } }, true);
    // 마우스로 누른 단추에 초점이 남으면 스페이스가 출발이 아니라 그 단추를 다시 누름
    L.addEventListener('click', e => { const b = e.detail && e.target.closest('button'); if (b) b.blur(); });
    addEventListener('keydown', e => {
        if (gameState !== 'LOBBY' || intro || typing(e) || e.repeat || window.Smash && Smash.hold || document.querySelector('.gm:not(.hidden), .adopt-modal:not(.hidden)')) return;
        if (e.key === 'Escape') { closeApp(); return; }
        if (appOpen) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') stepCourse(e.key === 'ArrowLeft' ? -1 : 1);
        else if ((e.key === ' ' || e.key === 'Enter') && !(e.target.closest && e.target.closest('button, a'))) startRace();
    });
})();

/* ---- 아래에서 올라오는 창: 차 · 반려동물 · 설정 ---- */
let lobbyTab = 'car', appOpen = false;
function setLobbyTab(k) {
    if (gameState !== 'LOBBY' || intro || pendingTheme) return;
    lobbyTab = k; appOpen = true;
    if (k === 'pet' && !userData.renameHintSeen && userData.pets.length) {   // 처음 한 번만: 이름을 지을 수 있다는 안내
        renameHintPet = userData.pets.includes('corgi') ? 'corgi' : userData.pets[0]; userData.renameHintSeen = true;
        try { localStorage.setItem(dataKey(), JSON.stringify(userData)); } catch (e) {}
    }
    updateLobbyUI(); RoadCars.clear();
    document.getElementById('lobbyPanel').scrollTop = 0;
    document.getElementById('lobbyScreen').classList.add('app');
    if (k === 'pet' && PetKit.current) lobbyCut(1, true); else lobbyCut(0);
}
function closeApp() {
    if (!appOpen) return;
    appOpen = false; renameHintPet = null;
    document.getElementById('lobbyScreen').classList.remove('app');
    updateLobbyUI();
}
(function appClose() {   // 위쪽 줄을 아래로 끌어도 닫힘
    const bar = document.getElementById('appBar'); let y0 = null;
    bar.addEventListener('pointerdown', e => { y0 = e.clientY; }); bar.addEventListener('pointercancel', () => { y0 = null; });
    addEventListener('pointerup', e => { if (y0 !== null && e.clientY - y0 > 40) closeApp(); y0 = null; });
})();

/* ---- 창 속 줄 ---- */
const lkRow = (o) => `<${o.fn ? 'button type="button"' : 'div'} class="lk-row${o.sel ? ' sel' : ''}${o.off ? ' off' : ''}"${o.fn ? ` onclick="${o.fn}"` : ''}>${o.lead || ''}<span class="tx"><b>${o.b}</b><small>${o.s}</small></span>${o.end ? `<span class="en">${o.end}</span>` : ''}</${o.fn ? 'button' : 'div'}>`;
const coin = n => `<i class="coin-dot"></i> ${n}`;
// 차 사기: 정가, 한 번 더 눌러 확인 (반려동물 데려오기와 같은 방식). 산 차는 바로 탐
let carArm = null, carArmTimer = 0, carBusy = false;
function buyCar(id) {
    const c = CAR_DB.find(x => x.id === id), price = CAR_PRICE[id];
    if (!c || !price || carBusy || userData.ownedCars.includes(id)) return;
    if (!isAcct()) { if (window.Account && Account.on) Account.open('signup', '가입하면 코인을 모아 차를 살 수 있어요'); else showToast('탁구에 로그인하면 차를 살 수 있어요'); return; }
    if (userData.credits < price) { showToast(`🪙 ${price - userData.credits} 더 모으면 살 수 있어요`); return; }
    clearTimeout(carArmTimer);
    if (carArm !== id) { carArm = id; carArmTimer = setTimeout(() => { carArm = null; renderLobbyPanel(); }, 3000); renderLobbyPanel(); return; }
    carArm = null; carBusy = true;
    Smash.buyCar(id).then(r => {   // 값과 코인은 서버가 정함
        carBusy = false;
        if (!r || (r.status !== 'ok' && r.status !== 'owned')) { showToast(r && r.status === 'coins' ? `코인이 부족해요 (🪙 ${r.price} 필요)` : '사지 못했어요. 다시 눌러 주세요'); renderLobbyPanel(); return; }
        currentCarIndex = CAR_DB.indexOf(c); saveData(); updateLobbyUI(); playGachaSound();
        showToast(`${c.name}, 이제 내 차예요`);
    });
}
const PANEL = {
    car() {
        const list = CAR_DB.map((c, i) => ({ c, i })).filter(({ c }) => !c.seasonal || userData.ownedCars.includes(c.id) || (c.seasonal === 'xmas' && window.XMAS_ON));
        const rows = list.map(({ c, i }) => {
            const own = userData.ownedCars.includes(c.id);
            return lkRow({ lead: `<i class="sw" style="background:${hex6(c.color)}"></i>`, b: esc(c.name), s: own || !c.seasonal ? esc(c.desc) : '크리스마스 이벤트', off: !own, sel: i === currentCarIndex, fn: own ? `selectCar(${i})` : '',
                end: i === currentCarIndex ? '타는 중' : own || !CAR_PRICE[c.id] ? '' : `<button type="button" class="lk-buy${carArm === c.id ? ' arm' : ''}" onclick="buyCar('${c.id}')">${carArm === c.id ? '사기 ' : ''}${coin(CAR_PRICE[c.id])}</button>` });
        }).join('');
        const n = BASE_CARS.filter(c => userData.ownedCars.includes(c.id)).length;
        return rows + `<p class="lk-note">${n}/${BASE_CARS.length}대 가짐${window.Smash && Smash.acct ? '' : `. ${loginWord()} 살 수 있어요`}</p>`;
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
        return lkRow({ b: '내 이름', s: me ? '순위에 이 닉네임으로 올라가요' : '로그인하면 닉네임으로 순위에 올라가요', fn: 'openNickname(false)', end: esc(me ? me.nick : window.Account && Account.on ? '가입, 로그인' : '손님') })
            + lkRow({ b: '친구', s: '친구끼리 순위를 볼 수 있어요', fn: 'Friends.open()', end: Friends.n ? `<em>신청 ${Friends.n}</em>` : '' })
            + lkRow({ b: '그래픽', s: '느리면 낮춰 보세요', fn: 'cycleGfx();renderLobbyPanel()', end: GFX[gfxLevel][0] })
            + lkRow({ b: '소리', s: '음악과 효과음', fn: 'toggleMute();renderLobbyPanel()', end: isMuted ? '꺼짐' : '켜짐' })
            + lkRow({ b: '건의·버그 제보', s: '운영자가 직접 읽어요', fn: 'Feedback.open()' })
            + lkRow({ b: '업데이트 소식', s: news ? '새로 바뀐 것이 있어요' : '그동안 바뀐 것', fn: 'openUpdates()', end: news ? '<em>새 소식</em>' : '' })
            + (window.openOutside ? lkRow({ b: '크롬이나 사파리에서 열기', s: '더 넓게 볼 수 있어요. 로그인은 거기서 한 번 더 해요', fn: 'openOutside()' }) : '')
            + `<p class="lk-note">${[['privacy', '개인정보처리방침'], ['terms', '이용약관']].map(([f, t]) => `<a href="/${f}.html" target="_blank" rel="noopener">${t}</a>`).join('')}</p>`;
    }
};
