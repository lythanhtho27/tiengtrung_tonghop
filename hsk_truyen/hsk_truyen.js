/* Truyện tranh có tiếng cho từng bài lộ trình HSK (thứ tự 5 → 6 → 4 → 1 → 2 → 3).
   Dữ liệu data/<cấp>-<bài>.js + .mp3 do tools/story_audio/gen_story_audio.py sinh:
   {t, tv, dur, s: [{zh, vi, py, p, a, b, g: [[người nói, từ, đến]], t: [[vị trí chữ, giây]]}], pn: [[ảnh, câu đầu, nhãn]]}
   Trang này không ghi SRS; học từ thật sự ở hsk_lotrinh (?level=N&unit=M). */
(function () {
    "use strict";
    const KEY = "hsk_truyen_v1", ORDER = [5, 6, 4, 1, 2, 3], UNIT_SIZE = { 1: 10, 2: 10, 3: 10, 4: 15, 5: 20, 6: 20 };
    const STEPS = [
        { ic: "🎧", name: "Xem & nghe", tip: "Chưa hiện chữ. Nhìn tranh, nghe giọng và đoán chuyện gì xảy ra." },
        { ic: "🎤", name: "Chạy theo chữ", tip: "Chữ sáng theo giọng đọc. Chạm vào chữ để dừng và tra từ." },
        { ic: "🗣️", name: "Nhại theo", tip: "Sau mỗi câu có khoảng nghỉ, hãy nói lại câu đó thành tiếng." },
        { ic: "🧠", name: "Nghe & kiểm tra", tip: "Nghe từng câu không có chữ, rồi chọn nghĩa của từ trong câu." }
    ];
    const IDX = window.HSK_TRUYEN_INDEX || {}, $ = id => document.getElementById(id), app = $("app");
    const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const S = Object.assign({ settings: {}, done: {} }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })());
    S.settings = Object.assign({ py: true, vi: false, spd: 0.9, gap: 1 }, S.settings);
    const SPEEDS = [0.6, 0.7, 0.8, 0.9, 1, 1.2], GAPS = [0, 1, 2, 3];     // tốc độ đọc · giây nghỉ thêm sau mỗi câu (lượt 1, 2)
    const save = () => localStorage.setItem(KEY, JSON.stringify(S));
    const lvOf = k => +k.split("-")[0], unOf = k => +k.split("-")[1];
    const KEYS = Object.keys(IDX).sort((a, b) => ORDER.indexOf(lvOf(a)) - ORDER.indexOf(lvOf(b)) || unOf(a) - unOf(b));
    const audio = new Audio();
    audio.preload = "auto";
    let P = null;       // phiên đang mở: {key, d, words, step, i (câu), wait, raf}

    const clean = hz => hz.replace(/[（(][^）)]*[）)]/g, "").trim();
    function wordsOf(key) {
        const lv = lvOf(key), n = UNIT_SIZE[lv], all = (window.HSK_VOCAB || []).filter(w => w[0] === lv);
        let to = (unOf(key) + 1) * n;
        if (all.length - to < n / 2) to = all.length;       // hsk_lotrinh gộp bài cuối quá ngắn vào bài trước
        return all.slice(unOf(key) * n, to)
            .map(w => ({ hz: clean(w[1]), py: w[2], vi: w[3] }));
    }
    const time = s => Math.floor(s / 60) + ":" + String(Math.round(s % 60)).padStart(2, "0");

    // ------------------------------------------------------------ Danh sách
    function renderList() {
        stop(); P = null;
        $("back").textContent = "← Trang chủ"; $("back").href = "../index.html";
        $("top-title").textContent = "🎬 Truyện tranh có tiếng";
        const next = KEYS.find(k => !(S.done[k] && S.done[k].st >= 4));
        app.innerHTML = `<p class="lead">Mỗi bài từ vựng HSK là một truyện ngắn dùng đủ từ của bài, mỗi nhân vật một giọng. Học theo 4 lượt: nghe đoán → chạy theo chữ → nhại → kiểm tra.</p>
            ${next ? `<a class="btn main" href="?u=${next}">▶ Học tiếp: HSK ${lvOf(next)} · Bài ${unOf(next) + 1} · ${esc(IDX[next][1])}</a>` : ""}
            ${ORDER.map(lv => {
                const ks = KEYS.filter(k => lvOf(k) === lv);
                return ks.length ? `<h2 style="--lv:var(--ui-hsk-${lv})">HSK ${lv} <small>${ks.length} bài có tiếng</small></h2><div class="cards">${ks.map(k => {
                    const x = IDX[k], st = (S.done[k] || {}).st || 0;
                    return `<a class="card" href="?u=${k}">${x[3] ? `<img src="art/${esc(x[3])}.webp" alt="" loading="lazy">` : `<span class="noimg">🎧</span>`}
                        <span class="c-b"><small>Bài ${unOf(k) + 1} · ${time(x[2])}</small><b class="hz">${esc(x[0])}</b><span>${esc(x[1])}</span>
                        <span class="dots" aria-label="Đã xong ${st}/4 lượt">${STEPS.map((_, i) => `<i class="${i < st ? "on" : ""}"></i>`).join("")}</span></span></a>`;
                }).join("")}</div>` : "";
            }).join("") || "<p>Chưa có truyện nào.</p>"}`;
    }

    // ------------------------------------------------------------ Trình phát
    function open(key) {
        app.innerHTML = `<p class="lead">Đang mở truyện…</p>`;
        const sc = document.createElement("script");
        sc.src = `data/${key}.js`;
        sc.onerror = () => { app.innerHTML = `<p class="lead">Không mở được truyện này.</p>`; };
        sc.onload = () => {
            P = { key, d: window.HSK_TRUYEN[key], words: wordsOf(key), step: Math.min((S.done[key] || {}).st || 0, 3), i: 0, last: -1 };
            audio.src = `data/${key}.mp3`;
            $("back").textContent = "← Danh sách"; $("back").href = "hsk_truyen.html";
            $("top-title").textContent = `HSK ${lvOf(key)} · Bài ${unOf(key) + 1}`;
            renderPlayer();
        };
        document.head.appendChild(sc);
    }
    // Từ của bài trong câu: khớp dài nhất trước. Trả về mảng: chỉ số từ của từng chữ (-1 nếu không thuộc từ nào)
    function marks(zh) {
        const m = Array(zh.length).fill(-1), ws = [].concat(...P.words.map((w, i) => w.hz.split("/").map(f => [f, i]))).filter(w => w[0]).sort((a, b) => b[0].length - a[0].length);
        for (let i = 0; i < zh.length;) {
            const x = ws.find(w => zh.startsWith(w[0], i));
            if (x) m.fill(x[1], i, i + x[0].length);
            i += x ? x[0].length : 1;
        }
        return m;
    }
    function sentHTML(s) {
        const m = marks(s.zh);
        return Array.from(s.zh).map((c, i) => /[㐀-鿿]/.test(c) ? `<span class="lk-c${m[i] >= 0 ? " w" : ""}" data-i="${i}">${c}</span>` : esc(c)).join("");
    }
    const pick = (k, label, list, txt) => `<div class="pk"><span>${label}</span>${list.map(v => `<button type="button" data-set="${k}" data-v="${v}" class="${S.settings[k] === v ? "on" : ""}">${txt(v)}</button>`).join("")}</div>`;
    function renderPlayer() {
        const d = P.d, st = P.step, pics = d.pn;
        document.body.dataset.step = st;
        app.innerHTML = `<h1><span class="hz">${esc(d.t)}</span> <small>${esc(d.tv)}</small></h1>
            <nav class="steps">${STEPS.map((x, i) => `<button type="button" data-step="${i}" class="${i === st ? "on" : ""} ${i < ((S.done[P.key] || {}).st || 0) ? "ok" : ""}"><span>${x.ic}</span>${x.name}</button>`).join("")}</nav>
            <p class="tip">${STEPS[st].tip}</p>
            <section class="stage"><div class="pic">${pics.map((p, i) => `<img src="art/${esc(p[0])}.webp" data-p="${i}" alt="${esc(p[2])}">`).join("") || `<div class="nopic">🎧</div>`}<span class="who" id="who" hidden></span></div>
                <div class="cap" id="cap" aria-live="off"></div></section>
            <div id="quiz"></div>
            <div class="ctl">
                <button type="button" data-a="prev" title="Câu trước (←)">⏮</button>
                <button type="button" data-a="rep" title="Nghe lại câu này (R)">🔁</button>
                <button type="button" data-a="play" class="big" id="play" title="Phát / dừng (phím cách)">▶</button>
                <button type="button" data-a="next" title="Câu sau (→)">⏭</button>
                <button type="button" data-a="py" class="tx ${S.settings.py ? "on" : ""}">Pinyin</button>
                <button type="button" data-a="vi" class="tx ${S.settings.vi ? "on" : ""}">Dịch</button>
            </div>
            <div class="pace">${pick("spd", "🐢 Tốc độ", SPEEDS, v => v + "×")}${st < 2 ? pick("gap", "⏸ Nghỉ giữa câu", GAPS, v => v ? v + "s" : "Không") : ""}</div>
            <div class="bar" id="bar"><i></i></div>
            <ol class="script">${d.s.map((s, i) => `<li data-s="${i}"><button type="button" class="go" data-go="${i}" aria-label="Nghe từ câu ${i + 1}">▶</button><div><div class="zh" data-lk-text="${esc(s.zh)}" data-vi="${esc(s.vi)}">${sentHTML(s)}</div><div class="py">${esc(s.py)}</div><div class="vi">${esc(s.vi)}</div></div></li>`).join("")}</ol>`;
        document.body.classList.toggle("py-on", S.settings.py);
        document.body.classList.toggle("vi-on", S.settings.vi);
        P.last = -1; P.quiz = null;
        if (st === 3) startQuiz(); else { P.i = 0; show(0); }
    }
    function show(i) {
        const s = P.d.s[i];
        P.i = i;
        if (P.last === i) return;
        P.last = i;
        let k = 0;
        P.d.pn.forEach((p, n) => { if (p[1] <= i) k = n; });
        app.querySelectorAll(".pic img").forEach(im => im.classList.toggle("on", +im.dataset.p === k));
        const hide = P.step === 0 || (P.step === 3 && !(P.quiz && P.quiz.shown));
        $("cap").innerHTML = hide ? `<div class="hid">${"●".repeat(3)}</div><div class="vi">${esc(s.vi)}</div>`
            : `<div class="zh" data-lk-text="${esc(s.zh)}" data-vi="${esc(s.vi)}">${sentHTML(s)}</div><div class="py">${esc(s.py)}</div><div class="vi">${esc(s.vi)}</div>`;
        app.querySelectorAll(".script .sung, .script .cur").forEach(c => c.classList.remove("sung", "cur"));
        app.querySelectorAll(".script li").forEach((li, n) => li.classList.toggle("now", n === i));
    }
    function paint(t) {
        const s = P.d.s[P.i];
        let at = -1;
        for (const x of s.t) if (x[1] <= t + 0.03) at = x[0]; else break;
        app.querySelectorAll("#cap .lk-c, .script li.now .lk-c").forEach(c => {
            const n = +c.dataset.i;
            c.classList.toggle("sung", n < at); c.classList.toggle("cur", n === at);
        });
        const g = s.g.find(x => at >= x[1] && at < x[2]), w = $("who");
        w.hidden = !(g && g[0]); if (g) w.textContent = "💬 " + g[0];
        $("bar").firstElementChild.style.width = Math.min(100, t / P.d.dur * 100) + "%";
    }
    function tick() {
        if (!P || audio.paused) return;
        const t = audio.currentTime, ss = P.d.s;
        if (P.until != null && t >= P.until) { audio.pause(); audio.currentTime = P.until; const f = P.onEnd; P.until = P.onEnd = null; drawPlay(); if (f) f(); return; }
        // Nghỉ thêm sau mỗi câu để kịp nghĩ (chỉ khi phát liền mạch)
        if (P.until == null && S.settings.gap && P.gapped !== P.i && P.i + 1 < ss.length && t >= ss[P.i].b + 0.1 && t < ss[P.i + 1].a) {
            P.gapped = P.i; paint(t); audio.pause();
            P.wait = setTimeout(() => { P.wait = null; resume(); }, S.settings.gap * 1000);
            drawPlay(); return;
        }
        if (P.until == null) { let i = P.i; while (i + 1 < ss.length && t >= ss[i + 1].a - 0.05) i++; if (i !== P.i) show(i); }
        paint(t);
        P.raf = requestAnimationFrame(tick);
    }
    function drawPlay() { const b = $("play"); if (b) b.textContent = audio.paused && !P.wait ? "▶" : "⏸"; }
    function stop() {
        audio.pause();
        if (P) { clearTimeout(P.wait); P.wait = null; P.until = P.onEnd = null; cancelAnimationFrame(P.raf); const c = $("cap"); if (c) c.classList.remove("turn"); drawPlay(); }
    }
    function resume() {
        audio.playbackRate = S.settings.spd;
        const p = audio.play();
        if (p) p.then(() => { drawPlay(); cancelAnimationFrame(P.raf); tick(); }).catch(() => drawPlay());
    }
    // Phát từ giây t; until = dừng ở giây này rồi gọi onEnd
    function playFrom(t, until, onEnd) {
        stop();
        P.until = until == null ? null : until; P.onEnd = onEnd || null;
        P.gapped = -1;
        audio.currentTime = t; resume();
    }
    function sayOne(i, onEnd) { show(i); playFrom(Math.max(0, P.d.s[i].a - 0.05), P.d.s[i].b + 0.12, onEnd); }
    // Nhại theo: đọc câu i → nghỉ đủ để nói lại → câu kế
    function shadow(i) {
        sayOne(i, () => {
            const s = P.d.s[i];
            $("cap").classList.add("turn");
            P.wait = setTimeout(() => { P.wait = null; $("cap").classList.remove("turn"); i + 1 < P.d.s.length ? shadow(i + 1) : finish(); },
                ((s.b - s.a) * 1.4 + 1) * 1000 / S.settings.spd);
            drawPlay();
        });
    }
    function start(i) {
        if (P.quiz) { sayOne(P.i); return; }
        if (P.step === 2) shadow(i); else { show(i); playFrom(i ? P.d.s[i].a - 0.05 : 0); }
    }
    function finish(q) {
        const o = S.done[P.key] || { st: 0 };
        S.done[P.key] = Object.assign(o, { st: Math.max(o.st, P.step + 1), at: Date.now() }, q == null ? {} : { q: Math.max(o.q || 0, q) });
        save();
        if (P.step < 3) {
            const n = STEPS[P.step + 1];
            $("quiz").innerHTML = `<div class="endbox"><b>✓ Xong lượt ${P.step + 1}/4</b><button type="button" class="btn main" data-step="${P.step + 1}">${n.ic} Lượt tiếp: ${n.name}</button><button type="button" class="btn" data-go="0">Nghe lại</button></div>`;
        }
    }
    audio.addEventListener("ended", () => { if (P) { drawPlay(); if (P.step < 2) finish(); } });

    // ------------------------------------------------------------ Lượt 4: nghe câu → chọn nghĩa từ
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
    function startQuiz() {
        const items = [];
        P.words.forEach((w, wi) => { const si = P.d.s.findIndex(s => marks(s.zh).includes(wi)); if (si >= 0) items.push({ w, si }); });
        P.quiz = { items: shuffle(items).slice(0, 10), n: 0, ok: 0, bad: [], shown: false };
        ask();
    }
    function ask() {
        const q = P.quiz, it = q.items[q.n];
        if (!it) return result();
        q.shown = false; P.last = -1; show(it.si);
        const others = shuffle(P.words.filter(w => w.hz !== it.w.hz && w.vi !== it.w.vi)).slice(0, 3);
        q.opts = shuffle([it.w].concat(others));
        $("quiz").innerHTML = `<div class="q"><small>Câu ${q.n + 1}/${q.items.length}</small><p>Trong câu vừa nghe, <b class="hz">${esc(it.w.hz)}</b> nghĩa là gì?</p>
            <div class="opts">${q.opts.map((o, i) => `<button type="button" data-o="${i}">${i + 1}. ${esc(o.vi)}</button>`).join("")}</div></div>`;
        if (q.started) sayOne(it.si); else $("quiz").querySelector("small").textContent += " · bấm ▶ để nghe câu";
        q.started = true;
    }
    function answer(i) {
        const q = P.quiz;
        if (!q || q.shown || !q.opts || !q.opts[i]) return;
        const it = q.items[q.n], ok = q.opts[i] === it.w;
        ok ? q.ok++ : q.bad.push(it.w);
        q.shown = true; P.last = -1; show(it.si);
        document.querySelectorAll("[data-o]").forEach((b, n) => { b.disabled = true; if (q.opts[n] === it.w) b.classList.add("ok"); else if (n === i) b.classList.add("bad"); });
        $("quiz").querySelector(".q").insertAdjacentHTML("beforeend", `<p class="py2">${esc(it.w.hz)} · ${esc(it.w.py)}</p><button type="button" class="btn main" data-a="qnext">Tiếp →</button>`);
    }
    function result() {
        const q = P.quiz, pc = Math.round(q.ok / Math.max(1, q.items.length) * 100), nx = KEYS[KEYS.indexOf(P.key) + 1];
        stop(); finish(pc);
        $("quiz").innerHTML = `<div class="endbox"><b>Đúng ${q.ok}/${q.items.length}</b>
            ${q.bad.length ? `<ul>${q.bad.map(w => `<li><b class="hz">${esc(w.hz)}</b> ${esc(w.py)} — ${esc(w.vi)}</li>`).join("")}</ul>` : "<span>Bạn nghe ra hết các từ được hỏi 🎉</span>"}
            <a class="btn main" href="../hsk_lotrinh/hsk_lotrinh.html?level=${lvOf(P.key)}&unit=${unOf(P.key) + 1}">🧠 Học ${P.words.length} từ của bài (đưa vào ôn tập)</a>
            <button type="button" class="btn" data-step="3">Làm lại</button>${nx ? `<a class="btn" href="?u=${nx}">Truyện sau →</a>` : ""}</div>`;
        q.opts = null;
    }

    // ------------------------------------------------------------ Điều khiển
    function act(a) {
        const n = P.d.s.length;
        if (a === "play") {
            if (P.wait) { stop(); return; }
            if (!audio.paused) { audio.pause(); drawPlay(); return; }
            if (!P.quiz && P.step < 2 && audio.currentTime > 0.1 && !audio.ended) { resume(); return; }
            start(audio.ended ? 0 : P.i);
        }
        else if (a === "rep") sayOne(P.i);
        else if (a === "prev" && !P.quiz) start(Math.max(0, P.i - 1));
        else if (a === "next" && !P.quiz) start(Math.min(n - 1, P.i + 1));
        else if (a === "qnext") { P.quiz.n++; ask(); }
        else if (a === "py" || a === "vi") {
            S.settings[a] = !S.settings[a]; save();
            document.body.classList.toggle(a + "-on", S.settings[a]);
            app.querySelector(`[data-a="${a}"]`).classList.toggle("on", S.settings[a]);
        }
    }
    app.addEventListener("click", e => {
        if (!P) return;
        const b = e.target.closest("button");
        if (b) {
            if (b.dataset.set) {
                S.settings[b.dataset.set] = +b.dataset.v; save(); audio.playbackRate = S.settings.spd;
                app.querySelectorAll(`[data-set="${b.dataset.set}"]`).forEach(x => x.classList.toggle("on", x === b));
            }
            else if (b.dataset.a) act(b.dataset.a);
            else if (b.dataset.step != null) { stop(); audio.currentTime = 0; P.step = +b.dataset.step; renderPlayer(); }
            else if (b.dataset.go != null) { const i = +b.dataset.go; if ($("quiz").querySelector(".endbox")) $("quiz").innerHTML = ""; start(i); }
            else if (b.dataset.o != null) answer(+b.dataset.o);
        } else if (e.target.closest("#cap.turn") && P.wait) { const i = P.i; stop(); i + 1 < P.d.s.length ? shadow(i + 1) : finish(); }
        else if (e.target.closest(".lk-c")) stop();       // dừng để tra từ (HocLookup mở khung tra)
    });
    document.addEventListener("keydown", e => {
        if (!P || !P.d || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
        const a = { " ": "play", ArrowLeft: "prev", ArrowRight: "next", r: "rep", p: "py", v: "vi" }[e.key];
        if (a) { e.preventDefault(); act(a); }
        else if (P.quiz && /^[1-4]$/.test(e.key)) answer(+e.key - 1);
        else if (P.quiz && P.quiz.shown && e.key === "Enter" && P.quiz.opts) { e.preventDefault(); act("qnext"); }
    });
    if (window.HocLookup) HocLookup.attach(app, {
        dictUrl: "../shared/dict_vi.js", enabled: () => !!P,
        getSrc: () => P ? `Truyện HSK ${lvOf(P.key)} · Bài ${unOf(P.key) + 1}` : "",
        getSentenceVi: el => el.getAttribute("data-vi") || ""
    });
    const u = new URLSearchParams(location.search).get("u");
    if (u && IDX[u]) open(u); else renderList();
    window.__HT = { get P() { return P; }, audio, S };
})();
