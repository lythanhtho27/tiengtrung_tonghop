#!/bin/bash
# Vẽ tranh cho các bài: bash tools/story_audio/ve.sh 5-0 5-1 …  (chờ GPU rảnh, tự mở rồi tự tắt sd-server; ảnh đã có thì bỏ qua)
# Vẽ lại khung sai: xóa tools/comics/raw/hsk<cấp>/<bài>_p<n>.png rồi chạy lại với SEED=2. Xong nhớ chạy 'build'.
cd "$(dirname "$0")/../.."
n=0
for i in $(seq 1 720); do
  [ "$(nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits)" -lt 3000 ] && n=$((n+1)) || n=0
  [ $n -ge 3 ] && break
  sleep 10
done
[ $n -ge 3 ] || { echo "Hết giờ chờ GPU"; exit 3; }
( cd tools/ai_img/local && exec bin/sd-server.exe --listen-port 1235 --diffusion-model zit-q4.gguf --vae ae.safetensors --llm qwen3-4b-q4.gguf --attn-type off,diffusion=flash --vae-tiling ) >/dev/null 2>&1 &
SD=$!
trap 'kill $SD 2>/dev/null' EXIT
for i in $(seq 1 90); do curl -s -o /dev/null -m 2 http://127.0.0.1:1235/ && break; sleep 1; done
for lv in $(printf '%s\n' "$@" | cut -d- -f1 | sort -u); do
  python -X utf8 tools/comics/gen_comics.py hsk$lv --sd http://127.0.0.1:1235 --width 960 --height 544 --seed ${SEED:-1} --only "$(printf '%s\n' "$@" | grep "^$lv-" | paste -sd,)"
done
