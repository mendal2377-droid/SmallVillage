"""Sound for the social clips, from the series' own music (nothing borrowed):
  c3_festival.wav  15 s: a bright festival turn of the folk tune (music box an octave up, bells, taps) with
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


def festival(length=15.0):
    mix = np.zeros((int(SR * length), 2))

    def add(sig, at, pan=0.0, gain=1.0):
        i = int(at * SR)
        if i >= len(mix):
            return
        s = sig[: len(mix) - i] * gain
        mix[i:i + len(s), 0] += s * (1 - pan) * 0.7
        mix[i:i + len(s), 1] += s * (1 + pan) * 0.7

    D4, E4, Fs4, A4, B4 = 62, 64, 66, 69, 71
    D5, E5, Fs5, A5 = 74, 76, 78, 81
    FOLK = [(D5, 0.5), (B4, 0.5), (A4, 1), (Fs4, 0.5), (A4, 0.5), (B4, 1), (D5, 0.5), (E5, 0.5), (Fs5, 1), (E5, 0.5), (D5, 0.5), (B4, 1),
            (A4, 0.5), (B4, 0.5), (D5, 1), (B4, 0.5), (A4, 0.5), (Fs4, 1), (E4, 0.5), (Fs4, 0.5), (A4, 1), (D4, 2)]
    beat = 0.42
    t = 0.6
    for rep in range(int(length / 7) + 1):
        for m, b in FOLK:
            if t > length - 1.5:
                break
            add(pluck(m + 12, 1.0, 0.35), t, 0.15, 0.22)
            if b >= 1:
                add(bell(m + 12, 1.4), t, -0.2, 0.08)
            t += b * beat
    # bass on the beat, a festive drum (taps) on the off-beat
    for k in range(int((length - 1) / (2 * beat))):
        bt = 0.6 + k * 2 * beat
        add(bass([D4, B4 - 12, A4 - 12, D4][k % 4] - 12), bt, -0.1, 0.35)
        add(noise_burst(0.07, 0.35, 0.02), bt + beat, 0.3, 0.12)
    # firecrackers by the gate (the second half) and fireworks far off all through
    for k in range(int(26 * length)):
        at = rng.uniform(0.5, length - 0.5)
        add(noise_burst(0.05, 0.6, 0.012), at, rng.uniform(-0.8, 0.8), rng.uniform(0.04, 0.12))
    for at in np.sort(rng.uniform(0.3, length - 1.0, 11)):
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
