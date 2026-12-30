/* ==========================================================================
   HOM_NAY/TALE_DATA.JS — truyện "Những trang bị xé" (viết tay): hạ một trùm mở một cảnh (cảnh 1 mở sẵn).
   Cùng thế giới thú nhân hóa với truyện furry ở Đọc thêm nhưng ở trấn mới 镜湖镇, nhân vật mới, không lộ tình tiết bộ nào.
   Trình độ ~HSK 4–5. Pinyin do HocLookup tính (sai thì thêm vào PY_FIX của game.js).
   Mỗi cảnh: { t, tv, p: [[zh, vi]…] }, ảnh story/<số thứ tự từ 1>.webp (tools/comics/panels_trum.json + build_trum.py).
   Thêm phần tiếp theo: nối vào cuối mảng s (giữ thứ tự, tiến độ lưu theo số cảnh đã mở).
   ========================================================================== */
window.HN_TALE = {
t: "被撕掉的日记", tv: "Những trang nhật ký bị xé",
s: [
{ t: "少了二十三页", tv: "Mất hai mươi ba trang", p: [
  ["镜湖镇的图书馆里有一本很旧的日记，大家都叫它《镜湖日记》。", "Trong thư viện trấn Kính Hồ có một cuốn nhật ký rất cũ, mọi người gọi là “Nhật ký Kính Hồ”."],
  ["星期一早上，修书的苏苏打开它，发现少了二十三页。", "Sáng thứ Hai, Tô Tô, cô thợ sửa sách, mở ra thì thấy thiếu mất hai mươi ba trang."],
  ["她的两只大耳朵一下子竖了起来：“昨天晚上还在呢！”", "Hai chiếc tai to của cô lập tức dựng đứng: “Tối qua vẫn còn mà!”"],
  ["窗户关着，门也锁得好好的。", "Cửa sổ đóng, cửa ra vào cũng khóa cẩn thận."],
  ["桌子上只有一把尺子、一些钱，还有一点儿桂花的香味。", "Trên bàn chỉ có một cây thước, một ít tiền, và chút hương hoa quế."]] },
{ t: "爱忘名字的侦探", tv: "Chàng thám tử hay quên tên", p: [
  ["苏苏请来了镇上唯一的侦探，一只叫南星的云豹。", "Tô Tô mời đến thám tử duy nhất của trấn, một chàng báo gấm tên Nam Tinh."],
  ["南星拿出一个小本子：“您好，苏……苏什么？”", "Nam Tinh lấy ra một cuốn sổ nhỏ: “Chào cô, Tô… Tô gì nhỉ?”"],
  ["“苏苏。”", "“Tô Tô.”"],
  ["“真好记。”他一边说，一边还是把名字写了下来。", "“Dễ nhớ thật.” Anh vừa nói vừa vẫn ghi cái tên vào sổ."],
  ["苏苏心想：连名字都记不住，这个侦探真的行吗？", "Tô Tô nghĩ thầm: đến tên còn không nhớ nổi, thám tử này có ổn không đây?"]] },
{ t: "字怪来过", tv: "Quái chữ đã đến đây", p: [
  ["南星在窗户外面的泥土上，发现了很多奇怪的小脚印。", "Trên lớp đất ngoài cửa sổ, Nam Tinh phát hiện rất nhiều dấu chân nhỏ kỳ lạ."],
  ["管理员木爷爷看了一眼，叹了口气：“是字怪。它们不偷钱，只爱抢写了字的纸。”", "Ông Mộc thủ thư liếc nhìn rồi thở dài: “Là quái chữ. Chúng không trộm tiền, chỉ thích cướp giấy có chữ.”"],
  ["“太好了！”苏苏说，“那么每打败一个字怪，就能找回一页！”", "“Tốt quá!” Tô Tô nói. “Vậy cứ đánh bại một con quái chữ là tìm lại được một trang!”"],
  ["南星却摇了摇头：“可是字怪不会用尺子，也不会留下钱。”", "Nam Tinh lại lắc đầu: “Nhưng quái chữ không biết dùng thước, cũng chẳng để lại tiền.”"],
  ["“把这些纸撕下来的，是另外一个人。”", "“Người xé những trang giấy này là một người khác.”"]] },
{ t: "码头上的船夫", tv: "Người chèo đò ở bến", p: [
  ["找回来的第一页上，字写得又小又漂亮：", "Trên trang đầu tiên tìm lại được, nét chữ vừa nhỏ vừa đẹp:"],
  ["“今天我在码头认识了一个划船的人。他不爱说话，却送给我一枝桂花。”", "“Hôm nay ở bến tôi quen một người chèo đò. Anh ấy ít nói, nhưng lại tặng tôi một cành hoa quế.”"],
  ["苏苏读了两遍，小声说：“写得真好。”", "Tô Tô đọc hai lần, khẽ nói: “Viết hay thật.”"],
  ["南星看的却是右上角的日期：六十年前的春天。", "Còn Nam Tinh thì nhìn ngày tháng ở góc trên bên phải: mùa xuân sáu mươi năm trước."],
  ["“奇怪，桂花一般秋天才开。看来，那是他自己做的干花。”", "“Lạ nhỉ, hoa quế thường đến mùa thu mới nở. Xem ra đó là hoa khô anh ấy tự làm.”"]] },
{ t: "只有一个故事", tv: "Chỉ một câu chuyện", p: [
  ["字怪又还回来几页，苏苏把它们放在灯下比较。", "Quái chữ lại trả về vài trang, Tô Tô đặt chúng dưới đèn để so sánh."],
  ["《镜湖日记》是很多人一起写的，可是丢掉的这些，全是同一个人的字。", "“Nhật ký Kính Hồ” do nhiều người cùng viết, nhưng những trang bị mất đều là nét chữ của cùng một người."],
  ["每一页都提到了那个划船的人，他叫阿舟。", "Trang nào cũng nhắc đến người chèo đò ấy, anh tên là A Châu."],
  ["“这个人不想要整本日记，”南星说，“他只想拿走这一个故事。”", "“Người này không muốn lấy cả cuốn nhật ký,” Nam Tinh nói, “chỉ muốn mang đi đúng câu chuyện này.”"],
  ["“一个爱情故事。”苏苏轻轻地加了一句。", "“Một câu chuyện tình.” Tô Tô khẽ thêm vào."]] },
{ t: "半夜散步的人", tv: "Người đi dạo lúc nửa đêm", p: [
  ["第一个被怀疑的是程老板，一只又高又胖的野猪。", "Người đầu tiên bị nghi ngờ là ông chủ Trình, một chú lợn rừng vừa cao vừa béo."],
  ["他一直想买下图书馆，把它改成宾馆。", "Ông vẫn luôn muốn mua lại thư viện để đổi thành khách sạn."],
  ["有人看见，星期天晚上十一点，他抱着一个大袋子从图书馆后面走过。", "Có người thấy mười một giờ đêm Chủ nhật, ông ôm một cái túi lớn đi qua phía sau thư viện."],
  ["“我……我在散步！”程老板的脸红了。", "“Tôi… tôi đi dạo!” Ông chủ Trình đỏ mặt."],
  ["苏苏的大耳朵动了动。她听见，袋子里有纸的声音。", "Đôi tai to của Tô Tô khẽ động. Cô nghe thấy trong túi có tiếng giấy."]] },
{ t: "袋子里的秘密", tv: "Bí mật trong chiếc túi", p: [
  ["程老板只好打开袋子，里面全是给孩子看的图画书。", "Ông chủ Trình đành mở túi ra, bên trong toàn là truyện tranh cho trẻ con."],
  ["“我小时候没上过学，认识的字不多。女儿每天让我讲故事，我只能晚上偷偷地练习。”", "“Hồi nhỏ tôi không được đi học, chẳng biết mấy chữ. Con gái ngày nào cũng đòi tôi kể chuyện, tôi đành lén tập đọc vào ban đêm.”"],
  ["苏苏笑了：“以后下了班就来图书馆吧，我教您。”", "Tô Tô mỉm cười: “Sau này tan làm bác cứ đến thư viện nhé, cháu dạy bác.”"],
  ["程老板感动得半天说不出话来。", "Ông chủ Trình cảm động đến nỗi hồi lâu không nói nên lời."],
  ["“对了，”他突然想起来，“那天晚上，我看见二楼有一个白色的影子！”", "“Phải rồi,” ông chợt nhớ ra, “đêm đó tôi thấy trên tầng hai có một cái bóng trắng!”"]] },
{ t: "两个手电筒", tv: "Hai chiếc đèn pin", p: [
  ["当天晚上，南星和苏苏躲在书架后面，等那个白影子再来。", "Tối hôm đó, Nam Tinh và Tô Tô nấp sau giá sách, đợi cái bóng trắng quay lại."],
  ["灯一关，南星的尾巴就紧张得变粗了。", "Đèn vừa tắt, đuôi Nam Tinh đã xù to vì căng thẳng."],
  ["“侦探也怕黑吗？”苏苏忍不住笑了。", "“Thám tử cũng sợ tối à?” Tô Tô không nhịn được cười."],
  ["“所以我总是带两个手电筒。”他把其中一个放到她手里，“一个给我，一个给你。”", "“Nên lúc nào anh cũng mang hai chiếc đèn pin.” Anh đặt một chiếc vào tay cô. “Một cho anh, một cho em.”"],
  ["就在这时候，楼下传来了慢慢的脚步声。", "Đúng lúc ấy, dưới nhà vọng lên tiếng bước chân chậm rãi."]] },
{ t: "窗口的灯", tv: "Ngọn đèn bên cửa sổ", p: [
  ["走进来的不是小偷，是管理员木爷爷。", "Người bước vào không phải kẻ trộm, mà là ông Mộc thủ thư."],
  ["这只老河狸走得很慢，因为他的右腿不太方便。", "Ông hải ly già đi rất chậm, vì chân phải của ông không được tiện."],
  ["他把一盏小灯放在窗口，正好对着湖边的码头。", "Ông đặt một ngọn đèn nhỏ bên cửa sổ, hướng thẳng ra bến đò bên hồ."],
  ["“这是我的老习惯，已经六十年了。”他说。", "“Thói quen cũ của ông đấy, đã sáu mươi năm rồi.” Ông nói."],
  ["“这盏灯是给谁看的？”苏苏问。木爷爷只是笑了笑，没有回答。", "“Ngọn đèn này để cho ai nhìn ạ?” Tô Tô hỏi. Ông Mộc chỉ cười, không trả lời."]] },
{ t: "去看大海", tv: "Đi ngắm biển", p: [
  ["第二天，又一页日记回来了：", "Hôm sau, lại một trang nhật ký trở về:"],
  ["“阿舟说，等桂花开了，我们就坐他的船去南方看大海。”", "“A Châu nói, đợi hoa quế nở, chúng tôi sẽ đi thuyền của anh xuống phương nam ngắm biển.”"],
  ["“九月十五号晚上八点，码头见。我已经把行李收拾好了。”", "“Tám giờ tối ngày mười lăm tháng Chín, gặp nhau ở bến. Tôi đã thu dọn hành lý xong rồi.”"],
  ["苏苏高兴得耳朵都红了：“他们后来一定很幸福！”", "Tô Tô vui đến đỏ cả tai: “Sau đó chắc chắn họ rất hạnh phúc!”"],
  ["南星没说话。他已经看见了下一页上，被泪水弄湿过的字。", "Nam Tinh không nói gì. Anh đã nhìn thấy ở trang kế tiếp những nét chữ từng bị nước mắt làm nhòe."]] },
{ t: "他没有来", tv: "Anh ấy không đến", p: [
  ["“我在码头等到天亮，他没有来。”", "“Tôi đợi ở bến đến sáng, anh ấy không đến.”"],
  ["“也许他从来没有真心喜欢过我。阿舟是个骗子。”", "“Có lẽ anh ấy chưa bao giờ thật lòng thích tôi. A Châu là kẻ lừa dối.”"],
  ["苏苏难过得低下了头，南星急忙在包里找纸巾，小本子却掉在了地上。", "Tô Tô buồn bã cúi đầu, Nam Tinh vội tìm khăn giấy trong túi thì cuốn sổ nhỏ lại rơi xuống đất."],
  ["打开的那一页写着：“苏苏，修书的，大耳朵，笑起来很好看。”", "Trang sổ mở ra viết: “Tô Tô, thợ sửa sách, tai to, cười lên rất đẹp.”"],
  ["两个人都不说话了，只有苏苏的耳朵越来越红。", "Cả hai đều im lặng, chỉ có đôi tai Tô Tô là mỗi lúc một đỏ."]] },
{ t: "第三把钥匙", tv: "Chiếc chìa khóa thứ ba", p: [
  ["南星仔细检查了图书馆的门锁：“这把锁多少年没换了？”", "Nam Tinh kiểm tra kỹ ổ khóa cửa thư viện: “Ổ khóa này bao nhiêu năm chưa thay rồi ạ?”"],
  ["“从来没换过。”木爷爷说，“一共有三把钥匙，我一把，苏苏一把。”", "“Chưa thay bao giờ.” Ông Mộc nói. “Có tất cả ba chiếc chìa, ông một chiếc, Tô Tô một chiếc.”"],
  ["“第三把呢？”", "“Còn chiếc thứ ba ạ?”"],
  ["老人看着窗外的湖水：“六十年前，在这里工作的一位姑娘把它带走了。她叫兰心。”", "Ông lão nhìn mặt hồ ngoài cửa sổ: “Sáu mươi năm trước, một cô gái làm việc ở đây đã mang nó đi. Cô ấy tên Lan Tâm.”"],
  ["苏苏突然明白了：写日记的人，就是兰心！", "Tô Tô chợt hiểu ra: người viết nhật ký chính là Lan Tâm!"]] },
{ t: "一根白羽毛", tv: "Một chiếc lông vũ trắng", p: [
  ["修书的时候，苏苏在书的最里面发现了一根细长的白羽毛。", "Lúc sửa sách, Tô Tô phát hiện trong khe sâu nhất của cuốn sách một chiếc lông vũ trắng thon dài."],
  ["她闻了闻：“是桂花的味道，跟那天早上一样！”", "Cô ngửi thử: “Là mùi hoa quế, giống hệt sáng hôm đó!”"],
  ["南星把所有的线索写在一起：白影子、旧钥匙、桂花、羽毛。", "Nam Tinh viết tất cả manh mối lại với nhau: bóng trắng, chìa khóa cũ, hoa quế, lông vũ."],
  ["“撕日记的人，是一只白鹭。”", "“Người xé nhật ký là một con cò trắng.”"],
  ["“而且她撕的，是自己写的日记。”", "“Và thứ bà ấy xé là nhật ký do chính mình viết.”"]] },
{ t: "旅馆的客人", tv: "Vị khách ở nhà trọ", p: [
  ["镇上只有一家小旅馆，老板娘是一只爱聊天的花猫。", "Cả trấn chỉ có một nhà trọ nhỏ, bà chủ là một cô mèo tam thể thích tán gẫu."],
  ["“白鹭？有啊！一位老太太，在这儿住了一个星期了。”", "“Cò trắng á? Có chứ! Một bà cụ, ở đây được một tuần rồi.”"],
  ["“她每天买一块桂花糕，然后坐在码头上，一直坐到天黑。”", "“Ngày nào bà cũng mua một miếng bánh hoa quế, rồi ra bến ngồi mãi đến khi trời tối.”"],
  ["“她现在在哪个房间？”南星着急地问。", "“Bây giờ bà ở phòng nào ạ?” Nam Tinh sốt ruột hỏi."],
  ["“哎呀，你们来晚了。她刚走，去坐最后一班汽车了！”", "“Ôi chao, hai cháu đến muộn rồi. Bà vừa đi, ra bắt chuyến xe cuối cùng rồi!”"]] },
{ t: "最后一班汽车", tv: "Chuyến xe cuối cùng", p: [
  ["南星刚跑出门就停住了：“汽车站……在左边还是右边？”", "Nam Tinh vừa chạy ra khỏi cửa đã khựng lại: “Bến xe… ở bên trái hay bên phải nhỉ?”"],
  ["“右边！”苏苏拉起他的手就跑。", "“Bên phải!” Tô Tô nắm lấy tay anh kéo chạy."],
  ["他们跑过小桥，跑过市场，远远地看见汽车的门正要关上。", "Họ chạy qua cây cầu nhỏ, chạy qua khu chợ, từ xa đã thấy cửa xe sắp đóng lại."],
  ["“等一下！”苏苏用最大的声音喊，“兰心奶奶！”", "“Đợi một chút!” Tô Tô hét to hết sức. “Bà Lan Tâm ơi!”"],
  ["车门前，那个白色的影子停了下来。", "Trước cửa xe, bóng trắng ấy dừng bước."]] },
{ t: "她回过头来", tv: "Bà quay đầu lại", p: [
  ["一只优雅的老白鹭回过头来，手里还握着一把旧钥匙。", "Một bà cò trắng tao nhã quay đầu lại, trong tay vẫn nắm một chiếc chìa khóa cũ."],
  ["“六十年没有人在这儿叫过我的名字了。”她说。", "“Sáu mươi năm rồi không ai ở đây gọi tên tôi.” Bà nói."],
  ["“日记是我撕的，钱是留给你们修书用的。对不起。”", "“Nhật ký là do tôi xé, tiền là để lại cho các cháu sửa sách. Xin lỗi nhé.”"],
  ["“可是我一走出图书馆，字怪就把那些纸全抢走了。”", "“Nhưng tôi vừa ra khỏi thư viện thì lũ quái chữ đã cướp hết những trang giấy ấy.”"],
  ["南星轻轻地问：“您想把这个故事藏起来吗？”", "Nam Tinh khẽ hỏi: “Bà muốn giấu câu chuyện này đi ạ?”"]] },
{ t: "不是藏，是改", tv: "Không phải giấu, mà là sửa", p: [
  ["“不是藏起来。”兰心摇摇头，“是因为我写错了。”", "“Không phải để giấu.” Lan Tâm lắc đầu. “Mà vì tôi đã viết sai.”"],
  ["她从包里拿出一封信，信封已经变黄了。", "Bà lấy từ trong túi ra một lá thư, phong bì đã ngả vàng."],
  ["“上个月，邻镇的老邮局搬家，工人在柜子后面发现了它。”", "“Tháng trước bưu điện cũ ở trấn bên chuyển nhà, công nhân phát hiện ra nó ở phía sau cái tủ.”"],
  ["“信上写的是我的名字。它迟到了六十年。”", "“Trên thư đề tên tôi. Nó đến muộn sáu mươi năm.”"],
  ["信封的角上，画着一枝小小的桂花。", "Ở góc phong bì có vẽ một cành hoa quế nho nhỏ."]] },
{ t: "迟到六十年的信", tv: "Lá thư đến muộn sáu mươi năm", p: [
  ["“兰心：那天晚上我去码头的时候，桥突然断了，一个孩子掉进了水里。”", "“Lan Tâm: tối hôm đó khi anh đang ra bến thì cầu bất ngờ gãy, một đứa bé rơi xuống nước.”"],
  ["“我把他救了上来，可是我的腿受了重伤，现在躺在邻镇的医院里。”", "“Anh cứu được nó lên, nhưng chân anh bị thương nặng, giờ đang nằm ở bệnh viện trấn bên.”"],
  ["“请你等等我。腿一好，我就回去找你。”", "“Xin em hãy đợi anh. Chân vừa khỏi là anh sẽ về tìm em.”"],
  ["“对不起，我迟到了。——阿舟”", "“Xin lỗi em, anh đến muộn. — A Châu”"],
  ["读到这儿，苏苏的眼泪掉了下来。", "Đọc đến đây, nước mắt Tô Tô rơi xuống."]] },
{ t: "骗子两个字", tv: "Hai chữ “lừa dối”", p: [
  ["“我没收到信，第二天就离开了镜湖镇，再也没回来过。”兰心说。", "“Tôi không nhận được thư, hôm sau đã rời trấn Kính Hồ, không bao giờ trở lại nữa.” Lan Tâm nói."],
  ["“听说下个月这本日记要展览，大家都会看到我写他是个骗子。”", "“Nghe nói tháng sau cuốn nhật ký này sẽ được triển lãm, mọi người đều sẽ thấy tôi viết anh ấy là kẻ lừa dối.”"],
  ["“他为了救人受了伤，我不能让他再受委屈。”", "“Anh ấy bị thương vì cứu người, tôi không thể để anh ấy chịu oan thêm nữa.”"],
  ["“那您为什么不去找他呢？”苏苏问。", "“Vậy sao bà không đi tìm ông ấy ạ?” Tô Tô hỏi."],
  ["老人笑得有点儿苦：“六十年了，他可能早就把我忘了。”", "Bà cụ cười hơi buồn: “Sáu mươi năm rồi, có lẽ anh ấy đã quên tôi từ lâu.”"]] },
{ t: "小本子里的答案", tv: "Câu trả lời trong cuốn sổ", p: [
  ["南星一页一页地翻着他的小本子，突然停住了。", "Nam Tinh lật từng trang cuốn sổ nhỏ, bỗng dừng lại."],
  ["“木爷爷：右腿不方便。每天晚上在窗口放一盏灯，对着码头。六十年。”", "“Ông Mộc: chân phải không tiện. Mỗi tối đặt một ngọn đèn bên cửa sổ, hướng ra bến. Sáu mươi năm.”"],
  ["他慢慢地把这几句话读了出来。", "Anh chậm rãi đọc to mấy câu ấy lên."],
  ["苏苏睁大了眼睛，兰心手里的钥匙掉在了地上。", "Tô Tô mở to mắt, chiếc chìa khóa trong tay Lan Tâm rơi xuống đất."],
  ["“那只河狸……”她的声音在发抖，“他还喜欢桂花吗？”", "“Ông hải ly ấy…” Giọng bà run run. “Ông ấy còn thích hoa quế không?”"]] },
{ t: "以前的名字", tv: "Cái tên ngày trước", p: [
  ["他们先回到图书馆。南星问：“木爷爷，您年轻的时候叫什么名字？”", "Họ về thư viện trước. Nam Tinh hỏi: “Ông Mộc ơi, hồi trẻ ông tên là gì ạ?”"],
  ["老人沉默了很久：“那时候，大家都叫我阿舟。”", "Ông lão im lặng rất lâu: “Hồi ấy, mọi người gọi ông là A Châu.”"],
  ["“等我的腿好了，她已经走了。她说过最喜欢这个图书馆，所以我就留在这儿等她。”", "“Đến khi chân ông khỏi thì cô ấy đã đi rồi. Cô ấy từng nói thích thư viện này nhất, nên ông ở lại đây đợi.”"],
  ["正在学写字的程老板站了起来：“那个掉进水里的孩子，是我爸爸！他找了您一辈子！”", "Ông chủ Trình đang tập viết bỗng đứng bật dậy: “Đứa bé rơi xuống nước ấy là bố tôi! Bố đã tìm ông cả đời!”"],
  ["苏苏把一枝桂花放到木爷爷手里：“今天晚上八点，码头见。”", "Tô Tô đặt một cành hoa quế vào tay ông Mộc: “Tám giờ tối nay, gặp nhau ở bến ạ.”"]] },
{ t: "码头见", tv: "Gặp nhau ở bến", p: [
  ["晚上八点，月亮照在湖面上，码头上站着一只老白鹭。", "Tám giờ tối, trăng soi xuống mặt hồ, trên bến có một bà cò trắng đứng đợi."],
  ["木爷爷一步一步地走过去，手里拿着那枝桂花。", "Ông Mộc bước từng bước lại gần, tay cầm cành hoa quế ấy."],
  ["“对不起，”他说，“我迟到了。”", "“Xin lỗi em,” ông nói, “anh đến muộn.”"],
  ["兰心擦了擦眼泪，笑了：“没关系，我也刚到。”", "Lan Tâm lau nước mắt, mỉm cười: “Không sao, em cũng vừa mới tới.”"],
  ["远处的桥上，苏苏悄悄地握住了南星的手。", "Trên cây cầu phía xa, Tô Tô lặng lẽ nắm lấy tay Nam Tinh."]] },
{ t: "新的一页", tv: "Một trang mới", p: [
  ["苏苏把找回来的二十三页一张一张地修好，放回了日记里。", "Tô Tô sửa lại từng trang trong hai mươi ba trang tìm được, đặt trở về cuốn nhật ký."],
  ["兰心没有改以前写的字，只在后面加了新的一页：", "Lan Tâm không sửa những chữ đã viết ngày trước, chỉ thêm một trang mới ở phía sau:"],
  ["“他来了。只是路有点儿远，走了六十年。”", "“Anh ấy đã đến. Chỉ là đường hơi xa, đi mất sáu mươi năm.”"],
  ["程老板不想开宾馆了，他出钱修好了图书馆的屋顶。", "Ông chủ Trình không muốn mở khách sạn nữa, ông bỏ tiền sửa lại mái thư viện."],
  ["展览那天，他站在最前面，大声地给女儿读完了整个故事。", "Hôm triển lãm, ông đứng ở hàng đầu, đọc to trọn vẹn câu chuyện cho con gái nghe."]] },
{ t: "不用写的名字", tv: "Cái tên không cần ghi", p: [
  ["南星又把小本子忘在了图书馆。苏苏打开看了看，心里有点儿难过。", "Nam Tinh lại để quên cuốn sổ ở thư viện. Tô Tô mở ra xem, trong lòng hơi buồn."],
  ["“最近这几页，怎么一次都没有写我？”", "“Mấy trang gần đây sao chẳng có lần nào viết về em vậy?”"],
  ["南星的尾巴紧张地动来动去：“容易忘的事，我才需要写下来。”", "Đuôi Nam Tinh ve vẩy đầy căng thẳng: “Chỉ những việc dễ quên anh mới cần ghi lại.”"],
  ["“你的事，我不用写也记得。”", "“Chuyện của em, anh không cần ghi cũng nhớ.”"],
  ["窗外的桂花开了。这时候，电话响了：“侦探先生，湖中间的小岛上，有人在敲钟，可是那儿根本没有钟！”", "Ngoài cửa sổ, hoa quế đã nở. Đúng lúc ấy, điện thoại reo: “Thưa thám tử, trên hòn đảo nhỏ giữa hồ có người đang gõ chuông, nhưng ở đó làm gì có chuông!”"]] },
] };
