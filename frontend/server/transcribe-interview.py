import io
import sys

import av
import numpy as np
from faster_whisper import WhisperModel

SAMPLE_RATE = 16000
MAX_SAMPLES = 92 * SAMPLE_RATE


def decode_audio(recording):
    resampler = av.AudioResampler(format="s16", layout="mono", rate=SAMPLE_RATE)
    frames = []
    sample_count = 0
    with av.open(io.BytesIO(recording), mode="r") as source:
        for frame in source.decode(audio=0):
            for output in resampler.resample(frame):
                sample_count += output.samples
                if sample_count > MAX_SAMPLES:
                    raise ValueError("Recording is too long")
                frames.append(output.to_ndarray().reshape(-1))
    if not frames:
        return np.empty(0, dtype=np.float32)
    return np.concatenate(frames).astype(np.float32) / 32768


def main():
    # Load the model while the candidate is speaking. Audio follows a short
    # length-prefixed vocabulary header once the browser finishes recording.
    model = WhisperModel("/opt/whisper", device="cpu", compute_type="int8", cpu_threads=2, local_files_only=True)
    try:
        size = int.from_bytes(sys.stdin.buffer.read(2), "big")
        if size > 2048:
            return 2
        hotwords = sys.stdin.buffer.read(size).decode("utf8") or None
        audio = decode_audio(sys.stdin.buffer.read())
    except (av.error.FFmpegError, ValueError, IndexError, UnicodeError):
        return 2
    if audio.size < SAMPLE_RATE // 4:
        return 0
    segments, _ = model.transcribe(
        audio, language="vi", beam_size=5, vad_filter=True, condition_on_previous_text=False,
        hotwords=hotwords, temperature=0, no_repeat_ngram_size=4, repetition_penalty=1.05,
    )
    print(" ".join(segment.text.strip() for segment in segments))
    return 0


if __name__ == "__main__":
    sys.exit(main())
