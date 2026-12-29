/* 13-lobby-cinema.js — 첫 화면의 카메라와 지나가는 차
   · 평소 = 달릴 때와 똑같은 차 뒤 시점(누르면 그대로 이어짐) · 차·반려동물 창을 열면 차 둘레를 도는 4컷
   ※ index.html에 적힌 순서대로 불러와야 함 (앞 파일의 변수·함수를 뒤 파일이 씀) */

const FRONT_SPEED = 70, SHEET_SPEED = 22;   // 첫 화면 · 창을 열었을 때(차를 구경하게 천천히)
let lobbySpeed = FRONT_SPEED, frontK = 1;     // frontK: 1 = 달리는 시점, 0 = 4컷
let petTime = 0, lobbyT = 0, lobbyCarKey = '', lobbySheetH = 0, shotIdx = 0, shotT = 0, glanceT0 = 0;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const lobbyLookAt = new THREE.Vector3(0, 1.3, 0);   // 로비 카메라가 마지막으로 보던 곳 (출발 연출 시작점)
const SHOTS = [
    { dur: 7, pose(p) { const a = -0.55 + p * 0.5, r = 8.2; return [V3(Math.sin(a) * r, 2.1 + p * 0.4, -Math.cos(a) * r), V3(0, 1.3, 0)]; } },          // 앞쪽 3/4 로우앵글
    { dur: 6, pose(p) { const m = PetKit.mountPoint(), mx = m.x || 0, y = m.y + 0.55, a = (m.win ? 0.7 : -0.5) + p * 0.6, r = m.puller ? 3.8 : 3.0;                         // 반려동물 클로즈업 (루돌프는 앞쪽 위, 나머지는 뒤쪽 위)
        return [V3(mx + Math.sin(a) * r + 0.4, y + 0.7, m.z + (m.puller ? -Math.cos(a) : Math.cos(a)) * r), V3(mx, y, m.z)]; } },
    { dur: 7, pose(p) { return [V3(7.2, 1.4, 2.6 - p * 5.2), V3(0, 1.1, 0.8 - p * 1.6)]; } },                                                                // 옆에서 나란히
    { dur: 6, pose(p) { const a = 0.35 - p * 0.7; return [V3(Math.sin(a) * 10, 6.5 - p * 1.2, 9.5), V3(0, 0.8, -6)]; } }                                    // 뒤쪽 하이앵글
];
const BLEND = 1.4;
const easeIO = x => x * x * (3 - 2 * x);
const clamp01 = x => Math.max(0, Math.min(1, x));
const clampTo = (x, a, b) => Math.max(a, Math.min(b, x));
function lobbyCut(i, glance) { shotIdx = i; shotT = 0; if (glance) glanceT0 = lobbyT - 5.6; }

function refreshLobbyCar(force) {
    if (gameState !== 'LOBBY') return;
    const car = CAR_DB[currentCarIndex], key = car.id + '|' + userData.pet;
    if (!force && key === lobbyCarKey && player.meshGroup) return;
    lobbyCarKey = key;
    if (player.meshGroup) removeCar(player.meshGroup);
    const pc = TunedCar.make(car);
    player.meshGroup = pc.mesh; player.width = pc.width; player.length = pc.length;
    player.meshGroup.position.set(laneCenters[1], 0, 0);
    scene.add(player.meshGroup);
    PetKit.setLobby(true);
    PetKit.mount(player.meshGroup, car.model, userData.pet);
    Driver.ride(player.meshGroup, car.model);   // 🧑‍✈️ 내 캐릭터 운전석에 (26-driver.js)
}

function updateLobby(dt) {
    lobbyT += dt;
    lobbySpeed += ((appOpen ? SHEET_SPEED : FRONT_SPEED) - lobbySpeed) * Math.min(1, dt * 3);
    const sp = lobbySpeed * dt;
    roadOffset += sp; markersGroup.position.z = roadOffset % 15;
    scrollEnvironment(sp);
    RoadCars.tick(dt, lobbySpeed, !appOpen);
    const car = player.meshGroup; if (!car) return;
    car.position.y = Math.abs(Math.sin(lobbyT * 7)) * 0.015;
    car.rotation.z = Math.sin(lobbyT * 1.3) * 0.006;

    // 패널이 가린 만큼 화면 중심을 위로 올리고, 세로 화면에선 시야각을 넓히거나 카메라를 뒤로 뺌
    const w = container.clientWidth, h = container.clientHeight, sheet = document.getElementById('lobbySheet');
    lobbySheetH += ((appOpen && w < h * 1.1 ? sheet.offsetHeight - 20 : 0) - lobbySheetH) * Math.min(1, dt * 8);
    const aspect = w / (h + lobbySheetH), tanRef = Math.tan(THREE.MathUtils.degToRad(23));
    const vf = Math.min(70, Math.max(42, THREE.MathUtils.radToDeg(2 * Math.atan(tanRef / aspect))));
    const distK = tanRef / (Math.tan(THREE.MathUtils.degToRad(vf / 2)) * aspect);
    shotT += dt;
    if (shotT > SHOTS[shotIdx].dur) { shotT -= SHOTS[shotIdx].dur; shotIdx = (shotIdx + 1) % SHOTS.length; if (shotIdx === 1 && !PetKit.current) shotIdx = 2; }
    const s = SHOTS[shotIdx], [pos, tgt] = s.pose(shotT / s.dur);
    if (shotT > s.dur - BLEND) {
        const nx = (shotIdx + 1) % SHOTS.length, [pb, tb] = SHOTS[nx === 1 && !PetKit.current ? 2 : nx].pose(0), k = easeIO((shotT - (s.dur - BLEND)) / BLEND);
        pos.lerp(pb, k); tgt.lerp(tb, k);
    }
    pos.sub(tgt).multiplyScalar(distK).add(tgt);
    // 달리는 시점과 섞기 (위 두 점은 차 기준)
    frontK += clampTo((appOpen ? 0 : 1) - frontK, -dt * 1.8, dt * 1.8);
    const e = easeIO(frontK), fx = car.position.x * 0.8 - car.position.x;
    pos.lerp(V3(fx, 8, 12), e); tgt.lerp(V3(fx, 0, -20), e);
    camera.fov = vf + (BASE_FOV - vf) * e; camera.aspect = aspect;
    if (lobbySheetH > 0.5) camera.setViewOffset(w, h + lobbySheetH, 0, lobbySheetH, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix();

    // 반려동물: 평소엔 레이싱 때와 같은 방향, 9초마다 약 2초 동안 카메라를 슬쩍 봄 (앞에서 끄는 루돌프는 고삐가 꼬이지 않게 정면 유지)
    const pet = PetKit.current;
    if (pet && !pet.def.puller && !appOpen) pet.holder.rotation.y *= Math.max(0, 1 - dt * 3);   // 달리는 시점에선 앞을 봄
    else if (pet && !pet.def.puller) {
        const m = PetKit.mountPoint();
        const toCam = Math.atan2(pos.x - (m.x || 0), pos.z - m.z);
        let target;
        if (m.win) target = PetKit.turn(clampTo(toCam < -Math.PI / 2 ? toCam + 2 * Math.PI : toCam, -0.2, 3.4));   // 창밖으로 얼굴을 내밀면 늘 카메라를 봄 (차 안쪽으로는 안 돌림)
        else {
            const want = toCam - (pet.def.faceSign > 0 ? 0 : Math.PI);
            const cyc = ((lobbyT - glanceT0) % 9 + 9) % 9;
            const g = easeIO(clamp01((cyc - 6) / 0.6)) * (1 - easeIO(clamp01((cyc - 8.1) / 0.6)));
            target = Math.atan2(Math.sin(want), Math.cos(want)) * g;
        }
        pet.holder.rotation.y += (target - pet.holder.rotation.y) * Math.min(1, dt * 3);
    }
    camera.position.copy(pos).add(car.position);
    camera.lookAt(tgt.add(car.position));
    lobbyLookAt.copy(tgt);   // 출발 연출이 이어받을 시선
}

/* 옆 차선으로 지나가는 차 (첫 화면에서만, 부딪히지 않음). 출발하면 남은 차는 GO 전에 모두 지나감. 네온 출근길은 따로 된 차라 없음 */
const RoadCars = (function () {
    let list = [], next = 0;
    function add(z) {
        const lanes = [0, 2, 3].filter(l => !list.some(c => c.lane === l && Math.abs(c.o.position.z - z) < 40)); if (!lanes.length) return;
        const lane = lanes[Math.floor(Math.random() * lanes.length)], c = createEnemyCar(BASE_CARS[Math.floor(Math.random() * BASE_CARS.length)].model, Math.random() * 0xffffff);
        c.mesh.position.set(laneCenters[lane], 0, z); scene.add(c.mesh);
        list.push({ o: c.mesh, lane, width: c.width, length: c.length, speed: 28 + Math.random() * 12 });
    }
    const api = {
        clear() { list.forEach(c => removeCar(c.o)); list = []; next = 0; },
        fill() { api.clear(); if (selectedTheme !== 'gaiden') [-55, -110, -165].forEach(add); next = 1.2; },
        tick(dt, v, more) {
            list = list.filter(c => { c.o.position.z += (v - c.speed) * dt; if (c.o.position.z > 20) { removeCar(c.o); return false; } return true; });
            if (more && selectedTheme !== 'gaiden' && (next -= dt) < 0) { next = 1.4 + Math.random() * 1.2; add(-200); }
        },
        // 출발하면(k 0→1) 남은 차는 모두 옆으로 지나가고 GO부터는 길 번호대로 나오는 차만 (빈 차선은 늘 내 차선)
        pass(k) { list.forEach(c => { const z = c.o.position.z; if (c.z0 == null) { c.z0 = z; c.a = Math.min(1, 58 / (24 - z)); } c.o.position.z = c.z0 + (24 - c.z0) * (c.a * k + (1 - c.a) * k * k); c.o.visible = c.o.position.z < 20; }); }
    };
    return api;
})();
