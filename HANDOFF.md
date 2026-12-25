# HANDOFF: Truyện tranh có tiếng (`hsk_truyen/`)

Cập nhật 26/12/2026. Đọc cùng mục "Truyện tranh có tiếng" trong `CLAUDE.md` (quy tắc vẽ, giọng, cách thêm bài).

## Đang ở đâu

**Đã làm xong đủ 291 bài của cả 6 cấp**, có giọng, chữ chạy và tranh. "Bài" ở đây ghi theo mã, đếm từ 0 (mã `6-41` là bài 42 trên trang).

| Cấp | Bài | Khung tranh |
|---|---|---|
| HSK 1 | 15 | 75 |
| HSK 2 | 15 | 74 |
| HSK 3 | 30 | 164 |
| HSK 4 | 40 | 253 |
| HSK 5 | 65 | 470 |
| HSK 6 | 126 | 950 |

Người dùng đã chốt: giọng `ong_b` là mẫu C (trầm, hơi khàn), `ong_a` và `quan` ổn; **không** làm giọng AI cho từ đơn và câu ví dụ (tốn dung lượng web).

## Việc còn có thể làm

- Sửa lẻ khi người dùng báo tranh sai hoặc câu đọc lạ (cách làm ở mục dưới).
- Đổi giọng: đừng sửa `voices.json` khi `ca_cap.sh` đang chạy (mã câu đổi theo mô tả giọng). Sửa xong thì xóa `voices/<giọng>.wav` rồi chạy `chay.sh` cho các bài có giọng đó.

## Vẽ lại khung sai

```
rm tools/comics/raw/hsk5/5-12_p4.png
SEED=4 bash tools/story_audio/ve.sh 5-12
tools/audio_gen/.venv/Scripts/python.exe -X utf8 tools/story_audio/gen_story_audio.py build 5-12
```
Vẽ lại vẫn sai thì sửa mô tả trong `tools/comics/panels_hsk<cấp>.txt`, chạy `kich_ban.py <cấp>` rồi vẽ lại.

## Kiểm tra sau mỗi đợt

Script ở `tools/story_audio/kiem_tra/`, chạy từ thư mục gốc:

- `node tools/story_audio/kiem_tra/kiem.js 6`: đủ chữ so với truyện gốc, đủ mp3, đủ tranh.
- `node tools/story_audio/kiem_tra/moc.js 6`: mốc chữ chạy, câu đọc quá nhanh.
- `tools/audio_gen/.venv/Scripts/python.exe -X utf8 tools/story_audio/kiem_tra/luoi.py 6 0 7 <đường dẫn ảnh ra>`: ghép lưới 30 khung/ảnh để xem bằng mắt. Phải xem hết, máy không tự nhận ra tranh sai.
- Mở thử vài bài bằng trình duyệt: `hsk_truyen/hsk_truyen.html?u=6-0`. Máy này không có Chrome, chỉ có Edge.

## Bẫy đã gặp

- **Đọc giọng bị kẹt hơn 1 giờ, card đầy 16/16 GB** (25/12/2026). Khả năng cao do model đọc một câu mãi không dừng. Đã thêm giới hạn độ dài và tự đọc lại trong `speak()` của `gen_story_audio.py`. Nếu quá 20 phút không có file mới trong `cache/` thì xem lại chỗ này.
- **Giọng và tranh không chạy cùng lúc trên card.** Script tự chờ tới khi card dùng dưới 3 GB; đóng game và chương trình AI khác nếu thấy nó chờ mãi.
- Báo "chưa đạt" khi kiểm tra giọng thường chỉ là nhầm chữ đồng âm (地/的, 她/他).
- Không nhắc "chừa nền trống / tường trơn" trong mô tả tranh (nhân đôi nhân vật, tường trắng ngoài trời).

## Thứ chỉ có trên máy này (không có trong git)

- `tools/story_audio/cache/`: các câu đã đọc. Mất thì phải đọc lại khi muốn `build` lại bài cũ.
- `tools/comics/raw/`: ảnh gốc PNG. `raw/hsk5_ban1/` là bản vẽ cũ của HSK 5, xóa được nếu cần chỗ.
- Model giọng và tranh.

## Dung lượng web

Khoảng 736 MB khi đủ cả 6 cấp, giới hạn của GitHub Pages là 1 GB.
