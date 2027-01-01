// 📦 쉿, 낚시 금지가 켜진 곳: 테스트 링크 · 내 PC(localhost) · ?stealth=1 (끄기 ?stealth=0). 본 서비스에 열 때 여기만 true로
import { IS_TEST } from '../../net.js';

const Q = new URLSearchParams(location.search).get('stealth');
export const STEALTH = Q !== '0' && (Q === '1' || IS_TEST || ['localhost', '127.0.0.1'].includes(location.hostname));
export const ALL = Q === 'all' && STEALTH; // 🧪 ?stealth=all = 모두 열고 해 보기 (안 깬 편은 서버가 보상을 안 줌)
