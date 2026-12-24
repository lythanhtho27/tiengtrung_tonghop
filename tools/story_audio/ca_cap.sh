#!/bin/bash
# Làm trọn một cấp: bash tools/story_audio/ca_cap.sh 6 0 125   (đọc từng chặng 14 bài → làm lại bài thiếu → vẽ → ghép)
# Bài đã có mp3 thì không đọc lại, ảnh đã có thì không vẽ lại, nên bị ngắt giữa chừng thì cứ chạy lại lệnh này.
cd "$(dirname "$0")/../.."
lv=$1; L=tools/story_audio/cache/cap_$lv.log
thieu() { for u in $(seq $1 $2); do [ -s hsk_truyen/data/$lv-$u.mp3 ] || echo $lv-$u; done; }
echo "=== BẮT ĐẦU $(date '+%F %H:%M')" >> $L
for lan in 1 2 3 4; do
  for a in $(seq $2 14 $3); do
    b=$((a + 13)); [ $b -gt $3 ] && b=$3
    K=$(thieu $a $b); [ -z "$K" ] && continue
    echo "=== lượt $lan, bài $a-$b $(date +%H:%M)" >> $L
    bash tools/story_audio/chay.sh $K >> $L 2>&1
  done
  [ -z "$(thieu $2 $3)" ] && break
done
B=$(seq -f "$lv-%g" $2 $3)
for lan in 1 2 3; do
  echo "=== vẽ lượt $lan $(date +%H:%M)" >> $L
  bash tools/story_audio/ve.sh $B >> $L 2>&1 && break
done
C=$(for k in $B; do [ -s hsk_truyen/data/$k.mp3 ] && echo $k; done)
tools/audio_gen/.venv/Scripts/python.exe -X utf8 tools/story_audio/gen_story_audio.py build $C >> $L 2>&1
echo "=== XONG $(date '+%F %H:%M'), thiếu audio: $(thieu $2 $3 | paste -sd' ')" >> $L
tail -3 $L
