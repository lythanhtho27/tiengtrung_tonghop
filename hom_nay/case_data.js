/* ==========================================================================
   HOM_NAY/CASE_DATA.JS — Hồ sơ vụ án (viết tay). Mỗi ngày ôn xong mở 1 manh mối, đủ 7 thì tự phá án.
   Cùng thế giới với truyện furry ở Đọc thêm (thám tử mèo đen 夜白, phóng viên hươu 鹿鸣…) nhưng nghi phạm là nhân vật mới,
   không lộ tình tiết của bộ truyện nào. Trình độ ~HSK 4. Pinyin do HocLookup tính khi hiển thị.
   Mỗi vụ: { id, t, tv, ic, ask (câu hỏi phá án), intro: [[zh, vi]…],
             who: [{ id, zh, vi, ic, note }]   4 nhân vật,
             clues: [{ ic, tv, p: [[zh, vi]…] }]   đúng 7 manh mối,
             ans: id đúng, keys: [chỉ số manh mối (từ 0) đủ sức chứng minh], out: { id: vì sao loại }, end: [[zh, vi]…] }
   ========================================================================== */
window.HN_CASES = [
{
    id: "c1", t: "消失的生日蛋糕", tv: "Chiếc bánh sinh nhật biến mất", ic: "🎂", ask: "Ai đã lấy chiếc bánh?",
    intro: [
        ["今天是龟伯的生日。熊婶做了一个蜂蜜蛋糕，八点放进厨房。", "Hôm nay là sinh nhật bác Rùa. Thím Gấu làm một chiếc bánh mật ong, tám giờ cất vào bếp."],
        ["八点半，她打开厨房的门，蛋糕不见了！", "Tám rưỡi, thím mở cửa bếp thì chiếc bánh đã biến mất!"],
        ["那半个小时里，面馆里只有四位客人。夜白放下茶杯说：“眼睛会骗人，细节不会。”", "Trong nửa tiếng đó, quán mì chỉ có bốn vị khách. Dạ Bạch đặt tách trà xuống, nói: “Mắt có thể lừa người, chi tiết thì không.”"],
    ],
    who: [
        { id: "dabao", zh: "大宝", vi: "Đại Bảo", ic: "🦛", note: "Hà mã, khách quen, ăn rất khỏe" },
        { id: "laoyang", zh: "老杨", vi: "lão Dương", ic: "🐐", note: "Dê, thầy giáo về hưu" },
        { id: "guoguo", zh: "果果", vi: "Quả Quả", ic: "🐿️", note: "Sóc, nhân viên giao hàng" },
        { id: "xiaoxi", zh: "小喜", vi: "Tiểu Hỉ", ic: "🐦", note: "Chim khách, thích buôn chuyện" },
    ],
    clues: [
        { ic: "🚪", tv: "Hiện trường", p: [
            ["厨房的窗户关得很好，只有一个小门可以进去。", "Cửa sổ bếp đóng kín, chỉ có một cánh cửa nhỏ để vào."],
            ["蛋糕原来放在最高的架子上，离地面有两米。", "Chiếc bánh vốn đặt trên kệ cao nhất, cách mặt đất hai mét."],
        ] },
        { ic: "💬", tv: "Lời của Quả Quả", p: [
            ["果果紧张地说：“我一直在外面吃面，没进过厨房。”", "Quả Quả căng thẳng nói: “Cháu ngồi ăn mì ở ngoài suốt, chưa hề vào bếp.”"],
            ["“再说，谁会偷一个写着‘龟伯，慢慢来’的蛋糕呢？”", "“Với lại, ai lại đi trộm một chiếc bánh viết chữ ‘Bác Rùa, cứ từ từ’ chứ?”"],
        ] },
        { ic: "🦛", tv: "Cánh cửa hẹp", p: [
            ["大家都怀疑大宝，因为他吃得最多。", "Ai cũng nghi Đại Bảo, vì cậu ăn nhiều nhất."],
            ["可是夜白量了量厨房的门：只有六十厘米宽。大宝连一条腿都很难放进去。", "Nhưng Dạ Bạch đo cửa bếp: chỉ rộng sáu mươi xăng-ti-mét. Đại Bảo đưa một chân vào cũng khó."],
        ] },
        { ic: "💧", tv: "Sàn nhà ướt", p: [
            ["熊婶说：“八点我刚擦完地，地上还是湿的。”", "Thím Gấu nói: “Tám giờ tôi vừa lau sàn xong, sàn còn ướt.”"],
            ["奇怪的是，湿湿的地上一个脚印也没有。小偷没有从地上走过。", "Lạ là trên sàn ướt không có lấy một dấu chân. Kẻ trộm không hề đi trên sàn."],
        ] },
        { ic: "📞", tv: "Cuộc điện thoại dài", p: [
            ["小喜会飞，所以鹿鸣觉得她最可疑。", "Tiểu Hỉ biết bay, nên Lộc Minh thấy cô đáng nghi nhất."],
            ["但是豆豆说：“从八点到八点半，她一直站在门口打电话，声音大得整条街都听得见。”", "Nhưng Đậu Đậu nói: “Từ tám giờ đến tám rưỡi, chị ấy đứng ở cửa gọi điện suốt, giọng to đến mức cả phố đều nghe thấy.”"],
        ] },
        { ic: "🔍", tv: "Trên chiếc kệ", p: [
            ["夜白跳上架子，发现木头上有几条又细又新的爪印。", "Dạ Bạch nhảy lên kệ, thấy trên gỗ có vài vết móng vừa mảnh vừa mới."],
            ["蛋糕旁边的位置，还留下了一颗松子。", "Ở chỗ bên cạnh chiếc bánh còn sót lại một hạt thông."],
        ] },
        { ic: "🤫", tv: "Bí mật của thím Gấu", p: [
            ["夜白问熊婶：“谁知道蛋糕上写了什么？”", "Dạ Bạch hỏi thím Gấu: “Ai biết trên bánh viết gì?”"],
            ["熊婶摇摇头：“没有人知道。我写完就关上了厨房的门，想给大家一个惊喜。”", "Thím Gấu lắc đầu: “Không ai biết cả. Tôi viết xong là đóng cửa bếp ngay, định làm mọi người bất ngờ.”"],
        ] },
    ],
    ans: "guoguo", keys: [1, 5, 6],
    out: {
        dabao: "Đại Bảo không thể lọt qua cánh cửa rộng 60 cm (manh mối 3).",
        laoyang: "Lão Dương phải đi trên sàn, mà sàn ướt không có dấu chân nào (manh mối 4).",
        xiaoxi: "Tiểu Hỉ đứng gọi điện ở cửa suốt nửa tiếng, có Đậu Đậu làm chứng (manh mối 5).",
    },
    end: [
        ["夜白看着果果：“你没进过厨房，怎么知道蛋糕上写了什么？”", "Dạ Bạch nhìn Quả Quả: “Cháu chưa vào bếp, sao biết trên bánh viết gì?”"],
        ["果果哭了：“我想把一袋松子放在蛋糕旁边，送给龟伯。没想到我跳上去的时候，把蛋糕压坏了……”", "Quả Quả òa khóc: “Cháu muốn đặt một túi hạt thông cạnh bánh để tặng bác Rùa. Ai ngờ lúc nhảy lên, cháu làm bẹp mất chiếc bánh…”"],
        ["“我害怕极了，就把它带走，想今天晚上重新做一个。”", "“Cháu sợ quá nên mang nó đi, định tối nay làm lại một chiếc khác.”"],
        ["龟伯笑着说：“坏了的蛋糕也是甜的。来，一起吃吧！”", "Bác Rùa cười nói: “Bánh bẹp thì vẫn ngọt mà. Nào, cùng ăn thôi!”"],
    ],
},
{
    id: "c2", t: "雨天的旧地图", tv: "Cuốn bản đồ cũ ngày mưa", ic: "🗺️", ask: "Ai đã mang cuốn sách đi?",
    intro: [
        ["星期一下午，图书馆丢了一本很旧的书，叫《绿林旧地图》。", "Chiều thứ Hai, thư viện mất một cuốn sách rất cũ tên là “Bản đồ Lục Lâm xưa”."],
        ["三点的时候，它还在二楼窗边的桌子上。四点关门时，书已经不见了。", "Lúc ba giờ, nó vẫn nằm trên chiếc bàn cạnh cửa sổ tầng hai. Bốn giờ đóng cửa thì sách đã biến mất."],
        ["那天下午，雨是从三点二十分开始下的。请记住这个时间。", "Chiều hôm đó, mưa bắt đầu từ ba giờ hai mươi. Hãy nhớ mốc thời gian này."],
    ],
    who: [
        { id: "anan", zh: "安安", vi: "An An", ic: "🐧", note: "Chim cánh cụt, mê bản đồ cổ" },
        { id: "mimi", zh: "米米", vi: "Mễ Mễ", ic: "🐹", note: "Hamster, học sinh đang viết bài" },
        { id: "laoai", zh: "老艾", vi: "lão Ngải", ic: "🐊", note: "Cá sấu, bảo vệ thư viện" },
        { id: "wangshu", zh: "旺叔", vi: "chú Vượng", ic: "🐕", note: "Chó, người đưa thư" },
    ],
    clues: [
        { ic: "🪟", tv: "Chiếc bàn bên cửa sổ", p: [
            ["窗户开着，雨水把桌子打湿了。", "Cửa sổ mở, nước mưa làm ướt mặt bàn."],
            ["但是桌子中间有一块地方是干的，大小正好跟那本书一样。", "Nhưng giữa bàn có một chỗ khô, to vừa đúng bằng cuốn sách đó."],
        ] },
        { ic: "✉️", tv: "Giờ giấc của chú Vượng", p: [
            ["旺叔三点零五分来送信，三点十分就走了。", "Chú Vượng đến đưa thư lúc ba giờ năm phút, ba giờ mười đã đi."],
            ["从三点一刻到四点，他在小学送信，老师们都看见他了。", "Từ ba giờ mười lăm đến bốn giờ, chú đưa thư ở trường tiểu học, các thầy cô đều thấy chú."],
        ] },
        { ic: "🐧", tv: "Lời của An An", p: [
            ["安安说：“我三点一刻离开图书馆，那时候还没下雨。”", "An An nói: “Tôi rời thư viện lúc ba giờ mười lăm, lúc đó trời chưa mưa.”"],
            ["“我直接回家了，十分钟就到。后来我再也没出过门。”", "“Tôi về thẳng nhà, mười phút là tới. Sau đó tôi không ra khỏi cửa nữa.”"],
        ] },
        { ic: "✏️", tv: "Lớp học tầng ba", p: [
            ["米米为了写作业，非常需要那本书。", "Mễ Mễ rất cần cuốn sách đó để làm bài."],
            ["不过从三点到四点，她在三楼上课。老师说她一次也没离开过教室。", "Nhưng từ ba đến bốn giờ, cô bé học ở tầng ba. Thầy giáo nói cô bé không rời lớp lần nào."],
        ] },
        { ic: "🩹", tv: "Người bảo vệ ngủ gật", p: [
            ["老艾不好意思地说：“我在一楼睡着了，什么都没看见。”", "Lão Ngải ngượng ngùng nói: “Tôi ngủ quên ở tầng một, chẳng thấy gì cả.”"],
            ["他的腿上星期受伤了，医生不让他走楼梯，他也确实上不去。", "Chân ông bị thương từ tuần trước, bác sĩ không cho đi cầu thang, mà ông cũng thật sự không leo lên nổi."],
        ] },
        { ic: "☂️", tv: "Chiếc ô bị thiếu", p: [
            ["图书馆门口本来有五把给客人借的伞，下雨以前一把也没少。", "Cửa thư viện vốn có năm chiếc ô cho khách mượn, trước khi mưa không thiếu chiếc nào."],
            ["关门的时候，只剩下四把。拿伞的人，一定是下雨以后才离开的。", "Lúc đóng cửa chỉ còn bốn chiếc. Người lấy ô chắc chắn đã rời đi sau khi trời mưa."],
        ] },
        { ic: "🏠", tv: "Người hàng xóm", p: [
            ["安安的邻居说：“三点五十分左右，我看见安安跑回家。”", "Hàng xóm của An An nói: “Khoảng ba giờ năm mươi, tôi thấy An An chạy về nhà.”"],
            ["“他拿着一把图书馆的伞，可是伞没有给自己用，而是挡着怀里的一个塑料袋。”", "“Cậu ấy cầm một chiếc ô của thư viện, nhưng không che cho mình mà che cho cái túi ni lông ôm trong lòng.”"],
        ] },
    ],
    ans: "anan", keys: [2, 6],
    out: {
        wangshu: "Chỗ khô trên bàn cho thấy sách còn ở đó khi trời bắt đầu mưa (3:20), lúc ấy chú Vượng đang ở trường tiểu học (manh mối 1, 2).",
        mimi: "Mễ Mễ ngồi trong lớp suốt từ 3 đến 4 giờ (manh mối 4).",
        laoai: "Lão Ngải đau chân, không lên được tầng hai (manh mối 5).",
    },
    end: [
        ["夜白说：“桌子上干的地方告诉我们，下雨以后书还在那儿。你说你下雨以前就走了，可是邻居不这么说。”", "Dạ Bạch nói: “Chỗ khô trên bàn cho ta biết sau khi trời mưa sách vẫn còn ở đó. Cậu nói đã đi trước lúc mưa, nhưng hàng xóm lại không nói vậy.”"],
        ["安安低下头：“雨越下越大，书快要湿了。我没找到管理员，就把它包起来带回家，一页一页地擦干。”", "An An cúi đầu: “Mưa càng lúc càng to, sách sắp ướt. Tôi không tìm thấy người quản lý nên gói nó lại mang về nhà, lau khô từng trang một.”"],
        ["“后来听说大家在找小偷，我就不敢说了。”", "“Sau đó nghe nói mọi người đang tìm kẻ trộm, tôi không dám nói nữa.”"],
        ["第二天，图书馆请安安来工作，专门保护那些旧书。", "Hôm sau, thư viện mời An An đến làm việc, chuyên bảo vệ những cuốn sách cũ."],
    ],
},
{
    id: "c3", t: "不响的银铃", tv: "Chiếc chuông bạc không kêu", ic: "🔔", ask: "Ai đã lấy chiếc chuông?",
    intro: [
        ["绿林公园举办音乐节，第一名的奖品是一个银铃铛。", "Công viên Lục Lâm tổ chức lễ hội âm nhạc, giải nhất là một chiếc chuông bạc."],
        ["七点，铃铛还在后台的小房间里。八点要发奖的时候，它却不见了。", "Bảy giờ, chuông vẫn còn trong căn phòng nhỏ ở hậu trường. Tám giờ sắp trao giải thì nó đã biến mất."],
        ["只有四个人有小房间的钥匙。", "Chỉ bốn người có chìa khóa căn phòng nhỏ."],
    ],
    who: [
        { id: "dabai", zh: "大白", vi: "Đại Bạch", ic: "🐻‍❄️", note: "Gấu trắng, tay trống" },
        { id: "agua", zh: "阿呱", vi: "A Oa", ic: "🐸", note: "Ếch, ca sĩ" },
        { id: "tiaotiao", zh: "跳跳", vi: "Khiêu Khiêu", ic: "🦘", note: "Chuột túi, vũ công" },
        { id: "xiaocai", zh: "小彩", vi: "Tiểu Thái", ic: "🦎", note: "Tắc kè hoa, người dẫn chương trình" },
    ],
    clues: [
        { ic: "🔔", tv: "Chiếc chuông ồn ào", p: [
            ["这个铃铛特别响，轻轻一动，整个后台都能听见。", "Chiếc chuông này kêu rất to, chỉ khẽ động là cả hậu trường đều nghe thấy."],
            ["可是那天晚上，后台的人都说没听见铃铛的声音。", "Vậy mà tối đó, mọi người ở hậu trường đều nói không nghe thấy tiếng chuông."],
        ] },
        { ic: "🥁", tv: "Mười phút ầm ĩ", p: [
            ["夜白看了看节目单：七点半到七点四十，是大白的打鼓表演。", "Dạ Bạch xem tờ chương trình: từ bảy rưỡi đến bảy giờ bốn mươi là tiết mục đánh trống của Đại Bạch."],
            ["整个晚上只有那十分钟，鼓声比铃铛的声音还大。那时大白一直在台上。", "Cả buổi tối chỉ có mười phút đó tiếng trống to hơn tiếng chuông. Lúc ấy Đại Bạch ở trên sân khấu suốt."],
        ] },
        { ic: "🎤", tv: "Lời của Tiểu Thái", p: [
            ["小彩笑着说：“打鼓的时候，我就站在舞台旁边的红色大幕前面看表演。”", "Tiểu Thái cười nói: “Lúc đánh trống, tôi đứng ngay trước tấm màn đỏ lớn cạnh sân khấu để xem biểu diễn.”"],
            ["“从开始到结束，我一步也没离开。”", "“Từ đầu đến cuối, tôi không rời đi một bước.”"],
        ] },
        { ic: "💃", tv: "Đoạn phim của khán giả", p: [
            ["跳跳力气大，跑得也快，大家觉得很可能是他。", "Khiêu Khiêu khỏe, chạy lại nhanh, mọi người thấy rất có thể là cậu."],
            ["但是一位观众拍了视频：那十分钟里，他一直在大白旁边跳舞。", "Nhưng một khán giả đã quay phim: trong mười phút đó, cậu nhảy bên cạnh Đại Bạch suốt."],
        ] },
        { ic: "🐸", tv: "Căn phòng khô ráo", p: [
            ["阿呱说那时他在后台休息。他的脚总是湿的，走到哪儿，哪儿就有水。", "A Oa nói lúc đó cậu nghỉ ở hậu trường. Chân cậu lúc nào cũng ướt, đi đến đâu là chỗ đó có nước."],
            ["可是小房间的地上有很厚的灰，灰是干的，一点儿水也没有。", "Nhưng sàn căn phòng nhỏ có lớp bụi rất dày, bụi khô nguyên, không có chút nước nào."],
        ] },
        { ic: "📷", tv: "Bức ảnh lúc 7 giờ 35", p: [
            ["鹿鸣七点三十五分拍了一张照片。照片里，红色大幕前面一个人也没有。", "Lộc Minh chụp một tấm ảnh lúc bảy giờ ba mươi lăm. Trong ảnh, trước tấm màn đỏ không có một ai."],
            ["小彩马上解释：“我是变色龙啊！我的身体变成了红色，你们当然看不见我。”", "Tiểu Thái lập tức giải thích: “Tôi là tắc kè hoa mà! Người tôi đổi sang màu đỏ, các bạn đương nhiên không thấy tôi.”"],
        ] },
        { ic: "👔", tv: "Bộ quần áo dẫn chương trình", p: [
            ["管衣服的阿姨说：“小彩今天真精神！从七点到九点，他一直穿着我做的黄色西装。”", "Cô phụ trách trang phục nói: “Hôm nay Tiểu Thái bảnh quá! Từ bảy giờ đến chín giờ, cậu ấy mặc suốt bộ vest vàng tôi may.”"],
            ["鹿鸣突然停下笔，又看了一遍那张照片。", "Lộc Minh bỗng dừng bút, xem lại tấm ảnh ấy một lần nữa."],
        ] },
    ],
    ans: "xiaocai", keys: [5, 6],
    out: {
        dabai: "Chuông chỉ có thể bị lấy trong 10 phút đánh trống, lúc Đại Bạch đang ở trên sân khấu (manh mối 2).",
        tiaotiao: "Đoạn phim cho thấy Khiêu Khiêu nhảy trên sân khấu suốt 10 phút đó (manh mối 4).",
        agua: "Chân A Oa luôn ướt, mà bụi trong phòng khô nguyên (manh mối 5).",
    },
    end: [
        ["夜白说：“你的身体会变颜色，可是衣服不会。如果你真的在那儿，照片里应该有一件黄色的西装。”", "Dạ Bạch nói: “Cơ thể cậu đổi màu được, nhưng quần áo thì không. Nếu cậu thật sự ở đó, trong ảnh phải có một bộ vest vàng.”"],
        ["小彩的脸一会儿红，一会儿白：“昨天练习的时候，我不小心把铃铛摔坏了。”", "Mặt Tiểu Thái lúc đỏ lúc trắng: “Hôm qua lúc tập, tôi lỡ làm rơi hỏng chiếc chuông.”"],
        ["“我想趁打鼓的时候把它拿去修，发奖以前再放回来，可是没来得及。”", "“Tôi định nhân lúc đánh trống mang nó đi sửa, rồi trả lại trước khi trao giải, nhưng không kịp.”"],
        ["獾师傅很快就修好了铃铛。那天晚上，它的声音比以前更好听。", "Bác thợ Lửng nhanh chóng sửa xong chiếc chuông. Tối đó, tiếng chuông còn hay hơn trước."],
    ],
},
{
    id: "c4", t: "四个主人的相机", tv: "Chiếc máy ảnh có bốn chủ", ic: "📷", ask: "Ai là chủ thật của chiếc máy ảnh?",
    intro: [
        ["星期五晚上，有人在最后一班火车上捡到一台旧相机，交给了失物招领处。", "Tối thứ Sáu, có người nhặt được một chiếc máy ảnh cũ trên chuyến tàu cuối và nộp cho phòng đồ thất lạc."],
        ["第二天，来了四位客人。每一位都说：“这台相机是我的。”", "Hôm sau có bốn vị khách đến. Vị nào cũng nói: “Chiếc máy ảnh này là của tôi.”"],
        ["龟伯看着夜白：“这次我们不找小偷，我们找主人。”", "Bác Rùa nhìn Dạ Bạch: “Lần này chúng ta không tìm kẻ trộm, mà tìm người chủ.”"],
    ],
    who: [
        { id: "shasha", zh: "沙沙", vi: "Sa Sa", ic: "🐪", note: "Lạc đà, thương nhân" },
        { id: "lanlan", zh: "蓝蓝", vi: "Lam Lam", ic: "🦭", note: "Hải cẩu, vận động viên bơi" },
        { id: "manman", zh: "慢慢", vi: "Mạn Mạn", ic: "🐨", note: "Koala, họa sĩ" },
        { id: "afei", zh: "阿飞", vi: "A Phi", ic: "🦇", note: "Dơi, rất nhút nhát" },
    ],
    clues: [
        { ic: "😶", tv: "Bốn câu trả lời", p: [
            ["龟伯问相机是什么牌子的。沙沙、蓝蓝和慢慢都回答得又快又对。", "Bác Rùa hỏi máy ảnh hiệu gì. Sa Sa, Lam Lam và Mạn Mạn đều trả lời vừa nhanh vừa đúng."],
            ["只有阿飞小声说：“我不记得牌子……是奶奶送给我的。”不过，牌子就写在相机上，谁都能看见。", "Chỉ có A Phi nói nhỏ: “Cháu không nhớ hiệu… Bà tặng cháu.” Có điều, tên hiệu in ngay trên máy, ai cũng nhìn thấy được."],
        ] },
        { ic: "📏", tv: "Chiếc dây đeo", p: [
            ["相机的带子非常短，而且很旧，看得出来主人每天都挂在脖子上。", "Dây đeo máy ảnh rất ngắn và cũ, nhìn là biết ngày nào chủ cũng đeo nó ở cổ."],
            ["沙沙试了试，带子连他的头都过不去。", "Sa Sa đeo thử, dây còn không lọt qua nổi đầu ông."],
        ] },
        { ic: "🌊", tv: "Lời của Lam Lam", p: [
            ["蓝蓝自信地说：“我每天带着它去海里，拍水下的鱼。”", "Lam Lam tự tin nói: “Ngày nào tôi cũng mang nó xuống biển, chụp cá dưới nước.”"],
            ["獾师傅打开相机看了看：“这种相机一进水就坏，可是里面一点儿水也没进过。”", "Bác thợ Lửng mở máy ra xem: “Loại máy này hễ vào nước là hỏng, mà bên trong chưa từng dính chút nước nào.”"],
        ] },
        { ic: "🌅", tv: "Lời của Mạn Mạn", p: [
            ["慢慢说：“我只在早上拍照，我最喜欢日出。”", "Mạn Mạn nói: “Tôi chỉ chụp ảnh vào buổi sáng, tôi thích nhất cảnh mặt trời mọc.”"],
            ["“天一黑我就睡觉，晚上从来不出门。”", "“Trời vừa tối là tôi đi ngủ, buổi tối không bao giờ ra ngoài.”"],
        ] },
        { ic: "🌙", tv: "Những bức ảnh đã rửa", p: [
            ["照片洗出来了，一共二十张。", "Ảnh đã rửa xong, tổng cộng hai mươi tấm."],
            ["每一张都是在晚上拍的：月亮、星星、没有人的街道，还有睡着的城市。", "Tấm nào cũng chụp vào ban đêm: mặt trăng, những vì sao, con phố không người và thành phố đang ngủ."],
        ] },
        { ic: "🙃", tv: "Điều kỳ lạ trong ảnh", p: [
            ["鹿鸣发现了一件奇怪的事：所有的照片都是反的，天空在下面，地面在上面。", "Lộc Minh phát hiện một điều lạ: mọi tấm ảnh đều ngược, bầu trời ở dưới, mặt đất ở trên."],
            ["獾师傅说：“相机没有坏。是拍照的人自己反过来了。”", "Bác thợ Lửng nói: “Máy ảnh không hỏng. Chính người chụp mới bị lộn ngược.”"],
        ] },
        { ic: "🎂", tv: "Tấm ảnh cuối cùng", p: [
            ["最后一张照片里，一位老奶奶正在过生日。", "Trong tấm ảnh cuối, một bà cụ đang đón sinh nhật."],
            ["蛋糕放在桌子上，可是奶奶和她的家人都挂在房顶下面，笑得很开心。", "Bánh đặt trên bàn, nhưng bà cụ và cả nhà lại treo mình dưới mái nhà, cười rất vui."],
        ] },
    ],
    ans: "afei", keys: [5, 6],
    out: {
        shasha: "Dây đeo ngày nào cũng dùng mà không lọt qua đầu Sa Sa (manh mối 2).",
        lanlan: "Máy chưa từng dính nước, trái với lời Lam Lam (manh mối 3).",
        manman: "Mạn Mạn chỉ chụp buổi sáng, còn ảnh toàn chụp ban đêm (manh mối 4, 5).",
    },
    end: [
        ["夜白把相机放到阿飞手里：“只有挂在树上的人，才会这样看世界。”", "Dạ Bạch đặt chiếc máy ảnh vào tay A Phi: “Chỉ người treo mình trên cây mới nhìn thế giới như vậy.”"],
        ["阿飞哭了：“他们都说得那么肯定，我还以为没有人会相信我。”", "A Phi bật khóc: “Ai cũng nói chắc chắn như vậy, cháu cứ tưởng sẽ không ai tin cháu.”"],
        ["龟伯说：“说话声音大的，不一定是对的。”那三位客人红着脸道了歉。", "Bác Rùa nói: “Nói to chưa chắc đã đúng.” Ba vị khách kia đỏ mặt xin lỗi."],
        ["一个月以后，阿飞办了自己的照片展，名字叫《反过来的城市》。", "Một tháng sau, A Phi mở triển lãm ảnh của riêng mình, tên là “Thành phố lộn ngược”."],
    ],
},
];
