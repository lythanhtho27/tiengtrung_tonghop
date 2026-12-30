/* ==========================================================================
   BUỔI HỌC HÔM NAY — gom cả buổi học hằng ngày vào một trang
   Bước 1. Ôn tập đến hạn: gom thẻ đến hạn từ MỌI nguồn SRS trong localStorage, ôn kiểu flashcard
           và ghi kết quả ngược lại đúng key, đúng thẻ, bằng công thức schedule của chính trang đó:
             hsk      hsk_lotrinh_v1.srs[id]            id "3-帮忙"   (hsk_lotrinh/hsk_lotrinh.js)
             boya     boya_learning_progress_v2.srs[id] id "tc1_3_5"  (boya_learning/boya_learning.js)
             tv       boya_tv_srs[id] + boya_tv_days    id "tc1_3_5"  (tuvung/tuvung.js)
             wl       hsk_wl_srs_v3[id] + hsk_wl_json_progress_v2.daily, id "L1-0001" (word_learning/word_learning.js)
             my       hoc_mywords_v1 qua API shared/mywords.js (HocMyWords)
             sent     hoc_sentences_v1 qua API shared/sentences.js (HocSentences) — thẻ "✂️ Câu của tôi" (điền từ),
                      KHÔNG gộp với thẻ từ, mỗi câu là một lượt hỏi riêng
           Cùng chữ Hán (đã bỏ chú thích ngoặc) đến hạn ở nhiều nguồn -> chỉ hỏi MỘT lần,
           điểm chấm áp dụng cho mọi thẻ đó (mỗi thẻ theo schedule của nguồn mình).
   Bước 2. Học bài mới: 1–2 bài nên học tiếp của chặng hiện tại (logic chặng giống index.html).
   Bước 3. Đọc 1 bài: gợi ý từ doc_them/doc_index.js (nạp lười) + tiến độ doc_them_v1.read[id] = {done, at, rr[]}:
           chương kế của bộ truyện đang đọc dở, bài đến hạn đọc lại (quy tắc rr giống doc_them: 1 lần → +3 ngày,
           2 lần → +7 ngày, ≥ 3 lần thôi nhắc), 1–2 bài "vừa sức" (% từ đã biết 90–95%).
           Xong khi hôm nay đọc xong ít nhất một bài (rr hoặc at thuộc hôm nay).
   - Hiển thị: luyen_tap/lt_data.js (LT_DATA.words[id] = [hz, py, nghĩa], LT_DATA.sents),
     shared/dict_vi.js (HOC_DICT.w[hz] = [py, HV, nghĩa], HOC_DICT.c[chữ] = [py, HV]).
   - Kiểu thẻ ôn (settings.cardMode): "mix" (trộn 50/30/20, thẻ reps ≤ 1 luôn là Chữ → nghĩa) / "hz" Chữ → nghĩa /
     "vi" Nghĩa → chữ / "listen" Nghe → nghĩa. Chỉ đo rt ở kiểu Chữ → nghĩa (lần hỏi đầu).
   - Mặt sau thẻ: mỗi chữ có data-zizu (bảng Họ chữ, shared/zizu.js) + ghi chú gợi nhớ (shared/notes.js, HocNotes).
   - Từ cứng đầu: số lần quên max(lapses, wrong) của một thẻ ≥ HARD_MIN ở bất kỳ nguồn nào (gộp theo chữ Hán,
     lấy giá trị lớn nhất giữa các nguồn để không đếm trùng một lần quên đã ghi vào nhiều nguồn).
     "Luyện riêng" = phiên ôn bất kể hạn, KHÔNG ghi gì vào lịch SRS / bộ đếm ngày.
   - Ôn chủ động (settings.review = "active"): settings.answer "choose" = chọn chữ / ghép chữ / thanh điệu / nghe chọn / điền câu / Đúng–Sai,
     "type" = gõ chữ Hán hoặc pinyin (xem pickActive).
   - Lưu: "hom_nay_v1" = { settings{limit, speak, review, answer, cardMode, …}, days{date:{r, ok, steps}}, streak } (đồng bộ qua sync.js),
     tóm tắt qua HocProgress.save("hom_nay", …).
   ========================================================================== */
(function () {
    "use strict";

    const STORE = "hom_nay_v1";
    const DAY = 86400000;
    const RELEARN_MS = 10 * 60000;
    const SLOW_MS = 3000;
    const STREAK_MIN = 10;          // ôn ≥ 10 thẻ trong ngày (hoặc xong bước 2/3) mới tính vào chuỗi ngày học
    const BOYA_STREAK_MIN = 10;     // boya_learning: STREAK_MIN của trang đó
    const HARD_MIN = 4;             // quên ≥ 4 lần -> "từ cứng đầu"
    const HARD_SHOW = 8;            // số từ cứng đầu hiện sẵn trên trang chính
    const MODES = { hz: "Chữ → nghĩa", vi: "Nghĩa → chữ", listen: "Nghe → nghĩa" };
    const SRC = {
        hsk:  { name: "HSK",        order: 0 },
        boya: { name: "Boya",       order: 1 },
        tv:   { name: "Boya TC",    order: 2 },
        wl:   { name: "HSK 3.0",    order: 3 },
        my:   { name: "Từ của tôi", order: 4 },
    };
    const SENT_LABEL = "Câu của tôi";
    const LT = window.LT_DATA || { words: {}, sents: [] };
    const DICT = window.HOC_DICT || { w: {}, c: {} };

    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const fmt = n => Number(n || 0).toLocaleString("vi-VN");
    function dayKey(t) {
        const d = new Date(t === undefined ? Date.now() : t);
        return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }
    function startOfDay(t) { const d = new Date(t === undefined ? Date.now() : t); d.setHours(0, 0, 0, 0); return d.getTime(); }
    function yesterdayKey() { return dayKey(startOfDay() - DAY / 2); }
    function readJSON(k, fb) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }
    function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { console.warn("Không lưu được " + k, e); return false; } }
    // Bỏ chú thích trong ngoặc: "（杯）子" -> "杯子", "打（电话）" -> "打" (giống luyen_tap.js)
    function cleanHz(s) {
        let t = String(s || "").replace(/[※＊*]/g, "").replace(/[（(]([^）)]*)[）)](?=[一-鿿])/g, "$1");     // ※ / * = ký hiệu chú thích của sách Boya
        t = t.replace(/\s*[（(][^）)]*[）)]\s*/g, "");
        return t.replace(/\s+/g, "").trim() || String(s || "");
    }
    const HAN = /[㐀-鿿]/;

    // ====================================================================== Công thức lập lịch của từng trang
    // (chép nguyên văn, mỗi trang giữ một bản riêng — sửa ở trang gốc thì nhớ sửa ở đây)

    // hsk_lotrinh/hsk_lotrinh.js: schedule() — boya_learning.js dùng bản giống hệt
    function scheduleHsk(c, rating, preview) {
        const n = Object.assign({}, c);
        n.last = Date.now();
        if (rating === 1) {
            n.reps = 0; n.lapses = (n.lapses || 0) + 1; n.ef = Math.max(1.3, n.ef - 0.2);
            n.iv = 0; n.due = Date.now() + 10 * 60000;
            return n;
        }
        let iv;
        if (rating === 2) { iv = Math.max(1, Math.round(c.iv * 1.2)); n.ef = Math.max(1.3, n.ef - 0.15); }
        else if (rating === 3) { iv = c.iv < 1 ? 1 : (c.reps <= 1 ? Math.max(3, c.iv + 1) : Math.round(c.iv * c.ef)); }
        else { iv = c.iv < 1 ? 3 : Math.round(Math.max(4, c.iv * c.ef * 1.3)); n.ef = n.ef + 0.15; }
        iv = Math.min(iv, 365);
        if (!preview && window.HocSRS) iv = HocSRS.fuzzIv(iv);
        n.iv = iv; n.reps = (c.reps || 0) + 1;
        n.due = startOfDay() + n.iv * DAY;
        return n;
    }
    // boya_learning/boya_learning.js: schedule() (chép từ hsk_lotrinh)
    const scheduleBoya = scheduleHsk;
    // tuvung/tuvung.js: schedule() (RELEARN_MS = 10 phút)
    function scheduleTv(c, rating, preview) {
        const n = Object.assign({}, c);
        n.last = Date.now();
        if (rating === 1) {
            n.reps = 0; n.lapses = (n.lapses || 0) + 1; n.ef = Math.max(1.3, n.ef - 0.2);
            n.iv = 0; n.due = Date.now() + RELEARN_MS;
            return n;
        }
        let iv;
        if (rating === 2) { iv = Math.max(1, Math.round(c.iv * 1.2)); n.ef = Math.max(1.3, n.ef - 0.15); }
        else if (rating === 3) { iv = c.iv < 1 ? 1 : (c.reps <= 1 ? Math.max(3, c.iv + 1) : Math.round(c.iv * c.ef)); }
        else { iv = c.iv < 1 ? 3 : Math.round(Math.max(4, c.iv * c.ef * 1.3)); n.ef = n.ef + 0.15; }
        iv = Math.min(iv, 365);
        if (!preview && window.HocSRS) iv = HocSRS.fuzzIv(iv);
        n.iv = iv; n.reps = (c.reps || 0) + 1;
        n.due = startOfDay() + n.iv * DAY;
        return n;
    }
    // tuvung/tuvung.js: trackMistake() — sổ lỗi: sai -> +1; đúng 3 lần liên tiếp -> -1
    function trackMistakeTv(c, ok) {
        if (ok) {
            c.streak = (c.streak || 0) + 1;
            if (c.wrong > 0 && c.streak >= 3) { c.wrong--; c.streak = 0; }
        } else {
            c.streak = 0;
            c.wrong = Math.min(5, (c.wrong || 0) + 1);
        }
    }
    // word_learning/word_learning.js: scheduleCard()
    function scheduleWl(c, rating, preview) {
        const n = Object.assign({}, c);
        n.last = Date.now();
        if (rating === 1) {
            n.reps = 0; n.lapses = (n.lapses || 0) + 1; n.ef = Math.max(1.3, (n.ef || 2.5) - 0.2);
            n.iv = 0; n.due = Date.now() + RELEARN_MS;
            return n;
        }
        const ef = c.ef || 2.5;
        const civ = c.iv || 0;
        let iv;
        if (rating === 2) { iv = Math.max(1, Math.round(civ * 1.2)); n.ef = Math.max(1.3, ef - 0.15); }
        else if (rating === 3) { iv = civ < 1 ? 1 : ((c.reps || 0) <= 1 ? Math.max(3, civ + 1) : Math.round(civ * ef)); }
        else { iv = civ < 1 ? 3 : Math.round(Math.max(4, civ * ef * 1.3)); n.ef = ef + 0.15; }
        iv = Math.min(iv, 365);
        if (!preview && window.HocSRS) iv = HocSRS.fuzzIv(iv);
        n.iv = iv; n.reps = (c.reps || 0) + 1;
        n.due = startOfDay() + n.iv * DAY;
        return n;
    }
    // shared/mywords.js: HocMyWords.schedule()
    function scheduleMy(c, rating, preview) {
        if (window.HocMyWords) return HocMyWords.schedule(c, rating, preview);
        return scheduleHsk(Object.assign({ ef: 2.5, iv: 0, reps: 0, lapses: 0 }, c), rating, preview);
    }
    // Trung bình trượt thời gian nhận diện (giống updateRT() của hsk_lotrinh / tuvung / word_learning)
    function rtMix(c, ms, ok) {
        ms = Math.max(150, Math.min(ms, 15000));
        if (!ok) ms = Math.max(ms, SLOW_MS + 500);   // trả lời sai = coi như chưa nhận diện được
        c.rt = c.rt ? Math.round(c.rt * 0.6 + ms * 0.4) : Math.round(ms);
        return ms;
    }
    function ivText(iv) {
        if (iv === 0) return "10 phút";
        if (iv < 30) return iv + " ngày";
        if (iv < 365) return Math.round(iv / 30) + " tháng";
        return "1 năm";
    }

    // Cập nhật một phần bản tóm tắt của trang khác (để trang chủ thấy số thẻ đến hạn mới ngay)
    function patchSummary(page, fn) {
        if (!window.HocProgress) return;
        const s = HocProgress.load(page);
        if (!s) return;
        try { fn(s); HocProgress.save(page, s); } catch (e) { console.warn(e); }
    }
    function countDue(map, filter) {
        const now = Date.now();
        let n = 0;
        for (const id in map) { const c = map[id]; if (c && c.due <= now && (!filter || filter(id))) n++; }
        return n;
    }

    // ====================================================================== Nguồn thẻ
    // Mỗi nguồn: list(now) -> [{ id, card }] thẻ đến hạn; info(id, card) -> {hz, py, vi, ...};
    // rate(id, rating, ms|null) -> đọc lại key, chấm thẻ, ghi lại (đọc – sửa – ghi để không đè dữ liệu tab khác)
    // Cấp HSK đang tạm ẩn khỏi buổi ôn (settings.skipLv): thẻ giữ nguyên lịch, chỉ không hỏi ở trang này
    function hskLevelOf(id) { return parseInt(id, 10) || 0; }
    function hskSkipped(id) {
        const s = S && S.settings && S.settings.skipLv;
        return !!(s && s.length && s.indexOf(hskLevelOf(id)) >= 0);
    }
    // Số thẻ HSK đến hạn theo từng cấp (tính cả cấp đang ẩn)
    function hskDueByLevel(now) {
        const srs = (readJSON("hsk_lotrinh_v1", {}) || {}).srs || {}, out = {};
        for (const id in srs) {
            const c = srs[id];
            if (c && c.due <= now && LT.words[id]) { const lv = hskLevelOf(id); out[lv] = (out[lv] || 0) + 1; }
        }
        return out;
    }

    // Boya: chia tầng (settings.boyaTier) & tạm ẩn quyển (settings.skipBooks) — logic ở HocSRS.boya (shared/srs_util.js)
    const BT = window.HocSRS && HocSRS.boya;
    const boyaHidden = id => !!(BT && BT.hidden(id));
    const boyaExt = id => !!(BT && BT.ext(id));
    // Số thẻ Boya (boya_learning + boya_tv) đến hạn theo quyển (tính cả quyển đang ẩn; bỏ tên riêng khi bật chia tầng)
    function boyaDueByBook(now) {
        const out = {}, o = BT ? BT.opts() : { tier: false, skip: [] };
        const scan = m => { for (const id in (m || {})) { const c = m[id]; if (c && c.due <= now && LT.words[id] && !(o.tier && BT && BT.tier(id) === "p")) { const b = id.split("_")[0]; out[b] = (out[b] || 0) + 1; } } };
        scan(((readJSON("boya_learning_progress_v2", {}) || {}).srs) || {});
        scan(readJSON("boya_tv_srs", {}) || {});
        return out;
    }

    const SOURCES = {
        hsk: {
            key: "hsk_lotrinh_v1",
            list(now) {
                const S = readJSON(this.key, null);
                const srs = (S && S.srs) || {};
                return Object.keys(srs).filter(id => srs[id] && srs[id].due <= now && !hskSkipped(id)).map(id => ({ id, card: srs[id] }));
            },
            info(id) {
                const w = LT.words[id];
                if (w) return { hz: w[0], py: w[1], vi: w[2] };
                const hz = id.slice(id.indexOf("-") + 1);
                return { hz, py: "", vi: "" };
            },
            schedule: scheduleHsk,
            rate(id, r, ms) {
                const S = readJSON(this.key, null);
                if (!S || !S.srs || !S.srs[id]) return null;
                const old = S.srs[id];
                const rt = old.rt;
                const n = scheduleHsk(old, r);
                if (rt) n.rt = rt;
                S.days = S.days || {};
                const k = dayKey();
                const d = S.days[k] || (S.days[k] = { n: 0, r: 0, c: 0, t: 0 });
                // hsk_lotrinh rate(): đo tốc độ khi mặt trước là chữ Hán và không phải lượt ôn lại
                if (ms != null) {
                    const m = rtMix(n, ms, r >= 3);
                    if (r >= 3) { d.ms = (d.ms || 0) + m; d.mc = (d.mc || 0) + 1; }
                }
                S.srs[id] = n;
                d.r = (d.r || 0) + 1; d.t = (d.t || 0) + 1; if (r >= 3) d.c = (d.c || 0) + 1;   // d.r++; logAnswer(r >= 3)
                writeJSON(this.key, S);
                return n;
            },
            summary() {
                const S = readJSON(this.key, null);
                if (!S) return;
                const d = (S.days || {})[dayKey()] || {};
                patchSummary("hsk_lotrinh", s => {
                    s.due = countDue(S.srs || {}, id => !!LT.words[id]);
                    s.today = Object.assign({}, s.today, { n: d.n || 0, r: d.r || 0 });
                });
            },
        },
        boya: {
            key: "boya_learning_progress_v2",
            list(now) {
                const P = readJSON(this.key, null);
                const srs = (P && P.srs) || {};
                // boya_learning dueIds() chỉ tính từ có trong dữ liệu sách
                return Object.keys(srs).filter(id => srs[id] && srs[id].due <= now && LT.words[id] && !boyaHidden(id)).map(id => ({ id, card: srs[id] }));
            },
            info(id) { const w = LT.words[id] || []; return { hz: w[0] || "", py: w[1] || "", vi: w[2] || "" }; },
            schedule: scheduleBoya,
            rate(id, r) {
                const P = readJSON(this.key, null);
                if (!P || !P.srs || !P.srs[id]) return null;
                const n = scheduleBoya(P.srs[id], r);    // boya_learning không đo rt khi ôn
                if (boyaExt(id)) BT.stretch(n, r);       // từ mở rộng: giãn ×1,5 (giống rateWord của boya_learning)
                P.srs[id] = n;
                // addActivity('r'): đếm thẻ ôn, streak tăng khi trong ngày q + r ≥ 10
                P.days = P.days || {};
                const k = dayKey();
                const d = P.days[k] || (P.days[k] = { q: 0, r: 0, c: 0, rd: 0 });
                d.r = (d.r || 0) + 1;
                P.streak = P.streak || { count: 0, last: "", best: 0 };
                const units = (d.q || 0) + (d.r || 0);
                if (units >= BOYA_STREAK_MIN && P.streak.last !== k) {
                    P.streak.count = P.streak.last === yesterdayKey() ? (P.streak.count || 0) + 1 : 1;
                    P.streak.last = k;
                    P.streak.best = Math.max(P.streak.best || 0, P.streak.count);
                }
                writeJSON(this.key, P);
                return n;
            },
            summary() {
                const P = readJSON(this.key, null);
                if (!P) return;
                const d = (P.days || {})[dayKey()] || {};
                const st = P.streak || {};
                patchSummary("boya_learning", s => {
                    s.due = countDue(P.srs || {}, id => !!LT.words[id] && !boyaHidden(id));
                    s.today = Object.assign({}, s.today, { n: d.n || 0, r: d.r || 0, q: d.q || 0 });
                    s.streak = (st.last === dayKey() || st.last === yesterdayKey()) ? (st.count || 0) : 0;
                });
            },
        },
        tv: {
            key: "boya_tv_srs",
            daysKey: "boya_tv_days",
            list(now) {
                const srs = readJSON(this.key, {}) || {};
                return Object.keys(srs).filter(id => srs[id] && srs[id].due <= now && LT.words[id] && !boyaHidden(id)).map(id => ({ id, card: srs[id] }));
            },
            info(id) { const w = LT.words[id] || []; return { hz: w[0] || "", py: w[1] || "", vi: w[2] || "" }; },
            schedule: scheduleTv,
            rate(id, r, ms) {
                const srs = readJSON(this.key, null);
                if (!srs || !srs[id]) return null;
                // tuvung rateWord(): schedule + sổ lỗi (trackMistake)
                const before = srs[id];
                const wasLearned = before.reps > 0 || before.iv > 0;
                const n = scheduleTv(before, r);
                if (boyaExt(id)) BT.stretch(n, r);
                if (r === 1) { if (wasLearned) trackMistakeTv(n, false); else n.streak = 0; }
                else trackMistakeTv(n, true);
                // gradeFlashcard(): đo tốc độ khi mặt trước là chữ Hán
                if (ms != null) rtMix(n, ms, r >= 3);
                srs[id] = n;
                writeJSON(this.key, srs);
                const days = readJSON(this.daysKey, {}) || {};
                const k = dayKey();
                const d = days[k] || (days[k] = { n: 0, r: 0 });
                d.r = (d.r || 0) + 1;
                const keys = Object.keys(days).sort();       // pruneDays(): giữ 60 ngày
                while (keys.length > 60) delete days[keys.shift()];
                writeJSON(this.daysKey, days);
                return n;
            },
            summary() {
                const srs = readJSON(this.key, {}) || {};
                const d = (readJSON(this.daysKey, {}) || {})[dayKey()] || {};
                patchSummary("tuvung", s => {
                    s.due = countDue(srs, id => !!LT.words[id] && !boyaHidden(id));
                    s.today = Object.assign({}, s.today, { n: d.n || 0, r: d.r || 0 });
                });
            },
        },
        wl: {
            key: "hsk_wl_srs_v3",
            progKey: "hsk_wl_json_progress_v2",
            list(now) {
                const srs = readJSON(this.key, {}) || {};
                return Object.keys(srs).filter(id => srs[id] && srs[id].due <= now && srs[id].hz).map(id => ({ id, card: srs[id] }));
            },
            info(id, c) { c = c || {}; return { hz: c.hz || "", py: c.py || "", vi: c.vi || "" }; },
            schedule: scheduleWl,
            rate(id, r, ms) {
                const srs = readJSON(this.key, null);
                if (!srs || !srs[id]) return null;
                const n = scheduleWl(srs[id], r);
                // handleFlashcardRate(): updateRT(id, flipMs, rating >= 2) khi mặt trước là chữ Hán
                if (ms != null) rtMix(n, ms, r >= 2);
                srs[id] = n;
                writeJSON(this.key, srs);
                // bumpDaily('r'): state.daily = { d, n, r } trong hsk_wl_json_progress_v2
                const prog = readJSON(this.progKey, {}) || {};
                const k = dayKey();
                if (!prog.daily || prog.daily.d !== k) prog.daily = { d: k, n: 0, r: 0 };
                prog.daily.r = (prog.daily.r || 0) + 1;
                writeJSON(this.progKey, prog);
                return n;
            },
            summary() {
                const srs = readJSON(this.key, {}) || {};
                const prog = readJSON(this.progKey, {}) || {};
                const d = prog.daily && prog.daily.d === dayKey() ? prog.daily : { n: 0, r: 0 };
                patchSummary("word_learning", s => {
                    s.due = countDue(srs);
                    s.today = Object.assign({}, s.today, { n: d.n || 0, r: d.r || 0 });
                });
            },
        },
        my: {
            key: "hoc_mywords_v1",
            list(now) {
                if (!window.HocMyWords) return [];
                return HocMyWords.due(now).map(e => ({ id: e.hz, card: e.card, entry: e }));
            },
            info(id) {
                const e = (window.HocMyWords && HocMyWords.get(id)) || { hz: id };
                return { hz: e.hz, py: e.py || "", vi: e.vi || "", hv: e.hv || "", ex: e.ex || "", exvi: e.exvi || "" };
            },
            schedule: scheduleMy,
            rate(id, r, ms) {
                if (!window.HocMyWords) return null;
                const e = HocMyWords.get(id);
                if (!e || !e.card) return null;
                const rt = e.card.rt;
                const n = scheduleMy(e.card, r);
                if (rt) n.rt = rt;
                if (ms != null) rtMix(n, ms, r >= 3);
                HocMyWords.update(id, { card: n });
                return n;
            },
            summary() {},
        },
    };
    const SRC_KEYS = Object.keys(SOURCES);

    // ====================================================================== Trạng thái trang
    const DEFAULT = { settings: { limit: 50, speak: true, review: "active", answer: "choose", qtOff: [], storyEx: true, autoNext: false, cardMode: "mix", skipLv: [], readGoal: 3, grammar: false, freqTier: true, npReview: false, npStep: false, npGoal: 8, boyaTier: true, skipBooks: [], sentShare: 0.2, dayTheme: true, cluster: false, boss: true }, days: {}, streak: { count: 0, last: "", best: 0 } };
    let S = loadState();
    function loadState() {
        const o = readJSON(STORE, {}) || {};
        const s = Object.assign({}, DEFAULT, o);
        s.settings = Object.assign({}, DEFAULT.settings, o.settings || {});
        // 12/2026: người dùng muốn bỏ ngữ pháp khỏi Buổi học hôm nay → tắt một lần cả 3 phần (bước Ngữ pháp, câu ngữ pháp HSK và
        // thẻ ngữ pháp Boya trong phần ôn); vẫn bật lại được trong ⚙️ Cài đặt. Ghi ngay để trang chủ cũng thôi đếm phần ngữ pháp.
        if (!s.settings.gramOff) {
            Object.assign(s.settings, { grammar: false, npReview: false, npStep: false, gramOff: 1 });
            writeJSON(STORE, s);
        }
        if (!s.days || typeof s.days !== "object") s.days = {};
        s.streak = Object.assign({}, DEFAULT.streak, o.streak || {});
        return s;
    }
    function today() {
        const k = dayKey();
        const d = S.days[k] || (S.days[k] = { r: 0, ok: false, steps: {} });
        d.steps = d.steps || {};
        return d;
    }
    function save() {
        S = Object.assign(loadState(), { settings: S.settings, days: S.days, streak: S.streak });
        const keys = Object.keys(S.days).sort();
        while (keys.length > 90) delete S.days[keys.shift()];
        writeJSON(STORE, S);
        writeSummary();
    }
    function currentStreak() {
        const st = S.streak || {};
        return (st.last === dayKey() || st.last === yesterdayKey()) ? (st.count || 0) : 0;
    }
    // Ngày "đạt" khi ôn ≥ 10 thẻ hoặc xong bước 2 (bài mới) / bước 3 (đọc)
    function checkDayOk() {
        const d = today();
        const ok = (d.r || 0) >= STREAK_MIN || !!d.steps.learn || !!d.steps.gram || !!d.steps.read || readCountToday() > 0;
        const k = dayKey();
        if (ok && S.streak.last !== k) {
            S.streak.count = S.streak.last === yesterdayKey() ? (S.streak.count || 0) + 1 : 1;
            S.streak.last = k;
            S.streak.best = Math.max(S.streak.best || 0, S.streak.count);
            d.ok = true;
            return true;
        }
        if (ok) d.ok = true;
        return false;
    }
    let lastDueCount = 0;
    function writeSummary() {
        if (!window.HocProgress) return;
        const d = S.days[dayKey()] || { r: 0, steps: {} };
        HocProgress.save("hom_nay", {
            next: "Buổi học hôm nay", nextUrl: "hom_nay/hom_nay.html",
            due: lastDueCount,
            today: { n: 0, r: d.r || 0 },
            streak: currentStreak(),
            steps: Object.assign({}, d.steps),
        });
    }

    // ====================================================================== Gom thẻ đến hạn + gộp trùng
    function dictInfo(hz) {
        const w = DICT.w && DICT.w[hz];
        let hv = w && w[1] ? w[1] : "";
        if (!hv && DICT.c) {          // ghép Hán Việt từng chữ nếu từ không có trong từ điển
            const chars = Array.from(hz).filter(ch => HAN.test(ch));
            const parts = chars.map(ch => DICT.c[ch] && DICT.c[ch][1]);
            if (chars.length && parts.every(Boolean)) hv = parts.join(" ");
        }
        return { py: w ? w[0] : "", hv, vi: w ? w[2] : "" };
    }
    // Gom thẻ có due <= now của mọi nguồn, gộp theo chữ Hán (now = Infinity: mọi thẻ)
    function gatherGroups(now) {
        const groups = new Map();
        SRC_KEYS.forEach(src => {
            let list = [];
            try { list = SOURCES[src].list(now); } catch (e) { console.warn("Không đọc được nguồn " + src, e); }
            list.forEach(({ id, card }) => {
                const inf = SOURCES[src].info(id, card);
                if (!inf.hz || !HAN.test(inf.hz)) return;
                const key = cleanHz(inf.hz);
                let g = groups.get(key);
                if (!g) { g = { key, hz: key, cards: [], info: {} }; groups.set(key, g); }
                g.cards.push({ src, id, card });
                // thông tin hiển thị: lấy giá trị đầu tiên có được theo thứ tự nguồn
                ["py", "vi", "hv", "ex", "exvi"].forEach(f => { if (!g.info[f] && inf[f]) g.info[f] = inf[f]; });
            });
        });
        const out = Array.from(groups.values());
        out.forEach(g => {
            g.cards.sort((a, b) => SRC[a.src].order - SRC[b.src].order);
            const di = dictInfo(g.hz);
            g.py = g.info.py || di.py;
            g.vi = g.info.vi || di.vi;
            g.hv = g.info.hv || di.hv;
            g.minDue = Math.min.apply(null, g.cards.map(c => c.card.due || 0));
            g.lapses = Math.max.apply(null, g.cards.map(c => (c.card.lapses || 0) + (c.card.wrong || 0)));
            g.forgot = Math.max.apply(null, g.cards.map(c => forgotCount(c.card)));
            // chỉ có thẻ Boya và mọi thẻ đều là từ mở rộng (ngoài HSK 1–6) -> ôn nhận diện; có thẻ HSK/HSK 3.0/Từ của tôi thì ôn đầy đủ
            g.ext = g.cards.every(c => (c.src === "boya" || c.src === "tv") && boyaExt(c.id));
        });
        return out;
    }
    // Từ non: khoảng ôn của nhóm < 7 ngày (mới học / vừa quên) — ba lần ôn đầu là lúc dễ quên nhất, nên được ưu tiên khi phải cắt bớt thẻ
    const YOUNG_IV = 7, YOUNG_SHARE = 0.6;
    function groupIv(g) { return Math.max.apply(null, g.cards.map(c => (c.card && c.card.iv) || 0)); }
    function isYoung(g) { return groupIv(g) < YOUNG_IV; }
    // Chọn n nhóm từ danh sách đã sắp: giữ ít nhất 60% chỗ cho từ non (nhiều hơn nếu thiếu thẻ cũ), giữ nguyên thứ tự
    function pickWithYoung(list, n) {
        if (list.length <= n) return { groups: list, youngLeft: 0, oldLeft: 0 };
        const young = list.filter(isYoung), old = list.filter(g => !isYoung(g));
        const ny = Math.min(young.length, Math.max(Math.round(n * YOUNG_SHARE), n - old.length));
        const no = Math.min(old.length, n - ny);
        const keep = new Set(young.slice(0, ny).concat(old.slice(0, no)));
        return { groups: list.filter(g => keep.has(g)), youngLeft: young.length - ny, oldLeft: old.length - no, young: young.length };
    }
    // Số lần quên của một thẻ: lapses (SM-2) hoặc wrong (sổ lỗi boya_tv), lấy giá trị lớn hơn vì một lần sai tăng cả hai
    function forgotCount(c) { return Math.max((c && c.lapses) || 0, (c && c.wrong) || 0); }
    function collectDue(now) {
        now = now || Date.now();
        const out = gatherGroups(now);
        // Quá hạn lâu trước (theo ngày), cùng mức thì hay quên trước
        out.sort((a, b) => {
            const oa = Math.floor((now - a.minDue) / DAY), ob = Math.floor((now - b.minDue) / DAY);
            return (ob - oa) || (b.lapses - a.lapses) || (a.minDue - b.minDue);
        });
        return out;
    }
    // Từ cứng đầu: mọi thẻ (bất kể hạn) có số lần quên ≥ HARD_MIN
    function collectHard() {
        const out = gatherGroups(Infinity).filter(g => g.forgot >= HARD_MIN);
        out.sort((a, b) => (b.forgot - a.forgot) || (a.minDue - b.minDue));
        return out;
    }

    // Câu ví dụ: của chính thẻ (Từ của tôi / câu của id trong LT_DATA), không có thì tìm câu chứa từ
    let SENT_BY_OWNER = null;
    function sentIndex() {
        if (SENT_BY_OWNER) return SENT_BY_OWNER;
        SENT_BY_OWNER = new Map();
        const add = arr => (arr || []).forEach(s => { if (!SENT_BY_OWNER.has(s[0])) SENT_BY_OWNER.set(s[0], s); });
        add(LT.sents);
        if (window.LT_DATA_WL) add(window.LT_DATA_WL.sents);
        return SENT_BY_OWNER;
    }
    function exampleFor(g) {
        if (g.info.ex) return { zh: g.info.ex, py: "", vi: g.info.exvi || "" };
        const idx = sentIndex();
        for (const c of g.cards) {
            const s = idx.get(c.id);
            if (s) return { zh: s[1].replace(/\|/g, ""), py: s[2], vi: s[3] };
        }
        if (g.hz.length >= 1) {
            const all = LT.sents;
            for (let i = 0; i < all.length; i++) {
                const zh = all[i][1].replace(/\|/g, "");
                if (zh.indexOf(g.hz) >= 0 && zh.length <= 30) return { zh, py: all[i][2], vi: all[i][3] };
            }
        }
        return null;
    }
    let wlLoading = null;
    function ensureWLSents() {        // câu ví dụ của HSK 3.0 (1,8MB) — chỉ nạp khi có thẻ HSK 3.0 trong phiên
        if (window.LT_DATA_WL) return Promise.resolve();
        if (wlLoading) return wlLoading;
        wlLoading = new Promise(resolve => {
            const s = document.createElement("script");
            s.src = "../luyen_tap/lt_data_wl.js";
            s.onload = () => { SENT_BY_OWNER = null; resolve(); };
            s.onerror = () => resolve();
            document.head.appendChild(s);
        });
        return wlLoading;
    }

    // ====================================================================== Câu ví dụ đổi mới từ bài đọc (doc_them/doc_sents.js)
    let sentsLoading = null;
    function ensureSents(force) {         // force: Ôn bằng câu / bài Phân biệt cần kho câu kể cả khi tắt "Câu ví dụ từ truyện"
        if (!S.settings.storyEx && !force) return Promise.resolve(false);
        if (window.DOC_SENTS) return Promise.resolve(true);
        if (sentsLoading) return sentsLoading;
        sentsLoading = new Promise(resolve => {
            const s = document.createElement("script");
            s.src = "../doc_them/doc_sents.js";
            s.onload = () => resolve(!!window.DOC_SENTS);
            s.onerror = () => { sentsLoading = null; resolve(false); };
            document.head.appendChild(s);
        });
        return sentsLoading;
    }
    let readDone = null;           // tập id bài đã đọc ở Đọc thêm (dựng lại mỗi phiên)
    function doneTexts() {
        if (readDone) return readDone;
        const r = (readJSON("doc_them_v1", {}) || {}).read || {};
        return (readDone = new Set(Object.keys(r).filter(id => r[id] && r[id].done)));
    }
    // Câu trong bài đã đọc; chưa có thì câu trong bài đọc lẻ chưa đọc (không lấy truyện dài chưa đọc để khỏi lộ tình tiết)
    function storySents(hz) {
        const D = window.DOC_SENTS, list = D && S.settings.storyEx && D.w[hz];
        if (!list) return { read: [], other: [] };
        const done = doneTexts(), out = { read: [], other: [] };
        list.forEach(i => {
            const s = D.s[i], t = D.t[s[2]], x = { zh: s[0], py: "", vi: s[1], src: t[1], url: "../doc_them/doc_them.html?id=" + encodeURIComponent(t[0]) + "&s=" + encodeURIComponent(s[0].slice(0, 14)) };
            if (done.has(t[0])) out.read.push(x); else if (!t[2]) out.other.push(x);
        });
        return out;
    }
    // Mỗi lần ôn một câu khác: xoay theo số lần ôn + ngày. Từ còn mới thì giữ câu ví dụ gốc cho dễ.
    // Từ non đã ôn ≥ 1 lần (lần ôn thứ 2–3): ưu tiên câu truyện NGẮN chứa từ (gặp lại từ trong ngữ cảnh), xoay trong 3 câu ngắn nhất
    function pickExample(g) {
        const base = exampleFor(g), reps = Math.max.apply(null, g.cards.map(c => (c.card && c.card.reps) || 0));
        if (reps >= 1 && isYoung(g)) {
            const st = storySents(g.hz);
            const c = st.read.concat(st.other).filter(x => hanOnly(x.zh).length <= 30)
                .sort((a, b) => hanOnly(a.zh).length - hanOnly(b.zh).length).slice(0, 3);
            return c.length ? c[(reps + Math.floor(startOfDay() / DAY)) % c.length] : base;
        }
        if (reps <= 1) return base;
        const st = storySents(g.hz);
        const pool = st.read.length ? (st.read.length < 3 && base ? st.read.concat([base]) : st.read) : (base ? [base] : []).concat(st.other);
        if (!pool.length) return base;
        return pool[(reps + Math.floor(startOfDay() / DAY)) % pool.length];
    }

    // ====================================================================== Ôn chủ động: hỏi theo độ chín của từ, trang gợi ý mức chấm
    //   settings.answer = "choose" (mặc định, không cần bộ gõ):
    //     iv < 3 (mới / vừa quên): chọn nghĩa · 3–13: chọn chữ Hán / ghép chữ / chọn thanh điệu
    //     ≥ 14: chọn từ điền vào câu truyện / ghép chữ / nghe chọn từ / Đúng–Sai nhanh
    //   settings.answer = "type" (cách cũ): iv < 3 chọn nghĩa · 3–13 gõ từ (1/4 là nghe) · ≥ 14 điền vào câu, gõ từ, nghe, đôi lúc chọn nghĩa
    const QMODES = { pick: "Chọn nghĩa", type: "Nhớ ra từ", ltype: "Nghe ra từ", cloze: "Điền vào câu",
        mchz: "Chọn từ", build: "Ghép chữ", tone: "Thanh điệu", lchz: "Nghe chọn từ", mcloze: "Chọn từ điền câu", colloc: "Chọn từ đi cặp", tf: "Đúng hay sai" };
    const CHOICE_Q = new Set(["pick", "mchz", "tone", "lchz", "mcloze", "colloc"]);     // trả lời bằng 4 phương án (phím 1–4)
    const TYPED_Q = new Set(["type", "ltype", "cloze"]);                       // gõ chữ Hán / pinyin
    const Q_SLOW = { pick: 7000, mchz: 8000, tone: 8000, lchz: 8000, mcloze: 10000, colloc: 9000, build: 15000, tf: 4000 };
    const RIPE_IV = 21;            // từ đã chín (thuộc lâu)
    const ivOf = g => Math.max.apply(null, g.cards.map(c => (c.card && c.card.iv) || 0));
    function activeOn() { return S.settings.review !== "flip" && !!window.HocActive; }
    let HSK_LV_MAP = null;
    function hskLvOfGroup(g) {
        for (const c of (g.cards || [])) {
            if (c.src === "hsk") { const n = parseInt(c.id, 10); if (n) return n; }
        }
        if (!HSK_LV_MAP) {
            HSK_LV_MAP = new Map();
            Object.keys(LT.words || {}).forEach(id => {
                const m = /^([1-6])-/.exec(id);
                if (!m) return;
                const hz = cleanHz(LT.words[id][0]);
                const lv = +m[1];
                if (!HSK_LV_MAP.has(hz) || HSK_LV_MAP.get(hz) > lv) HSK_LV_MAP.set(hz, lv);
            });
        }
        return HSK_LV_MAP.get(cleanHz(g.hz)) || 0;
    }
    function pickActive(it) {
        const g = it.g, vi = meaningOnly(g.vi);
        if (!vi) return "";
        const iv = Math.max.apply(null, g.cards.map(c => (c.card && c.card.iv) || 0)), reps = Math.max.apply(null, g.cards.map(c => (c.card && c.card.reps) || 0));
        const listen = "speechSynthesis" in window && HocActive.audio().listen, x = Math.random();
        const lv = hskLvOfGroup(g);
        if (g.ext || (S.settings.freqTier !== false && window.HocExtra && HocExtra.isRareWord(g.hz, lv))) {
            it.rare = true;
            if (iv < 3 || reps <= 1 || it.again) return "pick";
            const off = new Set(S.settings.qtOff || []);
            if (S.settings.answer !== "type" && !off.has("tf") && Math.random() < 0.4 && prepChoice(it, "tf")) return "tf";
            return "pick";
        }
        if (it.again) return "pick";
        if (iv < 3 || reps <= 1) {
            // Từ mới đã nhớ ở lần ôn trước (iv ≥ 1, không phải từ cứng đầu): chọn chữ theo nghĩa / nghe chọn từ thay vì chỉ chọn nghĩa
            const step2 = reps >= 1 && iv >= 1 && g.forgot < HARD_MIN && S.settings.answer !== "type";
            if (!step2) return "pick";
            const off = new Set(S.settings.qtOff || []), th = curTheme();
            const base = th === "listen" && listen ? ["lchz", "lchz", "mchz"] : th === "rev" ? ["mchz", "build"] : ["mchz", "mchz", listen ? "lchz" : ""];
            const bag = th === "listen" || th === "rev" ? base.filter(q => q && !off.has(q)) : shuffled(base.filter(q => q && !off.has(q)));
            for (const q of bag) if (prepChoice(it, q)) return q;
            return "pick";
        }
        const th = curTheme();       // kiểu ôn của ngày: nghiêng tỉ lệ các dạng câu hỏi
        if (S.settings.answer === "type") {
            if (th === "listen" && listen && x < 0.6) return "ltype";
            if (iv < 14) return listen && x < 0.25 ? "ltype" : "type";
            if (x < 0.2 && th !== "rev") return "pick";
            if (x < 0.4 && listen) return "ltype";
            it.ex = pickExample(g);
            return it.ex && it.ex.zh.indexOf(g.hz) >= 0 ? "cloze" : "type";
        }
        const off = new Set(S.settings.qtOff || []);
        let bag = [];
        if (iv < 14) {
            if (th === "rev") bag.push(["mchz", 5], ["build", 5], ["tone", 1]);
            else bag.push(["mchz", 4], ["build", 3], ["tone", 3]);
            if (th === "listen" && listen) bag.push(["lchz", 8]);
            if (th === "story") { it.ex = pickExample(g); if (it.ex && it.ex.zh.indexOf(g.hz) >= 0) bag.push(["mcloze", 8]); }
        } else {
            it.ex = pickExample(g);
            const W = th === "listen" ? { mcloze: 15, colloc: 10, build: 10, lchz: 60, tf: 5 }
                : th === "rev" ? { mcloze: 10, colloc: 10, build: 40, lchz: 10, tf: 5, mchz: 30 }
                : th === "story" ? { mcloze: 80, colloc: 10, build: 10, lchz: 10, tf: 5 }
                : { mcloze: 30, colloc: 20, build: 20, lchz: 20, tf: 10 };
            if (it.ex && it.ex.zh.indexOf(g.hz) >= 0) bag.push(["mcloze", W.mcloze]);
            bag.push(["colloc", W.colloc]);
            bag.push(["build", W.build]);
            if (listen) bag.push(["lchz", W.lchz]);
            bag.push(["tf", W.tf]);
            if (W.mchz) bag.push(["mchz", W.mchz]);
        }
        bag = bag.filter(b => !off.has(b[0]));             // dạng người học đã tắt (settings.qtOff)
        if (!bag.length) return "pick";
        // bốc theo trọng số; dạng nào không dựng được (thiếu pinyin, thiếu phương án nhiễu…) thì bốc dạng khác
        while (bag.length) {
            let sum = bag.reduce((a, b) => a + b[1], 0), r = Math.random() * sum, i = 0;
            while (r >= bag[i][1]) { r -= bag[i][1]; i++; }
            const q = bag.splice(i, 1)[0][0];
            if (prepChoice(it, q)) return q;
        }
        return !off.has("mchz") && prepChoice(it, "mchz") ? "mchz" : "pick";
    }
    // Các dạng chọn bật/tắt được (settings.qtOff = danh sách dạng đã tắt)
    const QT_LIST = [
        ["mchz", "Nghĩa → chọn chữ Hán", "3–13 ngày"], ["build", "Ghép chữ", "3 ngày trở lên"], ["tone", "Chọn thanh điệu (pinyin)", "3–13 ngày"],
        ["mcloze", "Chọn từ điền vào câu truyện", "từ 14 ngày"], ["colloc", "Chọn từ đi cặp (collocation)", "từ 14 ngày"], ["lchz", "Nghe → chọn từ", "từ 14 ngày, cần bật 🎧"], ["tf", "Đúng / Sai nhanh (6 giây)", "từ 14 ngày"],
    ];
    function renderQt() {
        const off = new Set(S.settings.qtOff || []);
        $("qt-list").innerHTML = QT_LIST.map(([k, name, when]) =>
            `<label class="check"><input type="checkbox" data-qt="${k}" ${off.has(k) ? "" : "checked"}> ${esc(name)} <small class="muted">(${esc(when)})</small></label>`).join("");
        const on = QT_LIST.length - QT_LIST.filter(x => off.has(x[0])).length;
        $("qt-sum").textContent = on === QT_LIST.length ? "· bật cả 6 dạng" : `· bật ${on}/${QT_LIST.length} dạng`;
    }

    // ---------------------------------------------------------------------- Phương án nhiễu cho các dạng chọn
    const hzOnly = t => Array.from(String(t || "")).filter(ch => HAN.test(ch)).join("");
    // Các nghĩa tách theo dấu phẩy / chấm phẩy: hai từ có chung một nghĩa thì không dùng làm phương án nhiễu của nhau (tránh cả hai cùng đúng)
    const senses = vi => new Set(meaningOnly(vi).toLowerCase().replace(/\(.*?\)|（.*?）/g, "").split(/[,;，；/·]/).map(s => s.trim()).filter(Boolean));
    const vTokens = vi => new Set(meaningOnly(vi).toLowerCase().split(/[^\p{L}]+/u).filter(w => w.length > 1));
    const pyPlainStr = py => String(py || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z]/g, "");
    let WPOOL = null;
    function wordPool() {        // [{hz, py, vi, learn}]: từ của LT_DATA (HSK/Boya, learn = true) + từ điển HOC_DICT
        if (WPOOL) return WPOOL;
        const list = [], seen = new Set();
        const add = (hz, py, vi, learn) => {
            hz = hzOnly(hz);
            if (!hz || hz.length > 4 || seen.has(hz)) return;
            vi = meaningOnly(vi);
            if (!vi) return;
            seen.add(hz);
            list.push({ hz, py: py || "", vi, learn });
        };
        Object.keys(LT.words).forEach(k => { const w = LT.words[k]; add(w[0], w[1], w[2], true); });
        Object.keys(DICT.w).forEach(hz => { const w = DICT.w[hz]; add(hz, w[0], w[2], false); });
        return (WPOOL = list);
    }
    // ---------------------------------------------------------------------- Từ cùng nghĩa tiếng Việt (哎 / 唉 đều là "thán từ")
    // Hỏi theo nghĩa mà nghĩa đó có nhiều từ: mặt trước thêm nghĩa chi tiết + câu ví dụ che từ để phân biệt,
    // trả lời bằng một từ cùng nghĩa khác thì không tính sai mà cho thử lại, mặt sau so sánh các từ cùng nghĩa.
    const normMean = vi => meaningOnly(vi).toLowerCase().replace(/\(.*?\)|（.*?）/g, "").replace(/\s+/g, " ").replace(/^[\s,;·.]+|[\s,;·.]+$/g, "");
    let MEAN_IDX = null, LEARNED = null;
    function meanIndex() {       // khóa nghĩa (cả nghĩa / từng nghĩa) → Map(chữ → {hz, py, vi, lt})
        if (MEAN_IDX) return MEAN_IDX;
        MEAN_IDX = new Map();
        const add = (hz, py, vi, lt) => {
            hz = hzOnly(hz);
            if (!hz || hz.length > 4) return;
            const keys = new Set([normMean(vi)].concat(Array.from(senses(vi))));
            keys.forEach(k => {
                if (!k) return;
                let m = MEAN_IDX.get(k);
                if (!m) MEAN_IDX.set(k, m = new Map());
                const o = m.get(hz);
                if (!o) m.set(hz, { hz, py: py || "", vi: meaningOnly(vi), lt });
                else if (lt) o.lt = true;
            });
        };
        Object.keys(LT.words).forEach(k => { const w = LT.words[k]; add(w[0], w[1], w[2], true); });
        Object.keys(DICT.w).forEach(hz => { const w = DICT.w[hz]; add(hz, w[0], w[2], false); });
        return MEAN_IDX;
    }
    function learnedMap() {      // chữ → nhóm thẻ (mọi thẻ đã học, bất kể hạn); làm mới mỗi phiên
        if (!LEARNED) { LEARNED = new Map(); gatherGroups(Infinity).forEach(x => LEARNED.set(hzOnly(x.hz), x)); }
        return LEARNED;
    }
    // Mọi từ có nghĩa trùng đúng nghĩa đang hỏi; từ đã học trước, rồi từ HSK/Boya, rồi từ điển
    function twinsOf(g) {
        if (g._tw) return g._tw;
        const hz = hzOnly(g.hz), q = normMean(g.vi), m = q && meanIndex().get(q), L = learnedMap();
        const out = m ? Array.from(m.values()).filter(o => o.hz !== hz).map(o => {
            const lg = L.get(o.hz);
            return Object.assign({}, o, { learn: !!lg, grp: lg || null, py: (lg && lg.py) || o.py });
        }) : [];
        out.sort((a, b) => (b.learn - a.learn) || (b.lt - a.lt) || a.hz.length - b.hz.length);
        return (g._tw = out);
    }
    // Các từ cùng nghĩa đáng hiện cho người học (đã học hoặc trong giáo trình), tối đa n
    const twinsShown = (g, n) => twinsOf(g).filter(o => o.learn || o.lt).slice(0, n || 3);
    // Nghĩa chi tiết trong từ điển, bỏ phần trùng với nghĩa ngắn ("thán từ · này, kìa, ôi" → "này, kìa, ôi")
    function detailMean(hz, g) {
        const d = DICT.w[hzOnly(hz)], short = normMean(g ? g.vi : "");
        if (!d || !d[2]) return "";
        let t = meaningOnly(d[2]);
        if (short && t.toLowerCase().indexOf(short + " · ") === 0) t = t.slice(short.length + 3);
        return normMean(t) === short ? "" : t;
    }
    // Câu ví dụ có chứa từ (để che từ ở mặt trước / so sánh ở mặt sau)
    function exampleOfHz(hz, grp) {
        const ex = exampleFor(grp || { hz, info: {}, cards: [] });
        return ex && ex.zh.indexOf(hz) >= 0 ? ex : null;
    }
    // Khối phân biệt ở mặt trước (hỏi theo nghĩa): nghĩa chi tiết + câu ví dụ che từ
    function twinFrontHTML(g, it, opts) {
        const tw = twinsShown(g, 9);
        if (!tw.length) return "";
        const hz = hzOnly(g.hz), det = detailMean(hz, g), ex = exampleOfHz(hz, g);
        if (it) it.twinEx = ex;
        const gap = `<span class="gap">${"＿".repeat(Math.max(2, hz.length))}</span>`;
        return `<div class="fc-twin">
            <div class="tw-note">👯 “${esc(normMean(g.vi))}” có ${tw.length + 1} từ${tw.some(o => o.learn) ? " bạn đã học" : ""} · dựa vào nghĩa chi tiết và câu để chọn đúng từ</div>
            ${det ? `<div class="tw-det">${esc(det)}</div>` : ""}
            ${ex && !(opts && opts.noSent) ? `<div class="tw-sent">${esc(ex.zh).split(esc(hz)).join(gap)}</div>${ex.vi && !(opts && opts.noVi) ? `<div class="fc-q-ctx">${esc(ex.vi)}</div>` : ""}` : ""}
        </div>`;
    }
    // Câu trả lời có phải một từ cùng nghĩa khác không (trả về từ đó)
    function twinAnswer(g, ans) {
        const v = String(ans || "").trim();
        if (!v) return null;
        const vh = hzOnly(v);
        for (const o of twinsOf(g)) {
            if (vh ? vh === o.hz : HocActive.match({ hz: o.hz, py: o.py || "" }, v)) return o;
        }
        return null;
    }
    // Mặt sau: so sánh với các từ cùng nghĩa
    function twinBackHTML(g, open) {
        const tw = twinsShown(g, 3);
        if (!tw.length) return "";
        const row = (o, me) => {
            const ex = exampleOfHz(o.hz, o.grp || (me ? g : null)), det = detailMean(o.hz, g);
            return `<li${me ? ' class="me"' : ""}><b class="tw-hz">${zizuHTML(o.hz)}</b> <span class="tw-py">${esc(o.py || "")}</span>${o.learn && !me ? ' <small class="muted">(đã học)</small>' : ""}
                ${det ? `<div class="tw-m">${esc(det)}</div>` : ""}
                ${ex ? `<div class="tw-ex"><button class="say" type="button" data-say="${esc(ex.zh)}" title="Nghe câu">🔊</button>${esc(ex.zh).split(esc(o.hz)).join(`<mark>${esc(o.hz)}</mark>`)}${ex.vi ? `<small>${esc(ex.vi)}</small>` : ""}</div>` : ""}</li>`;
        };
        return `<details class="fold"${open ? " open" : ""}><summary class="tw-head">👯 Cùng nghĩa: <b>${tw.map(o => esc(o.hz)).join(" · ")}</b><span class="fold-more"> — phân biệt</span></summary>
            <div class="fold-body"><div class="tw-sub">Cùng nghĩa “${esc(normMean(g.vi))}”:</div><ul>${row({ hz: hzOnly(g.hz), py: g.py }, true)}${tw.map(o => row(o)).join("")}</ul></div></details>`;
    }

    // Phương án nhiễu cho "Chọn từ đi cặp": chung chữ / nghĩa gần / cùng cấp HSK (±1), xếp dễ nhầm nhất trước rồi lấy 16 từ
    function collocPool(g) {
        const hz = hzOnly(g.hz), tk = vTokens(g.vi), lv = hskLvOfGroup(g), scored = [];
        for (const o of wordPool()) {
            if (o.hz === hz || o.hz.length !== hz.length) continue;
            let sc = Math.random() * 2;
            for (const ch of new Set(hz)) if (o.hz.indexOf(ch) >= 0) sc += 3;
            for (const w of vTokens(o.vi)) if (tk.has(w)) { sc += 2; break; }
            const ol = HSK_LV_MAP && HSK_LV_MAP.get(o.hz) || 0;
            if (lv && ol && Math.abs(ol - lv) <= 1) sc += 2;
            else if (!lv && o.learn) sc += 1;
            if (!o.learn) sc -= 2;
            scored.push([sc, o]);
        }
        return scored.sort((a, b) => b[0] - a[0]).slice(0, 16).map(x => x[1]);
    }
    // Cụm có thật: có trong danh sách cụm kết hợp hoặc xuất hiện trong kho câu truyện → không dùng làm phương án sai
    let phraseText = "", phraseSents = false;
    function isPhrase(ph) {
        const D = window.DOC_SENTS;
        if (!phraseText || (!phraseSents && D)) {
            const C = (window.HOC_EXTRA && HOC_EXTRA.colloc) || {};
            phraseText = Object.keys(C).map(k => C[k].join("\n")).join("\n") + (D ? "\n" + D.s.map(s => s[0]).join("\n") : "");
            phraseSents = !!D;
        }
        return phraseText.indexOf(ph) >= 0;
    }
    // Câu truyện ngắn nhất có chứa cả cụm vừa hỏi (để thấy cụm được dùng thật); không có thì giữ câu ví dụ thường
    function phraseExample(g, ph) {
        const st = storySents(hzOnly(g.hz)), has = x => x.zh.indexOf(ph) >= 0 && hanOnly(x.zh).length <= 40;
        const c = st.read.filter(has).concat(st.other.filter(has));
        return c.sort((a, b) => hanOnly(a.zh).length - hanOnly(b.zh).length)[0] || null;
    }
    // Pinyin viết liền theo từ như trong câu ví dụ: "zuò yòng" → "zuòyòng" (chỉ từ 2 chữ; âm sau bắt đầu bằng a/e/o thì thêm dấu ')
    function joinPy(py, hz) {
        const p = String(py || "").trim(), a = p.split(/\s+/);
        if (hanOnly(hz).length !== 2 || hzOnly(hz).length !== 2 || a.length !== 2 || /[^\p{L}\p{M}\s]/u.test(p)) return p;
        return a[0] + (/^[aeo]/i.test(a[1].normalize("NFD")) ? "'" : "") + a[1];
    }

    // how = "hz": giống mặt chữ / nghĩa gần (chọn chữ, điền câu, ghép chữ) · "py": âm đọc gần (nghe chọn từ)
    function similarWords(g, n, how) {
        const hz = hzOnly(g.hz), len = hz.length, ts = senses(g.vi), tk = vTokens(g.vi);
        const tPy = String(g.py || "").toLowerCase().replace(/\s+/g, ""), tPlain = pyPlainStr(g.py);
        const tSyl = (window.HocVisual && HocVisual.splitPinyin(g.py, len) || []).map(pyPlainStr);
        const scored = [];
        for (const o of wordPool()) {
            if (o.hz === hz) continue;
            let sc = 0;
            if (how === "py") {
                if (!o.py || String(o.py).toLowerCase().replace(/\s+/g, "") === tPy) continue;      // đồng âm cả thanh: nghe không phân biệt được
                const p = pyPlainStr(o.py);
                if (p === tPlain) sc += 6;
                else for (const s of tSyl) if (s && p.indexOf(s) >= 0) sc += 2;
                if (o.hz.length === len) sc += 2;
                if (sc < 2) continue;
            } else {
                for (const ch of new Set(hz)) if (o.hz.indexOf(ch) >= 0) sc += 3;
                if (o.hz.length === len) sc += 4;
                for (const w of vTokens(o.vi)) if (tk.has(w)) { sc += 2; break; }
                if (sc < 4) continue;
            }
            const os = senses(o.vi);
            let clash = false;
            for (const s of os) if (ts.has(s)) { clash = true; break; }
            if (clash) continue;
            if (o.learn) sc += 1;
            scored.push([sc + Math.random() * 2, o]);
        }
        scored.sort((a, b) => b[0] - a[0]);
        return shuffled(scored.slice(0, Math.max(n * 3, 8))).slice(0, n).map(x => x[1]);
    }

    // ---------------------------------------------------------------------- Thanh điệu: đổi dấu thanh của 1–2 âm tiết
    const TONE_MARK = { a: "āáǎà", e: "ēéěè", i: "īíǐì", o: "ōóǒò", u: "ūúǔù", v: "ǖǘǚǜ" };
    const MARK_INFO = {};
    Object.keys(TONE_MARK).forEach(v => Array.from(TONE_MARK[v]).forEach((c, k) => { MARK_INFO[c] = [v, k + 1]; }));
    function sylParts(s) {             // "zhí" → {base: "zhi", tone: 2}
        let tone = 5, base = "";
        for (const c of String(s).toLowerCase().normalize("NFC")) {
            if (MARK_INFO[c]) { base += MARK_INFO[c][0]; tone = MARK_INFO[c][1]; }
            else base += c === "ü" ? "v" : c;
        }
        return { base, tone };
    }
    function withTone(base, t) {
        let i = -1;
        if (t >= 1 && t <= 4) {
            if (base.indexOf("a") >= 0) i = base.indexOf("a");
            else if (base.indexOf("e") >= 0) i = base.indexOf("e");
            else if (base.indexOf("ou") >= 0) i = base.indexOf("o");
            else for (let k = base.length - 1; k >= 0; k--) if ("iouv".indexOf(base[k]) >= 0) { i = k; break; }
        }
        const out = i < 0 ? base : base.slice(0, i) + TONE_MARK[base[i]][t - 1] + base.slice(i + 1);
        return out.replace(/v/g, "ü");
    }
    function toneOptions(g) {
        const n = hzOnly(g.hz).length, syl = window.HocVisual && HocVisual.splitPinyin(g.py, n);
        if (!syl) return null;
        const parts = syl.map(sylParts), canMark = parts.map(p => /[aeiouv]/.test(p.base));
        if (!canMark.some(Boolean)) return null;
        const show = ts => parts.map((p, k) => withTone(p.base, ts[k])).join(" ");
        const right = show(parts.map(p => p.tone)), out = new Set([right]);
        for (let tries = 0; tries < 60 && out.size < 4; tries++) {
            const ts = parts.map(p => p.tone), change = n >= 2 && Math.random() < 0.3 ? 2 : 1;
            for (let c = 0; c < change; c++) {
                const k = Math.floor(Math.random() * n);
                if (!canMark[k]) continue;
                const pool = [1, 2, 3, 4].concat(k > 0 ? [5] : []).filter(t => t !== ts[k]);
                ts[k] = pool[Math.floor(Math.random() * pool.length)];
            }
            out.add(show(ts));
        }
        if (out.size < 4) return null;
        return { right, opts: shuffled(Array.from(out)) };
    }

    // Dựng sẵn phương án cho một lượt hỏi; trả false nếu không dựng được
    function prepChoice(it, q) {
        const g = it.g, hz = hzOnly(g.hz);
        it.right = ""; it.opts = null;
        if (q === "mchz" || q === "mcloze" || q === "lchz") {
            const d = similarWords(g, 3, q === "lchz" ? "py" : "hz");
            if (d.length < 3) return false;
            it.right = hz;
            it.opts = shuffled([hz].concat(d.map(o => o.hz)));
            return true;
        }
        if (q === "colloc") {
            if (!window.HocExtra) return false;
            const cq = HocExtra.collocQuestion(hz, collocPool(g), isPhrase);
            if (!cq) return false;
            it.colloc = cq;
            it.right = cq.right;
            it.opts = cq.opts;
            return true;
        }
        if (q === "tone") {
            const t = toneOptions(g);
            if (!t) return false;
            it.right = t.right; it.opts = t.opts;
            return true;
        }
        if (q === "build") {
            const need = Array.from(hz), total = Math.min(8, Math.max(6, need.length + 4)), extra = [];
            for (const o of similarWords(g, 6, "hz")) for (const ch of o.hz) if (need.indexOf(ch) < 0 && extra.indexOf(ch) < 0) extra.push(ch);
            const allC = Object.keys(DICT.c);
            for (let tries = 0; extra.length < total - need.length && tries < 50 && allC.length; tries++) {
                const ch = allC[Math.floor(Math.random() * allC.length)];
                if (need.indexOf(ch) < 0 && extra.indexOf(ch) < 0) extra.push(ch);
            }
            it.tiles = shuffled(need.concat(shuffled(extra).slice(0, total - need.length)));
            it.bsel = [];
            it.right = hz;
            return need.length >= 1 && it.tiles.length > need.length;
        }
        if (q === "tf") {
            it.tfTrue = Math.random() < 0.5;
            if (it.tfTrue) { it.tfShow = meaningOnly(g.vi); return true; }
            const d = similarWords(g, 1, "hz")[0];
            if (!d) { it.tfTrue = true; it.tfShow = meaningOnly(g.vi); return true; }
            it.tfShow = d.vi;
            if (normMean(d.vi) === normMean(g.vi)) { it.tfTrue = true; it.tfShow = meaningOnly(g.vi); }
            return true;
        }
        return false;
    }
    function shuffled(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    // it.optHz: nghĩa → từ mang nghĩa đó (để mặt sau thẻ hiện lại cả 4 phương án kèm từ gốc)
    function pickOptions(g, it) {
        const right = meaningOnly(g.vi), seen = new Set([right]), out = [], n = g.hz.length, rs = senses(g.vi);
        if (it) it.optHz = { [right]: g.hz };
        const clash = v => { for (const s of senses(v)) if (rs.has(s)) return true; return false; };
        const take = list => { for (const x of list) { if (out.length >= 3) return; const v = meaningOnly(x.vi); if (v && x.hz !== g.hz && !seen.has(v) && !clash(v)) { seen.add(v); out.push(v); if (it) it.optHz[v] = x.hz; } } };
        const near = session.pool || (session.pool = shuffled(session.queue.filter(q => q.g).map(q => ({ hz: q.g.hz, vi: q.g.vi })))
            .concat(shuffled(Object.keys(LT.words)).slice(0, 400).map(k => ({ hz: LT.words[k][0], vi: LT.words[k][2] }))));
        take(shuffled(near.filter(x => x.hz.length === n)));
        take(shuffled(near));
        return shuffled([right].concat(out));
    }
    function renderActiveFront(it) {
        const g = it.g, q = it.q, self = HocActive.settings().recall === "self" && TYPED_Q.has(q), s = session;
        it.self = self; it.hint = 0; it.res = null;
        it.mode = q;
        $("fc-mode").textContent = QMODES[q];
        $("fc-mode").className = "fc-mode m-" + (q === "ltype" || q === "lchz" ? "listen" : q === "pick" || q === "tone" || q === "tf" ? "hz" : q === "cloze" || q === "mcloze" ? "sent" : "vi");
        const vi = esc(meaningOnly(g.vi)), n = Array.from(g.hz).filter(ch => HAN.test(ch)).length;
        const form = self ? "" : `<form class="q-form" id="q-form"><input class="q-in" id="q-in" lang="zh-CN" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Chữ Hán hoặc pinyin" aria-label="Gõ chữ Hán hoặc pinyin không dấu"><button class="btn btn-primary">Kiểm tra</button></form>`;
        const hint = `<button class="btn btn-sm hint-btn" type="button" data-hint>💡 Gợi ý</button><div class="fc-hintbox" id="fc-hintbox" hidden></div>`;
        const optsHTML = cls => `<div class="q-opts${cls ? " " + cls : ""}">${it.opts.map((o, i) => `<button class="q-opt" type="button" data-opt="${i}"><kbd>${i + 1}</kbd><span>${esc(o.length > 70 ? o.slice(0, 70) + "…" : o)}</span></button>`).join("")}</div>`;
        // câu ví dụ tiếng Việt: giúp biết đang hỏi nghĩa nào (ví dụ "đáng" = 值得 hay 应该) mà không lộ chữ Hán
        const twf = q === "mchz" || q === "build" || q === "type" ? twinFrontHTML(g, it) : "";
        const exv = !twf && (q === "mchz" || q === "build") && exampleFor(g), ctx = twf || (exv && exv.vi ? `<div class="fc-q-ctx">“${esc(exv.vi)}”</div>` : "");
        let h = "";
        if (q === "mchz") h = `<div class="fc-q-vi">${vi}</div>${ctx}<div class="fc-q-sub">Từ tiếng Trung nào mang nghĩa này?</div>${optsHTML("q-hz")}${hint}`;
        else if (q === "tone") h = `<div class="fc-hz">${esc(g.hz)}</div><div class="fc-q-sub">Từ này đọc thế nào?</div>${optsHTML("q-py")}${hint}`;
        else if (q === "lchz") h = `<button class="say-big" type="button" data-say-word title="Nghe lại" aria-label="Nghe lại">🔊</button>
            <div class="listen-row"><button class="btn btn-sm" type="button" data-say-slow>🐢 Chậm</button><button class="btn btn-sm" type="button" data-mute>🔇 Không nghe được lúc này</button></div>${optsHTML("q-hz")}${hint}`;
        else if (q === "mcloze") {
            const gap = `<span class="gap">${"＿".repeat(Math.max(2, n))}</span>`;
            h = `<div class="fc-sent">${esc(it.ex.zh).split(esc(g.hz)).join(gap)}</div>${it.ex.vi ? `<div class="fc-q-ctx">${esc(it.ex.vi)}</div>` : ""}${optsHTML("q-hz")}${hint}`;
        } else if (q === "colloc" && it.colloc) {
            const gap = `<span class="gap">${"＿".repeat(Math.max(2, n))}</span>`;
            const ph = esc(it.colloc.prompt).replace(/＿+/g, gap);
            h = `<div class="fc-sent">${ph}</div><div class="fc-q-ctx">Nghĩa của từ thiếu: <b>${vi}</b></div><div class="fc-q-sub">Chọn từ ghép thành cụm tự nhiên</div>${optsHTML("q-hz")}${hint}`;
        } else if (q === "build") {
            h = `<div class="fc-q-vi">${vi}</div>${ctx}<div class="fc-q-sub">Bấm các chữ theo đúng thứ tự để ghép thành từ</div>
                <div class="b-slots" id="b-slots"></div><div class="b-tiles" id="b-tiles"></div>
                <div class="listen-row"><button class="btn btn-sm" type="button" data-bundo>⌫ Xóa chữ cuối</button>${hint}</div>`;
        } else if (q === "tf") {
            h = `<div class="fc-hz">${esc(g.hz)}</div><div class="tf-claim">= ${esc(it.tfShow)}</div><div class="fc-q-sub">Nghĩa này đúng hay sai?</div>
                <div class="tf-timer"><i id="tf-bar"></i></div>
                <div class="tf-row"><button class="q-opt tf-yes" type="button" data-tf="1"><kbd>1</kbd><span>✓ Đúng</span></button><button class="q-opt tf-no" type="button" data-tf="0"><kbd>2</kbd><span>✗ Sai</span></button></div>`;
        } else if (q === "pick") {
            it.opts = pickOptions(g, it); it.right = meaningOnly(g.vi);
            h = `<div class="fc-hz">${esc(g.hz)}</div><div class="q-opts">${it.opts.map((o, i) => `<button class="q-opt" type="button" data-opt="${i}"><kbd>${i + 1}</kbd><span>${esc(o.length > 70 ? o.slice(0, 70) + "…" : o)}</span></button>`).join("")}</div>`;
        } else if (q === "type") h = `<div class="fc-q-vi">${vi}</div>${twf}<div class="fc-q-sub">${n} chữ Hán · từ tiếng Trung là gì?</div>${form}${hint}`;
        else if (q === "ltype") h = `<button class="say-big" type="button" data-say-word title="Nghe lại" aria-label="Nghe lại">🔊</button>
            <div class="listen-row"><button class="btn btn-sm" type="button" data-say-slow>🐢 Chậm</button><button class="btn btn-sm" type="button" data-mute>🔇 Không nghe được lúc này</button></div>${form}${hint}`;
        else {
            const gap = `<span class="gap">${"＿".repeat(Math.max(2, n))}</span>`;
            h = `<div class="fc-sent">${esc(it.ex.zh).split(esc(g.hz)).join(gap)}</div><div class="fc-q-sub">Từ bị che nghĩa là: <b>${vi}</b></div>${form}${hint}`;
        }
        h += `<div class="fc-twinbox" id="fc-twinbox" hidden></div>`;
        $("fc-front").className = "fc-front m-q";
        $("fc-front").innerHTML = h;
        $("fc-back").hidden = true;
        $("fcard").classList.remove("flipped");
        $("fc-hint").hidden = true;
        $("btn-flip").hidden = false;
        $("btn-flip").innerHTML = self ? "Xem đáp án <kbd>Space</kbd>" : "Không nhớ";
        $("btn-flip").classList.toggle("btn-primary", self);       // tránh bấm nhầm "Không nhớ"
        $("rate-row").hidden = true;
        s.t0 = performance.now();
        window.scrollTo(0, 0);
        if (q === "ltype" || q === "lchz") setTimeout(() => { if (curItem() === it && !s.flipped) speak(g.hz); }, 120);
        if (q === "build") renderBuild(it);
        if (q === "tf") {           // 6 giây: hết giờ tính là chưa nhớ
            const bar = $("tf-bar");
            requestAnimationFrame(() => requestAnimationFrame(() => { if (bar) { bar.style.transition = "width 6s linear"; bar.style.width = "0%"; } }));
            it.tfTimer = setTimeout(() => { if (curItem() === it && !s.flipped) answerActive(false, "hết giờ"); }, 6000);
        }
        const inp = $("q-in");
        if (inp) {
            inp.focus({ preventScroll: true });
            inp.addEventListener("keydown", e => {
                if (e.key === "Enter" && (e.isComposing || e.keyCode === 229)) e.preventDefault();    // Enter đang chọn chữ trong bộ gõ
                if (e.key === "Escape") { e.stopPropagation(); inp.blur(); }
            });
            $("q-form").onsubmit = e => {
                e.preventDefault();
                const v = inp.value.trim();
                if (v && curItem() === it && !s.flipped) answerActive(HocActive.match({ hz: g.hz, py: g.py || "" }, v), v);
            };
        }
    }
    // Ghép chữ: ô trống + các ô chữ (đã dùng thì mờ đi); đủ số chữ thì tự chấm
    function renderBuild(it) {
        const n = Array.from(it.right).length, used = new Set(it.bsel);
        $("b-slots").innerHTML = Array.from({ length: n }, (_, k) => `<span class="b-slot${k < it.bsel.length ? " on" : ""}">${k < it.bsel.length ? esc(it.tiles[it.bsel[k]]) : ""}</span>`).join("");
        $("b-tiles").innerHTML = it.tiles.map((c, i) => `<button class="b-tile" type="button" data-tile="${i}"${used.has(i) ? " disabled" : ""}><kbd>${i + 1}</kbd>${esc(c)}</button>`).join("");
    }
    function buildTap(it, i) {
        if (!it.tiles || i < 0 || i >= it.tiles.length || it.bsel.indexOf(i) >= 0 || it.bsel.length >= Array.from(it.right).length) return;
        it.bsel.push(i);
        renderBuild(it);
        if (it.bsel.length === Array.from(it.right).length) {
            const v = it.bsel.map(k => it.tiles[k]).join("");
            setTimeout(() => { if (curItem() === it && !session.flipped) answerActive(v === it.right, v); }, 250);
        }
    }
    function buildUndo(it) { if (it.bsel && it.bsel.length && it.bsel.length < Array.from(it.right).length) { it.bsel.pop(); renderBuild(it); } }
    function chooseOpt(it, i) {
        const v = it.opts && it.opts[i];
        if (v !== undefined && !(it.twinTried || []).includes(v)) answerActive(v === it.right, v);
    }
    // Mức chấm gợi ý: sai → Quên; đúng → Nhớ; đúng mà chậm hoặc dùng gợi ý → Khó.
    // Đúng/Sai dễ đoán trúng (50%) nên đúng cũng chỉ gợi ý tối đa "Khó".
    function answerActive(ok, typed) {
        const s = session, it = curItem();
        if (!it || !it.q || s.flipped) return;
        if (it.tfTimer) { clearTimeout(it.tfTimer); it.tfTimer = null; }
        const tw = !ok && it.q !== "tf" && it.q !== "tone" && it.q !== "pick" && (it.twinTried || []).length < 2 && twinAnswer(it.g, typed);
        if (tw) { twinRetry(it, tw, typed); return; }
        if (!ok && typed && window.HocSRS) {
            const whz = hzOnly(typed), thz = hzOnly(it.g.hz);
            if (whz && whz !== thz && isRealWord(whz)) HocSRS.recordConfusion(thz, whz);
        }
        // Từ đã chín: nới ngưỡng giờ, đúng mà chậm vẫn gợi ý Nhớ (chỉ ghi chú) để hệ số giãn cách không tụt dần
        const ripe = ivOf(it.g) >= RIPE_IV;
        const ms = performance.now() - s.t0, slow = ms > (Q_SLOW[it.q] || 25000) * (ripe ? 1.7 : 1);
        it.res = { ok, typed: typed || "", sugg: !ok ? 1 : (slow && !ripe) || it.hint ? 2 : 3, why: ok && it.hint ? "có gợi ý" : ok && slow ? "hơi lâu" : "" };
        if (ok && it.twinTried && it.twinTried.length) { it.res.sugg = Math.min(it.res.sugg, 2); it.res.why = "lần đầu nhầm sang từ cùng nghĩa"; }
        if (ok && it.q === "tf" && it.res.sugg > 2) { it.res.sugg = 2; it.res.why = "câu Đúng/Sai dễ đoán"; }
        s.ansAt = Date.now();
        flip();
    }
    function twinRetry(it, o, typed) {
        it.twinTried = (it.twinTried || []).concat(o.hz, typed);
        const box = $("fc-twinbox"), g = it.g, hz = hzOnly(g.hz);
        const ex = it.twinEx !== undefined ? it.twinEx : exampleOfHz(hz, g), shown = !!document.querySelector("#fc-front .tw-sent");
        const gap = `<span class="gap">${"＿".repeat(Math.max(2, hz.length))}</span>`;
        if (box) {
            box.innerHTML = `🤏 <b>${esc(o.hz)}</b> ${esc(o.py || "")} cũng có nghĩa “${esc(normMean(g.vi))}”, nhưng không phải từ đang hỏi. Thử lại nhé!`
                + (ex && !shown ? `<div class="tw-sent">${esc(ex.zh).split(esc(hz)).join(gap)}</div>${ex.vi ? `<small>${esc(ex.vi)}</small>` : ""}` : "")
                + (!ex && detailMean(hz, g) ? `<small>Nghĩa chi tiết: ${esc(detailMean(hz, g))}</small>` : "");
            box.hidden = false;
        }
        document.querySelectorAll("#fc-front [data-opt]").forEach(b => { if (it.twinTried.includes(it.opts[+b.dataset.opt])) { b.disabled = true; b.classList.add("q-twin"); } });
        if (it.q === "build") { it.bsel = []; renderBuild(it); }
        const inp = $("q-in");
        if (inp) { inp.value = ""; inp.focus({ preventScroll: true }); }
    }
    function showActiveRes(it) {
        const box = $("fc-res"), r = it && it.res, wb = $("fc-wrong");
        if (r) bossAnswer(it, !!r.ok);
        box.hidden = !r;
        // Chọn / gõ sai: hiện lựa chọn sai ngay dưới chữ ở đầu thẻ (kèm nghĩa của từ đã chọn) để so ngay với đáp án
        // đã có khối "Các lựa chọn" (đánh dấu ✗ bạn chọn) thì không lặp lại ở đây
        const showWrong = !!r && !r.ok && !!r.typed && r.typed !== "hết giờ" && it.q !== "tf" && !it.optsShown;
        wb.hidden = !showWrong;
        if (showWrong) {
            const whz = hzOnly(r.typed), di = whz && whz !== r.typed.replace(/\s/g, "") ? null : whz ? dictInfo(whz) : null;
            const wm = di && (meaningOnly(di.vi) || di.vi);
            wb.innerHTML = `✗ Bạn ${TYPED_Q.has(it.q) ? "gõ" : it.q === "build" ? "ghép" : "chọn"}: <b class="${whz ? "cn" : ""}">${esc(r.typed)}</b>`
                + (di && di.py ? ` <span class="w-py">${esc(di.py)}</span>` : "") + (wm ? ` <span class="w-vi">· ${esc(wm.length > 60 ? wm.slice(0, 60) + "…" : wm)}</span>` : "");
        }
        document.querySelectorAll("#rate-row .rate").forEach(b => b.classList.toggle("sugg", !!r && +b.dataset.rate === r.sugg));
        if (!r) return;
        box.className = "fc-res " + (r.ok ? "ok" : "bad");
        box.innerHTML = (r.ok ? `✓ Đúng${r.why ? " (" + r.why + ")" : ""}` : showWrong || (it.optsShown && r.typed && r.typed !== "hết giờ") ? "✗ Chưa đúng" : r.typed ? `✗ ${r.typed === "hết giờ" ? "Hết giờ" : `Bạn ${TYPED_Q.has(it.q) ? "gõ" : it.q === "build" ? "ghép" : "chọn"}: <b>${esc(r.typed)}</b>`}` : "Chưa nhớ")
            + (it.q === "tf" ? `<small>Câu hỏi: ${esc(it.g.hz)} = ${esc(it.tfShow)} → ${it.tfTrue ? "Đúng" : "Sai"}</small>` : "")
            + (!r.ok && r.typed && TYPED_Q.has(it.q) ? ` <button class="btn btn-sm" type="button" data-accept>Từ tôi gõ cũng đúng nghĩa</button>` : "")
            + `<small>Gợi ý: <b>${["", "Quên", "Khó", "Nhớ", "Dễ"][r.sugg]}</b><span class="kb-only"> · Enter để nhận</span></small>`;
    }
    // ⚔️ Đấu trùm (game.js): chỉ là lớp hiển thị, không đổi mức chấm / lịch ôn
    function bossAnswer(it, ok) {
        const msg = window.HNGame ? HNGame.answer(it, ok) : "";
        if (msg) toast(msg);
    }
    // Thông tin thẻ cho Đấu trùm: k = dạng câu hỏi / kiểu thẻ, iv, số lần quên, số ngày quá hạn (xét điểm yếu của trùm)
    function bossInfo(it) {
        const gs = it.g ? [it.g] : it.ss ? it.ss.gs : [], cs = [].concat(...gs.map(g => g.cards.map(c => c.card || {})));
        if (it.sent) cs.push(it.sent.card || {});
        const k = it.g ? it.q || it.mode : it.ss ? "ss" : it.cf ? "cf" : it.sent ? "cloze" : "gram";
        if (!cs.length) return { k, iv: 10, lapses: 0, over: 0 };          // ngữ pháp / phân biệt: chỉ xét theo dạng câu
        return { k, iv: Math.max(...cs.map(c => c.iv || 0)), lapses: Math.max(...cs.map(forgotCount)), over: Math.max(...cs.map(c => c.due ? (startOfDay() - startOfDay(c.due)) / DAY : 0)) };
    }
    // Các từ của thẻ (làm "lính" khi quên)
    const bossKeys = it => it.g ? [hzOnly(it.g.hz)] : it.ss ? it.ss.gs.map(g => hzOnly(g.hz)) : it.sent ? [hanOnly(it.sent.target)] : [];
    // Dạng câu hỏi có thể gặp với cài đặt hiện tại không
    function bossCan(q) {
        if (q === "lchz" || q === "ltype" || q === "listen") { if (!("speechSynthesis" in window)) return false; if (activeOn() && !HocActive.audio().listen) return false; }
        if (q === "hz" || q === "vi" || q === "listen") return !activeOn() && (S.settings.cardMode === "mix" || S.settings.cardMode === q);
        if (!activeOn()) return false;
        if (q === "type" || q === "ltype" || q === "cloze") return S.settings.answer === "type";
        return q === "pick" || (S.settings.answer !== "type" && ["mchz", "build", "tone", "lchz", "mcloze", "colloc", "tf"].includes(q) && !(S.settings.qtOff || []).includes(q));
    }
    function useSkill(k) { const msg = window.HNGame ? HNGame.skill(k) : ""; if (msg) toast(msg); }
    // Tự sang thẻ sau khi trả lời đúng và nhanh (settings.autoNext, mặc định tắt)
    let autoT = 0;
    function cancelAuto() {
        if (autoT) { clearTimeout(autoT); autoT = 0; }
        const b = $("fc-res"); b.classList.remove("auto");
        const bar = b.querySelector(".auto-bar"); if (bar) bar.remove();
    }
    function startAuto(it) {
        cancelAuto();
        if (!S.settings.autoNext || !it.res || !it.res.ok || it.res.sugg < 3) return;
        const s = session, box = $("fc-res");
        box.classList.add("auto");
        box.insertAdjacentHTML("beforeend", `<i class="auto-bar"></i><small class="auto-tip">Tự sang thẻ sau · chạm thẻ để dừng</small>`);
        autoT = setTimeout(() => { autoT = 0; if (session === s && s.flipped && s.queue[0] === it) rate(it.res.sugg); }, 1500);
    }

    // ====================================================================== Phát âm
    let zhVoice = null;
    function pickVoice() {
        if (!("speechSynthesis" in window)) return;
        const vs = speechSynthesis.getVoices();
        zhVoice = vs.find(v => /zh[-_]CN/i.test(v.lang)) || vs.find(v => /^zh/i.test(v.lang)) || null;
    }
    if ("speechSynthesis" in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
    function speak(text, rate) {
        if (!("speechSynthesis" in window) || !text) return;
        try {
            speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(text);
            u.lang = "zh-CN";
            if (zhVoice) u.voice = zhVoice;
            u.rate = rate || 0.85;
            speechSynthesis.speak(u);
        } catch (e) {}
    }

    // Lật thẻ: đọc từ + câu ví dụ qua HocTTS.speakWord (shared/tts.js, tắt được trong hộp chọn giọng)
    function speakCard(word, exZh) {
        if (window.HocTTS && HocTTS.speakWord) HocTTS.speakWord(word, exZh, { rate: 0.85 });
        else if (word) speak(word);
    }

    // ====================================================================== Mỗi ngày một kiểu ôn (12/2026: người dùng thấy ngày nào cũng ôn một kiểu nên nhàm)
    // Lịch SRS không đổi, chỉ đổi cách hỏi. settings.dayTheme (mặc định bật); đổi riêng hôm nay: days[ngày].theme.
    const THEMES = {
        listen:  { icon: "🎧", name: "Ngày nghe", d: "nhiều câu nghe rồi chọn từ" },
        sent:    { icon: "🧩", name: "Ngày ôn bằng câu", d: "khoảng 60% từ đã quen được ôn qua câu truyện" },
        rev:     { icon: "✍️", name: "Ngày nhớ ngược", d: "nhìn nghĩa rồi chọn hoặc ghép chữ Hán" },
        cf:      { icon: "🔀", name: "Ngày phân biệt", d: "mở đầu bằng bài phân biệt các cặp từ bạn hay nhầm" },
        cluster: { icon: "🌳", name: "Ngày chùm từ", d: "từ có chung chữ được ôn liền nhau" },
        story:   { icon: "📖", name: "Ngày truyện", d: "nhiều câu chọn từ điền vào câu truyện" },
        mix:     { icon: "🎲", name: "Ngày trộn", d: "các kiểu câu hỏi xen kẽ như thường lệ" },
    };
    const WEEK_THEME = ["mix", "listen", "sent", "rev", "cf", "cluster", "story"];      // getDay(): 0 = Chủ nhật
    const WD_VI = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
    function listenAvail() { return "speechSynthesis" in window && !!window.HocActive && HocActive.audio().listen !== false; }
    function sentShareBase() { return S.settings.sentShare == null ? 0.2 : Math.max(0, +S.settings.sentShare || 0); }
    // Kiểu ôn hôm nay: { k, pick (người học tự chọn hôm nay), why (lý do phải đổi kiểu) }
    function themeInfo() {
        const d = S.days[dayKey()] || {};
        const pick = d.theme && THEMES[d.theme] ? d.theme : "";
        let k = pick || (S.settings.dayTheme === false ? "mix" : WEEK_THEME[new Date().getDay()]), why = "";
        if (k === "listen" && !listenAvail()) { k = "rev"; why = "câu nghe đang tắt nên dùng ✍️ Nhớ ngược"; }
        if (k === "sent" && !sentShareBase()) { k = "story"; why = "Ôn bằng câu đang tắt trong Cài đặt nên dùng 📖 Ngày truyện"; }
        if (k === "cf" && !(window.HocSRS && HocSRS.allConfused(2).length)) { k = "cluster"; why = "chưa có cặp từ hay nhầm nên dùng 🌳 Chùm từ"; }
        return { k, pick, why };
    }
    function sentShare(th) {
        const base = sentShareBase();
        if (!base) return 0;
        return th.k === "sent" ? Math.max(base, 0.6) : th.k === "story" ? Math.max(base, 0.35) : base;
    }
    function curTheme() { return (session && session.theme) || ""; }

    // ====================================================================== 🧩 Ôn bằng câu
    // Từ đã quen (iv ≥ 3, không phải từ cứng đầu) được gom vào câu truyện chứa 1–4 từ đến hạn (doc_them/doc_sents.js).
    // Đọc câu, chọn bản dịch đúng trong 3. Hiểu đúng → mọi từ trong câu được chấm theo mức người học chọn (gợi ý Nhớ);
    // từ người học chạm để tra hoặc bỏ chọn "nhớ" thì được hỏi lại riêng như thẻ thường. Hiểu sai → mọi từ hỏi riêng.
    const SS_MIN_IV = 3, SS_MAX_W = 4, SS_LEN = [6, 40], SS_SLOW = 25000;
    function ssEligible(g) { return !g.ext && (g.forgot || 0) < HARD_MIN && groupIv(g) >= SS_MIN_IV && !!meaningOnly(g.vi); }
    // Câu dùng được: có bản dịch, dài vừa phải, không lấy truyện dài chưa đọc (khỏi lộ tình tiết)
    function ssSentOk(D, i) {
        const s = D.s[i];
        if (!s || !s[1]) return false;
        const n = hanOnly(s[0]).length;
        if (n < SS_LEN[0] || n > SS_LEN[1]) return false;
        const t = D.t[s[2]];
        return !!t && (doneTexts().has(t[0]) || !t[2]);
    }
    function buildSentItems(groups, share) {
        const D = window.DOC_SENTS, covered = new Set(), items = [];
        if (!D || !share || !groups.length) return { items, covered };
        const want = Math.round(groups.length * share);
        const bySent = new Map();             // chỉ số câu → các nhóm đến hạn có trong câu
        groups.filter(ssEligible).forEach(g => {
            const hz = hzOnly(g.hz);
            (D.w[hz] || []).forEach(i => {
                if (!ssSentOk(D, i) || D.s[i][0].indexOf(hz) < 0) return;
                let a = bySent.get(i);
                if (!a) bySent.set(i, a = []);
                a.push(g);
            });
        });
        const cands = Array.from(bySent.entries()).map(([i, gs]) => ({ i, gs, len: hanOnly(D.s[i][0]).length, r: Math.random() }));
        // tham lam: câu chứa nhiều từ chưa được phủ nhất (tối đa 4), cùng số từ thì câu ngắn hơn
        while (covered.size < want) {
            let best = null, bs = -Infinity;
            for (const c of cands) {
                if (c.used) continue;
                const n = Math.min(SS_MAX_W, c.gs.filter(g => !covered.has(g)).length);
                if (!n) continue;
                const sc = n * 100 - c.len + c.r * 8;
                if (sc > bs) { bs = sc; best = c; }
            }
            if (!best) break;
            best.used = true;
            const gs = best.gs.filter(g => !covered.has(g)).slice(0, SS_MAX_W);
            const it = makeSsItem(D, best.i, gs);
            if (!it) continue;
            gs.forEach(g => covered.add(g));
            items.push(it);
        }
        return { items, covered };
    }
    const normSent = v => String(v || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
    function makeSsItem(D, i, gs) {
        const s = D.s[i], t = D.t[s[2]], right = s[1], seen = new Set([normSent(right)]), dis = [];
        const take = j => {
            const v = D.s[j] && D.s[j][1];
            if (!v || j === i || seen.has(normSent(v)) || dis.length >= 2) return;
            seen.add(normSent(v)); dis.push(v);
        };
        // phương án nhiễu: bản dịch của câu khác có chung một trong các từ (dễ nhầm hơn câu ngẫu nhiên)
        shuffled(Array.from(new Set([].concat(...gs.map(g => D.w[hzOnly(g.hz)] || []))))).forEach(take);
        const len = hanOnly(s[0]).length;
        for (let k = 0; k < 300 && dis.length < 2; k++) {
            const j = Math.floor(Math.random() * D.s.length);
            if (Math.abs(hanOnly(D.s[j][0]).length - len) <= 10) take(j);
        }
        if (dis.length < 2) return null;
        return { ss: {
            zh: s[0], vi: right, gs, unsure: new Set(), opts: shuffled([right].concat(dis)),
            src: t[1], url: "../doc_them/doc_them.html?id=" + encodeURIComponent(t[0]) + "&s=" + encodeURIComponent(s[0].slice(0, 14)),
        }, again: false };
    }
    // Câu có từ ôn: mặt trước gạch chân (chạm để tra), mặt sau tô sáng. Thay bằng ký hiệu trước để từ chứa nhau không lồng thẻ.
    function ssZhHTML(e, back) {
        let t = e.zh;
        e.gs.map((g, k) => [hzOnly(g.hz), k]).sort((a, b) => b[0].length - a[0].length)
            .forEach(([hz, k]) => { t = t.split(hz).join("\u0001" + k + "\u0002"); });
        return esc(t).replace(/\u0001(\d+)\u0002/g, (m, k) => {
            const hz = esc(hzOnly(e.gs[+k].hz));
            return back ? `<mark>${zizuHTML(hzOnly(e.gs[+k].hz))}</mark>` : `<span class="ss-w${e.unsure.has(+k) ? " un" : ""}" data-ssw="${k}">${hz}</span>`;
        });
    }
    // Pinyin cả câu (mặt sau): tách khớp dài nhất theo từ điển, không có thì pinyin từng chữ
    function sentPinyin(zh) {
        const out = [], a = Array.from(zh);
        for (let i = 0; i < a.length;) {
            if (!HAN.test(a[i])) { if (/[，。！？、；：,.!?]/.test(a[i]) && out.length) out[out.length - 1] += a[i]; i++; continue; }
            let hit = 0;
            for (let L = Math.min(4, a.length - i); L >= 2; L--) { const wz = a.slice(i, i + L).join(""), w = DICT.w[wz]; if (w && w[0]) { out.push(joinPy(w[0], wz)); hit = L; break; } }
            if (!hit) { const c = DICT.c[a[i]]; out.push(c && c[0] ? c[0] : a[i]); hit = 1; }
            i += hit;
        }
        return out.join(" ");
    }
    function renderSsCard(it) {
        const s = session, e = it.ss;
        it.res = null;
        $("fc-mode").textContent = "🧩 Hiểu câu";
        $("fc-mode").className = "fc-mode m-sent";
        $("fc-src").innerHTML = `<span class="s-sent">Ôn bằng câu · ${e.gs.length} từ</span>`;
        $("fc-again").hidden = true;
        $("fc-hard").hidden = true;
        $("fc-rare").hidden = true;
        $("fc-front").className = "fc-front m-q m-ss";
        $("fc-front").innerHTML = `<div class="fc-sent ss-sent">${ssZhHTML(e)}</div>
            <button class="say" type="button" data-say="${esc(e.zh)}" title="Nghe cả câu" aria-label="Nghe cả câu">🔊</button>
            <div class="fc-q-sub">Câu này nghĩa là gì? <small class="muted">Chưa chắc từ gạch chân nào thì chạm vào để xem nghĩa (từ đó sẽ được hỏi lại riêng).</small></div>
            <div class="ss-look" id="ss-look" hidden></div>
            <div class="q-opts ss-opts">${e.opts.map((o, i) => `<button class="q-opt" type="button" data-ssopt="${i}"><kbd>${i + 1}</kbd><span>${esc(o)}</span></button>`).join("")}</div>`;
        $("fc-back").hidden = true;
        $("fcard").classList.remove("flipped");
        $("fc-hint").hidden = true;
        $("btn-flip").hidden = false;
        $("btn-flip").innerHTML = "Không hiểu câu";
        $("btn-flip").classList.remove("btn-primary");
        $("rate-row").hidden = true;
        s.t0 = performance.now();
        window.scrollTo(0, 0);
    }
    function ssLook(it, k) {
        const e = it.ss, g = e.gs[k];
        if (!g) return;
        e.unsure.add(k);
        document.querySelectorAll(`#fc-front [data-ssw="${k}"]`).forEach(x => x.classList.add("un"));
        const box = $("ss-look");
        box.innerHTML = `<b class="cn">${esc(g.hz)}</b> <span class="w-py">${esc(g.py || "")}</span> — ${viHTML(meaningOnly(g.vi) || g.vi)}`;
        box.hidden = false;
        speak(hzOnly(g.hz));
    }
    function answerSs(it, i) {
        const s = session, e = it.ss;
        if (s.flipped) return;
        const ok = i >= 0 && e.opts[i] === e.vi, slow = performance.now() - s.t0 > SS_SLOW;
        it.res = { ok, typed: i >= 0 ? e.opts[i] : "", sugg: !ok ? 1 : slow && !e.gs.every(g => ivOf(g) >= RIPE_IV) ? 2 : 3, why: ok && slow ? "hơi lâu" : "" };
        it.optsShown = true;            // khối các lựa chọn đã có ở mặt sau, không lặp dòng "Bạn chọn"
        s.ansAt = Date.now();
        flip();
    }
    function flipSs(it) {
        const e = it.ss, ok = !!(it.res && it.res.ok);
        if (!it.res) { it.res = { ok: false, typed: "", sugg: 1, why: "" }; it.optsShown = true; }
        $("fc-front").className = "fc-front m-sent m-back";
        $("fc-front").innerHTML = `<div class="fc-sent ss-sent">${ssZhHTML(e, true)}</div>
            <button class="say" type="button" data-say="${esc(e.zh)}" title="Nghe cả câu" aria-label="Nghe cả câu">🔊</button>`;
        $("fc-py").textContent = sentPinyin(e.zh);
        $("fc-hv").textContent = "";
        $("fc-vi").textContent = e.vi;
        ["fc-twins", "fc-confuse", "fc-img"].forEach(id => { $(id).hidden = true; });
        $("fc-extra").innerHTML = "";
        $("fc-vis").innerHTML = "";
        $("fc-note").innerHTML = "";
        $("fc-ex").innerHTML = `<div class="ss-head">${ok ? "Các từ đang ôn trong câu · bỏ chọn từ bạn chưa chắc để hỏi lại riêng" : "Chưa hiểu câu: các từ này sẽ được hỏi lại riêng từng từ"}</div>
            <div class="ss-words">${e.gs.map((g, k) => `<div class="ss-row${ok && !e.unsure.has(k) ? " on" : ""}">
                ${ok ? `<button class="ss-chk" type="button" data-ssflag="${k}" aria-pressed="${!e.unsure.has(k)}">${e.unsure.has(k) ? "✗ chưa chắc" : "✓ nhớ"}</button>` : ""}
                <button class="op-hz" type="button" data-say="${esc(hzOnly(g.hz))}">${esc(g.hz)}</button><span class="op-py">${esc(g.py || "")}</span>
                <span class="ss-vi">${viHTML(meaningOnly(g.vi) || g.vi)}</span></div>`).join("")}</div>
            <div class="sent-src">📖 ${esc(e.src)} · <a href="${esc(e.url)}" target="_blank" rel="noopener">Mở lại đoạn ↗</a></div>`;
        const picked = it.res.typed;
        $("fc-opts").innerHTML = `<div class="op-head">📋 Các lựa chọn</div><ol class="op-list one">${e.opts.map((o, i) => {
            const right = o === e.vi, mine = !!picked && o === picked && !right;
            return `<li class="op${right ? " right" : ""}${mine ? " mine" : ""}"><span class="op-n">${i + 1}</span><span class="op-main"><span class="op-vi">${esc(o)}</span></span>${right ? `<span class="op-tag">✓ đáp án</span>` : mine ? `<span class="op-tag">✗ bạn chọn</span>` : ""}</li>`;
        }).join("")}</ol>`;
        $("fc-opts").hidden = false;
        ssRateLabels(it);
        $("fc-back").hidden = false;
        $("fcard").classList.add("flipped");
        $("btn-flip").hidden = true;
        $("rate-row").hidden = false;
        if (S.settings.speak) speak(e.zh);
    }
    function ssRateLabels(it) {
        const e = it.ss, n = e.gs.length, un = it.res && it.res.ok ? e.unsure.size : n, sure = n - un;
        $("iv-1").textContent = "hỏi riêng " + n + " từ";
        for (let r = 2; r <= 4; r++) $("iv-" + r).textContent = sure ? `${sure} từ` + (un ? ` · hỏi riêng ${un}` : "") : "hỏi riêng";
    }
    function ssToggle(it, k) {
        const e = it.ss;
        if (!it.res || !it.res.ok) return;
        if (e.unsure.has(k)) e.unsure.delete(k); else e.unsure.add(k);
        const b = document.querySelector(`#fc-ex [data-ssflag="${k}"]`);
        if (b) { const on = !e.unsure.has(k); b.textContent = on ? "✓ nhớ" : "✗ chưa chắc"; b.setAttribute("aria-pressed", String(on)); b.closest(".ss-row").classList.toggle("on", on); }
        ssRateLabels(it);
    }
    function rateSs(it, r) {
        const s = session, e = it.ss, ok = !!(it.res && it.res.ok);
        const ask = r === 1 || !ok ? e.gs.slice() : e.gs.filter((g, k) => e.unsure.has(k));
        if (!s.practice) e.gs.forEach(g => { if (ask.indexOf(g) < 0) rateGroup(g, r, null, false); });
        // từ chưa chắc: hỏi riêng ngay sau 2 thẻ nữa (để vẫn còn nhớ ngữ cảnh câu)
        ask.forEach((g, k) => s.queue.splice(Math.min(s.queue.length, 2 + k), 0, { g, again: false }));
        s.total += ask.length;
        s.rated++; s.done++; s.stats[r]++;
        s.ssN++; s.ssWords += e.gs.length - ask.length;
        if (checkDayOk()) toast(`🔥 Chuỗi ngày học: ${S.streak.count} ngày!`);
        save();
        renderCard();
    }

    // ====================================================================== 🔀 Bài phân biệt cặp hay nhầm
    // Lấy từ hoc_confuse_v1 (ghi khi chọn/gõ nhầm sang một từ Hán khác). Mỗi cặp 2 câu: một câu cho mỗi từ, che từ đó,
    // chọn giữa hai từ. Mặt sau đặt hai từ cạnh nhau. Không ghi lịch ôn; đúng thì giảm 1 lần nhầm (HocSRS.easeConfusion),
    // sai thì ghi thêm 1 lần nhầm và hỏi lại cuối phiên.
    function cfSentence(hz) {
        const D = window.DOC_SENTS;
        if (D && D.w[hz]) {
            const c = D.w[hz].filter(i => ssSentOk(D, i) && hanOnly(D.s[i][0]).length <= 30 && D.s[i][0].indexOf(hz) >= 0);
            if (c.length) { const i = c[Math.floor(Math.random() * c.length)]; return { zh: D.s[i][0], vi: D.s[i][1], src: D.t[D.s[i][2]][1] }; }
        }
        const ex = exampleOfHz(hz);
        return ex && ex.zh ? ex : null;
    }
    function cfItems(maxPairs) {
        if (!window.HocSRS) return [];
        const seen = new Set(), out = [];
        let pairs = 0;
        for (const p of HocSRS.allConfused(2)) {
            if (pairs >= maxPairs) break;
            const key = [p.a, p.b].sort().join("|");
            if (seen.has(key)) continue;
            seen.add(key);
            const items = [[p.a, p.b], [p.b, p.a]].map(([t, o]) => {
                const ex = cfSentence(t), vi = meaningOnly(dictInfo(t).vi);
                return ex || vi ? { cf: { t, o, ex, vi, opts: shuffled([t, o]) }, again: false } : null;
            }).filter(Boolean);
            if (!items.length) continue;
            pairs++;
            out.push(...items);
        }
        return out;
    }
    function startCfDrill() {
        const go = () => {
            const items = cfItems(6);
            if (!items.length) { toast("Chưa có cặp hay nhầm nào (cần nhầm ít nhất 2 lần)."); return; }
            newSession([], true, 0, [], [], { front: shuffled(items), kind: "cf",
                note: "🔀 Bài phân biệt cặp hay nhầm · <b>không thay đổi lịch ôn</b> · chọn đúng thì cặp đó dần biến khỏi danh sách" });
        };
        window.DOC_SENTS ? go() : ensureSents(true).then(go);
    }
    function renderCfCard(it) {
        const s = session, c = it.cf, n = Math.max(2, hanOnly(c.t).length);
        it.res = null;
        $("fc-mode").textContent = "🔀 Phân biệt";
        $("fc-mode").className = "fc-mode m-vi";
        $("fc-src").innerHTML = `<span class="s-sent">Cặp hay nhầm</span>`;
        $("fc-again").hidden = !it.again;
        $("fc-hard").hidden = true;
        $("fc-rare").hidden = true;
        const gap = `<span class="gap">${"＿".repeat(n)}</span>`;
        const q = c.ex
            ? `<div class="fc-sent">${esc(c.ex.zh).split(esc(c.t)).join(gap)}</div>${c.ex.vi ? `<div class="fc-q-ctx">${esc(c.ex.vi)}</div>` : ""}<div class="fc-q-sub">Từ nào điền vào chỗ trống?</div>`
            : `<div class="fc-q-vi">${esc(c.vi)}</div><div class="fc-q-sub">Từ nào mang nghĩa này?</div>`;
        $("fc-front").className = "fc-front m-q";
        $("fc-front").innerHTML = q + `<div class="q-opts q-hz">${c.opts.map((o, i) => `<button class="q-opt" type="button" data-cfopt="${i}"><kbd>${i + 1}</kbd><span>${esc(o)}</span></button>`).join("")}</div>`;
        $("fc-back").hidden = true;
        $("fcard").classList.remove("flipped");
        $("fc-hint").hidden = true;
        $("btn-flip").hidden = true;
        $("rate-row").hidden = true;
        s.t0 = performance.now();
        window.scrollTo(0, 0);
    }
    function answerCf(it, i) {
        const s = session, c = it.cf;
        if (s.flipped || i < 0 || i >= c.opts.length) return;
        it.res = { ok: c.opts[i] === c.t, typed: c.opts[i], sugg: 3, why: "" };
        s.ansAt = Date.now();
        flip();
    }
    function flipCf(it) {
        const c = it.cf, ok = !!(it.res && it.res.ok), ti = dictInfo(c.t), oi = dictInfo(c.o);
        $("fc-front").className = "fc-front m-back";
        $("fc-front").innerHTML = c.ex
            ? `<div class="fc-sent">${esc(c.ex.zh).split(esc(c.t)).join(`<mark>${zizuHTML(c.t)}</mark>`)}</div><button class="say" type="button" data-say="${esc(c.ex.zh)}" title="Nghe cả câu">🔊</button>`
            : `<div class="fc-hz">${zizuHTML(c.t)}</div><button class="say" type="button" data-say="${esc(c.t)}" title="Nghe">🔊</button>`;
        $("fc-py").textContent = c.ex ? sentPinyin(c.ex.zh) : ti.py;
        $("fc-hv").textContent = "";
        $("fc-vi").textContent = c.ex ? c.ex.vi || "" : "";
        ["fc-twins", "fc-confuse", "fc-img", "fc-wrong"].forEach(id => { $(id).hidden = true; });
        $("fc-extra").innerHTML = "";
        $("fc-vis").innerHTML = "";
        $("fc-note").innerHTML = "";
        const oex = cfSentence(c.o);
        const col = (hz, d, me, ex) => `<div class="cf-col${me ? " me" : ""}">
            <div><span class="cf-hz">${zizuHTML(hz)}</span><span class="cf-py">${esc(d.py || "")}</span> <button class="say sm" type="button" data-say="${esc(hz)}" title="Nghe">🔊</button></div>
            ${d.hv ? `<div class="cf-hv">${esc(String(d.hv).toUpperCase())}</div>` : ""}
            ${d.vi ? `<div class="cf-vi">${viHTML(meaningOnly(d.vi) || d.vi)}</div>` : ""}
            ${ex ? `<div class="cf-ex">${esc(ex.zh).split(esc(hz)).join(`<mark>${esc(hz)}</mark>`)}${ex.vi ? `<small>${esc(ex.vi)}</small>` : ""}</div>` : ""}</div>`;
        $("fc-ex").innerHTML = "";
        $("fc-opts").innerHTML = `<div class="op-head">🔀 Đặt cạnh nhau để phân biệt</div><div class="cf-grid">${col(c.t, ti, true, null)}${col(c.o, oi, false, oex)}</div>`;
        $("fc-opts").hidden = false;
        const box = $("fc-res");
        box.hidden = false;
        box.className = "fc-res " + (ok ? "ok" : "bad");
        box.innerHTML = ok ? "✓ Đúng" : `✗ Bạn chọn <b>${esc(it.res ? it.res.typed : "")}</b> · câu này sẽ được hỏi lại cuối phiên`;
        $("fc-back").hidden = false;
        $("fcard").classList.add("flipped");
        $("btn-flip").hidden = false;
        $("btn-flip").innerHTML = "Tiếp tục <kbd>Enter</kbd>";
        $("btn-flip").classList.add("btn-primary");
        $("rate-row").hidden = true;
    }
    function doneCf(it) {
        const s = session, c = it.cf, ok = !!(it.res && it.res.ok);
        if (window.HocSRS) { if (ok) { if (!it.again) HocSRS.easeConfusion(c.t, c.o); } else HocSRS.recordConfusion(c.t, c.o); }
        s.rated++;
        if (!it.again) { s.done++; s.stats[ok ? 3 : 1]++; s.cfN++; if (ok) s.cfOk++; }
        if (!ok) s.queue.push({ cf: Object.assign({}, c, { opts: shuffled(c.opts) }), again: true });
        renderCard();
    }

    // ====================================================================== 🌳 Ôn theo chùm
    // Chữ xuất hiện ở ≥ 2 từ đến hạn trong phiên làm gốc chùm; mỗi từ theo chữ gốc phổ biến nhất của nó.
    // Các từ cùng chùm đứng liền nhau (giữ chỗ của từ đầu tiên trong chùm, nên thứ tự ưu tiên chung gần như không đổi).
    const CL_SKIP = new Set(Array.from("子儿们的了着过么头得地"));      // hậu tố / hư từ: chung chữ này không giúp nhớ (盒子 · 镜子)
    function clusterize(groups) {
        const cnt = new Map(), chars = g => Array.from(new Set(Array.from(hzOnly(g.hz)))).filter(ch => !CL_SKIP.has(ch));
        groups.forEach(g => chars(g).forEach(ch => cnt.set(ch, (cnt.get(ch) || 0) + 1)));
        const anchor = new Map(), byA = new Map();
        groups.forEach(g => {
            let best = "", bn = 1;
            chars(g).forEach(ch => { const n = cnt.get(ch); if (n > bn) { bn = n; best = ch; } });
            if (best) { anchor.set(g, best); if (!byA.has(best)) byA.set(best, []); byA.get(best).push(g); }
        });
        const out = [], placed = new Set();
        groups.forEach(g => {
            if (placed.has(g)) return;
            const a = anchor.get(g), mem = a ? byA.get(a).slice(0, 6) : null;
            if (mem && mem.length >= 2 && mem.indexOf(g) >= 0) {
                mem.forEach((m, i) => { placed.add(m); m.cl = { ch: a, i, mem }; out.push(m); });
            } else { placed.add(g); g.cl = null; out.push(g); }
        });
        return out;
    }
    // Mặt sau: các từ cùng chùm đã ôn trong phiên + từ hiện tại; từ chưa tới chỉ báo số lượng (không lộ đáp án thẻ sau)
    function clusterBackHTML(g) {
        const cl = g && g.cl;
        if (!cl) return "";
        const seen = cl.mem.slice(0, cl.i + 1), later = cl.mem.length - seen.length;
        return `<div class="op-head">🌳 Chùm chữ “${zizuHTML(cl.ch)}”</div><div class="cl-list">${seen.map(m => `<span class="cl-w${m === g ? " me" : ""}">
            <button class="op-hz" type="button" data-say="${esc(hzOnly(m.hz))}">${esc(m.hz)}</button><span class="op-py">${esc(m.py || "")}</span>
            <span class="cl-vi">${esc(meaningOnly(m.vi) || m.vi || "")}</span></span>`).join("")}
            ${later ? `<span class="cl-more">+${later} từ nữa ở thẻ sau</span>` : ""}</div>`;
    }

    // ====================================================================== Phiên ôn tập
    let session = null;
    let hardMap = new Map();         // chữ Hán -> số lần quên (để gắn nhãn 🧠 trên thẻ ôn thường)
    // "✂️ Câu của tôi" đến hạn (shared/sentences.js), câu quá hạn lâu trước
    function sentDue(now) {
        if (!window.HocSentences) return [];
        try {
            return HocSentences.due(now || Date.now())
                .filter(e => e && e.zh && e.target && e.card)
                .sort((a, b) => (a.card.due || 0) - (b.card.due || 0));
        } catch (e) { console.warn("Không đọc được Câu của tôi", e); return []; }
    }
    // Trộn thẻ câu + ngữ pháp vào giữa thẻ từ (rải đều) để phiên không dồn về cuối
    function mixQueue(groups, sents, grams, ssItems) {
        const q = groups.map(g => ({ g, again: false }));
        const extras = (sents || []).map(e => ({ sent: e, again: false }))
            .concat((grams || []).map(gr => gr.np ? { np: gr, again: false } : { gram: gr, again: false }))
            .concat(ssItems || []);
        if (!extras.length) return q;
        // Rải đều theo tỉ lệ: thẻ phụ thứ j đứng ở vị trí ≈ (j + ½)·N/số thẻ phụ (kể cả khi thẻ phụ nhiều hơn thẻ từ).
        // Không chen vào giữa một chùm từ đang liền nhau (ôn theo chùm).
        const N = q.length + extras.length, out = [];
        const inCluster = i => i > 0 && i < q.length && q[i].g.cl && q[i - 1].g.cl && q[i].g.cl.ch === q[i - 1].g.cl.ch;
        let wi = 0;
        extras.forEach((it, j) => {
            let want = Math.round((j + 0.5) * N / extras.length) - j;      // số thẻ từ nên đứng trước thẻ phụ này
            while (wi < q.length && (wi < want || inCluster(wi))) out.push(q[wi++]);
            out.push(it);
        });
        while (wi < q.length) out.push(q[wi++]);
        return out;
    }
    function gramDueList() {
        if (S.settings.grammar === false || !window.HocSRS || !window.HOC_EXTRA || !HOC_EXTRA.grammar) return [];
        try { return HocSRS.grammarDue(HOC_EXTRA.grammar, 3); } catch (e) { return []; }
    }

    // ---------------------------------------------------------------------- Ngữ pháp HSK (trang ngu_phap)
    // Bước 1: mỗi điểm ngữ pháp đến hạn hỏi 1 câu (chọn từ / vị trí / câu sai), chấm xong ghi ngược vào ngu_phap_v1.
    // Bước "📐 Ngữ pháp hôm nay": dẫn sang ngu_phap.html?today=1, xong khi số câu làm hôm nay ≥ settings.npGoal.
    // ⚠ npHash/npIk/npSchedule là bản chép của ngu_phap.js: sửa bên đó thì sửa cả ở đây.
    const NP_KEY = "ngu_phap_v1", NP_MAX = 4, NP_REVIEW_T = { choose: 1, pos: 1, error: 1 };
    const NP_TNAME = { choose: "Chọn từ điền", pos: "Chọn vị trí đặt từ", error: "Tìm câu sai" };
    let npLoading = null;
    function npState() {
        const o = readJSON(NP_KEY, null) || {};
        return { settings: o.settings || {}, pts: o.pts || {}, items: o.items || {}, days: o.days || {} };
    }
    function ensureNP() {
        if (window.NP_DATA) return Promise.resolve(true);
        if (npLoading) return npLoading;
        npLoading = new Promise(res => {
            const sc = document.createElement("script");
            sc.src = "../ngu_phap/np_data.js";
            sc.onload = () => res(!!window.NP_DATA);
            sc.onerror = () => { npLoading = null; res(false); };
            document.head.appendChild(sc);
        });
        return npLoading;
    }
    function npHash(str) { let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
    const npIk = (p, e) => p.id + ":" + npHash(e.full || JSON.stringify(e));
    function npSchedule(card, r, noFuzz) {
        const c = Object.assign({ ef: 2.5, iv: 0, reps: 0, lapses: 0, n: 0, ok: 0 }, card || {});
        const now = Date.now();
        if (r === 1) { c.lapses++; c.reps = 0; c.iv = 1; c.ef = Math.max(1.3, c.ef - 0.2); }
        else {
            c.reps++;
            if (c.reps === 1) c.iv = r === 2 ? 1 : r === 3 ? 2 : 4;
            else if (c.reps === 2) c.iv = r === 2 ? 3 : r === 3 ? 6 : 8;
            else c.iv = Math.max(c.iv + 1, Math.round(c.iv * (r === 2 ? 1.2 : r === 3 ? c.ef : c.ef * 1.3)));
            c.ef = Math.max(1.3, c.ef + (r === 2 ? -0.15 : r === 4 ? 0.15 : 0));
        }
        if (!noFuzz && window.HocSRS && HocSRS.fuzzIv) { try { c.iv = HocSRS.fuzzIv(c.iv); } catch (e) {} }
        c.due = startOfDay(now) + c.iv * DAY;
        c.last = now;
        if (!c.first) c.first = now;
        return c;
    }
    // id các điểm đã học đang đến hạn (không cần nạp np_data.js)
    function npDueIds() {
        const pts = npState().pts, now = Date.now();
        return Object.keys(pts).filter(id => pts[id] && pts[id].due <= now).sort((a, b) => pts[a].due - pts[b].due);
    }
    function npDueList() {
        if (S.settings.npReview === false || !window.NP_DATA) return [];
        const st = npState(), by = new Map((NP_DATA.points || []).map(p => [p.id, p])), now = Date.now();
        return npDueIds().filter(id => by.has(id)).slice(0, NP_MAX).map(id => {
            const p = by.get(id);
            // câu từng sai trước, rồi câu chưa làm, rồi câu làm lâu nhất
            const cand = p.ex.filter(e => NP_REVIEW_T[e.t]).map(e => {
                const x = st.items[npIk(p, e)];
                const sc = !x ? 2 : x.w ? 3 : (1 - (x.c || 0) / Math.max(1, x.t || 1)) + Math.min(1, (now - (x.at || 0)) / (30 * DAY));
                return { e, sc: sc + Math.random() * 0.5 };
            }).sort((a, b) => b.sc - a.sc);
            return cand.length ? { np: true, p, e: cand[0].e } : null;
        }).filter(Boolean);
    }
    // số câu ngữ pháp HSK sẽ hỏi ở bước 1 (khi chưa nạp dữ liệu thì đếm thô theo lịch)
    function npDueCount() {
        if (S.settings.npReview === false) return 0;
        return window.NP_DATA ? npDueList().length : Math.min(NP_MAX, npDueIds().length);
    }
    function npStepState() {
        const on = S.settings.npStep !== false;
        const goal = Math.max(1, +S.settings.npGoal || 8);
        const n = ((npState().days[dayKey()] || {}).n) || 0;
        return { on, goal, n, done: on && n >= goal };
    }
    function npSummary(o) {
        if (!window.HocProgress || !window.NP_DATA) return;
        const now = Date.now(), pts = o.pts || {}, all = NP_DATA.points || [];
        const due = all.filter(p => pts[p.id] && pts[p.id].due <= now).length;
        const nextNew = all.find(p => !pts[p.id]);
        HocProgress.save("ngu_phap", Object.assign({}, HocProgress.load("ngu_phap") || {}, {
            due, learned: all.filter(p => pts[p.id]).length, total: all.length,
            next: due ? `Ôn ${due} điểm ngữ pháp` : nextNew ? "Ngữ pháp: " + nextNew.title : "Luyện ngữ pháp",
            nextUrl: "ngu_phap/ngu_phap.html" + (due ? "?today=1" : nextNew ? "?p=" + nextNew.id : ""),
            today: { n: ((o.days || {})[dayKey()] || {}).n || 0 },
        }));
    }
    // extra (không bắt buộc): { ss: thẻ ôn bằng câu, front: thẻ đặt đầu phiên (bài phân biệt), kind: "cf" (phiên chỉ có bài phân biệt), note }
    function newSession(groups, practice, remainAfter, sents, grams, extra) {
        hardMap = new Map(collectHard().map(g => [g.key, g.forgot]));
        LEARNED = null;
        sents = sents || [];
        grams = grams || [];
        extra = extra || {};
        const ss = extra.ss || [], front = extra.front || [];
        session = {
            queue: front.concat(mixQueue(groups, sents, grams, ss)),
            total: groups.length + sents.length + grams.length + ss.length + front.length, done: 0, rated: 0,
            stats: { 1: 0, 2: 0, 3: 0, 4: 0 },
            remainAfter: remainAfter || 0,
            practice: !!practice,
            kind: extra.kind || "",
            theme: practice ? "" : themeInfo().k,
            ssWords: 0, ssN: 0, cfOk: 0, cfN: 0,
            flipped: false, t0: 0, ms: 0,
        };
        setUndo(null);
        readDone = null;
        if (groups.some(g => g.cards.some(c => c.src === "wl"))) ensureWLSents();
        ensureSents();
        if (window.HNGame) HNGame.start(!practice && S.settings.boss !== false);
        document.body.classList.add("in-review");
        $("practice-note").hidden = !practice;
        if (practice) $("practice-note").innerHTML = extra.note || "🎯 Luyện riêng từ cứng đầu · <b>không thay đổi lịch ôn</b> (chấm “Quên” cũng không sao)";
        show("review");
        renderCard();
    }
    function startReview() {
        if (!window.NP_DATA && S.settings.npReview !== false && npDueIds().length) {
            ensureNP().then(ok => { if (!ok) S.settings.npReview = false; startReview(); });     // không nạp được thì bỏ qua phần ngữ pháp HSK phiên này
            return;
        }
        const th = themeInfo(), share = sentShare(th);
        // Ôn bằng câu / bài phân biệt cần kho câu truyện (doc_sents.js ~2,6MB, nạp lười một lần)
        if (!window.DOC_SENTS && !ssLoadTried && (share || th.k === "cf")) {
            ssLoadTried = true;
            toast("Đang nạp câu truyện…");
            ensureSents(true).then(() => startReview());
            return;
        }
        readDone = null;
        const all = collectDue();
        const sAll = sentDue();
        const gAll = gramDueList().concat(npDueList());
        if (!all.length && !sAll.length && !gAll.length) { toast("Không còn thẻ nào đến hạn. Tuyệt vời!"); renderHome(); return; }
        const limit = +S.settings.limit || 0;
        let groups = all, sents = sAll, grams = gAll;
        if (limit && all.length + sAll.length + gAll.length > limit) {
            const avail = Math.max(0, limit - grams.length);
            let ns = Math.min(sAll.length, Math.max(sAll.length ? 1 : 0, Math.round(avail * 0.3)));
            // thẻ câu gom nhiều từ một lượt: cho phép lấy thêm từ (mỗi câu ~2 từ) để giữ đúng số lượt hỏi
            let nw = Math.min(all.length, Math.round((avail - ns) * (1 + share * 0.5)));
            ns = Math.min(sAll.length, Math.max(0, avail - nw));
            groups = pickWithYoung(all, nw).groups; sents = sAll.slice(0, ns);
        }
        const remain = all.length + sAll.length + gAll.length - groups.length - sents.length - grams.length;
        // 🧩 Ôn bằng câu: một phần từ đã quen được ôn qua câu truyện chứa 1–4 từ đến hạn
        const ssb = buildSentItems(groups, share);
        let wordGroups = groups.filter(g => !ssb.covered.has(g));
        // 🌳 Ôn theo chùm: từ có chung chữ đứng liền nhau
        if (th.k === "cluster" || S.settings.cluster) wordGroups = clusterize(wordGroups);
        // 🔀 Ngày phân biệt: mở đầu bằng bài phân biệt các cặp hay nhầm (không ghi lịch ôn)
        const front = th.k === "cf" ? cfItems(3) : [];
        newSession(wordGroups, false, remain, sents, grams, { ss: ssb.items, front });
    }
    let ssLoadTried = false;
    // Ôn nốt từ non còn đến hạn, gom theo bài (từ cùng bài gợi nhớ cho nhau)
    function lessonKey(g) {
        const c = g.cards[0], id = String(c.id);
        if (c.src === "boya" || c.src === "tv") return "a:" + id.replace(/_\d+$/, "");
        if (c.src === "wl") { const m = /^(L\d+)-(\d+)/.exec(id); return m ? "b:" + m[1] + "-" + String(Math.floor((+m[2] - 1) / 20)).padStart(4, "0") : "b:" + id; }
        if (c.src === "hsk") { return "c:" + id.split("-")[0] + ":" + String(HSK_ORDER().get(id) != null ? Math.floor(HSK_ORDER().get(id) / 10) : 0).padStart(4, "0"); }
        return "d:" + dayKey((c.card && c.card.first) || (c.card && c.card.added) || 0);
    }
    let HSK_ORD = null;
    function HSK_ORDER() {        // thứ tự từ trong cấp HSK (theo LT_DATA) để gom ~10 từ/bài
        if (HSK_ORD) return HSK_ORD;
        HSK_ORD = new Map(); const cnt = {};
        Object.keys(LT.words || {}).forEach(id => { const m = /^([1-6])-/.exec(id); if (m) { cnt[m[1]] = (cnt[m[1]] || 0); HSK_ORD.set(id, cnt[m[1]]++); } });
        return HSK_ORD;
    }
    function youngLeftGroups() { return collectDue().filter(isYoung); }
    function startYoung() {
        let groups = youngLeftGroups();
        if (!groups.length) { toast("Không còn từ non nào đến hạn."); renderHome(); return; }
        const keyed = groups.map((g, i) => ({ g, k: lessonKey(g), i }));
        keyed.sort((a, b) => (a.k < b.k ? -1 : a.k > b.k ? 1 : a.i - b.i));
        groups = keyed.map(x => x.g);
        const lim = +S.settings.limit || 0;
        const take = lim ? groups.slice(0, lim) : groups;
        newSession(take, false, groups.length - take.length, [], []);
    }
    // Luyện riêng từ cứng đầu: bất kể hạn, không ghi vào lịch SRS
    function startPractice() {
        const groups = collectHard();
        if (!groups.length) { toast("Chưa có từ cứng đầu nào."); return; }
        newSession(groups, true, 0);
    }
    function startConfusePractice() {
        if (!window.HocSRS) return;
        const pairs = HocSRS.allConfused(2);
        if (!pairs.length) { toast("Chưa có cặp hay nhầm nào."); return; }
        const wanted = new Set();
        pairs.forEach(p => { wanted.add(p.a); wanted.add(p.b); });
        const all = gatherGroups(Infinity);
        const byHz = new Map(all.map(g => [hzOnly(g.hz), g]));
        const groups = [];
        wanted.forEach(hz => {
            if (byHz.has(hz)) groups.push(byHz.get(hz));
            else {
                const di = dictInfo(hz);
                if (di.vi) groups.push({ key: hz, hz, cards: [{ src: "my", id: hz, card: { ef: 2.5, iv: 0, reps: 0, lapses: 0 } }], info: {}, py: di.py, vi: di.vi, hv: di.hv, forgot: 0 });
            }
        });
        if (!groups.length) return;
        newSession(groups, true, 0);
    }
    function curItem() { return session && session.queue[0]; }
    // Chọn kiểu thẻ cho một lượt hỏi
    function pickMode(g) {
        if (g.ext) return "hz";                            // từ Boya mở rộng: chỉ cần nhận ra nghĩa
        let m = S.settings.cardMode || "mix";
        if (m === "mix") {
            const reps = Math.min.apply(null, g.cards.map(c => (c.card && c.card.reps) || 0));
            const th = curTheme(), x = Math.random();
            if (reps <= 1) m = "hz";                       // thẻ mới học: nhận diện chữ trước
            else if (th === "listen") m = x < 0.3 ? "hz" : x < 0.4 ? "vi" : "listen";
            else if (th === "rev") m = x < 0.3 ? "hz" : x < 0.9 ? "vi" : "listen";
            else m = x < 0.5 ? "hz" : x < 0.8 ? "vi" : "listen";
        }
        if (!MODES[m]) m = "hz";
        if (m === "vi" && !meaningOnly(g.vi)) m = "hz";                 // không có nghĩa thì không hỏi ngược được
        if (m === "listen" && !("speechSynthesis" in window)) m = "hz";
        return m;
    }
    // Nghĩa để hỏi ở kiểu Nghĩa → chữ: bỏ phần Hán Việt viết hoa ở đầu (dữ liệu Boya: "THƯƠNG TRƯỜNG (chợ, thị trường)")
    function meaningOnly(vi) {
        const t = String(vi || "").trim();
        let m = /^\p{Lu}+(?:[\s-]+\p{Lu}+)*\s*\((.*)\)\s*$/u.exec(t);
        if (m) return m[1].trim();
        m = /^\p{Lu}{2,}(?:[\s-]+\p{Lu}+)*\s*[:：\-–]\s*(.+)$/u.exec(t);
        if (m) return m[1].trim();
        return /^[\p{Lu}\s-]+$/u.test(t) ? "" : t;      // chỉ có Hán Việt -> không dùng làm câu hỏi
    }
    function zizuHTML(hz) {
        return Array.from(hz).map(ch => HAN.test(ch) ? `<span class="zz-ch" data-zizu="${esc(ch)}">${esc(ch)}</span>` : esc(ch)).join("");
    }
    function frontHTML(g, mode) {
        if (mode === "vi") {
            const n = Array.from(g.hz).filter(ch => HAN.test(ch)).length;
            return `<div class="fc-q-vi">${esc(meaningOnly(g.vi))}</div>${twinFrontHTML(g)}
                <div class="fc-q-sub">${n} chữ Hán · nhớ chữ và pinyin rồi lật thẻ</div>
                <button class="btn btn-sm hint-btn" type="button" data-hint>💡 Gợi ý</button>
                <div class="fc-hintbox" id="fc-hintbox" hidden></div>`;
        }
        if (mode === "listen") {
            return `<button class="say-big" type="button" data-say-word title="Nghe lại" aria-label="Nghe lại">🔊</button>
                <div class="listen-row">
                    <button class="btn btn-sm" type="button" data-say-word>🔁 Nghe lại</button>
                    <button class="btn btn-sm" type="button" data-say-slow>🐢 Chậm</button>
                </div>
                <div class="fc-q-sub">Nghe rồi nhớ nghĩa và mặt chữ, sau đó lật thẻ</div>`;
        }
        return `<div class="fc-hz">${esc(g.hz)}</div>
            <button class="say" id="fc-say" type="button" title="Nghe phát âm" aria-label="Nghe phát âm">🔊</button>`;
    }
    const HINTS = { hz: "Nhớ nghĩa rồi chạm vào thẻ hoặc nhấn <kbd>Space</kbd> để lật",
        vi: "Nhớ chữ Hán + pinyin rồi chạm vào thẻ hoặc nhấn <kbd>Space</kbd> để lật",
        listen: "Nhớ nghĩa rồi chạm vào thẻ hoặc nhấn <kbd>Space</kbd> để lật · <kbd>R</kbd> nghe lại" };
    function hardCount(g) { return Math.max(hardMap.get(g.key) || 0, g.forgot || 0); }
    function renderCard() {
        const s = session;
        if (!s.queue.length) { finishReview(); return; }
        const it = s.queue[0], g = it.g;
        s.flipped = false;
        cancelAuto();
        $("prog-bar").style.width = (s.done / s.total * 100) + "%";
        $("prog-text").textContent = Math.min(s.done + 1, s.total) + "/" + s.total;
        showActiveRes(null);
        $("btn-flip").innerHTML = "Lật thẻ <kbd>Space</kbd>";
        $("btn-flip").classList.add("btn-primary");
        const cl = g && g.cl;          // chùm từ chung chữ (ôn theo chùm)
        $("fc-clchip").hidden = !cl;
        if (cl) { $("fc-clchip").textContent = `🌳 ${cl.ch} · ${cl.i + 1}/${cl.mem.length}`; $("fc-clchip").title = `Chùm từ có chữ “${cl.ch}”: ôn liền nhau`; }
        if (window.HNGame && !g) HNGame.card(it);
        if (it.sent) { renderSentCard(it); return; }
        if (it.gram) { renderGramCard(it); return; }
        if (it.np) { renderNpCard(it); return; }
        if (it.ss) { renderSsCard(it); return; }
        if (it.cf) { renderCfCard(it); return; }
        if (!it.mode) {
            it.q = activeOn() ? pickActive(it) : "";
            it.mode = it.q || pickMode(g);
        }
        if (window.HNGame) HNGame.card(it);
        $("fc-mode").textContent = MODES[it.mode];
        $("fc-mode").className = "fc-mode m-" + it.mode;
        $("fc-src").innerHTML = uniqSrc(g).map(src => `<span class="s-${src}">${esc(SRC[src].name)}</span>`).join("");
        $("fc-again").hidden = !it.again;
        const hc = hardCount(g);
        $("fc-hard").hidden = hc < HARD_MIN;
        $("fc-hard").textContent = "🧠 Cứng đầu";
        $("fc-hard").title = `Đã quên ${hc} lần`;
        $("fc-rare").hidden = !(it.rare || g.ext);
        $("fc-rare").textContent = g.ext ? "Boya mở rộng · nhận diện" : "văn viết ít gặp";
        $("fc-rare").title = g.ext ? "Từ ngoài HSK 1–6: chỉ cần nhận ra nghĩa, khoảng ôn giãn ×1,5" : "";
        if (it.q) { renderActiveFront(it); return; }
        $("fc-front").className = "fc-front m-" + it.mode;
        $("fc-front").innerHTML = frontHTML(g, it.mode);
        $("fc-back").hidden = true;
        $("fcard").classList.remove("flipped");
        $("fc-hint").innerHTML = HINTS[it.mode];
        $("fc-hint").hidden = false;
        $("btn-flip").hidden = false;
        $("rate-row").hidden = true;
        s.t0 = performance.now();
        window.scrollTo(0, 0);
        if (it.mode === "listen") setTimeout(() => { if (curItem() === it && !s.flipped) speak(g.hz); }, 120);
    }
    // Gợi ý ở kiểu Nghĩa → chữ: ghi chú gợi nhớ nếu có, không thì chữ cái đầu của pinyin
    function showHint() {
        const it = curItem(), box = $("fc-hintbox");
        if (!it || !box) return;
        if (it.sent) { showSentHint(it, box); return; }
        if (it.gram || it.np) return;
        if (it.q) {
            it.hint = (it.hint || 0) + 1;
            if (it.q === "ltype" || it.q === "lchz") { box.innerHTML = `Nghĩa: <b>${esc(meaningOnly(it.g.vi))}</b>`; box.hidden = false; return; }
            if (!TYPED_Q.has(it.q) && it.q !== "pick") {        // dạng chọn / ghép: ghi chú gợi nhớ, không thì âm Hán Việt (thanh điệu: quy tắc Hán Việt → thanh)
                const note = window.HocNotes ? HocNotes.get(it.g.hz) : "", hv = String(it.g.hv || "").trim();
                const py = String(it.g.py || "").trim();
                box.innerHTML = note && it.q !== "tone" ? `📝 ${esc(note)}` : hv ? `Hán Việt: <b>${esc(hv.toUpperCase())}</b>${it.q === "tone" ? " · huyền→2, hỏi→3, sắc/nặng→4, ngang→1" : ""}`
                    : py && it.q !== "tone" ? `Pinyin bắt đầu bằng “<b>${esc(py.charAt(0))}</b>…”` : "Chưa có gợi ý cho từ này.";
                box.hidden = false;
                return;
            }
        }
        const note = window.HocNotes ? HocNotes.get(it.g.hz) : "";
        const py = String(it.g.py || "").trim();
        box.innerHTML = note ? `📝 ${esc(note)}`
            : py ? `Pinyin bắt đầu bằng “<b>${esc(py.charAt(0))}</b>…”`
            : "Chưa có gợi ý cho từ này.";
        box.hidden = false;
    }
    function uniqSrc(g) { return Array.from(new Set(g.cards.map(c => c.src))); }
    // Từ có thật (có trong từ điển / kho từ): chữ ghép nhầm ở dạng "ghép chữ" (vd 从到) không tính là nhầm từ
    function isRealWord(hz) {
        hz = hzOnly(hz);
        if (!hz) return false;
        if (DICT.w && DICT.w[hz]) return true;
        return wordPool().some(o => o.hz === hz);
    }
    function confuseBackHTML(g, wrongHz) {
        if (!window.HocSRS) return "";
        const thz = hzOnly(g.hz);
        const list = HocSRS.getConfused(thz, 1).filter(x => isRealWord(x.hz));
        if (!list.length) return "";
        const hit = wrongHz ? list.find(x => x.hz === wrongHz) : null, top = hit || list[0], open = !!hit;     // vừa chọn nhầm sang từ này → mở sẵn, đặt nó lên trước
        const di = dictInfo(top.hz);
        const col = (hz, py, hv, vi, me) => `<div class="cf-col${me ? " me" : ""}">
            <div><span class="cf-hz">${zizuHTML(hz)}</span><span class="cf-py">${esc(py || "")}</span></div>
            ${hv ? `<div class="cf-hv">${esc(hv.toUpperCase())}</div>` : ""}
            ${vi ? `<div class="cf-vi">${viHTML(meaningOnly(vi) || vi)}</div>` : ""}
        </div>`;
        return `<details class="fold"${open ? " open" : ""}><summary class="cf-head">🔀 Từng nhầm ${top.n > 1 ? top.n + " lần " : ""}với <b>${esc(top.hz)}</b><span class="fold-more"> — đặt cạnh để phân biệt</span></summary>
            <div class="fold-body cf-grid">${col(thz, g.py, g.hv, g.vi, true)}${col(top.hz, di.py, di.hv, di.vi, false)}</div></details>`;
    }
    // Mặt sau câu hỏi 4 phương án: liệt kê lại cả 4 lựa chọn (đúng hay sai đều hiện), mỗi phương án kèm
    // chữ Hán + pinyin + nghĩa, để đọc so sánh và nhớ luôn các từ nhiễu (người dùng yêu cầu, 12/2026).
    // Dạng Thanh điệu (tone) không liệt kê vì các phương án là cách đọc sai, không phải từ.
    const OPTS_BACK_Q = new Set(["pick", "mchz", "lchz", "mcloze", "colloc"]);
    let WPOOL_MAP = null;
    function optWord(hz, g) {
        if (hzOnly(hz) === hzOnly(g.hz)) return { hz: g.hz, py: g.py || "", vi: meaningOnly(g.vi) || g.vi || "" };
        if (!WPOOL_MAP) { WPOOL_MAP = new Map(); wordPool().forEach(o => WPOOL_MAP.set(o.hz, o)); }
        const o = WPOOL_MAP.get(hzOnly(hz)), di = dictInfo(hzOnly(hz));
        const vi = (o && o.vi) || meaningOnly(di.vi) || di.vi || "";
        return { hz, py: (o && o.py) || di.py || "", vi: vi.split(/\s*\/\s*[（(]/)[0] };     // bỏ phần câu ví dụ kèm theo nghĩa "… / （例句）"
    }
    function optsBackHTML(it) {
        if (!it || !it.q || !OPTS_BACK_Q.has(it.q) || !Array.isArray(it.opts) || it.opts.length < 2) return "";
        const r = it.res, picked = r && r.typed, tw = it.twinTried || [];
        const rows = it.opts.map((o, i) => {
            const right = o === it.right, mine = !!picked && o === picked && !right, twin = !right && tw.includes(o);
            const w = it.q === "pick" ? optWord(it.optHz && it.optHz[o] || "", it.g) : optWord(o, it.g);
            const mean = it.q === "pick" ? o : w.vi;
            const word = w.hz ? `<button class="op-hz" type="button" data-say="${esc(hzOnly(w.hz))}" title="Nghe">${esc(w.hz)}</button>${w.py ? `<span class="op-py">${esc(joinPy(w.py, w.hz))}</span>` : ""}` : "";
            const tag = right ? (r && r.ok ? "✓ đúng" : "✓ đáp án") : mine ? "✗ bạn chọn" : twin ? "cùng nghĩa" : "";
            return `<li class="op${right ? " right" : ""}${mine ? " mine" : ""}"><span class="op-n">${i + 1}</span>
                <span class="op-main">${it.q === "pick" ? `<span class="op-vi">${viHTML(mean)}</span><span class="op-w">${word}</span>` : `<span class="op-w">${word}</span>${mean ? `<span class="op-vi">${viHTML(mean.length > 80 ? mean.slice(0, 80) + "…" : mean)}</span>` : ""}`}</span>
                ${tag ? `<span class="op-tag">${tag}</span>` : ""}</li>`;
        }).join("");
        // đúng thì thu thành một dòng, sai (hoặc đã nhầm sang từ cùng nghĩa) thì mở sẵn
        const open = !(r && r.ok) || tw.length;
        return `<details class="fold"${open ? " open" : ""}><summary>📋 Các lựa chọn<span class="op-sum">: <span class="${it.q === "pick" ? "" : "cn"}">${it.opts.map(o => esc(o.length > 24 ? o.slice(0, 24) + "…" : o)).join(" · ")}</span></span></summary><div class="fold-body"><ol class="op-list">${rows}</ol></div></details>`;
    }
    // Nghĩa bắt đầu bằng "…" (vd "…đến nay" của 以来): làm mờ phần "…" để đọc tự nhiên hơn
    function viHTML(vi) {
        const m = /^\s*(…+|\.{2,})\s*/.exec(vi || "");
        return m ? `<span class="vi-gap">(…)</span> ${esc(vi.slice(m[0].length))}` : esc(vi || "");
    }
    function flip() {
        const s = session;
        if (!s || s.flipped || !s.queue.length) return;
        s.flipped = true;
        s.ms = performance.now() - s.t0;
        const it = s.queue[0], g = it.g;
        if (window.HNGame) HNGame.card(it, true);
        const opb = it.sent || it.gram || it.np || it.ss || it.cf ? "" : optsBackHTML(it);
        it.optsShown = !!opb;
        $("fc-opts").innerHTML = opb;
        $("fc-opts").hidden = !opb;
        $("fc-cl").hidden = true;
        $("fc-col").hidden = true;
        if (it.ss) { flipSs(it); showActiveRes(it); return; }
        if (it.cf) { flipCf(it); return; }
        if (it.sent) { flipSent(it); showActiveRes(it); return; }
        if (it.gram) { flipGram(it); showActiveRes(it); return; }
        if (it.np) { flipNp(it); showActiveRes(it); return; }
        $("fc-front").className = "fc-front m-back";
        $("fc-front").innerHTML = `<div class="fc-hz" title="Chạm chữ để xem họ chữ">${zizuHTML(g.hz)}</div>
            <button class="say" id="fc-say" type="button" title="Nghe phát âm" aria-label="Nghe phát âm">🔊</button>`;
        $("fc-py").textContent = joinPy(g.py, g.hz);
        $("fc-hv").textContent = g.hv ? g.hv.toUpperCase() : "";
        $("fc-vi").innerHTML = viHTML(g.vi);
        const res = it.res, wrong = !!res && !res.ok;
        const twb = twinBackHTML(g, wrong || !!(it.twinTried && it.twinTried.length));
        $("fc-twins").innerHTML = twb;
        $("fc-twins").hidden = !twb;
        const cfb = confuseBackHTML(g, res && !res.ok && res.typed ? hzOnly(res.typed) : "");
        $("fc-confuse").innerHTML = cfb;
        $("fc-confuse").hidden = !cfb;
        $("fc-extra").innerHTML = window.HocExtra ? HocExtra.badgesHTML(g.hz, { poly: wrong || ivOf(g) < 7 }) : "";
        // emoji · nét viết + quy tắc Hán Việt → pinyin từng chữ (shared/visual.js). Ảnh Wikimedia không hiện vì làm thẻ dài,
        // phải cuộn (người dùng yêu cầu bỏ, 12/2026); chỉ hiện ảnh người dùng tự vẽ bằng AI (HocVisual.aiPhoto), thay cho emoji.
        const aiImg = window.HocVisual && HocVisual.aiPhoto ? HocVisual.aiPhoto(g.hz) : "";
        $("fc-img").innerHTML = aiImg ? HocVisual.photoHTML(g.hz, aiImg) : "";
        $("fc-img").hidden = !aiImg;
        $("fc-vis").innerHTML = window.HocVisual ? HocVisual.barHTML(g.hz, { photo: false, emoji: !aiImg }) + HocVisual.readingHTML(g.hz, g.py, g.hv) : "";
        const cph = it.q === "colloc" && it.colloc ? it.colloc.full : "";      // cụm vừa hỏi: hiện ngay dưới nghĩa
        if (cph) {
            const pi = dictInfo(it.colloc.partner), pv = it.colloc.partner.length > 1 ? meaningOnly(pi.vi) || pi.vi : "";
            it.ex = phraseExample(g, cph) || it.ex;
            $("fc-col").innerHTML = `<button type="button" data-say="${esc(cph)}" title="Nghe cụm từ">${esc(cph).split(esc(hzOnly(g.hz))).join(`<mark>${esc(hzOnly(g.hz))}</mark>`)} 🔊</button><span class="op-py">${esc(sentPinyin(cph))}</span>`
                + (pv ? `<span class="muted"><span class="cn">${esc(it.colloc.partner)}</span>: ${esc(pv.length > 40 ? pv.slice(0, 40) + "…" : pv)}</span>` : "");
        }
        $("fc-col").hidden = !cph;
        const ex = it.ex || (it.ex = pickExample(g));
        s.curEx = ex || null;
        if (ex) {
            const zh = esc(ex.zh).split(esc(g.hz)).join(`<mark>${esc(g.hz)}</mark>`);
            $("fc-ex").innerHTML = `<button class="say" data-say="${esc(ex.zh)}" title="Nghe câu ví dụ">🔊</button>
                <div class="zh">${zh}</div>${ex.py ? `<div class="py">${esc(ex.py)}</div>` : ""}${ex.vi ? `<div class="vi">${esc(ex.vi)}</div>` : ""}
                ${ex.url ? `<div class="sent-src">📖 ${esc(ex.src)} · <a href="${esc(ex.url)}" target="_blank" rel="noopener">Mở lại đoạn ↗</a></div>` : ""}`;
        } else $("fc-ex").innerHTML = "";
        const clb = clusterBackHTML(g);
        $("fc-cl").innerHTML = clb;
        $("fc-cl").hidden = !clb;
        showActiveRes(it);
        const nb = $("fc-note");
        nb.dataset.hz = g.hz;
        nb.dataset.hard = hardCount(g) >= HARD_MIN ? "1" : "0";
        fillNoteBox(nb);
        $("fc-back").hidden = false;
        $("fcard").classList.add("flipped");
        $("btn-flip").hidden = true;
        $("rate-row").hidden = false;
        startAuto(it);
        // khoảng ôn kế tiếp: theo thẻ chính (nguồn đầu tiên) của nhóm
        const main = g.cards[0];
        const sched = SOURCES[main.src].schedule;
        const live = freshCard(main) || main.card;
        const stretch = (main.src === "boya" || main.src === "tv") && boyaExt(main.id);
        for (let r = 1; r <= 4; r++) {
            if (s.practice) { $("iv-" + r).textContent = "luyện thêm"; continue; }
            const n = sched(Object.assign({ ef: 2.5, iv: 0, reps: 0, lapses: 0 }, live), r, true);
            if (stretch) BT.stretch(n, r);
            $("iv-" + r).textContent = ivText(n.iv);
        }
        // đọc từ rồi đọc câu ví dụ (thẻ Nghe → nghĩa đã đọc từ ở mặt trước nên chỉ đọc câu)
        if (S.settings.speak) speakCard(it.mode === "listen" || it.mode === "ltype" ? "" : g.hz, ex && ex.zh);
    }
    // Đọc lại thẻ mới nhất từ localStorage (thẻ có thể vừa đổi sau một lần chấm "Quên")
    function freshCard(c) {
        try {
            if (c.src === "hsk") return (readJSON("hsk_lotrinh_v1", {}).srs || {})[c.id];
            if (c.src === "boya") return (readJSON("boya_learning_progress_v2", {}).srs || {})[c.id];
            if (c.src === "tv") return (readJSON("boya_tv_srs", {}) || {})[c.id];
            if (c.src === "wl") return (readJSON("hsk_wl_srs_v3", {}) || {})[c.id];
            if (c.src === "my") { const e = window.HocMyWords && HocMyWords.get(c.id); return e && e.card; }
        } catch (e) {}
        return null;
    }
    // ---------------------------------------------------------------------- ↶ Hoàn tác thẻ vừa chấm (nút / phím Z), chỉ một bước
    // Chụp trước khi chấm: phiên ôn, thẻ, bộ đếm ngày + giá trị thô của các key mà việc chấm có thể ghi. Khi hoàn tác chỉ trả lại
    // những key thật sự đổi; key lịch ôn đã bị tab khác sửa thêm thì thôi, không ghi đè.
    const UNDO_KEYS = ["hsk_lotrinh_v1", "boya_learning_progress_v2", "boya_tv_srs", "boya_tv_days", "hsk_wl_srs_v3", "hsk_wl_json_progress_v2", "hoc_mywords_v1", "hoc_sentences_v1", "hoc_grammar_v1", NP_KEY];
    const UNDO_SOFT = ["hoc_confuse_v1", "hoc_summary_v1:ngu_phap"];       // phụ: lệch thì bỏ qua, vẫn hoàn tác phần còn lại
    let undoSt = null;
    function setUndo(u) { undoSt = u; $("btn-undo").disabled = !u; }
    function rate(r) {
        const s = session;
        if (!s || !s.flipped || !s.queue.length) return;
        const it = s.queue[0], gs = it.g ? [it.g] : it.ss ? it.ss.gs : [], raw = {}, k = dayKey();
        UNDO_KEYS.concat(UNDO_SOFT).forEach(x => { raw[x] = localStorage.getItem(x); });
        const u = {
            s, it, copy: Object.assign({}, it), unsure: it.ss ? new Set(it.ss.unsure) : null, cards: gs.map(g => g.cards.map(c => c.card)), gs,
            sess: Object.assign({}, s, { queue: s.queue.slice(), stats: Object.assign({}, s.stats) }),
            k, day: S.days[k] ? JSON.stringify(S.days[k]) : "", streak: JSON.stringify(S.streak),
            game: window.HNGame ? HNGame.snap() : "", ch: [],
        };
        rateNow(r);
        if (session !== s) { setUndo(null); return; }      // vừa hết phiên
        Object.keys(raw).forEach(x => { const v = localStorage.getItem(x); if (v !== raw[x]) u.ch.push([x, raw[x], v]); });
        setUndo(u);
    }
    function undoRate() {
        const u = undoSt, s = session;
        if (!u || u.s !== s) return;
        cancelAuto();
        const same = c => localStorage.getItem(c[0]) === c[2];
        if (u.ch.some(c => UNDO_KEYS.includes(c[0]) && !same(c))) { setUndo(null); toast("Không hoàn tác được: lịch ôn vừa được sửa ở nơi khác"); return; }
        u.ch.filter(same).forEach(c => { if (c[1] === null) localStorage.removeItem(c[0]); else localStorage.setItem(c[0], c[1]); });
        // thẻ đang hiện: bỏ câu trả lời dở (nếu có) để lát nữa hỏi lại từ đầu
        const nx = s.queue[0];
        if (nx) {
            if (nx.tfTimer) { clearTimeout(nx.tfTimer); nx.tfTimer = null; }
            if (s.flipped) {
                ["res", "bossOk", "bossUndo", "typed", "optsShown", "twinTried", "hint"].forEach(x => { delete nx[x]; });
                if (nx.g) { delete nx.q; delete nx.mode; }
                if (nx.ss) nx.ss.unsure.clear();
            }
        }
        u.gs.forEach((g, i) => g.cards.forEach((c, j) => { c.card = u.cards[i][j]; }));
        Object.assign(s, u.sess);
        if (u.day) S.days[u.k] = JSON.parse(u.day); else delete S.days[u.k];
        S.streak = JSON.parse(u.streak);
        save();
        new Set([].concat(...u.gs.map(g => g.cards.map(c => c.src)))).forEach(src => SOURCES[src].summary());
        if (u.game) HNGame.restore(u.game);
        setUndo(null);
        // mở lại mặt sau thẻ cũ để chấm lại
        const it = u.it, ms = u.sess.ms;
        renderCard();
        if (it.tfTimer) clearTimeout(it.tfTimer);
        Object.assign(it, u.copy, { tfTimer: null });
        if (it.ss) it.ss.unsure = new Set(u.unsure);
        flip();
        cancelAuto();
        s.ms = ms;
        s.ansAt = Date.now();
        toast("↶ Đã hoàn tác, chọn lại mức chấm");
    }
    function rateNow(r) {
        cancelAuto();
        const s = session;
        if (!s || !s.flipped || !s.queue.length) return;
        const it = s.queue.shift();
        bossAnswer(it, it.res ? !!it.res.ok : r >= 2);      // thẻ lật / tự chấm: Khó trở lên là nhớ được
        if (window.HNGame && r >= 2 && !it.ss && it.res && !it.res.ok) HNGame.drop(it);
        if (it.sent) { rateSent(it, r); return; }
        if (it.gram) { rateGram(it, r); return; }
        if (it.np) { rateNp(it, r); return; }
        if (it.ss) { rateSs(it, r); return; }
        if (it.cf) { doneCf(it); return; }      // bài phân biệt: không có mức chấm, chỉ "Tiếp tục"
        if (s.practice) {                       // luyện riêng: không ghi gì vào lịch ôn / bộ đếm
            s.rated++;
            if (!it.again) { s.stats[r]++; s.done++; }
            if (r === 1) s.queue.push({ g: it.g, again: true });
            renderCard();
            return;
        }
        // chỉ đo tốc độ ở lần hỏi đầu (giống hsk_lotrinh) và chỉ khi mặt trước là chữ Hán
        const ms = it.again || it.mode !== "hz" ? null : s.ms;
        rateGroup(it.g, r, ms, it.again);
        s.rated++;
        if (!it.again) { s.stats[r]++; s.done++; }
        if (r === 1) s.queue.push({ g: it.g, again: true });      // Quên: hỏi lại cuối hàng đợi trong phiên
        if (checkDayOk()) toast(`🔥 Chuỗi ngày học: ${S.streak.count} ngày!`);
        save();
        renderCard();
    }
    // Ghi điểm chấm r cho mọi thẻ của một nhóm (chữ Hán) + bộ đếm ngày. Dùng cho thẻ từ và cho Ôn bằng câu (nhiều nhóm một lúc).
    function rateGroup(g, r, ms, again) {
        // Lần ôn đầu tiên của từ mới (chưa quên lần nào, chưa ôn quá 1 lần, không chạm tới trong hôm nay): đo tỉ lệ nhớ từ mới
        const sod0 = startOfDay();
        const firstRev = !again && g.cards.some(c => c.card && !c.card.lapses && (c.card.reps || 0) <= 1 && (c.card.iv || 0) <= 1 && (c.card.last || c.card.first || 0) < sod0);
        const touched = new Set();
        g.cards.forEach(c => {
            try {
                const iv0 = (c.card && c.card.iv) || 0;
                const n = SOURCES[c.src].rate(c.id, r, ms);
                if (n && c.src === "hsk" && window.HNGame) HNGame.cardMoved(c.id, g.hz, iv0, n.iv);      // album: thẻ lên màu / viền vàng
                if (n) { c.card = n; touched.add(c.src); }
            } catch (e) { console.error("Không ghi được thẻ", c, e); }
        });
        touched.forEach(src => SOURCES[src].summary());
        const d = today();
        d.r = (d.r || 0) + 1;
        if (r >= 3) d.c = (d.c || 0) + 1;      // số lượt Nhớ/Dễ (tổng kết ngày: nhớ c/r)
        if (firstRev) { d.f1 = (d.f1 || 0) + 1; if (r >= 2) d.f1ok = (d.f1ok || 0) + 1; }      // lần ôn đầu của từ mới: Khó trở lên = còn nhớ
    }
    // ---------------------------------------------------------------------- Thẻ "✂️ Câu của tôi" (điền từ)
    const hanOnly = t => Array.from(String(t || "")).filter(ch => HAN.test(ch)).join("");
    // Câu đầy đủ, từ được che tô sáng (lần xuất hiện đầu, giống HocSentences.cloze); chữ Hán của từ mở được Họ chữ
    function sentFullHTML(e, zizu) {
        const zh = String(e.zh || ""), t = String(e.target || "");
        const i = t ? zh.indexOf(t) : -1;
        if (i < 0) return esc(zh);
        return esc(zh.slice(0, i)) + `<mark>${zizu ? zizuHTML(t) : esc(t)}</mark>` + esc(zh.slice(i + t.length));
    }
    function sentClozeHTML(e) {
        const c = window.HocSentences ? HocSentences.cloze(e) : String(e.zh || "");
        return esc(c).replace(/＿+/g, m => `<span class="gap">${m}</span>`);
    }
    function renderSentCard(it) {
        const s = session, e = it.sent;
        it.typed = ""; it.res = null;
        $("fc-mode").textContent = "✂️ Điền từ";
        $("fc-mode").className = "fc-mode m-sent";
        $("fc-src").innerHTML = `<span class="s-sent">${esc(SENT_LABEL)}</span>`;
        $("fc-again").hidden = !it.again;
        $("fc-hard").hidden = true;
        $("fc-rare").hidden = true;
        $("fc-front").className = "fc-front m-sent";
        $("fc-front").innerHTML = `<div class="fc-sent">${sentClozeHTML(e)}</div>
            ${e.vi ? `<div class="fc-q-sub">Từ bị che nghĩa là: <b>${esc(e.vi)}</b></div>` : `<div class="fc-q-sub">Nhớ lại từ bị che</div>`}
            <button class="btn btn-sm hint-btn" type="button" data-hint>💡 Gợi ý</button>
            <div class="fc-hintbox" id="fc-hintbox" hidden></div>
            <input class="sent-try" id="sent-try" type="text" autocomplete="off" autocapitalize="off" spellcheck="false"
                placeholder="Gõ thử chữ Hán (tùy chọn) rồi Enter" aria-label="Gõ thử từ bị che">`;
        $("fc-back").hidden = true;
        $("fcard").classList.remove("flipped");
        $("fc-hint").innerHTML = "Nhớ từ bị che rồi chạm vào thẻ hoặc nhấn <kbd>Space</kbd> để lật";
        $("fc-hint").hidden = false;
        $("btn-flip").hidden = false;
        $("rate-row").hidden = true;
        s.t0 = performance.now();
        window.scrollTo(0, 0);
        const inp = $("sent-try");
        inp.addEventListener("keydown", ev => {
            // Enter đang soạn chữ (bộ gõ) không tính là nộp
            if (ev.key === "Enter" && !ev.isComposing && ev.keyCode !== 229) {
                ev.preventDefault(); ev.stopPropagation();
                if (curItem() === it && !session.flipped) { it.typed = inp.value; flip(); }
            } else if (ev.key === "Escape") { ev.stopPropagation(); inp.blur(); }
        });
    }
    function showSentHint(it, box) {
        const e = it.sent, n = hanOnly(e.target).length || String(e.target || "").length;
        const py = String(e.py || "").trim();
        box.innerHTML = `${n} chữ` + (py ? ` · pinyin bắt đầu bằng “<b>${esc(py.charAt(0))}</b>…”` : "");
        box.hidden = false;
    }
    function flipSent(it) {
        const s = session;
        const e = (window.HocSentences && HocSentences.get(it.sent.id)) || it.sent;
        it.sent = e;
        const inp = $("sent-try");
        if (inp && !it.typed) it.typed = inp.value;
        $("fc-front").className = "fc-front m-sent m-back";
        $("fc-front").innerHTML = `<div class="fc-sent">${sentFullHTML(e, true)}</div>
            <button class="say" type="button" data-say="${esc(e.zh)}" title="Nghe cả câu" aria-label="Nghe cả câu">🔊</button>`;
        $("fc-py").textContent = e.py || "";
        $("fc-hv").textContent = e.hv ? String(e.hv).toUpperCase() : "";
        $("fc-vi").textContent = e.vi || "";
        $("fc-twins").hidden = true;
        $("fc-confuse").hidden = true;
        $("fc-extra").innerHTML = "";
        $("fc-img").hidden = true;
        $("fc-vis").innerHTML = window.HocVisual ? HocVisual.barHTML(hanOnly(e.target) || e.target, { photo: false }) : "";
        const typed = hanOnly(it.typed);
        let res = "";
        if (typed) {
            const ok = typed === hanOnly(e.target);
            it.res = { ok, typed, sugg: ok ? 3 : 1, why: "" };
            res = `<div class="sent-res ${ok ? "ok" : "bad"}">${ok ? "✓ Bạn gõ đúng" : "✗ Bạn gõ"}: <span class="zh-in">${esc(typed)}</span></div>`;
        }
        const url = e.url ? "../" + String(e.url).replace(/^\.?\//, "") : "";
        $("fc-ex").innerHTML = (it.res ? "" : res)
            + (e.ctx_vi ? `<div class="vi">${esc(e.ctx_vi)}</div>` : "")
            + (e.src || url ? `<div class="sent-src">${esc(e.src || "Nguồn")}${url ? ` · <a href="${esc(url)}">Mở lại bài ↗</a>` : ""}</div>` : "");
        const nb = $("fc-note");
        nb.dataset.hz = hanOnly(e.target) || e.target;
        nb.dataset.hard = "0";
        fillNoteBox(nb);
        $("fc-back").hidden = false;
        $("fcard").classList.add("flipped");
        $("btn-flip").hidden = true;
        $("rate-row").hidden = false;
        const card = Object.assign({ ef: 2.5, iv: 0, reps: 0, lapses: 0 }, e.card || {});
        for (let r = 1; r <= 4; r++) $("iv-" + r).textContent = window.HocSentences ? HocSentences.ivLabel(card, r) : "";
        if (S.settings.speak) speak(e.zh);
    }
    function rateSent(it, r) {
        const s = session;
        if (window.HocSentences) {
            const e = HocSentences.get(it.sent.id);          // đọc lại bản mới nhất trước khi ghi
            if (e) {
                const n = HocSentences.schedule(Object.assign({ ef: 2.5, iv: 0, reps: 0, lapses: 0 }, e.card || {}), r);
                const upd = HocSentences.update(e.id, { card: n });
                if (upd) it.sent = upd;
            }
        }
        s.rated++;
        if (!it.again) { s.stats[r]++; s.done++; }
        if (r === 1) s.queue.push({ sent: it.sent, again: true });
        const d = today();
        d.r = (d.r || 0) + 1;
        if (r >= 3) d.c = (d.c || 0) + 1;      // số lượt Nhớ/Dễ (tổng kết ngày: nhớ c/r)
        if (checkDayOk()) toast(`🔥 Chuỗi ngày học: ${S.streak.count} ngày!`);
        save();
        renderCard();
    }
    // Phát âm phần đang hỏi: thẻ từ → từ; thẻ câu/ngữ pháp → cả câu (chỉ sau khi lật, vì nghe trước sẽ lộ đáp án)
    function sayCur(slow) {
        const it = curItem();
        if (!it) return;
        if (it.ss) { speak(it.ss.zh, slow ? 0.5 : undefined); return; }                 // câu không bị che nên nghe trước cũng được
        if (it.cf) { if (session.flipped) speak(it.cf.ex ? it.cf.ex.zh : it.cf.t, slow ? 0.5 : undefined); return; }
        if (it.sent) { if (session.flipped) speak(it.sent.zh, slow ? 0.5 : undefined); return; }
        if (it.gram) { if (session.flipped) speak(it.gram.zh, slow ? 0.5 : undefined); return; }
        if (it.np) { if (session.flipped) speak(it.np.e.full, slow ? 0.5 : undefined); return; }
        speak(it.g.hz, slow ? 0.5 : undefined);
    }

    // ---------------------------------------------------------------------- Thẻ "📐 Ngữ pháp Boya"
    function gramClozeHTML(gr) {
        const zh = String(gr.zh || ""), p1 = gr.parts[0], p2 = gr.parts[1];
        const i1 = zh.indexOf(p1), i2 = i1 >= 0 ? zh.indexOf(p2, i1 + p1.length) : -1;
        if (i1 < 0 || i2 < 0) return esc(zh);
        const g1 = `<span class="gap">${"＿".repeat(Math.max(2, p1.length))}</span>`;
        const g2 = `<span class="gap">${"＿".repeat(Math.max(2, p2.length))}</span>`;
        return esc(zh.slice(0, i1)) + g1 + esc(zh.slice(i1 + p1.length, i2)) + g2 + esc(zh.slice(i2 + p2.length));
    }
    function gramFullHTML(gr) {
        const zh = String(gr.zh || ""), p1 = gr.parts[0], p2 = gr.parts[1];
        const i1 = zh.indexOf(p1), i2 = i1 >= 0 ? zh.indexOf(p2, i1 + p1.length) : -1;
        if (i1 < 0 || i2 < 0) return esc(zh);
        return esc(zh.slice(0, i1)) + `<mark>${esc(p1)}</mark>` + esc(zh.slice(i1 + p1.length, i2)) + `<mark>${esc(p2)}</mark>` + esc(zh.slice(i2 + p2.length));
    }
    function renderGramCard(it) {
        const gr = it.gram;
        it.res = null;
        const list = (window.HOC_EXTRA && HOC_EXTRA.grammar) || [];
        const pool = shuffled(list.filter(x => x.pat !== gr.pat));
        const dist = [];
        const seenPat = new Set([gr.pat]);
        for (const x of pool) {
            if (dist.length >= 3) break;
            if (!seenPat.has(x.pat)) { seenPat.add(x.pat); dist.push(x.pat); }
        }
        it.opts = shuffled([gr.pat].concat(dist));
        it.right = gr.pat;
        $("fc-mode").textContent = "📐 Ngữ pháp";
        $("fc-mode").className = "fc-mode m-gram";
        $("fc-src").innerHTML = `<span class="s-gram">${esc(gr.book || "Boya")}${gr.lesson ? " · Bài " + gr.lesson : ""}</span>`;
        $("fc-again").hidden = !it.again;
        $("fc-hard").hidden = true;
        $("fc-rare").hidden = true;
        $("fc-front").className = "fc-front m-q";
        $("fc-front").innerHTML = `<div class="fc-sent">${gramClozeHTML(gr)}</div>
            ${gr.vi ? `<div class="fc-q-ctx">“${esc(gr.vi)}”</div>` : ""}
            <div class="fc-q-sub">Chọn cặp liên từ / cấu trúc phù hợp</div>
            <div class="q-opts q-hz">${it.opts.map((o, i) => `<button class="q-opt" type="button" data-gopt="${i}"><kbd>${i + 1}</kbd><span>${esc(o)}</span></button>`).join("")}</div>`;
        $("fc-back").hidden = true;
        $("fcard").classList.remove("flipped");
        $("fc-hint").hidden = true;
        $("btn-flip").hidden = false;
        $("btn-flip").innerHTML = "Không nhớ";
        $("btn-flip").classList.remove("btn-primary");
        $("rate-row").hidden = true;
        session.t0 = performance.now();
        window.scrollTo(0, 0);
    }
    function chooseGramOpt(it, idx) {
        const v = it.opts && it.opts[idx];
        if (v === undefined || session.flipped) return;
        const ok = v === it.right;
        it.res = { ok, typed: v, sugg: ok ? 3 : 1, why: "" };
        session.ansAt = Date.now();
        flip();
    }
    function flipGram(it) {
        const gr = it.gram;
        $("fc-front").className = "fc-front m-sent m-back";
        $("fc-front").innerHTML = `<div class="fc-sent">${gramFullHTML(gr)}</div>
            <button class="say" type="button" data-say="${esc(gr.zh)}" title="Nghe cả câu" aria-label="Nghe cả câu">🔊</button>`;
        $("fc-py").textContent = gr.py || "";
        $("fc-hv").textContent = "";
        $("fc-vi").textContent = gr.vi || "";
        $("fc-twins").hidden = true;
        $("fc-confuse").hidden = true;
        $("fc-extra").innerHTML = `<div class="gram-pat">${esc(gr.pat)}</div>`
            + (gr.label ? `<div class="gram-lbl">${esc(gr.label)}</div>` : "")
            + (gr.explain ? `<div class="gram-exp">${esc(gr.explain)}</div>` : "");
        $("fc-vis").innerHTML = "";
        $("fc-ex").innerHTML = "";
        $("fc-note").innerHTML = "";
        $("fc-back").hidden = false;
        $("fcard").classList.add("flipped");
        $("btn-flip").hidden = true;
        $("rate-row").hidden = false;
        for (let r = 1; r <= 4; r++) $("iv-" + r).textContent = window.HocSRS ? HocSRS.grammarIvLabel(gr.id, r) : "";
        if (S.settings.speak) speak(gr.zh);
    }
    function rateGram(it, r) {
        const s = session;
        if (window.HocSRS) HocSRS.rateGrammar(it.gram.id, r);
        s.rated++;
        if (!it.again) { s.stats[r]++; s.done++; }
        if (r === 1) s.queue.push({ gram: it.gram, again: true });
        const d = today();
        d.r = (d.r || 0) + 1;
        if (r >= 3) d.c = (d.c || 0) + 1;      // số lượt Nhớ/Dễ (tổng kết ngày: nhớ c/r)
        if (checkDayOk()) toast(`🔥 Chuỗi ngày học: ${S.streak.count} ngày!`);
        save();
        renderCard();
    }

    // ---------------------------------------------------------------------- Thẻ "📐 Ngữ pháp HSK" (trang ngu_phap)
    function renderNpCard(it) {
        const p = it.np.p, e = it.np.e;
        it.res = null;
        $("fc-mode").textContent = "📐 " + (NP_TNAME[e.t] || "Ngữ pháp");
        $("fc-mode").className = "fc-mode m-gram";
        $("fc-src").innerHTML = `<span class="s-gram">Ngữ pháp HSK ${esc(p.level)}</span>`;
        $("fc-again").hidden = !it.again;
        $("fc-hard").hidden = true;
        $("fc-rare").hidden = true;
        let h = "";
        if (e.t === "pos") {
            it.opts = ["A", "B", "C", "D"].map((o, i) => ({ o, i }));
            const segs = e.q.split(/\{[A-D]\}/);
            let sent = "";
            segs.forEach((x, k) => { sent += esc(x); if (k < 4) sent += `<b class="np-mk">${"ABCD"[k]}</b>`; });
            h = `<div class="fc-q-sub">Đặt <b class="np-word">${esc(e.word)}</b> vào vị trí đúng</div>
                <div class="fc-sent np-sent">${sent}</div>
                <div class="q-opts np-pos">${it.opts.map((x, k) => `<button class="q-opt" type="button" data-gopt="${k}"><kbd>${k + 1}</kbd><span>${x.o}</span></button>`).join("")}</div>`;
        } else {
            it.opts = shuffled(e.opts.map((o, i) => ({ o, i })));
            const sent = e.t === "choose" ? e.q.split("＿＿").map(esc).join(`<span class="gap">＿＿</span>`) : "";
            h = (e.t === "choose"
                    ? `<div class="fc-sent np-sent">${sent}</div><div class="fc-q-sub">Chọn từ thích hợp điền vào chỗ trống</div>`
                    : `<div class="fc-q-sub">Câu nào <b>SAI</b> ngữ pháp?</div>`)
                + `<div class="q-opts ${e.t === "choose" ? "q-hz" : "np-sents"}">${it.opts.map((x, k) => `<button class="q-opt" type="button" data-gopt="${k}"><kbd>${k + 1}</kbd><span>${esc(x.o)}</span></button>`).join("")}</div>`;
        }
        $("fc-front").className = "fc-front m-q";
        $("fc-front").innerHTML = h;
        $("fc-back").hidden = true;
        $("fcard").classList.remove("flipped");
        $("fc-hint").hidden = true;
        $("btn-flip").hidden = false;
        $("btn-flip").innerHTML = "Không biết";
        $("btn-flip").classList.remove("btn-primary");
        $("rate-row").hidden = true;
        session.t0 = performance.now();
        window.scrollTo(0, 0);
    }
    function chooseNpOpt(it, idx) {
        const x = it.opts && it.opts[idx];
        if (!x || session.flipped) return;
        const e = it.np.e, ok = x.i === e.a;
        it.res = { ok, typed: e.t === "pos" ? "vị trí " + x.o : x.o, sugg: ok ? 3 : 1, why: "" };
        session.ansAt = Date.now();
        flip();
    }
    function flipNp(it) {
        const p = it.np.p, e = it.np.e, res = it.res || {};
        $("fc-front").className = "fc-front m-sent m-back";
        $("fc-front").innerHTML = `<div class="fc-sent">${esc(e.full)}</div>
            <button class="say" type="button" data-say="${esc(e.full)}" title="Nghe cả câu" aria-label="Nghe cả câu">🔊</button>`;
        $("fc-py").textContent = e.py || "";
        $("fc-hv").textContent = "";
        $("fc-vi").textContent = e.vi || "";
        $("fc-twins").hidden = true;
        $("fc-confuse").hidden = true;
        const yours = !res.ok && res.typed ? `<div class="np-yours">Bạn chọn: <span class="${e.t === "pos" ? "" : "cn"}">${esc(res.typed)}</span>${e.t === "pos" ? ` · đúng là vị trí <b>${"ABCD"[e.a]}</b>` : ""}</div>` : "";
        const err = e.t === "error" ? `<div class="np-yours">Câu sai: <span class="cn">${esc(e.opts[e.a])}</span> → sửa lại thành câu ở trên.</div>` : "";
        $("fc-extra").innerHTML = yours + err
            + `<div class="gram-lbl">📘 ${esc(p.title)}</div>`
            + `<div class="gram-pat">${String(p.pattern || "").split(" · ").map(x => `<div>${esc(x)}</div>`).join("")}</div>`
            + `<div class="gram-exp">💡 ${esc(e.why)}</div>`
            + `<a class="np-link" href="../ngu_phap/ngu_phap.html?p=${encodeURIComponent(p.id)}&from=hom_nay" target="_blank" rel="noopener">Xem lý thuyết & luyện thêm điểm này ↗</a>`;
        $("fc-vis").innerHTML = "";
        $("fc-ex").innerHTML = "";
        $("fc-note").innerHTML = "";
        $("fc-back").hidden = false;
        $("fcard").classList.add("flipped");
        $("btn-flip").hidden = true;
        $("rate-row").hidden = false;
        const live = npState().pts[p.id];
        for (let r = 1; r <= 4; r++) $("iv-" + r).textContent = it.again ? "" : ivText(npSchedule(live, r, true).iv);
        if (S.settings.speak) speak(e.full);
    }
    function rateNp(it, r) {
        const s = session, p = it.np.p, e = it.np.e;
        if (!it.again) {           // ghi ngược vào ngu_phap_v1 (đọc lại key ngay trước khi ghi)
            const o = readJSON(NP_KEY, null) || {};
            o.settings = o.settings || {}; o.pts = o.pts || {}; o.items = o.items || {}; o.days = o.days || {};
            const ok = !!(it.res && it.res.ok), now = Date.now(), k = npIk(p, e);
            const x = o.items[k] || { t: 0, c: 0 };
            x.t = (x.t || 0) + 1; if (ok) x.c = (x.c || 0) + 1; x.w = ok ? 0 : 1; x.at = now;
            o.items[k] = x;
            const dd = o.days[dayKey()] || (o.days[dayKey()] = { n: 0, ok: 0 });
            dd.n++; if (ok) dd.ok++;
            const old = o.pts[p.id];
            if (!old || old.due <= now || r === 1) o.pts[p.id] = npSchedule(old, r);
            const c = o.pts[p.id];
            c.n = (c.n || 0) + 1; if (ok) c.ok = (c.ok || 0) + 1;
            writeJSON(NP_KEY, o);
            npSummary(o);
        }
        s.rated++;
        if (!it.again) { s.stats[r]++; s.done++; }
        if (r === 1) s.queue.push({ np: it.np, again: true });
        const d = today();
        d.r = (d.r || 0) + 1;
        if (r >= 3) d.c = (d.c || 0) + 1;      // số lượt Nhớ/Dễ (tổng kết ngày: nhớ c/r)
        if (checkDayOk()) toast(`🔥 Chuỗi ngày học: ${S.streak.count} ngày!`);
        save();
        renderCard();
    }

    function finishReview(quit) {
        const s = session;
        if (!s) return;
        document.body.classList.remove("in-review");
        $("practice-note").hidden = true;
        if ("speechSynthesis" in window) speechSynthesis.cancel();
        $("res-game").innerHTML = "";
        if (s.practice) { if (window.HNGame) HNGame.end(); finishPractice(s, quit); return; }
        const remain = collectDue().concat(sentDue(), gramDueList(), npDueList());
        lastDueCount = remain.length;
        if (!quit || !remain.length) { today().steps.review = true; }
        checkDayOk();
        save();
        const t = s.stats[1] + s.stats[2] + s.stats[3] + s.stats[4];
        const pct = t ? Math.round((s.stats[3] + s.stats[4]) / t * 100) : 0;
        $("res-score").textContent = t ? pct + "%" : "–";
        $("res-title").textContent = !t ? "Chưa ôn thẻ nào" : quit && remain.length ? "Đã dừng phiên ôn" : "Xong phần ôn tập!";
        $("res-sub").innerHTML = t
            ? `Đã ôn <b>${fmt(t)}</b> thẻ, nhớ được <b>${pct}%</b>.`
              + (s.ssN ? ` 🧩 <b>${fmt(s.ssWords)}</b> từ được ôn qua <b>${fmt(s.ssN)}</b> câu.` : "")
              + (s.cfN ? ` 🔀 Phân biệt đúng <b>${s.cfOk}/${s.cfN}</b> câu.` : "")
              + ` ${remain.length ? `Còn <b>${fmt(remain.length)}</b> thẻ đến hạn.` : "Không còn thẻ nào đến hạn."}`
            : "Bạn có thể quay lại ôn bất cứ lúc nào.";
        $("res-stats").innerHTML = [
            [s.stats[1], "Quên"], [s.stats[2], "Khó"], [s.stats[3] + s.stats[4], "Nhớ / Dễ"], ["🔥 " + currentStreak(), "ngày liên tiếp"],
        ].map(x => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join("");
        const st = stepState();
        const acts = [];
        const yLeft = youngLeftGroups().length;
        if (yLeft) acts.push(`<button class="btn btn-primary" id="res-young">🌱 Ôn nốt ${fmt(yLeft)} từ non (~${Math.max(1, Math.round(yLeft * 10 / 60))} phút)</button>`);
        if (remain.length) acts.push(`<button class="btn ${st.learn.done && st.read.done && (!st.gram.on || st.gram.done) ? "btn-primary" : ""}" id="res-more">🔁 Ôn tiếp (${fmt(remain.length)})</button>`);
        if (!st.learn.done && st.learn.items.length) {
            const n = st.learn.items[0];
            acts.unshift(`<a class="btn btn-primary" href="${esc(n.url)}">Bước 2 · ▶ ${esc(n.label)}</a>`);
        } else if (st.gram.on && !st.gram.done) {
            acts.unshift(`<a class="btn btn-primary" href="${esc(npTodayUrl(st.gram))}">Bước 3 · 📐 Luyện ngữ pháp</a>`);
        } else if (!st.read.done) {
            const r0 = (readSuggestions() || [])[0];
            acts.unshift(`<a class="btn btn-primary" href="${esc(r0 ? r0.url : "../doc_them/doc_them.html")}">Bước ${st.gram.on ? 4 : 3} · 📖 ${esc(r0 ? r0.title : "Đọc 1 bài")}</a>`);
        }
        acts.push(`<button class="btn" id="res-home">Về buổi học hôm nay</button>`);
        if (yLeft) for (let i = 0; i < acts.length; i++) if (acts[i].indexOf('id="res-young"') < 0) acts[i] = acts[i].replace("btn btn-primary", "btn");
        $("res-actions").innerHTML = acts.join("");
        if (window.HNGame) { renderResGame(); HNGame.end(); }
        if ($("res-more")) $("res-more").onclick = startReview;
        if ($("res-young")) $("res-young").onclick = startYoung;
        $("res-home").onclick = () => { session = null; show("home"); };
        session = null;
        show("done");
    }

    // Màn kết quả: tổng kết trận đấu, thẻ album vừa đổi màu, manh mối mới của vụ án
    function renderResGame() {
        const cs = HNGame.caseState();
        $("res-game").innerHTML = HNGame.resultHTML()
            + (cs.c && (cs.can || cs.full) ? `<div class="card g-res" id="res-case"><h3>🕵️ ${esc(cs.c.tv)}</h3><p>${cs.full ? "Đã đủ 7 manh mối." : "Bạn đã ôn xong, có manh mối mới!"}</p>
                <button class="btn btn-primary" type="button" data-case="${cs.c.id}" ${cs.can ? "data-clue" : ""}>${cs.full ? "🔎 Phá án" : `🔎 Mở manh mối ${cs.n + 1}`}</button></div>` : "");
    }
    // Được mở manh mối khi: xong bước ôn, hoặc đã ôn ≥ 20 lượt, hoặc hôm nay không có thẻ nào đến hạn
    function clueReady() {
        const d = S.days[dayKey()] || { steps: {} };
        return !!(d.steps && d.steps.review) || (d.r || 0) >= 20 || !lastDueCount;
    }

    function finishPractice(s, quit) {
        const t = s.stats[1] + s.stats[2] + s.stats[3] + s.stats[4];
        const pct = t ? Math.round((s.stats[3] + s.stats[4]) / t * 100) : 0;
        if (s.kind === "cf") {
            const left = window.HocSRS ? HocSRS.allConfused(2).length : 0;
            $("res-score").textContent = t ? pct + "%" : "–";
            $("res-title").textContent = !t ? "Chưa làm câu nào" : quit ? "Đã dừng bài phân biệt" : "Xong bài phân biệt!";
            $("res-sub").innerHTML = (t ? `Phân biệt đúng ngay lần đầu <b>${s.cfOk}/${s.cfN}</b> câu. ` : "")
                + "Chọn đúng thì cặp đó bớt một lần nhầm, đủ thì tự biến khỏi danh sách. Bài này không thay đổi lịch ôn."
                + (left ? ` Còn <b>${fmt(left)}</b> cặp hay nhầm.` : " Không còn cặp hay nhầm nào 🎉");
            $("res-stats").innerHTML = [[s.cfOk, "Đúng ngay"], [s.cfN - s.cfOk, "Phải làm lại"], [fmt(left), "cặp còn lại"], ["🔥 " + currentStreak(), "ngày liên tiếp"]]
                .map(x => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join("");
            $("res-actions").innerHTML = (left ? `<button class="btn btn-primary" id="res-again">🔀 Làm thêm</button>` : "") + `<button class="btn" id="res-home">Về buổi học hôm nay</button>`;
            if ($("res-again")) $("res-again").onclick = startCfDrill;
            $("res-home").onclick = () => { session = null; show("home"); renderHome(); };
            session = null;
            show("done");
            return;
        }
        const noNote = collectHard().filter(g => !(window.HocNotes && HocNotes.get(g.hz))).length;
        $("res-score").textContent = t ? pct + "%" : "–";
        $("res-title").textContent = !t ? "Chưa luyện từ nào" : quit ? "Đã dừng phiên luyện" : "Xong phần luyện từ cứng đầu!";
        $("res-sub").innerHTML = (t ? `Đã luyện <b>${fmt(t)}</b> từ, nhớ được <b>${pct}%</b>. ` : "")
            + "Phiên luyện riêng không thay đổi lịch ôn."
            + (noNote ? ` Còn <b>${fmt(noNote)}</b> từ chưa có ghi chú gợi nhớ.` : "");
        $("res-stats").innerHTML = [
            [s.stats[1], "Quên"], [s.stats[2], "Khó"], [s.stats[3] + s.stats[4], "Nhớ / Dễ"], ["🔥 " + currentStreak(), "ngày liên tiếp"],
        ].map(x => `<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join("");
        $("res-actions").innerHTML = `<button class="btn btn-primary" id="res-again">🎯 Luyện lại</button><button class="btn" id="res-home">Về buổi học hôm nay</button>`;
        $("res-again").onclick = startPractice;
        $("res-home").onclick = () => { session = null; show("home"); };
        session = null;
        show("done");
    }

    // ====================================================================== Ghi chú gợi nhớ (HocNotes)
    // Khung ghi chú: phần tử .note-box[data-hz][data-hard] — hiện ghi chú + Sửa/Xóa, hoặc nút thêm
    function hardAltHTML(hz, inSession) {
        if (!inSession) return "";
        const btns = [];
        if (window.HocVisual && HocVisual.write) btns.push(`<button class="btn btn-sm" type="button" data-alt-write="${esc(hz)}">✍️ Tách bộ / nét viết</button>`);
        const ex = session && session.curEx;
        if (ex && ex.zh && ex.zh.indexOf(hz) >= 0 && window.HocSentences && !HocSentences.has(ex.zh, hz)) {
            btns.push(`<button class="btn btn-sm" type="button" data-alt-sent>✂️ Lưu câu hiện tại để ôn điền từ</button>`);
        }
        return btns.length ? `<div class="hard-alt-acts">${btns.join("")}</div>` : "";
    }
    function noteBoxHTML(hz, hard, inSession) {
        const t = window.HocNotes ? HocNotes.get(hz) : "";
        if (t) return `<div class="note-show"><span class="note-t">📝 ${esc(t)}</span>
            <span class="note-acts"><button class="lnk" type="button" data-note-edit>Sửa</button><button class="lnk danger" type="button" data-note-del>Xóa</button></span></div>${hard ? hardAltHTML(hz, inSession) : ""}`;
        return (hard ? `<div class="note-ask">🧠 Bạn hay quên từ này. Viết một ghi chú gợi nhớ (tách chữ, liên tưởng, câu vui…) hoặc đổi góc học:</div>` : "")
            + `<button class="btn btn-sm note-add" type="button" data-note-edit>📝 Ghi chú gợi nhớ</button>`
            + (hard ? hardAltHTML(hz, inSession) : "");
    }
    function fillNoteBox(box) {
        if (!window.HocNotes) { box.innerHTML = ""; return; }
        box.innerHTML = noteBoxHTML(box.dataset.hz, box.dataset.hard === "1", box.id === "fc-note");
    }
    function editNote(box) {
        const t = HocNotes.get(box.dataset.hz);
        box.innerHTML = `<textarea class="note-input" rows="2" maxlength="500" placeholder="Ví dụ: 休 = người (亻) tựa gốc cây (木) → nghỉ ngơi">${esc(t)}</textarea>
            <div class="note-edit-acts"><button class="btn btn-sm btn-primary" type="button" data-note-save>Lưu</button><button class="btn btn-sm" type="button" data-note-cancel>Hủy</button></div>`;
        const ta = box.querySelector("textarea");
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
        ta.addEventListener("keydown", e => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); saveNote(box); }
            else if (e.key === "Escape") { e.stopPropagation(); fillNoteBox(box); }
        });
    }
    function saveNote(box) {
        const ta = box.querySelector("textarea");
        if (!ta) return;
        const v = ta.value;
        HocNotes.set(box.dataset.hz, v);
        fillNoteBox(box);
        toast(v.trim() ? "Đã lưu ghi chú gợi nhớ" : "Đã xóa ghi chú");
    }
    document.addEventListener("click", e => {
        const box = e.target.closest && e.target.closest(".note-box");
        if (!box || !window.HocNotes) return;
        if (e.target.closest("[data-note-edit]")) editNote(box);
        else if (e.target.closest("[data-note-save]")) saveNote(box);
        else if (e.target.closest("[data-note-cancel]")) fillNoteBox(box);
        else if (e.target.closest("[data-note-del]")) { HocNotes.set(box.dataset.hz, ""); fillNoteBox(box); toast("Đã xóa ghi chú"); }
    });

    // ====================================================================== Từ cứng đầu (trang chính)
    let hardAll = false;
    function renderHard() {
        const list = collectHard();
        const conf = window.HocSRS ? HocSRS.allConfused(2) : [];
        $("hard-box").hidden = !list.length && !conf.length;
        if (!list.length && !conf.length) return;
        const noNote = list.filter(g => !(window.HocNotes && HocNotes.get(g.hz))).length;
        $("hard-title").textContent = list.length ? `🧠 Từ cứng đầu (${list.length})` : "🔀 Cặp hay nhầm của bạn";
        $("hard-note").innerHTML = list.length ? (`Những từ bạn đã quên từ ${HARD_MIN} lần trở lên. `
            + (noNote ? `<b>${fmt(noNote)}</b> từ chưa có ghi chú gợi nhớ, hãy viết một câu liên tưởng để nhớ lâu hơn. ` : "")
            + `“Luyện riêng” chỉ để luyện thêm, <b>không thay đổi lịch ôn</b>.`) : "Những cặp từ bạn hay chọn nhầm nhau khi ôn tập.";
        $("btn-hard").hidden = !list.length;
        const shown = hardAll ? list : list.slice(0, HARD_SHOW);
        $("hard-list").innerHTML = shown.map(g => `
            <div class="hard-item">
                <div class="hard-main">
                    <span class="hard-hz">${zizuHTML(g.hz)}</span>
                    <span class="hard-info">
                        <span class="hard-line"><span class="py">${esc(g.py || "")}</span>${g.hv ? `<span class="hv">${esc(g.hv.toUpperCase())}</span>` : ""}</span>
                        <span class="vi">${esc(meaningOnly(g.vi) || g.vi || "")}</span>
                    </span>
                    <span class="hard-side">
                        <span class="hard-n" title="Số lần quên">quên ${g.forgot}×</span>
                        <button class="say sm" type="button" data-say="${esc(g.hz)}" title="Nghe" aria-label="Nghe">🔊</button>
                    </span>
                </div>
                <div class="note-box" data-hz="${esc(g.hz)}" data-hard="0">${noteBoxHTML(g.hz, false)}</div>
            </div>`).join("");
        $("hard-more").hidden = list.length <= HARD_SHOW;
        $("hard-more").textContent = hardAll ? "Thu gọn ▲" : `Xem tất cả ${fmt(list.length)} từ ▼`;
        const cbox = $("confuse-box");
        if (cbox) {
            cbox.hidden = !conf.length;
            if (conf.length) {
                cbox.innerHTML = `<div class="confuse-head"><h3>🔀 Cặp hay nhầm của bạn (${conf.length})</h3>
                    <span><button class="btn btn-sm btn-primary" id="btn-cfdrill2" type="button">🔀 Bài phân biệt</button>
                    <button class="btn btn-sm" id="btn-confuse" type="button">🎯 Luyện từng từ</button></span></div>
                    <div class="cf-pairs">${conf.slice(0, 12).map(p => `<span class="cf-pair"><b>${zizuHTML(p.a)}</b> ↔ <b>${zizuHTML(p.b)}</b> <small>${p.n}×</small></span>`).join("")}</div>`;
            } else cbox.innerHTML = "";
        }
    }

    // ====================================================================== Bước 2 & 3 (đọc tiến độ các trang)
    // Giống index.html: tổng số bài mỗi nhóm khi trang con chưa ghi tóm tắt
    const DEFAULTS = {
        hsk1: { label: "HSK 1", total: 15 }, hsk2: { label: "HSK 2", total: 15 }, hsk3: { label: "HSK 3", total: 30 },
        hsk4: { label: "HSK 4", total: 40 }, hsk5: { label: "HSK 5", total: 65 }, hsk6: { label: "HSK 6", total: 126 },
        tc1: { label: "Chuẩn Trung cấp 1", total: 16 }, tc2: { label: "Chuẩn Trung cấp 2", total: 16 },
        tc3: { label: "Trung cấp 1", total: 12 }, tc4: { label: "Trung cấp 2", total: 10 },
        gc1: { label: "Cao cấp 1", total: 10 }, gc2: { label: "Cao cấp 2", total: 10 }, gc3: { label: "Cao cấp 3", total: 8 },
    };
    // Hai lộ trình độc lập (giống index.html): giáo trình Boya và từ vựng HSK, mỗi bên có chặng riêng
    const ROADS = {
        boya: [
            { title: "Chuẩn Trung cấp", tracks: ["tc1", "tc2"], lv: 4 },
            { title: "Trung cấp", tracks: ["tc3", "tc4"], lv: 5 },
            { title: "Cao cấp", tracks: ["gc1", "gc2", "gc3"], lv: 6 },
        ],
        hsk: [
            { title: "Nền tảng", tracks: ["hsk1", "hsk2", "hsk3"] },
            { title: "Trung cấp", tracks: ["hsk4"] },
            { title: "Trung cấp nâng cao", tracks: ["hsk5"] },
            { title: "Cao cấp", tracks: ["hsk6"] },
        ],
    };
    function summaryToday(page) {      // bản tóm tắt chỉ có giá trị "hôm nay" nếu được ghi trong hôm nay
        const s = window.HocProgress ? HocProgress.load(page) : null;
        return s && s.at && dayKey(s.at) === dayKey() ? (s.today || {}) : {};
    }
    function newWordsToday() {
        const k = dayKey();
        const hs = readJSON("hsk_lotrinh_v1", {}) || {};
        const bl = readJSON("boya_learning_progress_v2", {}) || {};
        const tv = readJSON("boya_tv_days", {}) || {};
        const wp = readJSON("hsk_wl_json_progress_v2", {}) || {};
        const raw = {
            hsk_lotrinh: ((hs.days || {})[k] || {}).n || 0,
            boya_learning: (((bl.days || {})[k] || {}).n || 0) + (((bl.days || {})[k] || {}).c || 0),
            tuvung: (tv[k] || {}).n || 0,
            word_learning: wp.daily && wp.daily.d === k ? (wp.daily.n || 0) : 0,
        };
        let total = 0;
        Object.keys(raw).forEach(p => { total += Math.max(raw[p], summaryToday(p).n || 0); });
        return total;
    }
    function nextLessons() {
        const P = window.HocProgress ? HocProgress.all() : {};
        const hsk = P.hsk_lotrinh || {}, boya = P.boya_learning || {};
        function group(key) {
            const isHsk = key.indexOf("hsk") === 0;
            const src = (isHsk ? hsk.groups : boya.groups) || {};
            const g = Object.assign({}, DEFAULTS[key], src[key] || {});
            g.key = key; g.isHsk = isHsk;
            g.done = Math.min(g.done || 0, g.total || 0);
            g.pct = g.total ? Math.round(g.done / g.total * 100) : 0;
            g.color = isHsk ? `var(--ui-hsk-${key.slice(3)})` : `var(--ui-book-${key})`;
            g.url = isHsk ? `hsk_lotrinh/hsk_lotrinh.html?level=${key.slice(3)}` : `boya_learning/boya_learning.html?book=${key}`;
            return g;
        }
        function road(key) {
            const stages = ROADS[key].map((s, i) => {
                const gs = s.tracks.map(group);
                const done = gs.reduce((a, g) => a + g.done, 0), total = gs.reduce((a, g) => a + (g.total || 0), 0);
                return { n: i + 1, title: s.title, lv: s.lv || 0, gs, done, complete: total > 0 && done >= total };
            });
            let curIdx = stages.findIndex(s => !s.complete);
            if (curIdx < 0) curIdx = stages.length - 1;
            return { stages, cur: stages[curIdx], started: stages.some(s => s.done > 0) };
        }
        function nextFor(g) {
            const src = g.isHsk ? hsk : boya;
            if (src.next && src.nextUrl && (g.isHsk ? src.nextUrl.indexOf("level=" + g.key.slice(3)) >= 0 : src.nextUrl.indexOf("book=" + g.key) >= 0))
                return { label: src.next, url: src.nextUrl };
            return { label: g.done ? `${g.label} · Bài ${g.done + 1}` : `${g.label} · Bài 1`, url: g.url };
        }
        const B = road("boya"), H = road("hsk");
        const items = [];
        [[B, "Bài khóa Boya"], [H, "Từ vựng HSK"]].forEach(([r, kind]) => {
            const g = r.cur.gs.find(x => x.done < x.total);
            if (!g) return;
            const n = nextFor(g);
            items.push({ label: n.label, url: "../" + n.url, kind: `${kind} · Chặng ${r.cur.n}/${r.stages.length} ${r.cur.title}`, pct: g.pct, color: g.color });
        });
        return {
            boya: B, hsk: H, items,      // boya.cur.lv: chặng Boya ≈ HSK 4/5/6 (learnerLevel dùng)
        };
    }
    // ====================================================================== Bước 3: Đọc 1 bài (doc_them)
    const FIT_LO = 90, FIT_HI = 95, FIT_MID = 92;    // "vừa sức": biết 90–95% số từ (không có thì gần 92% nhất)
    const READ_MAX = 8;                                // số gợi ý tối đa
    const STRETCH_LO = 80, STRETCH_HI = 89;          // "thử sức": biết 80–89% số từ, cấp bằng hoặc cao hơn trình độ
    function docRead() { const v = readJSON("doc_them_v1", {}) || {}; return (v.read && typeof v.read === "object") ? v.read : {}; }
    // Các mốc đọc xong; bài đã done mà chưa có rr coi như rr = [at] (giống doc_them)
    function rrOf(r) {
        if (!r) return [];
        if (Array.isArray(r.rr) && r.rr.length) {
            // lọc trùng ngày (sync.js hợp mảng từ hai máy có thể ra hai mốc cùng ngày) — khớp rrOf của doc_them.js
            const seen = new Set();
            return r.rr.filter(x => +x > 0).map(Number).sort((a, b) => a - b)
                .filter(x => { const d = startOfDay(x); if (seen.has(d)) return false; seen.add(d); return true; });
        }
        return r.done && r.at ? [r.at] : [];
    }
    // Hạn đọc lại: 1 lần → đầu ngày(rr[0]) + 3 ngày; 2 lần → đầu ngày(rr[1]) + 7 ngày; ≥ 3 lần → không nhắc (null)
    function rereadDue(r) {
        if (!r || !r.done) return null;       // bài đã bỏ đánh dấu thì không nhắc (giống doc_them.js)
        const rr = rrOf(r);
        if (rr.length === 1) return startOfDay(rr[0]) + 3 * DAY;
        if (rr.length === 2) return startOfDay(rr[1]) + 7 * DAY;
        return null;
    }
    // Số bài đọc xong hôm nay (đọc mới hoặc đọc lại)
    function readCountToday() {
        const t0 = startOfDay(), rd = docRead();
        return Object.keys(rd).filter(id => {
            const r = rd[id] || {};
            return (Array.isArray(r.rr) && r.rr.some(x => +x >= t0)) || (r.done && (r.at || 0) >= t0);
        }).length;
    }
    function readGoal() { return Math.max(1, +S.settings.readGoal || 3); }
    let docLoading = null;
    function ensureDocIndex() {       // mục lục bài đọc (~340KB) — chỉ nạp khi vẽ bước 4
        if (window.DOC_INDEX) return Promise.resolve(true);
        if (docLoading) return docLoading;
        docLoading = new Promise(resolve => {
            const s = document.createElement("script");
            s.src = "../doc_them/doc_index.js";
            s.onload = () => resolve(!!window.DOC_INDEX);
            s.onerror = () => resolve(false);
            document.head.appendChild(s);
        });
        return docLoading;
    }
    // Tập từ đã biết: chữ Hán của mọi thẻ SRS + Từ của tôi (giống buildKnown() của doc_them)
    function buildKnown() {
        const set = new Set();
        const add = raw => String(raw || "").split(/[\/、,，;；|\s]+/).forEach(p => {
            const w = hanOnly(cleanHz(p));
            if (w) set.add(w);
        });
        const hs = readJSON("hsk_lotrinh_v1", {}) || {};
        Object.keys(hs.srs || {}).forEach(id => add(id.slice(id.indexOf("-") + 1)));
        const wl = readJSON("hsk_wl_srs_v3", {}) || {};
        Object.keys(wl).forEach(id => { if (wl[id] && wl[id].hz) add(wl[id].hz); });
        const bl = readJSON("boya_learning_progress_v2", {}) || {};
        Object.keys(bl.srs || {}).concat(Object.keys(readJSON("boya_tv_srs", {}) || {}))
            .forEach(id => { const w = LT.words[id]; if (w) add(w[0]); });
        if (window.HocMyWords) HocMyWords.all().forEach(e => add(e.hz));
        const chars = new Set();
        set.forEach(w => { for (const ch of w) chars.add(ch); });
        return { words: set, chars };
    }
    // % từ đã biết = số từ (khác nhau) trong d.w đã biết / tổng số từ của bài
    function knownPctOf(d, K) {
        const toks = String(d.w || "").split(/\s+/).map(t => hanOnly(cleanHz(t))).filter(Boolean);
        if (!toks.length) return 0;
        let ok = 0;
        toks.forEach(t => { if (K.words.has(t) || (t.length === 1 && K.chars.has(t))) ok++; });
        return Math.round(ok * 100 / toks.length);
    }
    // Trình độ ước lượng để ưu tiên cấp bài: cấp HSK cao nhất đã có thẻ ở hsk_lotrinh, hoặc theo chặng hiện tại
    function learnerLevel() {
        let lv = 0;
        const hs = readJSON("hsk_lotrinh_v1", {}) || {};
        Object.keys(hs.srs || {}).forEach(id => { const n = parseInt(id, 10); if (n > lv) lv = n; });
        try { const nl = nextLessons(); if (nl.boya.started) lv = Math.max(lv, nl.boya.cur.lv); } catch (e) {}
        return Math.min(6, Math.max(1, lv || 1));
    }
    const KIND_VI = { article: "Bài đọc", series: "Truyện dài", dialogue: "Hội thoại", chengyu: "Thành ngữ" };
    function docLink(id) { return "../doc_them/doc_them.html?id=" + encodeURIComponent(id) + "&from=hom_nay"; }   // from: trang Đọc thêm hiện nút quay về + tiến độ đọc hôm nay
    // Gợi ý bước 4 (null nếu chưa nạp được mục lục): [{type: "next"|"reread"|"fit", id, title, sub, url, level, pct}]
    function readSuggestions() {
        const D = window.DOC_INDEX;
        if (!Array.isArray(D)) return null;
        const rd = docRead(), now = Date.now();
        const isDone = id => rrOf(rd[id]).length > 0 || !!(rd[id] && rd[id].done);
        const lastAt = id => { const r = rd[id] || {}; return Math.max(r.at || 0, ...rrOf(r)); };
        const K = buildKnown();
        const pctCache = {};
        const pct = d => (pctCache[d.id] != null ? pctCache[d.id] : (pctCache[d.id] = knownPctOf(d, K)));
        const out = [], used = new Set();
        const push = (type, d, extra, force) => {
            if (used.has(d.id) || (out.length >= READ_MAX && !force)) return;
            used.add(d.id);
            const title = d.kind === "series" ? `${d.series_title || "Truyện"} · Chương ${d.chapter}: ${d.title}` : d.title;
            out.push(Object.assign({ type, id: d.id, title, title_vi: d.title_vi || "", kind: d.kind, level: d.level,
                pct: pct(d), url: docLink(d.id) }, extra || {}));
        };
        // (a) chương kế tiếp của bộ truyện đang đọc dở (bộ đọc gần nhất trước), tối đa 2 bộ
        const series = new Map();
        D.forEach(d => { if (d.kind === "series" && d.series) { if (!series.has(d.series)) series.set(d.series, []); series.get(d.series).push(d); } });
        const prog = [];
        series.forEach(chs => {
            chs.sort((a, b) => (a.chapter || 0) - (b.chapter || 0));
            const done = chs.filter(c => isDone(c.id));
            if (!done.length || done.length === chs.length) return;
            const maxCh = Math.max(...done.map(c => c.chapter || 0));
            const next = chs.find(c => (c.chapter || 0) > maxCh && !isDone(c.id)) || chs.find(c => !isDone(c.id));
            if (next) prog.push({ next, at: Math.max(...done.map(c => lastAt(c.id))), n: done.length, total: chs.length });
        });
        prog.sort((a, b) => b.at - a.at).slice(0, 3).forEach(p => push("next", p.next, { progress: `${p.n}/${p.total} chương` }));
        // (b) bài đến hạn đọc lại (quá hạn lâu trước), tối đa 2
        const byId = new Map(D.map(d => [d.id, d]));
        Object.keys(rd).map(id => ({ id, due: rereadDue(rd[id]), n: rrOf(rd[id]).length }))
            .filter(x => x.due != null && now >= x.due && byId.has(x.id))
            .sort((a, b) => a.due - b.due).slice(0, 3)
            .forEach(x => push("reread", byId.get(x.id), { times: x.n }));
        // (c) bài đọc chưa đọc chứa nhiều từ đang đến hạn (nối đọc truyện -> ôn từ)
        const cands = D.filter(d => !isDone(d.id) && !used.has(d.id) && !(d.kind === "series" && (d.chapter || 1) > 1));
        const dueM = window.HocSRS ? HocSRS.dueMap() : null;
        if (dueM && dueM.size) {
            let bestRev = null, bestN = 2;
            cands.forEach(d => {
                if (pct(d) < 80) return;
                const toks = String(d.w || "").split(/\s+/).map(t => hanOnly(cleanHz(t))).filter(Boolean);
                const uniq = new Set();
                toks.forEach(t => { if (dueM.has(t)) uniq.add(t); });
                if (uniq.size > bestN) { bestN = uniq.size; bestRev = d; }
            });
            if (bestRev) push("review", bestRev, { dueN: bestN });
        }
        // (c2) bài chưa đọc chứa nhiều từ non nhất (học trong ~1 tuần qua): gặp lại từ mới trong truyện
        {
            const yset = new Set(gatherGroups(Infinity).filter(isYoung).map(g => hanOnly(g.hz)).filter(Boolean));
            if (yset.size >= 3) {
                let best = null, bestN = 2;
                cands.forEach(d => {
                    if (used.has(d.id) || pct(d) < 80) return;
                    const uniq = new Set();
                    String(d.w || "").split(/\s+/).forEach(t => { t = hanOnly(cleanHz(t)); if (yset.has(t)) uniq.add(t); });
                    if (uniq.size > bestN) { bestN = uniq.size; best = d; }
                });
                if (best) push("young", best, { youngN: bestN });
            }
        }
        // (d) 1–2 bài chưa đọc "vừa sức" (bỏ chương giữa truyện: truyện nên đọc từ chương 1), ưu tiên cấp gần trình độ
        const room = Math.max(3, READ_MAX - 1 - out.length);      // chừa 1 chỗ cho bài "thử sức"
        const lv = learnerLevel();
        const cands2 = cands.filter(d => !used.has(d.id));
        const near = d => d.level >= lv - 1;                  // bài cấp quá thấp so với trình độ thì nhàm, chỉ dùng khi thiếu
        const closeness = d => Math.abs(pct(d) - FIT_MID);
        // (e) chọn trước 1 bài "thử sức": khó hơn một chút (biết 80–89% từ), cấp ≥ trình độ, ưu tiên cấp cao hơn rồi tới truyện
        const stretch = cands2.filter(d => d.level >= lv && pct(d) >= STRETCH_LO && pct(d) <= STRETCH_HI)
            .sort((a, b) => ((a.level > lv ? 0 : 1) - (b.level > lv ? 0 : 1)) || ((b.kind === "series") - (a.kind === "series")) || (pct(b) - pct(a)))[0];
        const pool = cands2.filter(d => d !== stretch);
        // Tầng 1: cấp gần trình độ, biết ≥ 90% từ · Tầng 2: cấp gần trình độ (không cao hơn), biết nhiều từ nhất (≥ 75%)
        // · Tầng 3: cấp thấp hơn nhưng vừa 90–95%
        const t1 = pool.filter(d => near(d) && pct(d) >= FIT_LO).sort((a, b) => closeness(a) - closeness(b));
        const t2 = pool.filter(d => near(d) && d.level <= lv && pct(d) < FIT_LO && pct(d) >= 75).sort((a, b) => pct(b) - pct(a));
        const t3 = pool.filter(d => !near(d) && pct(d) >= FIT_LO && pct(d) <= FIT_HI).sort((a, b) => (b.level - a.level) || (closeness(a) - closeness(b)));
        let fit = t1.concat(t2, t3);
        if (!fit.length) fit = pool.slice().sort((a, b) => closeness(a) - closeness(b)).slice(0, 6);
        // luôn có ít nhất 3 bài vừa sức; xen kẽ loại bài (truyện / bài đọc / hội thoại / thành ngữ) cho đỡ nhàm
        const picked = [], kinds = {};
        fit.forEach(d => { if (picked.length < room && (kinds[d.kind] || 0) < 2) { picked.push(d); kinds[d.kind] = (kinds[d.kind] || 0) + 1; } });
        fit.forEach(d => { if (picked.length < room && picked.indexOf(d) < 0) picked.push(d); });
        picked.forEach(d => push("fit", d, null, true));
        if (stretch) push("stretch", stretch, null, true);
        return out;
    }

    function stepState() {
        const d = S.days[dayKey()] || { steps: {} };
        const steps = d.steps || {};
        const nl = nextLessons();
        const newN = newWordsToday();
        return {
            review: { done: !!steps.review },
            learn: { done: newN > 0 || !!steps.learn, n: newN, items: nl.items },
            gram: npStepState(),
            read: (function () { const n = readCountToday(), g = readGoal(); return { done: n >= g, n, goal: g }; })(),
        };
    }

    // ====================================================================== Màn hình chính
    function show(view) {
        ["home", "review", "done"].forEach(v => { $(v).hidden = v !== view; });
        window.scrollTo(0, 0);
        if (view === "home") renderHome();
    }
    function renderSkip() {
        const by = hskDueByLevel(Date.now()), skip = S.settings.skipLv || [];
        $("skip-lv").innerHTML = [1, 2, 3, 4, 5, 6].map(lv =>
            `<label class="check"><input type="checkbox" data-skip-lv="${lv}" ${skip.indexOf(lv) >= 0 ? "checked" : ""}> HSK ${lv} <small class="muted">(${fmt(by[lv] || 0)} đến hạn)</small></label>`).join("");
        const hidden = skip.reduce((a, lv) => a + (by[lv] || 0), 0);
        $("skip-sum").textContent = skip.length ? `· đang ẩn HSK ${skip.join(", ")} (${fmt(hidden)} thẻ)` : "";
        if (skip.length) $("skip-box").classList.add("on"); else $("skip-box").classList.remove("on");
    }
    function renderSkipBooks() {
        if (!BT) return;
        const by = boyaDueByBook(Date.now()), skip = S.settings.skipBooks || [];
        $("skip-book").innerHTML = BT.BOOKS.map(([b, name]) =>
            `<label class="check"><input type="checkbox" data-skip-book="${b}" ${skip.indexOf(b) >= 0 ? "checked" : ""}> ${esc(name)} <small class="muted">(${fmt(by[b] || 0)} đến hạn)</small></label>`).join("");
        const hidden = skip.reduce((a, b) => a + (by[b] || 0), 0);
        const names = skip.map(b => (BT.BOOKS.find(x => x[0] === b) || [b, b])[1]);
        $("skip-book-sum").textContent = skip.length ? `· đang ẩn ${names.join(", ")} (${fmt(hidden)} thẻ)` : "";
        $("skip-book-box").classList.toggle("on", skip.length > 0);
        $("opt-boya-tier").checked = S.settings.boyaTier !== false;
    }
    // Từ mới học hôm nay ở Lộ trình HSK chờ nhớ lại (bản chép freshAt()/freshInfo() của hsk_lotrinh.js)
    function freshInfo() {
        const H = readJSON("hsk_lotrinh_v1", {}) || {}, F = H.fresh || {}, srs = H.srs || {}, now = Date.now();
        const out = { ready: 0, waiting: 0, next: 0 };
        if (H.settings && H.settings.sameDay === false) return out;
        const d0 = new Date(); d0.setHours(0, 0, 0, 0);
        const sod = d0.getTime();
        Object.keys(F).forEach(id => {
            const f = F[id], c = srs[id];
            if (!f || !c || f.at < sod) return;
            const st = f.s === 0 && c.last > f.at + 5 * 60000 ? 1 : f.s;
            let t = 0;
            if (st === 0) t = f.at + 10 * 60000;
            else if (st === 1) { t = Math.max(sod + 19 * 3600000, f.at + 2 * 3600000); if (t >= sod + 86400000) t = 0; }
            if (!t) return;
            if (t <= now) { if (c.due > now) out.ready++; }
            else { out.waiting++; if (!out.next || t < out.next) out.next = t; }
        });
        return out;
    }
    // Từ HSK (hsk_lotrinh) đến lượt nhớ lại trong ngày: danh sách id (cùng quy tắc freshInfo ở trên)
    function hskFreshReady() {
        const H = readJSON("hsk_lotrinh_v1", {}) || {}, F = H.fresh || {}, srs = H.srs || {}, now = Date.now(), out = [];
        if (H.settings && H.settings.sameDay === false) return out;
        const sod = startOfDay();
        Object.keys(F).forEach(id => {
            const f = F[id], c = srs[id];
            if (!f || !c || f.at < sod || !LT.words[id]) return;
            const st = f.s === 0 && c.last > f.at + 5 * 60000 ? 1 : f.s;
            let t = 0;
            if (st === 0) t = f.at + 10 * 60000;
            else if (st === 1) { t = Math.max(sod + 19 * 3600000, f.at + 2 * 3600000); if (t >= sod + DAY) t = 0; }
            if (t && t <= now && c.due > now) out.push(id);
        });
        return out;
    }
    // Ghi kết quả nhớ lại từ HSK về hsk_lotrinh_v1 (bản chép startFresh/softFail của hsk_lotrinh.js — sửa bên đó thì sửa cả ở đây)
    function hskFreshDone(results) {
        const H = readJSON("hsk_lotrinh_v1", null);
        if (!H || !H.srs) return;
        const now = Date.now(), sod = startOfDay();
        H.fresh = H.fresh || {};
        results.forEach(r => {
            const id = r.id.replace(/^hsk:/, ""), f = H.fresh[id], c = H.srs[id];
            if (!f || !c) return;
            const st = f.s === 0 && c.last > f.at + 5 * 60000 ? 1 : f.s, eve = Math.max(sod + 19 * 3600000, f.at + 2 * 3600000);
            H.fresh[id] = { at: f.at, s: st === 0 && now < eve ? 1 : 2, u: now };
            if (!r.ok) {
                if (dayKey(c.first) !== dayKey()) H.srs[id] = scheduleHsk(c, 1);
                else Object.assign(c, { iv: 0, reps: 0, last: now, due: now + 10 * 60000 });
            }
        });
        writeJSON("hsk_lotrinh_v1", H);
        try { SOURCES.hsk.summary(); } catch (e) {}
    }
    function startFreshAll() {
        const ids = hskFreshReady();
        const extra = ids.map(id => {
            const w = LT.words[id], hz = cleanHz(w[0]), s = sentIndex().get(id);
            return { id: "hsk:" + id, hz, py: w[1] || "", hv: dictInfo(hz).hv || "", vi: meaningOnly(w[2]) || w[2] || "",
                ex: s ? String(s[1] || "").replace(/\|/g, "") : "", exvi: s ? s[3] || "" : "" };
        });
        if (!window.HocActive || !HocActive.startFresh({ onClose: renderHome, extra, onExtra: hskFreshDone })) toast("Chưa có từ nào đến lượt nhớ lại");
    }
    let FRESH_N = 0;            // số từ đang chờ nhớ lại (nút "Tiếp tục" ưu tiên lượt này)
    function renderFresh() {
        const f = freshInfo(), el = $("fresh-list");
        // từ mới học chủ động ở Boya và Đọc thêm (shared/active.js): nhớ lại ngay tại trang này
        const a = window.HocActive ? HocActive.freshInfo() : { ready: [], waiting: 0, next: 0 };
        el.hidden = !f.ready && !f.waiting && !a.ready.length && !a.waiting;
        if (el.hidden) return;
        if (!f.ready && (a.waiting || f.waiting)) { f.next = f.next && a.next ? Math.min(f.next, a.next) : f.next || a.next; f.waiting += a.waiting; }
        const d = new Date(f.next), at = d.getHours() + ":" + String(d.getMinutes()).padStart(2, "0");
        // Gộp một lượt: từ HSK + Boya + Đọc thêm, chạy ngay tại trang (shared/active.js)
        const n = Math.min(30, f.ready + a.ready.length);
        FRESH_N = n;
        el.innerHTML = n
            ? `<a class="lesson fresh-go" href="#" id="fresh-go"><span><b>🌱 Nhớ lại ${fmt(n)} từ mới hôm nay</b><small>Tự nhớ ra từ vừa học để chống quên · khoảng ${Math.max(1, Math.round(n / 4))} phút${f.waiting + a.waiting ? ` · còn ${fmt(f.waiting + a.waiting)} từ đến lượt sau` : ""}</small></span><span class="go">Nhớ lại ▶</span></a>`
            : (f.waiting || a.waiting) ? `<p class="muted">🌱 ${fmt(f.waiting + a.waiting)} từ mới sẽ đến lượt nhớ lại từ ${at}.</p>` : "";
        if (n) {
            $("fresh-go").onclick = e => { e.preventDefault(); startFreshAll(); };
            const nb = $("btn-next");          // nút "Tiếp tục" ở đầu trang: làm lượt nhớ lại trước (chỉ vài phút)
            nb.hidden = false; nb.href = "#"; nb.textContent = `▶ Tiếp tục: Nhớ lại ${fmt(n)} từ mới`;
            nb.onclick = e => { e.preventDefault(); startFreshAll(); };
        }
    }
    const NR_MIN = 15, NR_LOW = 75, NR_HIGH = 90;     // tỉ lệ nhớ lần ôn đầu: đủ dữ liệu / thấp / cao
    function newRetention(days) {
        days = days || 7;
        let n = 0, ok = 0;
        for (let i = 0; i < days; i++) { const x = S.days[dayKey(startOfDay() - i * DAY + DAY / 2)]; if (x && x.f1) { n += x.f1; ok += x.f1ok || 0; } }
        return { n, ok, pct: n ? Math.round(ok * 100 / n) : 0 };
    }
    const HEAVY_DUE = 100;           // từ chừng này thẻ đến hạn trở lên thì bước 2 khuyên bớt bài mới
    const unfolded = new Set();      // bước đã xong mà người học bấm mở ra
    const UNIT_N = { 1: 10, 2: 10, 3: 10, 4: 15, 5: 20, 6: 20 };     // số từ mỗi bài của hsk_lotrinh (UNIT_SIZE)
    const lessonNCache = {};
    // Số từ mới của bài gợi ý: HSK theo UNIT_SIZE; Boya đếm id "<quyển>_<bài>_*" trong LT_DATA (bỏ tên riêng khi chia tầng)
    function lessonWordsN(n) {
        const lv = /level=(\d)/.exec(n.url || "");
        if (lv) return UNIT_N[lv[1]] || 0;
        const b = /book=(\w+)/.exec(n.url || "");
        const l = (/lesson=(\d+)/.exec(n.url || "") || /Bài (\d+)/.exec(n.label || "") || [])[1];
        if (!b || !l || !window.LT_DATA) return 0;
        const pre = `${b[1]}_${l}_`;
        if (lessonNCache[pre] == null) {
            const o = BT ? BT.opts() : null;
            lessonNCache[pre] = Object.keys(LT_DATA.words || {}).filter(id => id.startsWith(pre) && !(o && o.tier && BT.tier(id) === "p")).length;
        }
        return lessonNCache[pre];
    }
    // Mở khung ⚙️ Cài đặt (và các ô con cần mở), cuộn tới
    function openSettings(ids) {
        const box = $("settings-box");
        box.open = true;
        (ids || []).forEach(id => { if ($(id)) $(id).open = true; });
        const tgt = (ids && ids.length && $(ids[0])) || box;
        setTimeout(() => tgt.scrollIntoView({ block: "center" }), 50);
    }
    // Dòng "kiểu ôn hôm nay" ở bước 1 + ô đổi riêng cho hôm nay (days[ngày].theme)
    function renderTheme(nDue) {
        const box = $("review-theme"), th = themeInfo(), T = THEMES[th.k], wd = new Date().getDay();
        const on = S.settings.dayTheme !== false || th.pick;
        box.hidden = !nDue && th.k !== "cf";
        if (box.hidden) return;
        const share = sentShare(th), cfN = th.k === "cf" && window.HocSRS ? Math.min(3, HocSRS.allConfused(2).length) : 0;
        const extra = [share && th.k !== "sent" ? `🧩 khoảng ${Math.round(share * 100)}% từ đã quen ôn qua câu` : "", (th.k === "cluster" || S.settings.cluster) && th.k !== "cluster" ? "🌳 ôn theo chùm" : "",
            cfN ? `mở đầu bằng ${cfN} cặp hay nhầm` : ""].filter(Boolean).join(" · ");
        const opts = [`<option value="">${S.settings.dayTheme === false ? "Không đổi (tắt)" : "Theo thứ trong tuần"}</option>`]
            .concat(Object.keys(THEMES).map(k => `<option value="${k}"${th.pick === k ? " selected" : ""}>${THEMES[k].icon} ${THEMES[k].name}</option>`)).join("");
        box.innerHTML = `<span class="th-icon">${T.icon}</span><div class="th-body">
            <b>${on ? `${WD_VI[wd]} · ${esc(T.name)}` : "Cách ôn hôm nay"}</b><span class="muted">: ${esc(T.d)}.</span>
            ${th.why ? `<small class="muted">(${esc(th.why)})</small>` : ""}
            ${extra ? `<div class="th-extra">${extra}</div>` : ""}
            <label class="th-pick">Đổi hôm nay: <select id="opt-theme-today">${opts}</select></label>
            ${th.k === "cf" ? "" : window.HocSRS && HocSRS.allConfused(2).length ? ` <a href="#" id="btn-cfdrill">🔀 Làm bài phân biệt</a>` : ""}</div>`;
    }
    function renderHome() {
        $("brand-date").textContent = "Ôn tập · Bài mới · " + (S.settings.npStep ? "Ngữ pháp · " : "") + "Đọc";
        const due = collectDue();
        const sdue = sentDue();
        const gdue = gramDueList();
        const npN = npDueCount();
        lastDueCount = due.length + sdue.length + gdue.length + npN;
        const st = stepState();
        // ghi nhận bước 2/3 vừa xong ở trang khác (bài mới, đọc)
        const d = today();
        let changed = false;
        if (!due.length && !sdue.length && !gdue.length && !npN && !d.steps.review && (d.r || 0) > 0) { d.steps.review = true; changed = true; }
        if (st.learn.done && !d.steps.learn) { d.steps.learn = true; changed = true; }
        if (st.gram.done && !d.steps.gram) { d.steps.gram = true; changed = true; }
        if (st.read.done && !d.steps.read) { d.steps.read = true; changed = true; }
        if (checkDayOk()) changed = true;
        save();
        const nDue = due.length + sdue.length + gdue.length + npN;
        const reviewDone = !nDue || !!d.steps.review;
        const stepIds = ["step-review", "step-learn"].concat(st.gram.on ? ["step-gram"] : [], ["step-read"]);
        const flags = [reviewDone, st.learn.done].concat(st.gram.on ? [st.gram.done] : [], [st.read.done]);
        const curStep = flags.indexOf(false);

        // Đầu trang
        const now = new Date();
        const wd = ["Chủ nhật", "Thứ hai", "Thứ ba", "Thứ tư", "Thứ năm", "Thứ sáu", "Thứ bảy"][now.getDay()];
        $("hero-date").textContent = `${wd}, ${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear()}`;
        const nDone = flags.filter(Boolean).length;
        const NSTEP = flags.length;
        // Ước lượng thời gian mỗi bước (giống banner trang chủ): ôn ~10 giây/thẻ, bài mới ~15 phút, ngữ pháp ~45 giây/câu, đọc ~6 phút/bài
        const limN = +S.settings.limit || 0;
        const revN = limN ? Math.min(nDue, limN) : nDue;
        const mins = { "step-review": Math.max(1, Math.round(revN * 10 / 60)), "step-learn": 15,
            "step-gram": Math.ceil(Math.max(0, st.gram.goal - st.gram.n) * 0.75), "step-read": Math.max(0, st.read.goal - st.read.n) * 6 };
        const left = stepIds.reduce((a, id, i) => a + (flags[i] ? 0 : mins[id]), 0);
        stepIds.forEach((id, i) => { $(id.replace("step-", "") + "-time").textContent = flags[i] ? "" : `~${mins[id]} phút`; });
        $("hero-title").textContent = nDone === NSTEP ? "🎉 Xong buổi học hôm nay!" : "Buổi học hôm nay";
        $("hero-note").textContent = nDone === NSTEP
            ? `Bạn đã làm đủ ${NSTEP} bước. Có thể ôn thêm hoặc học thêm nếu còn thời gian.`
            : `Đã xong ${nDone}/${NSTEP} bước · còn khoảng ${left} phút.`;
        const sk = currentStreak();
        $("streak-n").textContent = sk;
        $("streak").classList.toggle("cold", !(S.streak.last === dayKey()));
        // 7 ngày gần nhất: chấm tô màu = ngày đã học đủ để giữ chuỗi (days[k].ok)
        const WD = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
        $("week").innerHTML = [6, 5, 4, 3, 2, 1, 0].map(i => {
            const t = startOfDay() - i * DAY + DAY / 2, k = dayKey(t), ok = !!(S.days[k] && S.days[k].ok);
            return `<span class="wk ${ok ? "ok" : ""} ${i ? "" : "today"}" title="${k}${ok ? " · đã học" : ""}"><i>${ok ? "✓" : ""}</i>${WD[new Date(t).getDay()]}</span>`;
        }).join("");
        // Nút "Tiếp tục": đi thẳng tới việc của bước chưa xong đầu tiên (bước đọc do renderRead đặt lại link bài)
        const nb = $("btn-next"), curId = stepIds[curStep];
        nb.hidden = curStep < 0;
        nb.onclick = null;
        if (curId === "step-review") {
            nb.href = "#"; nb.textContent = `▶ Tiếp tục: Ôn ${fmt(revN)} thẻ`;
            nb.onclick = e => { e.preventDefault(); startReview(); };
        } else if (curId === "step-learn") {
            const it = st.learn.items[0];
            nb.href = it ? it.url : "../word_learning/word_learning.html";
            nb.textContent = `▶ Tiếp tục: ${it ? it.label : "Giáo trình HSK 3.0"}`;
        } else if (curId === "step-gram") {
            nb.href = npTodayUrl(st.gram); nb.textContent = `▶ Tiếp tục: Ngữ pháp ${Math.max(4, st.gram.goal - st.gram.n)} câu`;
        } else if (curId === "step-read") {
            nb.href = "../doc_them/doc_them.html"; nb.textContent = "▶ Tiếp tục: Đọc bài";
        }
        // Tổng kết trong ngày
        const rN = d.r || 0, rPct = rN && d.c != null ? ` · nhớ ${Math.round(d.c / rN * 100)}%` : "";
        const sumParts = [rN ? `🔁 ${fmt(rN)} lượt ôn${rPct}` : "", st.learn.n ? `🌱 ${fmt(st.learn.n)} từ mới` : "",
            st.gram.n ? `📐 ${fmt(st.gram.n)} câu ngữ pháp` : "", st.read.n ? `📖 ${fmt(st.read.n)} bài đã đọc` : ""].filter(Boolean);
        $("day-sum").hidden = !sumParts.length;
        $("day-sum").innerHTML = `<b>${nDone === NSTEP ? "Tổng kết hôm nay" : "Hôm nay"}</b>` + sumParts.map(p => `<span>${p}</span>`).join("");

        // Bước 1
        $("step-gram").hidden = !st.gram.on;
        stepIds.forEach((id, i) => {
            $(id).classList.toggle("done", flags[i]);
            $(id).classList.toggle("current", i === curStep);
            $(id).querySelector(".step-num").textContent = flags[i] ? "✓" : i + 1;
            $(id).classList.toggle("fold", flags[i] && !unfolded.has(id));      // bước đã xong thu thành một dòng, bấm để mở
        });
        const bySrc = {};
        let cards = 0;
        due.forEach(g => uniqSrc(g).forEach(src => { bySrc[src] = (bySrc[src] || 0) + 1; }));
        due.forEach(g => { cards += g.cards.length; });
        const ngN = gdue.length + npN;
        const dueTxt = [due.length ? `${fmt(due.length)} từ` : "", sdue.length ? `${fmt(sdue.length)} câu` : "", ngN ? `${fmt(ngN)} ngữ pháp` : ""].filter(Boolean).join(" + ");
        const todayR = d.r || 0;
        setTag("review-tag", reviewDone, reviewDone && todayR
            ? `${fmt(todayR)} lượt${rPct}${nDue ? ` · còn ${fmt(nDue)}` : ""}` : (dueTxt || "Không còn thẻ"));
        const sentTxt = sdue.length ? ` và <b>${fmt(sdue.length)}</b> câu ✂️ đến hạn` : "";
        $("review-note").innerHTML = due.length
            ? `Có <b>${fmt(due.length)}</b> từ${sentTxt ? "" : " đến hạn"}${cards > due.length ? ` (${fmt(cards)} thẻ, từ trùng giữa các trang chỉ hỏi một lần)` : ""}${sentTxt}${ngN ? `, kèm <b>${fmt(ngN)}</b> câu ngữ pháp` : ""}.`
              + (todayR ? ` Hôm nay đã ôn ${fmt(todayR)} lượt.` : "") + (limN && nDue > limN ? " Từ mới học (khoảng ôn dưới 7 ngày) được giữ chỗ trước, rồi tới từ quá hạn lâu." : " Từ quá hạn lâu và hay quên được hỏi trước.")
            : (sdue.length || ngN) ? `Có ${[sdue.length ? `<b>${fmt(sdue.length)}</b> câu ✂️` : "", ngN ? `<b>${fmt(ngN)}</b> câu ngữ pháp 📐` : ""].filter(Boolean).join(" và ")} đến hạn.` + (todayR ? ` Hôm nay đã ôn ${fmt(todayR)} lượt.` : "")
            : todayR ? `Đã ôn ${fmt(todayR)} lượt hôm nay. Không còn thẻ nào đến hạn.` : "Không có thẻ nào đến hạn hôm nay. Hãy sang bước 2.";
        $("review-src").innerHTML = SRC_KEYS.filter(k => bySrc[k]).map(k => `<span class="src-chip">${esc(SRC[k].name)}<b>${fmt(bySrc[k])}</b></span>`).join("")
            + (sdue.length ? `<span class="src-chip">✂️ ${esc(SENT_LABEL)}<b>${fmt(sdue.length)}</b></span>` : "")
            + (gdue.length ? `<span class="src-chip">📐 Ngữ pháp Boya<b>${fmt(gdue.length)}</b></span>` : "")
            + (npN ? `<span class="src-chip">📐 Ngữ pháp HSK<b>${fmt(npN)}</b></span>` : "");
        renderTheme(nDue);
        // Dòng nhắc thẻ đang tạm ẩn (chỉnh trong ⚙️ Cài đặt)
        const hideHsk = (S.settings.skipLv || []).length ? `HSK ${S.settings.skipLv.join(", ")}` : "";
        const hideBoya = BT && (S.settings.skipBooks || []).length ? S.settings.skipBooks.map(b => (BT.BOOKS.find(x => x[0] === b) || [b, b])[1]).join(", ") : "";
        $("review-hide").hidden = !hideHsk && !hideBoya;
        $("review-hide").innerHTML = "⏸ Đang tạm ẩn: " + [hideHsk ? `${esc(hideHsk)} <a href="#" data-open-set="skip-box">sửa</a>` : "",
            hideBoya ? `${esc(hideBoya)} <a href="#" data-open-set="skip-book-box">sửa</a>` : ""].filter(Boolean).join(" · ");
        $("btn-review").hidden = !nDue;
        const lim = limN;
        // Phải cắt bớt thẻ: báo từ non được ôn trước, thẻ cũ để sau
        const yInfo = lim && nDue > lim ? (() => { const all = collectDue(); return all.length > lim ? pickWithYoung(all, Math.round(lim * 0.85)) : null; })() : null;
        $("review-young").hidden = !(yInfo && yInfo.young);
        if (yInfo && yInfo.young) $("review-young").innerHTML = `🌱 <b>${fmt(yInfo.young)}</b> từ non (khoảng ôn dưới 7 ngày) được ôn trước`
            + (yInfo.oldLeft ? ` · <b>${fmt(yInfo.oldLeft)}</b> thẻ cũ đã thuộc lâu để phiên sau` : "") + ".";
        $("btn-review").textContent = reviewDone && nDue ? `🔁 Ôn tiếp (${fmt(nDue)})` : `▶ Bắt đầu ôn${lim && nDue > lim ? ` ${lim} thẻ` : ""}`;
        $("opt-limit").value = String(lim);
        $("opt-speak").checked = !!S.settings.speak;
        $("opt-mode").value = MODES[S.settings.cardMode] ? S.settings.cardMode : "mix";
        const act = activeOn();
        $("opt-review").value = act ? "active" : "flip";
        $("wrap-mode").hidden = act;
        $("wrap-answer").hidden = $("wrap-listen").hidden = !act;
        $("opt-answer").value = S.settings.answer === "type" ? "type" : "choose";
        $("wrap-recall").hidden = !act || S.settings.answer !== "type";
        $("qt-box").hidden = !act || S.settings.answer === "type";
        renderQt();
        if (window.HocActive) { $("opt-recall").value = HocActive.settings().recall; $("opt-listen").checked = !!HocActive.audio().listen; }
        $("opt-story").checked = !!S.settings.storyEx;
        $("opt-sent-share").value = String(sentShareBase() >= 0.4 ? 0.4 : sentShareBase() > 0 ? 0.2 : 0);
        $("opt-day-theme").checked = S.settings.dayTheme !== false;
        $("opt-cluster").checked = !!S.settings.cluster;
        $("opt-auto-next").checked = !!S.settings.autoNext;
        $("opt-grammar").checked = S.settings.grammar !== false;
        $("opt-np-review").checked = S.settings.npReview !== false;
        $("opt-np-step").checked = S.settings.npStep !== false;
        $("opt-freq-tier").checked = S.settings.freqTier !== false;
        if (nDue) setTimeout(ensureSents, 800);      // nạp sẵn câu ví dụ từ truyện trước khi bắt đầu ôn
        renderSkip();
        renderSkipBooks();
        $("settings-sum").textContent = `· ${act ? "ôn chủ động" : "lật thẻ"} · ${lim ? `${lim} thẻ/phiên` : "không giới hạn thẻ"}`
            + `${st.gram.on ? ` · ngữ pháp ${st.gram.goal} câu` : ""} · đọc ${st.read.goal} bài/ngày`;
        renderHard();
        renderSentBox();
        $("opt-boss").checked = S.settings.boss !== false;
        if (window.HNGame) { HNGame.renderCard(); HNGame.renderTaleBox(); }

        // Bước 2
        setTag("learn-tag", st.learn.done, st.learn.done ? `${fmt(st.learn.n)} từ mới` : "Chưa học");
        // Số bài mới tự điều chỉnh theo tỉ lệ nhớ từ mới ở lần ôn đầu (7 ngày qua); chưa đủ dữ liệu thì theo số thẻ đến hạn
        const heavy = !st.learn.done && nDue >= HEAVY_DUE;
        const nr = newRetention(), nrOk = nr.n >= NR_MIN;
        const nrLine = nr.n >= 5 ? `<br><small class="muted">🌱 Từ mới 7 ngày qua: nhớ <b>${nr.pct}%</b> ở lần ôn đầu (${fmt(nr.n)} từ).</small>` : "";
        $("learn-note").innerHTML = (!st.learn.items.length ? "🎉 Bạn đã hoàn thành toàn bộ lộ trình! Có thể học thêm ở Giáo trình HSK 3.0."
            : st.learn.done ? "Hôm nay bạn đã học từ mới. Có thể học thêm:"
            : nrOk && nr.pct < NR_LOW ? `<span class="step-warn">⚠️ 7 ngày qua bạn chỉ nhớ <b>${nr.pct}%</b> từ mới ở lần ôn đầu (${fmt(nr.n)} từ). Nên học chậm lại: hôm nay 1 bài thôi, hoặc ôn lại bài vừa học trước khi sang bài mới.</span>`
            : heavy ? `<span class="step-warn">⚠️ Hôm nay có <b>${fmt(nDue)}</b> thẻ cần ôn. Nên ôn xong trước, rồi chỉ học 1 bài (hoặc nghỉ bài mới hôm nay) để ngày mai không bị dồn thêm.</span>`
            : nrOk && nr.pct >= NR_HIGH ? `👍 Bạn nhớ <b>${nr.pct}%</b> từ mới ở lần ôn đầu — còn thời gian thì có thể học thêm 1 bài.`
            : "Mỗi lộ trình một bài, làm bài kiểm tra cho đến khi đạt.") + (nrOk && !st.learn.done && st.learn.items.length ? "" : nrLine);
        $("learn-list").innerHTML = st.learn.items.map(n => {
            const wN = lessonWordsN(n);
            return `
            <a class="lesson" href="${esc(n.url)}" style="--c:${n.color}">
                <span><b>${esc(n.label)}</b><small>${esc(n.kind)}${wN ? ` · +${fmt(wN)} từ mới` : ""}${n.pct ? ` · đã xong ${n.pct}%` : ""}</small></span>
                <span class="go">Học ▶</span>
            </a>`; }).join("") || `<a class="lesson" href="../word_learning/word_learning.html"><span><b>Giáo trình HSK 3.0</b><small>8 quyển · 368 bài</small></span><span class="go">Mở ▶</span></a>`;

        renderFresh();
        if (!$("fresh-list").hidden) $("step-learn").classList.remove("fold");      // còn từ mới chờ nhớ lại thì không thu gọn

        // Bước 3 · Ngữ pháp hôm nay
        const readIdx = stepIds.indexOf("step-read");
        if (st.gram.on) renderGramStep(st.gram, curStep === stepIds.indexOf("step-gram"));
        if (!window.NP_DATA && (st.gram.on || (S.settings.npReview !== false && npDueIds().length)))
            ensureNP().then(ok => { if (ok && !$("home").hidden && !session) renderHome(); });

        // Bước 4 · Đọc bài
        renderRead(st.read, curStep === readIdx);
        if (!window.DOC_INDEX) ensureDocIndex().then(ok => { if (ok && !$("home").hidden) renderRead(stepState().read, curStep === readIdx); });
        if (changed) writeSummary();
    }
    function npTodayUrl(gs) {
        return `../ngu_phap/ngu_phap.html?today=1&n=${Math.max(4, gs.goal - gs.n)}&from=hom_nay`;
    }
    function renderGramStep(gs, isCur) {
        setTag("gram-tag", gs.done, `${fmt(gs.n)}/${gs.goal} câu`);
        $("opt-np-goal").value = String(gs.goal);
        $("btn-gram").href = npTodayUrl(gs);
        $("btn-gram").className = "btn" + (isCur ? " btn-primary" : "");
        $("btn-gram").textContent = gs.done ? "🎯 Luyện thêm" : `🎯 Luyện ${Math.max(4, gs.goal - gs.n)} câu hôm nay`;
        const st = npState(), pts = st.pts, D = window.NP_DATA;
        const nDue = npDueIds().length;
        if (!D) {
            $("gram-note").textContent = "Đang tải bài ngữ pháp…";
            $("gram-list").innerHTML = "";
            return;
        }
        const all = D.points || [], lv = +st.settings.lv || 0;
        const learned = all.filter(p => pts[p.id]).length;
        const fresh = all.filter(p => !pts[p.id] && (!lv || p.level === lv));
        const weak = all.filter(p => { const c = pts[p.id]; return c && c.due > Date.now() && (c.n || 0) >= 3 && (c.ok || 0) / c.n < 0.7; })
            .sort((a, b) => pts[a.id].ok / pts[a.id].n - pts[b.id].ok / pts[b.id].n);
        $("gram-note").innerHTML = (gs.done
            ? `Hôm nay bạn đã làm <b>${fmt(gs.n)}</b> câu ngữ pháp, đạt mục tiêu 🎉.`
            : `Hôm nay đã làm <b>${fmt(gs.n)}</b>/${gs.goal} câu: ôn điểm đến hạn → điểm còn yếu → điểm mới.`)
            + ` <span class="muted">Đã học ${fmt(learned)}/${fmt(all.length)} điểm${nDue ? ` · ${fmt(nDue)} điểm đến hạn` : ""}.</span>`;
        const row = (href, tag, title, meta, go) => `<a class="lesson" href="${esc(href)}" style="--c:var(--ui-hsk-${Math.min(6, Math.max(1, tag.lv || 4))})">
                <span><span class="rd-tag">${tag.t}</span><b>${esc(title)}</b><small>${esc(meta)}</small></span><span class="go">${go}</span></a>`;
        const out = [];
        const P = id => `../ngu_phap/ngu_phap.html?p=${encodeURIComponent(id)}&from=hom_nay`;
        if (fresh[0]) out.push(row(P(fresh[0].id), { t: "📘 Điểm mới", lv: fresh[0].level }, fresh[0].title, `HSK ${fresh[0].level} · ${fresh[0].cat} · đọc giải thích, lỗi hay mắc rồi làm bài`, "Học ▶"));
        if (weak[0]) { const c = pts[weak[0].id]; out.push(row(P(weak[0].id), { t: "💪 Còn yếu", lv: weak[0].level }, weak[0].title, `HSK ${weak[0].level} · đúng ${Math.round(c.ok / c.n * 100)}% · xem lại lỗi hay mắc`, "Luyện ▶")); }
        $("gram-list").innerHTML = out.join("");
    }

    let readAll = false;
    function renderRead(rs, isCur) {
        const done = rs.done, sug = readSuggestions();
        $("read-h").textContent = `Đọc ${rs.goal} bài`;
        $("opt-read-goal").value = String(rs.goal);
        setTag("read-tag", done, `${fmt(rs.n)}/${rs.goal} bài`);
        $("btn-read").className = "btn" + (isCur ? " btn-primary" : "");
        if (!sug) {
            $("read-note").textContent = docLoading ? "Đang tìm bài vừa sức…" : "Đọc một bài ngắn ở trang Đọc thêm.";
            $("read-list").innerHTML = "";
            return;
        }
        $("read-note").innerHTML = (done
            ? `Hôm nay bạn đã đọc ${fmt(rs.n)} bài, đạt mục tiêu 🎉. Còn hứng thì đọc thêm:`
            : `Hôm nay đã đọc ${fmt(rs.n)}/${rs.goal} bài.`) + ` <button class="info-btn" type="button" data-info="read-info">ⓘ Cách chọn bài</button>`;
        const TAG = { next: "📖 Đọc tiếp", reread: "🔁 Đọc lại", review: "🎯 Ôn từ đến hạn", young: "🌱 Gặp lại từ mới", fit: "🎯 Vừa sức", stretch: "💪 Thử sức", easy: "📗 Dễ nhất hiện có" };
        // Mặc định hiện số bài bằng mục tiêu (ít nhất 3), phần còn lại sau nút "Xem thêm"
        const nShow = Math.max(3, rs.goal), list = readAll ? sug : sug.slice(0, nShow);
        $("read-more").hidden = sug.length <= nShow;
        $("read-more").textContent = readAll ? "Thu gọn ▲" : `Xem thêm ${sug.length - nShow} gợi ý ▼`;
        if (isCur && sug[0] && !FRESH_N) {      // nút "Tiếp tục" ở đầu trang mở thẳng bài đầu tiên (trừ khi đang có lượt nhớ lại)
            const t0 = sug[0].title.length > 22 ? sug[0].title.slice(0, 21) + "…" : sug[0].title;
            $("btn-next").href = sug[0].url; $("btn-next").textContent = `▶ Tiếp tục: Đọc “${t0}”`;
        }
        $("read-list").innerHTML = list.map(x => {
            // "Vừa sức" mà biết dưới 75% từ (chưa có bài nào vừa hơn) thì gọi đúng tên: bài dễ nhất hiện có
            const ty = x.type === "fit" && x.pct < 75 ? "easy" : x.type;
            const meta = [`HSK ${x.level}`, KIND_VI[x.kind] || "", x.title_vi,
                x.type === "next" && x.progress ? `đã đọc ${x.progress}` : "",
                x.type === "reread" ? `đã đọc ${x.times} lần` : "",
                x.type === "review" && x.dueN ? `ôn ${x.dueN} từ đến hạn` : "",
                x.type === "young" && x.youngN ? `có ${x.youngN} từ bạn mới học` : "",
                `biết ${x.pct}% từ`].filter(Boolean).join(" · ");
            return `<a class="lesson rd rd-${ty}" href="${esc(x.url)}" style="--c:var(--ui-hsk-${Math.min(6, Math.max(1, x.level || 1))})" data-read-id="${esc(x.id)}">
                <span><span class="rd-line"><span class="rd-tag">${TAG[ty]}</span><b class="rd-title">${esc(x.title)}</b></span><small>${esc(meta)}</small></span>
                <span class="go">Đọc ▶</span></a>`;
        }).join("");
    }

    // ====================================================================== Khối "✂️ Câu của tôi" (trang chính)
    const SENT_SHOW = 10;
    let sentAll = false;
    const sentFull = new Set();          // id câu đang hiện đầy đủ (mặc định hiện dạng che từ)
    function dueLabel(c) {
        if (!c || !c.due || c.due <= Date.now()) return "đến hạn";
        const days = Math.round((startOfDay(c.due) - startOfDay()) / DAY);
        if (days <= 0) return "ôn lại hôm nay";
        if (days === 1) return "ôn ngày mai";
        return `ôn sau ${days} ngày`;
    }
    function renderSentBox() {
        const box = $("sent-box");
        const list = window.HocSentences ? HocSentences.all() : [];
        box.hidden = !list.length;
        if (!list.length) return;
        const now = Date.now();
        const nDue = list.filter(e => e.card && e.card.due <= now).length;
        const open = S.settings.sentOpen !== false;
        $("sent-title").textContent = `✂️ Câu của tôi (${list.length})`;
        $("sent-due").textContent = nDue ? `${fmt(nDue)} đến hạn` : "Chưa đến hạn";
        $("sent-due").className = "tag " + (nDue ? "todo" : "ok");
        $("sent-toggle").textContent = open ? "Thu gọn ▲" : "Mở ▼";
        $("sent-toggle").setAttribute("aria-expanded", open ? "true" : "false");
        $("sent-body").hidden = !open;
        if (!open) return;
        // câu đến hạn lên đầu, rồi theo hạn ôn
        list.sort((a, b) => ((a.card && a.card.due) || 0) - ((b.card && b.card.due) || 0));
        const shown = sentAll ? list : list.slice(0, SENT_SHOW);
        $("sent-list").innerHTML = shown.map(e => {
            const full = sentFull.has(e.id);
            const isDue = e.card && e.card.due <= now;
            return `<div class="sent-item" data-sid="${esc(e.id)}">
                <div class="sent-main">
                    <div class="sent-zh" data-sent-toggle title="${full ? "Che từ" : "Chạm để hiện câu đầy đủ"}">${full ? sentFullHTML(e, false) : sentClozeHTML(e)}</div>
                    <div class="sent-meta">
                        <span class="sent-w">${full ? `<b>${esc(e.target)}</b> ${esc(e.py || "")} · ` : ""}${esc(e.vi || "")}</span>
                        ${e.src ? `<span class="sent-src-s">${esc(e.src)}</span>` : ""}
                        <span class="sent-dl ${isDue ? "due" : ""}">${dueLabel(e.card)}</span>
                    </div>
                </div>
                <span class="sent-acts">
                    <button class="say sm" type="button" data-say="${esc(e.zh)}" title="Nghe câu" aria-label="Nghe câu">🔊</button>
                    <button class="say sm del" type="button" data-sent-del title="Xóa câu" aria-label="Xóa câu">🗑</button>
                </span>
            </div>`;
        }).join("");
        $("sent-more").hidden = list.length <= SENT_SHOW;
        $("sent-more").textContent = sentAll ? "Thu gọn ▲" : `Xem tất cả ${fmt(list.length)} câu ▼`;
    }
    function setTag(id, ok, text) {
        const el = $(id);
        el.className = "tag " + (ok ? "ok" : "todo");
        el.textContent = (ok ? "✓ " : "") + text;
    }

    // ====================================================================== Sự kiện
    $("btn-review").onclick = startReview;
    $("btn-settings").onclick = () => openSettings();
    $("read-more").onclick = () => { readAll = !readAll; renderHome(); };
    document.addEventListener("click", e => {
        const info = e.target.closest("[data-info]");
        if (info) { e.preventDefault(); $(info.dataset.info).hidden = !$(info.dataset.info).hidden; return; }
        const set = e.target.closest("[data-open-set]");
        if (set) { e.preventDefault(); openSettings([set.dataset.openSet]); return; }
        const head = e.target.closest(".step.done .step-head");      // bấm đầu bước đã xong: mở / thu gọn
        if (head && !e.target.closest("a, button, select, input")) {
            const st = head.closest(".step");
            if (unfolded.has(st.id)) unfolded.delete(st.id); else unfolded.add(st.id);
            st.classList.toggle("fold", !unfolded.has(st.id));
        }
    });
    $("opt-limit").onchange = e => { S.settings.limit = +e.target.value; save(); renderHome(); };
    $("opt-speak").onchange = e => { S.settings.speak = e.target.checked; save(); };
    $("opt-review").onchange = e => { S.settings.review = e.target.value; save(); renderHome(); };
    $("opt-recall").onchange = e => HocActive.set("recall", e.target.value);
    $("opt-answer").onchange = e => { S.settings.answer = e.target.value; save(); renderHome(); };
    $("opt-listen").onchange = e => HocActive.setAudio("listen", e.target.checked);
    $("opt-auto-next").onchange = e => { S.settings.autoNext = e.target.checked; save(); };
    // Nút "Từ tôi gõ cũng đúng nghĩa" nằm ở dòng kết quả (thanh chấm), ngoài thẻ
    $("fc-res").addEventListener("click", e => {
        const cur = curItem();
        if (e.target.closest("[data-accept]") && cur && cur.res) { cancelAuto(); cur.res = { ok: true, typed: "", sugg: cur.hint ? 2 : 3, why: "bạn xác nhận" }; showActiveRes(cur); }
    });
    $("opt-story").onchange = e => { S.settings.storyEx = e.target.checked; save(); ensureSents(); };
    $("opt-sent-share").onchange = e => { S.settings.sentShare = +e.target.value; save(); renderHome(); };
    $("opt-day-theme").onchange = e => { S.settings.dayTheme = e.target.checked; save(); renderHome(); };
    $("opt-boss").onchange = e => { S.settings.boss = e.target.checked; save(); };
    if (window.HNGame) HNGame.init({ info: bossInfo, keys: bossKeys, can: bossCan, bossOn: () => S.settings.boss !== false, ready: clueReady, today: () => dayKey(), speak: t => speak(t) });
    document.addEventListener("hngame:case", () => { const b = $("res-case"), cs = HNGame.caseState(); if (b && !cs.can && !cs.full) b.remove(); });
    $("opt-cluster").onchange = e => { S.settings.cluster = e.target.checked; save(); renderHome(); };
    $("review-theme").addEventListener("change", e => {
        if (e.target.id !== "opt-theme-today") return;
        const d = today();
        if (e.target.value) d.theme = e.target.value; else delete d.theme;
        save(); renderHome();
    });
    $("review-theme").addEventListener("click", e => {
        if (e.target.closest("#btn-cfdrill")) { e.preventDefault(); startCfDrill(); }
    });
    $("opt-grammar").onchange = e => { S.settings.grammar = e.target.checked; save(); renderHome(); };
    $("opt-np-review").onchange = e => { S.settings.npReview = e.target.checked; save(); renderHome(); };
    $("opt-np-step").onchange = e => { S.settings.npStep = e.target.checked; save(); renderHome(); };
    $("opt-np-goal").onchange = e => { S.settings.npGoal = +e.target.value; save(); renderHome(); };
    $("opt-freq-tier").onchange = e => { S.settings.freqTier = e.target.checked; save(); };
    $("opt-mode").onchange = e => { S.settings.cardMode = e.target.value; save(); };
    $("opt-read-goal").onchange = e => { S.settings.readGoal = +e.target.value; save(); renderHome(); };
    $("qt-list").onchange = e => {
        const k = e.target.dataset.qt;
        if (!k) return;
        const off = new Set(S.settings.qtOff || []);
        if (e.target.checked) off.delete(k); else off.add(k);
        S.settings.qtOff = Array.from(off);
        save();
        renderQt();
    };
    $("skip-lv").onchange = e => {
        const lv = +e.target.dataset.skipLv;
        if (!lv) return;
        const set = new Set(S.settings.skipLv || []);
        if (e.target.checked) set.add(lv); else set.delete(lv);
        S.settings.skipLv = Array.from(set).sort((a, b) => a - b);
        save(); renderHome();
    };
    $("skip-book").onchange = e => {
        const b = e.target.dataset.skipBook;
        if (!b) return;
        const set = new Set(S.settings.skipBooks || []);
        if (e.target.checked) set.add(b); else set.delete(b);
        S.settings.skipBooks = (BT ? BT.BOOKS.map(x => x[0]) : []).filter(x => set.has(x));
        save(); SOURCES.boya.summary(); SOURCES.tv.summary(); renderHome();
    };
    $("opt-boya-tier").onchange = e => {
        S.settings.boyaTier = e.target.checked;
        save(); SOURCES.boya.summary(); SOURCES.tv.summary(); renderHome();
    };
    $("btn-hard").onclick = startPractice;
    $("hard-more").onclick = () => { hardAll = !hardAll; renderHard(); };
    $("hard-list").addEventListener("click", e => {
        const say = e.target.closest("[data-say]");
        if (say) speak(say.dataset.say);
    });
    if ($("confuse-box")) $("confuse-box").addEventListener("click", e => {
        if (e.target.closest("#btn-confuse")) startConfusePractice();
        if (e.target.closest("#btn-cfdrill2")) startCfDrill();
    });
    $("sent-toggle").onclick = () => { S.settings.sentOpen = S.settings.sentOpen === false; save(); renderSentBox(); };
    $("sent-more").onclick = () => { sentAll = !sentAll; renderSentBox(); };
    $("sent-list").addEventListener("click", e => {
        const item = e.target.closest(".sent-item");
        if (!item) return;
        const id = item.dataset.sid;
        const say = e.target.closest("[data-say]");
        if (say) { speak(say.dataset.say); return; }
        if (e.target.closest("[data-sent-del]")) {
            const en = window.HocSentences && HocSentences.get(id);
            if (!en) return;
            if (!confirm(`Xóa câu này khỏi “Câu của tôi”?\n\n${en.zh}`)) return;
            HocSentences.remove(id);
            sentFull.delete(id);
            toast("Đã xóa câu");
            renderHome();
            return;
        }
        if (e.target.closest("[data-sent-toggle]")) { if (sentFull.has(id)) sentFull.delete(id); else sentFull.add(id); renderSentBox(); }
    });
    if (window.HocSentences) HocSentences.onChange(() => { if (!$("home").hidden) renderSentBox(); });
    if (window.HocNotes) HocNotes.onChange(() => { if (!$("home").hidden && !document.querySelector("#hard-list textarea")) renderHard(); });
    $("btn-flip").onclick = () => {
        const it = curItem();
        if (it && it.cf) { if (session.flipped) rate(3); return; }                // bài phân biệt: nút "Tiếp tục"
        if (it && it.ss && !session.flipped) { answerSs(it, -1); return; }         // "Không hiểu câu"
        if (it && (it.gram || it.np) && !session.flipped) { it.res = { ok: false, typed: "", sugg: 1, why: "" }; flip(); return; }
        it && it.q && !it.self ? answerActive(false, "") : flip();
    };
    $("fcard").addEventListener("click", e => {
        if (autoT) { cancelAuto(); if (!e.target.closest("button, a, summary, [data-zizu]")) return; }    // chạm thẻ = dừng tự sang thẻ
        const aw = e.target.closest("[data-alt-write]");
        if (aw && window.HocVisual && HocVisual.write) { e.stopPropagation(); HocVisual.write(aw.dataset.altWrite, 0); return; }
        const as = e.target.closest("[data-alt-sent]");
        if (as && window.HocSentences && session && session.curEx) {
            e.stopPropagation();
            const it = curItem(), ex = session.curEx;
            if (it && it.g && ex.zh && ex.zh.indexOf(it.g.hz) >= 0) {
                HocSentences.add({ zh: ex.zh, target: it.g.hz, py: it.g.py || "", hv: it.g.hv || "", vi: meaningOnly(it.g.vi) || it.g.vi || "", ctx_vi: ex.vi || "", src: ex.src || "Buổi học hôm nay", url: ex.url ? ex.url.replace(/^\.\.\//, "") : "" });
                fillNoteBox($("fc-note"));
                toast("Đã lưu câu vào ✂️ Câu của tôi!");
            }
            return;
        }
        if (e.target.closest(".note-box") || e.target.closest("[data-zizu]")) return;   // ghi chú / Họ chữ tự xử lý
        const cur0 = curItem();
        if (cur0 && cur0.ss) {
            const w = e.target.closest("[data-ssw]");
            if (w && !session.flipped) { ssLook(cur0, +w.dataset.ssw); return; }
            const so = e.target.closest("[data-ssopt]");
            if (so && !session.flipped) { answerSs(cur0, +so.dataset.ssopt); return; }
            const fl = e.target.closest("[data-ssflag]");
            if (fl && session.flipped) { ssToggle(cur0, +fl.dataset.ssflag); return; }
        }
        if (cur0 && cur0.cf) {
            const co = e.target.closest("[data-cfopt]");
            if (co && !session.flipped) { answerCf(cur0, +co.dataset.cfopt); return; }
        }
        const gopt = e.target.closest("[data-gopt]"), cur = curItem();
        if (gopt && cur && cur.gram && !session.flipped) { chooseGramOpt(cur, +gopt.dataset.gopt); return; }
        if (gopt && cur && cur.np && !session.flipped) { chooseNpOpt(cur, +gopt.dataset.gopt); return; }
        const opt = e.target.closest("[data-opt]");
        if (opt && cur && CHOICE_Q.has(cur.q) && !session.flipped) { chooseOpt(cur, +opt.dataset.opt); return; }
        const tf = e.target.closest("[data-tf]");
        if (tf && cur && cur.q === "tf" && !session.flipped) { answerActive((tf.dataset.tf === "1") === cur.tfTrue, tf.dataset.tf === "1" ? "Đúng" : "Sai"); return; }
        const tile = e.target.closest("[data-tile]");
        if (tile && cur && cur.q === "build" && !session.flipped) { buildTap(cur, +tile.dataset.tile); return; }
        if (e.target.closest("[data-bundo]") && cur && cur.q === "build") { buildUndo(cur); return; }
        if (e.target.closest("[data-accept]") && cur && cur.res) { cur.res = { ok: true, typed: "", sugg: cur.hint ? 2 : 3, why: "bạn xác nhận" }; showActiveRes(cur); return; }
        if (e.target.closest("[data-mute]") && cur && (cur.q === "ltype" || cur.q === "lchz")) {
            if ("speechSynthesis" in window) speechSynthesis.cancel();
            HocActive.setAudio("listen", false); S.settings.speak = false; save();
            session.queue.forEach(x => {
                if (x.q === "ltype") { x.q = "type"; x.mode = "type"; }
                if (x.q === "lchz") { const q = prepChoice(x, "mchz") ? "mchz" : "pick"; x.q = x.mode = q; }
            });
            renderCard(); toast("Đã tắt câu nghe và tự đọc (bật lại ở trang chính)");
            return;
        }
        if (e.target.closest("input, a, form")) return;                                       // ô gõ thử / link mở lại bài (thẻ câu)
        if (e.target.closest("[data-say-word]")) { e.stopPropagation(); sayCur(); return; }
        if (e.target.closest("[data-say-slow]")) { e.stopPropagation(); sayCur(true); return; }
        if (e.target.closest("[data-hint]")) { e.stopPropagation(); showHint(); return; }
        const say = e.target.closest("[data-say]");
        if (say) { e.stopPropagation(); speak(say.dataset.say); return; }
        if (e.target.closest("#fc-say")) { e.stopPropagation(); sayCur(); return; }
        if (cur && ((cur.q && !cur.self) || cur.gram || cur.np || cur.ss || cur.cf)) return;                      // ôn chủ động / ngữ pháp / câu: phải trả lời, không lật bằng cách chạm thẻ
        flip();
    });
    $("rate-row").addEventListener("click", e => { const b = e.target.closest("[data-rate]"); if (b) rate(+b.dataset.rate); });
    $("boss-bar").addEventListener("click", e => { const b = e.target.closest("[data-skill]"); if (b) { b.blur(); useSkill(b.dataset.skill); } });
    $("btn-undo").onclick = e => { e.currentTarget.blur(); undoRate(); };
    $("btn-quit").onclick = () => { if (session) finishReview(true); };
    // Bảng Họ chữ đang mở thì phím tắt thuộc về bảng (zizu.js đóng bảng bằng Esc trước khi tới đây nên phải ghi nhận ở pha capture)
    let zzOpenAtKey = false;
    window.addEventListener("keydown", () => { zzOpenAtKey = !!document.getElementById("zz-ov"); }, true);
    document.addEventListener("keydown", e => {
        if (!session || $("review").hidden || zzOpenAtKey || (window.HocActive && HocActive.isOpen())) return;
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        if (autoT && e.key !== "Enter" && !/^[1-4]$/.test(e.key)) cancelAuto();
        const tag = e.target && e.target.tagName;
        if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
        if ((e.key === "z" || e.key === "Z") && undoSt) { e.preventDefault(); undoRate(); return; }
        const sk = { q: "hit", w: "heal", e: "shield" }[e.key.toLowerCase()];
        if (sk) { useSkill(sk); return; }
        const it0 = curItem(), need = it0 && it0.q && !it0.self && !session.flipped;       // đang chờ trả lời
        if (it0 && it0.cf) {                    // bài phân biệt: 1–2 chọn; xong thì Enter / Space / số để sang câu sau
            if (!session.flipped && /^[1-4]$/.test(e.key)) { e.preventDefault(); answerCf(it0, +e.key - 1); }
            else if (session.flipped && (e.key === "Enter" || e.key === " " || /^[1-4]$/.test(e.key)) && Date.now() - (session.ansAt || 0) > 350) { e.preventDefault(); rate(3); }
            else if (e.key === "Escape") finishReview(true);
            return;
        }
        if (it0 && it0.ss && !session.flipped) {   // ôn bằng câu: 1–3 chọn bản dịch
            if (/^[1-3]$/.test(e.key)) { e.preventDefault(); answerSs(it0, +e.key - 1); }
            else if (e.key === "Escape") finishReview(true);
            return;
        }
        if (it0 && it0.gram && !session.flipped && /^[1-4]$/.test(e.key)) {
            e.preventDefault(); chooseGramOpt(it0, +e.key - 1);
        } else if (it0 && it0.np && !session.flipped && /^[1-4]$/.test(e.key)) {
            e.preventDefault(); chooseNpOpt(it0, +e.key - 1);
        } else if (need && CHOICE_Q.has(it0.q) && /^[1-4]$/.test(e.key)) {
            e.preventDefault(); chooseOpt(it0, +e.key - 1);
        } else if (need && it0.q === "tf" && /^[12]$/.test(e.key)) {
            e.preventDefault(); answerActive((e.key === "1") === it0.tfTrue, e.key === "1" ? "Đúng" : "Sai");
        } else if (need && it0.q === "build" && (/^[1-8]$/.test(e.key) || e.key === "Backspace")) {
            e.preventDefault();
            if (e.key === "Backspace") buildUndo(it0); else buildTap(it0, +e.key - 1);
        } else if (need && (e.key === " " || e.key === "Enter")) {
            if (tag !== "BUTTON") { e.preventDefault(); if ($("q-in")) $("q-in").focus(); }
        } else if (e.key === " " || e.key === "Enter") {
            if (e.key === "Enter" && tag === "BUTTON" && session.flipped && e.target.closest("#fcard")) return;   // Enter trên nút trong thẻ
            e.preventDefault();
            if (!session.flipped) { if (it0 && (it0.gram || it0.np)) it0.res = { ok: false, typed: "", sugg: 1, why: "" }; flip(); }
            else if (e.key === " ") sayCur();
            else if (it0 && it0.res && Date.now() - (session.ansAt || 0) > 350) rate(it0.res.sugg);
        } else if ((e.key === "h" || e.key === "H") && !session.flipped) showHint();
        else if (/^[1-4]$/.test(e.key) && session.flipped) { e.preventDefault(); if (Date.now() - (session.ansAt || 0) > 350) rate(+e.key); }
        else if (e.key === "Escape") finishReview(true);
        else if (e.key === "r" || e.key === "R") {
            const it = curItem();
            if (it && (session.flipped || (!it.sent && ["vi", "type", "cloze"].indexOf(it.mode) < 0))) sayCur();   // Nghĩa → chữ / thẻ câu: không đọc trước khi lật (lộ đáp án)
        }
    });

    let toastTimer;
    function toast(msg) {
        const t = $("toast");
        t.textContent = msg; t.hidden = false;
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => { t.hidden = true; }, 3000);
    }

    // Quay lại tab (vd sau khi học ở trang khác): vẽ lại checklist
    document.addEventListener("visibilitychange", () => { if (!document.hidden && !$("home").hidden) renderHome(); });

    show("home");
    // Link từ Boya Learning / trang chủ (…/hom_nay.html#skip-book-box hoặc #skip-box): mở sẵn ô cài đặt tạm ẩn
    const hashBox = { "#skip-book-box": "skip-book-box", "#skip-box": "skip-box", "#settings": "" }[location.hash];
    if (hashBox != null) openSettings(hashBox ? [hashBox] : []);
    // test tự động có thể dùng
    window.__HN = { undoRate, collocPool, joinPy, newSession, startYoung, startFreshAll, hskFreshReady, hskFreshDone, pickWithYoung, newRetention, readSuggestions, pickActive, pickExample, collectDue, collectHard, startReview, startPractice, flip, rate, finishReview, stepState, renderHard, pickMode, meaningOnly, state: () => S, session: () => session, SOURCES,
        sentDue, pickExample, storySents, pickActive, answerActive, ensureSents, readSuggestions, rereadDue, readCountToday, buildKnown, knownPctOf, ensureDocIndex, renderHome, renderCard, twinsOf, prepChoice, npDueList, npStepState, ensureNP, chooseNpOpt, boyaDueByBook, nextLessons };
})();
