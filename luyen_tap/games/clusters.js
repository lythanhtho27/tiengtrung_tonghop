/* Trò chơi: Ôn theo chùm gốc chữ & sắc thái (Morpheme Clusters)
   Nguồn: window.HOC_EXTRA.clusters (từ shared/vocab_extra.js). */
(function () {
    "use strict";
    const ID = "clusters";
    const BLANK = "＿＿";
    const KIND_LABELS = {
        all: "Tất cả",
        root: "Gốc chữ",
        shape: "Hình gần",
        nuance: "Sắc thái",
        register: "Văn viết – Khẩu ngữ"
    };
    const pref = { kind: "all" };

    function css() {
        if (document.getElementById("g-clusters-css")) return;
        const s = document.createElement("style");
        s.id = "g-clusters-css";
        s.textContent = `
.g-cl-wrap { max-width:640px; margin:0 auto; }
.g-cl-intro { color:var(--ui-text-2); font-size:14.5px; line-height:1.55; margin:0 0 12px; }
.g-cl-tabs { display:flex; flex-wrap:wrap; gap:6px; margin-bottom:12px; }
.g-cl-tabs button { min-height:38px; border:1px solid var(--ui-border-strong); border-radius:99px; background:var(--ui-surface); color:var(--ui-text); padding:4px 12px; font-size:13.5px; font-weight:600; cursor:pointer; }
.g-cl-tabs button.on { background:var(--ui-primary); border-color:var(--ui-primary); color:var(--ui-on-primary); }
.g-cl-mix { width:100%; min-height:46px; margin-bottom:14px; }
.g-cl-grid { display:grid; gap:10px; }
.g-cl-card { border:1px solid var(--ui-border); border-radius:14px; background:var(--ui-surface); padding:12px 14px; }
.g-cl-card-h { display:flex; justify-content:space-between; align-items:flex-start; gap:8px; margin-bottom:4px; }
.g-cl-card-h h3 { margin:0; font-size:16px; }
.g-cl-kind { font-size:11.5px; font-weight:700; padding:2px 8px; border-radius:99px; background:var(--ui-surface-2); color:var(--ui-muted); white-space:nowrap; }
.g-cl-desc { font-size:13.5px; color:var(--ui-text-2); margin:0 0 8px; }
.g-cl-pills { display:flex; flex-wrap:wrap; gap:5px; margin-bottom:10px; }
.g-cl-pill { font-family:var(--ui-font-cn); font-size:16px; padding:2px 8px; border-radius:8px; background:var(--ui-surface-2); border:1px solid var(--ui-border); }
.g-cl-pill.kn { border-color:var(--ui-success); color:var(--ui-success); }
.g-cl-acts { display:flex; gap:8px; flex-wrap:wrap; }
.g-cl-acts .btn { flex:1 1 120px; min-height:38px; }
.g-cl-table { display:grid; gap:8px; margin:12px 0; }
.g-cl-row { display:flex; align-items:center; gap:10px; border:1px solid var(--ui-border); border-radius:12px; background:var(--ui-surface); padding:8px 12px; }
.g-cl-row.kn { border-color:var(--ui-success); }
.g-cl-row .hz { font-family:var(--ui-font-cn); font-size:24px; font-weight:700; min-width:74px; }
.g-cl-row .tx { flex:1; min-width:0; }
.g-cl-row .meta { font-size:13px; display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
.g-cl-row .py { color:var(--ui-pinyin); font-weight:600; }
.g-cl-row .hv { font-size:11.5px; font-weight:700; color:var(--ui-muted); }
.g-cl-row .tag { font-size:11px; font-weight:700; padding:1px 6px; border-radius:99px; background:var(--ui-warning-soft); color:var(--ui-warning); }
.g-cl-row .vi { font-size:14px; color:var(--ui-text); }
.g-cl-top { display:flex; justify-content:space-between; align-items:center; font-size:14px; color:var(--ui-muted); margin-bottom:8px; }
.g-cl-bar { height:6px; border-radius:99px; background:var(--ui-surface-3); overflow:hidden; margin-bottom:14px; }
.g-cl-bar i { display:block; height:100%; background:var(--ui-primary); transition:width .25s; }
.g-cl-sent { font-family:var(--ui-font-cn); font-size:24px; line-height:1.7; text-align:center; margin:6px 0; }
.g-cl-blank { display:inline-block; min-width:2.4em; padding:0 4px; border-bottom:2px solid var(--ui-primary); color:var(--ui-primary); font-weight:700; }
.g-cl-blank.ok { color:var(--ui-success); border-color:var(--ui-success); }
.g-cl-blank.bad { color:var(--ui-danger); border-color:var(--ui-danger); }
.g-cl-vi { text-align:center; font-size:14.5px; color:var(--ui-text-2); margin-bottom:14px; }
.g-cl-opts { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px; }
.g-cl-opt { min-height:62px; border:1px solid var(--ui-border-strong); border-radius:12px; background:var(--ui-surface); color:var(--ui-text); font-family:var(--ui-font-cn); font-size:24px; cursor:pointer; padding:6px 8px; }
.g-cl-opt small { display:block; font-family:var(--ui-font-sans); font-size:12px; color:var(--ui-pinyin); }
.g-cl-opt:not(:disabled):hover { border-color:var(--ui-primary); }
.g-cl-opt.ok { background:var(--ui-success-soft); border-color:var(--ui-success); }
.g-cl-opt.bad { background:var(--ui-danger-soft); border-color:var(--ui-danger); }
.g-cl-why { border-radius:12px; padding:10px 12px; font-size:14px; line-height:1.5; margin-bottom:12px; border:1px solid var(--ui-border); }
.g-cl-why.ok { background:var(--ui-success-soft); border-color:var(--ui-success); }
.g-cl-why.bad { background:var(--ui-danger-soft); border-color:var(--ui-danger); }`;
        document.head.appendChild(s);
    }

    function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
    function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

    window.LT_GAMES = window.LT_GAMES || [];
    window.LT_GAMES.push({
        id: ID,
        name: "Ôn theo chùm gốc chữ",
        icon: "🧩",
        desc: "Phân biệt chùm …然, …定, hình gần, sắc thái & văn viết",
        ownData: true,
        order: 11.5,
        start(ctx) {
            css();
            const el = ctx.el;
            const clusters = (window.HOC_EXTRA && HOC_EXTRA.clusters) || [];
            if (!clusters.length) {
                el.innerHTML = `<p class="muted" style="text-align:center">Chưa tải được dữ liệu chùm từ vựng (shared/vocab_extra.js).</p>`;
                return;
            }
            const knownSet = new Set((ctx.words || []).map(w => w.hz));
            let view = "menu", curCluster = null, queue = [], qi = 0, total = 0, correct = 0;
            let opts = [], answered = null, wrongWords = new Map();

            function filteredClusters() {
                return pref.kind === "all" ? clusters : clusters.filter(c => c.kind === pref.kind);
            }

            function renderMenu() {
                view = "menu";
                const list = filteredClusters();
                el.innerHTML = `<div class="g-cl-wrap">
                    <p class="g-cl-intro">Gom các từ cùng gốc chữ (<b>…然, …定, 发…</b>), chữ hình gần, sắc thái khen/chê hoặc văn viết–khẩu ngữ để học đối chiếu theo cụm.</p>
                    <div class="g-cl-tabs" data-tabs>${Object.keys(KIND_LABELS).map(k => `<button type="button" data-kind="${k}" class="${pref.kind === k ? "on" : ""}">${KIND_LABELS[k]}</button>`).join("")}</div>
                    <button type="button" class="btn btn-primary g-cl-mix" data-act="mix">▶ Quiz tổng hợp 10 câu (${KIND_LABELS[pref.kind]})</button>
                    <div class="g-cl-grid">${list.map(c => {
                        const kn = c.words.filter(w => knownSet.has(w.hz)).length;
                        return `<div class="g-cl-card">
                            <div class="g-cl-card-h"><h3>${esc(c.title)}</h3><span class="g-cl-kind">${esc(KIND_LABELS[c.kind] || c.kind)} · ${kn}/${c.words.length} đã học</span></div>
                            <p class="g-cl-desc">${esc(c.desc)}</p>
                            <div class="g-cl-pills">${c.words.map(w => `<span class="g-cl-pill${knownSet.has(w.hz) ? " kn" : ""}" title="${esc(w.mean)}">${esc(w.hz)}</span>`).join("")}</div>
                            <div class="g-cl-acts">
                                <button type="button" class="btn btn-sm" data-view="${esc(c.id)}">📖 Xem bảng so sánh</button>
                                <button type="button" class="btn btn-sm btn-primary" data-quiz="${esc(c.id)}">▶ Mini-quiz (${(c.quiz || []).length} câu)</button>
                            </div>
                        </div>`;
                    }).join("")}</div>
                </div>`;
            }

            function renderTable(c) {
                view = "table";
                curCluster = c;
                el.innerHTML = `<div class="g-cl-wrap">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
                        <button type="button" class="btn btn-sm" data-act="menu">◀ Danh sách chùm</button>
                        <button type="button" class="btn btn-sm btn-primary" data-quiz="${esc(c.id)}">▶ Luyện ngay (${(c.quiz || []).length} câu)</button>
                    </div>
                    <h2 style="margin:6px 0 4px">${esc(c.title)}</h2>
                    <p class="g-cl-desc">${esc(c.desc)}</p>
                    <div class="g-cl-table">${c.words.map(w => `<div class="g-cl-row${knownSet.has(w.hz) ? " kn" : ""}">
                        <span class="hz">${esc(w.hz)}</span>
                        <div class="tx">
                            <div class="meta"><span class="py">${esc(w.py)}</span><span class="hv">${esc(w.hv)}</span>${w.tag ? `<span class="tag">${esc(w.tag)}</span>` : ""}${knownSet.has(w.hz) ? `<span style="color:var(--ui-success);font-size:12px;font-weight:700">✓ đã học</span>` : ""}</div>
                            <div class="vi">${esc(w.mean)}</div>
                        </div>
                        <button type="button" class="btn btn-sm" data-say="${esc(w.hz)}" aria-label="Nghe">🔊</button>
                    </div>`).join("")}</div>
                </div>`;
            }

            function startQuiz(items) {
                if (!items.length) return;
                queue = items.map(x => ({ c: x.c, it: x.it, retry: false }));
                total = queue.length;
                qi = 0; correct = 0;
                wrongWords.clear();
                nextQ();
            }
            function startClusterQuiz(c) {
                const qs = shuffle(c.quiz || []).map(it => ({ c, it }));
                startQuiz(qs);
            }
            function startMixQuiz() {
                const list = filteredClusters();
                const all = [];
                list.forEach(c => (c.quiz || []).forEach(it => all.push({ c, it })));
                startQuiz(shuffle(all).slice(0, 10));
            }

            function fullSent(it) { return String(it.sent || "").replace(BLANK, it.ans); }
            function nextQ() {
                view = "play";
                const q = queue[qi];
                answered = null;
                const c = q.c, it = q.it;
                const rightW = c.words.find(w => w.hz === it.ans) || { hz: it.ans, py: "", hv: "", mean: "" };
                const others = shuffle(c.words.filter(w => w.hz !== it.ans)).slice(0, 3);
                opts = shuffle([rightW].concat(others));
                renderPlay();
            }

            function renderPlay() {
                const q = queue[qi], c = q.c, it = q.it;
                const done = Math.min(qi, total);
                const blankCls = answered == null ? "" : answered === it.ans ? "ok" : "bad";
                const blankText = answered == null ? "＿＿" : it.ans;
                const sentHTML = esc(it.sent).replace(BLANK, `<span class="g-cl-blank ${blankCls}">${esc(blankText)}</span>`);
                el.innerHTML = `<div class="g-cl-wrap">
                    <div class="g-cl-top">
                        <span><b>${esc(c.title)}</b>${q.retry ? ' · <span style="color:var(--ui-warning)">Ôn lại câu sai</span>' : ""}</span>
                        <span>${Math.min(qi + 1, queue.length)}/${queue.length}</span>
                    </div>
                    <div class="g-cl-bar"><i style="width:${Math.round(done / Math.max(1, total) * 100)}%"></i></div>
                    <div class="g-cl-sent">${sentHTML}</div>
                    <div class="g-cl-vi">${esc(it.vi)}</div>
                    <div class="g-cl-opts">${opts.map((o, i) => {
                        let cls = "";
                        if (answered != null) {
                            if (o.hz === it.ans) cls = "ok";
                            else if (o.hz === answered) cls = "bad";
                        }
                        return `<button type="button" class="g-cl-opt ${cls}" data-opt="${esc(o.hz)}"${answered != null ? " disabled" : ""}>${esc(o.hz)}${answered != null && o.py ? `<small>${esc(o.py)}</small>` : ""}</button>`;
                    }).join("")}</div>
                    ${answered != null ? `<div class="g-cl-why ${answered === it.ans ? "ok" : "bad"}"><b>${answered === it.ans ? "✓ Chính xác!" : "✗ Đáp án đúng: " + esc(it.ans)}</b><div>${esc(it.why || "")}</div></div>
                        <div class="g-cl-acts">
                            <button type="button" class="btn" data-say="${esc(fullSent(it))}">🔊 Nghe câu</button>
                            <button type="button" class="btn btn-primary" data-act="next">${qi + 1 < queue.length ? "Câu tiếp →" : "Xem kết quả"}</button>
                        </div>`
                        : `<div style="text-align:center"><button type="button" class="btn btn-sm" data-act="menu">◀ Đổi chùm</button></div>`}
                </div>`;
            }

            function choose(hz) {
                if (answered != null || view !== "play") return;
                const q = queue[qi], it = q.it, c = q.c;
                answered = hz;
                const ok = hz === it.ans;
                if (!q.retry) {
                    if (ok) correct++;
                    else {
                        const w = c.words.find(x => x.hz === it.ans);
                        if (w) wrongWords.set(w.hz, { hz: w.hz, py: w.py, mean: w.mean });
                        queue.push({ c, it, retry: true });
                    }
                }
                ctx.speak(fullSent(it));
                renderPlay();
            }

            function next() {
                qi++;
                if (qi < queue.length) { nextQ(); return; }
                const retried = queue.length - total;
                ctx.finish({
                    score: Math.round(correct * 100 / Math.max(1, total)),
                    unit: "%",
                    correct, total,
                    wrong: Array.from(wrongWords.values()),
                    note: retried ? `Có ${retried} câu sai đã được hỏi lại ở cuối.` : "Đúng hết ngay lần đầu!"
                });
            }

            const onClick = e => {
                const b = e.target.closest("button");
                if (!b || b.disabled || !el.contains(b)) return;
                if (b.dataset.kind) { pref.kind = b.dataset.kind; renderMenu(); return; }
                if (b.dataset.view) { const c = clusters.find(x => x.id === b.dataset.view); if (c) renderTable(c); return; }
                if (b.dataset.quiz) { const c = clusters.find(x => x.id === b.dataset.quiz); if (c) startClusterQuiz(c); return; }
                if (b.dataset.opt) { choose(b.dataset.opt); return; }
                if (b.dataset.say) { ctx.speak(b.dataset.say); return; }
                const act = b.dataset.act;
                if (act === "mix") startMixQuiz();
                else if (act === "menu") renderMenu();
                else if (act === "next") next();
            };
            const onKey = e => {
                if (view !== "play" || e.ctrlKey || e.metaKey || e.altKey) return;
                if (answered == null) {
                    const k = +e.key;
                    if (k >= 1 && k <= opts.length) { e.preventDefault(); choose(opts[k - 1].hz); }
                } else if (e.key === "Enter" || e.key === "ArrowRight") { e.preventDefault(); next(); }
            };
            el.addEventListener("click", onClick);
            document.addEventListener("keydown", onKey);
            ctx.onCleanup(() => { el.removeEventListener("click", onClick); document.removeEventListener("keydown", onKey); });
            renderMenu();
        }
    });
})();
