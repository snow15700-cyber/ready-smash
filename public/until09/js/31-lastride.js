/* 31-lastride.js — 5번째 코스 '마지막 퇴근길'(키 lastride) 게임 연결 (4단계, 12/13 — 시험 중)
   · 지금은 주소에 ?lastride 가 있을 때만 로비에 카드가 보임(시험 · 임시 곡이라 공개 전엔 숨김) · ?lastride=go = 로비에서 바로 이 코스.
     원래 열리는 조건 = 앞 코스 4개(출근길·퇴근길·소풍길·네온 출근길) 모두 60초 클리어 — 공개할 때 숨김 스위치를 뗌.
   · 장면 = 27-lastride-scenes.js(굽은 길 C) · 📻 라디오 소리 = 28(09시 음악 길에 끼움) · 🌡️ 온도계 = 29 · 💬 문자 = 30.
   · 일반 모드 = 노래 끝까지: 0~96초 함께 달리는 길 → 96초 갈림길(그때 내 차선 = 고른 길) → 길마다 약 45초 → 142초 도착 → 결과(🎬 엔딩 컷신은 5단계).
     ♾️ 무한모드 = 끝나지 않는 설원(갈림길·엔딩 없음, 앞부분 뒤로 설원이 되풀이).
   · 시험 코스라 탁구 서버(코인·랭킹)에 안 보냄 — 6단계(SQL)에서 연결.
   원래 파일에서 고친 곳: 03-lobby-ui.js(카드 기록 글·일반 모드 글·무한모드 열림 · 카드 class) · 12-background-update.js(일반 모드 끝 = tConfig.goalTime)
     · 10-destination.js(일반 모드 기록 상한 = tConfig.goalSecs) · 05-audio.js(musicSrc) · index.html(스크립트 5줄)
   docs/dev/commute/lastride.md 4-6장 */
(function () {
const Q = new URLSearchParams(location.search);
const LR_ON = Q.has('lastride');
window.LASTRIDE_ON = LR_ON;
const K = 'lastride';
const BPM = 89.1, BEAT0 = 0.43;                  // 임시 곡 분석값(4-3장) — 곡이 바뀌면 여기와 30번 lastridePhoneBeat
const FORK = window.LASTRIDE_FORK || 96;         // 갈림길(초) = 이때 내 차선으로 길이 정해짐
const SPLIT = 102;                               // 길마다 장면이 갈라지기 시작(열차 장면 끝) — 갈림길 뒤 6초는 모든 길이 같아 앞이 갑자기 바뀌지 않음
const ARRIVE = 142;                              // 도착(집 앞 · 호수 한가운데) — 일반 모드 '클리어'
const SPEED = 100;                               // 길 흐르는 빠르기 m/s (고정, 시안과 같음)
const SIGNS = [70, 88];                          // 🪧 갈림길 전 안내 표지판(초) + 갈림길 표지판(FORK)
const ROUTE_LANE = l => (l === 0 ? 'back' : l === 3 ? 'lake' : 'main');
const ROUTE_NAMES = { back: '← 돌아가는 길', main: '↑ 큰길', lake: '→ 얼음 호수 지름길' };
const ENDINGS = { back: '엔딩 ① 꺼진 불빛', main: '엔딩 ② 함께 얼어붙기', lake: '엔딩 ③ 닿지 않는 길' };
const ENDING_HINT = { back: '가장 안전한 길 끝에는…', main: '가장 험한 길을 버티면…', lake: '가장 가까워 보이는 길은…' };

/* ---- 장면 순서 (27의 setTour) ----
   0~102초 모든 길이 같음 · 그 뒤 길마다 · 무한모드는 102초부터 설원이 되풀이 */
const COMMON = [['office', 20], ['steam', 16], ['office', 12], ['bridge', 20], ['steam', 12], ['train', 22]];   // = 102초
const TOURS = {
    main: COMMON.concat([['bridge', 32], ['house', 34.6]]),            // ↑ 큰길: 버려진 차 사이 긴 눈보라 → 집(불빛 켜짐)
    back: COMMON.concat([['train', 20], ['bridge', 12], ['house', 34.6]]),   // ← 돌아가는 길: 열차가 나란히 달리는 고요한 설원 → 다리 → 집(불빛 꺼짐)
    lake: COMMON.concat([['lake', 66.6]]),                             // → 얼음 호수: 호수 건너 불빛이 내내 → 한가운데서 멈춤
    endless: COMMON.concat([['train', 22], ['bridge', 14], ['train', 20], ['steam', 12]]),
};
const BLIZZ = { main: [[58, 9], [104, 26]], back: [[58, 9]], lake: [[58, 9]], endless: [[58, 9], [126, 10], [190, 10]] };
const KINDS = ['office', 'steam', 'bridge', 'train', 'house', 'lake'];

const cleared = () => ['morning', 'evening', 'night', 'gaiden'].filter(k => (userData.best[k] || 0) >= 60).length;
const seen = () => (userData.lrEndings = userData.lrEndings || {});
const seenN = () => Object.keys(ENDINGS).filter(k => seen()[k]).length;

/* ---- 코스 정보 ---- */
THEME_DB[K] = { name: '마지막 퇴근길', sky: 0x0b1120, fogNear: 50, fogFar: 320, light: 0x9ab0ff, speedMult: SPEED / 120, scoreMult: 1.5, spawnRate: 1, windowGlow: 0, sun: false,
    fixedSpeed: SPEED, goalTime: Infinity /* 도착은 곡 시계로 여기서 */, goalSecs: ARRIVE };
QUOTES[K] = ['…'];                                 // 잔소리 없음(대신 💬 문자)
CHAR_INFO[K] = { name: '', color: '' };
COURSE_INFO[K] = { title: '마지막 퇴근길', who: '그 사람이 기다려요', goal: '도착', startH: 18, level: '어려움', swatch: '#6fd8ff', neon: true, cls: 'frost',
    unlock: () => LR_ON || cleared() >= 4,
    lockText: short => (short ? '코스 4개 클리어하면 열려요' : '앞 코스 4개를 모두 클리어하면 열려요') + ` (${Math.min(4, cleared())}/4)`,
    normalText: '노래 끝까지 · 엔딩 3개',
    endlessText: '끝나지 않는 설원',
    endlessOpen: () => LR_ON || (userData.best[K] || 0) >= ARRIVE,
    recText: () => {
        const best = userData.best[K] || 0, eb = userData.endlessBest[K] || 0, n = seenN();
        if (n) return `엔딩 ${n}/3` + (eb > 0 ? ` · ∞ ${eb.toFixed(1)}s` : '');
        return best > 0 ? `최고 ${best.toFixed(1)}s` : '기록 없음';
    } };
COURSE_NAMES[K] = '마지막 퇴근길';
VOLUME[K] = 0.6;
if (!AUDIO_KEYS.includes(K)) { AUDIO_KEYS.push(K); Object.defineProperty(BGM_SRC, K, { get: () => EMBEDDED_AUDIO ? null : 'audio/' + K + '.mp3', enumerable: true }); }
// 무한모드에서만 곡을 되풀이(마디 경계) — 일반 모드는 곡 끝까지 흘러가 사라짐
Object.defineProperty(MUSIC_LOOP, K, { get: () => (runEndless && gameState === 'PLAYING' ? { start: BEAT0 + 4 * 4 * 60 / BPM, end: BEAT0 + 55 * 4 * 60 / BPM } : null), enumerable: true });
['best', 'endlessBest'].forEach(f => { if (userData[f] && userData[f][K] == null) userData[f][K] = 0; });
if (LR_ON && !COURSE_KEYS.includes(K)) COURSE_KEYS.push(K);

/* ---- 로비 카드 모양(얼음·남색 + 주황 불빛 하나) ---- */
const css = document.createElement('style');
css.textContent = `
.lb-card.neon.frost{background:linear-gradient(135deg,#0b1120 0%,#13213a 60%,#1c2a44 100%);border-color:rgba(111,216,255,.45);box-shadow:0 0 10px rgba(111,216,255,.25)}
.lb-card.neon.frost b{color:#eaf6ff;text-shadow:0 0 6px rgba(111,216,255,.8)}
.lb-card.neon.frost span{color:#a9bcd8}
.lb-card.neon.frost .sw{background:linear-gradient(90deg,#6fd8ff,#dfe8ff,#ffb45a)!important;box-shadow:0 0 6px #ffb45a}
.lb-card.neon.frost.sel{border-color:#ffb45a;box-shadow:0 0 12px rgba(255,180,90,.55),0 0 22px rgba(111,216,255,.35),inset 0 0 12px rgba(111,216,255,.2)}
.lb-card.neon.frost.locked{background:linear-gradient(135deg,#0c111c,#121a2a);border-color:rgba(111,216,255,.18);box-shadow:none}
.lb-card.neon.frost.locked b{color:#9fb2cc;text-shadow:none}
#lrBanner{position:fixed;left:50%;top:34%;transform:translate(-50%,-50%);z-index:26;pointer-events:none;padding:11px 20px;border-radius:16px;font:900 18px "Noto Sans KR",sans-serif;color:#fff;
  background:rgba(10,16,32,.74);border:1px solid rgba(255,255,255,.2);opacity:0;transition:opacity .25s;text-align:center;white-space:nowrap}
#lrBanner.show{opacity:1}#lrBanner.red{background:rgba(140,20,20,.82);border-color:#ff6a5a}#lrBanner.blink{animation:lrBlink2 .5s infinite alternate}
@keyframes lrBlink2{from{opacity:1}to{opacity:.45}}
#lrDark{position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:24;transition:none}
#lrFlash{position:fixed;inset:0;pointer-events:none;z-index:24;opacity:0;background:radial-gradient(ellipse at center,rgba(220,240,255,0) 30%,rgba(220,240,255,.5) 100%)}
.lr-tdev .seg-screen{justify-content:flex-end;padding-right:12px}
.lr-tdev .seg-unit.tr{top:6px;right:8px}
.lr-tdev .lr-tube{position:absolute;left:12px;top:9px;bottom:15px;width:8px;border-radius:5px;background:rgba(30,40,60,.9);border:1.5px solid rgba(220,230,255,.5);box-sizing:border-box}
.lr-tdev .lr-tube i{position:absolute;left:1px;right:1px;bottom:1px;border-radius:3px;background:#ff6a4a;transition:height .3s,background .6s}
.lr-tdev .lr-tube b{position:absolute;left:50%;bottom:-8px;transform:translateX(-50%);width:13px;height:13px;border-radius:50%;background:#ff6a4a;border:1.5px solid rgba(220,230,255,.5);box-sizing:border-box;transition:background .6s}
.lr-tdev .lr-tnum{color:#cfe9ff}
.lr-tdev.cold .lr-tnum{color:#9fe0ff;animation:lrShiver 2.6s infinite}
@keyframes lrShiver{0%,92%,100%{transform:none}94%{transform:translateX(-1px)}96%{transform:translateX(1px)}98%{transform:translateX(-1px)}}
#lrPick{position:fixed;left:50%;top:21%;transform:translateX(-50%);z-index:26;pointer-events:none;width:min(92vw,430px);box-sizing:border-box;padding:12px 12px 13px;border-radius:18px;
  background:rgba(10,16,32,.94);border:2px solid #ffb45a;box-shadow:0 0 22px rgba(255,180,90,.45);text-align:center;font-family:"Noto Sans KR",sans-serif;color:#fff;display:none}
#lrPick.show{display:block;animation:lrPickIn .35s ease-out}
#lrPick .pt{font:900 15px/1.35 "Noto Sans KR",sans-serif;word-break:keep-all}
#lrPick .pt em{font-style:normal;color:#ffd27a}
#lrPick .pn{font:900 40px/1 "Consolas","Menlo",monospace;color:#ffb45a;margin:6px 0 8px;text-shadow:0 0 12px rgba(255,180,90,.7)}
#lrPick .pl{display:flex;gap:6px}
#lrPick .pl span{flex:1;padding:7px 4px;border-radius:10px;background:rgba(255,255,255,.08);color:#a9bcd8;font:800 12.5px/1.25 "Noto Sans KR",sans-serif;word-break:keep-all;transition:all .15s}
#lrPick .pl span.main{flex:1.6}
#lrPick .pl small{display:block;margin-top:3px;font:700 10.5px/1.2 "Noto Sans KR",sans-serif;opacity:.85}
#lrPick .pl span.on{background:#ffb45a;color:#2a1606;transform:scale(1.06);box-shadow:0 0 12px rgba(255,180,90,.8)}
@keyframes lrPickIn{from{opacity:0;transform:translate(-50%,-10px)}to{opacity:1;transform:translateX(-50%)}}
#lrGlare{position:fixed;inset:0;pointer-events:none;z-index:40;opacity:0;display:none;background:radial-gradient(ellipse 70% 60% at 50% 40%,rgba(255,255,255,1) 0%,rgba(235,245,255,.9) 40%,rgba(200,225,255,.5) 75%,rgba(160,190,230,.2) 100%)}
body.lr-run .hud-col.left > .seg-device:not(.lr-tdev){display:none}
body.lr-run #characterPopup{display:none!important}
.lr-phone{z-index:25!important}
.lr-end-note{margin-top:6px;font:700 13px "Noto Sans KR",sans-serif;color:#a9bcd8;text-align:center}
.lr-end-list{display:flex;gap:6px;justify-content:center;margin-top:8px;flex-wrap:wrap}
.lr-end-list span{padding:6px 9px;border-radius:10px;font:700 12px "Noto Sans KR",sans-serif;background:rgba(255,255,255,.08);color:#7d8aa6}
.lr-end-list span.got{background:rgba(255,180,90,.18);color:#ffd59a;border:1px solid rgba(255,180,90,.5)}`;
document.head.appendChild(css);
const banner = document.createElement('div'); banner.id = 'lrBanner'; document.body.appendChild(banner);
const dark = document.createElement('div'); dark.id = 'lrDark'; document.body.appendChild(dark);
const flash = document.createElement('div'); flash.id = 'lrFlash'; document.body.appendChild(flash);
const glare = document.createElement('div'); glare.id = 'lrGlare'; document.body.appendChild(glare);
/* 🧭 갈림길 5초 전: '5초 안에 차선을 골라 목적지를 정하세요' + 숫자 + 지금 차선이 고른 길(빛남) · 1초마다 삑 */
const pickEl = document.createElement('div'); pickEl.id = 'lrPick';
pickEl.innerHTML = '<div class="pt">🧭 <em>5초 안에</em> 차선을 골라 목적지를 정하세요</div><div class="pn">5</div><div class="pl"><span data-k="back">← 돌아가는 길<small></small></span><span class="main" data-k="main">↑ 큰길<small></small></span><span data-k="lake">→ 얼음 호수<small></small></span></div>';
document.body.appendChild(pickEl);
const PICK_SEC = 5;
let pickN = -1, pickCur = '';
function tickPick(playing) {
    const left = FORK - songPos;
    const on = playing && !runEndless && route == null && left > 0 && left <= PICK_SEC;
    pickEl.classList.toggle('show', on);
    if (!on) { pickN = -1; return; }
    if (pickN < 0) pickEl.querySelectorAll('.pl span').forEach(e => { e.querySelector('small').textContent = memoGot(e.dataset.k, 3); });
    const n = Math.ceil(left);
    if (n !== pickN) { pickN = n; pickEl.querySelector('.pn').textContent = n; try { if (actx && !isMuted) playBeep(false); } catch (e) {} }
    const cur = ROUTE_LANE(player.lane);
    if (cur !== pickCur) { pickCur = cur; pickEl.querySelectorAll('.pl span').forEach(e => e.classList.toggle('on', e.dataset.k === cur)); }
}
/* 📝 갈림길 메모(휴대폰 아래): 70초 첫 표지판부터 정보가 생길 때마다 한 줄씩 채움 → 갈림길 지나고 조금 뒤 사라짐
   [언제(초), 어느 길, 메모 글] — 74·79·84초 = 그의 길 힌트 문자(30번 대본, 판마다 말은 달라도 뜻은 같음) */
const MEMO_ROWS = [{ k: 'back', lane: '← 왼쪽', name: '돌아가는 길' }, { k: 'main', lane: '↑ 가운데', name: '큰길' }, { k: 'lake', lane: '→ 오른쪽', name: '얼음 호수' }];
const MEMO_INFO = [   // [초, 길, 메모 글, 짧은 글(휴대폰 작은 알림 · 🧭 갈림길 알림 칸)]
    [SIGNS[0], 'back', '38km', '38km'], [SIGNS[0], 'main', '21km · 눈보라 경보', '21km · 눈보라'], [SIGNS[0], 'lake', '9km · 통행 금지', '9km · 금지'],
    [74, 'main', '21km · 제일 빠름 · 눈보라만 버티면', '제일 빠름 · 눈보라'],
    [79, 'lake', '9km · 얼음이 얇대 · 건너지 말래', '지름길 · 얼음 얇음'],
    [84, 'back', '38km · 안전 · 하지만 너무 멂', '안전 · 너무 멂'],
];
const memoGot = (k, i) => { const m = MEMO_INFO.filter(m => m[1] === k && songPos >= m[0]).pop(); return m ? m[i] : ''; };
function tickMemo(playing) {
    const on = (playing || gameState === 'SUCCESS_ANIM') && !runEndless && songPos >= SIGNS[0] && songPos < FORK + 3;
    if (!on) { phone.setMemo([], false); return; }
    const mini = phone.mode === 'mini';
    const rows = MEMO_ROWS.map(r => Object.assign({}, r, { info: memoGot(r.k, mini ? 3 : 2) }, mini ? { lane: r.lane.slice(0, 1) } : {}));
    const cur = route || (FORK - songPos <= PICK_SEC ? ROUTE_LANE(player.lane) : '');
    phone.setMemo(rows, true, cur);
}
/* 🖥️ PC 화면 가득(25-gaiden-wide.js 와 같은 방법) — 막힌 도시를 빠져나와 다리에 들어설 때(48초) 하얀 눈빛과 함께 양옆이 열림 */
const WIDE_AT = 48, WIDE_PRE = 1.2;
let glareT = -1;
function setGlare(o) {
    if (o <= 0.003) { if (glare.style.display !== 'none') { glare.style.display = 'none'; glare.style.opacity = 0; } return; }
    glare.style.display = 'block'; glare.style.opacity = o.toFixed(3);
}
function tickWide(active) {
    const W = window.gaidenWide;
    if (!W) return;
    const pc = active && W.isPC();
    const want = pc && songPos >= WIDE_AT;
    if (pc && W.state === 'narrow' && songPos > WIDE_AT - WIDE_PRE && songPos < WIDE_AT) { const k = (songPos - (WIDE_AT - WIDE_PRE)) / WIDE_PRE; setGlare(0.85 * k * k * k); }
    const before = W.state;
    W.plain(active, want);
    if (before === 'narrow' && W.state === 'wide') glareT = songPos < WIDE_AT + 1 ? performance.now() : performance.now() - 5000;   // 곡 중간부터(시험)면 눈빛 없이
    if (glareT >= 0) { const s = (performance.now() - glareT) / 1000; setGlare(0.85 * Math.exp(-Math.max(0, s - 0.12) / 0.5)); if (s > 4) glareT = -1; }
    else if (!pc || songPos < WIDE_AT - WIDE_PRE) setGlare(0);
    if (W.state !== lastWide) { lastWide = W.state; setTimeout(placePhone, 950); }
}
let lastWide = 'narrow';
let bannerUntil = 0;
function say(text, red, sec = 1.6, blink = false) { banner.textContent = text; banner.classList.add('show'); banner.classList.toggle('red', !!red); banner.classList.toggle('blink', blink); bannerUntil = performance.now() + sec * 1000; }

const isL = () => selectedTheme === K;

/* ---- 세상 (처음 고를 때 한 번 만듦) ---- */
let world = null, phone = null, thermo = null, radio = null;
const worldOpts = { trainLane: true, kinds: KINDS, trainGone: [], noLakeFork: true };   // trainGone: 갈림길 4초 전에 열차가 다 떠나 있게(newRun에서)
function ensureWorld() {
    if (world) return world;
    const bg = scene.background, fog = scene.fog;
    world = buildLastride(scene, { list: TOURS.main, blizz: BLIZZ.main }, worldOpts);
    scene.background = bg; scene.fog = fog;
    thermo = makeSegThermo();
    const col = document.querySelector('#hud .hud-col.left'); if (col) col.insertBefore(thermo.el, col.firstChild);
    const hud = document.getElementById('hud');
    phone = makePhone(hud ? hud.parentElement : document.body, { absolute: !!hud, top: 'calc(7.9rem + env(safe-area-inset-top, 0px))', onNew: m => chime(!!m.cut) });
    placePhone(); addEventListener('resize', placePhone);
    lastridePhoneBeat(BPM, BEAT0);
    phone.show(false); thermo.show(false);
    return world;
}
/* 🌡️ 온도계 = 오른쪽 속도계와 똑같은 상자(.seg-device · 7세그먼트 숫자) 안에 막대 온도계 + 숫자 + °C (29번 makeThermo 는 시안 페이지용) */
function makeSegThermo() {
    const el = document.createElement('div'); el.className = 'seg-device lr-tdev';
    el.innerHTML = '<div class="seg-screen"><span class="lr-tube"><i></i><b></b></span><span class="seg-digits speed lr-tnum"></span><span class="seg-unit tr">°C</span></div>';
    const num = el.querySelector('.lr-tnum'), fill = el.querySelector('.lr-tube i'), bulb = el.querySelector('.lr-tube b');
    segInit(num, '888');
    let shown = null;
    return {
        el,
        update(tempC) {
            const v = Math.max(-99, Math.round(tempC));
            if (v === shown) return; shown = v;
            segSet(num, String(v));                                   // '-17' → 7세그먼트 가운데 칸이 빼기
            const k = Math.max(0, Math.min(1, (tempC + 40) / 28));    // −12°C = 가득 · −40°C = 바닥
            fill.style.height = Math.round(10 + k * 90) + '%';
            const c = k > 0.5 ? '#ff6a4a' : k > 0.2 ? '#7fb6ff' : '#bfe8ff';
            fill.style.background = bulb.style.background = c;
            el.classList.toggle('cold', tempC <= -30);
        },
        show(on) { el.style.display = on ? '' : 'none'; },
    };
}
/* 💬 휴대폰 자리: PC 넓은 화면(게임 칸 옆이 300px 넘게 빔) = 옆 빈 곳에 크게 · 좁은 화면(휴대폰) = 작은 알림(mini) · ?phone=full|mini|side 로 비교 */
const PHONE_Q = Q.get('phone');
function placePhone() {
    if (!phone) return;
    const box = document.getElementById('hud'), cont = box ? box.parentElement : null;
    const r = cont ? cont.getBoundingClientRect() : { left: 0, right: innerWidth, width: innerWidth, top: 0 };
    const margin = innerWidth - r.right;
    const mode = ['full', 'mini', 'side'].includes(PHONE_Q) ? PHONE_Q : margin >= 340 ? 'side' : r.width < 520 ? 'mini' : 'full';
    phone.setMode(mode);
    const st = phone.el.style;
    if (mode === 'side' && margin >= 320) {
        st.position = 'fixed'; st.right = 'auto';
        st.left = Math.round(r.right + Math.min(48, (margin - 300) / 2)) + 'px';
        st.top = Math.round(r.top + Math.min(160, r.height * 0.2)) + 'px';
    } else {
        st.position = 'absolute'; st.left = 'auto'; st.right = mode === 'mini' ? '8px' : '12px';
        st.top = 'calc(7.9rem + env(safe-area-inset-top, 0px))';
    }
}
function chime(weak) { if (actx && !isMuted && sfxGain) try { lastrideChimeTo(weak); } catch (e) {} }
function lastrideChimeTo(weak) {   // 30번 lastrideChime 과 같은 소리를 09시 효과음 길로
    const t = actx.currentTime, out = actx.createGain(); out.gain.value = weak ? 0.35 : 0.55; out.connect(sfxGain);
    [[1318.5, 0], [1760, 0.11]].forEach(([f, d]) => {
        const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.2, t + d + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + d + 0.5);
        o.connect(g); g.connect(out); o.start(t + d); o.stop(t + d + 0.55);
    });
}

const _applyTheme = applyTheme;
applyTheme = function () {
    _applyTheme();
    const on = isL();
    if (on) ensureWorld();
    if (world) world.root.visible = on;
    if (on) {
        road.visible = false; markersGroup.visible = false;
        cityGroup.visible = false; natureGroup.visible = false; ginkgoGroup.visible = false; sunMesh.visible = false;
        ambientLight.intensity = 0; dirLight.intensity = 0;   // 장면이 자기 빛(달빛·하늘빛)을 가짐
    }
    document.body.classList.toggle('lr-run', false);
};
const _weather = buildWeather;
buildWeather = function (theme) { if (theme === K) return clearWeather(); return _weather(theme); };
const _dest = createDestination;
createDestination = function (theme) { if (theme !== K) return _dest(theme); const g = new THREE.Group(); g.position.set(0, 0, -1e6); return g; };

/* ---- 곡 시계: songPos = 이 판의 곡 위치(초) — 장면·문자·눈보라·갈림길이 모두 이걸 따름 ---- */
let songPos = 0, lastMT = null, lastGT = Infinity, prevSong = 0;
const musicOn = () => currentMusic === K && !musicEl.paused && musicEl.dataset.key === K;
function tickSong(dtGame) {
    if (musicOn()) {
        const mt = musicEl.currentTime;
        if (lastMT == null) songPos += gameTime < 1 ? mt - songPos : 0;
        else { let d = mt - lastMT; if (d < -1) { const lp = MUSIC_LOOP[K]; d += lp ? lp.end - lp.start : musicEl.duration || 168.6; } songPos += Math.max(0, Math.min(0.25, d)); }
        lastMT = mt;
    } else { songPos += dtGame; lastMT = null; }
}
function setRate(r, keep) {
    try { musicEl.preservesPitch = keep; musicEl.webkitPreservesPitch = keep; musicEl.mozPreservesPitch = keep; if (musicEl.playbackRate !== r) musicEl.playbackRate = r; musicEl.defaultPlaybackRate = r; } catch (e) {}
}
const _rate = setMusicRate;
setMusicRate = function (r) { if (isL() && r > 1) return; return _rate(r); };   // 무한모드 60초 1.1배 막기(장면이 곡에 붙어 있음)

/* ---- 한 판 상태 ---- */
let route = null, phase = 'run', arriveT = 0, signs = [], spawnT = 0, crackT = 0, crackK = 0, endShown = false;
function newRun() {
    songPos = musicOn() ? musicEl.currentTime : 0; lastMT = musicOn() ? songPos : null; prevSong = songPos;
    route = null; phase = 'run'; arriveT = 0; spawnT = 1.5; crackT = 0; crackK = 0; endShown = false;
    signs.forEach(s => scene.remove(s.g)); signs = [];
    world.time = songPos;
    world.setTour(runEndless ? TOURS.endless : TOURS.main, runEndless ? SPLIT : 0, runEndless ? BLIZZ.endless : BLIZZ.main);
    world.houseLight(1);
    worldOpts.trainGone = runEndless ? [] : [FORK - 4];
    phone.setRoute(null);
    // 💬 판마다 다른 대화(30번 대본 공통 3가지 × 길마다 2가지) — 몇 번째 판인지 이 기기에 기억 · ?talk=0~5 고정(시험)
    let n = +(localStorage.getItem('lrTalk') || 0);
    if (Q.has('talk')) n = +Q.get('talk') || 0; else try { localStorage.setItem('lrTalk', n + 1); } catch (e) {}
    phone.setTalk(n); phone.resetMemo();
    dark.style.opacity = 0;
    glareT = -1; setGlare(0); placePhone();
}

/* ---- 🪧 길 안내 표지판 (갈림길 전 2번 + 갈림길) — 머리 위 가로 판 3칸(차선 위치대로) ---- */
const signTexCache = {};
function signTex(kind) {
    if (signTexCache[kind]) return signTexCache[kind];
    const c = document.createElement('canvas'); c.width = 1536; c.height = 300;
    const g = c.getContext('2d');
    const panel = (x, w, col, l1, l2, warn) => {
        g.fillStyle = col; g.fillRect(x + 6, 6, w - 12, 288);
        g.strokeStyle = 'rgba(235,245,255,.85)'; g.lineWidth = 6; g.strokeRect(x + 16, 16, w - 32, 268);
        g.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 70; i++) g.fillRect(x + 6 + Math.random() * (w - 12), 6 + Math.random() * 40, 3 + Math.random() * 8, 2 + Math.random() * 3);   // 성에 낀 윗부분
        g.fillStyle = '#f4f8ff'; g.font = '900 78px "Noto Sans KR", sans-serif'; g.textAlign = 'center'; g.fillText(l1, x + w / 2, 130);
        g.fillStyle = warn || '#dfe8ff'; g.font = '800 50px "Noto Sans KR", sans-serif'; g.fillText(l2, x + w / 2, 222);
    };
    if (kind === 'fork') {
        panel(0, 384, '#24486a', '← 돌아가는 길', '38km · 통행 원활');
        panel(384, 768, '#1d5a3c', '↑ 큰길', '21km · ⚠ 눈보라 경보', '#ffd27a');
        panel(1152, 384, '#5a2a24', '→ 호수 지름길', '9km · ⛔ 통행 금지', '#ff9a8a');
    } else {
        const far = kind === 'pre1' ? '3km' : '1km';
        panel(0, 1536, '#1d3a5a', `갈림길 ${far} 앞`, '← 돌아가는 길 38km  ·  ↑ 큰길 21km ⚠ 눈보라  ·  → 호수 9km ⛔');
    }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
    return (signTexCache[kind] = t);
}
function buildSign(kind) {
    const g = new THREE.Group();
    const pole = new THREE.MeshLambertMaterial({ color: 0x5a6274 }), snow = new THREE.MeshLambertMaterial({ color: 0xdfe8f4 });
    [-14.5, 14.5].forEach(x => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 11, 0.6), pole); p.position.set(x, 5.5, 0); g.add(p); });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(30, 0.7, 0.7), pole); beam.position.set(0, 10.6, 0); g.add(beam);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(24.4, 0.35, 1.1), snow); cap.position.set(0, 10.95 + 0.2, -0.1); g.add(cap);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(24, 4.7), new THREE.MeshBasicMaterial({ map: signTex(kind), color: 0xb8c4d8 }));   // 밤이라 살짝 어둡게(불빛이 비춤)
    board.position.set(0, 8.2, 0.4); g.add(board);
    // 위에서 비추는 작은 등 3개(주황 = 몇 안 남은 온기)
    [-8, 0, 8].forEach(x => { const l = glowSprite(0xffc070, 2.2); l.position.set(x, 10.9, 0.9); g.add(l); });
    if (kind === 'fork') {   // 갈라지는 자리: 차선 사이 주황 말뚝 줄(왼쪽 | 가운데 둘 | 오른쪽)
        const post = new THREE.MeshLambertMaterial({ color: 0xff8a2a, emissive: 0x6a2a00 });
        [-6, 6].forEach(x => { for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.1, 8), post); p.position.set(x, 0.55, -i * 6 + 6); g.add(p); } });
    }
    return g;
}
function tickSigns(dz) {
    if (runEndless) return;
    const want = SIGNS.map((t, i) => [t, i ? 'pre2' : 'pre1']).concat([[FORK, 'fork']]);
    want.forEach(([t, kind]) => {
        if (signs.some(s => s.kind === kind) || songPos < t - 5 || songPos > t + 0.5) return;
        const g = buildSign(kind); g.position.z = -(t - songPos) * SPEED; scene.add(g);
        signs.push({ kind, g, t });
    });
    for (let i = signs.length - 1; i >= 0; i--) {
        const s = signs[i]; s.g.position.z = -(s.t - songPos) * SPEED;   // 곡 시계로 자리를 맞춤(렉이 와도 그 초에 지나감)
        if (s.g.position.z > 40) { scene.remove(s.g); s.g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); signs.splice(i, 1); }
    }
}

/* ---- 갈림길 · 고른 뒤 느낌 ---- */
function pickRoute() {
    route = ROUTE_LANE(player.lane);
    world.setTour(TOURS[route], 0, BLIZZ[route]);
    phone.setRoute(route);
    say('📍 목적지: ' + ROUTE_NAMES[route], false, 2.4);
    try { if (actx && !isMuted) playBeep(true); } catch (e) {}
    setTimeout(() => {
        if (!isL() || gameState !== 'PLAYING') return;
        if (route === 'back') say('… 고요해졌어요', false, 2.2);
        if (route === 'lake') say('⛔ 통행 금지 — 얼음 위를 달려요', true, 2.4);
        // 큰길은 바로 눈보라 알림이 뜸(104초)
    }, 2600);
}
// 🧊 얼음 금 가는 소리 (호수 길 · 점점 자주·크게)
function crack(k) {
    if (!actx || isMuted) return;
    try {
        const t = actx.currentTime, len = 0.35 + 0.4 * k, buf = actx.createBuffer(1, Math.floor(actx.sampleRate * len), actx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) { const e = Math.pow(1 - i / d.length, 3); d[i] = (Math.random() * 2 - 1) * e * (Math.random() < 0.03 ? 1 : 0.35); }
        const src = actx.createBufferSource(); src.buffer = buf;
        const bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900 + Math.random() * 1600; bp.Q.value = 2.5;
        const lo = actx.createBiquadFilter(); lo.type = 'lowpass'; lo.frequency.value = 220;   // 얼음 밑 '쿵' 울림
        const gn = actx.createGain(); gn.gain.value = 0.25 + 0.5 * k;
        src.connect(bp); bp.connect(gn); src.connect(lo); lo.connect(gn); gn.connect(sfxGain || masterGain); src.start(t);
    } catch (e) {}
}

/* ---- 매 프레임: 장면 · 표지판 · 문자 · 온도 · 열차 · 눈보라 ---- */
let curveCheck = 0, lobbyT = 0;
const _scroll = scrollEnvironment;
scrollEnvironment = function (dist) {
    if (!isL() || !world) { if (radio) radio.setOn(false); return _scroll(dist); }
    const playing = gameState === 'PLAYING', ending = gameState === 'SUCCESS_ANIM';
    if (playing || ending) {
        const dt = dist / Math.max(1, roadSpeed || SPEED);
        if (playing && gameTime < lastGT) newRun();
        lastGT = gameTime;
        tickSong(dt);
        // 감속(타임 컨트롤러) 때 노래도 같이 느리게 — 장면이 곡에 붙어 있어서
        const ts = playing ? player.timeScale : 1;
        if (musicOn() && Math.abs(musicEl.playbackRate - ts) > 0.01) setRate(ts, ts >= 0.99);
        const sd = Math.max(0, songPos - prevSong); prevSong = songPos;
        world.update(sd, ending ? Math.max(0, roadSpeed) : SPEED);
        if (playing && !runEndless && route == null && songPos >= FORK) pickRoute();
        tickSigns();
        // 고른 뒤 느낌
        if (route === 'back') world.houseLight(songPos < ARRIVE - 6 ? 1 : songPos < ARRIVE ? (Math.sin(songPos * 23) > 0.2 ? 1 : 0.15) * (ARRIVE - songPos) / 6 : 0);
        if (route === 'lake' && songPos > SPLIT + 2) {
            crackK = Math.min(1, (songPos - SPLIT) / (ARRIVE - SPLIT));
            crackT -= sd; if (crackT <= 0) { crack(crackK); crackT = 3.2 - 2.4 * crackK + Math.random() * 1.2; if (crackK > 0.6) flash.style.opacity = 0.35 * crackK; }
        }
        flash.style.opacity = Math.max(0, (+flash.style.opacity || 0) - sd * 1.5);
        // 💬 문자 · 📶 신호 → 📻 지지직
        const bz = world.blizzard();
        const sig = phone.update(songPos, { route: songPos < FORK ? null : runEndless ? 'endless' : route, blizzard: bz.b }).signal;
        if (radio) radio.setStatic(0.08 + (1 - sig) * 0.92);
        if (playing) {
            if (bz.warn >= 0) say(`🌨️ 눈보라가 와요 — 앞차 미등을 보세요 (${Math.ceil(bz.warn)})`, false, 0.3);
            trainCheck();
        }
        thermo.update(lastrideTemp(Math.min(songPos, ARRIVE)));
    } else {
        // 로비·결과: 첫 장면(회사 거리)을 천천히
        lobbyT += 1 / 60; if (world.time > 16) world.time = 2;
        world.update(Math.min(0.05, dist / SPEED || 1 / 60), SPEED * 0.3);
        if (radio) radio.setStatic(0.12);
    }
    // 📻 라디오: 이 코스 곡일 때만 (다른 코스는 원래 소리)
    if (!radio && actx && musicSrc && currentMusic === K) radio = makeRadioChain(actx, musicSrc, musicGain);
    if (radio) radio.setOn(currentMusic === K);
    const show = playing || ending;
    const pickHide = phone.mode === 'mini' && !runEndless && songPos > FORK - PICK_SEC && songPos < FORK + 2.5;   // 휴대폰 화면: 🧭 알림이 같은 정보를 보여 주는 동안 휴대폰·메모는 비킴
    phone.show(!pickHide && (show && phase === 'run' || (ending && songPos < ARRIVE + 4))); thermo.show(show);
    tickWide(show);
    tickPick(playing); tickMemo(playing);
    document.body.classList.toggle('lr-run', show || gameState === 'COUNTDOWN');
    dark.style.opacity = ending ? Math.max(0, Math.min(1, (songPos - ARRIVE - 4) / 3.5)) : 0;
    if (performance.now() > bannerUntil) banner.classList.remove('show');
    // 굽은 길 C (곡 박자에 맞춰 32박마다 왼쪽 ↔ 오른쪽)
    curveTick((world.time - BEAT0) * BPM / 60, SPEED, BPM, 3, false);
    window.CURVE_SPRITES_ON = true;
    if ((curveCheck -= 1) <= 0) { curveScene(scene); curveCheck = 20; }
};

/* ---- 🚂 열차: 그 차선에 있다 따라잡히면 부딪힘 · 옆에 있으면 그 차선으로 못 들어감(점프 중에도) ---- */
let trainWarnT = 0;
function trainHere(tb) { return tb && tb.z0 < 4 && tb.z1 > -4; }
function trainCheck() {
    const tb = world.trainBlock();
    if (tb) for (let i = enemies.length - 1; i >= 0; i--) { const e = enemies[i]; if (Math.abs(e.meshGroup.position.x - tb.x) < 1 && e.meshGroup.position.z > tb.z0 - 6 && e.meshGroup.position.z < tb.z1) { removeCar(e.meshGroup); enemies.splice(i, 1); } }
    if (!tb || Math.abs(laneCenters[player.lane] - tb.x) > 1) return;
    if (trainHere(tb) && Math.abs(player.meshGroup.position.x - tb.x) < 3) {
        const proxy = new THREE.Group(); proxy.position.set(tb.x, 0, -3); scene.add(proxy);
        startCrash({ meshGroup: proxy, width: 3, length: 12, speed: roadSpeed, kind: 'train' });
    } else if (tb.z0 > 4 && tb.z0 < 300) say('🚂 뒤에서 열차! 왼쪽 차선 비우기', true, 0.3, true);
}
const _left = moveLeft;
moveLeft = function () {
    if (isL() && gameState === 'PLAYING' && world && player.lane > 0) {
        const tb = world.trainBlock();
        if (tb && Math.abs(laneCenters[player.lane - 1] - tb.x) < 1 && trainHere(tb)) { say(player.isJumping ? '🚂 열차는 점프로도 못 넘어요' : '🚂 열차가 막고 있어요', true); return; }
    }
    return _left();
};

/* ---- 다른 차: 같은 방향으로 달리는 차(미등) · 큰길은 버려진 차(멈춤 · 비상등)가 섞임 · 집 장면엔 없음 ---- */
const DARK_COLS = [0x3a4252, 0x5a2a2a, 0x2a3a4a, 0x4a4a52, 0x30363f];
const MODELS = ['santafe', 'pony', 'sonata'];
const _spawn = spawnEnemies;
spawnEnemies = function (dt) {
    if (!isL()) return _spawn(dt);
    if (!world || phase !== 'run') return;
    spawnT -= dt; if (spawnT > 0) return;
    const t = songPos;
    spawnT = Math.max(0.5, 1.25 - Math.min(t, 300) / 220) * (0.8 + Math.random() * 0.4);
    if (!runEndless && t > FORK - 7 && t < FORK + 1) return;   // 갈림길 앞은 비워 둠(마음대로 고르게)
    if (!world.trafficAhead()) return;
    const tb = world.trainBlock(), noLeft = world.trainLaneAhead() != null || !!tb;
    const lanes = [0, 1, 2, 3].filter(l => !(noLeft && l === 0)).filter(l => !enemies.some(e => Math.abs(e.meshGroup.position.x - laneCenters[l]) < 1 && e.meshGroup.position.z < -150));
    lanes.sort(() => Math.random() - 0.5);
    const n = Math.min(lanes.length - 1, Math.random() < 0.3 + Math.min(0.25, t / 600) ? 2 : 1);   // 빈 차선 하나는 꼭
    const bigRoad = route === 'main' && t > SPLIT;
    for (let i = 0; i < n; i++) {
        const stopped = bigRoad && Math.random() < 0.45;
        const c = createCarMesh(MODELS[Math.floor(Math.random() * MODELS.length)], stopped ? 0x9aa6b8 : DARK_COLS[Math.floor(Math.random() * DARK_COLS.length)]);
        c.mesh.position.set(laneCenters[lanes[i]], 0, -240 - Math.random() * 30);
        if (stopped) hazard(c.mesh); else world.trafficLight(c.mesh);
        scene.add(c.mesh);
        enemies.push({ meshGroup: c.mesh, width: c.width, length: c.length, speed: stopped ? 0 : SPEED - (45 + Math.random() * 20), passed: false, kind: stopped ? 'abandoned' : 'single' });
    }
};
// 버려진 차: 눈 덮인 지붕 + 노란 비상등 깜빡
const hazMat = new THREE.SpriteMaterial({ map: GLOW_TEX, color: 0xffb030, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
setInterval(() => { hazMat.opacity = hazMat.opacity > 0.5 ? 0.08 : 1; }, 420);
function hazard(mesh) {
    [-0.8, 0.8].forEach(x => [2.1, -2.1].forEach(z => { const s = new THREE.Sprite(hazMat); s.scale.set(1.6, 1.6, 1); s.position.set(x, 0.85, z); mesh.add(s); }));
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.25, 2.4), new THREE.MeshLambertMaterial({ color: 0xe8eef8 })); roof.position.y = 1.55; mesh.add(roof);
}

/* ---- 도착 (일반 모드): 곡 142초 → 차가 천천히 멈춤 → 곡이 사라지는 동안 고요히 → 어두워지며 결과(🎬 엔딩 컷신은 5단계) ---- */
const _update = update;
update = function (realDt) {
    if (!isL() || !world) return _update(realDt);
    if (gameState === 'PLAYING' && !runEndless && phase === 'run' && songPos >= ARRIVE) {
        phase = 'arrive'; arriveT = 0;
        gameState = 'SUCCESS_ANIM';
        hideRaceNotices();
        enemies.forEach(e => removeCar(e.meshGroup)); enemies = [];
        document.getElementById('controls').classList.add('hidden');
        player.slowTimer = 0; player.timeScale = 1.0; setGrayscale(false);
        player.invincibleTimer = 0; player.meshGroup.visible = true;
        player.isJumping = false; player.isGliding = false; player.glideLeft = 0;
        player.meshGroup.position.y = 0; player.meshGroup.rotation.x = 0;
        updateScreenFx();
        if (!seen()[route]) { seen()[route] = 1; saveData(); }
    }
    if (gameState === 'SUCCESS_ANIM' && phase === 'arrive') {
        arriveT += realDt;
        roadSpeed = SPEED * Math.max(0, 1 - arriveT / 5) ** 1.5;   // 5초에 걸쳐 멈춤
        roadOffset += roadSpeed * realDt;
        scrollEnvironment(roadSpeed * realDt);
        const pm = player.meshGroup;
        pm.position.x = THREE.MathUtils.lerp(pm.position.x, route === 'lake' ? pm.position.x : 0, 1.5 * realDt);
        pm.rotation.z *= 0.9;
        // 카메라: 천천히 위로 · 뒤로 (멀리 불빛을 보게)
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, pm.position.x * 0.5, realDt);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, 11, 0.4 * realDt);
        camera.position.z = THREE.MathUtils.lerp(camera.position.z, 18, 0.4 * realDt);
        camera.lookAt(pm.position.x * 0.5, 1, -40);
        if (songPos >= ARRIVE + 8 && !endShown) { endShown = true; onGameOver(true); }
        return;
    }
    return _update(realDt);
};

/* ---- 결과 화면: 엔딩 이름 · 모은 엔딩 · 시험 코스라 서버 안 보냄 ---- */
const _over = onGameOver;
onGameOver = function (isWin) {
    if (!isL()) return _over(isWin);
    phase = 'done';
    _over(isWin);
    const title = document.getElementById('endTitle');
    const box = document.getElementById('onlinePanel');
    if (runEndless) title.textContent = '끝나지 않는 설원 ❄️';
    else if (isWin) title.textContent = ENDINGS[route] || '도착';
    else title.textContent = '길이 끊겼어요 ❄️';
    title.className = 'text-3xl font-black mb-4 text-center drop-shadow-2xl ' + (isWin ? 'text-amber-200' : 'text-sky-200');
    document.getElementById('finalCourse').innerHTML = `${COURSE_NAMES[K]}${runEndless ? ' <svg class="ic" aria-hidden="true"><use href="#i-infinity"/></svg> 무한모드' : ''} · ${isWin ? '고른 길 ' + (ROUTE_NAMES[route] || '') : '달린 시간'}`;
    const list = Object.keys(ENDINGS).map(k => `<span class="${seen()[k] ? 'got' : ''}">${seen()[k] ? ENDINGS[k] : '🔒 ' + ENDING_HINT[k]}</span>`).join('');
    box.innerHTML = `<h3 class="text-sky-200 text-sm font-bold mb-1 text-center">❄️ 엔딩 모음 ${seenN()}/3</h3><div class="lr-end-list">${list}</div>` +
        (isWin && !runEndless ? '<p class="lr-end-note">🎬 엔딩 컷신은 다음 단계(5단계)에서 만들어요</p>' : '') +
        '<p class="lr-end-note" style="font-weight:500;font-size:12px">🧪 시험 코스라 코인·랭킹은 아직 없어요</p>';
    if (!runEndless && isWin && seenN() === 3) setTimeout(() => showToast('🚂 엔딩 3개를 다 봤어요 — 에필로그는 5단계에서'), 900);
};
const _rro = renderResultOnline, _reo = renderEndlessOnline;
renderResultOnline = function (...a) { if (isL()) return; return _rro(...a); };
renderEndlessOnline = function (...a) { if (isL()) return; return _reo(...a); };
if (window.Smash) {
    const _st = Smash.start, _fi = Smash.finish;
    Smash.start = function (course, ...a) { if (course === K) { Smash.run = null; return; } return _st.call(Smash, course, ...a); };
    Smash.finish = function (secs) {
        if (!isL()) return _fi.call(Smash, secs);
        const row = document.getElementById('smashCoin'); if (row) { row.textContent = '🧪 시험 코스 — 코인 없음'; row.className = 'font-bold text-gray-400'; }
    };
}
// 결과 화면에서 곡이 끝나면 멈춤(되풀이 안 함)
setInterval(() => { if (isL() && (gameState === 'WIN' || gameState === 'GAMEOVER') && musicOn() && musicEl.currentTime > 166) stopAllMusic(2); }, 500);

/* ---- 잔소리·반려동물 말 없음 (반려동물은 대답 없이 기대어 있음) · 지각 시계·알림 없음 → 🌡️ 온도계 ---- */
const _popup = showPopup; showPopup = function () { if (!isL()) return _popup(); };
const _petSay = petSay; petSay = function (...a) { if (isL()) return; return _petSay(...a); };
const _endless = showEndlessBanner; showEndlessBanner = function (s) { if (!isL()) return _endless(s); };
const _clock = updateRaceClock; updateRaceClock = function () { if (!isL()) return _clock(); };

// 무한모드는 시험 중엔 늘 고를 수 있지만, 한 번 도착하기 전까지 기본은 일반 모드
const _defEndless = defaultEndless;
defaultEndless = function (force) { _defEndless(force); if (isL() && (userData.best[K] || 0) < ARRIVE) endlessMode = false; };
// 처음 열렸을 때 한 번 알림
const _lobbyUI = updateLobbyUI;
updateLobbyUI = function () {
    _lobbyUI();
    if (LR_ON && !userData.lastrideOpened && COURSE_INFO[K].unlock() && !Q.has('lastride')) { userData.lastrideOpened = true; saveData(); setTimeout(() => showToast(`❄️ 새 코스 '${COURSE_NAMES[K]}'이 열렸어요`), 600); }
};
if (LR_ON && Q.get('lastride') === 'go') {
    setTimeout(() => { if (gameState === 'LOBBY') { selectedTheme = K; applyTheme(); defaultEndless(true); updateLobbyUI(); } }, 300);
}
if (LR_ON) window.__lastride = {
    get world() { return world; }, get songPos() { return songPos; }, set songPos(v) { songPos = v; prevSong = v; if (world) world.time = v; if (musicOn()) try { musicEl.currentTime = v; lastMT = v; } catch (e) {} },
    get route() { return route; }, get phase() { return phase; }, get phone() { return phone; }, TOURS, FORK, ARRIVE,
};
})();
