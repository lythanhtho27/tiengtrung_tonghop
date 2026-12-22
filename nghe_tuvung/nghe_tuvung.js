/* ==========================================================================
   NGHE_TUVUNG.JS — Trình phát nghe từ vựng HSK đồng bộ + tra từ
   - Chạy thuần tĩnh (tương thích file://), đọc dữ liệu từ window.NGHE_TUVUNG_DATA
   - Tiến độ lưu ở localStorage key "nghe_tuvung_v1" (đồng bộ qua shared/sync.js)
   ========================================================================== */
(function () {
    "use strict";

    var STORE_KEY = "nghe_tuvung_v1";
    var DEF_STATE = {
        done: {},
        pos: {},
        settings: { rate: 1, showHz: true, showPy: true, showVi: true, lookup: false },
    };

    var S = loadState();
    var DATA = window.NGHE_TUVUNG_DATA || { episodes: [] };
    var EPISODES = Array.isArray(DATA.episodes) ? DATA.episodes : [];

    var filter = { lv: 0, mode: "all", q: "" };
    var curEp = null;
    var curCueIdx = -1;
    var loopCue = false;
    var loopEp = false;
    var sleepTimer = null;
    var sleepEndAt = 0;
    var sleepTick = null;

    var $ = function (id) { return document.getElementById(id); };
    var audio = $("audio-el");

    function loadState() {
        try {
            var raw = localStorage.getItem(STORE_KEY);
            if (raw) {
                var o = JSON.parse(raw);
                return Object.assign(JSON.parse(JSON.stringify(DEF_STATE)), o, {
                    settings: Object.assign({}, DEF_STATE.settings, o.settings || {}),
                });
            }
        } catch (e) {}
        return JSON.parse(JSON.stringify(DEF_STATE));
    }

    function saveState() {
        try {
            localStorage.setItem(STORE_KEY, JSON.stringify(S));
        } catch (e) {}
        if (window.HocProgress) {
            var doneN = Object.keys(S.done || {}).length;
            HocProgress.save("nghe_tuvung", {
                learned: doneN,
                next: curEp ? curEp.title : (EPISODES[0] ? EPISODES[0].title : ""),
                nextUrl: curEp ? ("nghe_tuvung/nghe_tuvung.html?id=" + encodeURIComponent(curEp.id)) : "nghe_tuvung/nghe_tuvung.html",
            });
        }
    }

    function esc(s) {
        return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
        });
    }

    function fmtTime(sec) {
        sec = Math.max(0, Math.floor(sec || 0));
        var m = Math.floor(sec / 60), s = sec % 60;
        return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
    }

    function modeLabel(mode) {
        return mode === "podcast" ? "🎙️ Podcast" : "⚡ Phản xạ";
    }

    function secTitle(sec) {
        var map = {
            intro: "Mở đầu",
            learn: "Phần 1 · Nạp từ & câu ví dụ",
            recall: "Phần 2 · Ôn ngược Việt → Trung",
            dialog_slow: "Phần 1 · Hội thoại chậm (0.85x)",
            vocab_breakdown: "Phần 2 · Giải thích từ vựng",
            dialog_normal: "Phần 3 · Hội thoại tốc độ chuẩn",
            outro: "Kết thúc",
        };
        return map[sec] || sec;
    }

    function spkLabel(spk) {
        if (spk === "f") return { txt: "👩 Nữ", cls: "f" };
        if (spk === "m") return { txt: "👨 Nam", cls: "m" };
        return { txt: "🇻🇳 Việt", cls: "vi" };
    }

    function filteredEpisodes() {
        var q = filter.q.trim().toLowerCase();
        return EPISODES.filter(function (ep) {
            if (filter.lv && Number(ep.level) !== filter.lv) return false;
            if (filter.mode !== "all" && ep.mode !== filter.mode) return false;
            if (!q) return true;
            if ((ep.title || "").toLowerCase().indexOf(q) >= 0) return true;
            return (ep.words || []).some(function (w) {
                return (w.hz || "").indexOf(q) >= 0
                    || (w.py || "").toLowerCase().indexOf(q) >= 0
                    || (w.vi || "").toLowerCase().indexOf(q) >= 0;
            });
        });
    }

    function renderSidebar() {
        var list = filteredEpisodes();
        $("ep-count").textContent = list.length + " tập";
        if (!list.length) {
            $("ep-list").innerHTML = '<p class="muted" style="font-size:13px;padding:8px 4px">Chưa có tập nào khớp bộ lọc.</p>';
            return;
        }
        $("ep-list").innerHTML = list.map(function (ep) {
            var active = curEp && curEp.id === ep.id;
            var done = !!(S.done && S.done[ep.id]);
            return '<button class="ep-item' + (active ? " active" : "") + '" data-ep="' + esc(ep.id) + '" type="button">' +
                '<div class="ep-item-top">' +
                '<span class="badge">HSK ' + ep.level + '</span>' +
                '<span>' + modeLabel(ep.mode) + '</span>' +
                (done ? '<span class="ep-done">✓ Đã nghe</span>' : "") +
                '</div>' +
                '<div class="ep-item-title">' + esc(ep.title) + '</div>' +
                '<div class="ep-item-sub"><span>' + (ep.words ? ep.words.length : 0) + ' từ</span><span>⏱ ' + fmtTime((ep.duration_ms || 0) / 1000) + '</span></div>' +
                '</button>';
        }).join("");
    }

    function renderCues() {
        if (!curEp) return;
        var listEl = $("cue-list");
        var lastSec = null;
        var html = [];
        var useLookup = !!S.settings.lookup && window.HocLookup;

        curEp.cues.forEach(function (c, idx) {
            if (c.sec && c.sec !== lastSec) {
                lastSec = c.sec;
                html.push('<div class="sec-div">' + esc(secTitle(c.sec)) + '</div>');
            }
            var sp = spkLabel(c.spk);
            var zhHtml = "";
            if (c.zh) {
                if (useLookup) {
                    zhHtml = '<div class="cue-zh" data-lk-text="' + esc(c.zh) + '">' + HocLookup.rubyHTML(c.zh) + '</div>';
                } else {
                    zhHtml = '<div class="cue-zh">' + esc(c.zh) + '</div>';
                }
            }
            html.push(
                '<div class="cue" data-idx="' + idx + '">' +
                '<div class="cue-left"><span class="cue-ts">' + fmtTime(c.t0 / 1000) + '</span><span class="cue-spk ' + sp.cls + '">' + sp.txt + '</span></div>' +
                '<div class="cue-body">' +
                zhHtml +
                (c.py && !useLookup ? '<div class="cue-py">' + esc(c.py) + '</div>' : "") +
                (c.vi ? '<div class="cue-vi">' + esc(c.vi) + '</div>' : "") +
                '</div></div>'
            );
        });
        listEl.innerHTML = html.join("");
        applyViewToggles();
        if (useLookup) {
            HocLookup.loadDict("../shared/dict_vi.js").then(function () {
                if (curEp && S.settings.lookup) renderCuesLookupOnly();
            });
        }
    }

    function renderCuesLookupOnly() {
        var listEl = $("cue-list");
        if (!window.HocLookup) return;
        HocLookup.attach(listEl, {
            enabled: function () { return !!S.settings.lookup; },
            getSrc: function () { return curEp ? curEp.title : "Nghe từ vựng HSK"; },
            speak: function (txt) {
                if (window.HocTTS) HocTTS.speak(txt);
            },
            getSentenceVi: function (paraEl) {
                var cueEl = paraEl.closest(".cue");
                if (!cueEl || !curEp) return "";
                var c = curEp.cues[+cueEl.dataset.idx];
                return c ? (c.vi || "") : "";
            },
        });
    }

    function applyViewToggles() {
        var cc = $("cue-list");
        cc.classList.toggle("hide-hz", !S.settings.showHz);
        cc.classList.toggle("hide-py", !S.settings.showPy);
        cc.classList.toggle("hide-vi", !S.settings.showVi);
    }

    function updateDoneBtn() {
        if (!curEp) return;
        var done = !!(S.done && S.done[curEp.id]);
        var btn = $("btn-mark-done");
        btn.textContent = done ? "✓ Đã nghe xong (bấm để bỏ)" : "✓ Đánh dấu đã nghe";
        btn.classList.toggle("done", done);
    }

    function selectEpisode(ep, autoplay) {
        if (!ep) {
            $("empty-state").hidden = false;
            $("ep-active").hidden = true;
            return;
        }
        curEp = ep;
        curCueIdx = -1;
        $("empty-state").hidden = true;
        $("ep-active").hidden = false;

        $("ep-badge-lv").textContent = "HSK " + ep.level;
        $("ep-badge-mode").textContent = modeLabel(ep.mode);
        $("ep-meta").textContent = (ep.words ? ep.words.length : 0) + " từ · " + fmtTime((ep.duration_ms || 0) / 1000);
        $("ep-title").textContent = ep.title;
        if (ep.scene_vi) {
            $("ep-scene").hidden = false;
            $("ep-scene").textContent = ep.scene_vi;
        } else {
            $("ep-scene").hidden = true;
        }

        $("dl-mp3").href = "../" + ep.mp3;
        $("dl-lrc").href = "../" + ep.lrc;
        updateDoneBtn();

        $("words-n").textContent = String((ep.words || []).length);
        $("word-chips").innerHTML = (ep.words || []).map(function (w) {
            return '<button class="w-chip" data-w="' + esc(w.hz) + '" type="button" title="' + esc(w.vi_spoken || w.vi) + '">' +
                '<b>' + esc(w.hz) + '</b><small>' + esc(w.py) + '</small></button>';
        }).join("");

        audio.src = "../" + ep.mp3;
        audio.playbackRate = Number(S.settings.rate) || 1;
        $("t-dur").textContent = fmtTime((ep.duration_ms || 0) / 1000);

        renderCues();
        if (S.settings.lookup) renderCuesLookupOnly();
        renderSidebar();

        var savedPos = (S.pos && S.pos[ep.id]) || 0;
        audio.addEventListener("loadedmetadata", function onMeta() {
            audio.removeEventListener("loadedmetadata", onMeta);
            if (savedPos > 2 && savedPos < (audio.duration || 0) - 3) {
                audio.currentTime = savedPos;
            }
            $("t-dur").textContent = fmtTime(audio.duration || (ep.duration_ms || 0) / 1000);
            syncActiveCue();
        });

        if (autoplay) audio.play().catch(function () {});
        saveState();
    }

    function jumpToMs(ms, playNow) {
        if (!curEp) return;
        audio.currentTime = Math.max(0, ms / 1000);
        syncActiveCue();
        if (playNow !== false) audio.play().catch(function () {});
    }

    function findCueIndex(ms) {
        if (!curEp || !curEp.cues.length) return -1;
        var cues = curEp.cues;
        for (var i = cues.length - 1; i >= 0; i--) {
            if (ms >= cues[i].t0) return i;
        }
        return 0;
    }

    function syncActiveCue() {
        if (!curEp) return;
        var ms = (audio.currentTime || 0) * 1000;
        if (loopCue && curCueIdx >= 0 && curCueIdx < curEp.cues.length) {
            var cc = curEp.cues[curCueIdx];
            if (ms >= cc.t1 - 60) {
                audio.currentTime = cc.t0 / 1000;
                return;
            }
        }
        var idx = findCueIndex(ms);
        if (idx !== curCueIdx) {
            curCueIdx = idx;
            var prev = $("cue-list").querySelector(".cue.active");
            if (prev) prev.classList.remove("active");
            var el = $("cue-list").querySelector('.cue[data-idx="' + idx + '"]');
            if (el) {
                el.classList.add("active");
                el.scrollIntoView({ behavior: "smooth", block: "center" });
            }
            var activeWord = (idx >= 0 && curEp.cues[idx]) ? curEp.cues[idx].w : "";
            document.querySelectorAll(".w-chip.active").forEach(function (c) { c.classList.remove("active"); });
            if (activeWord) {
                var wc = $("word-chips").querySelector('.w-chip[data-w="' + CSS.escape(activeWord) + '"]');
                if (wc) wc.classList.add("active");
            }
        }
        var dur = audio.duration || (curEp.duration_ms || 0) / 1000;
        $("t-cur").textContent = fmtTime(audio.currentTime);
        if (dur > 0) {
            $("seek-bar").value = String(Math.round((audio.currentTime / dur) * 1000));
        }
    }

    // ---------- Sự kiện ----------
    $("ep-search").addEventListener("input", function (e) {
        filter.q = e.target.value || "";
        renderSidebar();
    });
    $("filter-mode").addEventListener("click", function (e) {
        var b = e.target.closest("[data-mode]");
        if (!b) return;
        filter.mode = b.dataset.mode;
        $("filter-mode").querySelectorAll(".pill").forEach(function (x) { x.classList.toggle("active", x === b); });
        renderSidebar();
    });
    $("filter-lv").addEventListener("click", function (e) {
        var b = e.target.closest("[data-lv]");
        if (!b) return;
        filter.lv = Number(b.dataset.lv) || 0;
        $("filter-lv").querySelectorAll(".pill").forEach(function (x) { x.classList.toggle("active", x === b); });
        renderSidebar();
    });
    $("ep-list").addEventListener("click", function (e) {
        var b = e.target.closest("[data-ep]");
        if (!b) return;
        var ep = EPISODES.find(function (x) { return x.id === b.dataset.ep; });
        if (ep) selectEpisode(ep, false);
    });

    $("word-chips").addEventListener("click", function (e) {
        var b = e.target.closest("[data-w]");
        if (!b || !curEp) return;
        var w = b.dataset.w;
        var idx = curEp.cues.findIndex(function (c) { return c.w === w; });
        if (idx >= 0) jumpToMs(curEp.cues[idx].t0, true);
    });

    $("cue-list").addEventListener("click", function (e) {
        if (S.settings.lookup && e.target.closest(".lk-c")) return; // để HocLookup xử lý tra từ
        var row = e.target.closest(".cue");
        if (!row || !curEp) return;
        var c = curEp.cues[+row.dataset.idx];
        if (c) jumpToMs(c.t0, true);
    });

    $("btn-play").addEventListener("click", function () {
        if (!curEp) return;
        if (audio.paused) audio.play().catch(function () {});
        else audio.pause();
    });
    $("btn-rew").addEventListener("click", function () {
        audio.currentTime = Math.max(0, (audio.currentTime || 0) - 5);
        syncActiveCue();
    });
    $("btn-fwd").addEventListener("click", function () {
        var dur = audio.duration || 0;
        audio.currentTime = Math.min(dur || 99999, (audio.currentTime || 0) + 5);
        syncActiveCue();
    });
    $("btn-prev").addEventListener("click", function () {
        if (!curEp || !curEp.cues.length) return;
        var i = Math.max(0, (curCueIdx >= 0 ? curCueIdx : 0) - 1);
        jumpToMs(curEp.cues[i].t0, true);
    });
    $("btn-next").addEventListener("click", function () {
        if (!curEp || !curEp.cues.length) return;
        var i = Math.min(curEp.cues.length - 1, (curCueIdx >= 0 ? curCueIdx : 0) + 1);
        jumpToMs(curEp.cues[i].t0, true);
    });
    $("seek-bar").addEventListener("input", function (e) {
        var dur = audio.duration || (curEp ? curEp.duration_ms / 1000 : 0);
        if (dur > 0) {
            audio.currentTime = (Number(e.target.value) / 1000) * dur;
            syncActiveCue();
        }
    });

    $("sel-rate").value = String(S.settings.rate || 1);
    $("sel-rate").addEventListener("change", function (e) {
        var r = Number(e.target.value) || 1;
        S.settings.rate = r;
        audio.playbackRate = r;
        saveState();
    });

    $("btn-loop-cue").addEventListener("click", function () {
        loopCue = !loopCue;
        $("btn-loop-cue").classList.toggle("active", loopCue);
    });
    $("btn-loop-ep").addEventListener("click", function () {
        loopEp = !loopEp;
        audio.loop = loopEp;
        $("btn-loop-ep").classList.toggle("active", loopEp);
    });

    $("sel-sleep").addEventListener("change", function (e) {
        var mins = Number(e.target.value) || 0;
        if (sleepTimer) { clearTimeout(sleepTimer); sleepTimer = null; }
        if (sleepTick) { clearInterval(sleepTick); sleepTick = null; }
        if (!mins) {
            $("sleep-left").hidden = true;
            return;
        }
        sleepEndAt = Date.now() + mins * 60000;
        $("sleep-left").hidden = false;
        var upd = function () {
            var left = Math.max(0, Math.ceil((sleepEndAt - Date.now()) / 1000));
            $("sleep-left").textContent = "còn " + fmtTime(left);
        };
        upd();
        sleepTick = setInterval(upd, 1000);
        sleepTimer = setTimeout(function () {
            audio.pause();
            $("sel-sleep").value = "0";
            $("sleep-left").hidden = true;
            if (sleepTick) clearInterval(sleepTick);
        }, mins * 60000);
    });

    $("tog-hz").checked = !!S.settings.showHz;
    $("tog-py").checked = !!S.settings.showPy;
    $("tog-vi").checked = !!S.settings.showVi;
    $("tog-lookup").checked = !!S.settings.lookup;

    $("tog-hz").addEventListener("change", function (e) { S.settings.showHz = e.target.checked; applyViewToggles(); saveState(); });
    $("tog-py").addEventListener("change", function (e) { S.settings.showPy = e.target.checked; applyViewToggles(); saveState(); });
    $("tog-vi").addEventListener("change", function (e) { S.settings.showVi = e.target.checked; applyViewToggles(); saveState(); });
    $("tog-lookup").addEventListener("change", function (e) {
        S.settings.lookup = e.target.checked;
        saveState();
        renderCues();
        if (S.settings.lookup) renderCuesLookupOnly();
        else if (window.HocLookup) HocLookup.close();
    });

    $("btn-mark-done").addEventListener("click", function () {
        if (!curEp) return;
        S.done = S.done || {};
        if (S.done[curEp.id]) {
            delete S.done[curEp.id];
        } else {
            S.done[curEp.id] = { at: Date.now(), plays: 1 };
        }
        updateDoneBtn();
        renderSidebar();
        saveState();
    });

    audio.addEventListener("play", function () { $("btn-play").textContent = "⏸ Tạm dừng"; });
    audio.addEventListener("pause", function () {
        $("btn-play").textContent = "▶ Phát";
        if (curEp) {
            S.pos = S.pos || {};
            S.pos[curEp.id] = Math.floor(audio.currentTime || 0);
            saveState();
        }
    });
    audio.addEventListener("timeupdate", syncActiveCue);
    audio.addEventListener("ended", function () {
        $("btn-play").textContent = "▶ Phát";
        if (curEp && !loopEp) {
            S.done = S.done || {};
            var prev = S.done[curEp.id];
            S.done[curEp.id] = { at: Date.now(), plays: (prev ? prev.plays : 0) + 1 };
            S.pos[curEp.id] = 0;
            updateDoneBtn();
            renderSidebar();
            saveState();
        }
    });

    // Phím tắt tiện lợi
    document.addEventListener("keydown", function (e) {
        if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
        if (!curEp) return;
        if (e.code === "Space") {
            e.preventDefault();
            $("btn-play").click();
        } else if (e.code === "ArrowLeft") {
            e.preventDefault();
            $("btn-rew").click();
        } else if (e.code === "ArrowRight") {
            e.preventDefault();
            $("btn-fwd").click();
        } else if (e.key === "r" || e.key === "R") {
            e.preventDefault();
            if (curCueIdx >= 0 && curEp.cues[curCueIdx]) jumpToMs(curEp.cues[curCueIdx].t0, true);
        }
    });

    // Mở tập theo URL ?id=... hoặc ?level=4&unit=1&mode=...
    function init() {
        var params = new URLSearchParams(window.location.search);
        var qId = params.get("id");
        var qLv = Number(params.get("level")) || 0;
        var qUn = Number(params.get("unit")) || 0;
        var qMode = params.get("mode") || "";

        if (qLv) {
            filter.lv = qLv;
            $("filter-lv").querySelectorAll(".pill").forEach(function (x) {
                x.classList.toggle("active", Number(x.dataset.lv) === qLv);
            });
        }

        renderSidebar();
        var initial = null;
        if (qId) initial = EPISODES.find(function (e) { return e.id === qId; });
        if (!initial && qLv && qUn) {
            initial = EPISODES.find(function (e) {
                return Number(e.level) === qLv && Number(e.unit) === qUn && (!qMode || e.mode === qMode);
            });
        }
        if (!initial) initial = filteredEpisodes()[0] || EPISODES[0] || null;
        selectEpisode(initial, false);
    }

    init();
})();
