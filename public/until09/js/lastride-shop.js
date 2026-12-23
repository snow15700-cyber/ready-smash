/* ❄️ 마지막 퇴근길 — 달빛편의점 (docs/dev/commute/lastride.md '편의점')
   건물·진열대·물건이 모두 입체. 한 덩어리 + 유리 + 고르는 물건 셋이라 그리기는 5번 안팎. 글자·포장 그림은 한 장(atlas)에 모음.
   자리: x 오른쪽 · y 위 · z 앞(유리벽이 z=0, 안쪽은 음수). 폭 13m, 유리벽 앞은 길. */
'use strict';
window.LRShop = ({ T, U, mat, CPU, FLAME, flick }) => {
let seed = 77; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, pickOf = a => a[R() * a.length | 0];
const F = 'Pretendard, "Noto Sans KR", sans-serif', group = new T.Group(), V = (x, y, z) => new T.Vector3(x, y, z);

/* ───────── 포장·간판 그림 한 장 ───────── */
const AW = 2048, AH = 1536, cv = document.createElement('canvas'); cv.width = AW; cv.height = AH; const g = cv.getContext('2d', CPU); g.fillStyle = '#fff'; g.fillRect(0, 0, AW, AH);
let cx = 16, cy = 4, ch = 0; const WHITE = [4 / AW, 1 - 4 / AH, 4 / AW, 1 - 4 / AH];
function cell(w, h, draw) { // 빈자리에 한 칸 그리고 [u0, v0, u1, v1]
    if (cx + w + 4 > AW) { cx = 4; cy += ch + 6; ch = 0; } const x = cx, y = cy; cx += w + 6; ch = Math.max(ch, h);
    g.save(); g.beginPath(); g.rect(x - 1, y - 1, w + 2, h + 2); g.clip(); g.translate(x, y); g.textAlign = 'center'; g.textBaseline = 'middle'; draw(w, h); g.restore(); return [x / AW, 1 - (y + h) / AH, (x + w) / AW, 1 - y / AH];
}
const box = (c, x, y, w, h, r = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }, txt = (t, x, y, s, c, wt = 800, f = F) => { g.font = `${wt} ${s}px ${f}`; g.fillStyle = c; g.fillText(t, x, y); }, grad = (y0, y1, ...c) => { const l = g.createLinearGradient(0, y0, 0, y1); c.forEach((k, i) => l.addColorStop(i / (c.length - 1), k)); return l; };
const HAND = '"Nanum Pen Script", "Gaegu", Pretendard, "Noto Sans KR", sans-serif';
// 간판: 불 들어온 상자
const uSign = cell(1920, 176, (w, h) => { box(grad(0, h, '#fbf8ee', '#efe9d8'), 0, 0, w, h); box('#157a66', 0, 0, w, 34); box('#e9962f', 0, 34, w, 12); box('#157a66', 0, h - 10, w, 10); txt('달빛편의점', 1010, 104, 104, '#125f50', 900); box('#157a66', 420, 58, 176, 92, 18); txt('24시', 508, 106, 66, '#fff6df', 900); g.fillStyle = '#e9962f'; g.beginPath(); g.arc(1420, 102, 38, 0, 7); g.fill(); g.fillStyle = '#f4efe2'; g.beginPath(); g.arc(1437, 92, 33, 0, 7); g.fill(); for (const x of [150, 1690]) { txt('도시락 · 커피 · 택배', x + 20, 104, 34, '#8a8272', 700); } });
const uNote = cell(420, 230, (w, h) => { box('#fdf7e2', 0, 0, w, h); g.strokeStyle = 'rgba(120,150,190,.28)'; g.lineWidth = 2; for (let y = 48; y < h; y += 34) { g.beginPath(); g.moveTo(14, y); g.lineTo(w - 14, y); g.stroke(); } { const t = '필요한 거 가져가세요.'; g.font = `700 46px ${HAND}`; const z = Math.min(56, 46 * (w - 50) / g.measureText(t).width); txt(t, w / 2, 92, z, '#26272b', 700, HAND); txt('다들 따뜻하게.', w / 2, 160, z, '#26272b', 700, HAND); } box('rgba(236,205,130,.9)', 30, 0, 74, 22); box('rgba(236,205,130,.9)', w - 104, 0, 74, 22); });
const board = (t, l, c) => cell(300, 170, (w, h) => { box(grad(0, h, '#fffaf0', '#f2e3c6'), 0, 0, w, h, 6); box(c, 0, 0, w, 46, 6); txt(t, w / 2, 24, 30, '#fff', 900); l.forEach(([a, b], i) => { g.textAlign = 'left'; txt(a, 22, 76 + i * 34, 25, '#4a4034', 700); g.textAlign = 'right'; txt(b, w - 22, 76 + i * 34, 25, '#a8481f', 800); }); });
const uBoards = [board('따끈한 호빵', [['단팥', '1,500'], ['야채', '1,500'], ['피자', '1,800']], '#b8452c'), board('즉석 커피', [['아메리카노', '1,200'], ['라떼', '2,000'], ['핫초코', '1,800']], '#5b3d2a'), board('오늘의 도시락', [['제육', '4,800'], ['불고기', '4,900'], ['김치찜', '품절']], '#157a66')];
const poster = (bg, a, b, art) => cell(170, 240, (w, h) => { box(bg, 0, 0, w, h); art(w, h); txt(a, w / 2, 38, 34, '#fff', 900); txt(b, w / 2, h - 26, 24, '#fff', 800); });
const uPosters = [poster(grad(0, 240, '#27518f', '#142b55'), '겨울엔 호빵', '2개 2,500', (w, h) => { for (const [x, y] of [[62, 130], [108, 142]]) { const q = g.createRadialGradient(x - 10, y - 16, 4, x, y, 42); q.addColorStop(0, '#fffdf4'); q.addColorStop(1, '#dccba8'); g.fillStyle = q; g.beginPath(); g.ellipse(x, y, 42, 32, 0, 0, 7); g.fill(); } }), poster(grad(0, 240, '#c9622a', '#7d2f18'), '1 + 1', '캔커피', (w, h) => { for (const x of [58, 112]) { box('#3a2418', x - 20, 84, 40, 88, 8); box('#e6c27a', x - 20, 108, 40, 32); } })];
const uOpen = cell(150, 64, (w, h) => { box('#1a6f5d', 0, 0, w, h, 12); txt('영업 중', w / 2, h / 2 + 2, 36, '#fff', 900); });
const uScreen = cell(128, 84, (w, h) => { box('#17304a', 0, 0, w, h); txt('어서 오세요', w / 2, 30, 20, '#bfe4ff', 800); txt('0 원', w / 2, 60, 24, '#ffd98a', 900); });
const uBill = cell(200, 96, (w, h) => { box('#8fb0c4', 0, 0, w, h, 3); box('#a9c4d3', 6, 6, w - 12, h - 12); txt('1000', 156, 24, 24, '#38586c', 900); g.fillStyle = '#6f93a9'; g.beginPath(); g.ellipse(70, 50, 24, 30, 0, 0, 7); g.fill(); });
// 컵라면 옆면(둘러 감음) · 과자 봉지 · 상자 · 삼각김밥 · 음료 띠
const uCups = [['얼큰컵', '#c23a28', '#ffd9a0'], ['달빛라면', '#e2a02e', '#6b2413'], ['우동컵', '#3a6e8e', '#fff3da'], ['해물컵', '#d4622a', '#fff'], ['미역국면', '#3f7d56', '#fff']].map(([t, c, k]) => cell(256, 84, (w, h) => { box('#f4eee0', 0, 0, w, h); box(c, 0, 12, w, h - 24); for (const x of [64, 192]) { txt(t, x, h / 2 + 1, 30, k, 900); } box('rgba(0,0,0,.12)', 0, h - 14, w, 3); }));
const uLids = ['#d9d2c0', '#c9503f', '#e0b04c'].map(c => cell(48, 48, (w, h) => { box('#efe8d8', 0, 0, w, h); g.fillStyle = c; g.beginPath(); g.arc(24, 24, 17, 0, 7); g.fill(); }));
const uBags = [['감자칩', '#d8a21f', '#8f2b16'], ['새우칩', '#c94a3a', '#fff2d0'], ['양파칩', '#6d8f3a', '#fff7d8'], ['꿀콘', '#e3b94a', '#5a3010'], ['김칩', '#25493f', '#f2e4b8'], ['고구마칩', '#7a3f74', '#ffe2a8']].map(([t, c, k]) => cell(112, 150, (w, h) => { box(c, 0, 0, w, h); const q = g.createLinearGradient(0, 0, w, 0); q.addColorStop(0, 'rgba(0,0,0,.30)'); q.addColorStop(.3, 'rgba(255,255,255,.22)'); q.addColorStop(.6, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(0,0,0,.32)'); g.fillStyle = q; g.fillRect(0, 0, w, h); box('rgba(255,255,255,.30)', 0, 0, w, 9); box('rgba(255,255,255,.22)', 0, h - 9, w, 9); txt(t, w / 2, 48, t.length > 3 ? 26 : 32, k, 900); g.fillStyle = k; g.globalAlpha = .85; for (const [x, y, a] of [[38, 98, .4], [70, 108, -.5], [56, 88, 1]]) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(0, 0, 19, 12, 0, 0, 7); g.fill(); g.restore(); } g.globalAlpha = 1; }));
const uPacks = [['비스킷', '#b7482f'], ['쿠키', '#365f8e'], ['웨하스', '#d6b04a'], ['크래커', '#4d8566'], ['사탕', '#b2588a'], ['껌', '#5d9ab5']].map(([t, c]) => cell(120, 84, (w, h) => { box(c, 0, 0, w, h); box('rgba(255,255,255,.88)', 10, 18, w - 20, 34, 6); txt(t, w / 2, 36, 26, c, 900); box('rgba(255,235,170,.9)', 14, 62, 50, 9, 3); }));
const uOni = [['참치', '#e0812f'], ['김치', '#c23a35'], ['불고기', '#8b5a34']].map(([t, c]) => cell(110, 96, (w, h) => { box('#1d2a26', 0, 0, w, h); box('#f7f3e8', 36, 0, 38, h); box(c, 30, 40, 50, 28, 4); txt(t, 55, 55, t.length > 2 ? 17 : 21, '#fff', 900); }));
const uDrink = ['#c8402e', '#e2a636', '#f1efe6', '#3f7e4e', '#2f62a0', '#8a5a34'].map((c, i) => cell(96, 40, (w, h) => { box(c, 0, 0, w, h); txt(['콜라', '오렌지', '우유', '녹차', '샘물', '커피'][i], 24, 21, 19, i === 2 ? '#2f62a0' : '#fff', 900); txt(['콜라', '오렌지', '우유', '녹차', '샘물', '커피'][i], 72, 21, 19, i === 2 ? '#2f62a0' : '#fff', 900); }));
const uExit = cell(180, 70, (w, h) => { box('#1f8f5a', 0, 0, w, h, 4); txt('비상구', w / 2, h / 2 + 2, 46, '#f3fff6', 900); });
const uTag = cell(512, 24, (w, h) => { box('#fbf7ea', 0, 0, w, h); for (let x = 6; x < w; x += 52) { box('#fff', x, 2, 44, 20, 2); box('#c7432f', x + 3, 5, 15, 13); box('#5f5a50', x + 22, 6, 18, 4); box('#8f897c', x + 22, 13, 13, 4); } });
const uFloor = cell(256, 256, (w, h) => { box('#b9b1a2', 0, 0, w, h); for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) box((i + k) % 2 ? '#a89f8f' : '#c3bbab', i * 128 + 2, k * 128 + 2, 124, 124); });
const uHotFace = cell(240, 300, (w, h) => { box('#c33a26', 0, 0, w, h, 10); box('rgba(255,255,255,.22)', 0, 0, w, 12); const q = g.createRadialGradient(120, 130, 10, 120, 130, 110); q.addColorStop(0, '#ffcf5a'); q.addColorStop(1, 'rgba(240,120,40,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); txt('핫팩', 120, 126, 84, '#fff8e4', 900); txt('하루 종일 따뜻하게', 120, 190, 24, '#ffe9b8', 800); g.strokeStyle = '#fff0c8'; g.lineWidth = 6; g.lineCap = 'round'; for (const x of [84, 120, 156]) { g.beginPath(); g.moveTo(x, 72); g.bezierCurveTo(x - 14, 56, x + 14, 44, x, 28); g.stroke(); } box('#ffe9b8', 40, 228, 160, 44, 22); txt('12시간', 120, 251, 28, '#a52c1a', 900); });
const uHotTop = cell(300, 90, (w, h) => { box('#a52c1a', 0, 0, w, h); txt('손난로 핫팩', w / 2, h / 2 + 2, 46, '#ffe9b8', 900); });
const uChocoFace = cell(330, 150, (w, h) => { box('#4b2918', 0, 0, w, h, 5); box('#d2a24a', 0, 0, 78, h, 5); g.strokeStyle = '#a77a2c'; g.lineWidth = 3; for (let x = 10; x < 78; x += 13) { g.beginPath(); g.moveTo(x, 4); g.lineTo(x - 6, h - 4); g.stroke(); } txt('밀크', 206, 44, 32, '#e8c88c', 800); txt('초콜릿', 206, 92, 56, '#fff1d2', 900); box('#d2a24a', 106, 128, 200, 5); });
const uChocoTop = cell(300, 70, (w, h) => { box('#3b1f12', 0, 0, w, h); txt('초콜릿', w / 2, h / 2 + 2, 44, '#e8c88c', 900); });
const uWicker = cell(256, 64, (w, h) => { box('#8f6236', 0, 0, w, h); for (let y = 0; y < 5; y++) for (let x = 0; x < 16; x++) box((x + y) % 2 ? '#b98a52' : '#a2733f', x * 16 + 1, y * 13 + 1, 14, 11, 4); });
const uTangTag = cell(190, 90, (w, h) => { box('#fdf7e2', 0, 0, w, h, 6); txt('제철 귤', w / 2, h / 2 + 2, 42, '#c9601a', 900); });
const uIce = cell(240, 110, (w, h) => { box('#2b6ea3', 0, 0, w, h); txt('아이스크림', w / 2, 58, 44, '#eaf6ff', 900); });
const tex = new T.CanvasTexture(cv); tex.anisotropy = 8;

/* ───────── 도형 모으기: 색 + 그림 자리 + 빛 종류(k: 0 보통 · 1 켜진 것 · 2 초(그림 자리 v가 높을수록 밝음) · 3 꺼진 등·간판) ───────── */
class Pile {
    constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
    add(geo, m, col = 0xffffff, uv = null, k = 0, shade = null) {
        const q = geo.index ? geo.toNonIndexed() : geo; if (m) q.applyMatrix4(m); const a = q.attributes, c = new T.Color(col), w = uv || WHITE;
        for (let i = 0; i < a.position.count; i++) { const x = a.position.getX(i), y = a.position.getY(i), z = a.position.getZ(i), s = shade ? shade(x, y, z) : 1; this.p.push(x, y, z); this.n.push(a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)); this.c.push(c.r * s, c.g * s, c.b * s, k); this.u.push(w[0] + (w[2] - w[0]) * a.uv.getX(i), w[1] + (w[3] - w[1]) * a.uv.getY(i)); }
    }
    box(w, h, d, x, y, z, col, k = 0, ry = 0, shade) { this.add(new T.BoxGeometry(w, h, d), new T.Matrix4().makeRotationY(ry).setPosition(x, y, z), col, null, k, shade); }
    pic(w, h, x, y, z, uv, { k = 0, ry = 0, rx = 0, rz = 0, col = 0xffffff } = {}) { this.add(new T.PlaneGeometry(w, h), new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z), col, uv, k); }
    pack(w, h, d, x, y, z, col, uv, ry = 0, rx = 0) { const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y + h / 2, z); this.add(new T.BoxGeometry(w, h, d), m, col); this.add(new T.PlaneGeometry(w, h).translate(0, 0, d / 2 + .002), m, 0xffffff, uv); }
    tube(r0, r1, h, x, y, z, col, uv, k = 0, seg = 10, open = true) { this.add(new T.CylinderGeometry(r0, r1, h, seg, 1, open), new T.Matrix4().makeTranslation(x, y + h / 2, z), col, uv, k); }
    disc(r, x, y, z, col, uv, k = 0, seg = 12) { this.add(new T.CircleGeometry(r, seg).rotateX(-Math.PI / 2), new T.Matrix4().makeTranslation(x, y, z), col, uv, k); }
    ball(r, x, y, z, col, sy = 1, seg = 9) { this.add(new T.SphereGeometry(r, seg, seg - 3).scale(1, sy, 1), new T.Matrix4().makeTranslation(x, y, z), col); }
    mesh(m) { const o = new T.BufferGeometry(), f = (k, a, n) => o.setAttribute(k, new T.Float32BufferAttribute(a, n)); f('position', this.p, 3); f('normal', this.n, 3); f('aC', this.c, 4); f('aU', this.u, 2); const q = new T.Mesh(o, m); q.frustumCulled = false; return q; }
}

/* ───────── 빛: 정전이라 형광등은 다 꺼짐. 계산대 위의 초 하나 + 벽의 초록 비상등 + 유리로 들어온 내 전조등 ───────── */
Object.assign(U, { uAt: { value: tex }, uFl: { value: 1 } });
const CD = [.17, 1.06 + .165, -.735], inside = mat(`attribute vec4 aC;attribute vec2 aU;varying vec4 vC;varying vec2 vU;varying vec3 vW,vN,vM,vL;void main(){vC=aC;vU=aU;vL=position;vM=normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`,
`uniform sampler2D uAt;uniform float uFl;varying vec4 vC;varying vec2 vU;varying vec3 vW,vN,vM,vL;
float pl(vec3 l,vec3 n,float w,float r){vec3 d=l-vL;float q=dot(d,d);return max((dot(n,d)/sqrt(q)+w)/(1.+w),0.)/(1.+q*r);}
void main(){vec3 n=normalize(vN),m=normalize(vM);if(!gl_FrontFacing){n=-n;m=-m;}
 vec3 a=vC.rgb*texture2D(uAt,vU).rgb,c;float k=vC.a;
 if(k>.5&&k<1.5)c=a*1.1;else if(k>1.5&&k<2.5){float h=vU.y;c=vC.rgb*vec3(1.,.74,.48)*(.20+1.0*h*h)*uFl;}
 else if(vL.z<.03&&vL.y<3.05&&abs(vL.x)<6.3){
  c=a*(vec3(.020,.026,.040)+vec3(1.,.60,.29)*pl(vec3(${CD.map(v => v.toFixed(3)).join(',')}),m,.55,.85)*1.25*uFl+vec3(.16,.62,.38)*pl(vec3(-3.6,2.6,-5.0),m,.4,.16)*.34+min(lightAt(vW),vec3(1.))*.13*(.35+.65*max(0.,m.z)));
 }else{float up=smoothstep(.45,.75,n.y+(texture2D(uN,vW.xz*.3+vU).r-.5)*.4);a=mix(a,vec3(.74,.80,.90),up*step(.03,vL.z+step(3.05,vL.y)));
  float sp=max(0.,vL.z)*.0+smoothstep(4.2,.0,vL.y)*exp(-max(vL.z,0.)*.45)*step(.02,vL.z);
  c=a*(vec3(.24,.30,.44)*(.65+.45*n.y)*uNt+min(lightAt(vW),vec3(.9))*.40*(.5+.5*max(0.,n.z))+vec3(1.,.60,.30)*.10*uFl*sp*exp(-abs(vL.x-.17)*.45)*(.35+.65*max(0.,-m.z)));}
 gl_FragColor=vec4(fogIt(c,vW,.0021),1.);}`);

/* ───────── 건물 ───────── */
const b = new Pile(), W2 = 6.35, DZ = -5.4, ALU = 0x6f7681, DARK = 0x2a2f38, WALL = 0xd8d0c0;
b.add(new T.PlaneGeometry(12.7, 5.4, 1, 1).rotateX(-Math.PI / 2), new T.Matrix4().makeTranslation(0, .16, -2.7), 0xffffff, WHITE); // 바닥(타일은 아래에서 칸칸이)
for (let i = 0; i < 10; i++) for (let k = 0; k < 4; k++) b.pic(1.27, 1.35, -5.715 + i * 1.27, .165, -.675 - k * 1.35, uFloor, { rx: -Math.PI / 2 });
b.pic(12.7, 2.9, 0, 1.6, DZ, WHITE, { col: WALL }); b.pic(5.4, 2.9, -W2, 1.6, -2.7, WHITE, { ry: Math.PI / 2, col: WALL }); b.pic(5.4, 2.9, W2, 1.6, -2.7, WHITE, { ry: -Math.PI / 2, col: WALL });
b.pic(12.7, 5.4, 0, 3.04, -2.7, WHITE, { rx: Math.PI / 2, col: 0xcfcabd }); for (let i = 1; i < 10; i++) b.box(.02, .012, 5.4, -W2 + i * 1.27, 3.03, -2.7, 0x9d988c); for (let k = 1; k < 4; k++) b.box(12.7, .012, .02, 0, 3.03, -k * 1.35, 0x9d988c);
for (const x of [-4.6, -1.5, 1.5, 4.6]) { b.box(.42, .05, 4, x, 3.0, -2.65, 0x8d8a82); b.box(.30, .03, 3.9, x, 2.96, -2.65, 0xc4c6c4); } // 꺼진 형광등
b.box(.78, .34, .06, -3.6, 2.62, -5.33, 0x2a2f33); b.pic(.72, .28, -3.6, 2.62, -5.295, uExit, { k: 1 }); // 비상구 표시만 켜짐
// 바깥벽·지붕·간판
for (const s of [-1, 1]) { b.box(.3, 4.35, 5.8, s * 6.5, 2.17, -2.75, 0x59606c); b.box(.34, 3.1, .3, s * 6.36, 1.55, .02, 0x7d848f); } b.box(13.3, 4.35, .2, 0, 2.17, -5.6, 0x4a505b); b.box(13.3, .16, 5.9, 0, 4.36, -2.7, 0x59606c); b.box(13.2, .16, .5, 0, .08, .1, 0x8b8f96);
b.box(13.3, 1.2, .5, 0, 3.72, .06, 0x3b4048); b.pic(12.9, 1.02, 0, 3.72, .32, uSign, { col: 0x8d8b84 }); b.box(13.2, .06, .66, 0, 3.12, .1, 0x2d323a); b.box(12.4, .03, .10, 0, 3.08, .30, 0x8f8b80);
{ // 지붕 눈: 가장자리가 울퉁불퉁 · 고드름
    const N = 46, geo = new T.PlaneGeometry(13.6, 1, N, 5), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), k = .5 - p.getY(i), w = Math.sin(x * 1.7) * .05 + Math.sin(x * 4.3 + 1) * .03, a = k * 2.2; p.setXYZ(i, x, 4.42 + .30 * Math.cos(Math.min(1.57, a * .75)) + w * (1 - k) - (k > .8 ? (k - .8) * .5 : 0), -.55 + Math.min(1, k * 1.15) * (.98 + w)); } geo.computeVertexNormals(); b.add(geo, null, 0xc6d2e4);
    b.box(13.5, .28, 5.2, 0, 4.56, -3.1, 0xc6d2e4);
    for (let i = 0; i < 40; i++) { const x = -6.4 + R() * 12.8, h = .12 + R() * R() * .55; b.add(new T.ConeGeometry(.016 + h * .045, h, 5, 1, true).rotateX(Math.PI), new T.Matrix4().makeTranslation(x, 4.36 - h / 2 + (R() < .75 ? 0 : -1.26), R() < .75 ? .37 : .40), 0xaec6e2); }
}
// 유리벽 창틀. 문은 x 1.95~3.05, 오른쪽으로 열려 있음
const frame = (x, w = .07) => b.box(w, 2.85, .09, x, 1.6, .02, ALU); for (const x of [-6.2, -4.6, -3.0, -1.42, 1.9, 3.1, 4.65, 6.2]) frame(x, x === 1.9 || x === 3.1 ? .10 : .07); b.box(12.5, .08, .1, 0, 3.02, .02, ALU); b.box(8.05, .16, .12, -2.15, .24, .02, ALU); b.box(3.15, .16, .12, 4.65, .24, .02, ALU); b.box(1.2, .05, .1, 2.5, 2.42, .02, ALU);
for (const [x, w] of [[3.22, .06], [4.28, .06]]) b.box(w, 2.16, .04, x, 1.32, .1, 0x8a919c); b.box(1.12, .06, .04, 3.75, 2.38, .1, 0x8a919c); b.box(1.12, .09, .04, 3.75, .29, .1, 0x8a919c); b.box(.04, .5, .05, 3.34, 1.3, .15, 0xc9ced6);
b.pic(.44, .19, 3.8, 1.62, .13, uOpen, { k: 0 }); b.pic(.62, .88, -5.4, 1.75, .07, uPosters[1]); b.pic(.62, .88, 5.6, 1.75, .07, uPosters[0]);

/* ───────── 물건 ───────── */
const cup = (x, y, z) => { const i = R() * 5 | 0, r = .078; b.tube(r, r * .78, .125, x, y, z, 0xffffff, uCups[i], 0, 10); b.disc(r * 1.05, x, y + .127, z, 0xffffff, uLids[R() * 3 | 0], 0, 10); };
const bag = (x, y, z, w = .24, h = .32, u = pickOf(uBags)) => { const q = new T.PlaneGeometry(w, h, 4, 4), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i) / w * 2, c = p.getY(i) / h * 2; p.setZ(i, .062 * (1 - a * a) * (1 - c * c * c * c)); p.setX(i, p.getX(i) * (1 - .10 * (1 - Math.abs(c)))); } q.computeVertexNormals(); b.add(q, new T.Matrix4().makeRotationFromEuler(new T.Euler(-.12, (R() - .5) * .4, (R() - .5) * .10)).setPosition(x, y + h / 2, z), 0xffffff, u); };
const packB = (x, y, z, u = pickOf(uPacks)) => b.pack(.17, .12, .08, x, y, z, 0xb9b2a4, u, (R() - .5) * .25);
const oni = (x, y, z) => { const s = new T.Shape(); s.moveTo(-.07, 0); s.lineTo(.07, 0); s.lineTo(0, .125); s.closePath(); const e = new T.ExtrudeGeometry(s, { depth: .055, bevelEnabled: false }), p = e.attributes.position, u = e.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / .14 + .5, p.getY(i) / .125); b.add(e, new T.Matrix4().makeRotationY((R() - .5) * .3).setPosition(x, y, z - .03), 0xffffff, pickOf(uOni)); };
const BC = [0x7a2016, 0xd8892a, 0xe9e6da, 0x5e8a4a, 0x9fc6dc, 0x4a2e1e];
const bottle = (x, y, z, i = R() * 6 | 0) => { const r = .042; b.tube(r, r, .10, x, y, z, BC[i], null, 0, 8); b.tube(r * 1.02, r * 1.02, .06, x, y + .08, z, 0xffffff, uDrink[i], 0, 8); b.tube(r * .36, r, .06, x, y + .15, z, BC[i], null, 0, 8); b.tube(.017, .017, .025, x, y + .21, z, i === 4 ? 0x3a6ea8 : 0xe6e2d6, null, 0, 6, false); };
const can = (x, y, z, i = R() * 6 | 0) => { b.tube(.038, .038, .12, x, y, z, 0xffffff, uDrink[i], 0, 8); b.disc(.037, x, y + .121, z, 0xaab0b8, null, 0, 8); };
/* 한 칸을 왼쪽부터 채움. 사람들이 가져가서 군데군데 비고, 남은 것은 앞줄이 먼저 없어짐 */
function fill(x0, x1, y, z, step, make, left = .55, deep = 2, dz = .13) { let run = 0, on = true, kind = R(); for (let x = x0 + step / 2; x < x1 - step * .4; x += step) { if (--run < 0) { on = R() < left; run = 1 + R() * 3.5 | 0; } if (!on) continue; for (let d = 0; d < deep; d++) if (d || R() < .72) make(x + (R() - .5) * .02, y, z - d * dz); } }
// 진열대: 칸마다 뒤판·선반·값표. 안쪽으로 갈수록 어두움
function shelf(x0, x1, z, h, ys, goods, depth = .42) {
    const w = x1 - x0, xm = (x0 + x1) / 2; b.box(w, h, .05, xm, .16 + h / 2, z - depth, 0x8f8b80, 0, 0, (x, y) => .62 + .2 * y / h); for (const x of [x0, x1]) b.box(.05, h, depth, x, .16 + h / 2, z - depth / 2, 0x9a978d); b.box(w, .03, depth, xm, .16 + h, z - depth / 2, 0xb5b1a6); b.box(w, .12, depth, xm, .22, z - depth / 2, 0x55585e);
    ys.forEach((y, i) => { b.box(w - .05, .025, depth, xm, y, z - depth / 2, 0xa9a59a, 0, 0, (x, yy, zz) => zz < z - depth * .5 ? .5 : 1); b.pic(w - .06, .05, xm, y - .005, z + .004, [uTag[0], uTag[1], uTag[0] + (uTag[2] - uTag[0]) * Math.min(1, w / 3.2), uTag[3]]); const [s, m, l, d, q] = goods[i % goods.length]; fill(x0 + .05, x1 - .05, y + .014, z - .10, s, m, l, d, q); });
}
shelf(-6.0, -4.3, -1.7, 1.42, [.34, .68, 1.0, 1.3], [[.25, (x, y, z) => bag(x, y, z, .22, .28), .5, 1], [.19, packB, .5, 2], [.19, cup, .55, 2, .17], [.16, packB, .4, 2]]);
shelf(-4.2, -1.75, -1.7, 1.42, [.34, .68, 1.0, 1.3], [[.19, cup, .6, 2, .17], [.19, cup, .45, 2, .17], [.18, packB, .55, 2], [.17, oni, .34, 2]]);
shelf(3.35, 6.1, -2.0, 1.75, [.34, .78, 1.2, 1.6], [[.29, (x, y, z) => bag(x, y, z, .27, .36), .62, 1], [.28, (x, y, z) => bag(x, y, z, .25, .34), .48, 1], [.28, (x, y, z) => bag(x, y, z, .25, .33), .55, 1], [.19, cup, .4, 2, .17]]);
shelf(1.75, 6.1, -4.9, 2.2, [.34, .76, 1.18, 1.6, 2.02], [[.2, packB, .5, 2], [.19, cup, .55, 2, .17], [.2, packB, .4, 2], [.26, (x, y, z) => bag(x, y, z, .23, .3), .5, 1], [.19, cup, .35, 1]]);
{ // 음료 냉장고: 문 네 짝, 안은 차가운 불. 하나는 불이 나감
    const x0 = -6.2, w = 1.18, z = -4.75; for (let i = 0; i < 4; i++) { const xm = x0 + w * (i + .5), dead = i === 2; b.pic(w, 2.1, xm, 1.3, z - .5, WHITE, { col: dead ? 0x20262e : 0x55707f }); for (const s of [-1, 1]) if (!dead) b.box(.03, 1.95, .03, xm + s * .5, 1.3, z - .04, 0x9fb0bc);
        [.42, .84, 1.26, 1.68, 2.06].forEach((y, r) => { b.box(w - .06, .02, .42, xm, y, z - .26, dead ? 0x3a424c : 0x9db6c6); fill(xm - w / 2 + .07, xm + w / 2 - .07, y + .01, z - .14, .098, r % 2 ? can : bottle, .62, 1); });
        for (const s of [-1, 1]) b.box(.06, 2.15, .07, xm + s * w / 2, 1.3, z + .01, 0x4a515b); b.box(.03, .5, .05, xm + w / 2 - .13, 1.3, z + .06, 0xb9c0c8); }
    b.box(w * 4, .42, .5, x0 + w * 2, 2.56, z - .2, 0x2c6a8c); b.box(w * 4, .20, .5, x0 + w * 2, .26, z - .2, 0x3a424c);
}
// 계산대 뒤 벽: 작은 선반 + 불 켜진 차림표 + 벽시계
b.box(3.0, 2.86, .08, .15, 1.6, -2.75, 0xb8ab94); for (let i = 0; i < 3; i++) { b.box(.96, .56, .05, -.85 + i * 1.0, 2.52, -2.68, 0x3a3d44); b.pic(.90, .50, -.85 + i * 1.0, 2.52, -2.65, uBoards[i], { col: 0x9c978c }); }
for (const y of [1.36, 1.72]) { b.box(2.7, .025, .24, .15, y, -2.6, 0x7d6a50); fill(-1.15, 1.45, y + .013, -2.56, .19, y > 1.5 ? packB : can, .5, 1); }
// 계산대
const CT = 1.06; b.box(2.85, .84, .70, .15, .58, -1.10, 0x7a5a3c, 0, 0, (x, y, z) => .62 + .45 * y); for (let i = 0; i < 6; i++) b.box(.012, .80, .012, -1.03 + i * .474, .58, -.745, 0x4c3622); b.box(3.0, .06, .82, .15, CT - .03, -1.10, 0xb08c62); b.box(2.86, .10, .72, .15, .2, -1.1, 0x2e2a28);
b.box(.02, .40, .02, .17, CT + .20, -1.275, 0x8d949e); b.box(.70, .40, .015, .17, CT + .40, -1.262, 0xb9ad92, 0, .03); b.pic(.69, .39, .17, CT + .40, -1.25, uNote, { ry: .03 }); // 쪽지는 계산대 위에 세워 둠
{ // 계산기 · 호빵 찜기 · 앞사람들이 두고 간 돈
    b.box(.10, .20, .10, 1.36, CT + .10, -1.2, DARK); b.box(.44, .30, .05, 1.36, CT + .33, -1.2, DARK, 0, -.12); b.pic(.38, .24, 1.357, CT + .33, -1.172, uScreen, { col: 0x1a1d22, ry: -.12 }); b.box(.42, .10, .36, 1.36, CT + .05, -1.25, 0x3a3f48);
    const x = -.98, z = -1.12; b.tube(.22, .24, .10, x, CT, z, 0x9aa0a8, null, 0, 18, false); for (const y of [.12, .30, .48]) { b.disc(.19, x, CT + y, z, 0xc9ced4, null, 0, 18); b.tube(.195, .195, .012, x, CT + y - .006, z, 0xe6eaee, null, 0, 18); } for (const [a, r, y] of [[.6, .10, .12], [2.4, .11, .12], [4.5, .10, .12], [1.2, .10, .30], [5.2, .09, .30]]) b.ball(.068, x + Math.cos(a) * r, CT + y + .042, z + Math.sin(a) * r, 0xf6eeda, .72); b.tube(.22, .22, .07, x, CT + .66, z, 0xb8402c, null, 0, 18, false); b.tube(.03, .03, .05, x, CT + .73, z, 0x2a2f38, null, 0, 8, false); b.disc(.17, x, CT + .655, z, 0x7c6c4c, null, 0, 18); for (let i = 0; i < 6; i++) { const a = i * 1.047; b.box(.01, .56, .01, x + Math.cos(a) * .205, CT + .38, z + Math.sin(a) * .205, 0xc9ced4); }
b.box(.40, .035, .24, .17, CT + .018, -.98, 0x3f6a78); b.box(.36, .012, .20, .17, CT + .034, -.98, 0x24434e); for (const [bx, bz, r, a] of [[.10, -1.03, .28, -.42], [.24, -1.01, -.30, -.5], [.16, -.97, .08, -.62]]) b.pic(.24, .115, bx, CT + .085, bz, uBill, { rx: a, ry: r }); for (let i = 0; i < 9; i++) b.tube(.017, .017, .006, .02 + R() * .30, CT + .04, -.90 - R() * .05, i % 3 ? 0xc8ccd2 : 0xc79a4a, null, 0, 8, false);
}
{ // 계산대 앞쪽 접시에 초 하나
    const [x, , z] = CD, V01 = [4 / AW, 0, 4 / AW, 1]; b.tube(.085, .062, .016, x, CT, z, 0xd9d3c6, null, 0, 24, false); b.tube(.036, .040, .12, x, CT + .014, z, 0xf2dfb8, V01, 2, 20, false); b.tube(.0014, .0014, .02, x, CT + .140, z, 0x15100c, null, 0, 5);
    const f = new T.Mesh(new T.PlaneGeometry(.7, .7), mat('varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', FLAME + 'uniform float uFl;varying vec2 vU;void main(){gl_FragColor=vec4(flame(vec2((vU.x-.5)*.7,(vU.y-.5)*.7+.05),uFl,4.),1.);}', { transparent: true, depthWrite: false, blending: T.AdditiveBlending })); f.position.set(x, CT + .150 + .05, z); f.renderOrder = 3; group.add(f);
}
b.pic(1.0, .45, 5.35, .62, .62, uIce, { col: 0xffffff }); b.box(1.3, .82, .72, 5.35, .50, .25, 0xdfe6ec); b.box(1.32, .10, .74, 5.35, .95, .25, 0x8fa4b4); b.box(1.3, .14, .72, 5.35, 1.06, .25, 0xc6d2e4);                              // 문 앞 아이스크림 냉동고(눈에 덮임)
// 바깥: 눈 덮인 파라솔 탁자·의자 · 바람에 밀려온 눈 더미 · 눈삽
{
    const x = -4.2, z = 2.3; b.tube(.025, .025, 2.3, x, 0, z, 0x8d949e, null, 0, 6); b.tube(.5, .5, .04, x, .72, z, 0xb9bec6, null, 0, 16, false); b.ball(.47, x, .75, z, 0xc6d2e4, .22, 14); const u = new T.ConeGeometry(1.25, .5, 8, 1, true); b.add(u, new T.Matrix4().makeTranslation(x, 2.3, z), 0x1d7a68); const s = new T.ConeGeometry(1.12, .46, 8, 1, true); b.add(s, new T.Matrix4().makeTranslation(x, 2.40, z), 0xc6d2e4);
    for (const [a, q] of [[.4, 0], [2.6, .5], [4.6, 0]]) { const X = x + Math.cos(a) * .85, Z = z + Math.sin(a) * .85; b.box(.42, .04, .42, X, .44, Z, 0x2f6fa0, 0, a); b.box(.38, .09, .38, X, .50, Z, 0xc6d2e4, 0, a); b.box(.04, .46, .40, X + Math.cos(a) * .2, .68, Z + Math.sin(a) * .2, 0x2f6fa0, 0, -a); for (const [i, k] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(.03, .44, .03, X + i * .17, .22, Z + k * .17, 0x2f6fa0); }
    const drift = (x0, x1, h, zf) => { const geo = new T.PlaneGeometry(x1 - x0, 1, 26, 7), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const X = p.getX(i) + (x0 + x1) / 2, k = p.getY(i) + .5, e = Math.sin(Math.PI * Math.min(1, Math.max(0, (X - x0) / (x1 - x0)))), w = .75 + .25 * Math.sin(X * 2.1) + .12 * Math.sin(X * 5.7); p.setXYZ(i, X, -.03 + h * e * w * k * k * (3 - 2 * k), zf - k * (zf - .10)); } geo.computeVertexNormals(); b.add(geo, null, 0xc6d2e4); };
    drift(-6.6, 1.7, .52, 1.7); drift(3.2, 6.7, .36, 1.3); b.box(.035, 1.25, .035, 4.62, .72, .34, 0x7d5f3a); b.box(.34, .36, .04, 4.62, .30, .40, 0x7c2c20);
}
group.add(b.mesh(inside));

/* 유리: 비친 하늘·서린 김·아래쪽 성에. 열린 문 자리는 뚫려 있음 */
{
    const q = new Pile(); q.pic(8.1, 2.75, -2.15, 1.65, .03, WHITE); q.pic(3.1, 2.75, 4.65, 1.65, .03, WHITE); q.pic(1.0, 2.05, 3.75, 1.32, .11, WHITE);
    const m = q.mesh(mat(`varying vec3 vL,vW;void main(){vL=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
`varying vec3 vL,vW;void main(){float n=texture2D(uN,vL.xy*.35).r,f=texture2D(uN,vL.xy*1.7).g,mid=smoothstep(-1.9,-1.2,vL.x)*smoothstep(2.4,1.7,vL.x),cx=mix(abs(fract((vL.x+6.2)/1.6)-.5)*2.,abs((vL.x-.24)/1.66),mid);
 float ice=smoothstep(.95,.15,vL.y-.30+(n-.5)*.7)*.55+smoothstep(.80,1.06,cx+(n-.5)*.35)*.30*(.4+.6*smoothstep(2.6,.6,vL.y));ice*=(.55+.8*f)*mix(1.,.55,mid);
 float st=smoothstep(.02,.0,abs(fract((vL.x-vL.y*.42)*.31)-.5)-.055)*.045;
 vec3 c=mix(vec3(.55,.66,.85),vec3(.86,.90,.98),ice);gl_FragColor=vec4(fogIt(c,vW,.0021),clamp(ice*.62+st+.035,0.,.8));}`, { transparent: true, depthWrite: false })); m.renderOrder = 2; group.add(m);
}

/* ───────── 고르는 것: 계산대 위. pick = 앞에 나와 있는 하나(가져가면 사라짐), 통은 그대로 남음 ───────── */
const items = {}, sets = {}, one = f => { const q = new Pile(); f(q); const m = q.mesh(inside); group.add(m); return m; };
{ // 핫팩: 세워 담은 상자 + 앞에 기대 놓은 한 봉
    const x = -.42, z = -1.12; sets.hotpack = one(q => { for (const s of [-1, 1]) q.box(.02, .16, .26, x + s * .20, CT + .08, z, 0xa52c1a); q.box(.42, .13, .02, x, CT + .065, z + .13, 0xc33a26); q.box(.42, .36, .02, x, CT + .18, z - .13, 0xa52c1a); q.pic(.42, .126, x, CT + .41, z - .125, uHotTop); q.box(.42, .13, .015, x, CT + .41, z - .135, 0x7f2012); for (const [i, d] of [[-.09, -.06], [.09, -.055], [-.08, .01], [.10, .03]]) q.pack(.17, .22, .025, x + i, CT + .01, z + d, 0x9c2f1e, uHotFace, i * .4, -.14); });
    items.hotpack = one(q => q.pack(.235, .295, .035, x + .02, CT + .002, z + .23, 0x9c2f1e, uHotFace, .10, -.16));
}
{
    const x = .74, z = -1.14; sets.choco = one(q => { q.box(.44, .12, .24, x, CT + .06, z, 0x3b1f12); q.box(.44, .18, .015, x, CT + .21, z - .12, 0x3b1f12); q.pic(.42, .098, x, CT + .25, z - .11, uChocoTop); for (let i = 0; i < 5; i++) if (i !== 3) q.box(.07, .15, .17, x - .17 + i * .085, CT + .13, z + .01, i % 2 ? 0x4b2918 : 0xc9973f, 0, .04 * i); });
    items.choco = one(q => { q.pack(.36, .165, .03, x, CT + .002, z + .20, 0x3b1f12, uChocoFace, -.08, -.22); });
    sets.tangerine = one(q => { q.add(new T.CylinderGeometry(.27, .20, .15, 18, 1, true), new T.Matrix4().makeTranslation(x, CT + .076, z), 0xffffff, uWicker); q.disc(.25, x, CT + .11, z, 0x5a3c20, null, 0, 18); for (const [a, r, y] of [[0, .17, 0], [1.1, .17, 0], [2.2, .16, 0], [3.3, .17, 0], [4.3, .16, 0], [5.3, .17, 0], [.5, .06, .07], [3.6, .07, .07]]) { const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r; q.ball(.066, X, CT + .15 + y, Z, y ? 0xf08a24 : 0xe2761a, .86, 10); q.box(.012, .012, .012, X, CT + .208 + y, Z, 0x4f7a34); } q.pic(.24, .115, x + .30, CT + .062, z + .16, uTangTag, { rx: -.2, ry: -.15 }); });
    items.tangerine = one(q => { for (const [i, y, d] of [[-.085, 0, 0], [.075, 0, .02], [-.005, .105, .0]]) { q.ball(.078, x - .05 + i, CT + .068 + y, z + .34 + d, 0xee8420, .86, 14); q.box(.016, .014, .016, x - .05 + i, CT + .136 + y, z + .34 + d, 0x4f7a34, 0, .6); } q.add(new T.CircleGeometry(.045, 6).scale(1.5, .7, 1), new T.Matrix4().makeRotationFromEuler(new T.Euler(-.9, .3, .5)).setPosition(x + .02, CT + .255, z + .35), 0x4f8a3a); });
}
const SPOT = { hotpack: [-.40, CT + .15, -.89, .62, .52], choco: [.74, CT + .14, -.94, .62, .52], tangerine: [.70, CT + .14, -.80, .62, .52], none: [2.5, 1.3, 0, .95, 1.5] }; // 누르는 자리: x y z 폭 높이
/* 가져간 물건을 대시보드에 놓을 그림: 같은 입체를 가까이서 한 번 찍음 */
function shoot(renderer, k) {
    const rt = new T.WebGLRenderTarget(256, 256, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), s = new T.Scene(), m = items[k].clone(); m.visible = true; s.add(m); const c = SPOT[k], r = k === 'choco' ? .21 : .19, cam = new T.OrthographicCamera(-r, r, r, -r, .1, 9); cam.position.set(c[0] - .12, c[1] + .12, c[2] + 1.6); cam.lookAt(V(c[0] + (k === 'tangerine' ? -.05 : .02), c[1] - (k === 'choco' ? .055 : .005), c[2]));
    const col = new T.Color(), a = renderer.getClearAlpha(); renderer.getClearColor(col); renderer.setClearColor(0, 0); U.uFl.value = 2.8; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(s, cam); U.uFl.value = 1; renderer.setRenderTarget(null); renderer.setClearColor(col, a); return rt.texture;
}
return { group, items, sets, SPOT, shoot, tick: t => { U.uFl.value = flick(t, 4); } };
};
