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
    // 07-02 눈꽃 빙어 (일반): 얼음빛 날씬한 몸 + 눈꽃 지느러미 + 털 귀마개
    xm_smelt() {
      const f = fish({
        len: 0.78, h: 0.2, w: 0.14,
        tex: bodyTex((x, W, H) => {
          backBelly(x, W, H, '#a8d8f8', '#f2faff', 0.45);
          x.fillStyle = 'rgba(255,255,255,0.6)';
          for (const [cx, cy] of [[180, 120], [280, 140], [360, 115]]) {
            for (let i = 0; i < 3; i++) {
              const a = (i * Math.PI) / 3;
              x.strokeStyle = 'rgba(255,255,255,0.85)'; x.lineWidth = 4;
              x.beginPath(); x.moveTo(cx - Math.cos(a) * 20, cy - Math.sin(a) * 20); x.lineTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20); x.stroke();
            }
          }
        }),
        finColor: 0xcbeeff, tail: 'fork', eyeS: 0.78,
      });
      // 귀여운 하늘빛 털 귀마개
      const band = mesh(new THREE.TorusGeometry(0.115, 0.015, 6, 16, Math.PI), toon(0x5a8ec2), 0.15, 0.05, 0);
      band.rotation.y = Math.PI / 2; f.g.add(band);
      for (const sz of [-1, 1]) f.g.add(mesh(sph(0.048, 12, 10), toon(0xeef7ff), 0.15, 0.04, sz * 0.11));
      finish(f.g);
      return f.g;
    },

    // 07-05 임연수 씨 (일반): 줄무늬 생선 + 미니 산타 모자 + 넥타이 + 사원증 + 테이크아웃 커피컵
    xm_atka() {
      const f = fish({
        len: 0.84, h: 0.26, w: 0.19,
        tex: bodyTex((x, W, H) => {
          backBelly(x, W, H, '#7a8a44', '#dfd896', 0.55);
          x.fillStyle = 'rgba(55, 65, 32, 0.55)';
          for (let i = 0; i < 6; i++) x.fillRect(110 + i * 56, 20, 26, H * 0.62);
        }),
        finColor: 0x8e9a54, tail: 'fork', eyeS: 0.88,
      });
      const hat = santaMiniHat(0.82); hat.position.set(0.22, 0.16, 0); hat.rotation.z = -0.18; f.g.add(hat);
      // 넥타이 + 사원증
      const tie = mesh(new THREE.ConeGeometry(0.036, 0.16, 4), toon(0x285499), 0.24, -0.17, 0);
      tie.rotation.z = Math.PI; tie.scale.set(1, 1, 0.35); f.g.add(tie);
      const badge = mesh(new THREE.BoxGeometry(0.085, 0.1, 0.014), toon(0xf6f8fc), 0.2, -0.25, 0.04);
      f.g.add(badge);
      f.g.add(noOl(mesh(new THREE.BoxGeometry(0.032, 0.035, 0.018), basic(0x4a78b5), 0.18, -0.24, 0.04)));
      // 테이크아웃 커피컵
      const cup = new THREE.Group(); cup.position.set(0.32, -0.14, 0.11); cup.rotation.z = -0.15;
      cup.add(mesh(new THREE.CylinderGeometry(0.036, 0.026, 0.095, 10), toon(0xd4a373)));
      cup.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.016, 10), toon(0xf8f8f5), 0, 0.052, 0));
      f.g.add(cup);
      finish(f.g);
      return f.g;
    },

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
    xm_rudolph() {
      const f = fish({
        len: 0.86, h: 0.26, w: 0.2,
        tex: bodyTex((x, W, H) => {
          backBelly(x, W, H, '#a86938', '#e6c299', 0.62);
          x.fillStyle = 'rgba(255,235,205,0.55)';
          for (const [cx, cy, r] of [[180, 95, 11], [235, 82, 9], [285, 102, 12], [335, 88, 10]]) dot(x, cx, cy, r);
        }),
        finColor: 0xc27e46, tail: 'fork', eyeS: 0.92,
      });
      // 반짝 빨간 코
      f.g.add(mesh(sph(0.052, 12, 10), new THREE.MeshToonMaterial({ color: 0xe62626, emissive: 0x8a0f0f, emissiveIntensity: 0.5 }), 0.45, -0.01, 0));
      // 빨간 목줄 + 황금 방울
      const col = mesh(new THREE.TorusGeometry(0.14, 0.02, 6, 16), toon(0xd62828), 0.16, -0.01, 0);
      col.rotation.y = Math.PI / 2; f.g.add(col);
      f.g.add(mesh(sph(0.038, 10, 8), toon(0xf2c037), 0.17, -0.17, 0));
      // 사슴 뿔 한 쌍
      const horn = toon(0x6e4122);
      for (const sz of [-1, 1]) {
        const a = new THREE.Group(); a.position.set(0.18, 0.14, sz * 0.065); a.rotation.set(sz * 0.28, 0, -0.15);
        a.add(mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.16, 6), horn, 0, 0.075, 0));
        const br = mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.08, 5), horn, 0.03, 0.1, 0);
        br.rotation.z = -0.7; a.add(br);
        f.g.add(a);
      }
      finish(f.g);
      return f.g;
    },

    // 07-01 산타 모자 대구 (고급): 통통 빨간 산타 코트 + 검정 벨트·금색 버클 + 산타 모자 + 흰 수염 + 선물 보따리
    xm_cod() {
      const f = fish({
        len: 0.88, h: 0.34, w: 0.26,
        tex: bodyTex((x, W, H) => {
          backBelly(x, W, H, '#d62828', '#f5f4f0', 0.82);
          // 검정 벨트 + 금색 버클
          x.fillStyle = '#24252a'; x.fillRect(W * 0.44, 0, W * 0.11, H);
          x.strokeStyle = '#f2c037'; x.lineWidth = 10; x.strokeRect(W * 0.455, H * 0.42, W * 0.08, H * 0.18);
        }),
        finColor: 0xe03434, tail: 'fan', eyeS: 0.9,
      });
      const hat = santaMiniHat(1.05); hat.position.set(0.2, 0.21, 0); hat.rotation.z = -0.15; f.g.add(hat);
      // 턱 흰 수염
      const fur = toon(0xf7f8fa);
      for (const [x, y, z, r] of [[0.34, -0.09, 0, 0.075], [0.27, -0.12, 0.06, 0.055], [0.27, -0.12, -0.06, 0.055]]) {
        f.g.add(mesh(sph(r, 10, 8), fur, x, y, z));
      }
      // 등 위 작은 선물 보따리
      const sack = mesh(sph(0.095, 10, 8), toon(0xb88652), -0.14, 0.19, 0);
      sack.scale.set(1.15, 0.9, 0.9); f.g.add(sack);
      finish(f.g);
      return f.g;
    },

    // 07-06 👨‍💻 개발자 신재현 (전설 이스터에그): 세로 길쭉 + 뿔테 안경 + 줄무늬 목도리 + 황제펭귄 그려진 흰 티셔츠!
    xm_dev() {
      const g = new THREE.Group();
      g.userData.faceZ = true;
      const bodyM = toon(0xd6cfc0);
      // 세로로 아주 길쭉한 물고기 몸통
      const body = mesh(new THREE.CapsuleGeometry(0.14, 0.56, 8, 16), bodyM, 0, 0.05, 0);
      body.scale.set(1.0, 1.0, 0.72); g.add(body);
      // 아래 꼬리지느러미
      const tail = mesh(finGeo(SH.fork(0.85), 0.024), toon(0xa69c88), 0, -0.38, 0);
      tail.rotation.z = Math.PI / 2; g.add(tail);

      // 흰 티셔츠 + 가슴 위 서 있는 황제펭귄 그림!
      const shirtTex = bodyTex((x, W, H) => {
        x.fillStyle = '#fbfaf5'; x.fillRect(0, 0, W, H);
        // 앞면(중앙) 황제펭귄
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
      // 양쪽 반팔 소매 + 지느러미 팔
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

      // 눈 + 검정 뿔테 안경 + 살짝 웃는 입
      const eyes = [];
      for (const sx of [-1, 1]) {
        const e = makeEye(0.68); e.position.set(sx * 0.055, 0.31, 0.095); g.add(e); eyes.push(e);
        const frame = mesh(new THREE.TorusGeometry(0.052, 0.011, 6, 12), basic(0x1a1a1f), sx * 0.055, 0.31, 0.115);
        g.add(noOl(frame));
      }
      g.add(noOl(mesh(new THREE.BoxGeometry(0.035, 0.012, 0.012), basic(0x1a1a1f), 0, 0.315, 0.115)));
      const bL = makeBlush(0.6); bL.position.set(-0.085, 0.25, 0.1); g.add(bL);
      const bR = makeBlush(0.6); bR.position.set(0.085, 0.25, 0.1); g.add(bR);

      addAura(g, 0xffd859);
      const blink = blinker(eyes);
      finish(g);
      g.userData.anim = (t) => {
        blink(t);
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
      // 비스듬히 열린 뚜껑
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
