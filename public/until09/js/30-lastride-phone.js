/* 30-lastride-phone.js — '마지막 퇴근길' v2 차량 블루투스 통화 UI + 전체 대본 (2단계, 12/17)
   · 1막 (0~48초): 📞 엄마 — 폭설·결빙으로 못 가는 미안함, 끝까지 자식 걱정, 정전·촛불·춤 복선
   · 2막 (51~95초): 📞 그 사람 — 다정하지만 속으론 두려움, 갈림길 힌트 3개, "사실 나 조금 무서워"
   · 3막 (96~145초): 갈림길 차선별 분기 대사
       - main (↑ 정면 도심)     → 엔딩 ① 마지막 춤
       - back (← 눈 덮인 우회로) → 엔딩 ② 엇갈린 마중
       - lake (→ 얼음 강변 지름길) → 엔딩 ③ 마지막 거짓말
   · UI: 운전 시야와 정면 운석을 가리지 않는 '우측 상단 차량 블루투스 카드 + 하단 영화 자막 바'
   · 📶 신호 세기(0~1)를 반환해 28-lastride-radio.js 지지직(setStatic)과 자동 연동.
   docs/dev/commute/lastride.md 3장 · 6장 2단계 */
(function () {
const FORK = 96;
let BPM = 89.1, BEAT0 = 0.43;
const snap = t => { const b = 60 / BPM; return BEAT0 + Math.round((t - BEAT0) / b) * b; };

// who: 'mom' 엄마 · 'him' 그 사람 · 'me' 나 · 'sys' 통화 상태 전환
// dur: 자막 표시 시간(초) · cut: 신호 약할 때 깨져 들리는 대사
const COMMON = [
    // --- 1막: 엄마와의 통화 (0~48초) ---
    { t: 2,  dur: 4.8, call: 'mom', who: 'mom', text: '여보세요? 딸, 지금 퇴근했어? 뉴스 보고 놀라서 전화했어.' },
    { t: 7.5,dur: 5.5, call: 'mom', who: 'me',  text: '응 엄마, 방금 회사 나왔어. 폭설에 길 다 막혀서… 내려가질 못하네. 미안해.' },
    { t: 13.8,dur: 5.4,call: 'mom', who: 'mom', text: '무슨 소리야, 우리 걱정은 하나도 하지 마. 아빠랑 거실 난로 앞에 딱 붙어 있어.' },
    { t: 19.8,dur: 5.2,call: 'mom', who: 'mom', text: '손 시려울 텐데 장갑은 꼈니? 길 많이 미끄러울 거야, 천천히 가.' },
    { t: 25.8,dur: 4.5,call: 'mom', who: 'me',  text: '…엄마, 아빠는 괜찮아? 무섭지 않아?' },
    { t: 31, dur: 5.5, call: 'mom', who: 'mom', text: '아빠는 괜히 씩씩한 척하네. 우리 딸, 혼자 있지 말고 얼른 그 사람한테 가.' },
    { t: 37, dur: 5.6, call: 'mom', who: 'mom', text: '너 어릴 때 폭설 와서 정전된 날, 무섭다고 촛불 켜고 거실에서 막 춤췄잖아.' },
    { t: 43, dur: 5.0, call: 'mom', who: 'mom', text: '오늘도 그러고 있어. 둘이 꼭 손잡고. 엄마 아빠 걱정 말고… 사랑해, 우리 딸.' },
    { t: 48.5,dur: 2.0,call: 'none',who: 'sys', text: '통화가 종료되었습니다 — 엄마' },

    // --- 2막: 그 사람과의 통화 (51~95초) ---
    { t: 51, dur: 5.4, call: 'him', who: 'him', text: '여보세요? 방금 회사 나왔어? 히터 최대로 틀어, 밖이 꽁꽁 얼었더라.' },
    { t: 57, dur: 4.4, call: 'him', who: 'me',  text: '응, 가는 중이야. 엄마랑 통화하고 왔어.' },
    { t: 62, dur: 5.4, call: 'him', who: 'him', text: '어머님 괜찮으시대? …다행이다. 난 집에 난로 피워 놨어, 따뜻한 차도 끓여 놨고.' },
    { t: 68, dur: 5.0, call: 'him', who: 'him', text: '네가 좋아하는 노래 라디오에서 나오더라. 도착하면 같이 듣자.' },
    { t: 73.5,dur: 3.4,call: 'him', who: 'me',  text: '앞에 갈림길이 세 개래. 어디로 갈까?' },
    { t: 77.2,dur: 4.6,call: 'him', who: 'him', text: '정면 도심이 제일 빨라. 눈보라랑 차들만 잘 버티면 제시간에 올 수 있어.' },
    { t: 82.2,dur: 5.2,call: 'him', who: 'him', text: '왼쪽 우회로는 안전한데 너무 멀어. 강변 지름길은 얼음 갈라졌대, 절대 가지 마.' },
    { t: 87.8,dur: 3.2,call: 'him', who: 'him', text: '…창밖으로 보니까, 내리는 눈이 다 빨갛게 보여.', cut: '…창밖으로 보니까, 내리는 눈이 … 빨갛게 보여.' },
    { t: 91.2,dur: 3.0,call: 'him', who: 'him', text: '…사실 나 조금 무서워. 혼자 있기 싫어.', cut: '…사실 나 조금 무서워. 혼자 있기 …' },
    { t: 94.3,dur: 3.0,call: 'him', who: 'me',  text: '괜찮아, 나 금방 갈게. 문 열어 두고 있어.' },
];

const ROUTES = {
    main: [ // ↑ 정면 도심 → 엔딩 ① 마지막 춤
        { t: 99,  dur: 5.2, call: 'him', who: 'him', text: '정면 도심이구나. 무리하지 말고, 앞차 불빛만 보고 와.' },
        { t: 106, dur: 4.6, call: 'him', who: 'me',  text: '눈이랑 불티가 같이 내려. 그래도 길은 보여.' },
        { t: 113, dur: 5.4, call: 'him', who: 'him', text: '조금만 더 버텨. 현관 불 켜 두고 문 앞에서 기다릴게.', cut: '조금만 더 버텨. 현관 불 켜 … 문 앞에서 기다릴게.' },
        { t: 122, dur: 5.6, call: 'him', who: 'him', text: '하늘이 엄청 밝아졌다… 우리 그래도, 울지 말고 웃으면서 만나자.', cut: '하늘이 엄청 밝아졌… 우리 그래도, 웃으면서 만나자.' },
        { t: 130, dur: 4.8, call: 'him', who: 'me',  text: '응. 금방 가. 도착하면 라디오 크게 틀자.' },
        { t: 137, dur: 5.0, call: 'him', who: 'him', text: '보인다… 네 차 헤드라이트!', cut: '보인다… 네 차 헤드…!' },
    ],
    back: [ // ← 눈 덮인 우회로 → 엔딩 ② 엇갈린 마중
        { t: 99,  dur: 5.2, call: 'him', who: 'him', text: '우회로로 돌았구나… 잘했어. 다치는 것보다 나아.' },
        { t: 107, dur: 5.0, call: 'him', who: 'me',  text: '눈이 너무 쌓여서 속도가 안 나… 아직 한참 남았어. 미안해.' },
        { t: 114, dur: 5.2, call: 'him', who: 'him', text: '미안할 거 없어. 천천히 와. 난 괜찮으니까…', cut: '미안할 거 없어. 천천히 와. 난 괜찮…' },
        { t: 123, dur: 5.6, call: 'him', who: 'him', text: '여보세요? …들려? 네 위치가 안 움직이는데… 사고 난 거 아니지?', cut: '여보세요? …들려? … 위치가 안 움직이… 사고 난 거 아니…' },
        { t: 131, dur: 4.8, call: 'him', who: 'him', text: '안 되겠다, 내가 그쪽으로 마중 나갈게…', cut: '안 되겠다, 내가 …쪽으로 마중 나…' },
        { t: 137, dur: 2.2, call: 'lost',who: 'sys', text: '신호 없음 — 통화가 끊어졌습니다' },
        { t: 139.5,dur: 4.5,call: 'lost',who: 'me',  text: '여보세요? 가지 마, 거기 있어…!' },
    ],
    lake: [ // → 통제된 얼음 강변 지름길 → 엔딩 ③ 마지막 거짓말
        { t: 99,  dur: 4.8, call: 'him', who: 'him', text: '잠깐, 거기 강변 지름길 아니야? 거기 통제됐대!', cut: '잠깐, 거기 강변 지름길 … 거기 통제됐…!' },
        { t: 105, dur: 4.6, call: 'him', who: 'me',  text: '여기가 제일 빨라. 강 건너편에 네 집 불빛 보여.' },
        { t: 111, dur: 5.0, call: 'him', who: 'him', text: '안 돼, 돌아가! 방금 충격파로 얼음이 갈라졌대…!', cut: '안 돼, 돌아…! 방금 충격파로 얼음…!' },
        { t: 119, dur: 4.8, call: 'him', who: 'me',  text: '…괜찮아. 나 거의 다 왔어.' },
        { t: 126, dur: 5.8, call: 'him', who: 'me',  text: '문 앞에 다 왔으니까… 춥지 않게 들어가 있어. 무서워하지 마.' },
        { t: 134, dur: 4.2, call: 'him', who: 'him', text: '응… 다행이다. 지금 문 열어 둘게…', cut: '응… 다행이… 지금 문 열…' },
        { t: 139, dur: 3.5, call: 'lost',who: 'sys', text: '신호 없음 — 통화가 끊어졌습니다' },
    ],
    endless: [],
};

// 재도전 시 미세 대사 변주(핵심 복선·감정선은 그대로 유지)
const alt = (base, texts) => base.map((m, i) => {
    const x = texts[i];
    if (x == null) return m;
    const [text, cut] = Array.isArray(x) ? x : [x, null];
    return Object.assign({}, m, { text }, m.cut ? { cut: cut || text } : {});
});
const COMMON_SETS = [
    COMMON,
    alt(COMMON, [
        '여보세요? 딸, 이제 퇴근했니? 하늘 보고 놀라서 전화했어.',
        '응 엄마, 방금 나왔어. 폭설 때문에 기차도 고속도로도 다 끊겼대… 미안해.',
        '미안하긴 뭐가 미안해. 아빠랑 난로 앞에서 따뜻한 차 마시고 있어, 걱정 마.',
        '겉옷 단단히 여미고 운전해. 길이 빙판이라니까 절대 서두르지 말고.',
        null, null, null, null, null,
        '여보세요? 방금 회사 나왔지? 히터 세게 틀고 와, 밖이 너무 춥다.',
        '응, 지금 가고 있어. 방금 엄마랑 통화 끝냈어.',
        '어머님 괜찮으시구나… 다행이다. 난로에 불 지펴 놨어, 머그컵도 두 개 꺼내 놓고.',
        '라디오 틀었어? 네가 좋아하던 노래 나오더라. 와서 같이 듣자.',
        null, null, null, null, null, null,
    ]),
];
const ROUTE_SETS = { main: [ROUTES.main], back: [ROUTES.back], lake: [ROUTES.lake], endless: [ROUTES.endless] };

let talkIdx = 0;
function lastrideTalk(n) { talkIdx = n | 0; }
function lastridePhoneBeat(bpm, beat0) { BPM = bpm; BEAT0 = beat0; }

// 📶 신호 세기 (0 ~ 1): 시간이 갈수록 약해지고, 우회로·강변 지름길에서 급감
function signalAt(t, route, blizzard = 0) {
    let s = 1;
    if (t > 50) s -= Math.min(0.28, (t - 50) / 170);
    if (t >= FORK) {
        const dt = t - FORK;
        if (route === 'main') s -= Math.min(0.45, dt / 95);
        else if (route === 'back') s -= Math.min(0.95, dt / 43);
        else if (route === 'lake') s -= Math.min(1.0, dt / 38);
        else s -= Math.min(0.9, dt / 60);
    }
    if (blizzard > 0) s -= blizzard * 0.28;
    return Math.max(0, Math.min(1, s));
}

function makePhone(parent, opts = {}) {
    const onNew = opts.onNew || null;
    const st = document.createElement('style');
    st.textContent = `
    .lr-bt-wrap{position:fixed;inset:0;pointer-events:none;z-index:4;font-family:"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif}
    .lr-bt-wrap.hide{display:none}

    /* 우측 상단 차량 블루투스 통화 카드 */
    .lr-bt-card{position:fixed;right:16px;top:92px;width:236px;padding:10px 13px;border-radius:14px;
      background:rgba(10,15,28,0.82);backdrop-filter:blur(8px);border:1px solid rgba(190,220,255,0.2);
      box-shadow:0 6px 20px rgba(0,0,0,0.45);color:#eef5ff;transition:opacity .35s,transform .35s,border-color .35s}
    body.ui-lite .lr-bt-card{backdrop-filter:none;background:rgba(10,15,28,0.95)}
    .lr-bt-card.off{opacity:0;transform:translateY(-6px)}
    .lr-bt-card.mom{border-color:rgba(255,204,128,0.45)}
    .lr-bt-card.him{border-color:rgba(130,200,255,0.45)}
    .lr-bt-card.lost{border-color:rgba(255,90,74,0.55)}

    .lr-bt-top{display:flex;align-items:center;justify-content:space-between;font-size:10px;letter-spacing:.06em;color:rgba(200,220,245,0.68);margin-bottom:5px}
    .lr-bt-sig{display:flex;align-items:flex-end;gap:2px;height:10px}
    .lr-bt-sig i{display:block;width:3px;border-radius:1px;background:rgba(255,255,255,0.2)}
    .lr-bt-sig i.on{background:#8ad8ff}
    .lr-bt-sig.weak i.on{background:#ffb05a}
    .lr-bt-sig.none i{background:rgba(255,80,70,0.3)}

    .lr-bt-main{display:flex;align-items:center;justify-content:space-between;gap:8px}
    .lr-bt-who{display:flex;align-items:center;gap:8px}
    .lr-bt-av{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:15px;background:rgba(255,255,255,0.1)}
    .lr-bt-card.mom .lr-bt-av{background:rgba(255,190,100,0.22)}
    .lr-bt-card.him .lr-bt-av{background:rgba(110,185,255,0.22)}
    .lr-bt-card.lost .lr-bt-av{background:rgba(255,80,70,0.25)}
    .lr-bt-name{font-weight:800;font-size:15px;line-height:1.15;color:#fff}
    .lr-bt-sub{font-size:11px;color:rgba(210,226,248,0.72);font-family:"Consolas","Menlo",monospace}
    .lr-bt-card.lost .lr-bt-sub{color:#ff8478}

    /* 음성 파형 4칸 */
    .lr-bt-wave{display:flex;align-items:center;gap:2.5px;height:18px}
    .lr-bt-wave span{width:2.5px;height:4px;border-radius:2px;background:rgba(200,225,255,0.35);transition:height .15s}
    .lr-bt-wave.talk span{background:#8ad8ff;animation:lrWave .65s infinite ease-in-out alternate}
    .lr-bt-card.mom .lr-bt-wave.talk span{background:#ffc46b}
    .lr-bt-wave.talk span:nth-child(2){animation-delay:.14s}
    .lr-bt-wave.talk span:nth-child(3){animation-delay:.28s}
    .lr-bt-wave.talk span:nth-child(4){animation-delay:.08s}
    @keyframes lrWave{from{height:4px}to{height:16px}}

    /* 영화 스타일 자막 바 (실제 게임에선 하단 34px · 시안 페이지에선 --lr-sub-bottom 으로 도크 위에 자동 배치) */
    .lr-sub-box{position:fixed;left:50%;bottom:var(--lr-sub-bottom, 34px);transform:translateX(-50%);max-width:min(680px,90vw);
      padding:10px 18px;border-radius:14px;background:rgba(6,10,20,0.78);backdrop-filter:blur(6px);
      border:1px solid rgba(210,230,255,0.16);box-shadow:0 8px 24px rgba(0,0,0,0.5);
      text-align:center;opacity:0;transform:translate(-50%, 6px);transition:opacity .26s,transform .26s}
    body.ui-lite .lr-sub-box{backdrop-filter:none;background:rgba(6,10,20,0.92)}
    .lr-sub-box.show{opacity:1;transform:translate(-50%, 0)}
    .lr-sub-tag{display:inline-block;font-size:11px;font-weight:800;letter-spacing:.04em;padding:2px 8px;border-radius:999px;margin-bottom:5px}
    .lr-sub-tag.mom{background:rgba(255,196,107,0.22);color:#ffd285}
    .lr-sub-tag.him{background:rgba(120,196,255,0.22);color:#9fd8ff}
    .lr-sub-tag.me{background:rgba(255,255,255,0.16);color:#f2f6ff}
    .lr-sub-tag.sys{background:rgba(255,95,80,0.2);color:#ff9488}
    .lr-sub-txt{font-size:16px;font-weight:700;line-height:1.45;color:#f5f9ff;text-shadow:0 1px 4px rgba(0,0,0,0.8);word-break:keep-all}
    .lr-sub-box.weak .lr-sub-txt{color:rgba(225,235,250,0.82);letter-spacing:.01em}
    .lr-sub-box.sys .lr-sub-txt{font-size:13px;color:rgba(255,180,170,0.92)}
    @media (max-width:720px){
      .lr-bt-card{width:186px;top:64px;right:10px;padding:8px 10px}
      .lr-sub-box{bottom:var(--lr-sub-bottom, 22px);padding:8px 13px}
      .lr-sub-txt{font-size:14px}
    }`;
    document.head.appendChild(st);

    const wrap = document.createElement('div');
    wrap.className = 'lr-bt-wrap';
    wrap.innerHTML = `
      <div class="lr-bt-card off">
        <div class="lr-bt-top">
          <span class="lr-bt-label">BLUETOOTH · 통화 중</span>
          <span class="lr-bt-sig"><i style="height:3px"></i><i style="height:5px"></i><i style="height:8px"></i><i style="height:10px"></i></span>
        </div>
        <div class="lr-bt-main">
          <div class="lr-bt-who">
            <div class="lr-bt-av">📞</div>
            <div><div class="lr-bt-name">엄마</div><div class="lr-bt-sub">00:00</div></div>
          </div>
          <div class="lr-bt-wave"><span></span><span></span><span></span><span></span></div>
        </div>
      </div>
      <div class="lr-sub-box">
        <div class="lr-sub-tag"></div>
        <div class="lr-sub-txt"></div>
      </div>`;
    parent.appendChild(wrap);

    const card = wrap.querySelector('.lr-bt-card');
    const lbl = wrap.querySelector('.lr-bt-label');
    const sigEl = wrap.querySelector('.lr-bt-sig');
    const sigBars = [...sigEl.querySelectorAll('i')];
    const av = wrap.querySelector('.lr-bt-av');
    const nameEl = wrap.querySelector('.lr-bt-name');
    const subEl = wrap.querySelector('.lr-bt-sub');
    const wave = wrap.querySelector('.lr-bt-wave');
    const subBox = wrap.querySelector('.lr-sub-box');
    const subTag = wrap.querySelector('.lr-sub-tag');
    const subTxt = wrap.querySelector('.lr-sub-txt');

    let route = null, script = [], lastIdx = -1, lastKey = '', lastBars = -1, lastCall = '';

    function buildScript(r) {
        const cSet = COMMON_SETS[talkIdx % COMMON_SETS.length];
        const rArr = (r && ROUTE_SETS[r]) ? ROUTE_SETS[r][0] : [];
        return cSet.concat(rArr).map(m => Object.assign({}, m, { at: m.t }));
    }
    script = buildScript(null);

    function fmtTimer(sec) {
        const s = Math.max(0, Math.floor(sec));
        return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    }

    function setSignal(s) {
        const bars = s <= 0.08 ? 0 : s < 0.35 ? 1 : s < 0.62 ? 2 : s < 0.85 ? 3 : 4;
        if (bars === lastBars) return;
        lastBars = bars;
        sigBars.forEach((b, i) => b.classList.toggle('on', i < bars));
        sigEl.classList.toggle('weak', bars === 1 || bars === 2);
        sigEl.classList.toggle('none', bars === 0);
    }

    function updateCard(t, activeMsg, s) {
        let state = 'none';
        if (t >= 1.5 && t < 48.5) state = 'mom';
        else if (t >= 50.5) state = (s <= 0.08 || (activeMsg && activeMsg.call === 'lost')) ? 'lost' : 'him';

        if (state !== lastCall) {
            card.classList.remove('off', 'mom', 'him', 'lost');
            if (state === 'none') card.classList.add('off');
            else card.classList.add(state);
            if (state === 'mom') { av.textContent = '☎️'; nameEl.textContent = '엄마'; lbl.textContent = 'BLUETOOTH · 통화 중'; }
            else if (state === 'him') { av.textContent = '📞'; nameEl.textContent = '그 사람'; lbl.textContent = 'BLUETOOTH · 통화 중'; }
            else if (state === 'lost') { av.textContent = '📵'; nameEl.textContent = '그 사람'; lbl.textContent = 'BLUETOOTH · 신호 없음'; }
            lastCall = state;
        }
        if (state === 'mom') subEl.textContent = fmtTimer(t - 1.5);
        else if (state === 'him') subEl.textContent = s < 0.38 ? `${fmtTimer(t - 50.5)} · 신호 약함` : fmtTimer(t - 50.5);
        else if (state === 'lost') subEl.textContent = '연결 끊김';

        const talking = !!(activeMsg && (activeMsg.who === 'mom' || activeMsg.who === 'him'));
        wave.classList.toggle('talk', talking && state !== 'lost');
    }

    const WHO_LABEL = { mom: '엄마', him: '그 사람', me: '나', sys: '통화 안내' };

    return {
        el: wrap,
        setTalk(n) { lastrideTalk(n); script = buildScript(route); lastIdx = -1; lastKey = ''; },
        setRoute(r) { if (r === route) return; route = r; script = buildScript(r); lastKey = ''; },
        get route() { return route; },
        setMode() {},
        get mode() { return 'bt'; },
        setMemo() {},
        resetMemo() {},
        update(t, o = {}) {
            if (o.route !== undefined) this.setRoute(o.route);
            const s = signalAt(t, route, o.blizzard || 0);
            setSignal(s);

            // 현재 표시할 대사 찾기
            let cur = null, idx = -1;
            for (let i = script.length - 1; i >= 0; i--) {
                const m = script[i];
                if (t >= m.at && t <= m.at + (m.dur || 4.8)) { cur = m; idx = i; break; }
            }
            updateCard(t, cur, s);

            const weak = s < 0.45 && cur && cur.cut;
            const txt = cur ? (weak ? cur.cut : cur.text) : '';
            const key = cur ? `${idx}:${weak ? 1 : 0}` : 'none';
            if (key !== lastKey) {
                lastKey = key;
                if (!cur) {
                    subBox.classList.remove('show');
                } else {
                    subTag.className = 'lr-sub-tag ' + cur.who;
                    subTag.textContent = WHO_LABEL[cur.who] || '';
                    subTxt.textContent = txt;
                    subBox.classList.toggle('weak', !!weak);
                    subBox.classList.toggle('sys', cur.who === 'sys');
                    subBox.classList.add('show');
                }
            }
            if (idx > lastIdx && cur && onNew && t - cur.at < 0.6) {
                onNew(Object.assign({}, cur, { weak: !!weak }));
            }
            if (t < 1.5) lastIdx = -1;
            else if (idx > lastIdx) lastIdx = idx;

            return { signal: s, active: cur };
        },
        show(on) { wrap.classList.toggle('hide', !on); },
    };
}

// 통화 연결/종료/약신호 아주 작은 효과음 (라디오 음악을 방해하지 않는 크기)
function lastrideChime(ac, weak, isSys) {
    if (!ac) return;
    const t = ac.currentTime, out = ac.createGain();
    out.gain.value = isSys ? 0.045 : (weak ? 0.025 : 0.038);
    out.connect(ac.destination);
    const notes = isSys ? [[520, 0], [390, 0.14]] : [[880, 0]];
    notes.forEach(([f, d]) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, t + d);
        g.gain.linearRampToValueAtTime(1, t + d + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.24);
        o.connect(g); g.connect(out);
        o.start(t + d); o.stop(t + d + 0.28);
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
