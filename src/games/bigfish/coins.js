// 🐋 대어잡이 💰 판마다 코인 (사용자 확정 12/13, supabase/160_coin_balance.sql 과 같은 숫자 — 바꾸면 SQL·로컬 가짜 서버도 같이)
//  들고 돌아오면 막마다 120·180·320(160, 전엔 1막 80) + 들고 온 물고기 크기 보너스(🏆 월척 20 · 🐋 대물 50 · 👑 괴물 100)
//  줄이 끊기면: 1막 = 출항 참여 80(2분 30초가 안 된 배는 50) · 2·3막 = 앞 막 귀항 코인 + 크기 보너스 그대로(188), 기록만 안 남음 · 한 배에 한 번
import { bfTierOfCm } from './fish.js';

export const BF_HOME_COINS = [120, 180, 320];
export const bfLostCoins = (ms) => (ms >= 150e3 ? 80 : 50); // ms = 출항하고 지난 시간
const TIER_BONUS = { big: 20, huge: 50, monster: 100 };
// act = 0~2(막 번호 - 1)
export const bfSizeBonus = (act, cm) => TIER_BONUS[bfTierOfCm(act, cm)?.id] || 0;
// 줄이 끊긴 막 act(1~3) · prevCm = 앞 막에서 잡은 크기 → [코인, 크기 보너스] (188)
export const bfLostPay = (act, prevCm, ms) => (act > 1 ? [BF_HOME_COINS[act - 2], bfSizeBonus(act - 2, prevCm)] : [bfLostCoins(ms), 0]);
