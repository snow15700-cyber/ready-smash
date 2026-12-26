// 낱장 그림(000.jpg …) → 소리 없는 MP4 (scripts/news2/village.cjs와 news3/*.cjs가 같이 씀, ffmpeg 필요)
const { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
exports.FPS = 24;
exports.save = (f, u) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(u.split(',')[1], 'base64')); };
exports.frame = (out, name, i) => path.join(out, name + '-f', String(i).padStart(3, '0') + '.jpg');
exports.join = (out, name, vf = 'null', crf = 27) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', exports.FPS, '-i', path.join(out, name + '-f', '%03d.jpg'), '-vf', vf, '-c:v', 'libx264', '-crf', crf, '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', path.join(out, name + '.mp4')].map(String), { stdio: 'inherit' });
