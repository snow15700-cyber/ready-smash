// 👟 발소리·배경 소리 켜기/끄기 (메뉴 > 설정, 광장·겨울 마을 같이) — 이 기기에 기억
const KEY = 'pp-field-sound', subs = new Set(); let on = true; try { on = localStorage.getItem(KEY) !== '0'; } catch { /* 저장 안 됨 */ }
export const fieldOn = () => on;
export function setFieldOn(v) { on = !!v; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* 저장 안 됨 */ } for (const f of subs) f(on); }
export const onField = (f) => { subs.add(f); };
export const LEVEL = { step: 0.3, wave: 0.45, wind: 0.35, glide: 0.3 }; // ⚙️ 광장·마을 크기 (1 = 📦 쉿, 낚시 금지. 늘 듣는 소리라 훨씬 작게)
