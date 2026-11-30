# Tóm tắt chương truyện dài ("📜 Chuyện kỳ trước")

Mỗi bộ truyện dài có một file `recap/sN.json` (N = số bộ). `tools/build_doc_them.py` gộp vào dữ liệu Đọc thêm. Khi người học mở chương k (k ≥ 2), trang hiện khối gập "📜 Chuyện kỳ trước":
- tóm tắt **chương k−1**;
- tùy chọn mở thêm tóm tắt các chương trước nữa;
- với truyện có bí ẩn: **danh sách manh mối** đã biết từ chương 1 đến k−1.

## Định dạng

```json
{
  "s8-01": {
    "zh": "鹿鸣去采访楼上的侦探夜白。夜白一见面就猜出了她的很多事情。这时，白霜打来电话：博物馆的“星之泪”被偷了。",
    "vi": "Lộc Minh đi phỏng vấn thám tử Dạ Bạch ở tầng trên. Vừa gặp, Dạ Bạch đã đoán ra rất nhiều chuyện về cô. Lúc đó, Bạch Sương gọi điện tới: viên “Giọt lệ sao” ở bảo tàng bị trộm.",
    "clues": [
      {"zh": "展柜的锁没有坏。", "vi": "Khóa tủ trưng bày không bị hỏng."}
    ]
  }
}
```

- Có đủ **mọi chương** của bộ, kể cả chương cuối.
- `zh`: **2–4 câu, 40–90 chữ Hán**, kể lại những việc chính xảy ra trong chương (kể cả nút thắt cuối chương). Từ vựng **không khó hơn cấp của bộ truyện**, ưu tiên từ đã xuất hiện trong chương. Dùng đúng tên nhân vật như trong truyện. Câu ngắn, rõ, thì quá khứ đơn giản.
- `vi`: bản dịch tự nhiên. **Mỗi câu tiếng Trung (kết thúc 。！？) tương ứng đúng một câu tiếng Việt**, cùng thứ tự. Tên nhân vật dịch theo bản dịch của chính bộ truyện đó (xem `translations`).
- `clues` (chỉ cho truyện trinh thám / bí ẩn, các truyện khác bỏ trường này hoặc để `[]`): những **manh mối, điểm lạ, câu hỏi chưa có lời giải xuất hiện trong chương này**, 0–3 mục mỗi chương, mỗi mục 1 câu ngắn (≤ 25 chữ Hán) + bản dịch.
  - Viết như người đọc ghi sổ lúc đọc tới chương đó: chỉ ghi điều nhìn thấy, **không giải thích ý nghĩa, không ám chỉ thủ phạm**.
  - Từ chương lời giải trở đi thường không cần thêm manh mối mới.
- Tóm tắt chương k **chỉ được nói những gì đã xảy ra đến hết chương k**, không hé lộ chương sau.
- JSON UTF-8, thụt lề 1–2 dấu cách, `ensure_ascii=False`.
