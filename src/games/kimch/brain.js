// 🍞 김제빵을 이겨라 — 단계 규칙·김제빵 두뇌 (docs/dev/kimch.md). 화면 없이 숫자만(시험: node scripts/kimch-sim.mjs)
// 세지는 것은 김제빵뿐: 내 판정 범위·공 규칙은 사람 대결과 똑같다.
// miss = 공을 못 받을 확률. base 보통 공 · 나머지는 그 공일 때 더해지는 값(그 단계에서 배우는 기술일수록 큼) · tired = 랠리 8번 뒤로 한 번에 늘어나는 값
//   turn 앞 공과 반대쪽 코스 · soft 톡 · hard 팡! · spin 스핀 · block 완벽한 블록 · smash 스매시(더하기가 아니라 그 값 그대로)
// grade = 완벽·좋음·블록·어설픔(6번 넘은 랠리면 내 찬스볼) · spin·hard = 스핀·팡!으로 치는 비율 · smash = 내 찬스볼을 스매시로 받아칠 확률
const M = (base, o = {}) => ({ base, turn: 0, soft: 0, hard: 0, spin: 0, block: 0, smash: 0.8, tired: 0.02, ...o });
export const STAGES = [
  { n: 1, rank: '빵집 알바생', weak: '좌우로 보내기', coins: 60, miss: M(0.11, { turn: 0.2, smash: 0.93 }), grade: [0.15, 0.55, 0.08, 0.22], spin: 0, hard: 0.05, smash: 0.1,
    look: { paddle: 'paddle_toast' }, line: '오늘 첫 출근이에요. 살살 부탁드려요.', win: '와, 저 이제 반죽하러 가도 되는 거죠?', lose: '어라, 제가 이겼네요?' },
  { n: 2, rank: '반죽 담당', weak: '좌우로 보내기', coins: 60, miss: M(0.095, { turn: 0.16, smash: 0.91 }), grade: [0.2, 0.55, 0.06, 0.19], spin: 0.05, hard: 0.15, smash: 0.2, side: 0.95,
    look: { paddle: 'paddle_scoop' }, line: '반죽은 좌우로 치대야 쫄깃해요.', win: '제가 치대였네요.', lose: '손목이 다르죠?' },
  { n: 3, rank: '배달 담당', weak: '느린 톡', coins: 100, miss: M(0.085, { soft: 0.18, turn: 0.04, smash: 0.89 }), grade: [0.25, 0.5, 0.05, 0.2], spin: 0.05, hard: 0.8, smash: 0.3,
    look: { paddle: 'paddle_baguette', body: 'body_apron' }, line: '빠른 배달 갑니다. 느린 건 못 기다려요.', win: '너무 느려서 지나쳤어요.', lose: '배달 완료!' },
  { n: 4, rank: '꽈배기 담당', weak: '스핀 돌려주기', coins: 100, miss: M(0.11, { spin: 0.24, turn: 0.04, smash: 0.88 }), grade: [0.32, 0.46, 0.04, 0.18], spin: 0.7, hard: 0.4, smash: 0.4,
    look: { paddle: 'paddle_donut', body: 'body_apron' }, line: '꼬는 건 제가 제일 잘해요.', win: '제가 꼬였네요.', lose: '눈이 빙글빙글하죠?' },
  { n: 5, rank: '정식 제빵사', weak: '찬스볼 스매시', coins: 140, miss: M(0.09, { soft: 0.06, spin: 0.08, turn: 0.04, smash: 0.95 }), grade: [0.4, 0.34, 0.02, 0.24], spin: 0.35, hard: 0.5, smash: 0.8,
    look: { paddle: 'paddle_board', body: 'body_apron', head: 'head_chef', smash: 'smash_fire' }, line: '어설픈 공은 안 놓칩니다.', win: '제가 어설펐군요.', lose: '찬스는 먼저 잡는 사람 거예요.' },
  { n: 6, rank: '오븐 책임자', weak: '스핀과 스매시', coins: 140, miss: M(0.065, { spin: 0.13, turn: 0.02, smash: 0.82 }), grade: [0.34, 0.3, 0.24, 0.12], spin: 0.25, hard: 0.5, smash: 0.8,
    look: { paddle: 'paddle_board', body: 'body_apron', head: 'head_chef', face: 'face_mustache', smash: 'smash_bolt' }, line: '오븐 앞에서 버티는 게 제 일입니다.', win: '오븐 문이 열렸군요.', lose: '벽이 아니라 오븐입니다.' },
  { n: 7, rank: '부주방장', weak: '톡과 팡! 섞기', coins: 200, miss: M(0.045, { soft: 0.09, hard: 0.05, spin: 0.03, turn: 0.02, smash: 0.75 }), grade: [0.5, 0.36, 0.04, 0.1], spin: 0.3, hard: 0.5, smash: 0.85, trick: true,
    look: { paddle: 'paddle_pan', body: 'body_apron', head: 'head_chef', face: 'face_mustache', smash: 'smash_comic' }, line: '빠를까요, 느릴까요?', win: '제 박자를 뺏겼습니다.', lose: '박자를 놓치셨네요.' },
  { n: 8, rank: '주방장', weak: '찬스볼 스매시', coins: 200, miss: M(0.038, { soft: 0.02, spin: 0.05, turn: 0.015, smash: 0.75, tired: 0.014 }), grade: [0.56, 0.32, 0.04, 0.08], spin: 0.55, hard: 0.6, smash: 0.92,
    look: { paddle: 'paddle_pan', body: 'body_npc_baker', head: 'head_npc_baker', face: 'face_mustache', smash: 'smash_bakery' }, line: '이 가게의 주인은 접니다.', win: '…훌륭합니다. 오늘 장사는 여기까지예요.', lose: '빵 하나 드시고 가세요.' },
  { n: 9, rank: '밤의 김제빵', weak: '알 수 없음', coins: 300, dark: 1, miss: M(0.022, { soft: 0.015, spin: 0.025, turn: 0.01, smash: 0.55, tired: 0.008 }), grade: [0.62, 0.28, 0.05, 0.05], spin: 0.5, hard: 0.65, smash: 0.95, trick: true,
    look: { paddle: 'kd_pan9', body: 'kd_rag', head: 'kd_hat9', acc: 'kd_dough', smash: 'smash_samurai' } },
  { n: 10, rank: '흑막 김제빵', weak: '알 수 없음', coins: 400, dark: 2, miss: M(0.012, { soft: 0.008, spin: 0.012, turn: 0.006, smash: 0.4, tired: 0.005 }), grade: [0.7, 0.23, 0.04, 0.03], spin: 0.5, hard: 0.7, smash: 0.98, trick: true,
    look: { paddle: 'kd_pan10', body: 'kd_tail', head: 'kd_hat10', acc: 'kd_plate', smash: 'kd_smash' } },
];
export const LAST = STAGES.length, SHOWN = 8; // 8단계를 깨기 전에는 8단계까지만 보임
export const LESSON_COINS = 20;
export const SERVE_MISS = 0.04; // 내 서브를 놓칠 확률의 상한 (약점 공 서브만 넣어도 점수가 나던 것 막기)
export const EASY = { mul: 1.5, add: 0.07 }; // 3번 지면 '조금 살살' (1~8단계만)

const DT = { perfect: [0, 0.018], good: [0.045, 0.064], bad: [0.085, 0.1], block: [0, 0.035] };
const pick = (w, r) => { const g = ['perfect', 'good', 'block', 'bad']; let x = r() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < 4; i++) if ((x -= w[i]) < 0) return g[i]; return 'good'; };
const dtOf = (g, r) => { const [a, b] = DT[g]; return (a + r() * (b - a)) * (r() < 0.5 ? -1 : 1); };

// 이 공을 놓칠 확률
export function missOf(st, ball, easy = false) {
  const m = st.miss, L = ball.last || {};
  let p = m.base;
  if (ball.incoming === 'smash') p = m.smash;
  else if (ball.incoming === 'chance') p = m.base * 0.3; // 어설픈 공은 잘 안 놓침
  else {
    if (L.kind === 'spin') p += m.spin;
    else if (L.hard) p += m.hard;
    else if (L.power === 0 && (L.grade === 'perfect' || L.grade === 'good')) p += m.soft;
    else if (L.grade === 'block') p += m.block;
    if (L.dir && L.prevDir && L.dir !== L.prevDir) p += m.turn;
    if (L.grade === 'good') p *= 0.75; // 잘 친 공일수록 받기 어려움
    p += Math.max(0, ball.rally - 8) * m.tired;
  }
  if (ball.rally === 1) p = Math.min(p, SERVE_MISS);
  return Math.min(0.97, easy ? p * EASY.mul + EASY.add : p);
}

export function stageBrain(st, { easy = false, rnd = Math.random } = {}) {
  let side = 1, pow = 0;
  return (ball) => {
    const { serve, incoming } = ball;
    if (!serve && rnd() < missOf(st, ball, easy)) return { miss: true, grade: 'bad', dt: 0.09, dir: 0, spin: 0, power: 0.5 };
    let grade = incoming === 'chance' && rnd() < st.smash ? 'perfect' : pick(st.grade, rnd);
    if (serve && (grade === 'block' || grade === 'bad')) grade = 'good';
    if (incoming === 'chance' && grade === 'perfect' && rnd() > st.smash) grade = 'good';
    if (incoming === 'smash' && grade === 'bad') grade = 'good'; // 받아 냈으면 아웃은 아님
    // 코스: side = 앞과 반대쪽으로 보내는 비율 (없으면 셋 중 아무 데나)
    let dir = st.side && rnd() < st.side ? (side = -side) : Math.floor(rnd() * 3) - 1;
    let spin = 0;
    const clean = grade === 'perfect' || grade === 'good';
    if (clean && rnd() < st.spin) dir = spin = dir || (rnd() < 0.5 ? -1 : 1);
    // trick = 톡과 팡!을 번갈아 (박자 뺏기)
    const power = spin ? 0.5 : st.trick && rnd() < 0.7 ? (pow = 1 - pow) : rnd() < st.hard ? 1 : 0;
    return { grade, dt: dtOf(grade, rnd), dir, spin, power };
  };
}

// 수업용: 절대 안 놓치고, 배울 공만 준다. feed(ball) → '' 쉬운 공 · 'spin' · 'chance' · 'smash'
export function lessonBrain(feed, rnd = Math.random) {
  let k = 1;
  return (ball) => {
    const f = ball.serve ? '' : feed(ball);
    k = -k;
    if (f === 'smash') return { grade: 'perfect', dt: 0, dir: 0, spin: 0, power: 0.5, as: 'chance' };
    if (f === 'chance') return { grade: 'bad', dt: 0.09, dir: 0, spin: 0, power: 0.5 };
    if (f === 'spin') return { grade: 'perfect', dt: 0, dir: k, spin: k, power: 0.5 };
    return { grade: 'good', dt: 0.05, dir: rnd() < 0.5 ? 0 : k, spin: 0, power: 0 };
  };
}
