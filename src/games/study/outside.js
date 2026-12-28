// 🪟 창밖 풍경 (docs/dev/study.md 2-1): 광장을 매번 그리지 않음 — 들어올 때 넓은 풍경 사진(색 + 거리)을 한 번 찍고, 시각·날씨가 바뀔 때만 다시 찍음(사용자 확정 12/28)
// 걸을 때는 그 사진을 '거리'만큼 밀어 보여 줌 → 광장을 안 그려도 가까운 집과 먼 바다가 다르게 움직임. 사람·차 없음
// 찍는 자리 3곳(독서실 2·카페 1), 한 번에 한 장면씩 나눠 찍고(안 끊기게) 다 되면 천천히 겹쳐 바꿈
import * as THREE from 'three';
import { makeSky } from '../village/sky.js';
import { buildIsland } from '../island/build.js';
import { bakeSnow } from '../island/real.js';
import { SIZE } from './room.js';

const FADE = 2.4, SEA = -1.2;
export const AT = new THREE.Vector3(1, 10.9, -34.9); // 방의 (0, 0, 0)이 섬에서 있는 곳 = 본관 오른쪽 유리 건물 앞면
const PROBE = [new THREE.Vector3(5, 2.6, -4.2), new THREE.Vector3(16, 2.6, -4.2), new THREE.Vector3(28, 2.3, -4.2)], N = [0, 1, 2]; // 창 안쪽 건물은 안 찍히므로 방 가운데에서 찍어도 됨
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

export function makeOutside(ren, small = false) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(90, 1, 0.5, 1100), sky = makeSky(scene, 'dusk'), W = small ? 1536 : 3072, H = small ? 1024 : 2048, F = small ? 1024 : 2048;
  Object.assign(sky.sun.shadow.camera, { left: -82, right: 82, top: 70, bottom: -74 }); sky.sun.shadow.camera.updateProjectionMatrix(); sky.sun.target.position.set(0, 0, 0); sky.sun.shadow.mapSize.set(2048, 2048);
  const world = buildIsland(scene, 'winter'); world.root.updateMatrixWorld(true); bakeSnow(ren, scene, world.real); sky.bind(Object.create(world, { skin: { value: null } })); world.cars.group.visible = false;
  const dome = scene.children.find((o) => o.name === 'vill-sky' && o.material?.vertexColors), clip = [new THREE.Plane(new THREE.Vector3(0, 0, 1), 34.55)]; // 창 안쪽(본관 건물)은 안 찍음
  const domeSky = dome.material, domeFlat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false });
  let wx = 'clear', base = null, night = 0, fade = 1, shots = 0, queue = [], face = null, turn = false;

  /* 사진 두 벌(지금 · 바뀌기 전) × 자리 3곳: 색 + 1/거리(부드럽게 뭉갠 것을 읽음 → 나무·지붕이 조각나지 않음) */
  const pic = () => ({ c: new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 }), d: new THREE.WebGLRenderTarget(W / 2, H / 2, { depthBuffer: false, type: THREE.HalfFloatType, format: THREE.RedFormat, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) });
  let now = [pic(), pic(), pic()], next = [null, null, null], old = null;
  const lay = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { a: { value: null }, z: { value: null }, m: { value: new THREE.Matrix4() }, ax: { value: new THREE.Vector3() }, dist: { value: 0 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 u;uniform sampler2D a,z;uniform mat4 m;uniform vec3 ax;uniform float dist;${MAP}void main(){vec3 d=toDir(u),q=abs(d);float w=dot(d,ax);if(w<max(q.x,max(q.y,q.z))-1e-5)discard;vec4 p=m*vec4(d,1.);vec2 s=p.xy/p.w*.5+.5;if(dist<.5){gl_FragColor=vec4(texture2D(a,s).rgb,1.);return;}float n=texture2D(z,s).r;float v=.5*1100./(1100.-n*(1100.-.5));gl_FragColor=vec4(1./min(900.,v/w),0.,0.,1.);}` });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lay), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.frustumCulled = false; qs.add(quad);
  function shoot(i, f) {
    if (!face) { face = new THREE.WebGLRenderTarget(F, F, { type: THREE.HalfFloatType, samples: 4 }); face.depthTexture = new THREE.DepthTexture(F, F, THREE.UnsignedIntType); }
    const [dir, up] = FACES[f], P = next[i] ||= pic(), auto = ren.autoClear, u = lay.uniforms; ren.autoClear = false; cam.position.copy(PROBE[i]).add(AT); cam.up.set(...up); cam.lookAt(cam.position.x + dir[0], cam.position.y + dir[1], cam.position.z + dir[2]); cam.updateMatrixWorld();
    ren.clippingPlanes = clip; ren.setRenderTarget(face); ren.clear(); ren.render(scene, cam); ren.clippingPlanes = [];
    u.a.value = face.texture; u.z.value = face.depthTexture; u.ax.value.set(...dir); const vr = cam.matrixWorldInverse.clone().setPosition(0, 0, 0); u.m.value.multiplyMatrices(cam.projectionMatrix, vr);
    for (const k of ['c', 'd']) { u.dist.value = k === 'd' ? 1 : 0; ren.setRenderTarget(P[k]); if (!f) ren.clear(); ren.render(qs, qc); } ren.setRenderTarget(null); ren.autoClear = auto; shots++;
  }
  function done(soft) { old?.forEach((p) => { p.c.dispose(); p.d.dispose(); }); old = now; now = next; next = [null, null, null]; fade = soft ? 0 : 1; if (!soft) drop(); face.dispose(); face.depthTexture.dispose(); face = null; bind(); } // 찍을 때만 쓰는 큰 판은 바로 비움
  function drop() { old?.forEach((p) => { p.c.dispose(); p.d.dispose(); }); old = null; }

  /* 창 = 사진을 보여 주는 판 (방 안 물건 뒤에 그려서 가려진 곳은 계산 안 함) */
  const U = { ...Object.fromEntries([0, 1].flatMap((i) => ['a', 'b', 'd', 'p'].map((q) => [q + i, { value: null }]))), side: { value: 0 }, k: { value: 1 }, t: { value: 0 }, sea: { value: SEA - AT.y } };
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

  function weather() { // 하늘·빛 숫자에 날씨를 얹음
    sky.sun.intensity = base.sun; sky.hemi.intensity = base.hemi; scene.fog.color.copy(base.fog); scene.fog.near = base.near; scene.fog.far = base.far; for (const o of scene.children) if (o.name === 'vill-sky' && o !== dome) o.visible = wx === 'clear' && sky.kind === 'night';
    if (wx !== 'clear') { const g = scene.fog.color, l = g.r * 0.3 + g.g * 0.5 + g.b * 0.2, k = wx === 'snow' ? 0.92 : 0.7; sky.sun.intensity *= wx === 'snow' ? 0.35 : 0.12; sky.hemi.intensity *= wx === 'snow' ? 1 : 0.82; g.lerp(new THREE.Color(l * 0.96, l, l * 1.07), 0.75).multiplyScalar(k); scene.fog.near *= 0.3; scene.fog.far *= wx === 'snow' ? 0.42 : 0.5; }
    dome.material = wx === 'clear' ? domeSky : domeFlat; domeFlat.color.copy(scene.fog.color); scene.background.copy(scene.fog.color);
  }
  function set(time, w) { sky.setTime(time, true); base = { sun: sky.sun.intensity, hemi: sky.hemi.intensity, fog: scene.fog.color.clone(), near: scene.fog.near, far: scene.fog.far }; wx = w; weather(); night = world.halo.visible ? Math.min(1, world.halo.material.opacity * 1.15) : 0; world.real.night(night); world.farPic?.userData.nightFx(night); world.real.tick(3, cam); world.water.tick(3, night); world.smoke.tick(3, F / 700); sky.sun.shadow.needsUpdate = true; }
  const steps = (time, w) => [() => set(time, w), ...N.flatMap((i) => FACES.map((_, f) => () => shoot(i, f)))];
  const visible = () => { snow.visible = wx === 'snow'; rain.visible = wx === 'rain'; };
  return {
    group, world, falls: [snow, rain], falling: visible, get shots() { return shots; }, get busy() { return queue.length > 0; },
    // 처음: 준비가 끝날 때까지 기다렸다가 한 번에 (불러오는 화면 뒤에서)
    async first(time, w) { await world.real.ready; set(time, w); const sk = scene.children.filter((o) => o.name === 'vill-sky'), vis = sk.map((o) => o.visible); sk.forEach((o) => { o.visible = true; }); ren.clippingPlanes = clip; await ren.compileAsync(scene, cam); ren.clippingPlanes = []; sk.forEach((o, i) => { o.visible = vis[i]; }); for (const f of steps(time, w).slice(1)) { f(); await new Promise((r) => setTimeout(r)); } done(false); visible(); },
    change(time, w, then) { queue = steps(time, w); next.forEach((p) => { p?.c.dispose(); p?.d.dispose(); }); next = [null, null, null]; queue.push(() => { done(true); visible(); then?.(); }); },
    settle() { while (queue.length) queue.shift()(); fade = 1; U.k.value = 1; if (old) { drop(); bind(); } },
    tick(eye, t, dt, px) {
      if (queue.length && (turn = !turn)) queue.shift()(); /* 두 화면에 한 장면씩 = 바뀔 때 안 끊기게 */ if (fade < 1) { fade = Math.min(1, fade + dt / FADE); if (fade === 1) { drop(); bind(); } } U.k.value = fade * fade * (3 - 2 * fade); U.t.value = t; { const x = eye.position.x, c = (v) => Math.min(1, Math.max(0, v)); const v = c((x - 9.5) / 2) + c((x - 20.6) / 0.9); if (v !== at) { at = v; bind(); } } /* 자리 사이를 지날 때만 잠깐 겹침 */ ; wins[1].visible = eye.position.x > SIZE.split;
      for (const o of [snow, rain]) if (o.visible) { o.material.uniforms.t.value = t; o.material.uniforms.cam.value.copy(eye.position); o.material.uniforms.px.value = px; }
    },
  };
}
