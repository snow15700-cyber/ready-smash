// 🧑‍✈️ 09시 차에 내 캐릭터 태우기 1단계 시안 (docs/dev/commute/driver.md)
// 광장 엔진으로 캐릭터를 뽑아(driverShape) → 안쪽 09시 페이지(/until09/driver.html)에 넘김. 주소 ?body=…&head=…&face=… 로 처음 모습
import { ITEMS } from './items.js';
import { driverShape } from './games/commute/driverShape.js';

const q = new URLSearchParams(location.search);
const f = document.getElementById('f');
const sel = {};
for (const cat of ['body', 'head', 'face']) {
  const s = (sel[cat] = document.getElementById(cat));
  for (const it of ITEMS.filter((x) => x.cat === cat)) s.add(new Option(it.name, it.id));
  if (q.get(cat)) s.value = q.get(cat);
  s.onchange = send;
}
async function send() {
  const shape = await driverShape({ body: sel.body.value, head: sel.head.value, face: sel.face.value });
  const go = () => f.contentWindow.showDrivers?.(shape);
  if (f.contentWindow.showDrivers) go(); else f.addEventListener('load', go, { once: true });
}
send();
