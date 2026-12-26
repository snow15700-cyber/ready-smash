// 🪩 얼음 클럽 무대 (docs/dev/iceclub.md 3장): DJ 자리 · 스탠딩 미러볼 · 스피커 · 박자 타는 줄전구 · 터질 때 눈꽃
// 안 움직이는 것 = boothParts(P)로 호수 덩어리에 합침(그리기 +0) · 움직이는 것 = createStage (저마다 한 번에 그림). 진짜 불빛 0, 바닥은 안 빛남(12/24 사용자)
import * as THREE from 'three';
import { pol } from './map.js';
import { VSKIN } from './vskin.js';

const C = { snow: 0xffffff, ice: 0xe2f5fb, ice2: 0xb7dff0, ice3: 0x8fc8e6, iron: 0x3a4350, dark: 0x262c3d, dark2: 0x39415a, red: 0xd8483f, steel: 0x9aa6bb, wood: 0xc08a5a, orange: 0xf6a13c };
const PINK = 0xff8fc0, SKY = 0x7fd0ff, AMBER = 0xffc766, MINT = 0x8ff0c8, { PI } = Math;
export const BALL = { x: -1.62, y: 3.35, z: -0.62, r: 0.62 }; // 미러볼 가운데 (얼음에서 잰 높이)
const SPK = [[-1.72, 0.86, -0.42], [1.72, 0.86, 0.42]], SPK_Y = 0.42, DESK = { z: 0.98, y: 0.82, h: 0.5 }; // 스피커 [x, z, 도는 각] · DJ 책상

/* 🏮 둘레 줄전구 알 자리 (줄 = spots.js rope와 같은 셈) */
export function lakeBulbs() {
  const o = []; for (let i = 0; i < 12; i++) { const [ax, az] = pol(23.4, 15 + i * 30), [bx, bz] = pol(23.4, 45 + i * 30), L = Math.hypot(bx - ax, bz - az), n = Math.max(3, Math.round(L)); for (let k = 1; k < n; k++) { const t = k / n; o.push([ax + (bx - ax) * t, 3.4 - 0.75 * 4 * t * (1 - t) - 0.08, az + (bz - az) * t]); } } return o;
}

/* 안 움직이는 것: P = 모양 모으는 통(build.js Pile, 호수 틀) */
export function boothParts(P, k) {
  const g = (geo, c, x, y, z, ry = 0, rx = 0, rz = 0) => P.put(k, geo, c, x, y, z, ry, rx, rz);
  // 얼음을 깎은 둥근 책상 (DJ 앞을 반달로 감쌈) + 앞에 탁구채 무늬
  const arc = (r0, r1, h, c, y) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, PI * 0.12, PI * 0.88, false); s.absarc(0, 0, r0, PI * 0.88, PI * 0.12, true); g(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 9 }).rotateX(PI / 2), c, 0, y + h, 0); };
  arc(0.98, 1.42, DESK.h, C.ice, DESK.y - 0.06); arc(0.9, 1.52, 0.09, C.snow, DESK.y + DESK.h - 0.06);
  g(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 14), C.red, 0, DESK.y + 0.25, 1.43, 0, PI / 2); g(new THREE.BoxGeometry(0.075, 0.17, 0.04), C.wood, 0.115, DESK.y + 0.07, 1.43, 0, 0, 0.62); g(new THREE.SphereGeometry(0.06, 7, 5), C.orange, -0.24, DESK.y + 0.36, 1.42);
  const top = DESK.y + DESK.h + 0.03; // 턴테이블 2대 + 가운데 믹서
  for (const s of [-1, 1]) { g(new THREE.BoxGeometry(0.5, 0.07, 0.42), C.dark2, s * 0.58, top + 0.035, 1.04, s * 0.5); g(new THREE.BoxGeometry(0.025, 0.02, 0.24), C.steel, s * 0.58 + 0.19, top + 0.1, 1.02, s * 0.5 - 0.35); }
  g(new THREE.BoxGeometry(0.36, 0.09, 0.4), C.dark, 0, top + 0.045, 1.2); for (let i = 0; i < 6; i++) P.box('glow', 0.045, 0.02, 0.045, [PINK, SKY, AMBER][i % 3], -0.11 + (i % 3) * 0.11, top + 0.1, 1.13 + Math.floor(i / 3) * 0.13);
  // 🔊 스피커 (눈 모자)
  for (const [x, z, ry] of SPK) {
    const c = Math.cos(ry), s = Math.sin(ry), at = (dx, y, dz) => [x + dx * c + dz * s, y, z - dx * s + dz * c];
    g(new THREE.BoxGeometry(0.86, 1.62, 0.62), C.dark2, ...at(0, SPK_Y + 0.81, 0), ry); g(new THREE.BoxGeometry(0.76, 1.52, 0.03), C.dark, ...at(0, SPK_Y + 0.81, 0.32), ry); g(new THREE.BoxGeometry(0.94, 0.13, 0.7), C.snow, ...at(0, SPK_Y + 1.67, 0), ry);
    g(new THREE.TorusGeometry(0.31, 0.035, 5, 14), C.steel, ...at(0, SPK_Y + 0.5, 0.345), ry); g(new THREE.TorusGeometry(0.2, 0.03, 5, 12), C.steel, ...at(0, SPK_Y + 1.17, 0.345), ry);
  }
  // 🪩 스탠드: 세 발 + 기둥 + 공을 받치는 고리
  const { x, y, z, r } = BALL, base = 0.4; for (const a of [90, 210, 330]) { const q = (a * PI) / 180, L = 0.98; g(new THREE.CylinderGeometry(0.035, 0.05, L, 5), C.iron, x + Math.cos(q) * 0.3, base + 0.36, z + Math.sin(q) * 0.3, -q + PI / 2, -0.72); }
  g(new THREE.CylinderGeometry(0.045, 0.06, y - r - base - 0.45, 6), C.iron, x, (y - r + base + 0.45) / 2, z); g(new THREE.CylinderGeometry(0.17, 0.07, 0.13, 8), C.steel, x, y - r - 0.02, z); g(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 7), C.orange, x, base + 1.3, z);
}

/* 움직이는 것. root = 호수 높이의 묶음 */
export function createStage(root) {
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), junk = [], keep = (o) => { junk.push(o.geometry, o.material); root.add(o); return o; };
  // 🪩 거울 조각: 공은 매끈한 채로 두고 조각·반짝임은 그래픽 카드가 그림
  const ballM = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, n: { value: 1 }, hit: { value: 0 } },
    vertexShader: 'varying vec3 o,v;varying mat3 R;void main(){o=normalize(position);R=mat3(modelMatrix);vec4 w=modelMatrix*vec4(position,1.);v=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform float t,n,hit;varying vec3 o,v;varying mat3 R;const float P=3.14159265;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      void main(){vec3 q=normalize(o);float a=(asin(q.y)/P+.5)*14.,row=floor(a),la=((row+.5)/14.-.5)*P,cs=max(5.,floor(26.*cos(la))),b=(atan(q.z,q.x)/(2.*P)+.5)*cs,col=floor(b),lo=((col+.5)/cs-.5)*2.*P;
      vec2 e=abs(vec2(fract(a),fract(b))-.5);float k=h(vec2(row,col));vec3 c=normalize(R*(vec3(cos(la)*cos(lo),sin(la),cos(la)*sin(lo))+(vec3(k,h(vec2(col,row)),h(vec2(row+9.,col)))-.5)*.16)),r=reflect(-normalize(v),c);
      vec3 sky=mix(vec3(.20,.26,.46),vec3(.62,.74,.94),smoothstep(-.6,.9,r.y));sky=mix(sky,vec3(.93,.96,1.),(1.-n)*.45);
      float w=sin(dot(r,vec3(5.,3.,4.))*2.2+k*2.);vec3 tint=w>.35?vec3(1.,.62,.80):w<-.35?vec3(.50,.84,1.):vec3(1.,.84,.52);sky=mix(sky*(.62+.6*k),tint*(.55+.45*k),.3+.18*n);
      float g=pow(max(0.,sin(k*40.+t*2.1+r.x*5.)),14.);sky+=g*(.55+.6*hit)*vec3(1.,.97,.9);if(row==7.||row==6.)sky*=vec3(1.05,.93,.80);
      float edge=smoothstep(.5,.43,max(e.x,e.y));gl_FragColor=vec4(pow(clamp(sky*mix(.4,1.,edge),0.,1.),vec3(2.2)),1.);
      #include <colorspace_fragment>
      }` });
  const ball = keep(new THREE.Mesh(new THREE.SphereGeometry(BALL.r, 20, 14), ballM)); ball.position.set(BALL.x, BALL.y, BALL.z);
  // ✨ 공 둘레 별빛 (네 갈래)
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; { const c = cv.getContext('2d'); c.translate(32, 32); c.fillStyle = '#fff'; for (let i = 0; i < 2; i++) { c.beginPath(); c.moveTo(0, -31); c.quadraticCurveTo(2, -2, 31, 0); c.quadraticCurveTo(2, 2, 0, 31); c.quadraticCurveTo(-2, 2, -31, 0); c.quadraticCurveTo(-2, -2, 0, -31); c.fill(); c.scale(0.45, 0.45); c.rotate(PI / 4); } }
  const star = new THREE.CanvasTexture(cv); junk.push(star);
  const gp = [], gh = []; for (let i = 0; i < 10; i++) { const y = -0.7 + (i / 9) * 1.5, a = i * 2.4, q = Math.sqrt(Math.max(0, 1 - y * y)); gp.push(BALL.x + Math.cos(a) * q * BALL.r * 1.06, BALL.y + y * BALL.r * 1.06, BALL.z + Math.sin(a) * q * BALL.r * 1.06); gh.push(i / 10); }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg.setAttribute('h', new THREE.Float32BufferAttribute(gh, 1));
  const starM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, n: { value: 1 }, hit: { value: 0 }, px: { value: 1 }, map: { value: star } },
    vertexShader: 'attribute float h;uniform float t,px,hit;varying float k;varying float c;void main(){vec4 v=modelViewMatrix*vec4(position,1.);k=pow(max(0.,sin(t*(.9+h*.8)+h*37.)),6.);c=h;gl_PointSize=px*(.35+.65*k)*(1.+.5*hit)*400./max(2.,-v.z);v.xyz*=1.-.5/max(1.,-v.z);gl_Position=projectionMatrix*v;}',
    fragmentShader: 'uniform sampler2D map;uniform float n;varying float k,c;void main(){vec3 q=c<.33?vec3(1.,.72,.86):c<.66?vec3(.7,.9,1.):vec3(1.,.9,.65);gl_FragColor=vec4(q,texture2D(map,gl_PointCoord).a*k*(.25+.75*n));}' });
  const stars = keep(new THREE.Points(gg, starM)); stars.renderOrder = 4;
  // 🔊 울림판 4개 + 💿 판 2장 (판은 돌아가는 게 보이게 반쪽 딱지)
  const toon = (c) => new THREE.MeshLambertMaterial({ color: c, vertexColors: false });
  const cone = keep(new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 5, 0, PI * 2, 0, PI / 2).rotateX(PI / 2).scale(1, 1, 0.42), toon(0x6f7c98), 4)); cone.frustumCulled = false;
  const dg = new THREE.CylinderGeometry(0.17, 0.17, 0.02, 18).toNonIndexed(), dc = new Float32Array(dg.attributes.position.count * 3); { const p = dg.attributes.position, c = new THREE.Color(); for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3; c.set(x > 0.02 ? 0x5a2f3a : 0x15181f); for (let j = 0; j < 3; j++) c.toArray(dc, (i + j) * 3); } } dg.setAttribute('color', new THREE.BufferAttribute(dc, 3));
  const disc = keep(new THREE.InstancedMesh(dg, new THREE.MeshLambertMaterial({ vertexColors: true }), 2)); disc.frustumCulled = false;
  // 📶 책상 앞 막대: 박자 따라 오르내림
  const BARS = 14, bars = keep(new THREE.InstancedMesh(new THREE.BoxGeometry(0.085, 1, 0.03).translate(0, 0.5, 0), new THREE.MeshBasicMaterial(), BARS)); bars.frustumCulled = false; { const c = new THREE.Color(); for (let i = 0; i < BARS; i++) bars.setColorAt(i, c.set([SKY, MINT, AMBER, PINK][Math.floor(Math.abs(i - (BARS - 1) / 2) / 2)])); }
  // 🏮 줄전구
  const list = lakeBulbs(), bulbs = keep(new THREE.InstancedMesh(VSKIN ? new THREE.IcosahedronGeometry(0.075, 1) : new THREE.OctahedronGeometry(0.095), new THREE.MeshBasicMaterial(), list.length)); bulbs.frustumCulled = false; list.forEach(([x, y, z], i) => { bulbs.setMatrixAt(i, M.makeTranslation(x, y, z)); bulbs.setColorAt(i, new THREE.Color(1, 1, 1)); });
  const cols = [AMBER, PINK, AMBER, SKY].map((c) => new THREE.Color(c)), tmp = new THREE.Color();
  // ❄️ 터질 때 눈꽃: DJ 자리에서 솟아 호수로 내려앉음
  const N = 220, fp = [], fr = []; let sd = 5; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }; for (let i = 0; i < N; i++) { const a = rnd() * PI * 2, d = 2 + Math.sqrt(rnd()) * 9; fp.push(Math.cos(a) * d, 4.2 + rnd() * 3.2, Math.sin(a) * d); fr.push(rnd()); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('h', new THREE.Float32BufferAttribute(fr, 1));
  const flakeM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { u: { value: 0 }, px: { value: 1 } },
    vertexShader: 'attribute float h;uniform float u,px;varying float k,c,a;void main(){float s=max(0.,u-h*.25),r=1.-exp(-s*2.6);vec3 q=vec3(position.x*r,1.6+position.y*r-max(0.,s-.7)*(1.1+h*.9),position.z*r);q.x+=sin(s*2.+h*30.)*.25*s;vec4 v=modelViewMatrix*vec4(q,1.);k=step(.001,s)*smoothstep(4.6,3.2,s)*smoothstep(0.,.3,q.y);c=h;a=s*(1.+h*2.)+h*6.;gl_PointSize=px*min(20.,(110.+90.*h)/max(1.,-v.z));k*=smoothstep(.8,3.,-v.z);gl_Position=projectionMatrix*v;}',
    fragmentShader: 'varying float k,c,a;void main(){vec2 p=gl_PointCoord-.5;float s=sin(a),o=cos(a);p=mat2(o,-s,s,o)*p;float d=length(p),g=atan(p.y,p.x),arm=abs(sin(g*3.))*d;float f=max(smoothstep(.055,.02,arm)*step(d,.46),smoothstep(.13,.09,d));f=max(f,smoothstep(.03,.0,abs(d-.27))*smoothstep(.12,.05,arm));vec3 q=c<.5?vec3(1.):c<.75?vec3(1.,.80,.90):vec3(.78,.93,1.);gl_FragColor=vec4(q,f*k);if(gl_FragColor.a<.02)discard;}' });
  const flakes = keep(new THREE.Points(fg, flakeM)); flakes.frustumCulled = false; flakes.renderOrder = 6; flakes.visible = false;

  let warm = 0, spin = 0;
  const pop = (b) => Math.exp(-(((b % 1) + 1) % 1) * 5); // 박자마다 툭 (1 → 0)
  // beat = 노래 박 · since = 터진 뒤 몇 초(아니면 -1) · calm = 조용한 구간인지 · t = 초 · night 0~1 · px = 화면 배율
  return {
    // heat = 같이 춤추는 사람 수(2명부터 공이 빨라지고 4명부터 눈꽃이 계속 날림) · bar = 16박 마디가 시작된 뒤 몇 초
    tick({ beat, since, calm, t, night, px, dt = 0, heat = 0, bar = 9 }) {
      warm += (Math.min(1, Math.max(0, (heat - 1) / 3)) - warm) * (1 - Math.exp(-dt * 1.5)); spin += dt * warm * 2.2; const hit0 = since >= 0; if (!hit0 && heat >= 4 && bar < 5) since = bar;
      const p = pop(beat) * (calm ? 0.35 : 1), hot = hit0 ? Math.max(0, 1 - since / 3.5) : 0;
      ball.rotation.y = t * 0.55 + spin; for (const m of [ballM, starM]) { m.uniforms.t.value = t % 1000; m.uniforms.n.value = night; m.uniforms.hit.value = Math.max(p * 0.5, hot, warm * 0.7); } starM.uniforms.px.value = px;
      let i = 0; for (const [x, z, ry] of SPK) for (const [y, r] of [[0.5, 0.28], [1.17, 0.175]]) { const c = Math.cos(ry), s = Math.sin(ry), o = 0.33 + p * 0.05; cone.setMatrixAt(i++, M.compose(V.set(x + o * s, SPK_Y + y, z + o * c), Q.setFromEuler(E.set(0, ry, 0)), Sc.set(r, r, r * (0.55 + p * 1.1)))); } cone.instanceMatrix.needsUpdate = true;
      for (const s of [-1, 1]) disc.setMatrixAt(s < 0 ? 0 : 1, M.compose(V.set(s * 0.58 - 0.03, DESK.y + DESK.h + 0.115, 1.04), Q.setFromEuler(E.set(0, s > 0 ? -t * 3.5 + Math.sin(beat * PI * 4) * 0.5 : -t * 3.5, 0)), Sc.set(1, 1, 1))); disc.instanceMatrix.needsUpdate = true;
      for (let k = 0; k < BARS; k++) { const a = PI * (0.17 + 0.66 * (k / (BARS - 1))); if (Math.abs(a - PI / 2) < 0.27) { bars.setMatrixAt(k, M.makeScale(0, 0, 0)); continue; } const h = 0.05 + (calm ? 0.1 : 0.32) * (0.35 * Math.abs(Math.sin(beat * 1.7 + k * 1.9)) + 0.65 * p * (0.6 + 0.4 * Math.sin(k * 2.3 + Math.floor(beat)))); bars.setMatrixAt(k, M.compose(V.set(Math.cos(a) * 1.435, DESK.y - 0.01, Math.sin(a) * 1.435), Q.setFromEuler(E.set(0, PI / 2 - a, 0)), Sc.set(1, Math.max(0.03, h), 1))); } bars.instanceMatrix.needsUpdate = true;
      const odd = Math.floor(beat) & 1; for (let k = 0; k < list.length; k++) { const on = (k & 1) === (odd & 1), b = calm ? (VSKIN ? 1 : 0.6) : on ? 0.62 + 0.55 * p : 0.5; bulbs.setColorAt(k, tmp.copy(cols[(k >> 1) % 4]).lerp(cols[0], hot > 0 ? 0 : 0.35).multiplyScalar((b + hot * 0.3) * (0.55 + 0.45 * night))); } bulbs.instanceColor.needsUpdate = true;
      flakes.visible = since >= 0 && since < 5; flakeM.uniforms.u.value = since; flakeM.uniforms.px.value = px * 1.6;
    },
    dispose() { for (const o of junk) o.dispose(); for (const o of [cone, disc, bars, bulbs]) o.dispose(); },
  };
}
