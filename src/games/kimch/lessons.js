// 🍞 튜토리얼 수업 4개 (docs/dev/kimch.md 2장): 점수 없음, 건너뛸 수 있음. 소리 없이도 이해되게 그림(화살표)과 글로
// feed(ball) = 김제빵이 줄 공(brain.js lessonBrain) · ok(s) = 방금 내가 친 공이 배운 대로인가. s = { grade, kind, hard, dir, spin, power, inc(받은 공), block }
import { IS_MOBILE } from '../../ui/state.js';
const T = (pc, m) => (IS_MOBILE ? m : pc);
const clean = (s) => s.grade === 'perfect' || s.grade === 'good', straight = (s) => clean(s) && s.kind !== 'spin';
let k = 0; const half = (f) => () => (k++ % 2 ? '' : f); // 한 번 걸러 한 번 (숨 돌릴 공)
export const LESSONS = [
  { name: '타이밍과 방향', steps: [
    { t: '원이 겹칠 때 치기', d: T('줄어드는 원이 겹치는 순간, 마우스를 위로 밀면서 클릭하세요.', '줄어드는 원이 겹치는 순간, 손가락을 위로 쓱 그으세요.'), need: 3, a: [0], ok: clean },
    { t: '왼쪽으로 보내기', d: '왼쪽 위, 11시 쪽으로 미세요.', need: 2, a: [-32], ok: (s) => straight(s) && s.dir < 0 },
    { t: '오른쪽으로 보내기', d: '오른쪽 위, 1시 쪽으로 미세요.', need: 2, a: [32], ok: (s) => straight(s) && s.dir > 0 },
    { t: '느린 공, 톡', d: '평소보다 천천히 밀면 느린 공이 나가요. 상대의 박자를 뺏어요.', need: 2, a: [0], slow: true, ok: (s) => straight(s) && !s.hard && s.power === 0 },
    { t: '빠른 공, 팡!', d: '평소보다 빠르게 밀면 빠른 공이 나가요.', need: 2, a: [0], fast: true, ok: (s) => s.hard },
  ] },
  { name: '스핀 걸기와 받기', steps: [
    { t: '스핀 걸기', d: '9시나 3시, 옆으로 밀면서 치세요. 공은 민 쪽의 반대로 휘어요.', need: 3, a: [-90, 90], ok: (s) => s.kind === 'spin' },
    { t: '스핀 받기', d: '스핀은 느리게 떠서 휘어 와요. 서두르지 말고 원을 끝까지 보세요.', need: 3, a: [0], feed: () => 'spin', ok: (s) => s.inc === 'spin' && clean(s) },
  ] },
  { name: '찬스볼과 스매시', chanceFrom: 1, steps: [
    { t: '찬스볼을 스매시로', d: '어설프게 친 공은 찬스볼이 돼요. 공에 하얀 물결이 보이면 딱 맞춰(PERFECT) 치세요. 그러면 스매시!', need: 2, a: [0], feed: () => 'chance', ok: (s) => s.kind === 'smash' },
  ] },
  { name: '블록과 스매시 받기', steps: [
    { t: '블록', d: T('밀지 않고 클릭만 하면 블록이에요. 딱 맞아야 살아남아요.', '손가락을 아래로 그으면 블록이에요. 딱 맞아야 살아남아요.'), need: 2, a: [], ok: (s) => s.block },
    { t: '스매시 받아 내기', d: '김제빵이 멈칫하면 스매시가 와요. 출발하자마자 치세요. 어설프면 나가요.', need: 2, a: [0], feed: half('smash'), ok: (s) => s.inc === 'smash' && s.kind !== 'out' },
  ] },
];
