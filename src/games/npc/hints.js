// 🧭 숨은 단골들 — 다른 단골 소문 (docs/dev/npc.md 4장, 12/27 사용자): 한 사람의 ③을 끝내면 아직 못 찾은 한 사람의 소문을 아주 흐릿하게, ⑤를 끝내면 조금 더. 화면 없음
//  · 누가 누구 이야기를 했는지는 이 기기에만 적어 둠 → 찾은 뒤에 같은 사람이 새 소문을 또 주지 않게. 다른 기기에서는 그때 못 찾은 사람으로 새로 정함
// RUMOR[id] = [③ 소문, ⑤ 소문]: ③ = 어떤 사람인지만(장소 X), ⑤ = 장소의 느낌만(이름·정확한 자리 X)
export const RUMOR = {
  late: ['늘 피곤해 보이는 사람이 있대요. 오늘도 어디선가 자고 있을 거래요.', '차가 많은 데서 잠든 걸 봤다는 사람이 있어요.'],
  angler: ['물고기 이야기만 나오면 눈이 반짝이는 사람이 있대요.', '남들 다 낚시하는 곳은 시끄러워서 싫대요. 더 외진 바닷가가 좋대요.'],
  butler: ['고양이 이야기만 나오면 말투가 공손해지는 사람이 있대요.', '고양이처럼 높은 데를 좋아한대요. 옷에 늘 나뭇잎이 붙어 있대요.'],
  penguin: ['춤을 아주 좋아하는데, 어딘가 수상한 친구가 있대요.', '노래가 들리는 곳에 있대요. 친구들 틈에 섞이면 아무도 못 알아본대요.'],
  snowkid: ['숨바꼭질을 너무 잘해서 아무도 못 찾는 아이가 있대요.', '나무들 사이에서 재채기 소리를 들은 사람이 있어요.'],
  star: ['밤마다 뭔가를 세는 사람이 있대요. 늘 세다가 까먹는대요.', '하늘과 가까운 곳을 좋아한대요. 그런데 바람은 싫어한대요.'],
};
// 소문을 꺼내는 말 (말풍선)
export const LEAD = {
  baker: '아, 맞다. 다른 단골 소문을 하나 들었어요.', late: '저 자다가 이런 얘기를 들었어요. 꿈 아니에요.', angler: '듣자니 이런 소문이 있더구먼.', butler: '고양이님께서 들으신 이야기입니다.',
  penguin: '펭귄들 사이에 도는 소문이에요. 꽥.', snowkid: '나 비밀 하나 아는데, 말해 줄게요!', star: '별을 세다가 들은 이야기가 있어요.',
};
const LV = [3, 5];
// said = { 말한 사람: { 3: 누구, 5: 누구 } } 에 새로 들을 소문을 채움. m = account.npc · ids = 나와 있는 사람(이 차례로 고름) → 바뀌었나
export function fillHints(said, m, ids) {
  let ch = false; const lost = ids.filter((id) => RUMOR[id] && !m[id]);
  for (const lv of LV) for (const who of ids) {
    if (!((m[who]?.step || 0) >= lv) || said[who]?.[lv]) continue;
    const used = (l) => Object.values(said).map((x) => x[l]), any = new Set(LV.flatMap(used)), top = new Set(used(5)), old = said[who]?.[3];
    const to = (lv === 5 && lost.includes(old) && !top.has(old) && old) || lost.find((id) => !any.has(id)) || (lv === 5 && lost.find((id) => !top.has(id)));
    if (to) { (said[who] ||= {})[lv] = to; ch = true; }
  }
  return ch;
}
export const rumorOf = (said, who, lv) => { const id = said[who]?.[lv]; return id ? RUMOR[id][LV.indexOf(lv)] : ''; };
// 수첩의 '아직 못 찾은 단골' 칸에 적을 소문 [[{ who, text }, …], …] — 누구 이야기인지는 안 넘김
export const openRumors = (said, m, ids) => ids.filter((id) => RUMOR[id] && !m[id]).map((id) => LV.flatMap((lv) => ids.filter((w) => said[w]?.[lv] === id).map((who) => ({ who, text: rumorOf(said, who, lv) })))).filter((L) => L.length);
