/* 03b-front.js — 첫 화면 = 이미 달리는 길 (12/29 사용자 확정, docs/dev/commute/endless.md)
   ※ 03-lobby-ui.js 바로 뒤. updateLobbyUI()가 부를 때마다 frontDraw()가 글을 다시 그림
   · 아무 데나 누르면 그대로 출발 · 옆으로 밀거나 화살표를 누르면 길이 통째로 바뀜 (PC는 방향키, 스페이스)
   · 평소엔 게임 이름, 도전장 링크로 왔으면 그 친구의 길에서만 이겨야 할 기록
   · 차·반려동물·설정은 아래에서 올라오는 창(lobbySheet) */

/* ---- 지금 순위: 순위표를 미리 받아 두고 기기에서 셈 (4단계에서 '이번 주' 표로 바꿈) ---- */
const LiveRank = (function () {
    const T = {};   // 길 → { rows: 남의 기록(큰 것부터), more: 60초 아래에 표에 안 보이는 사람이 더 있음 }
    async function load(k, after) {
        try {
            if (after) await after;
            const b = await fetchBoard(k), seen = new Set(), rows = [];
            b.fame.map(r => [r, Number(r.endless_best != null ? r.endless_best : 60)]).concat(b.top.map(r => [r, Number(r.secs)])).forEach(([r, s]) => {
                const id = r.name + '#' + (r.tag || ''); if (r.me || seen.has(id)) return;
                seen.add(id); rows.push(s);
            });
            T[k] = { rows: rows.sort((a, b) => b - a), more: b.top_total > b.top.length };
            if (gameState === 'LOBBY') frontDraw();
        } catch (e) {}   // 못 받으면 순위 없이 초만
    }
    // t초까지 갔을 때 몇 위인지. 아직 모르면 '' · 표 밖이면 '45위 밖'
    function text(k, t) {
        const b = T[k]; if (!b) return '';
        const n = b.rows.findIndex(s => s <= t), out = n < 0;
        return out && b.more ? `${b.rows.length}위 밖` : `${out ? b.rows.length + 1 : n + 1}위`;
    }
    return { load, text };
})();

/* ---- 글 ---- */
let challenge = null;   // 받은 도전장 { c 길, t 초, by 이름 · 유령 차가 있으면 g 번호, car, seed, trail } (share.js)
const rival = () => challenge && challenge.c === selectedTheme ? challenge : null;
let headHtml = '';
function frontDraw() {
    const $ = id => document.getElementById(id), k = selectedTheme, lock = courseLocked(k), R = rival(), best = myBest(k), rank = best ? LiveRank.text(k, best) : '';
    $('lobbyScreen').dataset.k = k;
    const h = R ? `<h1 class="who">${esc(R.by)}님이<br>${R.t.toFixed(1)}초까지 갔어요</h1><p>${best ? `내 최고 ${best.toFixed(1)}초${rank ? ', ' + rank : ''}` : '더 멀리 가면 이겨요'}</p><button type="button" class="fr-solo" onclick="dropChallenge()">혼자 달리기</button>`
        : `<h1>${COURSE_INFO[k].title}</h1>`;
    if (h !== headHtml) $('frHead').innerHTML = headHtml = h;
    $('frName').textContent = COURSE_INFO[k].front;
    $('startBtn').textContent = lock ? COURSE_INFO[k].lockText() : '눌러서 출발';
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
    if (pendingTheme || gameState !== 'LOBBY' || intro || k === selectedTheme || !COURSE_INFO[k]) return;
    pendingTheme = k; dir = dir || 1; prepareTrack(k); hidePetBubble();
    const cv = document.createElement('canvas'), W = canvas.width, H = canvas.height, s = Math.min(1, 900 / Math.max(W, H));
    cv.width = W * s; cv.height = H * s; cv.className = 'fr-old';
    try { renderer.render(scene, camera); cv.getContext('2d').drawImage(canvas, 0, 0, cv.width, cv.height); } catch (e) {}
    canvas.after(cv);
    // 사진이 화면에 올라온 다음 길을 바꿈 (새 길을 짓는 동안 잠깐 멈춰도 사진이 가려 줌)
    requestAnimationFrame(() => setTimeout(() => {
        if (gameState === 'LOBBY') {
            selectedTheme = userData.lastCourse = k;
            try { localStorage.setItem(dataKey(), JSON.stringify(userData)); } catch (e) {}
            applyTheme(); RoadCars.fill(); updateLobbyUI(); LiveRank.load(k);
        }
        requestAnimationFrame(() => requestAnimationFrame(() => {
            const o = { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : SLIDE, easing: 'cubic-bezier(.25,.8,.3,1)' };
            canvas.animate([{ transform: `translateX(${dir * 100}%)` }, { transform: 'none' }], o);
            cv.animate([{ transform: 'none' }, { transform: `translateX(${-dir * 100}%)` }], o).onfinish = () => { cv.remove(); pendingTheme = null; };
        }));
    }, 0));
}
function stepCourse(d) { const n = COURSE_KEYS.length; goCourse(COURSE_KEYS[(COURSE_KEYS.indexOf(selectedTheme) + d + n) % n], d); }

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
        if (gameState !== 'LOBBY' || intro || typing(e) || e.repeat || window.Smash && Smash.hold || document.querySelector('.gm:not(.hidden), .adopt-modal:not(.hidden), #gachaModal:not(.hidden)')) return;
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
const PANEL = {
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
        const me = window.Smash && Smash.me, news = hasNewPatch(), story = window.Smash && Smash.inPlaza;   // 마지막 퇴근길은 광장에서 열었을 때만 (launch.md)
        return lkRow({ b: '내 이름', s: me ? '랭킹에 이 이름으로 올라가요' : '랭킹에 이름을 올리려면', fn: 'openNickname(false)', end: esc(me ? me.nick : userData.nickname || (window.Account && Account.on ? '가입, 로그인' : '정하기')) })
            + lkRow({ b: '그래픽', s: '느리면 낮춰 보세요', fn: 'cycleGfx();renderLobbyPanel()', end: GFX[gfxLevel][0] })
            + lkRow({ b: '소리', s: '음악과 효과음', fn: 'toggleMute();renderLobbyPanel()', end: isMuted ? '꺼짐' : '켜짐' })
            + lkRow({ b: '업데이트 소식', s: news ? '새로 바뀐 것이 있어요' : '그동안 바뀐 것', fn: 'openUpdates()', end: news ? '<em>새 소식</em>' : '' })
            + (story ? lkRow({ b: '마지막 퇴근길', s: `이야기, 약 11분. 엔딩 ${Smash.ends.length}/4`, fn: 'Smash.openStory()' }) : '');
    }
};
