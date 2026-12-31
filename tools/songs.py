# Lost Property: five songs of our own for the radio in the game room. Everything is made here, from sums. No samples, no melody of anybody else
import numpy as np, subprocess, sys
from scipy.signal import fftconvolve, butter, sosfilt
SR = 44100; R = np.random.default_rng(5)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def filt(x, f, kind='low', o=2): return sosfilt(butter(o, np.array(f) / (SR / 2), kind, output='sos'), x, axis=0)
def env(n, a, d, s, r, hold):
    t = np.arange(n) / SR; e = np.minimum(1, t / a) * (s + (1 - s) * np.exp(-np.maximum(0, t - a) / d)); return e * np.where(t > hold, np.exp(-(t - hold) / r), 1)
class Song:
    def __init__(s, bpm, bars, tail=4): s.b = 60 / bpm; s.L = int((bars * 4 * s.b + tail) * SR); s.dry = np.zeros((s.L, 2)); s.wet = np.zeros((s.L, 2)); s.drum = np.zeros((s.L, 2)); s.duck = np.ones(s.L)
    def put(s, t, x, g=1, pan=0, wet=.3, bus='dry'):
        i = int(max(0, t) * SR); x = x[:max(0, s.L - i)]
        if not len(x): return
        st = np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * g * 1.41; getattr(s, bus)[i:i + len(x)] += st; s.wet[i:i + len(x)] += st * wet
    # an electric piano: a sine shaken by another one, a little bell on top
    def keys(s, t, m, d, g=.1, pan=0, wet=.35, br=1.6):
        n = int((d + 1.6) * SR); q = np.arange(n) / SR; f = hz(m); e = env(n, .004, .9, .25, .5, d); I = br * np.exp(-q / .5); x = np.sin(2 * np.pi * f * q + I * np.sin(2 * np.pi * f * q)) + .16 * np.exp(-q / .18) * np.sin(2 * np.pi * f * 7.01 * q); s.put(t, x * e, g, pan, wet)
    def pad(s, t, ms, d, g=.05, wet=.6, cut=1500):
        n = int((d + 1.8) * SR); q = np.arange(n) / SR
        for ch in (-.7, .7):
            x = 0
            for m in ms:
                for c in (-8, 5, 11): f = hz(m + (c + ch * 3) / 100); p = R.random(); x = x + 2 * ((f * q + p) % 1) - 1
            s.put(t, filt(x * env(n, .9, 9, .9, .7, d), cut), g / 3, ch, wet)
    def pluck(s, t, m, d=.5, g=.1, pan=0, wet=.4, dark=.5, body=1):   # a string: noise that goes round and round
        f = hz(m); N = max(2, int(SR / f)); n = int((d + 1.2) * SR); b = filt(R.uniform(-1, 1, N * 4), 2500 + 6000 * (1 - dark))[-N:]; b -= b.mean(); out = np.zeros(n); k = .5; dec = .5 ** (1 / (f * (1.1 * body)))
        i = 0
        while i < n: L = min(N, n - i); out[i:i + L] = b[:L]; b = dec * ((1 - k * dark) * b + k * dark * np.roll(b, 1)); i += N
        s.put(t, out * env(n, .002, 9, 1, .15, d), g, pan, wet)
    def lead(s, t, m, d, g=.08, pan=0, wet=.4, kind='sq', slide=0, vib=.12):
        n = int((d + .5) * SR); q = np.arange(n) / SR; mm = m + slide * np.exp(-q / .05) + vib * np.sin(2 * np.pi * 5.2 * q) * np.minimum(1, np.maximum(0, q - .18) * 4); ph = np.cumsum(hz(mm)) / SR
        x = {'sq': lambda: np.tanh(3 * np.sin(2 * np.pi * ph)) * .6 + .3 * np.sin(2 * np.pi * ph), 'whistle': lambda: np.sin(2 * np.pi * ph) + .12 * np.sin(4 * np.pi * ph) + .05 * filt(R.uniform(-1, 1, n), [2000, 5000], 'band'), 'tri': lambda: 2 / np.pi * np.arcsin(np.sin(2 * np.pi * ph)) * 1.2}[kind]()
        s.put(t, filt(x, 4200) * env(n, .02, .6, .7, .09, d), g, pan, wet)
    def bass(s, t, m, d, g=.22, soft=1):
        n = int((d + .2) * SR); q = np.arange(n) / SR; f = hz(m); x = np.sin(2 * np.pi * f * q) + .35 * np.tanh(2.5 * np.sin(2 * np.pi * f * q + .3)) * (2 - soft) + .12 * np.sin(4 * np.pi * f * q); s.put(t, filt(x, 900) * env(n, .008, .8, .6, .05, d), g, 0, .02)
    def kick(s, t, g=.5, pump=.3):
        q = np.arange(int(.32 * SR)) / SR; s.put(t, np.sin(2 * np.pi * (46 * q + 95 * .035 * (1 - np.exp(-q / .035)))) * np.exp(-q / .11) + .15 * np.exp(-q / .003) * R.uniform(-1, 1, len(q)), g, 0, .03, 'drum'); i = int(t * SR); w = int(.28 * SR); e = 1 - pump * np.exp(-np.arange(w) / SR / .09); s.duck[i:i + w] = np.minimum(s.duck[i:i + w], e[:len(s.duck[i:i + w])])
    def snare(s, t, g=.25, tone=185, wet=.25):
        q = np.arange(int(.26 * SR)) / SR; s.put(t, .55 * np.sin(2 * np.pi * tone * q) * np.exp(-q / .05) + filt(R.uniform(-1, 1, len(q)), [900, 8000], 'band') * np.exp(-q / .075), g, .05, wet, 'drum')
    def hat(s, t, g=.06, o=.028, pan=.25):
        q = np.arange(int(o * 6 * SR)) / SR; s.put(t, filt(R.uniform(-1, 1, len(q)), 7500, 'high') * np.exp(-q / o), g, pan, .06, 'drum')
    def clap(s, t, g=.2):
        for d in (0, .011, .021): q = np.arange(int(.16 * SR)) / SR; s.put(t + d, filt(R.uniform(-1, 1, len(q)), [1000, 5500], 'band') * np.exp(-q / (.012 if d < .02 else .06)), g, -.1, .3, 'drum')
    def done(s, name, rev=2.4, rg=.5, echo=0, wob=.0012, top=11000, hiss=.0012, fade=5, drum=1):
        n = int(rev * 1.6 * SR); q = np.arange(n) / SR; ir = R.normal(size=(n, 2)) * np.exp(-q / (rev / 5))[:, None] * np.minimum(1, q / .012)[:, None]; ir = filt(filt(ir, 5200), 220, 'high'); ir /= np.sqrt((ir ** 2).sum(0))
        w = np.stack([fftconvolve(s.wet[:, c], ir[:, c])[:s.L] for c in (0, 1)], 1); x = s.dry * s.duck[:, None] + s.drum * drum + w * rg * s.duck[:, None] ** .5
        if echo:
            D = int(echo * SR); e = filt(s.wet, 2600) * .5
            for k in range(1, 5): x[k * D:] += np.roll(e, k % 2, 1)[:s.L - k * D] * .55 ** k
        t = np.arange(s.L); pos = np.clip(t + SR * wob * (np.sin(t / SR * 2 * np.pi * .42) + .3 * np.sin(t / SR * 2 * np.pi * 5.1) * .25), 0, s.L - 1); x = np.stack([np.interp(pos, t, x[:, c]) for c in (0, 1)], 1)
        x = filt(filt(x, top), 38, 'high') + filt(R.normal(size=x.shape), 6000) * hiss; r = np.sqrt((x ** 2).mean()); x = np.tanh(x * (.17 / r)) * .93; f = int(fade * SR); x[-f:] *= (np.linspace(1, 0, f) ** 1.6)[:, None]; x[:int(.02 * SR)] *= np.linspace(0, 1, int(.02 * SR))[:, None]
        p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '112k', f'snd/song-{name}.mp3'], stdin=subprocess.PIPE); p.communicate(x.astype('<f4').tobytes()); print(name, round(s.L / SR), 's peak', round(abs(x).max(), 2), 'rms', round(float(np.sqrt((x ** 2).mean())), 3))
def night_bus():   # slow, warm and half asleep
    s = Song(70, 28); b = s.b; C = [([50, 57, 61, 64, 66], 38), ([49, 56, 59, 64, 66], 37), ([47, 54, 57, 61, 66], 35), ([52, 56, 59, 62, 66], 40)]; M = [(0, 73, 1.5), (1.5, 71, .5), (2, 69, 2), (5, 66, 1), (6, 69, 2), (8, 71, 1.5), (9.5, 69, .5), (10, 66, 3), (14, 64, .5), (14.5, 66, 1.5)]
    for bar in range(28):
        c, r = C[bar % 4]; t = bar * 4 * b
        for i, m in enumerate(c): s.keys(t + i * .028, m, 3.2 * b, .085, (i - 2) * .22); 
        for i, m in enumerate(c[1:]): s.keys(t + 2.5 * b + i * .02, m + (12 if i == 3 else 0), 1.2 * b, .045, (i - 1.5) * .3)
        if bar >= 4: s.bass(t, r, 1.8 * b, .24); s.bass(t + 2.5 * b, r + 7 if bar % 2 else r, 1.2 * b, .17)
        if bar >= 4 and bar < 26:
            for k in (0, 2.5): s.kick(t + k * b, .42)
            for k in (1, 3): s.snare(t + k * b + .012, .15, 170)
            for k in range(8): s.hat(t + (k * .5 + (.085 if k % 2 else 0)) * b, .032 if k % 2 else .05)
        if bar >= 12 and bar < 20 or bar >= 24: s.pad(t, [m + 12 for m in c[1:4]], 3.9 * b, .03)
    for rep in (8, 16, 20):
        for at, m, d in M: s.lead(rep * 4 * b + at * b + .02, m + (12 if rep == 20 else 0), d * b, .055, .2, .8, 'tri', -.6)
    s.done('night-bus', 2.6, .5, b * .75, .0022, 7500, .003)
def deep_end():   # the bottom of a pool, with a fast small drum far away
    s = Song(82, 32); b = s.b; C = [[53, 60, 64, 67, 72], [52, 59, 62, 67, 71], [50, 57, 60, 65, 69], [48, 55, 59, 64, 67]]; A = [0, 2, 4, 3, 1, 4, 2, 3, 0, 3, 4, 2, 1, 3, 4, 2]
    for bar in range(32):
        c = C[bar // 2 % 4]; t = bar * 4 * b
        if bar % 2 == 0: s.pad(t, c[:4], 7.7 * b, .055, .7, 1100)
        for i, k in enumerate(A):
            if bar < 2 and i % 2: continue
            s.keys(t + i * b / 4, c[k] + 12, .3, .042 * (1.25 if i % 4 == 0 else .8), np.sin(i * 1.9) * .7, .9, .9)
        if bar >= 4: s.bass(t, c[0] - 12, 1.4 * b, .24); s.bass(t + 1.75 * b, c[0] - 12, .5 * b, .15); s.bass(t + 2.5 * b, c[0] - (12 if bar % 4 else 5), 1.2 * b, .2)
        if 8 <= bar < 30 and not 18 <= bar < 20:
            for k in (0, 1.25, 2.5, 2.75): s.kick(t + k * b, .34, .22)
            for k in (.5, 1.5, 1.875, 2.25, 3, 3.5): s.snare(t + k * b, .13 if k in (.5, 1.5, 3) else .045, 215, .15)
            for k in range(16): s.hat(t + k * b / 4, .04 if k % 2 == 0 else .022, .016, -.3)
        if bar % 8 == 7: s.pluck(t + 3 * b, 91, 1, .03, .5, 1.2, .1)
    for rep in (12, 20, 24):
        for at, m, d in [(0, 76, 3), (3, 79, 1), (4, 74, 4), (8, 72, 3), (11, 76, 1), (12, 69, 2), (14, 72, 1), (15, 74, 1), (16, 71, 5), (24, 67, 2), (26, 71, 2), (28, 74, 3)]: s.lead(rep * 4 * b + at * b, m, d * b, .042, -.2, 1.1, 'whistle', -.3)
    s.done('deep-end', 4.2, .62, b * .75, .0014, 9000, .001)
def attic():   # dust, an old piano and something under the floor
    s = Song(58, 20, 7); b = s.b; C = [[48, 55, 60, 63, 67], [44, 51, 60, 63, 68], [46, 53, 58, 62, 65], [43, 50, 59, 62, 65]]; M = [(0, 75), (1.5, 74), (2, 72), (4.5, 68), (6, 72), (8, 70), (9.5, 74), (10, 77), (12, 74), (13.5, 71), (14, 67)]
    for bar in range(20):
        c = C[bar % 4]; t = bar * 4 * b; s.pad(t, [c[0] - 12, c[1] - 12], 4 * b, .06, .5, 420)
        for i, k in enumerate((0, 1, 2, 3, 4, 3, 2, 1)): s.pluck(t + (i * .5 + R.normal() * .012) * b, c[k], .9, .085, (k - 2) * .2, .8, .75, 2.2)
        if bar >= 8: s.kick(t, .3, .1); s.kick(t + 2.75 * b, .18, .1); s.snare(t + 2 * b, .07, 120, .9)
        if bar % 4 == 3: s.keys(t + 3 * b, 87, 1, .02, .6, 1.4, .4)
    for rep in (4, 8, 12, 16):
        for at, m in M: s.pluck((rep * 4 + at + R.normal() * .015) * b, m, 1.3, .10, .15, 1.1, .45, 2.6)
    s.done('attic-dust', 4.8, .7, 0, .0034, 5200, .006)
def count_ten():   # a cheap drum machine, a bedroom and somebody in a good mood
    s = Song(114, 44); b = s.b; C = [([57, 61, 64, 68], 33), ([54, 57, 61, 64], 30), ([50, 57, 61, 66], 38), ([52, 56, 59, 66], 40)]; M = [(0, 76, 1), (1, 73, .5), (1.5, 76, 1), (2.5, 78, .5), (3, 76, 1), (4, 73, 1.5), (5.5, 71, .5), (6, 69, 2), (8, 69, .5), (8.5, 71, .5), (9, 73, 1), (10, 78, 1.5), (11.5, 76, .5), (12, 71, 2), (14, 68, 1), (15, 71, 1)]
    for bar in range(44):
        c, r = C[bar % 4]; t = bar * 4 * b
        for k in (.5, 1.5, 2.5, 3.5) if bar >= 4 else (0, 1.5, 3):
            for i, m in enumerate(c): s.pluck(t + k * b + i * .006, m + 12, .3 * b, .05, -.45 + i * .1, .35, .3)
        for k in range(8):
            if bar >= 4: s.bass(t + k * .5 * b, r + (12 if k in (3, 6) else 0), .38 * b, .2, .4)
        if bar >= 2 and not 27 < bar < 30:
            for k in (0, 2, 2.5) if bar % 2 else (0, 2): s.kick(t + k * b, .45, .32)
            for k in (1, 3): s.clap(t + k * b, .19); s.snare(t + k * b, .09, 210)
            for k in range(8): s.hat(t + k * .5 * b, .055 if k % 2 else .035, .05 if k == 7 else .022)
        if bar >= 12: s.pad(t, c[1:], 3.9 * b, .032, .5, 2200)
    for rep in (8, 16, 20, 32, 36):
        for at, m, d in M: s.lead((rep * 4 + at) * b, m, d * b * .9, .062, .15, .45, 'sq', -.35)
    for rep in (12, 24, 40):
        for at, m, d in [(0, 81, 3), (3, 80, 1), (4, 78, 4), (8, 81, 2), (10, 83, 2), (12, 80, 4)]: s.lead((rep * 4 + at) * b, m, d * b, .036, -.3, .8, 'tri', .3)
    s.done('count-to-ten', 1.6, .34, b * .75, .0009, 9500, .0014)
def sunny():   # the sort of tune that plays while you water flowers in a game
    s = Song(132, 48); b = s.b; C = [([60, 64, 67], 36), ([57, 60, 64], 33), ([53, 57, 60, 64], 29), ([55, 59, 62], 31)] * 1; D = [([53, 57, 60], 41), ([52, 55, 59], 40), ([50, 53, 57, 60], 38), ([55, 59, 62, 65], 43)]
    M = [(0, 79, .5), (.5, 81, .5), (1, 84, 1), (2.5, 79, .5), (3, 76, 1), (4, 72, .5), (4.5, 76, .5), (5, 81, 1.5), (7, 79, 1), (8, 77, .5), (8.5, 76, .5), (9, 77, 1), (10.5, 81, .5), (11, 79, 1), (12, 74, 1), (13, 79, .5), (13.5, 77, .5), (14, 74, 1.5)]
    N = [(0, 81, 1.5), (1.5, 79, .5), (2, 77, 2), (4, 79, 1.5), (5.5, 76, .5), (6, 72, 2), (8, 77, 1), (9, 81, 1), (10, 84, 1.5), (11.5, 81, .5), (12, 83, 1), (13, 79, 1), (14, 86, 1), (15, 83, 1)]
    for bar in range(48):
        c, r = (D if bar // 8 % 3 == 2 else C)[bar % 4]; t = bar * 4 * b
        s.bass(t, r + 12, .8 * b, .2); s.bass(t + 2 * b, r + 19 if r < 40 else r + 5, .8 * b, .17)
        for k in (1, 1.5, 3, 3.5):
            for i, m in enumerate(c): s.pluck(t + k * b + i * .009, m + 12, .22 * b, .062, .3 - i * .1, .25, .15)
        if bar >= 4:
            s.kick(t, .36, .15); s.kick(t + 2 * b, .36, .15); s.clap(t + b, .12); s.clap(t + 3 * b, .12)
            for k in range(8): s.hat(t + (k * .5 + (.05 if k % 2 else 0)) * b, .04 if k % 2 else .022, .018)
        if bar % 8 == 7: 
            for i in range(6): s.keys(t + (2.5 + i * .25) * b, 84 + [0, 2, 4, 7, 9, 12][i], .15, .03, .5, .5, .8)
    for rep, T, kind, up in ((4, M, 'whistle', 0), (8, M, 'whistle', 0), (12, M, 'sq', 0), (16, N, 'whistle', 0), (20, N, 'sq', 0), (28, M, 'whistle', 0), (32, M, 'sq', 0), (36, M, 'whistle', 0), (40, N, 'whistle', 0), (44, N, 'sq', 0)):
        for at, m, d in T: s.lead((rep * 4 + at) * b, m + up, d * b * .85, .085 if kind == 'whistle' else .05, -.1, .35, kind, -.5)
        if kind == 'whistle' and rep > 20:
            for at, m, d in T[::2]: s.keys((rep * 4 + at) * b, m - 12, d * b, .04, .4, .4)
    s.done('sunny-side', 1.3, .3, 0, .0005, 12000, .0006)
for f in (night_bus, deep_end, attic, count_ten, sunny):
    if len(sys.argv) < 2 or sys.argv[1] in f.__name__: f()
