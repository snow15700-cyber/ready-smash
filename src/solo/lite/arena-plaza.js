// 🏓 탁구 입구 배포용 (docs/dev/pingpong-solo.md 9장): 광장 3D 없이 다른 파일이 처음에 읽는 자리 값만 (탁구 입구에선 안 쓰는 값)
const shop = (id) => ({ id, x: 0, z: 0, yaw: 0, rot: 0 });
export const PLAZA = { tables: [{}, {}, {}], shops: [shop('rank'), shop('shop'), shop('closet')], kim: { chef: [0, 0], spot: [0, 0] } };
export const buildPlaza = () => { throw new Error('탁구 입구에는 광장이 없어요'); };
