/* 07-car-models.js — 차량 3D 모델
   ※ index.html에 적힌 순서대로 불러와야 함 (앞 파일의 변수·함수를 뒤 파일이 씀) */

/* ==========================================
   차량 모델 (앞 = -z, 뒤 = +z)
   차종별 템플릿을 한 번 만들고 복제해서 사용 (지오메트리 공유)
   ========================================== */
const CARMAT = {
    glass:  new THREE.MeshStandardMaterial({ color: 0x1c2a38, metalness: 0.6, roughness: 0.15 }),
    tire:   new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 }),
    rim:    new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.9, roughness: 0.25 }),
    darkRim:new THREE.MeshStandardMaterial({ color: 0x2a2a2e, metalness: 0.7, roughness: 0.3 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xe6e6e6, metalness: 1.0, roughness: 0.15 }),
    gold:   new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 1.0, roughness: 0.25 }),
    black:  new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6 }),
    plastic:new THREE.MeshStandardMaterial({ color: 0x2b2d31, roughness: 0.8 }),
    seat:   new THREE.MeshStandardMaterial({ color: 0x5a2e1a, roughness: 0.7 }),
    white:  new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.4 }),
    head:   new THREE.MeshBasicMaterial({ color: 0xfff6d5 }),
    tail:   new THREE.MeshBasicMaterial({ color: 0xff2a2a }),
    plate:  new THREE.MeshStandardMaterial({ color: 0xf0f0f0 }),
    neonPurple: new THREE.MeshBasicMaterial({ color: 0xc084fc, transparent: true, opacity: 0.55, depthWrite: false }),
    neonCyan:   new THREE.MeshBasicMaterial({ color: 0x22d3ee }),
    neonCyanGlow: new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.45, depthWrite: false }),
    orange: new THREE.MeshBasicMaterial({ color: 0xff9a1f })
};
const PAINT_PLACEHOLDER = new THREE.MeshStandardMaterial({ color: 0xffffff });
const ACCENT_PLACEHOLDER = new THREE.MeshStandardMaterial({ color: 0xffffff });

// bw/bl/bh: 차체 폭/길이/높이, cy: 차체 중심 높이, wr: 바퀴 반지름 (충돌 판정은 bw·bl 사용)
const CAR_SPECS = {
    roadster: { bw:2.3, bl:4.4, bh:0.55, cy:0.62, wr:0.38 },
    santafe:  { bw:2.6, bl:4.9, bh:1.1,  cy:1.0,  wr:0.52 },
    pony:     { bw:2.1, bl:3.9, bh:0.75, cy:0.72, wr:0.36 },
    sonata:   { bw:2.5, bl:5.0, bh:0.5,  cy:0.55, wr:0.42 },
    grandeur: { bw:2.5, bl:5.4, bh:0.72, cy:0.76, wr:0.43 },
    sleigh:   { bw:2.3, bl:4.6, bh:0.65, cy:0.68, wr:0.38 }
};

// 🎄 공용 루돌프 3D 모델 (얼굴 = +z, 발바닥 = y 0)
// 썰매 앞(harness: true, pose: 'run')과 반려동물 루돌프(harness: false, pose: 'sit')가 같은 모양을 공유
function buildRudolphModel(opts = {}) {
    const matFn = opts.matFn || ((hex, rough = 0.65, metal = 0) => new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal }));
    const harness = !!opts.harness;
    const pose = opts.pose || (harness ? 'run' : 'sit');
    const FUR = matFn(0xc8844c, 0.75);
    const CREAM = matFn(0xf5e8cf, 0.78);
    const HOOF = matFn(0x4b2e1b, 0.65);
    const ANTLER = matFn(0xb99164, 0.7);
    const RED = matFn(0xcc2222, 0.55);
    const GOLD = matFn(0xf0c040, 0.3, 0.65);
    const NOSE = opts.matFn
        ? matFn(0xe62222, 0.25)
        : new THREE.MeshStandardMaterial({ color: 0xe62222, emissive: 0xaa1111, emissiveIntensity: 0.7, roughness: 0.25 });
    const EYE_MAT = matFn(0x1b1518, 0.2);
    const SHINE_MAT = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const BLUSH_MAT = new THREE.MeshBasicMaterial({ color: 0xff8fa3, transparent: true, opacity: 0.55, depthWrite: false });

    const sph = (parent, r, mat, x, y, z, sx = 1, sy = 1, sz = 1) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat);
        m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true; parent.add(m); return m;
    };
    const root = new THREE.Group(); root.name = 'rudolphRoot';
    const bodyGrp = new THREE.Group(); bodyGrp.name = 'rudolphBody';
    bodyGrp.position.y = pose === 'sit' ? 0.30 : 0.38;
    root.add(bodyGrp);

    // 몸통 + 크림색 배
    sph(bodyGrp, 0.25, FUR, 0, 0, 0, 0.92, 0.88, 1.24);
    sph(bodyGrp, 0.20, CREAM, 0, -0.05, 0.08, 0.78, 0.74, 1.0);

    // 꼬리 (위로 쫑긋)
    const tailPivot = new THREE.Group(); tailPivot.name = 'rudolphTail';
    tailPivot.position.set(0, 0.12, -0.29); bodyGrp.add(tailPivot);
    const tailM = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.19, 8), FUR);
    tailM.position.set(0, 0.06, -0.04); tailM.rotation.x = -0.65; tailM.castShadow = true; tailPivot.add(tailM);
    const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), CREAM);
    tailTip.position.set(0, 0.02, -0.01); tailPivot.add(tailTip);

    // 다리 4개
    const makeLeg = (name, x, y, z, len = 0.28) => {
        const pv = new THREE.Group(); pv.name = name; pv.position.set(x, y, z); bodyGrp.add(pv);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.055, len, 8), FUR);
        leg.position.y = -len * 0.5; leg.castShadow = true; pv.add(leg);
        const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.075, 8), HOOF);
        hoof.position.y = -len + 0.02; hoof.castShadow = true; pv.add(hoof);
        return pv;
    };
    let fl, fr, bl, br;
    if (pose === 'sit') {
        fl = makeLeg('rudolphFL', -0.11, -0.04, 0.14, 0.24);
        fr = makeLeg('rudolphFR',  0.11, -0.04, 0.14, 0.24);
        bl = makeLeg('rudolphBL', -0.20, -0.10, -0.08, 0.20);
        br = makeLeg('rudolphBR',  0.20, -0.10, -0.08, 0.20);
        bl.rotation.x = -1.25; bl.rotation.z = 0.18;
        br.rotation.x = -1.25; br.rotation.z = -0.18;
    } else {
        fl = makeLeg('rudolphFL', -0.11, -0.06, 0.18, 0.30);
        fr = makeLeg('rudolphFR',  0.11, -0.06, 0.18, 0.30);
        bl = makeLeg('rudolphBL', -0.12, -0.06, -0.18, 0.30);
        br = makeLeg('rudolphBR',  0.12, -0.06, -0.18, 0.30);
    }

    // 빨간 목도리 / 썰매 하네스 + 황금 방울
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.048, 8, 18), RED);
    collar.rotation.x = Math.PI / 2 - 0.18; collar.position.set(0, 0.16, 0.16); collar.castShadow = true; bodyGrp.add(collar);
    if (harness) {
        // 몸통 감싸는 빨간+금색 썰매 하네스
        const belt = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.032, 8, 18), RED);
        belt.position.set(0, 0.01, -0.01); belt.scale.set(0.95, 0.90, 1); bodyGrp.add(belt);
        const trim = new THREE.Mesh(new THREE.TorusGeometry(0.245, 0.012, 6, 18), GOLD);
        trim.position.set(0, 0.01, -0.01); trim.scale.set(0.96, 0.91, 1); bodyGrp.add(trim);
        [-1, 1].forEach(sd => {
            const strap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.045, 0.24), RED);
            strap.position.set(sd * 0.20, 0.08, 0.08); strap.rotation.x = -0.35; bodyGrp.add(strap);
            const stud = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), GOLD);
            stud.position.set(sd * 0.23, 0.03, -0.01); bodyGrp.add(stud);
        });
    } else {
        // 반려동물용: 옆으로 늘어진 목도리 끝자락
        const tailScarf = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.22, 0.045), RED);
        tailScarf.position.set(0.11, 0.02, 0.27); tailScarf.rotation.z = 0.14; tailScarf.rotation.x = -0.18;
        tailScarf.castShadow = true; bodyGrp.add(tailScarf);
    }
    const bell = sph(bodyGrp, 0.068, GOLD, 0, 0.08, 0.30);
    bell.userData.noOutline = true;
    const bellSlit = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.018, 0.02), HOOF);
    bellSlit.position.set(0, 0.05, 0.36); bellSlit.userData.noOutline = true; bodyGrp.add(bellSlit);

    // 머리
    const head = new THREE.Group(); head.name = 'rudolphHead';
    head.position.set(0, 0.38, 0.19); bodyGrp.add(head);
    sph(head, 0.27, FUR, 0, 0, 0, 1.06, 0.96, 1.02);
    sph(head, 0.13, CREAM, 0, -0.075, 0.21, 1.24, 0.84, 0.86);   // 주둥이

    // 반짝이는 빨간 코
    const nose = sph(head, 0.068, NOSE, 0, -0.025, 0.325, 1.12, 0.96, 0.92);
    nose.name = 'rudolphNose';
    const noseShine = sph(head, 0.02, SHINE_MAT, 0.022, 0.0, 0.382);
    noseShine.castShadow = false; noseShine.userData.noOutline = true;

    // 미소
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.01, 6, 12, Math.PI), EYE_MAT);
    smile.rotation.z = Math.PI; smile.position.set(0, -0.10, 0.305); smile.userData.noOutline = true; head.add(smile);

    // 눈 + 볼터치 (반려동물용 눈/감은 눈 지원)
    const openEyes = new THREE.Group(), shutEyes = new THREE.Group();
    head.add(openEyes); head.add(shutEyes); shutEyes.visible = false;
    if (opts.eyeFn) {
        opts.eyeFn(openEyes, -0.125, 0.035, 0.225, 0.054);
        opts.eyeFn(openEyes,  0.125, 0.035, 0.225, 0.054);
    } else {
        [-1, 1].forEach(sd => {
            sph(openEyes, 0.054, EYE_MAT, sd * 0.125, 0.035, 0.225, 1, 1.1, 0.72);
            const sh = sph(openEyes, 0.019, SHINE_MAT, sd * 0.125 + 0.016, 0.055, 0.26);
            sh.castShadow = false; sh.userData.noOutline = true;
        });
    }
    if (opts.closedEyeFn) {
        opts.closedEyeFn(shutEyes, -0.125, 0.03, 0.255, 0.042);
        opts.closedEyeFn(shutEyes,  0.125, 0.03, 0.255, 0.042);
    }
    if (opts.blushFn) {
        opts.blushFn(head, -0.20, -0.06, 0.185, 0.055);
        opts.blushFn(head,  0.20, -0.06, 0.185, 0.055);
    } else {
        [-1, 1].forEach(sd => {
            const bl2 = sph(head, 0.055, BLUSH_MAT, sd * 0.20, -0.06, 0.185, 1, 0.62, 0.25);
            bl2.castShadow = false; bl2.userData.noOutline = true;
        });
    }

    // 귀 2개
    const ears = [-1, 1].map(sd => {
        const pv = new THREE.Group(); pv.position.set(sd * 0.22, 0.14, -0.02); pv.rotation.z = -sd * 0.92; pv.rotation.y = sd * 0.2; head.add(pv);
        const e = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 8), FUR); e.scale.set(1, 1, 0.55); e.position.y = 0.11; e.castShadow = true; pv.add(e);
        const inn = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.16, 8), CREAM); inn.scale.set(1, 1, 0.5); inn.position.set(0, 0.10, 0.025); inn.userData.noOutline = true; pv.add(inn);
        return pv;
    });

    // 가지 친 사슴 뿔 2개
    [-1, 1].forEach(sd => {
        const ant = new THREE.Group(); ant.position.set(sd * 0.105, 0.22, 0.01); ant.rotation.z = -sd * 0.26; head.add(ant);
        const main = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, 0.26, 7), ANTLER);
        main.position.y = 0.12; main.castShadow = true; ant.add(main);
        const tip = sph(ant, 0.026, ANTLER, 0, 0.25, 0); tip.userData.noOutline = true;
        const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.12, 7), ANTLER);
        b1.position.set(sd * 0.04, 0.14, 0.035); b1.rotation.z = -sd * 0.65; b1.rotation.x = 0.35; b1.castShadow = true; ant.add(b1);
        const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.022, 0.11, 7), ANTLER);
        b2.position.set(-sd * 0.035, 0.19, 0.02); b2.rotation.z = sd * 0.6; b2.castShadow = true; ant.add(b2);
    });

    return { root, bodyGrp, head, openEyes, shutEyes, ears, tailPivot, legs: { fl, fr, bl, br }, nose };
}

// 🛷 루돌프 눈썰매 3D 템플릿 (앞 = -z, 뒤 = +z)
function buildSleighTemplate() {
    const car = new THREE.Group();
    const s = CAR_SPECS.sleigh;
    const paint = PAINT_PLACEHOLDER;
    const darkRed = new THREE.MeshStandardMaterial({ color: 0x841616, roughness: 0.45, metalness: 0.15 });
    const seatRed = new THREE.MeshStandardMaterial({ color: 0x992222, roughness: 0.7 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xf6cb52, emissive: 0x5c3e08, emissiveIntensity: 0.35, metalness: 0.45, roughness: 0.32 });
    const sackMat = new THREE.MeshStandardMaterial({ color: 0xb08252, roughness: 0.85 });
    const giftRed = new THREE.MeshStandardMaterial({ color: 0xd92b2b, roughness: 0.45 });
    const giftGreen = new THREE.MeshStandardMaterial({ color: 0x2e7d47, roughness: 0.45 });
    const giftCream = new THREE.MeshStandardMaterial({ color: 0xf6ebd6, roughness: 0.5 });

    // 1) 금색 썰매 날 (양쪽 러너 + 기둥)
    [-1, 1].forEach(sd => {
        const x = sd * 0.88;
        const curve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(x, 0.48, -1.20),
            new THREE.Vector3(x, 0.14, -1.02),
            new THREE.Vector3(x, 0.08, -0.50),
            new THREE.Vector3(x, 0.08,  1.65),
            new THREE.Vector3(x, 0.24,  2.08)
        ]);
        const runner = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.055, 8, false), goldMat);
        runner.castShadow = true; car.add(runner);
        // 앞 말림 장식 볼
        const curl = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), goldMat);
        curl.position.set(x, 0.50, -1.20); car.add(curl);
        // 러너 ↔ 썰매 바닥 기둥 3개
        [-0.55, 0.45, 1.45].forEach(z => {
            const st = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.44, 8), goldMat);
            st.position.set(x, 0.30, z); st.castShadow = true; car.add(st);
        });
    });

    // 2) 곡선형 빨간 썰매 옆판 2개 (Shape → ExtrudeGeometry)
    // Shape x = +z(뒤로), Shape y = +y(위로) → rotation.y = -Math.PI/2 로 배치
    const sideShape = new THREE.Shape();
    sideShape.moveTo(-0.85, 0.46);
    sideShape.lineTo(1.75, 0.46);
    sideShape.quadraticCurveTo(2.02, 0.55, 2.02, 1.38);   // 뒤쪽 올라가는 곡선
    sideShape.quadraticCurveTo(1.88, 1.46, 1.65, 1.32);   // 뒤쪽 윗선
    sideShape.lineTo(0.85, 1.24);
    sideShape.quadraticCurveTo(0.50, 0.82, -0.15, 0.82);  // 운전석 파임
    sideShape.quadraticCurveTo(-0.55, 0.85, -0.78, 1.22); // 앞 대시보드 곡선
    sideShape.quadraticCurveTo(-1.02, 1.22, -0.98, 0.90); // 앞 코
    sideShape.quadraticCurveTo(-0.95, 0.55, -0.85, 0.46);
    const sideGeo = new THREE.ExtrudeGeometry(sideShape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2 });
    sideGeo.rotateY(-Math.PI / 2);
    [-1, 1].forEach(sd => {
        const panel = new THREE.Mesh(sideGeo, paint);
        panel.position.set(sd * 0.92 + (sd < 0 ? 0.14 : 0), 0, 0);
        panel.castShadow = true; car.add(panel);
        // 금색 윗선 테두리 튜브
        const rimCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(sd * 0.92, 1.22, -0.82),
            new THREE.Vector3(sd * 0.92, 0.86, -0.20),
            new THREE.Vector3(sd * 0.92, 0.88,  0.42),
            new THREE.Vector3(sd * 0.92, 1.26,  0.90),
            new THREE.Vector3(sd * 0.92, 1.38,  1.96)
        ]);
        const rim = new THREE.Mesh(new THREE.TubeGeometry(rimCurve, 20, 0.055, 8, false), goldMat);
        car.add(rim);
    });

    // 3) 썰매 바닥 · 앞 대시보드 · 뒷판 · 가죽 좌석
    const box = (w, h, d, mat, x, y, z) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z); m.castShadow = true; car.add(m); return m;
    };
    box(1.76, 0.14, 2.65, darkRed, 0, 0.50, 0.48);        // 바닥
    box(1.78, 0.72, 0.18, paint, 0, 0.84, -0.84);         // 앞판
    const frontRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.94, 12), paint);
    frontRoll.rotation.z = Math.PI / 2; frontRoll.position.set(0, 1.20, -0.84); car.add(frontRoll);
    const frontTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.02, 10), goldMat);
    frontTrim.rotation.z = Math.PI / 2; frontTrim.position.set(0, 1.28, -0.84); car.add(frontTrim);
    box(1.78, 0.86, 0.18, paint, 0, 0.92, 1.86);          // 뒷판
    const rearTrim = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.02, 10), goldMat);
    rearTrim.rotation.z = Math.PI / 2; rearTrim.position.set(0, 1.39, 1.94); car.add(rearTrim);

    // 운전석 쿠션 + 등받이
    box(1.52, 0.24, 0.68, seatRed, 0, 0.66, 0.18);
    box(1.52, 0.56, 0.18, seatRed, 0, 0.94, 0.54);

    // 4) 뒤칸 선물 상자 + 산타 보따리 (오른쪽 앞 선물 위는 반려동물 탑승 자리 y=1.38)
    const addGift = (w, h, d, bodyM, ribM, x, y, z, ry = 0) => {
        const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry;
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyM); b.castShadow = true; g.add(b);
        g.add(new THREE.Mesh(new THREE.BoxGeometry(w + 0.03, h + 0.02, d * 0.22), ribM));
        g.add(new THREE.Mesh(new THREE.BoxGeometry(w * 0.22, h + 0.02, d + 0.03), ribM));
        car.add(g);
    };
    addGift(0.56, 0.52, 0.56, giftRed,   goldMat, -0.02, 1.22, 1.44, 0.08);
    addGift(0.48, 0.44, 0.48, giftCream, giftRed, -0.44, 1.06, 1.04, -0.14);
    addGift(0.62, 0.52, 0.62, giftGreen, goldMat,  0.42, 1.12, 1.18, 0);     // 윗면 y = 1.38 (반려동물 자리!)
    // 갈색 산타 보따리
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), sackMat);
    sack.scale.set(1.0, 1.15, 0.95); sack.position.set(-0.46, 1.24, 1.50); sack.castShadow = true; car.add(sack);
    const sackTop = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.28, 8), sackMat);
    sackTop.rotation.x = Math.PI; sackTop.position.set(-0.46, 1.66, 1.50); car.add(sackTop);
    const sackTie = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 6, 12), giftRed);
    sackTie.rotation.x = Math.PI / 2; sackTie.position.set(-0.46, 1.56, 1.50); car.add(sackTie);

    // 5) 금색 썰매 채 (썰매 앞 ↔ 루돌프 하네스)
    [-1, 1].forEach(sd => {
        const shaftCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(sd * 0.66, 0.78, -0.82),
            new THREE.Vector3(sd * 0.54, 0.64, -1.42),
            new THREE.Vector3(sd * 0.34, 0.62, -1.98)
        ]);
        const shaft = new THREE.Mesh(new THREE.TubeGeometry(shaftCurve, 12, 0.032, 7, false), goldMat);
        shaft.castShadow = true; car.add(shaft);
    });

    // 6) 앞에서 끄는 루돌프 (반려동물 루돌프와 같은 모델!)
    const rud = buildRudolphModel({ harness: true, pose: 'run' });
    rud.root.scale.setScalar(1.32);
    rud.root.rotation.y = Math.PI;          // 앞(-z)을 바라봄
    rud.root.position.set(0, 0.08, -2.02);
    car.add(rud.root);
    // 빨간 코 빛 번짐
    if (typeof glowSprite === 'function') {
        const ng = glowSprite(0xff3030, 1.1);
        ng.position.set(0, 1.0, -2.72);
        car.add(ng);
    }

    return { mesh: car, width: s.bw, length: s.bl };
}

// 🛷 루돌프 눈썰매 달리기·활강 애니메이션 (14-race-intro.js gameLoop에서 호출)
function animateSleigh(carMesh, t, speed, isJumping, isGliding) {
    if (!carMesh) return;
    let rig = carMesh.userData._sleighRig;
    if (rig === undefined) {
        const root = carMesh.getObjectByName('rudolphRoot');
        rig = root ? {
            root,
            body: root.getObjectByName('rudolphBody'),
            head: root.getObjectByName('rudolphHead'),
            tail: root.getObjectByName('rudolphTail'),
            fl: root.getObjectByName('rudolphFL'),
            fr: root.getObjectByName('rudolphFR'),
            bl: root.getObjectByName('rudolphBL'),
            br: root.getObjectByName('rudolphBR')
        } : null;
        carMesh.userData._sleighRig = rig;
    }
    if (!rig) return;
    const moving = speed > 5 || isJumping;
    const ph = t * (isGliding ? 9.5 : moving ? 14.5 : 2.2);
    if (isGliding) {
        // 하늘을 나는 포즈: 앞다리 앞으로 쭉, 뒷다리 뒤로 쭉 + 부드러운 파도
        const sw = Math.sin(ph) * 0.22;
        if (rig.fl) rig.fl.rotation.x = -0.85 + sw;
        if (rig.fr) rig.fr.rotation.x = -0.75 - sw;
        if (rig.bl) rig.bl.rotation.x =  0.85 - sw;
        if (rig.br) rig.br.rotation.x =  0.75 + sw;
        if (rig.body) { rig.body.position.y = 0.44 + Math.sin(ph) * 0.04; rig.body.rotation.x = -0.10; }
        if (rig.head) rig.head.rotation.x = 0.06;
    } else if (moving) {
        // 신나게 갤럽 달리기
        const g = Math.sin(ph), g2 = Math.sin(ph + 0.55);
        if (rig.fl) rig.fl.rotation.x =  g * 0.82;
        if (rig.fr) rig.fr.rotation.x =  g2 * 0.82;
        if (rig.bl) rig.bl.rotation.x = -g * 0.78;
        if (rig.br) rig.br.rotation.x = -g2 * 0.78;
        if (rig.body) { rig.body.position.y = 0.38 + Math.abs(Math.cos(ph)) * 0.08; rig.body.rotation.x = Math.cos(ph) * 0.12; }
        if (rig.head) rig.head.rotation.x = -Math.cos(ph) * 0.08;
    } else {
        if (rig.fl) rig.fl.rotation.x = 0; if (rig.fr) rig.fr.rotation.x = 0;
        if (rig.bl) rig.bl.rotation.x = 0; if (rig.br) rig.br.rotation.x = 0;
        if (rig.body) { rig.body.position.y = 0.38; rig.body.rotation.x = 0; }
        if (rig.head) rig.head.rotation.x = Math.sin(ph) * 0.04;
    }
    if (rig.tail) rig.tail.rotation.z = Math.sin(t * 7) * 0.18;
}

function buildCarTemplate(type) {
    if (type === 'sleigh') return buildSleighTemplate();
    const car = new THREE.Group();
    const s = CAR_SPECS[type] || CAR_SPECS.pony;
    const { bw, bl, bh, cy, wr } = s;
    const top = cy + bh / 2;   // 차체 윗면 높이
    const front = -bl / 2, back = bl / 2;
    const box = (w, h, d, mat, x, y, z, parent = car) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y, z); parent.add(m); return m;
    };
    const paint = PAINT_PLACEHOLDER, accent = ACCENT_PLACEHOLDER;

    // ---- 공통: 차체 ----
    box(bw, bh, bl, paint, 0, cy, 0);

    // ---- 공통: 바퀴 (타이어 + 휠) ----
    const axle = bl * 0.31;
    const tireW = (type === 'santafe' || type === 'sonata') ? 0.42 : 0.32;
    const rimMat = (type === 'sonata' || type === 'grandeur') ? CARMAT.darkRim : CARMAT.rim;
    const tireGeo = new THREE.CylinderGeometry(wr, wr, tireW, 18);
    const rimGeo = new THREE.CylinderGeometry(wr * 0.6, wr * 0.6, tireW + 0.02, 10);
    [[-1, axle], [1, axle], [-1, -axle], [1, -axle]].forEach(([sx, z]) => {
        const x = sx * (bw / 2 + (type === 'sonata' ? 0.08 : -0.02));
        const t = new THREE.Mesh(tireGeo, CARMAT.tire); t.rotation.z = Math.PI / 2; t.position.set(x, wr, z); car.add(t);
        const r = new THREE.Mesh(rimGeo, rimMat); r.rotation.z = Math.PI / 2; r.position.set(x, wr, z); car.add(r);
    });

    // ---- 공통: 라이트·번호판·사이드미러 ----
    const lightY = cy + bh * 0.15;
    if (type !== 'grandeur') {
        [-1, 1].forEach(sd => {
            box(0.5, 0.18, 0.06, CARMAT.head, sd * (bw / 2 - 0.4), lightY, front - 0.03);
            box(0.45, 0.18, 0.06, CARMAT.tail, sd * (bw / 2 - 0.35), lightY, back + 0.03);
        });
    }
    box(0.7, 0.22, 0.04, CARMAT.plate, 0, cy - bh * 0.15, back + 0.04);
    // 범퍼
    box(bw * 0.98, 0.18, 0.2, type === 'santafe' ? CARMAT.plastic : CARMAT.black, 0, cy - bh / 2 + 0.12, back + 0.05);
    box(bw * 0.98, 0.18, 0.2, type === 'santafe' ? CARMAT.plastic : CARMAT.black, 0, cy - bh / 2 + 0.12, front - 0.05);

    const mirrors = (z, y) => [-1, 1].forEach(sd => box(0.3, 0.16, 0.12, paint, sd * (bw / 2 + 0.12), y, z));

    if (type === 'roadster') {
        // 기본 로드스터 (크레딧 보너스): 지붕 없는 오픈카 + 금색 트림 + 크롬 디테일
        box(bw * 0.86, 0.06, 0.08, CARMAT.chrome, 0, top + 0.42, -0.35);                  // 앞유리 프레임 위
        const ws = box(bw * 0.84, 0.75, 0.05, CARMAT.glass, 0, top + 0.05, -0.35); ws.rotation.x = -0.45; // 앞유리 (기울어짐)
        ws.position.y = top + 0.3;
        box(bw * 0.8, 0.12, 1.5, CARMAT.black, 0, top + 0.02, 0.6);                        // 실내 바닥
        [-1, 1].forEach(sd => {
            box(0.65, 0.3, 0.55, CARMAT.seat, sd * 0.45, top + 0.2, 0.75);                 // 가죽 시트
            box(0.65, 0.6, 0.15, CARMAT.seat, sd * 0.45, top + 0.38, 1.05);                // 등받이
            box(0.12, 0.65, 0.12, CARMAT.chrome, sd * 0.45, top + 0.4, 1.3);               // 롤바 기둥
        });
        box(1.05, 0.12, 0.12, CARMAT.chrome, 0, top + 0.72, 1.3);                          // 롤바
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.04, 6, 14), CARMAT.black);
        wheel.position.set(-0.45, top + 0.38, 0.15); wheel.rotation.x = -0.6; car.add(wheel);
        [-1, 1].forEach(sd => box(0.04, 0.08, bl * 0.85, CARMAT.gold, sd * (bw / 2 + 0.01), cy + bh * 0.25, 0)); // 금색 사이드 라인
        box(0.5, 0.06, 0.04, CARMAT.gold, 0, cy + bh * 0.25, front - 0.04);               // 금색 엠블럼
        box(bw * 0.5, 0.18, 0.05, CARMAT.chrome, 0, cy - 0.02, front - 0.04);              // 크롬 그릴
        [-1, 1].forEach(sd => { const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 8), CARMAT.chrome); ex.rotation.x = Math.PI/2; ex.position.set(sd * 0.5, cy - bh/2 + 0.05, back + 0.12); car.add(ex); });
        mirrors(-0.2, top + 0.2);
    }
    else if (type === 'santafe') {
        // 튼튼한 SUV (쉴드): 각진 캐빈 + 범퍼가드 + 펜더 + 루프랙 + 스페어 타이어
        const cl = 3.3, ch = 0.95, cz = 0.35;
        box(bw * 0.9, ch, cl, paint, 0, top + ch / 2, cz);                                 // 캐빈 (차체색)
        [-1, 1].forEach(sd => box(0.04, ch * 0.62, cl * 0.86, CARMAT.glass, sd * (bw * 0.45 + 0.02), top + ch * 0.55, cz)); // 옆 유리
        box(bw * 0.8, ch * 0.6, 0.04, CARMAT.glass, 0, top + ch * 0.55, cz - cl / 2 - 0.02); // 앞 유리
        box(bw * 0.8, ch * 0.5, 0.04, CARMAT.glass, 0, top + ch * 0.6, cz + cl / 2 + 0.02);  // 뒷 유리
        // 루프랙 (레일 + 가로대)
        [-1, 1].forEach(sd => box(0.1, 0.12, cl * 0.9, CARMAT.black, sd * bw * 0.38, top + ch + 0.08, cz));
        [-0.8, 0.2, 1.2].forEach(z => box(bw * 0.8, 0.07, 0.1, CARMAT.black, 0, top + ch + 0.16, cz + z));
        // 범퍼 가드 (불바)
        box(bw * 0.7, 0.12, 0.12, CARMAT.chrome, 0, cy + 0.15, front - 0.35);
        box(bw * 0.7, 0.12, 0.12, CARMAT.chrome, 0, cy - 0.35, front - 0.35);
        [-1, 1].forEach(sd => box(0.12, 0.65, 0.12, CARMAT.chrome, sd * bw * 0.32, cy - 0.1, front - 0.35));
        // 펜더 오버휀더 + 사이드 스텝 + 하부 보호판
        [-1, 1].forEach(sd => {
            [axle, -axle].forEach(z => box(0.18, 0.25, 1.4, CARMAT.plastic, sd * (bw / 2 + 0.06), wr * 2 + 0.05, z));
            box(0.35, 0.08, bl * 0.4, CARMAT.chrome, sd * (bw / 2 + 0.15), 0.55, 0);
        });
        box(bw * 0.6, 0.08, 0.6, CARMAT.rim, 0, cy - bh / 2 - 0.02, front + 0.3);
        // 뒤 스페어 타이어
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.3, 18), CARMAT.tire);
        sp.rotation.x = Math.PI / 2; sp.position.set(0, cy + 0.15, back + 0.2); car.add(sp);
        const spc = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.32, 10), accent);
        spc.rotation.x = Math.PI / 2; spc.position.copy(sp.position); car.add(spc);
        // 루프 위 보조등
        [-0.5, 0, 0.5].forEach(x => box(0.3, 0.2, 0.15, CARMAT.head, x, top + ch + 0.3, cz - cl / 2 + 0.3));
        mirrors(cz - cl / 2 + 0.2, top + 0.4);
    }
    else if (type === 'pony') {
        // 경량 해치백 (점프 +1): 둥글고 통통한 실루엣 + 흰색 투톤 지붕 + 레이싱 스트라이프 + 스포일러
        const cl = 2.5, ch = 0.8, cz = 0.55;
        box(bw * 0.86, ch, cl, CARMAT.glass, 0, top + ch / 2, cz);                         // 유리 캐빈
        [-1, 1].forEach(sd => box(0.08, ch, 0.12, paint, sd * bw * 0.43, top + ch / 2, cz - cl / 2 + 0.06)); // A필러
        box(bw * 0.88, 0.1, cl - 0.1, CARMAT.white, 0, top + ch + 0.05, cz);               // 흰 지붕
        box(bw * 0.86, 0.08, 0.45, accent, 0, top + ch + 0.05, cz + cl / 2 - 0.05);         // 지붕 끝 스포일러
        [-0.25, 0.25].forEach(x => {                                                        // 레이싱 스트라이프
            box(0.22, 0.02, bl * 0.48, accent, x, top + 0.01, front + bl * 0.24);
        });
        // 스프링 감성: 동글동글한 큰 헤드램프
        [-1, 1].forEach(sd => {
            const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 14), CARMAT.head);
            hl.rotation.x = Math.PI / 2; hl.position.set(sd * (bw / 2 - 0.4), cy + 0.15, front - 0.05); car.add(hl);
        });
        // 안테나 + 지붕 위 작은 점프 스프링 장식
        box(0.03, 0.6, 0.03, CARMAT.black, -bw * 0.3, top + ch + 0.35, cz + 0.6);
        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), accent); ball.position.set(-bw * 0.3, top + ch + 0.68, cz + 0.6); car.add(ball);
        mirrors(cz - cl / 2 + 0.25, top + 0.3);
    }
    else if (type === 'sonata') {
        // 드리프트 머신 (이동 3배): 낮고 넓은 바디킷 + 대형 윙 + 사이드 스커트 + 보라 네온 언더글로우
        const cl = 1.9, ch = 0.5, cz = 0.25;
        box(bw * 0.72, ch, cl, CARMAT.glass, 0, top + ch / 2, cz);
        box(bw * 0.74, 0.06, cl * 0.75, paint, 0, top + ch + 0.02, cz + 0.1);              // 지붕
        // 와이드 펜더
        [-1, 1].forEach(sd => [axle, -axle].forEach(z => box(0.22, bh + 0.15, 1.5, paint, sd * (bw / 2 + 0.06), cy + 0.05, z)));
        // 프론트 립 + 사이드 스커트 + 디퓨저 (검정 카본)
        box(bw * 1.04, 0.06, 0.4, CARMAT.black, 0, cy - bh / 2 - 0.02, front - 0.15);
        [-1, 1].forEach(sd => box(0.12, 0.12, bl * 0.45, CARMAT.black, sd * (bw / 2 + 0.12), cy - bh / 2 + 0.04, 0));
        [-0.6, -0.2, 0.2, 0.6].forEach(x => box(0.06, 0.25, 0.4, CARMAT.black, x, cy - bh / 2 + 0.05, back - 0.1));
        // 대형 리어 윙 + 엔드플레이트
        box(bw * 1.05, 0.08, 0.7, CARMAT.black, 0, top + 0.75, back - 0.35);
        [-1, 1].forEach(sd => {
            box(0.06, 0.35, 0.8, CARMAT.black, sd * bw * 0.52, top + 0.68, back - 0.35);
            box(0.08, 0.7, 0.18, CARMAT.black, sd * bw * 0.32, top + 0.35, back - 0.35);
        });
        // 보닛 에어벤트 + 레이싱 넘버
        box(0.8, 0.04, 0.6, CARMAT.black, 0, top + 0.02, front + 0.8);
        box(0.03, 0.5, 0.5, CARMAT.white, bw / 2 + 0.18, cy + 0.02, 0);                    // 사이드 넘버 판
        box(0.03, 0.5, 0.5, CARMAT.white, -bw / 2 - 0.18, cy + 0.02, 0);
        // 쌍 머플러 (주황 불꽃 느낌 팁)
        [-0.35, 0.35].forEach(x => {
            const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.35, 10), CARMAT.chrome);
            ex.rotation.x = Math.PI / 2; ex.position.set(x, cy - bh / 2 + 0.1, back + 0.12); car.add(ex);
            const fl = new THREE.Mesh(new THREE.CircleGeometry(0.08, 10), CARMAT.orange); fl.position.set(x, cy - bh / 2 + 0.1, back + 0.3); car.add(fl);
        });
        // 네온 언더글로우
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(bw + 0.8, bl + 0.6), CARMAT.neonPurple);
        glow.rotation.x = -Math.PI / 2; glow.position.y = 0.03; car.add(glow);
        mirrors(cz - cl / 2 + 0.15, top + 0.25);
    }
    else if (type === 'grandeur') {
        // 타임 컨트롤러 (시간 감속): 미래형 고급 세단 + 시안 네온 라인 + 보닛 위 시계 엠블럼
        const cl = 2.7, ch = 0.66, cz = 0.15;
        box(bw * 0.82, ch, cl, CARMAT.glass, 0, top + ch / 2, cz);
        box(bw * 0.84, 0.06, cl * 0.8, paint, 0, top + ch + 0.02, cz);
        // 전면/후면 일자형 라이트바 (시안)
        box(bw * 0.95, 0.07, 0.06, CARMAT.neonCyan, 0, cy + bh * 0.35, front - 0.04);
        box(bw * 0.95, 0.1, 0.06, CARMAT.tail, 0, cy + bh * 0.3, back + 0.04);
        box(bw * 0.55, bh * 0.5, 0.05, CARMAT.chrome, 0, cy - 0.05, front - 0.04);          // 크롬 그릴
        // 차체 측면 네온 라인 + 휠 주변 시안 링
        [-1, 1].forEach(sd => {
            box(0.03, 0.05, bl * 0.9, CARMAT.neonCyan, sd * (bw / 2 + 0.01), cy + bh * 0.1, 0);
            [axle, -axle].forEach(z => {
                const ring = new THREE.Mesh(new THREE.TorusGeometry(wr * 0.62, 0.03, 6, 20), CARMAT.neonCyan);
                ring.rotation.y = Math.PI / 2; ring.position.set(sd * (bw / 2 + 0.01), wr, z); car.add(ring);
            });
        });
        // 보닛 위 시계 엠블럼 (링 + 시침/분침)
        const clock = new THREE.Group();
        const face = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 8, 24), CARMAT.gold); clock.add(face);
        const h1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.02), CARMAT.gold); h1.position.y = 0.1; clock.add(h1);
        const h2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.02), CARMAT.gold); h2.position.x = 0.07; clock.add(h2);
        clock.rotation.x = -Math.PI / 2; clock.position.set(0, top + 0.02, front + 0.8); car.add(clock);
        // 트렁크 위 작은 시안 스포일러 립 + 은은한 하부 글로우
        box(bw * 0.8, 0.05, 0.25, CARMAT.neonCyan, 0, top + 0.03, back - 0.15);
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(bw + 0.4, bl + 0.2), CARMAT.neonCyanGlow);
        glow.rotation.x = -Math.PI / 2; glow.position.y = 0.03; car.add(glow);
        mirrors(cz - cl / 2 + 0.2, top + 0.25);
    }
    // [고사양] 라이트·네온에 빛 번짐
    const glowFor = new Map([[CARMAT.head, [0xfff1c0, 1.4]], [CARMAT.tail, [0xff2a2a, 1.3]], [CARMAT.neonCyan, [0x22d3ee, 1.1]], [CARMAT.orange, [0xff9a1f, 0.9]]]);
    const lights = []; car.traverse(o => { if (o.isMesh && glowFor.has(o.material)) lights.push(o); });
    lights.forEach(o => {
        const [col, sz] = glowFor.get(o.material);
        o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox, w = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y);
        const sp = glowSprite(col, Math.min(3.2, Math.max(0.8, w * 2.2)) * sz); sp.position.copy(o.position);
        sp.position.z += o.position.z > 0 ? 0.15 : -0.15; car.add(sp);
    });
    return { mesh: car, width: bw, length: bl };
}

const carTemplates = {};
// 액센트 색 (차체색과 어울리는 포인트 컬러)
const ACCENT_COLOR = { roadster: 0xf5c542, santafe: 0x111111, pony: 0xffffff, sonata: 0x111111, grandeur: 0x22d3ee };

// [최적화] 차를 장면에서 뺄 때 그 차 전용 재질도 정리 (메모리 누적 방지)
function removeCar(mesh) {
    if (!mesh) return;
    if (mesh.parent) mesh.parent.remove(mesh);
    (mesh.userData.ownMats || []).forEach(m => m.dispose());
    mesh.userData.ownMats = [];
}
function createCarMesh(type, colorHex) {
    if (!carTemplates[type]) carTemplates[type] = buildCarTemplate(type);
    const tpl = carTemplates[type];
    const paintMat = new THREE.MeshStandardMaterial({ color: colorHex, metalness: 0.35, roughness: 0.3 });
    const accentMat = new THREE.MeshStandardMaterial({ color: (ACCENT_COLOR[type] !== undefined ? ACCENT_COLOR[type] : 0xffffff), metalness: 0.3, roughness: 0.4 });
    const mesh = tpl.mesh.clone(); // 지오메트리 공유
    mesh.userData.ownMats = [paintMat, accentMat];   // 차가 사라질 때 정리할 재질
    mesh.traverse(o => { if (o.isMesh) o.castShadow = true; });
    mesh.traverse(o => {
        if (!o.isMesh) return;
        if (o.material === PAINT_PLACEHOLDER) o.material = paintMat;
        else if (o.material === ACCENT_PLACEHOLDER) o.material = accentMat;
    });
    return { mesh, width: tpl.width, length: tpl.length };
}

