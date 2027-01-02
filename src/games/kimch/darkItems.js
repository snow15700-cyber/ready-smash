// 🌑 밤·흑막 김제빵 차림 8개 (docs/dev/kimch-dark.md 4장, 사용자 확정) — 서버 supabase/198_earn_items.sql 과 같게
// kimch = 이 챌린지 단계를 깨야 살 수 있음 · price = 코인 · hint = 못 깬 사람에게 보이는 한 줄 · effect = 효과 설명
const S = (stage, price) => ({ grade: 'legend', pool: 'earn', sale: false, kimch: stage, price }), S9 = S(9, 500), S10 = S(10, 1000);
export const DARK_ITEMS = [
  { id: 'kd_hat9', cat: 'head', name: '주저앉은 모자', hint: '문 닫은 가게에서 누군가 아직 쓰고 있다.', ...S9 },
  { id: 'kd_dough', cat: 'acc', name: '덜 된 반죽', hint: '굽기 전에도 눈은 있다.', effect: '점수를 잃을 때마다 얼굴이 흘러내려요', ...S9, grade: 'myth' },
  { id: 'kd_rag', cat: 'body', name: '해진 조리복', hint: '밀가루가 아니라 재가 묻어 있다.', ...S9 },
  { id: 'kd_pan9', cat: 'paddle', name: '녹슨 무쇠 팬', hint: '밤마다 오븐에서 공 소리가 났다.', effect: '칠 때 프라이팬 소리와 함께 녹 가루가 흩날려요', ...S9 },
  { id: 'kd_hat10', cat: 'head', name: '곧은 검은 모자', hint: '가장 높은 모자는 가장 늦게까지 남는다.', effect: '검붉은 띠가 잉걸불처럼 은은하게 밝아져요', ...S10 },
  { id: 'kd_plate', cat: 'acc', name: '웃는 접시', hint: '빈 접시가 먼저 웃었다.', effect: '점수를 잃을 때마다 금이 가고, 네 점이면 조각이 떨어져요', ...S10, grade: 'myth' },
  { id: 'kd_tail', cat: 'body', name: '검은 예복', hint: '주인은 따로 있었다.', effect: '단추가 숨 쉬듯 달아올라요', ...S10 },
  { id: 'kd_pan10', cat: 'paddle', name: '길든 무쇠 팬', hint: '오래 쓴 팬은 주인을 닮는다.', effect: '칠 때 프라이팬 소리와 붉은 불티가 나요', ...S10 },
];
