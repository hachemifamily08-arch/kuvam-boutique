/* Formulaire de commande Kuvam pour les landing pages.
   Insertion : <div id="kuvam-form" data-product="ID_PRODUIT"></div><script src="/form.js" defer></script>
   Réglages (langue, champs, textes, couleur) : tableau de bord › Formulaire de commande.
   Prix, offres et livraison gratuite propres à une page : tableau de bord › Landing pages. */
(function () {
  var box = document.getElementById("kuvam-form"); if (!box) return;
  var pid = box.getAttribute("data-product"), source = box.getAttribute("data-source") || ("landing:" + location.pathname);
  var preview = box.getAttribute("data-preview") === "1", over = null;
  try { over = JSON.parse(box.getAttribute("data-cfg") || "null"); } catch (e) {}
  var slug = source.indexOf("landing:") === 0 ? source.slice(8) : "";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var unl = function (x) { return x === "" || x == null; };
  var WAR = ["أدرار","الشلف","الأغواط","أم البواقي","باتنة","بجاية","بسكرة","بشار","البليدة","البويرة","تمنراست","تبسة","تلمسان","تيارت","تيزي وزو","الجزائر","الجلفة","جيجل","سطيف","سعيدة","سكيكدة","سيدي بلعباس","عنابة","قالمة","قسنطينة","المدية","مستغانم","المسيلة","معسكر","ورقلة","وهران","البيض","إليزي","برج بوعريريج","بومرداس","الطارف","تندوف","تيسمسيلت","الوادي","خنشلة","سوق أهراس","تيبازة","ميلة","عين الدفلى","النعامة","عين تموشنت","غرداية","غليزان","تيميمون","برج باجي مختار","أولاد جلال","بني عباس","عين صالح","عين قزام","تقرت","جانت","المغير","المنيعة"];
  var TX = {
    fr: { title: "Commander maintenant", note: "Paiement en espèces à la livraison", name: "Nom et prénom", phone: "Numéro de téléphone", wilaya: "Wilaya", commune: "Commune", choose: "Choisir", chooseC: "Choisir la commune", yourC: "Votre commune", loadC: "Chargement des communes…", delivery: "Livraison", home: "À domicile", desk: "Au bureau", address: "Adresse", opt: "facultatif", qty: "Quantité", promo: "Code promo", remark: "Remarque", option: "Option", product: "Produit", discount: "Remise", shipping: "Livraison", pickW: "choisissez la wilaya", free: "Gratuite", total: "Total", button: "Confirmer la commande", sending: "Envoi en cours…", doneT: "Merci, votre commande est enregistrée", num: "Numéro de commande", thanks: "Nous vous appelons pour la confirmer avant l'expédition.", toPay: "À payer à la livraison", wa: "Nous écrire sur WhatsApp", eName: "Indiquez votre nom et prénom.", ePhone: "Numéro de téléphone invalide. Exemple : 0555 12 34 56.", eW: "Choisissez votre wilaya.", eC: "Indiquez votre commune.", eA: "Indiquez votre adresse.", eNet: "Connexion impossible, réessayez.", eOff: "Ce produit n'est pas disponible pour le moment.", eLoad: "Le formulaire n'a pas pu se charger. Rechargez la page.", loading: "Chargement du formulaire…", sticky: "Commander maintenant", pcs: "pièce(s)", save: "Économisez", freeShip: "Livraison gratuite", cur: "DA", prev: "Aperçu : dans le vrai formulaire, la commande serait envoyée." },
    ar: { title: "اطلب الآن", note: "الدفع عند الاستلام", name: "الاسم واللقب", phone: "رقم الهاتف", wilaya: "الولاية", commune: "البلدية", choose: "اختر", chooseC: "اختر البلدية", yourC: "البلدية", loadC: "جاري تحميل البلديات…", delivery: "التوصيل", home: "إلى المنزل", desk: "إلى المكتب", address: "العنوان", opt: "اختياري", qty: "الكمية", promo: "كود التخفيض", remark: "ملاحظة", option: "الخيار", product: "المنتج", discount: "التخفيض", shipping: "التوصيل", pickW: "اختر الولاية", free: "مجاني", total: "المجموع", button: "تأكيد الطلب", sending: "جاري الإرسال…", doneT: "شكراً، تم تسجيل طلبك", num: "رقم الطلب", thanks: "سنتصل بك لتأكيد الطلب قبل الإرسال.", toPay: "المبلغ عند الاستلام", wa: "راسلنا على واتساب", eName: "أدخل الاسم واللقب.", ePhone: "رقم الهاتف غير صحيح. مثال: 0555123456", eW: "اختر الولاية.", eC: "أدخل البلدية.", eA: "أدخل العنوان.", eNet: "تعذر الاتصال، أعد المحاولة.", eOff: "هذا المنتج غير متوفر حالياً.", eLoad: "تعذر تحميل الاستمارة. أعد تحميل الصفحة.", loading: "جاري التحميل…", sticky: "اطلب الآن", pcs: "قطعة", save: "وفّر", freeShip: "توصيل مجاني", cur: "دج", prev: "معاينة: في الاستمارة الحقيقية سيُرسل الطلب." }
  };
  var st = document.createElement("style");
  st.textContent = "#kuvam-form{--kv-accent:#3E2A1E;--kv-line:#DAD4C9;font:16px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,Tahoma,sans-serif;color:#1d2a24}" +
    "#kuvam-form *{box-sizing:border-box}#kuvam-form form,#kuvam-form .kv-done{background:#fff;border:1px solid var(--kv-line);border-radius:18px;padding:22px;box-shadow:0 10px 30px rgba(0,0,0,.06)}" +
    "#kuvam-form h3{margin:0 0 4px;font-size:22px}#kuvam-form .kv-price{font-size:26px;font-weight:800;margin:2px 0 6px;color:var(--kv-accent)}#kuvam-form s{opacity:.55;font-size:.7em;margin:0 8px;color:#1d2a24}" +
    "#kuvam-form label{display:block;font-size:14px;font-weight:700;margin:12px 0 4px}#kuvam-form label small{font-weight:500;opacity:.6;margin:0 4px}#kuvam-form input,#kuvam-form select,#kuvam-form textarea{width:100%;padding:12px;border:1px solid var(--kv-line);border-radius:12px;font:inherit;font-size:16px;background:#fff;color:#1d2a24}" +
    "#kuvam-form input:focus,#kuvam-form select:focus,#kuvam-form textarea:focus{outline:2px solid var(--kv-accent);outline-offset:0;border-color:transparent}" +
    "#kuvam-form .kv-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}#kuvam-form .kv-opts{display:flex;flex-wrap:wrap;gap:8px}" +
    "#kuvam-form .kv-opt{border:1px solid var(--kv-line);background:#fff;border-radius:999px;padding:9px 16px;font:inherit;font-weight:700;cursor:pointer;color:#1d2a24}#kuvam-form .kv-opt.on{border:2px solid var(--kv-accent);color:var(--kv-accent)}#kuvam-form .kv-opt:disabled{opacity:.4;text-decoration:line-through}" +
    "#kuvam-form .kv-offs{display:grid;gap:8px}#kuvam-form .kv-off{display:flex;align-items:center;gap:10px;width:100%;text-align:start;border:1px solid var(--kv-line);background:#fff;border-radius:14px;padding:12px 14px;font:inherit;cursor:pointer;color:#1d2a24}#kuvam-form .kv-off.on{border:2px solid var(--kv-accent);background:#faf7f2}#kuvam-form .kv-off i{width:18px;height:18px;border-radius:50%;border:2px solid var(--kv-line);flex:none}#kuvam-form .kv-off.on i{border:5px solid var(--kv-accent)}#kuvam-form .kv-off b{flex:1;display:flex;flex-direction:column;gap:4px}#kuvam-form .kv-bdg{display:flex;flex-wrap:wrap;gap:4px}#kuvam-form .kv-off em{font-style:normal;font-size:12px;font-weight:700;background:var(--kv-accent);color:#fff;border-radius:999px;padding:2px 8px}#kuvam-form .kv-off strong{white-space:nowrap}" +
    "#kuvam-form .kv-ship label{display:flex;align-items:center;gap:8px;margin:0;border:1px solid var(--kv-line);border-radius:12px;padding:11px 12px;font-weight:700;cursor:pointer}#kuvam-form .kv-ship input{width:auto;accent-color:var(--kv-accent)}#kuvam-form .kv-ship b{margin-inline-start:auto;white-space:nowrap}" +
    "#kuvam-form .kv-sum{margin-top:14px;border-top:1px solid var(--kv-line);padding-top:8px}#kuvam-form .kv-sum div{display:flex;justify-content:space-between;padding:3px 0}#kuvam-form .kv-tot{font-weight:800;font-size:19px}" +
    "#kuvam-form button[type=submit]{width:100%;margin-top:14px;border:0;border-radius:999px;padding:16px;font:inherit;font-weight:800;font-size:19px;background:var(--kv-accent);color:#fff;cursor:pointer}#kuvam-form button:disabled{opacity:.5}" +
    "#kuvam-form .kv-err{color:#b4412a;font-weight:700;margin:10px 0 0}#kuvam-form .kv-note{font-size:14px;font-weight:600;background:#F2EEE6;border-radius:10px;padding:8px 12px;margin:6px 0}#kuvam-form .kv-done{text-align:center}#kuvam-form .kv-hp{position:absolute;left:-9999px}" +
    "#kuvam-form[dir=rtl] input[type=tel]{direction:ltr;text-align:right}" +
    ".kv-stick{position:fixed;left:0;right:0;bottom:0;z-index:9999;padding:10px 12px calc(10px + env(safe-area-inset-bottom));background:rgba(255,255,255,.96);box-shadow:0 -6px 20px rgba(0,0,0,.12);transform:translateY(110%);transition:transform .25s}.kv-stick.show{transform:none}.kv-stick button{display:block;width:100%;max-width:560px;margin:0 auto;border:0;border-radius:999px;padding:15px;font:800 18px system-ui,-apple-system,'Segoe UI',Tahoma,sans-serif;color:#fff;cursor:pointer}" +
    "@media(max-width:480px){#kuvam-form .kv-2{grid-template-columns:1fr}}";
  document.head.appendChild(st);
  var langOf = function (f) { return f.lang === "fr" || f.lang === "both" ? f.lang : "ar"; };
  var L0 = langOf(over || {}), T0 = TX[L0 === "fr" ? "fr" : "ar"];
  box.innerHTML = '<p style="text-align:center;opacity:.7">' + T0.loading + '</p>';

  fetch("/api/product/" + encodeURIComponent(pid) + (slug ? "?l=" + encodeURIComponent(slug) : "")).then(function (r) { return r.json(); }).then(function (D) {
    var F = {}, k; var base = D.form || {}; for (k in base) F[k] = base[k]; if (over) for (k in over) F[k] = over[k];
    var lang = langOf(F), T = TX[lang === "fr" ? "fr" : "ar"], FR = TX.fr, rtl = lang !== "fr";
    var lab = function (key) { return lang === "both" ? esc(TX.ar[key]) + "<small>" + esc(FR[key]) + "</small>" : esc(T[key]); };
    var txt = function (custom, key) { return custom ? esc(custom) : esc(T[key]); };
    var fmt = function (n) { return Math.round(+n || 0).toLocaleString("fr-FR") + " " + T.cur; };
    box.setAttribute("dir", rtl ? "rtl" : "ltr"); box.setAttribute("lang", lang === "fr" ? "fr" : "ar");
    if (F.accent) box.style.setProperty("--kv-accent", F.accent);
    if (!D.product) { box.innerHTML = '<p class="kv-err">' + T.eOff + '</p>'; return; }
    var p = D.product, LP = D.landing || {}, vs = (p.variants || []).filter(function (v) { return v && v.label; }), rates = D.rates;
    if (over && over.landing) LP = over.landing;
    var offers = (LP.offers || []).filter(function (o) { return o && +o.qty > 0 && +o.price > 0; }).sort(function (a, b) { return a.qty - b.qty; });
    var addr = F.address || "opt", needC = F.commune !== "opt";
    var extra = function (sh, q) { return (D.extras || []).filter(function (e) { return e && e.active !== false && (!(e.pages || []).length || e.pages.indexOf(source) >= 0) && (!(e.products || []).length || e.products.indexOf(pid) >= 0); }).reduce(function (a, e) { return a + (+(sh === "desk" ? e.desk : e.home) || 0) * (e.perUnit ? q : 1); }, 0); };
    var out = function (v) { return !unl(v.stock) && +v.stock <= 0; };
    var vi = -1; for (var i = 0; i < vs.length; i++) if (!out(vs[i])) { vi = i; break; }
    var oi = offers.length ? 0 : -1, promo = null, started = false;
    var unit = function () { var lv = (LP.vprices || {})[vi]; return vi >= 0 && +lv ? +lv : vi >= 0 && +vs[vi].price && !+LP.price ? +vs[vi].price : +LP.price || (vi >= 0 && +vs[vi].price) || +p.price; };
    var compare = function () { return +LP.price ? +LP.compare : +p.compare; };
    var wname = function (i) { var n = String(i + 1).padStart(2, "0"); return lang === "fr" ? n + " - " + D.wilayas[i] : lang === "both" ? n + " - " + WAR[i] + " · " + D.wilayas[i] : n + " - " + WAR[i]; };
    var optTag = function (key) { return key === "req" ? "" : " <small>(" + esc(T.opt) + ")</small>"; };
    box.innerHTML = '<form novalidate><h3>' + txt(F.title, "title") + '</h3><div class="kv-price" id="kv-pp"></div>' + (F.note === "-" ? "" : '<div class="kv-note">' + txt(F.note, "note") + (LP.freeShip ? " · " + lab("freeShip") : "") + '</div>') +
      (vs.length ? '<label>' + esc(p.optName || T.option) + '</label><div class="kv-opts">' + vs.map(function (v, i) { return '<button type="button" class="kv-opt" data-v="' + i + '"' + (out(v) ? " disabled" : "") + '>' + esc(v.label) + '</button>'; }).join("") + '</div>' : "") +
      (offers.length ? '<label>' + lab("qty") + '</label><div class="kv-offs">' + offers.map(function (o, i) { var full = unit() * o.qty, sv = full - o.price; return '<button type="button" class="kv-off" data-o="' + i + '"><i></i><b><span>' + esc(o.label || (o.qty + " " + T.pcs)) + '</span>' + (sv > 0 || o.free ? '<span class="kv-bdg">' + (sv > 0 ? '<em><bdi>' + esc(T.save) + " " + fmt(sv) + '</bdi></em>' : "") + (o.free ? '<em>' + esc(T.freeShip) + '</em>' : "") + '</span>' : "") + '</b><strong>' + fmt(o.price) + '</strong></button>'; }).join("") + '</div>' : "") +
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
      var shp = function (t) { return free ? T.free : fmt((t === "home" ? +rt.home : +rt.desk) + extra(t, q)); };
      if ($("kv-ph1")) { $("kv-ph1").textContent = rt ? shp("home") : ""; $("kv-ph2").textContent = rt ? shp("desk") : ""; }
      if ($("kv-adw")) $("kv-adw").style.display = sh === "home" ? "" : "none";
      var sub = oi >= 0 ? +offers[oi].price : unit() * q, disc = 0; if (promo && !(promo.min && sub < promo.min)) disc = promo.type === "pct" ? Math.round(sub * promo.value / 100) : Math.min(sub, +promo.value);
      var ship = rt && !free ? (sh === "home" ? +rt.home : +rt.desk) + extra(sh, q) : 0;
      $("kv-sum").innerHTML = '<div><span>' + esc(T.product) + (q > 1 ? " ×" + q : "") + '</span><span>' + fmt(sub) + '</span></div>' + (disc ? '<div><span>' + esc(T.discount) + '</span><span>-' + fmt(disc) + '</span></div>' : "") + '<div><span>' + esc(T.shipping) + '</span><span>' + (free ? esc(T.free) : rt ? fmt(ship) : esc(T.pickW)) + '</span></div><div class="kv-tot"><span>' + esc(T.total) + '</span><span>' + fmt(sub - disc + ship) + '</span></div>';
      return { q: q, w: w, sh: sh, total: sub - disc + ship };
    };
    var showVar = function () {
      box.querySelectorAll("[data-v]").forEach(function (b) { b.classList.toggle("on", +b.getAttribute("data-v") === vi); });
      box.querySelectorAll("[data-o]").forEach(function (b) { b.classList.toggle("on", +b.getAttribute("data-o") === oi); });
      var c = compare(); $("kv-pp").innerHTML = fmt(unit()) + (c > unit() ? "<s>" + fmt(c) + "</s>" : "");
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
      (w ? fetch("/api/communes?w=" + w).then(function (r) { return r.json(); }).then(function (d) { cmList = d.communes || []; }).catch(function () {}) : Promise.resolve())
        .then(function () { $("kv-cmw").innerHTML = '<input id="kv-cm" placeholder="' + esc(T.yourC) + '">'; drawCm(); });
    });
    box.querySelectorAll("[name=kv-sh]").forEach(function (r) { r.addEventListener("change", function () { drawCm(); calc(); }); });
    box.querySelectorAll("[data-v]").forEach(function (b) { b.onclick = function () { vi = +b.getAttribute("data-v"); showVar(); }; });
    box.querySelectorAll("[data-o]").forEach(function (b) { b.onclick = function () { oi = +b.getAttribute("data-o"); showVar(); }; });
    box.querySelector("form").addEventListener("input", function () { calc(); if (!started) { started = true; window.kvTrack && kvTrack("start", { id: pid, name: p.name, value: unit() }); } });
    if ($("kv-pc")) $("kv-pc").addEventListener("change", function () {
      var c = val("kv-pc"); promo = null; if (!c) { calc(); return; }
      fetch("/api/promo?code=" + encodeURIComponent(c)).then(function (r) { return r.json().then(function (d) { return [r.ok, d]; }); }).then(function (x) { if (x[0]) promo = x[1]; $("kv-err").textContent = x[0] ? "" : x[1].error; calc(); });
    });
    var label0 = $("kv-go").textContent;
    box.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault(); var k = calc(), err = function (m) { $("kv-err").textContent = m; };
      var ph = val("kv-ph").replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 1632; }).replace(/[۰-۹]/g, function (d) { return d.charCodeAt(0) - 1776; }).replace(/\D/g, "").replace(/^00213|^213/, "0");
      if (/^[5-7]\d{8}$/.test(ph)) ph = "0" + ph;
      if (!val("kv-fn")) return err(T.eName);
      if (!/^0[5-7]\d{8}$/.test(ph)) return err(T.ePhone);
      if (!k.w) return err(T.eW);
      if (needC && !val("kv-cm")) return err(T.eC);
      if (k.sh === "home" && addr === "req" && !val("kv-ad")) return err(T.eA);
      err(""); if (preview) return err(T.prev);
      var b = $("kv-go"); b.disabled = true; b.textContent = T.sending;
      var clk = window.kvClick ? kvClick() : {};
      fetch("/api/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pid: pid, vi: vi, qty: k.q, offer: oi, name: val("kv-fn"), phone: ph, wilayaCode: k.w, commune: val("kv-cm"), address: val("kv-ad"), remark: val("kv-rm"), shipType: k.sh, promo: promo ? promo.code : "", source: source, pageUrl: location.href, fbclid: clk.fbclid, ttclid: clk.ttclid, utm: clk.utm, website: val("kv-hp") }) })
        .then(function (r) { return r.json().then(function (d) { return [r.ok, d]; }); })
        .then(function (x) {
          if (!x[0]) { b.disabled = false; b.textContent = label0; return err(x[1].error || T.eNet); }
          if (!x[1].duplicate && window.kvTrack) kvTrack("buy", { id: pid, name: p.name, value: x[1].total }, x[1].num);
          var wa = D.site.whatsapp ? "https://wa.me/" + encodeURIComponent(D.site.whatsapp) + "?text=" + encodeURIComponent((rtl ? "السلام عليكم، طلبت للتو " : "Bonjour, je viens de passer la commande ") + x[1].num + " (" + p.name + ").") : "";
          var stk = document.querySelector(".kv-stick"); if (stk) stk.remove();
          box.innerHTML = '<div class="kv-done"><div style="font-size:48px;color:var(--kv-accent)">✓</div><h3>' + esc(T.doneT) + '</h3><p>' + esc(T.num) + ' : <b dir="ltr">' + esc(x[1].num) + '</b></p><p>' + (F.thanks ? esc(F.thanks) : esc(T.thanks)) + '<br>' + esc(T.toPay) + ' : <b>' + fmt(x[1].total) + '</b></p>' + (wa ? '<p><a href="' + esc(wa) + '" target="_blank" rel="noopener">' + esc(T.wa) + '</a></p>' : "") + '</div>';
          box.scrollIntoView({ behavior: "smooth", block: "center" });
        }).catch(function () { b.disabled = false; b.textContent = label0; err(T.eNet); });
    });
    showVar(); window.kvTrack && kvTrack("view", { id: pid, name: p.name, value: unit() });
    if (F.sticky !== false && !preview && "IntersectionObserver" in window) {
      var bar = document.createElement("div"); bar.className = "kv-stick"; bar.innerHTML = '<button type="button" style="background:' + esc(F.accent || "#3E2A1E") + '">' + (F.stickyText ? esc(F.stickyText) : esc(T.sticky)) + " · " + fmt(unit()) + '</button>';
      document.body.appendChild(bar); bar.querySelector("button").onclick = function () { box.scrollIntoView({ behavior: "smooth", block: "start" }); setTimeout(function () { var f = $("kv-fn"); if (f) f.focus({ preventScroll: true }); }, 600); };
      new IntersectionObserver(function (en) { bar.classList.toggle("show", !en[0].isIntersecting); }).observe(box);
    }
  }).catch(function () { box.innerHTML = '<p class="kv-err">' + T0.eLoad + '</p>'; });
})();
