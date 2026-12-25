// 🏓 탁구대 번호: 0~7 = 광장 탁구대 · 101~109 = 겨울 마을 탁구 쉼터 (100 + 마을 번호, docs/dev/village.md 31장)
//  번호만 다르고 자리·준비·방장·한 판 더 규칙은 모두 광장 탁구대 코드(ui/plaza.js tableState)를 같이 씀
//  ⚠️ 숫자를 바꾸지 않기 (다른 사람 PC와 주고받는 값)
export const vtOf = (n) => 100 + n; // 마을 번호 → 탁구대 번호
export const isVt = (t) => Number.isInteger(t) && t > 100 && t < 110;
export const VT_AT = 0; // 쉼터를 관전할 때 걷는 자리로 빌리는 광장 탁구대 (ui/plazaBubble.js)
export const vtN = (t) => t - 100;
export const tName = (t) => (isVt(t) ? '마을 탁구 쉼터' : `${t + 1}번 탁구대`);
