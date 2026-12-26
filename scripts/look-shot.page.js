// look-shot.mjs가 브라우저 안에서 부름: 경기장 하나 + 파란 탁구대 + 공만 놓고 찍기 (게임에는 안 들어감)
import * as THREE from 'three';
import { installGrade, setGrade } from '../src/plazaGrade.js';
import { buildArena } from '../src/arenas.js';
import { makeTable } from '../src/tables.js';
import { dressTable, tableU } from '../src/look/build.js';

export async function shots(id, views) {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(1600, 900); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; installGrade(r);
  const s = new THREE.Scene(), a = buildArena(id, { renderer: r }), c = new THREE.PerspectiveCamera(50, 16 / 9, 0.05, a.far);
  s.background = new THREE.Color(a.sky); s.fog = new THREE.Fog(a.sky, ...a.fog); s.add(a.root);
  const [h1, h2, hi] = a.light.hemi, [sc, si, sp] = a.light.sun, m = a.light.shadow || 5; s.add(new THREE.HemisphereLight(h1, h2, hi));
  const d = new THREE.DirectionalLight(sc, si); d.position.set(...sp); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); Object.assign(d.shadow.camera, { left: -m, right: m, top: m, bottom: -m, far: a.light.shadow ? 60 : 20 }); s.add(d);
  const t = makeTable('blue'); dressTable(t); tableU.uOn.value = a.look ? 1 : 0; t.traverse((o) => { if (o.isMesh) { o.castShadow = !a.look; o.receiveShadow = true; } }); s.add(t);
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 20, 14), new THREE.MeshLambertMaterial({ color: '#fff' })); b.position.set(0.3, 0.8, 0.6); b.castShadow = true; s.add(b);
  c.position.set(0, 2, 5); r.render(s, c);
  for (let i = 0; i < 60; i++) { a.tick?.(i * 0.05, 0.05, b.position, 0); await new Promise((q) => setTimeout(q, 50)); } // 그림 받기·움직이는 것 자리 잡기
  const out = views.map(([pos, look, fov]) => { c.fov = fov || 62; c.updateProjectionMatrix(); c.position.set(...pos); c.lookAt(...look); if (a.grade) setGrade(r, a.grade); r.render(s, c); r.render(s, c); return r.domElement.toDataURL('image/jpeg', 0.9); });
  return { out, info: `그리기 ${r.info.render.calls}번 · 삼각형 ${r.info.render.triangles}` };
}
