/* ==========================================================================
   HOM_NAY/GAME.JS — phần trò chơi của Buổi học hôm nay (window.HNGame), nạp trước hom_nay.js
     ⚔️ Đấu trùm: thanh trận đấu phía trên thẻ ôn. Đúng → trùm mất máu (đúng liên tiếp đánh mạnh hơn), sai → mất tim.
        Chỉ là lớp hiển thị: KHÔNG đổi mức chấm hay lịch ôn. Hết tim thì trùm hồi 30% máu, phiên ôn vẫn chạy tiếp.
        Trùm chưa hạ xong thì giữ nguyên máu cho phiên sau.
        🎯 Điểm yếu (WEAK): câu đúng kiểu trùm sợ thì sát thương ×2. 🛡️ Lính: từ vừa quên đứng cạnh trùm, nhớ lại đúng thì
        đánh mạnh (HIT_MIN). ✨ Chiêu: cứ 5 câu đúng liên tiếp được 1 lượt chọn đòn mạnh / hồi tim / khiên (phím Q W E).
     📜 Những trang nhật ký bị xé (tale_data.js): hạ một trùm mở một cảnh truyện, cảnh 1 mở sẵn.
     🕵️ Hồ sơ vụ án (case_data.js): mỗi ngày ôn xong mở 1 manh mối; đủ 7 thì chọn thủ phạm + bằng chứng.
     🖼️ Thẻ album đổi màu: ghi lại từ HSK vừa lên mốc 7 / 21 ngày (trang album/).
   Key hoc_game_v1 (được đồng bộ) = { v, boss{i, hp, hearts, m (máu tối đa lúc lưu), sp, sh, at}, tale{n (số cảnh đã mở thêm), r (số cảnh đã đọc)}, kills{"0": n}, best (chuỗi đúng dài nhất),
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
        ["boss", "kills", "cases", "up", "tale"].forEach(k => { if (!isObj(o[k])) o[k] = {}; });
        return o;
    }
    function store(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { console.warn("Không lưu được " + KEY, e); } }
    function patch(fn) { const o = load(); fn(o); store(o); return o; }      // đọc lại ngay trước khi ghi (tab khác có thể vừa ghi)

    // ====================================================================== ⚔️ Đấu trùm
    // Máu tính cho ~20–25 câu đúng mỗi trùm (khoảng 2 trùm/ngày khi ôn 50 thẻ), để truyện 24 cảnh kéo dài hơn một tuần
    const maxHp = i => 400 + 20 * i;
    const HIT_MIN = 25, HIT_BIG = 40, SP_MAX = 3;
    // Điểm yếu từng trùm (theo thứ tự BOSSES): q = các dạng câu hỏi / kiểu thẻ lật tính là trúng; f = xét theo thẻ.
    // Dạng nào người học đã tắt hết (env.can) thì trùm đổi sang sợ "từ bạn từng quên".
    const FORGOT = { t: "từ bạn từng quên", f: x => x.lapses > 0 };
    const WEAK = [
        { t: "câu nghe", q: ["lchz", "ltype", "listen"] }, { t: "từ mới học", f: x => x.iv < 7 },
        { t: "thẻ quá hạn từ 2 ngày", f: x => x.over >= 2 }, { t: "câu chọn từ", q: ["mchz", "type", "vi", "cf"] },
        { t: "câu chọn nghĩa", q: ["pick", "hz", "ss"] }, { t: "câu điền từ, đi cặp", q: ["mcloze", "colloc", "cloze", "ss"] },
        { t: "câu nghe, thanh điệu", q: ["lchz", "ltype", "listen", "tone"] }, { t: "câu ghép chữ", q: ["build", "type", "vi"] },
        { t: "từ đã thuộc lâu", f: x => x.iv >= 21 }, { t: "câu nhìn nghĩa nhớ chữ", q: ["mchz", "build", "type", "vi"] },
        { t: "câu thanh điệu, câu nghe", q: ["tone", "lchz", "ltype", "listen"] }, FORGOT,
    ];
    const weakOf = i => { const w = WEAK[i]; return w.q && !w.q.some(q => env.can(q)) ? FORGOT : w; };
    function hitsWeak(it) {
        const x = env.info(it), w = weakOf(fight.i);
        return !!x && (w.q ? w.q.includes(x.k) : w.f(x));
    }
    const dmgOf = combo => combo >= 8 ? 20 : combo >= 5 ? 15 : combo >= 3 ? 12 : 10;
    let fight = null;      // trận trong phiên hiện tại (null = tắt)

    function curBoss() {
        const b = load().boss, i = Number.isInteger(b.i) ? ((b.i % BOSSES.length) + BOSSES.length) % BOSSES.length : 0;
        const m = maxHp(i), old = b.m || 130 + 10 * i;       // bản lưu cũ chưa có m: đổi máu theo tỉ lệ
        return { i, hp: b.hp > 0 ? Math.max(1, Math.min(m, Math.round(b.hp / old * m))) : m, sp: Math.min(b.sp || 0, SP_MAX), sh: b.sh ? 1 : 0, hearts: b.hearts > 0 ? Math.min(b.hearts, HEARTS) : HEARTS };
    }
    function bossPic(i, cls) {
        return `<span class="${cls}"><img src="boss/${i}.webp" alt="" onerror="this.replaceWith(document.createTextNode('${BOSSES[i][3]}'))"></span>`;
    }
    function start(on) {
        fight = on ? Object.assign(curBoss(), { combo: 0, maxCombo: 0, killed: [], hits: 0, min: [], pages: 0, used: 0 }) : null;
        ups = [];
        drawBar();
    }
    function saveFight() {
        const f = fight;
        patch(o => { o.boss = { i: f.i, hp: f.hp, hearts: f.hearts, m: maxHp(f.i), sp: f.sp, sh: f.sh, at: Date.now() }; o.best = Math.max(o.best || 0, f.maxCombo); });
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
            <div class="bb-hearts" title="Sai thì mất tim"></div>
            <div class="bb-row"><span class="bb-weak" id="bb-weak"></span><span class="bb-min" id="bb-min"></span><span class="bb-sk" id="bb-sk"></span></div>`;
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
        h.innerHTML = Array.from({ length: HEARTS }, (_, k) => `<i class="${k < f.hearts ? "" : "off"}">♥</i>`).join("") + (f.sh ? `<b title="Khiên: đỡ một lần sai">🛡️</b>` : "");
        const hot = !!cur && cur.bossOk === undefined && hitsWeak(cur), wk = $("bb-weak");
        wk.classList.toggle("on", hot);
        wk.textContent = `🎯 Sợ ${weakOf(f.i).t}${hot ? " · ×2!" : ""}`;
        // lính: từ đang được hỏi thì giấu chữ để không lộ đáp án
        const ask = cur && !curOpen ? env.keys(cur) : [];
        $("bb-min").innerHTML = f.min.length ? `Lính: ${f.min.slice(-4).map(w => `<b class="cn">${ask.includes(w) ? "？" : esc(w)}</b>`).join("")}${f.min.length > 4 ? ` +${f.min.length - 4}` : ""}` : "";
        $("bb-sk").innerHTML = f.sp ? `<em>✨ Chiêu${f.sp > 1 ? ` ×${f.sp}` : ""}:</em>${SKILLS.map(([k, ic, name, key]) => `<button type="button" data-skill="${k}"${k === "heal" && f.hearts >= HEARTS || k === "shield" && f.sh ? " disabled" : ""} title="${name} (phím ${key})">${ic} ${name}</button>`).join("")}` : "";
    }
    const SKILLS = [["hit", "⚔️", "Đòn mạnh", "Q"], ["heal", "❤️", "Hồi 2 tim", "W"], ["shield", "🛡️", "Khiên", "E"]];
    let cur = null, curOpen = false;       // thẻ đang hiện, đã lật chưa (do hom_nay.js báo)
    function card(it, open) { cur = it; curOpen = !!open; if (fight && $("bb-weak")) paint(); }
    // Trừ máu; hết máu thì sang trùm sau và mở thêm một cảnh truyện. Trả câu thông báo nếu vừa hạ trùm.
    function strike(d) {
        const f = fight;
        f.hp = Math.max(0, f.hp - d);
        let msg = "";
        if (!f.hp) {
            const dead = f.i;
            let page = 0;
            patch(o => {
                o.kills[dead] = (o.kills[dead] || 0) + 1;
                if (TALE && 1 + (o.tale.n || 0) < TALE.s.length) { o.tale.n = (o.tale.n || 0) + 1; page = 1 + o.tale.n; }
            });
            f.killed.push(dead);
            if (page) f.pages++;
            f.i = (dead + 1) % BOSSES.length;
            f.hp = maxHp(f.i); f.hearts = HEARTS;
            msg = `🏆 Hạ được ${BOSSES[dead][2]}!${page ? ` 📜 Tìm lại được một trang: mở cảnh ${page}.` : ""} ${BOSSES[f.i][2]} xuất hiện.`;
            drawBar();
        } else paint();
        fx("hit", "−" + d);
        return msg;
    }
    function skill(k) {
        const f = fight;
        if (!f || !f.sp || (k === "heal" && f.hearts >= HEARTS) || (k === "shield" && f.sh)) return "";
        f.sp--; f.used++;
        let msg = "";
        if (k === "hit") msg = strike(HIT_BIG);
        else { if (k === "heal") f.hearts = Math.min(HEARTS, f.hearts + 2); else f.sh = 1; paint(); fx("heal", k === "heal" ? "+♥♥" : "🛡️"); }
        saveFight();
        return msg;
    }
    // Trả lời sai nhưng người học tự chấm Khó trở lên (vd gõ nhầm): từ đó không bị hỏi lại nên cho lính rút đi
    function drop(it) {
        if (!fight) return;
        const ks = env.keys(it);
        fight.min = fight.min.filter(w => !ks.includes(w));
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
            const u = it.bossUndo;              // trả lại trạng thái trước khi bị tính sai
            if (u.used === f.used) { f.hp = u.hp; f.hearts = u.hearts; f.sh = u.sh; }      // đã dùng chiêu sau đó thì giữ máu / tim hiện tại
            f.combo = u.combo; f.min = u.min.slice();
        }
        const weak = hitsWeak(it), ks = env.keys(it);
        it.bossOk = ok;
        it.bossUndo = { hp: f.hp, hearts: f.hearts, combo: f.combo, sh: f.sh, min: f.min.slice(), used: f.used };
        let msg = "";
        if (ok) {
            f.combo++; f.hits++;
            f.maxCombo = Math.max(f.maxCombo, f.combo);
            const back = f.min.filter(w => ks.includes(w)).length;      // nhớ lại được từ vừa quên: hạ lính, đòn đau nhất
            if (back) f.min = f.min.filter(w => !ks.includes(w));
            if (f.combo % 5 === 0) f.sp = Math.min(SP_MAX, f.sp + 1);
            msg = strike((back ? HIT_MIN : it.again ? 10 : dmgOf(f.combo)) * (weak ? 2 : 1));
        } else {
            const block = !it.again && f.sh;    // khiên đỡ: giữ tim và chuỗi đúng
            if (block) f.sh = 0; else f.combo = 0;
            if (!it.again && !block) f.hearts--;          // thẻ hỏi lại mà vẫn quên thì không trừ thêm tim
            ks.forEach(w => { if (!f.min.includes(w)) f.min.push(w); });
            if (f.hearts <= 0) {
                f.hearts = HEARTS;
                f.hp = Math.min(maxHp(f.i), f.hp + Math.round(maxHp(f.i) * 0.3));
                msg = `💨 Hết tim! ${BOSSES[f.i][2]} hồi 30% máu, bạn được hồi đủ tim. Cứ ôn tiếp nhé.`;
            }
            paint();
            fx("hurt", block ? "🛡️ đỡ" : it.again ? "✗" : "−♥");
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
                ${f.pages ? `<p>📜 Tìm lại được <b>${f.pages}</b> trang nhật ký. <button class="btn btn-primary btn-sm" type="button" data-tale="${taleSt().next}">Đọc cảnh ${taleSt().next + 1}</button></p>` : ""}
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
    function end() { fight = null; cur = null; drawBar(); }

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
    let env = { info: () => null, keys: () => [], can: () => true, ready: () => false, today: () => "", speak: () => {} };      // hom_nay.js truyền vào qua init()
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
        ["穿着", "chuān zhe"], ["睡着的", "shuì zhe de"], ["量了量", "liáng le liáng"], ["招领处", "zhāo lǐng chù"], ["重新", "chóng xīn"], ["哪儿", "nǎ r"], ["那儿", "nà r"], ["一点儿", "yì diǎn r"], ["有点儿", "yǒu diǎn r"],
        ["一只", "yī zhī"], ["两只", "liǎng zhī"], ["这只", "zhè zhī"], ["那只", "nà zhī"], ["河狸", "hé lí"], ["白鹭", "bái lù"], ["又还回来", "yòu huán huí lái"], ["着急", "zháo jí"],
        ["没收到", "méi shōu dào"], ["大家都会", "dà jiā dōu huì"], ["当天", "dàng tiān"]];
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
    // ====================================================================== 📜 Những trang nhật ký bị xé
    const TALE = window.HN_TALE || null;
    // open = số cảnh đọc được, next = cảnh nên đọc (chưa đọc đầu tiên, không thì cảnh mới nhất), fresh = số cảnh chưa đọc
    function taleSt() {
        const x = load().tale, open = TALE ? Math.min(TALE.s.length, 1 + (x.n || 0)) : 0, r = Math.min(open, x.r || 0);
        return { open, r, next: r < open ? r : Math.max(0, open - 1), fresh: open - r };
    }
    function renderTaleBox() {
        const box = $("tale-box");
        if (!box) return;
        box.hidden = !TALE || (!env.bossOn() && taleSt().open <= 1);
        if (box.hidden) return;
        const s = taleSt(), N = TALE.s.length, c = TALE.s[s.next];
        box.innerHTML = `<div class="step-head"><h2>📜 ${esc(TALE.tv)}</h2><span class="tag ${s.fresh ? "todo" : ""}">${s.open}/${N} cảnh</span></div>
            <div class="tl-row"><img src="story/${s.next + 1}.webp" alt="" loading="lazy" onerror="this.remove()"><div>
            <p class="cs-t">Cảnh ${s.next + 1}: <b class="cn">${c.t}</b> · ${esc(c.tv)}</p>
            <p class="muted">${s.fresh ? `Có ${s.fresh} cảnh chưa đọc.` : s.open < N ? "🔒 Hạ thêm một trùm khi ôn để mở cảnh tiếp theo." : "Bạn đã mở hết truyện."}</p>
            <button class="btn ${s.fresh ? "btn-primary" : ""}" type="button" data-tale="${s.next}">${s.fresh ? `▶ Đọc cảnh ${s.next + 1}` : "Đọc lại"}</button></div></div>`;
    }
    function openTale(i) {
        if (!TALE || i < 0 || i >= taleSt().open) return;
        patch(o => { o.tale.r = Math.max(o.tale.r || 0, i + 1); });
        view = { tale: i };
        renderCase(true);
        document.querySelector("#cs-ov .cs-body").scrollTop = 0;
    }
    function taleHTML() {
        const i = view.tale, c = TALE.s[i], s = taleSt(), N = TALE.s.length;
        return `<div class="cs-box ${showPy ? "" : "no-py"}"><header><b>📜 <span class="cn">${TALE.t}</span></b><button class="btn btn-sm" type="button" data-py>Pinyin: ${showPy ? "bật" : "tắt"}</button><button class="btn btn-ghost" type="button" data-close aria-label="Đóng">✕</button></header>
            <div class="cs-body"><img class="tl-img" src="story/${i + 1}.webp" alt="" onerror="this.remove()">
            <h2>Cảnh ${i + 1}/${N}: <span class="cn">${c.t}</span></h2><p class="muted">${esc(c.tv)} · chạm chữ để tra từ</p>
            <section class="cs-sec">${c.p.map(lineHTML).join("")}</section>
            ${i === N - 1 ? `<p class="cs-wait">Hết phần 1.</p>` : i + 1 >= s.open ? `<p class="cs-wait">🔒 Hạ trùm tiếp theo để đọc cảnh ${i + 2}.</p>` : ""}
            <div class="tl-nav"><button class="btn" type="button" data-tale="${i - 1}"${i ? "" : " disabled"}>◀ Cảnh trước</button><button class="btn btn-primary" type="button" data-tale="${i + 1}"${i + 1 < s.open ? "" : " disabled"}>Cảnh sau ▶</button></div></div></div>`;
    }
    function openCase(id) { view = { id, step: "read" }; renderCase(true); }
    function closeCase() {
        const ov = $("cs-ov");
        if (ov) ov.remove();
        view = null;
        if (window.HocLookup) HocLookup.close();
        if ("speechSynthesis" in window) speechSynthesis.cancel();
        renderCard();
        renderTaleBox();
        document.dispatchEvent(new CustomEvent("hngame:case"));
    }
    function renderCase(top) {
        const c = CASES.find(x => x.id === view.id), tale = view.tale !== undefined;
        if (!c && !tale) return;
        let ov = $("cs-ov");
        if (!ov) {
            ov = document.createElement("div");
            ov.id = "cs-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", "Hồ sơ vụ án");
            document.body.appendChild(ov);
            ov.addEventListener("click", onCaseClick);
            if (window.HocLookup) HocLookup.attach(ov, { getSrc: () => view && view.tale !== undefined ? TALE.t : "Hồ sơ vụ án", speak: t => env.speak(t), getContextVi: p => p.getAttribute("data-vi") || "",
                getSentenceVi: (p, zh) => zh === p.getAttribute("data-lk-text") ? p.getAttribute("data-vi") || "" : "" });
        }
        ov.setAttribute("aria-label", tale ? "Truyện" : "Hồ sơ vụ án");
        if (tale) { ov.innerHTML = taleHTML(); return; }
        const r = rec(load(), c.id), n = Math.min(NC, r.open.length), done = !!r.done;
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
        if (!c) return;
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
        const tl = e.target.closest("[data-tale]");
        if (tl) { openTale(+tl.dataset.tale); return; }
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

    // Hoàn tác thẻ vừa chấm (hom_nay.js): chụp / trả lại trận đấu + thẻ album vừa đổi mốc
    function snap() {
        const o = load();
        return JSON.stringify({ fight, ups, boss: o.boss, kills: o.kills, best: o.best, up: o.up, tale: o.tale });
    }
    function restore(str) {
        const x = JSON.parse(str);
        fight = x.fight; ups = x.ups;
        patch(o => { o.boss = x.boss; o.kills = x.kills; o.up = x.up; o.tale = x.tale; if (x.best === undefined) delete o.best; else o.best = x.best; });
        drawBar();
    }

    window.HNGame = {
        init(o) { env = Object.assign(env, o); },
        start, answer, card, skill, drop, taleSt, renderTaleBox, snap, restore, resultHTML, end, cardMoved, renderCard, caseState: state, openCase,
        active: () => !!fight, load, pysOf, BOSSES, _fight: () => fight,
    };
})();
