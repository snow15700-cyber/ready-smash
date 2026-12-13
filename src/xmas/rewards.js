// 🎄 크리스마스 선물 (사용자 확정 12/12, docs/dev/xmas.md 6단계) — 서버는 supabase/100_xmas_rewards.sql
// 진짜 값은 서버 pingpong_xmas_config(관리자 화면에서 바꿀 수 있음). 여기는 창에 미리 보여 줄 이름 + 가짜 서버 기본값.
import { ITEM } from '../items.js';

export const XMAS_GIFTS = { 5: 'acc_xmas_beard', 10: 'emote_xmas_santa', wish: 'bg_snow' };
// 이미 가졌을 때 대신 줄 코인 (서버 pingpong__xmas_dup_coins와 같게, 눈썰매 'sleigh' = 1,000)
export const xmasDupCoins = (id) => (id === 'sleigh' ? 1000 : ({ legend: 1000, rare: 300 })[ITEM[id]?.grade] ?? 100);
export const giftName = (id) => (id === 'sleigh' ? '루돌프 눈썰매' : ITEM[id]?.name || '특별 선물');
const CAT_WORD = { acc: '악세사리', emote: '감정표현', bg: '배경', head: '머리', face: '얼굴', body: '몸', paddle: '탁구채', table: '탁구대', ball: '탁구공' };
export const giftKind = (id) => (id === 'sleigh' ? '09시 탈것' : CAT_WORD[ITEM[id]?.cat] || '');
