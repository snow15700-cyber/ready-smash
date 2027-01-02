// 🔒 주민의 기억 잠그기 (docs/dev/residents.md 7-7) — 서버 함수 api/resident.js에서만. 열쇠 = Vercel의 RES_MEMO_KEY(32자 이상, DB에는 없음). 브라우저에서 불러오지 말 것
//  DB에는 잠긴 글자만 감(SQL 201 pingpong_res_friends.box). 누구·어느 주민 것인지(aad)도 같이 묶어서 남의 줄에 옮겨 붙이면 안 열림
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto';

let from = '', made = null;
const keyOf = (s) => { if (from !== s) { made = scryptSync(s, 'ready-smash/res-memo', 32); from = s; } return made; };
export const canLock = (s) => typeof s === 'string' && s.trim().length >= 32;
export function lock(s, aad, list) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', keyOf(s.trim()), iv); c.setAAD(Buffer.from(aad));
  const body = Buffer.concat([c.update(JSON.stringify(list), 'utf8'), c.final()]); return `1.${Buffer.concat([iv, c.getAuthTag(), body]).toString('base64')}`;
}
// → 목록 | null(열쇠가 다르거나 망가짐 — 이때는 덮어쓰지 않음)
export function unlock(s, aad, box) {
  if (!box) return [];
  try {
    const b = Buffer.from(box.slice(2), 'base64'), d = createDecipheriv('aes-256-gcm', keyOf(s.trim()), b.subarray(0, 12), { authTagLength: 16 }); d.setAAD(Buffer.from(aad)); d.setAuthTag(b.subarray(12, 28));
    const L = JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')); return Array.isArray(L) ? L : null;
  } catch { return null; }
}
