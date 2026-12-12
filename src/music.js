// 🎵 배경음악 통로 (12/12, docs/dev/arenas.md '눈 오는 밤' 3단계)
// - 음악 파일 여러 곡을 차례로 튼다 (한 곡이 끝나면 다음 곡, 마지막 다음엔 처음으로)
// - 통로에 '먹먹하게(muffle)'·'잠깐 숨죽이기(duck)'를 걸 수 있다: 랠리가 길어질수록 먹먹해지고 작아짐 (몰입 연출)
// - 소리 단추(🔊·🔉·🔇, M키 — volume.js)를 따른다
// - 쓰는 쪽은 매 프레임 want(이름, { muffle, duck })를 부른다. 0.4초 넘게 안 부르면 저절로 조용히 멈춤
//   (배경이 바뀌거나 광장으로 나가거나 탭을 숨기면 끝남 — 따로 끄는 코드가 필요 없음)
//
// ▶ 로비 음악 곡 목록은 LOBBY_TRACKS (다른 대화에서 정함): 파일을 public/music/ 에 넣고 '/music/파일이름.mp3' 로 적는다.
//   지금은 비어 있어서 아무것도 안 나옴. '눈 오는 밤' 경기장은 이 목록을 그대로 씀(12/12 사용자 확정: 새 로비 음악과 같은 곡).
// ▶ 테스트 버전·개발 중에만: 주소 끝 &musictest=1 이면 곡 목록이 비어 있을 때 시험용 소리(직접 만든 잔잔한 화음)를 대신 튼다.
import { onVolume, volume } from './volume.js';

export const LOBBY_TRACKS = [];

export const MUSIC = {
  level: 0.32, // 음악 기본 크기 (공 치는 소리가 잘 들리게 작게, 0~1)
  open: 18000, // 평소 소리의 위쪽 끝 (Hz)
  shut: 420, // 가장 먹먹할 때 (Hz)
  muffleFast: 1.6, // 먹먹해지는 건 몰입 초반에 빨리 (muffle 0.62면 이미 가장 먹먹)
  quietFrom: 0.35, // muffle 이만큼부터 작아지기 시작
  quietMin: 0.08, // 가장 깊을 때 남는 크기 (거의 안 들림)
  duckMin: 0.12, // 스매시 멈춤 때 남는 크기
  ease: 0.15, // 바뀔 때 부드럽게 (초)
  fade: 0.8, // 시작·멈출 때 서서히 (초)
};

const TEST = (() => {
  try {
    const env = import.meta.env || {};
    if (!(env.DEV || (env.VITE_VERCEL_ENV && env.VITE_VERCEL_ENV !== 'production'))) return false;
    return new URLSearchParams(location.search).get('musictest') === '1';
  } catch { return false; }
})();

let ctx = null, el = null, src = null, lp = null, gain = null;
let list = [], idx = 0, owner = null, lastWant = 0, playing = false, vol = 1, timer = null;
const clamp01 = (x) => Math.max(0, Math.min(1, x));

function setup() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  el = new Audio();
  el.preload = 'auto';
  el.addEventListener('ended', () => next());
  el.addEventListener('error', () => setTimeout(next, 500)); // 못 읽는 파일은 건너뜀
  src = ctx.createMediaElementSource(el);
  lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.7; lp.frequency.value = MUSIC.open;
  gain = ctx.createGain(); gain.gain.value = 0;
  src.connect(lp); lp.connect(gain); gain.connect(ctx.destination);
  onVolume((k) => { vol = k; });
  return true;
}

function next() {
  if (!list.length) return;
  idx = (idx + 1) % list.length;
  el.src = list[idx];
  if (playing) el.play().catch(() => {});
}

function stop() {
  if (!playing) return;
  playing = false; owner = null;
  gain.gain.setTargetAtTime(0, ctx.currentTime, MUSIC.fade / 3);
  setTimeout(() => { if (!playing) el.pause(); }, MUSIC.fade * 1000 + 100);
}

// 이번 프레임에 이 음악을 원함. muffle 0~1 (랠리 몰입), duck 0~1 (스매시 멈춤 숨죽이기)
export function want(name, { muffle = 0, duck = 0, tracks = LOBBY_TRACKS } = {}) {
  const t = tracks.length ? tracks : TEST ? testList() : tracks;
  if (!t.length || vol <= 0 && !playing) { lastWant = performance.now(); return; }
  if (!setup()) return;
  lastWant = performance.now();
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  if (owner !== name || list !== t) {
    owner = name;
    if (list !== t) { list = t; idx = Math.floor(Math.random() * t.length); el.src = t[idx]; } // 시작 곡은 아무거나
  }
  if (!playing) { playing = true; el.play().catch(() => { playing = false; }); }
  timer ||= setInterval(() => { if (playing && performance.now() - lastWant > 400) stop(); }, 200);
  // 먹먹하게: 위쪽 소리를 깎음(로그 눈금) → 깊어지면 작아짐
  const mf = clamp01(muffle * MUSIC.muffleFast);
  const f = MUSIC.open * Math.pow(MUSIC.shut / MUSIC.open, mf);
  const q = clamp01((muffle - MUSIC.quietFrom) / (1 - MUSIC.quietFrom));
  const quiet = 1 - (1 - MUSIC.quietMin) * q * q * (3 - 2 * q);
  const dk = 1 - (1 - MUSIC.duckMin) * clamp01(duck);
  const now = ctx.currentTime;
  lp.frequency.setTargetAtTime(f, now, MUSIC.ease);
  gain.gain.setTargetAtTime(MUSIC.level * vol * quiet * dk, now, playing && gain.gain.value < 0.001 ? MUSIC.fade / 3 : MUSIC.ease);
}

let TEST_LIST = null;
const testList = () => (TEST_LIST ||= [testTrack()]);

// 시험용 소리: 잔잔한 화음 4마디(약 9.6초)를 직접 만들어 wav 주소로 (파일 없이)
let TEST_URL = null;
function testTrack() {
  if (TEST_URL) return TEST_URL;
  const rate = 22050, beat = 0.6, bars = [[60, 64, 67, 72], [57, 60, 64, 69], [53, 57, 60, 65], [55, 59, 62, 67]];
  const n = Math.round(rate * beat * 4 * bars.length), pcm = new Int16Array(n);
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  for (let b = 0; b < bars.length; b++) for (let s = 0; s < 8; s++) {
    const m = bars[b][[0, 1, 2, 3, 2, 1, 2, 3][s]] + (s === 3 ? 12 : 0), t0 = (b * 4 + s * 0.5) * beat, f = hz(m);
    for (let i = 0; i < rate * 1.6; i++) {
      const j = Math.round(t0 * rate) + i; if (j >= n) break;
      const t = i / rate, env = Math.min(1, t / 0.01) * Math.exp(-t * 2.2);
      pcm[j] += (Math.sin(6.283 * f * t) + 0.3 * Math.sin(12.566 * f * t) + 0.12 * Math.sin(18.85 * f * t)) * env * 2600;
    }
    // 낮은 화음 (마디 첫 박)
    if (s === 0) for (let i = 0; i < rate * beat * 4; i++) {
      const j = Math.round(t0 * rate) + i; if (j >= n) break;
      const t = i / rate, env = Math.min(1, t / 0.2) * Math.min(1, (beat * 4 - t) / 0.3);
      pcm[j] += Math.sin(6.283 * hz(bars[b][0] - 12) * t) * env * 2200;
    }
  }
  const buf = new ArrayBuffer(44 + n * 2), v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, n * 2, true);
  new Int16Array(buf, 44).set(pcm);
  TEST_URL = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  return TEST_URL;
}

// 디버그용 (지금 상태)
export const musicState = () => ({ playing, owner, track: list[idx] || null, freq: lp ? Math.round(lp.frequency.value) : null, gain: gain ? +gain.gain.value.toFixed(3) : null });
