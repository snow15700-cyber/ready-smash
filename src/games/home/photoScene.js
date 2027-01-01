// 🏠 내 집 6-5 🐋 대어잡이 폴라로이드 ③ — 귀항 기록(SQL 140 pingpong_bf_photos 한 줄)으로 기념사진 장면을 다시 그림
//  대어잡이 📸 기념사진(bigfish/world.js photoPose)과 같은 구도: 선착장 위 세 사람(나 = 가운데, 빈자리 = 🍣 횟집 사장님) +
//  뒤 거치대에 세로로 건 그 막 대어 · 각자 그때 옷(equip)·고른 포즈(emote) · 사진 칸(정사각형)을 한 번만 찍어 그림판으로
//  찍기는 집 장면의 렌더러를 빌려 씀(snap) → 새 WebGL을 만들지 않음 · 찍은 그림판은 배 번호마다 모아 둠(이번 접속 동안)
import * as THREE from 'three';
import { makeCharacter } from '../../scene.js';
import { applyLook } from '../../items.js';
import { EMOTES, TIME, emoteCurve, playEmote } from '../../emotes.js';
import { makeDock } from '../bigfish/scenery.js';
import { makeBigFish, makeMountRack, mountFishPose } from '../bigfish/models.js';
import { BIG_FISH, bfScoreOfCm, bfTierOfCm } from '../bigfish/fish.js';
import { canvasTex } from '../../util.js';

export const PHOTO_PX = 320; // 사진 한 장 크기(그림판 px)
const MOUNT_K = 0.72, BOSS = ['a', 'b', 'c'], BOSS_POSE = ['thumb', 'clap', 'v', 'hello'];

// ── 폴라로이드 띠 글자 ──
export function photoCaption(r) {
  const f = BIG_FISH[(r.act | 0) - 1] || BIG_FISH[0], t = bfTierOfCm(r.act - 1, r.cm), d = new Date(r.at);
  const names = (r.crew || []).map((c) => (c.g ? '손님' : c.nick));
  return { cap: `${f.title} ${r.cm}cm${t ? ' ' + t.icon : ''}`, sub: `${d.getMonth() + 1}/${d.getDate()} · ${names.join(' · ')}` };
}
// 자랑 순서 = 크기 점수 큰 것부터 (같으면 최근)
export const photoScore = (r) => bfScoreOfCm(r.act - 1, r.cm);
export const sortPhotos = (rows) => [...rows].sort((a, b) => photoScore(b) - photoScore(a) || Date.parse(b.at) - Date.parse(a.at));

// ── 무대 (처음 한 번 만들어 두고 사진마다 사람·물고기만 바꿈) ──
let stage = null;
function makeStage() {
  const scene = new THREE.Scene();
  scene.background = canvasTex(8, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#7fb9e6'); g.addColorStop(0.55, '#bfe0f4'); g.addColorStop(1, '#e8f4fb'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  scene.fog = new THREE.Fog('#d6ecf8', 30, 90);
  scene.add(new THREE.HemisphereLight('#fff8ec', '#8a7a62', 1.6));
  const sun = new THREE.DirectionalLight('#fff0d8', 1.8); sun.position.set(-5, 9, 8); scene.add(sun);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshLambertMaterial({ color: 0x4a93c6 }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = 0.15; scene.add(sea);
  const dock = makeDock(); scene.add(dock);
  // 거치대 + 대어 (선원 뒤, 화면 오른쪽)
  const mount = new THREE.Group(); mount.position.set(0.75, 0.9 * (1 - MOUNT_K), -0.95); mount.scale.setScalar(MOUNT_K); scene.add(mount); // 사진 속 대어는 조금 작게(사람이 잘 보이게)
  const rack = makeMountRack(0.9); rack.visible = true; mount.add(rack);
  const cam = new THREE.PerspectiveCamera(40, 1, 0.1, 300);
  return { scene, mount, rack, cam, fish: {}, people: [] };
}

// 사람 하나 (그때 옷 · 포즈 고정) — 사진마다 새로 만들고 찍은 뒤 지움
function person(c, i, x) {
  const ch = makeCharacter('#e0333c');
  ch.handle.visible = false; ch.blade.visible = false; ch.arm.visible = false;
  if (c) applyLook(ch, c.equip || {}); // 빈자리(🍣 횟집 사장님)는 drawPhoto가 dressBoss로 입힘
  ch.group.position.set(x, 0.9, 0.55);
  ch.group.rotation.y = Math.PI - (x + 0.5) * 0.1; // 카메라(+z) 쪽으로, 가운데로 살짝
  const id = EMOTES[c?.pose] ? c.pose : c ? 'v' : BOSS_POSE[i % BOSS_POSE.length];
  return { ch, id };
}
function pose(ch, id) {
  const def = EMOTES[id], len = def.len;
  const age = len ? TIME.ready + len * 0.55 : TIME.ready + (def.go ?? TIME.go) + 0.4; // 포즈가 다 나온 순간
  const c = emoteCurve(id, age, 1e9), play = playEmote(ch, id, { run: 0 });
  ch.group.updateMatrixWorld(true);
  play.tick(age, Math.min(1, c.k), c.dip, c.a);
}

// 기록 한 줄 → 사진 그림판. snap(scene, cam, px) = 집 렌더러로 찍어 그림판을 돌려주는 함수 (homeView.snap)
export async function drawPhoto(r, snap) {
  stage ||= makeStage();
  const { dressBoss } = await import('../bigfish/boss.js');
  const S = stage, act = Math.min(3, Math.max(1, r.act | 0)), fid = BIG_FISH[act - 1].id;
  // 물고기 (막마다 하나씩 만들어 둠)
  for (const k in S.fish) S.fish[k].visible = false;
  const f = S.fish[fid] ||= (() => { const m = makeBigFish(fid); S.mount.add(m); return m; })();
  f.visible = true;
  const vis = Math.max(0.85, Math.min(1.22, 0.85 + (photoScore(r) - 30) / 300)); // 크기 점수가 클수록 크게 (게임 F.vis 범위)
  const m = mountFishPose(f, fid, 0.9, vis);
  // 사람 셋: 나 = 가운데 · 같이 탄 사람 = 양옆 · 빈자리 = 사장님
  const crew = r.crew || [], me = crew.find((c) => c.me) || crew[0], rest = crew.filter((c) => c !== me);
  const seats = [rest[0] || null, me || null, rest[1] || null], X = [-1.2, -0.45, 0.3]; // 오른쪽 = 거치대에 건 대어
  const people = seats.map((c, i) => { const p = person(c, i, X[i]); if (!c) dressBoss(p.ch, i === 0 && crew.length === 1 ? 'angler' : BOSS[i]); /* 🎣 혼자 출항 = 왼쪽이 낚시 영감 */ S.scene.add(p.ch.group); return p; });
  for (const p of people) pose(p.ch, p.id);
  // 카메라: 사람 머리 + 뒤 대어가 다 들어오게 (bigfish photo 카메라와 같은 셈)
  const h = (m.h || 3.5) * MOUNT_K, top = 0.9 + h + 0.2, d = Math.max(4.8, top * 1.15 + 1.0);
  S.cam.position.set(0.12, 1.55 + h * 0.12, 0.55 + d);
  S.cam.lookAt(0.12, 0.9 + top * 0.33, -0.4);
  S.cam.aspect = 1; S.cam.updateProjectionMatrix();
  let out = null;
  try { out = snap(S.scene, S.cam, PHOTO_PX); } finally {
    for (const p of people) {
      S.scene.remove(p.ch.group);
      p.ch.group.traverse((o) => { o.geometry?.dispose?.(); }); // 모양만 버림 (재질은 광장 사람들과 같이 씀)
    }
  }
  return out ? warm(out) : null;
}
// 즉석 사진 느낌: 따뜻하게 살짝 바램 + 가장자리 어둡게
function warm(c) {
  const g = c.getContext('2d'), S = c.width;
  g.fillStyle = 'rgba(255,214,150,0.10)'; g.fillRect(0, 0, S, S);
  const v = g.createRadialGradient(S / 2, S / 2, S * 0.38, S / 2, S / 2, S * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(60,40,20,0.25)');
  g.fillStyle = v; g.fillRect(0, 0, S, S);
  return c;
}
