// 허수아비 = 우리 광장 캐릭터(꾸미기 적용) + 몸에 팀 색 빛 테두리 (fps.md 8장)
// 빛 테두리: 재질마다 '가장자리일수록 밝게'(림 라이트)를 셰이더에 끼워 넣는다 — 후처리 없이 가볍게
import * as THREE from 'three';
import { makeCharacter } from '../../scene.js';
import { applyLook } from '../../items.js';
import { TUNE, CHAR_SCALE, HITBOX } from './tune.js';
import { springStep } from './gun.js';

export const TEAM = { red: '#ff3b5c', blue: '#36b4ff' };

// 시안용 꾸미기 (광장에서 실제로 살 수 있는 것들)
const LOOKS = [
  { body: 'body_uniform', head: 'head_cap', face: 'face_glare' },
  { body: 'body_padding', head: 'head_beanie', face: 'face_sleepy' },
  { body: 'body_chick', face: 'face_dots' },
  { body: 'body_hawaii', head: 'head_party', face: 'face_happy' },
  { body: 'body_knight', face: 'face_fire' },
  { body: 'body_suit', head: 'head_gat', face: 'face_mustache' },
  { body: 'body_none', head: 'head_bunny', face: 'face_wink' },
];
// 자리: [x, 바닥 높이, z, 움직임] — 'still' 가만히 · 'strafe' 좌우로 · 'hop' 콩콩 · 'dash' 가끔 대시
const SPOTS = [
  [-5, 0, 8, 'strafe'], [5, 0, 9, 'strafe'], [0, 2.5, 0, 'hop'], [-13, 0, 4, 'still'],
  [13, 0, 5, 'dash'], [-17, 3, -3, 'still'], [8, 0, -6, 'still'], [0, 0, -13, 'strafe'],
];

function addRim(char, color) {
  const uniforms = { uRim: { value: new THREE.Color(color) }, uRimK: { value: 1 }, uFlash: { value: 0 } };
  char.group.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = [].concat(o.material).map((m) => {
      if (m.isMeshBasicMaterial || m.isShaderMaterial || m.isSpriteMaterial || !('emissive' in m)) return m;
      const c = m.clone(); // 같은 재질을 다른 팀이 같이 쓰지 않게
      const prev = m.onBeforeCompile;
      c.onBeforeCompile = (sh, r) => {
        prev?.call(c, sh, r);
        sh.uniforms.uRim = uniforms.uRim; sh.uniforms.uRimK = uniforms.uRimK; sh.uniforms.uFlash = uniforms.uFlash;
        sh.fragmentShader = 'uniform vec3 uRim; uniform float uRimK; uniform float uFlash;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          { float rim = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
            totalEmissiveRadiance += uRim * (pow(rim, 2.2) * 1.6 + 0.06) * uRimK + vec3(uFlash); }`); // uFlash = 맞으면 하얗게 번쩍
      };
      c.customProgramCacheKey = () => 'fpsRim';
      return c;
    });
    o.material = Array.isArray(o.material) ? mats : mats[0];
  });
  return uniforms;
}

// 발밑: 그림자 + 팀 색 빛이 바닥에 비침
function footGlow(color) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02; m.renderOrder = 2;
  return m;
}

export function makeDummies(scene, { teams = true } = {}) {
  const list = SPOTS.map(([x, y, z, move], i) => {
    const char = makeCharacter('#e0333c');
    applyLook(char, LOOKS[i % LOOKS.length]);
    char.arm.visible = false; // 탁구채는 숨김 (무기는 보류)
    const team = teams ? (i % 2 ? 'blue' : 'red') : 'red';
    const rim = addRim(char, TEAM[team]);
    const root = new THREE.Group(); root.position.set(x, y, z);
    char.group.scale.setScalar(CHAR_SCALE);
    root.add(char.group);
    const glow = footGlow(TEAM[team]); root.add(glow);
    scene.add(root);
    return { i, name: `허수아비 ${i + 1}`, char, rim, root, glow, team, home: new THREE.Vector3(x, y, z), move, hp: TUNE.hp, dead: -1, shield: 0, phase: i * 1.7, vel: 0, hopV: 0,
      // 맞은 리액션 (보기만): 번쩍 · 젖혀짐(lean)·밀림(push)·찌그러짐 스프링 · 맞은 방향(세계) · 쓰러질 때 날아가는 거리
      flash: 0, lean: { x: 0, v: 0 }, push: { x: 0, v: 0 }, squash: { x: 0, v: 0 }, hitDir: new THREE.Vector3(0, 0, 1), fly: 0 };
  });

  const setTeams = (on) => {
    for (const d of list) {
      d.team = on ? (d.i % 2 ? 'blue' : 'red') : 'red';
      d.rim.uRim.value.set(TEAM[d.team]); d.glow.material.color.set(TEAM[d.team]);
    }
  };

  // 맞은 방향(세계)을 허수아비 몸 기준으로 → 그쪽으로 각도 a만큼 젖힘, 거리 m만큼 밀림
  const _l = new THREE.Vector3();
  const lean = (d, a, m) => {
    _l.copy(d.hitDir).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -d.root.rotation.y);
    d.char.group.rotation.set(_l.z * a, 0, -_l.x * a);
    d.char.group.position.x = _l.x * m; d.char.group.position.z = _l.z * m;
  };
  // 맞음 (보기만): s = 세기(데미지 ÷ 100), dir = 공이 날아온 방향
  const react = (d, s, dir) => {
    const R = TUNE.react, w = R.spring * Math.E, f = (a, b) => a + (b - a) * s;
    d.hitDir.set(dir.x, 0, dir.z).normalize();
    d.flash = f(R.flash, R.flashMax);
    d.lean.v += f(R.lean, R.leanMax) * w; d.push.v += f(R.push, R.pushMax) * w; d.squash.v += f(R.squash, R.squashMax) * w;
    d.fly = f(R.killFly, R.killFlyMax);
  };

  const tick = (t, dt, eye, moving) => {
    for (const d of list) {
      d.char.tickOutfit(t, dt);
      const p = d.root.position;
      d.flash = Math.max(0, d.flash - dt * (d.flash / TUNE.react.flashTime + 1)); d.rim.uFlash.value = d.flash;
      if (d.dead >= 0) {
        // 쓰러짐: 맞은 방향으로 넘어가며 날아가고(차지가 셀수록 멀리) 가라앉음 → TUNE.respawn초 뒤 제자리에서 다시
        d.dead += dt;
        const k = Math.min(1, d.dead / 0.35), fk = 1 - Math.exp(-d.dead * 7);
        lean(d, k * k * 1.45, d.fly * fk);
        d.char.group.position.y = -Math.max(0, d.dead - 0.9) * 1.2;
        d.char.group.scale.setScalar(CHAR_SCALE);
        d.glow.material.opacity = 0.55 * (1 - k);
        if (d.dead > TUNE.respawn) { d.dead = -1; d.hp = TUNE.hp; d.shield = TUNE.shield; d.char.group.rotation.set(0, 0, 0); d.char.group.position.set(0, 0, 0); p.copy(d.home); d.hopV = 0; d.vel = 0; for (const sp of [d.lean, d.push, d.squash]) sp.x = sp.v = 0; }
        continue;
      }
      if (moving) {
        const ph = t + d.phase;
        if (d.move === 'strafe') p.x = d.home.x + Math.sin(ph * TUNE.strafe.speed) * TUNE.strafe.range;
        if (d.move === 'dash') { // 걷다가 가끔 대시처럼 휙
          const e = TUNE.dummyDash.every, c = ph % e, s = c < TUNE.dashTime ? TUNE.dashSpeed : TUNE.dummyDash.walk;
          d.vel = s * (Math.floor(ph / e) % 2 ? 1 : -1);
          p.x = THREE.MathUtils.clamp(p.x + d.vel * dt, d.home.x - 4, d.home.x + 4);
        }
        if (d.move === 'hop') { d.hopV -= TUNE.gravity * dt; p.y += d.hopV * dt; if (p.y <= d.home.y) { p.y = d.home.y; d.hopV = (Math.floor(ph) % 3 === 0) ? 0 : TUNE.jump; } }
      } else if (d.move !== 'still') { p.lerp(d.home, Math.min(1, dt * 4)); }
      // 나를 바라봄 (캐릭터 앞쪽 = -z)
      d.root.rotation.y = Math.atan2(p.x - eye.x, p.z - eye.z);
      d.char.body.position.y = Math.sin(t * 2.2 + d.phase) * 0.012;
      // 맞은 리액션: 젖혀졌다·밀렸다·찌그러졌다 스프링으로 돌아옴
      springStep(d.lean, TUNE.react.spring, dt); springStep(d.push, TUNE.react.spring, dt); springStep(d.squash, TUNE.react.spring * 1.5, dt);
      lean(d, d.lean.x, d.push.x);
      const q = d.squash.x; d.char.group.scale.set(CHAR_SCALE * (1 + q * 0.5), CHAR_SCALE * (1 - q), CHAR_SCALE * (1 + q * 0.5));
      // 무적: 깜빡 (규칙 표시 — 맞은 연출은 3번 '나중에 할 것'에서 새로)
      if (d.shield > 0) d.shield = Math.max(0, d.shield - dt);
      d.rim.uRimK.value = d.shield > 0 ? (Math.sin(t * 30) > 0 ? 2.4 : 0.6) : 1;
      d.glow.material.opacity = 0.55;
    }
  };

  // 맞는 범위 = 세운 캡슐 (머리·몸 구별 없음, tune.js HITBOX)
  // 공(가운데 point, 반지름 r)이 닿은 허수아비 (쓰러진 것 빼고)
  const touch = (point, r) => {
    for (const d of list) {
      if (d.dead >= 0) continue;
      const p = d.root.position, y = THREE.MathUtils.clamp(point.y - p.y, HITBOX.y0, HITBOX.y1);
      const dx = point.x - p.x, dy = point.y - p.y - y, dz = point.z - p.z;
      if (dx * dx + dy * dy + dz * dz < (HITBOX.r + r) ** 2) return d;
    }
    return null;
  };
  // 조준점이 가리키는 가장 가까운 허수아비까지 거리 (공을 총구에서 조준점 쪽으로 보내려고) — 캡슐을 잘게 걸어 확인
  const _p = new THREE.Vector3();
  const raycast = (o, dir, far) => {
    for (let t = 0; t < far; t += 0.1) { _p.copy(o).addScaledVector(dir, t); if (touch(_p, 0)) return t; }
    return null;
  };

  return { list, tick, raycast, touch, setTeams, react };
}
