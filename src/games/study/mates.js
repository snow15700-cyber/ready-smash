// 📖 독서실에 같이 앉은 사람들 (docs/dev/study.md 3단계) — 캐릭터 · 머리 위 이름과 할 일 · 책상에 놓인 커피와 쪽지 도장
// 누가 어디 앉았는지는 studyView.js가 서버(176)에서 받아 넘겨줌. 여기는 그리기만. 앉아 있기만 하므로 자리 소식을 따로 주고받지 않음
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeCharacter } from '../../scene.js';
import { applyLook } from '../../items.js';
import { bakeChar } from '../../charBake.js';
import { canvasTex, disposeTree } from '../../util.js';
import { hidePaddle } from '../fishing/world.js';
import { sitPose } from '../props/models.js';
import { KINDS, STAMPS } from './rules.js';
import { hm } from './clock.js';

/* 책상에서 쓰는 모습 (나도 같이 씀): 가끔 멈춰서 읽음. t = 사람마다 조금씩 다른 시각 */
export function deskPose(c, pose, t) {
  pose.tick(t, -0.2 + Math.sin(t * 0.7) * 0.02); const wr = Math.sin(t * 0.33) > -0.35;
  c.arm.position.set(0.12 + (wr ? Math.sin(t * 9) * 0.012 + Math.sin(t * 0.8) * 0.03 : 0), 0.6, -0.06 + (wr ? Math.cos(t * 11) * 0.008 : 0)); c.hands?.off?.position.set(-0.17, 0.6, -0.42); for (const q of [c.head, c.hatAt, c.faceAt]) if (q) q.rotation.x = -0.26;
}
export function makePencil(c) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6), new THREE.MeshLambertMaterial({ color: '#e0b04a' })); p.position.set(0, 0.1, -0.42); p.rotation.set(0.5, 0, -0.35); c.arm.add(p); return p; }

const paint = (g, c) => { const n = g.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const cyl = (a, b, h, y, c) => paint(new THREE.CylinderGeometry(a, b, h, 20).translate(0, y, 0), c);
const CUPS = [[0.42, 0.36], [0.35, 0.49], [0.52, 0.5]], NOTES = [[0.47, -0.36], [0.5, -0.56], [0.66, -0.68]], DESK = 0.772; // 의자에서 책상 쪽으로 · 옆으로

/* o = { scene, box 이름표 상자, seats 자리들 } */
export function createMates(o) {
  const cup = mergeGeometries([cyl(0.042, 0.031, 0.115, 0.058, '#f4ead8'), cyl(0.0405, 0.0355, 0.05, 0.06, '#8a5a3c'), cyl(0.045, 0.045, 0.012, 0.12, '#5b3a2a'), cyl(0.036, 0.041, 0.01, 0.13, '#5b3a2a')]), cupMat = new THREE.MeshLambertMaterial({ vertexColors: true }), paper = new THREE.PlaneGeometry(0.17, 0.17).rotateX(-Math.PI / 2), stampMat = [];
  const stampOf = (i) => (stampMat[i] ||= (() => {
    const draw = (c) => { c.fillStyle = '#f7ecd3'; c.fillRect(0, 0, 256, 256); c.strokeStyle = c.fillStyle = '#b3402f'; c.lineWidth = 7; c.beginPath(); c.arc(128, 128, 104, 0, 7); c.stroke(); c.lineWidth = 2.5; c.beginPath(); c.arc(128, 128, 92, 0, 7); c.stroke(); c.textAlign = 'center'; c.textBaseline = 'middle'; const w = STAMPS[i].split(' '); c.font = `700 ${w.length > 1 ? 46 : 58}px 'Gowun Batang', serif`; w.forEach((t, k) => c.fillText(t, 128, 130 + (k - (w.length - 1) / 2) * 54)); };
    const map = canvasTex(256, 256, draw); document.fonts?.load("700 46px 'Gowun Batang'", STAMPS[i]).then(() => { draw(map.image.getContext('2d')); map.needsUpdate = true; }).catch(() => {}); return new THREE.MeshLambertMaterial({ map });
  })());
  const figs = new Map(), things = new THREE.Group(), v = new THREE.Vector3(); o.scene.add(things); let list = [], bakeQ = [], thingKey = '', at = 0, on = true; const hold = []; // hold = 일어난 사람의 캐릭터 (다시 씀)
  function make(p) {
    let f = hold.pop(); if (!f) { const c = makeCharacter('#e0333c'); c.setTag?.(null); makePencil(c); f = { c, pose: sitPose(c, 'A', 0.48) }; } f.el = document.createElement('div'); f.el.innerHTML = '<b></b><span></span>'; o.box.append(f.el); f.seed = (p.seat * 7.3) % 19; f.c.group.visible = on; o.scene.add(f.c.group); return f;
  }
  const drop = (id, f) => { figs.delete(id); f.el.remove(); f.c.group.removeFromParent(); f.key = ''; if (hold.length < 4) hold.push(f); else disposeTree(f.c.group, o.scene); };
  function put(p) {
    const s = o.seats[p.seat]; let f = figs.get(p.id); if (!f) figs.set(p.id, (f = make(p))); f.p = p; f.s = s; const key = JSON.stringify(p.look);
    if (f.key !== key) { f.key = key; applyLook(f.c, p.look); hidePaddle(f.c); if (!bakeQ.includes(f)) bakeQ.push(f); }
    f.c.group.position.x = s.x; f.c.group.position.z = s.z; f.c.group.rotation.y = s.dir > 0 ? -Math.PI / 2 : Math.PI / 2; f.el.firstChild.textContent = p.nick; words(f);
  }
  const words = (f) => { const p = f.p, t = p.guest ? '손님' : `${KINDS[p.kind] || KINDS.etc}, ${hm(p.today + (performance.now() - at) / 1000)}`; if (f.t !== t) { f.t = t; f.el.lastChild.textContent = t; } };
  function lay(desks) { // 책상 위 물건
    const key = JSON.stringify(desks); if (key === thingKey) return; thingKey = key; things.clear();
    for (const { seat, gifts } of desks) { const s = o.seats[seat]; for (const [kind, spots] of [['coffee', CUPS], ['note', NOTES]]) gifts.filter((g) => g.kind === kind).slice(-3).forEach((g, i) => { const m = new THREE.Mesh(kind === 'note' ? paper : cup, kind === 'note' ? stampOf(STAMPS[g.stamp] ? g.stamp : 0) : cupMat), [f, z] = spots[i]; m.position.set(s.x + s.dir * f, DESK + (kind === 'note' ? 0.004 + i * 0.001 : 0), s.z + z); m.rotation.y = kind === 'note' ? (s.dir * Math.PI) / 2 + (i - 1) * 0.16 + 0.1 : i; things.add(m); }); }
  }
  return {
    get list() { return list; }, of: (i) => list.find((p) => p.seat === i),
    /* ps = 이 층에 앉은 다른 사람 [{ id, nick, seat 0~23, kind, today, look, gifts, guest }], mine = 내 책상 { seat, gifts } */
    set(ps, mine) { at = performance.now(); list = ps; const ids = new Set(ps.map((p) => p.id)); for (const [id, f] of [...figs]) if (!ids.has(id)) drop(id, f); ps.forEach(put); lay([...ps, ...(mine ? [mine] : [])].filter((p) => p.gifts?.length).map((p) => ({ seat: p.seat, gifts: p.gifts }))); },
    show(k) { on = things.visible = k; for (const f of figs.values()) f.c.group.visible = k; },
    tick(now, dt, cam, sitting) { // sitting = 내가 앉음: 카메라 바로 앞(맞은편) 사람은 화면을 가려서 안 그림
      if (bakeQ.length) bakeChar(bakeQ.shift().c); for (const f of figs.values()) { const d = Math.hypot(cam.position.x - f.s.x, cam.position.z - f.s.z); f.c.group.visible = on && d > (sitting ? 1.3 : 0.75); if (d > 13 && f.sat) continue; f.sat = true; deskPose(f.c, f.pose, now + f.seed); if (d < 9) f.c.tickOutfit?.(now, dt); } },
    labels(cam, W, H, far, keep) { // 머리 위 글자: 가까운 사람부터, 겹치면 먼 쪽을 숨김 (keep = 비워 둘 곳 [가운데 x, 아래 y, 반 너비, 높이])
      const kept = keep ? [keep] : [], L = [...figs.values()]; for (const f of L) f.d = Math.hypot(cam.position.x - f.s.x, cam.position.z - f.s.z); L.sort((a, b) => a.d - b.d);
      for (const f of L) { v.set(f.s.x, 1.66, f.s.z).project(cam); const x = (v.x * 0.5 + 0.5) * W, y = (0.5 - v.y * 0.5) * H; let ok = f.d < far && f.c.group.visible && f.d > 0.9 && v.z < 1 && x > 40 && x < W - 40 && y > 50 && y < H; if (ok) { words(f); f.w ||= f.el.offsetWidth || 100; const w = f.w / 2 + 4; ok = !kept.some((k) => Math.abs(k[0] - x) < k[2] + w && Math.abs(k[1] - y) < (k[3] || 46)); if (ok) kept.push([x, y, w]); } f.el.classList.toggle('on', ok); if (ok) f.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; }
    },
    dispose() { for (const f of [...figs.values(), ...hold]) { f.el.remove(); f.c.group.removeFromParent(); disposeTree(f.c.group, o.scene); } figs.clear(); things.removeFromParent(); cup.dispose(); cupMat.dispose(); paper.dispose(); for (const m of stampMat) { m?.map.dispose(); m?.dispose(); } },
  };
}
