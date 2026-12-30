# CLAUDE.md

Hướng dẫn cho Claude Code khi làm việc với project này.

## Tổng quan

Bộ trang web học tiếng Trung (giáo trình **Boya** và từ vựng **HSK**) dành cho người Việt. Giao diện, comment code và commit message đều viết **bằng tiếng Việt**, khi trả lời người dùng cũng dùng tiếng Việt.

- Repo: `https://github.com/lythanhtho27/tiengtrung_tonghop.git` (nhánh `main`)
- **Chỉ có HTML/CSS/JS thuần, không có backend, không có bước build.** Mở trực tiếp file `.html` là chạy (cả qua `file://`). Phần PHP/MariaDB cũ đã bị xóa (vẫn còn trong lịch sử git), đừng thêm lại.
- **Bản trên mạng:** GitHub Pages (`https://lythanhtho27.github.io/tiengtrung_tonghop/`, tự dựng khi push `main`), giới hạn 1 GB. `_config.yml` loại `tools/`, `pdf/`, `CLAUDE.md` và các bản dữ liệu `.json` khỏi trang, nên **trang không được `fetch` file `.json`**, chỉ dùng bản `.js`. Trang cài được thành app và chạy offline (xem mục "PWA").
- Dữ liệu được sinh sẵn thành file `.js` (gán vào `window.*`) để chạy được qua `file://`, vì `fetch` không hoạt động trên `file://`.
- Tiến độ học lưu trong `localStorage`. Mỗi trang dùng key riêng. Khi người dùng đăng nhập, `shared/sync.js` đồng bộ các key này lên Supabase (xem mục "Tài khoản & đồng bộ"). Đây là dịch vụ ngoài, không phải backend tự dựng.

## Cấu trúc thư mục

```
index.html            Trang chủ: banner "Buổi học hôm nay" + hai lộ trình (Boya / từ vựng HSK) + công cụ
sw.js, manifest.webmanifest, version.txt   PWA (xem mục "PWA"); version.txt do Jekyll điền thời điểm dựng trang, đừng sửa tay
hom_nay/              Buổi học hôm nay: ôn mọi thẻ đến hạn (gộp trùng) → bài mới → đọc bài (bước ngữ pháp tắt mặc định)
  hom_nay.html/.css/.js
  game.js/.css, case_data.js, tale_data.js, boss/*.webp, story/*.webp   Đấu trùm + truyện mở theo trùm + Hồ sơ vụ án (xem mục "Trò chơi khi ôn")
album/                Album từ vựng HSK 1–6: mỗi từ một thẻ ảnh, xám → màu (iv ≥ 7) → viền vàng (iv ≥ 21); chỉ đọc localStorage
  album.html/.css/.js
audio/                MP3 bài khóa Boya (Trung cap 1–4, Cao cap 1–3), DÙNG CHUNG; đã nén (mono 64 kbps, Cao cap 3 48 kbps), thêm audio mới cũng nén như vậy
audio_goc/            Audio gốc trước khi nén (không commit); pdf/ cũng không commit
boya_learning/        Boya Learning: bài khóa 7 quyển + audio + từ vựng
  boya_learning.html/.css/.js, boya_data.js (+ .json)
  boya_art.js (sinh tự động) + art/<quyển>/*.webp: tranh minh họa bài khóa kiểu truyện tranh, ~4–6 tranh/phần, chèn giữa các đoạn (cả ở tab "Bài khóa đã học" của doc_them)
sach_boya/            [ĐÃ ẨN] Sách Boya TC1–4 bản đọc tĩnh (trùng boya_learning), có dải thông báo chuyển trang
  tc1.html … tc4.html, script.js, style.css
tuvung/               [ĐÃ ẨN] Ôn từ vựng Boya TC1–4 — đã gộp vào hom_nay (ôn thẻ) + luyen_tap (trò chơi); có dải thông báo, vẫn mở được
  tuvung.html/.css/.js, vocab_data.js (+ .json)
word_learning/        Giáo trình HSK 3.0 (词汇速记速练手册)
  word_learning.html/.css/.js, hsk_book_data.js, json_data/quyen_*.js(.json)
hsk_lotrinh/          Lộ trình từ vựng HSK 1–6 (SRS, đọc nhanh)
  hsk_lotrinh.html/.css/.js, hsk_vocab_data.js, hsk_story_data.js (truyện nhỏ cho từng bài HSK 1–6, sinh tự động, nạp lười)
nghe_tuvung/          Nghe từ vựng HSK (Phản xạ Active Recall & Podcast 100% offline): lời thoại đồng bộ + tải MP3/LRC từ audio/hsk_nghe/
  nghe_tuvung.html/.css/.js, audio_data.js (sinh tự động)
hsk_truyen/           Truyện tranh có tiếng: mỗi bài HSK một truyện có giọng AI + tranh + chữ chạy theo (xem mục riêng)
  hsk_truyen.html/.css/.js; sinh tự động: truyen_index.js, data/<cấp>-<bài từ 0>.js + .mp3, art/*.webp
doc_them/             Đọc thêm: 447 bài (truyện dài, bài đọc, hội thoại, thành ngữ) + 14 đề luyện đọc HSK, bài tự dán, đọc lại bài khóa Boya
  doc_them.html/.css/.js; sinh tự động: doc_index.js (mục lục), doc_exams.js, texts/<nhóm>.js (nội dung bài, nạp lười), world_data.js
  comic_art.js (chế độ Truyện tranh: khung tranh + bong bóng thoại; `mergeBoya()` lấy tranh bài khóa từ `boya_learning/boya_art.js` cho bài `boya:<lesson_id>:<phần>`), comic_data.js (sinh tự động), comics/<series>/*.webp
thong_ke/             Thống kê & dự báo (chỉ đọc localStorage của mọi trang): tổng quan, dự báo ôn 7/30 ngày, theo tuần, theo cấp, heatmap, tốc độ, từ hay quên
                      (số đến hạn & dự báo bỏ thẻ đang tạm ẩn: cấp HSK `skipLv`, quyển Boya / tên riêng qua `HocSRS.boya.hidden`; nạp boya_tier.js + srs_util.js)
  thong_ke.html/.css/.js
luyen_tap/            Luyện tập: sắp xếp câu (Việt→Trung), nghe – viết từ/câu, chép chính tả + nghe hiểu Đúng/Sai với câu truyện, 15 trò chơi; lấy từ đã học ở mọi trang
  luyen_tap.html/.css/.js, lt_data.js, lt_data_wl.js (sinh tự động), lt_games_data.js (dữ liệu trò chơi viết sẵn)
  games/<id>.js       Mỗi trò chơi một file, tự đăng ký vào window.LT_GAMES (API: games/README.md)
ngu_phap/             Luyện ngữ pháp HSK 3–5: 184 điểm (giải thích, lỗi người Việt hay mắc, ví dụ) + 2.464 câu luyện 5 dạng, ôn theo lịch từng điểm
  ngu_phap.html/.css/.js, np_data.js (sinh tự động từ tools/ngu_phap_src/np_*.json)
anh_ngu_3/            Bài luyện tiếng Anh HUTECH (an3*.html), trang độc lập, không liên quan tiếng Trung
shared/               Tài nguyên dùng chung: theme, progress, sync, pwa (cài app + tải offline), icons/ (biểu tượng app), mywords (sổ Từ của tôi), lookup (tách từ/pinyin/tra từ), lookups (đếm lần tra), active (Học chủ động), dict_vi.js (từ điển, sinh tự động),
                      srs_util.js (fuzzing ngày ôn, nối đọc→SRS, cặp nhầm cá nhân, ngữ pháp Boya, chia tầng + ẩn quyển Boya), boya_tier.js (tầng từ Boya, sinh tự động), vocab_extra.js (đa âm, collocation, trái nghĩa, Hán Việt lệch nghĩa, ly hợp, lượng từ, tần suất, ngữ pháp, chùm từ — sinh tự động), extra_ui.js (`HocExtra`),
                      visual.js (emoji · ảnh · nét viết), emoji_map.js (viết tay), hanzi_parts.js (tách bộ, sinh tự động),
                      vocab_img/*.webp + vocab_img_map.js (ảnh minh họa, sinh bởi tools/fetch_vocab_img.py)
tools/                Script sinh dữ liệu + dữ liệu nguồn
  extract_hsk_vocab.py, extract_vocab.py, word_list_data/HSK1-HSK6_full.xlsx
  hanviet/            Bảng âm Hán Việt theo (chữ, pinyin): hv_1..3.tsv, overrides.tsv (sửa tay), hanviet.py
  add_hanviet_wl.py, build_dict.py, build_luyen_tap.py, build_boya_tier.py, build_doc_them.py, build_visual.py, build_vocab_extra.py, vocab_extra_src.json
  build_hsk_story.py, hsk_story_src/  Truyện nhỏ cho từng bài lộ trình HSK 1–6 (291 truyện, mỗi truyện dùng đủ từ của bài): hsk1_a, hsk2_a, hsk3_a (安安 học tiếng Trung ở Bắc Kinh, `BRIEF_HSK1_3.md`), hsk4_a..c, hsk5_d..g (`BRIEF.md`: quy cách + nhân vật ở 桃溪镇), hsk6_h..n (vụ án 《春江图》, sự thật vụ án + 7 khối ở `BRIEF_HSK6.md`; tranh vẽ 100 năm trước, thuyền có ba người), check.py (kiểm tra đủ từ, độ dài, từ ngoài cấp), units_hsk1..6.json
  build_ngu_phap.py, ngu_phap_src/  Bài tập ngữ pháp viết tay: np_a1..a4 (thời thể, bổ ngữ), np_b1..b4 (把/被, so sánh, giới từ, trật tự từ, câu hỏi), np_c1..c4 (phó từ), np_d1..d4 (câu phức, liên từ) — 10 câu/điểm, đợt 4 nối thêm 6 câu/điểm vào cuối `ex` (16 câu; không sửa câu cũ vì tiến độ gắn với nội dung câu); đợt 2 (12 câu/điểm): np_e1..e3 (câu phức 2), np_f1..f3 (năng nguyện, 不/没, lượng từ, số từ, phương vị), np_g1..g3 (phó từ 2), np_h1..h3 (cấu trúc cố định); đợt 3 (12 câu/điểm: 4 choose, 2 order, 2 pos, 2 error, 2 trans): np_i1..i3 (phó từ 3: 只/光, 根本, 赶紧, 幸亏, 尽量, 未必, 白…), np_j1..j3 (giới từ & cấu trúc: 跟/和, 通过/根据, 随着, 趁/凭/靠, 至于, 为…而, 进行/加以, 像…似的), np_k1..k3 (câu phức & câu đặc biệt: 先…然后, 要么, 要不是, 就算, 等到, 一…也不, 于是, 然而, liên động, hai tân ngữ, bị động nâng cao, câu 有), np_l1..l3 (V起来, V不了/不起, 了 với thời lượng, 了/过/着, từ dễ nhầm 认为/以为, 知道/认识, 变/改变, 发现/发明, 合适/适合, 突然/忽然, lượng từ trùng điệp, 所/之/其); đợt 4: np_m1..m3 (其实/确实, 还 mức độ, 可/就/才 nhấn mạnh, 怎么/为什么, 几/多少/多, ngữ khí từ, 再也不, 过来/过去, 比…得多, 是 nhấn mạnh, 要), np_n1..n3 (更/还 so sánh, 等于/相当于, 不只/不止, 舍不得/恨不得, 凡是, 要不, 要是…就好了, 再说, 主要是/关键是, 说不定, 该…了, 为…所) + BRIEF.md (quy cách)
  fetch_vocab_img.py, vocab_img_meta.json (nguồn từng ảnh), vocab_img_blocklist.txt (từ không lấy ảnh)
  ai_img/             Vẽ ảnh từ vựng bằng Qwen-Image qua ComfyUI: gen_vocab_ai.py, prompts_*.json; raw/ (ảnh gốc, không commit)
  hanzi_parts/        Nguồn tách bộ: dictionary.txt (Make Me a Hanzi, LGPL, tự tải, không commit), unihan_vi.tsv (âm Việt dự phòng từ Unihan)
  doc_them_src/       Nguồn tài liệu đọc (sáng tác mới): hsk*.json, more_hsk*.json, series_s1..s5.json, series_s6_a/b/c.json, series_s7_a/b/c.json, series_s8_a/b/c.json, series_s9_a/b/c.json, series_s10_a/b/c.json, series_s11_a/b/c.json, series_s12_a/b/c.json, series_s13_a/b/c.json, series_s14_a/b/c.json, series_s15_a/b/c.json, series_s16_a/b/c.json, series_s17_a/b/c.json, series_s18_a/b/c.json, series_s19_a/b/c.json, furry_hsk4/5.json, furry_hsk4b/5b.json, furry_hsk4c/5c.json, furry_hsk4d/5d.json, furry_hsk4e/5e.json, dialogues.json, chengyu_a/b.json, exam_hsk4/5.json,
                      recap/sN.json (tóm tắt từng chương truyện dài + manh mối, quy cách ở recap/README.md), world/world.json (tab Thế giới Lục Lâm)
                      + BRIEF.md, BRIEF_MORE.md (quy cách viết từng loại), BRIEF_S6.md … BRIEF_S19.md (dàn ý bộ truyện s6–s19), BRIEF_FURRY.md (truyện ngắn furry) + vocab_hskN.txt
  story_audio/        Giọng AI cho hsk_truyen: gen_story_audio.py, voices.json + voices/*.wav (giọng mẫu), cast_hsk<cấp>.json (ai nói câu nào); cache/ không commit
  comics/             Truyện tranh: characters.json, panels_<series>.json (kịch bản + người nói), gen_comics.py (Qwen-Image qua ComfyUI/diffusers), build_comics.py → doc_them/comic_data.js; xem README.md. Vẽ bằng Z-Image Turbo (12/2026, người dùng thấy đẹp): `gen_comics.py s10 --sd --width 960 --height 544`; **mô tả không dùng câu phủ định** (model vẽ ra cả thứ ghi "no …"). Chữ thoại là HTML: câu ≤ 20 chữ nổi trên tranh (`.cm-on`), câu dài nằm dưới
                      Tranh bài khóa Boya: characters_boya.json (phong cách chung, người thật), panels_boya_<quyển>.json (khóa `<lesson_id>_r<phần>`, `paras` = chỉ số đoạn), build_boya_art.py → boya_learning/boya_art.js; **phong cách không được nhắc "bảng/giấy/màn hình trống, tường trơn, chừa khoảng trống"** (Z-Image vẽ ra tấm bảng trắng to ở mọi tranh)
  scratch/            Script xử lý một lần (OCR, kiểm tra, sửa dữ liệu), chỉ để tham khảo
```

**Quy tắc đường dẫn:** mọi trang nằm trong thư mục con, nên link về trang chủ là `../index.html` và link sang trang khác là `../<thư mục>/<file>.html`. Dữ liệu audio lưu đường dẫn tính từ thư mục gốc (`"audio/Trung cap 1/第01课 Bai Khoa.mp3"`), code tự thêm `../` khi phát:
- `boya_learning.js`: trong `loadAudioTrack()`
- `tuvung.js`: chỗ `audioElem.src = "../" + lesson.audio`
- `sach_boya/script.js`: tự ghép `../audio/...`

## Dùng chung giữa các trang (`shared/`)

- **`theme.css`**: bảng màu chung, mọi biến có tiền tố `--ui-*`.
  - Gồm nền, chữ, viền, màu chính, trạng thái success/danger/warning, pinyin, thanh điệu `--ui-tone-1..4/0`.
  - Màu theo quyển Boya `--ui-book-tc1..tc4, gc1..gc3` và theo cấp `--ui-hsk-1..6`.
  - Sáng/tối điều khiển bằng `html[data-theme="light"|"dark"]`.
  - Trang **không** tự đặt màu cứng, mà ánh xạ biến riêng sang biến chung, ví dụ `--primary: var(--ui-primary)`.
  - Lưu ý: biến phái sinh từ một biến được đổi theo quyển (ví dụ `--primary-light` dựa trên `--primary`) phải định nghĩa trên cùng phần tử nơi `--primary` được đổi (thường là `body`), không đặt ở `:root`.
- **`theme.js`**: chế độ sáng/tối dùng chung, lưu ở key `hoc_theme`, chưa chọn thì theo hệ điều hành. Nạp **đồng bộ trong `<head>`** ngay sau `theme.css` để không bị chớp màu.
  - API: `HocTheme.get/set/toggle/onChange`.
  - Phần tử có `[data-ui-theme-toggle]` tự thành nút đổi theme. Class `.ui-theme-toggle` tự hiện 🌙/☀️.
  - Các tab tự đồng bộ theme với nhau. **Không tạo thêm theme riêng cho từng trang.**
- **`progress.js`**: `HocProgress.save(page, {...})` / `load(page)` / `all()`, key `hoc_summary_v1:<page>`. Mỗi trang ghi một bản tóm tắt tiến độ (`next`, `nextUrl` tính từ thư mục gốc, `due`, `learned`, `groups`), và trang chủ đọc các bản tóm tắt này để vẽ lộ trình. Định dạng chi tiết ở đầu file.
- **`sync.js`**: tài khoản và đồng bộ tiến độ (xem mục dưới). Nạp đồng bộ trong `<head>` ngay sau `theme.js`, trước script của trang. Đã gắn vào: `index`, `hom_nay`, `hsk_lotrinh`, `boya_learning`, `tuvung`, `word_learning`, `luyen_tap`.
- **`tts.js`** (`HocTTS`): giọng đọc dùng chung. Nạp đồng bộ trong `<head>` ngay sau `sync.js`, đã gắn vào mọi trang.
  - Bọc `speechSynthesis.speak()`: mọi câu tiếng Trung các trang đọc đều tự dùng giọng đã chọn (hoặc luân phiên nhiều giọng) và nhân thêm tốc độ/cao độ chung, nên trang **không cần** tự chọn giọng.
  - Cài đặt lưu theo từng thiết bị ở `hoc_tts_v1`, **không đồng bộ** (cố ý, vì bộ giọng mỗi máy khác nhau).
  - Nút `[data-hoc-voice]` (class `.ui-voice-btn` trong theme.css) mở hộp chọn giọng: nghe thử, tốc độ, cao độ, luân phiên giọng (chọn nhóm giọng), giọng cho Người dẫn / Vai 1 / Vai 2.
  - API: `voices/settings/set/speak/stop/open/gender`, `dialogueSegments(paragraphs)` và `readDialogue(paragraphs, {onPara, onEnd})`. Hàm đọc nhập vai cho lời dẫn đọc bằng giọng người dẫn; lời trong “…”/「…」 đọc bằng Vai 1/Vai 2, đổi người nói theo từng đoạn có lời thoại.
  - Utterance tạo bởi chính `HocTTS.speak` có cờ `__hocManaged` để wrapper không ghi đè.
  - **Lật thẻ từ vựng:** `HocTTS.speakWord(word, example, {rate})` đọc từ, nghỉ khoảng 0,45 giây rồi đọc câu ví dụ (`word` rỗng thì chỉ đọc câu). Tùy chọn "Đọc từ xong thì đọc luôn câu ví dụ" trong hộp chọn giọng (`settings.withExample`, mặc định bật). Câu ví dụ đang chờ bị hủy khi trang gọi `speechSynthesis.cancel()` hoặc tự đọc câu khác. Đang dùng ở: mặt sau thẻ `hom_nay`, thẻ học từ mới và mặt sau thẻ ôn của `hsk_lotrinh`, flashcard và Ôn hôm nay của `boya_learning` (`speechExample()` bỏ qua cụm kết hợp, chỉ lấy câu thật), flashcard `word_learning`.
- **`mywords.js`**: sổ "Từ của tôi" (key `hoc_mywords_v1`), chứa các từ người học tự thêm khi tra trong bài khóa. Mỗi từ có thẻ SM-2 riêng (`schedule()` giống `hsk_lotrinh`). API: `HocMyWords.all/get/has/add/remove/update/due/schedule/ivLabel`. Thẻ được ôn ở `hom_nay`, và trang `luyen_tap` cũng dùng các từ này.
- **`lookup.js`** (`HocLookup`): tách từ khớp dài nhất theo `HOC_DICT`; `pinyinOf(text)` sinh pinyin cho văn bản bất kỳ (tách âm tiết pinyin theo quy tắc thanh mẫu + vận mẫu); `rubyHTML()`; `attach(container, opts)` bật chạm-để-tra (khung tra + thêm vào Từ của tôi). Mỗi đoạn cần có `data-lk-text`, mỗi chữ là `.lk-c[data-i]`. Hiện `doc_them` và màn Đọc trước của `hsk_lotrinh` dùng module này; `boya_learning` vẫn dùng bản tra từ riêng.
- **`lookups.js`** (`HocLookups.record/count/list/remove`): đếm số lần tra từ khi đọc, key `hoc_lookups_v1` = `{v, w{hz: {n, at, src, ex}}}` (được đồng bộ; tra lại trong 30 phút không tính; giữ tối đa 1.500 từ). Ghi ở khung tra của `lookup.js` (Đọc thêm) và `boya_learning`; tra từ 2 lần trở lên mà chưa học thì khung tra nhắc thêm vào Từ của tôi, và Thư viện Đọc thêm có hàng "🔁 Từ bạn hay tra" (thêm từng từ hoặc tất cả).
- **`notes.js`** (`HocNotes.get/set/all`): ghi chú gợi nhớ theo chữ Hán, key `hoc_notes_v1` (được đồng bộ). Ghi chú hiện ở thẻ ôn của `hom_nay`, khung tra từ (`lookup.js`) và bảng Họ chữ.
- **`zizu.js`** (`HocZizu.open(ch)`): bảng "Họ chữ" (字族) liệt kê mọi từ chứa một chữ.
  - Phần tử có `data-zizu="字"` tự thành nút mở bảng (bắt sự kiện ở pha capture). Các trang đang có nút này: khung tra từ của `doc_them` và `boya_learning`, mặt sau thẻ và danh sách từ cứng đầu ở `hom_nay`.
  - Bảng chia hai phần: Đã học (có thẻ SRS ở bất kỳ trang nào hoặc trong Từ của tôi) và Chưa học (sắp theo cấp HSK, có nút ＋ thêm vào Từ của tôi).
  - Tự nạp lười `shared/dict_vi.js` và `luyen_tap/lt_data.js` (dùng để biết cấp HSK và đổi id thẻ Boya sang chữ Hán), với đường dẫn tính theo vị trí file `zizu.js`.
- **`sentences.js`** (`HocSentences`): "Câu của tôi" (sentence mining), key `hoc_sentences_v1` (được đồng bộ).
  - Mỗi mục: `{id, zh, target (từ bị che), py, hv, vi, ctx_vi (bản dịch đoạn), src, url (tính từ thư mục gốc), card SM-2}`.
  - Câu được lưu bằng nút "✂️ Lưu câu" trong khung tra từ (`lookup.js`, nhận thêm `opts.getContextVi/getUrl/onSentence`) và trong khung tra của `boya_learning` (`toggleSentence`).
  - Câu được ôn dạng điền từ (`cloze()`) ở bước 1 của `hom_nay`.
- **`visual.js`** (`HocVisual`): hình ảnh hỗ trợ nhớ từ, gồm ba phần:
  - **Emoji** từ `emoji_map.js` (viết tay, khoảng 1.300 từ cụ thể / hành động / cảm xúc; từ trừu tượng cố ý bỏ trống). Muốn thêm thì sửa thẳng file này.
  - **Ảnh minh họa** (`photo(hz)`, bảng `HOC_IMG` trong `vocab_img_map.js`, khoảng 1.700 ảnh, 31MB): có ảnh thì ảnh **thay** emoji; chạm để phóng to (`[data-hv-zoom]`). `pick()` tìm ảnh và emoji: đúng từ → từng dạng của "儿子/女儿" → bỏ 儿 cuối; đuôi 子 chỉ bỏ với danh sách `DROP_ZI` (卷子 ≠ 卷, 包子 ≠ 包).
  - **🖼️ Ảnh:** link mở Baidu (hoặc Google) Hình ảnh tìm đúng từ, ở tab mới.
  - **✍️ Nét viết:** khung xem thứ tự nét và tự viết thử (thư viện Hanzi Writer 3.7.3, nạp lười từ jsDelivr, cần mạng; mất mạng thì chỉ hiện chữ tĩnh), kèm tách bộ từ `hanzi_parts.js` (hình thanh: bộ nghĩa + bộ âm, so âm Hán Việt bộ âm với chữ; hội ý / tượng hình kèm gợi ý tiếng Anh). Bộ phận chữ có `data-zizu`.
  - **🔤 Quy tắc Hán Việt → pinyin** (`readingHTML(hz, py, hv)`, `checkChar(hv, py)`): mỗi chữ so với các quy tắc chuyển âm (đo trên ~3.400 cặp ở `tools/hanviet`, chỉ giữ quy tắc đúng ≥ 85%): thanh huyền→2, hỏi→3, sắc/nặng→4, ngang→1 (hoặc 2), ngã→3/4, vần -p/-t/-c/-ch thì thanh phải nhớ riêng; vần -m/-n→-n, -ng/-nh→-ng, -p/-t/-c/-ch và vần mở→không -n/-ng; phụ âm đầu đ→d/t, v→w/y, tr/ch→zh/ch, h→h/x, kh→k/q, gi→j/x, ph→f/p, nh→r/∅, ng(h)→∅/n, t→z/j/x/c/q/s, k/c/q→g/j/k/q, m, l, b, n (th, s, x không có quy tắc). Khối `<details>` tự mở khi có chữ ngoại lệ (⚠). Gắn ở mặt sau thẻ ôn `hom_nay` và `wordCardHTML` của `hsk_lotrinh`; khung Nét viết cũng hiện kết quả cho từng chữ. Tách âm tiết pinyin dùng bản chép `splitPinyin` của `lookup.js`.
  - **👪 Họ bộ âm** (trong khung Nét viết): mọi chữ có cùng bộ âm (theo `hanzi_parts.js`, loại hình thanh), cả họ của bộ âm trong chữ và họ mà chữ này làm bộ âm; tối đa 16 chữ, sắp theo số từ chứa chữ đó; pinyin tô màu theo thanh (`--ui-tone-*`), có dòng "n/m chữ có vần -x". Chạm chữ để mở chữ đó.
  - API: `barHTML(hz, {photo, emoji, compact})` trả chuỗi HTML thanh nhỏ; `emoji(hz)`; `write(hz, i)`; `readingHTML`; `checkChar`; `splitPinyin`; `loadParts()` (Promise) rồi `partsHTML(hz)` (một dòng tách bộ mỗi chữ). Nút `[data-hv-write]` và link `[data-hv-img]` được bắt ở pha capture để không lật thẻ. Khung đang mở thì chặn phím tắt của trang.
  - Cài đặt (ảnh minh họa, hiện emoji, nút ảnh, quy tắc Hán Việt → pinyin, Baidu/Google) ở chân khung Nét viết, lưu theo thiết bị ở `hoc_visual_v1`, không đồng bộ.
  - Đang gắn ở: mặt sau thẻ ôn `hom_nay` (cả thẻ câu; ở đây tắt ảnh minh họa, chỉ emoji), khung tra từ `lookup.js` (doc_them) và `boya_learning`, flashcard + Ôn hôm nay `boya_learning` (dạng `compact`), `wordCardHTML` của `hsk_lotrinh`, flashcard `word_learning` (emoji thay cho biểu tượng đoán theo bộ thủ khi có).
- **`active.js`** (`HocActive`): Học chủ động dùng chung, khung toàn màn hình `#ha-ov` (chặn phím tắt của trang). Cùng phương pháp với Học chủ động của `hsk_lotrinh` (trang đó giữ bản riêng; đổi cách học thì cân nhắc sửa cả hai): lọc nhanh → kiểm chứng → lượt 5 từ (đoán nghĩa, xem thẻ + móc nhớ, tự nhớ lại) → chốt bài → thử nhớ lại hết.
  - **🔍 Phá án** (`opts.clues`, `settings.clues`) và **🧩 Khôi phục bài khóa** (`opts.text()`, `settings.restore`; 12/2026, hiện chỉ Boya bật): bản tương ứng của `hsk_lotrinh`. Manh mối: bộ phận chữ → câu ví dụ → Hán Việt → ảnh AI/emoji. Khôi phục (`buildRestore`): mỗi từ vừa học hỏi bằng câu ngắn nhất trong bài khóa chứa nó (câu > 60 chữ thì cắt vế quanh từ), đúng thì các câu từ đó "giữ" rõ lại; từ không có trong bài thì hỏi bằng câu ví dụ. `opts.next` = nút chính ở màn kết quả (Boya: sang bước Bài khóa).
  - `open({title, words, pool, known, later, kind, related, onKnown, onLearned, onFail, onBatch, onFinish, onClose})`: module **không ghi SRS**, trang tự ghi trong các hàm on…; xong lượt nào gọi `onLearned` + `onBatch` lượt đó. `later` = số từ chọn học sẵn, có thêm trạng thái "Để sau".
  - Key `hoc_active_v1` = `{settings{recall, sameDay, clues, restore}, fresh{"boya:<id>"|"my:<hz>": {at, s, u, w}}}` (được đồng bộ). Nhớ lại trong ngày (10 phút + từ 19 giờ) chạy ở `hom_nay` qua `startFresh()`, quên thì tự ghi `iv 0` / 10 phút vào thẻ nguồn.
  - **Âm thanh** (người dùng không phải lúc nào cũng đeo tai nghe): `hoc_listen_v1` = `{listen, speak}`, theo thiết bị, **không đồng bộ**; `listen` (có câu nghe ở bước tự nhớ lại) dùng chung với `hsk_lotrinh` (`listenOn`/`setListen`; tự phát âm ở đó là `settings.speak`). Công tắc ở màn Lọc nhanh, Cài đặt của `hsk_lotrinh`, và nút "🔇 Không nghe được lúc này" ngay trong câu nghe (tắt cả hai, đổi các câu nghe còn lại thành câu nghĩa).
  - Dùng ở: bước Từ vựng của `boya_learning` (`state.learnMode` `active`|`classic`, `startActiveVocab`; từ học/biết được đánh dấu `lessons[].fc`), khối "N từ chưa học trong bài" của `doc_them` (`renderActive`/`startActive`, lưu vào Từ của tôi, chọn sẵn 10 từ hay gặp nhất), `hom_nay`.
- **`dict_vi.js`** (khoảng 0,9MB, sinh bởi `tools/build_dict.py`): `HOC_DICT = {m, w: {từ: [pinyin, HÁN VIỆT, nghĩa]}, c: {chữ: [pinyin, HÁN VIỆT]}}`, gộp khoảng 13.000 từ của HSK, Boya và HSK 3.0. Các trang nạp lười file này (`boya_learning` nạp khi mở Bài khóa).
- **`vocab_extra.js`** (~240KB, sinh bởi `tools/build_vocab_extra.py` từ dữ liệu sách, kho truyện và `tools/vocab_extra_src.json`) & **`extra_ui.js`** (`HocExtra`): bổ trợ từ vựng và ngữ pháp dùng chung:
  - `poly` (159 chữ đa âm ≥ 2 cách đọc, gắn trong `zizu.js`, `lookup.js`, mặt sau thẻ `hom_nay`/`hsk_lotrinh`/`boya_learning`), `colloc` (1.054 cụm kết hợp từ `lt_games_data.js`, `boya_data.json` và kho truyện), `ant` (209 từ trái nghĩa 2 chiều), `ff` (83 từ Hán Việt lệch nghĩa), `sep` (65 từ ly hợp kèm mẫu đúng/sai), `mw` (123 danh từ có lượng từ đặc biệt), `freq` (tần suất trong kho truyện & Boya), `grammar` (55 khung liên từ Boya + HSK 4–5), `clusters` (18 chùm gốc chữ / hình gần / sắc thái / văn viết–khẩu ngữ).
  - `HocExtra.badgesHTML(hz, opts)` dựng nhãn + cụm kết hợp bấm nghe TTS (`data-he-say`); `collocQuestion(hz, pool)` dựng câu hỏi ghép cụm; `isRareWord(hz, lv)` phân tầng từ HSK 5–6 ít gặp.
- **`srs_util.js`** (`HocSRS`): tiện ích SRS dùng chung:
  - `fuzzIv(iv)` rải hạn ôn ±12% (1–7 ngày) cho `iv ≥ 4`, ưu tiên ngày có ít thẻ đến hạn nhất trên mọi nguồn SRS (được gọi trong `schedule()` của `hom_nay`, `hsk_lotrinh`, `boya_learning`, `word_learning`, `mywords`, `sentences`).
  - `dueMap()` & `markRememberedFromReading(hzList)`: nối Đọc thêm ngược về SRS (đánh dấu Nhớ hàng loạt các từ đến hạn trong bài mà người học không tra).
  - Cặp nhầm cá nhân (`hoc_confuse_v1` = `{v, m{a{b: số lần nhầm}}, k{a{b: số lần phân biệt đúng}}}`, được đồng bộ; độ nhầm thực = `m − k`, vì `sync.js` gộp số bằng max nên không trừ thẳng vào `m`; `easeConfusion` tăng `k` khi làm đúng Bài phân biệt) và SRS nhẹ cho ngữ pháp Boya (`hoc_grammar_v1`, được đồng bộ).
  - **`HocSRS.boya`: chia tầng từ Boya & tạm ẩn theo quyển** (người dùng thấy lượng từ Boya cần ôn mỗi ngày quá lớn, 12/2026). Cài đặt ở `hom_nay_v1.settings`: `boyaTier` (mặc định bật), `skipBooks` (`["tc1", …]`). Tầng theo id thẻ, lấy từ `shared/boya_tier.js` (`HOC_BOYA_TIER = {x, p}` gom theo bài): **cốt lõi** (có trong HSK 1–6 bản 2.0, hoặc khung ngữ pháp có "……", ~1.900 từ) ôn đầy đủ; **mở rộng** `x` (ngoài HSK 1–6, ~3.300 từ) chỉ ôn nhận diện, khoảng ôn ×1,5 khi Nhớ/Dễ (`stretch`); **tên riêng** `p` (115 từ) không ôn và không vào hàng ôn khi xong bài. API `opts/book/tier/hidden(id)/ext(id)/stretch(card, rating)/BOOKS`. Thẻ bị ẩn giữ nguyên lịch, chỉ không được hỏi và không tính đến hạn: `hom_nay` (nguồn `boya`/`tv`, tóm tắt), `boya_learning` (`dueIds`, `rateWord`, `ivLabel`, `enrollLessonWords`, ghi chú "tạm ẩn N thẻ" ở Ôn hôm nay), trang chủ (banner), `dueMap`. Nạp `shared/boya_tier.js` trước `srs_util.js` ở `index`, `hom_nay`, `boya_learning`, `doc_them`.

## Tài khoản & đồng bộ (`shared/sync.js`, Supabase)

- **Project:** `https://tlixkdkdfowlokgendgp.supabase.co`. Khóa `anon` công khai nằm trong `sync.js`; được phép để công khai vì quyền truy cập do RLS quyết định. **Không bao giờ** đưa khóa `service_role`/`secret` vào mã.
- **Cách hoạt động:** gọi REST bằng XHR, không dùng thư viện ngoài, chạy được qua `file://`.
  - `localStorage` vẫn là bộ nhớ chính.
  - `sync.js` bọc `Storage.prototype.setItem/removeItem`. Khi ghi một key trong `SYNC_KEYS` (hoặc có tiền tố `hoc_summary_v1:`), key đó được đánh dấu bẩn (`hoc_sync_meta`) và đẩy lên sau 3 giây. Chưa đẩy được thì lần mở trang sau đẩy tiếp.
  - **Trang không chờ mạng** (12/2026; trước đó dùng XHR đồng bộ, chặn trang): hiện ngay bằng `localStorage`, `checkRemote()` hỏi `updated_at` ở nền rồi chỉ tải giá trị của key mới hơn. Lần kiểm tra trước cách dưới 10 giây thì bỏ qua; quay lại tab sau hơn 1 phút thì kiểm tra lại.
  - **Không ghi dữ liệu máy chủ vào `localStorage` khi trang đang mở**, vì trang giữ trạng thái trong bộ nhớ và ghi đè cả cục. Dữ liệu mới nằm ở hộp chờ `hoc_sync_inbox` (sessionStorage), lần tải trang kế tiếp được áp dụng trước khi trang khởi tạo. Trong 15 giây đầu mà người học chưa thao tác thì tự tải lại một lần, không thì hiện banner "Tải lại".
  - **Trước khi đẩy, `push()` so `updated_at`:** máy chủ có bản mới hơn `rv` thì đẩy bản đã gộp, giữ nguyên `rv` cũ (vì trang đang mở vẫn thiếu phần của máy kia) và cho bản gộp vào hộp chờ.
  - Cờ `a` trong `hoc_sync_meta`: key chỉ do trang tự ghi lúc mở (người học chưa thao tác); khi xung đột thì bản máy chủ thắng, không gộp.
- **Khi hai máy cùng sửa một key:** dùng `mergeValues()`.
  - Hợp các khóa.
  - Bản ghi con có mốc thời gian (thẻ SRS…) lấy bản mới hơn.
  - Số lấy giá trị lớn hơn, boolean lấy OR, mảng giá trị đơn lấy hợp.
  - Cài đặt (trường `settings`, key có chữ `settings`) lấy theo bản mới hơn, không OR/hợp.
  - Đăng nhập trên máy đã học sẵn thì gộp (cài đặt theo bản máy chủ); nếu lần trước máy này dùng tài khoản khác (`hoc_sync_last_uid`) thì bản máy chủ thắng.
- **Khi thêm key tiến độ mới ở một trang:** thêm key đó vào `SYNC_KEYS`. Không đồng bộ các tùy chọn giao diện vặt.
- **Phiên đăng nhập** lưu ở `hoc_sync_session` (tự làm mới token). Phần tử có `[data-hoc-account]` tự thành nút tài khoản; trang chủ có nút này trên topbar.
- **SQL tạo bảng** (chạy một lần trong Supabase → SQL Editor):
  ```sql
  create table if not exists public.progress (
    user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
    key        text not null,
    value      text not null,
    updated_at timestamptz not null default now(),
    primary key (user_id, key)
  );
  alter table public.progress enable row level security;
  create policy "Xem tiến độ của mình"  on public.progress for select using (auth.uid() = user_id);
  create policy "Thêm tiến độ của mình" on public.progress for insert with check (auth.uid() = user_id);
  create policy "Sửa tiến độ của mình"  on public.progress for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
  create policy "Xóa tiến độ của mình"  on public.progress for delete using (auth.uid() = user_id);
  -- updated_at do máy chủ đặt mỗi lần ghi (không tin đồng hồ của từng máy)
  create or replace function public.progress_touch() returns trigger language plpgsql as $$
  begin new.updated_at := now(); return new; end $$;
  drop trigger if exists progress_touch on public.progress;
  create trigger progress_touch before insert or update on public.progress
    for each row execute function public.progress_touch();
  ```
- **Supabase → Authentication → Email:** tắt "Confirm email", vì link xác nhận trỏ về `localhost`, không dùng được khi mở trang bằng file.

## PWA (`sw.js`, `shared/pwa.js`)

- `pwa.js` nạp `defer` sau `sync.js` ở mọi trang tiếng Trung (trừ `sach_boya`): gắn manifest, đăng ký `sw.js`, vẽ khối "Ứng dụng & học offline" ở trang chủ (`#pwa-box`: cài app, tải sẵn bài đọc / ảnh / tranh Boya + Đọc thêm / truyện tranh có tiếng từng cấp HSK / audio từng quyển; `PACKS`, danh sách file đọc từ dữ liệu của trang; mở danh sách thì `count()` soát gói đã tải, thiếu file hoặc mp3 truyện khác số byte trong `truyen_index.js` thì hiện "Tải phần mới"). **Chỉ chạy qua https**; `file://` và `localhost` không lưu gì nên sửa mã luôn thấy ngay (thử ở localhost: `localStorage.hoc_pwa_dev = "1"`).
- **Không có danh sách file phải bảo trì:** `sw.js` đọc các trang trong `PAGES` để biết js/css cần lưu; file nạp lười hay dùng thì nằm ở `EXTRA`. Thêm trang mới thì thêm vào `PAGES`.
- **Cập nhật:** mỗi lần push, `version.txt` đổi → `sw.js` tải lại mọi html/js/css đã lưu sang bộ nhớ mới, đủ hết mới chuyển và báo "Đã tải bản mới". Vì vậy sau khi push, lần mở đầu tiên có thể vẫn là bản cũ trong chốc lát.
- Bộ nhớ (Cache Storage, tiền tố `htt-`): `core-<phiên bản>`, `img` (lưu khi xem), `audio` (chỉ khi bấm tải; `fromAudio` tự cắt đoạn cho yêu cầu Range), `font` (Google Fonts, jsDelivr). Supabase không đi qua bộ nhớ này.

## Trang chủ (`index.html`): hai lộ trình độc lập

Người dùng muốn tách học giáo trình Boya và học từ vựng HSK (12/2026), nên trang chủ có hai lộ trình song song (`ROADS`), mỗi bên một cột chặng và một nút "học tiếp" riêng ở khung đầu trang:

| Lộ trình | Chặng | Nhóm (key trong `groups`) |
|---|---|---|
| 📘 Giáo trình Boya (`boya_learning`) | 1. Chuẩn Trung cấp · 2. Trung cấp · 3. Cao cấp | `tc1, tc2` · `tc3, tc4` · `gc1, gc2, gc3` |
| 🔤 Từ vựng HSK (`hsk_lotrinh`) | 1. Nền tảng · 2. Trung cấp · 3. Trung cấp nâng cao · 4. Cao cấp | `hsk1..hsk3` · `hsk4` · `hsk5` · `hsk6` |

- Chặng hiện tại của mỗi lộ trình là chặng đầu tiên chưa hoàn thành của lộ trình đó; link Kiểm tra xếp lớp hiện khi lộ trình HSK còn ở chặng 1.
- **Bố cục** (gọn lại 12/2026 vì trước đó số thẻ ôn và bài tiếp theo bị nhắc 3–4 lần): banner "Buổi học hôm nay" (lối vào chính duy nhất: số thẻ cần ôn, các bước kèm ước lượng phút, "còn khoảng N phút"; chưa có thẻ nào thì ẩn số) → hai thẻ lộ trình cùng khuôn (`#hero-tracks`: chặng, `done/total bài`, nút học tiếp mang màu quyển/cấp, chân thẻ = số thẻ đến hạn của lộ trình + thẻ đang tạm ẩn, link `hom_nay.html#skip-box|#skip-book-box`) → Lộ trình dạng thu gọn (mỗi chặng một `<details>`, mở ra thấy mô tả + từng quyển/cấp) → Công cụ bổ trợ. Đã bỏ khung "Ôn tập hôm nay" riêng và mục "Mỗi ngày 30–45 phút". Chưa học thì ghi "Chưa học" thay cho 0%.
- Mục "Công cụ bổ trợ": `doc_them`, `ngu_phap`, `luyen_tap`, `album`, `thong_ke`, `word_learning`.
- `word_learning` (HSK 3.0) bị ẩn khỏi "Công cụ bổ trợ" (huy hiệu số thẻ đến hạn của nó nằm ở đó) khi `hsk_wl_srs_v3` chưa có thẻ nào (người dùng chưa học từ nào ở đó); khi ẩn có một dòng nhỏ kèm link "vẫn mở được".
- `tuvung` và `sach_boya` đã ẩn khỏi trang chủ: nội dung trùng với `boya_learning`, file vẫn giữ và có dải thông báo chuyển trang. Thẻ SRS cũ của `tuvung` (`boya_tv_srs`) vẫn được ôn ở `hom_nay`; số thẻ đến hạn của nó được cộng vào thẻ lộ trình Boya.
- **Link vào trang con:** `hsk_lotrinh.html?level=N`, `boya_learning.html?book=<id>&lesson=N`.

Tên quyển thống nhất theo Boya Learning: `tc1/tc2` = Chuẩn Trung cấp 1/2, `tc3/tc4` = Trung cấp 1/2 (冲刺), `gc1/gc2/gc3` = Cao cấp 1/2/3.

## Sinh lại dữ liệu

Không sửa tay các file dữ liệu sinh tự động. Sửa nguồn rồi chạy script:

| File sinh ra | Nguồn | Lệnh |
|---|---|---|
| `hsk_lotrinh/hsk_vocab_data.js` | `tools/word_list_data/HSK1-HSK6_full.xlsx` (sheet HSK1…HSK6, cột: STT, Từ mới, Phiên âm, Giải thích, Ví dụ, Phiên âm VD, Dịch) | `python tools/extract_hsk_vocab.py` (cần `openpyxl`, chạy từ đâu cũng được) |
| `tuvung/vocab_data.js` / `.json` | `sach_boya/tc1.html` … `tc4.html` | `python tools/extract_vocab.py` ⚠️ Bản `vocab_data` hiện tại có vài chỗ đã được sửa tay (ví dụ câu ví dụ "精神～"). Chạy lại script sẽ mất các chỗ sửa đó, nên kiểm tra `git diff` trước khi giữ. |
| Âm Hán Việt: cột 8 của `hsk_vocab_data.js`, trường `han_viet` của `word_learning/json_data/quyen_*` | `tools/hanviet/hv_*.tsv` + `overrides.tsv` (sửa âm sai ở `overrides.tsv`) | `extract_hsk_vocab.py` tự điền khi Excel không có `[..]`. Với HSK 3.0 chạy `python tools/add_hanviet_wl.py` (ghi cả `.json` lẫn `.js`, giữ định dạng; dùng `--force` để ghi đè). |
| Câu ví dụ của từ Boya: `examples[0]` (từ thay bằng ～) + `ex_py`, `ex_vi` trong `boya_data.json`/`.js` (2.609 từ, 12/2026); ví dụ gốc của sách nằm sau; kèm chỗ sửa từ/pinyin/nghĩa sai | `tools/ra_vi_du/boya_vi_du.tsv` (câu + bản dịch) và `boya_sua.json` (ví dụ hỏng cần xóa/thay, `hz`/`py`/`type`/`mean` đúng) | `python -X utf8 tools/ap_vi_du_boya.py` (chạy lại bao nhiêu lần cũng được; `merge_all_books.py` tự gọi), rồi chạy lại `build_dict`, `build_luyen_tap`, `build_boya_tier`, `build_vocab_extra`, `build_doc_them`. Bảng từ tc2 bài 11 chép lại theo sách (12/2026; trước đó là từ của bài khác), id mới `tc2_11_101..159` để không dính thẻ ôn cũ `tc2_11_1..53`. `de_xuat.tsv`/`xem.html` là bản đề xuất trước khi đọc lại lượt 2, chỉ để tham khảo. |
| `shared/dict_vi.js` | dữ liệu 3 trang + `tools/hanviet/` | `python tools/build_dict.py` (chạy sau khi đổi dữ liệu hoặc âm Hán Việt) |
| `ngu_phap/np_data.js` | `tools/ngu_phap_src/np_*.json` (viết tay theo `BRIEF.md`) | `python -X utf8 tools/build_ngu_phap.py` (cần `pypinyin`, `jieba`; tự kiểm tra định dạng, đủ dạng bài, đáp án hợp lệ, câu trùng; `--check FILE` chỉ kiểm tra). Tự tính `full` (câu đúng) và pinyin. |
| `shared/vocab_extra.js` | `shared/dict_vi.js`, `lt_data.js`, `lt_games_data.js`, `boya_data.json`, `doc_them_src/*.json`, `tools/vocab_extra_src.json` | `python tools/build_vocab_extra.py` (cần `pypinyin`, `jieba`) |
| `doc_them/doc_index.js` (~700KB: mục lục mọi bài, mỗi bài có nhóm `g` và danh sách từ `w`; trang Đọc thêm và `hom_nay` dùng), `doc_them/texts/<g>.js` (nội dung bài, 27 file: mỗi bộ truyện `s8.js`, còn lại theo loại-cấp `article-4.js`; trang chỉ nạp file của bài đang mở), `doc_them/doc_exams.js` (đề luyện thi), `doc_them/world_data.js` (từ `world/world.json`) và `doc_them/doc_sents.js` (~2,2MB: 11.172 câu ví dụ cho 5.378 từ, 98% có bản dịch từng câu, `hom_nay` dùng khi ôn) | mọi `tools/doc_them_src/*.json` (`exam*.json` là đề luyện thi) + `recap/*.json` + `world/world.json` | `python tools/build_doc_them.py` (cần `pypinyin`, `jieba`). Script tự tính pinyin từng chữ và danh sách "từ ngoài cấp" (so với HSK 2.0 cộng HSK 3.0 cùng cấp; cụm tách nhầm cho vào `SPLIT_ARTIFACTS`). |
| `shared/hanzi_parts.js` (~170KB: tách bộ của khoảng 3.300 chữ trong `HOC_DICT`) | `tools/hanzi_parts/dictionary.txt` (Make Me a Hanzi, tự tải nếu thiếu) + `tools/hanviet/` + `tools/hanzi_parts/unihan_vi.tsv` + bảng `RADICALS` (tên bộ thủ biến thể) trong script | `python tools/build_visual.py` (chạy sau `build_dict.py` khi thêm chữ mới) |
| `shared/vocab_img/*.webp`, `shared/vocab_img_map.js`, trang duyệt `tools/scratch/review_vocab_img.html` | Wikipedia / Wikimedia Commons (cần mạng và `Pillow`) | `python tools/fetch_vocab_img.py --levels 1,2,3` (hoặc `--source boya`, `--words …`); bỏ ảnh sai: `--block từ1,từ2` (xóa ảnh và ghi vào blocklist để không tải lại). ⚠️ Không tải thêm ảnh cho từ trừu tượng (đợt Wikidata HSK 4–6 có 46% ảnh sai/kém). Script tra theo mặt chữ nên hay sai nghĩa (大方 → huyện Đại Phương) hoặc lấy nhầm ảnh khung chủ đề chung của nhiều bài: **phải duyệt bằng mắt mọi ảnh mới tải**. `vocab_img_meta.json` chưa có tác giả/giấy phép ảnh. |
| Ảnh vẽ bằng AI cho `shared/vocab_img/` (meta có `"ai": true`) | `tools/ai_img/prompts_*.json` (`{"words": {từ: "mô tả cảnh tiếng Anh" | null}}`, viết tay theo nghĩa + câu ví dụ) | ComfyUI ở máy nhà (`D:\ComfyUI\ComfyUI_Install`, Python thật là `ComfyUI\.venv`) + node ComfyUI-GGUF + Qwen-Image 2512 Q4_K_M + LoRA Lightning 8 bước, ~30 giây/ảnh 768×576. `python tools/ai_img/gen_vocab_ai.py draw PROMPTS.json` rồi `accept --auto PROMPTS.json --src "AI HSK N"`. **Người dùng chọn mỗi từ 1 ảnh, không duyệt từng ảnh** (12/2026); Claude xem nhanh bằng tấm lưới, từ sai nghĩa thì sửa prompt + `--seed 2` hoặc đặt `null`. Prompt không ghi chữ "flashcard" (model vẽ cả tấm thẻ có viền). Động từ chuyển động (脱, 掉) khó vẽ, nên bỏ. Bản thử 50 từ HSK 4: `picks_hsk4_pilot.json`. HSK 6: `prompts_hsk6_a..f.json` phủ hết từ chưa có ảnh/emoji, **đã vẽ xong bằng Z-Image Turbo** (12/2026, 1.652 ảnh; từ vẽ 2 lần vẫn sai nghĩa thì đặt `null`). Máy nhà (RTX 5060 Ti 16GB) chạy sd-server không cần `--offload-to-cpu`, ~5 giây/ảnh; Z-Image hay vẽ từ trừu tượng thành người không mặt hoặc sai nghĩa, phải xem lưới ảnh rồi viết lại mô tả cụ thể hơn. HSK 1–4: `prompts_hsk1_4.json` (12/2026, 205 ảnh `--src "AI HSK 1-4"`) phủ từ cụ thể còn thiếu ảnh/emoji; hư từ và số đếm cố ý bỏ (model đếm sai số lượng). **Máy công ty (GTX 1660 Super 6GB)** không chạy nổi Qwen-Image: dùng `draw --backend sd` với stable-diffusion.cpp (Vulkan) + Z-Image Turbo Q4 trong `tools/ai_img/local/` (~6,5GB, không commit; lệnh mở máy chủ ở đầu `gen_vocab_ai.py`), ~30 giây/ảnh 640×480, rồi `accept … --model "Z-Image Turbo"`. Ảnh trùm: `prompts_boss.json` → `boss_img.py`. |
| `shared/boya_tier.js` (~11KB) | `boya_learning/boya_data.json` + `hsk_lotrinh/hsk_vocab_data.js` | `python tools/build_boya_tier.py` (chạy lại khi đổi dữ liệu Boya hoặc danh sách HSK) |
| `luyen_tap/lt_data.js`, `lt_data_wl.js` | `hsk_lotrinh/hsk_vocab_data.js` (câu ví dụ), `boya_learning/boya_data.json` (từ + câu ví dụ ngữ pháp), `word_learning/json_data/quyen_*.json` (câu ví dụ) | `python tools/build_luyen_tap.py` (cần `pypinyin`, `jieba`). Chạy lại sau khi đổi dữ liệu ở các trang kia. |
| `hsk_lotrinh/hsk_story_data.js` (~1,2MB: `HSK_STORIES = {"<cấp>-<bài từ 0>": {t, tv, p: [[[zh, vi, pinyin], …], …]}}`) | `tools/hsk_story_src/hsk*_*.json` (viết tay theo `BRIEF.md`; tên nhân vật/địa danh mới phải rà chéo với các khối khác) | `python -X utf8 tools/build_hsk_story.py` (cần `pypinyin`, `jieba`; tự chạy `check.py`). Kiểm tra riêng: `python -X utf8 tools/hsk_story_src/check.py FILE` |
| `audio/hsk_nghe/`, `nghe_tuvung/audio_data.js` | `hsk_lotrinh/hsk_vocab_data.js`, `shared/vocab_extra.js`, `doc_them/doc_sents.js` | `tools\audio_gen\.venv\Scripts\python.exe tools\audio_gen\gen_hsk_audio.py --level 4 --units 1 --mode both` (100% offline: Ollama `qwen3:30b` + `VieNeu-TTS` + `Qwen3-TTS-1.7B` + FunASR QC) |
| `boya_learning/boya_art.js`, `boya_learning/art/<quyển>/*.webp` (tranh bài khóa, 960px) | `tools/comics/panels_boya_<quyển>.json` (viết tay; tc3 bài 8 không có đoạn nên không vẽ) + `characters_boya.json` | Mở sd-server (Z-Image) rồi `python tools/comics/gen_comics.py boya_<quyển> --sd --width 960 --height 544` (ảnh gốc ở `tools/comics/raw/boya_<quyển>/`, không commit; vẽ lại khung sai: xóa PNG rồi chạy lại), sau đó `python tools/comics/build_boya_art.py` |
| `boya_learning/boya_data.js` / `.json` (phần Cao cấp gc1/gc2/gc3) | `tools/scratch/gc_rebuild/gc1_L01.json` … `gc3_L08.json`: chép từ PDF `pdf/高级飞翔篇1.pdf`, `2.pdf`, `3 - old version.pdf`, mỗi bài một file (có thể tách `_part_*.json`) gồm từ vựng, bài đọc + bản dịch và ngữ pháp | Từ thư mục gốc: `python tools/scratch/gc_rebuild/build_gc_books.py` (sinh `tools/scratch/gc1_book.json`, `gc2_book.json`, `gc3_book.json`, tự thêm ruby pinyin và câu ví dụ, cần `pypinyin`), rồi `python tools/scratch/merge_all_books.py`. **Không chạy `super_enrich.py`** vì script này thêm từ bịa vào Cao cấp. Quy cách chép nằm trong `gc_rebuild/BRIEF.md`. |

Trên Windows, khi in tiếng Việt / chữ Hán ra console thì đặt `PYTHONIOENCODING=utf-8` để tránh lỗi `UnicodeEncodeError` (cp1252). Các script khác trong `tools/scratch/` vẫn dùng đường dẫn cũ (trước khi chuyển thư mục), phải sửa trước khi chạy lại.

## Buổi học hôm nay (`hom_nay/`)

- Trang chủ có banner dẫn vào, kèm số thẻ đến hạn đếm thô (trừ cấp HSK đang ẩn) và trạng thái 3 bước.
- **Bố cục màn chính** (gọn lại 12/2026): đầu trang có 7 chấm cho 7 ngày gần nhất (`days[k].ok`), streak, nút **"▶ Tiếp tục: …"** (`#btn-next`, đi thẳng tới việc của bước chưa xong đầu tiên: bắt đầu ôn / bài mới đầu tiên / `npTodayUrl` / bài đọc gợi ý đầu tiên, do `renderRead` đặt), nút ⚙️ và dòng tổng kết ngày (`#day-sum`: lượt ôn + "nhớ X%" từ `days[k].c`/`r`, từ mới, câu ngữ pháp, bài đọc). Mỗi bước ghi phút dự kiến (`#<bước>-time`; ôn ~10 giây/thẻ tính theo `limit`, bài mới 15, ngữ pháp 45 giây/câu, đọc 6 phút/bài; giống banner trang chủ). Bước đã xong thu thành một dòng (class `fold`, bấm đầu bước để mở, `unfolded`). **Mọi tùy chọn nằm trong `<details id="settings-box">` "⚙️ Cài đặt buổi học"** ở cuối trang (nhóm Ôn tập / Ngữ pháp / Đọc; id các ô giữ nguyên); bước 1 chỉ còn nút ôn + dòng "⏸ Đang tạm ẩn … sửa" (`[data-open-set]`). `openSettings(ids)`; hash `#settings`, `#skip-box`, `#skip-book-box` mở sẵn. Bước 2 khuyên số bài mới theo **tỉ lệ nhớ từ mới ở lần ôn đầu** 7 ngày qua (`newRetention`, cần ≥ `NR_MIN` = 15 từ: < 75% khuyên chậm lại, ≥ 90% khuyên học thêm; chưa đủ dữ liệu thì khuyên bớt khi `nDue ≥ HEAVY_DUE` = 100) và ghi "+N từ mới" (`lessonWordsN`: HSK theo `UNIT_N`, Boya đếm id trong `LT_DATA`). Bước 4 hiện `max(3, readGoal)` gợi ý, còn lại sau "Xem thêm"; gợi ý "vừa sức" mà biết < 75% từ đổi nhãn thành "📗 Dễ nhất hiện có"; giải thích cách chọn bài ở nút ⓘ.
- **Bước 1 · Ôn tập:** gom thẻ đến hạn từ 5 nguồn rồi ôn kiểu flashcard (phím 1–4; trên điện thoại nút chấm điểm cố định ở đáy). Các nguồn:
  - `hsk_lotrinh_v1.srs`
  - `boya_learning_progress_v2.srs`
  - `boya_tv_srs`
  - `hsk_wl_srs_v3`
  - `hoc_mywords_v1`
- **Gộp trùng theo `cleanHz`:** mỗi chữ chỉ hỏi một lần, điểm chấm áp dụng cho mọi thẻ đến hạn của chữ đó.
- **Ưu tiên từ non** (12/2026; trước đó từ mới học luôn bị cắt khi nhiều thẻ đến hạn vì hàng đợi xếp theo quá hạn lâu nhất): từ non = iv lớn nhất của nhóm < `YOUNG_IV` (7). Khi phải cắt theo `limit`, `pickWithYoung` giữ ≥ 60% chỗ cho từ non (nhiều hơn nếu thiếu thẻ cũ), giữ nguyên thứ tự; màn chính có dòng `#review-young`. Màn kết quả có nút "🌱 Ôn nốt N từ non" (`startYoung`, gom theo bài bằng `lessonKey`). Lần ôn đầu của từ mới (chưa quên, `reps ≤ 1`, `iv ≤ 1`, chưa chạm tới hôm nay) được đếm vào `days[k].f1`/`f1ok` (Khó trở lên = nhớ); trang Thống kê vẽ biểu đồ theo tuần (`renderFirstReview`).
- **Nhớ lại trong ngày** gộp một lượt ở đầu bước 1 (`#fresh-list`, `startFreshAll`, nút "Tiếp tục" ưu tiên lượt này qua `FRESH_N`): từ Boya / Đọc thêm (`hoc_active_v1.fresh`) + từ HSK (`hskFreshReady` đọc `hsk_lotrinh_v1.fresh`), chạy bằng `HocActive.startFresh({extra, onExtra})`; kết quả từ HSK ghi về `hsk_lotrinh_v1` bằng `hskFreshDone` (bản chép `startFresh`/`softFail` của `hsk_lotrinh.js`).
- **Ghi ngược đúng key của từng trang:**
  - Mỗi nguồn dùng bản chép công thức `schedule` của chính trang đó, và cập nhật `rt`, bộ đếm ngày (`days`, `boya_tv_days`, `daily`) cùng streak Boya.
  - Mỗi lần chấm, trang đọc lại key rồi mới ghi.
  - Trang cũng sửa `due` trong tóm tắt `hoc_summary_v1:*`.
  - **Khi đổi logic SRS ở một trang học, phải sửa bản chép tương ứng trong `hom_nay.js`.**
- **Dữ liệu hiển thị:** `luyen_tap/lt_data.js` (id → chữ, nghĩa, câu ví dụ) và `shared/dict_vi.js` (Hán Việt). Thẻ Boya chỉ được lấy khi id có trong `LT_DATA.words`, nên phải chạy lại `build_luyen_tap.py` khi đổi dữ liệu Boya.
- **Bước 2 · Học bài mới:** gợi ý bài tiếp theo của mỗi lộ trình (Boya và HSK, `ROADS`/`nextLessons()` chép từ `index.html`, sửa thì sửa cả hai). Xong khi hôm nay có học từ mới.
- (Bước Luyện tập 10 phút đã bỏ theo yêu cầu người dùng; trang `luyen_tap` vẫn ở mục Công cụ bổ trợ.)
- **Ngữ pháp đã bỏ khỏi Buổi học hôm nay (12/2026, theo yêu cầu người dùng):** `npStep`, `npReview`, `grammar` mặc định `false`; `loadState` tắt một lần cả ba cho dữ liệu cũ (cờ `settings.gramOff = 1`, ghi ngay). Trang chủ chỉ đếm/hiện phần ngữ pháp khi có `gramOff` và người học tự bật lại (`hnOn` trong `index.html`). Các ô bật lại vẫn nằm trong ⚙️ Cài đặt; trang `ngu_phap` vẫn ở Công cụ bổ trợ. Mô tả dưới đây áp dụng khi bật lại.
- **Bước 3 · 📐 Ngữ pháp hôm nay** (`settings.npStep`, mặc định tắt; tắt thì bước ẩn và số bước còn 3): nút chính mở `ngu_phap.html?today=1&n=<số câu còn thiếu, ≥ 4>&from=hom_nay`, kèm gợi ý "📘 Điểm mới" (điểm chưa học đầu tiên theo cấp đang lọc ở `ngu_phap_v1.settings.lv`) và "💪 Còn yếu" (điểm chưa đến hạn, `n ≥ 3`, đúng < 70%). Xong khi `ngu_phap_v1.days[hôm nay].n ≥ settings.npGoal` (5/8/12/20, mặc định 8; tính cả câu ngữ pháp HSK ôn ở bước 1). Ghi `steps.gram`, được tính vào streak. Banner trang chủ hiện "Ngữ pháp n/N câu". `renderGramStep`, `npStepState`, `npTodayUrl`.
- **Bước 4 · Đọc N bài** (mục tiêu `settings.readGoal` 1/2/3/5, mặc định 3; người dùng thích đọc nhiều): nạp lười `doc_them/doc_index.js`, gợi ý tối đa 8 bài (`READ_MAX`):
  - Đọc tiếp: chương kế của tối đa 3 bộ truyện đang đọc dở;
  - Đọc lại: tối đa 3 bài đến hạn theo quy tắc `rr` (xem mục Đọc thêm);
  - 🎯 Ôn từ đến hạn: 1 bài chưa đọc biết ≥ 80% chứa nhiều từ đang đến hạn nhất;
  - 🌱 Gặp lại từ mới: 1 bài chưa đọc biết ≥ 80% chứa nhiều từ non nhất (≥ 3);
  - Vừa sức (≥ 3 bài, mỗi loại bài tối đa 2): tầng 1 cấp ≥ trình độ − 1 và biết ≥ 90% từ trong `w`; tầng 2 cùng khoảng cấp (không cao hơn trình độ), biết ≥ 75%, nhiều nhất trước; tầng 3 cấp thấp hơn nhưng biết 90–95%;
  - 💪 Thử sức (1 bài): cấp ≥ trình độ, biết 80–89%, ưu tiên cấp cao hơn rồi tới truyện.
  - Xong khi số bài đọc xong hôm nay (`readCountToday()`, tính cả đọc lại) ≥ mục tiêu. Banner trang chủ hiện "Đọc n/N bài". Streak được tính khi đọc xong ít nhất 1 bài.
- **Thẻ "📐 Ngữ pháp HSK"** (`settings.npReview`, mặc định tắt): mỗi điểm đến hạn trong `ngu_phap_v1.pts` hỏi 1 câu dạng `choose`/`pos`/`error` (câu từng sai → chưa làm → làm lâu nhất), tối đa `NP_MAX` = 4 điểm/phiên, không bị cắt theo giới hạn số thẻ. `ngu_phap/np_data.js` (~1,5MB) chỉ nạp lười (`ensureNP`) khi có điểm đến hạn hoặc bước 3 đang bật. Chấm xong ghi ngược vào `ngu_phap_v1` (bản ghi câu `items[npIk]`, `days.n/ok`, lịch điểm bằng `npSchedule` theo mức người học chọn; điểm chưa đến hạn chỉ dời lịch khi Quên) và cập nhật `HocProgress("ngu_phap")`. **`npHash`/`npIk`/`npSchedule` là bản chép của `ngu_phap.js`, sửa bên đó thì sửa cả ở đây.** Trang chủ đếm thêm tối đa 4 vào số thẻ đến hạn.
- **Thẻ "✂️ Câu của tôi"** (`HocSentences.due()`) & **"📐 Ngữ pháp Boya"** (`HocSRS.grammarDue`, tối đa 3 thẻ/ngày khi bật `settings.grammar`, mặc định tắt):
  - Rải xen trong hàng đợi bước 1, không gộp với thẻ từ. Câu của tôi chiếm tối đa ~30% khi giới hạn số thẻ.
  - Ngữ pháp Boya hỏi điền cặp liên từ (`1–4` chọn phương án), mặt sau hiện cấu trúc + giải thích + chấm SM-2 lưu vào `hoc_grammar_v1`.
  - Mặt trước là câu đã che từ, có ô gõ thử. Mặt sau là câu đầy đủ kèm `ctx_vi` và link mở lại bài.
  - Trang có khối quản lý "✂️ Câu của tôi (N)".
- **📘 Từ vựng Boya: chia tầng & tạm ẩn theo quyển** (`settings.boyaTier`, `settings.skipBooks`; khối `#skip-book-box` trong cài đặt bước 1, link `hom_nay.html#skip-book-box` mở sẵn): xem `HocSRS.boya` ở mục `srs_util.js`. Nhóm chỉ gồm thẻ Boya mở rộng có `g.ext`: ôn chủ động chỉ hỏi `pick`/`tf` (cùng đường với từ hiếm `freqTier`), lật thẻ luôn Chữ → nghĩa, nhãn "Boya mở rộng · nhận diện"; có thẻ HSK/HSK 3.0/Từ của tôi cùng chữ thì ôn đầy đủ.
- **Tạm ẩn theo cấp HSK** (`settings.skipLv`, ví dụ `[1,2,3]`): thẻ `hsk_lotrinh` của các cấp này không được hỏi ở bước 1, không tính vào số đến hạn ở `hom_nay` và trang chủ (banner + chân thẻ lộ trình HSK); lịch SRS giữ nguyên. `hsk_lotrinh` cũng đọc cài đặt này (`skipLevels()`, `dueIds()` bỏ cấp ẩn; ghi chú "tạm ẩn N từ · hiện lại" ở kế hoạch học và tab Ôn tập), biểu đồ dự báo 7 ngày cũng bỏ cấp ẩn; nhưng tóm tắt `due` gửi trang chủ vẫn đếm đủ (`dueIds(true)`) vì trang chủ tự trừ phần ẩn.
- **Key lưu:** `hom_nay_v1` = `{settings{limit, speak, autoNext, review, answer, qtOff, storyEx, cardMode, skipLv, skipBooks, boyaTier, readGoal, grammar, npReview, npStep, npGoal, sentShare, dayTheme, cluster, boss}, days{date:{r, c (lượt Nhớ/Dễ), f1, f1ok (lần ôn đầu của từ mới), ok, theme (kiểu ôn tự chọn hôm nay), steps{review, learn, gram, read}}}, streak}`. Streak tăng khi ôn ≥ 10 lượt hoặc xong bước 2 (bài mới) / bước 3 (ngữ pháp) / bước 4 (đọc). Tóm tắt ghi qua `HocProgress("hom_nay")`.
- **Hai cách ôn** (`settings.review`: `active` mặc định | `flip`; người dùng muốn giữ cả hai):
  - **`active` · Ôn chủ động** (`pickActive`, `renderActiveFront`, `answerActive`): hỏi theo độ chín (iv lớn nhất của nhóm), iv < 3 hoặc vừa quên → `pick` chọn nghĩa; riêng từ mới đã nhớ ở lần ôn trước (`reps ≥ 1`, `iv ≥ 1`, không phải từ cứng đầu, cách trả lời `choose`) thì hỏi `mchz`/`lchz`. Cách trả lời `settings.answer`:
    - `choose` (mặc định, không cần bộ gõ; người dùng thấy gõ pinyin theo nghĩa ngắn kiểu "đáng" khó đoán đúng từ): 3–13 → trộn `mchz` nghĩa → chọn chữ Hán (kèm câu ví dụ tiếng Việt để rõ nghĩa), `build` ghép chữ từ 6–8 ô (phím 1–8, Backspace), `tone` chọn pinyin đúng thanh; ≥ 14 → `mcloze` chọn từ điền vào câu truyện, `build`, `lchz` nghe chọn từ, `tf` Đúng/Sai trong 6 giây (đúng chỉ gợi ý tối đa Khó). Phương án nhiễu (`similarWords`, `prepChoice`): từ có chung chữ / cùng số chữ / nghĩa gần (`hz`) hoặc âm gần (`py`), loại từ có chung một nghĩa (`senses`) để không có hai đáp án cùng đúng; nguồn là `LT_DATA.words` + `HOC_DICT.w`. Dạng nào không dựng được thì bốc dạng khác. Người học tắt được từng dạng ở khối "🎯 Dạng câu hỏi" (`settings.qtOff`, `renderQt`; người dùng thấy chọn thanh điệu khó vì các phương án quá giống nhau); tắt hết dạng của một giai đoạn thì hỏi `pick`.
    - **Từ cùng nghĩa** (`twinsOf`, khoảng 760 từ HSK trùng nghĩa tiếng Việt, ví dụ 哎/唉 đều là "thán từ"; người dùng hay sai vì vậy): khi hỏi theo nghĩa (`mchz`, `build`, `type`, thẻ lật Nghĩa → chữ), mặt trước thêm nghĩa chi tiết trong `HOC_DICT` và câu ví dụ che từ (`twinFrontHTML`); trả lời bằng một từ cùng nghĩa khác thì không chấm mà cho thử lại (`twinRetry`, tối đa 2 lần, đúng sau đó gợi ý Khó); mặt sau có khối "👯 Cùng nghĩa" so sánh nghĩa + câu ví dụ (`#fc-twins`). Phương án nhiễu và câu Đúng/Sai loại từ cùng nghĩa (`senses` tách cả dấu "·"). `hsk_lotrinh` (`twinsOf`, `twinNoteHTML`: bộ tự nhớ lại + trắc nghiệm Nghĩa → chữ) và `shared/active.js` có bản rút gọn.
    - `type` (cách cũ): 3–13 → `type` gõ từ (1/4 là `ltype` nghe); ≥ 14 → `cloze` điền vào câu truyện, xen `type`/`ltype`/`pick`.
    Trả lời xong lật thẻ, gợi ý mức chấm (`it.res.sugg`: sai → Quên, đúng → Nhớ, chậm hoặc dùng gợi ý → Khó), Enter để nhận; người học vẫn chọn mức khác được. Không đo `rt`. Khi gõ: gõ / tự chấm, và câu nghe dùng chung `HocActive.settings().recall`, `HocActive.audio().listen`.
  - **`flip` · Lật thẻ:** ba kiểu thẻ dưới đây.
- **Câu ví dụ từ truyện** (`settings.storyEx`, `pickExample`): từ non đã ôn ≥ 1 lần thì xoay trong 3 câu truyện ngắn nhất (≤ 30 chữ Hán) chứa từ; thẻ khác đã ôn ≥ 2 lần thì mỗi lần ôn hiện một câu khác, lấy từ `doc_them/doc_sents.js` (nạp lười): ưu tiên câu trong bài đã đọc, chưa có thì câu trong bài lẻ chưa đọc (không lấy truyện dài chưa đọc để khỏi lộ tình tiết). Link "Mở lại đoạn" = `doc_them.html?id=…&s=<đầu câu>`.
- **Ba kiểu thẻ** (`settings.cardMode`):
  - Kiểu thẻ: Chữ → nghĩa, Nghĩa → chữ (mặt trước đã bỏ phần Hán Việt viết hoa của nghĩa Boya để không lộ đáp án; nút Gợi ý hiện ghi chú hoặc chữ cái đầu của pinyin), và Nghe → nghĩa.
  - Chế độ Trộn chia 50/30/20; thẻ có `reps ≤ 1` luôn hỏi Chữ → nghĩa. `rt` chỉ đo ở kiểu Chữ → nghĩa.
- **Câu ví dụ & các lựa chọn ở mặt sau** (12/2026, người dùng thấy câu ví dụ không nổi bật và muốn đọc lại cả 4 phương án): `#fc-ex` nằm ngay dưới nghĩa (chữ to, viền màu chính). Câu hỏi 4 phương án (`OPTS_BACK_Q`: pick, mchz, lchz, mcloze, colloc; không gồm `tone`) có khối `#fc-opts` "📋 Các lựa chọn" (`optsBackHTML`; `<details>`: trả lời đúng thì thu một dòng, sai thì mở sẵn): mọi phương án kèm chữ + pinyin + nghĩa (dạng `pick` lấy từ gốc qua `it.optHz`), đánh dấu ✓ đáp án / ✗ bạn chọn / cùng nghĩa; khi có khối này thì không hiện `#fc-wrong` (`it.optsShown`).
- **↶ Hoàn tác** (nút `#btn-undo` cạnh số thẻ, phím Z; `rate` → `rateNow`, `undoRate`): lùi đúng một thẻ vừa chấm, mở lại mặt sau để chấm lại. `rate` chụp giá trị thô của `UNDO_KEYS` + phiên + `days`/`streak` + trận đấu (`HNGame.snap/restore`); key lịch ôn đã bị nơi khác sửa thêm thì không hoàn tác. **Thêm nguồn thẻ có key mới thì thêm vào `UNDO_KEYS`.** Thẻ cuối phiên (đã sang màn kết quả) không hoàn tác được.
- **Từ đã chín** (`RIPE_IV` = 21): ngưỡng "chậm" ×1,7 và đúng mà chậm vẫn gợi ý Nhớ (chỉ ghi "hơi lâu"), để `ef` không tụt dần.
- **Mặt sau thẻ** (gọn lại 12/2026, trước đó phải cuộn mới tới nút chấm): chọn/gõ sai thì lựa chọn sai (kèm pinyin + nghĩa nếu là từ có thật) hiện ở đầu mặt sau, ngay dưới nghĩa đáp án (`#fc-wrong`); dòng kết quả `#fc-res` nằm trong thanh chấm `#rate-bar` (ngay trên 4 nút; nút "Từ tôi gõ cũng đúng nghĩa" bắt sự kiện riêng ở đó); trên máy tính thanh chấm `position: sticky` ở đáy khung nhìn, nút được gợi ý có nhãn "Enter". Khối Cùng nghĩa / Từng nhầm là `<details class="fold">` một dòng, chỉ tự mở khi trả lời sai (Từng nhầm chỉ mở khi vừa chọn nhầm đúng từ đó và đưa từ đó lên trước); Ảnh · Nét viết · quy tắc Hán Việt · Ghi chú gom trong `.fc-tools`; **không hiện ảnh Wikimedia** (`barHTML(hz, {photo: false})`, người dùng thấy ảnh làm thẻ dài phải cuộn), vẫn còn emoji và nút 🖼️ mở ảnh ở tab mới; **riêng ảnh người dùng tự vẽ bằng AI thì hiện** (`#fc-img` ngay dưới nghĩa, tối đa 200×150, thay cho emoji; `HocVisual.aiPhoto/photoHTML` đọc `HOC_IMG_AI` trong `vocab_img_map.js`, sinh từ meta `"ai": true`). `settings.autoNext` (mặc định tắt): đúng và nhanh (gợi ý ≥ Nhớ) thì tự chấm sau 1,5 giây (`startAuto`/`cancelAuto`, chạm thẻ hoặc bấm phím để dừng). `cleanHz` bỏ ký hiệu chú thích ※/＊ của Boya; cặp nhầm chỉ ghi khi từ nhầm là từ có thật (`isRealWord`, tránh chữ ghép nhầm kiểu 从到); nghĩa bắt đầu bằng "…" hiện "(…)" mờ (`viHTML`). Mỗi chữ có `data-zizu`, kèm `HocExtra.badgesHTML` (cụm kết hợp, trái nghĩa, đa âm, Hán Việt lệch nghĩa, ly hợp, lượng từ), khối **"🔀 Bạn từng nhầm với…"** (khi `HocSRS.getConfused` có dữ liệu) và khung ghi chú gợi nhớ (`HocNotes`).
- **Phân tầng tần suất (`settings.freqTier`):** từ HSK 5–6 không xuất hiện trong `HOC_EXTRA.freq` chỉ ôn dạng nhận diện nhẹ (`pick`/`tf`) kèm nhãn `văn viết ít gặp`.
- **Dạng `colloc` (từ 14 ngày):** chọn từ ghép thành cụm kết hợp tự nhiên (`HocExtra.collocQuestion`; phương án nhiễu do `collocPool` chọn: chung chữ / nghĩa gần / cùng cấp ±1, `isPhrase` loại cụm có thật); mặt sau hiện cụm vừa hỏi ngay dưới nghĩa (`#fc-col`) và ưu tiên câu truyện chứa cả cụm (`phraseExample`), bật/tắt được trong `qtOff`.
- **Kiểu ôn theo ngày** (`settings.dayTheme`, mặc định bật; người dùng thấy ngày nào cũng ôn một kiểu, 12/2026): `WEEK_THEME` theo thứ (CN → T7: `mix` Trộn, `listen` Nghe, `sent` Ôn bằng câu, `rev` Nghĩa → chữ, `cf` Phân biệt, `cluster` Theo chùm, `story` Truyện); `themeInfo()` tự đổi khi không dùng được (không có giọng đọc → `rev`, không có cặp nhầm → `cluster`); dòng `#review-theme` ở bước 1 có ô "Đổi hôm nay" (lưu `days[k].theme`). Kiểu ôn thiên lệch dạng câu hỏi trong `pickActive`/`pickMode`, không đổi SRS.
- **🧩 Ôn bằng câu** (`settings.sentShare` 0 / 0,2 / 0,4; kiểu `sent` ≥ 0,6, `story` ≥ 0,35): `buildSentItems` gom 2–4 thẻ từ đã chín (`iv ≥ SS_MIN_IV` = 3) vào một câu trong `doc_sents.js` (6–40 chữ, chỉ bài đã đọc hoặc bài lẻ); mặt trước là câu (chạm từ = "chưa chắc"), chọn 1 trong 3 bản dịch; mặt sau có từng từ kèm ✓ nhớ / ✗ chưa chắc. Chấm: từ chắc ghi SRS bằng `rateGroup` theo mức chọn, từ chưa chắc (hoặc cả câu khi sai) được đưa lại hàng đợi thành thẻ từ riêng. `mixQueue` rải đều thẻ câu, không tách chùm.
- **🔀 Bài phân biệt** (kiểu `cf`, nút ở `#confuse-box` / dòng kiểu ôn): `cfItems` dựng 2 câu cho mỗi cặp nhầm (câu che từ, chọn giữa hai từ), mặt sau so sánh nghĩa + câu ví dụ; đúng ngay lần đầu thì `HocSRS.easeConfusion`, sai thì ghi nhầm thêm và hỏi lại. Không ghi SRS từ.
- **🌳 Ôn theo chùm** (`settings.cluster` hoặc kiểu `cluster`): `clusterize` xếp liền các từ đến hạn có chung chữ (bỏ hậu tố/hư từ `CL_SKIP`: 子儿们的了…, tối đa 6 từ/chùm), thẻ có nhãn `🌳 chữ · i/n`, mặt sau có khối `#fc-cl` liệt kê cả chùm.
- **Từ cứng đầu & cặp hay nhầm:** từ có `max(lapses, wrong) ≥ 4` (gộp theo chữ Hán) vào khối "🧠 Từ cứng đầu", mặt sau thẻ trong phiên ôn có thêm thanh **"🔄 Đổi góc học"** (mở Nét viết/tách bộ, lưu câu hiện tại vào Câu của tôi). Khi chọn/gõ nhầm sang từ Hán khác (không phải từ cùng nghĩa), `HocSRS.recordConfusion` ghi nhận vào `hoc_confuse_v1`; cặp nhầm ≥ 2 lần hiện ở khối `#confuse-box` kèm nút luyện riêng.
  - Nút "Luyện riêng" mở phiên luyện thêm, **không ghi** vào SRS hay bộ đếm ngày.
  - Thẻ ôn thường của từ cứng đầu có nhãn 🧠.
- **Giới hạn:** XP/streak của HSK 3.0 (`hsk_wl_gamify_data_v2`) không được cộng khi ôn ở đây. Nếu tab trang gốc đang mở cùng lúc thì tab đó có thể ghi đè lên.

## Trò chơi khi ôn (`hom_nay/game.js`, `album/`)

Người dùng thấy ôn chỉ có chữ nên nhàm chán (12/2026). Nguyên tắc: trò chơi chỉ là **lớp hiển thị, không đổi mức chấm hay lịch SRS**.

- **⚔️ Đấu trùm** (`settings.boss`, mặc định bật; không chạy ở phiên luyện riêng): thanh `#boss-bar` trên thẻ. `bossAnswer(it, ok)` trong `hom_nay.js` được gọi từ `showActiveRes` (có `it.res`) và `rate` (thẻ lật: Khó trở lên = đúng); mỗi thẻ tính một lần (`it.bossOk`), sửa sai → đúng thì hoàn lại (`it.bossUndo`). Sát thương 10/12/15/20 theo chuỗi đúng (1/3/5/8), câu hỏi lại 10; 5 tim; hết tim thì trùm hồi 30% máu và hồi đủ tim (không dừng phiên). 12 trùm `BOSSES` (**giữ thứ tự**: ảnh `boss/<i>.webp`, `kills` lưu theo số thứ tự), máu `400 + 20i` (~20–25 câu đúng/trùm; bản lưu cũ không có `boss.m` được đổi theo tỉ lệ), trùm chưa hạ giữ máu cho phiên sau.
  - **🎯 Điểm yếu** (`WEAK`, theo thứ tự `BOSSES`): đúng dạng câu / loại thẻ trùm sợ thì ×2; `bossInfo(it)` trong `hom_nay.js` cho biết dạng câu, iv, số lần quên, số ngày quá hạn; dạng nào người học đã tắt hết (`bossCan`) thì trùm chuyển sang sợ "từ bạn từng quên".
  - **🛡️ Lính** (`fight.min`, chỉ trong phiên): từ trả lời sai đứng cạnh trùm; nhớ lại đúng thì đánh 25. Khi đang hỏi chính từ đó, lính hiện "？" để không lộ đáp án (`HNGame.card(it, đã lật)` phải được gọi khi hiện và khi lật thẻ).
  - **✨ Chiêu** (`skill`, phím Q/W/E): cứ 5 câu đúng liên tiếp được 1 lượt (giữ tối đa 3): đòn mạnh 40 / hồi 2 tim / khiên đỡ một lần sai. **Không thêm chiêu giúp trả lời** (bỏ bớt đáp án…) vì làm sai mức chấm.
- **📜 Truyện "Những trang nhật ký bị xé"** (`tale_data.js`, viết tay, 24 cảnh × 5 câu, ~HSK 4–5; khối `#tale-box`): cảnh 1 mở sẵn, mỗi trùm bị hạ mở một cảnh. Thám tử báo gấm 南星 × thợ sửa sách cáo tai to 苏苏 ở 镜湖镇; người xé nhật ký là chính tác giả 兰心 (cò trắng), 木爷爷 = 阿舟. Cảnh cuối mở sẵn vụ sau (tiếng chuông trên đảo giữa hồ): viết tiếp thì nối vào cuối mảng `s`. Tranh: `tools/comics/panels_trum.json` → `gen_comics.py trum --sd --width 640 --height 368` → `build_trum.py`. Người dùng muốn cuối tuần là ngày bình thường, **không làm trùm / nhiệm vụ riêng cho cuối tuần**.
- **🕵️ Hồ sơ vụ án** (`#case-box`, `case_data.js` viết tay, 4 vụ × 7 manh mối, ~HSK 4, thế giới Lục Lâm, nghi phạm mới, không lộ truyện dài): mỗi ngày mở 1 manh mối khi `clueReady()` (xong bước ôn / ≥ 20 lượt / không có thẻ đến hạn). Đủ 7 thì chọn người + manh mối chứng minh (`ans`, `keys` tính từ 0). Thêm vụ mới: nối vào cuối `HN_CASES`; mỗi người vô can phải có manh mối loại trừ (`out`). Pinyin do `HocLookup` tính, chữ đa âm sai thì thêm vào `PY_FIX`.
- **🖼️ Album** (`album/`): đọc `hsk_lotrinh_v1.srs`; `UNIT_SIZE`, id phải khớp `hsk_lotrinh.js`. Hình: ảnh AI → emoji → Wikimedia → chữ. Thẻ vừa lên mốc do `HNGame.cardMoved` ghi khi ôn. URL `?w=<id>`, `?level=N`.
- **Key** `hoc_game_v1` = `{v, boss{i,hp,hearts,m,sp,sh,at}, tale{n: số cảnh mở thêm, r: số cảnh đã đọc}, kills{i:n}, best, cases{id:{open[ngày], tries, done, at}}, up{id:{s,at}}}` (đồng bộ).

## Tra từ trong bài khóa (`boya_learning`)

- **Thao tác:** ở chế độ Bài khóa, bấm vào chữ Hán để mở khung tra (công tắc "🔍 Chạm để tra", lưu trong `boya_learning_settings_v1`; khi tắt thì bấm chữ để nghe như cũ).
- **Cách tìm từ:** lấy từ dài nhất trong `HOC_DICT.w` hoặc trong bảng từ của bài có chứa chữ được bấm. Cùng độ dài thì ưu tiên từ của bài. Có mục "Cách tách khác" để chuyển, và phân tích từng chữ.
- **Thêm vào ôn tập:** nút "＋ Thêm vào Từ của tôi" (`HocMyWords.add`, `ex` = câu chứa từ). Nút này có trong khung tra; giao diện là khung nổi trên máy tính, bottom sheet trên điện thoại.
- **Phối hợp với tính năng cũ:** chữ đang bị "Che từ vựng" thì chỉ mở ô che, không tra. Đang đọc tính giờ vẫn tra được.

## Đọc thêm (`doc_them/`)

- **Nội dung** (sáng tác mới; quy cách trong `BRIEF.md` và `BRIEF_MORE.md`): 447 bài, khoảng 356.000 chữ Hán.
  - 135 bài đọc (`kind:"article"`): HSK 1–2 mỗi cấp 5 bài, HSK 3: 15, HSK 4: 50, HSK 5: 45, HSK 6: 15. Phần lớn là truyện ngắn, vì người dùng thích truyện; trong đó 40 truyện ngắn furry độc lập (`f4-01..20`, `f5-01..20`; 06–08 ở `furry_hsk4b/5b.json`, 09–11 ở `furry_hsk4c/5c.json`, 12–14 ở `furry_hsk4d/5d.json`, 15–20 ở `furry_hsk4e/5e.json`; quy cách ở `BRIEF_FURRY.md`).
  - 19 bộ truyện dài, 232 chương (`kind:"series"`, có các trường `series`, `series_title(_vi)`, `chapter`):
    - s1 一碗汤的距离 (HSK 4, 12 chương);
    - s2 十一点的钟声, trinh thám (HSK 5, 15 chương);
    - s3 等一盏灯, tình cảm đô thị (HSK 4→5, 15 chương);
    - s4 隔着一千三百年, xuyên không thời Đường (HSK 4, 12 chương);
    - s5 街角的小咖啡馆 (HSK 3, 10 chương);
    - s6 失物招领处的狐狸, truyện furry (thế giới động vật nhân hóa), ấm áp + bí ẩn (HSK 4, 12 chương, dàn ý ở `BRIEF_S6.md`);
    - s7 寻找月亮湖, furry phiêu lưu sa mạc, cùng thế giới với s6 (HSK 4, 12 chương, `BRIEF_S7.md`);
    - s8 星之泪失窃案, furry trinh thám (không án mạng, manh mối cài sẵn theo bảng trong `BRIEF_S8.md`), cùng thế giới (HSK 4, 12 chương);
    - s9 消失的夜莺, vụ án thứ hai của thám tử 夜白 (HSK 5, 12 chương, `BRIEF_S9.md`);
    - s10 十年后的情书, vụ án thứ ba của 夜白, trinh thám + tình cảm (夜白×白霜, 阿栗×刺刺) (HSK 4, 12 chương, `BRIEF_S10.md`);
    - s11 北极星号上的戒指, vụ án thứ tư của 夜白: trộm nhẫn trên tàu đêm bị kẹt tuyết, 夜白 ra mắt gia đình 白霜 (HSK 4, 12 chương, `BRIEF_S11.md`);
    - s12 潮汐书店, furry bí ẩn + tình cảm, nhân vật mới ở thị trấn biển 蓝湾镇 (HSK 5, 12 chương, `BRIEF_S12.md`);
    - s13 雾山旅馆的幽灵, vụ án thứ năm của 夜白: "bóng ma" ở lữ quán 云栖旅馆 làng 雾山村, 夜白 cầu hôn 白霜 trên cầu 千灯桥 (HSK 5, 12 chương, `BRIEF_S13.md`);
    - s14 山城夜市的纸鹤, furry tình cảm + bí ẩn nhẹ, nhân vật mới ở chợ đêm thành phố núi 山城 (朵朵 × 熊石) (HSK 4, 12 chương, `BRIEF_S14.md`);
    - s15 婚礼前的魔术, vụ án thứ sáu của 夜白: trâm bạc nhà họ Bạch biến mất trong tuần chuẩn bị đám cưới, 夜白 gặp lại bố là ảo thuật gia 夜影, 鹿鸣 × 凌风 (HSK 5, 12 chương, `BRIEF_S15.md`);
    - s16 寄给春天的信, furry tình cảm + bí ẩn nhẹ ở thị trấn tuyết 雪松镇: thư không địa chỉ "寄给春天" (小满 × 灰岩, 鹿奶奶) (HSK 4, 12 chương, `BRIEF_S16.md`);
    - s17 紫云谷的配方, vụ án thứ bảy của 夜白: tuần trăng mật ở thung lũng oải hương 紫云谷, cuốn 《香谱》 của bà chồn hôi 香婆婆 (mất khứu giác) bị đánh tráo, 鹿鸣 × 凌风 (HSK 5, 12 chương, `BRIEF_S17.md`);
    - s18 麦香镇的老面, furry trinh thám nhỏ + tình cảm "từ đối thủ thành người yêu" ở trấn lúa mì 麦香镇: hũ bột cái 80 năm bị lấy trộm (麦穗 hamster × 金鬃 sư tử) (HSK 4, 12 chương, `BRIEF_S18.md`);
    - s19 流星雨之夜, vụ án thứ tám của 夜白: đá thiên thạch sắt 望星石 biến mất khỏi tủ kính khóa trong giờ cả núi 望星岭 tắt đèn ngắm sao, chứng cứ ngoại phạm bằng ảnh có sao Kim, 凌风 cầu hôn 鹿鸣 dưới mưa sao băng (HSK 5, 12 chương, `BRIEF_S19.md`).
  - Người dùng thích nhất truyện furry trinh thám + tình cảm: viết thêm thì ưu tiên thể loại này. Bộ truyện được sắp theo số (`s10` sau `s9`) trong `build_doc_them.py`.
  - 30 hội thoại (`kind:"dialogue"`): mỗi đoạn có dạng "Tên：lời", kèm `speakers`, `scene_vi`.
  - 50 thành ngữ (`kind:"chengyu"`, có `idiom{hz,py,hv,meaning,usage,examples}`).
  - 14 đề luyện đọc (`exams`): 8 đề HSK 4, 6 đề HSK 5. Mỗi đề gồm 选词填空 5 câu, 排列顺序 5 câu, 阅读理解 6 câu.
- **Dữ liệu tách nhỏ** (từ 11/2026, trước đó là một file `doc_data.js` ~5,5MB): trang nạp `doc_index.js` + `doc_exams.js`; `LIB` = `DOC_INDEX` (không có nội dung). Mở bài thì `libDoc(t, cb)` → `ensureText(t)` nạp `texts/<t.g>.js` (gán vào `window.DOC_TEXTS`) rồi gắn nội dung vào đối tượng bài. **Mọi chỗ mở bài thư viện phải đi qua `libDoc`**, không gọi thẳng `docFromLib`. "% từ đã biết" ở thư viện tính từ `w` của mục lục (`segCache` dựng sẵn), không cần nội dung.
- **5 tab:**
  - **Thư viện:** lọc theo loại (Bài đọc / Truyện dài / Hội thoại / Thành ngữ), theo cấp và theo ô tìm kiếm.
    - Truyện dài hiện thành thẻ từng bộ, có tiến độ, nút "Đọc tiếp chương k" và nút chuyển chương trước/sau.
    - Hội thoại hiện tên người nói tô màu theo vai; có chế độ "🎤 Tôi đóng vai" (che lượt của người học, chờ người học tự nói).
    - Thành ngữ có khối đầu bài, mỗi chữ có `data-zizu`.
  - **📝 Luyện thi HSK:** làm đề, bấm giờ tùy chọn, chấm điểm từng phần, xem lời giải; kết quả lưu ở `doc_them_v1.exams[id]`. URL `?exam=e4-01`.
  - **Bài của tôi:** dán văn bản bất kỳ; pinyin sinh bằng `HocLookup.pinyinOf`.
  - **🌍 Thế giới Lục Lâm** (`renderWorld`, dữ liệu `world_data.js` nạp lười): dòng thời gian các bộ furry s6+ (tiến độ, giới thiệu; tóm tắt có lời giải chỉ hiện khi đọc hết bộ), thẻ nhân vật (tên + pinyin + Hán Việt, loài, giới thiệu, từ tính cách bấm để nghe, câu nói đặc trưng, các bộ xuất hiện) lọc theo nhóm/nơi, địa danh. **Chống lộ tình tiết:** nhân vật/địa danh chỉ hiện khi đã đọc (`done`) chương `first`; `facts[].after`, `quote.from` cũng vậy; ô "Hiện tất cả" = `settings.worldAll`. Giới thiệu (`hook_vi`) của vụ án Dạ Bạch (bộ có "Dạ Bạch" trong `kind_vi`) chỉ hiện khi đã đọc hết vụ liền trước, vì giới thiệu vụ sau hay lộ chuyện tình của vụ trước. Viết thêm bộ furry mới thì bổ sung `world/world.json`.
  - **Bài khóa đã học:** các bài trong `boya_learning_progress_v2.lessons`. `boya_data.js` chỉ nạp khi mở tab; chữ và pinyin lấy từ `chinese_html` bằng DOMParser. Bài nào số đoạn khác số bản dịch thì bản dịch được chia theo tỉ lệ độ dài.
- **Trình đọc chung:**
  - Pinyin ba nấc (`settings.py` + `settings.pyNew`: tất cả → chỉ trên từ chưa học → tắt; "chỉ từ chưa học" ẩn `rt` của chữ không có `.nw`, bật sau khi `markNew` tô xong), cỡ chữ, tô từ chưa học, dịch (tắt / từng đoạn / tất cả), chạm để tra (`HocLookup.attach`; khung tra có "🇻🇳 Dịch câu này" = `sentenceVi`: tách câu đoạn Trung và bản dịch, số câu bằng nhau thì ghép theo thứ tự, không ghép được thì không hiện).
  - **📜 Chuyện kỳ trước** (`renderRecap`, khối `#doc-recap`): ở chương k ≥ 2 của truyện dài, hiện tóm tắt chương k−1 (nút xem cả 1..k−1) + "🔎 Manh mối đã biết" gộp `clues` các chương trước; nhắc "bạn đọc chương trước cách đây N ngày". Tóm tắt chạm để tra được; pinyin của tóm tắt do build tính sẵn (`recap.py`). Chỉ mở sẵn khi chưa đọc chương trước hoặc đọc cách đây ≥ 3 ngày (`RECAP_GAP`), đọc liền mạch thì thu gọn; tự mở/đóng thì nhớ cho bài đó trong phiên (`recapUser`). Viết bộ truyện mới thì **phải viết thêm `recap/sN.json`** (build báo `!!` nếu thiếu).
  - **Từ đang ôn** (`reviewing` dựng trong `buildKnown`: từ có thẻ SRS ở bất kỳ nguồn nào với `iv < REVIEW_IV` = 21 ngày): chữ có class `.rv` (nền xanh nhạt khi reader có `.rv-on`, `settings.rv`); dòng `#doc-rv` "🔁 Bài này có N từ bạn đang ôn · M từ đến hạn hôm nay" liệt kê từ (đến hạn có ⏰), chạm một từ để nháy mọi chỗ nó xuất hiện. Chỉ hiển thị, không ghi SRS.
  - Nghe cả bài hoặc từng đoạn, "Nhại" từng câu.
  - Đọc tính giờ, đếm chữ/phút chỉ tính chữ Hán.
- **Lịch đọc lại** (quy tắc chung, `hom_nay` dùng y hệt):
  - `read[id].rr` là mảng mốc mỗi lần đọc xong, tối đa 1 mốc/ngày, lọc trùng ngày khi đọc. Mốc được ghi khi đánh dấu đã đọc, khi bấm "🔁 Đã đọc lại xong" hoặc khi xong một lượt đọc tính giờ. Bài cũ chưa có `rr` thì coi như `[at]`.
  - Hạn đọc lại: đọc 1 lần → +3 ngày; 2 lần → +7 ngày; từ lần 3 không nhắc nữa. Chỉ nhắc khi bài đang `done`.
- **Khối "✨ Dành cho bạn"** ở đầu Thư viện chỉ hiện Đọc tiếp + Đọc lại hôm nay; phần còn lại nằm trong `<details id="fy-extra">` "Xem thêm gợi ý": Vừa sức (3 bài chưa đọc biết 90–95% từ, ưu tiên truyện), 🎯 Đọc ôn từ đến hạn (bài chứa nhiều từ `due`), Từ bạn hay tra, 🔥 Top từ hay gặp trong truyện chưa học (kèm nút học nhanh bằng `HocActive`).
- **Bố cục** (gọn lại 12/2026, trước đó phải cuộn rất xa mới tới danh sách bài / câu đầu tiên):
  - Thư viện: tóm tắt một dòng (`#lib-summary`); khối Truyện tranh thu gọn mặc định (`settings.cmOpen2`, summary có ảnh nhỏ); ô sắp xếp `#lib-sort` (`settings.libSort`: `fit` Hợp trình độ mặc định · `known` biết nhiều từ nhất · `unread` · `level`, `sortUnits`). `fit`: truyện dài đang đọc dở → cùng cấp trình độ → cao hơn 1 → thấp hơn 1 → xa hơn, bài đã đọc hết xuống cuối; trong cùng nhóm truyện dài → truyện ngắn → bài đọc → hội thoại → thành ngữ. Trình độ `learnerLevel()` = max(cấp có thẻ ở `hsk_lotrinh`, quyển Boya đã học `BOOK_LV`, cấp cao nhất đã đọc xong); chip cấp đó có ⭐.
  - Trình đọc: thanh công cụ chỉ còn Pinyin · Dịch · Tra · Nghe + menu "Aa Tùy chọn" (`<details id="tb-more">`, `#tb-menu`: cỡ chữ, từ mới, truyện tranh, nhập vai, giọng, tốc độ, tính giờ; bài hội thoại thì nút Nhập vai ra thanh chính). Ba khối từ vựng gộp thành thẻ "Từ vựng bài này" (`#doc-vocab`, tab `#vb-tabs`: 🧠 chưa học `#doc-active` · 📌 ngoài cấp `#doc-beyond` · 🔁 đang ôn `#doc-rv`; `renderVocabTabs`, `vbTab` mặc định mở tab chưa học, chạm lại tab để thu gọn). Đã bỏ thanh chuyển chương ở đầu bài (`#doc-sernav` luôn ẩn). Nút từng đoạn 🔊/Nhại chỉ hiện khi rê chuột, trên điện thoại bấm "⋯" (`.pt-more`, `.para.tools-on`); "Dịch" vẫn luôn hiện ở chế độ dịch từng đoạn.
  - Cuối bài là thẻ "🏁 Hết chương/bài" (`renderEnd`): xác nhận Nhớ từ đến hạn → trạng thái → nút lớn "▶ Chương k: …"/"Bài tiếp" (bấm là tự đánh dấu đã đọc) → "Chỉ đánh dấu đã đọc", "Đã đọc lại xong", Danh sách bài, ◀ Chương trước, Bỏ đánh dấu. **Tự đánh dấu đã đọc** (`autoMarkCheck`) khi cuối bài hiện ra và đã ở trong bài ≥ 40% thời gian đọc ước tính (tối thiểu 45 giây), không áp dụng khi đang tính giờ. Mở từ `hom_nay` (`docLink` thêm `&from=hom_nay`) thì thẻ có "Buổi học hôm nay: đã đọc n/N bài" (`hom_nay_v1.settings.readGoal`) và nút quay về.
- **Nối đọc truyện → SRS (`#doc-srs-confirm`):** theo dõi các từ đang đến hạn (`HocSRS.dueMap()`) có trong bài nhưng người học **không bấm tra** (`onLookup`); ở cuối bài hiện checkbox cho phép đánh dấu Nhớ hàng loạt (rating 3 + fuzzing).
- **"% từ đã biết":** so với chữ Hán của mọi thẻ SRS và "Từ của tôi". Thẻ Boya được đổi id sang chữ Hán qua `luyen_tap/lt_data.js`.
- **URL:** `?id=h3-02`, `?mine=<id>`, `?boya=tc1_bai1&r=0`.
- **Key lưu:** `doc_them_v1` = `{settings (… rv, worldAll, libSort, cmOpen2), mine[], read{id:{done, at, quiz, cpm[]}}}`, được đồng bộ. Tóm tắt ghi qua `HocProgress("doc_them")`. Hàm cho test để lộ ở `window.__DT`.
- **Thêm bài mới:** viết theo `tools/doc_them_src/BRIEF.md` vào `hskN.json`, rồi chạy `build_doc_them.py`.

## Luyện tập (`luyen_tap/`)

- **Hai dạng bài** (theo yêu cầu người dùng: luyện nhớ bằng cách tự viết ra, không chỉ chọn đáp án):
  - **Sắp xếp câu:** đọc nghĩa tiếng Việt, bấm các mảnh để ghép thành câu tiếng Trung. Có tùy chọn thêm 2 mảnh gây nhiễu.
  - **Nghe – viết từ / câu:** nghe TTS rồi gõ chữ Hán bằng bộ gõ của máy. Enter đang soạn chữ (`isComposing`) không bị tính là nộp bài.
- **Nghe với câu truyện** (3 dạng, `STORY_TYPES`; nút "🎧 Chỉ luyện nghe" chạy riêng ba dạng này): `dstory` chép chính tả, `tfsent` nghe rồi chọn Đúng/Sai cho câu dịch, `lchoose` nghe rồi chọn nghĩa trong 3 câu dịch. Câu lấy từ `doc_them/doc_sents.js` (nạp lười, `storyCands`): câu chứa từ trong Nguồn từ, độ dài theo `settings.slen`, ưu tiên bài đã đọc (+1,5 điểm), không lấy truyện dài chưa đọc. Nghĩa sai = bản dịch câu khác có cùng từ khóa (`otherMeanings`). Key `t:<câu>`.
- **Nguồn từ:** chỉ lấy từ đã học, bằng cách đọc thẻ SRS của các trang khác (không ghi vào đó):
  - `hsk_lotrinh_v1.srs` (id `cấp-chữ`);
  - `boya_learning_progress_v2.srs` và `boya_tv_srs` (id `tc1_3_5`);
  - `hsk_wl_srs_v3` (id `L1-0001`, thẻ tự chứa hz/py/vi).
  - Câu ví dụ ngữ pháp Boya thuộc về bài (`L:tc1_3`) và được dùng khi đã học ít nhất 1 từ của bài.
  - Chưa học gì thì dùng chế độ "Luyện tự do" theo cấp HSK.
- **Dữ liệu câu:** mỗi câu là `[chủ, "mảnh|mảnh", pinyin, nghĩa]`. Mảnh được tách sẵn: theo ranh giới từ của pinyin nếu pinyin viết theo từ, không thì dùng jieba. Dấu câu đóng dính vào mảnh trước.
  - `lt_data_wl.js` (khoảng 1,8MB) chỉ nạp khi có thẻ HSK 3.0.
- **Chọn câu:** ưu tiên từ đến hạn ôn, hay quên (`lapses`/`wrong`), nhận diện chậm (`rt`) và câu từng sai ở trang này.
- **Trong phiên:** câu sai được hỏi lại một lần ở cuối phiên; điểm tính theo lần đầu. Dùng gợi ý thì không tính là đúng. Nút "Tôi đúng" dùng khi người học xếp hoặc viết theo cách khác cũng đúng.
- **Key lưu:** `luyen_tap_v1` = `{settings, items{key:{w,c,t}}, types, days, games}`, được đồng bộ qua `sync.js`. Tóm tắt ghi qua `HocProgress("luyen_tap")`. Trang chủ có link trong mục "Công cụ bổ trợ".
- **Trò chơi (15 trò, chuyển từ `tuvung`, viết lại theo API mới):** mỗi trò là một file `luyen_tap/games/<id>.js`, tự đăng ký vào `window.LT_GAMES`. Khung (`openGame`/`finishGame` trong `luyen_tap.js`) truyền vào `ctx` gồm: từ đã học theo "Nguồn từ", câu ví dụ, `ctx.data` = `lt_games_data.js`, TTS, các hàm hẹn giờ tự hủy, `finish()`. Khung hiện màn kết quả chuẩn, lưu kỷ lục ở `S.games[id] = {plays, best, last}`. Đặc tả nằm trong `games/README.md`.
  - Trò dùng từ đã học: match, tf, scramble, hunter, falling, cloze, boss, wordle, wordsearch, chain (chain thêm `word_chain` khi cần).
  - Trò dùng dữ liệu viết sẵn (`ownData`): synonyms, clusters ("Ôn theo chùm gốc chữ", dùng `HOC_EXTRA.clusters` 18 chùm), antonyms, collocation, radicals.
  - **`synonyms` = "Phân biệt từ dễ nhầm":** dùng `LT_GAMES_DATA.confusables`, gồm 68 nhóm từ dễ nhầm HSK 4–6 (cặp hoặc bộ ba), tự viết.
    - Cấu trúc mỗi nhóm: `{id, level, words:[{hz,py,hv,mean}], explain, items:[{sentence có "＿＿", answer, py, vi, why}]}`.
    - Trò có chọn cấp và số câu; câu sai được hỏi lại; có nút "📖 Xem phân biệt" và chế độ "📚 Xem danh sách" (tìm theo chữ, pinyin hoặc Hán Việt).
    - Muốn thêm nhóm thì sửa thẳng `lt_games_data.js`; file này viết tay, không sinh tự động.
  - Trò chơi không ghi vào SRS. Thêm trò mới: tạo file theo README rồi thêm thẻ `<script>` vào `luyen_tap.html`.
- **Test:** `window.__LT` để lộ `buildPool`, `sentencesFor`, `buildItems`, `startSession`, `openGame`, `gameList`, `state`, `session`.

## Luyện ngữ pháp (`ngu_phap/`)

- Người dùng tự thấy "chưa giỏi ngữ pháp" và muốn nhiều bài tập (12/2026). Trang độc lập, link ở mục "Công cụ bổ trợ" của trang chủ (huy hiệu = số điểm đến hạn).
- **Dữ liệu** `NP_DATA = {cats, points[]}`; mỗi điểm `{id, level, cat, title, pattern (ngăn bằng " · "), explain, points[], mistakes[{wrong,right,why}], examples[{zh,vi,py}], ex[]}`; 12 nhóm trong `CATS` của `build_ngu_phap.py`.
- **5 dạng bài** (mỗi bài có `vi`, `why`, `full`, `py`): `choose` (1 hoặc 2 chỗ trống `＿＿`, phương án cặp dạng `A…B`), `order` (mảnh theo đúng thứ tự, `alt` = câu đúng khác), `pos` (`{A}{B}{C}{D}` + `word`), `error` (chọn câu sai, `fix`), `trans` (dịch Việt → Trung bằng mảnh, `extra` = mảnh nhiễu). Mỗi điểm ≥ 3 choose, ≥ 2 order, ≥ 2 pos, ≥ 1 error, ≥ 1 trans.
- **Trang:** danh sách theo nhóm (lọc cấp/nhóm/tìm/chỉ điểm yếu, trạng thái Mới/Đến hạn/Cần luyện/Đang học/Đã vững), trang một điểm (cấu trúc, giải thích, lỗi hay mắc, ví dụ có 🔊, làm lại câu đã sai), "🎯 Luyện hôm nay" (`buildToday`: điểm đến hạn → điểm yếu → 1–2 điểm mới theo cấp đang lọc → điểm đúng ít; mỗi điểm 2–4 câu, câu đang sai/chưa làm trước; điểm mới mở sẵn lý thuyết ở câu đầu). "🧩 Luyện theo dạng bài" (`startByType`: chỉ một dạng hoặc trộn, theo cấp đang lọc, tối đa 2 câu/điểm, câu sai/chưa làm trước). Câu sai hỏi lại cuối buổi, điểm tính lần đầu. Phím 1–4 / A–D, Enter, Backspace.
- **Lịch ôn theo điểm** (`applyResults`, cả khi thoát giữa chừng): tỉ lệ đúng ≥ 90% → Nhớ (đúng hết ≥ 4 câu → Dễ), ≥ 70% → Khó, < 70% → Quên; điểm chưa đến hạn mà làm tốt thì không đẩy lịch. `schedule()` SM-2 rút gọn + `HocSRS.fuzzIv`.
- **Key** `ngu_phap_v1` = `{settings{speak, py, n, lv, cat, weak}, pts{id: thẻ + n, ok}, items{"id:hash(full)": {t, c, w, at}}, days}` (đồng bộ). Tóm tắt `HocProgress("ngu_phap")` (`due` = số điểm đến hạn). URL `?p=<id>`, `?today=1` (`&n=<số câu>` ghi đè số câu buổi đó), thêm `&from=hom_nay` thì nút ← và màn kết quả dẫn về Buổi học hôm nay. Test: `window.__NP`.
- **Thêm điểm/bài:** viết theo `tools/ngu_phap_src/BRIEF.md` (file mới `np_*.json`, mỗi file 4 điểm), chạy `--check` rồi build.

## Lộ trình từ vựng HSK (`hsk_lotrinh/`)

Ứng dụng 1 trang, toàn bộ logic nằm trong một IIFE ở `hsk_lotrinh.js`, không phụ thuộc thư viện ngoài.

- **Dữ liệu:** `window.HSK_VOCAB = [[level, hanzi, pinyin, nghĩa, ví dụ, pinyin VD, dịch VD, hán việt], …]`, có 5.002 từ (HSK1 149, HSK2 150, HSK3 295, HSK4 600, HSK5 1295, HSK6 2513). Hán Việt được tách từ phần `[...]` trong cột phiên âm (chỉ có ở vài từ HSK4).
- **ID từ** = `"<level>-<hanzi>"` (duy nhất trong từng cấp). Có 106 từ trùng giữa các cấp, chúng được coi là từ riêng ở mỗi cấp. `cleanHanzi()` bỏ chú thích trong ngoặc (`（杯）子` → `杯子`) để phát âm, làm câu hỏi điền từ và chọn đáp án nhiễu.
- **Bố cục tab Lộ trình** (gọn lại 12/2026): "ⓘ Cách học của lộ trình" (`<details id="method-box">`, thu gọn) → kế hoạch hôm nay + thống kê 3 số (đã học / thuộc lâu / cần ôn) và link "📊 Xem thống kê" sang `thong_ke` (dòng phụ `#st-more`: % đúng, tốc độ nhận diện, số từ chậm; đã bỏ heatmap) → hàng chip cấp cuộn ngang → bảng cấp. Bước Ôn tập của kế hoạch khuyên ôn ở `hom_nay` (nút chính, gộp với Boya, không hỏi trùng), nút phụ "Chỉ ôn thẻ HSK". Mỗi chặng là `<details class="stage">`: chặng đã xong thu thành một dòng (✓ · x/5 bài · kiểm tra Y%), chặng đang học (`stage-cur`) và chặng kế tiếp mở sẵn, chặng xa hơn thu gọn; người học tự mở/đóng thì nhớ trong phiên (`stageOpen`). Bài/kiểm tra tiếp theo (`nextStep()`) có viền nổi và nút "▶ Học"/"▶ Làm" (`.node.next`); bài xong nền xanh kèm điểm (`.node-score`); bài khóa mờ hẳn. Thẻ Kiểm tra xếp lớp to ở đầu trang (`#placement-cta`) chỉ hiện khi chưa làm và chưa qua chặng 1 HSK 1; luôn có ở Cài đặt (`#placement-set`; nút `[data-pl="go|undo"]`). Tab Ôn tập: khối ôn + dự báo 7 ngày, rồi "Luyện thêm" gồm 4 thẻ bằng nhau (Đọc nhanh, Ôn từ hay sai, Trắc nghiệm nhanh, Luyện nghe); chip loại câu hỏi ôn tập chỉ còn ở Cài đặt.
- **Cấu trúc lộ trình:** Cấp → Chặng (5 bài + 1 bài kiểm tra chặng) → Bài. Số từ mỗi bài nằm trong `UNIT_SIZE` (HSK1–3: 10, HSK4: 15, HSK5–6: 20).
- **Điều kiện mở khóa:** qua bài khi đạt ≥ 70% (`PASS_UNIT`), qua chặng khi đạt ≥ 80% (`PASS_STAGE`), xong cấp trước mới mở cấp sau. Có thể mở khóa cấp thủ công (`S.unlocked`) hoặc bật chế độ tự do (`settings.free`).
- **Ba cách học một bài** (`settings.learnMode`, chọn ở hộp xem trước bài, màn Lọc nhanh hoặc tab Cài đặt; người dùng muốn giữ các cách cũ; `modeFor(u)` trả cách áp dụng cho từng bài):
  - **`active` · Học chủ động** (mặc định; `startActive`, `session.kind = "active"`): lọc từ đã biết → từng lượt 5 từ (`BATCH`): đoán nghĩa (`renderGuess`, ẩn Hán Việt nếu trùng nghĩa) rồi mới xem thẻ + móc nhớ (`hooksHTML`: bộ phận chữ, từ đã học cùng chữ, ghi chú `HocNotes`) → tự nhớ lại (`runRecall`, 1/3 câu là nghe, xen tối đa 2 từ của lượt trước, sai hỏi lại sau 2 câu) → chốt cả bài bằng `runQuiz` (`startFinal`), ≥ 70% là qua. Cuối bài có "Thử nhớ lại hết" (`renderRecallAll`).
    - **🔍 Phá án nghĩa của từ** (`settings.clues`, mặc định bật; `cluesOf`/`drawClues`/`openClue`): bước đoán nghĩa chỉ hiện chữ + 4 đáp án, người học tự mở từng manh mối (bộ phận chữ → câu truyện hoặc câu ví dụ → Hán Việt → ảnh AI/emoji). Đúng với 0 manh mối 3 sao, 1–2 manh mối 2 sao, từ 3 manh mối 1 sao; sao chỉ để vui, không lưu, không ảnh hưởng SRS. Phím Space mở manh mối. Tắt thì hiện mọi thứ cùng lúc như cũ.
    - **🧩 Khôi phục truyện** (`settings.restore`, mặc định bật; `buildRestore`, `restoreHTML`, `restoreAnswer`): Đọc trước dừng trước đoạn kết (`storyHead`, tối đa 3 câu cuối; `s.sealed`, chỉ khi bài chưa hoàn thành). Ở bước chốt, mỗi câu truyện do một từ "giữ", đúng từ đó thì rõ lại; từ sai hỏi lại tới khi đúng (`untilRight`), điểm vẫn tính lần đầu. Câu điền từ lấy từ câu truyện (`makeQuestion(…, ctx)`). `finishUnit` lưu xong mới mở đoạn kết (`renderStory` mode `end`) rồi hiện kết quả. `shared/active.js` có bản riêng của hai phần này cho Boya (khôi phục bài khóa, không có đoạn kết khóa).
    - Xong lượt nào thì `introduce()` từ của lượt đó ngay, nên thoát giữa chừng không mất; mở lại bài chỉ học từ chưa có thẻ.
    - `settings.recall`: `type` (gõ chữ Hán hoặc pinyin không dấu, `recallMatch`) hoặc `self` (tự chấm). Dùng gợi ý thì không tính là tự nhớ.
    - Bài chốt chỉ hỏi từ còn đang học (`iv < 7`); cả bài đều biết thì xong luôn. Chưa nhớ: `softFail` (10 phút; từ học hôm nay không cộng `lapses`).
  - **`classic` · Lật thẻ:** học thẻ → luyện tập 2 vòng (chọn nghĩa/pinyin → chọn chữ Hán/nghe chọn từ/điền từ vào câu). Engine trắc nghiệm dùng chung là `runQuiz()`.
  - **`story` · Học trong truyện** (12/2026, người dùng thấy Học chủ động chưa cuốn hút; mọi cấp; bài thiếu truyện (`hasTale`) tự dùng `active`; `startTale`, `session.kind = "tale"`): truyện của bài (`hsk_story_data.js`) hiện từng câu, gặp từ mới thì đoán nghĩa theo câu (`taleRead`/`taleReveal`, có nút "Từ này tôi biết từ trước" → `addKnown` slow). `buildTale` chia truyện thành 1–4 cảnh (~5 từ mới, chỉ phụ thuộc dữ liệu của bài; **sửa truyện hoặc `TALE_WORDS` thì chỗ đọc dở có thể lệch cảnh**). Hết cảnh có cửa (`taleGate`: điền từ vào câu truyện hoặc ghép chữ, sai hỏi lại đến khi đúng) rồi mới `introduce()` và mở cảnh sau; trước cảnh cuối có "🗝️ Chìa khóa" hỏi lại tối đa 8 từ cũ bằng câu ví dụ khác. Cuối cùng đọc lại cả truyện không pinyin (`taleReread`), chạm từ chưa nhớ → **`taleRecall`**: cất truyện, chỉ hiện nghĩa, tự nhớ ra từ (`runRecall` với `viOnly`, theo `settings.recall`; sai hỏi lại sau 2 câu). Điểm qua bài chỉ tính ở lượt này (đúng ngay lần đầu, không gợi ý; ≥ 70%), vì người dùng thấy học trong truyện nhớ từ kém hơn Học chủ động do đoán theo ngữ cảnh; cũng vì vậy đã bỏ ý định làm kiểu ôn trong truyện ở `hom_nay`. Chưa đạt thì "Luyện lại" chỉ hỏi từ còn sai. Nghỉ sau mỗi cảnh: `S.tale[unitKey] = {sc, done, re, rc (đã đọc xong, còn lượt tự nhớ lại), at}`.
- **Từ đã biết** (`KNOWN_IV` = 7 ngày):
  - **Nhận ra từ nguồn khác** (`otherKnown`, chỉ đọc): Boya (cần `luyen_tap/lt_data.js`, `loadOther()` nạp lười khi có thẻ Boya), HSK 3.0, Từ của tôi, cấp HSK khác. Ở màn Lọc nhanh, từ có `iv ≥ 7` được đánh dấu sẵn kèm nhãn nguồn.
  - **Kiểm chứng** (`runVerify`, `session.vf`): thấy chữ chọn nghĩa, 8 giây/câu. Đúng ≤ 4 giây → thẻ `iv` 14–30; đúng chậm hơn → `iv` 3–7 (`addKnown`, thẻ có `kn:1`); sai / không chắc → `S.scan` và chuyển sang học mới.
  - **Quét nhanh chặng** (`startScan`, nút ⚡ ở đầu chặng khi còn ≥ 5 từ chưa có thẻ): biết / hơi quen / chưa biết, lưu `S.scan[id] = {v: 0 chưa biết | 1 hơi quen, at}`, kiểm chứng các từ "biết". Không tính vào số từ mới trong ngày. Bài mà mọi từ đều `kn` hoặc `iv ≥ 7` được đánh dấu xong (`known:true`); vẫn phải làm kiểm tra chặng.
- **📖 Đọc trước, học sau** (`settings.preRead`, mặc định bật, áp dụng cho `active` và `classic`; công tắc ở Cài đặt và ô "Không đọc trước nữa"): bài còn từ chưa học thì trước khi học hiện `renderStory(u, st, "pre")`: truyện nhỏ của bài (`hsk_story_data.js` nạp lười), thiếu thì tối đa 6 câu ngắn trong `doc_them/doc_sents.js` phủ nhiều từ của bài nhất (`corpusStory`, không lấy truyện dài chưa đọc). Từ của bài tô vàng; chạm chữ bất kỳ để tra bằng `HocLookup.attach` (`attachStoryLookup`, mỗi câu là `.st-zh[data-lk-text][data-vi]`, khung tra có "Dịch câu này", ＋ Từ của tôi); nút hiện pinyin / bản dịch cả bài. Bước đoán nghĩa hiện câu truyện chứa từ (`storyGuessHTML`); màn kết quả bài có "📖 Đọc lại truyện" (`session.story`).
- **Nhớ lại trong ngày** (`settings.sameDay`, mặc định bật, áp dụng mọi cách học): `introduce()` ghi `S.fresh[id] = {at, s, u}`; lượt 1 sau 10 phút, lượt 2 từ 19 giờ (cách lúc học ≥ 2 giờ), qua ngày thì xóa. Nhớ đúng không đổi lịch SRS, chưa nhớ thì `softFail`. Thẻ đang đến hạn SRS không hỏi ở đây. Nút ở kế hoạch hôm nay, `?fresh=1`; `hom_nay.js` có bản chép `freshInfo()`/`hskFreshReady()`/`hskFreshDone()` và chạy lượt nhớ lại ngay tại trang (gộp với từ Boya / Đọc thêm của `shared/active.js`), sửa thì sửa cả hai.
- **Chọn loại câu hỏi trắc nghiệm** (`settings.qtLearn`, `settings.qtReview`, mặc định cả 5 loại `meaning/pinyin/hanzi/listen/cloze`):
  - `qtLearn` áp dụng cho luyện tập bài (vòng 1 lấy các loại dễ meaning/pinyin, vòng 2 lấy hanzi/listen/cloze, trong số loại được chọn; không còn loại nào thì dùng mọi loại được chọn) và kiểm tra chặng.
  - `qtReview` áp dụng cho "Ôn từ hay sai" và "Trắc nghiệm nhanh" ở tab Ôn tập. "Luyện nghe" luôn chỉ có câu nghe; ôn thẻ SRS vẫn theo "Chiều ôn tập" (`dir`).
  - Chip chọn (`qtChipsHTML`, phần tử `[data-qt="learn|review"]`) có ở tab Cài đặt, đầu khối trắc nghiệm của tab Ôn tập và thẻ cuối trước khi luyện tập; luôn giữ ít nhất 1 loại. Hàm: `qTypes(kind)`, `pickTypes(kind, prefer)`.
- **SRS:** SM-2 rút gọn trong `schedule(card, rating)`, với rating 1 Quên / 2 Khó / 3 Nhớ / 4 Dễ. Hạn ôn được làm tròn về đầu ngày. Trạng thái: `new` / `learning` / `familiar` (iv ≥ 7) / `mastered` (iv ≥ 21).
- **Đo tốc độ nhận diện:** `card.rt` (ms) là trung bình trượt (0,6 × cũ + 0,4 × mới), cập nhật khi ôn thẻ có mặt trước là chữ Hán và khi luyện Đọc nhanh. Từ có `rt ≥ SLOW_MS` (3000ms) thuộc nhóm "cần tăng tốc".
- **Đọc nhanh** (`startSpeed`): chọn 1 trong 2 nghĩa trong thời gian giới hạn, tốc độ tự điều chỉnh ±15% trong khoảng `SPEED_MIN`–`SPEED_MAX`. Kỷ lục lưu ở `S.speed.best` (chỉ tính khi độ chính xác ≥ 80%).
- **State (localStorage `hsk_lotrinh_v1`):** `{ settings, units, stages, unlocked, srs, days, speed, lastLevel, fresh, scan, tale, placement }`. `save()` đồng thời ghi tóm tắt cho trang chủ (`writeSummary()`). Sáng/tối dùng `HocTheme`, không còn `settings.theme`. Khi thêm trường mới, nhớ thêm vào `DEFAULT_STATE`. Người dùng chuyển tiến độ giữa các máy bằng nút Xuất/Nhập JSON.
- **Kiểm tra xếp lớp** (`?placement=1`, thẻ lối vào ở đầu tab Lộ trình khi chưa làm, luôn có ở Cài đặt; trang chủ có link khi còn ở Chặng 1):
  - Mỗi bài hỏi 3 từ (bài 20 từ hỏi 4): chọn nghĩa, 8 giây/câu, có nút "Không biết". Phạm vi chọn được: HSK 1–3, 1–4 hoặc 1–5. Cấp nào đúng dưới 60% thì dừng.
  - Bài đạt khi đúng hết (bài 4 từ được sai 1) và trung bình câu đúng ≤ 4 giây.
  - Áp dụng kết quả:
    - bài đạt có `done:true, placed:true`; chặng đủ bài thì xong; mở khóa các cấp đã kiểm tra;
    - từ của bài đạt vào SRS với `iv` 20–45 ngày (rải hạn ôn);
    - từ sai thì đến hạn ngay;
    - không bao giờ hạ cấp dữ liệu đã có.
  - Lưu `S.placement = {at, range, result}`.
- **Đặt lại tiến độ:**
  - Có nút ↺ ở ba mức: từng bài (trong hộp xem trước bài), từng chặng (đầu chặng), cả cấp (đầu bảng cấp). Thẻ Kiểm tra xếp lớp có thêm nút "↺ Hoàn tác".
  - Ba chế độ đặt lại:
    - `mark`: chỉ bỏ đánh dấu xong;
    - `placed`: bỏ đánh dấu và xóa thẻ do kiểm tra xếp lớp tạo mà chưa ôn lần nào (`placed:true` và `last <= first`);
    - `all`: xóa mọi thẻ ôn của các từ.
  - Bài/chặng không bị xóa khỏi `S.units`/`S.stages` mà được ghi đè bằng `{done:false, best:0, at:now, reset:true}`. Nhờ có mốc thời gian mới, khi `sync.js` gộp dữ liệu sẽ chọn bản đã đặt lại và không khôi phục bản cũ.
  - Hàm: `resetProgress`, `confirmReset`, `undoPlacement`.
- **Phát âm:** Web Speech API (`speechSynthesis`, giọng `zh-CN`). Riêng **câu truyện của bài** dùng giọng AI khi bài đã có ở `hsk_truyen/` (người dùng yêu cầu, 12/2026): `loadStory` → `loadClips(u)` nạp `../hsk_truyen/data/<bài>.js`, `speak(text)` thấy đúng nguyên câu (hoặc cả truyện) thì `playClip` phát đoạn mp3, tốc độ theo `hsk_truyen_v1.settings.spd` (0,9); không có hoặc lỗi tải thì đọc giọng máy. Dừng đọc bằng `hush()`, không gọi thẳng `speechSynthesis.cancel()`. Từ đơn và câu ví dụ của từ vẫn là giọng máy. Tranh của bài (`hsk_truyen/art/`) cũng hiện trong truyện, ngay trước câu tương ứng (`storyArtHTML`: Học trong truyện, đọc trọn truyện, Đọc trước/Đọc lại); không hiện nhãn tranh vì dễ lộ nghĩa từ đang đoán.
- **Lưu ý CSS:** không dùng `opacity: 0` trong `@keyframes` cho phần tử được hiện ra từ `hidden` / `display:none`. Từng có lỗi thẻ bị kẹt ở trạng thái trong suốt, vì vậy các animation `pop` và `fade` chỉ dùng `transform`.

## Truyện tranh có tiếng (`hsk_truyen/`)

- Người dùng muốn học từ vựng HSK bằng giọng AI tạo ở máy + truyện tranh + chữ chạy theo (12/2026), thứ tự cấp **5 → 6 → 4 → 1 → 2 → 3** (`ORDER`). Nguồn là truyện nhỏ của lộ trình (`hsk_story_data.js`).
- **4 lượt** (`STEPS`): Xem & nghe (ẩn chữ) → Chạy theo chữ (chạm chữ để dừng và tra) → Nhại theo (nghỉ sau mỗi câu) → Nghe & kiểm tra (nghe câu, chọn nghĩa từ, tối đa 10 từ). Không ghi SRS; cuối bài dẫn sang `hsk_lotrinh.html?level=N&unit=M` (mở hộp xem trước bài).
- **Key** `hsk_truyen_v1` = `{settings{py, vi, spd (tốc độ 0,6–1,2, mặc định 0,9: người dùng thấy 1× hơi nhanh nhưng giọng dẫn chậm thì buồn ngủ), gap (giây nghỉ sau mỗi câu ở lượt 1–2, mặc định 1)}, done{"4-0": {st: số lượt đã xong, q: % kiểm tra, at}}}` (đồng bộ). URL `?u=4-0`. Test: `window.__HT`.
- **Thêm bài:** (1) `cast_hsk<cấp>.json`: `q` = [giọng, cách nói cảm xúc] theo thứ tự các cặp “…”, `say` = thêm dấu câu để ngắt nghỉ; (2) khung tranh vào `tools/comics/panels_hsk<cấp>.json` (`sents` = chỉ số câu trong cả truyện); (3) `bash tools/story_audio/chay.sh <bài…>` (tự chờ GPU, tts → align → build), vẽ tranh bằng `gen_comics.py hsk<cấp> --sd --width 960 --height 544 --only <bài>` trước khi `build`. TTS và sd-server không chạy cùng lúc trên GPU; script tự dừng khi GPU trống dưới 7GB.
- **Làm cả cấp cho nhanh:** viết hai file chữ gọn `tools/story_audio/cast_hsk<cấp>.txt` (giọng) và `tools/comics/panels_hsk<cấp>.txt` (`## bài`, mỗi dòng `câu bắt đầu | nhãn Việt | mô tả tiếng Anh`), chạy `kich_ban.py <cấp>` để đổi sang JSON và kiểm tra; đọc truyện bằng `in_truyen.py 5-2 5-9`. Vẽ: `ve.sh <bài…>` (tự chờ GPU, mở/tắt sd-server; vẽ lại khung sai: xóa PNG rồi `SEED=2`), sau đó `gen_story_audio.py build <bài…>` mới xuất webp. Nhân vật + bối cảnh cố định ở `tools/comics/characters_hsk.json`. Lời dẫn nhanh quá ~5,1 chữ/giây được `build` giãn lại. Chạy trọn cấp: `ca_cap.sh 6 0 125` (bị ngắt thì chạy lại, chỉ làm phần thiếu).
- **Giọng phải có cảm xúc** (người dùng chê bản đầu như robot, thiếu ngắt nghỉ): người dẫn nhái một mẫu kể chuyện tươi, tốc độ vừa (chỉ đạo từng câu thì lạc giọng; mẫu chậm thì người dùng buồn ngủ), xen kẽ nữ bài lẻ / nam bài chẵn; nhân vật dùng VoiceDesign chỉ đạo từng câu, 2 bản, chọn bản giống giọng gốc nhất. Độ giống giọng phải trừ vector trung bình mới phân biệt được người. 28 giọng ở `voices.json`, nghe thử ở `tools/story_audio/nghe_thu.html`.
- Mô tả nhân vật thú **không dùng "woman/man/children"** (Z-Image vẽ thành người), cũng tránh "Grandma/Grandpa" trong tên (hay ra mặt người), nên ghi "furry goat head, standing upright on two legs". Câu phong cách mới (`look`/`body` trong `characters_hsk.json`, `build_prompt`): cảnh đứng trước, chỉ nhắc nhân vật khi khung có nhân vật; **không được nhắc "chừa nền trống / tường trơn"** (12/2026: gây nhân đôi nhân vật, tường trắng giữa trời, thú lạ ở cảnh cầu, phải vẽ lại cả HSK 5); phải xem lưới ảnh. FunASR chỉ so âm không dấu thanh nên không bắt được chữ đa âm đọc sai thanh.
- `kich_ban.py`: ký hiệu nhân vật một chữ (`AB`, HSK 1–3 thêm `W` 安安, `P` 大山, `B` 小白, `Y` 小雨); `them_nen` tự thêm bối cảnh cho khung không ghi nơi chốn; `gen_comics.py` (`POSE`) bỏ câu "đứng thẳng" khi khung tả nằm/ngồi và ghi đúng số nhân vật. Từ hay làm Z-Image vẽ ra người: lady, crowd, children, nurse, "street full of", close shot bàn tay; nên ghi rõ loài + "furry … head".
- Đã làm đủ 291 bài của 6 cấp (12/2026). Ghi chú vận hành: `HANDOFF.md`. Script kiểm tra (đủ chữ, mốc, lưới ảnh): `tools/story_audio/kiem_tra/`.
- Sửa truyện ở `hsk_story_src` thì phải chạy lại cả ba bước cho bài đó (trang dùng bản chữ lưu trong `data/`).

## Các trang học (sau đợt nâng cấp 11/2026)

Ba trang dưới đây theo cùng một mô hình với `hsk_lotrinh`:
- học theo bài, có ngưỡng điểm để qua bài;
- ôn tập SM-2: `schedule()` và `ivLabel()` được chép từ `hsk_lotrinh.js`, mỗi trang giữ một bản riêng (không import);
- đo tốc độ nhận diện `rt`;
- ghi tóm tắt tiến độ qua `HocProgress`.

Khi sửa logic SRS ở một trang, cân nhắc sửa đồng bộ ở các trang còn lại.

### `boya_learning/` (7 quyển, 82 bài, 5.354 từ)
- **Mỗi bài có 4 bước:** Từ vựng (Học chủ động hoặc lật hết flashcard) → Bài khóa (cuộn hết từng phần hoặc đọc xong một lượt tính giờ) → Ngữ pháp (xem hết các thẻ) → Kiểm tra.
- **Giao diện** (gọn lại 12/2026): dãy tab chính **là 4 bước** (`.step-tab[data-step]`, mỗi tab hiện ✓/số thứ tự + tiến độ, bước kế tiếp `is-next`; cập nhật trong `renderLessonPath`); Danh sách từ (`vocab`), Luyện tập (`quiz`), Podcast nằm trong menu **"⋯ Thêm"** (`#moreTabBtn`/`#moreMenu`, nút mang tên chế độ phụ đang mở). Bước Từ vựng (`flashcard`) có công tắc 🧠 Học chủ động / 🃏 Lật thẻ / 📋 Danh sách từ. `#lessonPath` chỉ hiện khi bài đã xong (ngày xong, điểm, "Bài tiếp"). **Mở bài là vào bước chưa xong đầu tiên** (`entryMode`; bài xong → Bài khóa); tab nhớ từ lần trước chỉ dùng khi mở lại đúng bài đã lưu hoặc URL có `?mode=` (`switchBook`/`switchLesson(num, keepMode)`). Đã bỏ hàng nút chọn quyển trên đầu trang (chọn quyển ở ô chọn của danh sách bài) và nút "☰ Danh sách bài" trùng. Thanh công cụ đọc chỉ còn Nghe · Dịch · Chạm để tra + "Aa Tùy chọn" (`<details id="rtMore">`: đọc nhập vai, che từ vựng, bố cục dịch, kiểu chữ, cỡ chữ, 🎨 Tranh minh họa `state.artOn` — chỉ hiện khi bài có tranh trong `window.BOYA_ART`; `insertReadingArt` chèn `<figure class="bl-art">` trước đoạn đầu của mỗi khung, không chèn khi đang đọc tính giờ). **Pinyin 3 nấc** (nút Pinyin, phím P): tất cả → chỉ từ mới của bài (`state.pinyinNew`, lớp `py-new-only`; từ của bài được bọc `.py-nw` bằng `applyClozeFilter(html, words, 'py-nw', 1)`) → tắt. Trình phát: ẩn khi chưa có audio (`is-empty`), audio bài khóa tự nạp khi đổi bài (`preloadLessonAudio`, không cắt audio đang phát) và thu thành nút ▶ tròn cho tới khi phát (`is-idle`, `setDockIdle`). Danh sách bài: 4 chấm cho 4 bước + "🔁 N" thẻ đến hạn của bài.
- **Hoàn thành bài:** chỉ khi bài kiểm tra đạt ≥ 80%. Bài kiểm tra có tối đa 12 câu từ vựng và 3 câu ngữ pháp; câu sai được hỏi lại; điểm tính theo lần trả lời đầu.
- **Ôn tập:** "Ôn hôm nay" gom từ đến hạn của mọi quyển.
- **Đọc bài khóa:** đọc tính giờ (chữ/phút, chỉ đếm chữ Hán), có nút nhại theo TTS, có chế độ "Che từ vựng".
- **Streak:** chỉ tăng khi trong ngày làm ≥ 10 câu hoặc ôn ≥ 10 thẻ.
- **URL:** `?book=<id>&lesson=<n>`, chấp nhận cả bí danh cc1/cc2/cc3.
- **Key lưu:** `boya_learning_progress_v2` = `{v, lessons{fc,rd,gr,best,tries,done,doneAt,legacy}, srs, days, streak, reading}` và `boya_learning_settings_v1`. Key `v1` cũ chỉ đọc một lần để chuyển dữ liệu.
- **Màu theo quyển:** JS đặt `--book: var(--ui-book-<id>)`, các màu `--primary-*` suy ra từ biến này.
- **Ghi chú:** Chrome headless không phát sự kiện cuộn, nên test phải tự phát `scroll`.

### `tuvung/` (Boya TC1–4, 54 bài, 2.565 từ) — ĐÃ ẨN, không phát triển thêm
- **Tab:** Học tiếp (mặc định) / Flashcard & SRS / Quiz / Từ vựng / Thêm trò chơi.
- **Hoàn thành bài:** khi quiz Tiêu chuẩn của bài đạt ≥ 85% (tối thiểu 10 câu) và mọi từ của bài đã có thẻ SRS.
- **Giới hạn từ mới mỗi ngày:** 10–30 từ.
- **Chỉ quiz Tiêu chuẩn và chấm flashcard được ghi vào SRS.** Các trò chơi và kiểu quiz khác không ghi.
- **Trả lời sai:** chỉ hạ một bậc (`iv ≈ iv/ef`), không về 0.
- **Trạng thái từ:** suy ra hoàn toàn từ SRS. "Sổ lỗi" là trường `wrong` của thẻ.
- **Key lưu:**
  - `boya_tv_srs`, `boya_tv_progress`, `boya_tv_settings`, `boya_tv_days`, `boya_tv_best`, `boya_starred_words`.
  - Dữ liệu cũ được sao lưu vào `boya_tv_legacy_backup` rồi xóa: `boya_srs_data`, `boya_mastered_words`, `boya_unmastered_words`, `boya_wrong_words`, `boya_quiz_high_score`, `boya_theme`.
- **URL:** `?lesson=tc1_3`.

### `word_learning/` (HSK 3.0, 8 quyển, 368 bài, 11.092 từ, 20 từ/bài)
- **Tab:** Học từ → Luyện tập (Kiểm tra từ vựng + Bài tập SGK) → Ôn tập → Trò chơi · Luyện nói.
- **Hoàn thành bài:** khi Kiểm tra bài hoặc Bài tập SGK đạt ≥ 80%. Khi đó cả 20 từ của bài vào SRS. "Điền đáp án mẫu" không được tính.
- **Học theo thứ tự:** `settings.sequential`, mặc định bật.
- **Ôn tập:** "Ôn hôm nay" gộp mọi quyển.
  - Mỗi thẻ SRS tự lưu chữ Hán, pinyin, nghĩa, quyển và bài, vì dữ liệu quyển được nạp lười (`json_data/quyen_*.js`).
  - Khi ôn, trang nạp các quyển cần thiết để hiện câu ví dụ.
- **Key lưu:** `hsk_wl_srs_v3` (thẻ SM-2) và `hsk_wl_json_progress_v2`. Key `hsk_wl_srs_data_v2` (Leitner cũ) chỉ đọc một lần để chuyển dữ liệu.
- **URL:** `?book=q1&unit=3`.
- **Ghi chú:** phần PDF đã bị gỡ hẳn, thư mục `word_learning_book/` không còn được dùng.

## Chạy và kiểm tra

- **Mở trang:** mở file `.html` trực tiếp, hoặc chạy `python -m http.server 8000` ở thư mục gốc rồi vào `http://localhost:8000/`.
- **Kiểm tra cú pháp JS:** `node --check <file>.js`.
- **Bắt lỗi JS khi tải trang (không cần mở trình duyệt):**
  `chrome.exe --headless=new --disable-gpu --enable-logging=stderr --v=0 --virtual-time-budget=4000 --dump-dom "file:///…/trang.html" 2>&1 >/dev/null | grep -i "Uncaught"`
- **Chụp màn hình:** `--screenshot=… --window-size=…`. Chrome headless có độ rộng tối thiểu 500px.
- **Chạy thử luồng tự động:** tạo bản sao HTML trong thư mục tạm, chèn script test, lấy kết quả qua `--dump-dom` (cần `--allow-file-access-from-files`).
- Dự án chưa có bộ test tự động hay linter.

## Quy ước

- Viết UI, comment và commit message bằng tiếng Việt. Commit message ngắn gọn, mô tả thay đổi (xem `git log`).
- Giữ phong cách: JS thuần trong IIFE, không thêm framework hay bước build. Font dùng Google Fonts (`Noto Serif SC` cho chữ Hán, `Work Sans` cho chữ Latin).
- Mỗi trang dùng **key localStorage riêng** cho tiến độ.
- Khi thêm trang mới: tạo thư mục riêng, thêm banner vào `index.html`, nạp `shared/pwa.js` và thêm vào `PAGES` của `sw.js`, cập nhật mục "Cấu trúc thư mục" ở trên.
