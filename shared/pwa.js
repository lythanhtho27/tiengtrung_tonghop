/* ==========================================================================
   SHARED/PWA.JS — Cài thành app (Windows / Android) và học offline
   - Nạp bằng <script src="../shared/pwa.js" defer></script> trong <head>, ngay sau sync.js.
   - Chỉ chạy khi mở qua https. Mở file trực tiếp hoặc http://localhost thì không làm gì, để khi sửa mã luôn thấy
     bản mới (muốn thử ở localhost: localStorage.hoc_pwa_dev = "1").
   - Gắn manifest, đăng ký /sw.js (cách lưu file và cập nhật: xem đầu file đó).
   - Trang chủ có #pwa-box: nút cài app và tải sẵn bài đọc / truyện tranh có tiếng / ảnh / audio. Danh sách file lấy từ
     chính dữ liệu của trang; gói đã tải mà trang có thêm file thì hiện nút "Tải phần mới".
   ========================================================================== */
(function () {
    "use strict";
    var dev = false;
    try { dev = location.hostname === "localhost" && localStorage.getItem("hoc_pwa_dev") === "1"; } catch (e) {}
    if (!("serviceWorker" in navigator) || !window.caches || !(location.protocol === "https:" || dev)) return;
    var ROOT = new URL("../", document.currentScript.src).href;

    function head(tag, attrs) { var el = document.createElement(tag); for (var k in attrs) el.setAttribute(k, attrs[k]); document.head.appendChild(el); }
    head("link", { rel: "manifest", href: ROOT + "manifest.webmanifest" });
    head("link", { rel: "icon", href: ROOT + "shared/icons/icon-192.png" });
    head("link", { rel: "apple-touch-icon", href: ROOT + "shared/icons/apple-180.png" });
    var tc = document.createElement("meta"); tc.name = "theme-color"; document.head.appendChild(tc);
    function paintBar() { tc.content = getComputedStyle(document.documentElement).getPropertyValue("--ui-surface").trim() || "#ffffff"; }
    paintBar(); document.addEventListener("hoc-theme-change", paintBar);

    // Đăng ký sau khi trang tải xong để không giành băng thông
    function register() { navigator.serviceWorker.register(ROOT + "sw.js", { scope: ROOT }).catch(function (e) { console.warn("[pwa]", e); }); }
    if (document.readyState === "complete") register(); else window.addEventListener("load", register);

    // Có bản mới: chuyển trang là tự dùng; ai đang ở lâu một trang thì có nút tải lại
    navigator.serviceWorker.addEventListener("message", function (e) {
        if (!e.data || e.data.type !== "htt-updated" || document.getElementById("pwa-new")) return;
        var b = document.createElement("div");
        b.id = "pwa-new";
        b.style.cssText = "position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:99997;display:flex;gap:10px;align-items:center;padding:8px 10px 8px 16px;border-radius:12px;background:var(--ui-surface);color:var(--ui-text);border:1px solid var(--ui-border-strong);box-shadow:var(--ui-shadow-lg);font:14px var(--ui-font-sans);max-width:calc(100% - 32px)";
        b.innerHTML = '<span>✨ Đã tải bản mới của trang.</span><button type="button" style="padding:6px 12px;border:0;border-radius:8px;background:var(--ui-primary);color:var(--ui-on-primary);font:inherit;font-weight:600;cursor:pointer">Tải lại</button><button type="button" aria-label="Đóng" style="border:0;background:none;color:var(--ui-muted);font-size:18px;cursor:pointer">×</button>';
        var btn = b.querySelectorAll("button");
        btn[0].onclick = function () { location.reload(); };
        btn[1].onclick = function () { b.remove(); };
        document.body.appendChild(b);
    });

    // ---------- Khối ở trang chủ ----------
    var box = document.getElementById("pwa-box");
    if (!box) return;
    var installEvt = null;
    var standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;

    function text(path) { return fetch(ROOT + path).then(function (r) { if (!r.ok) throw new Error(path); return r.text(); }); }
    function uniq(a) { return Array.from(new Set(a)); }
    function urls(re, path, prefix) {
        return text(path).then(function (t) { return uniq(Array.from(t.matchAll(re), function (m) { return new URL(ROOT + prefix + m[1]).href; })); });
    }
    function audioOf(dir) { return function () { return urls(new RegExp('"(audio/' + dir + '/[^"]+\\.mp3)"', "g"), "boya_learning/boya_data.js", ""); }; }
    // Truyện tranh có tiếng của một cấp: chữ (.js) + tiếng (.mp3, kèm số byte để biết khi bài được thu lại) + tranh
    function storyOf(lv) {
        return function () {
            return text("hsk_truyen/truyen_index.js").then(function (t) {
                var out = [], dir = ROOT + "hsk_truyen/";
                Array.from(t.matchAll(/"(\d+-\d+)":\[[^\]]*,(\d+),(\d+)\]/g)).forEach(function (m) {
                    if (m[1].split("-")[0] !== String(lv)) return;
                    out.push(dir + "data/" + m[1] + ".js", { url: dir + "data/" + m[1] + ".mp3", size: +m[3] });
                    for (var i = 1; i <= +m[2]; i++) out.push(dir + "art/" + m[1] + "_p" + i + ".webp");
                });
                return out;
            });
        };
    }
    function artList() {
        return Promise.all([urls(/"src":"(art\/[^"]+\.webp)"/g, "boya_learning/boya_art.js", "boya_learning/"),
            urls(/"(comics\/[^"]+\.webp)"/g, "doc_them/comic_data.js", "doc_them/"), urls(/"(comics\/[^"]+\.webp)"/g, "doc_them/comic_art.js", "doc_them/")])
            .then(function (a) { return uniq([].concat.apply([], a)); });
    }
    // mb: dung lượng ước lượng để người học cân nhắc trước khi tải. keep: nhẹ và là dữ liệu chính, không cần nút Xóa
    var PACKS = [
        { id: "texts", name: "Bài đọc & truyện", mb: 6, keep: true, list: function () { return urls(/"g":"([^"]+)"/g, "doc_them/doc_index.js", "doc_them/texts/").then(function (a) { return a.map(function (u) { return u + ".js"; }); }); } },
        { id: "img", name: "Ảnh từ vựng", mb: 57, list: function () { return urls(/"([^"\/]+\.webp)"/g, "shared/vocab_img_map.js", "shared/vocab_img/"); } },
        { id: "art", name: "Tranh bài khóa Boya & Đọc thêm", mb: 27, list: artList }
    ].concat([6, 6, 16, 27, 56, 122].map(function (mb, i) {
        return { id: "story" + (i + 1), name: "Truyện tranh có tiếng HSK " + (i + 1), mb: mb, list: storyOf(i + 1) };
    }), [["Trung cap 1", "Chuẩn Trung cấp 1", 32], ["Trung cap 2", "Chuẩn Trung cấp 2", 47], ["Trung cap 3", "Trung cấp 1", 67], ["Trung cap 4", "Trung cấp 2", 60],
        ["Cao cap 1", "Cao cấp 1", 48], ["Cao cap 2", "Cao cấp 2", 60], ["Cao cap 3", "Cao cấp 3", 51]].map(function (a) {
        return { id: a[0].replace(/ /g, "_"), name: "Audio Boya " + a[1], mb: a[2], list: audioOf(a[0]) };
    }));

    // Mỗi loại file nằm ở bộ nhớ mà sw.js đọc. File .js phải nằm chung bộ nhớ với mã trang để được cập nhật cùng:
    // tải qua service worker là nó tự lưu
    function cacheOf(url) { return /\.mp3$/.test(url) ? "htt-audio" : /\.webp$/.test(url) ? "htt-img" : null; }
    function cachesFor(url) {
        var n = cacheOf(url);
        return n ? Promise.resolve([n]) : caches.keys().then(function (k) { return k.filter(function (x) { return x.indexOf("htt-core-") === 0; }); });
    }
    function getOne(url, gone) {
        var name = cacheOf(url);
        return fetch(url, name ? { cache: "no-store" } : {}).then(function (r) {
            if (r.status === 404) { gone.push(url); return; }   // dữ liệu nhắc tới file không có
            if (!r.ok) throw new Error("HTTP " + r.status);
            if (!name) return r.arrayBuffer();
            return caches.open(name).then(function (c) { return c.put(url, r); });
        });
    }
    // File còn thiếu, hoặc mp3 đã lưu khác số byte trong mục lục (bài được thu lại)
    function count(p) {
        return Promise.all([p.list(), caches.keys()]).then(function (a) {
            var items = a[0].map(function (x) { return typeof x === "string" ? { url: new URL(x).href } : { url: new URL(x.url).href, size: x.size }; });
            if (!items.length) throw new Error("danh sách trống");
            var names = a[1].filter(function (n) { return /^htt-(img|audio|core-.*)$/.test(n); });
            return Promise.all(names.map(function (n) {
                return caches.open(n).then(function (c) { return c.keys(); }).then(function (k) { return k.map(function (r) { return r.url; }); });
            })).then(function (k) {
                var have = new Set([].concat.apply([], k));
                return caches.open("htt-audio").then(function (au) {
                    return Promise.all(items.map(function (x) {
                        if (!have.has(x.url)) return false;
                        if (!x.size) return true;
                        return au.match(x.url).then(function (r) { return !!r && r.blob(); }).then(function (b) { return !!b && b.size === x.size; });
                    }));
                });
            }).then(function (ok) {
                var list = items.map(function (x) { return x.url; });
                return { list: list, missing: list.filter(function (u, i) { return !ok[i]; }) };
            });
        });
    }
    // Trả về các file dữ liệu có nhắc tới nhưng máy chủ không có (để lần sau không báo là "phần mới")
    function download(p, onStep) {
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
        return navigator.serviceWorker.ready.then(function () { return count(p); }).then(function (c) {
            var q = c.missing.slice(), done = c.list.length - q.length, stop = null, gone = [];
            function next() {
                if (stop || !q.length) return Promise.resolve();
                return getOne(q.shift(), gone).then(function () { done++; onStep(done, c.list.length); }, function (e) { stop = e; }).then(next);
            }
            onStep(done, c.list.length);
            return Promise.all([next(), next(), next(), next()]).then(function () { if (stop) throw stop; return gone; });
        });
    }
    function remove(p) {
        return count(p).then(function (c) {
            return Promise.all(c.list.map(function (u) {
                return cachesFor(u).then(function (ns) { return Promise.all(ns.map(function (n) { return caches.open(n).then(function (ca) { return ca.delete(u); }); })); });
            }));
        });
    }

    var MARK = "hoc_pwa_packs";      // gói đã tải đủ trên máy này (không đồng bộ): {id: [file máy chủ không có]}, bản cũ ghi 1
    function marks() { try { return JSON.parse(localStorage.getItem(MARK) || "{}") || {}; } catch (e) { return {}; } }
    function mark(id, v) { var m = marks(); if (v) m[id] = v; else delete m[id]; try { localStorage.setItem(MARK, JSON.stringify(m)); } catch (e) {} }

    box.innerHTML = '<style>#pwa-box .pw-inst{display:flex;gap:12px;align-items:center;flex-wrap:wrap}#pwa-box .pw-inst p{flex:1 1 240px;margin:0;font-size:14px}' +
        '#pwa-box details{margin-top:10px}#pwa-box summary{cursor:pointer;font-weight:600;font-size:14.5px}' +
        '#pwa-box .pw-row{display:flex;align-items:center;gap:10px;padding:9px 0;border-top:1px solid var(--ui-border);font-size:14px}#pwa-box .pw-row:first-of-type{margin-top:10px}' +
        '#pwa-box .pw-row span{flex:1;min-width:0}#pwa-box .pw-row small{color:var(--ui-muted);margin-left:6px}' +
        '#pwa-box button{padding:7px 14px;border-radius:9px;border:1px solid var(--ui-border-strong);background:var(--ui-surface);color:var(--ui-text);font:inherit;font-size:13.5px;font-weight:600;cursor:pointer}' +
        '#pwa-box button.pri{background:var(--ui-primary);border-color:transparent;color:var(--ui-on-primary)}#pwa-box button:disabled{opacity:.6;cursor:wait}</style>' +
        '<h2 class="section-title">Ứng dụng &amp; học offline</h2><div class="card"><div class="pw-inst"></div>' +
        '<details><summary>📥 Tải sẵn để học khi mất mạng</summary><p class="muted" style="font-size:13.5px">Trang và từ vựng đã tự lưu trên máy. Các phần nặng hơn thì tải ở đây.</p><div class="pw-list"></div></details></div>';
    box.hidden = false;

    function renderInstall() {
        var el = box.querySelector(".pw-inst");
        if (standalone) { el.innerHTML = "<p>📱 Bạn đang dùng bản ứng dụng. Khi trang có bản mới, ứng dụng tự cập nhật.</p>"; return; }
        el.innerHTML = "<p>📱 Cài thành ứng dụng: có biểu tượng riêng, mở nhanh, giữ nguyên tiến độ đang có trong trình duyệt này." +
            (installEvt ? "" : ' <span class="muted">Mở menu của trình duyệt rồi chọn “Cài đặt ứng dụng” hoặc “Thêm vào màn hình chính”.</span>') + "</p>" +
            (installEvt ? '<button type="button" class="pri">Cài ứng dụng</button>' : "");
        var b = el.querySelector("button");
        if (b) b.onclick = function () { var ev = installEvt; installEvt = null; ev.prompt(); ev.userChoice.then(renderInstall); };
    }
    window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); installEvt = e; renderInstall(); });
    window.addEventListener("appinstalled", function () {
        box.querySelector(".pw-inst").innerHTML = "<p>✅ Đã cài. Mở ứng dụng “Tiếng Trung” từ màn hình chính hoặc menu Start.</p>";
    });
    renderInstall();

    var listEl = box.querySelector(".pw-list");
    var checks = [];
    PACKS.forEach(function (p) {
        var row = document.createElement("div");
        row.className = "pw-row"; row.setAttribute("data-pack", p.id);
        listEl.appendChild(row);
        // fresh: số file trang có thêm (hoặc đổi) từ lần tải trước
        function draw(msg, fresh) {
            var on = marks()[p.id];
            row.innerHTML = "<span>" + (on ? (fresh ? "🆕 " : "✅ ") : "") + p.name + "<small>" + (msg || (fresh ? "có " + fresh + " file mới" : on ? "đã tải" : "~" + p.mb + " MB")) + "</small></span>" +
                (on && !fresh ? "" : '<button type="button" class="pw-get">' + (fresh ? "Tải phần mới" : "Tải về") + "</button>") +
                (on && !p.keep ? '<button type="button" class="pw-del">Xóa</button>' : "");
            var get = row.querySelector(".pw-get"), del = row.querySelector(".pw-del"), info = row.querySelector("small");
            function lock() { busy = true; if (get) get.disabled = true; if (del) del.disabled = true; }
            if (del) del.onclick = function () {
                lock();
                remove(p).then(function () { mark(p.id, 0); busy = false; draw(); }, function () { busy = false; draw("chưa xóa được, thử lại", fresh); });
            };
            if (get) get.onclick = function () {
                lock();
                info.textContent = "đang chuẩn bị…";
                download(p, function (d, n) { info.textContent = "đang tải " + d + "/" + n; })
                    .then(function (gone) { mark(p.id, gone); busy = false; draw(); })
                    .catch(function (e) { busy = false; draw(e && e.name === "QuotaExceededError" ? "máy hết chỗ trống" : "bị ngắt giữa chừng, bấm để tải tiếp", fresh); });
            };
        }
        var busy = false;
        checks.push(function () {
            var m = marks()[p.id];
            if (!m || busy) return;
            return count(p).then(function (c) {
                var n = c.missing.filter(function (u) { return !Array.isArray(m) || m.indexOf(u) < 0; }).length;
                if (!busy && marks()[p.id]) draw("", n);
            }).catch(function () {});               // mất mạng: để nguyên
        });
        draw();
    });
    // Mở danh sách thì lần lượt soát các gói đã tải xem có phần mới không
    box.querySelector("details").addEventListener("toggle", function () {
        if (this.open) checks.reduce(function (q, f) { return q.then(f); }, Promise.resolve());
    });
})();
