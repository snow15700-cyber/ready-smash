/* 32-lastride-paint.js — '마지막 퇴근길' 엔딩 컷신 유화 필터 (5단계 시안, 12/13)
   게임 3D 장면을 한 번 그린 뒤(장면 그림) → 붓 자국처럼 뭉개고(1차) → 캔버스 결·물감 두께·색(2차)을 입힘.
   컷신 동안만 씀(주행에는 안 씀). 멈춘 장면이라 무거워도 됨.
   makeLastridePaint(renderer) → {
     draw(scene, camera, f, x, y, w, h)   화면 (x,y,w,h) 칸(기기 픽셀)에 필터 f로 바로 그림
     bake(scene, camera, f, w, h, old)    그림 한 장으로 그려 둠 → 렌더 타깃
     show(rt, x, y, w, h, zoom, ox, oy)   그려 둔 그림을 줌·옆으로 흘려 보여 줌(켄 번스)
   }
   f: 0 원본 · 1 A 쿠와하라(고전, 네모 4칸) · 2 B 붓결 유화(부채꼴 8칸 + 캔버스 결) · 3 C 두꺼운 유화(큰 붓 + 붓 흐름 + 물감 두께 + 색)
   붓 크기는 그림 높이에 비례(720px 기준) — 작은 칸으로 그려도 같은 느낌.
   THREE r128만. docs/dev/commute/lastride.md 4-7장 */
(function () {
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const NOISE = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }`;

// A 고전 쿠와하라: 둘레를 네모 4칸으로 나눠 가장 고른(덜 얼룩진) 칸의 평균색
const KUWA4 = `
uniform sampler2D tSrc; uniform vec2 texel; uniform float R; varying vec2 vUv;
void main() {
  vec3 m0 = vec3(0), m1 = vec3(0), m2 = vec3(0), m3 = vec3(0), s0 = vec3(0), s1 = vec3(0), s2 = vec3(0), s3 = vec3(0);
  float n = 0.0;
  for (int j = 0; j <= 8; j++) { if (float(j) > R) break;
    for (int i = 0; i <= 8; i++) { if (float(i) > R) break;
      vec3 c;
      c = texture2D(tSrc, vUv + vec2(-float(i), -float(j)) * texel).rgb; m0 += c; s0 += c * c;
      c = texture2D(tSrc, vUv + vec2( float(i), -float(j)) * texel).rgb; m1 += c; s1 += c * c;
      c = texture2D(tSrc, vUv + vec2( float(i),  float(j)) * texel).rgb; m2 += c; s2 += c * c;
      c = texture2D(tSrc, vUv + vec2(-float(i),  float(j)) * texel).rgb; m3 += c; s3 += c * c;
      n += 1.0;
  } }
  m0 /= n; m1 /= n; m2 /= n; m3 /= n;
  vec3 v0 = abs(s0 / n - m0 * m0), v1 = abs(s1 / n - m1 * m1), v2 = abs(s2 / n - m2 * m2), v3 = abs(s3 / n - m3 * m3);
  float a0 = v0.r + v0.g + v0.b, a1 = v1.r + v1.g + v1.b, a2 = v2.r + v2.g + v2.b, a3 = v3.r + v3.g + v3.b;
  vec3 col = m0; float best = a0;
  if (a1 < best) { best = a1; col = m1; } if (a2 < best) { best = a2; col = m2; } if (a3 < best) { best = a3; col = m3; }
  gl_FragColor = vec4(col, 1.0);
}`;

// B·C 부채꼴 8칸 쿠와하라(일반화): 칸 경계가 부드러워 붓 자국 모양이 둥글고 길쭉 · flow = 붓 흐름(자리를 살짝 비틀어 붓결)
const KUWA8 = `
uniform sampler2D tSrc; uniform vec2 texel; uniform float R; uniform float flow; uniform vec2 aspect; varying vec2 vUv;
${NOISE}
void main() {
  // 붓 흐름: 큰 무늬의 잡음으로 샘플 자리를 한쪽으로 끌어 길쭉한 붓결
  vec2 p = vUv * aspect * 7.0;
  float ang = vnoise(p) * 6.2832 * 1.5;
  vec2 fdir = vec2(cos(ang), sin(ang));
  vec2 uv = vUv + fdir * flow * R * 0.35 * texel * (vnoise(p * 3.1) - 0.5) * 2.0;
  vec3 m[8]; vec3 s[8]; float w[8];
  for (int k = 0; k < 8; k++) { m[k] = vec3(0); s[k] = vec3(0); w[k] = 0.0; }
  float sig = R * 0.55;
  for (int j = -11; j <= 11; j++) { if (abs(float(j)) > R) continue;
    for (int i = -11; i <= 11; i++) { if (abs(float(i)) > R) continue;
      vec2 d = vec2(float(i), float(j));
      // 붓 흐름 쪽으로 길쭉하게(타원)
      vec2 dd = flow > 0.0 ? vec2(dot(d, fdir), dot(d, vec2(-fdir.y, fdir.x)) * (1.0 + flow)) : d;
      float r2 = dot(dd, dd); if (r2 > R * R) continue;
      vec3 c = texture2D(tSrc, uv + d * texel).rgb;
      float g = exp(-r2 / (2.0 * sig * sig));
      vec2 nd = r2 > 0.0 ? d / sqrt(dot(d, d)) : vec2(0.0);
      for (int k = 0; k < 8; k++) {
        float a = float(k) * 0.785398;
        float wk = r2 > 0.0 ? max(0.0, dot(nd, vec2(cos(a), sin(a)))) : 0.125;
        wk = wk * wk * wk * wk * g;
        m[k] += c * wk; s[k] += c * c * wk; w[k] += wk;
      }
  } }
  vec3 sum = vec3(0); float sw = 0.0;
  for (int k = 0; k < 8; k++) {
    vec3 mk = m[k] / max(w[k], 1e-5);
    vec3 vk = abs(s[k] / max(w[k], 1e-5) - mk * mk);
    float sd = sqrt(vk.r + vk.g + vk.b) * 60.0;
    float a = 1.0 / (1.0 + sd * sd * sd * sd * sd * sd);
    sum += mk * a; sw += a;
  }
  gl_FragColor = vec4(sum / sw, 1.0);
}`;

// 2차: 캔버스 결 · 물감 두께(밝기 기울기로 볼록하게, 왼쪽 위 빛) · 색(그늘 남색·불빛 따뜻하게) · 가장자리 어둡게
const FINISH = `
uniform sampler2D tSrc; uniform vec2 texel; uniform vec2 aspect; uniform float canvasK, impasto, vign, grade, H, strokes;
varying vec2 vUv;
${NOISE}
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
void main() {
  vec3 col = texture2D(tSrc, vUv).rgb;
  if (impasto > 0.0) {
    vec2 o = texel * 1.5;
    float l = lum(texture2D(tSrc, vUv - vec2(o.x, 0)).rgb), r = lum(texture2D(tSrc, vUv + vec2(o.x, 0)).rgb);
    float b = lum(texture2D(tSrc, vUv - vec2(0, o.y)).rgb), t = lum(texture2D(tSrc, vUv + vec2(0, o.y)).rgb);
    vec3 nrm = normalize(vec3((l - r) * 6.0, (b - t) * 6.0, 1.0));
    float sh = dot(nrm, normalize(vec3(-0.5, 0.6, 0.65))) - 0.65;
    col += sh * impasto * (0.35 + lum(col));
  }
  if (strokes > 0.0) {   // 붓 자국 결: 1차와 같은 붓 흐름 방향으로 길쭉한 무늬 → 평평한 눈밭·하늘에도 붓질이 보임
    vec2 p = vUv * aspect * 7.0;
    float ang = vnoise(p) * 6.2832 * 1.5;
    vec2 fd = vec2(cos(ang), sin(ang)), u = vUv * aspect * 110.0;
    vec2 qq = vec2(dot(u, fd), dot(u, vec2(-fd.y, fd.x)));
    float st = vnoise(qq * vec2(0.12, 1.0)) * 0.7 + vnoise(qq * vec2(0.3, 2.3)) * 0.3;
    col *= 1.0 + strokes * (st - 0.5) * 2.0;
  }
  if (canvasK > 0.0) {
    vec2 px = vUv * vec2(H * aspect.x / aspect.y, H) / (H / 260.0);   // 캔버스 실 한 칸 = 그림 높이의 1/260
    float weave = sin(px.x * 3.1416) * sin(px.y * 3.1416);
    float thread = vnoise(px * vec2(0.5, 4.0)) * 0.5 + vnoise(px * vec2(4.0, 0.5)) * 0.5;
    col *= 1.0 + canvasK * (weave * 0.6 + (thread - 0.5) * 1.2);
  }
  if (grade > 0.0) {
    float L = lum(col);
    vec3 sh = mix(col, col * vec3(0.78, 0.9, 1.25) + vec3(0.0, 0.01, 0.03), (1.0 - smoothstep(0.0, 0.45, L)) * grade);
    vec3 warm = sh * vec3(1.08, 1.0, 0.86);
    col = mix(sh, warm, smoothstep(0.45, 0.95, L) * grade);
    col = mix(vec3(lum(col)), col, 1.0 + 0.15 * grade);
  }
  if (vign > 0.0) { vec2 d = (vUv - 0.5) * vec2(1.0, 0.8); col *= 1.0 - vign * smoothstep(0.2, 0.75, length(d) * 1.4); }
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

const COPY = `uniform sampler2D tSrc; uniform float zoom; uniform vec2 off; varying vec2 vUv;
void main() { gl_FragColor = vec4(texture2D(tSrc, (vUv - 0.5) / zoom + 0.5 + off).rgb, 1.0); }`;

// 필터별 값 (R = 720px 높이 기준 붓 반지름)
const PRESETS = [
    { pass: 'copy' },
    { pass: 'k4', R: 7 },
    { pass: 'k8', R: 8, flow: 0.8, strokes: 0.07, canvasK: 0.05, impasto: 0, vign: 0.3, grade: 0.5 },
    { pass: 'k8', R: 10.5, flow: 1.8, strokes: 0.12, canvasK: 0.09, impasto: 0.7, vign: 0.45, grade: 1 },
];

function makeLastridePaint(renderer) {
    const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quadScene = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; quadScene.add(quad);
    const mk = (frag, uni) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms: uni, depthTest: false, depthWrite: false });
    const U = () => ({ tSrc: { value: null }, texel: { value: new THREE.Vector2() }, R: { value: 4 }, flow: { value: 0 }, aspect: { value: new THREE.Vector2(16, 9) } });
    const mats = {
        k4: mk(KUWA4, U()), k8: mk(KUWA8, U()),
        finish: mk(FINISH, Object.assign(U(), { canvasK: { value: 0 }, impasto: { value: 0 }, vign: { value: 0 }, grade: { value: 0 }, strokes: { value: 0 }, H: { value: 720 } })),
        copy: mk(COPY, { tSrc: { value: null }, zoom: { value: 1 }, off: { value: new THREE.Vector2() } }),
    };
    const opt = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat };
    const sceneRT = new THREE.WebGLRenderTarget(4, 4, opt), paintRT = new THREE.WebGLRenderTarget(4, 4, Object.assign({ depthBuffer: false }, opt));
    function size(rt, w, h) { if (rt.width !== w || rt.height !== h) rt.setSize(w, h); }
    function pass(mat, target, vp) {
        quad.material = mat;
        renderer.setRenderTarget(target);
        if (vp) { renderer.setViewport(vp[0], vp[1], vp[2], vp[3]); renderer.setScissor(vp[0], vp[1], vp[2], vp[3]); renderer.setScissorTest(true); }
        else { renderer.setViewport(0, 0, target.width, target.height); renderer.setScissorTest(false); }
        renderer.render(quadScene, ortho);
        renderer.setScissorTest(false);
    }
    // 장면 → (붓) → (마무리) → target/vp
    function run(scene, camera, f, w, h, target, vp) {
        // 붓 단계는 절반 크기로 그리고 늘림(4배 가벼움 — 유화라 티가 안 남). 원본만 원래 크기
        // (큰 화면·레티나도 붓 그림 높이는 540px까지)
        const P = PRESETS[f] || PRESETS[0], sc = P.pass !== 'copy' ? Math.min(0.5, 540 / h) : 1;
        const pw = Math.ceil(w * sc), ph = Math.ceil(h * sc), k = ph / 720;
        size(sceneRT, pw, ph); size(paintRT, pw, ph);
        renderer.setRenderTarget(sceneRT); renderer.setViewport(0, 0, pw, ph); renderer.setScissorTest(false);
        renderer.setClearColor(scene.background || 0x000000, 1); renderer.clear(); renderer.render(scene, camera);
        let src = sceneRT;
        if (P.pass !== 'copy') {
            const m = mats[P.pass];
            m.uniforms.tSrc.value = sceneRT.texture; m.uniforms.texel.value.set(1 / pw, 1 / ph);
            m.uniforms.R.value = Math.max(1.5, Math.min(11, P.R * k)); m.uniforms.flow.value = P.flow || 0; m.uniforms.aspect.value.set(w / h, 1);
            pass(m, paintRT); src = paintRT;
        }
        const fm = mats.finish;
        fm.uniforms.tSrc.value = src.texture; fm.uniforms.texel.value.set(1 / pw, 1 / ph); fm.uniforms.aspect.value.set(w / h, 1); fm.uniforms.H.value = h;
        fm.uniforms.canvasK.value = P.canvasK || 0; fm.uniforms.impasto.value = P.impasto || 0; fm.uniforms.vign.value = P.vign || 0; fm.uniforms.grade.value = P.grade || 0; fm.uniforms.strokes.value = P.strokes || 0;
        pass(fm, target, vp);
    }
    return {
        draw(scene, camera, f, x, y, w, h) { run(scene, camera, f, w, h, null, [x, y, w, h]); },
        bake(scene, camera, f, w, h, old) {
            const rt = old && old.width === w && old.height === h ? old : new THREE.WebGLRenderTarget(w, h, Object.assign({ depthBuffer: false }, opt));
            run(scene, camera, f, w, h, rt, null); renderer.setRenderTarget(null); return rt;
        },
        show(rt, x, y, w, h, zoom = 1, ox = 0, oy = 0) {
            const m = mats.copy; m.uniforms.tSrc.value = rt.texture; m.uniforms.zoom.value = zoom; m.uniforms.off.value.set(ox, oy);
            pass(m, null, [x, y, w, h]);
        },
    };
}
window.makeLastridePaint = makeLastridePaint;
})();
