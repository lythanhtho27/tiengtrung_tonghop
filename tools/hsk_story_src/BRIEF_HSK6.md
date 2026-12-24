# Truyện HSK 6 (126 bài, 20 từ/bài, bài 125 có 13 từ): 《春江图》之谜

Đọc `BRIEF.md` trước (thế giới, nhân vật cũ, định dạng), xem `hsk5_g.json` để nắm giọng văn và kết thúc phần HSK 5.
Độ dài: 260–380 chữ Hán, 3–5 đoạn. Từ ngoài bài: HSK 1–5, thêm từ HSK 6 của các bài trước nếu thật cần. Danh sách từ: `units_hsk6.json`.

## Quy tắc chung (bổ sung cho `BRIEF.md`; định dạng JSON giống hệt)

- Truyện là **chính bài học**: hiện từng câu, gặp từ mới thì dừng cho người học **đoán nghĩa từ câu đó**. Vì vậy câu chứa từ mới lần đầu phải có đủ ngữ cảnh để đoán, và từ dùng **đúng nghĩa ghi ở `vi`** (hãy đọc nghĩa trong file units).
- Lần đầu xuất hiện, từ phải **đứng riêng thành một từ**, không nằm lẫn trong từ dài hơn khác nghĩa (từ 本 thì viết 一本书, không phải 本来; 打 không phải 打扫).
- Rải đều từ mới: tối đa 3 từ mới mỗi câu, tốt nhất 1–2; câu cuối truyện cũng nên có. Không liệt kê từ cho đủ. Từ trừu tượng, tiêu cực (癌症, 绑架…) đưa vào qua lời kể, tin báo, vở kịch, trò đùa.
- Có **chuyện thật**: mở đầu gây tò mò, có việc xảy ra, câu cuối là móc câu, bất ngờ hoặc nụ cười. Giữa truyện truyện dừng để kiểm tra từ, nên cuối mỗi đoạn nên khiến người đọc muốn biết tiếp.
- Không bạo lực, không án mạng, không nội dung chính trị thật (từ chính trị thì dùng trong chuyện hội đồng trấn, vở kịch, lịch sử hư cấu). Không dùng tên người thật.
- Dịch tiếng Việt tự nhiên, sát câu. Trong JSON, ngoặc kép thoại dùng “ ” chứ không dùng ".
- Ghi file bằng UTF-8, viết từng đợt 5–6 truyện rồi chạy `python -X utf8 tools/hsk_story_src/check.py <file>`, sửa hết `!!`. Xem cảnh báo "~ ngoài cấp": thay từ khó không cần thiết.
- **Chỉ ghi file của khối mình.** Không sửa file khác, không build, không commit.

## Bối cảnh (sau HSK 5)

小柚 là 主任 ở 《桃溪晚报》, đã đính hôn với 青松 (chưa cưới, đám cưới ở khối cuối). 牛主编 đã nghỉ hưu, vẫn hay ghé tòa soạn; mọi người vẫn gọi là 牛主编. 阿杰 làm báo và có quán 阿杰小锅. 米可 là bác sĩ ở bệnh viện trấn. 柳奶奶 và 鹿爷爷 (鹿远山) sống hạnh phúc, quán trà 柳家茶馆 là nơi mọi người họp bàn.

## Nhân vật mới (tên và lời dịch cố định)

| Tên | Việt | Loài | Vai trò |
|---|---|---|---|
| 秦朗 | Tần Lãng | sói xám (đực), 29 | cảnh sát mới chuyển về trấn, nghiêm túc, suy luận giỏi, sợ sấm; tình cảm chậm với 米可 |
| 苏棠 | Tô Đường | rái cá (cái), 30 | chuyên gia phục chế tranh ở bảo tàng, thẳng tính, hay quên ăn; tình cảm với 阿杰 |
| 顾先生 | ông Cố | hạc (đực), 65 | nhà sưu tầm, lịch thiệp, ít nói, đáng ngờ; thật ra vô tội |
| 灰羽 | Khôi Vũ | cú mèo (cái), 68 | người làm đạo cụ, phông màn cũ của 桃溪剧院, biến mất 30 năm |
| 罗总 | sếp La | lợn rừng (đực), 63 | xưa là quản lý nhà hát (罗经理), nay là chủ công ty địa ốc |

## Sự thật vụ án (tác giả nào cũng phải biết; chỉ hé đúng phần của khối mình)

- 《春江图》 (bức "Xuân Giang Đồ") là báu vật của trấn, treo ở 桃溪剧院 (Nhà hát Đào Khê). 30 năm trước, **đêm khai mạc** nhà hát mất điện 10 phút. Sau đó tranh vẫn còn, được chuyển sang bảo tàng trấn. Không ai biết từ đêm ấy tranh đã là **bản chép**.
- 罗经理 nợ nần, định bán tranh thật và đã đặt làm bản chép. 灰羽 phát hiện, trong 10 phút mất điện đã giấu tranh thật vào **sau mặt trăng trên tấm phông sân khấu** của nhà hát. 罗经理 tưởng tranh thật bị ai lấy mất nên lặng lẽ treo bản chép vào. 灰羽 không có bằng chứng, bị 罗经理 dọa đổ tội ăn cắp, đành bỏ đi.
- Người vẽ bản chép là bố của 顾先生, một họa sĩ nghèo, không biết mục đích. 顾先生 âm thầm sưu tầm mọi manh mối để rửa danh dự cho bố, nên trông đáng ngờ.
- Dấu hiệu nhận ra bản chép: trên tranh thật có một chiếc thuyền nhỏ với **ba** người, bản chép chỉ có **hai** (họa sĩ cố ý vẽ thiếu).
- Thư nặc danh, vẽ một chiếc lông vũ xám ở góc, là do 灰羽 gửi, vì nghe tin 罗总 sắp phá nhà hát cũ để xây khách sạn.
- Kết: tìm thấy tranh thật, nhà hát được giữ lại, 罗总 nhận lỗi và xin lỗi công khai (không ai chết, không đánh nhau).

## 7 khối (18 bài mỗi khối). Mỗi khối có một chuyện nhỏ riêng giải quyết xong trong khối + đẩy mạch lớn

| File | Bài | Nội dung |
|---|---|---|
| hsk6_h.json | 0–17 | Tòa soạn bận chuyển lên mạng; 秦朗 về trấn, 苏棠 đến bảo tàng. Thư đầu tiên: “博物馆里的《春江图》是假的”. Chuyện nhỏ: chuông báo trộm bảo tàng kêu ba đêm liền mà không mất gì (thủ phạm: chú sóc nhỏ của người gác đêm vào ngắm tranh). Bài 17: 苏棠 đếm người trên thuyền, đối chiếu tấm ảnh cũ của 鹿爷爷: ba người thành hai. Tranh là giả. |
| hsk6_i.json | 18–35 | Lần lại đêm khai mạc 30 năm trước: phỏng vấn nhân chứng, mỗi người nhớ một kiểu về 10 phút mất điện. Chuyện nhỏ: cuốn sổ trực của nhà hát biến mất khỏi kho lưu trữ (người dọn kho mang về kê chân bàn). Thư thứ hai: “十分钟，够做很多事”. Bài 35: trong tờ chương trình cũ có tên 灰羽, người biến mất ngay sau đêm đó. |
| hsk6_j.json | 36–53 | Nghi ngờ 顾先生: ông mua mọi thứ liên quan bức tranh. Sang 江城 dự đấu giá một bức 《春江图》 khác; hóa ra cũng là bản chép, cùng một tay vẽ. 阿杰 đi cùng 苏棠, nấu ăn cho cô, tình cảm chớm nở. Bài 53: 顾先生 thú nhận người chép tranh là bố ông và đưa ra cuốn sổ tay của bố. |
| hsk6_k.json | 54–71 | Giải mã sổ tay; đêm mưa bão mọi người kẹt trong nhà hát cũ, 秦朗 sợ sấm được 米可 trấn an. 青松 được mời đi làm dự án ảnh ở nước ngoài một năm, hai người giằng co rồi nói thẳng với nhau; anh chọn chỉ đi ba tháng, sau đám cưới. Thư thứ ba: “去看月亮的后面”; mọi người hiểu nhầm là ngọn núi 月亮山. Bài 71: ở 月亮山 không có tranh, nhưng dân làng nói có một bà cú diễn rối bóng sống gần đó. |
| hsk6_l.json | 72–89 | Tìm 灰羽 qua các làng núi, đi theo gánh rối bóng. Bà không chịu nói. 罗总 ra mặt: công bố phá nhà hát sau một tháng; trên mạng có người bôi nhọ 小柚. Chuyện nhỏ: tìm ra ai tung tin đồn (nhân viên của 罗总, sau hối hận). Bài 89: xem vở rối do 小柚 và lũ trẻ diễn lại câu chuyện đêm ấy, 灰羽 quyết định về trấn. |
| hsk6_m.json | 90–107 | 灰羽 kể sự thật nhưng thiếu bằng chứng; phiên họp của hội đồng trấn về nhà hát; 秦朗 dựng lại 10 phút mất điện; cả trấn góp sức. Tấm phông cũ đã bị chuyển khỏi nhà hát, phải truy tìm. Bài 107: hạ tấm phông mặt trăng xuống, sau mặt trăng là bức tranh thật, trên thuyền có ba người. |
| hsk6_n.json | 108–125 | 罗总 nhận lỗi; 苏棠 phục chế tranh; 顾先生 rửa được danh dự cho bố; nhà hát mở lại với vở diễn mới; 阿杰×苏棠, 秦朗×米可 thành đôi; bí mật nhỏ cuối: ba người trên thuyền là ai. Bài 124–125: đám cưới của 小柚 và 青松 trong nhà hát, dưới mặt trăng cũ. |

Người đọc có thể chỉ đọc một bài: mỗi truyện nhắc bối cảnh bằng vài chữ. Không để nhân vật biết trước điều thuộc khối sau. Nhân vật phụ mới đặt tên đơn giản, hạn chế, dịch Hán Việt.
