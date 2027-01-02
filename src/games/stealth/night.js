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
/* 밤에도 다른 플레이어가 보이게 (내 화면만): 옷·얼굴·든 것·상자가 제 색으로 살짝 빛남. 작전이 끝나면 showUp(null)로 되돌림. 스스로 빛나는 옷은 그대로 둠 */
const SHINE = 0.42, lit = new Set(), undim = (m) => { const o = m.userData.stDim; if (!o) return; delete m.userData.stDim; m.emissive.setHex(o.e); m.emissiveIntensity = o.i; if (o.map) { m.emissiveMap = null; m.needsUpdate = true; } }; // 표시를 userData에: 몸 휘기가 재질을 베껴도(clone) 같이 따라감
// 여러 색을 한 재질로 합친 옷(charBake.js, 꼭짓점 색)은 빛도 그 색으로 물들임. 빛이 0이면 아무 일도 안 하므로 끝나도 안 떼어 냄
const tinted = new WeakSet(); function tint(m) {
  if (!m.vertexColors || tinted.has(m)) return; tinted.add(m); const f = m.onBeforeCompile, k = m.customProgramCacheKey() + '|stTint';
  m.onBeforeCompile = function (sh, r) { f.call(this, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;'); }; m.customProgramCacheKey = () => k; m.needsUpdate = true;
}
export function showUp(groups, all) { // groups = 밝힐 몸들 (없으면 끝내기) · all = 끝낼 때 살필 몸들
  const each = (L, fn) => { for (const g of L) g.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.emissive) fn(m); }); };
  if (!groups) { for (const m of lit) undim(m); lit.clear(); each(all, undim); return; }
  each(groups, (m) => {
    if (m.userData.stDim) { tint(m); lit.add(m); return; } if (m.emissiveMap || (m.emissive.getHex() && m.emissiveIntensity > 0)) return;
    tint(m); const map = !!m.map; m.userData.stDim = { e: m.emissive.getHex(), i: m.emissiveIntensity, map }; m.emissive.copy(m.color); m.emissiveIntensity = SHINE; if (map) { m.emissiveMap = m.map; m.needsUpdate = true; } lit.add(m);
  });
}
