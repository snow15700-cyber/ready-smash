/* 30-lastride-phone.js — '마지막 퇴근길' 💬 남자친구 문자 + 휴대폰 말풍선 (3단계 시안, 12/13)
   · 잔소리 대신 휴대폰 문자. 애써 밝은 말 → 조용히 받아들이는 말. 미래 이야기는 그가 피함(에필로그에서 이유가 드러남).
   · 갈림길(약 96초) 전에 길 힌트 문자 3개(큰길·호수·돌아가는 길) — lastride.md 2장 '길 힌트' 2번.
   · 갈림길 뒤엔 고른 길마다 다른 문자(back = ← 돌아가는 길 · main = ↑ 큰길 · lake = → 얼음 호수).
   · 📶 신호: 시간이 갈수록·눈보라 때·호수 위에서 약해짐 → 글자가 끊기고(cut), 📻 라디오 지지직(setStatic)도 커짐.
   · 그녀(플레이어)의 짧은 답장도 오른쪽에 — 상태: 1(안 읽음) · 전송 중 · 전송 실패.
   쓰는 법: const phone = makePhone(document.body); phone.update(t, { route, blizzard }) → { signal } (t = 곡 위치 초)
   모양(opts.mode · setMode): full = 말풍선 3개(시안) · side = PC 넓은 화면에서 게임 칸 옆에 크게(5개) · mini = 휴대폰: 새 문자 1개만 잠깐 → 접혀 이름·신호만
   시간은 초로 적고, 곡 박자(BPM·첫 박)에 맞춰 가장 가까운 박으로 붙임 → 곡이 바뀌면 lastridePhoneBeat(bpm, beat0)만.
   docs/dev/commute/lastride.md 4-5장 */
(function () {
const FORK = 96;                    // 갈림길(초) — 27-lastride-scenes 와 4단계에서 같이 맞춤
let BPM = 89.1, BEAT0 = 0.43;       // 지금 임시 곡 분석값(4-3장)
const snap = t => { const b = 60 / BPM; return BEAT0 + Math.round((t - BEAT0) / b) * b; };

// 💬 대본 — who: 'him' 그 · 'me' 그녀 / cut: 신호가 약할 때 보이는 끊긴 글 / st: 그녀 문자 상태(unread·fail·sending)
// typing: 그가 쓰다가 마는 것(… 만 보이고 사라짐)
const COMMON = [
    { t: 3,  who: 'him', text: '춥지? 히터 세게 틀어. 난 여기 있을게.' },                 // = 에필로그 마지막 컷의 첫 문자
    { t: 9,  who: 'me',  text: '응. 방금 회사 나왔어' },
    { t: 14, who: 'him', text: '불 다 끄고 맨 마지막에 나왔지? 너답다 ㅎㅎ' },
    { t: 22, who: 'me',  text: '길에 차가 하나도 없어' },
    { t: 27, who: 'him', text: '다들 일찍 들어갔나 봐. 천천히 와, 미끄러워' },
    { t: 36, who: 'him', text: '난로에 장작 넣었어. 머그컵도 두 개 꺼내 놨고' },
    { t: 44, who: 'me',  text: '뉴스 봤어? 내일은 더 춥대' },
    { t: 49, who: 'him', text: '뉴스 끄고 라디오 틀어. 이 노래 좋다' },               // 내일 이야기를 피함
    { t: 54, who: 'him', text: '처음 만난 날도 이렇게 눈 왔던 거 기억나?' },
    { t: 61, who: 'him', text: '앞이 안 보이면 앞차 불빛만 보고 와', cut: '앞이 안 보…면 앞차 불빛만 …고 와' },   // 눈보라 한가운데(58~67초)
    { t: 70, who: 'me',  text: '길이 세 갈래로 갈라진대' },
    { t: 74, who: 'him', text: '큰길로 와. 눈보라만 버티면 제일 빨라' },              // 🪧 길 힌트 ↑
    { t: 79, who: 'him', text: '호수는 건너지 마. 얼음 얇대' },                         // 🪧 길 힌트 →
    { t: 84, who: 'him', text: '돌아오는 길은 안전한데… 너무 멀다' },                  // 🪧 길 힌트 ←
    { t: 89, who: 'me',  text: '금방 갈게. 기다려' },
    { t: 92, who: 'him', text: '응. 기다릴게. 얼마든지', cut: '응. 기다릴…. 얼마든지' },
];
const ROUTES = {
    back: [   // ← 돌아가는 길 → 엔딩 ① 꺼진 불빛(늦었다 · '읽지 않음')
        { t: 100, who: 'him', text: '위치 보니까 돌아오는 길이네. 잘했어' },
        { t: 108, who: 'him', text: '천천히 와. 난 괜찮아' },
        { t: 116, who: 'me',  text: '아직 한참 남았어… 미안해' },
        { t: 122, who: 'him', text: '미안할 거 없어. 창에 불 켜 둘게', cut: '미안할 거 없어. 창에 … 켜 둘게' },
        { t: 130, who: 'him', text: '장작이 얼마 안 남았네 ㅎㅎ', cut: '장작이 얼마 …남았네 ㅎㅎ' },
        { t: 137, who: 'him', text: '도착하면 손부터 녹여 줄게', cut: '도착하면 손…터 녹여 줄게' },   // = 엔딩 ① 마지막 컷
        { t: 143, who: 'me',  text: '거의 다 왔어', st: 'unread' },                       // '1'이 끝내 안 사라짐
    ],
    main: [   // ↑ 큰길 → 엔딩 ② 함께 얼어붙기(제때 닿음 · '전송 실패')
        { t: 100, who: 'him', text: '큰길이구나. 버텨. 제일 빨리 올 수 있어' },
        { t: 107, who: 'him', text: '문 열어 둘게. 불빛 보이면 그게 나야' },
        { t: 114, who: 'me',  text: '눈 때문에 아무것도 안 보여' },
        { t: 123, who: 'him', text: '괜찮아. 앞차 불빛만 따라와', cut: '괜찮…. 앞… 불빛만 따라…' },   // 두 번째 눈보라(120~131초)
        { t: 133, who: 'him', text: '보인다. 네 불빛', cut: '보인다. 네 불…' },
        { t: 140, who: 'me',  text: '다 왔어', st: 'fail' },
    ],
    endless: [],   // ♾️ 무한모드 '끝나지 않는 설원': 갈림길 없이 더 문자가 안 옴(신호가 꺼져 감)
    lake: [   // → 얼음 호수 지름길 → 엔딩 ③ 닿지 않는 길
        { t: 99,  who: 'him', text: '거기 호수 쪽 아니야?', cut: '거기 호수 … 아니야?' },
        { t: 104, who: 'him', text: '돌아가. 제발', cut: '돌아…. 제…' },
        { t: 111, who: 'me',  text: '불빛 보여. 바로 앞이야' },
        { t: 117, who: 'him', typing: 4.5 },                                               // 쓰다가 끊김
        { t: 128, who: 'me',  text: '금방 건널게', st: 'sending' },                        // 끝내 안 보내짐
    ],
};

// 💬 대화 바꾸기(12/13 사용자: 계속 하니 같은 말이 되풀이됨) — 같은 때·같은 사람·같은 상태로 말만 다른 판.
//   판마다 차례로 바뀜(공통 3가지 × 길마다 2가지 → 6판마다 한 바퀴). 꼭 같아야 하는 말은 그대로: 3초 첫 문자(에필로그 마지막 컷) · 돌아가는 길 137초(엔딩 ① 마지막 컷).
//   글 = '말' 또는 ['말', '끊긴 말'(신호 약할 때)] · null = 원래(첫 판) 그대로
const alt = (base, texts) => base.map((m, i) => {
    const x = texts[i];
    if (x == null || m.typing) return m;
    const [text, cut] = Array.isArray(x) ? x : [x, null];
    return Object.assign({}, m, { text }, m.cut ? { cut: cut || text } : {});
});
const COMMON_SETS = [COMMON,
    alt(COMMON, [null, '이제 출발해. 오늘 너무 길었어', '고생했어. 오늘도 제일 늦게까지 있었구나', '신호등이 다 꺼져 있어', '그럼 더 천천히. 서두를 거 하나도 없어',
        '수프 데워 놨어. 네가 좋아하는 거', '라디오에서 도로를 다 막는대', '그런 얘긴 됐어. 노래나 크게 틀어', '그 겨울에 너 장갑 한 짝 잃어버렸던 거 기억나?',
        ['눈 세지면 비상등 켜고 천천히 와', '눈 세지면 …상등 켜고 천…히 와'], '앞에 길이 세 갈래야',
        '큰길이 제일 빨라. 눈보라만 견디면 돼', '호수 쪽은 안 돼. 얼음이 얇아', '돌아오는 길은 안전해… 근데 많이 멀어',
        '조금만 기다려. 곧 가', ['괜찮아. 기다리는 거 잘해', '괜찮아. 기다리는 거 …해']]),
    alt(COMMON, [null, '퇴근! 드디어', '오늘 어땠어? 말 안 해도 알 것 같지만 ㅎㅎ', '가로등이 깜빡깜빡해', '무서우면 계속 문자해. 바로 답할게',
        '네 자리 비워 놨어. 담요도 펴 놓고', '내일은 출근 못 할 수도 있대', '내일 얘기는 내일 하자. 오늘은 오늘만', '첫눈 오던 날 편의점 앞에서 컵라면 먹었던 거 생각나',
        ['하얗게만 보이면 차선 하나만 보고 와', '하얗게만 보이…면 차선 하나만 …고 와'], '표지판에 갈림길이래',
        '큰길 타. 눈보라 구간만 지나면 금방이야', '호수 지름길은 절대 안 돼. 얼음 얇아', '돌아서 오면 안전하긴 한데… 한참 걸려',
        '꼭 갈게', ['응. 불 켜 놓고 있을게', '응. 불 켜 …고 있을게']]),
];
const ROUTE_SETS = {
    back: [ROUTES.back, alt(ROUTES.back, ['돌아오는 길 골랐구나. 잘했어, 진짜로', '시간 걱정하지 마. 난 어디 안 가', '생각보다 훨씬 멀어',
        ['괜찮아. 창가에 앉아서 기다릴게', '괜찮아. 창가에 …아서 기다릴게'], ['집이 조금 추워졌어 ㅎㅎ 괜찮아', '집이 조금 추…졌어 ㅎㅎ 괜찮아'], null, '골목 들어왔어'])],
    main: [ROUTES.main, alt(ROUTES.main, ['큰길이네. 너답다. 끝까지 와', '현관 불 켜 둘게. 그 불빛 보고 와', '와이퍼가 얼어서 안 움직여',
        ['거의 다 왔어. 조금만 더', '거의 다…어. 조금…'], ['저기 온다. 너지?', '저기 온…. 너…'], '도착했어'])],
    lake: [ROUTES.lake, alt(ROUTES.lake, [['지금 호수 쪽으로 가는 거야?', '지금 호수 쪽…로 가는 거…?'], ['멈춰. 거기서 돌아', '멈…. 거기서 …아'], '집 불빛이 보여. 금방이야', null, '거의 다 건넜어'])],
    endless: [ROUTES.endless],
};
let TALK = 0;   // 몇 번째 대화(판마다 +1)
const pick = (sets, n) => sets[((n % sets.length) + sets.length) % sets.length];

// 📶 신호 세기 0~1 (시간 · 고른 길 · 눈보라 세기)
function signalAt(t, route, blizz = 0) {
    let s;
    if (t < FORK || !route) s = 1 - 0.3 * Math.min(1, t / FORK);                         // 1 → 0.7
    else {
        const k = Math.min(1, (t - FORK) / 46);
        s = route === 'endless' ? Math.max(0, 0.6 - 0.6 * Math.min(1, (t - FORK) / 30))
          : route === 'back' ? 0.68 - 0.43 * k                                             // 천천히 멀어짐
          : route === 'main' ? 0.62 - 0.27 * k                                             // 눈보라로 더 흔들림
          : Math.max(0, 0.45 - 0.45 * Math.min(1, (t - FORK) / 20));                       // 호수 = 금방 끊김
    }
    return Math.max(0, Math.min(1, s - 0.45 * blizz));
}

function lastridePhoneBeat(bpm, beat0) { BPM = bpm; BEAT0 = beat0; }
function lastrideTalk(n) { TALK = n | 0; }
function scriptFor(route) {
    return pick(COMMON_SETS, TALK).concat(route && ROUTE_SETS[route] ? pick(ROUTE_SETS[route], TALK) : []).map(m => Object.assign({}, m, { at: snap(m.t) }));
}

function makePhone(parent, opts = {}) {
    const st = document.createElement('style');
    st.textContent = `
    .lr-phone{position:fixed;right:14px;top:104px;z-index:3;width:min(270px,62vw);pointer-events:none;font-family:"Noto Sans KR","Apple SD Gothic Neo",sans-serif;
      border-radius:22px;padding:9px 10px 11px;background:rgba(8,12,24,.78);border:1.5px solid rgba(200,220,255,.22);box-shadow:0 6px 24px rgba(0,0,0,.55),inset 0 0 0 4px rgba(0,0,0,.35);
      transition:opacity .6s,transform .6s}
    .lr-phone.hide{opacity:0;transform:translateX(16px)}
    .lr-phone .hd{display:flex;align-items:center;gap:7px;padding:0 4px 7px;border-bottom:1px solid rgba(200,220,255,.12);margin-bottom:7px;color:#dfe8ff;font:700 13px/1 "Noto Sans KR",sans-serif}
    .lr-phone .hd .av{width:22px;height:22px;border-radius:50%;background:#2a1a14;display:flex;align-items:center;justify-content:center;font-size:12px;box-shadow:0 0 8px rgba(255,170,90,.45)}
    .lr-phone .hd .nm{flex:1}
    .lr-phone .sig{display:flex;align-items:flex-end;gap:2px;height:12px}
    .lr-phone .sig i{width:3px;background:#dfe8ff;border-radius:1px;opacity:.9}
    .lr-phone .sig i.off{opacity:.18}
    .lr-phone .weak{font:700 11px/1 "Noto Sans KR",sans-serif;color:#ffb45a;margin-left:4px}
    .lr-phone .weak.none{color:#ff7a6a}
    .lr-phone .list{display:flex;flex-direction:column;gap:6px;min-height:40px}
    .lr-phone .m{max-width:86%;padding:7px 10px;border-radius:14px;font:500 13.5px/1.4 "Noto Sans KR",sans-serif;word-break:keep-all}
    .lr-phone .m.new{animation:lrIn .35s ease-out}
    .lr-phone .m.him{align-self:flex-start;background:rgba(222,232,255,.14);color:#eef3ff;border-top-left-radius:4px}
    .lr-phone .m.me{align-self:flex-end;background:#ffb45a;color:#2a1606;border-top-right-radius:4px;position:relative}
    .lr-phone .m.cut{color:#b9c6e6}
    .lr-phone .m.old{opacity:.55}
    .lr-phone .tag{display:block;font:700 11px/1.2 "Noto Sans KR",sans-serif;margin-top:3px;opacity:.85}
    .lr-phone .m.him .tag{color:#ffb45a}
    .lr-phone .row-me{display:flex;align-items:flex-end;justify-content:flex-end;gap:5px}
    .lr-phone .st{font:800 11px/1 "Noto Sans KR",sans-serif;color:#ffcf7a;white-space:nowrap}
    .lr-phone .st.fail{color:#ff6a5a}
    .lr-phone .st.sending{color:#b9c6e6}
    .lr-phone .typ{align-self:flex-start;padding:8px 12px;border-radius:14px;background:rgba(222,232,255,.1);display:flex;gap:4px}
    .lr-phone .typ i{width:6px;height:6px;border-radius:50%;background:#dfe8ff;opacity:.4;animation:lrDot 1s infinite}
    .lr-phone .typ i:nth-child(2){animation-delay:.2s}.lr-phone .typ i:nth-child(3){animation-delay:.4s}
    @keyframes lrIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
    @keyframes lrDot{0%,100%{opacity:.25}50%{opacity:.95}}
    @keyframes lrSpin{to{transform:rotate(360deg)}}
    .lr-phone .spin{display:inline-block;animation:lrSpin 1s linear infinite}
    /* 📱 mini = 휴대폰(좁은 화면): 새 문자 1개만 잠깐 → 접혀서 이름·신호만 남는 작은 알림 (앞이 잘 보이게) */
    .lr-phone.mini{width:min(214px,56vw);padding:6px 8px 7px;border-radius:16px;background:rgba(8,12,24,.66);transition:opacity .6s,transform .6s,width .35s}
    .lr-phone.mini .hd{font-size:12px;padding:0 2px 5px;margin-bottom:5px;gap:5px}
    .lr-phone.mini .hd .av{width:18px;height:18px;font-size:10px}
    .lr-phone.mini .m{max-width:100%;padding:6px 9px;font-size:12.5px;border-radius:12px}
    .lr-phone.mini.fold{width:auto;min-width:118px}
    .lr-phone.mini.fold .hd{padding-bottom:0;margin-bottom:0;border-bottom:none}
    .lr-phone.mini.fold .list{display:none}
    .lr-phone .unr{display:none;min-width:16px;height:16px;border-radius:8px;background:#ff8a3d;color:#1a0d04;font:800 10px/16px "Noto Sans KR",sans-serif;text-align:center;padding:0 4px}
    /* 🖥️ side = PC 넓은 화면: 게임 칸 옆 빈 곳에 크게 (길을 하나도 안 가림) */
    .lr-phone.side{width:300px;padding:11px 12px 13px;border-radius:26px}
    .lr-phone.side .m{font-size:14.5px}
    .lr-phone.side .hd{font-size:14px}
    /* 📝 갈림길 메모: 휴대폰 바로 아래 붙은 쪽지 — 길 정보가 생길 때마다 한 줄씩 채워짐 · 갈림길 5초 전부터 지금 내 차선 줄이 빛남 */
    .lr-memo{position:absolute;right:0;top:calc(100% + 8px);width:100%;min-width:206px;box-sizing:border-box;padding:8px 10px 9px;border-radius:12px;
      background:rgba(250,240,205,.93);color:#3a2a12;box-shadow:0 4px 14px rgba(0,0,0,.45);transform:rotate(-.6deg);transition:opacity .5s}
    .lr-memo.off{opacity:0}
    .lr-memo .mt{font:800 12px/1 "Noto Sans KR",sans-serif;margin-bottom:6px;display:flex;justify-content:space-between;color:#6a4a1a}
    .lr-memo .r{display:flex;gap:6px;align-items:flex-start;padding:4px 5px;border-radius:7px;font:600 12px/1.35 "Noto Sans KR",sans-serif;transition:background .25s}
    .lr-memo .r b{flex:none;width:58px;font-weight:900}
    .lr-memo .r span{flex:1;word-break:keep-all}
    .lr-memo .r .q{color:#a08a66}
    .lr-memo .r.up{animation:lrMemo 1.2s ease-out}
    .lr-memo .r.cur{background:#ffb45a;color:#2a1606;box-shadow:0 0 0 2px #ff8a3d}
    @keyframes lrMemo{0%{background:#fff3b0}100%{background:transparent}}
    .lr-phone.mini .lr-memo{min-width:196px;padding:6px 8px 7px}
    .lr-phone.mini .lr-memo .r{font-size:11px;padding:3px 4px}
    .lr-phone.mini .lr-memo .r b{width:14px}
    .lr-phone.mini .lr-memo .mt span + span{display:none}
    .lr-phone.side .lr-memo .r{font-size:13px}`;
    document.head.appendChild(st);
    const el = document.createElement('div'); el.className = 'lr-phone';
    if (opts.top) el.style.top = opts.top;
    if (opts.absolute) { el.style.position = 'absolute'; el.style.right = '12px'; }   // 게임 틀(가운데 칸) 안에
    el.innerHTML = `<div class="hd"><span class="av">☕</span><span class="nm">${opts.contact || '그 사람'}</span><span class="sig"><i style="height:4px"></i><i style="height:6px"></i><i style="height:9px"></i><i style="height:12px"></i></span><span class="weak"></span><span class="unr"></span></div><div class="list"></div>`;
    parent.appendChild(el);
    const list = el.querySelector('.list'), bars = [...el.querySelectorAll('.sig i')], weakEl = el.querySelector('.weak');
    let mode = null;
    const SHOWN = { full: opts.show || 3, side: 5, mini: 1 };   // 화면에 남기는 말풍선 수
    let SHOW = SHOWN.full, folded = false;
    const unrEl = el.querySelector('.unr');
    function setMode(m) {
        if (!SHOWN[m] || m === mode) return; mode = m; SHOW = SHOWN[m]; key = '';
        el.classList.toggle('mini', m === 'mini'); el.classList.toggle('side', m === 'side');
        if (m !== 'mini') { el.classList.remove('fold'); folded = false; unrEl.style.display = 'none'; }
    }
    let key = '', shownTs = [], route = null, script = scriptFor(null), lastNew = -1, onNew = opts.onNew || null, sigShown = -1;

    function render(t) {
        const past = script.filter(m => m.at <= t && !m.typing);
        const shown = past.slice(-SHOW);
        const typing = script.find(m => m.who === 'him' && (m.typing ? t >= m.at && t < m.at + m.typing : t >= m.at - 1.3 && t < m.at));
        // 그녀 문자 상태: 기본 = 그의 다음 문자가 올 때까지 '1'
        const k = shown.map(m => m.t).join(',') + '|' + (typing ? typing.t : '');
        if (k === key) return; key = k;
        const prevTs = shownTs; shownTs = shown.map(m => m.t);
        list.innerHTML = '';
        shown.forEach((m, i) => {
            const weak = !!m.cut;   // 끊긴 글은 대본에서 직접 정함(신호가 약한 때에만 붙여 둠)
            const txt = weak ? m.cut : m.text;
            const b = document.createElement('div'); b.className = 'm ' + m.who + (weak ? ' cut' : '') + (i < shown.length - 2 ? ' old' : '') + (prevTs.includes(m.t) ? '' : ' new');
            b.textContent = txt;
            if (weak) { const tg = document.createElement('span'); tg.className = 'tag'; tg.textContent = '📶 신호 약함'; b.appendChild(tg); }
            if (m.who === 'me') {
                const row = document.createElement('div'); row.className = 'row-me';
                const read = script.some(n => n.who === 'him' && !n.typing && n.at > m.at && n.at <= t);
                const s = document.createElement('span'); s.className = 'st';
                if (m.st === 'fail') { s.className += ' fail'; s.textContent = '⚠ 전송 실패'; }
                else if (m.st === 'sending') { s.className += ' sending'; s.innerHTML = '<span class="spin">◌</span> 전송 중'; }
                else if (!read) s.textContent = '1';
                row.appendChild(s); row.appendChild(b); list.appendChild(row);
            } else list.appendChild(b);
        });
        if (typing) { const d = document.createElement('div'); d.className = 'typ'; d.innerHTML = '<i></i><i></i><i></i>'; list.appendChild(d); }
    }
    function setSignal(s) {
        const n = s <= 0.02 ? 0 : Math.min(4, Math.ceil(s * 4 - 1e-6));
        if (n === sigShown * 4) return;
        bars.forEach((b, i) => b.classList.toggle('off', i >= n));
        weakEl.textContent = n === 0 ? '신호 없음' : n === 1 ? '신호 약함' : '';
        weakEl.classList.toggle('none', n === 0);
        sigShown = n / 4;
    }
    setMode(opts.mode || 'full');
    // mini: 새 문자(또는 '…' 쓰는 중)가 오면 펼쳐서 5초 → 접힘. 접혀 있을 땐 그의 마지막 문자 뒤로 몇 개 왔는지 대신 '💬'
    function fold(t) {
        if (mode !== 'mini') return;
        const last = script.filter(m => m.at <= t && !m.typing).pop();
        const typing = script.some(m => m.who === 'him' && (m.typing ? t >= m.at && t < m.at + m.typing : t >= m.at - 1.3 && t < m.at));
        const f = !typing && (!last || t - last.at > (last.who === 'me' ? 3 : 5.5));
        if (f !== folded) { folded = f; el.classList.toggle('fold', f); }
        unrEl.style.display = f && last && last.who === 'him' && t - last.at < 12 ? 'inline-block' : 'none';
        if (f) unrEl.textContent = '💬';
    }
    // 📝 메모: setMemo(줄 3개 [{k:'back'|'main'|'lake', lane:'← 왼쪽', name, info}], 켬?, 지금 차선 줄 k)
    const memo = document.createElement('div'); memo.className = 'lr-memo off'; el.appendChild(memo);
    let memoKey = '', memoInfo = {};
    function setMemo(rows, on, cur) {
        memo.classList.toggle('off', !on);
        if (!on) return;
        const k = rows.map(r => r.info).join('|') + '#' + (cur || '');
        if (k === memoKey) return; memoKey = k;
        memo.innerHTML = '<div class="mt"><span>📝 갈림길 메모</span><span>차선 = 길</span></div>' + rows.map(r =>
            `<div class="r${cur === r.k ? ' cur' : ''}${memoInfo[r.k] !== undefined && memoInfo[r.k] !== r.info ? ' up' : ''}" data-k="${r.k}"><b>${r.lane}</b><span>${r.name}${r.info ? ' · ' + r.info : ' <i class="q">· ?</i>'}</span></div>`).join('');
        rows.forEach(r => { memoInfo[r.k] = r.info; });
    }
    return {
        el,
        setMemo,
        setTalk(n) { lastrideTalk(n); script = scriptFor(route); key = ''; lastNew = -1; },
        resetMemo() { memoInfo = {}; memoKey = ''; memo.classList.add('off'); },
        setMode,
        get mode() { return mode; },
        setRoute(r) { if (r === route) return; route = r; script = scriptFor(r); key = ''; },
        get route() { return route; },
        // t = 곡 위치(초). 돌려주는 signal 로 📻 지지직을 맞춤
        update(t, o = {}) {
            if (o.route !== undefined) this.setRoute(o.route);
            const s = signalAt(t, route, o.blizzard || 0);
            setSignal(s);
            render(t);
            fold(t);
            // 새 문자 소리(그의 문자만) — 뒤로 감기·처음으로 돌아가면 다시 셈
            const newest = script.filter(m => m.at <= t && m.who === 'him' && !m.typing).pop();
            const idx = newest ? script.indexOf(newest) : -1;
            if (idx > lastNew && onNew && newest && t - newest.at < 0.5) onNew(newest);
            lastNew = idx;
            return { signal: s };
        },
        show(on) { el.classList.toggle('hide', !on); },
    };
}

// 띵 — 문자 알림(아주 작게, 라디오 소리를 덮지 않게)
function lastrideChime(ac, weak) {
    if (!ac) return;
    const t = ac.currentTime, out = ac.createGain(); out.gain.value = weak ? 0.035 : 0.06; out.connect(ac.destination);
    [[1318.5, 0], [1760, 0.11]].forEach(([f, d]) => {
        const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(1, t + d + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.5);
        o.connect(g); g.connect(out); o.start(t + d); o.stop(t + d + 0.55);
    });
}

window.makePhone = makePhone;
window.lastrideSignal = signalAt;
window.lastridePhoneBeat = lastridePhoneBeat;
window.lastrideTalk = lastrideTalk;
window.lastrideChime = lastrideChime;
window.LASTRIDE_FORK = FORK;
window.LASTRIDE_TEXTS = { COMMON, ROUTES, COMMON_SETS, ROUTE_SETS };
})();
