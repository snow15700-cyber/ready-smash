// '준비하시고, 스매시!' 스타일 기준 링 + 수축 타이밍 링 슬로우모션 QTE 시스템

const DEFAULT_DURATION = 1.45;
const SLOW_MO_SCALE = 0.22;
const RESULT_DISPLAY_SEC = 0.85;
const DEFAULT_COOLDOWN_SEC = 0.9;

const TARGET_MIN = 0.70;
const TARGET_MAX = 0.96;
const PERFECT_MIN = 0.80;
const PERFECT_MAX = 0.91;
const COOP_BOT_READY_AT = 0.62;

const DEFAULT_LABELS = {
  solo: '돌진 서리 좀비! 타이밍에 맞춰 회피 (Space / 우클릭)',
  coop: '보스 대기술! 파트너와 합동 반격 (Space / 우클릭)',
};

export function createTimingSystem() {
  let active = false;
  let mode = 'solo';
  let label = '';
  let progress = 0;
  let duration = DEFAULT_DURATION;
  let onResolve = null;

  let lastResult = null;
  let resultTimer = 0;
  let cooldownTimer = 0;

  function _finish(result) {
    const cb = onResolve;
    const resolvedMode = mode;
    active = false;
    onResolve = null;
    lastResult = result;
    resultTimer = RESULT_DISPLAY_SEC;
    cooldownTimer = DEFAULT_COOLDOWN_SEC;
    if (typeof cb === 'function') {
      cb(result, resolvedMode);
    }
    return result;
  }

  function _snapshot() {
    const botReady = active && mode === 'coop' && progress >= COOP_BOT_READY_AT;
    return {
      active,
      timeScale: active ? SLOW_MO_SCALE : 1.0,
      mode,
      label,
      progress,
      targetMin: TARGET_MIN,
      targetMax: TARGET_MAX,
      perfectMin: PERFECT_MIN,
      perfectMax: PERFECT_MAX,
      botReady,
      botSynced: botReady,
      lastResult,
      resultTimer,
    };
  }

  function trigger({
    mode: nextMode = 'solo',
    label: nextLabel,
    duration: nextDuration = DEFAULT_DURATION,
    onResolve: nextOnResolve = null,
  } = {}) {
    if (active || cooldownTimer > 0) return false;

    const normalizedMode = nextMode === 'coop' ? 'coop' : 'solo';
    active = true;
    mode = normalizedMode;
    label = nextLabel || DEFAULT_LABELS[normalizedMode];
    progress = 0;
    duration = Math.max(0.25, Number(nextDuration) || DEFAULT_DURATION);
    onResolve = typeof nextOnResolve === 'function' ? nextOnResolve : null;
    return true;
  }

  function handleInput() {
    if (!active) return null;

    let result = 'miss';
    if (progress >= PERFECT_MIN && progress <= PERFECT_MAX) {
      result = 'perfect';
    } else if (progress >= TARGET_MIN && progress <= TARGET_MAX) {
      result = 'good';
    }
    return _finish(result);
  }

  function update(realDt) {
    const dt = Math.min(Math.max(Number(realDt) || 0, 0), 0.1);

    if (resultTimer > 0) {
      resultTimer = Math.max(0, resultTimer - dt);
      if (resultTimer === 0) {
        lastResult = null;
      }
    }

    if (cooldownTimer > 0) {
      cooldownTimer = Math.max(0, cooldownTimer - dt);
    }

    if (active) {
      progress = Math.min(1, progress + dt / duration);
      if (progress >= 1.0) {
        _finish('miss');
      }
    }

    return _snapshot();
  }

  function reset() {
    active = false;
    mode = 'solo';
    label = '';
    progress = 0;
    duration = DEFAULT_DURATION;
    onResolve = null;
    lastResult = null;
    resultTimer = 0;
    cooldownTimer = 0;
  }

  return {
    trigger,
    handleInput,
    update,
    reset,
    getState: _snapshot,
  };
}
