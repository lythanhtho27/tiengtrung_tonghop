"""Tổng hợp giọng tiếng Trung 100% offline bằng Qwen3-TTS-12Hz-1.7B-Base trên GPU."""
import os
import subprocess
import sys
import tempfile
import numpy as np
import soundfile as sf
import torch

os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

LOCAL_SNAPSHOT = (
    r"D:\AI_Models\huggingface\hub\models--Qwen--Qwen3-TTS-12Hz-1.7B-Base"
    r"\snapshots\fd4b254389122332181a7c3db7f27e918eec64e3"
)


def _trim_silence(audio: np.ndarray, sr: int, pad_ms: int = 55) -> np.ndarray:
    audio = np.asarray(audio, dtype=np.float32)
    if audio.ndim > 1:
        audio = np.mean(audio, axis=1)
    if not len(audio):
        return audio
    peak = float(np.max(np.abs(audio)))
    if peak < 1e-4:
        return audio
    nz = np.where(np.abs(audio) > max(0.006, peak * 0.02))[0]
    if not len(nz):
        return audio
    pad = int(sr * pad_ms / 1000.0)
    s0 = max(0, int(nz[0]) - pad)
    s1 = min(len(audio), int(nz[-1]) + pad)
    return audio[s0:s1]


def _apply_atempo(in_wav: str, out_wav: str, speed: float):
    subprocess.run([
        "ffmpeg", "-y", "-loglevel", "error",
        "-i", in_wav, "-af", f"atempo={speed:.3f}",
        "-ac", "1", "-ar", "24000", out_wav,
    ], check=True)


def _normalize_zh_text(text: str, is_single_word: bool = False) -> str:
    t = (text or "").strip()
    if not t:
        return t
    if t[-1] not in "。！？…,.!?":
        t += "。"
    return t


class QwenZhTTS:
    """Bọc Qwen3TTSModel trên GPU với 2 giọng clone chuẩn (nữ f, nam m)."""

    def __init__(self, voices_meta: dict, snapshot_dir: str = LOCAL_SNAPSHOT):
        from qwen_tts import Qwen3TTSModel
        print("Đang nạp Qwen3-TTS-1.7B-Base lên GPU (local offline)...")
        self.model = Qwen3TTSModel.from_pretrained(
            snapshot_dir,
            device_map="cuda:0",
            dtype=torch.bfloat16,
            attn_implementation="sdpa",
            local_files_only=True,
        )
        self.prompts = {
            "f": self.model.create_voice_clone_prompt(
                ref_audio=voices_meta["f"]["wav"],
                ref_text=voices_meta["f"]["ref_text"],
            ),
            "m": self.model.create_voice_clone_prompt(
                ref_audio=voices_meta["m"]["wav"],
                ref_text=voices_meta["m"]["ref_text"],
            ),
        }

    def synthesize(self, text: str, spk: str, out_wav: str, speed: float = 1.0, seed: int = 42, is_word: bool = False):
        os.makedirs(os.path.dirname(out_wav), exist_ok=True)
        torch.manual_seed(seed)
        if torch.cuda.is_available():
            torch.cuda.manual_seed_all(seed)
        prompt = self.prompts.get("f" if spk == "f" else "m")
        clean_txt = _normalize_zh_text(text, is_single_word=is_word)
        wavs, sr = self.model.generate_voice_clone(
            text=clean_txt,
            language="Chinese",
            voice_clone_prompt=prompt,
        )
        arr = _trim_silence(wavs[0], sr)
        if abs(speed - 1.0) > 0.02:
            fd, tmp = tempfile.mkstemp(suffix=".wav")
            os.close(fd)
            try:
                sf.write(tmp, arr, sr)
                _apply_atempo(tmp, out_wav, speed)
            finally:
                if os.path.exists(tmp):
                    os.remove(tmp)
        else:
            sf.write(out_wav, arr, sr)

    def unload(self):
        del self.model
        del self.prompts
        if torch.cuda.is_available():
            torch.cuda.empty_cache()
