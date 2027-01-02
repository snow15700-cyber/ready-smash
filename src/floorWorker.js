// 일꾼: 광장 바닥 돌 무늬를 본 화면과 따로 셈 (floorPaint.js → campusFloor.js가 다 쓰면 끔)
import { PAINT } from './floorPaint.js';

onmessage = ({ data: k }) => { const { map, bump } = PAINT[k](); postMessage({ k, map, bump }, [map.buffer, bump.buffer]); };
