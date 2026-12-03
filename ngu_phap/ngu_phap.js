/* ==========================================================================
   NGU_PHAP.JS — Luyện ngữ pháp HSK 3–5 cho người Việt
   - Dữ liệu: window.NP_DATA (np_data.js, sinh bởi tools/build_ngu_phap.py từ tools/ngu_phap_src/np_*.json)
     mỗi điểm: {id, level, cat, title, pattern, explain, points[], mistakes[{wrong,right,why}], examples[{zh,vi,py}], ex[]}
     mỗi bài: {t: choose|order|pos|error|trans, …, vi, why, full (câu đúng), py}
   - 5 dạng bài: chọn từ điền, sắp xếp câu, chọn vị trí đặt từ (A B C D), tìm câu sai, dịch Việt → Trung bằng mảnh
   - Lịch ôn theo từng điểm ngữ pháp (SM-2 rút gọn, giống hsk_lotrinh), câu từng sai được ưu tiên hỏi lại
   - Lưu: "ngu_phap_v1" = { settings{speak, py, n, lv, cat, weak}, pts{id: thẻ SM-2 + n, ok}, items{"id:hash": {t, c, w, at}}, days{ngày: {n, ok}} }
     (được sync.js đồng bộ); tóm tắt cho trang chủ qua HocProgress("ngu_phap")
   ========================================================================== */
(function () {
    "use strict";
    const D = window.NP_DATA || { cats: [], points: [] };
    const PTS = D.points || [];
    const BY = new Map(PTS.map(p => [p.id, p]));
    const KEY = "ngu_phap_v1", DAY = 864e5;
    const TNAME = { choose: "Chọn từ điền", order: "Sắp xếp câu", pos: "Chọn vị trí đặt từ", error: "Tìm câu sai", trans: "Dịch ghép câu" };
    const DEF_SET = { speak: true, py: true, n: 12, lv: 0, cat: "", weak: false };
    const $ = id => document.getElementById(id);
    const FROM_HN = new URLSearchParams(location.search).get("from") === "hom_nay";     // mở từ Buổi học hôm nay
    const HN_URL = "../hom_nay/hom_nay.html";
    const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

    // ---------------------------------------------------------------- Lưu trữ
    function load() {
        let o = {};
        try { o = JSON.parse(localStorage.getItem(KEY) || "null") || {}; } catch (e) { o = {}; }
        return { settings: Object.assign({}, DEF_SET, o.settings || {}), pts: o.pts || {}, items: o.items || {}, days: o.days || {} };
    }
    let S = load();
    function save() {
        try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* bộ nhớ đầy / bị chặn */ }
        summary();
    }
    const dayKey = t => { const d = new Date(t || Date.now()); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
    const startOfDay = t => { const d = new Date(t || Date.now()); d.setHours(0, 0, 0, 0); return d.getTime(); };
    function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
    const ik = (p, e) => p.id + ":" + hash(e.full || JSON.stringify(e));

    // SM-2 rút gọn (cùng tinh thần schedule() của hsk_lotrinh): 1 Quên / 2 Khó / 3 Nhớ / 4 Dễ
    function schedule(card, r) {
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
        if (window.HocSRS && HocSRS.fuzzIv) { try { c.iv = HocSRS.fuzzIv(c.iv); } catch (e) {} }
        c.due = startOfDay(now) + c.iv * DAY;
        c.last = now;
        if (!c.first) c.first = now;
        return c;
    }

    // ---------------------------------------------------------------- Trạng thái từng điểm
    function pStat(p) {
        const now = Date.now(), c = S.pts[p.id];
        let done = 0, tries = 0, okc = 0, wrong = 0;
        p.ex.forEach(e => { const x = S.items[ik(p, e)]; if (!x) return; done++; tries += x.t || 0; okc += x.c || 0; if (x.w) wrong++; });
        const acc = tries ? okc / tries : 0;
        let state = "new";
        if (c) state = c.due <= now ? "due" : (wrong >= 3 || (tries >= 5 && acc < 0.6)) ? "weak" : c.iv >= 21 ? "good" : "learn";
        return { c, done, total: p.ex.length, tries, acc, wrong, state };
    }
    const ST_LABEL = { new: ["Mới", ""], due: ["Đến hạn", "st-due"], weak: ["Cần luyện", "st-weak"], learn: ["Đang học", ""], good: ["Đã vững", "st-good"] };

    // ---------------------------------------------------------------- Tóm tắt cho trang chủ
    function summary() {
        if (!window.HocProgress) return;
        const now = Date.now();
        const due = PTS.filter(p => S.pts[p.id] && S.pts[p.id].due <= now).length;
        const learned = PTS.filter(p => S.pts[p.id]).length;
        const nextNew = PTS.find(p => !S.pts[p.id]);
        HocProgress.save("ngu_phap", {
            due, learned, total: PTS.length,
            next: due ? `Ôn ${due} điểm ngữ pháp` : nextNew ? "Ngữ pháp: " + nextNew.title : "Luyện ngữ pháp",
            nextUrl: "ngu_phap/ngu_phap.html" + (due ? "?today=1" : nextNew ? "?p=" + nextNew.id : ""),
            today: { n: (S.days[dayKey()] || {}).n || 0 },
        });
    }

    // ---------------------------------------------------------------- Phát âm
    function speak(t) {
        if (!t || !("speechSynthesis" in window)) return;
        try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = "zh-CN"; u.rate = 0.9; speechSynthesis.speak(u); } catch (e) {}
    }
    function toast(msg) {
        const t = $("toast"); t.textContent = msg; t.hidden = false;
        clearTimeout(toast.tm); toast.tm = setTimeout(() => { t.hidden = true; }, 2600);
    }

    // ---------------------------------------------------------------- Điều hướng
    const VIEWS = ["home", "point", "quiz", "result"];
    function show(v) {
        VIEWS.forEach(x => { $(x).hidden = x !== v; });
        document.body.dataset.view = v;
        window.scrollTo(0, 0);
    }
    if (FROM_HN) { $("btn-back").href = HN_URL; $("btn-back").title = "Về Buổi học hôm nay"; }
    $("btn-back").addEventListener("click", e => {
        if (document.body.dataset.view === "home" || (FROM_HN && document.body.dataset.view !== "quiz")) return;   // về trang chủ / Buổi học hôm nay
        e.preventDefault();
        if (document.body.dataset.view === "quiz") { exitQuiz(); return; }
        renderHome();
    });

    // ================================================================ Trang chính
    function renderHome() {
        show("home");
        const q0 = FROM_HN ? "?from=hom_nay" : "";
        if (location.search !== q0) history.replaceState(null, "", location.pathname + q0);
        const now = Date.now();
        const due = PTS.filter(p => S.pts[p.id] && S.pts[p.id].due <= now);
        const fresh = PTS.filter(p => !S.pts[p.id]);
        const wrongItems = Object.keys(S.items).filter(k => S.items[k].w && BY.has(k.split(":")[0])).length;
        if (!PTS.length) {
            $("hero-sub").textContent = "Chưa có dữ liệu bài tập (chạy tools/build_ngu_phap.py).";
            $("btn-today").disabled = true;
        } else {
            $("hero-sub").innerHTML = [
                due.length ? `<b>${due.length}</b> điểm đến hạn ôn` : "Không có điểm nào đến hạn",
                fresh.length ? `${fresh.length} điểm chưa học` : "",
                wrongItems ? `${wrongItems} câu bạn từng sai` : "",
            ].filter(Boolean).join(" · ") + `<br><span class="small">Trộn câu của các điểm đến hạn, điểm yếu và 1–2 điểm mới${S.settings.lv ? " (HSK " + S.settings.lv + ")" : ""}.</span>`;
        }
        $("opt-n").value = String(S.settings.n);
        let tries = 0, okc = 0;
        Object.values(S.items).forEach(x => { tries += x.t || 0; okc += x.c || 0; });
        const td = S.days[dayKey()] || {};
        $("stats").innerHTML = [
            [`${PTS.filter(p => S.pts[p.id]).length}/${PTS.length}`, "điểm đã học"],
            [PTS.reduce((a, p) => a + p.ex.length, 0), "câu bài tập"],
            [tries ? Math.round(okc / tries * 100) + "%" : "–", "tỉ lệ đúng"],
            [td.n || 0, "câu hôm nay"],
        ].map(([b, s]) => `<div class="stat"><b>${b}</b><span>${s}</span></div>`).join("");
        $("lv-chips").innerHTML = [0, 3, 4, 5].filter(l => !l || PTS.some(p => p.level === l))
            .map(l => `<button type="button" class="chip${S.settings.lv === l ? " on" : ""}" data-lv="${l}">${l ? "HSK " + l : "Tất cả"}</button>`).join("");
        const cats = (D.cats || []).filter(c => PTS.some(p => p.cat === c));
        $("f-cat").innerHTML = `<option value="">Mọi nhóm</option>` + cats.map(c => `<option${S.settings.cat === c ? " selected" : ""}>${esc(c)}</option>`).join("");
        $("f-weak").checked = !!S.settings.weak;
        $("opt-speak").checked = !!S.settings.speak;
        $("opt-py").checked = !!S.settings.py;
        renderTypes();
        renderList();
    }
    // Luyện theo dạng bài: đếm câu theo dạng trong các điểm của cấp đang lọc
    const TYPE_IC = { choose: "✏️", order: "🔀", pos: "📍", error: "🔍", trans: "🇻🇳", mix: "🎲" };
    const TYPE_DESC = { choose: "Chọn từ điền chỗ trống", order: "Xếp mảnh thành câu (HSK Viết)", pos: "Đặt từ vào A/B/C/D", error: "Tìm câu sai ngữ pháp", trans: "Dịch Việt → Trung", mix: "Trộn mọi dạng" };
    function typePool(t) {
        const lv = S.settings.lv, out = [];
        PTS.forEach(p => { if (lv && p.level !== lv) return; p.ex.forEach(e => { if (t === "mix" || e.t === t) out.push({ p, e }); }); });
        return out;
    }
    function renderTypes() {
        $("type-btns").innerHTML = ["choose", "order", "pos", "error", "trans", "mix"].map(t => {
            const pool = typePool(t), wrong = pool.filter(x => (S.items[ik(x.p, x.e)] || {}).w).length;
            return `<button class="type-btn" type="button" data-type="${t}"><b>${TYPE_IC[t]} ${t === "mix" ? "Trộn tất cả" : TNAME[t]}</b><span>${TYPE_DESC[t]} · ${pool.length} câu${wrong ? ` · ${wrong} đang sai` : ""}</span></button>`;
        }).join("");
    }
    function startByType(t) {
        const n = +S.settings.n || 12, now = Date.now();
        const items = typePool(t).map(x => {
            const r = S.items[ik(x.p, x.e)];
            const sc = !r ? 2 : r.w ? 3 : (1 - (r.c || 0) / Math.max(1, r.t || 1)) + Math.min(1, (now - (r.at || 0)) / (30 * DAY));
            return { x, sc: sc + Math.random() * 1.2 };
        }).sort((a, b) => b.sc - a.sc);
        // không quá 2 câu của cùng một điểm để buổi luyện đa dạng
        const per = {}, out = [];
        for (const o of items) { if (out.length >= n) break; const id = o.x.p.id; if ((per[id] || 0) >= 2) continue; per[id] = (per[id] || 0) + 1; out.push(o.x); }
        if (!out.length) { toast("Không có câu nào cho dạng này."); return; }
        startQuiz(shuffle(out), { title: TNAME[t] || "Trộn tất cả", type: t });
    }
    function renderList() {
        const q = ($("f-q").value || "").trim().toLowerCase();
        const list = PTS.filter(p => {
            if (S.settings.lv && p.level !== S.settings.lv) return false;
            if (S.settings.cat && p.cat !== S.settings.cat) return false;
            if (S.settings.weak) { const st = pStat(p).state; if (st !== "weak" && st !== "due") return false; }
            if (q && (p.title + " " + p.pattern + " " + p.explain + " " + p.cat).toLowerCase().indexOf(q) < 0) return false;
            return true;
        });
        if (!list.length) { $("list").innerHTML = `<div class="empty">Không có điểm ngữ pháp nào khớp bộ lọc.</div>`; return; }
        const cats = (D.cats || []).concat(Array.from(new Set(list.map(p => p.cat))));
        const seen = new Set();
        $("list").innerHTML = cats.filter(c => !seen.has(c) && seen.add(c)).map(c => {
            const ps = list.filter(p => p.cat === c);
            if (!ps.length) return "";
            const nLearn = ps.filter(p => S.pts[p.id]).length;
            return `<h3 class="cat-h"><span>${esc(c)}</span><span class="muted small">${nLearn}/${ps.length}</span></h3><div class="pts">${ps.map(ptCard).join("")}</div>`;
        }).join("");
    }
    function ptCard(p) {
        const s = pStat(p), [lab, cls] = ST_LABEL[s.state];
        const pct = s.total ? Math.round(s.done / s.total * 100) : 0;
        return `<button type="button" class="pt" data-p="${esc(p.id)}">
            <span class="pt-top"><span class="lv lv-${p.level}">HSK ${p.level}</span><span class="st ${cls}">${lab}</span></span>
            <span class="pt-title">${esc(p.title)}</span>
            <span class="pt-pat">${esc(p.pattern.split(" · ")[0])}</span>
            <span class="pbar"><i style="width:${pct}%"></i></span>
            <span class="pt-meta">${s.done}/${s.total} câu đã làm${s.tries ? ` · đúng ${Math.round(s.acc * 100)}%` : ""}${s.wrong ? ` · ${s.wrong} câu đang sai` : ""}</span>
        </button>`;
    }
    $("lv-chips").addEventListener("click", e => { const b = e.target.closest("[data-lv]"); if (!b) return; S.settings.lv = +b.dataset.lv; save(); renderHome(); });
    $("f-cat").onchange = e => { S.settings.cat = e.target.value; save(); renderList(); };
    $("f-q").oninput = renderList;
    $("f-weak").onchange = e => { S.settings.weak = e.target.checked; save(); renderList(); };
    $("opt-speak").onchange = e => { S.settings.speak = e.target.checked; save(); };
    $("opt-py").onchange = e => { S.settings.py = e.target.checked; save(); };
    $("opt-n").onchange = e => { S.settings.n = +e.target.value || 12; save(); };
    $("list").addEventListener("click", e => { const b = e.target.closest("[data-p]"); if (b) renderPoint(BY.get(b.dataset.p)); });
    $("btn-today").onclick = startToday;
    $("type-btns").addEventListener("click", e => { const b = e.target.closest("[data-type]"); if (b) startByType(b.dataset.type); });

    // ================================================================ Một điểm ngữ pháp
    function patternHTML(p) { return `<div class="pattern">${p.pattern.split(" · ").map(x => `<div>${esc(x)}</div>`).join("")}</div>`; }
    function mistakesHTML(p) {
        return `<div class="mist">${(p.mistakes || []).map(m => `<div class="mist-it"><div class="w">✗ ${esc(m.wrong)}</div><div class="r">✓ ${esc(m.right)}</div><div class="y">${esc(m.why)}</div></div>`).join("")}</div>`;
    }
    function renderPoint(p) {
        if (!p) return renderHome();
        show("point");
        const s = pStat(p), [lab, cls] = ST_LABEL[s.state];
        const wrongs = p.ex.filter(e => (S.items[ik(p, e)] || {}).w);
        const c = s.c;
        $("point").innerHTML = `<div class="card">
                <div class="p-head"><span class="lv lv-${p.level}">HSK ${p.level}</span><span class="st ${cls}">${lab}</span><span class="muted small">${esc(p.cat)}</span></div>
                <h1 class="p-head">${esc(p.title)}</h1>
                ${patternHTML(p)}
                <p class="explain">${esc(p.explain)}</p>
                <ul class="p-points">${(p.points || []).map(x => `<li>${esc(x)}</li>`).join("")}</ul>
            </div>
            <div class="card"><h2>⚠️ Lỗi người Việt hay mắc</h2>${mistakesHTML(p)}</div>
            <div class="card"><h2>Ví dụ</h2><div class="exs">${(p.examples || []).map(x => `<div class="ex-it">
                <button class="say" type="button" data-say="${esc(x.zh)}" title="Nghe">🔊</button>
                <div class="zh">${esc(x.zh)}</div>${S.settings.py && x.py ? `<div class="py">${esc(x.py)}</div>` : ""}<div class="vi">${esc(x.vi)}</div></div>`).join("")}</div></div>
            <div class="card">
                <h2>Luyện tập · ${p.ex.length} câu</h2>
                <p class="muted small">${s.done}/${s.total} câu đã làm${s.tries ? ` · đúng ${Math.round(s.acc * 100)}%` : ""}${c ? ` · ôn lại ${c.due <= Date.now() ? "hôm nay" : "sau " + Math.max(1, Math.round((c.due - startOfDay()) / DAY)) + " ngày"}` : ""}</p>
                <div class="p-acts">
                    <button class="btn btn-primary btn-lg" type="button" data-start="all">Luyện điểm này</button>
                    ${wrongs.length ? `<button class="btn" type="button" data-start="wrong">Làm lại ${wrongs.length} câu đã sai</button>` : ""}
                </div>
                ${wrongs.length ? `<div class="p-items">${wrongs.map(e => `<div class="p-item"><span class="dot bad"></span><span><span class="cn">${esc(e.full)}</span> <span class="muted small">${esc(e.vi)}</span></span></div>`).join("")}</div>` : ""}
            </div>`;
        $("point").onclick = e => {
            const say = e.target.closest("[data-say]"); if (say) { speak(say.dataset.say); return; }
            const st = e.target.closest("[data-start]"); if (!st) return;
            const items = (st.dataset.start === "wrong" ? wrongs : p.ex).map(ex => ({ p, e: ex }));
            startQuiz(shuffle(items), { title: p.title, point: p });
        };
        history.replaceState(null, "", "?p=" + encodeURIComponent(p.id) + (FROM_HN ? "&from=hom_nay" : ""));
    }

    // ================================================================ Chọn câu cho buổi luyện
    // Câu của một điểm: câu đang sai trước, rồi câu chưa làm, rồi câu tỉ lệ đúng thấp, rồi câu làm lâu nhất
    function pickItems(p, k) {
        return p.ex.map(e => {
            const x = S.items[ik(p, e)];
            const sc = !x ? 2 : x.w ? 3 : (1 - (x.c || 0) / Math.max(1, x.t || 1)) + Math.min(1, (Date.now() - (x.at || 0)) / (30 * DAY));
            return { e, sc: sc + Math.random() * 0.5 };
        }).sort((a, b) => b.sc - a.sc).slice(0, k).map(o => ({ p, e: o.e }));
    }
    function buildToday(n) {
        const now = Date.now(), lv = S.settings.lv;
        const due = PTS.filter(p => S.pts[p.id] && S.pts[p.id].due <= now).sort((a, b) => S.pts[a.id].due - S.pts[b.id].due);
        const weak = PTS.filter(p => S.pts[p.id] && S.pts[p.id].due > now && pStat(p).state === "weak");
        const fresh = PTS.filter(p => !S.pts[p.id] && (!lv || p.level === lv));
        const out = [], used = new Set();
        const add = (p, k) => { if (used.has(p.id) || out.length >= n) return; used.add(p.id); pickItems(p, Math.min(k, n - out.length)).forEach(x => out.push(x)); };
        due.forEach(p => add(p, 3));
        weak.forEach(p => add(p, 3));
        fresh.slice(0, out.length ? 1 : 2).forEach(p => add(p, 4));
        // còn thiếu: điểm đã học lâu chưa luyện / tỉ lệ đúng thấp
        if (out.length < n) {
            PTS.filter(p => S.pts[p.id] && !used.has(p.id) && (!lv || p.level === lv))
                .sort((a, b) => (pStat(a).acc - pStat(b).acc) || ((S.pts[a.id].last || 0) - (S.pts[b.id].last || 0)))
                .forEach(p => add(p, 2));
        }
        if (out.length < n) fresh.slice(2).forEach(p => add(p, 4));
        return shuffle(out);
    }
    function startToday(nOverride) {
        const items = buildToday(nOverride || +S.settings.n || 12);
        if (!items.length) { toast("Chưa có câu nào để luyện."); return; }
        startQuiz(items, { title: "Luyện hôm nay", today: true });
    }

    // ================================================================ Làm bài
    let Q = null;
    function startQuiz(items, opt) {
        Q = { items: items.map(x => Object.assign({ retry: false }, x)), done: 0, total: items.length, first: [], opt: opt || {}, seenPt: new Set() };
        show("quiz");
        renderQ();
    }
    const cur = () => Q && Q.items[0];
    function renderQ() {
        const it = cur();
        if (!it) { finishQuiz(); return; }
        const p = it.p, e = it.e;
        it.ans = null; it.sel = []; it.answered = false;
        $("q-bar").style.width = (Q.done / Q.total * 100) + "%";
        $("q-count").textContent = Math.min(Q.done + 1, Q.total) + "/" + Q.total + (it.retry ? " · làm lại" : "");
        $("q-type").textContent = TNAME[e.t];
        $("q-pt").textContent = "📘 " + p.title;
        // điểm chưa học bao giờ: mở sẵn phần lý thuyết ở câu đầu tiên của điểm đó
        const openTh = Q.opt.today && !S.pts[p.id] && !Q.seenPt.has(p.id);
        Q.seenPt.add(p.id);
        $("q-theory").innerHTML = patternHTML(p) + `<div>${esc(p.explain)}</div>`;
        $("q-theory").hidden = !openTh;
        $("q-fb").hidden = true;
        let h = "";
        if (e.t === "choose") {
            it.opts = shuffle(e.opts.map((o, i) => ({ o, i })));
            const parts = e.q.split("＿＿");
            const sent = parts.map((x, k) => esc(x) + (k < parts.length - 1 ? `<span class="gap">？</span>` : "")).join("");
            h = `<div class="q-ask">Chọn từ thích hợp điền vào chỗ trống</div><div class="q-sent">${sent}</div>
                <div class="opts grid2">${it.opts.map((x, k) => `<button class="opt" type="button" data-opt="${k}"><kbd>${k + 1}</kbd><span class="cn">${esc(x.o)}</span></button>`).join("")}</div>`;
        } else if (e.t === "pos") {
            const segs = e.q.split(/\{[A-D]\}/);
            let s = "";
            segs.forEach((x, k) => { s += esc(x); if (k < 4) s += `<button class="pos-mk" type="button" data-pos="${k}">${"ABCD"[k]}</button>`; });
            h = `<div class="q-ask">Đặt từ này vào vị trí đúng</div><div class="pos-word"><b>${esc(e.word)}</b></div><div class="q-sent">${s}</div>`;
        } else if (e.t === "error") {
            it.opts = shuffle(e.opts.map((o, i) => ({ o, i })));
            h = `<div class="q-ask">Câu nào <b>SAI</b> ngữ pháp?</div>
                <div class="opts">${it.opts.map((x, k) => `<button class="opt" type="button" data-opt="${k}"><kbd>${k + 1}</kbd><span class="cn">${esc(x.o)}</span></button>`).join("")}</div>`;
        } else {        // order / trans
            const pool = e.parts.concat(e.t === "trans" ? (e.extra || []) : []);
            let tiles = shuffle(pool);
            for (let k = 0; k < 6 && tiles.slice(0, e.parts.length).join("") === e.full; k++) tiles = shuffle(pool);
            it.tiles = tiles;
            h = (e.t === "trans"
                ? `<div class="q-ask">Dịch sang tiếng Trung (có ${(e.extra || []).length} mảnh thừa)</div><div class="q-vi">${esc(e.vi)}</div>`
                : `<div class="q-ask">Sắp xếp các mảnh thành câu đúng</div>`)
                + `<div class="slots" id="slots"></div><div class="tiles" id="tiles"></div>`;
        }
        $("q-body").innerHTML = h;
        if (it.tiles) renderTiles();
        renderActions();
    }
    function renderTiles() {
        const it = cur(), used = new Set(it.sel);
        $("slots").innerHTML = it.sel.length ? it.sel.map((k, j) => `<button class="tile" type="button" data-un="${j}"${it.answered ? " disabled" : ""}>${esc(it.tiles[k])}</button>`).join("")
            : `<span class="ph">Bấm các mảnh bên dưới theo thứ tự</span>`;
        $("tiles").innerHTML = it.tiles.map((t, k) => `<button class="tile" type="button" data-tile="${k}"${used.has(k) || it.answered ? " disabled" : ""}>${esc(t)}</button>`).join("");
        renderActions();
    }
    function renderActions() {
        const it = cur(); if (!it) return;
        const e = it.e;
        if (it.answered) {
            $("q-actions").innerHTML = `<button class="btn btn-primary btn-lg" type="button" id="q-next">${Q.items.length > 1 ? "Câu tiếp" : "Xem kết quả"} <kbd>Enter</kbd></button>`;
            return;
        }
        if (e.t === "order" || e.t === "trans") {
            const need = e.parts.length;
            $("q-actions").innerHTML = `<button class="btn" type="button" id="q-clear"${it.sel.length ? "" : " disabled"}>Xóa hết</button>
                <button class="btn btn-primary" type="button" id="q-check"${it.sel.length === need ? "" : " disabled"}>Kiểm tra <kbd>Enter</kbd></button>
                <button class="btn" type="button" id="q-skip">Không biết</button>`;
        } else $("q-actions").innerHTML = `<button class="btn" type="button" id="q-skip">Không biết</button>`;
    }

    // ---------------------------------------------------------------- Chấm
    function answer(ok, yours) {
        const it = cur(); if (!it || it.answered) return;
        it.answered = true;
        const p = it.p, e = it.e, k = ik(p, e);
        if (!it.retry) {
            const x = S.items[k] || { t: 0, c: 0 };
            x.t++; if (ok) x.c++; x.w = ok ? 0 : 1; x.at = Date.now();
            S.items[k] = x;
            Q.first.push({ p, e, ok });
            const d = S.days[dayKey()] || (S.days[dayKey()] = { n: 0, ok: 0 });
            d.n++; if (ok) d.ok++;
            save();
        } else if (ok && S.items[k]) { /* làm lại đúng: vẫn giữ đánh dấu sai để buổi sau hỏi lại */ }
        if (!ok && !it.retry) Q.items.push({ p, e, retry: true });     // sai: hỏi lại cuối buổi
        // tô đáp án
        if (e.t === "choose" || e.t === "error") {
            const right = e.a;
            document.querySelectorAll("#q-body [data-opt]").forEach(b => {
                const o = it.opts[+b.dataset.opt];
                b.disabled = true;
                if (o.i === right) b.classList.add("right");
                else if (it.ans === +b.dataset.opt) b.classList.add("wrong");
                else b.classList.add("dim");
            });
        } else if (e.t === "pos") {
            document.querySelectorAll("#q-body [data-pos]").forEach(b => {
                const k2 = +b.dataset.pos; b.disabled = true;
                if (k2 === e.a) { b.classList.add("right"); b.textContent = e.word; }
                else if (k2 === it.ans) b.classList.add("wrong");
            });
        } else {
            renderTiles();
            $("slots").classList.add(ok ? "right" : "wrong");
        }
        const yoursHTML = !ok && yours ? `<div class="fb-yours">Bạn ${e.t === "order" || e.t === "trans" ? "xếp" : "chọn"}: ${e.t === "pos" ? `<b>${esc(yours)}</b>` : `<span class="cn">${esc(yours)}</span>`}</div>` : "";
        const errHTML = e.t === "error" ? `<div class="fb-yours">Câu sai: <span class="cn">${esc(e.opts[e.a])}</span> → sửa lại:</div>` : "";
        $("q-fb").className = "q-fb " + (ok ? "ok" : "bad");
        $("q-fb").innerHTML = `<div class="t">${ok ? "✓ Chính xác!" : yours ? "✗ Chưa đúng" : "Đáp án"}</div>${yoursHTML}${errHTML}
            <div class="fb-sent"><button class="say" type="button" data-say="${esc(e.full)}" title="Nghe">🔊</button>
                <div><div class="zh">${esc(e.full)}</div>${e.py ? `<div class="py">${esc(e.py)}</div>` : ""}<div class="vi">${esc(e.vi)}</div></div></div>
            ${(e.alt || []).length && (e.t === "order" || e.t === "trans") ? `<div class="fb-yours">Cũng đúng: <span class="cn">${e.alt.map(esc).join(" · ")}</span></div>` : ""}
            <div class="fb-why">💡 ${esc(e.why)}</div>`;
        $("q-fb").hidden = false;
        renderActions();
        if (S.settings.speak) speak(e.full);
        const nb = $("q-next"); if (nb) nb.focus({ preventScroll: true });
    }
    function next() {
        const it = Q.items.shift();
        if (it && !it.retry) Q.done++;
        renderQ();
    }
    $("quiz").addEventListener("click", e => {
        const it = cur(); if (!it) return;
        const say = e.target.closest("[data-say]"); if (say) { speak(say.dataset.say); return; }
        if (e.target.closest("#q-close")) { exitQuiz(); return; }
        if (e.target.closest("#q-pt")) { $("q-theory").hidden = !$("q-theory").hidden; return; }
        if (e.target.closest("#q-next")) { next(); return; }
        if (it.answered) return;
        const o = e.target.closest("[data-opt]");
        if (o) { chooseOpt(+o.dataset.opt); return; }
        const ps = e.target.closest("[data-pos]");
        if (ps) { choosePos(+ps.dataset.pos); return; }
        const t = e.target.closest("[data-tile]");
        if (t) { it.sel.push(+t.dataset.tile); renderTiles(); return; }
        const un = e.target.closest("[data-un]");
        if (un) { it.sel.splice(+un.dataset.un, 1); renderTiles(); return; }
        if (e.target.closest("#q-clear")) { it.sel = []; renderTiles(); return; }
        if (e.target.closest("#q-check")) { checkOrder(); return; }
        if (e.target.closest("#q-skip")) { answer(false, ""); return; }
    });
    function chooseOpt(k) {
        const it = cur(), e = it.e;
        if (!it.opts || k < 0 || k >= it.opts.length) return;
        it.ans = k;
        answer(it.opts[k].i === e.a, it.opts[k].o);
    }
    function choosePos(k) {
        const it = cur(), e = it.e;
        if (e.t !== "pos" || k < 0 || k > 3) return;
        it.ans = k;
        answer(k === e.a, "vị trí " + "ABCD"[k]);
    }
    function checkOrder() {
        const it = cur(), e = it.e;
        if (it.sel.length !== e.parts.length) return;
        const s = it.sel.map(k => it.tiles[k]).join("");
        const norm = x => x.replace(/[，。？！、：；“”\s]/g, "");
        const ok = s === e.full || (e.alt || []).indexOf(s) >= 0 || norm(s) === norm(e.full) || (e.alt || []).some(a => norm(a) === norm(s));
        answer(ok, s);
    }
    document.addEventListener("keydown", e => {
        if (document.body.dataset.view !== "quiz" || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.target.closest && e.target.closest("input, select, textarea")) return;
        const it = cur(); if (!it) return;
        if (e.key === "Escape") { exitQuiz(); return; }
        if (it.answered) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); next(); } return; }
        const t = it.e.t;
        if (t === "choose" || t === "error") { if (/^[1-4]$/.test(e.key)) chooseOpt(+e.key - 1); return; }
        if (t === "pos") { const m = "1234".indexOf(e.key) >= 0 ? +e.key - 1 : "abcd".indexOf(e.key.toLowerCase()); if (m >= 0 && e.key.length === 1) choosePos(m); return; }
        if (e.key === "Enter") { e.preventDefault(); checkOrder(); }
        else if (e.key === "Backspace" && it.sel.length) { e.preventDefault(); it.sel.pop(); renderTiles(); }
    });

    // ---------------------------------------------------------------- Kết thúc buổi: ghi lịch ôn theo từng điểm
    function applyResults() {
        if (!Q || Q.applied) return [];
        Q.applied = true;
        const by = new Map();
        Q.first.forEach(r => { const o = by.get(r.p.id) || { p: r.p, n: 0, ok: 0 }; o.n++; if (r.ok) o.ok++; by.set(r.p.id, o); });
        const now = Date.now(), out = [];
        by.forEach(o => {
            const acc = o.ok / o.n;
            let r = acc >= 0.9 ? (o.n >= 4 && acc === 1 ? 4 : 3) : acc >= 0.7 ? 2 : 1;
            if (o.n === 1) r = o.ok ? 3 : 1;
            const old = S.pts[o.p.id];
            // điểm chưa đến hạn mà làm tốt: chỉ cộng thống kê, không đẩy lịch; làm kém thì nhắc sớm
            if (!old || old.due <= now || r === 1 || (r === 2 && old.iv > 3)) S.pts[o.p.id] = schedule(old, r);
            const c = S.pts[o.p.id];
            c.n = (c.n || 0) + o.n; c.ok = (c.ok || 0) + o.ok;
            out.push(Object.assign({ r }, o));
        });
        save();
        return out;
    }
    function exitQuiz() {
        if (Q && Q.first.length) applyResults();
        Q = null;
        if (window.speechSynthesis) speechSynthesis.cancel();
        renderHome();
    }
    function finishQuiz() {
        const rows = applyResults();
        const n = Q.first.length, ok = Q.first.filter(r => r.ok).length;
        const pct = n ? Math.round(ok / n * 100) : 0;
        show("result");
        $("result").innerHTML = `<div class="card res-hero">
                <div class="big">${pct}%</div>
                <p>Đúng <b>${ok}/${n}</b> câu ở lần trả lời đầu${pct >= 90 ? " · Xuất sắc! 🎉" : pct >= 70 ? " · Khá tốt 👍" : " · Đọc lại lý thuyết rồi luyện thêm nhé 💪"}</p>
                <div class="q-actions">
                    ${FROM_HN ? `<a class="btn btn-primary" href="${HN_URL}">← Về Buổi học hôm nay</a>` : ""}
                    <button class="btn ${FROM_HN ? "" : "btn-primary"}" type="button" data-again>Luyện tiếp</button>
                    <button class="btn" type="button" data-home>Về danh sách</button>
                </div>
                ${FROM_HN ? `<p class="muted small">Hôm nay đã làm ${(S.days[dayKey()] || {}).n || 0} câu ngữ pháp.</p>` : ""}
            </div>
            <div class="card"><h2>Theo điểm ngữ pháp</h2><div class="res-list">${rows.sort((a, b) => a.ok / a.n - b.ok / b.n).map(o => {
                const c = S.pts[o.p.id];
                return `<button class="res-row" type="button" data-p="${esc(o.p.id)}"><span><b>${esc(o.p.title)}</b><br><span class="muted small">đúng ${o.ok}/${o.n}${c ? ` · ôn lại ${c.due <= Date.now() ? "hôm nay" : "sau " + Math.max(1, Math.round((c.due - startOfDay()) / DAY)) + " ngày"}` : ""}</span></span>
                    <span class="st ${o.ok === o.n ? "st-good" : o.ok / o.n < 0.7 ? "st-weak" : ""}">${o.ok === o.n ? "Vững" : o.ok / o.n < 0.7 ? "Xem lại" : "Ổn"}</span></button>`;
            }).join("")}</div></div>`;
        const opt = Q.opt;
        $("result").onclick = e => {
            const r = e.target.closest("[data-p]"); if (r) { renderPoint(BY.get(r.dataset.p)); return; }
            if (e.target.closest("[data-home]")) { renderHome(); return; }
            if (e.target.closest("[data-again]")) { if (opt.point) startQuiz(shuffle(opt.point.ex.map(ex => ({ p: opt.point, e: ex }))), opt); else if (opt.type) startByType(opt.type); else startToday(); }
        };
        Q = null;
    }

    // ---------------------------------------------------------------- Khởi động
    window.addEventListener("storage", e => { if (e.key === KEY && document.body.dataset.view === "home") { S = load(); renderHome(); } });
    const qs = new URLSearchParams(location.search);
    summary();
    if (qs.get("p") && BY.has(qs.get("p"))) renderPoint(BY.get(qs.get("p")));
    else if (qs.get("today") === "1" && PTS.length) { renderHome(); startToday(Math.min(40, +qs.get("n") || 0)); }
    else renderHome();

    window.__NP = { state: () => S, quiz: () => Q, buildToday, startQuiz, startToday, startByType, answer, renderPoint, renderHome, schedule, pStat, ik };
})();
