/* ==========================================================================
   SHARED/EXTRA_UI.JS — Hiển thị thông tin từ vựng bổ sung từ shared/vocab_extra.js:
   - Nhãn: Khác Hán Việt (ff), Từ ly hợp (sep), Lượng từ (mw)
   - Cụm kết hợp hay đi kèm (colloc) bấm để nghe TTS
   - Từ trái nghĩa (ant) bấm mở Họ chữ / nghe
   - Cảnh báo Chữ đa âm (poly)
   - Dựng câu hỏi điền cụm kết hợp collocQuestion(hz, pool)
   - Phân tầng tần suất isRareWord(hz, hskLevel)
   ========================================================================== */
(function () {
    "use strict";
    var HAN = /[㐀-鿿]/;
    var base = (function () {
        var s = document.currentScript && document.currentScript.src;
        return s ? s.replace(/[^/]*$/, "") : "../shared/";
    })();
    var loading = null;
    function E() { return window.HOC_EXTRA || null; }
    function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
    function cleanHz(s) {
        return String(s || "").replace(/[（(]([^）)]*)[）)](?=[一-鿿])/g, "$1").replace(/\s*[（(][^）)]*[）)]\s*/g, "").replace(/\s+/g, "").trim();
    }
    function hzOnly(s) { return Array.from(cleanHz(s)).filter(function (c) { return HAN.test(c); }).join(""); }

    var CSS = "" +
        ".he-box{display:flex;flex-direction:column;gap:6px;margin-top:8px;font-size:13px;line-height:1.45;text-align:left}" +
        ".he-tags{display:flex;flex-wrap:wrap;gap:5px}" +
        ".he-tag{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:99px;font-size:12px;font-weight:600;border:1px solid var(--ui-border,#cbd5e1);background:var(--ui-surface-2,#f1f5f9);color:var(--ui-text-2,#334155)}" +
        ".he-tag.ff{background:var(--ui-warning-soft,rgba(245,158,11,.13));border-color:rgba(217,119,6,.35);color:var(--ui-warning,#b45309)}" +
        ".he-tag.sep{background:var(--ui-primary-soft,rgba(79,70,229,.1));border-color:rgba(79,70,229,.3);color:var(--ui-primary,#4f46e5)}" +
        ".he-tag.mw{background:var(--ui-success-soft,rgba(5,150,105,.1));border-color:rgba(5,150,105,.3);color:var(--ui-success,#047857)}" +
        ".he-row{display:flex;flex-wrap:wrap;align-items:center;gap:5px;color:var(--ui-text-2,#334155)}" +
        ".he-lbl{font-size:12px;font-weight:700;color:var(--ui-muted,#64748b);margin-right:2px}" +
        ".he-pill{display:inline-flex;align-items:center;gap:3px;border:1px solid var(--ui-border-strong,#cbd5e1);background:var(--ui-surface,#fff);color:var(--ui-text,#0f172a);border-radius:8px;padding:2px 7px;font-family:var(--ui-font-cn,serif);font-size:14.5px;cursor:pointer}" +
        ".he-pill:hover{border-color:var(--ui-primary,#4f46e5)}" +
        ".he-poly{background:var(--ui-warning-soft,rgba(245,158,11,.1));border:1px solid rgba(217,119,6,.28);border-radius:10px;padding:5px 9px;font-size:12.5px}" +
        ".he-poly b.cn{font-family:var(--ui-font-cn,serif);font-size:14px}" +
        ".he-poly .py{color:var(--ui-pinyin,#0369a1);font-weight:600}" +
        ".he-sep-ex{font-size:12px;color:var(--ui-muted,#64748b)}";

    function ensureCSS() {
        if (document.getElementById("he-css")) return;
        var st = document.createElement("style");
        st.id = "he-css"; st.textContent = CSS;
        document.head.appendChild(st);
    }

    function load() {
        if (E()) return Promise.resolve(true);
        if (loading) return loading;
        loading = new Promise(function (resolve) {
            var s = document.createElement("script");
            s.src = base + "vocab_extra.js";
            s.onload = function () { resolve(!!E()); };
            s.onerror = function () { loading = null; resolve(false); };
            document.head.appendChild(s);
        });
        return loading;
    }

    function speak(t) {
        if (!t || !("speechSynthesis" in window)) return;
        try {
            speechSynthesis.cancel();
            var u = new SpeechSynthesisUtterance(t);
            u.lang = "zh-CN"; u.rate = 0.85;
            speechSynthesis.speak(u);
        } catch (e) {}
    }
    document.addEventListener("click", function (e) {
        var b = e.target && e.target.closest && e.target.closest("[data-he-say]");
        if (!b) return;
        e.preventDefault(); e.stopPropagation();
        speak(b.getAttribute("data-he-say"));
    }, true);

    function polyHTML(ch) {
        var d = E();
        if (!d || !d.poly || !d.poly[ch]) return "";
        ensureCSS();
        var list = d.poly[ch];
        return '<div class="he-poly">⚠️ <b>Đa âm:</b> ' +
            list.map(function (r) {
                return '<span class="py">' + esc(r[0]) + '</span> (' + r[1].map(function (w) { return '<b class="cn">' + esc(w) + "</b>"; }).join(", ") + ")";
            }).join(" · ") + "</div>";
    }

    function badgesHTML(rawHz, opts) {
        var d = E();
        if (!d) return "";
        opts = opts || {};
        var hz = hzOnly(rawHz);
        if (!hz) return "";
        ensureCSS();

        var compact = !!opts.compact;
        var tags = [];
        if (d.ff && d.ff[hz]) tags.push('<span class="he-tag ff" title="' + esc(d.ff[hz]) + '">⚠️ Khác Hán Việt: ' + esc(d.ff[hz]) + "</span>");
        if (d.sep && d.sep[hz]) tags.push('<span class="he-tag sep" title="' + esc(d.sep[hz]) + '">↔ Ly hợp: ' + esc(d.sep[hz]) + "</span>");
        if (d.mw && d.mw[hz]) tags.push('<span class="he-tag mw">📏 Lượng từ: ' + esc(d.mw[hz]) + "</span>");

        var rows = [];
        var col = d.colloc && d.colloc[hz];
        if (col && col.length) {
            var cShow = compact ? col.slice(0, 2) : col.slice(0, 3);
            rows.push('<div class="he-row"><span class="he-lbl">🔗 Hay đi với:</span>' +
                cShow.map(function (p) { return '<button type="button" class="he-pill" data-he-say="' + esc(p) + '" title="Nghe cụm từ">' + esc(p) + " 🔊</button>"; }).join("") +
                "</div>");
        }
        var ant = d.ant && d.ant[hz];
        if (ant && ant.length) {
            rows.push('<div class="he-row"><span class="he-lbl">⇄ Trái nghĩa:</span>' +
                ant.slice(0, 2).map(function (a) {
                    var info = window.HOC_DICT && HOC_DICT.w && HOC_DICT.w[a];
                    var tip = info ? info[0] + " · " + info[2] : a;
                    return '<span class="he-pill"' + (window.HocZizu ? ' data-zizu="' + esc(a[0]) + '"' : "") + ' title="' + esc(tip) + '">' + esc(a) +
                        (info ? ' <small style="font-family:var(--ui-font-sans,sans-serif);font-size:11px;color:var(--ui-muted,#64748b)">' + esc(String(info[2]).split(/[;,·]/)[0].slice(0, 22)) + "</small>" : "") + "</span>";
                }).join("") + "</div>");
        }
        var polyChars = [];
        var seenC = {};
        Array.from(hz).forEach(function (ch) {
            if (!seenC[ch] && d.poly && d.poly[ch]) { seenC[ch] = true; polyChars.push(ch); }
        });
        if (polyChars.length && opts.poly !== false) {
            var pLimit = compact ? 1 : 2;
            rows.push('<div class="he-poly">⚠️ <b>Chữ đa âm:</b> ' +
                polyChars.slice(0, pLimit).map(function (ch) {
                    return '<b class="cn">' + esc(ch) + "</b> → " + d.poly[ch].slice(0, 3).map(function (r) {
                        return '<span class="py">' + esc(r[0]) + "</span> (" + esc(r[1].slice(0, 2).join(", ")) + ")";
                    }).join(" · ");
                }).join("<br>") + "</div>");
        }

        if (!tags.length && !rows.length) return "";
        return '<div class="he-box">' + (tags.length ? '<div class="he-tags">' + tags.join("") + "</div>" : "") + rows.join("") + "</div>";
    }

    function sensesOf(vi) {
        return String(vi || "").toLowerCase().replace(/\(.*?\)|（.*?）/g, "").split(/[,;，；/·]/).map(function (s) { return s.trim(); }).filter(Boolean);
    }

    // Tạo câu hỏi ghép cụm collocation cho từ hz (dùng ở hom_nay)
    // pool: phương án nhiễu do trang chọn sẵn (nên là từ dễ nhầm); isPhrase(cụm) = true thì cụm đó có thật, không dùng làm nhiễu
    function collocQuestion(rawHz, pool, isPhrase) {
        var d = E();
        if (!d || !d.colloc) return null;
        var hz = hzOnly(rawHz);
        var list = d.colloc[hz];
        if (!list || !list.length) return null;
        var cands = list.filter(function (ph) {
            var idx = ph.indexOf(hz);
            return idx >= 0 && ph.length > hz.length && (idx === 0 || idx + hz.length === ph.length);
        });
        if (!cands.length) return null;
        var full = cands[Math.floor(Math.random() * cands.length)];
        var idx = full.indexOf(hz);
        var blank = "＿".repeat(Math.max(2, hz.length));
        var prompt = idx === 0 ? blank + " " + full.slice(hz.length) : full.slice(0, idx) + " " + blank;
        var partner = idx === 0 ? full.slice(hz.length) : full.slice(0, idx);

        var D = window.HOC_DICT && HOC_DICT.w;
        var targetVi = (D && D[hz] && D[hz][2]) || "";
        var ts = {};
        sensesOf(targetVi).forEach(function (s) { ts[s] = true; });

        var dist = [];
        var src = Array.isArray(pool) ? pool : [];
        for (var i = 0; i < src.length; i++) {
            var o = src[i];
            var ohz = hzOnly(o.hz || o);
            if (!ohz || ohz === hz || ohz.length !== hz.length) continue;
            var candFull = idx === 0 ? ohz + partner : partner + ohz;
            if (d.colloc[ohz] && d.colloc[ohz].indexOf(candFull) >= 0) continue;
            if (D && D[candFull]) continue; // ghép ra một từ thật khác thì bỏ
            if (isPhrase && isPhrase(candFull)) continue;
            var os = sensesOf(o.vi || (D && D[ohz] && D[ohz][2]) || "");
            if (os.some(function (s) { return ts[s]; })) continue;
            if (dist.indexOf(ohz) < 0) dist.push(ohz);
        }
        if (dist.length < 3) return null;
        // Xáo trộn chọn 3 phương án nhiễu
        for (var j = dist.length - 1; j > 0; j--) {
            var r = Math.floor(Math.random() * (j + 1));
            var tmp = dist[j]; dist[j] = dist[r]; dist[r] = tmp;
        }
        var opts = [hz, dist[0], dist[1], dist[2]];
        for (var k = opts.length - 1; k > 0; k--) {
            var r2 = Math.floor(Math.random() * (k + 1));
            var t2 = opts[k]; opts[k] = opts[r2]; opts[r2] = t2;
        }
        return { prompt: prompt, full: full, right: hz, opts: opts, partner: partner };
    }

    function isRareWord(rawHz, hskLevel) {
        var d = E();
        if (!d || !d.freq) return false;
        var lv = +hskLevel || 0;
        if (lv < 5) return false;
        var hz = hzOnly(rawHz);
        return !d.freq[hz];
    }

    window.HocExtra = {
        load: load,
        ready: function () { return !!E(); },
        badgesHTML: badgesHTML,
        polyHTML: polyHTML,
        collocQuestion: collocQuestion,
        isRareWord: isRareWord,
    };
})();
