/* 06c-road-mix.js — 길 배경이 똑같이 되풀이되지 않게 (docs/dev/commute/hi-look.md '길 토막 섞기')
   배경 900m(06-scene.js ROAD_Z0 ~ 50)를 75m 토막 12개로 나눠 두고, 달리는 동안 다음에 올 토막을 그때그때 골라 앞에 이어 붙임.
   지금 보이는 토막은 다시 안 고르고, 지난번에 바로 뒤에 왔던 토막도 피함. 화면에 드는 토막만 그림.
   보기만 하는 것(판정·장애물·신호등 자리와 상관없음). */
const RoadMix = (function () {
    const SEG = 75, N = 12, LEN = SEG * N, SLOTS = 8;
    /* base = 가장 가까운 토막의 앞쪽 끝(토막 a = base-75(a+1) ~ base-75a) · far = 어디까지 보이나(안개 끝)
       pair = 짝수 토막은 짝수 자리에만 (가로등이 30m마다라 75m씩 밀리면 좌우가 뒤바뀌므로) */
    return function ({ base, far, near = 50, pair = false }) {
        const Z0 = base - LEN, at = new Map(), after = new Array(N).fill(-1), items = Array.from({ length: N }, () => []);
        const norm = z => ((z - Z0) % LEN + LEN) % LEN + Z0, blockOf = z => Math.min(N - 1, Math.max(0, Math.ceil((base - norm(z)) / SEG) - 1));
        let S = 0;
        function pick(k) {
            const used = new Set(at.values()), prev = at.get(k - 1);
            let list = []; for (let a = 0; a < N; a++) if (!used.has(a) && (!pair || (a - k) % 2 === 0)) list.push(a);
            if (prev !== undefined && list.length > 1) list = list.filter(a => a !== after[prev]);
            const a = list[Math.floor(Math.random() * list.length)]; if (prev !== undefined) after[prev] = a;
            return a;
        }
        const place = (it, k, a) => { const o = it.o; if (it.z !== undefined) { o.position.z = k === null ? 9999 : it.z + S + SEG * (a - k); return; } o.visible = k !== null; if (k !== null) o.position.z = S + SEG * (a - k); };
        const mix = {
            LEN, Z0, norm, blockOf, edge: 0, src: new Float32Array(SLOTS),   // 땅 셰이더용: 첫 자리의 앞쪽 끝, 자리마다 밀린 거리
            get S() { return S; },
            // 토막마다 물건 하나씩(12개). 원래 자리가 토막 안에 있으면 됨. vary = 셰이더에 position.y로 '몇 번째 모습'을 넘김
            add(list, vary) { list.forEach((o, a) => { items[a].push({ o, vary }); o.visible = false; }); mix.move(0); },
            // 따로 흐르는 물건(불빛·글자가 바뀌는 것): 자기 토막을 따라다니고, 안 보일 때는 멀리 치움
            ride(o) { const z = norm(o.position.z); items[blockOf(z)].push({ o, z }); mix.move(0); },
            move(dist) {
                S += dist;
                const k0 = Math.floor((S + base - near) / SEG), k1 = Math.min(k0 + SLOTS - 1, Math.ceil((S + base + far) / SEG) - 1);
                at.forEach((a, k) => { if (k < k0) { at.delete(k); items[a].forEach(it => place(it, null)); } });
                for (let k = k0; k <= k1; k++) if (!at.has(k)) { const a = pick(k); at.set(k, a); items[a].forEach(it => { if (it.vary) it.o.position.y = Math.floor(Math.random() * 8); }); }
                at.forEach((a, k) => items[a].forEach(it => place(it, k, a)));
                mix.edge = S + base - SEG * k0;
                for (let j = 0; j < SLOTS; j++) { const k = Math.min(k0 + j, k1); mix.src[j] = S + SEG * (at.get(k) - k); }
            },
            all: () => items.flat().map(it => it.o), order: () => [...at.keys()].sort((a, b) => a - b).map(k => at.get(k)),
        };
        return mix;
    };
})();
