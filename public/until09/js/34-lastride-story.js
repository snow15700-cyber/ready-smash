/* 34-lastride-story.js — '마지막 퇴근길' 대본 (12/17 새 이야기, 1단계)
   시간 t = 초. t=0 이 시계 PM 08:54:00, t=360 이 09:00:00(하얀 벽이 닿음). 프롤로그는 t<0.
   주행이 없어도(시안) 게임에서도 같은 데이터를 씀 → buildLastrideTimeline(route, picks).
   버튼 3개(CHOICES, '담담하던 그녀가 한 번 무너지는 순간'): mom [사랑해] · fear [나는 무서워] · send [사랑해](③ 엔딩만)
   picks = { mom, momAt, fear, fearAt, send, sendAt } — true(누름) / false(안 누름) · …At = 누른 시각
   종류: line(자막) · call(전화 칩) · notice(재난 문자) · sms(문자) · sign(표지판) · nav(내비) · note(쪽지)
         choice(버튼, key) · forkAsk(갈림길 고르기) · scene(배경) · sfx(소리) · music · white · lock
   말하는 사람: me 나 · mom 엄마 · dad 아빠 · him 그 사람 · dj 라디오 · dir 지문(회색) · mem 떠오르는 목소리
   docs/dev/commute/lastride.md 4장 */
(function () {
const START_SEC = 20 * 3600 + 54 * 60;   // t=0 → 20:54:00
const END_T = 360;                         // 21:00:00
const LOCK_T = 372;                        // 아빠 문자 잠금 화면 끝
const FORK_T = 240;
const CHOICE_FROM = 95, CHOICE_TO = 100;
// 버튼은 모두 5초. send 는 ③ 지름길에서만 나옴
const CHOICES = {
    mom:  { from: CHOICE_FROM, to: CHOICE_TO, text: '사랑해' },
    fear: { from: 192, to: 197, text: '나는 무서워' },
    send: { from: 349, to: 354, text: '사랑해', route: 'short' },
};
const C = (key) => E(CHOICES[key].from, 'choice', { key, until: CHOICES[key].to, text: CHOICES[key].text });
const ARRIVE = { big: 315, river: 335, short: 295 };
const ROUTE_NAME = { big: '↑ 시내 큰길', river: '← 강변 우회로', short: '→ 내비 지름길' };
const ENDING_NAME = { big: '① 첫 춤', river: '② 엇갈린 마중', short: '③ 엄마의 자장가' };

const L = (t, who, text, o) => Object.assign({ t, type: 'line', who, text }, o);
const E = (t, type, o) => Object.assign({ t, type }, o);

// ── 프롤로그 · 1장 엄마 · 막간 · 2장 그 사람 · 막간 (모든 길 같음) ──
const COMMON = [
    E(-22, 'scene', { name: 'office_in' }),
    L(-22, 'dir', '오후 8:50 · 사무실'),
    E(-19, 'notice', { text: '[긴급재난문자] 21:00 초강력 한파 도달 예상. 가족과 함께 계십시오.', dur: 6 }),
    E(-19, 'sfx', { name: 'buzz' }),
    L(-12, 'dir', '(마지막 남은 줄의 불을 끈다)'),
    E(-12, 'sfx', { name: 'switch' }),
    E(-9, 'scene', { name: 'parking' }),
    E(-7, 'sfx', { name: 'crankFail' }),
    L(-7, 'dir', '(끼릭— 끼릭—)'),
    E(-3.5, 'sfx', { name: 'crankOk' }),
    L(-3.5, 'dir', '(…부릉.)'),

    E(0, 'scene', { name: 'office' }),
    E(0, 'music', { from: 0 }),
    L(1, 'dj', '…네, 아직 방송하고 있습니다.'),
    L(6, 'dj', '오늘은 끝까지 틀어 드릴게요. 지금, 어디로 가고 계세요?'),
    E(14, 'call', { who: 'mom', phase: 'ring' }),
    E(18, 'call', { who: 'mom', phase: 'on' }),
    L(19, 'mom', '딸, 문자 봤지?'),
    L(23, 'me', '응.'),
    L(26, 'mom', '우린 괜찮아. 아빠가 장작을 산더미만큼 패 놨어.'),
    L(34, 'me', '…엄마, 나 못 가.'),
    L(41, 'mom', '알아. 오지 마. 길 미끄러워.'),
    L(46, 'me', '추석 때 갈걸.'),
    L(50, 'mom', '그런 소리 하지 마.'),
    L(55, 'mom', '아빠 바꿔 줄게.'),
    L(57.5, 'dir', '(전화기 너머, 부스럭거리는 소리)'),
    E(60, 'scene', { name: 'city' }),
    L(60.5, 'dad', '…밥은 먹었냐.'),
    L(64, 'me', '응.'),
    L(70, 'dad', '차 세우지 말고 가. 이 추위엔 한 번 서면 안 걸린다.'),
    L(78, 'dad', '…그래.'),
    L(82, 'mom', '그 사람한테 가는 거지?'),
    L(85, 'me', '응.'),
    L(87, 'mom', '잘했어. 가서 손 꼭 잡아 줘. 우리 걱정은 하지 말고.'),
    L(93, 'mom', '끊을게, 운전하는데.'),
    C('mom'),
    // (사랑해 갈래 · 통화 끝은 buildLastrideTimeline 에서)

    L(108, 'dj', '사연 하나 읽을게요. 대전에서 보내 주신 문자입니다.'),
    L(114, 'dj', '\u2018엄마, 미안해.\u2019'),
    L(119.5, 'dj', '…저도요.'),

    E(140, 'scene', { name: 'bridge' }),
    E(141, 'call', { who: 'him', phase: 'ring' }),
    E(145, 'call', { who: 'him', phase: 'on' }),
    L(146, 'him', '나왔어?'),
    L(149, 'me', '응.'),
    L(151, 'him', '길은?'),
    L(154, 'me', '아무도 없어.'),
    L(158, 'him', '어머님이 보내 주신 유자청, 마지막 거 탔어. 두 잔.'),
    L(166, 'him', '너 오면… 그거 하자. 식장에서 추려던 거.'),
    L(172, 'me', '너 발 밟잖아.'),
    L(175, 'him', '오늘은 안 밟아.'),
    L(178.5, 'dir', '(둘 다 웃는다)'),
    L(183, 'him', '창문이 안쪽부터 얼어.'),
    L(188, 'me', '무서워?'),
    L(191, 'him', '아니.'),
    C('fear'),
    // (…조금 / 나는 무서워 갈래 · '금방 갈게'는 buildLastrideTimeline 에서)
    L(205, 'him', '큰길로 와. 버려진 차는 많아도 제일 빨라.'),
    L(210, 'him', '강변은 너무 멀고, 내비 지름길은 공사 중이래.'),
    L(215, 'him', '끊기면 문자 할게. 다들 전화하나—', { dur: 2.2 }),
    E(217, 'call', { who: 'him', phase: 'drop' }),
    E(217, 'sfx', { name: 'drop' }),

    E(215, 'scene', { name: 'approach' }),
    L(221, 'dj', '어디에 계시든 같다고 합니다.'),
    L(226, 'dj', '그러니까… 보고 싶은 사람 곁으로 가세요.'),
    E(226.5, 'sign', { text: '갈림길 2km', dur: 4.5 }),
    E(231, 'nav', { text: '4분 빠른 길이 있습니다 · 공사 구간 포함', dur: 4.5 }),
    E(234, 'sign', { text: '갈림길 1km', dur: 4 }),
    E(235, 'forkAsk', { until: FORK_T }),
];

// ── 갈림길 뒤 · 길마다 (3장 + 엔딩) ──
const DJ_LAST = (stat) => [
    L(285, 'dj', '이제 마지막 곡입니다.'),
    L(290, 'dj', '곁에 누가 있든, 없든… 손을 잡으세요.'),
    E(293, 'music', { from: 0, last: true }),
    E(285, 'radio', { stat }),
];
const ROUTES = {
    big: [
        E(FORK_T, 'scene', { name: 'big' }),
        L(241, 'dir', ROUTE_NAME.big),
        E(250, 'sms', { from: 'him', text: '큰길로 왔어? 잘했어.' }),
        E(262, 'sms', { from: 'me', text: '버려진 차가 많아.', readAt: 265 }),
        E(270, 'sms', { from: 'him', text: '천천히. 아니, 빨리.' }),
        ...DJ_LAST(0.15),
        E(300, 'sms', { from: 'him', text: '문 열어 뒀어.' }),
        E(ARRIVE.big, 'scene', { name: 'house' }),
        E(ARRIVE.big, 'sfx', { name: 'brake' }),
        L(316, 'dir', '(현관 불빛이 눈 위로 쏟아진다. 그림자 둘이 겹친다)', { dur: 4.5 }),
        L(321, 'him', '왔네.'),
        L(324, 'me', '…응.'),
        L(329, 'him', '추자. 식장에서 추려던 거.'),
        L(334, 'dir', '(헤드라이트 앞 눈밭에서, 그림자 둘이 춤을 춘다)', { dur: 4.5 }),
        L(339.5, 'him', '…아. 미안.'),
        L(342.5, 'dir', '(웃음이 터진다)'),
        E(346, 'sms', { from: 'me', to: 'mom', text: '엄마, 도착했어.', readAt: 349 }),
        E(351, 'sms', { from: 'mom', to: 'mom', text: '♥' }),
        L(354, 'dir', '(빛이 세질수록, 그림자는 더 또렷해진다)', { dur: 5.5 }),
    ],
    river: [
        E(FORK_T, 'scene', { name: 'river' }),
        L(241, 'dir', ROUTE_NAME.river),
        E(255, 'sms', { from: 'him', text: '강변이야? 거기 멀어.' }),
        E(270, 'sms', { from: 'him', text: '늦네. 괜찮아?' }),
        ...DJ_LAST(0.35),
        E(296, 'sms', { from: 'him', text: '내가 갈게. 큰길로.' }),
        E(302, 'sms', { from: 'me', text: '오지 마. 거의 다 왔어', failAt: 306 }),
        L(318, 'dir', '(강이 다 얼었다)'),
        E(ARRIVE.river, 'scene', { name: 'house_empty' }),
        E(ARRIVE.river, 'sfx', { name: 'brake' }),
        L(336, 'dir', '(열린 현관. 켜진 난로.)'),
        L(340, 'dir', '(유자차 두 잔 — 하나는 비었고, 하나는 아직 따뜻하다)', { dur: 4.5 }),
        E(344.5, 'note', { text: '엇갈리면 여기 있어.\n금방 올게. 차 데워 놨어', dur: 5 }),
        E(349.5, 'call', { who: 'him', phase: 'on' }),
        L(350, 'me', '어디야?', { dur: 2 }),
        L(352.2, 'him', '…큰길. 너 찾으러—', { dur: 2.4 }),
        E(354.8, 'call', { who: 'him', phase: 'drop' }),
        E(354.8, 'sfx', { name: 'drop' }),
        L(356, 'dir', '(현관 불을 켜 둔다. 그가 돌아올 길을 비추게)', { dur: 4 }),
    ],
    short: [
        E(FORK_T, 'scene', { name: 'short' }),
        L(241, 'dir', ROUTE_NAME.short),
        E(248, 'nav', { text: '공사 구간입니다. 주의하세요', dur: 4 }),
        E(262, 'nav', { text: 'GPS 신호를 찾는 중…', dur: 6 }),
        L(272, 'dir', '(가로등이 없다. 길이 흙길이 된다)', { dur: 4 }),
        ...DJ_LAST(0.85),
        L(293.5, 'dir', '(길이 끊겼다)'),
        E(ARRIVE.short, 'scene', { name: 'stall' }),
        E(ARRIVE.short, 'sfx', { name: 'brake' }),
        E(298, 'sfx', { name: 'crankFail' }),
        L(298, 'dir', '(끼릭— 끼릭— …)'),
        E(301, 'sfx', { name: 'crankFail' }),
        E(301, 'music', { stop: true }),
        L(303.5, 'mem', '차 세우지 말고 가.', { dur: 3.5 }),
        E(307, 'call', { who: 'him', phase: 'fail' }),
        E(307, 'sfx', { name: 'fail' }),
        E(312, 'call', { who: 'him', phase: 'fail' }),
        E(312, 'sfx', { name: 'fail' }),
        E(317, 'call', { who: 'mom', phase: 'ring', missed: 11 }),
        E(321, 'call', { who: 'mom', phase: 'on' }),
        L(322, 'mom', '도착했어?'),
        L(329, 'me', '…엄마, 나 못 가.', { dur: 3.5 }),
        L(336, 'mom', '…그래. 그럼 엄마랑 있자. 끊지 마.'),
        // 342 = 사랑해 갈래(아래)
        L(348, 'mom', '♪ 자장 자장 우리 아기…', { dur: 4.5 }),
        C('send'),   // 누르면 그 사람에게 '사랑해' — 끝내 '전송 중'
        L(354, 'mom', '♪ 잘도 잔다 우리 아기…', { dur: 5.5 }),
    ],
};

// ── 아빠의 문자(모든 엔딩 끝) ──
const DAD_TEXT = '우리딸 사랑한다 아빠가';
const DAD_TIME = '오후 8:58';
const TAIL = [
    E(END_T - 1.2, 'white', {}),
    E(END_T, 'scene', { name: 'white' }),
    E(END_T, 'music', { stop: true, fade: 2.5 }),
    E(END_T + 2, 'lock', { from: '아빠', time: DAD_TIME, text: DAD_TEXT, until: LOCK_T }),
    E(END_T + 2.4, 'sfx', { name: 'chime' }),
];

// ── 🏡 에필로그 (엔딩 3개를 다 보면) — 따로 도는 시간, t=0 에서 시작 ──
const EPILOGUE = (love) => [
    E(0, 'scene', { name: 'home' }),
    L(0.5, 'dir', '남쪽 바닷가 · 오후 8:55', { dur: 3.5 }),
    L(4.5, 'dir', '(장작 난로. 창호지 문에 그림자 둘)', { dur: 4 }),
    E(9, 'call', { who: 'daughter', phase: 'end', label: '딸', secs: 86 }),
    E(9, 'sfx', { name: 'hangup' }),
    L(12, 'dir', '(엄마의 그림자가, 그제야 어깨를 떤다)', { dur: 5 }),
    ...(love ? [L(18, 'dir', '(휴대폰을 가슴에 꼭 안는다)', { dur: 4 })] : []),
    L(23, 'mom', '…애 앞에서 안 울었지, 나.'),
    L(28, 'dad', '응. 잘했어.'),
    L(33, 'dir', '(아빠가 휴대폰을 오래 들여다본다)', { dur: 4 }),
    E(37, 'type', { to: '우리 딸', text: DAD_TEXT, sentAt: 48, time: DAD_TIME }),
    L(51, 'dir', '(엄마의 그림자가 아빠 어깨에 기댄다)', { dur: 5 }),
    E(57, 'card', { text: '오늘, 전화 한 통 어때요.', until: 66 }),
];
const EPI_END = 66;

// 길·버튼 누름 여부에 맞춰 시간표를 만듦 (옛 모양 buildLastrideTimeline(route, love, pressAt)도 받음)
const pressT = (key, at) => Math.max(CHOICES[key].from, Math.min(CHOICES[key].to, at == null ? CHOICES[key].from + 1.2 : at));
function buildLastrideTimeline(route, picks, pressAt) {
    route = ROUTES[route] ? route : 'big';
    if (!picks || typeof picks !== 'object') picks = { mom: !!picks, momAt: pressAt };
    const love = !!picks.mom, fear = !!picks.fear;
    const ev = COMMON.slice();
    let callEnd;
    if (love) {
        const p = pressT('mom', picks.momAt);
        ev.push(L(p + 0.3, 'me', '엄마. …사랑해.', { dur: 3.2 }), L(p + 5.6, 'mom', '…응. 엄마도.', { dur: 3 }));
        callEnd = p + 9.4;
    } else {
        ev.push(L(CHOICE_TO + 0.6, 'mom', '…그래, 들어가.', { dur: 2.6 }));
        callEnd = CHOICE_TO + 4;
    }
    ev.push(E(callEnd, 'call', { who: 'mom', phase: 'end', secs: Math.round(callEnd - 18) }), E(callEnd, 'sfx', { name: 'hangup' }));
    // [나는 무서워] — 그가 '아니.'라고 한 뒤. 누르면 그도 솔직해짐
    if (fear) {
        const p = pressT('fear', picks.fearAt);
        ev.push(L(p + 0.3, 'me', '…나는 무서워.', { dur: 2.5 }), L(p + 3, 'him', '…나도. 많이.', { dur: 2.6 }),
            L(Math.max(202, p + 5.4), 'me', '금방 갈게.'));
    } else {
        ev.push(L(197.3, 'him', '…조금.'), L(202, 'me', '금방 갈게.'));
    }
    ev.push(...ROUTES[route].map(e => fear && e.type === 'note'
        ? Object.assign({}, e, { text: e.text + '\n\n나도 무서워. 그래서 가.', dur: 5 }) : e));
    if (route === 'big' && fear) ev.push(L(344.5, 'him', '아까 무섭다고 해 줘서 고마워. 나만 그런 줄 알았어.', { dur: 5 }));
    // ③ [사랑해] 문자 — 누르면 보내지만 끝내 '전송 중'
    if (route === 'short' && picks.send) ev.push(E(pressT('send', picks.sendAt) + 0.4, 'sms', { from: 'me', text: '사랑해', sending: true }));
    if (route === 'short') ev.push(love
        ? L(342, 'mom', '아까 사랑한다고 했잖아. 그거 또 들으려고 전화했어.', { dur: 5.2 })
        : L(342, 'mom', '아까 못 한 말, 엄마가 먼저 할게. …사랑해.', { dur: 5.2 }));
    ev.push(...TAIL);
    return finish(ev, END_T + 12);
}
function buildLastrideEpilogue(love) { return finish(EPILOGUE(!!love), EPI_END); }

// 자막 길이: 글자 수로 정하고, 다음 자막과 겹치지 않게 자름
function finish(ev, end) {
    ev.sort((a, b) => a.t - b.t);
    const lines = ev.filter(e => e.type === 'line');
    lines.forEach((e, i) => {
        const auto = Math.max(2.4, Math.min(5.2, 1.6 + e.text.length * 0.11));
        let d = e.dur || auto;
        const next = lines[i + 1];
        if (next) d = Math.min(d, next.t - e.t - 0.25);
        e.dur = Math.max(0.8, d);
    });
    ev.end = end;
    return ev;
}

// 시계 글자: t → '08:57:12' (12시간제, 오후)
function lastrideClock(t) {
    const s = Math.max(0, Math.floor(START_SEC + Math.min(t, END_T))) % 86400;
    const h = Math.floor(s / 3600) % 12 || 12, m = Math.floor(s / 60) % 60, sec = s % 60;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
}

window.LR_STORY = { START_SEC, END_T, LOCK_T, FORK_T, CHOICE_FROM, CHOICE_TO, CHOICES, ARRIVE, ROUTE_NAME, ENDING_NAME, EPI_END, DAD_TEXT, DAD_TIME };
window.buildLastrideTimeline = buildLastrideTimeline;
window.buildLastrideEpilogue = buildLastrideEpilogue;
window.lastrideClock = lastrideClock;
})();
