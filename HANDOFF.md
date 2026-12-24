# HANDOFF: Truyện tranh có tiếng (`hsk_truyen/`)

Cập nhật 25/12/2026. Đọc cùng mục "Truyện tranh có tiếng" trong `CLAUDE.md` (quy tắc vẽ, giọng, cách thêm bài).

## Đang ở đâu

Thứ tự làm: **HSK 5 → 6 → 4 → 1 → 2 → 3**. "Bài" ở đây ghi theo mã, đếm từ 0 (mã `6-41` là bài 42 trên trang).

| Cấp | Giọng + chữ chạy | Tranh | Kịch bản giọng / tranh |
|---|---|---|---|
| HSK 5 | 65/65 | 65/65 (470 khung) | xong |
| HSK 6 | 42/126 (`6-0` … `6-41`) | 0/126 | xong đủ 126 bài (950 khung) |
| HSK 4 | 1/40 (`4-0`, bài mẫu) | 1/40 | mới có bài mẫu |
| HSK 1, 2, 3 | chưa làm | chưa làm | chưa viết |

Bài chưa có tranh vẫn học được, chỗ tranh hiện 🎧. Người dùng yêu cầu dừng giữa HSK 6 để tắt máy, không phải vì lỗi.

## Việc tiếp theo

1. **Làm nốt HSK 6.** Chạy từ thư mục gốc bằng Git Bash:
   ```
   bash tools/story_audio/ca_cap.sh 6 0 125
   ```
   Lệnh tự bỏ qua phần đã có: đọc `6-42` … `6-125` (~2,5 giờ), rồi vẽ 950 khung (~2,5 giờ), rồi ghép vào trang. Log: `tools/story_audio/cache/cap_6.log`, dòng cuối phải là `=== XONG …, thiếu audio:` (để trống là đủ).
2. **Duyệt sớm 60 khung đầu của HSK 6.** `characters_hsk.json` vừa đổi (bỏ xưng hô kiểu người trong tên nhân vật, thêm "standing upright on two legs") mà **chưa vẽ thử lần nào**. Có lỗi chung thì dừng, sửa mô tả rồi vẽ lại, đừng để vẽ hết 950 khung.
3. **Vẽ lại 3 khung sai của HSK 5:** `5-12_p4` (dê đi bốn chân), `5-56_p2` (thừa một con dê), `5-56_p4` (người lẫn dê). Xem "Vẽ lại khung sai".
4. **Hỏi người dùng về 7 giọng phụ** họ chưa nghe: `ong_a`, `ong_b`, `ba`, `nam_tre`, `be`, `bac`, `quan`. Nghe ở `tools/story_audio/nghe_thu.html`.
5. HSK 4, rồi 1, 2, 3: viết `cast_hsk<cấp>.txt` và `panels_hsk<cấp>.txt`, chạy `kich_ban.py <cấp>`, rồi `ca_cap.sh <cấp> 0 <bài cuối>`.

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

Khoảng 600 MB sau đợt này, giới hạn của GitHub Pages là 1 GB. HSK 6 làm xong hết ước khoảng 700 MB. Tính lại trước khi làm HSK 4, 1, 2, 3.
