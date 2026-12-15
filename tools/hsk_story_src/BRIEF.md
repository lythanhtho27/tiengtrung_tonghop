# Truyện nhỏ cho từng bài của Lộ trình HSK (`hsk_lotrinh`)

Mỗi bài của lộ trình HSK (HSK 4: 15 từ/bài, 40 bài; HSK 5: 20 từ/bài, 65 bài) có **một truyện ngắn dùng hết các từ mới của bài**.
Người học đọc truyện **trước** khi học từ (đoán nghĩa từ ngữ cảnh), gặp lại câu truyện ở bước đoán nghĩa, rồi đọc lại cả truyện ở cuối bài.

Danh sách từ từng bài: `units_hsk4.json`, `units_hsk5.json` (`unit` đánh số từ 0, đúng thứ tự bài trong trang; trên trang hiện là "Bài unit+1").

## Yêu cầu bắt buộc

1. **Dùng mọi từ của bài**, viết đúng mặt chữ trong trường `hz` (ít nhất 1 lần). Từ có thể nằm trong từ ghép tự nhiên (百分之 → 百分之八十). Dùng đúng nghĩa ghi trong `vi` khi có thể.
2. **Độ dài** (chỉ đếm chữ Hán): HSK 4: 140–220 chữ; HSK 5: 200–300 chữ.
3. **Từ vựng ngoài bài** chỉ dùng từ HSK 1 đến cấp của truyện (HSK 4 → HSK 1–4; HSK 5 → HSK 1–5), tên riêng của dàn nhân vật dưới đây được phép. Tránh thành ngữ và từ hiếm. Câu ngắn, rõ, tự nhiên như văn nói/văn kể hiện đại.
4. **Mỗi câu có bản dịch tiếng Việt** tự nhiên (không dịch word-by-word). Một "câu" kết thúc bằng 。！？ hoặc dấu đóng ngoặc thoại ”. Lời thoại dùng “…”.
5. 2–5 đoạn. Có tiêu đề tiếng Trung ngắn (≤ 10 chữ) và tiêu đề tiếng Việt.
6. Mỗi truyện **tự đứng được** (người học có thể chỉ đọc một bài), nhưng nối tiếp mạch chung của khối mình phụ trách.
7. Không bạo lực, không án mạng. Giọng ấm áp, hơi hài hước; có chút tình cảm nhẹ nhàng hoặc bí ẩn nhỏ thường ngày.

## Định dạng (một file JSON = một mảng truyện)

```json
[
  {
    "lv": 4,
    "unit": 0,
    "title": "第一天上班",
    "title_vi": "Ngày đầu đi làm",
    "paras": [
      [ {"zh": "小柚今天第一天去报社上班。", "vi": "Hôm nay là ngày đầu Tiểu Dữu đi làm ở tòa soạn."},
        {"zh": "“别紧张，按时到就行。”米可说。", "vi": "“Đừng căng thẳng, đến đúng giờ là được.” Mễ Khả nói."} ],
      [ {"zh": "…", "vi": "…"} ]
    ]
  }
]
```

Tự kiểm tra: `python -X utf8 tools/hsk_story_src/check.py <file.json>` (báo từ còn thiếu, độ dài, từ ngoài cấp, lỗi định dạng). Sửa đến khi không còn dòng `!!`.

## Thế giới & nhân vật (furry: mọi nhân vật là động vật nhân hóa, sống như người)

Thị trấn ven sông **桃溪镇** (Đào Khê trấn). Tòa soạn báo nhỏ **《桃溪晚报》** (báo chiều Đào Khê). Quán trà dưới nhà trọ: **柳家茶馆**.

| Tên | Pinyin | Tiếng Việt | Loài | Tính cách / vai trò |
|---|---|---|---|---|
| 小柚 | Xiǎo Yòu | Tiểu Dữu | mèo tam thể (cái), 23 tuổi | phóng viên mới của báo, tò mò, hơi vụng, luôn ghi chép vào cuốn sổ nhỏ màu vàng |
| 青松 | Qīngsōng | Thanh Tùng | cáo bạc (đực), 26 tuổi | nhiếp ảnh gia của báo, ít nói, tinh ý, hay âm thầm giúp 小柚; tình cảm chậm rãi với 小柚 |
| 阿杰 | Ā Jié | A Kiệt | chó corgi (đực), 28 tuổi | biên tập mảng ẩm thực, nói nhiều, vui tính, nấu ăn giỏi |
| 牛主编 | Niú zhǔbiān | Tổng biên tập Ngưu | bò (cái), 52 tuổi | nghiêm khắc, kỹ tính nhưng thương nhân viên |
| 米可 | Mǐ Kě | Mễ Khả | chuột lang (cái), 22 tuổi | bạn cùng phòng trọ của 小柚, sinh viên y năm cuối, thực tế, hài hước |
| 柳奶奶 | Liǔ nǎinai | bà Liễu | dê núi (cái), 78 tuổi | chủ quán trà 柳家茶馆, hay kể chuyện thị trấn ngày xưa |

Nhân vật phụ (cư dân, đồng nghiệp…) tự đặt thêm được, đặt tên đơn giản bằng chữ HSK 1–3 (ví dụ 小熊, 王老板).

## Mạch chung theo khối

- **HSK 4 · bài 0–13:** 小柚 vào làm ở báo, làm quen mọi người, viết bài đầu tiên, lần đầu đi lấy tin cùng 青松.
- **HSK 4 · bài 14–26:** công việc bận rộn và chuyện thường ngày (nấu ăn với 阿杰, 米可 ôn thi, 柳奶奶 bị cảm); vài chuyện bí ẩn nhỏ trong thị trấn mà 小柚 viết thành bài (xe đạp biến mất rồi quay lại, lá thư không ký tên…); 小柚 bắt đầu để ý 青松.
- **HSK 4 · bài 27–39:** lễ hội cuối năm của thị trấn; một hiểu lầm nhỏ giữa 小柚 và 青松 rồi được giải; bài 39 kết thúc bằng buổi hẹn đầu tiên.
- **HSK 5 · bài 0–16:** năm mới; 小柚 được giao chuyên mục "桃溪往事" (chuyện cũ Đào Khê); 小柚 và 青松 đang hẹn hò; 青松 tìm thấy một hộp ảnh cũ chụp thị trấn 50 năm trước, trong đó có một cô dê trẻ đứng cạnh một chàng hươu trên cầu đá.
- **HSK 5 · bài 17–32:** lần theo hộp ảnh: phỏng vấn cư dân lâu năm, nhà máy giấy cũ bỏ hoang bên sông; 阿杰 mở quán ăn nhỏ; 米可 thực tập ở bệnh viện.
- **HSK 5 · bài 33–48:** dần phát hiện cô dê trong ảnh là 柳奶奶 thời trẻ, chàng hươu (tên 鹿远山) là người yêu cũ đã rời thị trấn; loạt bài của 小柚 gây tranh luận; áp lực công việc, 小柚 và 青松 có lúc bất đồng.
- **HSK 5 · bài 49–64:** tìm được 鹿远山 vẫn sống ở thành phố khác; hai ông bà gặp lại; 牛主编 nghỉ hưu, 小柚 được thăng chức; bài 64: 青松 cầu hôn 小柚 trên cầu đá cũ.

Khi gặp từ khó lồng vào mạch truyện (ví dụ từ ngữ pháp, từ trừu tượng), có thể để nhân vật đọc báo, viết bài, nói chuyện về chủ đề đó.
