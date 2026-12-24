# Truyện HSK 1–3 (60 bài, 10 từ/bài): 安安学汉语

Đọc `BRIEF.md` trước (định dạng). Đây là phần **trước** HSK 4, câu chuyện về cô du học sinh Việt Nam 安安 học tiếng Trung ở Bắc Kinh.
Danh sách từ: `units_hsk1.json` (15 bài), `units_hsk2.json` (15 bài), `units_hsk3.json` (30 bài).
Độ dài (chữ Hán): HSK 1: 50–110; HSK 2: 70–130; HSK 3: 100–170. 2–4 đoạn.
Từ ngoài bài: chỉ HSK 1 cho HSK 1; HSK 1–2 cho HSK 2; HSK 1–3 cho HSK 3. Câu rất ngắn: HSK 1 tối đa khoảng 12 chữ, HSK 2 khoảng 16, HSK 3 khoảng 24.

## Quy tắc chung (bổ sung cho `BRIEF.md`; định dạng JSON giống hệt)

- Truyện là **chính bài học**: hiện từng câu, gặp từ mới thì dừng cho người học **đoán nghĩa từ câu đó**. Vì vậy câu chứa từ mới lần đầu phải có đủ ngữ cảnh để đoán, và từ dùng **đúng nghĩa ghi ở `vi`** (hãy đọc nghĩa trong file units).
- Lần đầu xuất hiện, từ phải **đứng riêng thành một từ**, không nằm lẫn trong từ dài hơn khác nghĩa (từ 本 thì viết 一本书, không phải 本来; 打 không phải 打扫).
- Rải đều từ mới: tối đa 3 từ mới mỗi câu, tốt nhất 1–2; câu cuối truyện cũng nên có. Không liệt kê từ cho đủ. Từ trừu tượng, tiêu cực (癌症, 绑架…) đưa vào qua lời kể, tin báo, vở kịch, trò đùa.
- Có **chuyện thật**: mở đầu gây tò mò, có việc xảy ra, câu cuối là móc câu, bất ngờ hoặc nụ cười. Giữa truyện truyện dừng để kiểm tra từ, nên cuối mỗi đoạn nên khiến người đọc muốn biết tiếp.
- Không bạo lực, không án mạng, không nội dung chính trị thật (từ chính trị thì dùng trong chuyện hội đồng trấn, vở kịch, lịch sử hư cấu). Không dùng tên người thật.
- Dịch tiếng Việt tự nhiên, sát câu. Trong JSON, ngoặc kép thoại dùng “ ” chứ không dùng ".
- Ghi file bằng UTF-8, viết từng đợt 5–6 truyện rồi chạy `python -X utf8 tools/hsk_story_src/check.py <file>`, sửa hết `!!`. Xem cảnh báo "~ ngoài cấp": thay từ khó không cần thiết.
- **Chỉ ghi file của khối mình.** Không sửa file khác, không build, không commit.

## Nhân vật (furry, sống như người)

| Tên | Việt | Loài | Vai trò |
|---|---|---|---|
| 安安 | An An | sóc (cái), 20 | người Việt Nam, sang 北京 học tiếng Trung, tò mò, hay nói nhầm từ rất buồn cười |
| 大山 | Đại Sơn | gấu trúc (đực), 21 | bạn học, người Trung Quốc, to lớn mà nhút nhát, thích ăn, thích 安安 |
| 白老师 | cô Bạch | thỏ (cái), 45 | giáo viên tiếng Hán, vui tính |
| 小雨 | Tiểu Vũ | chuột hamster (cái), 7 | em bé hàng xóm, hay đến chơi |
| 小柚 | Tiểu Dữu | mèo tam thể (cái), 20 | bạn cùng phòng của 安安 từ HSK 2, thích viết và thích điều tra chuyện lạ (nhân vật chính HSK 4–5 thời đại học; chưa biết 桃溪镇, chưa gặp 青松, 米可…) |

## Mạch chung

- **HSK 1:** 安安 đến 北京, ngày đầu ở trường, làm quen 大山 và 白老师. Bí ẩn nhỏ: sáng nào trên bàn cô cũng có một quả táo, ai đặt? Bài 14 (cuối): hóa ra là 大山.
- **HSK 2:** 小柚 dọn đến ở cùng; học, làm thêm, đi chơi, thi cử. Bí ẩn nhỏ: chiếc ví / con mèo máy / bức vẽ bị mất… mỗi 3–5 bài một chuyện, 小柚 làm "thám tử".
- **HSK 3 · bài 0–14:** chuyển nhà trọ, hàng xóm mới, nhà bên đêm nào cũng có tiếng nhạc lạ; 安安 và 大山 hiểu nhầm nhau.
- **HSK 3 · bài 15–29:** du lịch, thi nói tiếng Hán, 大山 tỏ tình; tốt nghiệp. Bài 29: 小柚 thấy tin tuyển người của một tờ báo nhỏ ở một thị trấn ven sông và quyết định thử (nối sang HSK 4).
