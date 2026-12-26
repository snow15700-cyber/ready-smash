// 광장이 옮겨져 있을 때(경기 물결·관전 거품: plazaView.js setFrame이 광장을 그 탁구대가 원점에 오게 옮기고 90° 돌림)
// 셰이더가 '섬 지도'(길·눈·물가)를 광장 기준 자리로 읽게 하는 되돌리기 행렬. 평소엔 그대로(단위행렬).
// (12/26 고침: 세상 자리로 읽어서 물결 동안 길이 눈으로 하얗게 덮였다가 끝나는 순간 갑자기 나타났음)
// 셰이더 약속: vAoW · vSeaW · vRw = 광장 기준 자리, 카메라는 PLZ_CAM으로
import * as THREE from 'three';
export const PLZ = { uPlz: { value: new THREE.Matrix4() } };
export const PLZ_CAM = '(uPlz * vec4(cameraPosition, 1.0)).xyz';
export const setPlazaFrame = (m) => { if (m) PLZ.uPlz.value.copy(m).invert(); else PLZ.uPlz.value.identity(); };
