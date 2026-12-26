# 🎨 모든 방이 같이 쓰는 재질 결 그림 (회색 3장을 위에서부터 이어 붙임): 나뭇결 · 벨벳 천 · 흙벽 (모두 회색 0.5가 '그대로'). 이음매 없이 이어짐
#   python3 scripts/look-grain.py → src/look/grain.webp   (직접 계산한 그림이라 출처 표시 필요 없음)
import numpy as np
from PIL import Image
S = 512
rng = np.random.default_rng(5)
yy, xx = np.mgrid[0:S, 0:S] / S

def noise(fx, fy, dx=0, dy=0):  # 가로 fx칸 · 세로 fy칸, 끝과 끝이 이어지는 잡음
    g = rng.random((fy, fx))
    x, y = ((xx + dx) % 1) * fx, ((yy + dy) % 1) * fy
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    f, h = x - i, y - j
    f, h = f * f * (3 - 2 * f), h * h * (3 - 2 * h)
    i0, i1, j0, j1 = i % fx, (i + 1) % fx, j % fy, (j + 1) % fy
    return (g[j0, i0] * (1 - f) + g[j0, i1] * f) * (1 - h) + (g[j1, i0] * (1 - f) + g[j1, i1] * f) * h - 0.5

def norm(a, k):
    a = (a - a.mean()) / a.std()
    return np.clip(0.5 + a * k, 0, 1)

# 나무: 세로로 긴 결 + 휘어진 나이테 무늬 + 짧은 물관
warp = noise(3, 2) * 0.16 + noise(6, 4) * 0.05
ring = np.sin((xx * 9 + warp * 26) * 2 * np.pi)
ring = np.sign(ring) * np.abs(ring) ** 0.7
fine = sum(noise(f, max(2, f // 40), warp * 0.12) * a for f, a in [(48, 1), (96, 0.8), (190, 0.7), (256, 0.5)])
pore = np.clip(noise(220, 22, warp * 0.1) - 0.27, 0, 1) * -5
wood = norm(ring * 0.32 + fine * 0.9 + pore * 0.55 + noise(4, 2) * 0.9, 0.17)
# 천: 짧은 털 + 큰 얼룩(벨벳을 손으로 쓸어 둔 자국)
hair = sum(noise(f, f // 2) * a for f, a in [(256, 1), (128, 0.7)])
cloth = norm(hair * 0.7 + noise(5, 3) * 0.45 + noise(14, 7) * 0.4, 0.17)
# 흙벽: 흙손 자국 + 잔 알갱이
tro = sum(noise(f, f, noise(5, 5) * 0.06, noise(5, 5) * 0.06) * a for f, a in [(5, 1), (11, 0.8), (23, 0.6), (47, 0.35)])
wall = norm(tro + noise(200, 200) * 0.35, 0.17)
Image.fromarray((np.concatenate([wood, cloth, wall], 0) * 255).astype('uint8')).save('src/look/grain.webp', quality=80, method=6)
