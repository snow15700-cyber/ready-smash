// 새 광장 섬 지붕 눈: 하늘에서 내려다본 높이 그림(real.js bakeSnow)을 재질이 같이 씀 → 맨 위에 있는 윗면만 하얗게 (plazaLook.js가 붙임)
import * as THREE from 'three';
export const ISLE_SNOW = { snowMap: { value: null }, snowBox: { value: new THREE.Vector4(0, 0, 1, 1) }, snowY: { value: new THREE.Vector2() }, snowK: { value: 0 } };
export const ISLE_SNOW_PARS = '\nuniform sampler2D snowMap; uniform vec4 snowBox; uniform vec2 snowY; uniform float snowK;';
export const ISLE_SNOW_GLSL = `
        if (snowK > 0.0 && vSnUp > 0.45 && vAoW.y > -0.9) {
          vec2 iq = (vAoW.xz - snowBox.xy) / snowBox.zw;
          vec2 ip = vec2(iq.x, 1.0 - iq.y) * 2048.0 - 0.5, ib = floor(ip), ig = ip - ib; ib = (ib + 0.5) / 2048.0; float ie = 1.0 / 2048.0;
          vec4 iTop = snowY.x - vec4(texture2D(snowMap, ib).r, texture2D(snowMap, ib + vec2(ie, 0.0)).r, texture2D(snowMap, ib + vec2(0.0, ie)).r, texture2D(snowMap, ib + vec2(ie)).r) * snowY.y;
          vec4 iC = smoothstep(vec4(0.34), vec4(0.14), iTop - vAoW.y) * step(iTop, vec4(34.0)); // 칸 네 개를 이어 → 눈 가장자리가 톱니처럼 안 보이게
          float iOn = mix(mix(iC.x, iC.y, ig.x), mix(iC.z, iC.w, ig.x), ig.y) * smoothstep(0.45, 0.72, vSnUp);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.97, 1.0), iOn * 0.93 * snowK);
        }`;
