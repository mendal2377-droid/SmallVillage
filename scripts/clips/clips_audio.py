"""Sound for the social clips, from the series' own music (nothing borrowed):
  c3_festival.wav  45.5 s: New Year's Eve in four parts (market, dusk, family dinner, gong-and-drum fireworks), with
                   firecracker crackle and the thump of fireworks
  c4_seasons.wav   20 s: the folk tune from Chapter 01 (26-46 s of its music), faded in and out
  c6_village.wav   ~60 s: Chapter 01's calm opening, its folk tune, and its calm ending
  makingof.wav     the Chapter 02 music, cut to length (--making-of SECONDS)

  python scripts/clips/clips_audio.py [--making-of 80]
"""
import os
import sys
import wave

import numpy as np

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
FILM = os.path.join(REPO, "blender", "rebuild", "renders", "film")
OUT = os.environ.get("SV_CLIPS", "E:/smallvillage_clips")
rng = np.random.default_rng(27)


def load(path):
    with wave.open(path) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), "<i2").astype(np.float32) / 32767
        return a.reshape(-1, w.getnchannels())


def save(name, a):
    os.makedirs(OUT, exist_ok=True)
    a = np.clip(a, -1, 1)
    with wave.open(os.path.join(OUT, name), "wb") as w:
        w.setnchannels(2), w.setsampwidth(2), w.setframerate(SR)
        w.writeframes((a * 32767).astype("<i2").tobytes())
    print("AUDIO", name, f"{len(a) / SR:.1f} s")


def cut(a, t0, t1):
    return a[int(t0 * SR):int(t1 * SR)].copy()


def fades(a, fin=0.4, fout=1.5):
    n = len(a)
    e = np.ones(n)
    e[:int(fin * SR)] = np.linspace(0, 1, int(fin * SR))
    e[-int(fout * SR):] = np.linspace(1, 0, int(fout * SR))
    return a * e[:, None]


def join(parts, xf=1.0):
    """concatenate with crossfades of xf seconds"""
    out = parts[0]
    k = int(xf * SR)
    for p in parts[1:]:
        r = np.linspace(0, 1, k)[:, None]
        mid = out[-k:] * (1 - r) + p[:k] * r
        out = np.concatenate([out[:-k], mid, p[k:]])
    return out


# ---- the synth pieces (as in film/film_music.py)
def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def env(n, attack, tau):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(attack, 1e-4)) * np.exp(-t / tau)


def pluck(m, dur=1.2, tau=0.45):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = hz(m)
    s = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t) * np.exp(-t / 0.25) + 0.12 * np.sin(2 * np.pi * 4.2 * f * t) * np.exp(-t / 0.12)
    return s * env(n, 0.004, tau)


def bell(m, dur=2.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = hz(m)
    return (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * 2.76 * f * t) * np.exp(-t / 0.4)) * env(n, 0.003, 0.8)


def bass(m, dur=0.7):
    n = int(dur * SR)
    t = np.arange(n) / SR
    return (np.sin(2 * np.pi * hz(m) * t) + 0.3 * np.sin(2 * np.pi * 2 * hz(m) * t)) * env(n, 0.006, 0.3)


def noise_burst(dur, tone, tau):
    n = int(dur * SR)
    x = rng.normal(0, 1, n)
    y = np.zeros(n)
    for i in range(1, n):
        y[i] = y[i - 1] + tone * (x[i] - y[i - 1])
    return y * env(n, 0.0008, tau)


def boom(dur=1.6):
    """a firework far off: a low thump and a long rumbling tail"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    low = np.sin(2 * np.pi * (55 + 30 * np.exp(-t * 8)) * t) * env(n, 0.002, 0.25)
    return low * 0.8 + noise_burst(dur, 0.04, 0.5) * 2.5


def gong(dur=2.5, m=50):
    """a small hand gong (luo): a bright strike that wobbles down in pitch"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    f = hz(m) * (1 + 0.06 * np.exp(-t * 3))
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) + 0.6 * np.sin(2.4 * ph) * np.exp(-t / 0.5) + 0.3 * np.sin(3.9 * ph) * np.exp(-t / 0.25)
    return s * env(n, 0.002, 0.9) + noise_burst(dur, 0.5, 0.05) * 0.4


def drum(dur=0.5):
    """the big drum (dagu): a deep skin thump"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * (70 + 50 * np.exp(-t * 25)) * t) * env(n, 0.002, 0.16) + noise_burst(dur, 0.2, 0.015) * 0.6


def cymbal(dur=0.6, tau=0.18):
    """the small cymbals (bo): a bright crash of noise"""
    x = rng.normal(0, 1, int(dur * SR))
    x = np.diff(x, prepend=0)  # tilted to the highs
    return x * env(len(x), 0.001, tau) * 0.5


def pad(ms, dur):
    """a soft held chord for the dusk"""
    n = int(dur * SR)
    t = np.arange(n) / SR
    s = sum(np.sin(2 * np.pi * hz(m) * t + k) + 0.2 * np.sin(2 * np.pi * 2.003 * hz(m) * t) for k, m in enumerate(ms))
    e = np.minimum(1, t / 1.2) * np.minimum(1, (dur - t) / 1.2)
    return s * np.clip(e, 0, 1) / len(ms)


def festival(length=45.5):
    """New Year's Eve, in four parts that follow the drone's flight:
         0-10 s   the market: the folk tune bright on the music box, bass and taps
        10-22 s   dusk over the roofs: the tune slows and opens out over a held chord
        22-30 s   the family dinner: a new gentle phrase on bells
        30-end    the children's fireworks and the whole village: gongs, drum and cymbals, the tune up high"""
    mix = np.zeros((int(SR * length), 2))

    def add(sig, at, pan=0.0, gain=1.0):
        i = int(at * SR)
        if i >= len(mix) or i < 0:
            return
        s = sig[: len(mix) - i] * gain
        mix[i:i + len(s), 0] += s * (1 - pan) * 0.7
        mix[i:i + len(s), 1] += s * (1 + pan) * 0.7

    D4, E4, Fs4, G4, A4, B4 = 62, 64, 66, 67, 69, 71
    D5, E5, Fs5, A5 = 74, 76, 78, 81
    FOLK = [(D5, 0.5), (B4, 0.5), (A4, 1), (Fs4, 0.5), (A4, 0.5), (B4, 1), (D5, 0.5), (E5, 0.5), (Fs5, 1), (E5, 0.5), (D5, 0.5), (B4, 1),
            (A4, 0.5), (B4, 0.5), (D5, 1), (B4, 0.5), (A4, 0.5), (Fs4, 1), (E4, 0.5), (Fs4, 0.5), (A4, 1), (D4, 2)]

    def tune(notes, t, beat, end, up, gain, bells=0.08, tau=0.35):
        for m, b in notes:
            if t > end:
                break
            add(pluck(m + up, 1.0 + b * beat, tau), t, 0.15, gain)
            if b >= 1 and bells:
                add(bell(m + up, 1.6), t, -0.2, bells)
            t += b * beat
        return t

    # 1. the market (0-10 s): the folk tune once through, bright, bass on the beat and taps between
    beat = 0.42
    tune(FOLK, 0.5, beat, 10.0, 12, 0.22)
    for k in range(int(9.6 / (2 * beat))):
        bt = 0.5 + k * 2 * beat
        add(bass([D4, B4 - 12, A4 - 12, D4][k % 4] - 12), bt, -0.1, 0.32)
        add(noise_burst(0.07, 0.35, 0.02), bt + beat, 0.3, 0.11)

    # 2. dusk over the roofs (10-22 s): the tune halved in speed, an octave lower, over a slow chord change
    add(pad([D4, Fs4, A4], 4.2), 10.0, 0.0, 0.18)
    add(pad([B4 - 12, D4, Fs4], 4.2), 13.6, 0.0, 0.18)
    add(pad([G4 - 12, B4 - 12, D4], 4.2), 17.2, 0.0, 0.18)
    add(pad([A4 - 12, D4, E4], 3.6), 19.4, 0.0, 0.15)
    tune(FOLK[:12], 10.4, 0.78, 21.6, 0, 0.2, bells=0.05, tau=0.6)
    for k, m in enumerate([D4, B4 - 12, G4 - 12, A4 - 12]):
        add(bass(m - 12, 2.4), 10.0 + k * 3.0, -0.1, 0.2)

    # 3. the family dinner (22-30 s): a new, gentle phrase answering the tune, on bells and plucks
    DINNER = [(A4, 1), (B4, 0.5), (A4, 0.5), (Fs4, 1), (E4, 1), (Fs4, 0.5), (A4, 0.5), (B4, 1), (D5, 2),
              (B4, 1), (A4, 0.5), (Fs4, 0.5), (E4, 1), (D4, 2)]
    t = 22.2
    for m, b in DINNER:
        if t > 29.8:
            break
        add(bell(m + 12, 2.2), t, -0.25, 0.13)
        add(pluck(m, 1.4, 0.5), t, 0.2, 0.14)
        t += b * 0.5
    add(pad([D4, Fs4, A4, D5], 8.2), 21.8, 0.0, 0.13)
    for k, m in enumerate([D4, G4 - 12, A4 - 12, D4]):
        add(bass(m - 12, 1.6), 22.2 + k * 2.0, -0.1, 0.18)

    # 4. the fireworks (30 s on): the gong-and-drum band (luogu) in a festive 4/4 pattern, the folk tune two octaves up
    bt = 0.36
    t0 = 30.0
    add(gong(3.0, 48), t0 - 0.05, 0.0, 0.5)  # a big gong to open
    for bar in range(int((length - 2.5 - t0) / (8 * bt))):
        b0 = t0 + 0.4 + bar * 8 * bt
        for k, step in enumerate("D.dCD.dC" if bar % 4 < 3 else "DdDdDCDC"):
            at = b0 + k * bt
            if step == "D":
                add(drum(), at, -0.15, 0.42)
            if step == "d":
                add(drum(0.3), at, -0.15, 0.22)
            if step in "C":
                add(cymbal(), at, 0.35, 0.22)
            if k % 2:
                add(noise_burst(0.05, 0.4, 0.015), at, 0.2, 0.1)  # the woodblock on the off-beats
        add(gong(2.4, 55 if bar % 2 else 52), b0, 0.1, 0.32)
        add(bass([D4, D4, A4 - 12, D4][bar % 4] - 12, 1.2), b0, -0.1, 0.3)
    tune(FOLK, 30.4, 0.36, length - 2.8, 12, 0.2, bells=0.1, tau=0.3)
    tune(FOLK[::2], 30.4, 0.72, length - 2.8, 24, 0.07, bells=0, tau=0.25)
    add(gong(4.0, 46), length - 3.6, 0.0, 0.55)  # and a last big gong under the fade

    # firecrackers by the gates now and then, thickest at the fireworks; fireworks far off from dusk on
    for k in range(int(10 * length)):
        at = rng.uniform(0.5, length - 0.5)
        if at < 30 and rng.random() < 0.6:
            continue
        add(noise_burst(0.05, 0.6, 0.012), at, rng.uniform(-0.8, 0.8), rng.uniform(0.04, 0.11))
    for at in np.concatenate([rng.uniform(14, 29, 4), rng.uniform(30, length - 1.5, 10)]):
        add(boom(), at, rng.uniform(-0.6, 0.6), rng.uniform(0.12, 0.25))
    mix = np.tanh(mix / np.max(np.abs(mix)) * 1.3) * 0.85
    return fades(mix, 0.3, 1.8)


def main():
    a = sys.argv
    music1 = load(os.path.join(FILM, "music.wav"))
    save("c3_festival.wav", festival(45.5))
    save("c4_seasons.wav", fades(cut(music1, 26, 46.5), 0.5, 2.0))
    save("memories.wav", fades(join([cut(music1, 0, 12), cut(music1, 26, 72), cut(music1, 30, 50), cut(music1, 72, 81.5)], 1.2), 0.6, 3.5))
    save("c6_village.wav", fades(join([cut(music1, 0, 12), cut(music1, 26, 67.5), cut(music1, 72, 81.5)], 1.2), 0.6, 3.0))
    if "--making-of" in a:
        n = float(a[a.index("--making-of") + 1])
        music2 = load(os.path.join(FILM, "ch02", "music.wav"))
        save("makingof.wav", fades(cut(music2, 0, n), 0.8, 3.0))


if __name__ == "__main__":
    main()
