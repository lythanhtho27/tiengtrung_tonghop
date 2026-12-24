/* ==========================================================================
   SW.JS — Service worker: lưu trang và dữ liệu trên máy để chuyển trang nhanh, học được khi mất mạng
   Đăng ký bởi shared/pwa.js (chỉ khi mở qua https). KHÔNG có danh sách file phải bảo trì:
   - html/js/css: trả bản trên máy ngay. Lúc cài, tự đọc các trang trong PAGES để biết cần lưu script nào;
     file nạp lười thì lưu ở lần dùng đầu tiên.
   - Bản mới: version.txt do GitHub Pages (Jekyll) điền thời điểm dựng trang, nên mỗi lần push là đổi.
     Khác bản trên máy thì tải lại mọi file đã lưu sang bộ nhớ mới, ĐỦ HẾT mới chuyển (không lẫn hai phiên bản).
   - Ảnh: lưu khi xem tới; sau lần push mới thì làm mới ở nền khi xem lại.
   - Audio: chỉ đọc bản đã tải bằng nút ở trang chủ, chưa tải thì phát qua mạng (không tự lưu, vì rất nặng).
   - Font Google và jsDelivr (Hanzi Writer): lưu ở lần dùng đầu tiên.
   ========================================================================== */
"use strict";
const P = "htt-", META = P + "meta", CORE = P + "core-", IMG = P + "img", AUDIO = P + "audio", FONT = P + "font";
const BASE = self.registration.scope;               // https://…/tiengtrung_tonghop/
const PAGES = ["index.html"].concat(["hom_nay", "hsk_lotrinh", "boya_learning", "doc_them", "luyen_tap", "ngu_phap", "album", "thong_ke", "nghe_tuvung", "hsk_truyen"].map(p => `${p}/${p}.html`));
const EXTRA = ["shared/dict_vi.js", "shared/hanzi_parts.js", "shared/emoji_map.js", "shared/vocab_img_map.js", "doc_them/doc_index.js",
    "doc_them/doc_sents.js", "hsk_lotrinh/hsk_story_data.js", "manifest.webmanifest", "shared/icons/icon-192.png"];

// ---------- Phiên bản ----------
async function getVer() {
    const r = await (await caches.open(META)).match(BASE + "__ver");
    return r ? r.text() : null;
}
async function setVer(v) { await (await caches.open(META)).put(BASE + "__ver", new Response(v)); }
async function serverVer() {
    try {
        const r = await fetch(BASE + "version.txt?t=" + Date.now(), { cache: "no-store" });
        const t = r.ok ? (await r.text()).trim() : "";
        return /^\d+$/.test(t) ? t : null;
    } catch (e) { return null; }
}
// Bỏ ?tham-số và #; "/" -> index.html
function keyOf(url) { const u = new URL(url); return u.origin + (u.pathname.endsWith("/") ? u.pathname + "index.html" : u.pathname); }

async function pool(items, n, fn) {
    const it = items[Symbol.iterator]();
    await Promise.all(Array.from({ length: n }, async () => { for (const x of it) await fn(x); }));
}
// Tải một file đúng phiên bản (?v= để không dính bản cũ ở máy chủ trung gian). false = lỗi mạng, null = file không còn
async function grab(cache, key, ver) {
    try {
        const r = await fetch(key + "?v=" + ver, { cache: "no-cache" });
        if (r.status === 404) return null;
        if (!r.ok || r.redirected) return false;
        await cache.put(key, r.clone());
        return r;
    } catch (e) { return false; }
}
// Lưu các trang chính cùng mọi js/css chúng dùng. Trả về true khi đủ hết
async function fill(cache, ver) {
    let ok = true;
    const want = new Set(EXTRA.map(f => BASE + f));
    const need = async key => {
        const have = await cache.match(key);
        if (have) return have;
        const r = await grab(cache, key, ver);
        if (r === false) ok = false;
        return r;
    };
    await pool(PAGES, 4, async p => {
        const r = await need(BASE + p);
        if (!r) return;
        const html = await r.clone().text();
        for (const m of html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+\.(?:js|css))(?:\?[^"]*)?"/g)) {
            const k = keyOf(new URL(m[1], BASE + p).href);
            if (k.startsWith(BASE)) want.add(k);
        }
    });
    await pool(want, 6, need);
    return ok;
}

let updating = null, lastCheck = 0;
function update() {
    if (updating || Date.now() - lastCheck < 60000) return updating || Promise.resolve();
    lastCheck = Date.now();
    updating = (async () => {
        const ver = await serverVer(), cur = await getVer();
        if (!ver || ver === cur) return;
        const next = await caches.open(CORE + ver);
        let ok = true;
        if (cur) {
            const old = await caches.open(CORE + cur);
            await pool((await old.keys()).map(r => r.url), 6, async k => {
                if (!(await next.match(k)) && (await grab(next, k, ver)) === false) ok = false;
            });
        }
        if (!(await fill(next, ver)) || !ok) return;            // thiếu file: giữ bản cũ, lần sau tải nốt
        if ((await serverVer()) !== ver) return;                // vừa có bản mới hơn nữa
        await setVer(ver);
        for (const n of await caches.keys()) if (n.startsWith(CORE) && n !== CORE + ver) await caches.delete(n);
        if (cur) for (const c of await self.clients.matchAll()) c.postMessage({ type: "htt-updated" });
    })().catch(e => console.warn("[sw] cập nhật", e)).finally(() => { updating = null; });
    return updating;
}

self.addEventListener("install", e => {
    self.skipWaiting();
    e.waitUntil((async () => {
        let ver = await getVer();
        if (!ver) { ver = (await serverVer()) || "0"; await setVer(ver); }
        await fill(await caches.open(CORE + ver), ver);         // thiếu file nào thì lưu khi dùng tới
    })());
});
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

// ---------- Trả lời yêu cầu ----------
async function fromCore(req, key) {
    const ver = (await getVer()) || "0", cache = await caches.open(CORE + ver);
    const hit = await cache.match(key);
    if (hit) return hit;
    try {
        const r = await fetch(req);
        if (r.ok && !r.redirected && r.type === "basic") await cache.put(key, r.clone()).catch(() => {});
        return r;
    } catch (err) {
        if (req.mode !== "navigate") return Response.error();
        return new Response('<!DOCTYPE html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Mất mạng</title>' +
            '<body style="font:16px system-ui;text-align:center;padding:20vh 20px"><h2>Đang mất mạng</h2><p>Trang này chưa được lưu trên máy.</p><p><a href="' + BASE + 'index.html">Về trang chủ</a></p>',
            { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
    }
}
async function fromImg(e, key) {
    const cache = await caches.open(IMG), hit = await cache.match(key);
    if (!hit) {
        const r = await fetch(e.request);
        if (r.status === 200 && r.type === "basic") cache.put(key, r.clone()).catch(() => {});
        return r;
    }
    e.waitUntil((async () => {
        const ver = +(await getVer()) || 0;
        if (Date.parse(hit.headers.get("date") || 0) / 1000 < ver) await grab(cache, key, ver);
    })());
    return hit;
}
async function fromAudio(req, key) {
    const hit = await (await caches.open(AUDIO)).match(key);
    if (!hit) return fetch(req);
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || "");
    if (!range) return hit;
    // Trình phát xin từng đoạn: cắt từ file đã lưu
    const blob = await hit.blob(), size = blob.size;
    const start = range[1] ? +range[1] : Math.max(0, size - +range[2]);
    const end = range[1] && range[2] ? Math.min(+range[2], size - 1) : size - 1;
    if (start >= size || start > end) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + size } });
    return new Response(blob.slice(start, end + 1), { status: 206, headers: {
        "Content-Type": hit.headers.get("content-type") || "audio/mpeg", "Accept-Ranges": "bytes",
        "Content-Length": String(end - start + 1), "Content-Range": `bytes ${start}-${end}/${size}` } });
}
async function fromFont(req) {
    const cache = await caches.open(FONT), hit = await cache.match(req.url);
    if (hit) return hit;
    try {
        const r = await fetch(req.url, { mode: "cors", credentials: "omit" });
        if (r.ok) cache.put(req.url, r.clone()).catch(() => {});
        return r;
    } catch (err) { return fetch(req); }
}

self.addEventListener("fetch", e => {
    const req = e.request;
    if (req.method !== "GET") return;
    const url = new URL(req.url);
    if (/^(fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net)$/.test(url.hostname)) { e.respondWith(fromFont(req)); return; }
    if (!req.url.startsWith(BASE)) return;                      // Supabase… đi thẳng ra mạng
    const key = keyOf(req.url);
    if (key === BASE + "version.txt" || key === BASE + "sw.js" || req.cache === "no-store") return;
    if (/\.mp3$/i.test(key)) { e.respondWith(fromAudio(req, key)); return; }
    if (/\.(webp|png|jpe?g|gif|svg|ico)$/i.test(key)) { e.respondWith(fromImg(e, key)); return; }
    if (req.mode === "navigate") e.waitUntil(update());
    if (req.mode === "navigate" || /\.(html|js|css|webmanifest)$/i.test(key)) e.respondWith(fromCore(req, key));
});
