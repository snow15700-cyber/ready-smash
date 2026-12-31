// 광장(ready-smash) 연결 및 향후 독립 프로젝트 분리를 위한 어댑터 경계
// 코어 게임 모듈은 ready-smash 내부를 직접 import하지 않고 이 모듈만 통해 저장·연동한다.

const STORAGE_KEY = 'horror_gwiga_save_v1';

const DEFAULT_SAVE = {
  runs: 0,
  clears: 0,
  deaths: 0,
  bestFloor: 10,
  monsters: {}, // { watcher: true, redlight: true }
  notes: {},    // { note_10f: true }
};

export const MONSTER_ENTRIES = {
  watcher: {
    id: 'watcher',
    name: '복도 끝 그림자 (감시자)',
    cue: '등 뒤 가장자리에 붉은 VHS 노이즈가 번지며, 뒤돌아볼 때마다 가까워져 있다.',
    rule: '시야 안에 넣고 쳐다보면 움직임을 멈춘다. [2] 손거울을 켜면 4초간 등 뒤도 응시 판정으로 고정할 수 있다.',
  },
  redlight: {
    id: 'redlight',
    name: '적등의 이웃 (센서귀)',
    cue: '접근하는 구간의 복도 센서등이 붉게 점멸한다.',
    rule: '손전등(F)을 끄고 웅크려(C) 어둠이나 현관 틈에 숨으면 지나간다. 빛을 비추면 돌진한다.',
  },
};

export const MEMORY_NOTES = {
  note_10f: {
    id: 'note_10f',
    floor: '10F',
    title: '1004호 현관 틈의 메모',
    body: '엘리베이터는 며칠 전부터 10층에서 멈춰 있다. 밤에 복도 센서등이 붉게 바뀌면 절대 불을 켜지 말 것. 비상계단 열쇠는 경비 아저씨가 두꺼비집 근처나 우편함에 두고 간다고 했다.',
  },
};

export function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_SAVE),
      ...parsed,
      monsters: { ...(parsed.monsters || {}) },
      notes: { ...(parsed.notes || {}) },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function saveProgress(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // 저장 공간 제한 시 무시
  }
}

export function recordMonsterSeen(id) {
  const data = loadProgress();
  if (data.monsters[id]) return false;
  data.monsters[id] = true;
  saveProgress(data);
  return true;
}

export function recordNoteFound(id) {
  const data = loadProgress();
  if (data.notes[id]) return false;
  data.notes[id] = true;
  saveProgress(data);
  return true;
}

export function recordRunResult({ cleared, floorReached }) {
  const data = loadProgress();
  data.runs += 1;
  if (cleared) data.clears += 1;
  else data.deaths += 1;
  if (floorReached < data.bestFloor) data.bestFloor = floorReached;
  saveProgress(data);
  return data;
}
