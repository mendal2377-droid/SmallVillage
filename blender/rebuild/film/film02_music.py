"""Music for Chapter 02 (欢哥 · My Brother), synthesised like Chapter 01's (nothing recorded or borrowed). The series'
calm music-box theme opens and closes it; a new, slower "brother" theme in D pentatonic carries the chapter and comes
back changed. Timed from film02_timeline.py, which the edit shares (the seconds below are approximate):
    0-15 the study (the series theme) . 15-21 the swirl . 21-47.5 following him and the play fight (the brother
  theme, light, with taps) . 47.5 the swing: everything stops; 50.5 a held low note . 53.5-75.5 the hiding (the theme
  slow on the music box) . 75.5-96.5 school (brighter, a pedalling pulse) . 96.5-113.5 two roads (two lines that part)
  . 113.5-133.5 the city years (B minor, a steady pulse) . 133.5-146.5 the debt and the house (low pads, few notes)
  . 146.5-156.5 that year (near silence) . 156.5-179.5 home and now (the brother theme returns, growing)
  . 179.5-190.5 the ending (the series theme, a last chord)

  python blender/rebuild/film/film02_music.py   ->  renders/film/ch02/music.wav
"""
import os
import wave

import numpy as np

import film02_timeline as TL

SR = 44100
LEN = TL.sec(TL.END) + 0.5
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "renders", "film", "ch02")
rng = np.random.default_rng(5)
mix = np.zeros((int(SR * LEN), 2))


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def add(sig, at, pan=0.0, gain=1.0):
    i = int(at * SR)
    if i >= len(mix) or i < 0:
        return
    sig = sig[: len(mix) - i] * gain
    mix[i:i + len(sig), 0] += sig * (1 - pan) * 0.5 ** 0.5 * 1.2
    mix[i:i + len(sig), 1] += sig * (1 + pan) * 0.5 ** 0.5 * 1.2


def env(n, attack, tau):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(attack, 1e-4)) * np.exp(-t / tau)


def pluck(m, dur=1.6, tau=0.55, bright=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = hz(m)
    s = np.sin(2 * np.pi * f * t) + 0.35 * bright * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.25) \
        + 0.12 * bright * np.sin(2 * np.pi * 4.2 * f * t) * np.exp(-t / 0.12)
    return s * env(n, 0.004, tau)


def keys(m, dur=2.4, tau=1.1):
    """a soft electric-piano note for the adult years"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = hz(m)
    s = np.sin(2 * np.pi * f * t + 0.8 * np.sin(2 * np.pi * f * t) * np.exp(-t / 0.3)) + 0.2 * np.sin(2 * np.pi * 2 * f * t)
    return s * env(n, 0.006, tau)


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
    for i in range(1, n):
        y[i] = y[i - 1] + tone * (x[i] - y[i - 1])
    return y * env(n, 0.001, 0.025)


def whoosh(dur, at_peak=0.8):
    n = int(dur * SR)
    x = rng.normal(0, 1, n)
    y = np.zeros(n)
    t = np.arange(n) / SR
    for i in range(1, n):
        y[i] = y[i - 1] + (0.02 + 0.25 * (t[i] / dur)) * (x[i] - y[i - 1])
    e = np.where(t < dur * at_peak, t / (dur * at_peak), (dur - t) / (dur * (1 - at_peak)))
    return y * np.clip(e, 0, 1) ** 2


def melody(notes, start, beat, gain=0.3, octave=0, pan=0.15, voice=pluck, stop=None):
    t = start
    for m, b in notes:
        if stop and t >= stop:
            break
        add(voice(m + octave, max(1.2, b * beat * 1.8)), t, pan, gain)
        t += b * beat
    return t


D4, E4, Fs4, G4, A4, B4 = 62, 64, 66, 67, 69, 71
D5, E5, Fs5, A5 = 74, 76, 78, 81
CALM = [(A4, 1), (Fs4, 1), (E4, 1), (D4, 1), (E4, 1), (Fs4, 1), (A4, 2), (B4, 1), (A4, 1), (Fs4, 1), (E4, 1), (Fs4, 2), (D4, 2)]
# the brother theme: it climbs, waits, and comes home (16 beats)
BRO = [(A4, 1), (B4, 0.5), (D5, 0.5), (E5, 1), (D5, 1), (B4, 1), (A4, 0.5), (Fs4, 0.5), (A4, 2),
       (Fs4, 1), (E4, 0.5), (D4, 0.5), (E4, 1), (Fs4, 1), (A4, 1), (B4, 0.5), (A4, 0.5), (D4, 2)]
CH = [(D4 - 12, Fs4 - 12, A4 - 12), (B4 - 24, D4 - 12, Fs4 - 12), (G4 - 12, B4 - 12, D4), (A4 - 24, E4 - 12, A4 - 12)]
MINOR = [(B4 - 24, D4 - 12, Fs4 - 12), (G4 - 24, B4 - 24, D4 - 12), (D4 - 12, Fs4 - 12, A4 - 12), (A4 - 24, E4 - 12, A4 - 12)]


def band(start, end, beat, chords, bass_gain=0.28, taps=True, pad_gain=0.05):
    bar = 4 * beat
    b = 0
    while start + b * bar < end - 0.2:
        c = chords[b % len(chords)]
        bt = start + b * bar
        add(bass(c[0]), bt, -0.1, bass_gain)
        add(bass(c[1], 0.6), bt + 2 * beat, -0.1, bass_gain * 0.75)
        if taps:
            for q in range(4):
                add(tap(tone=0.5 if q % 2 else 0.25), bt + q * beat + 0.5 * beat, 0.4, 0.04)
        add(pad(c, min(bar + 0.6, end - bt + 0.3), 0.3, 0.6), bt, 0, pad_gain)
        b += 1


# section starts in seconds, from the shared timeline
FIGHT, SWING, FREEZE, HIDEs = TL.sec(TL.FIGHT), TL.sec(TL.SWING), TL.sec(TL.FREEZE), TL.sec(TL.HIDE)
SCHOOL, ROADS, CITY, DEBT = TL.sec(TL.SCHOOL), TL.sec(TL.ROADS), TL.sec(TL.CITY), TL.sec(TL.DEBT)
YEAR, HOME, ENDING, END = TL.sec(TL.YEAR), TL.sec(TL.HOME), TL.sec(TL.ENDING), TL.sec(TL.END)

# ---- the study: the series theme
beat = 0.78
add(pad(CH[0], 8), 0.0, 0, 0.1)
add(pad(CH[1], 8), 7.5, 0, 0.1)
melody(CALM, 1.2, beat)
# ---- the swirl
t = 14.6
step = 0.22
for k in range(24):
    add(pluck([D4, Fs4, A4, B4][k % 4] + 12 * (k // 8), 1.0, 0.35), t, (k % 2) * 0.6 - 0.3, 0.2 + k * 0.006)
    t += step
    step *= 0.95
add(whoosh(5.5, 0.85), 14.8, 0, 0.12)
add(pad((D4, A4, D5, Fs5), 5.5, 2.5, 1.2), 15.0, 0, 0.1)
for k, m in enumerate((D5, A5, Fs5, D5 + 12)):
    add(bell(m), 19.6 + k * 0.12, 0.3 - k * 0.2, 0.2)
# ---- following him and the play fight: the brother theme, light, with taps and bass, up to the swing
beat = 0.6
band(21.5, SWING - 0.2, beat, CH)
t = melody(BRO, 21.6, beat, gain=0.26)
melody(BRO, t, beat, gain=0.22, octave=12, pan=0.25, stop=SWING - 0.3)
# ---- the swing: everything stops; the freeze: one low held note
add(bell(D4 - 12, 4.0), SWING + 0.1, 0, 0.18)
add(pad((D4 - 24, A4 - 24), HIDEs - FREEZE + 1.0, 0.8, 2.0), FREEZE, 0, 0.12)
# ---- the hiding: the theme slow on the music box over pads
beat = 0.95
k = 0
while HIDEs + 0.2 + k * 3.8 < SCHOOL - 1:
    add(pad(CH[k % 4], 4.6, 1.0, 1.0), HIDEs + 0.2 + k * 3.8, 0, 0.08)
    k += 1
t = melody(BRO, HIDEs + 0.6, beat, gain=0.3, stop=SCHOOL - 0.8)
melody(BRO[:9], t + 0.4, beat * 1.05, gain=0.26, octave=12, pan=-0.2, stop=SCHOOL - 0.8)
# ---- school: brighter, the pedalling pulse
beat = 0.5
band(SCHOOL + 0.2, ROADS, beat, CH, bass_gain=0.3)
t = melody(BRO, SCHOOL + 0.4, beat, gain=0.24, octave=12)
melody(BRO, t, beat, gain=0.22, pan=-0.2, stop=ROADS - 0.4)
# ---- two roads: two lines that start together and part, one climbing, one falling
add(pad((D4 - 12, A4 - 12, D4), CITY - ROADS, 2.0, 3.0), ROADS, 0, 0.1)
up = [D4, E4, Fs4, A4, B4, D5, E5, Fs5, A5]
down = [D4, B4 - 12, A4 - 12, Fs4 - 12, E4 - 12, D4 - 12, B4 - 24, A4 - 24, Fs4 - 24]
for k in range(9):
    add(pluck(up[k] + 12, 2.2, 0.9), ROADS + 1.0 + k * 1.7, -0.5, 0.2)
    add(keys(down[k] + 12, 2.6, 1.2), ROADS + 1.0 + k * 1.7 + 0.85, 0.5, 0.2)
# ---- the city years: B minor, a steady pulse on soft keys
beat = 0.55
band(CITY, DEBT, beat, MINOR, bass_gain=0.26, pad_gain=0.06)
riff = [(B4 - 12, 1), (D4, 0.5), (Fs4, 0.5), (E4, 1), (D4, 1)]
t = CITY + 0.2
while t < DEBT - 0.5:
    t = melody(riff, t, beat, gain=0.18, voice=keys, pan=0.2, stop=DEBT - 0.5)
# ---- the debt, the family table, the house: low pads, a few notes
for k, c in enumerate(MINOR[:3]):
    add(pad(c, 5.5, 1.5, 2.0), DEBT + k * 4.4, 0, 0.12)
for k, m in enumerate((Fs4, E4, D4, B4 - 12, D4, E4)):
    add(keys(m, 3.0, 1.5), DEBT + 1.0 + k * 2.0, 0.1, 0.18)
# ---- that year: almost nothing; a few single high notes over the empty street and the empty stage
for k, m in enumerate((B4, A4, Fs4, E4)):
    add(bell(m + 12, 3.0), YEAR + 0.6 + k * 2.3, 0.2 - k * 0.15, 0.08)
add(pad((B4 - 36, Fs4 - 24), HOME - YEAR, 2.0, 2.0), YEAR, 0, 0.07)
# ---- home and now: the brother theme returns, slow at first, then full
beat = 0.8
k = 0
while HOME + k * 3.8 < ENDING - 1:
    add(pad(CH[k % 4], 4.0, 1.0, 1.0), HOME + k * 3.8, 0, 0.09)
    k += 1
t = melody(BRO[:9], HOME + 0.4, beat, gain=0.26, voice=keys)
beat = 0.62
band(t, ENDING, beat, CH, bass_gain=0.22, taps=False, pad_gain=0.06)
t = melody(BRO, t + 0.1, beat, gain=0.28, stop=ENDING - 0.4)
while t < ENDING - 2.0:  # over the rise above the town: the theme again, an octave up, with bells
    t0 = t
    t = melody(BRO, t, beat, gain=0.26, octave=12, pan=0.2, stop=ENDING - 0.6)
    for k_, m in enumerate((D5, A5, Fs5)):
        add(bell(m, 3.0), t0 + k_ * 3.2, 0.3 - k_ * 0.3, 0.07)
add(pluck(A5, 3.0, 1.2), min(t, ENDING - 2.0), 0.2, 0.2)
# ---- the ending: the series theme and a last chord
beat = 0.85
add(pad(CH[0], END - ENDING, 2.0, 5.0), ENDING, 0, 0.11)
end = melody(CALM[:8], ENDING + 0.4, beat, gain=0.3)
for k, m in enumerate((D4, Fs4, A4, D5)):
    add(pluck(m, 5.0, 1.8), min(end, END - 4.0) + k * 0.09, 0.0, 0.22)

peak = np.max(np.abs(mix))
mix = np.tanh(mix / peak * 1.2) * 0.8
n = len(mix)
fade = np.ones(n)
fade[: int(0.6 * SR)] = np.linspace(0, 1, int(0.6 * SR))
fade[-int(4.0 * SR):] = np.linspace(1, 0, int(4.0 * SR))
mix *= fade[:, None]
os.makedirs(OUT, exist_ok=True)
path = os.path.join(OUT, "music.wav")
with wave.open(path, "wb") as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((mix * 32767).astype("<i2").tobytes())
print("MUSIC", path, f"{LEN:.0f} s")
