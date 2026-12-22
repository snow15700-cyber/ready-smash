/* ❄️ 마지막 퇴근길 — 새 화면의 이야기·조작 (docs/dev/commute/lastride.md 12-4)
   글은 28-lastride-script.js(LR_SCRIPT)를 그대로 읽음. 화면은 lastride-look.js(LRLook).
   /until09/lastride-look.html?scene=city|out|cross|bridge|store|last  &t=초(그 시각에서 멈춤) &pick=1~3(저절로 고르기) &ui=0 &len=1(기획 길이 50초) &q=0.7 */
(() => {
'use strict';
const Q = new URLSearchParams(location.search), $ = i => document.getElementById(i), L = window.LR_SCRIPT, V = window.LRLook, A = window.LRSound;
const FREEZE = Q.has('t') ? +Q.get('t') : null, AUTO = Q.has('pick') ? +Q.get('pick') - 1 : -1;
if (Q.get('ui') === '0') document.body.classList.add('noui');
const ORDER = ['office', 'city', 'out', 'cross', 'bridge', 'store', 'last'], LANES = [-6, -2, 2, 6];
const LONG = Q.get('len') === '1' ? 620 : 310;                                  // 한 구간 달리는 거리(m). 시안은 절반 길이
const BASE = { room: 23 * 60 + 40, table: 23 * 60 + 40, office: 17 * 60 + 52, shut: 22 * 60 + 5, city: L.stages[1].baseMin, out: L.stages[2].baseMin, cross: L.crossroad.baseMin, bridge: L.stages[3].baseMin, store: L.store.baseMin, last: L.stages[4].baseMin };

/* ───────── 이어지는 값 ───────── */
let G, S, run = 0;
const newGame = () => { G = { honest: 0, mom: 'call', route: 'home', item: '', pen: 0, crash: 0, chat: { [L.prologue.chatTitle]: [], '♥': [], '엄마': [] } }; };

/* ───────── 시간: 게임 시간 기준으로 기다리기. 장면이 바뀌면 옛 이야기는 그대로 멈춤 ───────── */
const until = f => { const id = run; return new Promise(ok => S.wait.push([f, () => id === run && ok()])); };
const wait = sec => { const t = S.t + sec; return until(() => S.t >= t); };

/* ───────── 폰 ───────── */
let who = '♥';
function thread(w) { who = w; $('who').textContent = w; $('phone').classList.toggle('mom', w === '엄마'); $('chat').innerHTML = ''; G.chat[w].slice(-7).forEach(m => bubble(...m)); }
function bubble(t, side) { const p = document.createElement('p'); p.className = side; p.textContent = t; $('chat').append(p); while ($('chat').children.length > 8) $('chat').firstChild.remove(); return p; }
function say(t, side = 'he', w = who) { G.chat[w].push([t, side]); if (w === who) { dots(0); bubble(t, side); } else noti(w, t); buzz(); side === 'me' ? A.send() : A.msg(); }
function dots(on, fade) { const o = $('chat').querySelector('.dots:not(.gone)'); if (on) { if (!o) { const p = bubble('', 'he dots'); p.innerHTML = '<i></i><i></i><i></i>'; } } else if (o) { if (fade && FREEZE == null) { o.classList.add('gone'); setTimeout(() => o.remove(), 500); } else o.remove(); } }
function noti(w, t) { $('noti').textContent = ''; const b = document.createElement('b'); b.textContent = w; $('noti').append(b, ' ' + t); $('noti').classList.add('on'); }
function buzz() { $('phone').classList.remove('buzz'); void $('phone').offsetWidth; $('phone').classList.add('buzz'); }
const phoneUp = on => $('phone').classList.toggle('up', on);

/* 자막: radio 라디오 · say 통화 · think 속마음 */
let subN = 0;
function sub(t, kind = 'radio', sec = 0) { const n = ++subN; if (t) { $('sub').textContent = t; $('sub').className = kind; } $('sub').classList.toggle('on', !!t); if (t && sec) wait(sec).then(() => n === subN && sub('')); }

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
    return new Promise(ok => { const id = run; $('reply').classList.add('on'); $('draft').textContent = ''; $('opts').innerHTML = '';
        const done = i => { if (id !== run || !$('opts').children.length) return; $('opts').innerHTML = ''; ok(opts[i]); };
        opts.forEach((o, i) => { const b = document.createElement('button'); b.textContent = o.label; b.onclick = () => done(i); $('opts').append(b); });
        S.pick = done; if (AUTO >= 0) done(Math.min(AUTO, opts.length - 1)); });
}
async function type(t, hesitate) { // 글자가 하나씩 써짐. 솔직한 말은 다 쓰고 망설이다 지웠다 다시 씀
    const d = $('draft'), put = async (a, b, s) => { for (let k = a; a < b ? k <= b : k >= b; k += a < b ? 1 : -1) { d.textContent = t.slice(0, k); A.key(); await wait(s); } };
    await put(1, t.length, 0.07); if (hesitate) { await wait(hesitate / 1000); await put(t.length, 0, 0.045); await wait(0.8); await put(1, t.length, 0.1); }
    await wait(0.5); d.textContent = ''; $('reply').classList.remove('on');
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
    office: [], shut: [], room: [], table: [],
    city: [[-2, 48, 9.2], [6, 78, 9.8], [2, 112, 10], [-6, 66, 10.4], [2, 24, 16.5], [-6, 150, 15.5]].map(([x, d, v], id) => ({ x, d, v, v0: v, id })),
    out: [[-2, 70, .14], [6, 105, -.3], [2, 150, -.1], [-6, 196, .35], [-2, 246, -.2]].map(([x, d, r], id) => ({ x, d, r, v: 0, haz: 1, id })),
    cross: [], store: [], last: [],
    bridge: [[-2, 120, .16, 1], [-6, 205, -.3, 1], [2, 262, .2, 1], [6, 70, 0, 0]].map(([x, d, r, haz], id) => ({ x, d, r, haz, v: haz ? 0 : 11.5, v0: 11.5, id }))
};
async function fade(on, white) { $('fade').classList.toggle('white', !!white); $('fade').classList.toggle('on', on); await wait(on ? 1.1 : 0.4); }

async function start(name) {
    run++; const drive = name === 'cross' ? 75 : ['store', 'office', 'room', 'table'].includes(name) ? 0 : name === 'shut' ? 34 : name === 'last' ? LONG * 0.75 : LONG, still = ['store', 'office', 'room', 'table'].includes(name);
    S = { name, t: 0, d: 0, v: still ? 0 : name === 'shut' ? 8 : 13, top: name === 'last' ? 9 : 13, x: name === 'store' ? 6 : -2, lane: name === 'store' ? 3 : 1, vx: 0, off: 0.02, red: 0, shake: 0, safe: 0, yaw: name === 'store' ? 0.74 : 0, pitch: name === 'store' ? 0.02 : name === 'cross' ? 0.05 : 0, stop: drive, stopZ: drive, signal: ['city', 'out', 'bridge'].includes(name), slide: name === 'bridge' ? 1 : 0, wait: [], cars: DRIVE[name].map(c => ({ ...c })) };
    document.body.classList.toggle('office', name === 'office'); document.body.classList.toggle('room', name === 'room' || name === 'table'); $('phone').style.translate = ''; $('quote').className = ''; $('title').classList.remove('on'); $('quote').innerHTML = ''; $('line').classList.remove('on'); $('phone').classList.remove('dead'); $('bat').textContent = '31%'; $('bat').className = ''; $('end').className = ''; $('end').querySelector('p').textContent = '여기서 엔딩으로 이어져요';
    V.setScene(name, { parents: name === 'cross' ? G.mom === 'call' : G.route === 'parents', item: G.item, end: G.honest >= 2 ? 1 : 2, noHome: G.route === 'shelter', clock: G.arr });
    $('spots').innerHTML = ''; document.body.classList.remove('spot'); $('opts').innerHTML = ''; $('draft').textContent = ''; $('reply').classList.remove('on'); $('noti').classList.remove('on'); $('call').classList.remove('on'); phoneUp(false); sub(''); thread('♥'); $('hint').classList.toggle('off', !S.signal || !!G.told);
    document.querySelectorAll('[data-scene]').forEach(b => b.classList.toggle('sel', b.dataset.scene === name));
    A.scene(name); if (name !== 'room' && name !== 'table') fade(false); wait(7).then(() => { if (S.signal) { G.told = 1; $('hint').classList.add('off'); } });
    await SCENE[name]();
    if (name === 'last' && G.route === 'home') { start('room'); return; }
    if (name === 'last' && G.route === 'parents') { start('table'); return; }
    if (['last', 'room', 'table'].includes(name)) { $('end').classList.add('on'); return; }
    await fade(true); start(name === 'bridge' && G.route === 'shelter' ? 'shut' : name === 'shut' ? 'store' : ORDER[ORDER.indexOf(name) + 1]);
}
async function events(list, span = 0.92) {
    for (const e of [...list].sort((a, b) => a.at - b.at)) {
        await until(() => S.d / S.stop >= e.at * span);
        if (e.kind === 'radio') { sub(e.text, 'radio', 5); A.radio(5); if (e.staticFx) { A.cut(); wait(3.6).then(A.cut); } else A.alert(); } else if (e.kind === 'msg') say(e.text, 'he', e.who);
        else if (e.kind === 'missed') noti('엄마', '부재중 전화' + ((G.miss = (G.miss || 0) + 1) % 2 ? '' : ' 2통')), buzz(), A.msg();
        else if (e.kind === 'typingGhost') { dots(1); await wait(e.dur / 1000); dots(0, 1); }
    }
}
const stopped = async () => { await until(() => S.v < 0.05 && S.stop - S.d < 1); await wait(0.6); phoneUp(true); sub(''); await wait(1.2); };
const leave = async () => { await wait(1.2); phoneUp(false); $('noti').classList.remove('on'); S.go = 1; await wait(3.6); };
async function answer(ch) {
    const o = await pickReply(ch.options), h = o.honest || 0; G.honest += h; await send(o.label, o.hesitate);
    await replies(o.replies || [...o.repliesBase, ...(G.honest >= 2 ? o.repliesHonest2 : o.repliesHonest1)]);
}
const SCENE = {
    async office() { // 프롤로그: TV → 김부장이 지운 문자 → 그의 문자 → 불 끄고 나감 → 제목
        const p = L.prologue, w = p.chatTitle; let del; S.dead = 1; await wait(1.3); A.alert();
        for (const n of p.news) { sub(n, 'radio'); await wait(1.7 + n.length * 0.062); } sub(''); thread(w); S.lookTo = 1; phoneUp(true); await wait(1.3);
        for (const e of p.chatEvents) {
            if (e.type === 'typing') { dots(1); await wait(e.dur / 1000); dots(0); }
            else if (e.type === 'delete') { await wait(e.delay / 1000); del.textContent = e.text; del.className = 'he del'; await wait(0.8); }
            else { await wait(e.delay / 1000); del = bubble('', 'he'); const b = document.createElement('small'); b.textContent = e.who; del.append(b, e.text); buzz(); A.msg(); }
        }
        await wait(1.8); say(p.bfMsg.text, 'he', '♥'); await wait(1.5); $('noti').classList.remove('on'); thread('♥'); await wait(0.9); await send(p.meAuto); await wait(0.3); phoneUp(false); await wait(0.9);
        S.mon = 0; A.off(); await wait(1); S.lampOff = 1; A.off(); await wait(0.9); A.keys(); await wait(0.7); await fade(true);
        $('title').classList.add('on'); await wait(0.7); A.carDoor(); await wait(1); A.ignite(); await wait(2); $('title').classList.remove('on'); await wait(0.5);
    },
    async city() { G.honest = 0; events(L.stages[1].events); await stopped(); await until(() => G.chat['♥'].some(m => m[0].startsWith('길 막히면'))); await wait(0.8); await answer(L.stages[1].choice); await leave(); },
    async out() {
        events(L.stages[2].events); await stopped(); $('noti').classList.remove('on'); thread('엄마'); bubble('부재중 전화 2통', 'miss'); await wait(0.6);
        const c = L.stages[2].choice, o = await pickReply(c.options); G.mom = o.mom; $('reply').classList.remove('on');
        if (o.mom === 'text') { await send(o.sendText); await replies(o.replies, '엄마'); }
        else if (o.mom === 'call') {
            $('call').classList.add('on'); S.callT = 0; A.ring(); await wait(3.4); S.callT = S.t; A.pickup(); phoneUp(false);
            const talk = async list => { for (const l of list) { if (l.who === '침묵') { sub(''); await wait(2); continue; } sub(l.who === '생각' ? l.text : `${l.who}  ${l.text}`, l.who === '생각' ? 'think' : 'say'); await wait(1.5 + l.text.length * 0.075); } sub(''); };
            await talk(c.momCall.lines); phoneUp(true); const w = await pickReply(c.momCall.lastWords); $('reply').classList.remove('on'); phoneUp(false); G.love = w.momLove;
            await talk([{ who: '나', text: w.label }, ...w.replies]); A.hang(); $('call').classList.remove('on');
        }
        await leave();
    },
    async cross() {
        sub(L.crossroad.radio, 'radio', 6); A.radio(6); A.alert(); await until(() => S.v < 0.05 && S.stop - S.d < 1); await wait(0.8);
        const can = L.crossroad.options.filter(o => !o.requireMomCall || G.mom === 'call'), id = { shelter: 0, home: 1, parents: 2 };
        const s = await pickSpot(can.map(o => ({ key: id[o.id], label: o.label, o })), k => V.drawSign(G.mom === 'call', k)); V.drawSign(G.mom === 'call', s.key); G.route = s.o.id; A.sign();
        await wait(0.8); phoneUp(true); await wait(1); await send(s.o.sendText); await replies(s.o.replies); await leave();
    },
    async bridge() {
        const b = L.stages[3], ro = b.routeEvents[G.route]; if (G.mom === 'ignore') L.stages[2].choice.ignoreFollowUp.forEach((m, i) => wait(1.5 + i * 2.5).then(() => say(m.text, 'he', '엄마')));
        const last = '근데 우리 내일 뭐 할까'; events([...b.radioEvents, ...ro.filter(e => e.text !== last)]); if (G.route === 'shelter') { await until(() => S.d > S.stop * 0.94); return; } // 다리를 건너면 시청 앞(shut)
        await stopped(); await replies([{ type: 'msg', text: last }]);
        await wait(0.6); await answer(b.choice); await leave();
    },
    async shut() { // 시청 앞: 내려진 셔터
        const b = L.stages[3]; await until(() => S.v < 0.05 && S.stop - S.d < 1); await wait(1.8); sub(b.shutter.thought, 'think', 3); await wait(3.2); phoneUp(true); await wait(1);
        await send(b.shutter.meText); await replies(b.shutter.replies); await wait(0.6); await answer(b.choice); await wait(1.2); phoneUp(false); await wait(1.2);
    },
    room: () => endingRoom(),
    table: () => endingTable(),
    async store() {
        phoneUp(false); await wait(0.7); A.door(); await wait(0.9); const list = G.route === 'parents' ? L.store.itemsParents : L.store.itemsDefault;
        const s = await pickSpot(list.map(o => ({ key: o.id, label: o.label }))); G.item = s.key === 'none' ? '' : s.key; if (G.item) { V.takeItem(G.item); A.take(); }
        await wait(0.9); if (G.item) sub(L.store.thought, 'think'); await wait(3.4); sub('');
    },
    async last() {
        const b = L.stages[4], sh = G.route === 'shelter';
        if (G.jump) { G.jump = 0; S.v = S.top = 0; S.d = S.stop * 0.6; S.dead = 1; await wait(1); await ending3(); return; }
        events(b.routeEvents[G.route]);
        if (!sh) { await until(() => S.stop - S.d < 9); G.arr = Math.min(1430, BASE.last + G.pen + Math.floor(S.t / 12)); A.hush(); await fade(true, true); return; }
        await until(() => S.d > S.stop * 0.4); S.top = 5; sub(b.shelterBreakdown.thought1, 'think'); await wait(5); S.top = 0; S.dead = 1; A.stall(); await until(() => S.v < 0.1); sub(b.shelterBreakdown.thought2, 'think'); await wait(3); sub(''); await ending3();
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
async function ending3() {
    const E = L.endings[3], [a, b, c] = E.cuts; S.e = { fr: .10, pi: .02, nt: .05, calm: 0, cab: .92 }; S.eTo = { ...S.e }; S.r = { turn: 0, white: 0 }; S.tw = {}; $('hint').classList.add('off');
    noti('♥', '전화가 왔어요'); for (let i = 0; i < 2; i++) { buzz(); A.msg(); await wait(1.5); } $('noti').classList.remove('on');
    S.km = S.kmTo = 2.4; S.callT = S.t; S.callB = 0; S.line = 1; A.pickup(); $('line').classList.add('on'); await wait(1); ease({ fr: .24, pi: .08, nt: .2, cab: .8 });
    await lines3(a.lines); S.kmTo = 2.1; await wait(2.5); await fade(true);
    jump({ fr: .42, pi: .2, nt: .45, cab: .62 }); S.callT = S.t; S.callB = 26 * 60 + 40; S.skip = 22; S.km = 2.0; S.kmTo = 1.7; $('bat').textContent = '9%'; $('bat').classList.add('low'); await wait(1.2); await fade(false); await wait(1.4);
    await lines3(b.lines); await wait(2); await fade(true);
    jump({ fr: .56, pi: .3, nt: .62, cab: .5 }); S.callT = S.t; S.callB = 48 * 60 + 12; S.skip = 38; S.km = 1.25; S.kmTo = 1.2; $('bat').textContent = '2%'; await wait(1.2); await fade(false); await wait(1.6);
    await lines3(c.lines); await wait(2.6); $('phone').classList.add('dead'); A.die(); ease({ fr: 1.1, pi: .85, nt: 1, cab: .08 }); await wait(5); await fade(true); await wait(0.8); A.hush(); await wait(2);
    $('end').classList.add('dark'); await closing(E);
}

/* ───────── 엔딩 ①·② 그의 방: 창가에 앉은 자리에서 그대로 ───────── */
const tw = (o, sec) => { for (const k in o) S.tw[k] = { a: S.r[k], b: o[k], t: S.t, s: sec }; };
const okItem = l => !l.ifItem || l.ifItem === G.item;
async function speak(l) { const k = l.who === '생각' || l.who === '지문' ? 'think' : 'say'; sub(k === 'think' ? l.text : `${l.who}  ${l.text}`, k); await wait(1.7 + l.text.length * 0.085); sub(''); await wait(0.6); }
async function draft(l) { // 보내지 못한 글. 그의 폰은 같은 대화를 그의 쪽에서 봄(말풍선 좌우가 바뀜)
    const he = l.draft === 'he'; $('chat').innerHTML = ''; $('who').textContent = '♥'; for (const [t, s] of G.chat['♥'].slice(-4)) bubble(t, he ? (s === 'me' ? 'he' : 'me') : s); bubble(he ? '21:40 · 작성 중' : '작성 중', 'miss'); $('draft').textContent = he ? l.text : ''; $('reply').classList.add('on'); phoneUp(true); await wait(1.4);
    if (!he) for (let i = 1; i <= l.text.length; i++) { $('draft').textContent = l.text.slice(0, i); A.key(); await wait(0.45); } await wait(he ? 5.2 : 2.8); phoneUp(false); await wait(1.1);
}
async function endingRoom() {
    const n = G.honest >= 2 ? 1 : 2, E = L.endings[n], [a, b, c] = E.cuts; S.dead = 1; S.tw = {}; $('hint').classList.add('off');
    S.r = n === 1 ? { yaw: .13, pitch: -.22, fwd: .10, lamp: 1, heat: 1, fr: .08, two: 0, tr: 0, phA: 0, phB: 0, off: .12, white: 0 } : { yaw: 0, pitch: -.25, fwd: .06, lamp: 1, heat: .55, fr: .16, two: 0, tr: 0, phA: 0, phB: 0, off: .35, white: 0 };
    await fade(true); await wait(0.6); A.enter(); await wait(3.6); for (const l of a.lines) await speak(l); await wait(0.5); await fade(false); await wait(1.4);
    if (n === 1) {
        tw({ pitch: -.17, fwd: .22 }, 16); for (const l of b.lines.filter(okItem)) await speak(l); await wait(1);
        tw({ yaw: 0, pitch: -.035, fwd: .62 }, 7); tw({ off: .86, fr: .42 }, 30); await wait(3.6);
        for (const l of c.lines) { if (l.dark) { await wait(1.6); tw({ off: .985, fr: .60, two: 1 }, 9); } if (l.last) await wait(1.2); await speak(l); }
        await wait(1.5); tw({ off: 1.01, fr: .86, heat: .35 }, 6); await wait(6);
    } else {
        tw({ fwd: .16, off: .8, fr: .34 }, 34); for (const l of b.lines.filter(okItem)) { if (l.trem) { tw({ yaw: 0, pitch: -.40, fwd: .56 }, 4); tw({ tr: 1 }, 3); await wait(3.6); } await speak(l); }
        await wait(1); tw({ pitch: -.20, fwd: .02, tr: 0 }, 5); await wait(3.4); tw({ lamp: 0 }, .25); A.off(); tw({ heat: .10 }, 3); await wait(2); tw({ phA: 1 }, .3); await wait(1.6);
        for (const l of c.lines) { if (l.draft === 'me') { tw({ phB: 1 }, .3); await wait(1); } if (l.draft) await draft(l); else await speak(l); }
        await wait(1); tw({ phA: 0 }, .5); await wait(2.4); tw({ phB: 0 }, .5); tw({ off: 1.01 }, 3); await wait(3);
    }
    tw({ white: 1 }, 7); await wait(6.4); await fade(true, true); A.hush(); await wait(1.6);
    $('quote').classList.add('ink'); await closing(E, arrived());
}
const arrived = () => `${String(G.arr / 60 | 0).padStart(2, '0')}:${String(G.arr % 60).padStart(2, '0')} 도착 — 우리에게 남은 시간 ${1440 - G.arr}분`;
/* ───────── 엔딩 ④ 본가 식탁: 내 자리에서 그대로. 부모님은 목소리와 '어느새 놓인 것'으로만 ───────── */
async function endingTable() {
    const E = L.endings[4], [a, b] = E.cuts; S.dead = 1; S.tw = {}; $('hint').classList.add('off');
    S.r = { yaw: 0, pitch: -.40, fwd: .04, lamp: 1, heat: 0, fr: .08, two: 0, tr: 0, phA: 0, phB: 0, off: .10, white: 0, egg: 0, peel: 0 }; const home = { yaw: 0, pitch: -.42, fwd: .10 };
    await fade(true); await wait(0.6); A.enter(); await wait(3.6); for (const l of a.lines) await speak(l); await wait(0.5); await fade(false); A.dish(); await wait(1.8);
    const list = b.lines.filter(l => okItem(l) && (!l.ifMomLove || G.love)), voice = list.filter(l => !l.who.startsWith('📱')), msgs = list.filter(l => l.who === '📱 ♥'), mine = list.filter(l => l.who === '📱 나');
    tw({ fwd: .10 }, 14); tw({ off: .72 }, 40);
    for (const l of voice) { if (l.look) { tw({ yaw: -.62, pitch: -.16 }, 2.6); await wait(1.6); } await speak(l); if (l.look) { S.r.peel = 1; delete S.tw.peel; await wait(0.4); tw({ yaw: .10, pitch: -.44, fwd: .10 }, 2.8); await wait(2.6); A.dish(); } }
    await wait(1.2); tw({ yaw: 0 }, 3); thread('♥'); tw({ phA: 1 }, .3); buzz(); A.msg(); await wait(1.8); phoneUp(true); await wait(1);
    for (const [i, m] of msgs.entries()) { dots(1); await wait(1.5 + i * 0.5); say(m.text, 'he'); await wait(1.2); if (!i) { const tall = innerWidth < innerHeight; if (tall) phoneUp(false); tw({ yaw: cam0(), pitch: .045, fwd: .42 }, 4.5); tw({ off: 1.01 }, 7); await wait(8.5); S.r.egg = 1; if (tall) { phoneUp(true); await wait(1); } } else await wait(1.2); }
    for (const m of mine) { await wait(1); await send(m.text, true); } await wait(2); phoneUp(false); $('reply').classList.remove('on'); tw({ phA: 0 }, 1.5); await wait(1.4);
    tw({ yaw: .06, pitch: -.60, fwd: .24 }, 5); await wait(2.4); A.dish(); await wait(6);                                    // 내 밥에 계란말이가 하나 더
    tw({ lamp: .30 }, .12); await wait(.3); tw({ lamp: .8 }, .1); await wait(.18); tw({ lamp: .35 }, .1); await wait(.5); tw({ lamp: 1 }, .5); await wait(2);  // 전등이 깜빡였다가 돌아옴
    tw({ yaw: 0, pitch: -.20, fwd: .02 }, 7); tw({ fr: .5 }, 6); await wait(4); tw({ white: 1 }, 7); await wait(6.4); await fade(true, true); A.hush(); await wait(1.6);
    $('quote').classList.add('ink'); await closing(E, arrived());
}
const cam0 = () => innerWidth > innerHeight ? -.10 : 0;                         // 가로 화면은 폰에 가리지 않게 살짝 비켜 봄
async function closing(E, extra) { // 마지막 문장 → 엔딩 이름
    $('quote').innerHTML = ''; for (const q of E.quote) { const p = document.createElement('p'); p.textContent = q; $('quote').append(p); void p.offsetWidth; p.classList.add('on'); await wait(3.4); }
    const e = $('end').querySelector('p'); e.textContent = `엔딩 ${E.num} ${E.name}`; if (extra) { const s = document.createElement('small'); s.textContent = extra; e.prepend(s); } $('end').classList.add('low'); await wait(1);
}

/* ───────── 운전 ───────── */
const move = k => { if (S.v > 2 && S.signal) { const l = S.lane; S.lane = Math.max(0, Math.min(3, l + k)); if (l !== S.lane) A.skid(S.slide ? 1 : .5); } };
function step(dt) {
    S.t += dt; for (let i = 0; i < S.wait.length; i++) if (S.wait[i][0]()) { S.wait.splice(i, 1)[0][1](); i--; }
    const left = S.stop - S.d, halt = !S.go && S.name !== 'last', want = halt ? Math.min(S.top, Math.sqrt(Math.max(0, left) * 5.2)) : S.top;
    if (['store', 'office', 'room', 'table'].includes(S.name)) S.v = 0; else { S.v += (want - S.v) * Math.min(1, dt * (S.go || S.name === 'last' ? 0.7 : S.hold > S.t ? 1 : 5)); if (halt && left < 0.25) S.v = 0; }
    if (S.tw) for (const k in S.tw) { const w = S.tw[k], u = Math.min(1, (S.t - w.t) / w.s); S.r[k] = w.a + (w.b - w.a) * u * u * (3 - 2 * u); }
    if (S.e) { const k = 1 - Math.exp(-dt * 0.32), q = 1 - Math.exp(-dt * 1.1); for (const n in S.e) S.e[n] += (S.eTo[n] - S.e[n]) * (n === 'calm' ? q : k); S.km += (S.kmTo - S.km) * (1 - Math.exp(-dt * 0.12)); }
    S.look = (S.look || 0) + ((S.lookTo || 0) - (S.look || 0)) * Math.min(1, dt * 1.6); S.d += S.v * dt; S.stopZ = S.stop - S.d;
    S.red += ((S.signal && !S.go && left < 125 ? 1 : 0) - S.red) * Math.min(1, dt * 6);
    const [k, c] = S.slide ? [4.2, 2.5] : [9, 5.4]; S.vx += ((LANES[S.lane] - S.x) * k - S.vx * c) * dt; S.x += S.vx * dt; // 다리는 얼어서 밀림
    S.off = Math.min(0.72, 0.02 + (S.name === 'bridge' ? S.t * 0.011 : 0)); S.shake = Math.max(0, S.shake - dt * 1.4);
    const line = S.stop + 11;
    for (const c2 of S.cars) { if (c2.v0) { let v = c2.v0; const wall = c2.d < S.d ? (Math.abs(c2.x - S.x) < 2 ? S.d - 9 : S.stop) : line; if (S.signal && !S.go && c2.d < line + 1) v = Math.min(v, Math.sqrt(Math.max(0, wall - c2.d) * 5)); c2.brake = v < c2.v0 - 1; c2.v += (v - c2.v) * Math.min(1, dt * 4); } c2.d += c2.v * dt;
        if (S.t > S.safe && S.v > 4 && Math.abs(c2.x - S.x) < 1.75 && Math.abs(c2.d - S.d - 1.2) < 4) hit(c2); }
}
function hit(c) { A.hit(); S.safe = S.t + 1.8; S.shake = 1; S.v *= 0.25; S.hold = S.t + 1.5; G.pen = Math.min(35, G.pen + 5); c.d += 7; c.x += c.x > S.x ? 1.6 : -1.6; c.r = (c.r || 0) + (c.x > S.x ? -0.3 : 0.3); if (c.v0) { c.v0 = c.v = 0; c.haz = 1; } sub(L.crashThoughts[G.crash++ % 5], 'think', 2.4); $('pen').classList.remove('on'); void $('pen').offsetWidth; $('pen').classList.add('on'); }

addEventListener('keydown', e => { if (e.repeat) return; if (e.code === 'ArrowLeft' || e.code === 'KeyA') move(-1); if (e.code === 'ArrowRight' || e.code === 'KeyD') move(1); const n = '123'.indexOf(e.key), o = $('opts').children.length || $('spots').children.length; if (n >= 0 && e.key && n < o) S.pick(n); });
$('cv').addEventListener('pointerdown', e => move(e.clientX < innerWidth / 2 ? -1 : 1));
document.querySelectorAll('[data-scene]').forEach(b => b.onclick = () => { b.blur(); paused = false; $('card').classList.remove('on'); $('end').classList.remove('on'); $('fade').classList.remove('on'); go(b.dataset.scene); });
function go(n) { if (n === 'end3') { G.route = 'shelter'; G.jump = 1; n = 'last'; } if (n === 'end1' || n === 'end2') { G.route = 'home'; G.honest = n === 'end1' ? 2 : 0; G.arr = G.arr || 1392; n = 'room'; } if (n === 'end4') { G.route = 'parents'; G.mom = 'call'; G.love = Q.get('love') !== '0'; G.item = Q.get('item') || 'tangerine'; G.arr = G.arr || 1407; n = 'table'; } start(n); }
$('again').onclick = () => { newGame(); $('end').classList.remove('on'); $('fade').classList.remove('on'); start('office'); };
$('skip').textContent = '건너뛰기'; $('skip').onclick = () => { $('skip').blur(); start('city'); };

const mute = () => { $('mute').textContent = A.muted ? '🔇' : '🔊'; }; mute(); $('mute').onclick = () => { A.mute(!A.muted); mute(); $('mute').blur(); };
/* 시작 카드: 눌러야 소리가 나므로 꼭 한 번 누르게. 장면을 정해 열면 건너뜀 */
let paused = false;
const c0 = L.startCard; $('c-title').textContent = $('title').textContent = c0.title; $('c-sub').textContent = c0.subtitle; $('c-ear').textContent = c0.earphone; $('go').textContent = c0.startBtn;
if (FREEZE == null && !Q.has('scene')) { paused = true; $('card').classList.add('on'); }
$('go').onclick = () => { A.start(); paused = false; $('card').classList.remove('on'); newGame(); start('office'); };
let last = 0, fn = 0, ft = 0, mm = '';
function show() {
    if (S.pullT) { const q = S.t - S.pullT; S.pull = q < .09 ? q / .09 : q < .24 ? 1 : Math.max(0, 1 - (q - .24) / .14); }
    V.wreck(S.e); V.frame(S); if (S.r && S.name === 'last') { const dx = S.r.turn > .0005 ? V.phoneDx(S.r.turn) : 0; $('phone').style.translate = dx ? (dx > 0 ? dx : 3 * innerWidth) + 'px 0' : ''; if ($('spots').children.length) placeSpots(); } A.update(S); if ($('spots').children.length) placeSpots();
    const m = Math.min(1439, BASE[S.name] + G.pen + Math.floor(S.t / 12) + (S.skip || 0)), tx = `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; if (tx !== mm) $('ph-time').textContent = mm = tx;
    if (S.e && S.callT) { const c = S.callB + (S.t - S.callT | 0), p = n => String(n).padStart(2, '0'), k = S.km / 2.4; $('line-t').textContent = `${p(c / 3600 | 0)}:${p((c / 60 | 0) % 60)}:${p(c % 60)}`; $('km').textContent = `${S.km.toFixed(1)}km`; const q = $('path').getPointAtLength($('path').getTotalLength() * k); $('him').setAttribute('transform', `translate(${q.x} ${q.y})`); }
    if ($('call').classList.contains('on')) { const c = S.callT ? S.t - S.callT | 0 : -1; $('call-t').textContent = c < 0 ? '전화 거는 중…' : `00:${String(c).padStart(2, '0')}`; }
}
function loop(now) {
    const raw = (now - last) / 1000; last = now; if (!paused) step(Math.min(0.05, raw)); show();
    fn++; ft += raw; if (ft > 1) { const i = V.renderer.info.render; $('perf').textContent = `${Math.round(fn / ft)}fps · 그리기 ${i.calls}번 · 삼각형 ${(i.triangles / 1000).toFixed(1)}천`; fn = ft = 0; }
    requestAnimationFrame(loop);
}
newGame(); window.__look = { get S() { return S; }, get G() { return G; }, renderer: V.renderer, step, show, start };
(async () => {
    await document.fonts.ready; if (Q.has('route')) G.route = Q.get('route'); if (Q.has('mom')) G.mom = Q.get('mom');
    if (Q.has('honest')) G.honest = +Q.get('honest'); if (Q.has('item')) G.item = Q.get('item');
    go([...ORDER, 'shut', 'end1', 'end2', 'end3', 'end4'].includes(Q.get('scene')) ? Q.get('scene') : 'office');
    if (FREEZE != null) { const n0 = run; for (let i = 0; i < FREEZE * 30 && run === n0; i++) { step(1 / 30); for (let k = 0; k < 8; k++) await 0; } show(); setTimeout(show, 1200); document.body.dataset.ready = '1'; return; }
    requestAnimationFrame(t => { last = t; loop(t); document.body.dataset.ready = '1'; });
})();
})();
