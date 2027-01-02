// 🌙 작전 중에는 언제나 밤 (내 화면만, 남에게는 그대로). 끝나면 진짜 시각·날씨로 돌아옴
import { PLAZA } from '../../arena-plaza.js';
import { skyHold } from '../../plazaSky.js';

// sec = 이 시간에 걸쳐 밤이 되고 가로등이 먼 곳부터 하나씩 꺼짐 (0 = 가로등을 바로, 하늘은 스르르) · onOff = 가로등이 꺼질 때마다
let tid = [];
export function night(on, sec = 0, onOff) { tid.splice(0).forEach(clearTimeout); skyHold(on ? 'ops' : null, sec || true); PLAZA.isle?.ops?.(on, sec, onOff); }
/* 🌅 동이 틈: sec초에 걸쳐 해 뜨는 하늘 → 잠깐 머묾 → 진짜 시각·날씨로 스르르 */
export function sunrise(sec) { tid.splice(0).forEach(clearTimeout); skyHold('sunup', sec); tid = [setTimeout(() => PLAZA.isle?.ops?.(false), sec * 700), setTimeout(() => skyHold(null, 5), (sec + 1.3) * 1000)]; }

/* 밤에도 경비가 또렷하게: 옷·얼굴이 제 색으로 살짝 빛남 (새 조명 없음) */
export function litFig(root) { root.traverse((o) => { const m = o.material; if (!m?.emissive || m.userData.lit) return; m.userData.lit = true; m.emissive.copy(m.color); m.emissiveIntensity = 0.55; }); }
/* 내 상자도 까맣게 묻히지 않게 (다른 상자와 재질을 나눠 씀) */
export function litBox(box) { const b = box.userData.body; b.material = b.material.map((m) => { const q = m.clone(); if (q.emissiveMap) return q; q.emissive.set('#ffffff'); q.emissiveMap = q.map; q.emissiveIntensity = 0.16; return q; }); return box; }
