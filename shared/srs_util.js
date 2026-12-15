/* ==========================================================================
   SHARED/SRS_UTIL.JS — Tiện ích SRS dùng chung:
   - fuzzIv(iv): rải hạn ôn ±12% (min ±1, max ±7) cho iv >= 4, ưu tiên ngày ít thẻ nhất
   - dueMap(now): gom các từ đang đến hạn từ 5 nguồn SRS
   - markRememberedFromReading(hzList): chấm Nhớ (rating 3) khi đọc bài mà không tra
   - Theo dõi cặp nhầm cá nhân (hoc_confuse_v1, được sync.js đồng bộ)
   - Lịch SRS nhẹ cho khung ngữ pháp Boya (hoc_grammar_v1, được sync.js đồng bộ)
   - HocSRS.boya: chia tầng từ Boya (cốt lõi / mở rộng / tên riêng) + tạm ẩn theo quyển
   ========================================================================== */
(function () {
    "use strict";
    var DAY = 86400000;
    var HAN = /[㐀-鿿]/;
    var CONFUSE_KEY = "hoc_confuse_v1";
    var GRAM_KEY = "hoc_grammar_v1";

    function dayKey(t) {
        var d = new Date(t === undefined ? Date.now() : t);
        return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }
    function startOfDay(t) {
        var d = new Date(t === undefined ? Date.now() : t);
        d.setHours(0, 0, 0, 0);
        return d.getTime();
    }
    function yesterdayKey() { return dayKey(startOfDay() - DAY / 2); }
    function readJSON(k, fb) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; } }
    function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
    function cleanHz(s) {
        var t = String(s || "").replace(/[（(]([^）)]*)[）)](?=[一-鿿])/g, "$1");
        t = t.replace(/\s*[（(][^）)]*[）)]\s*/g, "");
        return t.replace(/\s+/g, "").trim() || String(s || "");
    }
    function hzOnly(s) { return Array.from(String(s || "")).filter(function (c) { return HAN.test(c); }).join(""); }

    // ------------------------------------------------------------------ 1. Fuzzing ngày ôn (chống đỉnh sóng thẻ)
    var dueCache = null, dueCacheAt = 0, dueCacheSod = 0;
    function invalidateCache() { dueCache = null; }
    function allDueCounts() {
        var sod = startOfDay(), now = Date.now();
        if (dueCache && dueCacheSod === sod && now - dueCacheAt < 5000) return dueCache;
        var counts = {};
        function bump(due) {
            if (!due) return;
            var off = Math.round((startOfDay(due) - sod) / DAY);
            if (off >= 0 && off <= 365) counts[off] = (counts[off] || 0) + 1;
        }
        function scanMap(m) {
            if (!m || typeof m !== "object") return;
            for (var k in m) { var c = m[k]; if (c && c.due) bump(c.due); }
        }
        var hsk = readJSON("hsk_lotrinh_v1", null);
        if (hsk && hsk.srs) scanMap(hsk.srs);
        var bl = readJSON("boya_learning_progress_v2", null);
        if (bl && bl.srs) scanMap(bl.srs);
        scanMap(readJSON("boya_tv_srs", null));
        scanMap(readJSON("hsk_wl_srs_v3", null));
        var mw = readJSON("hoc_mywords_v1", null);
        if (mw && mw.words) for (var k in mw.words) { if (mw.words[k] && mw.words[k].card) bump(mw.words[k].card.due); }
        var st = readJSON("hoc_sentences_v1", null);
        if (st && st.items) for (var s in st.items) { if (st.items[s] && st.items[s].card) bump(st.items[s].card.due); }
        var gr = readJSON(GRAM_KEY, null);
        if (gr && gr.cards) scanMap(gr.cards);
        dueCache = counts; dueCacheAt = now; dueCacheSod = sod;
        return counts;
    }
    function fuzzIv(iv) {
        iv = Math.round(+iv || 0);
        if (iv < 4) return iv;
        var span = Math.max(1, Math.min(7, Math.round(iv * 0.12)));
        var lo = Math.max(3, iv - span), hi = Math.min(365, iv + span);
        var counts = allDueCounts();
        var best = iv, bestScore = Infinity;
        for (var d = lo; d <= hi; d++) {
            var n = counts[d] || 0;
            // ưu tiên ngày ít thẻ nhất; hòa thì ưu tiên gần iv nhất, thêm nhiễu nhỏ
            var score = n + Math.abs(d - iv) * 0.15 + Math.random() * 0.25;
            if (score < bestScore) { bestScore = score; best = d; }
        }
        counts[best] = (counts[best] || 0) + 1;
        return best;
    }

    // ------------------------------------------------------------------ 2. Nối Đọc truyện -> SRS
    function skippedHskSet() {
        var hn = readJSON("hom_nay_v1", null);
        var arr = hn && hn.settings && hn.settings.skipLv;
        var set = {};
        if (Array.isArray(arr)) arr.forEach(function (lv) { set[+lv] = true; });
        return set;
    }
    function dueMap(now) {
        now = now || Date.now();
        var map = new Map();
        var skip = skippedHskSet();
        var LT = window.LT_DATA && LT_DATA.words;
        function add(src, id, rawHz, card) {
            if (!card || !card.due || card.due > now) return;
            var hz = hzOnly(cleanHz(rawHz));
            if (!hz) return;
            var g = map.get(hz);
            if (!g) { g = { hz: hz, cards: [], forgot: 0, minDue: card.due, maxIv: card.iv || 0 }; map.set(hz, g); }
            g.cards.push({ src: src, id: id, card: card });
            g.forgot = Math.max(g.forgot, Math.max(card.lapses || 0, card.wrong || 0));
            if (card.due < g.minDue) g.minDue = card.due;
            if ((card.iv || 0) > g.maxIv) g.maxIv = card.iv || 0;
        }
        var hs = readJSON("hsk_lotrinh_v1", null);
        if (hs && hs.srs) Object.keys(hs.srs).forEach(function (id) {
            var lv = parseInt(id, 10) || 0;
            if (skip[lv]) return;
            var w = LT && LT[id];
            add("hsk", id, w ? w[0] : id.slice(id.indexOf("-") + 1), hs.srs[id]);
        });
        var bo = boyaOpts();
        var bl = readJSON("boya_learning_progress_v2", null);
        if (bl && bl.srs && LT) Object.keys(bl.srs).forEach(function (id) {
            var w = LT[id]; if (w && !boyaHidden(id, bo)) add("boya", id, w[0], bl.srs[id]);
        });
        var tv = readJSON("boya_tv_srs", null);
        if (tv && LT) Object.keys(tv).forEach(function (id) {
            var w = LT[id]; if (w && !boyaHidden(id, bo)) add("tv", id, w[0], tv[id]);
        });
        var wl = readJSON("hsk_wl_srs_v3", null);
        if (wl) Object.keys(wl).forEach(function (id) {
            var c = wl[id]; if (c && c.hz) add("wl", id, c.hz, c);
        });
        var mw = readJSON("hoc_mywords_v1", null);
        if (mw && mw.words) Object.keys(mw.words).forEach(function (k) {
            var e = mw.words[k]; if (e && e.card) add("my", k, e.hz || k, e.card);
        });
        return map;
    }

    function sm2Remember(c) {
        var n = Object.assign({ ef: 2.5, iv: 0, reps: 0, lapses: 0 }, c);
        n.last = Date.now();
        var civ = n.iv || 0, ef = n.ef || 2.5;
        var iv = civ < 1 ? 1 : ((n.reps || 0) <= 1 ? Math.max(3, civ + 1) : Math.round(civ * ef));
        n.iv = fuzzIv(Math.min(iv, 365));
        n.reps = (n.reps || 0) + 1;
        n.due = startOfDay() + n.iv * DAY;
        return n;
    }
    function countDueObj(map, filter) {
        var now = Date.now(), n = 0;
        for (var k in map) { var c = map[k]; if (c && c.due <= now && (!filter || filter(k))) n++; }
        return n;
    }
    function patchSummary(page, fn) {
        if (!window.HocProgress) return;
        var s = HocProgress.load(page);
        if (!s) return;
        try { fn(s); HocProgress.save(page, s); } catch (e) {}
    }
    function markRememberedFromReading(hzList) {
        var dm = dueMap();
        var k = dayKey();
        var wordsDone = [];
        var hskS = null, blP = null, tvS = null, tvD = null, wlS = null, wlP = null, mwD = null;
        var touched = {};
        var LT = window.LT_DATA && LT_DATA.words;

        (hzList || []).forEach(function (raw) {
            var hz = hzOnly(cleanHz(raw));
            var g = dm.get(hz);
            if (!g || !g.cards.length) return;
            var okWord = false;
            g.cards.forEach(function (item) {
                var src = item.src, id = item.id;
                if (src === "hsk") {
                    if (hskS === null) hskS = readJSON("hsk_lotrinh_v1", null) || false;
                    if (hskS && hskS.srs && hskS.srs[id]) {
                        var rt = hskS.srs[id].rt;
                        hskS.srs[id] = sm2Remember(hskS.srs[id]);
                        if (rt) hskS.srs[id].rt = rt;
                        hskS.days = hskS.days || {};
                        var d = hskS.days[k] || (hskS.days[k] = { n: 0, r: 0, c: 0, t: 0 });
                        d.r = (d.r || 0) + 1; d.t = (d.t || 0) + 1; d.c = (d.c || 0) + 1;
                        touched.hsk = true; okWord = true;
                    }
                } else if (src === "boya") {
                    if (blP === null) blP = readJSON("boya_learning_progress_v2", null) || false;
                    if (blP && blP.srs && blP.srs[id]) {
                        blP.srs[id] = sm2Remember(blP.srs[id]);
                        blP.days = blP.days || {};
                        var bd = blP.days[k] || (blP.days[k] = { q: 0, r: 0, c: 0, rd: 0 });
                        bd.r = (bd.r || 0) + 1;
                        blP.streak = blP.streak || { count: 0, last: "", best: 0 };
                        if ((bd.q || 0) + (bd.r || 0) >= 10 && blP.streak.last !== k) {
                            blP.streak.count = blP.streak.last === yesterdayKey() ? (blP.streak.count || 0) + 1 : 1;
                            blP.streak.last = k;
                            blP.streak.best = Math.max(blP.streak.best || 0, blP.streak.count);
                        }
                        touched.boya = true; okWord = true;
                    }
                } else if (src === "tv") {
                    if (tvS === null) { tvS = readJSON("boya_tv_srs", null) || false; tvD = readJSON("boya_tv_days", {}) || {}; }
                    if (tvS && tvS[id]) {
                        var n = sm2Remember(tvS[id]);
                        n.streak = (n.streak || 0) + 1;
                        if (n.wrong > 0 && n.streak >= 3) { n.wrong--; n.streak = 0; }
                        tvS[id] = n;
                        var td = tvD[k] || (tvD[k] = { n: 0, r: 0 });
                        td.r = (td.r || 0) + 1;
                        touched.tv = true; okWord = true;
                    }
                } else if (src === "wl") {
                    if (wlS === null) { wlS = readJSON("hsk_wl_srs_v3", null) || false; wlP = readJSON("hsk_wl_json_progress_v2", {}) || {}; }
                    if (wlS && wlS[id]) {
                        wlS[id] = sm2Remember(wlS[id]);
                        if (!wlP.daily || wlP.daily.d !== k) wlP.daily = { d: k, n: 0, r: 0 };
                        wlP.daily.r = (wlP.daily.r || 0) + 1;
                        touched.wl = true; okWord = true;
                    }
                } else if (src === "my") {
                    if (mwD === null) mwD = readJSON("hoc_mywords_v1", null) || false;
                    if (mwD && mwD.words && mwD.words[id] && mwD.words[id].card) {
                        var mrt = mwD.words[id].card.rt;
                        mwD.words[id].card = sm2Remember(mwD.words[id].card);
                        if (mrt) mwD.words[id].card.rt = mrt;
                        touched.my = true; okWord = true;
                    }
                }
            });
            if (okWord) wordsDone.push(hz);
        });

        if (touched.hsk && hskS) {
            writeJSON("hsk_lotrinh_v1", hskS);
            patchSummary("hsk_lotrinh", function (s) {
                s.due = countDueObj(hskS.srs || {}, function (id) { return !LT || !!LT[id]; });
                var d = (hskS.days || {})[k] || {};
                s.today = Object.assign({}, s.today, { n: d.n || 0, r: d.r || 0 });
            });
        }
        if (touched.boya && blP) {
            writeJSON("boya_learning_progress_v2", blP);
            patchSummary("boya_learning", function (s) {
                s.due = countDueObj(blP.srs || {}, function (id) { return !LT || !!LT[id]; });
                var d = (blP.days || {})[k] || {};
                s.today = Object.assign({}, s.today, { n: d.n || 0, r: d.r || 0, q: d.q || 0 });
            });
        }
        if (touched.tv && tvS) {
            writeJSON("boya_tv_srs", tvS);
            writeJSON("boya_tv_days", tvD);
            patchSummary("tuvung", function (s) {
                s.due = countDueObj(tvS, function (id) { return !LT || !!LT[id]; });
                var d = tvD[k] || {};
                s.today = Object.assign({}, s.today, { n: d.n || 0, r: d.r || 0 });
            });
        }
        if (touched.wl && wlS) {
            writeJSON("hsk_wl_srs_v3", wlS);
            writeJSON("hsk_wl_json_progress_v2", wlP);
            patchSummary("word_learning", function (s) {
                s.due = countDueObj(wlS);
                var d = wlP.daily && wlP.daily.d === k ? wlP.daily : { n: 0, r: 0 };
                s.today = Object.assign({}, s.today, { n: d.n || 0, r: d.r || 0 });
            });
        }
        if (touched.my && mwD) {
            writeJSON("hoc_mywords_v1", mwD);
        }
        if (wordsDone.length) {
            var hn = readJSON("hom_nay_v1", null);
            if (hn) {
                hn.days = hn.days || {};
                var hd = hn.days[k] || (hn.days[k] = { r: 0, ok: false, steps: {} });
                hd.r = (hd.r || 0) + wordsDone.length;
                writeJSON("hom_nay_v1", hn);
            }
            invalidateCache();
        }
        return { count: wordsDone.length, words: wordsDone };
    }

    // ------------------------------------------------------------------ 3. Cặp nhầm cá nhân (hoc_confuse_v1)
    function loadConfuse() {
        var v = readJSON(CONFUSE_KEY, null);
        return v && v.m && typeof v.m === "object" ? v : { v: 1, m: {} };
    }
    function saveConfuse(d) {
        var keys = Object.keys(d.m);
        if (keys.length > 500) {
            keys.sort(function (a, b) {
                var ma = Math.max.apply(null, Object.values(d.m[a] || { _: 0 }));
                var mb = Math.max.apply(null, Object.values(d.m[b] || { _: 0 }));
                return ma - mb;
            });
            while (keys.length > 500) delete d.m[keys.shift()];
        }
        writeJSON(CONFUSE_KEY, d);
    }
    function recordConfusion(targetHz, wrongHz) {
        var a = hzOnly(cleanHz(targetHz)), b = hzOnly(cleanHz(wrongHz));
        if (!a || !b || a === b || a.length > 4 || b.length > 4) return;
        var d = loadConfuse();
        var row = d.m[a] || (d.m[a] = {});
        row[b] = (row[b] || 0) + 1;
        // Giữ tối đa 4 từ nhầm nhiều nhất mỗi từ
        var ks = Object.keys(row);
        if (ks.length > 4) {
            ks.sort(function (x, y) { return row[y] - row[x]; });
            ks.slice(4).forEach(function (k) { delete row[k]; });
        }
        saveConfuse(d);
    }
    // Số lần nhầm còn hiệu lực = số lần nhầm (m) − số lần đã phân biệt đúng ở bài Phân biệt (k).
    // Cả hai chỉ tăng (sync.js gộp số bằng cách lấy giá trị lớn hơn, nên không giảm thẳng m được).
    function effN(d, a, b) { var k = (d.k && d.k[a] && d.k[a][b]) || 0; return Math.max(0, (d.m[a][b] || 0) - k); }
    function getConfused(targetHz, minCount) {
        var a = hzOnly(cleanHz(targetHz)), min = minCount || 1;
        var d = loadConfuse(), row = d.m[a] || {};
        return Object.keys(row).map(function (b) { return { hz: b, n: effN(d, a, b) }; })
            .filter(function (x) { return x.n >= min; })
            .sort(function (x, y) { return y.n - x.n; });
    }
    function allConfused(minCount) {
        var min = minCount || 2, d = loadConfuse(), out = [];
        Object.keys(d.m).forEach(function (a) {
            Object.keys(d.m[a]).forEach(function (b) {
                var n = effN(d, a, b);
                if (n >= min) out.push({ a: a, b: b, n: n });
            });
        });
        out.sort(function (x, y) { return y.n - x.n; });
        return out;
    }
    // Phân biệt đúng cặp a (từ đúng) / b (từ hay nhầm) ở bài Phân biệt: giảm 1 lần nhầm còn hiệu lực
    function easeConfusion(targetHz, wrongHz) {
        var a = hzOnly(cleanHz(targetHz)), b = hzOnly(cleanHz(wrongHz));
        var d = loadConfuse();
        if (!a || !b || !d.m[a] || !d.m[a][b] || !effN(d, a, b)) return;
        d.k = d.k || {};
        var row = d.k[a] || (d.k[a] = {});
        row[b] = (row[b] || 0) + 1;
        saveConfuse(d);
    }
    function clearConfusion(targetHz, wrongHz) {
        var a = hzOnly(cleanHz(targetHz)), b = wrongHz ? hzOnly(cleanHz(wrongHz)) : "";
        var d = loadConfuse();
        if (!d.m[a]) return;
        if (b) { delete d.m[a][b]; if (!Object.keys(d.m[a]).length) delete d.m[a]; if (d.k && d.k[a]) delete d.k[a][b]; }
        else { delete d.m[a]; if (d.k) delete d.k[a]; }
        saveConfuse(d);
    }

    // ------------------------------------------------------------------ 4. Ngữ pháp Boya nhẹ (hoc_grammar_v1)
    function loadGram() {
        var v = readJSON(GRAM_KEY, null);
        if (v && v.cards) return v;
        return { v: 1, cards: {}, day: { d: "", n: 0 } };
    }
    function scheduleGram(c, rating, preview) {
        var n = Object.assign({ ef: 2.5, iv: 0, reps: 0, lapses: 0 }, c);
        n.last = Date.now();
        if (rating === 1) {
            n.reps = 0; n.lapses = (n.lapses || 0) + 1; n.ef = Math.max(1.3, n.ef - 0.2);
            n.iv = 0; n.due = Date.now() + 10 * 60000;
            return n;
        }
        var iv, civ = n.iv || 0;
        if (rating === 2) { iv = Math.max(1, Math.round(civ * 1.2)); n.ef = Math.max(1.3, n.ef - 0.15); }
        else if (rating === 3) { iv = civ < 1 ? 1 : (n.reps <= 1 ? Math.max(3, civ + 1) : Math.round(civ * n.ef)); }
        else { iv = civ < 1 ? 3 : Math.round(Math.max(4, civ * n.ef * 1.3)); n.ef = n.ef + 0.15; }
        iv = Math.min(iv, 365);
        if (!preview) iv = fuzzIv(iv);
        n.iv = iv; n.reps = (n.reps || 0) + 1;
        n.due = startOfDay() + n.iv * DAY;
        return n;
    }
    function startedBoyaBooks() {
        var bp = readJSON("boya_learning_progress_v2", null);
        var set = {};
        if (bp && bp.lessons) {
            Object.keys(bp.lessons).forEach(function (k) {
                var m = /^([a-z]+\d)_/.exec(k);
                if (m) set[m[1].toUpperCase()] = true;
            });
        }
        return set;
    }
    function grammarDue(list, maxPerDay) {
        if (!Array.isArray(list) || !list.length) return [];
        maxPerDay = maxPerDay || 3;
        var g = loadGram(), now = Date.now(), today = dayKey();
        var doneToday = g.day && g.day.d === today ? (g.day.n || 0) : 0;
        var remainBudget = Math.max(0, maxPerDay - doneToday);
        if (!remainBudget) return [];

        var byId = {};
        list.forEach(function (x) { byId[x.id] = x; });
        var due = [];
        Object.keys(g.cards).forEach(function (id) {
            var c = g.cards[id];
            if (c && c.due <= now && byId[id]) due.push(Object.assign({}, byId[id], { card: c }));
        });
        due.sort(function (a, b) { return (a.card.due || 0) - (b.card.due || 0); });
        if (due.length >= remainBudget) return due.slice(0, remainBudget);

        // Bổ sung tối đa 2 khung ngữ pháp mới phù hợp quyển Boya đã học (hoặc chung)
        var books = startedBoyaBooks();
        var fresh = list.filter(function (x) { return !g.cards[x.id]; });
        fresh.sort(function (a, b) {
            var ba = books[a.book] ? 0 : 1, bb = books[b.book] ? 0 : 1;
            return ba - bb;
        });
        var addN = Math.min(2, remainBudget - due.length, fresh.length);
        for (var i = 0; i < addN; i++) {
            due.push(Object.assign({}, fresh[i], { card: { ef: 2.5, iv: 0, reps: 0, lapses: 0, due: now, last: 0 }, isNew: true }));
        }
        return due;
    }
    function rateGrammar(id, rating) {
        var g = loadGram(), k = dayKey();
        var old = g.cards[id] || { ef: 2.5, iv: 0, reps: 0, lapses: 0 };
        g.cards[id] = scheduleGram(old, rating, false);
        if (!g.day || g.day.d !== k) g.day = { d: k, n: 0 };
        if (rating >= 2) g.day.n++;
        writeJSON(GRAM_KEY, g);
        invalidateCache();
        return g.cards[id];
    }
    function grammarIvLabel(id, rating) {
        var g = loadGram();
        var c = g.cards[id] || { ef: 2.5, iv: 0, reps: 0, lapses: 0 };
        var n = scheduleGram(c, rating, true);
        if (n.iv === 0) return "10 phút";
        if (n.iv < 30) return n.iv + " ngày";
        if (n.iv < 365) return Math.round(n.iv / 30) + " tháng";
        return "1 năm";
    }
    function grammarStats() {
        var g = loadGram();
        var ids = Object.keys(g.cards);
        return { total: ids.length, mastered: ids.filter(function (id) { return (g.cards[id].iv || 0) >= 21; }).length };
    }

    // ------------------------------------------------------------------ 6. Boya: chia tầng từ & tạm ẩn theo quyển
    // Cài đặt nằm ở hom_nay_v1.settings (đồng bộ): boyaTier (mặc định bật), skipBooks ["tc1", …].
    // Tầng lấy từ shared/boya_tier.js (HOC_BOYA_TIER, sinh bởi tools/build_boya_tier.py):
    //   "c" cốt lõi (HSK 1–6) ôn đầy đủ · "x" mở rộng: ôn nhận diện, khoảng cách ×1,5 · "p" tên riêng: không ôn.
    // Thẻ bị ẩn vẫn giữ nguyên lịch, chỉ không được hỏi / không tính đến hạn.
    var BOYA_BOOKS = [["tc1", "Chuẩn Trung cấp 1"], ["tc2", "Chuẩn Trung cấp 2"], ["tc3", "Trung cấp 1"], ["tc4", "Trung cấp 2"],
        ["gc1", "Cao cấp 1"], ["gc2", "Cao cấp 2"], ["gc3", "Cao cấp 3"]];
    var EXT_STRETCH = 1.5;
    var tierSets = null;
    function boyaOpts() {
        var s = ((readJSON("hom_nay_v1", null) || {}).settings) || {};
        return { tier: s.boyaTier !== false, skip: Array.isArray(s.skipBooks) ? s.skipBooks : [] };
    }
    function boyaBook(id) { return String(id || "").split("_")[0]; }
    function boyaTier(id) {
        var T = window.HOC_BOYA_TIER;
        if (!T) return "";
        if (!tierSets) {
            tierSets = { x: {}, p: {} };
            ["x", "p"].forEach(function (k) {
                var m = T[k] || {};
                for (var L in m) m[L].forEach(function (n) { tierSets[k][L + "_" + n] = true; });
            });
        }
        return tierSets.p[id] ? "p" : tierSets.x[id] ? "x" : "c";
    }
    // Thẻ Boya (boya_learning / boya_tv) có bị ẩn không: quyển đang tạm ẩn, hoặc tên riêng khi bật chia tầng
    function boyaHidden(id, o) {
        o = o || boyaOpts();
        if (o.skip.length && o.skip.indexOf(boyaBook(id)) >= 0) return true;
        return o.tier && boyaTier(id) === "p";
    }
    function boyaExt(id, o) { o = o || boyaOpts(); return o.tier && boyaTier(id) === "x"; }
    // Giãn khoảng ôn của từ mở rộng khi nhớ (Nhớ/Dễ); n là thẻ vừa lập lịch xong (sửa tại chỗ)
    function boyaStretch(n, rating) {
        if (!n || rating < 3 || !(n.iv >= 1)) return n;
        n.iv = Math.min(365, Math.round(n.iv * EXT_STRETCH));
        n.due = startOfDay() + n.iv * DAY;
        return n;
    }

    window.HocSRS = {
        boya: { BOOKS: BOYA_BOOKS, opts: boyaOpts, book: boyaBook, tier: boyaTier, hidden: boyaHidden, ext: boyaExt, stretch: boyaStretch },
        fuzzIv: fuzzIv,
        invalidateCache: invalidateCache,
        allDueCounts: allDueCounts,
        dueMap: dueMap,
        markRememberedFromReading: markRememberedFromReading,
        recordConfusion: recordConfusion,
        getConfused: getConfused,
        allConfused: allConfused,
        clearConfusion: clearConfusion,
        easeConfusion: easeConfusion,
        grammarDue: grammarDue,
        rateGrammar: rateGrammar,
        grammarIvLabel: grammarIvLabel,
        grammarStats: grammarStats,
    };
})();
