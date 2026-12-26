// 🐧 꼬마 펭귄 점원 (docs/dev/village.md 30장, 12/25 사용자) — 가구점 층마다 하나, 내 화면에만 (소식 0건 · 친구에게는 친구의 꼬마)
//  · 따라오는 듯 안 따라오는 듯: 뒤쪽 조금 떨어진 곳을 서성임. 내가 쳐다보면 멈춰서 딴 데를 봄
//  · 한 물건 앞에 HOLD초 서 있으면 달려와서 그 물건 자랑 (들어온 동안 물건마다 한 번, 가만히 있으면 둘레 것까지 셋) · 사면 고맙시오 · 나가면 문 앞까지 배웅(seeOff)
import * as THREE from 'three';
import { makeClerk } from './clerk.js';
import { PLATE_INK, QUIET, UI, plate, whenFonts } from '../../quietTag.js';
import { BYE, OWNER_THANKS, PITCH, SHY, THANKS } from './kidLines.js';

const SIZE = 0.6, HOLD = 3, WALK = 2.1, RUN = 4.6, NEAR = 1.25, FAR = 2.9; // 크기 · 오래 보는 시간(초) · 빠르기(m/s) · 이보다 가까우면 비켜나고 멀면 따라감(m)
const { PI, sin, cos, abs, min, max, hypot, atan2, random } = Math, turnTo = (a, b, k) => a + atan2(sin(b - a), cos(b - a)) * k, any = (l) => l[(random() * l.length) | 0];
const readT = (t) => 1.9 + t.length * 0.1; // 글 길이에 맞춰 떠 있는 시간(초)

// 말풍선: 두 줄까지, 화면 크기와 상관없이 읽히는 글자 (긴 말은 crowd.js 것에 안 들어감)
export function talkBubble() {
  const phone = document.documentElement.classList.contains('quiet-m');
  const c = document.createElement('canvas'), g = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, sizeAttenuation: false, fog: false })), v = new THREE.Vector3(), Q = QUIET(), F = Q ? `600 40px ${UI}` : "400 44px Jua, 'Pretendard Variable', sans-serif"; let said = ''; s.renderOrder = 23; s.visible = false; let W = 1, H = 1, k = 0;
  return {
    s, set(text, again) {
      said = text; if (Q && !again) whenFonts(text, [F], () => { if (said === text && s.visible) this.set(text, true); }); // 글꼴을 늦게 받으면 한 번 더
      g.font = F; const L = []; if (g.measureText(text).width > 560) { const w = text.split(' '); let i = 1, best = 1, bd = 1e9; for (; i < w.length; i++) { const d = max(g.measureText(w.slice(0, i).join(' ')).width, g.measureText(w.slice(i).join(' ')).width); if (d < bd) { bd = d; best = i; } } L.push(w.slice(0, best).join(' '), w.slice(best).join(' ')); } else L.push(text);
      W = c.width = Math.ceil(max(...L.map((l) => g.measureText(l).width))) + 64; H = c.height = L.length * 56 + 60; g.font = F; g.textAlign = 'center'; g.textBaseline = 'middle';
      const h = H - 22, m = W / 2; if (Q) plate(g, 8, 6, W - 16, H - 28, 15, 11); else {
        g.fillStyle = '#fffaf0'; g.strokeStyle = '#3f6fb5'; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); g.roundRect(4, 4, W - 8, h - 4, 30); g.fill(); g.stroke(); g.beginPath(); g.moveTo(m - 15, h - 3); g.lineTo(m, H - 3); g.lineTo(m + 15, h - 3); g.fill(); g.stroke(); g.fillRect(m - 14, h - 9, 28, 8); }
      g.fillStyle = Q ? PLATE_INK : '#2b3350'; L.forEach((l, i) => g.fillText(l, m, 38 + i * 56)); tex.dispose(); tex.needsUpdate = true; if (!again) k = 0; s.visible = true; // 크기가 바뀌므로 새로 올림
    },
    // 화면 글자 크기 맞추기 + 화면 밖으로 잘리지 않게 옆으로 밀기
    fit(cam, dt) {
      if (!s.visible) return; k += (1 - k) * (1 - Math.exp(-dt * 14)); const vh = innerHeight, vw = innerWidth, px = min(max(15, min(23, vh * 0.026)) / 44, (vw * 0.9) / W), q = 2 * Math.tan((cam.fov * PI) / 360) * (px / vh) / (cam.zoom || 1) * (0.6 + 0.4 * k); s.scale.set(W * q, H * q, 1); s.material.opacity = k;
      s.getWorldPosition(v).project(cam); const half = (W * px) / vw, lim = 0.98 - half; s.center.set(v.z < 1 && abs(v.x) > lim ? 0.5 + min(0.42, max(-0.42, (v.x - Math.sign(v.x) * lim) / (2 * half))) : 0.5, 0);
      if (phone && v.z < 1) s.center.y = min(0.9, max(0, 1 - ((1 - v.y) * vh / 2 - (vh > vw ? 54 : 6)) / (H * px))); // 📱 눕히면 화면이 낮아 위가 잘림 → 모자란 만큼 내림
    },
    // 말하는 이가 화면 밖이면 그쪽 화면 가장자리에 붙임 (at = 머리 위 세상 자리)
    pin(cam, at) { v.copy(at).project(cam); const back = v.z > 1, x = back ? -v.x : v.x, y = back ? -0.2 : v.y, out = back || abs(x) > 0.86 || y > 0.7 || y < -0.55; if (out) s.position.set(back ? (x < 0 ? -0.84 : 0.84) : min(0.84, max(-0.84, x)), min(0.45, max(-0.3, y)), 0.5).unproject(cam); else s.position.copy(at); return out; },
    dispose() { tex.dispose(); s.material.dispose(); },
  };
}

/* bow = 나비넥타이 색 → 가게 안: tick(...) · 가게 밖: seeOff(...) + out(...) */
export function createKid(bow) {
  const P = makeClerk(bow), G = P.group, root = new THREE.Group(), bub = talkBubble(), told = new Set(); G.scale.setScalar(SIZE); root.userData.live = true;
  const sh = new THREE.Mesh(new THREE.CircleGeometry(0.27, 24), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.17, depthWrite: false })); sh.rotation.x = -PI / 2; root.add(G, sh, bub.s); G.traverse((m) => { m.castShadow = false; });
  const s = { x: 0, z: 0, yaw: 0, path: [], v: 0, ph: 0, point: 0, talkT: 0, wait: 0, held: 0, key: '', chain: 0,  pitch: null, shy: 0, shyAt: 0, look: null, q: [], y: 0.05 };
  const at = new THREE.Vector3(), say = (t) => { bub.set(t); s.talkT = readT(t); }, goto = (rules, p) => { const q = p && rules.nearest(...p), r = q && rules.route(rules.nearest(s.x, s.z), q); s.path = r || []; };
  function step(dt, speed) { // 길 따라 걷기 → 걷는 중인가
    let left = speed * dt, on = false; while (s.path.length && left > 0) { const [x, z] = s.path[0], d = hypot(x - s.x, z - s.z); on = true; if (d > 0.02) s.yaw = turnTo(s.yaw, atan2(x - s.x, z - s.z), 1 - Math.exp(-dt * 13)); if (d <= left) { s.x = x; s.z = z; left -= d; s.path.shift(); } else { s.x += ((x - s.x) / d) * left; s.z += ((z - s.z) / d) * left; left = 0; } }
    s.v += ((on ? 1 : 0) - s.v) * (1 - Math.exp(-dt * 12)); s.ph += dt * (8 + speed * 2.6) * s.v; return on;
  }
  const face = (x, z, dt, off = 0) => { s.yaw = turnTo(s.yaw, atan2(x - s.x, z - s.z) + off, 1 - Math.exp(-dt * 7)); };
  const toMe = (me, cam, dt) => face(me.x + (cam.position.x - me.x) * 0.35, me.z + (cam.position.z - me.z) * 0.35, dt); // 나를 보되 몸은 카메라 쪽으로 조금 (얼굴이 보이게)
  function draw(now, dt, cam, look) {
    G.position.set(s.x, s.y, s.z); G.rotation.y = s.yaw; sh.position.set(s.x, s.y + 0.012, s.z); P.tick(now, dt, look, { walk: s.v, ph: s.ph, point: s.point });
    if (s.talkT > 0) { s.talkT -= dt; if (s.talkT <= 0) { bub.s.visible = false; s.point = 0; } } if (bub.s.visible) { bub.pin(cam, at.set(s.x, s.y + 1.32 * SIZE + 0.08, s.z)); bub.fit(cam, dt); }
  }
  // 물건 옆에서 나를 보고 설 자리: 나와 물건 사이 양옆 중 가까운 쪽 (1인칭으로 봐도 보이게)
  function besideItem(me, it, rules) {
    const dx = it.x - me.x, dz = it.z - me.z, d = hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, from = [me.x, me.z]; let best = null, bd = 1e9;
    for (const [f, w] of [[0.35, 0.95], [0.6, 1.15], [0.1, 1.05], [0.35, 1.5], [-0.3, 1]]) for (const e of [-1, 1]) {
      const want = [me.x + ux * f - uz * w * e, me.z + uz * f + ux * w * e], p = rules.nearest(...want); if (!p || hypot(p[0] - me.x, p[1] - me.z) < 0.68) continue;
      const c = hypot(p[0] - want[0], p[1] - want[1]) * 1.6 + hypot(p[0] - s.x, p[1] - s.z) * 0.12 + (rules.clear(from, p) ? 0 : 2.5) + (f < 0 ? 0.8 : 0); if (c < bd) { bd = c; best = p; }
    }
    return best;
  }
  return {
    root, s, told, say,
    put(x, z, yaw = 0) { Object.assign(s, { x, z, yaw, path: [], pitch: null, held: 0, wait: 1.5, point: 0, talkT: 0, q: [], y: 0.05 }); bub.s.visible = false; },
    fresh() { told.clear(); s.shyAt = 6; }, // 가게에 새로 들어옴 = 자랑을 처음부터
    thanks(ownerHere) { const line = ownerHere ? any(THANKS) : '고맙시오! 주인님께도 전하겠시오'; s.pitch = null; s.path = []; s.point = 0; s.q.push([0.15, () => { say(line); P.greet(); }]); return 0.15 + readT(line); }, // → 말이 끝나는 때(초)
    /* me = { x, z, yaw, moving } · it = 내 앞 물건(없으면 null) · busy = 가게 창이 열려 있음 */
    tick(now, dt, me, cam, rules, it, busy) {
      if (s.q.length && (s.q[0][0] -= dt) <= 0) s.q.shift()[1]();
      const dx = s.x - me.x, dz = s.z - me.z, d = hypot(dx, dz), key = it && PITCH[it.id] ? it.key : ''; let look = me;
      if (key !== s.key) { s.key = key; s.held = 0; if (s.pitch && !s.pitch.said) { s.pitch = null; s.path = []; } } else if (key && !me.moving && !busy) s.held += dt; else if (me.moving) { s.held = 0; s.chain = 0; }
      if (!s.pitch && s.held > HOLD && s.chain < 3 && !told.has(key) && s.talkT <= 0 && !s.q.length) { const p = besideItem(me, it, rules); s.pitch = { it, key, said: false, t: 0 }; goto(rules, p); s.held = 0; }
      if (s.pitch) { // 달려와서 자랑
        const t = s.pitch, on = step(dt, RUN); t.t += dt;
        if (!t.said && (!on || t.t > 3.5)) { t.said = true; s.chain++; s.path = []; told.add(t.key); say(PITCH[t.it.id]); }
        if (t.said) { toMe(me, cam, dt); const a = atan2(t.it.x - s.x, t.it.z - s.z) - s.yaw; s.point = s.talkT > 0 ? (sin(a) > 0 ? 1 : -1) : 0; if (s.talkT <= 0 || d > 4.2) { s.pitch = null; s.wait = 1.6; s.held = 0; } }
        draw(now, dt, cam, look); return;
      }
      // 눈치 보며 서성이기
      s.shyAt -= dt; s.shy -= dt; s.wait -= dt; if (d > FAR + 0.5 && s.shy <= 0) s.wait = min(s.wait, 0.25); const seen = d < 4 && (-sin(me.yaw) * dx - cos(me.yaw) * dz) / (d || 1) > 0.86 && rules.clear([me.x, me.z], [s.x, s.z]);
      if (d < 0.8 && s.talkT <= 0 && !s.path.length) { goto(rules, [s.x + (dx / (d || 1)) * 0.9 + (random() - 0.5), s.z + (dz / (d || 1)) * 0.9 + (random() - 0.5)]); s.wait = 1; }
      else if (seen && d > NEAR && s.path.length && d < 3.4) { s.path = []; s.shy = 1.6 + random(); s.wait = s.shy + 0.3; if (s.shyAt <= 0) { s.shyAt = 22; say(any(SHY)); } } // 들켰다!
      else if (s.wait <= 0 && s.talkT <= 0) {
        const b = me.yaw + (random() - 0.5) * 2.2, r = 1.5 + random() * 0.7; // 등 뒤쪽 (yaw의 앞 = −z라 +가 뒤)
        if (d > FAR || random() < 0.3) goto(rules, [me.x + sin(b) * r, me.z + cos(b) * r]); s.wait = 0.9 + random() * 1.6;
      }
      const on = step(dt, d > 5 ? RUN : WALK);
      if (!on) { if (s.shy > 0) { look = { x: s.x + dx + dz, z: s.z + dz - dx }; face(s.x + dx * 0.4 + dz, s.z + dz * 0.4 - dx, dt); } else if (s.talkT > 0) toMe(me, cam, dt); else face(me.x, me.z, dt, 0.55); }
      draw(now, dt, cam, look);
    },
    /* 🚪 배웅: f = 가게 문 { scene, x, y, z, rot }(+z = 바깥) · yAt 땅 높이 · fp 1인칭 → 나를 따라 나와 인사하고 다시 들어감 */
    seeOff(f, yAt, fp) {
      const c = cos(f.rot), n = sin(f.rot), W = (x, z) => [f.x + x * c + z * n, f.z - x * n + z * c]; f.scene.add(root); root.visible = true; s.pitch = null; s.q = []; s.talkT = 0; bub.s.visible = false; s.point = 0; [s.x, s.z] = W(0.3, -0.25); s.yaw = f.rot;
      s.path = [W(0.35, 0.75), fp ? W(0.75, 3.1) : W(0.98, 1.3)]; s.off = { f, W, yAt, t: 0, st: 0 };
    },
    // 밖에서 매 프레임. door = { open(), shut() } 가게 문 → false면 다 들어감
    out(now, dt, me, cam, door) {
      const O = s.off; if (!O) return false; O.t += dt; const { f } = O, d = hypot(me.x - s.x, me.z - s.z), lz = (s.x - f.x) * sin(f.rot) + (s.z - f.z) * cos(f.rot), k = min(1, max(0, (1.3 - lz) / 0.4)), on = O.t < 0.2 && !O.st ? true : step(dt, O.st === 2 ? WALK : 3);
      s.y = O.yAt(s.x, s.z) * (1 - k * k * (3 - 2 * k)) + (f.y + 0.2) * k * k * (3 - 2 * k);
      if (O.st === 0 && !on) { O.st = 1; O.t = 0; say(BYE); P.greet(); }
      else if (O.st === 1) { toMe(me, cam, dt); if (O.t > 4.4) { O.st = 2; O.t = 0; s.path = [O.W(0.5, 0.75), O.W(0.15, -0.45)]; } }
      else if (O.st === 2) { if (!O.opened && lz < 1.9) { O.opened = true; door.open(d); } if (!on || O.t > 6 || d > 22) { this.end(); door.shut(); return false; } }
      draw(now, dt, cam, O.st === 2 ? null : me); return true;
    },
    end() { if (!s.off) return; s.off = null; root.removeFromParent(); },
    dispose() { root.removeFromParent(); P.dispose(); bub.dispose(); sh.geometry.dispose(); sh.material.dispose(); },
  };
}
export const ownerThanks = () => any(OWNER_THANKS);
