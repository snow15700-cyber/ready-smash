// 🏠 접속 화면 1안(집)용 사진 한 장 (docs/dev/entry.md 3장): 집에 막 들어왔을 때 보이는 그대로 16:9로(휴대폰을 세워 들었으면 9:16) + '공이 닿은 곳부터 깨어나는 순서' 그림
//  순서 그림: 점마다 3D 자리를 재서 R = 순서(0~1, 5곳) · G = 1이면 집 밖(마지막에 천천히) · B = 그 곳에서 먼 정도(0~1, 촘촘하게)
import * as THREE from 'three';

// 공이 닿을 만한 가구와 그때 글 · y = 닿는 높이
const HIT = {
  lamp: [1.5, '전등 켜는 중'], ballLamp: [1.9, '전등 켜는 중'], tank: [1, '물고기 깨우는 중'], tankBig: [1, '물고기 깨우는 중'], fireplace: [1.3, '벽난로 피우는 중'],
  bed: [0.75, '이불 개는 중'], sofa: [0.7, '쿠션 터는 중'], ppTable: [0.55, '탁구대 닦는 중'], tvStand: [1.1, 'TV 켜는 중'], plant: [0.8, '화분에 물 주는 중'], bookshelf: [1.6, '책 꽂는 중'],
  trophyCase: [1.45, '트로피 닦는 중'], dining: [0.8, '아침 차리는 중'], deskB: [0.85, '책상 치우는 중'], rockingChair: [0.7, '흔들의자 미는 중'], coffeeTable: [0.5, '차 끓이는 중'], drawers: [0.9, '서랍 닫는 중'], firewood: [0.7, '장작 쌓는 중'],
};
const FILL = ['바닥 쓰는 중', '창문 닦는 중', '방 데우는 중', '문 앞 눈 치우는 중'];
const VERT = `varying vec3 w; void main(){ vec4 p = vec4(position, 1.);
#ifdef USE_INSTANCING
  p = instanceMatrix * p;
#endif
  p = modelMatrix * p; w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`;
const FRAG = `varying vec3 w; uniform vec4 s[5];
void main(){ float n = 4., f = 1.; // 가장 가까운 곳 것 (두 웅덩이가 만나는 곳은 양쪽이 똑같이 옅어져서 금이 안 감)
  for (int k = 0; k < 4; k++) { vec3 d = w - s[k].xyz; d.y *= .7; float r = length(d) / s[k].w; if (r < f) { f = r; n = float(k); } }
  if (n > 3.5) { vec3 d = w - s[4].xyz; f = min(1., length(d) / s[4].w); } else f = min(f, .96);
  gl_FragColor = vec4((n + f) / 5., 0., f, 1.); }`;

// 공이 닿을 4곳 + 내 자리: 화면 안에 보이고 서로 떨어진 것부터
export function pickSpots({ items, cats, me, camera, inside }) {
  const tall = camera.aspect < 1, sx = tall ? 0.7 : 0.86, sy = tall ? -0.5 : -0.72; // 📱 세로: 길쭉한 폰은 양옆이 잘리고, 아래는 제목이 덮음
  const v = new THREE.Vector3(), scr = (x, y, z) => { v.set(x, y, z).project(camera); return [v.x, v.y]; };
  const see = ([a, b]) => Math.abs(a) < sx && b > sy && b < 0.86, far = (p, L, d) => L.every((q) => Math.hypot(p[0] - q[0], (p[1] - q[1]) * 0.6) > d);
  const S = [], used = [scr(...me)], said = new Set();
  const add = (at, msg, gap) => { const p = scr(...at); if (S.length >= 4 || said.has(msg) || !see(p) || !far(p, used, gap)) return; used.push(p); said.add(msg); S.push({ at, msg }); };
  const cat = cats[0]; if (cat) add([cat.x, 0.45, cat.z], '고양이 깨우는 중', 0.16);
  const order = Object.keys(HIT), L = items.filter((it) => HIT[it.f]).sort((a, b) => order.indexOf(a.f) - order.indexOf(b.f));
  for (const it of L) add([it.x, HIT[it.f][0], it.z], HIT[it.f][1], 0.22);
  for (let i = 0, k = 0; S.length < 4 && i < 60; i++) { // 가구가 적으면 바닥 아무 데나 (내 둘레 고르게)
    const a = i * 2.4, r = 1.2 + (i % 6) * 0.45, x = me[0] + Math.sin(a) * r, z = me[2] + Math.cos(a) * r, n = S.length;
    if (inside(x, z)) add([x, 0.05, z], FILL[k], i < 40 ? 0.22 : 0.12);
    if (S.length > n) k++;
  }
  while (S.length < 4) S.push({ at: [me[0] + (S.length - 1.5) * 0.7, 0.05, me[2] - 0.9], msg: FILL[S.length % 4] });
  S.sort((a, b) => scr(...a.at)[0] - scr(...b.at)[0]); // 왼쪽 → 오른쪽 → … 왔다 갔다 (공이 넓게 뜀)
  return [S[0], S[2], S[1], S[3]];
}

// 한 곳이 밝히는 넓이: 가장 가까운 다른 곳까지의 절반 (웅덩이끼리 겹치면 만나는 곳에 금이 보임 — 0.75는 옅은 가장자리만 닿게)
const reach = (s, all) => Math.min(1.9, Math.max(1, 0.75 * Math.min(...all.filter((q) => q !== s).map((q) => Math.hypot(s.at[0] - q.at[0], (s.at[1] - q.at[1]) * 0.7, s.at[2] - q.at[2])))));

// 지금 camera(16:9 또는 9:16으로 맞춰 둠)로 ren에 그린 것을 찍음. draw() = 평소처럼 한 장 그리기
export function takeShot({ ren, scene, camera, draw, spots, me, tall = false }) {
  const [W, H] = tall ? [900, 1600] : [1600, 900];
  const copy = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(ren.domElement, 0, 0, W, H); return c; };
  const pr = ren.getPixelRatio(), size = ren.getSize(new THREE.Vector2()), P = [...spots.map((s) => new THREE.Vector4(...s.at, reach(s, spots))), new THREE.Vector4(...me, 9)];
  ren.setPixelRatio(1); ren.setSize(W, H, false);
  try {
    draw(); const pic = copy();
    const off = [], over = scene.overrideMaterial, bg = scene.background, cc = ren.getClearColor(new THREE.Color()), ca = ren.getClearAlpha();
    scene.traverse((o) => { const m = [].concat(o.material || [])[0]; if (o.visible && m && (o.isSprite || o.isPoints || o.isLine || (m.transparent && m.opacity < 0.6))) { off.push(o); o.visible = false; } }); // 흐린 앞 벽·유리는 뒤에 보이는 것의 자리로
    const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { s: { value: P } }, vertexShader: VERT, fragmentShader: FRAG });
    scene.background = null; scene.overrideMaterial = mat; ren.setClearColor('#ffff00', 1); // 빈 곳(집 밖) = R 1 · G 1
    let map; try { ren.render(scene, camera); map = copy(); } finally { scene.overrideMaterial = over; scene.background = bg; ren.setClearColor(cc, ca); for (const o of off) o.visible = true; mat.dispose(); }
    const p = camera.position, l = camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(5).add(p), r3 = (a) => a.map((q) => +q.toFixed(3));
    return { pic, map, msgs: [...spots.map((s) => s.msg), '거의 다 왔어요'], scene: { cam: { p: r3(p.toArray()), l: r3(l.toArray()), fov: camera.fov }, spots: [...spots.map((s) => ({ at: r3(s.at) })), { at: r3(me) }], focus: r3(me), asp: W / H } };
  } finally { ren.setPixelRatio(pr); ren.setSize(size.x, size.y, false); }
}
