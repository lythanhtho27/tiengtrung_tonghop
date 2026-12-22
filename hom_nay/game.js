/* ==========================================================================
   HOM_NAY/GAME.JS — phần trò chơi của Buổi học hôm nay (window.HNGame), nạp trước hom_nay.js
     ⚔️ Đấu trùm: thanh trận đấu phía trên thẻ ôn. Đúng → trùm mất máu (đúng liên tiếp đánh mạnh hơn), sai → mất tim.
        Chỉ là lớp hiển thị: KHÔNG đổi mức chấm hay lịch ôn. Hết tim thì trùm hồi 30% máu, phiên ôn vẫn chạy tiếp.
        Trùm chưa hạ xong thì giữ nguyên máu cho phiên sau.
     🕵️ Hồ sơ vụ án (case_data.js): mỗi ngày ôn xong mở 1 manh mối; đủ 7 thì chọn thủ phạm + bằng chứng.
     🖼️ Thẻ album đổi màu: ghi lại từ HSK vừa lên mốc 7 / 21 ngày (trang album/).
   Key hoc_game_v1 (được đồng bộ) = { v, boss{i, hp, hearts, at}, kills{"0": n}, best (chuỗi đúng dài nhất),
        cases{c1: {open: [ngày…], tries, done: ngày, at}}, up{"5-词": {s: 2|3, at}} }
   ========================================================================== */
(function () {
    "use strict";
    const KEY = "hoc_game_v1", HEARTS = 5, UP_MAX = 80;
    // Thứ tự cố định: ảnh hom_nay/boss/<thứ tự>.webp, số lần hạ lưu theo thứ tự này
    const BOSSES = [
        ["瞌睡虫", "Kēshuì Chóng", "Sâu Ngủ Gật", "🐛"], ["健忘鱼", "Jiànwàng Yú", "Cá Đãng Trí", "🐟"],
        ["拖延龟", "Tuōyán Guī", "Rùa Trì Hoãn", "🐢"], ["马虎虎", "Mǎhu Hǔ", "Hổ Cẩu Thả", "🐯"],
        ["迷糊熊", "Míhu Xióng", "Gấu Lơ Mơ", "🐻"], ["捣蛋猴", "Dǎodàn Hóu", "Khỉ Phá Đám", "🐵"],
        ["谐音狐", "Xiéyīn Hú", "Cáo Đồng Âm", "🦊"], ["错字蛛", "Cuòzì Zhū", "Nhện Chữ Sai", "🕷️"],
        ["懒惰龙", "Lǎnduò Lóng", "Rồng Lười", "🐉"], ["偷词蝠", "Tōucí Fú", "Dơi Trộm Từ", "🦇"],
        ["乱调章鱼", "Luàndiào Zhāngyú", "Bạch Tuộc Loạn Thanh", "🐙"], ["遗忘王", "Yíwàng Wáng", "Vua Lãng Quên", "👹"],
    ];
    const $ = id => document.getElementById(id);
    const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
    const isObj = o => !!o && typeof o === "object" && !Array.isArray(o);
    const calm = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

    function load() {
        let o = null;
        try { o = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
        o = isObj(o) ? o : {};
        o.v = 1;
        ["boss", "kills", "cases", "up"].forEach(k => { if (!isObj(o[k])) o[k] = {}; });
        return o;
    }
    function store(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { console.warn("Không lưu được " + KEY, e); } }
    function patch(fn) { const o = load(); fn(o); store(o); return o; }      // đọc lại ngay trước khi ghi (tab khác có thể vừa ghi)

    // ====================================================================== ⚔️ Đấu trùm
    const maxHp = i => 130 + 10 * i;
    const dmgOf = combo => combo >= 8 ? 20 : combo >= 5 ? 15 : combo >= 3 ? 12 : 10;
    let fight = null;      // trận trong phiên hiện tại (null = tắt)

    function curBoss() {
        const b = load().boss, i = Number.isInteger(b.i) ? ((b.i % BOSSES.length) + BOSSES.length) % BOSSES.length : 0;
        return { i, hp: b.hp > 0 ? Math.min(b.hp, maxHp(i)) : maxHp(i), hearts: b.hearts > 0 ? Math.min(b.hearts, HEARTS) : HEARTS };
    }
    function bossPic(i, cls) {
        return `<span class="${cls}"><img src="boss/${i}.webp" alt="" onerror="this.replaceWith(document.createTextNode('${BOSSES[i][3]}'))"></span>`;
    }
    function start(on) {
        fight = on ? Object.assign(curBoss(), { combo: 0, maxCombo: 0, killed: [], hits: 0 }) : null;
        ups = [];
        drawBar();
    }
    function saveFight() {
        const f = fight;
        patch(o => { o.boss = { i: f.i, hp: f.hp, hearts: f.hearts, at: Date.now() }; o.best = Math.max(o.best || 0, f.maxCombo); });
    }
    function drawBar() {
        const box = $("boss-bar");
        if (!box) return;
        box.hidden = !fight;
        if (!fight) { box.innerHTML = ""; return; }
        const b = BOSSES[fight.i], m = maxHp(fight.i);
        box.innerHTML = `${bossPic(fight.i, "bb-pic")}
            <div class="bb-mid"><div class="bb-name"><b class="cn">${b[0]}</b> <span>${esc(b[2])}</span><em id="bb-combo"></em></div>
                <div class="bb-hp" role="progressbar" aria-label="Máu của trùm" aria-valuemin="0" aria-valuemax="${m}"><i></i><small></small></div></div>
            <div class="bb-hearts" title="Sai thì mất tim; 5 câu đúng liên tiếp hồi 1 tim"></div>`;
        paint();
    }
    function paint() {
        const box = $("boss-bar"), f = fight, m = maxHp(f.i);
        const hp = box.querySelector(".bb-hp");
        hp.setAttribute("aria-valuenow", f.hp);
        hp.querySelector("i").style.width = (f.hp / m * 100) + "%";
        hp.querySelector("small").textContent = `${f.hp}/${m}`;
        $("bb-combo").textContent = f.combo >= 2 ? `🔥 ×${f.combo}` : "";
        const h = box.querySelector(".bb-hearts");
        h.setAttribute("aria-label", `Còn ${f.hearts} tim`);
        h.innerHTML = Array.from({ length: HEARTS }, (_, k) => `<i class="${k < f.hearts ? "" : "off"}">♥</i>`).join("");
    }
    function fx(cls, text) {
        const box = $("boss-bar");
        if (!box) return;
        const fl = document.createElement("span");
        fl.className = "bb-float " + cls; fl.textContent = text;
        box.appendChild(fl);
        setTimeout(() => fl.remove(), 900);
        if (calm()) return;
        box.classList.remove("hit", "hurt");
        void box.offsetWidth;      // chạy lại hiệu ứng rung
        box.classList.add(cls);
    }
    /* Gọi mỗi khi có kết quả của một thẻ (it = mục trong hàng đợi). Mỗi thẻ chỉ tính một lần; nếu người học bấm
       "Từ tôi gõ cũng đúng nghĩa" thì kết quả sai → đúng được hoàn lại. */
    function answer(it, ok) {
        const f = fight;
        if (!f || !it || it.bossOk === ok) return "";
        if (it.bossOk !== undefined) {
            if (!ok) return "";
            Object.assign(f, it.bossUndo);      // trả lại trạng thái trước khi bị tính sai
        }
        it.bossOk = ok;
        it.bossUndo = { hp: f.hp, hearts: f.hearts, combo: f.combo };
        let msg = "";
        if (ok) {
            f.combo++; f.hits++;
            f.maxCombo = Math.max(f.maxCombo, f.combo);
            const d = it.again ? 6 : dmgOf(f.combo);
            f.hp = Math.max(0, f.hp - d);
            if (f.combo % 5 === 0 && f.hearts < HEARTS) f.hearts++;
            if (!f.hp) {
                const dead = f.i;
                patch(o => { o.kills[dead] = (o.kills[dead] || 0) + 1; });
                f.killed.push(dead);
                f.i = (dead + 1) % BOSSES.length;
                f.hp = maxHp(f.i); f.hearts = HEARTS;
                msg = `🏆 Hạ được ${BOSSES[dead][2]}! ${BOSSES[f.i][2]} xuất hiện.`;
                drawBar();
            } else paint();
            fx("hit", "−" + d);
        } else {
            f.combo = 0;
            if (!it.again) f.hearts--;          // thẻ hỏi lại mà vẫn quên thì không trừ thêm tim
            if (f.hearts <= 0) {
                f.hearts = HEARTS;
                f.hp = Math.min(maxHp(f.i), f.hp + Math.round(maxHp(f.i) * 0.3));
                msg = `💨 Hết tim! ${BOSSES[f.i][2]} hồi 30% máu, bạn được hồi đủ tim. Cứ ôn tiếp nhé.`;
            }
            paint();
            fx("hurt", "−♥");
        }
        saveFight();
        return msg;
    }
    // Khối tổng kết ở màn kết quả phiên ôn: trận đấu + thẻ album vừa đổi màu
    function resultHTML() {
        const f = fight, out = [];
        if (f && (f.hits || f.killed.length)) {
            const kills = load().kills, total = Object.keys(kills).reduce((a, k) => a + (kills[k] || 0), 0);
            out.push(`<div class="card g-res"><h3>⚔️ Đấu trùm</h3>
                ${f.killed.length ? `<div class="g-kills">${f.killed.map(i => `<div>${bossPic(i, "g-kpic")}<b class="cn">${BOSSES[i][0]}</b><small>${esc(BOSSES[i][1])}<br>${esc(BOSSES[i][2])}</small></div>`).join("")}</div>` : ""}
                <p>${f.killed.length ? `Hạ <b>${f.killed.length}</b> trùm phiên này. ` : ""}${esc(BOSSES[f.i][2])} còn <b>${f.hp}/${maxHp(f.i)}</b> máu, đánh tiếp ở phiên sau.</p>
                <p class="muted">🔥 Chuỗi đúng dài nhất phiên này: ${f.maxCombo} · 🏆 Tổng số trùm đã hạ: ${total}</p></div>`);
        }
        if (ups.length) {
            const gold = ups.filter(u => u.s === 3).length, col = ups.length - gold;
            out.push(`<div class="card g-res"><h3>🖼️ Album từ vựng</h3>
                <p>${[col ? `<b>${col}</b> thẻ lên màu` : "", gold ? `<b>${gold}</b> thẻ viền vàng` : ""].filter(Boolean).join(", ")}.</p>
                <div class="g-ups">${ups.slice(0, 12).map(u => `<a class="g-up s${u.s}" href="../album/album.html?w=${encodeURIComponent(u.id)}">${upPic(u.hz)}<b class="cn">${esc(u.hz)}</b></a>`).join("")}</div>
                <p><a href="../album/album.html">Mở album ›</a></p></div>`);
        }
        return out.join("");
    }
    function upPic(hz) {
        const V = window.HocVisual, p = V && V.aiPhoto ? V.aiPhoto(hz) : "", e = p || !V ? "" : V.emoji(hz);
        return p ? `<img src="${esc(p)}" alt="" loading="lazy">` : `<span class="g-uic ${e ? "" : "cn"}">${esc(e || Array.from(hz)[0])}</span>`;
    }
    function end() { fight = null; drawBar(); }

    // ====================================================================== 🖼️ Thẻ album đổi mốc
    let ups = [];
    const stage = iv => iv >= 21 ? 3 : iv >= 7 ? 2 : 1;
    function cardMoved(id, hz, oldIv, newIv) {
        const a = stage(oldIv || 0), b = stage(newIv || 0);
        if (b <= a) return;
        const i = ups.findIndex(u => u.id === id);
        if (i >= 0) ups.splice(i, 1);
        ups.unshift({ id, hz, s: b });
        patch(o => {
            o.up[id] = { s: b, at: Date.now() };
            const ks = Object.keys(o.up).sort((x, y) => o.up[y].at - o.up[x].at);
            ks.slice(UP_MAX).forEach(k => delete o.up[k]);
        });
    }

    // ====================================================================== 🕵️ Hồ sơ vụ án
    const CASES = window.HN_CASES || [];
    const NC = 7;
    let env = { ready: () => false, today: () => "", speak: () => {} };      // hom_nay.js truyền vào qua init()
    let showPy = true, view = null;       // view = { id, step: "read"|"who"|"key"|"wrong", who }

    const rec = (o, id) => (o.cases[id] && Array.isArray(o.cases[id].open)) ? o.cases[id] : { open: [], tries: 0, at: 0 };
    // Vụ đang điều tra: vụ đầu tiên chưa phá (theo thứ tự trong case_data.js)
    function curCase() { const o = load(); return CASES.find(c => !rec(o, c.id).done) || null; }
    // Hôm nay đã mở manh mối ở bất kỳ vụ nào chưa (mỗi ngày một manh mối)
    function openedToday() { const o = load(), t = env.today(); return Object.keys(o.cases).some(id => rec(o, id).open.includes(t)); }
    function state() {
        const c = curCase();
        if (!c) return { c: null, solved: CASES.length };
        const r = rec(load(), c.id), n = Math.min(NC, r.open.length);
        return { c, r, n, full: n >= NC, can: n < NC && !openedToday() && env.ready(), used: openedToday() };
    }
    function openClue() {
        const s = state();
        if (!s.c || !s.can) return false;
        patch(o => { const r = rec(o, s.c.id); r.open = r.open.concat(env.today()); r.at = Date.now(); o.cases[s.c.id] = r; });
        return true;
    }
    function renderCard() {
        const box = $("case-box");
        if (!box) return;
        box.hidden = !CASES.length;
        if (!CASES.length) return;
        const o = load(), s = state(), solved = CASES.filter(c => rec(o, c.id).done);
        const old = solved.length ? `<details class="cs-old"><summary>📁 Vụ đã phá (${solved.length}/${CASES.length})</summary>${solved.map(c => `<button class="btn btn-sm" type="button" data-case="${c.id}">${c.ic} <span class="cn">${c.t}</span></button>`).join("")}</details>` : "";
        if (!s.c) { box.innerHTML = `<h2>🕵️ Hồ sơ vụ án</h2><p class="muted">Bạn đã phá hết ${CASES.length} vụ án. Chạm để đọc lại.</p>${old}`; return; }
        const dots = Array.from({ length: NC }, (_, i) => `<i class="${i < s.n ? "on" : ""}">${i < s.n ? s.c.clues[i].ic : i + 1}</i>`).join("");
        const note = s.full ? "Đủ 7 manh mối. Đến lúc phá án!" : s.can ? "Bạn đã ôn xong hôm nay, có manh mối mới!"
            : s.used ? "Hôm nay đã mở manh mối. Mai ôn xong sẽ có manh mối tiếp theo." : "🔒 Ôn xong bước 1 (hoặc ôn đủ 20 lượt) để mở manh mối hôm nay.";
        box.innerHTML = `<div class="step-head"><h2>🕵️ Hồ sơ vụ án</h2><span class="tag ${s.full || s.can ? "todo" : ""}">${s.n}/${NC} manh mối</span></div>
            <p class="cs-t">${s.c.ic} <b class="cn">${s.c.t}</b> · ${esc(s.c.tv)}</p>
            <div class="cs-dots" aria-hidden="true">${dots}</div><p class="muted">${note}</p>
            <button class="btn ${s.full || s.can ? "btn-primary" : ""}" type="button" data-case="${s.c.id}" ${s.can ? "data-clue" : ""}>${s.full ? "🔎 Phá án" : s.can ? `🔎 Mở manh mối ${s.n + 1}` : "Đọc hồ sơ"}</button>${old}`;
    }
    // Chữ đa âm / chữ chưa có trong từ điển xuất hiện trong các vụ án (từ → pinyin từng chữ), ghi đè kết quả của HocLookup
    const PY_FIX = [["得", "de"], ["来得及", "lái de jí"], ["熊婶", "xióng shěn"], ["铃铛", "líng dang"], ["獾", "huān"], ["阿呱", "ā guā"], ["打湿", "dǎ shī"], ["打鼓", "dǎ gǔ"],
        ["穿着", "chuān zhe"], ["睡着的", "shuì zhe de"], ["量了量", "liáng le liáng"], ["招领处", "zhāo lǐng chù"], ["重新", "chóng xīn"], ["哪儿", "nǎ r"], ["那儿", "nà r"], ["一点儿", "yì diǎn r"]];
    function pysOf(text) {
        const pys = HocLookup.pinyinOf(text), at = [];      // at[i] = thứ tự chữ Hán của ký tự i
        let k = 0;
        for (let i = 0; i < text.length; i++) at[i] = /[㐀-鿿]/.test(text[i]) ? k++ : -1;
        PY_FIX.forEach(([w, py]) => { const p = py.split(" "); for (let i = text.indexOf(w); i >= 0; i = text.indexOf(w, i + 1)) p.forEach((x, j) => { pys[at[i + j]] = x; }); });
        return pys;
    }
    const lineHTML = p => `<div class="cs-line"><div class="cs-zh" data-lk-text="${esc(p[0])}" data-vi="${esc(p[1])}">${window.HocLookup ? HocLookup.rubyHTML(p[0], pysOf(p[0])) : esc(p[0])}</div>
        <button class="cs-say" type="button" data-cs-say="${esc(p[0])}" aria-label="Nghe câu này">🔊</button>
        <details><summary>Dịch</summary><div>${esc(p[1])}</div></details></div>`;
    function openCase(id) { view = { id, step: "read" }; renderCase(true); }
    function closeCase() {
        const ov = $("cs-ov");
        if (ov) ov.remove();
        view = null;
        if (window.HocLookup) HocLookup.close();
        if ("speechSynthesis" in window) speechSynthesis.cancel();
        renderCard();
        document.dispatchEvent(new CustomEvent("hngame:case"));
    }
    function renderCase(top) {
        const c = CASES.find(x => x.id === view.id);
        if (!c) return;
        const r = rec(load(), c.id), n = Math.min(NC, r.open.length), done = !!r.done;
        let ov = $("cs-ov");
        if (!ov) {
            ov = document.createElement("div");
            ov.id = "cs-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "Hồ sơ vụ án");
            document.body.appendChild(ov);
            ov.addEventListener("click", onCaseClick);
            if (window.HocLookup) HocLookup.attach(ov, { getSrc: () => "Hồ sơ vụ án", speak: t => env.speak(t), getContextVi: p => p.getAttribute("data-vi") || "",
                getSentenceVi: (p, zh) => zh === p.getAttribute("data-lk-text") ? p.getAttribute("data-vi") || "" : "" });
        }
        const whoBtn = (w, act) => `<button class="cs-who" type="button" ${act ? `data-who="${w.id}"` : "disabled"}><span>${w.ic}</span><b class="cn">${w.zh}</b><small>${esc(w.vi)}<br>${esc(w.note)}</small></button>`;
        const who = c.who.find(w => w.id === view.who);
        let tail = "";
        if (done) {
            const cul = c.who.find(w => w.id === c.ans);
            tail = `<section class="cs-sec cs-end"><h3>✅ Đã phá án: ${cul.ic} ${esc(cul.vi)}</h3>${c.end.map(lineHTML).join("")}
                <h4>Vì sao không phải người khác?</h4><ul>${c.who.filter(w => w.id !== c.ans).map(w => `<li>${w.ic} ${esc(c.out[w.id])}</li>`).join("")}</ul></section>`;
        } else if (n >= NC) {
            tail = view.step === "key"
                ? `<section class="cs-sec cs-solve"><h3>Manh mối nào chứng minh rõ nhất là ${who.ic} ${esc(who.vi)}?</h3><div class="cs-keys">${c.clues.map((q, i) => `<button class="btn" type="button" data-key="${i}">${i + 1}. ${q.ic} ${esc(q.tv)}</button>`).join("")}</div><button class="btn btn-ghost" type="button" data-back>← Chọn lại người</button></section>`
                : `<section class="cs-sec cs-solve"><h3>🔎 ${esc(c.ask)}</h3>${view.msg ? `<p class="cs-msg">${view.msg}</p>` : ""}<div class="cs-whos">${c.who.map(w => whoBtn(w, true)).join("")}</div></section>`;
        } else tail = `<p class="cs-wait">🔒 Còn ${NC - n} manh mối. Mỗi ngày ôn xong mở thêm một manh mối.</p>`;
        ov.innerHTML = `<div class="cs-box ${showPy ? "" : "no-py"}"><header><b>${c.ic} <span class="cn">${c.t}</span></b><button class="btn btn-sm" type="button" data-py>Pinyin: ${showPy ? "bật" : "tắt"}</button><button class="btn btn-ghost" type="button" data-close aria-label="Đóng">✕</button></header>
            <div class="cs-body"><h2>${esc(c.tv)}</h2><p class="muted">Chạm chữ để tra từ.</p>
            <section class="cs-sec">${c.intro.map(lineHTML).join("")}</section>
            ${n >= NC && !done ? "" : `<h3>Bốn nhân vật</h3><div class="cs-whos">${c.who.map(w => whoBtn(w, false)).join("")}</div>`}
            ${c.clues.slice(0, n).map((q, i) => `<section class="cs-sec cs-clue" data-n="${i}"><h3>${q.ic} Manh mối ${i + 1}: ${esc(q.tv)}</h3>${q.p.map(lineHTML).join("")}</section>`).join("")}${tail}</div></div>`;
        const body = ov.querySelector(".cs-body");
        if (top && n && !done) {      // mở hồ sơ: tới manh mối mới nhất (đủ 7 thì tới phần phá án)
            const t = n >= NC ? ov.querySelector(".cs-solve") : ov.querySelector(`.cs-clue[data-n="${n - 1}"]`);
            if (t) body.scrollTop = t.offsetTop - 12;
        }
    }
    function onCaseClick(e) {
        const q = s => e.target.closest(s), c = CASES.find(x => x.id === view.id), body = () => document.querySelector("#cs-ov .cs-body");
        if (e.target.id === "cs-ov" || q("[data-close]")) { closeCase(); return; }
        if (q("[data-py]")) { showPy = !showPy; const y = body().scrollTop; renderCase(); body().scrollTop = y; return; }
        const say = q("[data-cs-say]");
        if (say) { env.speak(say.dataset.csSay); return; }
        const toSolve = () => { renderCase(); const t = document.querySelector("#cs-ov .cs-solve, #cs-ov .cs-end"); if (t) body().scrollTop = t.offsetTop - 12; };
        if (q("[data-back]")) { view.step = "read"; view.msg = ""; toSolve(); return; }
        const w = q("[data-who]");
        if (w) { view.who = w.dataset.who; view.step = "key"; view.msg = ""; toSolve(); return; }
        const k = q("[data-key]");
        if (k) {
            const okWho = view.who === c.ans, okKey = c.keys.includes(+k.dataset.key);
            patch(o => { const r = rec(o, c.id); r.tries = (r.tries || 0) + 1; r.at = Date.now(); if (okWho && okKey) r.done = env.today(); o.cases[c.id] = r; });
            if (!(okWho && okKey)) {
                view.step = "read";
                view.msg = okWho ? "🤔 Người này rất đáng ngờ, nhưng manh mối đó chưa đủ chứng minh. Tìm chỗ mâu thuẫn hoặc dấu vết chỉ người đó mới có."
                    : "❌ Chưa đúng. " + esc(c.out[view.who]);
            }
            toSolve();
        }
    }
    document.addEventListener("click", e => {
        const b = e.target.closest("[data-case]");
        if (!b) return;
        if (b.hasAttribute("data-clue")) openClue();
        openCase(b.dataset.case);
    });
    // Hồ sơ đang mở: phím tắt không lọt xuống trang; Esc đóng (nếu bảng Họ chữ / Nét viết đang mở thì để bảng đó xử lý)
    window.addEventListener("keydown", e => {
        if (!view || $("zz-ov") || document.querySelector(".hv-ov")) return;
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeCase(); }
    }, true);

    window.HNGame = {
        init(o) { env = Object.assign(env, o); },
        start, answer, resultHTML, end, cardMoved, renderCard, caseState: state, openCase,
        active: () => !!fight, load, pysOf, BOSSES, _fight: () => fight,
    };
})();
