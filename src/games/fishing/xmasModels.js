// 🎄 크리스마스 한정 낚시 물고기 6종 · 잡동사니 2종 3D 모형 (docs/dev/ref/xmas/07_fish6.png)
// models.js의 KIT(3단 툰 + 굵은 테두리 + 반짝 눈)를 그대로 사용해 그림체 통일.
import * as THREE from 'three';

export function buildXmasFishModels(KIT) {
  const { toon, basic, finish, sph, mesh, noOl, makeBlush, blinker, makeEye, fish, bodyTex, backBelly, dot, SH, finGeo, addAura } = KIT;

  const santaMiniHat = (s = 1) => {
    const h = new THREE.Group();
    const red = toon(0xd82c2c), fur = toon(0xf6f5f0);
    const brim = mesh(new THREE.TorusGeometry(0.1 * s, 0.028 * s, 7, 14), fur);
    brim.rotation.x = Math.PI / 2; h.add(brim);
    const c1 = mesh(new THREE.ConeGeometry(0.095 * s, 0.16 * s, 8), red, -0.02 * s, 0.075 * s, 0);
    c1.rotation.z = 0.35; h.add(c1);
    const c2 = mesh(new THREE.ConeGeometry(0.05 * s, 0.11 * s, 7), red, -0.08 * s, 0.12 * s, 0);
    c2.rotation.z = 1.25; h.add(c2);
    h.add(mesh(sph(0.034 * s, 10, 8), fur, -0.135 * s, 0.09 * s, 0));
    return h;
  };

  return {
    // 07-02 눈꽃 빙어 (일반): 얼음빛 날씬한 몸 + 눈꽃 무늬 + 털 귀마개
    xm_smelt: () => fish({
      a: 0.39, b: 0.18, c: 0.14, taper: 0.45, fin: 0xcbeeff,
      paint: (x, W, H) => {
        backBelly(x, W, H, '#a8d8f8', '#f2faff', 0.32);
        x.strokeStyle = 'rgba(255,255,255,0.88)'; x.lineWidth = 4;
        for (const [cx, cy] of [[180, 120], [280, 140], [360, 115]]) {
          for (let i = 0; i < 3; i++) {
            const a = (i * Math.PI) / 3;
            x.beginPath(); x.moveTo(cx - Math.cos(a) * 18, cy - Math.sin(a) * 18); x.lineTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18); x.stroke();
          }
        }
      },
      tail: { type: 'fork', w: 1.0 }, dorsal: { type: 'round', l: 0.14, h: 0.09 },
      eye: { s: 0.85 },
      extra(g) {
        const band = mesh(new THREE.TorusGeometry(0.125, 0.016, 6, 16, Math.PI), toon(0x5a8ec2), 0.14, 0.04, 0);
        band.rotation.y = Math.PI / 2; g.add(band);
        for (const sz of [-1, 1]) g.add(mesh(sph(0.052, 12, 10), toon(0xeef7ff), 0.14, 0.03, sz * 0.125));
      },
    }),

    // 07-05 임연수 씨 (일반): 줄무늬 생선 + 미니 산타 모자 + 넥타이 + 사원증 + 테이크아웃 커피컵
    xm_atka: () => fish({
      a: 0.42, b: 0.24, c: 0.19, taper: 0.35, fin: 0x8e9a54,
      paint: (x, W, H) => {
        backBelly(x, W, H, '#7a8a44', '#dfd896', 0.35);
        x.fillStyle = 'rgba(55, 65, 32, 0.55)';
        for (let i = 0; i < 5; i++) x.fillRect(0, H * (0.18 + i * 0.15), W, 16);
      },
      tail: { type: 'fork', w: 1.0 }, dorsal: { type: 'spiky', l: 0.24, h: 0.1, n: 5 },
      eye: { s: 0.95 },
      extra(g) {
        const hat = santaMiniHat(0.85); hat.position.set(0.22, 0.2, 0); hat.rotation.z = -0.18; g.add(hat);
        const tie = mesh(new THREE.ConeGeometry(0.036, 0.16, 4), toon(0x285499), 0.22, -0.22, 0);
        tie.rotation.z = Math.PI; tie.scale.set(1, 1, 0.35); g.add(tie);
        g.add(mesh(new THREE.BoxGeometry(0.085, 0.1, 0.014), toon(0xf6f8fc), 0.18, -0.31, 0.04));
        g.add(noOl(mesh(new THREE.BoxGeometry(0.032, 0.035, 0.018), basic(0x4a78b5), 0.16, -0.3, 0.04)));
        const cup = new THREE.Group(); cup.position.set(0.32, -0.16, 0.13); cup.rotation.z = -0.15;
        cup.add(mesh(new THREE.CylinderGeometry(0.036, 0.026, 0.095, 10), toon(0xd4a373)));
        cup.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.016, 10), toon(0xf8f8f5), 0, 0.052, 0));
        g.add(cup);
      },
    }),

    // 07-03 얼음 장어 (고급): 각진 투명 얼음 결정 장어 + 고드름 지느러미
    xm_eel() {
      const g = new THREE.Group();
      const ice = new THREE.MeshToonMaterial({ color: 0x8fd8ff, emissive: 0x2b7cb3, emissiveIntensity: 0.28, flatShading: true });
      const segs = [];
      for (let i = 0; i < 9; i++) {
        const u = i / 8;
        const r = 0.085 * (1 - u * 0.52) + (i === 0 ? 0.015 : 0);
        const s = mesh(new THREE.IcosahedronGeometry(r, 1), ice, 0.36 - i * 0.095, Math.sin(u * Math.PI * 2) * 0.04, 0);
        s.scale.set(1.25, 0.92, 0.85);
        g.add(s); segs.push({ m: s, i });
        if (i > 0 && i < 8) {
          const sp = mesh(new THREE.ConeGeometry(0.024, 0.095, 4), ice, 0.36 - i * 0.095, r + 0.03, 0);
          sp.rotation.z = 0.35; g.add(sp);
        }
      }
      const eyes = [];
      for (const sz of [-1, 1]) {
        const e = makeEye(0.65); e.position.set(0.39, 0.03, sz * 0.072);
        if (sz < 0) e.rotation.y = Math.PI;
        g.add(e); eyes.push(e);
      }
      const blink = blinker(eyes);
      finish(g);
      g.userData.anim = (t) => {
        blink(t);
        for (const s of segs) s.m.position.y = Math.sin(t * 4.5 - s.i * 0.65) * 0.045;
      };
      return g;
    },

    // 07-04 빨간 코 삼치 (고급): 갈색 사슴 무늬 + 루돌프 뿔 + 빨간 목줄·황금 방울 + 빛나는 빨간 코
    xm_rudolph: () => fish({
      a: 0.42, b: 0.24, c: 0.19, taper: 0.36, fin: 0xc27e46,
      paint: (x, W, H) => {
        backBelly(x, W, H, '#a86938', '#e6c299', 0.36);
        x.fillStyle = 'rgba(255,235,205,0.6)';
        for (const [cx, cy, r] of [[120, 95, 11], [175, 125, 9], [340, 100, 11], [395, 130, 10]]) dot(x, cx, cy, r);
      },
      tail: { type: 'fork', w: 1.0 }, dorsal: { type: 'round', l: 0.16, h: 0.09 },
      eye: { s: 0.95 },
      extra(g) {
        g.add(mesh(sph(0.056, 12, 10), new THREE.MeshToonMaterial({ color: 0xe62626, emissive: 0x8a0f0f, emissiveIntensity: 0.5 }), 0.44, -0.01, 0));
        const col = mesh(new THREE.TorusGeometry(0.18, 0.022, 6, 16), toon(0xd62828), 0.14, -0.01, 0);
        col.rotation.y = Math.PI / 2; g.add(col);
        g.add(mesh(sph(0.042, 10, 8), toon(0xf2c037), 0.15, -0.21, 0));
        const horn = toon(0x6e4122);
        for (const sz of [-1, 1]) {
          const a = new THREE.Group(); a.position.set(0.18, 0.18, sz * 0.065); a.rotation.set(sz * 0.28, 0, -0.15);
          a.add(mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.16, 6), horn, 0, 0.075, 0));
          const br = mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.08, 5), horn, 0.03, 0.1, 0);
          br.rotation.z = -0.7; a.add(br);
          g.add(a);
        }
      },
    }),

    // 07-01 산타 모자 대구 (고급): 통통 빨간 산타 코트 + 검정 벨트·금색 버클 + 산타 모자 + 흰 수염 + 선물 보따리
    xm_cod: () => fish({
      a: 0.42, b: 0.3, c: 0.24, taper: 0.3, fin: 0xe03434,
      paint: (x, W, H) => {
        backBelly(x, W, H, '#d62828', '#e63939', 0.35);
        // 검정 벨트 + 금색 버클
        x.fillStyle = '#24252a'; x.fillRect(0, H * 0.44, W, H * 0.14);
        x.strokeStyle = '#f2c037'; x.lineWidth = 10; x.strokeRect(W * 0.22, H * 0.45, W * 0.1, H * 0.12);
        x.strokeRect(W * 0.68, H * 0.45, W * 0.1, H * 0.12);
      },
      tail: { type: 'fan', w: 1.05 }, dorsal: { type: 'round', l: 0.18, h: 0.1, color: 0xf6f5f0 },
      eye: { s: 0.95 },
      extra(g) {
        const hat = santaMiniHat(1.05); hat.position.set(0.2, 0.25, 0); hat.rotation.z = -0.15; g.add(hat);
        const fur = toon(0xf7f8fa);
        for (const [x, y, z, r] of [[0.35, -0.1, 0, 0.08], [0.28, -0.14, 0.065, 0.058], [0.28, -0.14, -0.065, 0.058]]) {
          g.add(mesh(sph(r, 10, 8), fur, x, y, z));
        }
        const sack = mesh(sph(0.1, 10, 8), toon(0xb88652), -0.14, 0.23, 0);
        sack.scale.set(1.15, 0.9, 0.9); g.add(sack);
      },
    }),

    // 07-06 👨‍💻 개발자 신재현 (전설 이스터에그): 세로 길쭉 + 뿔테 안경 + 줄무늬 목도리 + 황제펭귄 그려진 흰 티셔츠!
    xm_dev() {
      const g = new THREE.Group();
      g.userData.faceZ = true;
      const bodyM = toon(0xd6cfc0);
      const body = mesh(new THREE.CapsuleGeometry(0.14, 0.56, 8, 16), bodyM, 0, 0.05, 0);
      body.scale.set(1.0, 1.0, 0.72); g.add(body);
      const tail = mesh(finGeo(SH.fork(0.85), 0.024), toon(0xa69c88), 0, -0.38, 0);
      tail.rotation.z = Math.PI / 2; g.add(tail);

      // 흰 티셔츠 + 가슴 위 서 있는 황제펭귄 그림
      const shirtTex = bodyTex((x, W, H) => {
        x.fillStyle = '#fbfaf5'; x.fillRect(0, 0, W, H);
        const cx = W * 0.5, cy = H * 0.52;
        x.fillStyle = '#1f232c';
        x.beginPath(); x.ellipse(cx, cy + 10, 38, 62, 0, 0, Math.PI * 2); x.fill();
        x.beginPath(); x.arc(cx, cy - 52, 26, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#ffffff';
        x.beginPath(); x.ellipse(cx, cy + 16, 24, 48, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#f5b82e';
        x.beginPath(); x.moveTo(cx + 14, cy - 54); x.lineTo(cx + 42, cy - 48); x.lineTo(cx + 16, cy - 40); x.closePath(); x.fill();
        x.fillStyle = '#ffd24c';
        x.beginPath(); x.ellipse(cx + 8, cy - 36, 12, 8, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#ffffff'; dot(x, cx + 6, cy - 56, 5);
        x.fillStyle = '#111111'; dot(x, cx + 7, cy - 56, 2.5);
      }, 512, 256);
      const shirt = mesh(new THREE.CylinderGeometry(0.152, 0.158, 0.34, 18), toon(0xffffff, { map: shirtTex }), 0, 0.02, 0);
      shirt.scale.set(1, 1, 0.76); shirt.rotation.y = -Math.PI / 2; g.add(shirt);
      for (const sx of [-1, 1]) {
        const sl = mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.11, 8), toon(0xfbfaf5), sx * 0.165, 0.11, 0);
        sl.rotation.z = sx * 0.55; g.add(sl);
        const arm = mesh(new THREE.ConeGeometry(0.036, 0.14, 6), toon(0xbab19f), sx * 0.195, 0.01, 0);
        arm.rotation.z = Math.PI + sx * 0.25; g.add(arm);
      }

      // 빨강·초록 줄무늬 목도리
      const scTex = bodyTex((x, W, H) => {
        x.fillStyle = '#2b7d42'; x.fillRect(0, 0, W, H);
        x.fillStyle = '#d62828';
        for (let i = 0; i < W; i += 40) x.fillRect(i, 0, 20, H);
      }, 256, 64);
      const sc = mesh(new THREE.TorusGeometry(0.145, 0.034, 7, 16), toon(0xffffff, { map: scTex }), 0, 0.20, 0);
      sc.rotation.x = Math.PI / 2; sc.scale.set(1, 0.78, 1); g.add(sc);

      const eyes = [];
      for (const sx of [-1, 1]) {
        const e = makeEye(0.68); e.position.set(sx * 0.055, 0.31, 0.095); g.add(e); eyes.push(e);
        const frame = mesh(new THREE.TorusGeometry(0.052, 0.011, 6, 12), basic(0x1a1a1f), sx * 0.055, 0.31, 0.115);
        g.add(noOl(frame));
      }
      g.add(noOl(mesh(new THREE.BoxGeometry(0.035, 0.012, 0.012), basic(0x1a1a1f), 0, 0.315, 0.115)));
      const bL = makeBlush(0.6); bL.position.set(-0.085, 0.25, 0.1); g.add(bL);
      const bR = makeBlush(0.6); bR.position.set(0.085, 0.25, 0.1); g.add(bR);

      const auraTick = addAura(g, 0xffd859);
      const blink = blinker(eyes);
      finish(g);
      g.userData.anim = (t) => {
        blink(t); auraTick(t);
        tail.rotation.y = Math.sin(t * 5) * 0.35;
        g.rotation.z = Math.sin(t * 2.2) * 0.06;
      };
      return g;
    },
  };
}

export function buildXmasJunkModels(KIT) {
  const { toon, finish, sph, mesh } = KIT;
  return {
    // 🧦 크리스마스 양말 (잡동사니)
    xm_sock() {
      const g = new THREE.Group();
      const red = toon(0xd62828), fur = toon(0xf6f5f0), grn = toon(0x2b7d42);
      g.add(mesh(new THREE.CylinderGeometry(0.09, 0.082, 0.28, 12), red, 0, 0.04, 0));
      const cuff = mesh(new THREE.TorusGeometry(0.095, 0.035, 7, 14), fur, 0, 0.19, 0);
      cuff.rotation.x = Math.PI / 2; g.add(cuff);
      const foot = mesh(new THREE.CapsuleGeometry(0.082, 0.14, 6, 12), red, 0.09, -0.1, 0);
      foot.rotation.z = Math.PI / 2; g.add(foot);
      g.add(mesh(sph(0.084, 10, 8), grn, 0.17, -0.1, 0));
      g.add(mesh(sph(0.072, 10, 8), grn, -0.02, -0.11, 0));
      g.rotation.z = 0.2;
      finish(g);
      g.userData.anim = (t) => { g.rotation.y = Math.sin(t * 1.4) * 0.45; };
      return g;
    },

    // 🎁 빈 선물 상자 (잡동사니)
    xm_giftbox() {
      const g = new THREE.Group();
      const red = toon(0xd62828), dark = toon(0x4a1414), grn = toon(0x2b7d42);
      g.add(mesh(new THREE.BoxGeometry(0.28, 0.22, 0.28), red, 0, -0.04, 0));
      g.add(mesh(new THREE.BoxGeometry(0.24, 0.02, 0.24), dark, 0, 0.068, 0));
      g.add(mesh(new THREE.BoxGeometry(0.06, 0.225, 0.29), grn, 0, -0.04, 0));
      g.add(mesh(new THREE.BoxGeometry(0.29, 0.225, 0.06), grn, 0, -0.04, 0));
      const lid = new THREE.Group(); lid.position.set(-0.14, 0.1, 0); lid.rotation.z = 0.65;
      lid.add(mesh(new THREE.BoxGeometry(0.3, 0.06, 0.3), red, 0.14, 0.02, 0));
      lid.add(mesh(new THREE.BoxGeometry(0.06, 0.065, 0.31), grn, 0.14, 0.02, 0));
      g.add(lid);
      finish(g);
      g.userData.anim = (t) => { g.rotation.y = Math.sin(t * 1.2) * 0.4; };
      return g;
    },
  };
}
