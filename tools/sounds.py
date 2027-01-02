"""Packs web/public/assets/sound.bin: short recordings of real instruments for the music.

The recordings come from the Versilian Community Sample Library (https://github.com/sgossner/VCSL), public domain (CC0 1.0).
Run: python3 tools/sounds.py <folder with VCSL> <list> ; every line of the list is  instrument|seconds|path inside the library.
Needs ffmpeg and numpy. Layout: 4 bytes length of the JSON head, the head {instrument: [[pitch in Hz or 0, start, bytes], ...]}, then MP3 files.
"""
import json, struct, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np

RATE, DRUMS = 44100, {'drum', 'frame', 'shaker', 'cymbal', 'clap', 'bell'}
root, listing = sys.argv[1:3]

def pitch(x):
    """The note that is really heard, by autocorrelation with interpolation."""
    a = x[int(.12 * RATE):int(.12 * RATE) + 16384]; a = (a - a.mean()) * np.hanning(len(a)); s = np.fft.rfft(a, 1 << 16)
    c = np.fft.irfft(np.abs(s) ** 2)[:3000]; c = c / (np.linspace(1, .8, 3000) * c[0]); lo = 30
    while c[lo] > 0 and lo < 1500: lo += 1
    top = c[lo:].max(); k = lo + int(np.argmax(c[lo:] > top * .93))
    while c[k + 1] > c[k]: k += 1
    d = (c[k - 1] - c[k + 1]) / (2 * (c[k - 1] - 2 * c[k] + c[k + 1])); return RATE / (k + d)

def one(line):
    name, seconds, path = line.split('|'); raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{root}/{path}', '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).copy(); loud = np.abs(x).max(); start = max(0, int(np.argmax(np.abs(x) > loud * .03)) - 60); x = x[start:start + int(float(seconds) * RATE)]; f = 0 if name in DRUMS else pitch(x)
    n = min(len(x), int(.35 * float(seconds) * RATE)); x[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2; x[:40] *= np.linspace(0, 1, 40); x *= .8 / np.abs(x).max()
    mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-ar', '32000', '-b:a', '56k', '-map_metadata', '-1', '-f', 'mp3', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
    return name, round(float(f), 2), mp3, path.rsplit('/', 1)[1]

head, body = {}, b''
with ThreadPoolExecutor(4) as pool:
    for name, f, mp3, path in pool.map(one, [l.strip() for l in open(listing) if l.strip()]): head.setdefault(name, []).append([f, len(body), len(mp3)]); body += mp3; print(f'{name:8} {f:8.1f} {len(mp3):6}  {path}')
j = json.dumps(head, separators=(',', ':')).encode(); open('web/public/assets/sound.bin', 'wb').write(struct.pack('<I', len(j)) + j + body); print(len(body) // 1024, 'KB')
