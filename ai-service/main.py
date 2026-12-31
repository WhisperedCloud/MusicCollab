"""The audio clean-up service for CollabMusic.

Five jobs, all done on the frequency picture of the sound (a Fourier transform):

- hum_removal: finds the mains hum (50 or 60 Hz and its overtones) and cuts a very narrow slot at each one.
- speed: makes a recording faster or slower without changing its pitch.
- pitch: moves a recording up or down by semitones without changing its length.

- noise_cleaning: learns the steady noise under a recording (hiss, room tone) and turns it down.
  A held note or a mains hum is a narrow peak, not hiss, and is left alone.
- vocal_removal: a trained model (Demucs, from Meta) hears the song as voice, drums, bass and the rest,
  and gives back everything but the voice. It works on mono and stereo recordings.
  If the model cannot be loaded, an older method is used instead: it takes out what sits in the middle of a
  stereo recording, and refuses mono recordings.
"""
import os
import threading
import time
import uuid
import wave

import numpy as np
import uvicorn
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    # A comma-separated list of the site's addresses. Every address is allowed when it is not set.
    allow_origins=[o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "*").split(",")],
    allow_methods=["*"],
    allow_headers=["*"],
)

HERE = os.path.dirname(os.path.abspath(__file__))
UPLOAD_DIR = os.path.join(HERE, "processed_uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

# The largest recording accepted: about 20 minutes of stereo sound
MAX_BYTES = 220 * 1024 * 1024
# Finished files are kept this long, then removed
KEEP_SECONDS = 60 * 60

FRAME = 2048
HOP = FRAME // 4
WINDOW = np.hanning(FRAME + 1)[:-1].astype(np.float32)


def read_wav(path):
    """A 16-bit WAV file as numbers from -1 to 1, one row per channel, and its sample rate."""
    with wave.open(path, "rb") as source:
        if source.getsampwidth() != 2:
            raise ValueError("Only 16-bit WAV files can be cleaned up.")
        channels = source.getnchannels()
        rate = source.getframerate()
        samples = np.frombuffer(source.readframes(source.getnframes()), dtype="<i2")
    return (samples.reshape(-1, channels).T.astype(np.float32) / 32768.0), rate


def write_wav(path, audio, rate):
    clipped = np.clip(audio.T, -1.0, 1.0)
    with wave.open(path, "wb") as target:
        target.setnchannels(audio.shape[0])
        target.setsampwidth(2)
        target.setframerate(rate)
        target.writeframes((clipped * 32767.0).astype("<i2").tobytes())


def stft(signal):
    """The frequency picture of one channel: one column of frequencies for each short slice of time."""
    padded = np.concatenate([np.zeros(FRAME, np.float32), signal, np.zeros(FRAME * 2, np.float32)])
    count = 1 + (len(padded) - FRAME) // HOP
    index = np.arange(FRAME)[None, :] + HOP * np.arange(count)[:, None]
    return np.fft.rfft(padded[index] * WINDOW, axis=1)


def istft(spectrum, length, skip=FRAME):
    """Sound again, from its frequency picture. `skip` is the silence stft() put in front."""
    frames = np.fft.irfft(spectrum, n=FRAME, axis=1).astype(np.float32) * WINDOW
    out = np.zeros(FRAME + HOP * (len(frames) - 1), np.float32)
    weight = np.zeros_like(out)
    for i, frame in enumerate(frames):
        out[i * HOP:i * HOP + FRAME] += frame
        weight[i * HOP:i * HOP + FRAME] += WINDOW ** 2
    out /= np.maximum(weight, 1e-6)
    out = out[skip:skip + length]
    return out if len(out) == length else np.pad(out, (0, length - len(out)))


def smooth(values, size, axis):
    """A moving average, so that a mask changes gently and does not chirp."""
    kernel = np.ones(size, np.float32) / size
    return np.apply_along_axis(lambda row: np.convolve(row, kernel, mode="same"), axis, values)


def clean_noise(audio, rate, amount=0):
    """Turns down the steady noise under a recording by up to 18 dB and leaves the notes alone."""
    cleaned = []
    for channel in audio:
        spectrum = stft(channel)
        loudness = np.abs(spectrum)
        # In every frequency, the quietest tenth of the moments is the noise on its own
        # (noise flickers, so its quiet moments are about a third of its loud ones: hence the factor)
        noise = np.percentile(loudness, 15, axis=0, keepdims=True) * 3.6
        # Hiss is spread evenly over neighbouring frequencies. A note that is held for the whole recording,
        # like a drone, stands out as a narrow peak, and must not be taken for noise.
        spread = np.lib.stride_tricks.sliding_window_view(np.pad(noise[0], 20, mode="edge"), 41)
        noise = np.minimum(noise, np.median(spread, axis=1)[None, :] * 1.5)
        # How much of each point is above the noise: 0 is noise, 1 is music
        keep = 1.0 - (noise / np.maximum(loudness, 1e-9)) ** 2
        keep = np.clip(keep, 0.0, 1.0)
        keep = smooth(smooth(keep, 5, 0), 3, 1)
        floor = 10 ** (-18 / 20)
        cleaned.append(istft(spectrum * (floor + (1.0 - floor) * keep), len(channel)))
    return np.stack(cleaned)


# The model is large, so it is loaded once, on the first job, and one song is separated at a time
_model = None
_model_lock = threading.Lock()


def separator():
    global _model
    if _model is None:
        from demucs.pretrained import get_model
        _model = get_model(os.environ.get("VOCAL_MODEL", "htdemucs"))
        _model.eval()
    return _model


def remove_vocals_model(audio, rate):
    """Separates the voice from the instruments with Demucs and returns the instruments."""
    import torch
    from demucs.apply import apply_model
    from torchaudio.functional import resample

    with _model_lock:
        model = separator()
        sound = torch.from_numpy(np.ascontiguousarray(audio))
        # The model hears stereo sound at its own sample rate
        if sound.shape[0] == 1:
            sound = sound.repeat(2, 1)
        sound = sound[:2]
        if rate != model.samplerate:
            sound = resample(sound, rate, model.samplerate)
        middle = sound.mean(0)
        mean, spread = middle.mean(), middle.std().clamp(min=1e-8)
        with torch.no_grad():
            parts = apply_model(model, ((sound - mean) / spread)[None], split=True, overlap=0.25, shifts=0, progress=False)[0]
        parts = parts * spread + mean
        # Everything the model heard except the voice: drums, bass and the other instruments
        kept = sum(part for name, part in zip(model.sources, parts) if name != "vocals")
        if rate != model.samplerate:
            kept = resample(kept, model.samplerate, rate)

    kept = kept.numpy()
    length = audio.shape[1]
    kept = kept[:, :length] if kept.shape[1] >= length else np.pad(kept, ((0, 0), (0, length - kept.shape[1])))
    # A mono recording comes back mono
    return kept.mean(0, keepdims=True) if audio.shape[0] == 1 else kept


def remove_vocals(audio, rate, amount=0):
    """The model first. The middle-of-the-stereo method only when the model is not there."""
    try:
        return remove_vocals_model(audio, rate)
    except ImportError:
        return remove_vocals_centre(audio, rate)


def remove_vocals_centre(audio, rate):
    """Takes the middle out of a stereo recording between 120 Hz and 9 kHz. Returns None for mono sound."""
    if audio.shape[0] < 2:
        return None
    left, right = audio[0], audio[1]
    difference = float(np.sqrt(np.mean((left - right) ** 2)))
    level = float(np.sqrt(np.mean(((left + right) / 2) ** 2)))
    # Two identical channels are mono sound in a stereo file
    if difference < 0.02 * max(level, 1e-6):
        return None

    L, R = stft(left), stft(right)
    middle = (L + R) / 2
    # 1 where both speakers play the same thing at the same moment, 0 where they differ
    same = 2 * np.real(L * np.conj(R)) / (np.abs(L) ** 2 + np.abs(R) ** 2 + 1e-12)
    same = np.clip(same, 0.0, 1.0) ** 2
    same = smooth(same, 3, 0)

    frequencies = np.fft.rfftfreq(FRAME, 1.0 / rate)
    # Voices live between about 120 Hz and 9 kHz. The bass below and the air above are kept.
    band = np.clip((frequencies - 100) / 60, 0, 1) * np.clip((10000 - frequencies) / 2000, 0, 1)
    take = same * band[None, :]
    return np.stack([istft(L - take * middle, len(left)), istft(R - take * middle, len(right))])


def hum_strength(audio, rate):
    """How far a steady tone stands above its surroundings at each candidate mains frequency.

    Returns the best (score, exact base frequency). Hum is often loudest on its second or third overtone.
    A hum is there from the first second to the last and sits exactly on its frequency; a bass note is neither,
    so the score is the weakest of three stretches of the recording, and the peak must lie inside a narrow window."""
    size = 1 << 16
    mono = audio.mean(0)[:rate * 120]
    if len(mono) < size * 2:
        mono = np.pad(mono, (0, size * 2 - len(mono)))
    window = np.hanning(size).astype(np.float32)
    frames = np.stack([np.abs(np.fft.rfft(mono[at:at + size] * window)) ** 2 for at in range(0, len(mono) - size + 1, size // 2)])
    power = frames.mean(0)
    thirds = [part.mean(0) for part in np.array_split(frames, min(3, len(frames)))]
    width = rate / size
    total = float(power.sum())
    best = (0.0, 0.0)
    for base in (50.0, 60.0):
        for overtone in (1, 2, 3):
            centre = base * overtone
            low, high = int(round((centre - 0.8 * overtone) / width)), int(round((centre + 0.8 * overtone) / width))
            peak = int(np.argmax(power[low:high + 1])) + low
            # A peak on the edge of the window is the skirt of a note next door
            if peak in (low, high):
                continue
            # A hum too faint to hear is not worth cutting. In a very clean recording, the tiny leftovers of the
            # arithmetic can stand far above their near-silent surroundings and look like one.
            if power[peak - 1:peak + 2].sum() < 1e-7 * total:
                continue
            around = np.r_[int((centre - 18) / width):int((centre - 4) / width), int((centre + 4) / width):int((centre + 18) / width)]
            score = min(float(part[peak - 1:peak + 2].max() / max(float(np.median(part[around])), 1e-20)) for part in thirds)
            if score > best[0]:
                # The true top lies between two measured points: a curve through three of them finds it
                left, top, right = np.log(power[peak - 1:peak + 2] + 1e-30)
                shift = 0.5 * (left - right) / (left - 2 * top + right) if left - 2 * top + right else 0.0
                best = (score, (peak + shift) * width / overtone)
    return best


def remove_hum(audio, rate, amount=0):
    """Cuts the mains hum and its overtones out of a recording. Returns None when there is no hum to find."""
    score, base = hum_strength(audio, rate)
    # A real hum stands many times above the sound around it. A bass note does not sit still on 50 or 60 Hz.
    if score < 12:
        return None
    # Long slices give slots about a third of a hertz wide, so the notes next to the hum are not touched
    size = 1 << 18
    hop = size // 2
    window = np.sin(np.pi * (np.arange(size) + 0.5) / size).astype(np.float32)
    frequencies = np.fft.rfftfreq(size, 1.0 / rate)
    keep = np.ones(len(frequencies), np.float32)
    overtone = 1
    while base * overtone < min(2000, rate / 2 - 50):
        centre = base * overtone
        # Overtones drift more than the base, so their slots are a little wider
        half = 0.5 + 0.004 * centre
        keep *= np.clip(np.abs(frequencies - centre) / half, 0.0, 1.0) ** 2
        overtone += 1
    cleaned = []
    for channel in audio:
        padded = np.concatenate([np.zeros(hop, np.float32), channel, np.zeros(size, np.float32)])
        out = np.zeros_like(padded)
        for at in range(0, len(padded) - size + 1, hop):
            out[at:at + size] += np.fft.irfft(np.fft.rfft(padded[at:at + size] * window) * keep, n=size).astype(np.float32) * window
        cleaned.append(out[hop:hop + len(channel)])
    return np.stack(cleaned)


def stretch(channel, speed):
    """One channel played `speed` times as fast at the same pitch (a phase vocoder with locked phases).

    Each slice of the result is built around the loudest frequencies of the moment. Their phases are carried
    forward from the slice before; every other frequency keeps the phase it had next to its peak in the
    recording, which keeps notes solid. Where a sound starts out of silence, its phases are taken fresh."""
    spectrum = stft(channel)
    loudness, angle = np.abs(spectrum), np.angle(spectrum)
    bins = spectrum.shape[1]
    # How far each frequency's phase turns from one slice to the next when it holds still
    turn = 2 * np.pi * HOP * np.arange(bins) / FRAME
    steps = np.arange(0, len(spectrum) - 1, speed)
    out = np.empty((len(steps), bins), np.complex64)
    phase = angle[0].copy()
    edge = np.pad(loudness, ((0, 0), (2, 2)))
    for i, step in enumerate(steps):
        at = int(step)
        part = step - at
        mixed = (1 - part) * loudness[at] + part * loudness[at + 1]
        near = at if part < 0.5 else at + 1
        padded = edge[near]
        centre = padded[2:-2]
        peaks = np.flatnonzero((centre > padded[:-4]) & (centre > padded[1:-3]) & (centre >= padded[3:-1]) & (centre >= padded[4:]))
        if i == 0 or len(peaks) == 0:
            phase = angle[near].copy()
        else:
            drift = angle[at + 1, peaks] - angle[at, peaks] - turn[peaks]
            drift -= 2 * np.pi * np.round(drift / (2 * np.pi))
            carried = phase[peaks] + turn[peaks] + drift
            # A peak that was not there one slice earlier has no past to carry on from
            fresh = loudness[at, peaks] < 0.25 * loudness[at + 1, peaks]
            carried = np.where(fresh, angle[near, peaks], carried)
            # Every frequency belongs to the peak nearest to it
            owner = np.searchsorted((peaks[1:] + peaks[:-1]) / 2, np.arange(bins))
            phase = carried[owner] + angle[near] - angle[near, peaks][owner]
        out[i] = mixed * np.exp(1j * phase)
    return istft(out, int(round(len(channel) / speed)), skip=int(round(FRAME / 2 + FRAME / (2 * speed))))


def change_speed(audio, rate, amount=1.0):
    """Faster or slower, from half speed to double, at the same pitch."""
    speed = float(amount)
    if not 0.5 <= speed <= 2.0:
        raise HTTPException(400, "Choose a speed between half and double.")
    return np.stack([stretch(channel, speed) for channel in audio])


def resample(audio, ratio, length):
    """Every channel read `ratio` times as fast, which also moves its pitch. The result is `length` samples long."""
    try:
        import torch
        from fractions import Fraction
        from torchaudio.functional import resample as torch_resample
        fraction = Fraction(ratio).limit_denominator(400)
        out = torch_resample(torch.from_numpy(np.ascontiguousarray(audio)), fraction.numerator, fraction.denominator).numpy()
    except ImportError:
        # Without the model's libraries: straight lines between samples. A little duller, still in tune.
        at = np.arange(int(audio.shape[1] / ratio)) * ratio
        out = np.stack([np.interp(at, np.arange(audio.shape[1]), channel).astype(np.float32) for channel in audio])
    return out[:, :length] if out.shape[1] >= length else np.pad(out, ((0, 0), (0, length - out.shape[1])))


def change_pitch(audio, rate, amount=0.0):
    """Up or down by semitones, at the same length: stretched first, then read faster or slower."""
    semitones = float(amount)
    if not -12 <= semitones <= 12 or semitones == 0:
        raise HTTPException(400, "Choose a pitch change of up to twelve semitones up or down.")
    ratio = 2 ** (semitones / 12)
    longer = np.stack([stretch(channel, 1 / ratio) for channel in audio])
    return resample(longer, ratio, audio.shape[1])


TASKS = {"vocal_removal": remove_vocals, "noise_cleaning": clean_noise, "hum_removal": remove_hum, "speed": change_speed, "pitch": change_pitch}
# What to say when a job finds nothing it can do
NOTHING = {
    "vocal_removal": "The voice-separation model is not installed on this server, so vocals can only be removed from a stereo recording. This one is mono.",
    "hum_removal": "No mains hum was found in this recording, so nothing was changed.",
}


def sweep():
    """Removes finished files that nobody has collected for an hour."""
    now = time.time()
    for name in os.listdir(UPLOAD_DIR):
        # Only files this service names itself
        if not name.startswith(("in_", *(f"{task}_" for task in TASKS))):
            continue
        path = os.path.join(UPLOAD_DIR, name)
        try:
            if now - os.path.getmtime(path) > KEEP_SECONDS:
                os.remove(path)
        except OSError:
            pass


# A plain function, so that FastAPI runs each job on its own worker and the service keeps answering
@app.post("/api/ai/process")
def process_audio(file: UploadFile = File(...), task: str = Form(...), amount: float = Form(0)):
    if task not in TASKS:
        raise HTTPException(400, "This clean-up is not known.")
    sweep()
    # Every job has its own file names, so two members never overwrite each other's audio
    job = uuid.uuid4().hex
    temp_input = os.path.join(UPLOAD_DIR, f"in_{job}.wav")
    output_name = f"{task}_{job}.wav"
    try:
        size = 0
        with open(temp_input, "wb") as target:
            while chunk := file.file.read(1024 * 1024):
                size += len(chunk)
                if size > MAX_BYTES:
                    raise HTTPException(413, "This recording is too long to clean up. Split it into shorter clips first.")
                target.write(chunk)
        try:
            audio, rate = read_wav(temp_input)
        except (wave.Error, ValueError, EOFError):
            raise HTTPException(400, "This audio could not be read.")
        if audio.shape[1] < FRAME:
            raise HTTPException(400, "This clip is too short to clean up.")
        result = TASKS[task](audio, rate, amount)
        if result is None:
            raise HTTPException(422, NOTHING.get(task, "This recording could not be changed."))
        write_wav(os.path.join(UPLOAD_DIR, output_name), result, rate)
    finally:
        if os.path.exists(temp_input):
            os.remove(temp_input)

    return {"success": True, "processedUrl": f"/download/{output_name}", "task": task}


@app.get("/download/{filename}")
def download_file(filename: str):
    # Only a file this service made, by its exact name
    if os.path.basename(filename) != filename or not filename.endswith(".wav"):
        raise HTTPException(404, "File not found")
    file_path = os.path.join(UPLOAD_DIR, filename)
    if not os.path.isfile(file_path):
        raise HTTPException(404, "File not found")
    return FileResponse(file_path, media_type="audio/wav")


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=int(os.environ.get("PORT", "8000")))
