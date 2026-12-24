#!/bin/bash
# Làm trọn audio cho các bài: bash tools/story_audio/chay.sh 5-0 5-1 …   (tự chờ GPU rảnh, không tranh với chương trình khác)
cd "$(dirname "$0")/../.."
G="tools/audio_gen/.venv/Scripts/python.exe -X utf8 tools/story_audio/gen_story_audio.py"
A="${PHAT_AM_PY:-D:/Tho/Chinese/local_ai/phat_am/.venv/Scripts/python.exe} -X utf8 tools/story_audio/gen_story_audio.py"
loc() { grep -v 'pad_token\|flash\|\*\*\*\|^ *$\|it/s\|Fetching\|funasr version'; }
cho_gpu() {
  local n=0
  for i in $(seq 1 720); do
    [ "$(nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits)" -lt 3000 ] && n=$((n+1)) || n=0
    [ $n -ge 3 ] && return 0
    sleep 10
  done
  echo "Hết giờ chờ GPU"; exit 3
}
set -o pipefail
cho_gpu; $G design 2>&1 | loc
for lan in 1 2 3; do
  cho_gpu; $G tts "$@" 2>&1 | loc
  $A align "$@" 2>&1 | loc | tee /tmp/align_story.txt
  grep -q "Còn 0 câu" /tmp/align_story.txt && break
done
$G build "$@" 2>&1 | loc
