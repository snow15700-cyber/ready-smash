/* ❄️ 마지막 퇴근길 — 진짜 소리 파일(audio/lr/, 목록·출처 = docs/dev/commute/lastride-sounds.md)
   크기는 모두 같게 맞춰 둔 파일이라 아래 숫자가 곧 크기. 아직 못 읽은 소리는 play()가 false → 부른 쪽이 옛 합성음을 냄 */
window.LRFiles = (() => {
'use strict';
const ONE = { // 이름: [파일(여러 개면 번갈아), 크기, 빠르기 흔들림, 한꺼번에 날 수 있는 수]
    hit: ['hit', .5, .08, 2], skid: ['skid', .11, .08, 2], blackout: ['blackout', .4, 0, 1],
    boom: ['boom1 boom2 boom3', .5, .1, 2], crash: ['crash1 crash2', .34, .1, 2], rumble: ['rumble', .45, .08, 2], groan: ['groan1 groan2', .26, .1, 2], twang: ['twang', .3, .1, 2], glass: ['glass', .4, .14, 3], zap: ['zap', .11, .12, 2], splash: ['splash', .3, .12, 3], snap: ['snap', .26, .12, 3],
    crate: ['crate', .45, .1, 3], swing: ['swing1 swing2', .36, .1, 2], jump: ['jump', .32, 0, 1], land: ['land', .6, .05, 1],
    step: ['step1 step2 step3 step4 step5', .18, .1, 3], breath: ['breath', .02, .06, 1], cardoor: ['cardoor', .4, .04, 1], ignite: ['ignite', .3, 0, 1], wipe1: ['wipe1', .03, .03, 1], wipe2: ['wipe2', .024, .03, 1],
    vibrate: ['vibrate', .12, 0, 1], ping: ['ping', .07, 0, 1], send: ['send', .09, 0, 1], key: ['key1 key2 key3', .06, .1, 4], horn: ['horn', .16, .12, 2],
    icecrack: ['icecrack', .2, .05, 1], creak: ['creak', .2, .05, 1], latch: ['latch', .16, .05, 2], thud: ['thud', .3, .08, 3], floor: ['floor', .24, .08, 3], dooropen: ['dooropen', .26, .05, 1], doorshut: ['doorshut', .45, .05, 1], metal: ['metal', .22, .03, 3], knock: ['knock', .3, .05, 3], bell: ['bell', .1, 0, 1],
    dish: ['dish1 dish2 dish3', .1, .08, 2], bag: ['bag', .08, .05, 1], keys: ['keys', .1, .05, 1], click: ['click', .09, .05, 2], puff: ['puff', .13, .05, 1], match: ['match', .2, .03, 1], sing: ['sing1 sing2 sing3', .42, .06, 2], tick: ['tick1 tick2 tick3 tick4', .5, .15, 4], heart: ['heart', .30, 0, 1], cloth: ['cloth', .16, .06, 2]
};
const LOOP = ['l-engine', 'l-wind1', 'l-wind2', 'l-city', 'l-boil', 'l-room'], PAD = .15; // 앞뒤 .15초는 이음매용 덧댐
const buf = {}, live = {}, last = {}; let ac = null, to = null, old = false;
for (const k in ONE) ONE[k][0] = ONE[k][0].split(' ');
async function load(ctx, dest, loops) { // 이어지는 소리부터, 그다음 표 순서대로 셋씩
    ac = ctx; to = dest; const get = async n => { try { const r = await fetch('audio/lr/' + n + '.mp3'); if (!r.ok) throw r.status; const b = await r.arrayBuffer(); buf[n] = await new Promise((ok, no) => ac.decodeAudioData(b, ok, no)); } catch (e) { console.warn('소리 파일을 못 읽음', n, e); } };
    await Promise.all(LOOP.map(get)); if (LOOP.every(n => buf[n])) loops(); const q = Object.values(ONE).flatMap(o => o[0]), work = async () => { while (q.length) await get(q.shift()); }; await Promise.all([work(), work(), work()]);
}
const has = (...n) => !old && n.every(k => ONE[k][0].some(f => buf[f]));
function play(name, k = 1, at = 0, rate = 1, dest) {
    if (!has(name)) return false; const [files, vol, jit, max] = ONE[name]; let c = files.filter(f => buf[f]); if (c.length > 1) c = c.filter(f => f !== last[name]); const f = last[name] = c[Math.floor(Math.random() * c.length)], t = ac.currentTime + at;
    const g = ac.createGain(), s = ac.createBufferSource(); g.gain.value = vol * k; s.buffer = buf[f]; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * jit); s.connect(g); g.connect(dest || to); s.start(t);
    const L = live[name] || (live[name] = []), o = { g, s }; L.push(o); s.onended = () => { const i = L.indexOf(o); if (i >= 0) L.splice(i, 1); g.disconnect(); };
    if (L.length > max) { const x = L.shift(); x.g.gain.setTargetAtTime(0, ac.currentTime, .08); x.s.stop(ac.currentTime + .5); } return true; // 너무 겹치면 오래된 것을 줄임
}
function loop(name, dest, rate = 1) { const b = buf[name], s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = PAD; s.loopEnd = b.duration - PAD; s.playbackRate.value = rate; s.connect(dest); s.start(0, PAD + Math.random() * (b.duration - PAD * 2)); return s; }
function wind(name, sec, k) { const b = buf[name]; if (!b || old) return false; const t = ac.currentTime, g = ac.createGain(), s = loop(name, g); s.playbackRate.setValueAtTime(1, t); s.playbackRate.exponentialRampToValueAtTime(.3, t + sec); g.gain.setValueAtTime(k, t); g.gain.linearRampToValueAtTime(0, t + sec); g.connect(to); s.stop(t + sec + .05); return true; } // 돌던 것이 느려지며 멎음(시동 꺼짐)
return { load, has, play, loop, wind, ONE, buf, get old() { return old; }, set old(v) { old = v; } };
})();
