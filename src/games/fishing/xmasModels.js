// 🎄 크리스마스 한정 낚시 물고기 6종 · 잡동사니 2종 3D 모형 (docs/dev/ref/xmas/07_fish6.png)
// models.js의 KIT(3단 툰 + 굵은 테두리 + 반짝 눈)를 그대로 사용해 그림체 통일.
import * as THREE from 'three';

// 👨‍💻 개발자 물고기 셔츠의 황제펭귄 + 'SECOND PENGUIN' (원점 = 그림 가운데, 위 = 등 쪽)
function penguinPrint(x) {
  x.save();
  // 바닥 그림자
  x.fillStyle = '#16181d'; x.beginPath(); x.ellipse(0, 70, 62, 9, 0, 0, Math.PI * 2); x.fill();
  // 몸 (검정, 살짝 오른쪽을 봄)
  x.fillStyle = '#16181d';
  x.beginPath(); x.moveTo(-8, -150);
  x.bezierCurveTo(-40, -140, -46, -60, -44, 0); x.bezierCurveTo(-42, 40, -50, 60, -30, 68);
  x.lineTo(24, 68); x.bezierCurveTo(30, 40, 26, 0, 22, -60); x.bezierCurveTo(20, -110, 18, -140, -8, -150); x.fill();
  // 머리 + 부리
  x.beginPath(); x.ellipse(0, -160, 26, 22, 0, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.moveTo(18, -170); x.quadraticCurveTo(52, -166, 66, -156); x.quadraticCurveTo(44, -158, 18, -152); x.fill();
  x.fillStyle = '#f08a3c'; x.beginPath(); x.moveTo(30, -160); x.quadraticCurveTo(48, -160, 60, -157); x.lineTo(30, -155); x.fill();
  // 흰 배
  x.fillStyle = '#ffffff';
  x.beginPath(); x.moveTo(6, -128); x.bezierCurveTo(28, -110, 22, -20, 18, 40); x.quadraticCurveTo(10, 60, -4, 62);
  x.bezierCurveTo(-14, 20, -8, -60, 6, -128); x.fill();
  // 목의 주황·노랑 무늬
  const gr = x.createLinearGradient(0, -150, 0, -100);
  gr.addColorStop(0, '#f29a2e'); gr.addColorStop(1, 'rgba(255,214,90,0)');
  x.fillStyle = gr; x.beginPath(); x.ellipse(10, -128, 14, 26, 0.15, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#f7b23b'; x.beginPath(); x.ellipse(-6, -158, 6, 9, 0, 0, Math.PI * 2); x.fill();
  // 날개
  x.fillStyle = '#16181d'; x.beginPath(); x.moveTo(-30, -90); x.quadraticCurveTo(-56, -20, -40, 30); x.quadraticCurveTo(-30, -20, -30, -90); x.fill();
  // 발
  x.fillStyle = '#16181d'; x.fillRect(-22, 62, 16, 12); x.fillRect(2, 62, 16, 12);
  // 글씨
  x.fillStyle = '#16181d'; x.font = 'bold 44px "Arial Narrow", "Roboto Condensed", Arial, sans-serif';
  x.textAlign = 'center'; x.textBaseline = 'top';
  x.save(); x.scale(0.7, 1); x.fillText('SECOND PENGUIN', 0, 96); x.restore();
  x.restore();
}

export function buildXmasFishModels(KIT) {
  const { toon, basic, finish, sph, mesh, noOl, makeBlush, blinker, makeEye, fish, bodyTex, backBelly, dot, SH, finGeo, addAura, surf, topY, pair } = KIT;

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

    // 07-06 👨‍💻 개발자 물고기 (전설 이스터에그, 12/14 새 디자인): 키 큰(길쭉한) 베이지 물고기 + 굵은 검은 뿔테 안경
    //   + 몸 뒤쪽 2/3를 덮는 흰 긴팔 티셔츠(소매에서 가슴지느러미) + 옆구리에 황제펭귄 그림과 'SECOND PENGUIN' 글씨
    xm_dev: () => {
      const o = { a: 0.54, b: 0.27, c: 0.23, taper: 0.38 }; // 키 큰(길쭉한) 몸
      const D = o.a - 0.4; // 머리 쪽 부품은 코끝 기준으로 그만큼 앞으로
      const SKIN = '#cdc5b4', SHIRT = '#f5f0e3', S0 = 0.26, S1 = 0.86; // 셔츠: 코끝에서 26% ~ 86%
      // 그림 한 장(2048×1024)에 몸 + 셔츠 + 양옆 펭귄 프린트
      const tex = bodyTex((x, W, H) => {
        backBelly(x, W, H, '#bfb6a3', '#e6dfd0', 0.3);
        x.fillStyle = SHIRT; x.fillRect(0, H * S0, W, H * (S1 - S0));
        x.fillStyle = 'rgba(150,140,120,0.35)'; // 셔츠 앞·뒤 끝 살짝 그늘
        x.fillRect(0, H * S0, W, 14); x.fillRect(0, H * S1 - 14, W, 14);
        // 옆구리 프린트: 그림 가로(u) = 등→배, 세로(v) = 코→꼬리. 몸 둘레·길이 비율 맞춰 글자 방향(v)을 줄임
        const K = 0.62 * 0.4 / o.a;
        for (const side of [1, -1]) {
          x.save();
          x.translate(side > 0 ? W * 0.22 : W * 0.78, H * 0.58);
          x.scale(1.5, 1.5);
          // 글자 오른쪽 = 머리 쪽, 글자 아래 = 배 쪽
          if (side > 0) x.transform(0, -K, 1, 0, 0, 0); else x.transform(0, K, -1, 0, 0, 0);
          penguinPrint(x);
          x.restore();
        }
      }, 2048, 1024);
      return fish({
        ...o, fin: 0xd2c9b6, bodyMat: { map: tex }, paint: () => {},
        tail: { type: 'fan', w: 1.15 }, dorsal: { type: 'round', l: 0.28, h: 0.14, x: 0.06 },
        anal: { l: 0.12, h: 0.06, x: -0.2 },
        pec: { rx: 0.075, ry: 0.045, x: 0.1 + D, y: -0.16 },
        eye: { x: 0.3 + D, y: 0.06, s: 0.9 }, blush: { x: 0.27 + D, y: -0.1, s: 1.1 }, mouth: { x: 0.36 + D, y: -0.06, s: 1.0 },
        extra(g) {
          const shirtM = toon(0xf5f0e3);
          // 셔츠 앞·뒤 테두리(도톰한 띠) — 몸 단면 타원을 따라
          const ring = (xf, r) => {
            const xx = o.a * xf, pts = [];
            for (let i = 0; i < 40; i++) {
              const t = (i / 40) * Math.PI * 2, y = Math.sin(t);
              const B = topY(o, xx), Bd = topY({ ...o, hump: 0 }, xx), C = surf(o, xx, 0).p.z;
              pts.push(new THREE.Vector3(xx, (y > 0 ? B : Bd) * y * 1.02, C * Math.cos(t) * 1.02));
            }
            return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 64, r, 8, true), shirtM);
          };
          g.add(ring(1 - 2 * S0, 0.02));   // 목둘레 (머리 쪽)
          g.add(ring(1 - 2 * S1, 0.016));  // 밑단 (꼬리 쪽)
          // 소매: 가슴지느러미가 나오는 자리에 짧은 원통
          for (const sz of [1, -1]) {
            const at = surf(o, 0.1 + D, -0.16);
            const sl = mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.07, 12), shirtM);
            sl.position.copy(at.p).addScaledVector(at.n, 0.012); sl.position.z *= sz;
            sl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(at.n.x, at.n.y, at.n.z * sz));
            g.add(sl);
          }
          // 굵은 검은 뿔테 안경: 양쪽 네모난 알 + 코끝을 넘는 다리
          const ink = toon(0x1d1d22), glass = basic(0xdff2ff, { transparent: true, opacity: 0.22, depthWrite: false });
          const eAt = surf(o, 0.3 + D, 0.06);
          const frameShape = () => {
            const s = new THREE.Shape(), w = 0.1, h = 0.082, r = 0.024;
            s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h);
            s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
            const hole = new THREE.Path(), iw = w - 0.024, ih = h - 0.024, ir = 0.012;
            hole.moveTo(-iw + ir, -ih); hole.lineTo(iw - ir, -ih); hole.quadraticCurveTo(iw, -ih, iw, -ih + ir); hole.lineTo(iw, ih - ir); hole.quadraticCurveTo(iw, ih, iw - ir, ih);
            hole.lineTo(-iw + ir, ih); hole.quadraticCurveTo(-iw, ih, -iw, ih - ir); hole.lineTo(-iw, -ih + ir); hole.quadraticCurveTo(-iw, -ih, -iw + ir, -ih);
            s.holes.push(hole); return s;
          };
          const lens = () => {
            const l = new THREE.Group();
            l.add(mesh(new THREE.ExtrudeGeometry(frameShape(), { depth: 0.018, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 2 }), ink));
            l.add(noOl(mesh(new THREE.PlaneGeometry(0.16, 0.13), glass, 0, 0, 0.012)));
            return l;
          };
          pair(g, lens, eAt, 0.035);
          // 코다리: 두 알 위쪽을 코끝 너머로 잇는 굵은 테
          const ez = eAt.p.z + 0.02, nx = o.a * Math.sqrt(1 - (0.1 / o.b) ** 2) + 0.03;
          const bridge = [[0.33 + D, ez * 0.75], [nx - 0.02, ez * 0.4], [nx, 0], [nx - 0.02, -ez * 0.4], [0.33 + D, -ez * 0.75]].map(([bx, bz]) => new THREE.Vector3(bx, 0.1, bz));
          g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bridge), 24, 0.014, 6), ink));
          // 안경다리: 알 바깥쪽에서 몸을 따라 셔츠 목둘레까지
          for (const sz of [1, -1]) {
            const pts = [0.22, 0.17, 0.12, 0.08].map((tx) => { const at = surf(o, tx + D, 0.1); const v = at.p.clone().addScaledVector(at.n, 0.02); v.z *= sz; return v; });
            g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.011, 6), ink));
          }
          return addAura(g, 0xffd859);
        },
      });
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
