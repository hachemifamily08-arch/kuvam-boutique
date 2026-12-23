// Kuvam Décorations — boutique en ligne (Cloudflare Worker + base D1)
// Rôles : API de la boutique, tableau de bord, transporteurs, pixels côté serveur, landing pages /p/<adresse>.

const GRAPH = "v23.0"; // version de l'API Meta (Conversions API)
const COLS = ["config", "products", "promos", "reviewsPublic", "orders", "customers", "reviews", "subscribers", "landings", "abandons", "trash"];
const WN = "Adrar,Chlef,Laghouat,Oum El Bouaghi,Batna,Béjaïa,Biskra,Béchar,Blida,Bouira,Tamanrasset,Tébessa,Tlemcen,Tiaret,Tizi Ouzou,Alger,Djelfa,Jijel,Sétif,Saïda,Skikda,Sidi Bel Abbès,Annaba,Guelma,Constantine,Médéa,Mostaganem,M'Sila,Mascara,Ouargla,Oran,El Bayadh,Illizi,Bordj Bou Arréridj,Boumerdès,El Tarf,Tindouf,Tissemsilt,El Oued,Khenchela,Souk Ahras,Tipaza,Mila,Aïn Defla,Naâma,Aïn Témouchent,Ghardaïa,Relizane,Timimoun,Bordj Badji Mokhtar,Ouled Djellal,Béni Abbès,In Salah,In Guezzam,Touggourt,Djanet,El M'Ghair,El Meniaa".split(",");
const SOUTH = new Set([1, 3, 8, 11, 17, 30, 32, 33, 37, 39, 45, 47, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58]);
const defRate = c => c === 9 ? { home: 400, desk: 300, on: true } : c === 16 ? { home: 500, desk: 350, on: true } : SOUTH.has(c) ? { home: 1200, desk: 800, on: true } : { home: 700, desk: 450, on: true };

/* ---------------- Outils ---------------- */
const json = (d, s = 200, h = {}) => new Response(JSON.stringify(d), { status: s, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...h } });
const bad = (m, s = 400) => json({ error: m }, s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const unl = x => x === "" || x == null;
const normPhone = s => { let x = String(s || "").replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776).replace(/\D/g, ""); if (x.startsWith("00213")) x = "0" + x.slice(5); else if (x.startsWith("213")) x = "0" + x.slice(3); if (/^[5-7]\d{8}$/.test(x)) x = "0" + x; return x; };
// Transporteur d'une commande : celui de la landing page, sinon celui du produit, sinon le transporteur par défaut.
const carrierOf = (ld, p, cc) => (ld && ld.carrier) || (p && p.carrier) || ((cc || {}).default) || "";
// Prix d'une landing page : prix propre, prix par option, offres par quantité, livraison gratuite.
const landingPricing = l => l ? { price: +l.price || 0, compare: +l.compare || 0, vprices: l.vprices || {}, offers: (l.offers || []).filter(o => o && +o.qty > 0 && +o.price > 0).sort((a, b) => a.qty - b.qty), freeShip: !!l.freeShip, dealId: l.dealId || "", thanks: l.thanks && l.thanks.mode && l.thanks.mode !== "inline" ? { mode: l.thanks.mode, url: l.thanks.url || "" } : null } : null;
const cookies = req => Object.fromEntries((req.headers.get("cookie") || "").split(/;\s*/).filter(Boolean).map(p => { const i = p.indexOf("="); return [p.slice(0, i), decodeURIComponent(p.slice(i + 1))]; }));
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const sha = async s => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(s))));
const safeJson = async r => { const t = await r.text(); try { return JSON.parse(t); } catch { return { _text: t.slice(0, 500) }; } };
const errMsg = (d, r) => (d && (d.message || d.error || d.msg || (d.errors && JSON.stringify(d.errors)) || d._text)) || ("Erreur " + (r ? r.status : ""));
const prodLine = o => `${o.product}${o.variant ? " - " + o.variant : ""} x${o.qty || 1}`;

/* ---------------- Base de données ---------------- */
let ready = null;
function init(env) {
  if (!env.DB) throw new Error("La base D1 (binding DB) n'est pas reliée au Worker.");
  if (!ready) ready = env.DB.batch([
    env.DB.prepare("CREATE TABLE IF NOT EXISTS docs (col TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY (col, id))"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS files (id TEXT PRIMARY KEY, type TEXT, body BLOB, created INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS visits (day TEXT NOT NULL, page TEXT NOT NULL, src TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, uniq INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, page, src))"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS live (vid TEXT PRIMARY KEY, page TEXT, ts INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS live2 (vid TEXT PRIMARY KEY, page TEXT, ts INTEGER, start INTEGER, src TEXT, dev TEXT, depth INTEGER, form INTEGER)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS order_log (num TEXT PRIMARY KEY, created INTEGER, phone TEXT, name TEXT, total INTEGER, source TEXT, data TEXT)"),
    env.DB.prepare("CREATE TABLE IF NOT EXISTS steps (day TEXT NOT NULL, page TEXT NOT NULL, step TEXT NOT NULL, uniq INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, page, step))")
  ]).catch(e => { ready = null; throw e; });
  return ready;
}
const getDoc = async (env, col, id) => { const r = await env.DB.prepare("SELECT data FROM docs WHERE col = ? AND id = ?").bind(col, id).first(); return r ? JSON.parse(r.data) : null; };
const putDoc = (env, col, id, d) => env.DB.prepare("INSERT INTO docs (col, id, data, updated) VALUES (?, ?, ?, ?) ON CONFLICT (col, id) DO UPDATE SET data = excluded.data, updated = excluded.updated").bind(col, id, JSON.stringify(d), Date.now()).run();
const delDoc = (env, col, id) => env.DB.prepare("DELETE FROM docs WHERE col = ? AND id = ?").bind(col, id).run();
// Le HTML des landing pages peut peser jusqu'à 5 Mo : D1 limite une ligne à 2 Mo, il est donc rangé en morceaux.
const LCHUNK = 400000; // caractères par morceau (≤ 1,6 Mo même en caractères accentués / arabes)
async function putLanding(env, id, d) {
  const html = String(d.html || ""), old = await getDoc(env, "landings", id), oldN = (old && old.htmlParts) || 0, n = Math.ceil(html.length / LCHUNK);
  const st = [];
  for (let i = 0; i < n; i++) st.push(env.DB.prepare("INSERT INTO docs (col, id, data, updated) VALUES ('lhtml', ?, ?, ?) ON CONFLICT (col, id) DO UPDATE SET data = excluded.data, updated = excluded.updated").bind(id + ":" + i, JSON.stringify(html.slice(i * LCHUNK, (i + 1) * LCHUNK)), Date.now()));
  for (let i = n; i < oldN; i++) st.push(env.DB.prepare("DELETE FROM docs WHERE col = 'lhtml' AND id = ?").bind(id + ":" + i));
  for (const q of st) await q.run();
  const meta = { ...d, htmlParts: n }; delete meta.html;
  await putDoc(env, "landings", id, meta);
}
async function getLanding(env, id) {
  const d = await getDoc(env, "landings", id); if (!d || !d.htmlParts) return d;
  const { results } = await env.DB.prepare("SELECT id, data FROM docs WHERE col = 'lhtml' AND id LIKE ?").bind(id + ":%").all();
  const parts = []; for (const r of results) { const i = +r.id.slice(id.length + 1); if (i < d.htmlParts) parts[i] = JSON.parse(r.data); }
  return { ...d, html: parts.join("") };
}
async function delLanding(env, id) { await env.DB.prepare("DELETE FROM docs WHERE col = 'lhtml' AND id LIKE ?").bind(id + ":%").run(); await delDoc(env, "landings", id); }
// Réparation automatique : toute commande du journal permanent qui n'est ni dans la liste ni dans la corbeille
// (et n'a pas été supprimée définitivement) est remise dans la liste. Une commande enregistrée ne peut donc jamais disparaître.
async function healOrders(env) {
  try {
    const { results } = await env.DB.prepare("SELECT l.num, l.data FROM order_log l WHERE json_extract(l.data, '$.purged') IS NULL AND NOT EXISTS (SELECT 1 FROM docs d WHERE d.col IN ('orders', 'trash') AND d.id = l.num)").all();
    for (const r of results || []) await env.DB.prepare("INSERT INTO docs (col, id, data, updated) VALUES ('orders', ?, ?, ?) ON CONFLICT (col, id) DO NOTHING").bind(r.num, r.data, Date.now()).run();
    return (results || []).length;
  } catch (_) { return 0; }
}
const listCol = async (env, col, strip) => { const { results } = await env.DB.prepare("SELECT id, data FROM docs WHERE col = ?").bind(col).all(); return results.map(r => { const d = { ...JSON.parse(r.data), id: r.id }; if (strip) for (const k of strip) delete d[k]; return d; }); };
const rateOf = (rates, c) => ({ ...defRate(c), ...((rates || {})[c] || {}) });
// Suppléments de livraison (poids / volume) : ajoutés au tarif du transporteur.
// Une règle s'applique si sa liste de pages est vide ou contient la page de la commande, et pareil pour les produits.
// Offres de livraison (gratuite, prix fixe, remise) : la même fonction tourne dans le formulaire et ici.
function dealShip(deals, c) { var ok = function (d) { if (!d || d.active === false) return false; if (d.scope === "chosen") { if (!d.id || d.id !== c.dealId) return false; } else if ((d.pages || []).length && d.pages.indexOf(c.src) < 0) return false; if ((d.products || []).length && d.products.indexOf(c.pid) < 0) return false; if ((d.carriers || []).length && d.carriers.indexOf(c.carrier) < 0) return false; if ((d.wilayas || []).length && d.wilayas.map(Number).indexOf(+c.w) < 0) return false; if (d.ship && d.ship !== "both" && d.ship !== c.sh) return false; if (+d.minTotal && c.sub < +d.minTotal) return false; if (+d.minQty && c.q < +d.minQty) return false; return true; }; var list = (deals || []).filter(ok), base = c.base, label = "", flat = null; list.forEach(function (d) { if (d.type !== "flat") return; var v = c.sh === "home" ? d.home : d.desk; if (v === "" || v == null || isNaN(+v)) return; var nb = +v + (+c.xtra || 0); if (flat === null || nb < flat) { flat = nb; label = d.label || ""; } }); if (flat !== null) base = flat; var best = { ship: base, label: label }; list.forEach(function (d) { if (d.type === "flat") return; var v = +d.value || 0, s = d.type === "free" ? 0 : d.type === "fixed" ? Math.min(base, v) : d.type === "pct" ? Math.round(base * (1 - Math.min(100, v) / 100)) : Math.max(0, base - v); if (s < best.ship) best = { ship: s, label: d.label || d.name || "" }; }); return best; }
const extrasFor = (list, src, pid, sh, q, carrier) => (list || []).filter(e => e && e.active !== false && (!(e.pages || []).length || e.pages.includes(src)) && (!(e.products || []).length || e.products.includes(pid)) && (!(e.carriers || []).length || e.carriers.includes(carrier)))
  .reduce((a, e) => a + (+(sh === "desk" ? e.desk : e.home) || 0) * (e.perUnit ? q : 1), 0);

/* ---------------- Connexion au tableau de bord ---------------- */
// Mot de passe : variable ADMIN_PASSWORD sur Cloudflare, sinon créé à la première visite (stocké haché dans la base).
const enc = s => new TextEncoder().encode(s);
async function pbkdf2(pw, salt) {
  const k = await crypto.subtle.importKey("raw", enc(pw), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: enc(salt), iterations: 100000 }, k, 256));
}
async function adminSecret(env) {
  if (env.ADMIN_PASSWORD) return "env|" + env.ADMIN_PASSWORD;
  const a = await getDoc(env, "config", "admin");
  return a && a.hash ? "db|" + a.hash : null;
}
async function checkPassword(env, pw) {
  if (env.ADMIN_PASSWORD) return String(pw) === String(env.ADMIN_PASSWORD);
  const a = await getDoc(env, "config", "admin");
  return !!(a && a.hash && (await pbkdf2(String(pw), a.salt)) === a.hash);
}
async function sign(env, exp) {
  const sec = await adminSecret(env); if (!sec) return "";
  const key = await crypto.subtle.importKey("raw", enc(sec + "|kuvam"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc("admin|" + exp)));
}
async function isAdmin(req, env) {
  const t = cookies(req).kv_admin || ""; const [exp, sig] = t.split(".");
  if (!exp || !sig || +exp < Date.now()) return false;
  const good = await sign(env, exp);
  return !!good && sig === good;
}
const sessionCookie = async (env) => { const exp = Date.now() + 30 * 864e5; return `kv_admin=${exp}.${await sign(env, exp)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${30 * 86400}`; };

/* ---------------- Pixels ---------------- */
async function pixelIds(env) {
  const p = (await getDoc(env, "config", "pixels")) || {};
  return { meta: p.metaPixel || "", tiktok: p.tiktokPixel || "", snap: p.snapPixel || "", gtag: p.gtag || "", gads: p.gads || "" };
}
// Pixels d'une landing page : les siens, plus les pixels généraux sauf si la page les désactive.
const joinIds = (...a) => [...new Set(a.join(",").split(",").map(x => x.trim()).filter(Boolean))].join(",");
async function pixelIdsFor(env, l) {
  const g = await pixelIds(env), x = (l && l.px) || {};
  if (!l || !l.px) return g;
  const base = x.global === false ? { meta: "", tiktok: "", snap: "", gtag: "", gads: "" } : g;
  return { meta: joinIds(base.meta, x.meta || ""), tiktok: joinIds(base.tiktok, x.tiktok || ""), snap: joinIds(base.snap, x.snap || ""), gtag: joinIds(base.gtag, x.gtag || ""), gads: x.gads || base.gads || "" };
}
async function pxHead(env, l, lazy) {
  const ids = await pixelIdsFor(env, l);
  return `<script>window.KV_PX=${JSON.stringify(ids).replace(/</g, "\\u003c")}</script><script src="/px.js"${lazy ? " defer" : ""}></script>`;
}
function injectHead(html, snippet) {
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, m => m + snippet);
  return snippet + html;
}
// Données client pour le ciblage Meta (hachées en SHA-256, comme Meta le demande) : téléphone, prénom, nom, commune, wilaya, pays, identifiant.
const norm = v => String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\u0600-\u06ff]/g, "");
async function metaUser(o) {
  const parts = String(o.name || "").trim().split(/\s+/), u = { ph: [await sha("213" + String(o.phone).slice(1))], country: [await sha("dz")], external_id: [await sha(o.phone)] };
  if (parts[0]) u.fn = [await sha(norm(parts[0]))];
  if (parts.length > 1) u.ln = [await sha(norm(parts.slice(1).join("")))];
  if (o.commune) u.ct = [await sha(norm(o.commune))];
  if (o.wilaya) u.st = [await sha(norm(o.wilaya))];
  return u;
}

/* ---------- Notifications sur le téléphone (Web Push, sans service payant) ----------
   Clés VAPID créées une fois et gardées côté serveur (collection "secret", jamais envoyée au navigateur sauf la clé publique).
   Chaque appareil abonné est rangé dans "pushsubs". Les messages sont chiffrés (RFC 8291) avant l'envoi. */
const b64u = u8 => btoa(String.fromCharCode(...new Uint8Array(u8))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = s => { s = String(s).replace(/-/g, "+").replace(/_/g, "/"); s += "=".repeat((4 - s.length % 4) % 4); const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const cat = (...a) => { const n = a.reduce((x, y) => x + y.length, 0), o = new Uint8Array(n); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const te = s => new TextEncoder().encode(s);
async function vapid(env) {
  let v = await getDoc(env, "secret", "vapid");
  if (!v) {
    const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
    v = { priv: await crypto.subtle.exportKey("jwk", kp.privateKey), pub: b64u(await crypto.subtle.exportKey("raw", kp.publicKey)) };
    await putDoc(env, "secret", "vapid", v);
  }
  return v;
}
async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, len * 8));
}
async function encryptPush(sub, payload) {
  const ua = unb64u(sub.keys.p256dh), auth = unb64u(sub.keys.auth);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, eph.privateKey, 256));
  const ikm = await hkdf(auth, shared, cat(te("WebPush: info\0"), ua, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te("Content-Encoding: aes128gcm\0"), 16), nonce = await hkdf(salt, ikm, te("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(te(payload), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([65]), asPub, ct);
}
async function sendPush(env, sub, data) {
  const v = await vapid(env), aud = new URL(sub.endpoint).origin;
  const head = b64u(te(JSON.stringify({ typ: "JWT", alg: "ES256" }))), claims = b64u(te(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: "mailto:contact@kuvam-decoration.com" })));
  const pk = await crypto.subtle.importKey("jwk", v.priv, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const sig = b64u(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, pk, te(head + "." + claims)));
  const body = await encryptPush(sub, JSON.stringify(data));
  return fetch(sub.endpoint, { method: "POST", headers: { Authorization: `vapid t=${head}.${claims}.${sig}, k=${v.pub}`, "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "high" }, body });
}
async function pushAll(env, data) {
  const subs = await listCol(env, "pushsubs"), out = [];
  await Promise.all(subs.map(async s => {
    try { const r = await sendPush(env, s, data); out.push(r.status); if (r.status === 404 || r.status === 410) await delDoc(env, "pushsubs", s.id); }
    catch (e) { out.push(String(e && e.message || e).slice(0, 80)); }
  }));
  return out;
}
const orderPush = o => ({ title: `Nouvelle commande · ${Math.round(o.total).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ")} DA`, body: `${o.product}${o.variant ? " – " + o.variant : ""}${o.qty > 1 ? " ×" + o.qty : ""}\n${o.name} · ${String(o.wilayaCode).padStart(2, "0")} ${o.wilaya}${o.commune ? ", " + o.commune : ""}`, tag: o.num, url: "/?app=1#admin" });
async function serverEvents(env, req, o) {
  const g = (await getDoc(env, "config", "pixels")) || {};
  const l = String(o.source || "").startsWith("landing:") ? await getDoc(env, "landings", String(o.source).slice(8)) : null, x = (l && l.px) || {};
  const list = [];
  if (!(l && x.global === false)) list.push(g);
  const lm = String(x.meta || "").split(",")[0].trim(), lt = String(x.tiktok || "").split(",")[0].trim();
  const dupM = list.some(p => p.metaPixel === lm), dupT = list.some(p => p.tiktokPixel === lt);
  if (l && ((x.meta && x.metaToken && !dupM) || (x.tiktok && x.tiktokToken && !dupT))) list.push({ metaPixel: x.metaToken && !dupM ? lm : "", metaToken: x.metaToken, metaTest: x.metaTest, tiktokPixel: x.tiktokToken && !dupT ? lt : "", tiktokToken: x.tiktokToken });
  const tasks = [];
  for (const px of list) await pixelTasks(px, req, o, tasks);
  if (!tasks.length) return;
  const res = await Promise.allSettled(tasks);
  const log = res.map(r => r.status === "fulfilled" ? r.value : ["?", 0, String(r.reason).slice(0, 200)]);
  const cur = await getDoc(env, "orders", o.num);
  if (cur) await putDoc(env, "orders", o.num, { ...cur, capi: log });
}
async function pixelTasks(px, req, o, tasks) {
  const ip = req.headers.get("CF-Connecting-IP") || "", ua = req.headers.get("User-Agent") || "", ck = cookies(req);
  const e164 = "213" + String(o.phone).slice(1);
  if (px.metaPixel && px.metaToken) {
    const fbc = ck._fbc || (o.fbclid ? `fb.1.${o.created}.${o.fbclid}` : undefined);
    const ud = await metaUser(o); Object.assign(ud, { client_ip_address: ip, client_user_agent: ua });
    if (ck._fbp) ud.fbp = ck._fbp; if (fbc) ud.fbc = fbc;
    const body = { data: [{ event_name: "Purchase", event_time: Math.floor(o.created / 1000), event_id: o.num, action_source: "website", event_source_url: o.pageUrl || undefined, user_data: ud, custom_data: { currency: "DZD", value: o.total, order_id: o.num, content_ids: [o.pid], content_type: "product", content_name: o.product, num_items: o.qty, contents: [{ id: o.pid, quantity: o.qty, item_price: o.unit }] } }] };
    if (px.metaTest) body.test_event_code = px.metaTest;
    tasks.push(fetch(`https://graph.facebook.com/${GRAPH}/${encodeURIComponent(px.metaPixel)}/events?access_token=${encodeURIComponent(px.metaToken)}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then(async r => ["meta", r.status, r.ok ? "" : JSON.stringify(await safeJson(r)).slice(0, 300)]));
  }
  if (px.tiktokPixel && px.tiktokToken) {
    const user = { phone: await sha("+" + e164), external_id: await sha(o.phone), ip, user_agent: ua };
    if (ck._ttp) user.ttp = ck._ttp; if (o.ttclid) user.ttclid = o.ttclid;
    const body = { event_source: "web", event_source_id: px.tiktokPixel, data: [{ event: "PlaceAnOrder", event_time: Math.floor(o.created / 1000), event_id: o.num, user, page: o.pageUrl ? { url: o.pageUrl } : undefined, properties: { currency: "DZD", value: o.total, content_type: "product", contents: [{ content_id: o.pid, content_name: o.product, quantity: o.qty, price: o.unit }] } }] };
    if (px.tiktokTest) body.test_event_code = px.tiktokTest;
    tasks.push(fetch("https://business-api.tiktok.com/open_api/v1.3/event/track/", { method: "POST", headers: { "Access-Token": px.tiktokToken, "content-type": "application/json" }, body: JSON.stringify(body) }).then(async r => { const d = await safeJson(r); return ["tiktok", r.status, d.code === 0 ? "" : JSON.stringify(d).slice(0, 300)]; }));
  }
}

/* ---------------- Transporteurs ---------------- */
async function diag(r, host, extra) {
  const d = await safeJson(r); const okBody = extra ? extra(d) : true;
  const ok = r.ok && okBody;
  const hint = r.status === 401 || r.status === 403 ? "Clé refusée par le transporteur (vérifiez-la, ou demandez-lui d'activer l'accès API)."
    : r.status === 404 ? "Adresse de l'API introuvable (vérifiez l'adresse de la plateforme)."
    : r.status >= 500 ? "Le serveur du transporteur a renvoyé une erreur."
    : (r.status === 0 || !r.status) ? "Pas de réponse." : "";
  return { ok, http: r.status, host: r.url || host, redirected: !!r.redirected, hint: ok ? "" : hint, reply: ok ? "" : JSON.stringify(d).slice(0, 300) };
}
const split = n => { const p = String(n).trim().split(/\s+/); return [p[0], p.slice(1).join(" ") || p[0]]; };
const CARRIERS = {
  ecotrack: {
    name: "DHD / Ecotrack",
    base: c => { let u = (c.url || "https://platform.dhd-dz.com").trim().replace(/\/+$/, ""); if (!/^https?:\/\//.test(u)) u = "https://" + u; return /dhd\.ecotrack\.dz/i.test(u) ? "https://platform.dhd-dz.com" : u; },
    h: c => ({ Authorization: "Bearer " + c.token, accept: "application/json" }),
    async send(c, o) {
      const body = { reference: o.num, nom_client: o.name, telephone: o.phone, adresse: o.address || ("Bureau " + o.commune), commune: o.commune, code_wilaya: o.wilayaCode, montant: o.total, type: 1, stop_desk: o.shipType === "desk" ? 1 : 0, produit: prodLine(o), remarque: o.note || "" };
      // Ecotrack lit les paramètres dans l'adresse ou dans un formulaire : on envoie les deux.
      const qs = new URLSearchParams(Object.entries(body).map(([k, v]) => [k, String(v ?? "")])).toString();
      const r = await fetch(this.base(c) + "/api/v1/create/order?" + qs, { method: "POST", headers: { ...this.h(c), "content-type": "application/x-www-form-urlencoded" }, body: qs });
      const d = await safeJson(r);
      if (!r.ok || d.success === false) throw new Error(errMsg(d, r));
      return { tracking: d.tracking || (d.data && d.data.tracking) || "" };
    },
    label(c, o) { return fetch(this.base(c) + "/api/v1/get/order/label?tracking=" + encodeURIComponent(o.tracking), { headers: this.h(c) }); },
    async track(c, o) {
      const r = await fetch(this.base(c) + "/api/v1/get/tracking/info?tracking=" + encodeURIComponent(o.tracking), { headers: this.h(c) });
      const d = await safeJson(r); if (!r.ok) throw new Error(errMsg(d, r));
      const a = d.activity || d.activities || d.history || (d.data && (d.data.activity || d.data)) || d;
      const list = (Array.isArray(a) ? a : [a]).map(x => typeof x === "string" ? x : x && [x.status, x.action, x.event, x.libelle, x.remarque, x.station, x.detail].filter(Boolean).join(" · ")).filter(Boolean);
      return list.length ? list : [JSON.stringify(d).slice(0, 160)];
    },
    async communes(c, w) {
      const r = await fetch(this.base(c) + "/api/v1/get/communes?wilaya_id=" + w, { headers: this.h(c) });
      if (!r.ok) throw new Error("communes " + r.status);
      const d = await safeJson(r); const arr = Array.isArray(d) ? d : Array.isArray(d.data) ? d.data : Object.values(d || {});
      return arr.filter(x => x && typeof x === "object").map(x => ({ name: String(x.nom || x.name || x.commune || "").trim(), desk: !!(+x.has_stop_desk || x.has_stop_desk === true || +x.stop_desk) }))
        .filter(x => x.name && (!x.wilaya_id || +x.wilaya_id === +w)).sort((a, b) => a.name.localeCompare(b.name, "fr"));
    },
    async test(c) { if (!c.token) throw new Error("Jeton API manquant."); const r = await fetch(this.base(c) + "/api/v1/get/wilayas", { headers: this.h(c) }); return diag(r, this.base(c)); }
  },
  yalidine: {
    name: "Yalidine",
    h: c => ({ "X-API-ID": c.id, "X-API-TOKEN": c.token }),
    async send(c, o, x) {
      const [f, l] = split(o.name);
      const p = { order_id: o.num, from_wilaya_name: c.from || "Blida", firstname: f, familyname: l, contact_phone: o.phone, address: o.address || o.commune, to_commune_name: o.commune, to_wilaya_name: o.wilaya, product_list: prodLine(o), price: o.total, do_insurance: false, declared_value: o.total, length: +c.length || 30, width: +c.width || 30, height: +c.height || 30, weight: +c.weight || 1, freeshipping: false, is_stopdesk: o.shipType === "desk", has_exchange: false };
      if (o.shipType === "desk") { if (!x.stopdesk) throw new Error("Yalidine demande le code du bureau (stop desk) pour une livraison au bureau."); p.stopdesk_id = +x.stopdesk || x.stopdesk; }
      const r = await fetch("https://api.yalidine.app/v1/parcels/", { method: "POST", headers: { ...this.h(c), "content-type": "application/json" }, body: JSON.stringify([p]) });
      const d = await safeJson(r); const it = d[o.num] || Object.values(d || {})[0];
      if (!r.ok || !it || it.success === false) throw new Error(errMsg(it || d, r));
      return { tracking: it.tracking || "", label: it.label || "" };
    },
    async label(c, o) { if (o.label) return Response.redirect(o.label, 302); const r = await fetch("https://api.yalidine.app/v1/parcels/" + encodeURIComponent(o.tracking), { headers: this.h(c) }); const d = await safeJson(r); const u = d.data && d.data[0] && d.data[0].label; return u ? Response.redirect(u, 302) : bad("Étiquette introuvable", 404); },
    async track(c, o) { const r = await fetch("https://api.yalidine.app/v1/parcels/" + encodeURIComponent(o.tracking), { headers: this.h(c) }); const d = await safeJson(r); if (!r.ok || !d.data || !d.data[0]) throw new Error(errMsg(d, r)); return d.data[0].last_status || "?"; },
    async test(c) { if (!c.id || !c.token) throw new Error("API ID ou API Token manquant."); const r = await fetch("https://api.yalidine.app/v1/wilayas/?page_size=1", { headers: this.h(c) }); return diag(r, "api.yalidine.app"); }
  },
  zr: {
    name: "ZR Express",
    h: c => ({ token: c.token, key: c.key, "content-type": "application/json" }),
    async send(c, o) {
      const it = { Tracking: o.num, TypeLivraison: o.shipType === "desk" ? "1" : "0", TypeColis: "0", Confrimee: "", Client: o.name, MobileA: o.phone, MobileB: "", Adresse: o.address || o.commune, IDWilaya: String(o.wilayaCode), Commune: o.commune, Total: String(o.total), Note: o.note || "", TProduit: prodLine(o), id_Externe: o.num, Source: "" };
      const r = await fetch("https://procolis.com/api_v1/add_colis", { method: "POST", headers: this.h(c), body: JSON.stringify({ Colis: [it] }) });
      const d = await safeJson(r); const x = d.Colis && d.Colis[0];
      if (!r.ok || (x && x.MessageRetour && !/good/i.test(x.MessageRetour))) throw new Error((x && x.MessageRetour) || errMsg(d, r));
      return { tracking: (x && x.Tracking) || o.num };
    },
    label() { return bad("ZR Express ne fournit pas d'étiquette par l'API : imprimez-la depuis votre espace ZR.", 404); },
    async track(c, o) { const r = await fetch("https://procolis.com/api_v1/lire", { method: "POST", headers: this.h(c), body: JSON.stringify({ Colis: [{ Tracking: o.tracking }] }) }); const d = await safeJson(r); const x = d.Colis && d.Colis[0]; if (!x) throw new Error(errMsg(d, r)); return x.Situation || x.Statut || JSON.stringify(x).slice(0, 160); },
    async test(c) { if (!c.token || !c.key) throw new Error("Token ou clé manquant."); const r = await fetch("https://procolis.com/api_v1/token", { headers: this.h(c) }); return diag(r, "procolis.com", d => !/invalid|erreur|error/i.test(JSON.stringify(d))); }
  },
  noest: {
    name: "Noest Express",
    async send(c, o, x) {
      const body = { api_token: c.token, user_guid: c.guid, reference: o.num, client: o.name, phone: o.phone, adresse: o.address || o.commune, wilaya_id: o.wilayaCode, commune: o.commune, montant: o.total, produit: prodLine(o), type_id: 1, poids: +c.weight || 1, stop_desk: o.shipType === "desk" ? 1 : 0 };
      if (o.shipType === "desk") { if (!x.stopdesk) throw new Error("Noest demande le code de la station (stop desk) pour une livraison au bureau."); body.station_code = x.stopdesk; }
      const r = await fetch((c.url || "https://app.noest-dz.com").replace(/\/+$/, "") + "/api/public/create/order", { method: "POST", headers: { "content-type": "application/json", accept: "application/json" }, body: JSON.stringify(body) });
      const d = await safeJson(r); if (!r.ok || d.success === false) throw new Error(errMsg(d, r));
      return { tracking: d.tracking || (d.data && d.data.tracking) || "" };
    },
    label() { return bad("Imprimez l'étiquette depuis votre espace Noest.", 404); },
    async track() { throw new Error("Suivi Noest : consultez votre espace Noest."); },
    async test(c) { return !!(c.token && c.guid); }
  },
  maystro: {
    name: "Maystro Delivery",
    h: c => ({ Authorization: "Token " + c.token, "content-type": "application/json" }),
    async send(c, o, x) {
      if (!x.commune_id) throw new Error("Maystro demande l'identifiant numérique de la commune (voir votre espace Maystro).");
      const body = { wilaya: o.wilayaCode, commune: +x.commune_id, destination_text: o.address || o.commune, customer_phone: o.phone, customer_name: o.name, product_price: o.total, delivery_type: o.shipType === "desk" ? 1 : 0, express: false, note_to_driver: o.note || "", products: [{ logistical_description: prodLine(o), quantity: o.qty || 1 }], source: 4, external_order_id: o.num };
      const r = await fetch("https://backend.maystro-delivery.com/api/stores/orders/", { method: "POST", headers: this.h(c), body: JSON.stringify(body) });
      const d = await safeJson(r); if (!r.ok) throw new Error(errMsg(d, r));
      return { tracking: String(d.display_id || d.id || ""), carrierId: d.id };
    },
    label(c, o) { return fetch("https://backend.maystro-delivery.com/api/delivery/starter/starter_bordureau/", { method: "POST", headers: this.h(c), body: JSON.stringify({ all_created: true, orders_ids: [o.carrierId || o.tracking] }) }); },
    async track(c, o) { const r = await fetch("https://backend.maystro-delivery.com/api/stores/orders/" + encodeURIComponent(o.carrierId || o.tracking) + "/", { headers: this.h(c) }); const d = await safeJson(r); if (!r.ok) throw new Error(errMsg(d, r)); return String(d.status ?? d.order_status ?? "?"); },
    async test(c) { if (!c.token) throw new Error("Token manquant."); const r = await fetch("https://backend.maystro-delivery.com/api/stores/orders/?page_size=1", { headers: this.h(c) }); return diag(r, "backend.maystro-delivery.com"); }
  }
};


/* ---------------- Suivi automatique des colis ---------------- */
// Convertit les étapes du transporteur en statut de livraison Kuvam.
function shipFromCarrier(steps) {
  const all = (Array.isArray(steps) ? steps : [steps]).map(x => String(x).toLowerCase());
  const norm = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const txt = all.map(norm);
  if (txt.some(t => /retour|retourne|return|rejet|refuse|مرتجع|ارجاع|إرجاع|رفض/.test(t))) return "returned";
  if (txt.some(t => /\blivre(e)?\b|livraison effectuee|encaiss|delivered|تم التسليم|تم التوصيل/.test(t) && !/non livre|en (cours de )?livraison|a livrer|sorti|tentative/.test(t))) return "delivered";
  if (txt.some(t => /station|hub|transit|tri|wilaya|expedi|en (cours de )?livraison|sorti|recu|tentative|report|en route|vers /.test(t))) return "shipped";
  return null;
}
async function serverMoveStock(env, o, dir) {
  const p = await getDoc(env, "products", o.pid); if (!p) return;
  const q = (+o.qty || 1) * dir, vs = Array.isArray(p.variants) ? p.variants : [];
  if (vs.filter(v => v && v.label).length && o.vi >= 0 && vs[o.vi] && !unl(vs[o.vi].stock)) p.variants = vs.map((v, i) => i === o.vi ? { ...v, stock: Math.max(0, +v.stock + q) } : v);
  else if (!vs.filter(v => v && v.label).length && !unl(p.stock)) p.stock = Math.max(0, +p.stock + q); else return;
  await putDoc(env, "products", o.pid, p);
}
const SHIP_ORDER = { none: 0, created: 1, shipped: 2, delivered: 3, returned: 3 };
async function syncOrder(env, conf, o) {
  const C = CARRIERS[o.carrier]; if (!C || !o.tracking || !conf[o.carrier]) return null;
  const steps = await C.track(conf[o.carrier], o);
  const list = Array.isArray(steps) ? steps : [String(steps)];
  const last = String(list[list.length - 1] || "").slice(0, 160);
  const target = shipFromCarrier(list);
  const cur = o.ship || ({ delivered: "delivered", returned: "returned", shipped: "created" }[o.status] || "created");
  const n = { ...o, carrierStatus: last, carrierSteps: list.slice(-12), carrierChecked: Date.now() };
  if (target && target !== cur && (SHIP_ORDER[target] > SHIP_ORDER[cur] || target === "returned")) {
    const c = o.conf || "confirmed";
    n.ship = target; n.conf = c === "pending" || c === "callback" ? "confirmed" : c;
    n.status = n.conf === "cancelled" ? "cancelled" : target === "delivered" ? "delivered" : target === "returned" ? "returned" : "shipped";
    n.history = [...(o.history || []), { s: n.status, c: n.conf, sh: target, t: Date.now(), auto: true }];
    if (target === "returned" && o.stockDone) { await serverMoveStock(env, o, 1); n.stockDone = false; }
  }
  delete n.id; await putDoc(env, "orders", o.num, n);
  return { num: o.num, ship: n.ship || cur, last, changed: n.ship !== o.ship };
}
async function syncAll(env, max = 120) {
  const conf = (await getDoc(env, "config", "carriers")) || {};
  const { results } = await env.DB.prepare("SELECT data FROM docs WHERE col = 'orders' AND json_extract(data, '$.carrier') IS NOT NULL AND json_extract(data, '$.carrier') != '' AND COALESCE(json_extract(data, '$.ship'), 'created') IN ('created', 'shipped') ORDER BY COALESCE(json_extract(data, '$.carrierChecked'), 0) ASC LIMIT ?").bind(max).all();
  const out = { checked: 0, changed: 0, errors: 0 };
  for (const r of results) {
    const o = JSON.parse(r.data);
    try { const x = await syncOrder(env, conf, o); if (x) { out.checked++; if (x.changed) out.changed++; } } catch (e) { out.errors++; }
  }
  await putDoc(env, "cache", "lastsync", { t: Date.now(), ...out });
  return out;
}

/* ---------------- Création d'une commande (prix recalculés côté serveur) ---------------- */
async function createOrder(req, env, ctx) {
  const b = await req.json().catch(() => ({}));
  if (b.website) return json({ num: "KV0", total: 0 }); // piège à robots
  const srcL = String(b.source || "").startsWith("landing:") ? await getDoc(env, "landings", String(b.source).slice(8)) : null;
  if (srcL && srcL.pid) b.pid = srcL.pid;
  const p = await getDoc(env, "products", String(b.pid || ""));
  if (!p || p.active === false) return bad("Produit indisponible.");
  const vs = (p.variants || []).filter(v => v && v.label);
  const vi = Number.isInteger(+b.vi) ? +b.vi : -1;
  if (vs.length && !(vi >= 0 && vs[vi])) return bad("Choisissez une option.");
  const srcIn = String(b.source || "");
  const ld = srcIn.startsWith("landing:") ? await getDoc(env, "landings", srcIn.slice(8)) : null;
  const LP = ld && ld.pid === (p.id || String(b.pid)) ? landingPricing(ld) : null;
  const lv = LP && vi >= 0 ? +LP.vprices[vi] : 0;
  const unit = lv ? lv : vi >= 0 && +vs[vi].price && !(LP && LP.price) ? +vs[vi].price : (LP && LP.price) || (vi >= 0 && +vs[vi].price) || +p.price;
  const offer = LP && LP.offers.length ? LP.offers[Number.isInteger(+b.offer) && +b.offer >= 0 ? +b.offer : -1] || null : null;
  const qty = offer ? +offer.qty : Math.min(50, Math.max(1, parseInt(b.qty, 10) || 1));
  const name = String(b.name || "").trim().slice(0, 80), phone = normPhone(b.phone);
  const commune = String(b.commune || "").trim().slice(0, 80), address = String(b.address || "").trim().slice(0, 240);
  const w = parseInt(b.wilayaCode, 10), shipType = b.shipType === "desk" ? "desk" : "home";
  if (!name) return bad("Indiquez votre nom et prénom.");
  if (!/^0[5-7]\d{8}$/.test(phone)) return bad("Numéro de téléphone invalide.");
  if (!(w >= 1 && w <= 58)) return bad("Choisissez votre wilaya.");
  const fc = (await getDoc(env, "config", "form")) || {};
  if (!commune && !(srcIn.startsWith("landing:") && fc.commune === "opt")) return bad("Indiquez votre commune.");
  if (shipType === "home" && !address && (srcIn.startsWith("landing:") ? fc.address === "req" : true)) return bad("Indiquez votre adresse.");
  const shipDoc = (await getDoc(env, "config", "shipping")) || {};
  const rt = rateOf(shipDoc.rates, w);
  if (!rt.on) return bad("Nous ne livrons pas encore cette wilaya.");
  const stock = vi >= 0 ? (unl(vs[vi].stock) ? null : +vs[vi].stock) : (vs.length ? 0 : (unl(p.stock) ? null : +p.stock));
  if (stock !== null && qty > stock) return bad(stock <= 0 ? "Ce produit est en rupture de stock." : `Il ne reste que ${stock} pièce(s).`);
  const sub = offer ? +offer.price : unit * qty; let disc = 0, promo = "";
  if (b.promo) {
    const pr = await getDoc(env, "promos", String(b.promo).toUpperCase().replace(/[^A-Z0-9_-]/g, ""));
    const today = new Date(); today.setHours(0, 0, 0, 0);
    if (pr && pr.active !== false && !(pr.expires && new Date(pr.expires + "T23:59:59") < today) && !(pr.min && sub < +pr.min)) {
      disc = pr.type === "pct" ? Math.round(sub * (+pr.value) / 100) : Math.min(sub, +pr.value); promo = pr.code;
    }
  }
  const admin0 = await isAdmin(req, env);
  const src = admin0 && b.source === "manuel" ? "manuel" : String(b.source || "site").slice(0, 80);
  const cpref = carrierOf(LP ? ld : null, p, await getDoc(env, "config", "carriers"));
  const shipExtra = extrasFor(shipDoc.extras, src, p.id || b.pid, shipType, qty, cpref);
  const freeShip = !!(LP && (LP.freeShip || (offer && offer.free)));
  const base0 = (shipType === "home" ? +rt.home : +rt.desk) + shipExtra;
  const deal = freeShip ? { ship: 0, label: "" } : dealShip(shipDoc.deals, { src, dealId: LP ? LP.dealId : "", carrier: cpref, pid: p.id || String(b.pid), sh: shipType, q: qty, sub: sub - disc, w, base: base0, xtra: shipExtra });
  const ship = freeShip ? 0 : deal.ship;
  // Commande en double (même téléphone, même produit, moins de 15 min) : on renvoie la première.
  const admin = await isAdmin(req, env);
  const dup = admin ? null : await env.DB.prepare("SELECT data FROM docs WHERE col = 'orders' AND json_extract(data, '$.phone') = ? AND json_extract(data, '$.pid') = ? AND updated > ? LIMIT 1").bind(phone, p.id || b.pid, Date.now() - 15 * 60e3).first();
  if (dup) { const d = JSON.parse(dup.data); return json({ num: d.num, total: d.total, duplicate: true }); }
  const mx = await env.DB.prepare("SELECT MAX(CAST(json_extract(data, '$.n') AS INTEGER)) AS m FROM docs WHERE col = 'orders'").first();
  const utm = String(b.utm || "").toLowerCase();
  const channel = admin && b.channel === "manuel" ? "manuel" : admin && b.channel === "rappel" ? "rappel" : /insta|^ig/.test(utm) ? "instagram" : /face|^fb|meta/.test(utm) ? "facebook" : /tiktok|^tt/.test(utm) ? "tiktok" : /snap/.test(utm) ? "snapchat" : /google|^gads/.test(utm) ? "google" : b.fbclid ? "facebook" : b.ttclid ? "tiktok" : b.gclid ? "google" : "direct";
  const t = Date.now(); let num = "";
  // Numéro unique : on vérifie qu'il n'existe pas déjà (commande, corbeille ou journal) avant de l'utiliser.
  for (let i = 0; i < 6 && !num; i++) {
    const c = "KV" + t.toString(36).toUpperCase().slice(-6) + Array.from(crypto.getRandomValues(new Uint8Array(3)), x => "0123456789ABCDEFGHJKLMNPQRSTUVWXYZ"[x % 34]).join("");
    const ex = await env.DB.prepare("SELECT 1 FROM docs WHERE col IN ('orders', 'trash') AND id = ? UNION SELECT 1 FROM order_log WHERE num = ? LIMIT 1").bind(c, c).first();
    if (!ex) num = c;
  }
  if (!num) return bad("Erreur, réessayez dans un instant.", 503);
  const cust = await getDoc(env, "customers", phone);
  const o = { num, n: ((mx && mx.m) || 0) + 1, channel, conf: "pending", ship: "none", created: t, status: "new", pid: p.id || b.pid, product: p.name, variant: vi >= 0 ? vs[vi].label : "", vi, qty, unit, subtotal: sub, discount: disc, promo, shipping: ship, shipExtra: freeShip ? 0 : shipExtra, carrierPref: cpref, shipDeal: deal.label && deal.ship < base0 ? deal.label : "", shipType, total: sub - disc + ship, name, phone, wilayaCode: w, wilaya: WN[w - 1], commune, address: shipType === "home" ? address : "", tracking: "", note: String(b.remark || "").trim().slice(0, 300), offer: offer ? (offer.label || offer.qty + " pièces") : "", freeShip, stockDone: false, history: [{ s: "new", t }], source: src, pageUrl: String(b.pageUrl || "").slice(0, 300), fbclid: String(b.fbclid || "").slice(0, 200), ttclid: String(b.ttclid || "").slice(0, 200), blocked: !!(cust && cust.blocked) };
  const ins = await env.DB.prepare("INSERT INTO docs (col, id, data, updated) VALUES ('orders', ?, ?, ?) ON CONFLICT (col, id) DO NOTHING").bind(num, JSON.stringify(o), Date.now()).run();
  const back = await getDoc(env, "orders", num);
  if (!back || back.created !== t || back.phone !== o.phone) return bad("Erreur, réessayez dans un instant.", 503);
  // Journal permanent : une copie de chaque commande, que rien dans le tableau de bord ne supprime.
  await env.DB.prepare("INSERT OR IGNORE INTO order_log (num, created, phone, name, total, source, data) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(num, t, o.phone, o.name, o.total, src, JSON.stringify(o)).run().catch(() => {});
  if (src !== "manuel" && !(admin && b.fromAbandon)) ctx.waitUntil(pushAll(env, orderPush(o)).catch(() => {}));
  ctx.waitUntil(env.DB.prepare("SELECT id, data FROM docs WHERE col = 'abandons' AND json_extract(data, '$.phone') = ? AND updated > ?").bind(o.phone, Date.now() - 7 * 864e5).all().then(async ({ results }) => {
    for (const r of results) { const a = JSON.parse(r.data); if (a.status === "converted") continue; await putDoc(env, "abandons", r.id, { ...a, status: "converted", orderNum: o.num, convertedAt: Date.now() }); }
  }).catch(() => {}));
  ctx.waitUntil(serverEvents(env, req, o).catch(async e => { try { const cur = await getDoc(env, "orders", o.num); if (cur) await putDoc(env, "orders", o.num, { ...cur, capi: [["erreur", 0, String(e && e.message || e).slice(0, 300)]] }); } catch (_) {} }));
  return json({ num, total: o.total });
}

/* ---------------- Landing pages ---------------- */
// Premier <form> de la page qui n'est pas dans un <script> (un formulaire écrit en JavaScript ne doit pas être touché).
function ownForm(html) {
  const re = /<form[\s>]|<script[\s>][\s\S]*?<\/script>/gi; let m;
  while ((m = re.exec(html))) if (/^<form/i.test(m[0]) && html.toLowerCase().indexOf("</form>", m.index) > 0) return m.index;
  return -1;
}

/* ---------- Barre d'annonce, boutons de contact et page de remerciement des landing pages ---------- */
const ICON = {
  wa: '<svg viewBox="0 0 24 24" width="26" height="26" fill="#fff" aria-hidden="true"><path d="M12 2.2A9.7 9.7 0 0 0 3.6 16.8L2.3 21.7l5-1.3A9.7 9.7 0 1 0 12 2.2Zm0 17.7a8 8 0 0 1-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 19.9Zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8.9c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.6.3 2.7 2.7 0 0 0-.8 2c0 1.2.8 2.3 1 2.5.1.2 1.7 2.6 4.1 3.6 1.5.7 2.1.7 2.9.6.5-.1 1.4-.6 1.6-1.1.2-.6.2-1 .1-1.1l-.4-.2Z"/></svg>',
  fb: '<svg viewBox="0 0 24 24" width="24" height="24" fill="#fff" aria-hidden="true"><path d="M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.9.2-1.5 1.5-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.8v3h2.6V21h3.1Z"/></svg>',
  ig: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#fff" stroke-width="2" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1" fill="#fff" stroke="none"/></svg>',
  tt: '<svg viewBox="0 0 24 24" width="24" height="24" fill="#fff" aria-hidden="true"><path d="M16.6 3h-3.1v12.2a2.7 2.7 0 1 1-2.7-2.7c.3 0 .5 0 .8.1V9.4a5.9 5.9 0 1 0 5 5.8V9.1a7.6 7.6 0 0 0 4.4 1.4V7.4a4.4 4.4 0 0 1-4.4-4.4Z"/></svg>'
};
const CBG = { wa: "#25D366", fb: "#1877F2", ig: "#C13584", tt: "#111111" };
const waLink = (num, msg) => { const n = String(num || "").replace(/\D/g, "").replace(/^0/, "213"); return n ? "https://wa.me/" + n + (msg ? "?text=" + encodeURIComponent(msg) : "") : ""; };
const extUrl = (v, base) => { v = String(v || "").trim(); if (!v) return ""; if (/^https?:\/\//i.test(v)) return v; return base + v.replace(/^@/, ""); };
function lpBar(l) {
  const b = l.bar || {}; if (!b.on) return "";
  const lines = String(b.text || "").split("\n").map(x => x.trim()).filter(Boolean); if (!lines.length) return "";
  const bg = esc(b.bg || "#3E2A1E"), fg = esc(b.color || "#ffffff");
  const inner = lines.map((t, i) => `<span class="kvb-l"${i ? " hidden" : ""}>${esc(t)}</span>`).join("");
  const tag = b.link ? `a href="${esc(b.link)}"` : "div";
  return `<style>.kvb{display:block;background:${bg};color:${fg};text-align:center;font:600 14.5px/1.4 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;padding:9px 14px;text-decoration:none;z-index:9998;${b.sticky !== false ? "position:sticky;top:0;" : ""}}</style><${tag} class="kvb" dir="auto" role="status">${inner}</${b.link ? "a" : "div"}>` +
    (lines.length > 1 ? `<script>(function(){var l=document.querySelectorAll(".kvb-l"),i=0;setInterval(function(){l[i].hidden=true;i=(i+1)%l.length;l[i].hidden=false},4000)})();</script>` : "");
}
function lpContact(l, site, thanks) {
  const c = l.contact || {}; if (!c.on && !thanks) return "";
  const msg = c.waMsg || (site.waMsg || ""), links = [];
  const wa = waLink(c.wa || site.whatsapp, msg); if (wa && c.showWa !== false) links.push(["wa", wa, "WhatsApp"]);
  const fb = extUrl(c.fb || site.facebook, "https://www.facebook.com/"); if (fb && c.showFb !== false) links.push(["fb", fb, "Facebook"]);
  const ig = extUrl(c.ig || site.instagram, "https://www.instagram.com/"); if (ig && c.showIg !== false) links.push(["ig", ig, "Instagram"]);
  const tt = extUrl(c.tt || site.tiktok, "https://www.tiktok.com/@"); if (tt && c.showTt !== false) links.push(["tt", tt, "TikTok"]);
  if (!links.length) return "";
  if (thanks) return links;
  const side = c.side === "right" ? "right" : "left";
  return `<style>.kvc{position:fixed;${side}:14px;bottom:96px;z-index:9997;display:flex;flex-direction:column;gap:10px}.kvc a{width:50px;height:50px;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(0,0,0,.22)}.kvc a:focus-visible{outline:3px solid #000;outline-offset:2px}</style><div class="kvc">` +
    links.map(([k, u, n]) => `<a href="${esc(u)}" target="_blank" rel="noopener" style="background:${CBG[k]}" aria-label="${n}" title="${n}">${ICON[k]}</a>`).join("") + `</div>`;
}
const injectBody = (html, top, bottom) => {
  if (top) html = /<body[^>]*>/i.test(html) ? html.replace(/<body[^>]*>/i, m => m + top) : top + html;
  if (bottom) html = /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, bottom + "</body>") : html + bottom;
  return html;
};
const TQ = {
  ar: { title: "شكراً، تم تسجيل طلبك", text: "سنتصل بك قريباً لتأكيد الطلب قبل الإرسال. أبقِ هاتفك قريباً منك.", num: "رقم الطلب", prod: "المنتج", total: "المبلغ عند الاستلام", wa: "تواصل معنا على واتساب", follow: "تابعنا", back: "العودة إلى الصفحة", waMsg: "السلام عليكم، طلبت للتو. رقم الطلب: ", cur: "دج" },
  fr: { title: "Merci, votre commande est enregistrée", text: "Nous vous appelons bientôt pour la confirmer avant l'expédition. Gardez votre téléphone à portée de main.", num: "Numéro de commande", prod: "Produit", total: "À payer à la livraison", wa: "Nous écrire sur WhatsApp", follow: "Suivez-nous", back: "Retour à la page", waMsg: "Bonjour, je viens de passer la commande ", cur: "DA" }
};
async function thanksPage(env, slug, num) {
  const l = await getDoc(env, "landings", slug); if (!l) return null;
  const [site, form] = await Promise.all([getDoc(env, "config", "site"), getDoc(env, "config", "form")]);
  const o = num ? await getDoc(env, "orders", num) : null, ok = o && o.source === "landing:" + slug;
  const lang = (l.lang || (form || {}).lang || "ar") === "fr" ? "fr" : "ar", T = TQ[lang], th = l.thanks || {}, acc = esc(l.accent || (form || {}).accent || "#3E2A1E");
  const fmtN = n => Math.round(+n || 0).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " ") + " " + T.cur;
  const soc = lpContact(l, site || {}, true) || [];
  const wa = soc.find(x => x[0] === "wa"), waU = wa ? waLink((l.contact || {}).wa || (site || {}).whatsapp, T.waMsg + (ok ? o.num : "")) : "";
  const body = `<main class="t"><div class="ck">✓</div><h1>${esc(th.title || T.title)}</h1><p>${esc(th.text || T.text).replace(/\n/g, "<br>")}</p>` +
    (ok ? `<div class="sum"><div><span>${T.num}</span><b dir="ltr">${esc(o.num)}</b></div><div><span>${T.prod}</span><b>${esc(o.product)}${o.qty > 1 ? " ×" + o.qty : ""}</b></div><div><span>${T.total}</span><b>${fmtN(o.total)}</b></div></div>` : "") +
    (waU && th.wa !== false ? `<a class="btn" href="${esc(waU)}" target="_blank" rel="noopener">${ICON.wa}<span>${esc(th.waText || T.wa)}</span></a>` : "") +
    (soc.filter(x => x[0] !== "wa").length ? `<p class="fl">${T.follow}</p><div class="soc">${soc.filter(x => x[0] !== "wa").map(([k, u, n]) => `<a href="${esc(u)}" target="_blank" rel="noopener" style="background:${CBG[k]}" aria-label="${n}">${ICON[k]}</a>`).join("")}</div>` : "") +
    `<p><a class="bk" href="/p/${esc(slug)}">${T.back}</a></p></main>`;
  let mu = null; if (ok) { const u = await metaUser(o); mu = {}; for (const k in u) mu[k] = u[k][0]; mu.tt_ph = await sha("+213" + String(o.phone).slice(1)); }
  const track = ok ? `<script>document.addEventListener("DOMContentLoaded",function(){try{if(sessionStorage.getItem("kv_buy_${esc(o.num)}"))return;sessionStorage.setItem("kv_buy_${esc(o.num)}","1")}catch(e){}window.kvTrack&&kvTrack("buy",${JSON.stringify({ id: o.pid, name: o.product, value: o.total }).replace(/</g, "\\u003c")},${JSON.stringify(o.num)},${JSON.stringify(mu)})});</script>` : "";
  const html = `<!DOCTYPE html><html lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(th.title || T.title)}</title>` +
    `<style>body{margin:0;background:#F2F1ED;color:#1d2a24;font:16px/1.6 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif}.t{max-width:520px;margin:28px auto;padding:28px 22px;background:#fff;border-radius:20px;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.06)}.ck{width:72px;height:72px;margin:0 auto 10px;border-radius:50%;background:${acc};color:#fff;font-size:40px;line-height:72px}h1{font-size:24px;margin:6px 0 8px}.sum{border:1px solid #DAD4C9;border-radius:14px;padding:6px 14px;margin:18px 0;text-align:start}.sum div{display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid #eee}.sum div:last-child{border:0}.sum span{opacity:.7}.btn{display:flex;align-items:center;justify-content:center;gap:10px;background:#25D366;color:#fff;text-decoration:none;font-weight:800;border-radius:999px;padding:14px;margin:12px 0}.fl{margin:18px 0 8px;opacity:.7}.soc{display:flex;justify-content:center;gap:12px}.soc a{width:48px;height:48px;border-radius:50%;display:flex;align-items:center;justify-content:center}.bk{color:${acc}}</style></head><body>${body}${track}</body></html>`;
  return new Response(injectHead(injectBody(html, lpBar(l), ""), await pxHead(env, l, true)), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

/* ---------- Vitesse des landing pages ----------
   Les images, sons et polices collés dans le code (data:…;base64) alourdissent la page : le téléphone doit tout télécharger
   avant d'afficher la suite. On les range une fois comme fichiers séparés (/img/m…), gardés en cache par le navigateur et Cloudflare.
   Le code de la page enregistré dans le tableau de bord ne change pas. */
const EXT_CACHE = new Map();
async function externalize(env, html, key) {
  if (EXT_CACHE.has(key)) return EXT_CACHE.get(key);
  const re = /data:((?:image|audio|video|font)\/[a-z0-9.+-]+);base64,([A-Za-z0-9+\/=]{3000,})/gi, found = new Map();
  let m; while ((m = re.exec(html))) if (!found.has(m[0])) found.set(m[0], { type: m[1].toLowerCase(), b64: m[2] });
  if (found.size) {
    const ids = new Map();
    for (const [uri, f] of found) ids.set(uri, "m" + (await sha(uri)).slice(0, 24));
    const list = [...ids.values()], have = new Set();
    for (let i = 0; i < list.length; i += 50) {
      const part = list.slice(i, i + 50), { results } = await env.DB.prepare(`SELECT id FROM files WHERE id IN (${part.map(() => "?").join(",")})`).bind(...part).all();
      for (const r of results) have.add(r.id);
    }
    for (const [uri, f] of found) {
      const id = ids.get(uri); if (have.has(id)) continue;
      const bin = atob(f.b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      if (u8.length > 1900000) { ids.delete(uri); continue; }
      await env.DB.prepare("INSERT OR IGNORE INTO files (id, type, body, created) VALUES (?, ?, ?, ?)").bind(id, f.type, u8, Date.now()).run();
    }
    html = html.replace(re, (all) => ids.has(all) ? "/img/" + ids.get(all) : all);
  }
  // Images hors du haut de page : chargées seulement quand le client s'en approche ; sons : chargés au clic.
  let n = 0;
  html = html.replace(/<img\b(?![^>]*\bloading=)/gi, t => (n++ < 2 ? t : t + ' loading="lazy" decoding="async"'));
  html = html.replace(/<audio\b(?![^>]*\bpreload=)/gi, t => t + ' preload="none"');
  if (EXT_CACHE.size > 50) EXT_CACHE.clear();
  EXT_CACHE.set(key, html);
  return html;
}
async function landing(env, slug) {
  const l = await getLanding(env, slug);
  if (!l || l.active === false) return null;
  const form = `<div id="kuvam-form" data-product="${esc(l.pid)}" data-source="landing:${esc(slug)}"></div><script src="/form.js" defer></script>`;
  let html = String(l.html || "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" + esc(l.title || slug) + "</title></head><body></body></html>");
  // Position "en bas de la page" : le bloc qui contient le repère (sa <section>) est déplacé après le contenu, avant les scripts de fin.
  if (l.formPos === "bottom" && html.includes("{{FORMULAIRE}}")) {
    const k = html.indexOf("{{FORMULAIRE}}"), low = html.toLowerCase();
    let a = low.lastIndexOf("<section", k), z = low.indexOf("</section>", k);
    if (a < 0 || z < 0 || low.indexOf("<section", k) > -1 && low.indexOf("<section", k) < z) { a = k; z = k + 14; } else z += 10;
    const blk = html.slice(a, z); html = html.slice(0, a) + html.slice(z);
    const lowb = html.toLowerCase(); let at = lowb.lastIndexOf("</body>"); if (at < 0) at = html.length;
    let cut = at; for (;;) { const before = html.slice(0, cut).replace(/\s+$/, ""), bl = before.toLowerCase(); if (!bl.endsWith("</script>")) { cut = before.length; break; } const st = bl.lastIndexOf("<script"); if (st < 0) { cut = before.length; break; } cut = st; }
    html = html.slice(0, cut) + "\n" + blk + "\n" + html.slice(cut);
  }
  if (html.includes("{{FORMULAIRE}}")) html = html.split("{{FORMULAIRE}}").join(form);
  else if (ownForm(html) >= 0) {
    // La page a son propre formulaire (il ne connaît pas les offres et n'envoie rien ici) : on le remplace, au même endroit, par le formulaire Kuvam.
    const i = ownForm(html), j = html.toLowerCase().indexOf("</form>", i) + 7;
    html = html.slice(0, i) + `<div style="max-width:560px;margin:0 auto">${form}</div>` + html.slice(j);
  } else {
    const block = `<section id="commander" style="max-width:560px;margin:32px auto;padding:0 16px">${form}</section>`;
    html = /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, block + "</body>") : html + block;
  }
  html = await externalize(env, html, slug + ":" + (l.t || 0) + ":" + html.length);
  const site = (await getDoc(env, "config", "site")) || {};
  html = injectBody(html, lpBar(l), lpContact(l, site, false));
  html = injectHead(html, await pxHead(env, l, true));
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

/* ---------------- Routeur ---------------- */
// Formulaire intégrable sur une page externe : ces adresses répondent aux autres sites.
const CORS_RE = /^\/api\/(product\/|communes|promo|orders$|v$|abandon$)/;
const CORSH = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type", "access-control-max-age": "86400" };
export default {
  async fetch(req, env, ctx) {
    const p0 = new URL(req.url).pathname;
    if (!CORS_RE.test(p0)) return route(req, env, ctx);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORSH });
    const r = await route(req, env, ctx), h = new Headers(r.headers);
    for (const k in CORSH) h.set(k, CORSH[k]);
    return new Response(r.body, { status: r.status, headers: h });
  },
  async scheduled(event, env, ctx) { return scheduledRun(event, env, ctx); },
};
async function route(req, env, ctx) {
    const url = new URL(req.url), path = url.pathname, m = req.method;
    try {
      // Paniers abandonnés : le formulaire envoie ce que le client a déjà rempli (dès que le téléphone est valide) s'il ne valide pas.
      if (path === "/api/abandon" && m === "POST") {
        await init(env);
        let b = {}; try { b = JSON.parse(await req.text()); } catch (_) {}
        const id = String(b.aid || "").replace(/[^a-z0-9]/gi, "").slice(0, 40), phone = normPhone(b.phone);
        if (!id || !/^0[5-7]\d{8}$/.test(phone) || b.website) return new Response(null, { status: 204 });
        const ordered = await env.DB.prepare("SELECT data FROM docs WHERE col = 'orders' AND json_extract(data, '$.phone') = ? AND updated > ? LIMIT 1").bind(phone, Date.now() - 6 * 3600e3).first();
        if (ordered) return new Response(null, { status: 204 });
        const p = await getDoc(env, "products", String(b.pid || "")); if (!p) return new Response(null, { status: 204 });
        const cur = await getDoc(env, "abandons", id); if (cur && cur.status === "converted") return new Response(null, { status: 204 });
        const srcA = String(b.source || "").slice(0, 80), ld = srcA.startsWith("landing:") ? await getDoc(env, "landings", srcA.slice(8)) : null, LP = ld && ld.pid === String(b.pid) ? landingPricing(ld) : null;
        const offer = LP && LP.offers.length && +b.offer >= 0 ? LP.offers[+b.offer] || null : null, vs = (p.variants || []).filter(v => v && v.label), vi = Number.isInteger(+b.vi) ? +b.vi : -1;
        const qty = offer ? +offer.qty : Math.min(50, Math.max(1, parseInt(b.qty, 10) || 1)), unit = (LP && LP.price) || (vi >= 0 && vs[vi] && +vs[vi].price) || +p.price;
        const w = +b.wilayaCode || 0;
        const a = { phone, name: String(b.name || "").trim().slice(0, 80), pid: String(b.pid), product: p.name, variant: vi >= 0 && vs[vi] ? vs[vi].label : "", offer: offer ? (offer.label || offer.qty + " pièce(s)") : "", qty, value: offer ? +offer.price : unit * qty,
          wilayaCode: w, wilaya: w >= 1 && w <= 58 ? WN[w - 1] : "", commune: String(b.commune || "").slice(0, 80), shipType: b.shipType === "desk" ? "desk" : "home", source: srcA, pageUrl: String(b.pageUrl || "").slice(0, 300),
          vid: String(b.vid || "").replace(/[^a-z0-9]/gi, "").slice(0, 32), lastError: String(b.err || (cur && cur.lastError) || "").slice(0, 200), errorAt: b.err ? Date.now() : (cur && cur.errorAt) || 0, status: (cur && cur.status) || "new", note: (cur && cur.note) || "", created: (cur && cur.created) || Date.now(), seen: Date.now() };
        await putDoc(env, "abandons", id, a);
        return new Response(null, { status: 204 });
      }
      // Visiteurs : chaque page vue envoie un petit signal (les robots et l'administrateur ne sont pas comptés).
      if (path === "/api/v" && m === "POST") {
        await init(env);
        if (await isAdmin(req, env)) return new Response(null, { status: 204 });
        let b = {}; try { b = JSON.parse(await req.text()); } catch (_) {}
        const page = String(b.p || "site").slice(0, 80), vid = String(b.vid || "").replace(/[^a-z0-9]/gi, "").slice(0, 32), src = String(b.s || "direct").replace(/[^a-z0-9_.-]/gi, "").toLowerCase().slice(0, 30) || "direct";
        if (/bot|crawl|spider|facebookexternalhit|preview/i.test(req.headers.get("user-agent") || "")) return new Response(null, { status: 204 });
        const now = Date.now(), day = new Date(now + 3600e3).toISOString().slice(0, 10), st = [];
        // Étape du parcours dans la page (25 %, 50 %, 75 %, bas de page, formulaire vu, formulaire commencé) : une fois par visiteur et par jour.
        if (b.st) { const step = String(b.st).replace(/[^a-z0-9_]/g, "").slice(0, 20); if (step) await env.DB.prepare("INSERT INTO steps (day, page, step, uniq) VALUES (?, ?, ?, 1) ON CONFLICT (day, page, step) DO UPDATE SET uniq = uniq + 1").bind(day, page, step).run();
          if (vid) { const dd = { d25: 25, d50: 50, d75: 75, bottom: 100 }[step] || 0; await env.DB.prepare("UPDATE live2 SET ts = ?, depth = MAX(depth, ?), form = MAX(form, ?) WHERE vid = ?").bind(now, dd, step === "form_start" ? 2 : step === "form_seen" ? 1 : 0, vid).run(); }
          return new Response(null, { status: 204 }); }
        if (!b.hb) st.push(env.DB.prepare("INSERT INTO visits (day, page, src, views, uniq) VALUES (?, ?, ?, 1, ?) ON CONFLICT (day, page, src) DO UPDATE SET views = views + 1, uniq = uniq + excluded.uniq").bind(day, page, src, b.u ? 1 : 0));
        if (vid) st.push(env.DB.prepare("INSERT INTO live (vid, page, ts) VALUES (?, ?, ?) ON CONFLICT (vid) DO UPDATE SET page = excluded.page, ts = excluded.ts").bind(vid, page, now));
        if (vid) {
          const ua = req.headers.get("user-agent") || "", dev = (/iPhone|iPad/.test(ua) ? "iPhone" : /Android/.test(ua) ? ((ua.match(/;\s*([^;)]+?)\s+Build\//) || [])[1] || "Android") : /Windows/.test(ua) ? "PC Windows" : /Mac/.test(ua) ? "Mac" : "Autre").slice(0, 40) + (/FBAN|FBAV|FB_IAB/.test(ua) ? " · appli Facebook" : /Instagram/.test(ua) ? " · appli Instagram" : /TikTok|musical_ly/i.test(ua) ? " · appli TikTok" : "");
          st.push(env.DB.prepare("INSERT INTO live2 (vid, page, ts, start, src, dev, depth, form) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (vid) DO UPDATE SET page = excluded.page, ts = excluded.ts, depth = MAX(live2.depth, excluded.depth), form = MAX(live2.form, excluded.form), src = CASE WHEN ? THEN live2.src ELSE excluded.src END, start = CASE WHEN live2.ts < ? THEN excluded.start ELSE live2.start END")
            .bind(vid, page, now, now, src, dev, Math.min(100, Math.max(0, +b.d || 0)), b.f ? 1 : 0, b.hb ? 1 : 0, now - 30 * 60e3));
        }
        if (st.length) await env.DB.batch(st);
        return new Response(null, { status: 204 });
      }
      // Formulaire pour page externe : <div id="kuvam-form" data-product="..."></div><script src="https://kuvam-decoration.com/embed.js" defer></script>
      if (path === "/embed.js") {
        await init(env);
        const ids = await pixelIds(env), o = url.origin;
        const js = `(function(){var O=${JSON.stringify(o)};window.KV_API=O;var b=document.getElementById("kuvam-form");` +
          `function add(s){var e=document.createElement("script");e.src=O+s;e.defer=true;e.charset="utf-8";document.head.appendChild(e);return e}` +
          `if(!window.KV_PX){window.KV_PX=(b&&b.getAttribute("data-pixels")==="non")?{}:${JSON.stringify(ids).replace(/</g, "\\u003c")};add("/px.js")}add("/form.js")})();`;
        return new Response(js, { headers: { "content-type": "application/javascript; charset=utf-8", "cache-control": "public, max-age=300", "access-control-allow-origin": "*" } });
      }
      // Pages statiques (boutique) avec pixels injectés
      if ((path === "/" || path === "/index.html") && m === "GET") {
        await init(env);
        let r = await env.ASSETS.fetch(new Request(new URL("/", url)));
        if (r.status >= 300 && r.status < 400 && r.headers.get("location")) r = await env.ASSETS.fetch(new Request(new URL(r.headers.get("location"), url)));
        return new Response(injectHead(await r.text(), await pxHead(env)), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
      }
      if (path.startsWith("/merci/") && m === "GET") {
        await init(env);
        const r = await thanksPage(env, decodeURIComponent(path.slice(7)).replace(/\/$/, ""), url.searchParams.get("n") || "");
        if (r) return r;
      }
      if (path.startsWith("/p/") && m === "GET") {
        await init(env);
        const slug = decodeURIComponent(path.slice(3)).replace(/\/+$/, "").toLowerCase();
        return (await landing(env, slug)) || new Response("Page introuvable", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
      }
      if (path.startsWith("/img/") && m === "GET") {
        // Photos et sons : gardés dans le cache de Cloudflare pour ne pas relire la base à chaque visiteur.
        const ck = new Request(url.origin + path), cache = typeof caches !== "undefined" ? caches.default : null;
        if (cache && !req.headers.get("Range")) { const hit = await cache.match(ck); if (hit) return hit; }
        await init(env);
        const f = await env.DB.prepare("SELECT type, body FROM files WHERE id = ?").bind(path.slice(5)).first();
        if (!f) return new Response("Image introuvable", { status: 404 });
        const body = new Uint8Array(f.body), hd = { "content-type": f.type || "image/jpeg", "cache-control": "public, max-age=31536000, immutable", "accept-ranges": "bytes" };
        // Sons et vidéos : l'iPhone lit par morceaux (Range).
        const rg = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("Range") || "");
        if (rg && (rg[1] || rg[2])) {
          let a = rg[1] ? +rg[1] : Math.max(0, body.length - +rg[2]), z = rg[1] && rg[2] ? Math.min(+rg[2], body.length - 1) : body.length - 1;
          if (a >= body.length || a > z) return new Response(null, { status: 416, headers: { "content-range": `bytes */${body.length}` } });
          return new Response(body.slice(a, z + 1), { status: 206, headers: { ...hd, "content-range": `bytes ${a}-${z}/${body.length}` } });
        }
        const full = new Response(body, { headers: hd });
        if (cache && ctx && ctx.waitUntil) ctx.waitUntil(cache.put(ck, full.clone()).catch(() => {}));
        return full;
      }
      if (!path.startsWith("/api/")) return env.ASSETS.fetch(req);
      await init(env);

      /* --- API publique --- */
      if (path === "/api/public" && m === "GET") {
        const [site, ship, products, reviews, cc] = await Promise.all([getDoc(env, "config", "site"), getDoc(env, "config", "shipping"), listCol(env, "products"), listCol(env, "reviewsPublic"), getDoc(env, "config", "carriers")]);
        return json({ site: site || {}, carrier: (cc || {}).default || "", shipping: (ship || {}).rates || null, extras: (ship || {}).extras || [], deals: ((ship || {}).deals || []).filter(d => d.active !== false), products: products.filter(p => p.active !== false), reviews });
      }
      if (path.startsWith("/api/product/") && m === "GET") {
        // La landing page fait foi : si le code de la page vise un autre produit, on prend celui de la landing.
        const ls = url.searchParams.get("l");
        const [site, ship, form, ld, cc] = await Promise.all([getDoc(env, "config", "site"), getDoc(env, "config", "shipping"), getDoc(env, "config", "form"), ls ? getDoc(env, "landings", ls) : null, getDoc(env, "config", "carriers")]);
        const pidQ = ld && ld.pid ? ld.pid : decodeURIComponent(path.slice(13));
        const p = await getDoc(env, "products", pidQ);
        if (!p || p.active === false) return bad("Produit indisponible", 404);
        const lOk = !!(ld && ld.pid === pidQ);
        const fcfg = { ...(form || {}) }; if (lOk && ld.lang) fcfg.lang = ld.lang; if (lOk && ld.accent) fcfg.accent = ld.accent;
        const rates = {}; for (let c = 1; c <= 58; c++) rates[c] = rateOf((ship || {}).rates, c);
        return json({ product: { ...p, id: pidQ }, rates, extras: (ship || {}).extras || [], deals: ((ship || {}).deals || []).filter(d => d.active !== false), wilayas: WN, carrier: carrierOf(lOk ? ld : null, p, cc), form: fcfg, landing: lOk ? landingPricing(ld) : null, site: { brand: (site || {}).brand || "Kuvam Décorations", whatsapp: (site || {}).whatsapp || "" } });
      }
      if (path === "/api/communes" && m === "GET") {
        const w = parseInt(url.searchParams.get("w"), 10);
        if (!(w >= 1 && w <= 58)) return bad("Wilaya invalide");
        const conf = (await getDoc(env, "config", "carriers")) || {};
        const k = ["ecotrack"].find(x => conf[x] && conf[x].active !== false && conf[x].token && (conf.default === x || !conf.default)) || (conf.ecotrack && conf.ecotrack.token ? "ecotrack" : null);
        if (!k) return json({ communes: [] });
        const cached = await getDoc(env, "cache", "communes-" + k + "-" + w);
        if (cached && cached.t > Date.now() - 7 * 864e5 && cached.list && cached.list.length) return json({ communes: cached.list, carrier: k });
        try {
          const list = await CARRIERS[k].communes(conf[k], w);
          if (list.length) await putDoc(env, "cache", "communes-" + k + "-" + w, { t: Date.now(), list });
          return json({ communes: list, carrier: k });
        } catch (e) { return json({ communes: (cached && cached.list) || [], error: String(e.message || e).slice(0, 100) }); }
      }
      if (path === "/api/promo" && m === "GET") {
        const code = String(url.searchParams.get("code") || "").toUpperCase().replace(/[^A-Z0-9_-]/g, "");
        const pr = code && await getDoc(env, "promos", code);
        const today = new Date(); today.setHours(0, 0, 0, 0);
        if (!pr || pr.active === false) return bad("Ce code n'existe pas.", 404);
        if (pr.expires && new Date(pr.expires + "T23:59:59") < today) return bad("Ce code a expiré.", 410);
        return json({ code: pr.code, type: pr.type, value: pr.value, min: pr.min || 0 });
      }
      if (path === "/api/orders" && m === "POST") return createOrder(req, env, ctx);
      if (path.startsWith("/api/track/") && m === "GET") {
        const o = await getDoc(env, "orders", decodeURIComponent(path.slice(11)).toUpperCase());
        if (!o) return bad("Introuvable", 404);
        return json({ num: o.num, status: o.status, product: o.product, created: o.created, history: o.history || [], tracking: o.tracking || "", carrier: o.carrier ? (CARRIERS[o.carrier] || {}).name : "" });
      }
      if (path === "/api/reviews" && m === "POST") {
        const b = await req.json().catch(() => ({}));
        if (b.website || !b.pid || !String(b.name || "").trim() || !String(b.text || "").trim()) return bad("Avis incomplet.");
        const id = "r" + Date.now() + Math.random().toString(36).slice(2, 5);
        await putDoc(env, "reviews", id, { pid: String(b.pid), name: String(b.name).trim().slice(0, 40), stars: Math.min(5, Math.max(1, +b.stars || 5)), text: String(b.text).trim().slice(0, 1000), t: Date.now() });
        return json({ ok: true });
      }
      if (path === "/api/subscribe" && m === "POST") {
        const b = await req.json().catch(() => ({})), em = String(b.email || "").trim().toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(em) || em.length > 120) return bad("Email invalide.");
        await putDoc(env, "subscribers", em.replace(/[^a-z0-9@._+-]/g, "_"), { email: em, t: Date.now() });
        return json({ ok: true });
      }

      /* --- Tableau de bord --- */
      if (path === "/api/admin/status" && m === "GET") return json({ setup: !(await adminSecret(env)), logged: await isAdmin(req, env) });
      if (path === "/api/admin/setup" && m === "POST") {
        if (await adminSecret(env)) return bad("Le mot de passe existe déjà.", 409);
        const b = await req.json().catch(() => ({})), pw = String(b.password || "");
        if (pw.length < 8) return bad("Choisissez au moins 8 caractères.");
        const salt = crypto.randomUUID();
        await putDoc(env, "config", "admin", { salt, hash: await pbkdf2(pw, salt), t: Date.now() });
        return json({ ok: true }, 200, { "set-cookie": await sessionCookie(env) });
      }
      if (path === "/api/admin/login" && m === "POST") {
        if (!(await adminSecret(env))) return bad("Créez d'abord votre mot de passe.", 409);
        const b = await req.json().catch(() => ({}));
        if (!(await checkPassword(env, b.password || ""))) { await new Promise(r => setTimeout(r, 800)); return bad("Mot de passe incorrect.", 401); }
        return json({ ok: true }, 200, { "set-cookie": await sessionCookie(env) });
      }
      if (path === "/api/admin/logout" && m === "POST") return json({ ok: true }, 200, { "set-cookie": "kv_admin=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0" });
      if (path.startsWith("/api/admin/")) {
        if (!(await isAdmin(req, env))) return bad("Non connecté", 401);
        const parts = path.slice(11).split("/").map(decodeURIComponent);
        if (parts[0] === "restore" && m === "POST") { const id = decodeURIComponent(parts[1] || ""), t0 = await getDoc(env, "trash", id);
          if (!t0) {
            // Pas dans la corbeille : on la reprend du journal permanent si elle manque dans la liste.
            if (await getDoc(env, "orders", id)) return json({ ok: true, already: true });
            const lg = await env.DB.prepare("SELECT data FROM order_log WHERE num = ?").bind(id).first(); if (!lg) return bad("Introuvable", 404);
            await env.DB.prepare("INSERT INTO docs (col, id, data, updated) VALUES ('orders', ?, ?, ?) ON CONFLICT (col, id) DO NOTHING").bind(id, lg.data, Date.now()).run();
            return json({ ok: true });
          } const { deletedAt, ...o } = t0; await putDoc(env, "orders", id, o); await delDoc(env, "trash", id); return json({ ok: true }); }
        if (parts[0] === "find" && m === "GET") {
          const raw = String(url.searchParams.get("phone") || "").trim().toUpperCase().replace(/\s/g, "");
          // Recherche par référence de commande (KV…) : commandes, corbeille et journal.
          if (/^KV[0-9A-Z]{6,12}$/.test(raw)) {
            const g = col => getDoc(env, col, raw).then(d => d ? [{ ...d, num: d.num || raw }] : []);
            const [orders, trash, log] = await Promise.all([g("orders"), g("trash"), env.DB.prepare("SELECT num, created, phone, name, total, source FROM order_log WHERE num = ?").bind(raw).all().then(r => r.results)]);
            return json({ num: raw, orders, trash, abandons: [], log });
          }
          const ph = normPhone(raw); if (!/^0[5-7]\d{8}$/.test(ph)) return bad("Tapez un numéro de téléphone ou une référence KV…");
          const q = col => env.DB.prepare("SELECT data FROM docs WHERE col = ? AND json_extract(data, '$.phone') = ?").bind(col, ph).all().then(r => r.results.map(x => JSON.parse(x.data)));
          const [orders, trash, abandons, log] = await Promise.all([q("orders"), q("trash"), q("abandons"), env.DB.prepare("SELECT num, created, phone, name, total, source FROM order_log WHERE phone = ?").bind(ph).all().then(r => r.results)]);
          return json({ phone: ph, orders, trash, abandons, log });
        }
        if (parts[0] === "livelist" && m === "GET") {
          const { results } = await env.DB.prepare("SELECT vid, page, ts, start, src, dev, depth, form FROM live2 WHERE ts > ? ORDER BY start DESC LIMIT 100").bind(Date.now() - 5 * 60e3).all();
          const ab = results.length ? (await env.DB.prepare(`SELECT data FROM docs WHERE col = 'abandons' AND json_extract(data, '$.vid') IN (${results.map(() => "?").join(",")})`).bind(...results.map(r => r.vid)).all()).results.map(r => JSON.parse(r.data)) : [];
          return json({ list: results.map(r => { const a = ab.find(x => x.vid === r.vid); return { ...r, vid: undefined, name: a ? a.name : "", phone: a ? a.phone : "", wilaya: a ? a.wilaya : "", ordered: a ? a.status === "converted" : false }; }) });
        }
        if (parts[0] === "live" && m === "GET") return json({ live: (await env.DB.prepare("SELECT page, COUNT(*) AS n FROM live WHERE ts > ? GROUP BY page").bind(Date.now() - 5 * 60e3).all()).results });
        if (parts[0] === "push") {
          if (parts[1] === "key" && m === "GET") return json({ key: (await vapid(env)).pub, devices: (await listCol(env, "pushsubs")).map(x => ({ id: x.id, name: x.name, created: x.created })) });
          if (parts[1] === "subscribe" && m === "POST") {
            const b = await req.json(); if (!b || !b.endpoint || !b.keys || !b.keys.p256dh || !b.keys.auth) return bad("Abonnement invalide");
            const id = (await sha(b.endpoint)).slice(0, 24);
            await putDoc(env, "pushsubs", id, { endpoint: b.endpoint, keys: { p256dh: b.keys.p256dh, auth: b.keys.auth }, name: String(b.name || "Appareil").slice(0, 80), created: Date.now() });
            return json({ ok: true, id });
          }
          if (parts[1] === "remove" && m === "POST") { const b = await req.json(); const id = b.id || (b.endpoint ? (await sha(b.endpoint)).slice(0, 24) : ""); if (id) await delDoc(env, "pushsubs", id); return json({ ok: true }); }
          if (parts[1] === "test" && m === "POST") { const r = await pushAll(env, { title: "Notifications Kuvam activées", body: "Vous serez prévenu à chaque nouvelle commande.", tag: "test", url: "/?app=1#admin" }); return json({ ok: true, sent: r }); }
        }
        if (parts[0] === "orders" && !parts[1] && m === "GET") {
          const healed = await healOrders(env);
          const [orders, trash] = await Promise.all([listCol(env, "orders"), listCol(env, "trash")]);
          return json({ orders, trash, healed });
        }
        if (parts[0] === "all" && m === "GET") {
          const out = { config: {} }; out.healed = await healOrders(env);
          for (const c of (await listCol(env, "config"))) if (c.id !== "admin") out.config[c.id] = c;
          await Promise.all(COLS.filter(c => c !== "config").map(async c => { out[c] = await listCol(env, c, c === "landings" ? ["html", "htmlParts"] : null); }));
          const since = new Date(Date.now() + 3600e3 - 400 * 864e5).toISOString().slice(0, 10);
          out.visits = (await env.DB.prepare("SELECT day, page, src, views, uniq FROM visits WHERE day >= ?").bind(since).all()).results;
          out.live = (await env.DB.prepare("SELECT page, COUNT(*) AS n FROM live WHERE ts > ? GROUP BY page").bind(Date.now() - 5 * 60e3).all()).results;
          out.steps = (await env.DB.prepare("SELECT day, page, step, uniq FROM steps WHERE day >= ?").bind(since).all()).results;
          out.carrierNames = Object.fromEntries(Object.entries(CARRIERS).map(([k, v]) => [k, v.name]));
          return json(out);
        }
        if (parts[0] === "doc" && COLS.includes(parts[1]) && parts[2] && !(parts[1] === "config" && parts[2] === "admin")) {
          const isL = parts[1] === "landings";
          if (m === "GET") { const d = isL ? await getLanding(env, parts[2]) : await getDoc(env, parts[1], parts[2]); return d ? json({ ...d, id: parts[2] }) : bad("Introuvable", 404); }
          if (m === "PUT") {
            const d = await req.json(); delete d.id;
            // Tarifs : une ancienne version du tableau de bord restée ouverte ne doit pas effacer les offres ou suppléments qu'elle ne connaît pas.
            if (parts[1] === "config" && parts[2] === "shipping") { const cur = (await getDoc(env, "config", "shipping")) || {}; for (const k of ["rates", "extras", "deals"]) if (!(k in d) && k in cur) d[k] = cur[k]; }
            if (isL) {
              const hb = new TextEncoder().encode(String(d.html || "")).length;
              if (hb > 5 * 1024 * 1024) return bad("Page trop lourde (" + (hb / 1048576).toFixed(1).replace(".", ",") + " Mo, maximum 5 Mo). Allégez les images de la page.", 413);
              await putLanding(env, parts[2], d); return json({ ok: true });
            }
            const s = JSON.stringify(d); if (s.length > 1900000) return bad("Trop volumineux (maximum 1,9 Mo). Allégez les images de la page.", 413);
            await putDoc(env, parts[1], parts[2], d); return json({ ok: true });
          }
          if (m === "DELETE") {
            if (isL) await delLanding(env, parts[2]);
            else if (parts[1] === "orders") { const cur = await getDoc(env, "orders", parts[2]); if (cur) await putDoc(env, "trash", parts[2], { ...cur, deletedAt: Date.now() }); await delDoc(env, "orders", parts[2]); }
            else {
              if (parts[1] === "trash") await env.DB.prepare("UPDATE order_log SET data = json_set(data, '$.purged', ?) WHERE num = ?").bind(Date.now(), parts[2]).run().catch(() => {});
              await delDoc(env, parts[1], parts[2]);
            }
            return json({ ok: true });
          }
        }
        if (parts[0] === "upload" && m === "POST") {
          const buf = await req.arrayBuffer();
          if (buf.byteLength > 1900000) return bad("Image trop lourde (maximum 1,9 Mo).", 413);
          const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
          await env.DB.prepare("INSERT INTO files (id, type, body, created) VALUES (?, ?, ?, ?)").bind(id, req.headers.get("content-type") || "image/jpeg", buf, Date.now()).run();
          return json({ url: "/img/" + id });
        }
        if (parts[0] === "sync" && m === "POST") return json(await syncAll(env, 60));
        if (parts[0] === "lastsync" && m === "GET") return json((await getDoc(env, "cache", "lastsync")) || {});
        // Renvoyer l'achat d'une commande aux API Conversions (même identifiant : Meta et TikTok ne le comptent qu'une fois).
        if (parts[0] === "capi" && parts[1] && m === "POST") {
          const o = await getDoc(env, "orders", decodeURIComponent(parts[1])); if (!o) return bad("Commande introuvable", 404);
          try { await serverEvents(env, req, { ...o, num: o.num || decodeURIComponent(parts[1]) }); } catch (e) { return json({ ok: false, error: String(e && e.message || e) }); }
          const cur = await getDoc(env, "orders", decodeURIComponent(parts[1])); return json({ ok: true, capi: (cur || {}).capi || null });
        }
        if (["ship", "label", "track", "test"].includes(parts[0])) {
          const conf = (await getDoc(env, "config", "carriers")) || {};
          if (parts[0] === "test") {
            const k = parts[1], C = CARRIERS[k]; if (!C) return bad("Transporteur inconnu");
            try { const t = await C.test(conf[k] || {}); return json(typeof t === "object" ? t : { ok: !!t }); } catch (e) { return json({ ok: false, error: "Connexion impossible : " + String(e.message || e) }); }
          }
          const o = await getDoc(env, "orders", parts[1]); if (!o) return bad("Commande introuvable", 404);
          if (parts[0] === "ship" && m === "POST") {
            const b = await req.json().catch(() => ({})), k = b.carrier || conf.default, C = CARRIERS[k];
            if (!C) return bad("Choisissez un transporteur.");
            if (!conf[k] || conf[k].active === false) return bad("Ce transporteur n'est pas configuré (onglet Transporteurs).");
            if (o.tracking && o.carrier) return bad("Cette commande a déjà été envoyée (" + o.tracking + ").");
            try {
              const r = await C.send(conf[k], o, b);
              const n = { ...o, carrier: k, tracking: r.tracking || o.num, label: r.label || "", carrierId: r.carrierId || "", sentAt: Date.now(), carrierError: "" };
              await putDoc(env, "orders", o.num, n); return json({ ok: true, tracking: n.tracking });
            } catch (e) {
              const msg = C.name + " : " + String(e.message || e).slice(0, 300);
              await putDoc(env, "orders", o.num, { ...o, carrierError: msg, carrierErrorAt: Date.now() });
              return bad(msg, 502);
            }
          }
          const C = CARRIERS[o.carrier]; if (!C || !o.tracking) return bad("Cette commande n'a pas encore été envoyée à un transporteur.");
          if (parts[0] === "label") { const r = await C.label(conf[o.carrier] || {}, o); return r; }
          if (parts[0] === "track") {
            try { const x = await syncOrder(env, conf, o); return json({ status: x ? x.last : "?", ship: x && x.ship, changed: x && x.changed }); }
            catch (e) { return bad(String(e.message || e).slice(0, 300), 502); }
          }
        }
        return bad("Action inconnue", 404);
      }
      return bad("Adresse inconnue", 404);
    } catch (e) {
      return bad("Erreur du serveur : " + String(e && e.message || e).slice(0, 300), 500);
    }
}
async function scheduledRun(event, env, ctx) {
  ctx.waitUntil(init(env).then(() => env.DB.batch([env.DB.prepare("DELETE FROM live WHERE ts < ?").bind(Date.now() - 864e5), env.DB.prepare("DELETE FROM live2 WHERE ts < ?").bind(Date.now() - 864e5)])).catch(() => {}));
    ctx.waitUntil(init(env).then(() => syncAll(env)));
}
