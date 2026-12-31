# Real fire for the hearth: hot gas that rises, turns and cools, worked out step by step on a grid, and 64 moments of it kept in one picture
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter, zoom
from PIL import Image
W, H = 192, 288; R = np.random.default_rng(11); Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
u = np.zeros((H, W), np.float32); v = u.copy(); T = u.copy()          # y grows upwards
ky = np.fft.fftfreq(H)[:, None] * 2 * np.pi; kx = np.fft.rfftfreq(W)[None] * 2 * np.pi; K = 4 - 2 * np.cos(ky) - 2 * np.cos(kx); K[0, 0] = 1
DR = np.clip(Y / 40, 0, 1) * 1.7; adv = lambda f, dt: map_coordinates(f, [Y - (v + DR) * dt, X - u * dt], order=1, mode='nearest')
def project():
    global u, v
    d = (np.roll(u, -1, 1) - np.roll(u, 1, 1) + np.roll(v, -1, 0) - np.roll(v, 1, 0)) / 2; p = np.fft.irfft2(-np.fft.rfft2(d) / K, s=(H, W)); u = u - (np.roll(p, -1, 1) - np.roll(p, 1, 1)) / 2; v = v - (np.roll(p, -1, 0) - np.roll(p, 1, 0)) / 2
src = [(.28, 12, .8), (.40, 15, 1.0), (.51, 17, 1.0), (.62, 15, .95), (.73, 11, .75)]; ph = R.uniform(0, 6.28, (5, 4)); fr = []; edge = np.minimum(1, np.minimum(X, W - 1 - X) / 14); sink = np.clip((H - Y) / 30, 0, 1)
N, SKIP, SUB = 64, 90, 3; XF = 14
for f in range(SKIP + N + XF):
    for s in range(SUB):
        t = (f + s / SUB) / 30; dt = 1.0
        for (x, w, a), p in zip(src, ph):
            g = a * (.62 + .30 * np.sin(t * 5.1 + p[0]) * np.sin(t * 2.3 + p[1]) + .22 * np.sin(t * 9.7 + p[2])); c = x * W + 5 * np.sin(t * 3.1 + p[3]); b = np.exp(-((X - c) / w) ** 2 - ((Y - 10) / 7) ** 2); n = gaussian_filter(R.random((H // 6 + 1, W // 6 + 1)).astype(np.float32), .6); n = zoom(n, 6, order=1)[:H, :W]; T = np.maximum(T, b * g * (.55 + .9 * n)); 
        v = v + dt * T * .23; u = u + R.normal() * .012 * T
        w_ = (np.roll(v, -1, 1) - np.roll(v, 1, 1) - np.roll(u, -1, 0) + np.roll(u, 1, 0)) / 2; m = np.abs(w_); gx = (np.roll(m, -1, 1) - np.roll(m, 1, 1)) / 2; gy = (np.roll(m, -1, 0) - np.roll(m, 1, 0)) / 2; l = np.sqrt(gx * gx + gy * gy) + 1e-4; e = .20; u = u + e * gy / l * w_ * dt; v = v - e * gx / l * w_ * dt
        project(); u, v, T = adv(u, dt) * .965 * edge, adv(v, dt) * .972 * sink, adv(T, dt); T = np.maximum(0, T - dt * (.0082 + .013 * T * T)) * (.6 + .4 * edge) * sink
    if f >= SKIP: fr.append(T.copy())
fr = np.array(fr); k = np.linspace(0, 1, XF)[:, None, None]; fr[:XF] = fr[:XF] * k + fr[N:N + XF] * (1 - k); fr = fr[:N]; print('max', fr.max(), 'mean', fr.mean(), 'speed', v.max())
fr = np.clip(fr / np.percentile(fr, 99.7), 0, 1); w, h = 128, 192; A = np.zeros((h * 8, w * 8), np.uint8)
for i, q in enumerate(fr): z = zoom(q, (h / H, w / W), order=1)[::-1]; z[:3] = 0; A[(i // 8) * h:(i // 8) * h + h, (i % 8) * w:(i % 8) * w + w] = (z * 255).astype(np.uint8)
Image.fromarray(A).convert('RGB').save('tex/fire.webp', quality=86)
def ramp(z): c = np.stack([np.clip(z * 3.2, 0, 1), np.clip(z * 2.1 - .35, 0, 1) ** 1.1, np.clip(z * 2.2 - 1.25, 0, 1)], -1); return (c * 255).astype(np.uint8)
Image.fromarray(np.hstack([ramp(zoom(fr[i], 1.6, order=1)[::-1]) for i in (0, 8, 16, 24, 32, 48)])).save('/tmp/fire.jpg')
