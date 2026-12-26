// 🏛️ 역사관 6번 방 '오늘' — 목표 그림 ref/museum/10-room6.jpg
import * as THREE from 'three';
import { papers } from './papers.js';
import { M, box, cyl, sphere, group, rod, tube, slab, board, canvasTex, seeded } from './kit.js';
import { applyLook } from '../../items.js';
import { makeCharacter } from '../../scene.js';
import { X, Z0, Z1, HT, UI, TITLE, WOOD, glowM, paper, spot, tag, planks, ribbon, flatBack, leftWall, rightWall, frontWall, fence, picLamp, peg, nameSign, beams, warm, finish, LOOK, DOOR_IN, DOOR_NEXT } from './shell.js';
import { museumCounts } from '../../account.js';
import { islandModel } from './islandModel.js';

// 숫자 3칸: 들어올 때마다 새로 셈 — 날수는 여기서(문을 연 11월 16일이 첫째 날, 한국 시간), 경기·물고기는 서버(supabase/167)
const days = () => Math.floor((Date.now() + 324e5) / 864e5) - Date.UTC(2026, 10, 16) / 864e5 + 1, INK = '#4a3b46', NAMES = ['함께한 날', '탁구 경기', '낚은 물고기'], UNIT = ['일', '판', '마리'];
const numPaper = (p, i, v) => { // v = 숫자 · undefined = 세는 중 · null = 못 셈
  const t = v == null ? '' : v.toLocaleString('ko-KR'), em = [...t].reduce((s, c) => s + (c === ',' ? 0.28 : 0.56), 0) + UNIT[i].length;
  return paper(p, 0.88, 1.2, 0, -0.02, 0.054, t ? [['', 135], [t + UNIT[i], Math.min(120, Math.floor(430 / em)), '#3a2c3f', TITLE, 700], [NAMES[i], 46, '#6b5a50']] : [['', 165], [NAMES[i], 60, '#3a2c3f', TITLE, 700], [v === null ? '지금은 셀 수 없어요' : '세는 중이에요', 36, '#9a8a78', UI, 500]], { center: true, px: 512 });
};
// 남기는 말 — 초안, 사용자 확인 전. 한 줄 = [글, 크기, 색, 글꼴, 굵기]
export const LETTER = [['', 70], ['모두에게 남기는 말', 62, '#3a2c3f', TITLE, 700], ['', 20],
  ...['처음에는 출근 게임 하나였는데', '탁구, 낚시, 집까지 생겼습니다.', '', '같이 해 주신 분들, 건의 남겨 주신 분들', '고맙습니다.', '', '남은 기간도 편하게 놀다 가세요.'].map((t) => (t ? [t, 44, INK, TITLE, 500] : ['', 22]))];
const FR = [-1.32, 0, 1.32], CZ = 0.1;
// 둘레에서 구경하는 여섯 명 [x, z, 꾸미기]
const PEOPLE = [[-3.05, 0.95, { body: 'body_hiking', head: 'head_cap', face: 'face_happy' }], [-2.75, -0.95, { body: 'body_uniform', head: 'head_band', face: 'face_dots' }], [-1.55, -2.35, { body: 'body_overalls', head: 'head_straw', face: 'face_happy' }], [1.6, -2.35, { body: 'body_padding', head: 'head_beanie', face: 'face_blush' }], [2.75, -0.95, { body: 'body_starpj', head: 'head_nightcap', face: 'face_wink' }], [3.05, 0.95, { body: 'body_hawaii', head: 'head_sprout', face: 'face_sparkle' }]];
export const ROOM6 = {
  title: '마지막 방, 오늘', half: [X, Z1], blocks: [{ x: 0, z: CZ, r: 2.62 }, ...PEOPLE.map(([x, z]) => ({ x, z, r: 0.2 }))],
  spots: [
    LOOK('world', [0, 3.3], 1.3, [0, 1.75, 0.9], [[0, 3.15, 4.7], [0, 0.95, 0.0]], [-2.1, 2.1, 0, 2.0, -1.9, 2.1], '오늘의 우리 마을', '09시 하나로 시작해서 지금은 섬과 겨울 마을이 있어요.'),
    LOOK('number', [0, -3.35], 1.0, [0, 1.3, -4], [[0, 2.1, -0.7], [0, 2.08, -4]], [-2.0, 2.0, 1.2, 3.2, -4.1, -3.8], '모두 함께 쌓은 숫자', '11월 16일 첫날부터 모두가 함께 쌓았어요. 들어올 때마다 새로 세요.'),
    LOOK('news', [-4.8, -1.15], 1.15, [-5.9, 1.4, -1.15], [[-2.95, 2.1, -1.15], [-6, 2.0, -1.15]], [-6, -5.8, 1.2, 3.1, -2.3, 0], '소식 쪽지', '큰 업데이트마다 한 장씩 붙였어요.'),
    LOOK('letter', [4.8, -0.95], 1.1, [5.9, 1.4, -0.95], [[2.95, 2.1, -0.95], [6, 2.0, -0.95]], [5.8, 6, 1.2, 3.1, -2.1, 0.2], '모두에게 남기는 말', '게임을 만든 사람이 남겼어요.'),
    { ...DOOR_NEXT('out', '광장으로 나가기') }, DOOR_IN('prev', '다섯 번째 방으로'),
  ],
};
// 소식 쪽지: 큰 업데이트 날짜와 이름, 16칸 (src/updates.js) — ⚠️ 마지막 '새해 대단장' 날짜는 main에 올리는 날로
const NEWS = [['11.16', '첫날의 탁구'], ['11.17', '업적과 칭호'], ['11.18', '경기장 5종'], ['11.19', '관전과 응원'], ['11.23', '오픈 1주일'], ['11.26', '걷는 광장'], ['11.29', '바다와 낚시'], ['12.02', '다 같이 목표'], ['12.07', '승리 포즈'], ['12.08', '대어잡이'], ['12.09', '빠른 매치'], ['12.15', '크리스마스'], ['12.16', '오픈 한 달'], ['12.17', '빈 문서'], ['12.24', '우리 마을'], ['12.28', '새해 대단장']];
const sea = (seed) => canvasTex(512, 640, (c, W = 512, H = 640) => { const R = seeded(seed), s = c.createLinearGradient(0, 0, 0, H * 0.5); s.addColorStop(0, '#6fb7ea'); s.addColorStop(1, '#dff1fa'); c.fillStyle = s; c.fillRect(0, 0, W, H); for (const [x, y, k] of [[130, 120, 46], [370, 190, 38], [260, 80, 26]]) { c.fillStyle = '#ffffffee'; for (const [a, b, r] of [[-1, 0.1, 0.6], [-0.3, -0.25, 0.8], [0.5, -0.1, 0.7], [1.1, 0.15, 0.5]]) { c.beginPath(); c.arc(x + a * k, y + b * k, r * k, 0, 7); c.fill(); } } const t = c.createLinearGradient(0, H * 0.5, 0, H); t.addColorStop(0, '#4aa7d6'); t.addColorStop(1, '#2b86bd'); c.fillStyle = t; c.fillRect(0, H * 0.5, W, H); for (let i = 0; i < 80; i++) { c.fillStyle = `rgba(255,255,255,${0.2 + R() * 0.5})`; c.fillRect(R() * W, H * 0.52 + R() * H * 0.4, 6 + R() * 26, 2.4); } c.fillStyle = seed > 5 ? '#6fae73' : '#5f9f7c'; c.beginPath(); c.ellipse(seed > 5 ? 440 : 90, H * 0.5, 170, 42, 0, Math.PI, 0); c.fill(); c.fillStyle = '#efdcae'; c.beginPath(); c.ellipse(seed > 5 ? 420 : 110, H + 26, 330, 96, 0, 0, 7); c.fill(); for (let i = 0; i < 26; i++) { const x = (seed > 5 ? 300 : 0) + R() * 200, y = H - 14 - R() * 66; c.fillStyle = i % 4 ? '#6cab58' : '#f29bb8'; c.beginPath(); c.arc(x, y, i % 4 ? 13 : 7, 0, 7); c.fill(); } });
export function buildRoom6({ front = false } = {}) {
  const g = new THREE.Group(), tick = [], wl = M(0xf7efdf, { roughness: 0.9 }), O = { cr: 0xece2cf, dark: 0xddd0b8, gold: 0xc29a52 }, gd = M(0xc29a52, { metalness: 0.45, roughness: 0.35 }), cr = M(0xece2cf);
  planks(g, [0xe0bd8c, 0xe6c698, 0xdab582, 0xead0a6], { seed: 1231, step: 0.44, base: 0xc99a68 });
  const B = flatBack(g, wl, { ...O, cols: [-5.6, 5.6] }), L = leftWall(g, wl, { ...O, lit: 1 });
  const Q = rightWall(g, wl, { ...O, out(q, dz) { // 열린 문 밖 = 진짜 햇빛과 풀밭
    const t = canvasTex(512, 860, (c) => { const R = seeded(6), s = c.createLinearGradient(0, 0, 0, 470); s.addColorStop(0, '#a9dcf2'); s.addColorStop(1, '#f6fbf0'); c.fillStyle = s; c.fillRect(0, 0, 512, 470); c.fillStyle = '#9fcb8c'; c.beginPath(); c.ellipse(150, 480, 330, 110, 0, 0, 7); c.ellipse(430, 490, 260, 80, 0, 0, 7); c.fill(); const u = c.createLinearGradient(0, 450, 0, 860); u.addColorStop(0, '#8dc56d'); u.addColorStop(1, '#6fae4e'); c.fillStyle = u; c.fillRect(0, 455, 512, 405); for (let i = 0; i < 220; i++) { const y = 470 + R() * 390; c.strokeStyle = i % 3 ? '#86c462' : '#5f9d44'; c.lineWidth = 3; const x = R() * 512; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (R() - 0.5) * 12, y - 16); c.stroke(); } for (let i = 0; i < 46; i++) { const y = 500 + R() * 340, k = 3 + (y - 480) / 55; c.fillStyle = ['#ffffff', '#ffe28a', '#f7a8c2'][i % 3]; c.beginPath(); c.arc(R() * 512, y, k, 0, 7); c.fill(); } }), p = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 3.9), new THREE.MeshBasicMaterial({ map: t })); p.position.set(dz, 1.55, -2.2); q.add(p); box(q, 3.7, 0.05, 2.1, M(0x86bf62), dz, -0.03, -1.17); box(q, 1.4, 0.04, 0.34, M(0xd9cdb9), dz, 0.0, -0.2, 0.01); const R = seeded(9); for (let i = 0; i < 16; i++) { const x = dz + (R() - 0.5) * 1.9, z = -0.5 - R() * 0.8; rod(q, [x, 0, z], [x, 0.16 + R() * 0.12, z], 0.008, M(0x5c9a50), 4); sphere(q, 0.04, M([0xffffff, 0xffe08a, 0xf7a8c2][i % 3]), x, 0.24, z, 7); }
  } }), F = front ? frontWall(g, wl, O) : null;
  for (const x of [-3.75, 3.75]) spot(B, x, 3.2, 0.02, 0xb58a45); spot(L, 1.0, 3.18, 0.02, 0xb58a45);
  // 바다 창 2개 + 금빛 액자 3개
  for (const s of [-1, 1]) { const w = group(B, s * 3.75, 2.03, 0.02), W = 1.72, H = 1.9; const p = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: sea(s < 0 ? 3 : 8) })); p.position.z = 0.01; w.add(p); for (const q of [-1, 1]) { box(w, 0.13, H + 0.26, 0.13, cr, q * (W / 2 + 0.05), 0, 0.05, 0.02); box(w, W + 0.26, 0.13, 0.13, cr, 0, q * (H / 2 + 0.05), 0.05, 0.02); } box(w, 0.055, H, 0.07, cr, 0, 0, 0.04); for (const q of [-1, 1]) box(w, W, 0.05, 0.07, cr, 0, q * H * 0.17, 0.04); box(w, W + 0.4, 0.07, 0.24, cr, 0, -H / 2 - 0.13, 0.1, 0.02); }
  const nums = NAMES.map((_, i) => { const f = group(B, FR[i], 2.12, 0.03); box(f, 1.06, 1.42, 0.08, gd, 0, 0, 0, 0.03); const a = cyl(f, 0.44, 0.44, 0.08, gd, 0, 0.7, 0, 28); a.rotation.x = Math.PI / 2; a.scale.z = 0.42; box(f, 0.42, 0.09, 0.03, M(0xa87f3c, { metalness: 0.4 }), 0, 0.72, 0.045, 0.02); box(f, 0.94, 1.26, 0.03, M(0xa87f3c, { metalness: 0.4 }), 0, -0.02, 0.035, 0.01); const o = numPaper(f, i, i ? undefined : days()); tag(B, ['첫째', '둘째', '셋째'][i], FR[i], 1.2, 0.04, 0.4, { frame: 0xc29a52 }); return o; });
  museumCounts().then((c) => [c.games, c.fish].forEach((v, i) => { const o = nums[i + 1].material, old = o.map; o.map = numPaper(new THREE.Group(), i + 1, c.status === 'ok' ? v : null).material.map; old.dispose(); }));
  // 소식 쪽지판
  { const b = group(L, 1.15, 2.08, 0.05), R = seeded(1616); box(b, 2.3, 1.62, 0.08, M(0xa87348), 0, 0, 0, 0.02); box(b, 2.14, 1.46, 0.08, M(0xc99a63, { roughness: 1 }), 0, 0, 0.012); NEWS.forEach(([d, t], i) => { const c = i % 4, r = i >> 2, x = -0.795 + c * 0.53, y = 0.54 - r * 0.36, bg = ['#fff3a8', '#cfe9f7', '#ffd3de', '#d8f0c8'][(c + r) % 4], q = group(b, x, y, 0.06); q.rotation.z = (R() - 0.5) * 0.12; board(q, 0.47, 0.3, 0, 0, 0, (k, W, H) => { k.fillStyle = bg; k.fillRect(0, 0, W, H); k.textAlign = 'center'; k.fillStyle = '#a0652c'; k.font = `700 ${H * 0.24}px ${UI}`; k.fillText(d, W / 2, H * 0.36); k.fillStyle = '#3a2c3f'; let p = H * 0.27; do { k.font = `700 ${p}px ${UI}`; p -= 1; } while (k.measureText(t).width > W * 0.92); k.fillText(t, W / 2, H * 0.74); }, { px: 256 }); sphere(q, 0.02, M([0xd8343c, 0x2c6cb0, 0x3f8a5a][i % 3]), 0, 0.125, 0.012, 8); }); }
  // 남기는 말 액자
  { const f = group(Q, -0.95, 2.05, 0.05); box(f, 2.1, 1.7, 0.1, M(0x8a5c38), 0, 0, 0, 0.03); box(f, 1.9, 1.5, 0.1, gd, 0, 0, 0.02, 0.02); paper(f, 1.78, 1.38, 0, 0, 0.075, LETTER.length ? LETTER : [['', 170], ['모두에게 남기는 말', 74, '#3a2c3f', TITLE, 700], ['여는 날에 함께 채워요', 44, '#9a8a78', UI, 500]], { center: true }); picLamp(Q, -0.95, 3.04, 0xb58a45); }
  const W = group(g, 0, 0, CZ), rides = islandModel(W, tick); const S = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2 + Math.PI / 12; return [Math.cos(a) * 2.5, Math.sin(a) * 2.5]; }); fence(W, S, S.map((_, i) => [i, (i + 1) % 12]), { pole: 0xc29a52, rope: 0xb04a48, h: 0.68, metal: 0.45 });
  // 구경하는 사람들: 까딱까딱, 가끔 폴짝
  const men = PEOPLE.map(([x, z, look], i) => { const c = makeCharacter('#e0333c'); c.setTag?.(null); applyLook(c, look); c.group.traverse((m) => { const a = m.geometry?.parameters; if (a?.widthSegments === 48) m.geometry = new THREE.SphereGeometry(a.radius, 16, 16, a.phiStart, a.phiLength, a.thetaStart, a.thetaLength); }); const q = group(g, x, 0.01, z); q.rotation.y = Math.atan2(x, z - CZ); q.add(c.group); tick.push((t) => { const k = (t * 0.55 + i * 0.37) % 1.6; q.position.y = 0.01 + (k < 0.34 ? Math.abs(Math.sin((k / 0.34) * Math.PI * 2)) * 0.13 : 0); q.rotation.z = Math.sin(t * 1.7 + i) * 0.045; }); return q; });
  if (!front) nameSign(g, ROOM6.title);
  beams(g, [-3.75, 0, 3.75], 1.9, 9); warm(g, [[5.2, 1.7, 2.05, 5, 5, 0xfff2cf], [0, 3.0, 1.4, 4, 5.5, 0xfff0d0], [-3.9, 2.5, -1.1, 3.2, 3.6, 0xfff0d0]]);
  papers(g, 6); return finish(g, { B, L, Q, F, moved: [...men, ...rides], tick });
}
