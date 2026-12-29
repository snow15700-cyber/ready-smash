/* 05-audio.js — 배경음악 · 효과음 · 음소거
   ※ index.html에 적힌 순서대로 불러와야 함 (앞 파일의 변수·함수를 뒤 파일이 씀) */

/* ==========================================
   배경음악 (파일 안에 내장)
   - 출근길/퇴근길/소풍길: 게임 중 반복 재생
   - result: 결과 화면에서 1회 재생
   ========================================== */
// 음원 위치
// - 파일 하나 방식: 음악 데이터가 파일 '맨 뒤'에 들어 있음 → 화면은 먼저 뜨고 음악은 뒤이어 받아짐
// - 폴더 방식: 같은 폴더의 audio/*.mp3
const AUDIO_KEYS = ['morning', 'evening', 'night', 'gacha', 'lobby'];
// 세 길의 곡 = 원래 곡. 앞부분을 늘려 60초(9시 정각)에 터지게 한 것(scripts/cm-music.py)은 사용자 '별로'라 끔 — 들어 보기 = 주소에 ?long=1 (새 곡이 오면 이 칸으로)
const LONG_SONG = /[?&]long=1/.test(location.search);
const AUDIO_FILE = LONG_SONG ? { morning: 'morning-long', evening: 'evening-long', night: 'night-long' } : {};
const EMBEDDED_AUDIO = !!window.AUDIO_EMBEDDED;
window.__audReady = window.__audReady || {};
const trackUrl = {};
// 곡 주소 얻기 (파일 하나 방식이면 처음 필요할 때 한 번만 풀어서 씀). 아직 받는 중이면 null
function getTrack(k) {
    if (trackUrl[k]) return trackUrl[k];
    if (!EMBEDDED_AUDIO) return (trackUrl[k] = 'audio/' + (AUDIO_FILE[k] || k) + '.mp3');
    if (!window.__audReady[k]) return null;
    const el = document.getElementById('aud-' + k);
    if (!el || !el.textContent) return null;
    try {
        const bin = atob(el.textContent.trim());
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        el.textContent = ''; // 메모리 절약
        return (trackUrl[k] = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' })));
    } catch (e) { return null; }
}
const BGM_SRC = {};
AUDIO_KEYS.forEach(k => Object.defineProperty(BGM_SRC, k, { get: () => getTrack(k), enumerable: true }));
// 곡을 미리 풀어두기 (한가할 때) / 폴더 방식이면 미리 받아두기
function prepareTrack(k) {
    if (trackUrl[k]) return;
    const run = () => { const u = getTrack(k); if (u && !EMBEDDED_AUDIO) { try { fetch(u).catch(() => {}); } catch (e) {} } };
    (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(run);
}
// 소리 없는 아주 짧은 소리 (음악이 아직 안 받아졌을 때 아이폰 재생기 잠금만 풀어두는 용도)
const SILENT_SRC = (() => {
    const n = 800, buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
    const w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true);
    v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 16000, true);
    v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
})();
/* ---------- 오디오 (Web Audio 게인으로 페이드, 아이폰 대응) ----------
   - 배경음악: <audio> 요소 1개를 재사용하고 곡(src)만 교체 (아이폰 잠금 해제 유지)
   - 음량/페이드: 요소 → GainNode → 스피커 (아이폰은 audio.volume을 무시하므로 게인으로 조절)
   - 카운트다운 "뚜": 오실레이터로 합성 (음원 파일 없음) */
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} // iOS 17+: 무음 스위치 무시

const VOLUME = { lobby: 0.9, morning: LONG_SONG ? 0.6 : 0.55, evening: LONG_SONG ? 0.6 : 0.55, night: LONG_SONG ? 0.6 : 0.55 };
const FADE_OUT = 0.5, FADE_IN = 0.8;
const musicEl = new Audio();
musicEl.loop = true; musicEl.preload = 'auto'; musicEl.setAttribute('playsinline', '');
const sfxEl = new Audio();   // 동전 소리: 데이터가 받아지면 연결
sfxEl.preload = 'auto'; sfxEl.setAttribute('playsinline', '');
let currentMusic = null;      // 지금 틀어야 하는 곡
let isMuted = false;
try { isMuted = localStorage.getItem('racingMuted') === '1'; } catch (e) {}

/* ---------- 차 안 라디오 (로비 = 라디오 · 달릴 때 = 트임 · 부딪히면 = 먹먹) ----------
   lo~hi 사이 소리만 남기고 가운데(mid)를 키움. vol = 곡 음량에 곱하는 값 */
const TONES = {
    open:  { lo: 10,  hi: 20000, mid: 0, vol: 1 },
    radio: { lo: 320, hi: 2600,  mid: 5, vol: 0.85 },
    crash: { lo: 10,  hi: 520,   mid: 0, vol: 0.9 }
};
let tone = 'open', toneFx = null;
function buildTone() {
    const f = (type, hz, q) => { const b = actx.createBiquadFilter(); b.type = type; b.frequency.value = hz; b.Q.value = q; return b; };
    toneFx = { lo: f('highpass', 10, 0.7), mid: f('peaking', 1300, 0.8), hi: f('lowpass', 20000, 0.7), hi2: f('lowpass', 20000, 0.7) };
    toneFx.mid.gain.value = 0;
    musicSrc.connect(toneFx.lo); toneFx.lo.connect(toneFx.mid); toneFx.mid.connect(toneFx.hi); toneFx.hi.connect(toneFx.hi2); toneFx.hi2.connect(musicGain);
}
function setTone(name, sec = 0) {
    tone = name; if (!toneFx) return;
    const T = TONES[name], t = actx.currentTime, to = (p, v, exp) => {
        const now = p.value; p.cancelScheduledValues(t); p.setValueAtTime(now, t);
        if (sec <= 0) p.setValueAtTime(v, t); else if (exp) p.exponentialRampToValueAtTime(v, t + sec); else p.linearRampToValueAtTime(v, t + sec);
    };
    to(toneFx.lo.frequency, T.lo, true); to(toneFx.hi.frequency, T.hi, true); to(toneFx.hi2.frequency, T.hi, true); to(toneFx.mid.gain, T.mid);
}
const musicVol = k => (VOLUME[k] || 0.55) * TONES[tone].vol;
// 채널 돌리는 '치직'
let hissBuf = null;
function playHiss() {
    if (!actx || isMuted || actx.state !== 'running') return;
    if (!hissBuf) { hissBuf = actx.createBuffer(1, actx.sampleRate * 0.5, actx.sampleRate); const d = hissBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (0.55 + 0.45 * Math.sin(i / 260) * Math.sin(i / 47)); }
    const t = actx.currentTime, s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
    s.buffer = hissBuf; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(1100, t); f.frequency.exponentialRampToValueAtTime(2600, t + 0.32);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.11, t + 0.03); g.gain.setValueAtTime(0.11, t + 0.18); g.gain.linearRampToValueAtTime(0, t + 0.38);
    s.connect(f); f.connect(g); g.connect(masterGain); s.start(t); s.stop(t + 0.4);
}

// Web Audio 그래프 (미지원 브라우저면 audio.volume으로 대체)
let actx = null, masterGain = null, musicGain = null, sfxGain = null, musicSrc = null;
try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
        actx = new AC();
        masterGain = actx.createGain(); masterGain.gain.value = isMuted ? 0 : 1; masterGain.connect(actx.destination);
        musicGain = actx.createGain(); musicGain.gain.value = 0; musicGain.connect(masterGain);
        sfxGain = actx.createGain(); sfxGain.gain.value = 0.8; sfxGain.connect(masterGain);
        musicSrc = actx.createMediaElementSource(musicEl); buildTone();   // 음악 → 소리 거르기(setTone) → 음량
        actx.createMediaElementSource(sfxEl).connect(sfxGain);
    }
} catch (e) { actx = null; }

// 테스트·디버그용: 곡별 재생 상태
const BGM = {};
['morning', 'evening', 'night', 'lobby'].forEach(k => Object.defineProperty(BGM, k, { get: () => ({ paused: !(currentMusic === k && !musicEl.paused) }) }));
Object.defineProperty(BGM, 'gacha', { get: () => sfxEl });

function tryPlay(el) {
    try { const p = el.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
}
// 음악 음량을 target까지 sec초 동안 부드럽게
function rampMusic(target, sec) {
    if (actx) {
        const g = musicGain.gain, t = actx.currentTime;
        g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
        g.linearRampToValueAtTime(target, t + Math.max(0.01, sec));
    } else {
        musicEl.volume = Math.min(1, target); // 대체 경로 (페이드 없이)
    }
}
let musicTimer = null;
// 음악 페이드아웃 후 정지
function stopAllMusic(fadeSec = 0) {
    currentMusic = null;
    clearTimeout(musicTimer);
    if (fadeSec > 0 && !musicEl.paused) {
        rampMusic(0, fadeSec);
        musicTimer = setTimeout(() => { if (!currentMusic) musicEl.pause(); }, fadeSec * 1000 + 30);
    } else { rampMusic(0, 0.01); musicEl.pause(); }
}
// 곡 재생 (fadeSec만큼 페이드인)
// at = 곡의 어디부터 (초), sound = 소리 거르기 (TONES)
function playMusic(key, fadeSec = FADE_IN, at = 0, sound = 'open') {
    if (key === 'gacha') { playGachaSound(); return; }
    if (!AUDIO_KEYS.includes(key)) return;
    clearTimeout(musicTimer);
    currentMusic = key;
    setTone(sound);
    const src = BGM_SRC[key];
    if (!src) {
        // 아직 음악을 받는 중: 소리 없는 소리로 재생기를 열어두고, 받아지는 순간 onAudioReady에서 재생
        if (musicEl.dataset.key !== '_silent') { musicEl.src = SILENT_SRC; musicEl.dataset.key = '_silent'; }
        tryPlay(musicEl);
        return;
    }
    if (musicEl.dataset.key !== key) { musicEl.src = src; musicEl.dataset.key = key; }
    setMusicRate(1);   // 새로 틀 땐 항상 원래 빠르기 (무한모드 1.1배 해제)
    try { musicEl.currentTime = at; } catch (e) {}
    musicEl.muted = isMuted && !actx;
    if (actx) { musicEl.volume = 1; musicGain.gain.cancelScheduledValues(actx.currentTime); musicGain.gain.setValueAtTime(0, actx.currentTime); }
    tryPlay(musicEl);
    rampMusic(musicVol(key), fadeSec);
}
/* ---------- 코스 음악 끊김 없이 반복 ----------
   원래 곡: 끝에 페이드아웃·무음(2~5초)이 있어서 음악이 실제로 끝나는 end에서 바로 start로.
   늘린 곡: 60초에 터진 뒤의 구간만 되풀이 (숫자 = scripts/cm-music.py가 알려 준 자리).
   넘어갈 때 0.1초만 살짝 줄였다 키워 튀는 소리를 감춤. */
const MUSIC_LOOP = !LONG_SONG ? {
    morning: { start: 0,   end: 65.2 },   // 65.4초부터 2.7초 무음
    evening: { start: 0.2, end: 56.0 },   // 55.5초부터 페이드아웃 + 1.8초 무음
    night:   { start: 0,   end: 62.4 }    // 63.2초부터 2.3초 무음
} : {
    morning: { start: 61.762, end: 132.603 },
    evening: { start: 62.298, end: 129.486 },
    night:   { start: 62.493, end: 118.475 }
};
let loopJumping = false;
function tickMusicLoop() {
    const k = currentMusic, lp = MUSIC_LOOP[k];
    if (!lp || loopJumping || musicEl.paused || musicEl.dataset.key !== k) return;
    if (musicEl.currentTime < lp.end - 0.1) return;
    loopJumping = true;
    rampMusic(0, 0.1);
    setTimeout(() => {
        loopJumping = false;
        if (currentMusic !== k || musicEl.dataset.key !== k) return;   // 그 사이 곡이 바뀌었거나 멈췄으면 그대로
        try { musicEl.currentTime = lp.start; } catch (e) {}
        if (!musicEl.paused && gameState !== 'COUNTDOWN') rampMusic(musicVol(k), 0.12);
    }, 100);
}

// 터지는 자리가 시계의 9시 정각과 맞게: 처음에 늦게 틀어졌으면 그만큼 건너뛰고, 그 뒤 작은 차이는 귀에 안 띄게(1.5%까지) 빠르기로 맞춤
let syncSeekAt = 0;
function syncMusicToClock(t) {
    const k = currentMusic;
    if (!AUDIO_FILE[k] || EMBEDDED_AUDIO || t >= 60 || musicEl.paused || musicEl.dataset.key !== k || musicEl.readyState < 3) return;
    const off = t - musicEl.currentTime;
    if (Math.abs(off) > 1 || (t < 3 && Math.abs(off) > 0.12)) {
        if (!musicEl.seeking && performance.now() - syncSeekAt > 700) { syncSeekAt = performance.now(); try { musicEl.currentTime = t; } catch (e) {} }
        return;
    }
    setMusicRate(Math.abs(off) < 0.03 ? 1 : 1 + Math.max(-0.015, Math.min(0.015, off * 0.1)));
}
// 음악 빠르기
function setMusicRate(r) {
    try {
        musicEl.preservesPitch = false; musicEl.webkitPreservesPitch = false; musicEl.mozPreservesPitch = false;
        if (musicEl.playbackRate !== r) musicEl.playbackRate = r;
        musicEl.defaultPlaybackRate = r;
    } catch (e) {}
}
function ensureSfx() {
    if (sfxEl.dataset.key === 'gacha') return true;
    const u = BGM_SRC.gacha;
    if (u) { sfxEl.src = u; sfxEl.dataset.key = 'gacha'; return true; }
    if (!sfxEl.src) sfxEl.src = SILENT_SRC;
    return false;
}
// 파일 맨 뒤의 음악 데이터가 하나씩 다 받아질 때마다 불림
window.onAudioReady = function (k) {
    if (k === 'gacha') { ensureSfx(); return; }
    if (currentMusic === k && musicEl.dataset.key !== k) playMusic(k);   // 기다리던 곡이면 바로 재생
    else if (k === selectedTheme) prepareTrack(k);
};
function playGachaSound() {
    if (!ensureSfx()) return;   // 아직 동전 소리를 받는 중이면 생략
    sfxEl.muted = isMuted && !actx;
    if (!actx) sfxEl.volume = 0.8;
    try { sfxEl.currentTime = 0; } catch (e) {}
    tryPlay(sfxEl);
}
// 카운트다운 신호음: high=false → 3·2·1 "뚜", true → GO "뚜~"(한 옥타브 위, 길게)
/* ---------- 3·2·1·GO (광장 🔀 빠른 매치·탁구와 같은 레이싱 출발 신호, 12/8 사용자 요청) ----------
   본 소리는 src/audio.js playCountdown (1초 간격용). 09시는 숫자가 0.5초 간격이라 '삐'의 꼬리만 짧게 줄인 버전.
   GO는 뒤에 이어지는 숫자가 없으니 길이 그대로. high = GO */
let beepNoise = null;
function cdNote(dest, when, f, type, amp, hold, rel, lp) {
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, when);
    let last = o;
    if (lp) { const b = actx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = lp; b.Q.value = 0.7; o.connect(b); last = b; }
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(amp, when + 0.006);
    g.gain.setValueAtTime(amp, when + hold);
    g.gain.setTargetAtTime(0, when + hold, rel / 3);
    last.connect(g); g.connect(dest); o.start(when); o.stop(when + hold + rel * 2 + 0.05);
}
function playBeep(high) {
    if (!actx || isMuted) return;
    const t = actx.currentTime, out = actx.createGain();
    out.gain.value = 1.1; out.connect(masterGain);
    const E5 = 659.25;
    if (high) {
        cdNote(out, t, E5, 'sawtooth', 0.05, 0.4, 1.0, 2400);
        cdNote(out, t, E5 * 1.5, 'sawtooth', 0.06, 0.4, 0.9, 2600);   // 시(B5) — 밝은 'GO'
        cdNote(out, t, E5 / 4, 'triangle', 0.14, 0.4, 1.0);           // 바닥음 (E3)
        cdNote(out, t, E5 * 3, 'sine', 0.02, 0.3, 0.6);
        // 앞머리 '칙'
        if (!beepNoise) {
            beepNoise = actx.createBuffer(1, actx.sampleRate * 0.1, actx.sampleRate);
            const d = beepNoise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        }
        const s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
        s.buffer = beepNoise; f.type = 'bandpass'; f.frequency.value = 5200; f.Q.value = 0.8;
        g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + 0.08);
    } else {   // 짧은 '삐' (본 소리 0.22초 유지·0.6초 사라짐 → 0.12초·0.3초)
        cdNote(out, t, E5, 'square', 0.045, 0.12, 0.3, 2000);
        cdNote(out, t, E5 / 2, 'sine', 0.05, 0.12, 0.25);
        cdNote(out, t, E5 / 4, 'triangle', 0.1, 0.1, 0.2);   // 낮은 '둥' (E3)
    }
}
/* ---------- 무한모드 돌입 효과음 (뱃고동 "뿌우-") ----------
   음원 파일 없이 합성. HORN_STYLE을 바꾸면 소리가 바뀜 (A 뱃고동 / B 뿌웅뿌웅 / C 트럭 경적 / D 증기선) */
const HORN_STYLE = 'B';
const HORN_PRESETS = {
    A: [{ at: 0,    dur: 1.3,  freqs: [87, 87.6, 43.6], lp: 520,  attack: 0.12, release: 0.55, gain: 0.30 }],
    B: [{ at: 0,    dur: 0.32, freqs: [116, 116.8, 58], lp: 1100, attack: 0.05, release: 0.18, gain: 0.42 },
        { at: 0.45, dur: 0.6,  freqs: [116, 116.8, 58], lp: 1100, attack: 0.05, release: 0.35, gain: 0.42 }],
    C: [{ at: 0,    dur: 0.85, freqs: [233, 294, 350],  lp: 1600, attack: 0.02, release: 0.2,  gain: 0.28, bend: -0.04 }],
    D: [{ at: 0,    dur: 1.2,  freqs: [98, 147, 49],    lp: 600,  attack: 0.08, release: 0.5,  gain: 0.26, rise: 0.15 }]
};
function playHorn(style) {
    if (!actx || isMuted) return;
    const t0 = actx.currentTime + 0.02;
    (HORN_PRESETS[style || HORN_STYLE] || HORN_PRESETS.A).forEach(v => {
        const t = t0 + v.at, end = t + v.dur;
        const lp = actx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = v.lp; lp.Q.value = 1.2;
        const g = actx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(v.gain, t + v.attack);
        g.gain.setValueAtTime(v.gain, end);
        g.gain.linearRampToValueAtTime(0, end + v.release);
        lp.connect(g); g.connect(masterGain);
        v.freqs.forEach((f, i) => {
            const o = actx.createOscillator();
            o.type = i === 2 ? 'square' : 'sawtooth';   // 세 번째는 낮게 깔리는 울림
            if (v.rise) { o.frequency.setValueAtTime(f * (1 - v.rise), t); o.frequency.exponentialRampToValueAtTime(f, t + 0.28); }
            else o.frequency.setValueAtTime(f, t);
            if (v.bend) o.frequency.linearRampToValueAtTime(f * (1 + v.bend), end + v.release);
            const og = actx.createGain(); og.gain.value = i === 2 ? 0.45 : 0.6;
            o.connect(og); og.connect(lp);
            o.start(t); o.stop(end + v.release + 0.05);
        });
    });
}

function toggleMute() {
    isMuted = !isMuted;
    if (actx) {
        const t = actx.currentTime; masterGain.gain.cancelScheduledValues(t);
        masterGain.gain.setValueAtTime(masterGain.gain.value, t); masterGain.gain.linearRampToValueAtTime(isMuted ? 0 : 1, t + 0.15);
    } else { musicEl.muted = isMuted; sfxEl.muted = isMuted; }
    document.getElementById('muteBtn').innerHTML = isMuted ? '<svg class="ic big" aria-hidden="true"><use href="#i-volume-x"/></svg>' : '<svg class="ic big" aria-hidden="true"><use href="#i-volume-2"/></svg>';
    try { localStorage.setItem('racingMuted', isMuted ? '1' : '0'); } catch (e) {}
    if (!isMuted && currentMusic && musicEl.paused && gameState !== 'PAUSED') tryPlay(musicEl);
}
// 로비 = 지금 고른 길의 곡이 라디오에서. 방송처럼 계속 흐르고 있어서, 채널을 돌렸다 오면 그만큼 지나가 있음
const radioKey = () => Story.on ? 'lobby' : selectedTheme;   // ❄️ 이야기 길은 곡이 없어 옛 로비 곡
const radioOn = () => tone === 'radio' && currentMusic === radioKey();
function playRadio(fadeSec = FADE_IN) {
    if (radioOn()) { if (musicEl.paused) tryPlay(musicEl); return; }
    const k = radioKey(), lp = MUSIC_LOOP[k], now = performance.now() / 1000;
    playMusic(k, fadeSec, lp ? lp.start + now % (lp.end - lp.start - 2) : now % 110, 'radio');
}

// 터치할 때마다: 처음이면 오디오 잠금 해제, 이후엔 막혀서 멈춘 음악이 있으면 다시 재생
let sfxUnlocked = false;
function onUserGesture() {
    if (actx && actx.state !== 'running') { try { actx.resume(); } catch (e) {} }
    if (!sfxUnlocked) {                       // 동전 소리 요소도 미리 잠금 해제 (소리 없이)
        sfxUnlocked = true;
        ensureSfx();
        const prevMuted = sfxEl.muted; sfxEl.muted = true;
        try {
            const p = sfxEl.play();
            if (p && p.then) p.then(() => { sfxEl.pause(); sfxEl.currentTime = 0; sfxEl.muted = prevMuted; })
                              .catch(() => { sfxEl.muted = prevMuted; sfxUnlocked = false; });
        } catch (e) { sfxUnlocked = false; }
    }
    if (gameState === 'LOBBY' && !fading && !pendingTheme && !radioOn()) { playRadio(); return; }
    if (gameState === 'PAUSED') return;   // 3-2-1이 끝나면 길과 같이 다시 나옴 (14b-leave.js)
    if (currentMusic && musicEl.paused) { tryPlay(musicEl); return; }
    if (!currentMusic && !musicEl.src) {      // 음악 없는 화면에서 첫 터치: 요소만 잠금 해제
        musicEl.src = SILENT_SRC; musicEl.dataset.key = '_silent';
        rampMusic(0, 0.01);
        try { const p = musicEl.play(); if (p && p.then) p.then(() => { if (!currentMusic) musicEl.pause(); }).catch(() => {}); } catch (e) {}
    }
}
['touchend', 'click', 'keydown'].forEach(ev => window.addEventListener(ev, onUserGesture, true));
document.addEventListener('visibilitychange', () => {
    if (document.hidden) musicEl.pause();
    else if (currentMusic && gameState !== 'PAUSED') { if (actx) try { actx.resume(); } catch (e) {} tryPlay(musicEl); }
});

/* ---------- 화면 전환 페이드 (0.5초 어두워짐 → 전환 → 0.5초 밝아짐) ---------- */
let fading = false;
function fadeTransition(midAction) {
    if (fading) return;                 // 페이드 중 중복 입력 막기
    fading = true;
    const ov = document.getElementById('fadeOverlay');
    ov.style.pointerEvents = 'auto';
    ov.style.opacity = '1';
    setTimeout(() => {
        try { midAction(); } catch (e) { console.error(e); }
        requestAnimationFrame(() => {
            ov.style.opacity = '0';
            setTimeout(() => { ov.style.pointerEvents = 'none'; fading = false; }, 520);
        });
    }, 520);
}
// 버튼에서 부르는 함수
function startRace() {               // 로비 '레이싱 시작' / 결과 '다시 시도하기'
    if (fading || intro || pendingTheme) return;   // 코스를 바꾸는 0.28초 동안엔 출발하지 않음
    if (Story.on && gameState === 'LOBBY') { if (window.Smash) Smash.openStory(); return; }   // ❄️ 마지막 퇴근길 (03b-front.js)
    if (courseLocked(selectedTheme)) { showToast(COURSE_INFO[selectedTheme].lockText()); return; }
    closeApp();
    // 로비에서 출발: 라디오가 3-2-1 동안 작아지고 출발과 함께 곡이 처음부터 트여서 나옴 / 다시 시도하기: 기존 페이드
    if (gameState === 'LOBBY' && player.meshGroup) { rampMusic(0, 3 * COUNT_STEP); startIntro(); return; }
    stopAllMusic(FADE_OUT);
    fadeTransition(() => initGame());
}
function backToLobby() {             // 결과 '로비로 이동'
    if (fading) return;
    stopAllMusic(FADE_OUT);
    fadeTransition(() => goLobby());
}

document.getElementById('muteBtn').innerHTML = isMuted ? '<svg class="ic big" aria-hidden="true"><use href="#i-volume-x"/></svg>' : '<svg class="ic big" aria-hidden="true"><use href="#i-volume-2"/></svg>';
const typing = e => e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName);
window.addEventListener('keydown', (e) => { if (typing(e)) return; if (e.key === 'm' || e.key === 'M') toggleMute(); });

function goLobby() {
    document.getElementById('endScreen').classList.add('hidden');
    document.getElementById('hud').classList.add('hidden');
    document.getElementById('controls').classList.add('hidden');
    Drive.reset(); Ghost.clear();
    hideRaceNotices();
    hidePetBubble();
    // 지난 판 흔적 정리 (적 차량 · 목적지 · 파편 · 흔들림)
    enemies.forEach(e => removeCar(e.meshGroup)); enemies = [];
    clearFx(); crash = null; shake = 0;
    setGrayscale(false);
    document.getElementById('screenFx').className = "absolute inset-0 pointer-events-none hidden z-10";
    document.getElementById('lobbyScreen').classList.remove('hidden');
    gameState = 'LOBBY';
    playRadio();
    applyTheme();
    refreshLobbyCar(true);
    lobbyCut(0); lobbySpeed = FRONT_SPEED; frontK = 1; lobbySheetH = 0; RoadCars.fill();
    updateLobbyUI();
}

