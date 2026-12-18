// Kuvam Décorations — boutique en ligne (Cloudflare Worker + base D1)
// Rôles : API de la boutique, tableau de bord, transporteurs, pixels côté serveur, landing pages /p/<adresse>.

const GRAPH = "v23.0"; // version de l'API Meta (Conversions API)
const COLS = ["config", "products", "promos", "reviewsPublic", "orders", "customers", "reviews", "subscribers", "landings"];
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
const landingPricing = l => l ? { price: +l.price || 0, compare: +l.compare || 0, vprices: l.vprices || {}, offers: (l.offers || []).filter(o => o && +o.qty > 0 && +o.price > 0).sort((a, b) => a.qty - b.qty), freeShip: !!l.freeShip, dealId: l.dealId || "" } : null;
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
    env.DB.prepare("CREATE TABLE IF NOT EXISTS files (id TEXT PRIMARY KEY, type TEXT, body BLOB, created INTEGER)")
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
async function pxHead(env) {
  const ids = await pixelIds(env);
  return `<script>window.KV_PX=${JSON.stringify(ids).replace(/</g, "\\u003c")}</script><script src="/px.js"></script>`;
}
function injectHead(html, snippet) {
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, m => m + snippet);
  return snippet + html;
}
async function serverEvents(env, req, o) {
  const px = (await getDoc(env, "config", "pixels")) || {};
  const ip = req.headers.get("CF-Connecting-IP") || "", ua = req.headers.get("User-Agent") || "", ck = cookies(req);
  const e164 = "213" + String(o.phone).slice(1);
  const tasks = [];
  if (px.metaPixel && px.metaToken) {
    const fbc = ck._fbc || (o.fbclid ? `fb.1.${o.created}.${o.fbclid}` : undefined);
    const ud = { ph: [await sha(e164)], fn: [await sha(String(o.name).trim().split(/\s+/)[0].toLowerCase())], ct: [await sha(String(o.commune).toLowerCase().replace(/[^a-z]/g, ""))], country: [await sha("dz")], client_ip_address: ip, client_user_agent: ua, external_id: [await sha(o.phone)] };
    if (ck._fbp) ud.fbp = ck._fbp; if (fbc) ud.fbc = fbc;
    const body = { data: [{ event_name: "Purchase", event_time: Math.floor(o.created / 1000), event_id: o.num, action_source: "website", event_source_url: o.pageUrl || undefined, user_data: ud, custom_data: { currency: "DZD", value: o.total, content_ids: [o.pid], content_type: "product", content_name: o.product, num_items: o.qty } }] };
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
  if (!tasks.length) return;
  const res = await Promise.allSettled(tasks);
  const log = res.map(x => x.status === "fulfilled" ? x.value : ["?", 0, String(x.reason).slice(0, 200)]);
  const cur = await getDoc(env, "orders", o.num);
  if (cur) await putDoc(env, "orders", o.num, { ...cur, capi: log });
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
  const channel = admin && b.channel === "manuel" ? "manuel" : /insta|^ig/.test(utm) ? "instagram" : /face|^fb|meta/.test(utm) ? "facebook" : /tiktok|^tt/.test(utm) ? "tiktok" : /snap/.test(utm) ? "snapchat" : /google|^gads/.test(utm) ? "google" : b.fbclid ? "facebook" : b.ttclid ? "tiktok" : b.gclid ? "google" : "direct";
  const t = Date.now(), num = "KV" + t.toString(36).toUpperCase().slice(-6) + Math.random().toString(36).slice(2, 4).toUpperCase();
  const cust = await getDoc(env, "customers", phone);
  const o = { num, n: ((mx && mx.m) || 0) + 1, channel, conf: "pending", ship: "none", created: t, status: "new", pid: p.id || b.pid, product: p.name, variant: vi >= 0 ? vs[vi].label : "", vi, qty, unit, subtotal: sub, discount: disc, promo, shipping: ship, shipExtra: freeShip ? 0 : shipExtra, carrierPref: cpref, shipDeal: deal.label && deal.ship < base0 ? deal.label : "", shipType, total: sub - disc + ship, name, phone, wilayaCode: w, wilaya: WN[w - 1], commune, address: shipType === "home" ? address : "", tracking: "", note: String(b.remark || "").trim().slice(0, 300), offer: offer ? (offer.label || offer.qty + " pièces") : "", freeShip, stockDone: false, history: [{ s: "new", t }], source: src, pageUrl: String(b.pageUrl || "").slice(0, 300), fbclid: String(b.fbclid || "").slice(0, 200), ttclid: String(b.ttclid || "").slice(0, 200), blocked: !!(cust && cust.blocked) };
  await putDoc(env, "orders", num, o);
  ctx.waitUntil(serverEvents(env, req, o).catch(() => {}));
  return json({ num, total: o.total });
}

/* ---------------- Landing pages ---------------- */
// Premier <form> de la page qui n'est pas dans un <script> (un formulaire écrit en JavaScript ne doit pas être touché).
function ownForm(html) {
  const re = /<form[\s>]|<script[\s>][\s\S]*?<\/script>/gi; let m;
  while ((m = re.exec(html))) if (/^<form/i.test(m[0]) && html.toLowerCase().indexOf("</form>", m.index) > 0) return m.index;
  return -1;
}
async function landing(env, slug) {
  const l = await getLanding(env, slug);
  if (!l || l.active === false) return null;
  const form = `<div id="kuvam-form" data-product="${esc(l.pid)}" data-source="landing:${esc(slug)}"></div><script src="/form.js" defer></script>`;
  let html = String(l.html || "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>" + esc(l.title || slug) + "</title></head><body></body></html>");
  if (html.includes("{{FORMULAIRE}}")) html = html.split("{{FORMULAIRE}}").join(form);
  else if (ownForm(html) >= 0) {
    // La page a son propre formulaire (il ne connaît pas les offres et n'envoie rien ici) : on le remplace, au même endroit, par le formulaire Kuvam.
    const i = ownForm(html), j = html.toLowerCase().indexOf("</form>", i) + 7;
    html = html.slice(0, i) + `<div style="max-width:560px;margin:0 auto">${form}</div>` + html.slice(j);
  } else {
    const block = `<section id="commander" style="max-width:560px;margin:32px auto;padding:0 16px">${form}</section>`;
    html = /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, block + "</body>") : html + block;
  }
  html = injectHead(html, await pxHead(env));
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}

/* ---------------- Routeur ---------------- */
// Formulaire intégrable sur une page externe : ces adresses répondent aux autres sites.
const CORS_RE = /^\/api\/(product\/|communes|promo|orders$)/;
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
      // Formulaire pour page externe : <div id="kuvam-form" data-product="..."></div><script src="https://kuvam-decoration.com/embed.js" defer></script>
      if (path === "/embed.js") {
        await init(env);
        const ids = await pixelIds(env), o = url.origin;
        const js = `(function(){var O=${JSON.stringify(o)};window.KV_API=O;var b=document.getElementById("kuvam-form");` +
          `function add(s){var e=document.createElement("script");e.src=O+s;e.defer=true;e.charset="utf-8";document.head.appendChild(e);return e}` +
          `if(!(b&&b.getAttribute("data-pixels")==="non")&&!window.KV_PX){window.KV_PX=${JSON.stringify(ids).replace(/</g, "\\u003c")};add("/px.js")}add("/form.js")})();`;
        return new Response(js, { headers: { "content-type": "application/javascript; charset=utf-8", "cache-control": "public, max-age=300", "access-control-allow-origin": "*" } });
      }
      // Pages statiques (boutique) avec pixels injectés
      if ((path === "/" || path === "/index.html") && m === "GET") {
        await init(env);
        let r = await env.ASSETS.fetch(new Request(new URL("/", url)));
        if (r.status >= 300 && r.status < 400 && r.headers.get("location")) r = await env.ASSETS.fetch(new Request(new URL(r.headers.get("location"), url)));
        return new Response(injectHead(await r.text(), await pxHead(env)), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
      }
      if (path.startsWith("/p/") && m === "GET") {
        await init(env);
        const slug = decodeURIComponent(path.slice(3)).replace(/\/+$/, "").toLowerCase();
        return (await landing(env, slug)) || new Response("Page introuvable", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
      }
      if (path.startsWith("/img/") && m === "GET") {
        await init(env);
        const f = await env.DB.prepare("SELECT type, body FROM files WHERE id = ?").bind(path.slice(5)).first();
        if (!f) return new Response("Image introuvable", { status: 404 });
        return new Response(new Uint8Array(f.body), { headers: { "content-type": f.type || "image/jpeg", "cache-control": "public, max-age=31536000, immutable" } });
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
        if (parts[0] === "all" && m === "GET") {
          const out = { config: {} };
          for (const c of (await listCol(env, "config"))) if (c.id !== "admin") out.config[c.id] = c;
          await Promise.all(COLS.filter(c => c !== "config").map(async c => { out[c] = await listCol(env, c, c === "landings" ? ["html", "htmlParts"] : null); }));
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
          if (m === "DELETE") { if (isL) await delLanding(env, parts[2]); else await delDoc(env, parts[1], parts[2]); return json({ ok: true }); }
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
    ctx.waitUntil(init(env).then(() => syncAll(env)));
}
