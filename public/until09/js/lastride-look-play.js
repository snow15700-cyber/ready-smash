/* ❄️ 마지막 퇴근길 — 새 화면의 이야기·조작 (docs/dev/commute/lastride.md 12-4)
   글은 28-lastride-script.js(LR_SCRIPT)를 그대로 읽음. 화면은 lastride-look.js(LRLook).
   /until09/lastride-look.html?scene=city|out|cross|bridge|store|last  &t=초(그 시각에서 멈춤) &pick=1~3(저절로 고르기) &ui=0 &len=1(기획 길이 50초) &q=0.7 */
(() => {
'use strict';
const Q = new URLSearchParams(location.search), $ = i => document.getElementById(i), L = window.LR_SCRIPT, V = window.LRLook, A = window.LRSound;
const FREEZE = Q.has('t') ? +Q.get('t') : null, AUTO = Q.has('pick') ? +Q.get('pick') - 1 : -1;
if (Q.get('ui') === '0') document.body.classList.add('noui');
const ORDER = ['yest', 'office', 'city', 'out', 'cross', 'bridge', 'store', 'last'], LANES = [-6, -2, 2, 6];
const LONG = Q.get('len') === '1' ? 620 : 310;                                  // 한 구간 달리는 거리(m). 시안은 절반 길이
const BASE = { room: 23 * 60 + 40, table: 23 * 60 + 40, yest: 19 * 60 + 50, office: 17 * 60 + 52, shut: 22 * 60 + 5, city: L.stages[1].baseMin, out: L.stages[2].baseMin, cross: L.crossroad.baseMin, bridge: L.stages[3].baseMin, store: L.store.baseMin, last: L.stages[4].baseMin };

/* ───────── 이어지는 값 ───────── */
let G, S, run = 0;
/* 폰의 길 안내 띠: 엔딩에 나오는 '남은 시간'과 같은 숫자(마지막 길을 달리는 2분 포함) */
/* 대피소 길의 위치 공유 띠: 내 문자를 보고 집을 나선 그의 점. 34분 뒤 길에서 멈추고 다시는 안 움직임 */
const KM = { all: 17.2, he: 2.2, me: { cross: [0, 0], bridge: [3.6, 7.8], shut: [8.4, 9], store: [10.2, 10.8], last: [11.2, 12.6] } }, STUCK = 34; // 17.2 = 떠날 때 둘 사이 거리 · 셔터 앞 6.0 · 편의점 4.2 · 차가 멈춘 곳 2.4 (엔딩 ③의 지도로 이어짐)
const hhmm = m => `${m / 60 | 0}:${String(m % 60).padStart(2, '0')}`, long = n => n < 60 ? `${n}분` : `${n / 60 | 0}시간${n % 60 ? ` ${n % 60}분` : ''}`, shutAt = () => G.goAt + 5, stuckFor = () => mins() - G.goAt - STUCK;
function locate() {
    const k = KM.me[S.name], L2 = S.lapse, f = L2 ? Math.min(1, (S.d - L2.a) / (L2.b - L2.a)) : 0, p = S.name === 'last' ? (S.d - S.d0) / (S.mk.wall - 4 - S.d0) : P(), to = L2 && KM.me[S.bl.to], me = to ? k[1] + (to[0] - k[1]) * f : k[0] + (k[1] - k[0]) * Math.max(0, Math.min(1, p));
    const m = L2 ? L2.m + (L2.to - L2.m) * f : mins(), n = stuckFor(), he = KM.he * Math.max(0, Math.min(1, (m - G.goAt) / STUCK)), t = n > 0 ? long(n) + '째 같은 자리' : '이동 중';
    $('loc-k').textContent = (KM.all - me - he).toFixed(1) + 'km'; if ($('loc-s').textContent !== t) $('loc-s').textContent = t; $('loc').classList.toggle('still', n > 0); $('loc-h').style.left = he / KM.all * 100 + '%'; $('loc-m').style.left = (1 - me / KM.all) * 100 + '%';
}
const etaMin = () => Math.min(1430, BASE.last + 2 + G.pen);
function eta(bump) { const m = etaMin(); $('eta-a').textContent = `${m / 60 | 0}:${String(m % 60).padStart(2, '0')}`; $('eta-b').textContent = 1440 - m; if (bump) { $('eta').classList.remove('bump'); void $('eta').offsetWidth; $('eta').classList.add('bump'); } }
/* 이번 판의 대화 벌(0~4): 섞은 순서대로 하나씩, 다섯 벌을 다 볼 때까지 안 겹침. ?talk=1~5로 골라 보기 */
function dealTalk() {
    let n = +Q.get('talk') - 1; if (!(n >= 0 && n < 5)) { let left = []; const key = 'lastride_talk_v1'; try { left = JSON.parse(localStorage.getItem(key)) || []; } catch (e) {} const prev = left[0]; left = left.slice(1).filter(x => x >= 0 && x < 5);
        if (!left.length) { left = [0, 1, 2, 3, 4].map(x => [x === prev ? 1 : Math.random(), x]).sort((a, b) => a[0] - b[0]).map(a => a[1]); } n = left[0]; try { localStorage.setItem(key, JSON.stringify(left)); } catch (e) {} } // 맨 앞 = 지금 판
    L.deal(n);
}
const newGame = () => { G = { honest: 0, mom: 'call', route: 'home', item: '', pen: 0, crash: 0, chat: {} }; for (const k in L.oldChat) G.chat[k] = L.oldChat[k].map(([day, at, side, t, by]) => [t, side, { day, at, by }]); G.old = G.chat['♥'];
    const Y = L.yesterday; G.chat['♥'] = [...[...Y.before, ...Y.texts.map((e, i) => [`19:5${i + 1}`, 'he', e.text]), ['19:54', 'me', Y.arrive], ['19:54', 'he', Y.open]].map(([at, side, t]) => [t, side, { day: '어제', at }]), ...G.old]; }; // 어제 만난 이야기 + 그날 밤 문자

/* ───────── 시간: 게임 시간 기준으로 기다리기. 장면이 바뀌면 옛 이야기는 그대로 멈춤 ───────── */
const WNAMES = window.LRWarm ? ['esc', 'walk'] : []; let WM = null;                // 새 놀이 방식(?warm=1): 맨 아래에서 연결
const until = f => { const id = run; return new Promise(ok => S.wait.push([f, () => id === run && ok()])); };
const wait = sec => { const t = S.t + sec; return until(() => S.t >= t); };

/* ───────── 폰 ───────── */
let who = '♥', clock = '';
const TEAM = L.prologue.chatTitle, SIG = { yest: [4, 71], office: [4, 42], city: [4, 38], out: [3, 34], cross: [3, 31], bridge: [1, 27], shut: [2, 24], store: [2, 22], last: [1, 18], room: [1, 14], table: [2, 14] }; // 신호 칸·배터리: 밤이 깊을수록 줄어듦
const svgUrl = b => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 80 80'>${b}</svg>`)}")`;
const FACE = { // 프로필 사진: 사람 대신 물건
    '♥': svgUrl("<rect width='80' height='80' fill='#232d4a'/><circle cx='16' cy='16' r='2' fill='#fff'/><circle cx='62' cy='12' r='2' fill='#fff'/><circle cx='68' cy='38' r='1.6' fill='#fff'/><path d='M0 64q40-12 80 0v16H0z' fill='#dfe8f7'/><g fill='#c8483c'><path d='M14 32q0-12 11-12t11 12v24H14z'/><path d='M34 40q8-8 10 0t-10 12z'/></g><rect x='12' y='52' width='26' height='9' rx='4' fill='#fff'/><g fill='#3f6fb5'><path d='M46 36q0-12 11-12t11 12v24H46z'/></g><rect x='44' y='56' width='26' height='9' rx='4' fill='#fff'/>"),
    '엄마': svgUrl("<rect width='80' height='80' fill='#f0dcc0'/><path d='M0 58h80v22H0z' fill='#b98a5e'/><path d='M26 46h28l-4 24H30z' fill='#c2623f'/><path d='M40 48V28M40 44q-12-2-13-12M40 44q12-2 13-14' stroke='#5b8a4c' stroke-width='4' fill='none'/><g fill='#e4677a'><circle cx='40' cy='22' r='9'/><circle cx='26' cy='29' r='7'/><circle cx='54' cy='27' r='7'/></g><g fill='#ffd98a'><circle cx='40' cy='22' r='3'/><circle cx='26' cy='29' r='2.4'/><circle cx='54' cy='27' r='2.4'/></g>"),
    [TEAM]: svgUrl("<rect width='80' height='80' fill='#4a566e'/><path d='M20 26h40v28H20z' fill='#cfd8e8'/><path d='M34 54h12v8H34zM26 62h28v4H26z' fill='#9eabc2'/><path d='M26 46l8-8 6 5 12-11' stroke='#4b78b8' stroke-width='3' fill='none'/>"),
    '김부장': svgUrl("<rect width='80' height='80' fill='#2f5f52'/><path d='M0 54l26-26 16 16 12-10 26 22v24H0z' fill='#1c4238'/><path d='M26 28l7 7-7 4-6-4z' fill='#fff'/><circle cx='60' cy='18' r='7' fill='#ffd98a'/>"),
    '박대리': svgUrl("<rect width='80' height='80' fill='#d9c7ad'/><path d='M22 30h30v24q0 10-10 10H32q-10 0-10-10z' fill='#fff'/><path d='M52 36q12 0 10 10t-12 8' stroke='#fff' stroke-width='5' fill='none'/><path d='M30 24q-4-6 0-10M40 24q-4-6 0-10' stroke='#fff' stroke-width='3' fill='none'/>")
};
const face = (el, w) => { el.style.backgroundImage = FACE[w] || FACE['♥']; return el; };
const bat = n => { $('bat').textContent = n + '%'; $('bat').className = n <= 15 ? 'low' : ''; $('cell').firstChild.style.width = Math.max(6, n) + '%'; };
const stat = on => { $('stat').textContent = S && S.stat ? S.stat : on ? '입력 중…' : who === '♥' ? '활동 중' : ''; $('stat').className = on ? 'on' : ''; };
let day = '';
function thread(w) { who = w; $('who').textContent = w; face($('av'), w); $('phone').classList.toggle('mom', w === '엄마'); stat(0); fill(G.chat[w].slice(-12)); }
function fill(list) { $('chat').innerHTML = ''; day = ''; for (const [t, s, m] of list) bubble(t, s, m).parentNode.classList.add('old'); const me = $('chat').querySelectorAll('.me'); if (me.length) mark(me[me.length - 1], '읽음'); }
const chip = (t, c) => { const d = document.createElement('div'); d.className = c; d.textContent = t; $('chat').append(d); trim(); return d; };
const trim = () => { while ($('chat').children.length > 16) $('chat').firstChild.remove(); };
function mark(row, t) { row.t = t; row.lastChild.textContent = (t ? t + '\n' : '') + row.at; row.lastChild.classList.remove('hid'); }
function bubble(t, side, m = {}) { // 같은 사람이 같은 시각에 이어 보내면 프로필은 처음에만, 시각은 마지막에만
    const d = m.day || '오늘'; if (d !== day) chip(day = d, 'day');
    const at = m.at || clock, dots = side.includes('dots'), row = document.createElement('div'), p = document.createElement('p'), time = document.createElement('time'), q = $('chat').lastElementChild; row.className = side; row.at = at; row.by = m.by || ''; p.textContent = t; time.textContent = dots ? '' : at; if (m.pic) { const im = new Image(); im.src = m.pic; im.alt = t; p.textContent = ''; p.className = 'pic'; p.append(im); }
    if (m.by) { const b = document.createElement('small'); b.textContent = m.by; p.prepend(b); }
    const same = q && q.at === at && q.by === row.by && q.classList.contains(side.split(' ')[0]); if (!same) row.classList.add('first'); else if (!dots && !q.t) q.lastChild.classList.add('hid');
    if (side.startsWith('he')) { const a = document.createElement('i'); a.className = 'av'; row.append(face(a, m.by || who)); } row.append(p, time); $('chat').append(row); trim(); return p;
}
function say(t, side = 'he', w = who, pic) { const m = { at: clock }; if (pic) m.pic = pic; G.chat[w].push([t, side, m]); if (w === who) { dots(0); const p = bubble(t, side, m); if (side === 'me') sent(p.parentNode); } else noti(w, t); buzz(); side === 'me' ? A.send() : A.msg(); }
function sent(row) { // 보내는 중(신호가 약할수록 오래) → 전송됨 → 읽음
    for (const r of $('chat').querySelectorAll('.me')) if (r !== row && r.t) mark(r, ''); const n = SIG[S.name][0]; mark(row, '보내는 중'); wait(n < 2 ? 1.5 : n < 4 ? .6 : .25).then(() => { if (row.t === '보내는 중') mark(row, '전송됨'); return wait(.8); }).then(() => { if (row.t === '전송됨' && !S.unread) mark(row, '읽음'); });
}
function dots(on, fade) { stat(on); const o = $('chat').querySelector('.dots:not(.gone)'); if (on) { if (!o) { const p = bubble('', 'he dots'); p.innerHTML = '<i></i><i></i><i></i>'; } } else if (o) { if (fade && FREEZE == null) { o.classList.add('gone'); setTimeout(() => o.remove(), 500); } else o.remove(); } }
function noti(w, t) { const n = $('noti'), a = document.createElement('i'), d = document.createElement('div'), b = document.createElement('b'), c = document.createElement('time'); n.innerHTML = ''; a.className = 'av'; b.textContent = w; d.append(b, t); c.textContent = '지금'; n.append(face(a, w), d, c); n.classList.remove('on'); void n.offsetWidth; n.classList.add('on'); }
function buzz() { $('phone').classList.remove('buzz'); void $('phone').offsetWidth; $('phone').classList.add('buzz'); }
function callUi(w, incoming) { $('call-n').textContent = w; face($('call-av'), w); $('call').classList.toggle('in', !!incoming); $('call').classList.toggle('on', !!w); $('phone').classList.toggle('calling', !!w); }

/* 화면 자판: 두벌식. 글자가 ㅇ → 으 → 응 처럼 쌓이고 누른 자리가 밝아짐 */
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
const MIX = { ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅐ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅔ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ', ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ' }, SHIFT = { ㄲ: 'ㄱ', ㄸ: 'ㄷ', ㅃ: 'ㅂ', ㅆ: 'ㅅ', ㅉ: 'ㅈ', ㅒ: 'ㅐ', ㅖ: 'ㅔ', '?': '.', '!': '.', '…': '.' };
function strokes(ch) { // 한 글자 → [화면에 보일 글자, 누른 자판] 목록
    const c = ch.charCodeAt(0) - 0xac00; if (c < 0 || c > 11171) return [[ch, ch]];
    const l = c / 588 | 0, v = JUNG[(c % 588) / 28 | 0], t = c % 28, syl = (vv, tt) => String.fromCharCode(0xac00 + l * 588 + JUNG.indexOf(vv) * 28 + tt), out = [[CHO[l], CHO[l]]];
    [...(MIX[v] || v)].forEach((k, i) => out.push([syl(i ? v : k, 0), k])); if (t) [...(MIX[JONG[t]] || JONG[t])].forEach((k, i) => out.push([syl(v, i ? t : JONG.indexOf(k)), k])); return out;
}
const KEY = {}; for (const r of ['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ', '⇧ㅋㅌㅊㅍㅠㅜㅡ⌫', '①, .⏎']) { const d = document.createElement('div'); for (const k of r) { const i = document.createElement('i'); i.textContent = k === ' ' ? '한국어' : k === '①' ? '!#1' : k; if ('⇧⌫①⏎'.includes(k)) i.className = 'f'; if (k === ' ') i.className = 'sp'; KEY[k] = i; d.append(i); } $('kb').append(d); }
let hot = []; const press = k => { hot.forEach(e => e.classList.remove('hit')); hot = [KEY[SHIFT[k] || k], SHIFT[k] && KEY['⇧']].filter(Boolean); hot.forEach(e => e.classList.add('hit')); };
const kb = on => { $('phone').classList.toggle('kb', on); if (!on) press(''); }, setDraft = t => { $('draft').textContent = t; $('sendb').classList.toggle('on', !!t); };
{ // 손때·잔흠집: 한 번만 그림
    const c = document.createElement('canvas'); c.width = 276; c.height = 540; const g = c.getContext('2d'); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 9; i++) { g.save(); g.translate(40 + r() * 200, 200 + r() * 320); g.rotate(-.5 + r()); g.scale(1, 1.4); for (let k = 2; k < 15; k += 1.7) { g.strokeStyle = `rgba(205,220,250,${.05 + r() * .06})`; g.lineWidth = .8; g.beginPath(); g.ellipse(0, k * .3, k, k, 0, r() * 2, 3 + r() * 3); g.stroke(); } g.restore(); }
    for (let i = 0; i < 14; i++) { const x = r() * 276, y = r() * 540; g.strokeStyle = `rgba(230,238,255,${.05 + r() * .12})`; g.lineWidth = .6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 40 - 20, y + r() * 26); g.stroke(); }
    $('glass').style.setProperty('--smudge', `url(${c.toDataURL()})`); document.querySelectorAll('.av[data-w]').forEach(e => face(e, e.dataset.w));
}
const phoneUp = on => $('phone').classList.toggle('up', on);

/* 긴급재난문자: 경보음 + 폰을 덮는 창. sec이 없으면 [확인]을 눌러야 닫힘 */
async function disaster(k, sec) {
    const e = L.alerts[k], id = run; $('ea-by').textContent = `[${e.by}]`; $('ea-lv').textContent = e.level; $('ea-t').textContent = e.text; $('noti').classList.remove('on'); $('ea').classList.add('on'); A.ea(); for (const w of [0, .8, 1.6]) wait(w).then(buzz);
    if (sec) await wait(sec); else await new Promise(ok => { const done = () => { if (id === run && $('ea').classList.contains('on')) ok(); }; $('ea-ok').onclick = done; S.pick = done; if (AUTO >= 0) wait(2.5).then(done); });
    $('ea').classList.remove('on'); await wait(.5);
}
async function blackout() { S.dark = 1; A.blackout(); await wait(2.2); }        // 다리에서 강가 아파트 불이 한꺼번에 나감. 그 뒤로 끝까지 정전(신호등도 꺼짐)

/* 자막: radio 라디오 · say 통화 · think 속마음 */
let subN = 0;
function sub(t, kind = 'radio', sec = 0) { const n = ++subN; if (t) { const el = $('sub'), w = kind === 'say' && /^(.+?)  (?=\S)/.exec(t); el.textContent = w ? t.slice(w[0].length) : t; if (w) { const i = document.createElement('i'); i.textContent = w[1]; el.prepend(i, '  '); } el.className = kind; } /* 말하는 사람 이름은 흐리게: '그  그런 말 하지 마'가 '그 그런'으로 안 읽히게 */ $('sub').classList.toggle('on', !!t); if (t && sec) wait(sec).then(() => n === subN && sub('')); }

/* 대본의 답장 묶음: 입력 중 → 문자 */
async function replies(list, w = who) {
    for (const r of list) {
        if (r.type === 'typing') { dots(1); await wait(r.dur / 1000 * 0.8); }
        else if (r.type === 'typingGhost') { dots(1); await wait(r.dur / 1000 * 0.8); dots(0, 1); await wait(1.2); }
        else { dots(1); await wait(0.5 + (r.delay || 900) / 1000 * 0.9); say(r.text, 'he', w); }
    }
}
/* 폰 답장 칸에서 고르기 → 고른 칸 돌려줌 */
function pickReply(opts) {
    return new Promise(ok => { const id = run; $('reply').classList.add('on'); kb(false); setDraft(''); $('opts').innerHTML = '';
        const done = i => { if (id !== run || !$('opts').children.length) return; $('opts').innerHTML = ''; ok(opts[i]); };
        opts.forEach((o, i) => { const b = document.createElement('button'); b.textContent = o.label; b.onclick = () => done(i); $('opts').append(b); });
        S.pick = done; if (AUTO >= 0) done(Math.min(AUTO, opts.length - 1)); });
}
async function type(t, hesitate) { // 글자가 하나씩 써짐. 솔직한 말은 다 쓰고 망설이다 지웠다 다시 씀
    const n = [...t].length, add = async (from, sec) => { for (let k = from; k < n; k++) { A.key(); for (const [c, key] of strokes(t[k])) { setDraft(t.slice(0, k) + c); press(key); await wait(sec); } } };
    kb(true); await wait(0.35); await add(0, 0.042); if (hesitate) { press(''); await wait(hesitate / 1000); for (let k = n - 1; k >= 0; k--) { setDraft(t.slice(0, k)); press('⌫'); A.key(); await wait(0.045); } press(''); await wait(0.8); await add(0, 0.06); }
    press(''); await wait(0.45); $('sendb').classList.add('hit'); await wait(0.12); $('sendb').classList.remove('hit'); setDraft(''); $('reply').classList.remove('on'); kb(false);
}
const send = async (t, hes) => { $('reply').classList.add('on'); await type(t, hes); say(t, 'me'); await wait(0.8); };

/* 3D 속 물건을 직접 누르기: spots = [{ key, label }] */
function pickSpot(spots, onHot) {
    return new Promise(ok => { const id = run, box = $('spots'); box.innerHTML = '';
        const done = i => { if (id !== run || !box.children.length) return; box.innerHTML = ''; document.body.classList.remove('spot'); ok(spots[i]); };
        spots.forEach((s, i) => { const b = document.createElement('button'), e = document.createElement('span'); e.textContent = s.label; b.append(e); b.dataset.k = s.key; b.onclick = () => done(i); if (onHot) { b.onpointerenter = b.onfocus = () => onHot(s.key); b.onpointerleave = b.onblur = () => onHot(-1); } box.append(b); });
        S.pick = done; document.body.classList.add('spot'); placeSpots(); if (AUTO >= 0) done(Math.min(AUTO, spots.length - 1)); });
}
function placeSpots() { for (const b of $('spots').children) { const k = b.dataset.k, r = V.spotOf(isNaN(k) ? k : +k); b.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`; } }

/* ───────── 장면 ───────── */
const DRIVE = {
    yest: () => [[1, 92], [0, 142], [2, 144]].map(([lane, d], i) => ({ x: LANES[lane], lane, d, v: 6.5, v0: 6.5, id: 3 + i * 5 })), // 천천히 가는 차 셋: 옆으로 옮겨야 앞질러 감
    office: [], shut: [], room: [], table: [],
    city: () => traffic(),
    out: () => stalled(10),
    cross: [], store: [], last: [],
    bridge: () => stalled(13, 42, 3)
};
/* 1 시내 = 퇴근길 정체. 차들이 줄(row)을 지어 천천히 가고, 줄마다 빈 차로가 하나 이상.
   앞줄의 어느 빈 차로에 있었든 옆으로 한 칸이면 다음 빈 차로에 닿게 짜서, 억울하게 막히는 일이 없음 */
const FLOW = 8, ROW = 19;
const openOf = (cars, row) => [0, 1, 2, 3].filter(l => !cars.some(c => c.row === row && c.lane === l && !c.hit));
const reach = (from, to) => from.every(a => to.some(b => Math.abs(a - b) <= 1));
function rows(n, one, put) { // one(row) = 빈 차로가 하나뿐일 확률
    let open = [1];
    for (let row = 0; row < n; row++) {
        const want = row < 2 ? 2 : Math.random() < one(row) ? 1 : 2, all = []; // want = 빈 차로 수
        for (let m = 1; m < 15; m++) { const o = [0, 1, 2, 3].filter(l => m >> l & 1); if (reach(open, o)) all.push([o, Math.abs(o.length - want) * 3 + open.filter(l => o.includes(l)).length * 1.1 + Math.random() * 1.4]); }
        open = all.sort((a, b) => a[1] - b[1])[0][0]; for (const l of [0, 1, 2, 3]) if (!open.includes(l)) put(row, l);
    }
}
function traffic() {
    const cars = []; let id = Math.random() * 24 | 0;
    rows(11, r => Math.min(.62, .15 + r * .07), (row, l) => cars.push({ x: LANES[l], lane: l, row, d: 46 + row * ROW + (Math.random() - .5) * 4, v: FLOW, v0: FLOW, id: id++ % 24 }));
    return cars;
}
/* 2 외곽 = 눈보라 속에 버려진 차들. 비상등이 먼저 보이고, 뒤로 갈수록 미등만 희미한 차(dim)가 섞임 */
function stalled(n, gap = 33, dimAt = 4) {
    const cars = []; let id = Math.random() * 16 | 0;
    const turn = () => { const k = Math.random(), s = Math.random() < .5 ? -1 : 1; return k < .5 ? s * Math.random() * .3 : k < .87 ? s * (.35 + Math.random() * .55) : Math.PI + s * Math.random() * .5; }; // 반듯이 · 비스듬히 · 돌아 버려 앞을 보이는 차
    rows(n, r => Math.min(.6, .12 + r * .06), (row, l) => cars.push({ x: LANES[l] + (Math.random() - .5) * .9, lane: l, row, d: 62 + row * gap + (Math.random() - .5) * 11, r: turn(), v: 0, haz: 1, dim: row >= dimAt && Math.random() < .35 ? 1 : 0, id: id++ }));
    return cars;
}
/* 3 다리 = 얼음 + 꺼지는 가로등. 40m마다 선 가로등이 내가 다가가면 파직거리다 하나씩 꺼지고, 끝으로 갈수록 저 앞까지 다 꺼져 있음 */
function lampsOut() {
    if (!S.lead) { S.lead = []; S.lamT = []; for (let k = 0; k < 40; k++) S.lead.push(k < 3 ? -99 : k < 9 ? (Math.random() < .2 ? -99 : 30 + Math.random() * 60 + (k - 3) * 9) : 110 + (k - 9) * 45); S.lm = new Array(12).fill(1); }
    const D = S.d - S.k0 * 40, k0 = Math.floor(D / 40), kb = Math.ceil(D / 40), lit = k => { if (k < 0) return 1; if (S.lamT[k] == null && D > k * 40 - S.lead[k]) { S.lamT[k] = S.t; const g = Math.abs(k * 40 - D); if (g < 130) A.lamp(1 - g / 170); } const q = S.lamT[k] == null ? -1 : S.t - S.lamT[k]; return q < 0 ? 1 : q > .75 ? 0 : Math.sin(q * 41) * Math.sin(q * 17 + 1) > .05 ? 1 - q * .6 : .06; };
    S.lb = S.lb || new Array(12).fill(1); for (let i = 0; i < 12; i++) { S.lm[i] = lit(k0 + i); S.lb[i] = lit(kb - i); } // lb = 룸미러에 비친, 지나온 가로등
}
/* 눈보라 세기 0~1: 5초쯤 뒤부터 몰아쳤다 잦아들었다. 신호 앞에선 잦아들어 신호등이 보임 */
const gustAt = () => { const t = T() - 4, w = t < 0 ? 0 : Math.pow(.5 - .5 * Math.cos(t / 10.5 * 6.283), .8), k = Math.min(1, Math.max(0, (S.stop - S.d - 25) / 60)); return (.30 + .70 * w * Math.min(1, t / 6 + .3)) * (.45 + .55 * k); };
/* 끼어들기(깜빡이 1초 → 내 앞으로)와 갑자기 서는 앞차. 피할 옆 차로가 있을 때만 일어남 */
function jam(dt) {
    for (const c of S.cars) { if (c.hit) { c.sig = 0; continue; }
        if (c.sig) { c.st += dt; if (c.st > 1) { const tx = LANES[c.lane], x0 = c.x; c.x += Math.sign(tx - c.x) * Math.min(Math.abs(tx - c.x), dt * 3.6 * Math.min(1, (c.st - 1) * 3, .25 + Math.abs(tx - c.x))); c.r = -(c.x - x0) / dt / 13; if (Math.abs(tx - c.x) < .02) { c.sig = 0; c.r = 0; } } }
        if (c.slam) { c.slam = Math.max(0, c.slam - dt); } }
    if (S.t < S.evT || S.v < 9 || S.stop - S.d < 95) return;
    const free = (l, a, b, me) => !S.cars.some(o => o !== me && Math.abs(o.x - LANES[l]) < 2.2 && o.d - S.d > a && o.d - S.d < b), near = [S.lane - 1, S.lane + 1].filter(l => l >= 0 && l <= 3);
    const ok = c => { const g = c.d - S.d; if (c.hit || c.sig || c.slam || g < 20 || g > 36) return 0; const cut = near.includes(c.lane); if (!cut && (c.lane !== S.lane || g < 24 || g > 34)) return 0;
        if (cut && !free(S.lane, -4, g + 9, c)) return 0; const was = c.lane; c.lane = S.lane; const o = openOf(S.cars, c.row).filter(l => near.includes(l) && free(l, cut ? 1 : -7, g + 12, l === was ? c : null)), nx = openOf(S.cars, c.row + 1); c.lane = was; return o.some(l => reach([l], nx)) ? (cut ? 2 : 1) : 0; };
    let list = S.cars.map(c => [c, ok(c)]).filter(a => a[1]); if (list.some(a => a[1] === 2)) list = list.filter(a => a[1] === 2); else if (S.t < S.evT + 2) return; /* 끼어들기를 먼저 기다려 봄 */ if (!list.length) return; const [c, k] = list[Math.random() * list.length | 0];
    if (k === 2) { c.sig = Math.sign(S.lane - c.lane); c.st = 0; c.lane = S.lane; } else c.slam = 1.5; S.evT = S.t + 2.5 + Math.random() * 3;
}
async function fade(on, white) { $('fade').classList.toggle('white', white === true); $('fade').classList.toggle('warm', white === 'warm'); $('fade').classList.toggle('on', on); await wait(on ? 1.1 : 0.4); }

/* 길 배치(m). 시내부터 마지막 길까지 한 길로 이어져 있고, S.d는 끝까지 계속 늘어남.
   TAKE = 그 장면이 시작하고 멈출 곳까지 · JOIN = [멈춘 곳 → 다음 장면 시작, 멈춘 곳 → 풍경이 바뀌는 곳(0이면 같은 풍경)] */
const ROAD = ['city', 'out', 'cross', 'bridge', 'shut', 'store', 'last'], TAKE = { yest: 350, city: 620, out: 420, cross: 75, bridge: 620, shut: 170, store: 170, get last() { return G.route === 'shelter' ? LONG * 0.75 : LONG * 1.12; } }, JOIN = { city: [200, 150], out: [110, 0], cross: [200, 110], bridge: [60, 90], shut: [40, 0], store: [30, 45] };
const FAST = { city: 16, cross: 15.5, bridge: 13, shut: 10, store: 9 }, EASE = { store: 170, last: 85 }; // 이어지는 길의 빠르기 · 하늘과 안개가 다 바뀌는 거리(적지 않으면 다음 장면 시작 + 30m)
const nextOf = n => n === 'bridge' ? (G.route === 'shelter' ? 'shut' : 'store') : n === 'shut' ? 'store' : ORDER[ORDER.indexOf(n) + 1];
/* 계기판의 바깥 온도: 18:10 -12° → 23:12 -40° */
const cold = m => Math.round(-12 - 28 * Math.min(1, Math.max(0, (m - 1090) / 302)));
const T = () => S.t - S.t0, P = () => (S.d - S.d0) / (S.stop - S.d0);          // 이 장면에서 지난 시간 · 달린 비율
const carsOf = (n, at) => (typeof DRIVE[n] === 'function' ? DRIVE[n]() : DRIVE[n]).map(c => ({ ...c, d: c.d + at, ph: Math.random() * 6.3, bs: 4.5 + Math.random() * 1.5 }));
function layout(name, at) { // 이 장면이 시작하는 자리(at)에서 멈출 곳·앞에 보일 것을 놓음
    S.d0 = at; S.t0 = S.t; S.stop = S.stopZ = at + TAKE[name]; const [gap, seam] = JOIN[name] || [0, 0], next = nextOf(name), M = S.mk;
    if (name === 'cross') M.gate = S.stop + 23; if (name === 'out') M.gate = S.stop + gap + TAKE.cross + 23; const put = (n, stop) => { if (n === 'shut') M.shut = stop + 12; if (n === 'store') M.shop = stop + 11; if (n === 'last' || n === 'yest') M.home = stop + 27; if (n === 'last' && G.route === 'shelter') M.wall = stop - TAKE.last + 172; };
    if (name === 'yest') S.segs = [{ name: 'city', from: -1e6, to: S.stop + 8 }, { name: 'last', from: S.stop + 8, to: 1e6 }];
    put(name, S.stop); if (next && TAKE[next]) put(next, S.stop + gap + TAKE[next]);
    const g = S.segs[S.segs.length - 1]; if (g && g.name !== name && name !== 'yest') g.name = name; if (!g) S.segs.push({ name, from: -1e6, to: 1e6 }); if (seam) { S.segs[S.segs.length - 1].to = S.stop + seam; S.segs.push({ name: next, from: S.stop + seam, to: 1e6 }); }
    S.noHome = G.route === 'shelter'; V.fall.plan(S, name); if (['bridge', 'shut'].includes(name)) V.prep({ shop: 1, parents: G.route === 'parents' });
}
function setup(name) { // 폰·차선·신호
    S.signal = ['city', 'out', 'bridge'].includes(name); S.slide = name === 'bridge' ? 1 : 0; S.top = name === 'last' ? 9 : 13; S.go = 0; S.thru = name === 'bridge' && G.route === 'shelter'; /* 대피소로 갈 땐 다리에서 안 멈춤(정전으로 신호등도 꺼짐) */ S.evT = S.t + 6; if (name === 'bridge') S.k0 = Math.ceil(S.d0 / 40);
    if (name === 'cross') S.lane = 1; if (name === 'store') S.lane = 3; if (name === 'shut') S.lane = 0; if (name === 'last') S.lane = 1;
    bat(SIG[name][1]); $('sig').dataset.n = SIG[name][0]; $('spots').innerHTML = ''; document.body.classList.remove('spot'); $('opts').innerHTML = ''; setDraft(''); $('sendb').classList.remove('ask'); $('reply').classList.remove('on'); $('hint').classList.toggle('off', !S.signal || !!G.told);
    document.querySelectorAll('[data-scene]').forEach(b => b.classList.toggle('sel', b.dataset.scene === name));
    $('phone').classList.toggle('nav', ['city', 'out', 'cross'].includes(name) || (['bridge', 'store', 'last'].includes(name) && G.route !== 'shelter')); $('phone').classList.toggle('loc', G.route === 'shelter' && name !== 'cross' && ROAD.indexOf(name) > 2); $('eta').classList.remove('bump'); eta(); A.scene(name); wait(7).then(() => { if (S.signal) { G.told = 1; $('hint').classList.add('off'); } });
}
async function start(name) { // 처음부터 새로 엶(단추·프롤로그·엔딩)
    run++; const road = ROAD.includes(name) || name === 'yest' || WNAMES.includes(name), still = !road;
    S = { name, road, t: 0, t0: 0, d: 0, d0: 0, v: still ? 0 : name === 'shut' || name === 'store' ? 8 : 13, top: 13, x: -2, lane: 1, vx: 0, off: 0.02, red: 0, shake: 0, safe: 0, brk: 0, j: 0, jv: 0, k: 0, kv: 0, yaw: 0, pitch: 0, stop: 0, stopZ: 0, wait: [], evT: 6, cars: [], segs: [], mk: {}, bl: null };
    if (['shut', 'store', 'last'].includes(name)) { S.dark = 9; S.off = 1.02; S.lm = new Array(12).fill(0); S.lb = new Array(12).fill(0); } // 다리에서 정전된 뒤
    if (name === 'yest') { G.now = G.chat['♥']; G.chat['♥'] = L.yesterday.before.map(([at, side, t]) => [t, side, { at }]); S.free = 1; S.cd = 1; } else if (G.now) { G.chat['♥'] = G.now; G.now = 0; }
    $('when').classList.remove('on'); document.body.classList.toggle('yest', name === 'yest'); $('fade').classList.remove('warm');
    const fast = (name === 'office' && G.fast) || (name === 'yest' && FREEZE == null); if (fast) $('fade').classList.add('on');
    document.body.classList.toggle('office', name === 'office'); document.body.classList.toggle('room', name === 'room' || name === 'table'); $('phone').style.translate = ''; $('quote').className = ''; $('title').classList.remove('on'); $('quote').innerHTML = ''; $('line').classList.remove('on'); $('phone').classList.remove('dead'); $('lock').classList.remove('on'); kb(false); callUi(''); $('end').className = ''; $('next').classList.remove('on'); $('fade').classList.remove('slow'); document.body.classList.remove('ended'); $('end').querySelector('p').textContent = '여기서 엔딩으로 이어져요';
    $('noti').classList.remove('on'); $('ea').classList.remove('on'); phoneUp(false); sub(''); thread('♥');
    V.setScene(name, { parents: name === 'cross' || name === 'out' ? G.mom === 'call' : G.route === 'parents', item: G.item, end: G.honest >= 2 ? 1 : 2, clock: G.arr, lost: G.route === 'shelter' });
    if (!G.goAt) G.goAt = BASE.cross; if (road) V.paper(hhmm(shutAt()));
    document.body.classList.toggle('walk', name === 'walk'); if (WNAMES.includes(name)) WM.layout(name); else if (road) { layout(name, 0); S.cars = carsOf(name, 0); if (name === 'store') S.x = 6; if (name === 'shut') S.x = -6; } setup(name); if (name !== 'room' && name !== 'table' && !fast) fade(false);
    play(name);
}
async function play(name) {
    for (;;) {
        if (WNAMES.includes(name)) return WM.scene[name]();
        await SCENE[name](); const next = nextOf(name);
        if (name === 'last' && G.route === 'home') return start('room'); if (name === 'last' && G.route === 'parents') return start('table');
        if (['last', 'room', 'table'].includes(name)) { $('end').classList.add('on'); return; }
        if (!ROAD.includes(name)) { await fade(true); return start(next); }
        depart(name, next); await until(() => S.d >= S.nd); arrive(next); name = next;                   // 화면을 한 번도 끄지 않고 다음 장면으로
    }
}
function depart(name, next) { // 초록불: 그대로 출발. 풍경은 앞에서 다가오고, 시계는 달리는 동안 빠르게 넘어감
    S.go = 1; S.nd = S.stop + JOIN[name][0]; if (FAST[name]) S.top = FAST[name]; S.bl = { from: name, to: next, a: Math.max(S.stop, S.d), b: EASE[next] ? S.stop + EASE[next] : S.nd + 30 }; S.lapse = { m: mins(), to: BASE[next] + G.pen, a: S.d, b: S.nd };
    for (const c of S.cars) { c.row = null; c.sig = c.slam = 0; if (c.v0 && !c.hit) { c.out = 1; c.v0 = c.d > S.d ? 23 : 7; } } S.cars.push(...carsOf(next, S.nd)); // 같이 기다리던 차는 먼저 떠나고, 다음 구간의 차는 저 앞에 이미 서 있음
    if (name === 'out') V.prep({ sign: 1, parents: G.mom === 'call' }); if (name === 'cross') S.lane = { shelter: 0, home: 1, parents: 3 }[G.route];
}
function arrive(name) { S.name = name; S.lapse = null; S.dodge = 0; layout(name, S.nd); V.enter(name, S.noHome); if (who !== '♥') thread('♥'); phoneUp(false); setup(name); }
const mins = () => { const L2 = S.lapse, m = S.name === 'room' ? G.arr + (S.skip || 0) : BASE[S.name] + G.pen + Math.min(S.name === 'last' && !S.noHome ? 2 : 99, Math.floor(T() / (S.name === 'last' ? 18 : 12))) + (S.skip || 0); return Math.min(1439, L2 ? Math.max(L2.m, Math.round(L2.m + (L2.to - L2.m) * Math.min(1, (S.d - L2.a) / (L2.b - L2.a)))) : m); };
async function events(list, span = 0.92) { // at = 이 구간을 달린 비율
    for (const e of [...list].sort((a, b) => a.at - b.at)) {
        await until(() => P() >= e.at * span);
        if (e.kind === 'radio') { sub(e.text, 'radio', 5); A.radio(5); if (e.staticFx) { A.cut(); wait(3.6).then(A.cut); } else A.alert(); } else if (e.kind === 'msg') say(e.text, 'he', e.who);
        else if (e.kind === 'missed') noti('엄마', '부재중 전화' + ((G.miss = (G.miss || 0) + 1) % 2 ? '' : ' 2통')), buzz(), A.msg();
        else if (e.kind === 'typingGhost') { dots(1); await wait(e.dur / 1000); dots(0, 1); }
    }
}
const stopped = async () => { await until(() => S.v < 0.05 && S.stop - S.d < 1); await wait(0.6); phoneUp(true); sub(''); await wait(1.2); };
const leave = async () => { await wait(1.2); phoneUp(false); $('noti').classList.remove('on'); await wait(.3); };
const parked = async () => { await until(() => S.v < 0.05 && S.stop - S.d < 1); await wait(0.6); };
async function answer(ch) {
    const o = await pickReply(ch.options), h = o.honest || 0; G.honest += h; if (ch.id === 'choice4') G.plan = o.id; await send(o.label, o.hesitate);
    await replies(o.replies || [...o.repliesBase, ...(G.honest >= 2 ? o.repliesHonest2 : o.repliesHonest1)]);
}
const day2 = async t => { $('when').textContent = t; $('when').classList.add('on'); await wait(2.2); $('when').classList.remove('on'); await wait(.7); };
const SCENE = {
    async yest() { // 어제: 아무 일 없던 저녁. 차선 옮기기를 배우고, 집 앞에서 '다 왔어'를 직접 보냄(마지막에 다른 뜻으로 돌아올 말)
        const Y = L.yesterday; if (FREEZE == null) { await day2(Y.card); fade(false); } events(Y.texts, 1);
        until(() => S.held > 1.6).then(() => { if (!G.told) $('hint').classList.remove('off'); }); until(() => S.lane !== 1).then(() => { G.told = 1; $('hint').classList.add('off'); });
        await until(() => S.stop - S.d < 62); S.free = 0; S.lane = 1; $('hint').classList.add('off'); await until(() => S.v < .05 && S.stop - S.d < 1); await wait(.3); phoneUp(true); await wait(.8);
        const o = await pickReply([{ label: Y.arrive }]); await send(o.label); await replies([{ type: 'msg', text: Y.open, delay: 500 }]); await wait(1.5); phoneUp(false); S.doorTo = 1; S.dead = 1; A.engineOff(); await wait(2);
        await pickSpot([{ key: 'front', label: Y.door }]); A.enter(); await wait(2.6); S.openTo = 1; await wait(1.1); sub('그  ' + Y.hello, 'say'); await wait(1.7); await fade(true, 'warm'); await wait(.5); sub(''); await wait(.6);
        $('fade').classList.remove('warm'); A.hush(); await wait(1.5); for (const [w, t] of Y.bye) { sub(`${w}  ${t}`, 'say'); await wait(1.8); } sub(''); await wait(1.3); await day2(Y.today);
    },
    async office() { // 프롤로그: TV → 김부장이 지운 문자 → 그의 문자 → 불 끄고 나감 → 제목. 한 번 끝까지 본 사람은 제목부터
        const p = L.prologue, w = p.chatTitle; let del; const title = async () => { $('title').classList.add('on'); await wait(0.7); A.carDoor(); await wait(1); A.ignite(); await wait(2); $('title').classList.remove('on'); await wait(0.5); };
        if (G.fast) { S.dead = 1; G.chat['♥'].push([p.bfMsg.text, 'he', { at: '17:58' }], [p.meAuto, 'me', { at: '17:58' }]); await wait(.8); await title(); return; } S.dead = 1; await wait(1.3); A.alert();
        for (const n of p.news) { sub(n, 'radio'); await wait(1.7 + n.length * 0.062); } sub(''); thread(w); $('lock-t').textContent = clock; $('lock-n').innerHTML = '<div><small>긴급 알림</small></div>'; $('lock-n').firstChild.append(p.news[0].replace(/^기상청 긴급 발표 — /, '')); $('lock').classList.add('on'); S.lookTo = 1; phoneUp(true); buzz(); await wait(2.6); $('lock').classList.remove('on'); await wait(1);
        for (const e of p.chatEvents) {
            if (e.type === 'typing') { dots(1); await wait(e.dur / 1000); dots(0); }
            else if (e.type === 'delete') { await wait(e.delay / 1000); del.textContent = e.text; del.parentNode.classList.add('del'); await wait(0.8); }
            else { await wait(e.delay / 1000); del = bubble(e.text, 'he', { by: e.who }); buzz(); A.msg(); }
        }
        await wait(1.8); say(p.bfMsg.text, 'he', '♥'); await wait(1.5); $('noti').classList.remove('on'); thread('♥'); await wait(0.9); await send(p.meAuto); await wait(0.3); phoneUp(false); await wait(0.9);
        S.mon = 0; A.off(); await wait(1); S.lampOff = 1; A.off(); await wait(0.9); A.keys(); await wait(0.7); await fade(true);
        await title();
    },
    async city() { G.honest = 0; events(L.stages[1].events); await stopped(); await until(() => G.chat['♥'].some(m => m[0] === L.stages[1].events[4].text)); await wait(0.8); await answer(L.stages[1].choice); await leave(); },
    async out() {
        events(L.stages[2].events); await stopped(); await disaster('cold'); $('noti').classList.remove('on'); thread('엄마'); chip('부재중 전화 2통', 'miss'); await wait(0.6);
        const c = L.stages[2].choice, o = await pickReply(c.options); G.mom = o.mom; $('reply').classList.remove('on');
        if (o.mom === 'text') { await send(o.sendText); await replies(o.replies, '엄마'); }
        else if (o.mom === 'call') {
            callUi('엄마'); S.callT = 0; A.ring(); await wait(3.4); S.callT = S.t; A.pickup(); phoneUp(false);
            const talk = async list => { for (const l of list) { if (l.who === '침묵') { sub(''); await wait(2); continue; } sub(l.who === '생각' ? l.text : `${l.who}  ${l.text}`, l.who === '생각' ? 'think' : 'say'); await wait(1.5 + l.text.length * 0.075); } sub(''); };
            await talk(c.momCall.lines); phoneUp(true); const w = await pickReply(c.momCall.lastWords); $('reply').classList.remove('on'); phoneUp(false); G.love = w.momLove;
            await talk([{ who: '나', text: w.label }, ...w.replies]); A.hang(); callUi('');
        }
        await leave();
    },
    async cross() {
        sub(L.crossroad.radio, 'radio', 6); A.radio(6); A.alert(); await until(() => S.v < 0.05 && S.stop - S.d < 1); await wait(0.6); sub(''); phoneUp(true); await wait(1.2); await disaster('state'); phoneUp(false); await wait(0.9);
        const can = L.crossroad.options.filter(o => !o.requireMomCall || G.mom === 'call'), id = { shelter: 0, home: 1, parents: 2 };
        const s = await pickSpot(can.map(o => ({ key: id[o.id], label: o.label, o })), k => V.drawSign(G.mom === 'call', k)); V.drawSign(G.mom === 'call', s.key); G.route = s.o.id; A.sign();
        await wait(0.8); phoneUp(true); await wait(1); await send(s.o.sendText); if (G.route === 'shelter') { G.goAt = mins(); V.paper(hhmm(shutAt())); } await replies(s.o.replies); if (G.route === 'shelter') { await wait(.8); $('phone').classList.remove('nav'); $('phone').classList.add('loc'); buzz(); await wait(2.6); } await leave();
    },
    async bridge() {
        const b = L.stages[3], ro = b.routeEvents[G.route]; if (G.mom === 'ignore') L.stages[2].choice.ignoreFollowUp.forEach((m, i) => wait(1.5 + i * 2.5).then(() => say(m.text, 'he', '엄마')));
        const ch = G.route === 'parents' ? b.choiceParents : b.choice, last = ch.prompt; events([...b.radioEvents, ...ro.filter(e => e.text !== last)]); if (G.route === 'shelter') { until(() => P() > 0.61).then(() => sub(b.shutter.still, 'think', 3.6)); until(() => P() > 0.74).then(blackout).then(() => disaster('dark', 9)); await until(() => P() > 0.94); return; } // 다리를 건너면 시청 앞(shut)
        await until(() => S.v < 0.05 && S.stop - S.d < 1); await wait(0.8); await blackout(); phoneUp(true); sub(''); await wait(1); await disaster('dark'); await wait(1.2); await replies([...b.darkMsgs, { type: 'msg', text: last }]);
        await wait(0.6); await answer(ch); await leave();
    },
    async shut() { // 시청 앞: 내려진 셔터
        const b = L.stages[3], h = b.shutter; await parked(); await wait(1.2); await pickSpot([{ key: 'shut', label: h.knock }]); S.shake = .25; A.knock(); await wait(2.6); sub('안에서  ' + h.inside, 'say'); await wait(3.6); sub(''); await wait(.7);
        sub(h.thought.replace('{t}', hhmm(shutAt())), 'think'); await wait(3.8); sub(''); phoneUp(true); await wait(1);
        await send(b.shutter.meText); await replies(b.shutter.replies); await wait(0.6); await answer(b.choice); await wait(1.6); phoneUp(false); await wait(.9);
        sub(h.stuck.replace('{n}', long(stuckFor())), 'think'); await wait(3.4); sub(''); phoneUp(true); await wait(1); const o = await pickReply([{ label: h.go }]); await send(o.label); await replies(h.goReplies); await wait(1.6); phoneUp(false); await wait(1.2);
    },
    room: () => endingRoom(),
    table: () => endingTable(),
    async store() {
        await parked(); if (G.route === 'shelter') { sub(L.store.shelterThought, 'think', 2.8); await wait(3); } A.door(); S.zoomTo = 1; await wait(2.2); const list = G.route === 'parents' ? L.store.itemsParents : L.store.itemsDefault;
        const s = await pickSpot(list.map(o => ({ key: o.id, label: o.label }))); G.item = s.key === 'none' ? '' : s.key; if (G.item) { V.takeItem(G.item); A.take(); }
        await wait(0.9); if (G.item) sub(L.store.thought, 'think'); await wait(2.2); S.zoomTo = 0; await wait(2); sub('');
    },
    async last() {
        const b = L.stages[4], sh = G.route === 'shelter';
        if (G.jump) { G.jump = 0; S.v = S.top = 0; S.d = S.mk.wall - 4; S.warn = S.t - 9; $('phone').classList.remove('loc'); S.dead = 1; await wait(1); await ending3(); return; }
        events(b.routeEvents[G.route]);
        if (sh) for (const [z, h] of V.BANKS.slice(0, -1)) until(() => S.d > S.mk.wall - z - 3).then(() => { S.jv += 2 + h * 8; S.shake = Math.max(S.shake, .12 + h * .35); A.plow(.35 + h); }); // 점점 높아지는 눈 둔덕
        if (!sh) { // 캄캄한 길 끝에 촛불 켠 창 하나 → 그 불만 보고 달림 → 집 앞에서 시동을 끄고 창을 올려다봄
            until(() => P() > .36).then(async () => { S.lit = 1; await wait(1.8); sub(b.lightThought[G.route], 'think', 3.4); });
            await until(() => S.stop - S.d < 13); S.top = 0; await until(() => S.v < .3); S.v = 0; G.arr = etaMin(); await wait(1);
            if (G.route === 'parents') { const r = L.endings[4].arrive; $('noti').classList.remove('on'); thread('♥'); phoneUp(true); await wait(1); await pickReply([{ label: r.me }]); await send(r.me); await wait(.8); await replies([{ type: 'msg', text: r.he, delay: 1600 }]); await wait(2.4); phoneUp(false); await wait(.8); } // 어제는 '문 열어 놨어'였던 대답
            else { const Y = L.yesterday; $('noti').classList.remove('on'); thread('♥'); phoneUp(true); await wait(1); await pickReply([{ label: Y.arrive }]); await send(Y.arrive); await replies([{ type: 'msg', text: Y.open, delay: 900 }]); await wait(1.8); phoneUp(false); await wait(.8); } // 어제와 똑같은 두 마디
            S.dead = 1; S.beam = 0; A.engineOff(); await wait(6.4); if (G.route === 'home') await reunion(); A.hush(); await fade(true); return;
        }
        const at = m => until(() => S.d > S.mk.wall - m), h = b.shelterBreakdown; await at(150); S.warn = S.t; A.warn(); sub(h.warn, 'think', 3.2); await at(100); S.top = 6.5; await at(62); S.top = 4.8; sub(h.thought1, 'think', 5); await at(30); S.top = 3.6; await at(9.4); S.top = 0; S.dead = 1; A.stall(); await until(() => S.v < 0.1); S.v = 0; $('phone').classList.remove('loc'); sub(h.thought2, 'think'); await wait(3.6); sub(''); await ending3();
    }
};

/* ───────── 엔딩 ③ 닿지 않는 길: 멈춘 차 안에서 그대로 ───────── */
const ease = to => { Object.assign(S.eTo, to); };                              // 천천히 변하기
const jump = to => { Object.assign(S.eTo, to); Object.assign(S.e, to); };      // 어두워진 사이 시간이 흐름
const ok3 = l => (!l.ifItem || l.ifItem === G.item) && (l.ifHonestMin == null || G.honest >= l.ifHonestMin) && (l.ifHonestMax == null || G.honest <= l.ifHonestMax);
async function lines3(list) {
    for (const l of list.filter(ok3)) {
        if (l.calm != null) l.calm ? ease({ calm: 1 }) : ease({ calm: 0 });
        if (l.door) await tryDoor(); if (l.hold) { S.line = 0; sub(''); ease({ fr: .92, pi: .62, nt: .85, cab: .34 }); await wait(l.hold); continue; } // 대답이 없다: 바람만
        const k = l.who === '생각' ? 'think' : 'say'; sub(k === 'think' ? l.text : `${l.who}  ${l.text}`, k); await wait(1.7 + l.text.length * 0.085 + (l.calm ? 2.2 : 0)); sub(''); await wait(l.calm === 0 ? 2.6 : 0.55); if (l.door) { tw({ turn: 0 }, 2.2); await wait(2.3); }
    }
}
async function tryDoor() { // 고개를 왼쪽으로 돌려 직접 눌러 보는 차 문. 세 번 눌러도(또는 12초 지나도) 안 열림
    tw({ turn: 1 }, 1.9); await wait(2.2);
    return new Promise(ok => { const id = run, box = $('spots'), t0 = S.t; let n = 0, fin = 0; const done = () => { if (fin || id !== run) return; fin = 1; box.innerHTML = ''; document.body.classList.remove('spot'); wait(0.9).then(ok); };
        const b = document.createElement('button'), e = document.createElement('span'); e.textContent = L.doorLabel; b.append(e); b.dataset.k = 'door'; b.onclick = () => { if (S.t < (S.jamT || 0)) return; S.jamT = S.t + 0.5; S.shake = 0.35; S.pullT = S.t; A.jam(); if (++n >= 3) done(); }; S.pick = () => b.onclick();
        box.innerHTML = ''; box.append(b); document.body.classList.add('spot'); placeSpots(); until(() => S.t - t0 > 12).then(done); });
}
async function reunion() { // 창에서 현관으로. 어제는 한 번에 열린 문이 얼어서 안 열림 → 안에서 초가 내려오고 → 같이 엶. ③의 차 문과 같은 동작
    const R = L.reunion, press = async label => { await pickSpot([{ key: 'front', label }]); S.shake = .3; A.jam(); }; S.doorTo = 1; await wait(2.4);
    await press(R.open); await wait(.9); sub(R.frozen, 'think'); await wait(1.6); sub(''); await press(R.open); await wait(1.2); S.glowTo = 1; await wait(1.6);
    sub('그  ' + R.he, 'say'); await wait(2.4); sub(''); await wait(.3); await press(R.both); sub('그  ' + R.count, 'say'); await wait(1.5); sub(''); S.shake = .5; A.creak(); S.openTo = 1; await wait(2.8);
}
async function ending3() {
    const E = L.endings[3], [a, b, c] = E.cuts; S.e = { fr: .10, pi: .02, nt: .05, calm: 0, cab: .92 }; S.eTo = { ...S.e }; S.r = { turn: 0, white: 0 }; S.tw = {}; $('hint').classList.add('off');
    S.callT = 0; callUi('♥', 1); for (let i = 0; i < 2; i++) { buzz(); A.msg(); await wait(1.5); } const yes = $('call').querySelector('.yes'); yes.classList.add('hit'); await wait(.25); yes.classList.remove('hit'); callUi('');
    S.km = S.kmTo = 2.4; S.callT = S.t; S.callB = 0; S.line = 1; A.pickup(); $('line').classList.add('on'); await wait(1); ease({ fr: .24, pi: .08, nt: .2, cab: .8 });
    await lines3(a.lines); S.kmTo = 2.1; await wait(2.5); await fade(true);
    jump({ fr: .42, pi: .2, nt: .45, cab: .62 }); S.callT = S.t; S.callB = 26 * 60 + 40; S.skip = 22; S.km = 2.0; S.kmTo = 1.7; bat(9); await wait(1.2); await fade(false); await wait(1.4);
    await lines3(b.lines); await wait(2); await fade(true);
    jump({ fr: .56, pi: .3, nt: .62, cab: .5 }); S.callT = S.t; S.callB = 48 * 60 + 12; S.skip = 38; S.km = 1.25; S.kmTo = 1.2; bat(2); await wait(1.2); await fade(false); await wait(1.6);
    await lines3(c.lines); await wait(2); S.line = 0; A.hang(); S.callT = 0; await wait(3.2);
    phoneUp(true); await wait(1.4); noti('♥', E.last.he); buzz(); A.msg(); await wait(3.6); G.chat['♥'].push([E.last.he, 'he', { at: clock }]); $('noti').classList.remove('on'); $('line').classList.remove('on'); S.stat = E.last.stat; thread('♥'); await wait(2.2); // 지도는 1.2km 그대로인데 '다 왔어'
    S.unread = 1; await pickReply([{ label: E.last.me }]); await send(E.last.me, 1300); await wait(1.5); bat(1); await wait(7);                                        // '전송됨'에서 멈춤
    $('phone').classList.add('dead'); A.die(); ease({ fr: 1.1, pi: .85, nt: 1, cab: .08 }); await wait(5); await fade(true); await wait(0.8); A.hush(); await wait(2);
    await closing(E, 3);
}

/* ───────── 엔딩 ①·② 그의 방: 창가에 앉은 자리에서 그대로 ───────── */
const tw = (o, sec) => { for (const k in o) S.tw[k] = { a: S.r[k], b: o[k], t: S.t, s: sec }; };
const okItem = l => (!l.ifItem || l.ifItem === G.item) && (l.ifBrunch == null || l.ifBrunch === (G.plan === 'brunch'));
async function speak(l) { const k = l.who === '생각' || l.who === '지문' ? 'think' : 'say'; sub(k === 'think' ? l.text : `${l.who}  ${l.text}`, k); await wait(1.7 + l.text.length * 0.085); sub(''); await wait(0.6); }
async function draft(l) { // 보내지 못한 글. 그의 폰은 같은 대화를 그의 쪽에서 봄(말풍선 좌우가 바뀜)
    const he = l.draft === 'he'; thread('♥'); stat(0); $('stat').textContent = ''; bat(he ? 47 : SIG.room[1]);
    fill(G.chat['♥'].slice(-5).map(([t, s, m]) => [t, he ? (s === 'me' ? 'he' : 'me') : s, m])); chip(he ? '21:40 · 작성 중' : '작성 중', 'miss'); setDraft(he ? l.text : ''); $('reply').classList.add('on'); kb(true); phoneUp(true); await wait(1.4);
    if (!he) for (let i = 0; i < l.text.length; i++) { A.key(); for (const [c, key] of strokes(l.text[i])) { setDraft(l.text.slice(0, i) + c); press(key); await wait(0.2); } } press(''); await wait(he ? 5.2 : 1); if (!he) await trySend(l.text); phoneUp(false); await wait(1.1); kb(false);
}
function trySend(t) { // [보내기]를 직접 누름 → 신호가 없어 '보내지 못했어요'. 다시 눌러도 마찬가지라 단추는 꺼짐
    return new Promise(ok => { const id = run, b = $('sendb'), go = async () => { if (id !== run || !b.classList.contains('ask')) return; b.classList.remove('ask'); b.onclick = S.key = S.pick = null; b.classList.add('hit'); await wait(.15); b.classList.remove('hit'); setDraft(''); kb(false); $('reply').classList.remove('on'); $('sig').dataset.n = 0; const w = $('chat').querySelector('.miss'); if (w) w.remove();
            const row = bubble(t, 'me').parentNode; A.send(); mark(row, '보내는 중'); await wait(3.2); row.classList.add('fail'); mark(row, L.unsent.fail); buzz(); A.fail(); await wait(3.4); ok(); };
        b.classList.add('ask'); b.onclick = go; S.pick = S.key = go; if (AUTO >= 0) wait(1).then(go); });
}
/* 남은 시간만큼만 함께 할 일을 고름: 하나에 12분. 48분 = 셋, 13분 = 하나. 못 고른 것은 그대로 사라짐 */
async function together(n, home) {
    S.rm = {}; S.skip = 0; const H = L.together, one = n === 1, left = () => 1440 - G.arr - S.skip, items = [...H.items]; let more = Math.max(1, Math.min(3, Math.floor(left() / H.each)));
    const eye = { mit: one ? { yaw: .15, pitch: -.42, fwd: .34 } : { yaw: .42, pitch: -.40, fwd: .30 }, ramen: one ? { yaw: -.33, pitch: -.45, fwd: .42, zm: 10 } : { yaw: 0, pitch: -.46, fwd: .40, zm: 4 }, still: { yaw: -.02, pitch: -.02, fwd: .46 }, call: {} };
    tw(home, 3);
    for (;;) {
        sub(H.left.replace('{n}', left()), 'think clock'); await wait(1.4); const opts = items.map(o => ({ key: '@' + o.id, label: !one && o.label2 || o.label, o }));
        if (!more) { // 시간이 다 됨: 남은 일은 눌리지 않고 천천히 사라짐
            const box = $('spots'); box.innerHTML = ''; for (const o of opts) { const b = document.createElement('button'), e = document.createElement('span'); b.dataset.k = o.key; b.disabled = true; b.className = 'gone'; e.textContent = o.label; b.append(e); box.append(b); } document.body.classList.add('spot'); placeSpots(); await wait(3.6); box.innerHTML = ''; document.body.classList.remove('spot'); sub(''); await wait(.8); return; }
        const o = (await pickSpot(opts)).o; sub(''); items.splice(items.indexOf(o), 1); more--; S.did = (S.did || []).concat(o.id); tw(eye[o.id], 2.4);
        if (o.id === 'ramen') { if (one) { await wait(1.4); await fade(true); S.rm.ramen = 1; A.dish(); await wait(1); await fade(false); await wait(.8); } else { await wait(2); A.dish(); await wait(.8); } }
        else if (o.id === 'call') { thread('엄마'); callUi('엄마'); S.callT = 0; phoneUp(true); A.ring(); await wait(3.4); S.callT = S.t; A.pickup(); await wait(.8); phoneUp(false); await wait(.6); }
        else await wait(2.2);
        for (const l of o.lines.filter(l => (!l.end || l.end === n) && (!l.mom || l.mom === G.mom))) { if (l.hold) { await wait(l.hold); continue; } if (l.swap) { await fade(true); S.rm.swap = 1; A.take(); await wait(.9); await fade(false); await wait(.4); } await speak(l); }
        if (o.id === 'call') { G.love = true; A.hang(); await wait(1); callUi(''); thread('♥'); } else if (o.id === 'ramen') { A.dish(); await wait(1.2); }
        await wait(.8); await fade(true); S.skip += H.each; Object.assign(S.r, home, { zm: 0, fr: Math.min(.5, S.r.fr + .07), off: Math.min(.975, S.r.off + .008) }); S.tw = {}; await wait(1); await fade(false); await wait(.5);
    }
}
/* ① 유리에 입김: 꾹 누르는 동안 내 자리만 안 얾. 옆의 그의 자리가 먼저 얾. 아무 말도 없음 */
async function breathe() {
    const box = $('spots'), id = run, on = e => { if (e) e.preventDefault(); if (id !== run || !S.fog) return; S.br = 1; S.did2 = 1; b.classList.add('held'); }, off = () => { if (S.fog) S.br = 0; }, b = document.createElement('button'), e = document.createElement('span');
    S.fog = 1; S.br = 0; S.r.me = 0; tw({ him: 1 }, 3); tw({ yaw: 0, pitch: .035, fwd: .80, zm: 15 }, 6); await wait(4.6);
    box.innerHTML = ''; b.dataset.k = '@breath'; e.textContent = L.breath; b.append(e); b.onpointerdown = on; b.oncontextmenu = v => v.preventDefault(); b.onkeydown = v => { if (v.code === 'Space' || v.code === 'Enter') on(v); }; for (const k of ['pointerup', 'pointercancel', 'blur', 'keyup']) addEventListener(k, off); S.pick = () => on(); box.append(b); document.body.classList.add('spot'); placeSpots(); b.focus({ preventScroll: true }); if (AUTO >= 0) on();
    let him = 1; (async () => { while (S.fog) { if (him) A.breath(.7); await wait(1.7); if (S.br) A.breath(1); await wait(1.7); } })();   // 두 사람의 숨이 번갈아 들림
    const t0 = S.t; await until(() => S.did2 || S.t - t0 > 12); tw({ off: 1.01, fr: .84 }, 16); await wait(9); him = 0; tw({ him: 0 }, 6.5); await wait(8); tw({ heat: .55 }, 5); await wait(5.5);
    for (const k of ['pointerup', 'pointercancel', 'blur', 'keyup']) removeEventListener(k, off); box.innerHTML = ''; document.body.classList.remove('spot'); S.fog = S.br = 0;
}
async function endingRoom() {
    const n = G.honest >= 2 ? 1 : 2, E = L.endings[n], [a, b, c] = E.cuts; S.dead = 1; S.tw = {}; $('hint').classList.add('off');
    S.r = n === 1 ? { yaw: .04, pitch: -.29, fwd: .02, lamp: 1, heat: 1, fr: .08, him: 0, me: 0, zm: 0, tr: 0, phA: 0, phB: 0, off: .945, white: 0 } : { yaw: 0, pitch: -.25, fwd: .06, lamp: 1, heat: .6, fr: .16, him: 0, me: 0, zm: 0, tr: 0, phA: 0, phB: 0, off: .955, white: 0 };
    await fade(true); await wait(0.6); A.enter(); await wait(3.6); for (const l of a.lines) await speak(l); await wait(0.5); await fade(false); await wait(1.4);
    if (n === 1) {
        tw({ pitch: -.22, fwd: .12 }, 12); for (const l of b.lines.filter(okItem)) await speak(l); await wait(.6); await together(1, { yaw: -.06, pitch: -.24, fwd: .05 });
        tw({ yaw: 0, pitch: -.035, fwd: .62 }, 7); tw({ off: .985, fr: Math.max(.46, S.r.fr) }, 26); await wait(3.6);
        for (const l of c.lines) { if (l.dark) { await wait(1.6); tw({ off: .993, fr: .62 }, 9); } if (l.last) await wait(1.2); await speak(l); }
        await wait(1.2); await breathe();
    } else {
        const list = b.lines.filter(okItem), k = list.findIndex(l => l.trem); tw({ fwd: .14, off: .965, fr: .24 }, 24); for (const l of list.slice(0, k)) await speak(l); await wait(.6); await together(2, { yaw: .03, pitch: -.25, fwd: .04 });
        for (const l of list.slice(k)) { if (l.trem) { tw({ yaw: 0, pitch: -.40, fwd: .56 }, 4); tw({ tr: 1 }, 3); await wait(3.6); } await speak(l); }
        await wait(1); tw({ pitch: -.20, fwd: .02, tr: 0 }, 5); await wait(3.4); A.puff(); await wait(.25); tw({ lamp: 0 }, .22); await wait(1.1); A.puff(); await wait(.25); tw({ heat: 0 }, .22); await wait(2); tw({ phA: 1 }, .3); await wait(1.6);
        for (const l of c.lines) { if (l.draft === 'me') { tw({ phB: 1 }, .3); await wait(1); } if (l.draft) { await draft(l); if (l.draft === 'me') { await wait(.4); await speak({ who: '생각', text: L.unsent.thought }); await wait(1.2); } } else await speak(l); }
        await wait(1); tw({ phA: 0 }, .5); await wait(2.4); tw({ phB: 0 }, .5); tw({ off: 1.01 }, 3); await wait(3);
    }
    tw({ white: 1 }, 7); A.coda(); await wait(6.4); await fade(true, true); A.hush(); await wait(1.6);
    $('quote').classList.add('ink'); await closing(E, n, arrived());
}
const arrived = () => `${String(G.arr / 60 | 0).padStart(2, '0')}:${String(G.arr % 60).padStart(2, '0')} 도착 — 우리에게 남은 시간 ${1440 - G.arr}분`;
/* ───────── 엔딩 ④ 본가 식탁: 내 자리에서 그대로. 부모님은 목소리와 '어느새 놓인 것'으로만 ───────── */
async function endingTable() {
    const E = L.endings[4], [a, b] = E.cuts; S.dead = 1; S.tw = {}; $('hint').classList.add('off');
    S.r = { yaw: 0, pitch: -.40, fwd: .04, lamp: 1, heat: 0, fr: .08, him: 0, me: 0, zm: 0, tr: 0, phA: 0, phB: 0, off: .78, white: 0, egg: 0, peel: 0 }; const home = { yaw: 0, pitch: -.42, fwd: .10 };
    await fade(true); await wait(0.6); A.enter(); await wait(3.6); for (const l of a.lines) await speak(l); await wait(0.5); await fade(false); A.dish(); await wait(1.8);
    const list = b.lines.filter(l => okItem(l) && (!l.ifMomLove || G.love)), voice = list.filter(l => !l.who.startsWith('📱')), msgs = list.filter(l => l.who === '📱 ♥'), mine = list.filter(l => l.who === '📱 나');
    tw({ fwd: .10 }, 14); tw({ off: .93 }, 40);
    for (const l of voice) { if (l.look) { tw({ yaw: -.62, pitch: -.16 }, 2.6); await wait(1.6); } await speak(l); if (l.look) { S.r.peel = 1; delete S.tw.peel; await wait(0.4); tw({ yaw: .10, pitch: -.44, fwd: .10 }, 2.8); await wait(2.6); A.dish(); } }
    await wait(1.2); tw({ yaw: 0 }, 3); thread('♥'); tw({ phA: 1 }, .3); buzz(); A.msg(); await wait(1.8); phoneUp(true); await wait(1);
    for (const [i, m] of msgs.entries()) { dots(1); await wait(1.5 + Math.min(2, i) * 0.5); say(m.text, 'he', who, m.pic); await wait(m.pic ? 4 : 1.2); if (m.window) { await wait(1); const tall = innerWidth < innerHeight; if (tall) phoneUp(false); tw({ yaw: cam0(), pitch: .045, fwd: .42 }, 4.5); tw({ off: 1.01 }, 7); await wait(8.5); S.r.egg = 1; if (tall) { phoneUp(true); await wait(1); } } else await wait(1.2); }
    for (const m of mine) { await wait(1); await send(m.text, true); } await wait(2); phoneUp(false); $('reply').classList.remove('on'); tw({ phA: 0 }, 1.5); await wait(1.4);
    tw({ yaw: .06, pitch: -.60, fwd: .24 }, 5); await wait(2.4); A.dish(); await wait(6);                                    // 내 밥에 계란말이가 하나 더
    tw({ lamp: .30 }, .12); await wait(.3); tw({ lamp: .8 }, .1); await wait(.18); tw({ lamp: .35 }, .1); await wait(.5); tw({ lamp: 1 }, .5); await wait(2);  // 랜턴 불이 잦아들었다가 돌아옴
    tw({ yaw: 0, pitch: -.20, fwd: .02 }, 7); tw({ fr: .5 }, 6); await wait(4); tw({ white: 1 }, 7); A.coda(); await wait(6.4); await fade(true, true); A.hush(); await wait(1.6);
    $('quote').classList.add('ink'); await closing(E, 4, arrived());
}
const cam0 = () => innerWidth > innerHeight ? -.10 : 0;                         // 가로 화면은 폰에 가리지 않게 살짝 비켜 봄
async function closing(E, n, extra) { // 마지막 문장 → 까만 화면에 음악만 6초 → 맺음말 한 줄 → 누르면 그때 엔딩 이름·코인·힌트
    LINK.finish(n, G.crash); for (const v of [1, 2]) try { localStorage.setItem('lastride_seen_v' + v, '1'); } catch (e) {} // 기록과 코인은 바로 보냄(여기서 나가도 안 잃게). 화면에는 누른 뒤에 보임
    const q = $('quote'), line = t => { const p = document.createElement('p'); p.textContent = t; q.append(p); void p.offsetWidth; p.classList.add('on'); return p; }, e = $('end').querySelector('p');
    q.innerHTML = ''; for (const t of E.quote) { line(t); await wait(3.4); } await wait(1.4);
    q.classList.add('out'); await wait(1.4); $('fade').classList.add('slow'); $('fade').classList.remove('white'); await wait(3.6); q.className = 'last'; q.innerHTML = ''; await wait(6);
    line(L.closing); await wait(3.2); await tapNext(); document.body.classList.add('ended');
    e.textContent = `엔딩 ${E.num} ${E.name}`; if (extra) { const s = document.createElement('small'); s.textContent = extra; e.prepend(s); } $('end').classList.add('low', 'dark'); await wait(.9);
}
function tapNext() { // 화면 어디든 누르면(엔터·스페이스도) 이어짐. 저절로는 안 넘어감
    return new Promise(ok => { const id = run, b = $('next'), go = () => { if (id !== run || !b.classList.contains('on')) return; b.classList.remove('on'); b.onclick = S.pick = null; ok(); };
        b.firstChild.textContent = L.next; b.onclick = go; S.pick = go; b.classList.add('on'); b.focus({ preventScroll: true }); if (AUTO >= 0) go(); });
}

/* ───────── 운전 ───────── */
function quiet(v, dt) { // 어제의 차들: 부딪히지 않고 앞차에 맞춰 줄임. 집이 가까우면 차들은 길가에 섬
    let near = 0; for (const c of S.cars) {
        const g = c.d - S.d; if (c.d > S.stop - 110) { const to = Math.sign(c.x || 1) * 9.6, x = c.x; c.v0 = 0; c.brake = 1; c.x += Math.sign(to - x) * Math.min(Math.abs(to - x), dt * 1.8); c.r = (x - c.x) / Math.max(dt, .001) / 9; if (Math.abs(to - c.x) < 1.2) c.v = Math.max(0, c.v - dt * 4); }
        if (g > 0 && Math.abs(c.x - S.x) < 2.3) { v = Math.min(v, c.v + Math.sqrt(Math.max(0, g - 8) * 1.6)); if (g < 24) near = 1; }
    }
    S.held = near ? (S.held || 0) + dt : 0; return v;
}
const move = k => { if (!hold && S.v > 2 && (S.signal || S.free || S.esc) && !S.dodge) { const l = S.lane; if (S.free && S.cars.some(c => Math.abs(c.x - LANES[l + k]) < 1.9 && c.d - S.d > -6 && c.d - S.d < 6.5)) return; S.lane = Math.max(0, Math.min(3, l + k)); if (l !== S.lane) A.skid(S.slide ? 1 : .5); } };
function step(dt) {
    S.t += dt; for (let i = 0; i < S.wait.length; i++) if (S.wait[i][0]()) { S.wait.splice(i, 1)[0][1](); i--; }
    const left = S.stop - S.d, halt = !S.go && S.name !== 'last' && !S.thru, want = halt ? Math.min(S.top, Math.sqrt(Math.max(0, left) * 5.2)) : S.top;
    const bk = S.cars.find(blocks); V.fall.step(S, A); if (S.name === 'city') jam(dt); if (S.k0 != null && S.name !== 'last') lampsOut(); if (S.name === 'out') S.gust = (S.gust || 0) + (gustAt() * (S.calm ? .3 : 1) - (S.gust || 0)) * Math.min(1, dt * 1.5), S.top = 13 - 3 * S.gust; /* 안 보이면 저절로 살살 */ S.stuck = bk && S.v < 1 ? (S.stuck || 0) + dt : 0; let go2 = S.t < S.brk ? 0 : bk ? Math.min(want, Math.sqrt(Math.max(0, bk.d - S.d - 6) * 4)) : want; if (halt && left < 60) for (const c of S.cars) if (!c.hit && c.v0 && c.d > S.d && Math.abs(c.x - S.x) < 1.9) go2 = Math.min(go2, c.v + Math.sqrt(Math.max(0, c.d - S.d - 6.5) * 3)); /* 신호 앞에선 앞차에 맞춰 줄임 */ if (S.rec && S.v > want - 1) S.rec = 0; // 부딪힌 차가 비킬 때까지 뒤에서 기다림
    if (S.name === 'yest') go2 = quiet(go2, dt);
    if (!S.road) S.v = 0; else { S.v += (go2 - S.v) * Math.min(1, dt * (go2 < S.v && S.rec ? 2.6 : S.go || S.name === 'last' ? 0.7 : S.rec ? .8 : T() < 4 ? 1.2 : 5)); { const near = S.road && !S.go && left < 20 ? S.name : '', q = Math.min(1, dt * 1.3); S.yaw += ((near === 'store' ? .74 : near === 'shut' ? -.76 : 0) - S.yaw) * q; S.pitch += ((near === 'store' ? .02 : near === 'shut' ? .05 : S.name === 'cross' && !S.go ? .05 : 0) - S.pitch) * q; } /* 편의점·대피소 앞에선 차를 비스듬히 댐 */ if (halt && left < 0.25) S.v = 0; }
    if (S.tw) for (const k in S.tw) { const w = S.tw[k], u = Math.min(1, (S.t - w.t) / w.s); S.r[k] = w.a + (w.b - w.a) * u * u * (3 - 2 * u); }
    if (S.e) { const k = 1 - Math.exp(-dt * 0.32), q = 1 - Math.exp(-dt * 1.1); for (const n in S.e) S.e[n] += (S.eTo[n] - S.e[n]) * (n === 'calm' ? q : k); S.km += (S.kmTo - S.km) * (1 - Math.exp(-dt * 0.12)); }
    S.zp = Math.max(0, Math.min(1, (S.zp || 0) + dt * (S.zoomTo ? .55 : -.6))); S.zoom = S.zp * S.zp * (3 - 2 * S.zp); S.cd = Math.min(1, (S.cd || 0) + (S.lit ? dt * .55 : 0)); if (S.beam != null) { S.cab = Math.max(.16, (S.cab == null ? 1 : S.cab) - dt * 1.1); S.wp = Math.min(1, (S.wp || 0) + dt * .26); S.win = S.wp * S.wp * (3 - 2 * S.wp); } if (S.fog) S.r.me = Math.max(0, Math.min(1, S.r.me + dt * (S.br ? .9 : -.16))); for (const [k, r] of [['door', .5], ['open', .6], ['glow', .45]]) if (S[k + 'To']) { S[k + 'P'] = Math.min(1, (S[k + 'P'] || 0) + dt * r); S[k] = S[k + 'P'] ** 2 * (3 - 2 * S[k + 'P']); } S.look = (S.look || 0) + ((S.lookTo || 0) - (S.look || 0)) * Math.min(1, dt * 1.6); S.d += S.v * dt; S.stopZ = S.stop - S.d;
    S.red += ((S.signal && !S.go && !S.thru && !S.dark && left < 125 ? 1 : 0) - S.red) * Math.min(1, dt * 6);
    if (WM && S.wm) WM.step(dt); const [k, c] = S.esc ? [6.4, 3.9] : S.slide ? [3.5, 1.95] : [9, 5.4]; if (bk && bk.dead && bk.v < .1 && S.stuck > .6) S.dodge = [bk, Math.sign(S.x - bk.x) || -bk.to]; if (S.dodge && S.dodge[0].d < S.d - 4.5) S.dodge = 0; // 멈춘 차가 걸치면 살짝 비켜 감
    const tx = S.dodge ? Math.max(-8.4, Math.min(8.4, S.dodge[0].x + S.dodge[1] * 2.7)) : LANES[S.lane]; const ax = (tx - S.x) * k - S.vx * c; S.vx += ax * dt; S.x += S.vx * dt; { const w = Math.max(-1.05, Math.min(1.05, S.vx * .13 + ax * .016)) + (S.kv || 0) * .10; S.wh = (S.wh || 0) + (w - (S.wh || 0)) * Math.min(1, dt * 11); } /* 핸들: 옮기는 쪽으로 돌렸다가 반대로 살짝 풀며 가운데로 */ // 다리는 얼어서 밀림
    if (S.name === 'bridge') S.off = Math.min(0.72, 0.02 + .7 * Math.min(1, P() * 1.15)); if (S.dark) S.off = Math.min(1.02, S.off + (S.dark += dt) * .3 - .3 + (S.dark > 1.15 && S.dark < 1.3 ? -.1 : 0)); S.shake = Math.max(0, S.shake - dt * 1.4); S.jv += (-S.j * 90 - S.jv * 11) * dt; S.j += S.jv * dt; S.kv += (-S.k * 60 - S.kv * 9) * dt; S.k += S.kv * dt;
    const line = S.stop + 11; if (S.lapse || T() < 30) S.cars = S.cars.filter(c => c.d > S.d - 170 && !(c.out && (c.d > S.d + 300 || (c.d > S.d + 110 && S.cars.some(o => o.haz && Math.abs(o.x - c.x) < 2.4 && o.d > c.d - 4 && o.d < c.d + 14)))));
    for (const c2 of S.cars) { if (c2.hit) { roll(c2, dt); continue; } if (c2.out) c2.v += (c2.v0 - c2.v) * Math.min(1, dt * .9); else if (c2.v0) { let v = c2.slam ? 2.5 : c2.v0; if (c2.row != null && S.v < FLOW + 1) { const g = c2.d - S.d; if (g > 26) v = Math.min(v, S.v + 1); else if (g < -5) v = Math.min(v, S.v); } /* 내가 멈추면 앞뒤 줄도 밀림 */ for (const o of S.cars) if (o !== c2 && o.d > c2.d && Math.abs(o.x - c2.x) < 1.9) v = Math.min(v, Math.sqrt(Math.max(0, o.d - c2.d - 7) * 5)); // 앞차가 있으면 줄임
        const lead = c2.d < S.d || !S.cars.some(o => o !== c2 && !o.hit && Math.abs(o.x - c2.x) < 1.9 && o.d > S.d && o.d < c2.d), wall = c2.d < S.d ? (Math.abs(c2.x - S.x) < 2 ? S.d - 9 : S.stop) : line; if (lead && S.signal && !S.go && c2.d < line + 1) v = Math.min(v, Math.sqrt(Math.max(0, wall - c2.d) * 5)); c2.brake = v < c2.v0 - 1; c2.v += (v - c2.v) * Math.min(1, dt * 4); } c2.d += c2.v * dt;
        { const dx = c2.x - S.x, g = c2.d - S.d; if (S.v <= 4 && Math.abs(dx) < 1.8 && g > -3.6 && g < 4.4) { S.x += (c2.x - Math.sign(dx) * 1.8 - S.x) * Math.min(1, dt * 9); if (S.vx * dx > 0) S.vx = 0; } } // 느릴 땐 옆 차에 막혀 못 밀고 들어감
        if (S.name !== 'yest' && S.t > S.safe && S.v > 4 && Math.abs(c2.x - S.x) < 1.75 && Math.abs(c2.d - S.d - 1.2) < 4) hit(c2); }
}
/* ── 접촉 사고: 같은 차가 눈길에 밀림 → 브레이크등 → 비상등 → 길가로 비켜섬. 버려진 차(haz)는 옆으로 미끄러져 길이 트임 ── */
const blocks = c => c.hit && c.d > S.d && Math.abs(c.x - S.x) < 1.9 + 1.6 * Math.abs(Math.sin(c.r || 0));
function hit(c) {
    const dx = c.x - S.x, gap = c.d - S.d, side = Math.abs(dx) > .9 && gap < 4.6, back = !side && gap < 0, a = S.v, b = c.v, dv = Math.abs(a - b), f = Math.min(1.2, .45 + dv * .08);
    c.hit = side ? 'side' : 'rear'; c.t = 0; c.r = c.r || 0; c.dead = !!c.haz; c.to = side ? Math.sign(dx) : Math.sign(c.x - LANES[S.lane]) * (Math.abs(c.x - LANES[S.lane]) > 1 ? 1 : 0) || Math.sign(c.x); // 비켜설 쪽
    A.hit(); setTimeout(() => A.skid(1), 90); S.safe = S.t + (side ? .3 : 1.2); const twice = S.t - (S.lastHit ?? -9) < 1.6; S.lastHit = S.t; // 튕겨서 잇달아 닿은 것은 한 번으로 침
    S.shake = side ? .7 : 1; S.rec = 1;
    if (side) { S.vx = -Math.sign(dx) * 1.8; let l = 0; LANES.forEach((x, i) => { if (Math.abs(x - (S.x - Math.sign(dx) * 1.2)) < Math.abs(LANES[l] - (S.x - Math.sign(dx) * 1.2))) l = i; }); S.lane = l; S.v *= .8; S.kv = Math.sign(dx) * 11; S.jv += 4; c.sx = Math.sign(dx) * 2.2; c.w = -Math.sign(dx) * .35; }
    else if (back) { c.d = Math.min(c.d, S.d - 4.6); c.v = Math.min(b, a); S.v += 1; S.jv = -9; c.sx = 0; c.w = 0; }
    else { const m = (a + b) / 2; c.v = Math.max(b, m); S.v = Math.max(0, m - dv * .25); S.brk = S.t + 1.4; S.jv = 19 * f; S.kv = c.to * 3; c.sx = c.to * .5; c.w = -c.to * (.18 + dv * .03); }
    if (S.esc) { S.brk = S.t + .3; S.v = Math.max(S.v, 7); return; } if (twice) return; const p0 = G.pen; G.pen = Math.min(35, p0 + 5); eta(G.pen > p0); sub(L.crashThoughts[G.crash++ % 5], 'think', 2.4); $('pen').classList.remove('on'); void $('pen').offsetWidth; $('pen').classList.add('on');
}
function roll(c, dt) {
    c.t += dt; const ease = k => Math.min(1, dt * k); c.brake = c.t < 1.5;
    if (c.dead) { if (c.slid == null) { // 옆 차가 없는 쪽으로 미끄러지고, 양쪽 다 있으면 옆 차도 같이 밀림
            const by = to => S.cars.filter(o => o !== c && !o.v0 && Math.abs(o.d - c.d) < 7 && (o.x - c.x) * to > .3 && (o.x - c.x) * to < 4.9); if (c.hit === 'rear' && by(c.to).length > by(-c.to).length && Math.abs(c.x - c.to * 2.7) < 9) c.to *= -1;
            c.slid = Math.max(-8.9, Math.min(8.9, c.x + c.to * 2.7)); for (const o of by(c.to)) if (!o.hit) { o.hit = 'push'; o.dead = 1; o.t = 0; o.to = c.to; o.v = c.v * .35; }
        } c.v = Math.max(0, c.v - 5.5 * dt); c.x += (c.slid - c.x) * ease(1.5) * Math.min(1, c.t * 4); c.r += (Math.round(c.r / Math.PI) * Math.PI - c.to * .2 - c.r) * ease(1.5); }
    else if (!c.pull) { c.v = Math.max(0, c.v - 5.5 * dt); c.sx *= Math.exp(-dt * 2.4); c.x += c.sx * dt; c.w *= Math.exp(-dt * 2); c.r += c.w * dt; c.hz = c.t > .9;
        if (c.t > 1.5 && (c.t > 5 || !S.cars.some(o => o !== c && !o.hit && (o.x - c.x) * c.to > .5 && o.d > c.d - 9 && o.d < c.d + 14))) c.pull = 1; }
    else { const rem = c.to * 8.5 - c.x, end = Math.abs(rem) < .5; c.brake = end; c.v += ((end ? 0 : 4.6) - c.v) * ease(end ? 1.6 : 1.8); c.r += ((end ? 0 : -Math.max(-.5, Math.min(.5, rem * .3))) - c.r) * ease(2.4); c.x += -Math.sin(c.r) * c.v * dt; }
    c.d += c.v * Math.cos(c.r) * dt;
    const dx = c.x - S.x, gap = c.d - S.d; if (gap > 0 && gap < 4.9 && c.hit === 'rear' && Math.abs(dx) < 1.75) { S.d = c.d - 4.9; S.v = Math.min(S.v, c.v); } else if (Math.abs(dx) < 1.8 && gap > -3.6 && gap < 4.6) { S.x += (c.x - Math.sign(dx) * 1.8 - S.x) * ease(9); if (S.vx * dx > 0) S.vx = 0; } // 뚫고 지나가지 않게
}

addEventListener('keydown', e => { if (e.repeat) return; if (e.code === 'ArrowLeft' || e.code === 'KeyA') move(-1); if (e.code === 'ArrowRight' || e.code === 'KeyD') move(1); const n = '1234'.indexOf(e.key), o = $('opts').children.length || $('spots').children.length || +$('ea').classList.contains('on') || +!!S.key; if (S.key && (e.code === 'Enter' || e.code === 'Space')) S.key(); else if (n >= 0 && e.key && n < o) S.pick(n); });
$('cv').addEventListener('pointerdown', e => move(e.clientX < innerWidth / 2 ? -1 : 1));
document.querySelectorAll('[data-scene]').forEach(b => b.onclick = () => { b.blur(); toWide(); paused = false; $('card').classList.remove('on'); checkTurn(); $('end').classList.remove('on'); $('fade').classList.remove('on'); go(b.dataset.scene); });
function go(n) { if (n === 'end3') { G.route = 'shelter'; G.jump = 1; n = 'last'; } if (n === 'end1' || n === 'end2') { G.route = 'home'; G.honest = n === 'end1' ? 2 : 0; G.arr = G.arr || 1392; n = 'room'; } if (n === 'end4') { G.route = 'parents'; G.mom = 'call'; G.love = Q.get('love') !== '0'; G.item = Q.get('item') || 'tangerine'; G.arr = G.arr || 1407; const r = L.endings[4].arrive; if (!G.chat['♥'].some(m => m[0] === r.he)) G.chat['♥'].push([r.me, 'me', { at: '23:26' }], [r.he, 'he', { at: '23:26' }]); n = 'table'; } start(n); }
const seen = (v = 1) => { try { return localStorage.getItem('lastride_seen_v' + v) === '1'; } catch (e) { return false; } }, first = () => WM ? 'esc' : seen(2) ? 'office' : 'yest'; // v1 = 끝까지 본 적 있음(사무실 건너뜀) · v2 = '어제'까지 본 적 있음
$('again').onclick = () => { LINK.start(); dealTalk(); newGame(); G.fast = seen(); $('end').classList.remove('on'); $('fade').classList.remove('on'); start(first()); };
$('skip').textContent = '건너뛰기'; $('skip').onclick = () => { $('skip').blur(); start(S.name === 'yest' ? 'office' : 'city'); };

const mute = () => { $('mute').textContent = A.muted ? '🔇' : '🔊'; }; mute(); $('mute').onclick = () => { A.mute(!A.muted); mute(); $('mute').blur(); };
/* 시작 카드: 눌러야 소리가 나므로 꼭 한 번 누르게. 장면을 정해 열면 건너뜀 */
let paused = false;
const c0 = L.startCard; $('c-title').textContent = $('title').textContent = c0.title; $('c-sub').textContent = c0.subtitle; $('c-ear').textContent = c0.earphone; $('go').textContent = c0.startBtn;
if (FREEZE == null && !Q.has('scene')) { paused = true; $('card').classList.add('on'); }
/* 휴대폰은 가로로: 세로면 안내를 띄우고 게임을 멈춤. 안드로이드는 전체 화면 + 저절로 가로, 아이폰은 직접 돌려야 함 */
let hold = false, tallOk = false;
const TOUCH = matchMedia('(pointer: coarse)').matches, canLock = !!(document.documentElement.requestFullscreen && screen.orientation && screen.orientation.lock);
async function toWide() { if (!TOUCH || tallOk || !canLock) return; try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); setTimeout(() => { if (hold) $('turn').classList.add('byhand'); }, 1500); } catch (e) { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); $('turn').classList.add('byhand'); } }
function checkTurn() { const h = TOUCH && !tallOk && innerHeight > innerWidth && !$('card').classList.contains('on'); if (h === hold) return; hold = h; $('turn').classList.toggle('on', h); A.hold(h); }
$('turn').classList.toggle('byhand', !canLock); $('t-wide').onclick = toWide; $('t-tall').onclick = () => { tallOk = true; checkTurn(); }; addEventListener('resize', checkTurn);
$('go').onclick = () => { LINK.start(); toWide(); A.start(); paused = false; $('card').classList.remove('on'); dealTalk(); newGame(); G.fast = seen(); start(first()); checkTurn(); };
const has = (i, c) => $(i).classList.contains(c);
let last = 0, fn = 0, ft = 0, mm = '';
function show() {
    if (S.pullT) { const q = S.t - S.pullT; S.pull = q < .09 ? q / .09 : q < .24 ? 1 : Math.max(0, 1 - (q - .24) / .14); }
    $('phone').classList.toggle('far', has('lock', 'on') || has('ea', 'on') || has('noti', 'on') || (has('phone', 'calling') && !has('reply', 'on'))); // 위쪽도 봐야 할 땐(잠금·알림·통화) 덜 당김
    V.wreck(S.e, S.cab); V.frame(S); { const zq = S.zoom || S.gl || S.win || S.door; if (zq || S.zoomed) { S.zoomed = zq > 0; $('phone').style.translate = S.zoomed ? `0 ${zq * 110}vh` : ''; } } /* 편의점에 다가가 볼 땐 폰을 내려 둠 */ if (S.r && S.name === 'last') { const dx = S.r.turn > .0005 ? V.phoneDx(S.r.turn) : 0; $('phone').style.translate = dx ? (dx > 0 ? dx : 3 * innerWidth) + 'px 0' : ''; if ($('spots').children.length) placeSpots(); } A.update(S); if ($('spots').children.length) placeSpots();
    const m = mins(), tx = `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; S.temp = S.name === 'yest' ? -2 : cold(m); if (tx !== mm) $('ph-time').textContent = mm = clock = tx;
    const lit = S.v > .5 && (!S.lm || S.lm[1] > .3) && ['yest', 'city', 'out', 'cross', 'bridge', 'esc'].includes(S.name); if (lit !== S.gln) $('glint').style.opacity = (S.gln = lit) ? 1 : 0; if (lit) $('glint').style.transform = `translateY(${((S.d % 40) / 40 * 5.2 - 1.6) * 100}%)`; // 유리에 가로등이 스쳐 감
    if ($('phone').classList.contains('loc')) locate();
    if (S.e && S.callT) { const c = S.callB + (S.t - S.callT | 0), p = n => String(n).padStart(2, '0'), k = S.km / 2.4; $('line-t').textContent = `${p(c / 3600 | 0)}:${p((c / 60 | 0) % 60)}:${p(c % 60)}`; $('km').textContent = `${S.km.toFixed(1)}km`; const q = $('path').getPointAtLength($('path').getTotalLength() * k); $('him').setAttribute('transform', `translate(${q.x} ${q.y})`); }
    if ($('call').classList.contains('on')) { const c = S.callT ? S.t - S.callT | 0 : -1; $('call-t').textContent = $('call').classList.contains('in') ? '전화가 왔어요' : c < 0 ? '전화 거는 중…' : `00:${String(c).padStart(2, '0')}`; }
}
function loop(now) {
    const raw = (now - last) / 1000; last = now; if (!paused && !hold) step(Math.min(0.05, raw)); show();
    fn++; ft += raw; if (ft > 1) { const i = V.renderer.info.render; $('perf').textContent = `${Math.round(fn / ft)}fps · 그리기 ${i.calls}번 · 삼각형 ${(i.triangles / 1000).toFixed(1)}천`; fn = ft = 0; }
    requestAnimationFrame(loop);
}
if (window.LRWarm) WM = window.LRWarm({ $, Q, L, V, A, LANES, BASE, SIG, wait, until, sub, say, replies, pickReply, send, pickSpot, fade, rows, phoneUp, callUi, thread, reunion, bat, eta, start, AUTO, held: () => hold || paused, get S() { return S; }, get G() { return G; }, get L0() { return L; } });
if (Q.has('talk')) dealTalk(); newGame(); window.__look = { L, get S() { return S; }, get G() { return G; }, renderer: V.renderer, step, show, start };
(async () => {
    const gob = $('go'); gob.disabled = true; gob.textContent = '준비하는 중…'; await Promise.all([document.fonts.ready, V.warm()]); gob.disabled = false; gob.textContent = c0.startBtn; document.body.classList.remove('loading'); if (Q.has('route')) G.route = Q.get('route'); if (Q.has('mom')) G.mom = Q.get('mom');
    if (Q.has('left')) G.arr = 1440 - Math.max(1, Math.min(48, +Q.get('left'))); if (Q.has('honest')) G.honest = +Q.get('honest'); if (Q.has('item')) G.item = Q.get('item');
    go([...ORDER, ...WNAMES, 'shut', 'end1', 'end2', 'end3', 'end4'].includes(Q.get('scene')) ? Q.get('scene') : WM ? 'esc' : 'office');
    if (FREEZE != null) { const n0 = run; for (let i = 0; i < FREEZE * 30 && run === n0; i++) { step(1 / 30); for (let k = 0; k < 8; k++) await 0; } show(); setTimeout(show, 1200); document.body.dataset.ready = '1'; return; }
    checkTurn(); requestAnimationFrame(t => { last = t; loop(t); document.body.dataset.ready = '1'; });
})();
})();
