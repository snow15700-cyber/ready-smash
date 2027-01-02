// 🗣️ 주민·김제빵·숨은 단골의 말소리 (docs/dev/residents.md 7-10): 파일 없이 글을 그대로 소리로 만듦 → AI가 지은 말도 바로 나옴. 글자의 첫소리·모음·받침은 노래(song.js)와 같은 표
//  사람마다 = WHO(높이·목 크기·빠르기·억양·숨·떨림·거칠기) · 대화마다 = MOODS(기분, AI가 고르거나 글에서 짐작) + 문장 부호(? 끝이 올라감, ! 크고 높게, … 느리게, ~ 길게)
//  숫자 계산만(three·소리 장치 없음, 맨 아래 createSpeaker만 소리 장치)
import { SR, V, ease, lead, syl } from './song.js';

const { sin, cos, PI, exp, floor, min, max, pow, tanh, abs } = Math;
// hz 목소리 높이 · size 입 모양 울림(작은 사람일수록 큼) · rate 1초에 몇 글자 · tune 억양 폭 · air 숨 · shake 떨림 · rough 거칠기 · soft 웅얼거림(0 또렷 ~ 1)
export const WHO = {
  caster: { hz: 158, size: 1.02, rate: 8.6, tune: 1.5, air: 0.03, shake: 0, rough: 0.12, soft: 0.1 }, // 빠르고 쩌렁쩌렁한 중계
  master: { hz: 98, size: 0.93, rate: 4.9, tune: 0.7, air: 0.09, shake: 0.12, rough: 0.2, soft: 0.45 }, // 낮고 느릿한 도사
  sleuth: { hz: 128, size: 0.97, rate: 6.4, tune: 0.9, air: 0.08, shake: 0, rough: 0.06, soft: 0.35 }, // 목소리를 깐 탐정
  courier: { hz: 186, size: 1.06, rate: 8.9, tune: 1.35, air: 0.1, shake: 0.06, rough: 0, soft: 0.2 }, // 숨차고 다급함
  granny: { hz: 196, size: 1.07, rate: 5.3, tune: 1.05, air: 0.1, shake: 0.5, rough: 0.14, soft: 0.45 }, // 떨리는 다정한 할머니
  singer: { hz: 122, size: 1, rate: 6.5, tune: 1.25, air: 0.13, shake: 0.08, rough: 0.05, soft: 0.25 }, // 노래할 때와 같은 허스키
  reporter: { hz: 222, size: 1.12, rate: 8.4, tune: 1.3, air: 0.04, shake: 0, rough: 0, soft: 0.05 }, // 또랑또랑
  poet: { hz: 142, size: 1.01, rate: 4.4, tune: 0.55, air: 0.2, shake: 0.05, rough: 0, soft: 0.7 }, // 졸린 웅얼웅얼
  baker: { hz: 112, size: 0.95, rate: 6.1, tune: 1, air: 0.06, shake: 0, rough: 0.04, soft: 0.4 }, // 푸근하고 둥근 목소리
  late: { hz: 134, size: 0.99, rate: 5.5, tune: 0.65, air: 0.14, shake: 0, rough: 0.1, soft: 0.6 }, // 잠이 덜 깬 회사원
  angler: { hz: 86, size: 0.9, rate: 5.2, tune: 0.8, air: 0.08, shake: 0.2, rough: 0.34, soft: 0.45 }, // 걸걸한 영감
  butler: { hz: 116, size: 0.98, rate: 5.8, tune: 0.75, air: 0.03, shake: 0, rough: 0, soft: 0.15 }, // 반듯하고 점잖음
  penguin: { hz: 248, size: 1.14, rate: 8.1, tune: 1.6, air: 0.05, shake: 0.1, rough: 0.06, soft: 0.3 }, // 들뜨고 삑사리
  snowkid: { hz: 318, size: 1.26, rate: 7.2, tune: 1.35, air: 0.06, shake: 0, rough: 0, soft: 0.2 }, // 어린아이
  star: { hz: 178, size: 1.08, rate: 5, tune: 0.7, air: 0.18, shake: 0, rough: 0, soft: 0.4 }, // 조용히 읊조림
};
// 모두에게: FAST 빠르기 배 · BLUR 입 모양을 흐리는 만큼(0 또박또박 ~ 1 '어어어') · SHORT 첫소리를 줄이는 만큼 (1/2 사용자: 더 빠르게, 발음은 덜 들리게)
const FAST = 2.1, BLUR = 0.55, SHORT = 0.35, MID = [500, 1450, 2500, 3500, 4300];
// 기분: up 반음 올림 · tune 억양 배 · rate 빠르기 배 · air 숨 더하기 · vol 크기 · hush 속삭임(성대 소리를 줄임) · soft 웅얼 더하기
export const MOODS = {
  calm: { name: '평소', up: 0, tune: 1, rate: 1, air: 0, vol: 1, hush: 0, soft: 0 },
  happy: { name: '신남', up: 2.6, tune: 1.5, rate: 1.13, air: 0, vol: 1.12, hush: 0, soft: -0.15 },
  warm: { name: '다정', up: -0.6, tune: 0.9, rate: 0.88, air: 0.05, vol: 0.86, hush: 0, soft: 0.1 },
  sad: { name: '시무룩', up: -2.2, tune: 0.5, rate: 0.76, air: 0.07, vol: 0.74, hush: 0, soft: 0.18 },
  surprise: { name: '놀람', up: 4.2, tune: 1.75, rate: 1.1, air: 0.03, vol: 1.15, hush: 0, soft: -0.15 },
  whisper: { name: '속삭임', up: -1, tune: 0.6, rate: 0.92, air: 0.3, vol: 0.8, hush: 0.93, soft: 0 },
};
// 글만 보고 기분 짐작 (정해진 말, AI가 안 골랐을 때)
export function moodOf(t, serious = false) {
  if (serious || /힘드셨|힘들었|혼자 견디/.test(t)) return 'sad';
  if (/^쉿|비밀로|말하지 마/.test(t)) return 'whisper';
  if (/^(헉|앗|어라|엥|깜짝)|[?！!]!|!\?/.test(t)) return 'surprise';
  if (/괜찮|고생|수고|애썼|애쓴|조심히|살펴|푹 쉬|사실 /.test(t)) return 'warm';
  return (t.match(/!/g) || []).length ? 'happy' : 'calm';
}

// ── 글 → 소리 나는 글자: 숫자·알파벳을 읽고, 받침을 다음 글자로 넘기고(먹어요 → 머거요), 콧소리로 바꿈(습니다 → 슴니다)
const NUM = '영일이삼사오육칠팔구', ABC = { a: '에이', b: '비', c: '씨', d: '디', e: '이', f: '에프', g: '지', h: '에이치', i: '아이', j: '제이', k: '케이', l: '엘', m: '엠', n: '엔', o: '오', p: '피', q: '큐', r: '알', s: '에스', t: '티', u: '유', v: '브이', w: '더블유', x: '엑스', y: '와이', z: '지' };
const JAMO = { ㅋ: '크', ㅎ: '흐', ㅠ: '유', ㅜ: '우', ㅡ: '으', ㅇ: '응' }, MOVE = { 1: 0, 2: 1, 4: 2, 7: 3, 8: 5, 16: 6, 17: 7, 19: 9, 20: 10, 22: 12, 23: 14, 24: 15, 25: 16, 26: 17, 27: 11 };
const B = 0xac00, hangul = (c) => c >= '가' && c <= '힣', split = (c) => { const q = c.charCodeAt(0) - B; return [floor(q / 588), floor((q % 588) / 28), q % 28]; }, join = (a, b, c) => String.fromCharCode(B + a * 588 + b * 28 + c);
export function sounds(text) { // → [{ c 글자 | p 쉼 종류, w 낱말의 몇째 글자, end 낱말 끝 }]
  const src = [...String(text)].map((c) => (/\d/.test(c) ? NUM[+c] : ABC[c.toLowerCase()] || JAMO[c] || c)).join(''), out = []; let w = 0;
  for (const c of src) {
    if (hangul(c)) out.push({ c, w: w++ }); else { const l = out.at(-1); if (l && !l.p) l.end = true; w = 0; if (/[?!.,…~]/.test(c) && l) out.push({ p: c }); }
  }
  for (let i = 0; i + 1 < out.length; i++) {
    const a = out[i], b = out[i + 1]; if (a.p || b.p) continue; const A = split(a.c), C = split(b.c);
    if (C[0] === 11 && MOVE[A[2]] !== undefined && !(a.end && A[2] !== 4)) { C[0] = MOVE[A[2]]; A[2] = 0; } else if ((C[0] === 2 || C[0] === 6) && A[2]) { if ([17, 18, 26].includes(A[2])) A[2] = 16; else if ([1, 2, 9, 24].includes(A[2])) A[2] = 21; else if ([7, 19, 20, 22, 23, 25].includes(A[2])) A[2] = 4; }
    a.c = join(...A); b.c = join(...C);
  }
  return out;
}
// → { L: [{ c, t 모음이 시작하는 초, d 길이, m 반음, v 크기, stop 말이 끊기는 글자 }], len }
export function score(id, text, mood) {
  const P = WHO[id], M = MOODS[mood] || MOODS.calm, S = sounds(text), n = S.filter((x) => x.c).length, L = []; if (!n) return { L, len: 0 };
  const r0 = P.rate * M.rate * FAST, rate = r0 * min(1.25, max(1, n / r0 / 4.5)); let t = 0.07, from = 0; // 긴 말은 조금 빠르게
  const tune = P.tune * M.tune;
  const close = (q) => { // 한 문장의 억양: 낱말마다 낮게 시작해 오르고, 문장은 뒤로 갈수록 내려감. 끝 = 부호대로
    const k = L.length - from; if (!k) return; for (let i = from; i < L.length; i++) { const x = L[i], u = (i - from) / max(1, k - 1); x.m = (1.6 - 3 * u + [-1, 0.9, 0.5, 0][min(3, x.w)] + (x.end && u < 0.95 ? 0.7 : 0)) * tune + (q === '!' ? 1.4 * (1 - u) : 0); if (q === '!') x.v *= 1.12; }
    const z = L.at(-1), y = L[L.length - 2]; if (q === '?') { z.m += 6.5 + tune; if (y && k > 1) y.m += 1.2; z.d *= 1.25; } else if (q === '~') { z.d *= 2; z.m += 2; } else if (q === '…') { z.m -= 1; z.d *= 1.5; } else if (q === ',') z.m += 1.5 * tune; else z.m -= 1.2;
    from = L.length;
  };
  for (let i = 0; i < S.length; i++) {
    const x = S[i]; if (x.p) { const q = S[i + 1]?.p && x.p !== '~' ? S[i + 1].p : x.p; if (L.length && !L.at(-1).stop) { const z = L.at(-1), d0 = z.d; close(x.p === '.' ? '.' : x.p); z.stop = true; t += z.d - d0; } t += ({ ',': 0.1, '…': 0.34, '~': 0.05 }[q] ?? 0.2) / M.rate / 1.9; continue; }
    const tail = x.end ? 1.18 : 1, d = ((x.c && syl(x.c).nasal ? 1.12 : 1) * tail) / rate, pre = lead(x.c) * SHORT; if (L.at(-1)?.stop) t += pre; L.push({ c: x.c, w: x.w, end: x.end, t, d, m: 0, v: 1 }); t += d;
  }
  if (!L.at(-1).stop) { close('.'); L.at(-1).stop = true; } const z = L.at(-1); return { L, len: z.t + z.d + 0.12 };
}
const LAX = [0, 3, 7, 12]; // ㄱㄷㅂㅈ: 말 가운데서는 울림소리로 이어짐
// 굽기: 조금씩 쉬어 가며 계산하는 발전기 → 소리(Float32Array)
export function* bake(id, text, mood = moodOf(text)) {
  const P = WHO[id], M = MOODS[mood] || MOODS.calm, { L, len } = score(id, text, mood); if (!L.length) return new Float32Array(1);
  let sd = 7; for (const c of id + text) sd = (Math.imul(sd, 31) + c.charCodeAt(0)) >>> 0; const rnd = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; };
  const out = new Float32Array(floor(len * SR)), Q = L.map((x) => ({ ...syl(x.c), i: split(x.c)[0], pre: lead(x.c) * SHORT })), F = new Float64Array(5), W = new Float64Array(5), c1 = new Float64Array(5), c2 = new Float64Array(5), g = new Float64Array(5), z1 = new Float64Array(5), z2 = new Float64Array(5);
  const air = P.air + M.air, voiced = 1 - M.hush, pitch = (m) => P.hz * pow(2, (m + M.up) / 12); let k = 0, ph = 0, amp = 0, semi = L[0].m, aim = 0, near = 0, f0 = P.hz, rough = 1, flip = 0; for (let q = 0; q < 5; q++) { F[q] = [500, 1500, 2500, 3500, 4300][q] * P.size; W[q] = 120; }
  for (let j = 0; j < out.length; j++) {
    if (j % 48 === 0) { // 입 모양은 2ms마다
      if (j % 2880 === 0) yield; const s = j / SR; while (k + 1 < L.length && s >= L[k + 1].t - Q[k + 1].pre) k++;
      const n = L[k], x = Q[k], [gap, , , , locus, nose] = x.k, u = s - n.t, prev = k ? L[k - 1] : null, link = prev && !prev.stop, next = k + 1 < L.length && !n.stop ? Q[k + 1] : null, left = n.t + n.d - (next ? next.pre : 0) - s, A = V[x.med[0]], C = V[x.med.at(-1)];
      const gl = x.med.length > 1 ? ease((u - 0.015) / 0.075) : 1, hum = max(nose ? 1 - ease((u + 0.012) / 0.02) : 0, x.nasal ? ease((0.075 - left) / 0.035) : 0), go = locus ? ease((u + 0.01) / 0.045) : 1;
      for (let q = 0; q < 5; q++) {
        let f = q < 3 ? A[q] + (C[q] - A[q]) * gl : [0, 0, 0, 3500, 4300][q], bw = [80, 100, 150, 230, 310][q] + 60 * M.hush; if (q === 1 && locus) f = locus + (f - locus) * (0.35 + 0.65 * go); if (q === 0) f *= 0.64 + 0.36 * go;
        f += (MID[q] - f) * BLUR; if (x.el) f += ([360, 1500, 2800, 3500, 4300][q] - f) * ease((0.07 - left) / 0.04); if (hum) { f += ([260, 1150, 2300, 3300, 4200][q] - f) * hum; bw += [30, 260, 300, 400, 500][q] * hum; }
        F[q] += (f * P.size - F[q]) * 0.2; W[q] += (bw - W[q]) * 0.25; const e = exp((-PI * W[q]) / SR); c2[q] = -e * e; c1[q] = 2 * e * cos((2 * PI * min(F[q], SR * 0.46)) / SR); g[q] = 1 - c1[q] - c2[q];
      }
      const shut = u < 0 && !nose ? (x.r ? 0.4 : link && LAX.includes(x.i) ? 0.45 : link && x.i === 18 ? 0.45 : gap ? (link ? 0.15 : 0) : 1) : 1, tail = n.stop ? ease(left / 0.07) : x.stop ? ease((left - 0.018) / 0.014) : 1;
      aim = (u < 0 && !link && !nose && !x.r ? 0 : 1) * (left < -0.01 && n.stop ? 0 : 1) * shut * tail * (1 - 0.4 * hum) * n.v; amp += (aim - amp) * 0.28;
      semi += (n.m + (u > n.d * 0.5 && n.stop ? (n.m > 5 ? 1.5 : -0.8) : 0) - semi) * 0.09; near += (rnd() - 0.5 - near) * 0.06; f0 = pitch(semi + near * 0.9 + P.shake * 1.1 * sin(s * 2 * PI * 5.6));
    }
    ph += f0 / SR; if (ph >= 1) { ph -= 1; flip ^= 1; rough = 1 - P.rough * (flip ? 0.9 : 0) * (0.6 + 0.8 * rnd()); }
    const op = ph < 0.62 ? ph / 0.62 : 0, flow = (op ? op * (2 - 3 * op) * 1.35 : 0) * rough, w = rnd() * 2 - 1; let y = (flow * voiced + w * (0.03 + air * (voiced < 0.5 ? 0.75 : 0.3 + op * (1 - op) * 2.2))) * amp;
    for (let q = 0; q < 5; q++) { const o = g[q] * y + c1[q] * z1[q] + c2[q] * z2[q]; z2[q] = z1[q]; z1[q] = o; y = o; } out[j] = y * 0.5;
  }
  // 첫소리의 바람: 모음 바로 앞
  for (let i = 0; i < L.length; i++) {
    const [, a, v, tone] = Q[i].k; if (!a || (LAX.includes(Q[i].i) && i && !L[i - 1].stop)) continue; let y = 0, y2 = 0; const q = 2 * sin(PI * min(0.3, (tone * P.size) / SR)), N = floor(a * SHORT * SR), t0 = floor((L[i].t - a * SHORT) * SR);
    for (let j = 0; j < N && t0 + j < out.length; j++) { const u = j / N; y += q * y2; y2 += q * (rnd() * 2 - 1 - y - 0.55 * y2); if (t0 + j >= 0) out[t0 + j] += y2 * v * 0.05 * (a < 0.03 ? exp(-u * 2.2) : sin(PI * min(1, 0.12 + u * 0.88))) * min(1, j / 20); } if (i % 8 === 7) yield;
  }
  // 웅얼거림 = 높은 소리를 덜어 냄 · 크기 고르게 · 기분만큼
  const soft = min(1, max(0, P.soft + M.soft)), c = 1 - exp((-2 * PI * (3000 - 1900 * pow(soft, 0.7))) / SR); let a = 0, b = 0, h = 0, e = 0, pk = 0.001;
  for (let j = 0; j < out.length; j++) { const x = out[j]; h += 0.03 * (x - h); a += c * (x - 0.5 * h - a); b += c * (a - b); const y = 0.72 * b + 0.28 * a; e = max(abs(y), e * 0.99985); out[j] = y / pow(e + 0.004, 0.45); pk = max(pk, abs(out[j])); if (j % 24000 === 0) yield; }
  for (let j = 0; j < out.length; j++) out[j] = tanh((out[j] / pk) * 1.5) * 0.72 * M.vol * min(1, (out.length - j) / 600); return out;
}

// ── 틀기: 한 번에 한 사람. bus() = { ctx, out } | null. say(누구, 글, { mood, vol 0~1, side −1~1 }) · stop()
export function createSpeaker(bus) {
  let job = 0, baking = false, src = null, g = null, pan = null;
  const stop = () => { job++; baking = false; if (!src) return; const c = g.context; g.gain.setTargetAtTime(0, c.currentTime, 0.03); src.stop(c.currentTime + 0.2); src = null; };
  return {
    stop, get on() { return baking || !!src; },
    say(id, text, { mood, vol = 1, side = 0 } = {}) {
      stop(); const N = bus(); if (!N || !WHO[id] || vol <= 0.01) return; const me = ++job, it = bake(id, text, MOODS[mood] ? mood : undefined), c = N.ctx; baking = true;
      const work = () => { // 한 번에 5ms씩, 화면 그리기 사이사이에
        if (me !== job) return; const t = performance.now(); let r; while (performance.now() - t < 5) { r = it.next(); if (r.done) break; } if (!r?.done) { setTimeout(work, 0); return; }
        baking = false; const b = c.createBuffer(1, r.value.length, SR); b.copyToChannel(r.value, 0); const s = c.createBufferSource(); s.buffer = b; g = c.createGain(); g.gain.value = vol; pan = c.createStereoPanner(); pan.pan.value = side; s.connect(g).connect(pan).connect(N.out); s.start(); src = s; s.onended = () => { if (src === s) src = null; };
      }; work();
    },
    at(vol, side) { if (src) { g.gain.setTargetAtTime(vol, g.context.currentTime, 0.1); pan.pan.setTargetAtTime(side, g.context.currentTime, 0.1); } },
  };
}
