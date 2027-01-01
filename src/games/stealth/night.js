// 🌙 작전 중에는 언제나 밤 (내 화면만, 남에게는 그대로). 하늘은 몇 초에 걸쳐 바뀌고, 끝나면 진짜 시각·날씨로 돌아옴
import { PLAZA } from '../../arena-plaza.js';
import { skyHold } from '../../plazaSky.js';

export function night(on) { skyHold(on ? 'ops' : null, true); PLAZA.isle?.ops?.(on); }

/* 밤에도 경비가 또렷하게: 옷·얼굴이 제 색으로 살짝 빛남 (새 조명 없음) */
export function litFig(root) { root.traverse((o) => { const m = o.material; if (!m?.emissive || m.userData.lit) return; m.userData.lit = true; m.emissive.copy(m.color); m.emissiveIntensity = 0.55; }); }
