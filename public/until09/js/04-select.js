/* 04-select.js — 로비에서 차·반려동물·길 고르기 + 반려동물 입양·이름
   ※ index.html에 적힌 순서대로 불러와야 함 (앞 파일의 변수·함수를 뒤 파일이 씀) */

function selectCar(i) {
    if (!userData.ownedCars.includes(CAR_DB[i].id)) return;   // 잠긴 차량은 선택·미리보기 불가
    currentCarIndex = i; updateLobbyUI(); lobbyCut(0);
}
function selectPet(id) {
    if (!userData.pets.includes(id)) return;                   // 입양 전 반려동물은 선택·미리보기 불가
    if (userData.pet === id) {                                 // 함께 달리는 반려동물을 한 번 더 누르면 내리기
        hidePetBubble(); userData.pet = null; saveData(); lobbyCut(0);
        if (window.Smash) Smash.pet('ride', null);
        showToast('반려동물 없이 달려요'); return;
    }
    userData.pet = id; saveData(); lobbyCut(1, true);
    if (window.Smash) Smash.pet('ride', id);   // 🏓 서버에도 (태운 반려동물 = 함께 달린 시간)
    setTimeout(() => petSay('hello', true), 500);
}
function prevCar() {}
function nextCar() {}
let pendingTheme = null;   // 길이 바뀌는 중 (03b-front.js goCourse)
function selectTheme(theme) { goCourse(theme); }
function lobbyFade(fn) {
    const f = document.getElementById('lobbyFade');
    f.classList.add('on');
    setTimeout(() => { fn(); f.classList.remove('on'); }, 280);
}

// ---- 반려동물 입양 ----
let adoptArm = null, adoptArmTimer = null, adoptingId = null;
// 함께한 시간 표기: 59초 / 12분 5초 / 1시간 12분 5초 (0인 단위는 생략: 3분 / 1시간 5초)
function fmtPetTime(sec) {
    sec = Math.floor(sec || 0);
    if (sec < 60) return sec + '초';
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return [h ? h + '시간' : '', m ? m + '분' : '', s ? s + '초' : ''].filter(Boolean).join(' ');
}
// 받침에 따라 '을/를'
const josaRul = name => name + ((name.charCodeAt(name.length - 1) - 0xAC00) % 28 ? '을' : '를');
function petDisplayName(id) { const p = PET_INFO.find(x => x.id === id); return (userData.petNames && userData.petNames[id]) || (p ? p.species : ''); }
function adoptPet(id) {
    const p = PET_INFO.find(x => x.id === id);
    if (!p || userData.pets.includes(id)) return;
    if (!window.Smash || !Smash.acct) { if (window.Account && Account.on) Account.open('signup', '가입하면 반려동물을 입양할 수 있어요'); else showToast('🏓 탁구에 로그인하면 입양할 수 있어요'); return; }   // 손님은 웰시코기만
    const price = p.met() ? p.price : p.direct;
    if (userData.credits < price) { showToast(`코인이 부족해요! (🪙 ${price} 필요)`); return; }
    if (adoptArm !== id) {                 // 실수로 누르지 않도록 한 번 더 확인
        adoptArm = id; clearTimeout(adoptArmTimer);
        adoptArmTimer = setTimeout(() => { adoptArm = null; renderLobbyPanel(); }, 3000);
        renderLobbyPanel(); return;
    }
    adoptArm = null; clearTimeout(adoptArmTimer);
    if (adoptBusy) return;
    adoptBusy = true;
    // 🏓 탁구 코인으로 서버가 입양 (값도 서버가 조건을 보고 정함) → 받은 차·반려동물·코인으로 바뀜
    Smash.adopt(id).then(r => {
        adoptBusy = false;
        if (!r || r.status !== 'ok') {
            showToast(r && r.status === 'coins' ? `코인이 부족해요! (🪙 ${r.price} 필요)` : '입양하지 못했어요. 다시 눌러 주세요');
            renderLobbyPanel(); return;
        }
        userData.pet = id;
        saveData();
        adoptingId = id; renamingPet = false;
        document.getElementById('adoptTitle').textContent = `${josaRul(p.species)} 데려왔어요`;
        document.getElementById('adoptText').textContent = '오늘부터 같이 달려요. 이름을 지어 주세요.';
        document.getElementById('adoptOk').textContent = '이 이름으로 할래요'; document.getElementById('adoptPic').style.backgroundImage = `url(img/pets/${id}.jpg)`;
        document.getElementById('adoptCancel').classList.add('hidden');   // 입양 땐 꼭 이름을 지음
        const inp = document.getElementById('adoptName'); inp.value = p.species;
        document.getElementById('adoptErr').textContent = '';
        document.getElementById('adoptModal').classList.remove('hidden');
        lobbyCut(1, true);
        if (navigator.vibrate) try { navigator.vibrate([30, 30, 60]); } catch (e) {}
    });
}
let adoptBusy = false;
function confirmAdoptName() {
    const r = checkName(document.getElementById('adoptName').value);
    if (!r.ok) { document.getElementById('adoptErr').textContent = r.msg; return; }
    const id = adoptingId, wasRename = renamingPet;
    if (id) userData.petNames[id] = r.name;
    if (id && window.Smash) Smash.pet('name', id, r.name);   // 🏓 서버에도
    adoptingId = null; renamingPet = false;
    document.getElementById('adoptModal').classList.add('hidden');
    saveData(); updateLobbyUI();
    if (wasRename) {
        if (id === userData.pet) setTimeout(() => petSay('hello', true), 400);   // 태우고 있는 반려동물이면 인사
        return;
    }
    setTimeout(() => petSay('hello', true), 600);
}
// ---- 보유 반려동물 이름 바꾸기 (✏️) : 입양 때 쓰는 이름 짓기 창을 그대로 사용 ----
let renamingPet = false, renameHintPet = null;
function renamePet(id) {
    if (!userData.pets.includes(id)) return;
    const p = PET_INFO.find(x => x.id === id);
    adoptingId = id; renamingPet = true;
    const h = document.getElementById('renameHint'); if (h) h.remove();
    document.getElementById('adoptTitle').textContent = `${p.species} 이름 바꾸기`;
    document.getElementById('adoptText').textContent = '새 이름을 적어 주세요.';
    document.getElementById('adoptOk').textContent = '이 이름으로 바꿀래요'; document.getElementById('adoptPic').style.backgroundImage = `url(img/pets/${id}.jpg)`;
    document.getElementById('adoptCancel').classList.remove('hidden');
    const inp = document.getElementById('adoptName'); inp.value = petDisplayName(id);
    document.getElementById('adoptErr').textContent = '';
    document.getElementById('adoptModal').classList.remove('hidden');
}
function closeAdoptModal() {
    if (!renamingPet) return;   // 입양 직후 이름 짓기는 닫을 수 없음
    adoptingId = null; renamingPet = false;
    document.getElementById('adoptModal').classList.add('hidden');
}
document.getElementById('adoptName').addEventListener('keydown', e => { if (e.key === 'Enter') confirmAdoptName(); });

// 정식 버전 가격



