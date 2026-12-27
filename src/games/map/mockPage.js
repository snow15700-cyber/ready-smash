// 🗺️ 지도 시안 (map-mock.html?w=plaza|village) — 게임과 연결 없음 (걸어가기는 글로만)
import '../../styles/base.css'; // 게임과 같은 공통 단추 모양으로 봐야 함
import { openMap } from './mapView.js';
const m = openMap(document.getElementById('map'), { place: new URLSearchParams(location.search).get('w') === 'village' ? 'village' : 'plaza', me: (w) => (w === 'plaza' ? [-3, 0, 28] : null), onGo: ({ name }) => m.say(`(시안) 게임에서는 지도가 닫히고 ${name} 앞까지 걸어가요`), onCross: (p) => m.show(p), onClose: () => m.say('(시안) 게임에서는 지도가 닫혀요') });
