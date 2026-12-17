/* 30-lastride-phone.js — '마지막 퇴근길' v2 화면 한쪽 휴대폰 카톡(문자) UI + 다중 대본 세트 (2단계 리뉴얼, 12/17)
   · 1막 (0~49초): 🏠 엄마 채팅방 — 폭설·결빙으로 못 가는 미안함, 끝까지 자식 걱정, 정전·춤 복선
   · 2막 (51~95초): 💬 그 사람 채팅방 — 다정하지만 속으론 두려움, 갈림길 힌트 3개, "사실 나 조금 무서워"
   · 3막 (96~145초): 갈림길 차선별 분기 문자
       - main (↑ 정면 도심)     → 엔딩 ① 마지막 춤
       - back (← 눈 덮인 우회로) → 엔딩 ② 엇갈린 마중 (마지막 '1' 안 사라짐)
       - lake (→ 얼음 강변 지름길) → 엔딩 ③ 마지막 거짓말 (끊기는 신호·전송 실패)
   · 다중 대본: 공통 3세트(엄마+그 사람) × 길별 2세트 = 판마다 맥락은 같고 상세 내용이 다르게!
   · 📶 신호 세기(0~1) 반환 → 28-lastride-radio.js 지지직(setStatic) 자동 연동.
   docs/dev/commute/lastride.md 3장 · 6장 2단계 */
(function () {
const FORK = 96;
let BPM = 89.1, BEAT0 = 0.43;

// room: 'mom' | 'him' / who: 'mom' | 'him' | 'me' / cut: 약신호 깨짐 / st: 'unread' | 'fail' | 'sending'
const COMMON_0 = [
    // --- 1막: 엄마 채팅방 (0~49초) ---
    { t: 2,   room: 'mom', who: 'mom', text: '딸, 퇴근했어? 뉴스 보고 놀라서 톡 남겨.' },
    { t: 8,   room: 'mom', who: 'me',  text: '응 엄마 방금 나왔어. 폭설에 길 다 막혀서… 내려가질 못하네. 미안해' },
    { t: 14,  room: 'mom', who: 'mom', text: '무슨 소리야, 우리 걱정은 절대 하지 마. 아빠랑 난로 앞에 딱 붙어 있어.' },
    { t: 20,  room: 'mom', who: 'mom', text: '손 시려울 텐데 장갑 꼈니? 빙판이라니까 천천히 운전해.' },
    { t: 26,  room: 'mom', who: 'me',  text: '엄마 아빠는 괜찮아? 무섭지 않아?' },
    { t: 31,  room: 'mom', who: 'mom', text: '아빠는 괜히 씩씩한 척하네 ㅎㅎ 너 혼자 있지 말고 얼른 그 사람한테 가.' },
    { t: 37,  room: 'mom', who: 'mom', text: '어릴 때 폭설 와서 정전된 날, 무섭다고 촛불 켜고 거실에서 막 춤췄잖아.' },
    { t: 43,  room: 'mom', who: 'mom', text: '오늘도 그러고 있어. 둘이 꼭 손잡고. 엄마 아빠 걱정 말고 사랑해 우리 딸.' },
    // --- 2막: 그 사람 채팅방 (51~95초) ---
    { t: 51,  room: 'him', who: 'him', text: '방금 회사 나왔어? 히터 최대로 틀어, 밖이 꽁꽁 얼었더라.' },
    { t: 57,  room: 'him', who: 'me',  text: '응 가는 중이야. 방금 엄마랑 연락하고 왔어' },
    { t: 62,  room: 'him', who: 'him', text: '어머님 괜찮으시대? 다행이다. 난로 피워 놨어, 따뜻한 차도 끓여 놨고.' },
    { t: 68,  room: 'him', who: 'him', text: '라디오에서 네가 좋아하는 노래 나오더라. 도착하면 같이 듣자.' },
    { t: 73,  room: 'him', who: 'me',  text: '앞에 갈림길이 세 개래. 어디로 갈까?' },
    { t: 77,  room: 'him', who: 'him', text: '정면 도심이 제일 빨라. 눈보라랑 차들만 버티면 제시간에 올 수 있어.' },
    { t: 82,  room: 'him', who: 'him', text: '왼쪽 우회로는 안전한데 너무 멀어. 강변 지름길은 얼음 갈라졌대, 절대 가지 마.' },
    { t: 88,  room: 'him', who: 'him', text: '…창밖이 이상할 만큼 조용하다. 눈만 계속 와.', cut: '…창밖이 이상할 만큼 조용하… 눈만 계속 와.' },
    { t: 91,  room: 'him', who: 'him', text: '사실 나 조금 무서워. 혼자 있기 싫어.', cut: '사실 나 조금 무서워. 혼자 있기 …' },
    { t: 94,  room: 'him', who: 'me',  text: '괜찮아, 나 금방 갈게. 문 열어 두고 있어' },
];

const COMMON_1 = [
    // --- 1막: 엄마 (버전 2 — 반찬/보일러/아빠 디테일) ---
    { t: 2,   room: 'mom', who: 'mom', text: '우리 딸 이제 나왔니? 밖이 너무 추워서 걱정돼서.' },
    { t: 8,   room: 'mom', who: 'me',  text: '응 엄마. 기차도 고속도로도 다 끊겨서 못 가… 정말 미안해' },
    { t: 14,  room: 'mom', who: 'mom', text: '미안하긴 뭐가 미안해. 아빠가 마당 눈 치우다 들어와서 차 끓여 줬어, 우린 괜찮아.' },
    { t: 20,  room: 'mom', who: 'mom', text: '목도리 단단히 메고, 길 미끄러우니까 절대 서두르지 말고 가.' },
    { t: 26,  room: 'mom', who: 'me',  text: '엄마 목소리 듣고 싶다. 거긴 많이 추워?' },
    { t: 31,  room: 'mom', who: 'mom', text: '안 추워, 보일러 빵빵하게 틀었어. 너도 그 사람 잘 챙겨 줘. 걔도 많이 놀랐을 거야.' },
    { t: 37,  room: 'mom', who: 'mom', text: '기억나니? 옛날에 눈 엄청 와서 불 꺼졌을 때, 네가 노래 틀어놓고 춤추자고 했잖아.' },
    { t: 43,  room: 'mom', who: 'mom', text: '오늘도 무서워하지 말고 둘이 꼭 붙어 있어. 우리 딸 언제나 사랑해.' },
    // --- 2막: 그 사람 (버전 2 — 코코아/담요 디테일) ---
    { t: 51,  room: 'him', who: 'him', text: '퇴근했지? 오늘따라 바람이 너무 차다. 차 안 따뜻하게 해.' },
    { t: 57,  room: 'him', who: 'me',  text: '응 출발했어. 엄마가 너 잘 챙겨 주래' },
    { t: 62,  room: 'him', who: 'him', text: '어머님 진짜 따뜻하시다… 나도 코코아 타 놓고 두꺼운 담요 꺼내 놨어.' },
    { t: 68,  room: 'him', who: 'him', text: '내일 뭐 먹을지 생각하려 했는데… 일단 오늘 밤부터 같이 보내자.' },
    { t: 73,  room: 'him', who: 'me',  text: '곧 갈림길 나와. 세 갈래네' },
    { t: 77,  room: 'him', who: 'him', text: '가운데 도심 길이 제일 빠르대. 험해도 그쪽으로 오면 늦지 않아.' },
    { t: 82,  room: 'him', who: 'him', text: '왼쪽은 안전한데 너무 돌아가. 오른쪽 강변은 통제됐대, 얼음 깨질 수도 있어.' },
    { t: 88,  room: 'him', who: 'him', text: '저 멀리 하늘 끝이… 새벽처럼 하얗게 밝아지고 있어.', cut: '저 멀리 하늘 끝이… 새벽처럼 …' },
    { t: 91,  room: 'him', who: 'him', text: '괜찮은 척하려 했는데, 사실 좀 무섭다. 빨리 보고 싶어.', cut: '괜찮은 척하려 했는데, 사실 좀 무섭…' },
    { t: 94,  room: 'him', who: 'me',  text: '조금만 기다려. 내가 금방 갈게' },
];

const COMMON_2 = [
    // --- 1막: 엄마 (버전 3 — 베란다/밥/담담한 위로) ---
    { t: 2,   room: 'mom', who: 'mom', text: '딸, 아직 회사 아니지? 뉴스 보자마자 심장이 철렁했어.' },
    { t: 8,   room: 'mom', who: 'me',  text: '응 방금 차 탔어. 폭설 때문에 도로가 다 얼어서 집엔 못 갈 것 같아… 미안해 엄마' },
    { t: 14,  room: 'mom', who: 'mom', text: '괜찮아, 엄마 아빠는 베란다에서 눈 오는 거 같이 보고 있어. 우리 걱정 일절 마.' },
    { t: 20,  room: 'mom', who: 'mom', text: '저녁은 먹었니? 춥게 다니지 말고 히터 꼭 틀고 가.' },
    { t: 26,  room: 'mom', who: 'me',  text: '엄마… 그동안 자주 못 내려가서 미안해' },
    { t: 31,  room: 'mom', who: 'mom', text: '바보야 그런 말 마, 네가 열심히 산 거 다 알아. 얼른 그 사람한테 가서 꼭 안아 줘.' },
    { t: 37,  room: 'mom', who: 'mom', text: '네가 어릴 때 정전되면 무섭다고 촛불 앞에서 빙글빙글 춤추던 거 생각난다.' },
    { t: 43,  room: 'mom', who: 'mom', text: '오늘도 그렇게 웃으면서 버텨. 우리 딸, 고마웠고 정말 사랑해.' },
    // --- 2막: 그 사람 (버전 3 — 현관 불/라디오 디테일) ---
    { t: 51,  room: 'him', who: 'him', text: '이제 출발해? 밖이 완전 얼음판이야, 절대 과속하지 마.' },
    { t: 57,  room: 'him', who: 'me',  text: '응 천천히 가고 있어. 방금 엄마한테 톡 왔었어' },
    { t: 62,  room: 'him', who: 'him', text: '다행이다, 어머님 뵙고 싶었는데. 현관 불 환하게 켜 뒀어, 멀리서도 보일 거야.' },
    { t: 68,  room: 'him', who: 'him', text: '우리가 처음 만났던 겨울 생각난다. 그때도 이렇게 눈이 왔는데.' },
    { t: 73,  room: 'him', who: 'me',  text: '앞에 길이 세 개로 갈라져' },
    { t: 77,  room: 'him', who: 'him', text: '정면 도심이 최단 거리야. 버려진 차 많으니까 조심해서 뚫고 와.' },
    { t: 82,  room: 'him', who: 'him', text: '우회로는 안전한데 시간이 너무 걸려. 강변 지름길은 위험하니까 절대 들어가지 마.' },
    { t: 88,  room: 'him', who: 'him', text: '…시계가 벌써 자정 다 돼 가. 거리가 쥐 죽은 듯 조용해.', cut: '…시계가 벌써 자정 다 돼 가. 거리가 …' },
    { t: 91,  room: 'him', who: 'him', text: '미안해, 나 좀 무서워졌어. 네가 옆에 있었으면 좋겠어.', cut: '미안해, 나 좀 무서워졌… 네가 옆에 …' },
    { t: 94,  room: 'him', who: 'me',  text: '무서워하지 마. 나 지금 가고 있어' },
];

const ROUTE_SETS = {
    main: [ // ↑ 정면 도심 → 엔딩 ① 마지막 춤
        [
            { t: 99,  room: 'him', who: 'him', text: '정면 도심이구나. 무리하지 말고 앞차 불빛만 보고 와.' },
            { t: 106, room: 'him', who: 'me',  text: '눈발이 너무 세. 그래도 길은 보여' },
            { t: 113, room: 'him', who: 'him', text: '조금만 더 버텨. 문 앞에서 기다릴게.', cut: '조금만 더 버텨. 문 앞에서 …' },
            { t: 122, room: 'him', who: 'him', text: '멀리 하늘이 밝아지고 있어… 우리 그래도 울지 말고 웃으면서 만나자.', cut: '멀리 하늘이 밝아지고 있… 우리 그래도 웃으면서 만나자.' },
            { t: 130, room: 'him', who: 'me',  text: '응 금방 가. 도착하면 라디오 크게 틀자' },
            { t: 137, room: 'him', who: 'him', text: '보인다… 네 차 헤드라이트!', cut: '보인다… 네 차 헤드…!' },
            { t: 141, room: 'him', who: 'me',  text: '다 왔어', st: 'fail' },
        ],
        [
            { t: 99,  room: 'him', who: 'him', text: '도심 쪽으로 왔네. 빙판에 버려진 차 많을 텐데 조심해.' },
            { t: 106, room: 'him', who: 'me',  text: '괜찮아, 나 운전 잘하잖아. 금방 뚫고 갈게' },
            { t: 113, room: 'him', who: 'him', text: '너답다 ㅎㅎ 현관문 열어 두고 서 있을게.', cut: '너답다 ㅎㅎ 현관문 열어 두고 …' },
            { t: 122, room: 'him', who: 'him', text: '이제 하나도 안 무서워. 네가 오고 있으니까.', cut: '이제 하나도 안 무서… 네가 오고 있으니까.' },
            { t: 130, room: 'him', who: 'me',  text: '도착하면 차 앞 불빛 아래서 잠깐 춤추자' },
            { t: 137, room: 'him', who: 'him', text: '좋아. 골목 끝에 네 차 보인다!', cut: '좋아. 골목 끝에 네 차 …!' },
            { t: 141, room: 'him', who: 'me',  text: '나 왔어', st: 'fail' },
        ],
    ],
    back: [ // ← 눈 덮인 우회로 → 엔딩 ② 엇갈린 마중 ('1'이 끝내 안 사라짐)
        [
            { t: 99,  room: 'him', who: 'him', text: '우회로로 돌았구나… 잘했어. 다치는 것보다 나아.' },
            { t: 107, room: 'him', who: 'me',  text: '눈이 너무 쌓여서 속도가 안 나… 아직 한참 남았어. 미안해' },
            { t: 114, room: 'him', who: 'him', text: '미안할 거 없어. 천천히 와, 난 괜찮아.', cut: '미안할 거 없어. 천천히 와, 난 괜찮…' },
            { t: 123, room: 'him', who: 'him', text: '어? 네 위치가 안 움직이는데… 혹시 사고 난 거 아니지?', cut: '어? 네 위치가 안 움직이… 사고 난 거 아니…' },
            { t: 131, room: 'him', who: 'him', text: '안 되겠다, 내가 우회로 쪽으로 마중 나갈게…', cut: '안 되겠다, 내가 …쪽으로 마중 나…' },
            { t: 139, room: 'him', who: 'me',  text: '가지 마, 거기 있어! 나 거의 다 왔어', st: 'unread' },
        ],
        [
            { t: 99,  room: 'him', who: 'him', text: '안전한 길 골랐네. 그래, 안 다치고 오는 게 제일 중요해.' },
            { t: 107, room: 'him', who: 'me',  text: '제설이 하나도 안 돼 있어… 시간이 너무 부족해' },
            { t: 114, room: 'him', who: 'him', text: '괜찮아, 조급해하지 마. 불 켜고 기다릴게.', cut: '괜찮아, 조급해하지 마. 불 켜고 …' },
            { t: 123, room: 'him', who: 'him', text: '왜 답장이 안 와? 혹시 차 멈춘 거야?', cut: '왜 답장이 안 와? 혹시 차 멈…' },
            { t: 131, room: 'him', who: 'him', text: '기다리기만 못 하겠어, 내가 밖으로 찾으러 나갈게.', cut: '기다리기만 못 하겠… 내가 찾으러 나…' },
            { t: 139, room: 'him', who: 'me',  text: '안 돼 나가지 마! 지금 골목 앞이야', st: 'unread' },
        ],
    ],
    lake: [ // → 통제된 얼음 강변 지름길 → 엔딩 ③ 마지막 거짓말
        [
            { t: 99,  room: 'him', who: 'him', text: '잠깐, 거기 강변 지름길 아니야? 거기 통제됐대!', cut: '잠깐, 거기 강변 지름길 … 거기 통제됐…!' },
            { t: 105, room: 'him', who: 'me',  text: '여기가 제일 빨라. 강 건너편에 네 집 불빛 보여' },
            { t: 111, room: 'him', who: 'him', text: '안 돼 돌아가! 거기 얼음 얇아서 금 가고 있대…!', cut: '안 돼 돌아…! 거기 얼음 얇아서 …!' },
            { t: 119, room: 'him', who: 'me',  text: '…괜찮아. 나 거의 다 왔어' },
            { t: 126, room: 'him', who: 'me',  text: '문 앞에 다 왔으니까… 춥지 않게 들어가 있어. 무서워하지 마' },
            { t: 134, room: 'him', who: 'him', text: '응… 다행이다. 지금 문 열어 둘게…', cut: '응… 다행이… 지금 문 열…' },
            { t: 139, room: 'him', who: 'me',  text: '사랑해', st: 'sending' },
        ],
        [
            { t: 99,  room: 'him', who: 'him', text: '거기 얼음 강변 쪽이잖아! 제발 돌아 나와!', cut: '거기 얼음 강변 쪽… 제발 돌아 …!' },
            { t: 105, room: 'him', who: 'me',  text: '1분이라도 빨리 가려고. 불빛 바로 앞이야' },
            { t: 111, room: 'him', who: 'him', text: '얼음 무너진대! 차 돌려 제발…', cut: '얼음 무너진… 차 돌려 제…' },
            { t: 119, room: 'him', who: 'me',  text: '걱정 마, 무사히 건넜어. 이제 골목이야' },
            { t: 126, room: 'him', who: 'me',  text: '거의 다 왔으니까 밖에서 떨지 말고 안에 들어가 있어' },
            { t: 134, room: 'him', who: 'him', text: '정말 다행이다… 얼른 와, 손 녹여 줄게.', cut: '정말 다행이… 얼른 와, 손 녹…' },
            { t: 139, room: 'him', who: 'me',  text: '미안해, 고마웠어', st: 'sending' },
        ],
    ],
    endless: [[]],
};

const COMMON_SETS = [COMMON_0, COMMON_1, COMMON_2];
const COMMON = COMMON_0;
const ROUTES = { main: ROUTE_SETS.main[0], back: ROUTE_SETS.back[0], lake: ROUTE_SETS.lake[0], endless: [] };

let talkIdx = 0;
function lastrideTalk(n) { talkIdx = ((n | 0) % 6 + 6) % 6; }
function lastridePhoneBeat(bpm, beat0) { BPM = bpm; BEAT0 = beat0; }

// 📶 신호 세기 (0 ~ 1)
function signalAt(t, route, blizzard = 0) {
    let s = 1;
    if (t > 50) s -= Math.min(0.26, (t - 50) / 170);
    if (t >= FORK) {
        const dt = t - FORK;
        if (route === 'main') s -= Math.min(0.45, dt / 95);
        else if (route === 'back') s -= Math.min(0.96, dt / 43);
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
    .lr-ph{position:fixed;right:14px;top:92px;width:262px;z-index:4;pointer-events:none;
      font-family:"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;
      border-radius:18px;background:rgba(10,15,28,0.84);backdrop-filter:blur(8px);
      border:1.5px solid rgba(195,220,255,0.22);box-shadow:0 10px 28px rgba(0,0,0,0.52);
      overflow:hidden;transition:opacity .3s,transform .3s}
    body.ui-lite .lr-ph{backdrop-filter:none;background:rgba(10,15,28,0.95)}
    .lr-ph.hide{display:none}
    .lr-ph.off{opacity:0;transform:translateX(10px)}
    .lr-ph.mom{border-color:rgba(255,204,128,0.38)}
    .lr-ph.him{border-color:rgba(135,205,255,0.38)}
    .lr-ph.lost{border-color:rgba(255,95,80,0.5)}

    .lr-ph-hd{display:flex;align-items:center;justify-content:space-between;padding:9px 12px 8px;
      background:rgba(255,255,255,0.05);border-bottom:1px solid rgba(255,255,255,0.08)}
    .lr-ph-who{display:flex;align-items:center;gap:7px}
    .lr-ph-av{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:13px;background:rgba(255,255,255,0.1)}
    .lr-ph.mom .lr-ph-av{background:rgba(255,196,107,0.24)}
    .lr-ph.him .lr-ph-av{background:rgba(120,196,255,0.24)}
    .lr-ph-name{font-size:13px;font-weight:800;color:#f5f9ff}
    .lr-ph-sigwrap{display:flex;align-items:center;gap:5px;font-size:10px;font-weight:700;color:rgba(205,225,250,0.72)}
    .lr-ph-sig{display:flex;align-items:flex-end;gap:2px;height:10px}
    .lr-ph-sig i{display:block;width:2.5px;border-radius:1px;background:rgba(255,255,255,0.2)}
    .lr-ph-sig i.on{background:#8ad8ff}
    .lr-ph-sig.weak i.on{background:#ffb05a}
    .lr-ph-sig.none i{background:rgba(255,80,70,0.32)}
    .lr-ph-sigwrap.weak{color:#ffb86b}
    .lr-ph-sigwrap.none{color:#ff8478}

    .lr-ph-body{padding:10px 10px 11px;display:flex;flex-direction:column;gap:7px;min-height:92px}
    .lr-msg{display:flex;flex-direction:column;max-width:90%;animation:lrPop .22s ease-out}
    .lr-msg.in{align-self:flex-start}
    .lr-msg.me{align-self:flex-end;align-items:flex-end}
    .lr-msg.old{opacity:.52}
    .lr-msg.older{opacity:.28}
    .lr-bub{padding:7px 10px;border-radius:12px;font-size:12.5px;line-height:1.42;font-weight:600;word-break:keep-all}
    .lr-msg.in .lr-bub{background:rgba(255,255,255,0.13);color:#f2f7ff;border-top-left-radius:4px}
    .lr-ph.mom .lr-msg.in .lr-bub{background:rgba(255,212,150,0.16);color:#fff6e8}
    .lr-msg.me .lr-bub{background:#f4cc5d;color:#1b1508;border-top-right-radius:4px;font-weight:700}
    .lr-msg.weak .lr-bub{color:rgba(225,235,250,0.82)}
    .lr-meta{display:flex;align-items:center;gap:4px;margin-top:2px;font-size:10px;font-weight:800}
    .lr-st-unread{color:#f4cc5d}
    .lr-st-fail{color:#ff786b}
    .lr-st-sending{color:rgba(200,220,248,0.7)}

    .lr-typing{align-self:flex-start;padding:6px 11px;border-radius:12px;border-top-left-radius:4px;
      background:rgba(255,255,255,0.1);color:rgba(220,235,255,0.8);font-size:12px;font-weight:800;letter-spacing:2px;
      animation:lrDotPulse 1s infinite alternate}
    @keyframes lrPop{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
    @keyframes lrDotPulse{from{opacity:.4}to{opacity:1}}

    @media (max-width:720px){
      .lr-ph{width:214px;top:64px;right:8px}
      .lr-bub{font-size:11.5px;padding:6px 8px}
    }`;
    document.head.appendChild(st);

    const el = document.createElement('div');
    el.className = 'lr-ph off';
    el.innerHTML = `
      <div class="lr-ph-hd">
        <div class="lr-ph-who"><div class="lr-ph-av">🏠</div><div class="lr-ph-name">엄마</div></div>
        <div class="lr-ph-sigwrap"><span class="lr-ph-sigtxt"></span><span class="lr-ph-sig"><i style="height:3px"></i><i style="height:5px"></i><i style="height:8px"></i><i style="height:10px"></i></span></div>
      </div>
      <div class="lr-ph-body"></div>`;
    parent.appendChild(el);

    const av = el.querySelector('.lr-ph-av');
    const nameEl = el.querySelector('.lr-ph-name');
    const sigWrap = el.querySelector('.lr-ph-sigwrap');
    const sigTxt = el.querySelector('.lr-ph-sigtxt');
    const sigEl = el.querySelector('.lr-ph-sig');
    const sigBars = [...sigEl.querySelectorAll('i')];
    const body = el.querySelector('.lr-ph-body');

    let route = null, script = [], lastKey = '', lastNewIdx = -1, lastBars = -1, lastRoom = '';

    function buildScript(r) {
        const cSet = COMMON_SETS[talkIdx % COMMON_SETS.length];
        const rPool = (r && ROUTE_SETS[r]) ? ROUTE_SETS[r] : [[]];
        const rSet = rPool[Math.floor(talkIdx / COMMON_SETS.length) % rPool.length] || [];
        return cSet.concat(rSet).map(m => Object.assign({}, m, { at: m.t }));
    }
    script = buildScript(null);

    function setSignal(s) {
        const bars = s <= 0.08 ? 0 : s < 0.35 ? 1 : s < 0.62 ? 2 : s < 0.85 ? 3 : 4;
        if (bars === lastBars) return;
        lastBars = bars;
        sigBars.forEach((b, i) => b.classList.toggle('on', i < bars));
        sigEl.classList.toggle('weak', bars === 1 || bars === 2);
        sigEl.classList.toggle('none', bars === 0);
        sigWrap.classList.toggle('weak', bars === 1 || bars === 2);
        sigWrap.classList.toggle('none', bars === 0);
        sigTxt.textContent = bars === 0 ? '신호 없음' : bars <= 2 ? '신호 약함' : '';
    }

    function render(t, s) {
        const room = t < 1.0 ? 'off' : t < 50.0 ? 'mom' : 'him';
        if (room !== lastRoom) {
            el.classList.remove('off', 'mom', 'him');
            el.classList.add(room);
            if (room === 'mom') { av.textContent = '🏠'; nameEl.textContent = '엄마'; }
            else if (room === 'him') { av.textContent = '💬'; nameEl.textContent = '그 사람'; }
            lastRoom = room;
            lastKey = '';
        }
        el.classList.toggle('lost', room === 'him' && s <= 0.08);
        if (room === 'off') return;

        const inRoom = script.filter(m => m.room === room);
        const arrived = inRoom.filter(m => m.at <= t);
        const nextIn = inRoom.find(m => m.at > t && m.who !== 'me' && m.at - t <= 1.3);
        const shown = arrived.slice(-4);
        const weak = s < 0.45;
        const key = `${room}|${shown.map(m => m.at).join(',')}|${nextIn ? nextIn.at : ''}|${weak ? 1 : 0}`;
        if (key === lastKey) return;
        lastKey = key;

        body.innerHTML = '';
        shown.forEach((m, i) => {
            const age = shown.length - 1 - i;
            const isMe = m.who === 'me';
            const isWeak = weak && !isMe && !!m.cut;
            const div = document.createElement('div');
            div.className = `lr-msg ${isMe ? 'me' : 'in'}${age === 2 ? ' old' : age >= 3 ? ' older' : ''}${isWeak ? ' weak' : ''}`;
            const bub = document.createElement('div');
            bub.className = 'lr-bub';
            bub.textContent = isWeak ? m.cut : m.text;
            div.appendChild(bub);

            // '나'의 메시지 상태 표시: 1(읽지 않음) / ⚠ 전송 실패 / ◌ 전송 중
            if (isMe) {
                const hasReplyAfter = arrived.some(x => x.at > m.at && x.who !== 'me');
                let stHtml = '';
                if (m.st === 'fail') stHtml = '<span class="lr-st-fail">⚠ 전송 실패</span>';
                else if (m.st === 'sending') stHtml = '<span class="lr-st-sending">◌ 전송 중…</span>';
                else if (m.st === 'unread' || !hasReplyAfter) stHtml = '<span class="lr-st-unread">1</span>';
                if (stHtml) {
                    const meta = document.createElement('div');
                    meta.className = 'lr-meta';
                    meta.innerHTML = stHtml;
                    div.appendChild(meta);
                }
            }
            body.appendChild(div);
        });

        if (nextIn && s > 0.08) {
            const tp = document.createElement('div');
            tp.className = 'lr-typing';
            tp.textContent = '…';
            body.appendChild(tp);
        }
    }

    return {
        el,
        setTalk(n) { lastrideTalk(n); script = buildScript(route); lastKey = ''; lastNewIdx = -1; },
        get talk() { return talkIdx; },
        setRoute(r) { if (r === route) return; route = r; script = buildScript(r); lastKey = ''; },
        get route() { return route; },
        setMode() {},
        get mode() { return 'phone'; },
        setMemo() {},
        resetMemo() {},
        update(t, o = {}) {
            if (o.route !== undefined) this.setRoute(o.route);
            const s = signalAt(t, route, o.blizzard || 0);
            setSignal(s);
            render(t, s);

            // 새 수신 메시지 도착 시 작은 '띵' 효과음
            let newest = null, idx = -1;
            for (let i = script.length - 1; i >= 0; i--) {
                if (script[i].at <= t && script[i].who !== 'me') { newest = script[i]; idx = i; break; }
            }
            if (idx > lastNewIdx && newest && onNew && t - newest.at < 0.5) {
                onNew(Object.assign({}, newest, { weak: s < 0.45 }));
            }
            if (t < 1.5) lastNewIdx = -1;
            else if (idx > lastNewIdx) lastNewIdx = idx;

            return { signal: s };
        },
        show(on) { el.classList.toggle('hide', !on); },
    };
}

// 띵 — 카톡 수신 알림 (아주 작게, 라디오 음악을 방해하지 않게)
function lastrideChime(ac, weak) {
    if (!ac) return;
    const t = ac.currentTime, out = ac.createGain();
    out.gain.value = weak ? 0.025 : 0.045;
    out.connect(ac.destination);
    [[1318.5, 0], [1760, 0.1]].forEach(([f, d]) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, t + d);
        g.gain.linearRampToValueAtTime(1, t + d + 0.01);
        g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.36);
        o.connect(g); g.connect(out);
        o.start(t + d); o.stop(t + d + 0.4);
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
