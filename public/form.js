/* (Fichier en ASCII pur : il s'affiche correctement meme sur une page sans charset.)
   Formulaire de commande Kuvam pour les landing pages.
   Insertion : <div id="kuvam-form" data-product="ID_PRODUIT"></div><script src="/form.js" defer></script>
   R\u00e9glages (langue, champs, textes, couleur) : tableau de bord \u203a Formulaire de commande.
   Prix, offres et livraison gratuite propres \u00e0 une page : tableau de bord \u203a Landing pages. */
(function () {
  var box = document.getElementById("kuvam-form"); if (!box) return;
  var me = document.currentScript || document.querySelector('script[src*="/form.js"]');
  var API = window.KV_API || (me && me.src ? new URL(me.src, location.href).origin : "");
  if (API === location.origin) API = "";
  var lp = box.getAttribute("data-landing");
  var pid = box.getAttribute("data-product"), source = lp ? "landing:" + lp : box.getAttribute("data-source") || (API ? "externe:" + location.hostname : "landing:" + location.pathname);
  var preview = box.getAttribute("data-preview") === "1", over = null;
  try { over = JSON.parse(box.getAttribute("data-cfg") || "null"); } catch (e) {}
  if (!lp && !box.getAttribute("data-source") && !API) { var mp = location.pathname.match(/^\/p\/([^\/?#]+)/); if (mp) source = "landing:" + decodeURIComponent(mp[1]); }
  var slug = source.indexOf("landing:") === 0 ? source.slice(8) : "";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var unl = function (x) { return x === "" || x == null; };
  var WAR = ["\u0623\u062f\u0631\u0627\u0631","\u0627\u0644\u0634\u0644\u0641","\u0627\u0644\u0623\u063a\u0648\u0627\u0637","\u0623\u0645 \u0627\u0644\u0628\u0648\u0627\u0642\u064a","\u0628\u0627\u062a\u0646\u0629","\u0628\u062c\u0627\u064a\u0629","\u0628\u0633\u0643\u0631\u0629","\u0628\u0634\u0627\u0631","\u0627\u0644\u0628\u0644\u064a\u062f\u0629","\u0627\u0644\u0628\u0648\u064a\u0631\u0629","\u062a\u0645\u0646\u0631\u0627\u0633\u062a","\u062a\u0628\u0633\u0629","\u062a\u0644\u0645\u0633\u0627\u0646","\u062a\u064a\u0627\u0631\u062a","\u062a\u064a\u0632\u064a \u0648\u0632\u0648","\u0627\u0644\u062c\u0632\u0627\u0626\u0631","\u0627\u0644\u062c\u0644\u0641\u0629","\u062c\u064a\u062c\u0644","\u0633\u0637\u064a\u0641","\u0633\u0639\u064a\u062f\u0629","\u0633\u0643\u064a\u0643\u062f\u0629","\u0633\u064a\u062f\u064a \u0628\u0644\u0639\u0628\u0627\u0633","\u0639\u0646\u0627\u0628\u0629","\u0642\u0627\u0644\u0645\u0629","\u0642\u0633\u0646\u0637\u064a\u0646\u0629","\u0627\u0644\u0645\u062f\u064a\u0629","\u0645\u0633\u062a\u063a\u0627\u0646\u0645","\u0627\u0644\u0645\u0633\u064a\u0644\u0629","\u0645\u0639\u0633\u0643\u0631","\u0648\u0631\u0642\u0644\u0629","\u0648\u0647\u0631\u0627\u0646","\u0627\u0644\u0628\u064a\u0636","\u0625\u0644\u064a\u0632\u064a","\u0628\u0631\u062c \u0628\u0648\u0639\u0631\u064a\u0631\u064a\u062c","\u0628\u0648\u0645\u0631\u062f\u0627\u0633","\u0627\u0644\u0637\u0627\u0631\u0641","\u062a\u0646\u062f\u0648\u0641","\u062a\u064a\u0633\u0645\u0633\u064a\u0644\u062a","\u0627\u0644\u0648\u0627\u062f\u064a","\u062e\u0646\u0634\u0644\u0629","\u0633\u0648\u0642 \u0623\u0647\u0631\u0627\u0633","\u062a\u064a\u0628\u0627\u0632\u0629","\u0645\u064a\u0644\u0629","\u0639\u064a\u0646 \u0627\u0644\u062f\u0641\u0644\u0649","\u0627\u0644\u0646\u0639\u0627\u0645\u0629","\u0639\u064a\u0646 \u062a\u0645\u0648\u0634\u0646\u062a","\u063a\u0631\u062f\u0627\u064a\u0629","\u063a\u0644\u064a\u0632\u0627\u0646","\u062a\u064a\u0645\u064a\u0645\u0648\u0646","\u0628\u0631\u062c \u0628\u0627\u062c\u064a \u0645\u062e\u062a\u0627\u0631","\u0623\u0648\u0644\u0627\u062f \u062c\u0644\u0627\u0644","\u0628\u0646\u064a \u0639\u0628\u0627\u0633","\u0639\u064a\u0646 \u0635\u0627\u0644\u062d","\u0639\u064a\u0646 \u0642\u0632\u0627\u0645","\u062a\u0642\u0631\u062a","\u062c\u0627\u0646\u062a","\u0627\u0644\u0645\u063a\u064a\u0631","\u0627\u0644\u0645\u0646\u064a\u0639\u0629"];
  var TX = {
    fr: { title: "Commander maintenant", note: "Paiement en esp\u00e8ces \u00e0 la livraison", name: "Nom et pr\u00e9nom", phone: "Num\u00e9ro de t\u00e9l\u00e9phone", wilaya: "Wilaya", commune: "Commune", choose: "Choisir", chooseC: "Choisir la commune", yourC: "Votre commune", loadC: "Chargement des communes\u2026", delivery: "Livraison", home: "\u00c0 domicile", desk: "Au bureau", address: "Adresse", opt: "facultatif", qty: "Quantit\u00e9", promo: "Code promo", remark: "Remarque", option: "Option", product: "Produit", discount: "Remise", shipping: "Livraison", pickW: "choisissez la wilaya", free: "Gratuite", total: "Total", button: "Confirmer la commande", sending: "Envoi en cours\u2026", doneT: "Merci, votre commande est enregistr\u00e9e", num: "Num\u00e9ro de commande", thanks: "Nous vous appelons pour la confirmer avant l'exp\u00e9dition.", toPay: "\u00c0 payer \u00e0 la livraison", wa: "Nous \u00e9crire sur WhatsApp", eName: "Indiquez votre nom et pr\u00e9nom.", ePhone: "Num\u00e9ro de t\u00e9l\u00e9phone invalide. Exemple : 0555 12 34 56.", eW: "Choisissez votre wilaya.", eC: "Indiquez votre commune.", eA: "Indiquez votre adresse.", eNet: "Connexion impossible, r\u00e9essayez.", eOff: "Ce produit n'est pas disponible pour le moment.", eLoad: "Le formulaire n'a pas pu se charger. Rechargez la page.", loading: "Chargement du formulaire\u2026", sticky: "Commander maintenant", pcs: "pi\u00e8ce(s)", save: "\u00c9conomisez", freeShip: "Livraison gratuite", cur: "DA", prev: "Aper\u00e7u : dans le vrai formulaire, la commande serait envoy\u00e9e.", pickModel: "Choisissez le mod\u00e8le ci-dessus." },
    ar: { title: "\u0627\u0637\u0644\u0628 \u0627\u0644\u0622\u0646", note: "\u0627\u0644\u062f\u0641\u0639 \u0639\u0646\u062f \u0627\u0644\u0627\u0633\u062a\u0644\u0627\u0645", name: "\u0627\u0644\u0627\u0633\u0645 \u0648\u0627\u0644\u0644\u0642\u0628", phone: "\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062a\u0641", wilaya: "\u0627\u0644\u0648\u0644\u0627\u064a\u0629", commune: "\u0627\u0644\u0628\u0644\u062f\u064a\u0629", choose: "\u0627\u062e\u062a\u0631", chooseC: "\u0627\u062e\u062a\u0631 \u0627\u0644\u0628\u0644\u062f\u064a\u0629", yourC: "\u0627\u0644\u0628\u0644\u062f\u064a\u0629", loadC: "\u062c\u0627\u0631\u064a \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u0628\u0644\u062f\u064a\u0627\u062a\u2026", delivery: "\u0627\u0644\u062a\u0648\u0635\u064a\u0644", home: "\u0625\u0644\u0649 \u0627\u0644\u0645\u0646\u0632\u0644", desk: "\u0625\u0644\u0649 \u0627\u0644\u0645\u0643\u062a\u0628", address: "\u0627\u0644\u0639\u0646\u0648\u0627\u0646", opt: "\u0627\u062e\u062a\u064a\u0627\u0631\u064a", qty: "\u0627\u0644\u0643\u0645\u064a\u0629", promo: "\u0643\u0648\u062f \u0627\u0644\u062a\u062e\u0641\u064a\u0636", remark: "\u0645\u0644\u0627\u062d\u0638\u0629", option: "\u0627\u0644\u062e\u064a\u0627\u0631", product: "\u0627\u0644\u0645\u0646\u062a\u062c", discount: "\u0627\u0644\u062a\u062e\u0641\u064a\u0636", shipping: "\u0627\u0644\u062a\u0648\u0635\u064a\u0644", pickW: "\u0627\u062e\u062a\u0631 \u0627\u0644\u0648\u0644\u0627\u064a\u0629", free: "\u0645\u062c\u0627\u0646\u064a", total: "\u0627\u0644\u0645\u062c\u0645\u0648\u0639", button: "\u062a\u0623\u0643\u064a\u062f \u0627\u0644\u0637\u0644\u0628", sending: "\u062c\u0627\u0631\u064a \u0627\u0644\u0625\u0631\u0633\u0627\u0644\u2026", doneT: "\u0634\u0643\u0631\u0627\u064b\u060c \u062a\u0645 \u062a\u0633\u062c\u064a\u0644 \u0637\u0644\u0628\u0643", num: "\u0631\u0642\u0645 \u0627\u0644\u0637\u0644\u0628", thanks: "\u0633\u0646\u062a\u0635\u0644 \u0628\u0643 \u0644\u062a\u0623\u0643\u064a\u062f \u0627\u0644\u0637\u0644\u0628 \u0642\u0628\u0644 \u0627\u0644\u0625\u0631\u0633\u0627\u0644.", toPay: "\u0627\u0644\u0645\u0628\u0644\u063a \u0639\u0646\u062f \u0627\u0644\u0627\u0633\u062a\u0644\u0627\u0645", wa: "\u0631\u0627\u0633\u0644\u0646\u0627 \u0639\u0644\u0649 \u0648\u0627\u062a\u0633\u0627\u0628", eName: "\u0623\u062f\u062e\u0644 \u0627\u0644\u0627\u0633\u0645 \u0648\u0627\u0644\u0644\u0642\u0628.", ePhone: "\u0631\u0642\u0645 \u0627\u0644\u0647\u0627\u062a\u0641 \u063a\u064a\u0631 \u0635\u062d\u064a\u062d. \u0645\u062b\u0627\u0644: 0555123456", eW: "\u0627\u062e\u062a\u0631 \u0627\u0644\u0648\u0644\u0627\u064a\u0629.", eC: "\u0623\u062f\u062e\u0644 \u0627\u0644\u0628\u0644\u062f\u064a\u0629.", eA: "\u0623\u062f\u062e\u0644 \u0627\u0644\u0639\u0646\u0648\u0627\u0646.", eNet: "\u062a\u0639\u0630\u0631 \u0627\u0644\u0627\u062a\u0635\u0627\u0644\u060c \u0623\u0639\u062f \u0627\u0644\u0645\u062d\u0627\u0648\u0644\u0629.", eOff: "\u0647\u0630\u0627 \u0627\u0644\u0645\u0646\u062a\u062c \u063a\u064a\u0631 \u0645\u062a\u0648\u0641\u0631 \u062d\u0627\u0644\u064a\u0627\u064b.", eLoad: "\u062a\u0639\u0630\u0631 \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u0627\u0633\u062a\u0645\u0627\u0631\u0629. \u0623\u0639\u062f \u062a\u062d\u0645\u064a\u0644 \u0627\u0644\u0635\u0641\u062d\u0629.", loading: "\u062c\u0627\u0631\u064a \u0627\u0644\u062a\u062d\u0645\u064a\u0644\u2026", sticky: "\u0627\u0637\u0644\u0628 \u0627\u0644\u0622\u0646", pcs: "\u0642\u0637\u0639\u0629", save: "\u0648\u0641\u0651\u0631", freeShip: "\u062a\u0648\u0635\u064a\u0644 \u0645\u062c\u0627\u0646\u064a", cur: "\u062f\u062c", prev: "\u0645\u0639\u0627\u064a\u0646\u0629: \u0641\u064a \u0627\u0644\u0627\u0633\u062a\u0645\u0627\u0631\u0629 \u0627\u0644\u062d\u0642\u064a\u0642\u064a\u0629 \u0633\u064a\u064f\u0631\u0633\u0644 \u0627\u0644\u0637\u0644\u0628.", pickModel: "\u0627\u062e\u062a\u0631 \u0627\u0644\u0645\u0648\u062f\u064a\u0644 \u0623\u0648\u0644\u0627\u064b." }
  };
  var st = document.createElement("style");
  st.textContent = "#kuvam-form{--kv-accent:#3E2A1E;--kv-line:#DAD4C9;font:16px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,Tahoma,sans-serif;color:#1d2a24}" +
    "#kuvam-form *{box-sizing:border-box}#kuvam-form form,#kuvam-form .kv-done{background:#fff;border:1px solid var(--kv-line);border-radius:18px;padding:22px;box-shadow:0 10px 30px rgba(0,0,0,.06)}" +
    "#kuvam-form h3{margin:0 0 4px;font-size:22px}#kuvam-form .kv-price{font-size:26px;font-weight:800;margin:2px 0 6px;color:var(--kv-accent)}#kuvam-form s{opacity:.55;font-size:.7em;margin:0 8px;color:#1d2a24}" +
    "#kuvam-form label{display:block;font-size:14px;font-weight:700;margin:12px 0 4px}#kuvam-form label small{font-weight:500;opacity:.6;margin:0 4px}#kuvam-form input,#kuvam-form select,#kuvam-form textarea{width:100%;padding:12px;border:1px solid var(--kv-line);border-radius:12px;font:inherit;font-size:16px;background:#fff;color:#1d2a24}" +
    "#kuvam-form input:focus,#kuvam-form select:focus,#kuvam-form textarea:focus{outline:2px solid var(--kv-accent);outline-offset:0;border-color:transparent}" +
    "#kuvam-form .kv-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}#kuvam-form .kv-opts{display:flex;flex-wrap:wrap;gap:8px}" +
    "#kuvam-form .kv-opts .kv-opt{border:1px solid var(--kv-line);background:#fff;border-radius:999px;padding:9px 16px;font:inherit;font-weight:700;cursor:pointer;color:#1d2a24}#kuvam-form .kv-opts .kv-opt.on{border:2px solid var(--kv-accent);color:var(--kv-accent)}#kuvam-form .kv-opts .kv-opt:disabled{opacity:.4;text-decoration:line-through}" +
    "#kuvam-form .kv-offs{display:grid;gap:8px}#kuvam-form .kv-off{display:flex;align-items:center;gap:10px;width:100%;text-align:start;border:1px solid var(--kv-line);background:#fff;border-radius:14px;padding:12px 14px;font:inherit;cursor:pointer;color:#1d2a24}#kuvam-form .kv-off.on{border:2px solid var(--kv-accent);background:#faf7f2}#kuvam-form .kv-off i{width:18px;height:18px;border-radius:50%;border:2px solid var(--kv-line);flex:none}#kuvam-form .kv-off.on i{border:5px solid var(--kv-accent)}#kuvam-form .kv-off b{flex:1;display:flex;flex-direction:column;gap:4px}#kuvam-form .kv-bdg{display:flex;flex-wrap:wrap;gap:4px}#kuvam-form .kv-off em{font-style:normal;font-size:12px;font-weight:700;background:var(--kv-accent);color:#fff;border-radius:999px;padding:2px 8px}#kuvam-form .kv-off strong{white-space:nowrap}" +
    "#kuvam-form .kv-ship label{display:flex;align-items:center;gap:8px;margin:0;border:1px solid var(--kv-line);border-radius:12px;padding:11px 12px;font-weight:700;cursor:pointer}#kuvam-form .kv-ship input{width:auto;accent-color:var(--kv-accent)}#kuvam-form .kv-ship b{margin-inline-start:auto;white-space:nowrap}" +
    "#kuvam-form .kv-sum{margin-top:14px;border-top:1px solid var(--kv-line);padding-top:8px}#kuvam-form .kv-sum div{display:flex;justify-content:space-between;padding:3px 0}#kuvam-form .kv-tot{font-weight:800;font-size:19px}" +
    "#kuvam-form button[type=submit]{width:100%;margin-top:14px;border:0;border-radius:999px;padding:16px;font:inherit;font-weight:800;font-size:19px;background:var(--kv-accent);color:#fff;cursor:pointer}#kuvam-form button:disabled{opacity:.5}" +
    "#kuvam-form .kv-err{color:#b4412a;font-weight:700;margin:10px 0 0}#kuvam-form .kv-note{font-size:14px;font-weight:600;background:#F2EEE6;border-radius:10px;padding:8px 12px;margin:6px 0}#kuvam-form .kv-need .kv-off{border-color:#c0392b;box-shadow:0 0 0 2px rgba(192,57,43,.25)}#kuvam-form .kv-needt{color:#c0392b;font-weight:800;margin:6px 0}#kuvam-form .kv-deal{background:var(--kv-accent);color:#fff}#kuvam-form .kv-done{text-align:center}#kuvam-form .kv-hp{position:absolute;left:-9999px}" +
    "#kuvam-form[dir=rtl] input[type=tel]{direction:ltr;text-align:right}" +
    ".kv-stick{position:fixed;left:0;right:0;bottom:0;z-index:9999;padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:rgba(255,255,255,.96);box-shadow:0 -6px 20px rgba(0,0,0,.12);transform:translateY(110%);transition:transform .25s}.kv-stick.show{transform:none}.kv-stick button::after{content:' \\00B7  ' attr(data-p)}.kv-stick button{display:block;width:100%;max-width:560px;margin:0 auto;border:0;border-radius:999px;padding:15px;font:800 18px system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif;color:#fff;cursor:pointer}" +
    "@media(max-width:480px){#kuvam-form .kv-2{grid-template-columns:1fr}}";
  document.head.appendChild(st);
  function dealShip(deals, c) { var ok = function (d) { if (!d || d.active === false) return false; if (d.scope === "chosen") { if (!d.id || d.id !== c.dealId) return false; } else if ((d.pages || []).length && d.pages.indexOf(c.src) < 0) return false; if ((d.products || []).length && d.products.indexOf(c.pid) < 0) return false; if ((d.carriers || []).length && d.carriers.indexOf(c.carrier) < 0) return false; if ((d.wilayas || []).length && d.wilayas.map(Number).indexOf(+c.w) < 0) return false; if (d.ship && d.ship !== "both" && d.ship !== c.sh) return false; if (+d.minTotal && c.sub < +d.minTotal) return false; if (+d.minQty && c.q < +d.minQty) return false; return true; }; var list = (deals || []).filter(ok), base = c.base, label = "", flat = null; list.forEach(function (d) { if (d.type !== "flat") return; var v = c.sh === "home" ? d.home : d.desk; if (v === "" || v == null || isNaN(+v)) return; var nb = +v + (+c.xtra || 0); if (flat === null || nb < flat) { flat = nb; label = d.label || ""; } }); if (flat !== null) base = flat; var best = { ship: base, label: label }; list.forEach(function (d) { if (d.type === "flat") return; var v = +d.value || 0, s = d.type === "free" ? 0 : d.type === "fixed" ? Math.min(base, v) : d.type === "pct" ? Math.round(base * (1 - Math.min(100, v) / 100)) : Math.max(0, base - v); if (s < best.ship) best = { ship: s, label: d.label || d.name || "" }; }); return best; }
  var langOf = function (f) { return f.lang === "fr" || f.lang === "both" ? f.lang : "ar"; };
  var L0 = langOf(over || {}), T0 = TX[L0 === "fr" ? "fr" : "ar"];
  box.innerHTML = '<p style="text-align:center;opacity:.7">' + T0.loading + '</p>';

  fetch(API + "/api/product/" + encodeURIComponent(pid) + (slug ? "?l=" + encodeURIComponent(slug) : "")).then(function (r) { return r.json(); }).then(function (D) {
    var F = {}, k; var base = D.form || {}; for (k in base) F[k] = base[k]; if (over) for (k in over) F[k] = over[k];
    var lang = langOf(F), T = TX[lang === "fr" ? "fr" : "ar"], FR = TX.fr, rtl = lang !== "fr";
    var lab = function (key) { return lang === "both" ? esc(TX.ar[key]) + "<small>" + esc(FR[key]) + "</small>" : esc(T[key]); };
    var txt = function (custom, key) { return custom ? esc(custom) : esc(T[key]); };
    var fmt = function (n) { return Math.round(+n || 0).toLocaleString("fr-FR") + " " + T.cur; };
    box.setAttribute("dir", rtl ? "rtl" : "ltr"); box.setAttribute("lang", lang === "fr" ? "fr" : "ar");
    if (F.accent) box.style.setProperty("--kv-accent", F.accent);
    if (!D.product) { box.innerHTML = '<p class="kv-err">' + T.eOff + '</p>'; return; }
    pid = D.product.id || pid;
    var p = D.product, LP = D.landing || {}, vs = (p.variants || []).filter(function (v) { return v && v.label; }), rates = D.rates;
    if (over && over.landing) LP = over.landing;
    var offers = (LP.offers || []).filter(function (o) { return o && +o.qty > 0 && +o.price > 0; }).sort(function (a, b) { return a.qty - b.qty; });
    var addr = F.address || "opt", needC = F.commune !== "opt";
    var extra = function (sh, q) { return (D.extras || []).filter(function (e) { return e && e.active !== false && (!(e.pages || []).length || e.pages.indexOf(source) >= 0) && (!(e.products || []).length || e.products.indexOf(pid) >= 0) && (!(e.carriers || []).length || e.carriers.indexOf(D.carrier) >= 0); }).reduce(function (a, e) { return a + (+(sh === "desk" ? e.desk : e.home) || 0) * (e.perUnit ? q : 1); }, 0); };
    var out = function (v) { return !unl(v.stock) && +v.stock <= 0; };
    var vi = -1; for (var i = 0; i < vs.length; i++) if (!out(vs[i])) { vi = i; break; }
    var models = offers.length && offers.every(function (o) { return +o.qty === 1; });
    var oi = offers.length && !models ? 0 : -1, promo = null, started = false;
    var unit = function () { var lv = (LP.vprices || {})[vi]; return vi >= 0 && +lv ? +lv : vi >= 0 && +vs[vi].price && !+LP.price ? +vs[vi].price : +LP.price || (vi >= 0 && +vs[vi].price) || +p.price; };
    var compare = function () { return +LP.price ? +LP.compare : +p.compare; };
    var wname = function (i) { var n = String(i + 1).padStart(2, "0"); return lang === "fr" ? n + " - " + D.wilayas[i] : lang === "both" ? n + " - " + WAR[i] + " \u00b7 " + D.wilayas[i] : n + " - " + WAR[i]; };
    var optTag = function (key) { return key === "req" ? "" : " <small>(" + esc(T.opt) + ")</small>"; };
    box.innerHTML = '<form novalidate>' + (F.showTitle === false ? "" : '<h3>' + txt(F.title, "title") + '</h3>') + '<div class="kv-price" id="kv-pp"' + (F.showPrice === false ? " hidden" : "") + '></div>' + (F.note === "-" ? "" : '<div class="kv-note">' + txt(F.note, "note") + (LP.freeShip ? " \u00b7 " + lab("freeShip") : "") + '</div>') + (D.deals || []).filter(function (d) { return d.label && (d.scope === "chosen" ? d.id === LP.dealId : (!(d.pages || []).length || d.pages.indexOf(source) >= 0)) && (!(d.products || []).length || d.products.indexOf(pid) >= 0); }).map(function (d) { return '<div class="kv-note kv-deal">' + esc(d.label) + '</div>'; }).join("") +
      (vs.length ? '<label>' + esc(p.optName || T.option) + '</label><div class="kv-opts">' + vs.map(function (v, i) { return '<button type="button" class="kv-opt" data-v="' + i + '"' + (out(v) ? " disabled" : "") + '>' + esc(v.label) + '</button>'; }).join("") + '</div>' : "") +
      (offers.length ? '<label>' + lab(offers.every(function (o) { return +o.qty === 1; }) ? "option" : "qty") + '</label><div class="kv-offs">' + offers.map(function (o, i) { var full = unit() * o.qty, sv = o.qty > 1 ? full - o.price : 0; return '<button type="button" class="kv-off kv-opt" data-o="' + i + '"><i></i><b><span>' + esc(o.label || (o.qty + " " + T.pcs)) + '</span>' + (sv > 0 || o.free ? '<span class="kv-bdg">' + (sv > 0 ? '<em><bdi>' + esc(T.save) + " " + fmt(sv) + '</bdi></em>' : "") + (o.free ? '<em>' + esc(T.freeShip) + '</em>' : "") + '</span>' : "") + '</b><strong>' + fmt(o.price) + (+o.compare > +o.price ? '<s style="display:block;font-size:.8em">' + fmt(o.compare) + '</s>' : "") + '</strong></button>'; }).join("") + '</div>' : "") +
      '<div class="kv-2"><div><label for="kv-fn">' + lab("name") + '</label><input id="kv-fn" autocomplete="name"></div><div><label for="kv-ph">' + lab("phone") + '</label><input id="kv-ph" type="tel" inputmode="tel" autocomplete="tel" placeholder="05XX XX XX XX"></div></div>' +
      '<div class="kv-2"><div><label for="kv-wi">' + lab("wilaya") + '</label><select id="kv-wi"><option value="">' + esc(T.choose) + '</option>' + D.wilayas.map(function (n, i) { return rates[i + 1].on ? '<option value="' + (i + 1) + '">' + esc(wname(i)) + '</option>' : ""; }).join("") + '</select></div><div><label for="kv-cm">' + lab("commune") + (needC ? "" : optTag("opt")) + '</label><div id="kv-cmw"><input id="kv-cm" placeholder="' + esc(T.pickW) + '"></div></div></div>' +
      (F.desk === false ? '<input type="radio" name="kv-sh" value="home" checked hidden>' : '<label>' + lab("delivery") + '</label><div class="kv-2 kv-ship"><label><input type="radio" name="kv-sh" value="home" checked> ' + esc(T.home) + ' <b id="kv-ph1"></b></label><label><input type="radio" name="kv-sh" value="desk"> ' + esc(T.desk) + ' <b id="kv-ph2"></b></label></div>') +
      (addr === "off" ? "" : '<div id="kv-adw"><label for="kv-ad">' + lab("address") + optTag(addr) + '</label><input id="kv-ad" autocomplete="street-address"></div>') +
      ((F.qty !== false && !offers.length) || F.promo ? '<div class="kv-2">' + (F.qty !== false && !offers.length ? '<div><label for="kv-qt">' + lab("qty") + '</label><input id="kv-qt" type="number" min="1" value="1" inputmode="numeric"></div>' : "") + (F.promo ? '<div><label for="kv-pc">' + lab("promo") + '</label><input id="kv-pc" autocapitalize="characters"></div>' : "") + '</div>' : "") +
      (F.remark ? '<label for="kv-rm">' + lab("remark") + optTag("opt") + '</label><textarea id="kv-rm" rows="2"></textarea>' : "") +
      '<input class="kv-hp" name="website" id="kv-hp" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      (F.summary === false ? '<div id="kv-sum" hidden></div>' : '<div class="kv-sum" id="kv-sum"></div>') + '<p class="kv-err" id="kv-err" role="alert"></p><button type="submit" id="kv-go">' + (F.button ? esc(F.button) : esc(T.button)) + '</button></form>';
    var $ = function (id) { return document.getElementById(id); };
    var val = function (id) { return $(id) ? $(id).value.trim() : ""; };
    var qty = function () { return oi >= 0 ? +offers[oi].qty : Math.max(1, parseInt(val("kv-qt"), 10) || 1); };
    var calc = function () {
      var q = qty(), w = +$("kv-wi").value, sh = box.querySelector("[name=kv-sh]:checked").value, rt = w ? rates[w] : null;
      var free = LP.freeShip || (oi >= 0 && offers[oi].free);
      var sub0 = oi >= 0 ? +offers[oi].price : unit() * q;
      var bse = function (t) { return (t === "home" ? +rt.home : +rt.desk) + extra(t, q); };
      var dl = function (t, sb) { return dealShip(D.deals, { src: source, dealId: LP.dealId || "", carrier: D.carrier, pid: pid, sh: t, q: q, sub: sb, w: w, base: bse(t), xtra: extra(t, q) }); };
      var shp = function (t) { if (free) return T.free; var d = dl(t, sub0); return d.ship === 0 ? T.free : fmt(d.ship); };
      if ($("kv-ph1")) { $("kv-ph1").textContent = rt ? shp("home") : ""; $("kv-ph2").textContent = rt ? shp("desk") : ""; }
      if ($("kv-adw")) $("kv-adw").style.display = sh === "home" ? "" : "none";
      if (offers.length && oi < 0) { $("kv-sum").innerHTML = '<div><span>' + esc(T.pickModel) + '</span><span></span></div>'; return { q: q, w: w, sh: sh, total: 0 }; }
      var sub = oi >= 0 ? +offers[oi].price : unit() * q, disc = 0; if (promo && !(promo.min && sub < promo.min)) disc = promo.type === "pct" ? Math.round(sub * promo.value / 100) : Math.min(sub, +promo.value);
      var dd = rt && !free ? dl(sh, sub - disc) : null, ship = dd ? dd.ship : 0;
      $("kv-sum").innerHTML = '<div><span>' + esc(T.product) + (q > 1 ? " \u00d7" + q : "") + '</span><span>' + fmt(sub) + '</span></div>' + (disc ? '<div><span>' + esc(T.discount) + '</span><span>-' + fmt(disc) + '</span></div>' : "") + '<div><span>' + esc(T.shipping) + '</span><span>' + (free || (rt && ship === 0) ? esc(T.free) : rt ? fmt(ship) : esc(T.pickW)) + '</span></div>' + (dd && dd.label && dd.ship < bse(sh) ? '<div style="font-size:13px;opacity:.75"><span>' + esc(dd.label) + '</span><span></span></div>' : "") + '<div class="kv-tot"><span>' + esc(T.total) + '</span><span>' + fmt(sub - disc + ship) + '</span></div>';
      return { q: q, w: w, sh: sh, total: sub - disc + ship };
    };
    var showVar = function () {
      box.querySelectorAll("[data-v]").forEach(function (b) { b.classList.toggle("on", +b.getAttribute("data-v") === vi); });
      box.querySelectorAll("[data-o]").forEach(function (b) { b.classList.toggle("on", +b.getAttribute("data-o") === oi); });
      var shown = oi >= 0 && +offers[oi].qty === 1 ? +offers[oi].price : models ? Math.min.apply(null, offers.map(function (o) { return +o.price; })) : unit(), c = oi >= 0 ? (+offers[oi].compare || (+offers[oi].qty > 1 ? 0 : (shown === unit() ? compare() : 0))) : compare(); if (oi >= 0 && +offers[oi].qty > 1) { shown = +offers[oi].price; } $("kv-pp").innerHTML = fmt(shown) + (c > shown ? "<s>" + fmt(c) + "</s>" : "");
      var sb = document.querySelector(".kv-stick button"); if (sb) sb.setAttribute("data-p", fmt(oi >= 0 ? +offers[oi].price : unit()));
      $("kv-go").disabled = vs.length ? vi < 0 : (!unl(p.stock) && +p.stock <= 0); calc();
    };
    var cmList = [];
    var drawCm = function () {
      var sh = box.querySelector("[name=kv-sh]:checked").value, prev = val("kv-cm");
      if (!cmList.length) { if ($("kv-cm").tagName !== "INPUT") $("kv-cmw").innerHTML = '<input id="kv-cm" value="' + esc(prev) + '">'; return; }
      var l = sh === "desk" && cmList.some(function (c) { return c.desk; }) ? cmList.filter(function (c) { return c.desk; }) : cmList;
      $("kv-cmw").innerHTML = '<select id="kv-cm"><option value="">' + esc(T.chooseC) + '</option>' + l.map(function (c) { return '<option' + (c.name === prev ? " selected" : "") + '>' + esc(c.name) + '</option>'; }).join("") + '</select>';
    };
    $("kv-wi").addEventListener("change", function () {
      cmList = []; var w = $("kv-wi").value;
      $("kv-cmw").innerHTML = '<input id="kv-cm" placeholder="' + esc(T.loadC) + '" disabled>';
      (w ? fetch(API + "/api/communes?w=" + w).then(function (r) { return r.json(); }).then(function (d) { cmList = d.communes || []; }).catch(function () {}) : Promise.resolve())
        .then(function () { $("kv-cmw").innerHTML = '<input id="kv-cm" placeholder="' + esc(T.yourC) + '">'; drawCm(); });
    });
    box.querySelectorAll("[name=kv-sh]").forEach(function (r) { r.addEventListener("change", function () { drawCm(); calc(); }); });
    box.querySelectorAll("[data-v]").forEach(function (b) { b.onclick = function () { vi = +b.getAttribute("data-v"); showVar(); }; });
    box.querySelectorAll("[data-o]").forEach(function (b) { b.onclick = function () { oi = +b.getAttribute("data-o"); var o2 = box.querySelector(".kv-offs"), h2 = box.querySelector(".kv-needt"); if (o2) o2.classList.remove("kv-need"); if (h2) h2.remove(); showVar(); }; });
    // Panier abandonne : des que le telephone est valide, on garde ce que le client a rempli (s'il ne valide pas, il apparait dans le tableau de bord).
    var aid = Math.random().toString(36).slice(2) + Date.now().toString(36), abT = 0, abLast = "", done = false, abErr = "";
    var normPh = function (v) { var x = String(v || "").replace(/[\u0660-\u0669]/g, function (d) { return d.charCodeAt(0) - 1632; }).replace(/\D/g, "").replace(/^00213|^213/, "0"); if (/^[5-7]\d{8}$/.test(x)) x = "0" + x; return x; };
    var abSend = function (beacon) {
      if (done || preview) return; var ph = normPh(val("kv-ph")); if (!/^0[5-7]\d{8}$/.test(ph)) return;
      var k = calc(), vid0 = ""; try { vid0 = localStorage.getItem("kv_vid") || ""; } catch (e) {} var body = JSON.stringify({ err: abErr, vid: vid0, aid: aid, pid: pid, source: source, name: val("kv-fn"), phone: ph, wilayaCode: k.w, commune: val("kv-cm"), shipType: k.sh, offer: oi, vi: vi, qty: k.q, pageUrl: location.href, website: val("kv-hp") });
      if (body === abLast) return; abLast = body;
      try { if (beacon && navigator.sendBeacon && navigator.sendBeacon(API + "/api/abandon", new Blob([body], { type: "text/plain" }))) return; } catch (e) {}
      fetch(API + "/api/abandon", { method: "POST", body: body, keepalive: true, headers: { "content-type": "text/plain" } }).catch(function () {});
    };
    box.querySelector("form").addEventListener("input", function () { clearTimeout(abT); abT = setTimeout(abSend, 2500); });
    box.querySelector("form").addEventListener("change", function () { clearTimeout(abT); abT = setTimeout(abSend, 1500); });
    document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") abSend(true); });
    window.addEventListener("pagehide", function () { abSend(true); });
    box.querySelector("form").addEventListener("input", function () { calc(); if (!started) { started = true; window.kvTrack && kvTrack("start", { id: pid, name: p.name, value: unit() }); } });
    if ($("kv-pc")) $("kv-pc").addEventListener("change", function () {
      var c = val("kv-pc"); promo = null; if (!c) { calc(); return; }
      fetch(API + "/api/promo?code=" + encodeURIComponent(c)).then(function (r) { return r.json().then(function (d) { return [r.ok, d]; }); }).then(function (x) { if (x[0]) promo = x[1]; $("kv-err").textContent = x[0] ? "" : x[1].error; calc(); });
    });
    var label0 = $("kv-go").textContent;
    box.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault(); var k = calc(), lastErr = "", err = function (m, code) { $("kv-err").textContent = m; lastErr = code || "autre"; logTry(code || "autre", m); };
      var logTry = function (code, msg) { try { if (window.kvStep) kvStep(code ? "err_" + code : "try"); } catch (e) {} if (code) { abErr = code + " : " + (msg || ""); abLast = ""; abSend(true); } };
      logTry("");
      var ph = val("kv-ph").replace(/[\u0660-\u0669]/g, function (d) { return d.charCodeAt(0) - 1632; }).replace(/[\u06f0-\u06f9]/g, function (d) { return d.charCodeAt(0) - 1776; }).replace(/\D/g, "").replace(/^00213|^213/, "0");
      if (/^[5-7]\d{8}$/.test(ph)) ph = "0" + ph;
      if (offers.length && oi < 0) { var ofs = box.querySelector(".kv-offs"); if (ofs) { ofs.classList.add("kv-need"); var hint = box.querySelector(".kv-needt"); if (!hint) { hint = document.createElement("p"); hint.className = "kv-needt"; ofs.parentNode.insertBefore(hint, ofs); } hint.textContent = T.pickModel; ofs.scrollIntoView({ behavior: "smooth", block: "center" }); } return err(T.pickModel, "modele"); }
      if (!val("kv-fn")) return err(T.eName, "nom");
      if (!/^0[5-7]\d{8}$/.test(ph)) return err(T.ePhone, "telephone");
      if (!k.w) return err(T.eW, "wilaya");
      if (needC && !val("kv-cm")) return err(T.eC, "commune");
      if (k.sh === "home" && addr === "req" && !val("kv-ad")) return err(T.eA, "adresse");
      err(""); if (preview) return err(T.prev);
      var b = $("kv-go"); b.disabled = true; b.textContent = T.sending;
      var clk = window.kvClick ? kvClick() : {};
      fetch(API + "/api/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pid: pid, vi: vi, qty: k.q, offer: oi, name: val("kv-fn"), phone: ph, wilayaCode: k.w, commune: val("kv-cm"), address: val("kv-ad"), remark: val("kv-rm"), shipType: k.sh, promo: promo ? promo.code : "", source: source, pageUrl: location.href, fbclid: clk.fbclid, ttclid: clk.ttclid, utm: clk.utm, website: val("kv-hp") }) })
        .then(function (r) { return r.json().then(function (d) { return [r.ok, d]; }); })
        .then(function (x) {
          if (!x[0]) { b.disabled = false; b.textContent = label0; return err(x[1].error || T.eNet, "serveur"); }
          done = true; clearTimeout(abT);
          var TH = LP.thanks;
          if (TH && TH.mode === "page" && slug) { location.href = API + "/merci/" + encodeURIComponent(slug) + "?n=" + encodeURIComponent(x[1].num); return; }
          var ev = { id: pid, name: p.name, value: x[1].total }, wsel = $("kv-wi"), wtx = wsel && wsel.selectedIndex > 0 ? D.wilayas[+wsel.value - 1] : "";
          if (!x[1].duplicate && window.kvTrack) { if (window.kvUser) kvUser({ phone: ph, name: val("kv-fn"), commune: val("kv-cm"), wilaya: wtx }).then(function (u) { kvTrack("buy", ev, x[1].num, u); }); else kvTrack("buy", ev, x[1].num); }
          if (TH && TH.mode === "url" && TH.url) { setTimeout(function () { location.href = TH.url + (TH.url.indexOf("?") < 0 ? "?" : "&") + "commande=" + encodeURIComponent(x[1].num); }, 900); }
          var wa = D.site.whatsapp ? "https://wa.me/" + encodeURIComponent(D.site.whatsapp) + "?text=" + encodeURIComponent((rtl ? "\u0627\u0644\u0633\u0644\u0627\u0645 \u0639\u0644\u064a\u0643\u0645\u060c \u0637\u0644\u0628\u062a \u0644\u0644\u062a\u0648 " : "Bonjour, je viens de passer la commande ") + x[1].num + " (" + p.name + ").") : "";
          var stk = document.querySelector(".kv-stick"); if (stk) stk.remove();
          box.innerHTML = '<div class="kv-done"><div style="font-size:48px;color:var(--kv-accent)">\u2713</div><h3>' + esc(T.doneT) + '</h3><p>' + esc(T.num) + ' : <b dir="ltr">' + esc(x[1].num) + '</b></p><p>' + (F.thanks ? esc(F.thanks) : esc(T.thanks)) + '<br>' + esc(T.toPay) + ' : <b>' + fmt(x[1].total) + '</b></p>' + (wa ? '<p><a href="' + esc(wa) + '" target="_blank" rel="noopener">' + esc(T.wa) + '</a></p>' : "") + '</div>';
          box.scrollIntoView({ behavior: "smooth", block: "center" });
        }).catch(function () { b.disabled = false; b.textContent = label0; err(T.eNet, "reseau"); });
    });
    // Les offres affichees dans la page (cartes "1 piece", "2 pieces"...) choisissent l'offre du formulaire : un clic sur une carte qui contient le prix d'une offre la selectionne.
    if (offers.length) document.addEventListener("click", function (e) {
      if (box.contains(e.target)) return;
      var el = e.target, n = 0;
      while (el && el !== document.body && n++ < 7) {
        var t = (el.textContent || "").replace(/[\u0660-\u0669]/g, function (d) { return d.charCodeAt(0) - 1632; });
        if (t.length > 600) break;
        var nums = (t.match(/\d{1,3}(?:[\s\u00a0\u202f.,]\d{3})+|\d{4,6}/g) || []).map(function (x) { return +x.replace(/\D/g, ""); });
        var hit = []; for (var j = 0; j < offers.length; j++) if (nums.indexOf(+offers[j].price) >= 0) hit.push(j);
        if (hit.length > 1) return;
        if (hit.length === 1) {
          oi = hit[0]; showVar(); var a = e.target.closest && e.target.closest("a");
          if (a && /^#/.test(a.getAttribute("href") || "")) { e.preventDefault(); box.scrollIntoView({ behavior: "smooth", block: "start" }); }
          return;
        }
        el = el.parentElement;
      }
    }, true);
    showVar(); window.kvTrack && kvTrack("view", { id: pid, name: p.name, value: unit() });
    if (F.sticky !== false && !preview && "IntersectionObserver" in window) {
      var bar = document.createElement("div"); bar.className = "kv-stick"; bar.innerHTML = '<button type="button" style="background:' + esc(F.accent || "#3E2A1E") + '">' + (F.stickyText ? esc(F.stickyText) : esc(T.sticky)) + '</button>';
      document.body.appendChild(bar); bar.querySelector("button").setAttribute("data-p", fmt(oi >= 0 ? +offers[oi].price : unit())); bar.querySelector("button").onclick = function () { box.scrollIntoView({ behavior: "smooth", block: "start" }); setTimeout(function () { var f = $("kv-fn"); if (f) f.focus({ preventScroll: true }); }, 600); };
      new IntersectionObserver(function (en) { bar.classList.toggle("show", !en[0].isIntersecting); }).observe(box);
    }
  }).catch(function () { box.innerHTML = '<p class="kv-err">' + T0.eLoad + '</p>'; });
})();
