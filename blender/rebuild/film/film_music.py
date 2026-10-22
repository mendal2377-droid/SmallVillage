"""Music for the film, synthesised (nothing recorded or borrowed): a music-box theme in D pentatonic, soft pads,
a plucked bass, light taps and a few birds, timed to the edit (seconds):
  0-15 the study (calm theme) . 14.5-20.5 the swirl (rising arpeggios, a whoosh) . 20-26 waking (birds, single notes)
  26-72 the village and the seasons (a lively folk tune) . 72-81 the ending (the calm theme, a last chord)

  python blender/rebuild/film/film_music.py   ->  renders/film/music.wav
"""
import os
import wave

import numpy as np

SR = 44100
LEN = 82.0
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "renders", "film")
rng = np.random.default_rng(3)
mix = np.zeros((int(SR * LEN), 2))


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def add(sig, at, pan=0.0, gain=1.0):
    i = int(at * SR)
    if i >= len(mix):
        return
    sig = sig[: len(mix) - i] * gain
    mix[i:i + len(sig), 0] += sig * (1 - pan) * 0.5 ** 0.5 * 1.2
    mix[i:i + len(sig), 1] += sig * (1 + pan) * 0.5 ** 0.5 * 1.2


def env(n, attack, tau):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(attack, 1e-4)) * np.exp(-t / tau)


def pluck(m, dur=1.6, tau=0.55, bright=1.0):
    """a music-box note: a few harmonics and a little inharmonic shimmer, decaying"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = hz(m)
    s = np.sin(2 * np.pi * f * t) + 0.35 * bright * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.25) \
        + 0.12 * bright * np.sin(2 * np.pi * 4.2 * f * t) * np.exp(-t / 0.12)
    return s * env(n, 0.004, tau)


def bell(m, dur=2.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = hz(m)
    return (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t / 0.4)) * env(n, 0.003, 0.9)


def pad(ms, dur, attack=1.5, release=1.5):
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = np.zeros(n)
    for m in ms:
        for det in (-0.12, 0.0, 0.11):
            f = hz(m) * 2 ** (det / 12)
            s += np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) + 0.25 * np.sin(2 * np.pi * 2 * f * t)
    e = np.minimum(1, t / attack) * np.minimum(1, (dur - t) / release)
    return s * np.clip(e, 0, 1) / (len(ms) * 3)


def bass(m, dur=0.9):
    n = int(dur * SR)
    t = np.arange(n) / SR
    return (np.sin(2 * np.pi * hz(m) * t) + 0.3 * np.sin(2 * np.pi * 2 * hz(m) * t)) * env(n, 0.006, 0.35)


def tap(dur=0.08, tone=0.6):
    n = int(dur * SR)
    x = rng.normal(0, 1, n)
    y = np.zeros(n)
    for i in range(1, n):  # a soft one-pole low-pass: a wooden tap, not a click
        y[i] = y[i - 1] + tone * (x[i] - y[i - 1])
    return y * env(n, 0.001, 0.025)


def chirp(f0, f1, dur=0.09):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = np.linspace(f0, f1, n)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / dur) ** 2


def whoosh(dur, at_peak=0.8):
    n = int(dur * SR)
    x = rng.normal(0, 1, n)
    y = np.zeros(n)
    t = np.arange(n) / SR
    for i in range(1, n):
        a = 0.02 + 0.25 * (t[i] / dur)
        y[i] = y[i - 1] + a * (x[i] - y[i - 1])
    e = np.where(t < dur * at_peak, t / (dur * at_peak), (dur - t) / (dur * (1 - at_peak)))
    return y * np.clip(e, 0, 1) ** 2


D4, E4, Fs4, A4, B4 = 62, 64, 66, 69, 71
D5, E5, Fs5, A5, B5 = 74, 76, 78, 81, 83
CALM = [(A4, 1), (Fs4, 1), (E4, 1), (D4, 1), (E4, 1), (Fs4, 1), (A4, 2), (B4, 1), (A4, 1), (Fs4, 1), (E4, 1), (Fs4, 2), (D4, 2)]
FOLK = [(D5, 0.5), (B4, 0.5), (A4, 1), (Fs4, 0.5), (A4, 0.5), (B4, 1), (D5, 0.5), (E5, 0.5), (Fs5, 1), (E5, 0.5), (D5, 0.5), (B4, 1),
        (A4, 0.5), (B4, 0.5), (D5, 1), (B4, 0.5), (A4, 0.5), (Fs4, 1), (E4, 0.5), (Fs4, 0.5), (A4, 1), (D4, 2)]
CHORDS = [(D4 - 12, Fs4 - 12, A4 - 12), (B4 - 24, D4 - 12, Fs4 - 12), (E4 - 12, A4 - 12, B4 - 12), (D4 - 12, A4 - 12, Fs4)]


def melody(notes, start, beat, gain=0.32, octave=0, pan=0.15):
    t = start
    for m, b in notes:
        add(pluck(m + octave, dur=max(1.2, b * beat * 1.8)), t, pan, gain)
        t += b * beat
    return t


# ---- 0-15 the study: the calm theme on a music box over a soft pad
beat = 0.78
add(pad(CHORDS[0], 8), 0.0, 0, 0.1)
add(pad(CHORDS[1], 8), 7.5, 0, 0.1)
melody(CALM, 1.2, beat)
# ---- 14.5-20.5 the swirl: arpeggios rising and quickening, a whoosh, bells at the peak
t = 14.6
step = 0.22
for k in range(24):
    m = [D4, Fs4, A4, B4][k % 4] + 12 * (k // 8)
    add(pluck(m, 1.0, 0.35), t, (k % 2) * 0.6 - 0.3, 0.2 + k * 0.006)
    t += step
    step *= 0.95
add(whoosh(5.5, 0.85), 14.8, 0, 0.12)
add(pad((D4, A4, D5, Fs5), 5.5, 2.5, 1.2), 15.0, 0, 0.1)
for k, m in enumerate((D5, A5, Fs5, D5 + 12)):
    add(bell(m), 19.6 + k * 0.12, 0.3 - k * 0.2, 0.2)
# ---- 20-26 waking in the yard: birds, a few single notes
for k in range(9):
    s = 20.4 + rng.uniform(0, 5.4)
    for j in range(3):
        add(chirp(3200 + rng.uniform(-400, 600), 4300 + rng.uniform(-500, 700)), s + j * 0.1, rng.uniform(-0.8, 0.8), 0.05)
for k, m in enumerate((A4, Fs4, D5)):
    add(pluck(m, 2.0, 0.8), 21.0 + k * 1.6, 0.0, 0.25)
add(pad(CHORDS[0], 6), 20.2, 0, 0.07)
# ---- 26-72 the village and the seasons: the folk tune, with bass and taps, in four turns
beat = 0.5  # 120 bpm
t0 = 26.0
bar = 4 * beat
for rep in range(5):
    start = t0 + rep * 11 * bar / 1.0 * 0.5 * 2 / 2
    tune_len = sum(b for _, b in FOLK) * beat
    start = t0 + rep * tune_len
    if start > 71:
        break
    melody(FOLK, start, beat, gain=0.26 if rep % 2 == 0 else 0.22, octave=0 if rep % 2 == 0 else 12, pan=0.2 if rep % 2 else -0.1)
    nb = int(tune_len / bar)
    for b in range(nb):
        c = CHORDS[b % 4]
        bt = start + b * bar
        if bt > 72:
            break
        add(bass(c[0] - 12 if c[0] > 40 else c[0]), bt, -0.1, 0.32)
        add(bass(c[1] - 12 if c[1] > 40 else c[1], 0.6), bt + 2 * beat, -0.1, 0.24)
        for q in range(4):
            add(tap(tone=0.5 if q % 2 else 0.25), bt + q * beat + 0.5 * beat, 0.4, 0.05)
        add(pad(c, bar + 0.6, 0.3, 0.6), bt, 0, 0.05)
# ---- 72-81 the ending: the calm theme again, slower, and a last chord
beat = 0.85
add(pad(CHORDS[0], 9.5, 2.0, 4.0), 71.8, 0, 0.11)
end = melody(CALM[:8], 72.2, beat, gain=0.3)
for k, m in enumerate((D4, Fs4, A4, D5)):
    add(pluck(m, 4.5, 1.6), end + k * 0.09, 0.0, 0.22)

# master: a gentle limiter, fades at both ends
peak = np.max(np.abs(mix))
mix = np.tanh(mix / peak * 1.2) * 0.8
n = len(mix)
fade = np.ones(n)
fade[: int(0.6 * SR)] = np.linspace(0, 1, int(0.6 * SR))
fade[-int(3.0 * SR):] = np.linspace(1, 0, int(3.0 * SR))
mix *= fade[:, None]
os.makedirs(OUT, exist_ok=True)
path = os.path.join(OUT, "music.wav")
with wave.open(path, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
print("MUSIC", path, f"{LEN:.0f} s")
