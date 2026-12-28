// 🪟 창밖 풍경 (docs/dev/study.md 2-1): 광장을 매번 그리지 않음 — 들어올 때 넓은 풍경 사진(색 + 거리)을 한 번 찍고, 시각·날씨가 바뀔 때만 다시 찍음(사용자 확정 12/28)
// 걸을 때는 그 사진을 '거리'만큼 밀어 보여 줌 → 광장을 안 그려도 가까운 집과 먼 바다가 다르게 움직임. 사람·차 없음
// 무엇을 찍나 = src: 게임은 진짜 광장(plazaShot.js), 시안 페이지는 따로 지은 섬(islandShot.js) → { scene, enc 화면과 같은 색으로 나오나, ready(), begin(), set(시각, 날씨), on()·off() 한 장면 앞뒤, end() }
// 찍는 자리 3곳(독서실 2·카페 1), 한 번에 한 장면씩 나눠 찍고(안 끊기게) 다 되면 천천히 겹쳐 바꿈
import * as THREE from 'three';
import { SIZE } from './room.js';

const FADE = 2.4;
export const AT = new THREE.Vector3(1, 10.9, -34.9); // 방의 (0, 0, 0)이 섬에서 있는 곳 = 본관 오른쪽 유리 건물 앞면
const PROBE = [5, 16, 28].map((x) => new THREE.Vector3(x, 2.5, 0.7)), N = [0, 1, 2]; // 유리 바로 바깥 (본관 건물이 안 찍힘)
const FACES = [[[0, 0, 1], [0, 1, 0]], [[1, 0, 0], [0, 1, 0]], [[-1, 0, 0], [0, 1, 0]], [[0, -1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, -1]]];
// 사진 펴는 법: 가로 = 좌우 각도 180° · 세로 = 위아래 −80°~+65°
const MAP = 'const float E0=-1.3963,E1=1.1345;vec2 toUv(vec3 d){return vec2(atan(d.x,d.z)/3.14159+.5,(atan(d.y,length(d.xz))-E0)/(E1-E0));}vec3 toDir(vec2 u){float a=(u.x-.5)*3.14159,e=mix(E0,E1,u.y);return vec3(sin(a)*cos(e),sin(e),cos(a)*cos(e));}';

/* 눈·비: 창밖에만 내리는 점·줄 한 덩어리 */
function falling(rain, n) {
  const a = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const p = [Math.random(), Math.random(), Math.random()]; a.set([...p, ...p], i * 6); e[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, cam: { value: new THREE.Vector3() }, px: { value: 1 } },
    vertexShader: `uniform float t,px;uniform vec3 cam;attribute float e;varying float k;void main(){vec3 B=vec3(${rain ? '46.,30.,46.' : '40.,24.,40.'}),q=position*B+${rain ? 'vec3(t*1.5,-t*(19.+position.x*7.),0.)' : 'vec3(sin(t*.5+position.y*20.)*1.2,-t*(1.+position.x*.8),cos(t*.4+position.x*20.)*1.2)'};q=mod(q-cam,B)-B*.5+cam;float o=step(.35,q.z);${rain ? 'q+=e*vec3(-.045,.62,0.);' : ''}vec4 v=viewMatrix*vec4(q,1.);k=o*smoothstep(${rain ? '23.,8.' : '20.,11.'},-v.z)*smoothstep(1.,3.,-v.z)${rain ? '*(1.-e*.7)' : ''};gl_PointSize=px*(.8+position.z*.7)*34./max(1.,-v.z);gl_Position=projectionMatrix*v;}`,
    fragmentShader: rain ? 'varying float k;void main(){gl_FragColor=vec4(.82,.88,.98,k*.62);}' : 'varying float k;void main(){gl_FragColor=vec4(1.,1.,1.,smoothstep(.5,.2,length(gl_PointCoord-.5))*.85*k);}' });
  const o = rain ? new THREE.LineSegments(g, m) : new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 2; return o;
}

export function makeOutside(ren, src, small = false) {
  const scene = src.scene, FAR = 700, NEAR = 0.4, cam = new THREE.PerspectiveCamera(90, 1, NEAR, FAR), W = small ? 1536 : 3072, H = small ? 1024 : 2048, F = small ? 1024 : 2048;
  let wx = 'clear', fade = 1, shots = 0, queue = [], face = null, turn = false, dead = false;

  /* 사진 두 벌(지금 · 바뀌기 전) × 자리 3곳: 색 + 1/거리(부드럽게 뭉갠 것을 읽음 → 나무·지붕이 조각나지 않음) */
  const pic = () => ({ c: new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 }), d: new THREE.WebGLRenderTarget(W / 2, H / 2, { depthBuffer: false, type: THREE.HalfFloatType, format: THREE.RedFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) });
  let now = [pic(), pic(), pic()], next = [null, null, null], old = null;
  const lay = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: null }, z: { value: null }, m: { value: new THREE.Matrix4() }, ax: { value: new THREE.Vector3() }, dist: { value: 0 }, enc: { value: src.enc ? 1 : 0 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D a,z;uniform mat4 m;uniform vec3 ax;uniform float dist,enc;${MAP}void main(){vec3 d=toDir(u),q=abs(d);float w=dot(d,ax);if(w<max(q.x,max(q.y,q.z))-1e-5)discard;vec4 p=m*vec4(d,1.);vec2 s=p.xy/p.w*.5+.5;if(dist<.5){vec3 c=texture2D(a,s).rgb;if(enc>.5)c=mix(pow((c+.055)/1.055,vec3(2.4)),c/12.92,step(c,vec3(.04045)));gl_FragColor=vec4(c,1.);return;}float n=texture2D(z,s).r;float v=${NEAR}*${FAR}./(${FAR}.-n*(${FAR}.-${NEAR}));gl_FragColor=vec4(1./min(900.,v/w),0.,0.,1.);}` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lay), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
  function shoot(i, f) {
    if (!face) { face = new THREE.WebGLRenderTarget(F, F, src.enc ? { samples: 4, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' } : { type: THREE.HalfFloatType, samples: 4 }); if (src.enc) face.isXRRenderTarget = true; /* 화면에 그릴 때와 같은 프로그램·색감을 씀 → 새로 준비할 것이 없음 */ face.depthTexture = new THREE.DepthTexture(F, F, THREE.UnsignedIntType); }
    const [dir, up] = FACES[f], P = next[i] ||= pic(), auto = ren.autoClear, u = lay.uniforms; ren.autoClear = false; cam.position.copy(PROBE[i]).add(AT); cam.up.set(...up); cam.lookAt(cam.position.x + dir[0], cam.position.y + dir[1], cam.position.z + dir[2]); cam.updateMatrixWorld();
    ren.setRenderTarget(face); ren.clear(); src.on?.(); ren.render(scene, cam); src.off?.();
    u.a.value = face.texture; u.z.value = face.depthTexture; u.ax.value.set(...dir); const vr = cam.matrixWorldInverse.clone().setPosition(0, 0, 0); u.m.value.multiplyMatrices(cam.projectionMatrix, vr);
    for (const k of ['c', 'd']) { u.dist.value = k === 'd' ? 1 : 0; ren.setRenderTarget(P[k]); if (!f) ren.clear(); ren.render(qs, qc); } ren.setRenderTarget(null); ren.autoClear = auto; shots++;
  }
  function done(soft) { shooting = false; old?.forEach((p) => { p.c.dispose(); p.d.dispose(); }); old = now; now = next; next = [null, null, null]; fade = U.k.value = soft ? 0 : 1; if (!soft) drop(); face.dispose(); face.depthTexture.dispose(); face = null; bind(); } // 찍을 때만 쓰는 큰 판은 바로 비움
  function drop() { old?.forEach((p) => { p.c.dispose(); p.d.dispose(); }); old = null; }

  /* 창 = 사진을 보여 주는 판 (방 안 물건 뒤에 그려서 가려진 곳은 계산 안 함) */
  const U = { ...Object.fromEntries([0, 1].flatMap((i) => ['a', 'b', 'd', 'p'].map((q) => [q + i, { value: null }]))), side: { value: 0 }, k: { value: 1 }, t: { value: 0 }, sea: { value: src.sea - AT.y } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;uniform sampler2D a0,d0,a1,d1,b0,b1;uniform vec3 p0,p1;uniform float side,k,t,sea;${MAP}
      // 눈에서 나간 줄이 사진 속 풍경과 만나는 곳을 거리 그림으로 찾음
      vec3 hit(sampler2D D,vec3 C,vec3 r){vec3 m=cameraPosition-C;float b=dot(m,r),c=dot(m,m),s=300.;for(int i=0;i<9;i++){vec3 v=m+r*s;float d=1./textureLod(D,toUv(v),4.).r;s=mix(s,-b+sqrt(max(0.,b*b-c+d*d)),i<3?1.:.7);}return m+r*s;}
      vec3 look(sampler2D A,sampler2D B,sampler2D D,vec3 C,vec3 r){vec3 v=hit(D,C,r);vec2 u=toUv(v),q=toUv(r);vec2 gx=dFdx(q),gy=dFdy(q);vec3 c=textureGrad(A,u,gx,gy).rgb;if(k<1.)c=mix(textureGrad(B,u,gx,gy).rgb,c,k);
        vec3 w=v+C;if(w.y<sea+.12){vec2 h=w.xz+vec2(sin(w.z*.21+t*.3),cos(w.x*.17-t*.25))*1.4;float a=sin(h.x*.55+sin(h.y*1.3+t*.5)*1.1)*sin(h.y*1.9+sin(h.x*.43-t*.6)*1.3);c*=1.+smoothstep(.72,1.,a)*exp(-length(v)*.014)*.35;}return c;}
      void main(){vec3 r=normalize(p-cameraPosition),c;c=look(a0,b0,d0,p0,r);if(side>.001)c=mix(c,look(a1,b1,d1,p1,r),side);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
      }` });
  let at = 0; // 카메라가 선 곳: 0 독서실 안쪽 ~ 1 독서실 문 쪽 ~ 2 카페 (소수 = 두 사진 사이를 지나는 중)
  const bind = () => { const i = Math.min(1, Math.floor(at)), f = at - i, pair = f > 0.999 ? [i + 1, i + 1] : [i, i + 1]; U.side.value = f > 0.999 ? 0 : f; pair.forEach((q, j) => { U['a' + j].value = now[q].c.texture; U['d' + j].value = now[q].d.texture; U['b' + j].value = (old || now)[q].c.texture; U['p' + j].value = PROBE[q]; }); }; bind();
  const group = new THREE.Group(), win = (x0, x1, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, h).translate((x0 + x1) / 2, h / 2, 0), mat); m.renderOrder = 1; group.add(m); return m; }, wins = [win(0, SIZE.split, SIZE.top), win(SIZE.split, SIZE.end, SIZE.cafeTop)], snow = falling(false, small ? 500 : 1100), rain = falling(true, small ? 450 : 1000); group.add(snow, rain);

  // 그리는 순서: 사진 → 창 앞의 진짜 모형 → (깊이 지우고) 방
  const front = new THREE.Scene(), fr = new THREE.Frustum(), pm = new THREE.Matrix4(), all = new THREE.Box3(new THREE.Vector3(0, 0, -0.05), new THREE.Vector3(SIZE.end, SIZE.top, 0.05)); front.add(...wins);
  let shooting = false; const steps = (time, w) => [() => { shooting = true; src.begin?.(); src.set(time, w, PROBE[1].clone().add(AT)); wx = w; }, ...N.flatMap((i) => FACES.map((_, f) => () => shoot(i, f))), () => src.end?.()];
  const visible = () => { const few = wx !== 'snow' && src.flurry; snow.visible = wx === 'snow' || (few && wx !== 'rain'); snow.geometry.setDrawRange(0, few ? 220 : Infinity); rain.visible = wx === 'rain'; }; // 겨울엔 맑아도 눈이 조금 흩날림(광장과 같게)
  return {
    group, falls: [snow, rain], falling: visible, get shots() { return shots; }, get busy() { return queue.length > 0; },
    // 처음: 준비가 끝날 때까지 기다렸다가 한 번에 (불러오는 화면 뒤에서)
    async first(time, w) { await src.ready?.(cam); for (const f of steps(time, w)) { if (dead) return; f(); await new Promise((r) => setTimeout(r, 4)); } if (dead) return; done(false); visible(); },
    change(time, w, then) { if (queue.length) src.end?.(); queue = steps(time, w); next.forEach((p) => { p?.c.dispose(); p?.d.dispose(); }); next = [null, null, null]; queue.push(() => { done(true); visible(); then?.(); }); },
    dispose() { if (dead) return; dead = true; if (queue.length || face) src.end?.(); queue = []; drop(); [...now, ...next].forEach((p) => { p?.c.dispose(); p?.d.dispose(); }); face?.depthTexture?.dispose(); face?.dispose(); for (const o of [snow, rain]) { o.geometry.dispose(); o.material.dispose(); } wins.forEach((m) => m.geometry.dispose()); mat.dispose(); lay.dispose(); quad.geometry.dispose(); group.removeFromParent(); front.clear(); src.dispose?.(); },
    back(eye) { if (!fr.setFromProjectionMatrix(pm.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)).intersectsBox(all)) return; ren.render(front, eye); if (src.near) { src.tone(shooting ? 0 : U.k.value); src.near.draw(ren, eye); src.untone(); } ren.clearDepth(); },
    settle() { while (queue.length) queue.shift()(); fade = 1; U.k.value = 1; if (old) { drop(); bind(); } },
    tick(eye, t, dt, px) {
      if (queue.length && (turn = !turn)) queue.shift()(); /* 두 화면에 한 장면씩 = 바뀔 때 안 끊기게 */ if (fade < 1) { fade = Math.min(1, fade + dt / FADE); if (fade === 1) { drop(); bind(); } } U.k.value = fade * fade * (3 - 2 * fade); U.t.value = t; { const x = eye.position.x, c = (v) => Math.min(1, Math.max(0, v)); const v = c((x - 9.5) / 2) + c((x - 20.6) / 0.9); if (v !== at) { at = v; bind(); } } /* 자리 사이를 지날 때만 잠깐 겹침 */ ; wins[1].visible = eye.position.x > SIZE.split;
      for (const o of [snow, rain]) if (o.visible) { o.material.uniforms.t.value = t; o.material.uniforms.cam.value.copy(eye.position); o.material.uniforms.px.value = px; }
    },
  };
}
