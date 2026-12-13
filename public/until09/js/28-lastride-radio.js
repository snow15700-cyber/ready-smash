/* 28-lastride-radio.js — '마지막 퇴근길' 📻 라디오 소리 (시안, 12/13)
   노래 파일은 그대로 두고, 재생할 때 Web Audio로 '차 라디오에서 들리는 소리'로 바꿈 → 어떤 곡을 넣어도 같은 느낌.
     좁은 대역(약 280~3800Hz) + 가운데 살짝 올림 + 약한 찌그러짐 + 압축 + 지지직(잡음·톡톡 튀는 소리)
   setStatic(0~1) = 잡음 크기 → 3단계에서 '📶 신호 약함'에 맞춰 갈수록 지지직이 커지게 쓸 것.
   쓰는 법: const radio = makeRadio(audioElement); radio.setOn(true|false); radio.setStatic(0.2);
   게임: makeRadioChain(actx, musicSrc, musicGain) — 09시 음악 길에 끼움(05-audio.js musicSrc).
   docs/dev/commute/lastride.md 4-3장 */
(function () {
// 라디오 길(필터·찌그러짐·압축) + 지지직을 만들어 src → (라디오 | 원래 소리) → dest 로 이음
function buildChain(ac, src, dest, outLevel) {
    const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 280; hp.Q.value = 0.7;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3800; lp.Q.value = 0.9;
    const mid = ac.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1400; mid.Q.value = 0.8; mid.gain.value = 5;
    const shaper = ac.createWaveShaper();
    const curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 1.8) / Math.tanh(1.8); }
    shaper.curve = curve; shaper.oversample = '2x';
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -24; comp.ratio.value = 6; comp.attack.value = 0.005; comp.release.value = 0.2;
    const radioGain = ac.createGain(); radioGain.gain.value = 1.1;
    src.connect(hp); hp.connect(lp); lp.connect(mid); mid.connect(shaper); shaper.connect(comp); comp.connect(radioGain);
    // 원래 소리 길(비교용 · 다른 코스)
    const dryGain = ac.createGain(); dryGain.gain.value = 0;
    src.connect(dryGain);
    // 지지직: 흰 잡음(대역 좁힘) + 가끔 톡톡
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) { d[i] = (Math.random() * 2 - 1) * 0.5; if (Math.random() < 0.0004) d[i] = (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.4); }
    const noise = ac.createBufferSource(); noise.buffer = buf; noise.loop = true;
    const nbp = ac.createBiquadFilter(); nbp.type = 'bandpass'; nbp.frequency.value = 2200; nbp.Q.value = 0.6;
    const noiseGain = ac.createGain(); noiseGain.gain.value = 0;
    noise.connect(nbp); nbp.connect(noiseGain); noise.start();
    // 잡음이 숨 쉬듯 출렁(전파가 약했다 강했다)
    const lfo = ac.createOscillator(); lfo.frequency.value = 0.23; const lfoGain = ac.createGain(); lfoGain.gain.value = 0;
    lfo.connect(lfoGain); lfoGain.connect(noiseGain.gain); lfo.start();
    const out = ac.createGain(); out.gain.value = outLevel;
    radioGain.connect(out); dryGain.connect(out); noiseGain.connect(out); out.connect(dest);

    let on = true, stat = 0.15;
    function apply() {
        const t = ac.currentTime;
        radioGain.gain.setTargetAtTime(on ? 1.1 : 0, t, 0.05);
        dryGain.gain.setTargetAtTime(on ? 0 : 1, t, 0.05);
        noiseGain.gain.setTargetAtTime(on ? 0.05 * stat : 0, t, 0.1);
        lfoGain.gain.setTargetAtTime(on ? 0.03 * stat : 0, t, 0.1);
    }
    apply();
    return {
        ac,
        setOn(v) { if (on === !!v) return; on = !!v; apply(); },
        setStatic(v) { stat = Math.max(0, Math.min(1, v)); apply(); },
        resume() { return ac.resume(); },
        get on() { return on; }, get staticLevel() { return stat; },
    };
}
// 시안 페이지: <audio> 하나를 통째로 라디오로
function makeRadio(el) {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    return buildChain(ac, ac.createMediaElementSource(el), ac.destination, 0.54);   // 12/13 사용자: 노래 소리 60%로 (0.9 → 0.54)
}
// 게임(31-lastride.js): 09시 음악 길(src → musicGain) 사이에 끼움. 다른 코스에선 setOn(false) = 원래 소리 그대로
function makeRadioChain(ac, src, dest) {
    try { src.disconnect(); } catch (e) {}
    const r = buildChain(ac, src, dest, 1);
    r.setOn(false);
    return r;
}
window.makeRadioChain = makeRadioChain;
window.makeRadio = makeRadio;
})();
