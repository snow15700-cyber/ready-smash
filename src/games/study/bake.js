// 📖 독서실·카페의 빛 (docs/dev/study.md): 스탠드·창 빛을 지을 때 한 번 계산해 꼭짓점에 적어 둠 → 켜져 있는 동안 진짜 조명 0개
// Bag = 모양 모으기(한 덩어리), bakeLight = 꼭짓점마다 { 등불, 창 하늘빛, 구석 그늘, 햇빛이 닿나(낮·노을·밤) }
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const KIND = { plain: 0, woodX: 1, woodY: 2, woodZ: 3, floor: 4, glow: 5, leaf: 6, cloth: 7, metal: 8, steel: 9 };
const M = new THREE.Matrix4(), EU = new THREE.Euler(), C = new THREE.Color();

export class Bag {
  constructor() { this.list = []; this.at = new THREE.Matrix4(); this.ry = 0; }
  frame(x = 0, y = 0, z = 0, ry = 0) { this.ry = ry; this.at.makeRotationY(ry).setPosition(x, y, z); return this; }
  put(g, color, kind, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    M.makeRotationFromEuler(EU.set(rx, ry, rz, 'YXZ')).setPosition(x, y, z).premultiply(this.at); g.applyMatrix4(M);
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); // 둥근 상자는 순서표가 없음
    const n = g.attributes.position.count, c = new Float32Array(n * 3), k = new Float32Array(n).fill(kind); C.set(color); for (let i = 0; i < n; i++) C.toArray(c, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aK', new THREE.BufferAttribute(k, 1)); g.deleteAttribute('uv'); this.list.push(g); return g;
  }
  // step = 이 간격(m)으로 잘게 나눔 (빛 웅덩이가 보이는 넓은 면만)
  box(w, h, d, color, x, y, z, { k, ry = 0, rx = 0, rz = 0, step = 0 } = {}) {
    const s = (v) => (step ? Math.max(1, Math.round(v / step)) : 1);
    if (k === 'wood') { const long = Math.max(w, h, d); k = long === h ? KIND.woodY : (long === w) === (Math.abs(Math.sin(ry + this.ry)) < 0.7) ? KIND.woodX : KIND.woodZ; }
    return this.put(new THREE.BoxGeometry(w, h, d, s(w), s(h), s(d)), color, k ?? KIND.plain, x, y, z, ry, rx, rz);
  }
  cyl(r0, r1, h, color, x, y, z, { k, n = 12, open = false, rx = 0, rz = 0 } = {}) { return this.put(new THREE.CylinderGeometry(r0, r1, h, n, 1, open), color, k ?? KIND.plain, x, y, z, 0, rx, rz); }
  merge() { const g = mergeGeometries(this.list); this.list.forEach((q) => q.dispose()); this.list = []; return g; }
}

// 빛을 쏘아 볼 방향 (위쪽 반구, 코사인 비율로 고르게)
const RAYS = []; { const n = 56, ga = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < n; i++) { const r = Math.sqrt((i + 0.5) / n), a = i * ga; RAYS.push([r * Math.cos(a), Math.sqrt(1 - r * r), r * Math.sin(a)]); } }

// 긴 일을 잘게 나눔: work ms 일하고 한 번 쉼. 화면 한 장이 오래 걸리는 컴퓨터에서는 그만큼 더 일함(안 그러면 준비가 한없이 밀림)
export function resting(work = 7) { let at = performance.now(), big = work; return async () => { const t = performance.now(); if (t - at < big) return; await new Promise((r) => setTimeout(r)); at = performance.now(); big = Math.min(150, Math.max(work, (at - t) * 0.7)); }; }

// 상자(가리는 것)에 막히나. far = 거기까지만
function blocked(B, ox, oy, oz, dx, dy, dz, far) {
  const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
  for (let i = 0; i < B.length; i++) {
    const b = B[i]; let a = (b[0] - ox) * ix, c = (b[3] - ox) * ix, t0 = a < c ? a : c, t1 = a < c ? c : a;
    a = (b[1] - oy) * iy; c = (b[4] - oy) * iy; t0 = Math.max(t0, a < c ? a : c); t1 = Math.min(t1, a < c ? c : a); if (t0 > t1) continue;
    a = (b[2] - oz) * iz; c = (b[5] - oz) * iz; t0 = Math.max(t0, a < c ? a : c); t1 = Math.min(t1, a < c ? c : a);
    if (t0 <= t1 && t1 > 0.01 && t0 < far && !(t0 < 0 && t1 > far)) return true;
  }
  return false;
}

/* env = { boxes: 가리는 상자 [x0,y0,z0,x1,y1,z1], lamps: [{ p, i, r, shade }], rooms: [{ x0, x1, top }](창 z = 0), suns: [낮, 노을, 밤 방향] } */
export function sampler(env) {
  const { boxes, lamps, rooms, suns } = env;
  return (px, py, pz, nx, ny, nz, out, rays = RAYS) => {
    const ox = px + nx * 0.03, oy = py + ny * 0.03, oz = pz + nz * 0.03, room = rooms.find((r) => px <= r.x1) || rooms.at(-1);
    let tx, tz, ty; if (Math.abs(ny) < 0.9) { const l = Math.hypot(nx, nz); tx = nz / l; ty = 0; tz = -nx / l; } else { tx = 1; ty = -nx / ny; tz = 0; const l = Math.hypot(tx, ty); tx /= l; ty /= l; }
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    let win = 0, open = 0;
    for (const [a, u, b] of rays) {
      const dx = tx * a + nx * u + bx * b, dy = ty * a + ny * u + by * b, dz = tz * a + nz * u + bz * b;
      if (blocked(boxes, ox, oy, oz, dx, dy, dz, dz > 0 ? -oz / dz : 1.6)) continue; // 창으로 나가는 빛 · 가까이 막는 것이 없으면 열린 곳
      open++; if (dz > 0.01) { const t = -oz / dz, x = ox + dx * t, y = oy + dy * t; if (x > room.x0 && x < room.x1 && y > 0.05 && y < room.top) win += dy > 0 ? 1 : 0.6; }
    }
    let lamp = 0;
    for (const L of lamps) {
      const dx = L.p[0] - ox, dy = L.p[1] - oy, dz = L.p[2] - oz, d2 = dx * dx + dy * dy + dz * dz; if (d2 > L.r * L.r || (L.room !== undefined && rooms[L.room] !== room)) continue;
      const d = Math.sqrt(d2), nl = (dx * nx + dy * ny + dz * nz) / d; if (nl <= 0) continue; const down = dy / d, s = L.shade ? (down > 0 ? 0.35 + 0.65 * Math.min(1, down * 1.5) : 0.35 + 0.35 * -down) : 1;
      if (d > 0.35 && blocked(boxes, ox, oy, oz, dx / d, dy / d, dz / d, d - 0.12)) continue;
      lamp += (L.i * nl * s * (1 - d / L.r)) / (d2 + 0.09);
    }
    out[0] = lamp; out[1] = win / rays.length; out[2] = open / rays.length;
    for (let i = 0; i < 3; i++) { const s = suns[i], t = s[2] > 0 ? -oz / s[2] : 0; out[3 + i] = t > 0 && nx * s[0] + ny * s[1] + nz * s[2] > 0 && !blocked(boxes, ox, oy, oz, s[0], s[1], s[2], t) ? 1 : 0; }
    return out;
  };
}

export async function bakeLight(g, sample, rest) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, N = p.length / 3, L = new Float32Array(N * 3), S = new Float32Array(N * 3), o = [];
  for (let i = 0; i < N; i++) { if (!(i % 60)) await rest(); const j = i * 3; sample(p[j], p[j + 1], p[j + 2], n[j], n[j + 1], n[j + 2], o); L.set(o.slice(0, 3), j); S.set(o.slice(3, 6), j); }
  g.setAttribute('aL', new THREE.BufferAttribute(L, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 3)); return g;
}
export const FEW = RAYS.filter((_, i) => i % 3 === 0); // 책처럼 많은 것은 듬성듬성

function noiseTex() { // 256×256: 빨강 = 아무 값, 초록 = 빨강을 (37, 17)만큼 민 값 → 한 번 읽어 앞뒤 두 층을 얻음
  const n = 256, v = new Uint8Array(n * n), a = new Uint8Array(n * n * 4); let s = 9; for (let i = 0; i < n * n; i++) { s = (s * 16807) % 2147483647; v[i] = (s >> 8) & 255; }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x; a[i * 4 + 1] = v[i]; a[i * 4] = v[((y + 17) % n) * n + ((x + 37) % n)]; a[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(a, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
/* ── 재질 ── U = 방 전체가 같이 쓰는 값(시각에 따라 바뀜) */
export const U = {
  uLamp: { value: new THREE.Color('#ffc486') }, uLampK: { value: 1 }, uSky: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunD: { value: new THREE.Vector3(0, 1, 1) }, uSunW: { value: new THREE.Vector3(1, 0, 0) },
  uNoise: { value: noiseTex() }, uHor: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uGlow: { value: 1 }, uExp: { value: 1 }, uFrame: { value: new THREE.Vector4(1.75, 0.045, 3.45, 7.4) },
};
const LIGHT = /* glsl */`
uniform vec3 uLamp,uSky,uAmb,uSun,uSunD,uSunW,uHor,uTop,uGround; uniform float uLampK,uGlow,uExp; uniform vec4 uFrame;
varying vec3 vP,vN,vC,vL,vS;
uniform sampler2D uNoise;
#ifdef CAB
uniform vec2 uPass;
#endif
float h1(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noi(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec2 r=textureLod(uNoise,(i.yz+vec2(37.,17.)*i.x+f.yz+.5)/256.,0.).yx;return mix(r.x,r.y,f.x);} // 무늬 그림 한 번 읽기 (예전 = 그 자리에서 8번 계산)
// 창틀 사이로 보이나: 창 자리(x,y), 흐린 정도 b
float pane(vec2 q,float b){float x=abs(fract(q.x/uFrame.x+.5)-.5)*uFrame.x,W=vP.x>21.?5.5:uFrame.w,y=min(abs(q.y-uFrame.z),min(q.y-.08,W-q.y));return smoothstep(uFrame.y-b,uFrame.y+b,x)*smoothstep(uFrame.y-b,uFrame.y+b,y);}
vec3 lit(vec3 n,float wrap){
  float sv=dot(vS,uSunW),nl=max(0.,dot(n,uSunD)),s=0.;
  if(sv>.01&&nl>0.){float t=-vP.z/uSunD.z;vec2 q=vP.xy+uSunD.xy*t;s=pane(q,.012+t*.012);}
  float ao=vL.z*vL.z*.75+.25;
  return uAmb*ao*(.86+.14*n.y)+uSky*vL.y*1.9+uLamp*vL.x*uLampK+uSun*nl*sv*s*wrap;
}
vec3 tone(vec3 x){x*=uExp;return clamp((x*(2.2*x+.05))/(x*(2.1*x+.62)+.12),0.,1.);}
`;
const FRAG = /* glsl */`
varying float vK;
void main(){
  vec3 n=normalize(vN),v=normalize(cameraPosition-vP),c=vC; if(!gl_FrontFacing&&vK>5.5&&vK<6.5)n=-n;
  int k=int(vK+.5); float gloss=0.;
  if(k==5){float e=.72+.28*max(0.,dot(n,v));gl_FragColor=vec4(tone(c*uGlow*e),1.);
#include <colorspace_fragment>
    return;}
  if(k>=1&&k<=4){
    vec3 q=vP; if(k==2)q=q.yxz; if(k==3)q=q.zyx; // 결 = 첫째 칸 방향
    float id=0.;
    if(k==4){float w=.165,r=floor(q.z/w);id=h1(vec3(r,floor(q.x/1.9+h1(vec3(r,3.,1.))*5.),2.));float e=abs(fract(q.z/w)-.5)*w,j=abs(fract(q.x/1.9+h1(vec3(r,3.,1.))*5.)-.5)*1.9;c*=.8+.38*id;c*=1.-.45*smoothstep(w*.5-.006,w*.5,e)-.35*smoothstep(.944,.95,j);q+=id*31.;}
    float a=noi(vec3(q.x*1.7,q.y*16.,q.z*16.)),b=noi(vec3(q.x*4.,q.y*70.,q.z*70.));
    c*=.80+.27*a+.13*b; c=mix(c,c*vec3(1.03,.99,.95),a); gloss=k==4?.75:n.y>.9?.55:.12;
  }
  if(k==7)c*=.95+.1*noi(vP*95.);
  vec3 L=lit(n,1.),o=c*L;
  if(k==6)o+=c*vec3(.7,.9,.35)*(uSky*vL.y+uLamp*vL.x*uLampK*.3)*.35;
  if(k==8){o+=vec3(.5,.42,.32)*pow(max(0.,1.-abs(dot(n,v))),2.)*(uLamp*vL.x*uLampK+uSky*vL.y);}
#ifdef CAB
  { // 엘리베이터 안: 반사 = 줄이 네모난 방 어디에 닿나 계산
    vec3 r=reflect(-v,n);float f=pow(1.-max(0.,dot(n,v)),4.);if(k==9)r=normalize(r+vec3(0.,(noi(vec3(vP.z*160.,vP.y*3.,vP.x))-.5)*.1,(noi(vec3(vP.z*160.,vP.y*3.,5.))-.5)*.05));
    vec3 lo=vec3(35.1,0.,-8.58),hi=vec3(38.3,2.85,-6.22),t3=(mix(lo,hi,step(0.,r))-vP)/(sign(r)*max(abs(r),1e-4));float t=min(t3.x,min(t3.y,t3.z));vec3 h=vP+r*max(0.,t);
    float w=smoothstep(.2,2.7,h.y);vec3 e=vec3(.36,.22,.13)*(.35+.9*w);if(h.y<.02)e=vec3(.145,.088,.052);if(h.y>2.8){vec2 q=abs(h.xz-vec2(36.71,-7.4));float b=.02+t*.05;e=mix(vec3(.5,.4,.28),vec3(2.1,1.75,1.25),smoothstep(b,-b,q.x-.55)*smoothstep(b,-b,q.y-.5));}
    if(k==8)o=c*(L*.35+e*(1.05+f));if(k==9)o=c*(L*.42+e*.72)+e*f*.3;if(k==4)o+=e*(.05+.5*f)*(.4+.6*vL.z);if(k>=1&&k<=3)o+=e*(.025+.22*f);
    float d=vP.x-35.1,y=abs(fract(vP.y/3.4+uPass.x)-.5)*3.4;o+=c*vec3(1.2,.8,.42)*uPass.y*smoothstep(.62,.0,y)*exp(-d*1.1)*max(0.,.35-n.x*.65)*.5; // 문 유리로 지나가는 층 불빛
  }
#else
  if(gloss>0.){ // 바닥·책상에 비친 창과 하늘 (반사 그림 없이 계산으로)
    vec3 r=reflect(-v,n);float f=.03+.62*pow(1.-max(0.,dot(n,v)),4.);
    if(r.z>.02){float t=-vP.z/r.z;vec2 q=vP.xy+r.xy*t;float in1=step(0.,q.y)*step(q.y,uFrame.w);vec3 s=mix(uGround,mix(uHor,uTop,smoothstep(.05,.7,r.y)),smoothstep(.015,.07,r.y));o+=s*pane(q,.03+t*.035)*in1*f*gloss*(.35+.65*vL.z)*(.8+.4*noi(vec3(vP.x*1.5,vP.z*9.,1.)));}
    o+=uLamp*vL.x*uLampK*f*gloss*.12;
  }
#endif
  gl_FragColor=vec4(tone(o),1.);
#include <colorspace_fragment>
}`;
export const bakedMat = (cab = false, uniforms = U) => new THREE.ShaderMaterial({ uniforms, defines: cab ? { CAB: 1 } : {}, // cab = 엘리베이터 안 (lift.js)
  side: THREE.DoubleSide,
  vertexShader: 'attribute vec3 color,aL,aS;attribute float aK;varying vec3 vP,vN,vC,vL,vS;varying float vK;void main(){vP=position;vN=normal;vC=color;vL=aL;vS=aS;vK=aK;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: LIGHT + FRAG });

/* 책: 한 권 = 상자 하나를 되풀이해서 그림. list = [{ p: 책등 아래 가운데, s: [폭, 높이, 깊이], d: 책등이 보는 쪽 각도, lean, c: 색, L: [등불, 창빛, 그늘], S: 햇빛 3 }] */
export function booksMesh(list) {
  const g = new THREE.InstancedBufferGeometry(), b = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, -0.5); g.setAttribute('position', b.attributes.position); g.setAttribute('normal', b.attributes.normal);
  const ix = b.index.array, keep = []; for (const f of [0, 1, 2, 4]) keep.push(...ix.slice(f * 6, f * 6 + 6)); g.setIndex(keep); // 앞·위·옆만
  const n = list.length, A = (k, w, f) => { const a = new Float32Array(n * w); list.forEach((q, i) => a.set(f(q), i * w)); g.setAttribute(k, new THREE.InstancedBufferAttribute(a, w)); };
  A('iP', 3, (q) => q.p); A('iS', 3, (q) => q.s); A('iR', 2, (q) => [q.d, q.lean || 0]); A('color', 3, (q) => new THREE.Color(q.c).toArray()); A('aL', 3, (q) => q.L); A('aS', 3, (q) => q.S); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ uniforms: U,
    vertexShader: `attribute vec3 iP,iS,color,aL,aS;attribute vec2 iR;varying vec3 vP,vN,vC,vL,vS;varying vec2 vU;varying float vF,vId;
      void main(){vec3 p=position*iS,n=normal;float a=iR.y,ca=cos(a),sa=sin(a);p.xy=mat2(ca,sa,-sa,ca)*p.xy;n.xy=mat2(ca,sa,-sa,ca)*n.xy;ca=cos(iR.x);sa=sin(iR.x);p.xz=vec2(ca*p.x+sa*p.z,-sa*p.x+ca*p.z);n.xz=vec2(ca*n.x+sa*n.z,-sa*n.x+ca*n.z);
      vU=position.xy;vF=normal.z;vId=fract(iP.x*7.31+iP.y*3.7+iP.z*5.13);vP=iP+p;vN=n;vC=color;vL=aL;vS=aS;gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}`,
    fragmentShader: LIGHT + `varying vec2 vU;varying float vF,vId;void main(){vec3 n=normalize(vN),c=vC;
      if(vF>.5){float e=abs(vU.x)*2.;n=normalize(n+.0);c*=1.-.45*e*e*e;float k=step(.35,vId),y=vU.y;float b=((1.-smoothstep(0.,.012,abs(y-.86)))+(1.-smoothstep(0.,.012,abs(y-.80)))*k+(1.-smoothstep(0.,.012,abs(y-.14)))+step(.55,y)*step(y,.70)*step(.6,fract(vId*9.))*.6);c=mix(c,vec3(.78,.58,.27),clamp(b,0.,1.)*.75*step(e,.86));}
      else if(n.y>.8)c=vec3(.78,.70,.56);
      float sh=mix(1.,.62,smoothstep(.2,1.,vU.y));vec3 L=lit(n,1.);if(vF<.5)L=(uAmb*.4+uSky*vL.y*.8+uLamp*vL.x*uLampK*.5);
      gl_FragColor=vec4(tone(c*L*sh),1.);
#include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}
/* 등불 둘레의 은은한 빛 번짐: 점 한 덩어리 */
export function glowPoints(list) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((q) => q.p), 3)); g.setAttribute('aSize', new THREE.Float32BufferAttribute(list.map((q) => q.size), 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uLamp: U.uLamp, uGlow: U.uGlow, px: { value: 800 } },
    vertexShader: 'attribute float aSize;uniform float px;void main(){vec4 v=modelViewMatrix*vec4(position,1.);v.xyz*=1.-.24/max(.5,-v.z);gl_PointSize=min(900.,aSize*px/max(.2,-v.z));gl_Position=projectionMatrix*v;}',
    fragmentShader: 'uniform vec3 uLamp;uniform float uGlow;void main(){float d=length(gl_PointCoord-.5)*2.;float a=max(0.,1.-d);a=a*a*a;gl_FragColor=vec4(uLamp*a*uGlow*.3,1.);}' });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 4; return o;
}
