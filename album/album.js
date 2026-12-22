/* ==========================================================================
   ALBUM.JS — Album từ vựng HSK 1–6. CHỈ ĐỌC thẻ SRS của Lộ trình HSK (hsk_lotrinh_v1.srs), không ghi gì vào lịch ôn.
   Mốc của thẻ theo khoảng ôn iv: chưa có thẻ = khóa · < 7 ngày = xám · ≥ 7 = màu · ≥ 21 = viền vàng (quên thì iv về 0, thẻ xám lại).
   Hình: ảnh AI người dùng tự vẽ → emoji → ảnh Wikimedia → chính chữ Hán.
   "Mới đổi màu" đọc từ hoc_game_v1.up (hom_nay/game.js ghi khi ôn). URL ?w=<id thẻ> mở sẵn một thẻ, ?level=N chọn cấp.
   ========================================================================== */
(function () {
    "use strict";
    // Phải khớp với hsk_lotrinh.js (UNIT_SIZE, UNITS_PER_STAGE, id = "cấp-chữ")
    const UNIT_SIZE = { 1: 10, 2: 10, 3: 10, 4: 15, 5: 20, 6: 20 }, UNITS_PER_STAGE = 5, PAGE = 120, DAY = 86400000;
    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const fmt = n => Number(n || 0).toLocaleString("vi-VN");
    const read = k => { try { return JSON.parse(localStorage.getItem(k) || "null") || {}; } catch (e) { return {}; } };
    const clean = s => s.replace(/[（(]([^）)]*)[）)](?=[一-鿿])/g, "$1").replace(/\s*[（(][^）)]*[）)]\s*/g, "").replace(/\s+/g, "").trim() || s;
    const NAMES = ["Chưa có", "Thẻ xám", "Thẻ màu", "Thẻ vàng"];

    const LV = { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] }, BY = new Map();
    (window.HSK_VOCAB || []).forEach(r => {
        const w = { id: r[0] + "-" + r[1], lv: r[0], hz: clean(r[1]), py: r[2], vi: r[3], ex: r[4], exvi: r[6], hv: r[7] || "" };
        w.st = Math.floor(LV[w.lv].length / (UNIT_SIZE[w.lv] * UNITS_PER_STAGE));
        LV[w.lv].push(w); BY.set(w.id, w);
    });
    let SRS = {}, UP = {}, level = 0, shown = PAGE;
    const stageOf = w => { const c = SRS[w.id]; return !c ? 0 : (c.iv || 0) >= 21 ? 3 : (c.iv || 0) >= 7 ? 2 : 1; };
    function refresh() { SRS = read("hsk_lotrinh_v1").srs || {}; UP = read("hoc_game_v1").up || {}; }
    // Sắp lên mốc: thẻ xám đã ôn vài lần, hoặc thẻ màu gần 21 ngày
    const soon = w => { const iv = (SRS[w.id] || {}).iv || 0; return (iv >= 3 && iv < 7) || (iv >= 13 && iv < 21); };

    function pic(w) {
        const V = window.HocVisual;
        const ai = V && V.aiPhoto(w.hz), em = !ai && V ? V.emoji(w.hz) : "", ph = !ai && !em && V ? V.photo(w.hz) : "";
        return ai || ph ? `<img src="${esc(ai || ph)}" alt="" loading="lazy">` : em ? `<span class="em">${em}</span>` : `<span class="hzpic">${esc(w.hz.slice(0, 4))}</span>`;
    }
    function cardHTML(w) {
        const s = stageOf(w);
        return s ? `<button class="c s${s}" type="button" data-w="${esc(w.id)}" title="${esc(w.vi)}"><span class="pic">${pic(w)}</span><b>${esc(w.hz)}</b><small>${esc(w.py)}</small></button>`
            : `<button class="c s0" type="button" data-w="${esc(w.id)}" aria-label="Thẻ chưa có"><span class="pic"><span class="em">🔒</span></span><b>？</b><small>chưa học</small></button>`;
    }
    const countLv = lv => { const n = [0, 0, 0, 0]; LV[lv].forEach(w => n[stageOf(w)]++); return n; };

    function render() {
        const all = [0, 0, 0, 0], per = {};
        [1, 2, 3, 4, 5, 6].forEach(l => { per[l] = countLv(l); per[l].forEach((x, i) => { all[i] += x; }); });
        $("legend").innerHTML = `<h1>${fmt(all[1] + all[2] + all[3])} <small>/ ${fmt(BY.size)} thẻ</small></h1>
            <div class="lg"><span class="s1"><b>${fmt(all[1])}</b> xám<small>đang học</small></span><span class="s2"><b>${fmt(all[2])}</b> màu<small>nhớ được 7 ngày</small></span><span class="s3"><b>${fmt(all[3])}</b> vàng<small>nhớ được 21 ngày</small></span></div>`;
        const rec = Object.keys(UP).filter(id => BY.has(id) && UP[id].at > Date.now() - 7 * DAY && stageOf(BY.get(id)) >= UP[id].s).sort((a, b) => UP[b].at - UP[a].at).slice(0, 12);
        $("recent").hidden = !rec.length;
        $("recent").innerHTML = `<h2>✨ Mới đổi màu trong 7 ngày</h2><div class="row">${rec.map(id => cardHTML(BY.get(id))).join("")}</div>`;
        $("levels").innerHTML = [1, 2, 3, 4, 5, 6].map(l => { const n = per[l], t = LV[l].length, have = t - n[0];
            return `<button type="button" data-lv="${l}" class="${l === level ? "on" : ""}" aria-pressed="${l === level}" style="--c:var(--ui-hsk-${l})"><b>HSK ${l}</b><small>${fmt(have)}/${fmt(t)}</small><i><u style="width:${n[3] / t * 100}%"></u><s style="width:${n[2] / t * 100}%"></s></i></button>`; }).join("");
        const ns = LV[level].length ? LV[level][LV[level].length - 1].st + 1 : 0, cur = $("stage").value;
        $("stage").innerHTML = `<option value="">Mọi chặng HSK ${level}</option>` + Array.from({ length: ns }, (_, i) => `<option value="${i}">Chặng ${i + 1}</option>`).join("");
        $("stage").value = cur !== "" && +cur < ns ? cur : "";
        renderGrid();
    }
    function renderGrid() {
        const st = $("stage").value, f = $("filter").value;
        const list = LV[level].filter(w => (st === "" || w.st === +st) && (f === "all" || (f === "have" ? stageOf(w) > 0 : f === "soon" ? soon(w) : stageOf(w) === +f[1])));
        if (f === "soon") list.sort((a, b) => SRS[a.id].due - SRS[b.id].due);
        $("note").textContent = list.length ? `${fmt(list.length)} thẻ` : f === "all" ? "" : "Chưa có thẻ nào ở nhóm này.";
        $("grid").innerHTML = list.slice(0, shown).map(cardHTML).join("");
        $("more").hidden = list.length <= shown;
        $("more").textContent = `Xem thêm (còn ${fmt(list.length - shown)} thẻ)`;
    }
    function openCard(id) {
        const w = BY.get(id), d = $("dlg");
        if (!w) return;
        const s = stageOf(w), c = SRS[w.id] || {}, iv = c.iv || 0;
        const goal = s === 3 ? "" : s === 2 ? 21 : 7;
        const dd = Math.ceil((c.due - Date.now()) / DAY), due = !c.due ? "" : dd <= 0 ? "Đến hạn ôn hôm nay" : `Ôn lại sau ${dd} ngày`;
        d.innerHTML = `<button class="x" type="button" data-x aria-label="Đóng">✕</button>` + (s ? `
            <div class="big s${s}"><span class="pic">${pic(w)}</span></div>
            <div class="hz">${Array.from(w.hz).map(ch => /[一-鿿]/.test(ch) ? `<span data-zizu="${esc(ch)}">${esc(ch)}</span>` : esc(ch)).join("")} <button class="say" type="button" data-say="${esc(w.hz)}" aria-label="Nghe từ">🔊</button></div>
            <div class="py">${esc(w.py)}</div>${w.hv ? `<div class="hv">${esc(w.hv)}</div>` : ""}<div class="vi">${esc(w.vi)}</div>
            ${w.ex ? `<div class="ex"><span class="zh">${esc(w.ex)}</span> <button class="say" type="button" data-say="${esc(w.ex)}" aria-label="Nghe câu ví dụ">🔊</button><small>${esc(w.exvi)}</small></div>` : ""}
            <div class="prog"><span>${NAMES[s]} · khoảng ôn ${iv < 1 ? "dưới 1" : fmt(Math.round(iv))} ngày</span>${goal ? `<i><u style="width:${Math.min(100, iv / goal * 100)}%"></u></i><small>Đạt ${goal} ngày thì ${goal === 7 ? "lên màu" : "viền vàng"}. ${due}</small>` : `<small>${due}</small>`}</div>
            ${window.HocVisual ? HocVisual.barHTML(w.hz, { photo: false, emoji: false }) : ""}`
            : `<div class="big s0"><span class="pic"><span class="em">🔒</span></span></div><p>Thẻ này ở HSK ${w.lv}, chặng ${w.st + 1}. Học bài chứa từ này để mở thẻ.</p><a class="btn" href="../hsk_lotrinh/hsk_lotrinh.html?level=${w.lv}">Mở Lộ trình HSK ${w.lv}</a>`);
        if (!d.open) d.showModal();
        if (s) say(w.hz);
    }
    function say(t) {
        if (!("speechSynthesis" in window)) return;
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(t); u.lang = "zh-CN"; u.rate = 0.85; speechSynthesis.speak(u);
    }
    $("levels").onclick = e => { const b = e.target.closest("[data-lv]"); if (b) { level = +b.dataset.lv; shown = PAGE; $("stage").value = ""; render(); } };
    $("stage").onchange = $("filter").onchange = () => { shown = PAGE; renderGrid(); };
    $("more").onclick = () => { shown += PAGE; renderGrid(); };
    document.addEventListener("click", e => { const c = e.target.closest("[data-w]"); if (c) openCard(c.dataset.w); });
    $("dlg").addEventListener("click", e => {
        const s = e.target.closest("[data-say]");
        if (s) say(s.dataset.say);
        else if (e.target === $("dlg") || e.target.closest("[data-x]")) $("dlg").close();
    });
    // Bảng Họ chữ / Nét viết gắn vào body nên nằm dưới <dialog> dạng modal: đóng thẻ trước khi mở các bảng đó
    window.addEventListener("click", e => { if ($("dlg").open && e.target.closest && e.target.closest("#dlg [data-zizu], #dlg [data-hv-write]")) $("dlg").close(); }, true);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) { refresh(); render(); } });

    refresh();
    const q = new URLSearchParams(location.search), w0 = BY.get(q.get("w") || "");
    const lvHave = [6, 5, 4, 3, 2, 1].find(l => LV[l].some(w => SRS[w.id]));
    level = w0 ? w0.lv : /^[1-6]$/.test(q.get("level") || "") ? +q.get("level") : lvHave || 1;
    if (!w0 && LV[level].some(w => SRS[w.id])) $("filter").value = "have";
    render();
    if (w0) openCard(w0.id);
    window.__AL = { refresh, render, stageOf, LV };
})();
