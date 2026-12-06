// 09시(public/until09, 옛 방식 스크립트)에서 광장의 이모지 → 선 아이콘(src/emojiIcons.js)을 쓰려고 한 파일로 묶기
// src/emojiIcons.js를 고치면 `npm run until09-icons` (commute/redesign.md 6장)
import { build } from 'vite';
await build({
  configFile: false, logLevel: 'warn', publicDir: false,
  build: {
    lib: { entry: 'src/emojiIcons.js', formats: ['iife'], name: 'EmojiIcons', fileName: () => 'emoji-icons.js' },
    outDir: 'public/until09/js/lib', emptyOutDir: false, minify: true,
  },
});
