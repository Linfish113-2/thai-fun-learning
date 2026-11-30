#!/usr/bin/env python3
"""Build noncommercial Thai WAV clips from the project's fixed 50-word glossary.

Model: facebook/mms-tts-tha, licensed CC BY-NC 4.0.
This script runs in GitHub Actions; no model weights are committed.
Do not present these generated clips as human-verified Thai pronunciations.
"""
from __future__ import annotations
import json
import os
from pathlib import Path
import wave

import numpy as np
import torch
from transformers import AutoTokenizer, VitsModel

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "audio"
MODEL = "facebook/mms-tts-tha"

def load_words():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    line = next(line for line in html.splitlines() if line.startswith("const DATA="))
    assert line.endswith(";"), "Unexpected DATA declaration"
    data = json.loads(line[len("const DATA="):-1])
    words = data["words"]
    assert len(words) == 50 and len({w["thai"] for w in words}) == 50
    return words

def save_wav(path: Path, samples: np.ndarray, sample_rate: int) -> None:
    arr = np.nan_to_num(np.asarray(samples, dtype=np.float32).flatten())
    assert len(arr) > 1000, f"Invalid audio for {path.name}"
    peak = np.max(np.abs(arr))
    if peak > 0:
        arr = arr * (0.88 / max(0.88, peak))
    pcm = (np.clip(arr, -1, 1) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(sample_rate)
        file.writeframes(pcm.tobytes())

def main():
    words = load_words()
    OUT.mkdir(exist_ok=True)
    torch.set_num_threads(2)
    tokenizer = AutoTokenizer.from_pretrained(MODEL)
    model = VitsModel.from_pretrained(MODEL)
    model.eval()
    hz = int(model.config.sampling_rate)
    clips = {}
    for i, word in enumerate(words, 1):
        name = f"word-{i:02d}.wav"
        thai = word["thai"]
        inputs = tokenizer(thai, return_tensors="pt")
        with torch.no_grad():
            waveform = model(**inputs).waveform.squeeze().cpu().numpy()
        save_wav(OUT / name, waveform, hz)
        clips[thai] = f"audio/{name}"
        print(f"{i:02d}/{len(words)}: {thai} → {name} ({hz} Hz)", flush=True)
    (OUT / "manifest.json").write_text(json.dumps({
        "model": MODEL, "license": "CC BY-NC 4.0",
        "format": "PCM WAV, mono", "sampling_rate": hz,
        "human_pronunciation_review": False, "words": clips
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    assert len(list(OUT.glob("word-*.wav"))) == 50
    print("50 Thai audio files generated", flush=True)

if __name__ == "__main__":
    main()
