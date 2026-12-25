// 🚗 차의 강화 모습을 숫자 하나로 (docs/dev/carup.md 5-3): 0 = 순정(1강) · 그 밖 = 단계 × 2 + 찌그러짐(1) → 3~27 (맨 위 13강)
//  마을 소식('cr'·'cs')·같이 타기('ride')·놀러 가기('hd')에 이 숫자만 실어 보냄 (보기만 다름). 화면 없이도 씀(checkDrive.mjs) → 다른 파일을 안 부름
export const lookCode = (lv, dented = false) => (lv > 1 || dented ? lv * 2 + (dented ? 1 : 0) : 0);
export const lookOf = (lk) => ({ level: Math.max(1, lk >> 1), dented: !!(lk & 1) });
export const cleanLook = (lk) => (Number.isInteger(lk) && lk >= 3 && lk <= 27 ? lk : 0); // 남이 보낸 숫자 거르기
