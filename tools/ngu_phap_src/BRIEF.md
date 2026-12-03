# Quy cách viết bài tập ngữ pháp (trang `ngu_phap/`)

Người học: người Việt, trình độ HSK 4 → 5, **chưa vững ngữ pháp**. Mục tiêu: hiểu điểm ngữ pháp và luyện nhiều câu, giống dạng đề HSK.

## File

Mỗi file `tools/ngu_phap_src/np_<x><n>.json` là **một mảng JSON** các điểm ngữ pháp. Mỗi file chứa **4 điểm**.
Viết xong mỗi file thì chạy kiểm tra, sửa đến khi hết lỗi:

```
python -X utf8 tools/build_ngu_phap.py --check tools/ngu_phap_src/np_a1.json
```

## Một điểm ngữ pháp

```json
{
  "id": "ba-basic",                 // chữ thường, gạch nối, duy nhất
  "level": 4,                       // cấp HSK 3/4/5
  "cat": "Câu đặc biệt",            // nhóm (dùng đúng tên nhóm được giao)
  "title": "Câu chữ 把",             // tên ngắn, tiếng Việt + chữ Hán
  "pattern": "S + 把 + O + V + thành phần khác",   // cấu trúc; có thể nhiều dòng, ngăn bằng " · "
  "explain": "2–5 câu tiếng Việt giải thích dễ hiểu: dùng khi nào, nghĩa gì, so với tiếng Việt ra sao.",
  "points": ["Ý cần nhớ 1 (ngắn)", "Ý cần nhớ 2", "…"],          // 2–5 ý
  "mistakes": [                                                   // 1–3 lỗi người Việt hay mắc
    {"wrong": "我把作业做。", "right": "我把作业做完了。", "why": "Sau động từ trong câu 把 phải có thành phần khác (bổ ngữ, 了…)."}
  ],
  "examples": [                                                   // 3–4 câu ví dụ
    {"zh": "请把门关上。", "vi": "Hãy đóng cửa lại."}
  ],
  "ex": [ … 10 bài tập … ]
}
```

## Bài tập (`ex`): đúng 10 câu mỗi điểm, trộn các dạng

Mỗi điểm phải có: **≥ 3 `choose`, ≥ 2 `order`, ≥ 2 `pos`, ≥ 1 `error`, ≥ 1 `trans`.** Mọi bài đều có `vi` (bản dịch câu đúng) và `why` (giải thích ngắn bằng tiếng Việt vì sao đáp án đúng, 1–2 câu, nhắc lại quy tắc).

1. **`choose` – chọn từ điền vào chỗ trống** (选词填空). `q` có đúng 1 chỗ trống `＿＿` (hoặc 2 chỗ trống khi đáp án là cặp, khi đó mỗi phương án viết dạng `"虽然…但是"`, phần trước `…` điền chỗ 1, phần sau điền chỗ 2). 3–4 phương án, `a` là chỉ số đáp án đúng (0-based). Phương án nhiễu phải là lỗi thật người học hay nhầm (ví dụ 就/才, 又/再, 对/对于), **chỉ một phương án đúng**.
   ```json
   {"t": "choose", "q": "你＿＿书放在桌子上吧。", "opts": ["把", "被", "让", "给"], "a": 0, "vi": "Bạn để sách lên bàn đi.", "why": "Đặt tân ngữ 书 lên trước động từ để nói việc xử lý nó → dùng 把."}
   ```
2. **`order` – sắp xếp thành câu** (连词成句, giống HSK 4 phần Viết). `parts` là các mảnh **theo đúng thứ tự** (trang tự xáo), 4–7 mảnh, dấu câu cuối dính vào mảnh cuối. Nếu còn thứ tự khác cũng đúng, liệt kê câu đầy đủ trong `alt`.
   ```json
   {"t": "order", "parts": ["他", "把", "钥匙", "忘在", "家里了。"], "vi": "Anh ấy để quên chìa khóa ở nhà.", "why": "把 + tân ngữ đứng trước động từ; 忘在 + nơi chốn là thành phần sau động từ."}
   ```
3. **`pos` – chọn vị trí đặt từ** (dạng A B C D). `q` là câu có đúng 4 dấu `{A}` `{B}` `{C}` `{D}` theo thứ tự; `word` là từ cần đặt; `a` là chỉ số vị trí đúng (0 = A).
   ```json
   {"t": "pos", "q": "{A}我{B}已经{C}作业{D}写完了。", "word": "把", "a": 2, "vi": "Tôi đã làm xong bài tập rồi.", "why": "Phó từ 已经 đứng trước 把; 把 đứng ngay trước tân ngữ 作业."}
   ```
4. **`error` – chọn câu SAI** (病句). `opts` 4 câu (hoặc 3), đúng **một** câu sai ngữ pháp; `a` là chỉ số câu sai; `fix` là câu sai đã sửa đúng; `vi` là nghĩa của câu đã sửa.
   ```json
   {"t": "error", "opts": ["我把衣服洗干净了。", "我把这本书看。", "请把窗户打开。", "他把杯子放在桌上了。"], "a": 1, "fix": "我把这本书看完了。", "vi": "Tôi đã đọc xong cuốn sách này.", "why": "Câu 把 không kết thúc bằng động từ trơn; cần thêm bổ ngữ như 完."}
   ```
5. **`trans` – dịch Việt → Trung bằng mảnh** (có mảnh nhiễu). `vi` là câu tiếng Việt cần dịch; `parts` là mảnh của câu đúng theo thứ tự; `extra` là 1–3 mảnh nhiễu (lỗi hay gặp, ví dụ 被 khi phải dùng 把, hoặc trật tự kiểu tiếng Việt).
   ```json
   {"t": "trans", "vi": "Em gái tôi làm vỡ cái cốc rồi.", "parts": ["我妹妹", "把", "杯子", "打碎了。"], "extra": ["被", "碎打了。"], "why": "Kết quả 碎 đứng sau động từ 打 (bổ ngữ kết quả)."}
   ```

## Yêu cầu chất lượng (quan trọng)

- Tiếng Trung **chuẩn, tự nhiên**, giản thể, dấu câu Trung (，。？！：“”). Không chữ Latin trong câu tiếng Trung (trừ dấu `{A}`…).
- Từ vựng trong câu ở mức **HSK ≤ cấp của điểm** (HSK 5 thì có thể dùng từ HSK 5). Câu ngắn–vừa (8–25 chữ). Chủ đề đời sống, trường học, công việc, du lịch; có thể thỉnh thoảng có nhân vật động vật nhân hóa (người học thích truyện furry) nhưng không bắt buộc.
- Mỗi bài chỉ có **một đáp án đúng**. Tự kiểm tra lại từng phương án nhiễu: nó phải sai thật (sai ngữ pháp hoặc sai nghĩa rõ ràng trong ngữ cảnh), không phải "cũng được".
- `order`: cân nhắc kỹ các trật tự khác cũng đúng (trạng ngữ thời gian đầu câu hoặc sau chủ ngữ…) và đưa vào `alt`. Tránh mảnh quá ngắn gây nhiều cách xếp.
- `why` phải dạy được quy tắc, so sánh với tiếng Việt khi hữu ích (người Việt hay đặt trạng ngữ nơi chốn sau động từ, dùng 很 trong câu so sánh, dịch "rất" + so sánh, quên bổ ngữ…).
- Trải đều độ khó: 3–4 câu dễ, 4 câu vừa, 2–3 câu khó.
- Giải thích tiếng Việt có dấu, rõ ràng, thân thiện; không dùng thuật ngữ khó mà không giải thích.
- Không chép nguyên câu ví dụ của `examples` vào bài tập.
