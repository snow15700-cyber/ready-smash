// 🪟 창밖 풍경 (docs/dev/study.md 2-1): 진짜 광장 섬 + 시각 + 날씨. 사람·차는 안 그림(사용자 확정 12/28)
// 늘 같은 길로 그림: [안 움직이는 풍경 → 그림 한 장(색+깊이)] → 화면 → 그 위에 움직이는 것(물결·불빛·눈·비)만
// 그래서 카메라가 멈추면 첫 단계만 쉬면 됨 = 멈추는 순간 화면이 달라지지 않음. 시각·날씨가 바뀌면 새로 한 장 그려 천천히 겹쳐 바꿈
import * as THREE from 'three';
import { snowfall } from '../village/build.js';
import { makeSky } from '../village/sky.js';
import { buildIsland } from '../island/build.js';
import { bakeSnow } from '../island/real.js';

const LIVE = 1, FADE = 2.4; // 움직이는 것의 층 · 겹쳐 바꾸는 초
export const AT = new THREE.Vector3(1, 10.9, -34.9); // 방의 (0, 0, 0)이 섬에서 있는 곳 = 본관 오른쪽 유리 건물 앞면

function rainfall(n = 1100) {
  const a = new Float32Array(n * 6), e = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const p = [Math.random(), Math.random(), Math.random()]; a.set([...p, ...p], i * 6); e[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, cam: { value: new THREE.Vector3() } },
    vertexShader: 'uniform float t;uniform vec3 cam;attribute float e;varying float k;void main(){vec3 B=vec3(46.,30.,46.);vec3 q=position*B+vec3(t*1.5,-t*(19.+position.x*7.),0.);q=mod(q-cam,B)-B*.5+cam;q+=e*vec3(-.045,.62,0.);vec4 v=viewMatrix*vec4(q,1.);k=smoothstep(23.,8.,-v.z)*smoothstep(1.,3.,-v.z)*(1.-e*.7);gl_Position=projectionMatrix*v;}',
    fragmentShader: 'varying float k;void main(){gl_FragColor=vec4(.82,.88,.98,k*.62);}' });
  const o = new THREE.LineSegments(g, m); o.frustumCulled = false; o.renderOrder = 5; return o;
}

export function makeOutside(ren) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(45, 1, 0.5, 1100), sky = makeSky(scene, 'dusk'), snow = snowfall(1500), rain = rainfall(); scene.add(snow, rain);
  Object.assign(sky.sun.shadow.camera, { left: -82, right: 82, top: 70, bottom: -74 }); sky.sun.shadow.camera.updateProjectionMatrix(); sky.sun.target.position.set(0, 0, 0); sky.sun.shadow.mapSize.set(2048, 2048);
  const world = buildIsland(scene, 'winter'); world.root.updateMatrixWorld(true); bakeSnow(ren, scene, world.real); sky.bind(Object.create(world, { skin: { value: null } })); world.cars.group.visible = false;
  for (const o of [world.water, world.halo, world.smoke, snow, rain]) o.traverse((q) => q.layers.set(LIVE)); for (const l of [sky.sun, sky.hemi]) l.layers.enable(LIVE);
  const dome = scene.children.find((o) => o.name === 'vill-sky' && o.material?.vertexColors), bg = scene.background, clip = [new THREE.Plane(new THREE.Vector3(0, 0, 1), 34.55)]; // 창 안쪽(본관 건물)은 안 그림
  const mk = () => { const r = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); r.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); return r; };
  let cur = mk(), old = mk(), fade = 1, dirty = true, wx = 'clear', base = null, shots = 0, night = 0;
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthFunc: THREE.AlwaysDepth, uniforms: { a: { value: null }, b: { value: null }, d: { value: null }, k: { value: 1 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;uniform sampler2D a,b,d;uniform float k;void main(){vec4 c=texture2D(a,u);if(k<1.)c=mix(texture2D(b,u),c,k);gl_FragColor=vec4(c.rgb,1.);gl_FragDepth=texture2D(d,u).r;\n#include <colorspace_fragment>\n}' }));
  q.frustumCulled = false; const qs = new THREE.Scene(), qc = new THREE.Camera(); qs.add(q);
  function weather() { // 하늘·빛 숫자에 날씨를 얹음
    sky.sun.intensity = base.sun; sky.hemi.intensity = base.hemi; scene.fog.color.copy(base.fog); scene.fog.near = base.near; scene.fog.far = base.far; dome.material.color.set('#ffffff'); snow.visible = wx === 'snow'; rain.visible = wx === 'rain'; for (const o of scene.children) if (o.name === 'vill-sky' && o !== dome) o.visible = wx === 'clear' && sky.kind === 'night';
    if (wx !== 'clear') { const g = scene.fog.color, l = g.r * 0.3 + g.g * 0.5 + g.b * 0.2, k = wx === 'snow' ? 0.92 : 0.7; sky.sun.intensity *= wx === 'snow' ? 0.35 : 0.12; sky.hemi.intensity *= wx === 'snow' ? 1 : 0.82; g.lerp(new THREE.Color(l * 0.96, l, l * 1.07), 0.75).multiplyScalar(k); dome.material.color.copy(g); scene.fog.near *= 0.3; scene.fog.far *= wx === 'snow' ? 0.42 : 0.5; dome.material.vertexColors = false; } else dome.material.vertexColors = true;
    dome.material.needsUpdate = true; bg.copy(scene.fog.color);
  }
  function set(time, w) { scene.background = bg; sky.setTime(time, true); base = { sun: sky.sun.intensity, hemi: sky.hemi.intensity, fog: scene.fog.color.clone(), near: scene.fog.near, far: scene.fog.far }; wx = w; weather(); night = world.halo.visible ? Math.min(1, world.halo.material.opacity * 1.15) : 0; world.real.night(night); world.farPic?.userData.nightFx(night); sky.sun.shadow.needsUpdate = true; dirty = true; }
  world.real.ready.then(() => { sky.sun.shadow.needsUpdate = true; dirty = true; });
  return {
    sky, world, get shots() { return shots; }, set, redo() { dirty = true; }, settle() { fade = 1; }, // settle = 겹쳐 바꾸기를 바로 끝냄(사진 찍을 때)
    // live = 매번 다시 그림(걷거나 둘러볼 때)
    draw(eye, live, t, dt, px) {
      const s = ren.getDrawingBufferSize(new THREE.Vector2()); if (cur.width !== s.x || cur.height !== s.y) { cur.setSize(s.x, s.y); old.setSize(s.x, s.y); dirty = true; fade = 1; }
      cam.fov = eye.fov; cam.aspect = eye.aspect; cam.position.copy(eye.position).add(AT); cam.quaternion.copy(eye.quaternion); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      ren.clippingPlanes = clip; let drew = false;
      if (live || dirty) {
        if (dirty && !live && shots) { [cur, old] = [old, cur]; fade = 0; } else fade = 1;
        world.real.tick(t, cam); scene.background = bg; cam.layers.set(0); ren.setRenderTarget(cur); ren.clear(); ren.render(scene, cam); ren.setRenderTarget(null); dirty = false; drew = true; shots++;
      }
      fade = Math.min(1, fade + dt / FADE); const u = q.material.uniforms; u.a.value = cur.texture; u.b.value = old.texture; u.d.value = cur.depthTexture; u.k.value = fade * fade * (3 - 2 * fade);
      ren.clippingPlanes = []; ren.render(qs, qc); ren.clippingPlanes = clip;
      world.water.tick(t, night); world.smoke.tick(t, px); snow.tick(t, cam, px); rain.material.uniforms.t.value = t; rain.material.uniforms.cam.value.copy(cam.position);
      const need = sky.sun.shadow.needsUpdate; sky.sun.shadow.needsUpdate = false; scene.background = null; cam.layers.set(LIVE); ren.render(scene, cam); sky.sun.shadow.needsUpdate = need; ren.clippingPlanes = []; return drew;
    },
  };
}
