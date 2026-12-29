/* 10b-traffic.js — 길마다 차가 나오는 규칙 (12/29 사용자: 맵 특성에 맞게, docs/dev/commute/endless.md 3-8)
   출근길 = 막히는 길: 느리지만 줄지어 막고 빈 칸이 옆으로 옮겨 다님(계속 눌러야 함) + 점프로 못 넘는 버스
   퇴근길 = 지금보다 약 20% 어렵게 + 깜빡이를 켜고 끼어드는 차 / 여행길 = 약 20% 쉽게, 빠르고 한산 + 차선 하나를 막는 캠핑카 줄
   네온 출근길은 21-gaiden.js가 따로
   ⚠️ 무작위는 모두 Road.rnd(길 번호), 시각은 at(길 시계). 여기 숫자·규칙을 바꾸면 TRAIL_VER(10a-ghost.js)를 올리고
      서버 pingpong__cm_doubt도 같은 순서·같은 숫자로 (안 고치면 점검이 빨간불) */
const TRAFFIC = {
    morning: { gap0: 0.8, gap1: 0.36, move: 0.8, bus: 0.2, busAt: 8 },
    evening: { rate: 1.35, cut: 0.22, cutAt: 8 },
    night: { rate: 1.85, vanAt: 10 }
};
const BUS_COLORS = [0x2f6fc4, 0x3d9a50, 0xd8412f], VAN_COLORS = [0xe0733a, 0x3f8f8a, 0x4a78b8, 0xd9a52e];   // 시내버스 파랑·초록·빨강 · 캠핑카 줄 색
const CUT_FROM = -180, CUT_TO = -80;   // 끼어드는 차가 차선을 넘는 구간 (앞쪽 거리 m)
const TRIPLE_GAP_MIN = 0.2, TRIPLE_GAP_MAX = 0.28;   // 3대가 시간차로 올 때 차와 차 사이(초)

const readyTraffic = () => { if (selectedTheme === 'morning') readyBigCar('bus'); if (selectedTheme === 'night') readyBigCar('van'); };   // 출발할 때 (10-destination.js initGame)

// 차 하나. to = 끼어들 차선(없으면 lane 그대로)
function addRoadCar(kind, lane, z0, speed, at, to = lane) {
    const t = Road.pick(BASE_CARS), color = Math.floor(Road.rnd() * 0xffffff), big = kind === 'bus' || kind === 'van';
    const c = createEnemyCar(big ? kind : t.model, kind === 'bus' ? BUS_COLORS[color % 3] : kind === 'van' ? VAN_COLORS[color % 4] : color);
    const e = { meshGroup: c.mesh, width: c.width, length: c.length, speed, passed: false, kind, z0, at, noJump: kind === 'bus' };
    if (to !== lane) { e.cut = [laneCenters[lane], laneCenters[to]]; if (window.CutLamp) CutLamp.add(e, to > lane ? 1 : -1); }
    c.mesh.position.set(laneCenters[lane], 0, z0);   // 바로 뒤 update()가 at 뒤로 온 만큼 옮김
    scene.add(c.mesh); enemies.push(e);
}
// 끼어드는 차의 옆 자리: 거리로만 정해져서 어느 기기에서나 같음 (12-background-update.js가 차를 옮긴 뒤 부름)
function steerRoadCar(e) {
    const k = Math.max(0, Math.min(1, (e.meshGroup.position.z - CUT_FROM) / (CUT_TO - CUT_FROM))), s = k * k * (3 - 2 * k);
    e.meshGroup.position.x = e.cut[0] + (e.cut[1] - e.cut[0]) * s; e.meshGroup.rotation.y = -Math.sign(e.cut[1] - e.cut[0]) * 0.22 * Math.sin(k * Math.PI);
    if (e.lamp) e.lamp(Road.t);
}
// 빈 차선 1개를 남기고 3대가 조금씩 시간차로 (60초부터, 퇴근길·여행길)
function spawnTriple(at) {
    const gapLane = Math.floor(Road.rnd() * NUM_LANES), lanes = Road.shuffle([0, 1, 2, 3].filter(l => l !== gapLane));
    const gapT = TRIPLE_GAP_MIN + Road.rnd() * (TRIPLE_GAP_MAX - TRIPLE_GAP_MIN), step = gapT * Road.speed(at);   // 세 대 모두 같은 속도라 시간차가 유지됨
    lanes.forEach((l, i) => addRoadCar('triple', l, -200 - i * step, 0, at));
    return 2 * gapT + 0.4;   // 패턴이 다 지나갈 때까지 다음 차를 쉬어서 빈 차선이 막히지 않게
}
// 출근길: 한 줄에 2~3대. 빈 칸은 늘 바로 옆으로만 옮겨서 피할 길이 있음
function spawnJam(at) {
    const T = TRAFFIC.morning, was = Road.free; let now = was;
    if (Road.rnd() < T.move) { const d = Road.rnd() < 0.5 ? -1 : 1; now = was + d < 0 || was + d > 3 ? was - d : was + d; }
    const rest = Road.shuffle([0, 1, 2, 3].filter(l => l !== now && l !== was)), n = Road.rnd() < 0.3 + Math.min(at, 60) * 0.01 ? 2 : 1;
    const row = rest.slice(0, now === was ? n + 1 : n); if (now !== was) row.push(was);   // 방금 있던 칸은 꼭 막힘
    const bus = Road.rnd() < T.bus && at >= T.busAt ? Math.floor(Road.rnd() * row.length) : -1;
    row.forEach((l, i) => addRoadCar(i === bus ? 'bus' : 'row', l, -200 - Road.rnd() * 6, 0, at));
    Road.free = now;
    return at < 60 ? T.gap0 - (T.gap0 - T.gap1) * at / 60 : Math.max(0.24, T.gap1 - (at - 60) * 0.003);
}
// at초에 나올 무리 하나 → 다음 무리까지 몇 초
function spawnAt(at) {
    if (selectedTheme === 'morning') return spawnJam(at);
    const T = TRAFFIC[selectedTheme], over = at - 60, v = Road.speed(at);
    let shut = -1;   // 캠핑카가 막은 차선
    if (T.vanAt) {
        if (at >= Road.vanNext) {
            const lane = Math.floor(Road.rnd() * 4), n = 5 + Math.floor(Road.rnd() * 3);
            for (let i = 0; i < n; i++) addRoadCar('van', lane, -200 - i * 0.24 * v, 0, at);
            Road.van = lane; Road.vanEnd = at + n * 0.24; Road.vanNext = Road.vanEnd + 7 + Road.rnd() * 6;
        }
        if (at < Road.vanEnd) shut = Road.van;
    }
    if (over >= 0 && shut < 0 && Road.rnd() < Math.min(0.3, 0.12 + over * 0.004)) return spawnTriple(at);
    const n = shut < 0 && Road.rnd() < (over >= 0 ? Math.min(0.6, 0.45 + over * 0.003) : 0.3) ? 2 : 1, lanes = Road.shuffle([0, 1, 2, 3].filter(l => l !== shut));
    for (let i = 0; i < n; i++) {
        const z = -200 - Road.rnd() * 50, sp = Road.rnd() * 30 - 15; let to = lanes[i];
        if (T.cut && at >= T.cutAt && Road.rnd() < T.cut) { const x = to + (Road.rnd() < 0.5 ? -1 : 1); if (x >= 0 && x <= 3 && x !== lanes[1 - i]) to = x; }
        addRoadCar(to !== lanes[i] ? 'cut' : n === 2 ? 'pair' : 'single', lanes[i], z, sp, at, to);
    }
    return Math.max(0.3, 1.2 - at / 60) / T.rate;   // 갈수록 자주
}
function spawnEnemies() { while (Road.next <= Road.t) Road.next += spawnAt(Road.next); }
