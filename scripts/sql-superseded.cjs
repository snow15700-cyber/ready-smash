// 📝 옛 SQL 파일 머리에 '현행은 NN번' 표시 달기 (docs/public-launch/HANDOVER.md P-06)
// 쓰는 법: node scripts/sql-superseded.cjs        → supabase/NN_*.sql 머리 표시를 새로 씀 (여러 번 해도 같음)
//          node scripts/sql-superseded.cjs --check → 표시가 낡았으면 실패 (새 SQL을 만든 뒤 돌리기)
// 함수 하나를 뒤 파일이 다시 만들면, 앞 파일 둘째 줄에 '⚠️ 현행 아님(P-06): 이름 → 번호' 한 줄을 단다.
// 주석에는 'create or replace function public.' 모양을 쓰지 않는다 (check.cjs가 그 모양으로 '마지막에 만든 파일'을 찾음)
const fs = require('fs');
const path = require('path');

const DIR = path.join(__dirname, '..', 'supabase');
const MARK = '-- ⚠️ 현행 아님(P-06';
const files = fs.readdirSync(DIR).filter((f) => /^\d+_.*\.sql$/.test(f)).sort((a, b) => parseInt(a, 10) - parseInt(b, 10)); // 숫자 순(100이 11보다 뒤)
const text = Object.fromEntries(files.map((f) => [f, fs.readFileSync(path.join(DIR, f), 'utf8')]));
const defs = (s) => [...new Set([...s.matchAll(/create or replace function\s+public\.(\w+)\s*\(/gi)].map((m) => m[1]))];
const last = {};
for (const f of files) for (const n of defs(text[f])) last[n] = f;

let changed = 0;
for (const f of files) {
  const lines = text[f].split('\n').filter((l) => !l.startsWith(MARK));
  const later = {};
  for (const n of defs(text[f])) if (last[n] !== f) (later[parseInt(last[n], 10)] ||= []).push(n);
  const all = defs(text[f]).length && Object.values(later).flat().length === defs(text[f]).length;
  const parts = Object.keys(later).sort((a, b) => a - b).map((no) => `${later[no].join('·')} → ${no}번`);
  if (parts.length) {
    lines.splice(1, 0, `${MARK}${all ? ', 이 파일 함수는 모두 뒤 파일이 다시 만듦 — 표·데이터만 여기서' : ''}): ${parts.join(' / ')} (고칠 땐 그 번호 파일을)`);
  }
  const out = lines.join('\n');
  if (out !== text[f]) {
    changed++;
    if (!process.argv.includes('--check')) fs.writeFileSync(path.join(DIR, f), out);
  }
}
if (process.argv.includes('--check') && changed) {
  console.error(`❌ SQL 파일 ${changed}개의 '현행 아님' 표시가 낡았어요 → node scripts/sql-superseded.cjs`);
  process.exit(1);
}
console.log(process.argv.includes('--check') ? '✓ 현행 아님 표시 그대로' : `✓ SQL 파일 ${changed}개 머리 표시를 고쳤어요`);
