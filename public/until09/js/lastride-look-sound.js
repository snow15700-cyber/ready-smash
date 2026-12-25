/* ❄️ 마지막 퇴근길 — 소리 (진짜 소리 파일 = lastride-sound-files.js · 아직 못 읽었거나 파일이 없는 것은 Web Audio 합성음)
   계속 나는 소리(엔진·바퀴·바람·히터·라디오 잡음)는 장면별 숫자표 MIX, 한 번 나는 소리는 아래 함수들.
   노래는 옛 녹음 한 곡을 라디오 소리로 걸러 틂. */
window.LRSound = (() => {
'use strict';
const F = window.LRFiles;
/* wind 바람 · howl 바람 우는 소리 · road 바퀴 · heat 히터 · hiss 라디오 잡음 · hum 사무실 전기 '웅'(다리에서 정전된 뒤로는 어디에도 없음) */
const MIX = {
    office: { wind: .16, howl: .10, road: 0,   heat: 0,   hiss: 0,   hum: .55 },
    table:  { wind: .19, howl: .13, road: 0,   heat: 0,   hiss: 0,   hum: 0 },
    room:   { wind: .22, howl: .17, road: 0,   heat: 0,   hiss: 0,   hum: 0 },
    shut:   { wind: .62, howl: .45, road: .5,  heat: .6,  hiss: 0,   hum: 0 },
    yest:   { wind: .03, howl: 0,   road: .75, heat: .45, hiss: .08, hum: 0 },
    city:   { wind: .10, howl: 0,   road: .8,  heat: .7,  hiss: .10, hum: 0 },
    out:    { wind: .32, howl: .12, road: .7,  heat: .7,  hiss: .14, hum: 0 },
    cross:  { wind: .42, howl: .2,  road: .7,  heat: .7,  hiss: .16, hum: 0 },
    bridge: { wind: .60, howl: .4,  road: .75, heat: .65, hiss: .22, hum: 0 },
    store:  { wind: .45, howl: .25, road: 0,   heat: .5,  hiss: 0,   hum: 0 },
    esc:    { wind: .60, howl: .4,  road: .85, heat: .5,  hiss: 0,   hum: 0 }, // 새 놀이 방식(?warm=1): 다리 탈출 · 얼음 위에서
    ice:    { wind: .50, howl: .30, road: 0,   heat: 0,   hiss: 0,   hum: 0 },
    last:   { wind: .85, howl: .7,  road: .45, heat: .35, hiss: 0,   hum: 0 }
};
const SONG = { // Love's Old Sweet Song(1884). 권리가 풀린 옛 녹음, 출처·권리 = docs/dev/commute/lastride-music-prompts.md
    url: 'audio/song-baker-1913.mp3', coda: 'audio/song-trio-1911.mp3',
    vol: { yest: .42, city: .38, out: .28, cross: .24, bridge: .20 }, codaVol: .30 }; // 라디오: 장면이 갈수록 멀어지고, 다리에서 cut()으로 끊기면 끝 · coda: 엔딩 ①·②·④의 연주
let ac, out, bed, fx, meter, N, L = null, cur = 'city', muted = false, hushed = false, radioUntil = 0, wip = -1, joint = 0, horn = 0, song = null, coda = null, simT = 0, boil = 0, real = false, solo = null;
try { muted = localStorage.getItem('lastride_muted_v1') === '1'; } catch (e) {}

const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to || bed); return g; };
const filt = (type, f, q, to) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 0.7; b.connect(to); return b; };
const noise = (to, rate = 1, brown) => { const s = ac.createBufferSource(); s.buffer = brown ? N.brown : N.white; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(0, Math.random() * 3); return s; };
const osc = (type, f, to) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to); o.start(); return o; };
const glide = (p, v, s = 0.3) => p.setTargetAtTime(v, ac.currentTime, s);
function make(brown) { const n = ac.sampleRate * 4, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (brown) { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5; } else d[i] = w; } const k = 2000; for (let i = 0; i < k; i++) d[i] = d[i] * i / k + d[n - k + i] * (1 - i / k); return b; }

function start() { // 처음 누른 순간에 부름
    if (ac) { if (ac.state === 'suspended' && !document.hidden) ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ac = new AC(); N = { white: make(0), brown: make(1) };
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 8; meter = ac.createAnalyser(); meter.fftSize = 2048; lim.connect(meter); meter.connect(ac.destination);
    out = ac.createGain(); out.gain.value = muted ? 0 : 0.9; out.connect(lim); bed = gain(.55, out); fx = gain(2.6, out); // 계속 나는 소리는 낮게, 짧은 소리는 또렷하게
    L = {};
    { const g = L.eng = gain(0), lp = L.engF = filt('lowpass', 150, .8, L.sEng = gain(1, g)); L.o1 = osc('sawtooth', 38, lp); L.o2 = osc('triangle', 76.6, lp); noise(filt('lowpass', 90, 1, gain(.5, g)), .8, 1); }      // 엔진
    { const g = L.road = gain(0); L.roadF = filt('lowpass', 420, .5, g); noise(L.roadF, .9, 1); L.crunch = gain(0); noise(filt('bandpass', 1700, .8, L.crunch), 1); }                                     // 바퀴 + 눈 밟는 소리
    { const g = L.sWind = gain(1, L.wind = gain(0)); L.windF = filt('bandpass', 380, .6, g); noise(L.windF, .7, 1); noise(filt('bandpass', 900, .5, gain(.10, g)), .8); }                                                    // 바람
    { const g = L.howl = gain(0); L.h1 = filt('bandpass', 420, 16, g); L.h2 = filt('bandpass', 640, 20, gain(.6, g)); noise(L.h1, 1); noise(L.h2, 1.1); }                                                 // 문틈에서 우는 바람
    { const g = L.heat = gain(0); noise(filt('lowpass', 650, .4, g), 1, 1); }
    { const g = L.hiss = gain(0), bp = filt('bandpass', 2400, .6, g); noise(bp, 1); }
    { const g = L.line = gain(0); noise(filt('bandpass', 1350, 1.1, g), .9); noise(filt('bandpass', 520, 2, gain(.7, g)), .8, 1); }                                                                                    // 전화 너머의 바람
    { const g = L.hum = gain(0); osc('sine', 100, g); osc('sine', 200.6, gain(.4, g)); osc('triangle', 50, gain(.5, g)); }
    ac.onstatechange = null; scene(cur); F.load(ac, fx, () => { // 이어지는 소리 파일이 다 오면 합성음과 바꿈
        L.rEng = gain(0, L.eng); L.engR = filt('lowpass', 600, .5, L.rEng); L.engB = F.loop('l-engine', L.engR);
        L.rWind = gain(0, L.wind); L.windR = filt('lowpass', 900, .4, L.rWind); F.loop('l-wind1', L.windR, .94); F.loop('l-wind2', L.windR, 1.06);
        L.town = gain(0); F.loop('l-city', filt('lowpass', 900, .5, L.town)); L.boil = gain(0); F.loop('l-boil', L.boil); L.tone = gain(0); F.loop('l-room', L.tone); useReal(!F.old);
    });
}
function useReal(on) { F.old = !on; if (!L || !L.engB) return; real = on; glide(L.sEng.gain, on ? .3 : 1); glide(L.rEng.gain, on ? 4 : 0); glide(L.sWind.gain, on ? .15 : 1); glide(L.rWind.gain, on ? .6 : 0); }
let held = false; const hold = on => { held = on; if (!ac) return; on ? ac.suspend() : ac.resume(); }; // 세로로 돌려 멈춘 동안
document.addEventListener('visibilitychange', () => { if (ac) { if (document.hidden) ac.suspend(); else if (!held) ac.resume(); } });
for (const e of ['pointerdown', 'keydown']) addEventListener(e, start, { capture: true });

function scene(n) {
    cur = n; hushed = false; wip = -1; joint = 0; horn = 4; radioUntil = 0; if (!L) return; stopCoda(.3); glide(out.gain, muted ? 0 : 0.9, .2);
    const v = SONG.url && SONG.vol[n]; if (!v) return stopSong(.8); if (n === 'city' || n === 'yest') stopSong(.3);
    if (!song) { const g = gain(0, out); song = { g }; spin(song, SONG.url, filt('highpass', 380, .7, filt('lowpass', 3000, .8, g)), 0); }
}
/* 노래는 통째로 읽어 틀기(아이폰은 누르지 않은 때의 <audio> 재생을 막음). 끝나면 6초 쉬고 다시 */
const load = u => fetch(u).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).catch(() => null);
async function spin(o, url, to, gap) {
    const b = o.buf || (o.buf = await load(url)); if (!b || o.off) return; const s = o.src = ac.createBufferSource(); s.buffer = b; s.connect(to); o.t0 = ac.currentTime + gap; s.start(o.t0); s.onended = () => { if (!o.off && o === song) spin(o, url, to, 6); };
}
const drop = (o, s) => { o.off = 1; glide(o.g.gain, 0, s); if (o.src) o.src.stop(ac.currentTime + s * 5); };
function stopSong(s) { if (song) { drop(song, s); song = null; } }
function stopCoda(s) { if (coda) { drop(coda, s); coda = null; } }
/* 매 프레임: 빠르기·장면에 맞춰 계속 나는 소리의 크기를 옮김 */
function update(st) {
    if (!L || hushed) return; const m = solo || MIX[cur], v = st.v / 13, t = st.t, now = ac.currentTime, dt = Math.max(0, t - simT); simT = t;
    const gust = cur === 'ice' && st.w ? (.42 + .16 * Math.sin(t * .5)) * (1 - .7 * st.w.fin) * (1 - .55 * st.w.dg) : .55 + .3 * Math.sin(t * .37) + .25 * Math.sin(t * .83 + 1.3) * Math.sin(t * .21) + .9 * (cur === 'out' ? st.gust || 0 : 0); // 바람이 불었다 잦아듦
    glide(L.eng.gain, st.dead ? 0 : (cur === 'store' ? .05 : .085 + .05 * v), st.dead ? .5 : .25); const rpm = 36 + 30 * v + Math.sin(t * 7) * .5; glide(L.o1.frequency, rpm, .15); glide(L.o2.frequency, rpm * 2.015, .15); glide(L.engF.frequency, 130 + 150 * v, .2);
    if (L.engB) { glide(L.engB.playbackRate, .75 + .55 * v, .2); glide(L.engR.frequency, 380 + 420 * v, .2); glide(L.windR.frequency, 500 + 1100 * gust, .5); glide(L.town.gain, real && (solo ? solo.town : cur === 'city') ? .28 : 0, .8); glide(L.boil.gain, real && (solo ? solo.boil : cur === 'table' && st.r) ? .28 : 0, .4); glide(L.tone.gain, real ? m.hum * .05 : 0, .5); }
    glide(L.road.gain, st.air ? 0 : m.road * v * .30, st.air ? .05 : .3); glide(L.roadF.frequency, 260 + 260 * v); glide(L.crunch.gain, m.road * v * (cur === 'city' ? .004 : .014) * (.7 + .3 * Math.sin(t * 11)), .05);
    const cal = (st.r ? 1 + 5 * st.r.white : 1) * (1 - .85 * (st.e ? st.e.calm : 0)) * (1 - .6 * (st.win || 0)), far = 1 - .35 * (st.e ? st.e.pi : 0); glide(L.line.gain, st.line ? .016 + .03 * Math.max(0, Math.sin(t * .9) * Math.sin(t * .37 + 1)) : 0, .25);
    glide(L.wind.gain, m.wind * gust * .55 * cal * far, .8); glide(L.windF.frequency, (260 + 260 * gust) * far, .5); glide(L.howl.gain, m.howl * Math.max(0, gust - .35) * (real ? .25 : .55) * cal * far, .5); glide(L.h1.frequency, 360 + 190 * gust, .6); glide(L.h2.frequency, 560 + 260 * gust, .7);
    glide(L.heat.gain, st.dead ? 0 : m.heat * .10, .8); glide(L.hiss.gain, (m.hiss * .05) + (now < radioUntil ? .035 : 0), .12); glide(L.hum.gain, m.hum * .035, .5);
    if (song) glide(song.g.gain, (st.dead && cur === 'yest' ? 0 : SONG.vol[cur] || 0) * (now < radioUntil ? .2 : 1), .3);
    if (!st.dead && cur !== 'yest' && !solo) { // 와이퍼: 화면의 와이퍼(3.4초마다 1.5초 왕복)와 같은 때에
        const c = t % 3.4, p = c < .75 ? 0 : c < 1.5 ? 1 : 2; if (p !== wip) { if (wip >= 0) { if (p === 0) sweep(1); else if (p === 1) { thud(.02); sweep(.8); } else thud(.03); } wip = p; }
    }
    if (cur === 'table' && st.r && !real && now > boil) { boil = now + .07 + Math.random() * .16; const k = Math.random(); tone('sine', 190 + k * 210, 330 + k * 260, .010 + .008 * k, .008, .05); }                                      // 찌개 보글보글
    if (cur === 'bridge' || (cur === 'esc' && st.land)) { const j = Math.floor(st.d / 20); if (j !== joint) { joint = j; if (st.v > 3) { thump(.05, 62); thump(.038, 58, .16 * 13 / st.v); } } }                                            // 다리 이음매 '덜컹덜컹'
    if (cur === 'city' && (horn -= dt) < 0) { horn = 5 + Math.random() * 7; farHorn(); }
}

/* ───────── 한 번 나는 소리 ───────── */
function env(g, peak, a, d, at = 0) { const t = ac.currentTime + at; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); return t + a + d + .05; }
function tone(type, f, f2, peak, a, d, at = 0, to) { const g = gain(0, to || fx), o = ac.createOscillator(), t = ac.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d); o.connect(g); o.start(t); o.stop(env(g, peak, a, d, at)); }
function burst(type, f, q, peak, a, d, at = 0, f2, brown) { const g = gain(0, fx), b = filt(type, f, q, g), s = ac.createBufferSource(), t = ac.currentTime + at; if (f2) { b.frequency.setValueAtTime(f, t); b.frequency.linearRampToValueAtTime(f2, t + a + d); } s.buffer = brown ? N.brown : N.white; s.loop = true; s.connect(b); s.start(t, Math.random() * 3); s.stop(env(g, peak, a, d, at)); }
const sweep = k => { if (F.play(k === 1 ? 'wipe1' : 'wipe2')) return;  burst('bandpass', 700, 1.4, .024 * k, .25, .45, 0, 1300); burst('bandpass', 2300, 9, .010 * k, .3, .3, .08, 1900); };
const thud = k => burst('lowpass', 240, 1, k * 3, .005, .09, 0, 0, 1);
const thump = (k, f, at = 0) => { tone('sine', f, f * .6, k, .006, .12, at); burst('lowpass', 300, .8, k * 1.6, .004, .08, at, 0, 1); };
function farHorn() { const p = ac.createStereoPanner ? ac.createStereoPanner() : null, lp = filt('lowpass', 750, .7, p || bed); if (p) { p.pan.value = Math.random() * 1.6 - .8; p.connect(bed); } const n = Math.random() < .5 ? 1 : 2, f = 330 + Math.random() * 90, hr = .7 + Math.random() * .3; if (F.play('horn', 1, 0, hr, lp)) { if (n > 1) F.play('horn', .8, .55, hr, lp); return; } for (let i = 0; i < n; i++) { tone('square', f, 0, .018, .03, .35 + Math.random() * .4, i * .5, lp); tone('square', f * 1.26, 0, .014, .03, .35, i * .5, lp); } }
const on = f => (...a) => { if (ac && ac.state === 'running' && !hushed) f(...a); };
const api = {
    hold,
    SONG, get song() { const f = o => o && o.t0 != null ? { t: +(ac.currentTime - o.t0).toFixed(1), g: +o.g.gain.value.toFixed(3) } : null; return { radio: f(song), coda: f(coda), state: ac && ac.state }; },
    coda() { if (!L || coda) return; stopSong(.5); const o = coda = { g: gain(0, meter) }; glide(o.g.gain, muted ? 0 : SONG.codaVol, 2.5); spin(o, SONG.coda, filt('highpass', 150, .7, filt('lowpass', 4200, .7, o.g)), 0); }, // 다른 소리가 꺼져도(hush) 이어짐
    msg: on(() => { for (const k of [0, .16]) { tone('sine', 168, 0, .05, .01, .09, k); burst('lowpass', 420, 2, .05, .01, .08, k, 0, 1); } tone('sine', 784, 0, .035, .006, .3, .02); tone('sine', 1175, 0, .026, .006, .45, .11); }), // 거치대에서 드르륵 + 알림
    send: on(() => tone('sine', 520, 900, .035, .01, .13)),
    key: on(() => burst('bandpass', 2600 + Math.random() * 700, 2, .10, .001, .03)),
    radio: on(sec => { radioUntil = ac.currentTime + sec; burst('bandpass', 1900, .6, .05, .01, .22); }),                                                                                                          // 방송 시작 '치직'
    ea: on(() => { for (let r = 0; r < 3; r++) { for (const [f, k] of [[620, 0], [930, .24]]) { tone('triangle', f, f * 1.06, .075, .015, .2, r * .8 + k); tone('sine', f * 1.5, 0, .03, .015, .2, r * .8 + k); } burst('lowpass', 420, 2, .07, .01, .42, r * .8, 0, 1); } }), // 긴급재난문자(지어낸 소리 — 진짜 재난 경보음과 다르게)
    blackout: on(() => { tone('sine', 120, 38, .11, .02, 1.5); burst('lowpass', 500, .8, .16, .01, .7, 0, 90, 1); }), // 도시 전기가 '우웅' 내려감
    alert: on(() => { for (let i = 0; i < 3; i++) tone('triangle', 853, 0, .05, .01, .16, i * .3, filt('bandpass', 1100, .7, fx)); }),                                                                                // 긴급 방송 삑삑삑
    cut: on(() => { if (cur === 'bridge') stopSong(.25); for (let i = 0; i < 9; i++) burst('bandpass', 900 + Math.random() * 2600, 1.2, .11, .003, .03 + Math.random() * .09, i * .11 + Math.random() * .08); }),                                             // 지지직 끊김
    ring: on(() => { for (const k of [0, 2.0]) for (const f of [440, 480]) tone('sine', f, 0, .022, .03, .95, k); }),
    pickup: on(() => { burst('bandpass', 1400, 1, .10, .005, .06); }),
    hang: on(() => { for (const k of [0, .28]) tone('sine', 425, 0, .025, .01, .16, k); }),
    hit: on(() => { thump(.2, 70); burst('lowpass', 900, .7, .22, .003, .28, 0, 200, 1); burst('bandpass', 3000, 2, .06, .002, .16, .03); }),
    skid: on(k => burst('bandpass', 900, 1, .10 * k, .08, .35, 0, 600)),
    lamp: on(k => { burst('bandpass', 3400, 3, .035 * k, .002, .05); burst('bandpass', 2600, 4, .03 * k, .002, .04, .22); burst('bandpass', 3000, 3, .03 * k, .002, .05, .5); burst('lowpass', 420, 1, .09 * k, .003, .14, .72, 0, 1); }), // 가로등 파직 파직… 툭
    door: on(() => { for (const [f, k, p] of [[2480, 0, .030], [3130, .05, .022], [2510, .21, .018], [3170, .27, .012]]) { tone('sine', f, 0, p, .002, .55, k); tone('sine', f * 2.41, 0, p * .35, .001, .22, k); } }), // 편의점 문에 달린 종 딸랑(정전이라 딩동은 안 남)
    puff: on(() => { burst('bandpass', 620, .8, .11, .05, .24, 0, 1500); burst('highpass', 2400, .6, .020, .05, .20, .01); }),                                                                            // 촛불을 '후'
    breath: on(k => { burst('bandpass', 520, .7, .050 * k, .35, .75, 0, 300); burst('highpass', 1900, .5, .010 * k, .30, .6, .05); }),                                                                       // 유리에 '하아' 입김
    fail: on(() => { for (const [f, k] of [[330, 0], [262, .16]]) tone('sine', f, 0, .035, .008, .14, k); }),                                                                                              // 보내지 못함 '둑둑'
    creak: on(() => { burst('bandpass', 2600, 1, .16, .002, .10); for (const [f, g, a] of [[310, 420, 0], [470, 360, .16]]) tone('sawtooth', f, g, .020, .06, .5, a, filt('bandpass', f * 3, 5, fx)); thump(.13, 62, .05); burst('highpass', 1600, .6, .05, .02, .5, .10); }), // 얼음이 깨지며 문이 열림
    engineOff: on(() => { burst('lowpass', 420, 1, .10, .003, .16, 0, 120, 1); tone('sine', 62, 34, .06, .01, .55); for (const [k, v] of [[1.5, 1], [2.3, .8], [3.6, .65], [5.3, .45]]) tone('triangle', 2900, 2500, .010 * v, .001, .05, k); }), // 시동을 끔 → 식는 엔진이 틱… 틱
    take: on(() => { for (let i = 0; i < 5; i++) burst('highpass', 2800, .7, .022, .004, .04, i * .055 + Math.random() * .02); burst('lowpass', 500, 1, .10, .004, .07, .75, 0, 1); }),                                   // 비닐 부스럭 → 내려놓음
    sign: on(() => tone('triangle', 330, 392, .045, .02, .5)),
    off: on(() => { burst('bandpass', 2200, 1.5, .09, .001, .025); burst('lowpass', 700, 1, .10, .002, .05, .015, 0, 1); }),                                                                                            // 딸깍(모니터·스탠드 끔)
    keys: on(() => { for (let i = 0; i < 7; i++) tone('sine', 3100 + Math.random() * 2400, 0, .012, .002, .10, i * .07 + Math.random() * .04); }),
    carDoor: on(() => { thump(.10, 72); burst('lowpass', 1400, .8, .10, .002, .10, .01, 260, 1); }),
    ignite: on(() => { for (let i = 0; i < 9; i++) { burst('bandpass', 240 + i * 8, 2, .10, .02, .05, i * .085, 0, 1); tone('sawtooth', 92 + i * 2, 0, .010, .02, .05, i * .085, filt('lowpass', 500, .7, fx)); } tone('sawtooth', 70, 38, .045, .08, 1.5, .78, filt('lowpass', 230, .8, fx)); }), // 시동
    dish: on(() => { for (const [f, k, a] of [[2350, .030, 0], [3920, .016, .004], [5600, .008, .008], [2600, .014, .19]]) tone('sine', f, 0, k, .001, .22, a); burst('bandpass', 3200, 2, .03, .001, .02); }),                                                    // 숟가락이 그릇에 '달그락'
    enter: on(() => { for (let i = 0; i < 4; i++) thump(.045 + i * .008, 84, i * .42); burst('bandpass', 1900, 2, .09, .001, .03, 1.9); burst('lowpass', 900, 1, .07, .05, .30, 2.0, 500, 1); thump(.10, 66, 2.9); burst('bandpass', 1500, 1.6, .07, .001, .04, 2.93); }),                // 발소리 → 문 열리고 닫힘
    jam: on(() => { burst('bandpass', 1700, 2, .13, .001, .03); burst('bandpass', 1100, 2, .10, .001, .04, .07); thump(.12, 58, .16); burst('lowpass', 380, 1, .16, .02, .22, .17, 160, 1); }),                                         // 문이 눈에 막혀 '덜컥, 퍽'
    fall: on((id, k) => ({ // 무너지는 소리(lastride-fall.js CUE)
        zap: () => { for (let i = 0; i < 7; i++) burst('bandpass', 2200 + Math.random() * 3200, 3, .07 * k, .001, .02 + Math.random() * .05, i * .045 + Math.random() * .03); tone('sawtooth', 118, 96, .018 * k, .004, .30, 0, filt('bandpass', 900, 1, fx)); },
        snap: () => { burst('bandpass', 1500, 1.4, .20 * k, .001, .06); thump(.12 * k, 96); tone('triangle', 620, 380, .035 * k, .002, .22, .01); },
        groan: () => { for (const [f, g, a] of [[96, 71, 0], [141, 104, .12], [233, 160, .3]]) tone('sawtooth', f, g, .045 * k, .18, .9, a, filt('bandpass', f * 4, 3, fx)); },
        crash: () => { thump(.20 * k, 58); burst('lowpass', 1300, .8, .24 * k, .002, .5, 0, 260, 1); for (const f of [410, 655, 1130, 1780]) tone('triangle', f, f * .94, .030 * k, .001, .35 + Math.random() * .3, Math.random() * .04); burst('bandpass', 3600, 1.5, .07 * k, .001, .2, .02); },
        glass: () => { burst('highpass', 3200, .7, .10 * k, .001, .16); for (let i = 0; i < 12; i++) tone('sine', 2600 + Math.random() * 4600, 0, .013 * k, .001, .07 + Math.random() * .12, Math.random() * .45); },
        boom: () => { burst('bandpass', 1900, 1.2, .16 * k, .001, .07); tone('sine', 105, 42, .15 * k, .004, .5); burst('lowpass', 420, .8, .18 * k, .003, .45, .02, 110, 1); burst('bandpass', 3400, 3, .05 * k, .001, .16, .12); }, // 변압기 '펑'
        twang: () => { for (const [f, g, a, d] of [[1450, 260, .05, .5], [210, 52, .07, 1.1], [640, 120, .035, .8]]) tone('sawtooth', f, g, a * k, .002, d, 0, filt('bandpass', f * .8, 1.2, fx)); burst('bandpass', 2600, 1, .08 * k, .02, .5, .03, 700); }, // 굵은 쇠줄이 끊겨 휘청
        rumble: () => { burst('lowpass', 170, .8, .42 * k, .8, 4.6, 0, 70, 1); tone('sine', 46, 31, .10 * k, .6, 4.2); burst('bandpass', 420, .7, .06 * k, .8, 3.8, .3, 180, 1); },
        splash: () => { burst('lowpass', 900, .6, .20 * k, .05, 1.5, 0, 240, 1); burst('highpass', 1500, .5, .030 * k, .12, 1.4, .08); },
        crate: () => { for (const a of [0, .13, .3]) { thump(.10 * k, 90, a); burst('bandpass', 700, 1.2, .12 * k, .002, .09, a); } },
        swing: () => burst('bandpass', 260, .7, .20 * k, .18, .4, 0, 700, 1),
        jump: () => burst('bandpass', 420, .6, .16 * k, .25, 1.0, 0, 1100, 1),
        land: () => { thump(.24 * k, 52); burst('lowpass', 700, .8, .2 * k, .003, .25, 0, 160, 1); },
        dark: () => { tone('sine', 120, 38, .08 * k, .02, 1.3); },
        thump: () => { thump(.22 * k, 48); burst('lowpass', 520, .7, .32 * k, .01, .9, 0, 120, 1); burst('highpass', 1800, .6, .035 * k, .10, 1.1, .1); } // 눈과 지붕이 '쿵' + 눈가루
    })[id]()),
    ice: on((n, k = 1, rate = 1) => F.play(n, k, 0, rate)), // 얼음: sing 멀리서 욺 · tick 갈라짐 · heart 심장(파일만)
    die: on(() => tone('sine', 440, 220, .03, .01, .35)),
    step: on(k => { burst('bandpass', 1500 + Math.random() * 500, .9, .085 * k, .02, .10); burst('highpass', 2600, .6, .028 * k, .03, .12, .05); thump(.035 * k, 60); }), // 눈 밟는 소리 '뽀드득'
    knock: on(() => { for (const k of [0, .34, .68]) { thump(.15, 92, k); burst('bandpass', 1250, 1.6, .13, .001, .16, k + .004); burst('bandpass', 2700, 4, .035, .004, .30, k + .02); } }), // 셔터 '쾅쾅쾅' + 철판 떨림
    warn: on(() => { for (const k of [0, .42, .84]) tone('triangle', 1040, 0, .040, .006, .16, k); }), // 계기판 경고음
    plow: on(k => { burst('lowpass', 620, .7, .20 * k, .04, .42, 0, 180, 1); burst('highpass', 1500, .5, .028 * k, .05, .40); thump(.09 * k, 54, .05); }), // 눈 둔덕을 '퍽' 밀고 감
    stall: on(() => { for (let i = 0; i < 6; i++) thump(.07 - i * .009, 48 - i * 3, i * (.17 + i * .03)); }),                                                                                                             // 시동이 꺼지며 털털
    hush: () => { if (!L) return; hushed = true; glide(out.gain, 0, 1.2); },
    scene, update, start,
    get muted() { return muted; }, mute(m) { muted = m; try { localStorage.setItem('lastride_muted_v1', m ? '1' : '0'); } catch (e) {} if (out && !hushed) glide(out.gain, m ? 0 : .9, .05); if (coda) glide(coda.g.gain, m ? 0 : SONG.codaVol, .05); },
    level() { if (!meter) return null; const d = new Float32Array(2048); meter.getFloatTimeDomainData(d); let s = 0, p = 0; for (const x of d) { s += x * x; p = Math.max(p, Math.abs(x)); } return [Math.sqrt(s / 2048), p]; },
    get state() { return ac ? ac.state : 'none'; },
    get real() { return real; }, useReal, wipe: on(k => sweep(k)), farHorn: on(() => farHorn()), solo(m) { solo = m; } // 듣기 화면(lastride-sounds.html)용
};
/* 파일이 있으면 파일로, 없으면 위의 합성음으로. [필요한 파일, 내는 법] */
const p = F.play, FALL = { thump: k => p('boom', .8 * k), boom: k => p('boom', k, 0, .85), dark: k => p('blackout', .8 * k, 0, .85), snap: k => p('snap', k, 0, .8) };
const REAL = {
    hit: [['hit'], () => p('hit')], skid: [['skid'], k => p('skid', Math.min(1.3, k))], blackout: [['blackout'], () => p('blackout')],
    msg: [['vibrate', 'ping'], () => { p('vibrate'); p('ping', 1, .06); }], send: [['send'], () => p('send')], key: [['key'], () => p('key')],
    breath: [['breath'], k => p('breath', k)], puff: [['puff'], () => p('puff')], step: [['step'], k => p('step', k)], carDoor: [['cardoor'], () => p('cardoor')], ignite: [['ignite'], () => p('ignite')],
    door: [['bell'], () => p('bell')], take: [['bag', 'thud'], () => { p('bag'); p('thud', .5, .85); }], off: [['click'], () => p('click')], keys: [['keys'], () => p('keys')], dish: [['dish'], () => p('dish')],
    creak: [['icecrack', 'creak'], () => { p('icecrack'); p('thud', .6, .05); p('creak', 1, .16); }], jam: [['latch', 'thud'], () => { p('latch'); p('latch', .8, .12, .9); p('thud', 1, .18, .8); }],
    enter: [['floor', 'dooropen', 'doorshut'], () => { for (let i = 0; i < 4; i++) p('floor', .6 + i * .13, i * .42); p('dooropen', 1, 1.8); p('doorshut', 1, 2.85); }],
    knock: [['metal', 'knock'], () => { for (const a of [0, .34, .68]) { p('metal', 1, a, .75); p('knock', 1, a); } }], plow: [['step', 'thud'], k => { p('step', 1.5 * k, 0, .6); p('thud', .5 * k, .04, .7); }],
    stall: [[], () => F.wind('l-engine', 1.3, .28)],
    fall: [[], (id, k = 1) => (FALL[id] || (F.ONE[id] ? () => p(id, k) : () => false))(k)]
};
for (const n in REAL) { const syn = api[n], [need, go] = REAL[n]; api[n] = (...a) => { if (!ac || ac.state !== 'running' || hushed) return; if (need.length ? F.has(...need) : go(...a)) { if (need.length) go(...a); } else syn(...a); }; }
{ const syn = api.engineOff; api.engineOff = () => { if (ac && ac.state === 'running' && !hushed) F.wind('l-engine', .9, .26); syn(); }; }
return api;
})();
