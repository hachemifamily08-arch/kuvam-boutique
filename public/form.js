/* Formulaire de commande Kuvam pour les landing pages.
   Insertion : <div id="kuvam-form" data-product="ID_PRODUIT"></div><script src="/form.js" defer></script>
   Couleur : ajoutez style="--kv-accent:#1f4d3f" sur le div pour changer la couleur du bouton. */
(function () {
  var box = document.getElementById("kuvam-form"); if (!box) return;
  var pid = box.getAttribute("data-product"), source = box.getAttribute("data-source") || ("landing:" + location.pathname);
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var fmt = function (n) { return Math.round(+n || 0).toLocaleString("fr-FR") + " DA"; };
  var unl = function (x) { return x === "" || x == null; };
  var st = document.createElement("style");
  st.textContent = "#kuvam-form{--kv-accent:#1f4d3f;--kv-line:#e2d9c8;font:16px/1.5 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#1d2a24}" +
    "#kuvam-form *{box-sizing:border-box}#kuvam-form form,#kuvam-form .kv-done{background:#fff;border:1px solid var(--kv-line);border-radius:18px;padding:22px;box-shadow:0 10px 30px rgba(0,0,0,.06)}" +
    "#kuvam-form h3{margin:0 0 4px;font-size:22px}#kuvam-form .kv-price{font-size:24px;font-weight:800;margin:4px 0 6px}#kuvam-form s{opacity:.55;font-size:.75em;margin-left:6px}" +
    "#kuvam-form label{display:block;font-size:14px;font-weight:600;margin:12px 0 4px}#kuvam-form input,#kuvam-form select,#kuvam-form textarea{width:100%;padding:12px;border:1px solid var(--kv-line);border-radius:12px;font:inherit;font-size:16px;background:#fff;color:#1d2a24}" +
    "#kuvam-form .kv-2{display:grid;grid-template-columns:1fr 1fr;gap:10px}#kuvam-form .kv-opts{display:flex;flex-wrap:wrap;gap:8px}" +
    "#kuvam-form .kv-opt{border:1px solid var(--kv-line);background:#fff;border-radius:999px;padding:9px 16px;font:inherit;font-weight:600;cursor:pointer;color:#1d2a24}#kuvam-form .kv-opt.on{border:2px solid var(--kv-accent)}#kuvam-form .kv-opt:disabled{opacity:.4;text-decoration:line-through}" +
    "#kuvam-form .kv-ship label{display:flex;align-items:center;gap:8px;margin:0;border:1px solid var(--kv-line);border-radius:12px;padding:10px 12px;font-weight:600;cursor:pointer}#kuvam-form .kv-ship input{width:auto}#kuvam-form .kv-ship b{margin-left:auto}" +
    "#kuvam-form .kv-sum{margin-top:14px;border-top:1px solid var(--kv-line);padding-top:8px}#kuvam-form .kv-sum div{display:flex;justify-content:space-between;padding:3px 0}#kuvam-form .kv-tot{font-weight:800;font-size:19px}" +
    "#kuvam-form button[type=submit]{width:100%;margin-top:14px;border:0;border-radius:999px;padding:15px;font:inherit;font-weight:800;font-size:18px;background:var(--kv-accent);color:#fff;cursor:pointer}#kuvam-form button:disabled{opacity:.5}" +
    "#kuvam-form .kv-err{color:#b4412a;font-weight:600;margin:10px 0 0}#kuvam-form .kv-note{font-size:13px;background:#f6f0e6;border-radius:10px;padding:8px 12px;margin:6px 0}#kuvam-form .kv-done{text-align:center}#kuvam-form .kv-hp{position:absolute;left:-9999px}" +
    "@media(max-width:480px){#kuvam-form .kv-2{grid-template-columns:1fr}}";
  document.head.appendChild(st);
  box.innerHTML = '<p style="text-align:center;opacity:.7">Chargement du formulaire…</p>';

  fetch("/api/product/" + encodeURIComponent(pid)).then(function (r) { return r.json(); }).then(function (D) {
    if (!D.product) { box.innerHTML = '<p class="kv-err">Ce produit n\'est pas disponible pour le moment.</p>'; return; }
    var p = D.product, vs = (p.variants || []).filter(function (v) { return v && v.label; }), rates = D.rates;
    var extra = function (sh, q) { return (D.extras || []).filter(function (e) { return e && e.active !== false && (!(e.pages || []).length || e.pages.indexOf(source) >= 0) && (!(e.products || []).length || e.products.indexOf(pid) >= 0); }).reduce(function (a, e) { return a + (+(sh === "desk" ? e.desk : e.home) || 0) * (e.perUnit ? q : 1); }, 0); };
    var out = function (v) { return !unl(v.stock) && +v.stock <= 0; };
    var vi = -1; for (var i = 0; i < vs.length; i++) if (!out(vs[i])) { vi = i; break; }
    var promo = null, started = false;
    var pct = +p.compare > +p.price ? Math.round(100 - p.price * 100 / p.compare) : 0;
    box.innerHTML = '<form novalidate><h3>Commander maintenant</h3><div class="kv-price" id="kv-pp"></div><div class="kv-note">Paiement en espèces à la livraison.</div>' +
      (vs.length ? '<label>' + esc(p.optName || "Option") + '</label><div class="kv-opts">' + vs.map(function (v, i) { return '<button type="button" class="kv-opt" data-v="' + i + '"' + (out(v) ? " disabled" : "") + '>' + esc(v.label) + '</button>'; }).join("") + '</div>' : "") +
      '<div class="kv-2"><div><label for="kv-fn">Nom et prénom</label><input id="kv-fn" autocomplete="name"></div><div><label for="kv-ph">Téléphone</label><input id="kv-ph" type="tel" autocomplete="tel" placeholder="05XX XX XX XX"></div></div>' +
      '<div class="kv-2"><div><label for="kv-wi">Wilaya</label><select id="kv-wi"><option value="">Choisir</option>' + D.wilayas.map(function (n, i) { return rates[i + 1].on ? '<option value="' + (i + 1) + '">' + String(i + 1).padStart(2, "0") + " - " + esc(n) + '</option>' : ""; }).join("") + '</select></div><div><label for="kv-cm">Commune</label><div id="kv-cmw"><input id="kv-cm" placeholder="Choisissez la wilaya"></div></div></div>' +
      '<label>Livraison</label><div class="kv-2 kv-ship"><label><input type="radio" name="kv-sh" value="home" checked> À domicile <b id="kv-ph1"></b></label><label><input type="radio" name="kv-sh" value="desk"> Au bureau <b id="kv-ph2"></b></label></div>' +
      '<div id="kv-adw"><label for="kv-ad">Adresse</label><input id="kv-ad"></div>' +
      '<div class="kv-2"><div><label for="kv-qt">Quantité</label><input id="kv-qt" type="number" min="1" value="1" inputmode="numeric"></div><div><label for="kv-pc">Code promo</label><input id="kv-pc" autocapitalize="characters"></div></div>' +
      '<input class="kv-hp" name="website" id="kv-hp" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div class="kv-sum" id="kv-sum"></div><p class="kv-err" id="kv-err" role="alert"></p><button type="submit" id="kv-go">Confirmer la commande</button></form>';
    var $ = function (id) { return document.getElementById(id); };
    var unit = function () { return vi >= 0 && +vs[vi].price ? +vs[vi].price : +p.price; };
    var calc = function () {
      var q = Math.max(1, parseInt($("kv-qt").value, 10) || 1), w = +$("kv-wi").value, sh = box.querySelector("[name=kv-sh]:checked").value, rt = w ? rates[w] : null;
      $("kv-ph1").textContent = rt ? fmt(+rt.home + extra("home", q)) : ""; $("kv-ph2").textContent = rt ? fmt(+rt.desk + extra("desk", q)) : ""; $("kv-adw").style.display = sh === "home" ? "" : "none";
      var sub = unit() * q, disc = 0; if (promo && !(promo.min && sub < promo.min)) disc = promo.type === "pct" ? Math.round(sub * promo.value / 100) : Math.min(sub, +promo.value);
      var ship = rt ? (sh === "home" ? +rt.home : +rt.desk) + extra(sh, q) : 0;
      $("kv-sum").innerHTML = '<div><span>Produit</span><span>' + fmt(sub) + '</span></div>' + (disc ? '<div><span>Remise</span><span>-' + fmt(disc) + '</span></div>' : "") + '<div><span>Livraison</span><span>' + (rt ? fmt(ship) : "choisissez la wilaya") + '</span></div><div class="kv-tot"><span>Total</span><span>' + fmt(sub - disc + ship) + '</span></div>';
      return { q: q, w: w, sh: sh, total: sub - disc + ship };
    };
    var showVar = function () {
      box.querySelectorAll("[data-v]").forEach(function (b) { b.classList.toggle("on", +b.getAttribute("data-v") === vi); });
      $("kv-pp").innerHTML = fmt(unit()) + (pct && unit() === +p.price ? "<s>" + fmt(p.compare) + "</s>" : "");
      $("kv-go").disabled = vs.length ? vi < 0 : (!unl(p.stock) && +p.stock <= 0); calc();
    };
    var cmList = [];
    var drawCm = function () {
      var sh = box.querySelector("[name=kv-sh]:checked").value, prev = $("kv-cm").value;
      if (!cmList.length) { if ($("kv-cm").tagName !== "INPUT") $("kv-cmw").innerHTML = '<input id="kv-cm" value="' + esc(prev) + '">'; return; }
      var l = sh === "desk" && cmList.some(function (c) { return c.desk; }) ? cmList.filter(function (c) { return c.desk; }) : cmList;
      $("kv-cmw").innerHTML = '<select id="kv-cm"><option value="">Choisir la commune</option>' + l.map(function (c) { return '<option' + (c.name === prev ? " selected" : "") + '>' + esc(c.name) + '</option>'; }).join("") + '</select>';
    };
    $("kv-wi").addEventListener("change", function () {
      cmList = []; var w = $("kv-wi").value;
      $("kv-cmw").innerHTML = '<input id="kv-cm" placeholder="Chargement des communes…" disabled>';
      (w ? fetch("/api/communes?w=" + w).then(function (r) { return r.json(); }).then(function (d) { cmList = d.communes || []; }).catch(function () {}) : Promise.resolve())
        .then(function () { $("kv-cmw").innerHTML = '<input id="kv-cm" placeholder="Votre commune">'; drawCm(); });
    });
    box.querySelectorAll("[name=kv-sh]").forEach(function (r) { r.addEventListener("change", drawCm); });
    box.querySelectorAll("[data-v]").forEach(function (b) { b.onclick = function () { vi = +b.getAttribute("data-v"); showVar(); }; });
    box.querySelector("form").addEventListener("input", function () { calc(); if (!started) { started = true; window.kvTrack && kvTrack("start", { id: pid, name: p.name, value: unit() }); } });
    $("kv-pc").addEventListener("change", function () {
      var c = $("kv-pc").value.trim(); promo = null; if (!c) { calc(); return; }
      fetch("/api/promo?code=" + encodeURIComponent(c)).then(function (r) { return r.json().then(function (d) { return [r.ok, d]; }); }).then(function (x) { if (x[0]) promo = x[1]; $("kv-err").textContent = x[0] ? "" : x[1].error; calc(); });
    });
    box.querySelector("form").addEventListener("submit", function (e) {
      e.preventDefault(); var k = calc(), err = function (m) { $("kv-err").textContent = m; };
      var ph = $("kv-ph").value.replace(/\D/g, "").replace(/^213/, "0");
      if (!$("kv-fn").value.trim()) return err("Indiquez votre nom et prénom.");
      if (!/^0[5-7]\d{8}$/.test(ph)) return err("Numéro de téléphone invalide. Exemple : 0555 12 34 56.");
      if (!k.w) return err("Choisissez votre wilaya.");
      if (!$("kv-cm").value.trim()) return err("Indiquez votre commune.");
      if (k.sh === "home" && !$("kv-ad").value.trim()) return err("Indiquez votre adresse.");
      err(""); var b = $("kv-go"); b.disabled = true; b.textContent = "Envoi en cours…";
      var clk = window.kvClick ? kvClick() : {};
      fetch("/api/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pid: pid, vi: vi, qty: k.q, name: $("kv-fn").value, phone: ph, wilayaCode: k.w, commune: $("kv-cm").value, address: $("kv-ad").value, shipType: k.sh, promo: promo ? promo.code : "", source: source, pageUrl: location.href, fbclid: clk.fbclid, ttclid: clk.ttclid, utm: clk.utm, website: $("kv-hp").value }) })
        .then(function (r) { return r.json().then(function (d) { return [r.ok, d]; }); })
        .then(function (x) {
          if (!x[0]) { b.disabled = false; b.textContent = "Confirmer la commande"; return err(x[1].error || "Envoi impossible, réessayez."); }
          if (!x[1].duplicate && window.kvTrack) kvTrack("buy", { id: pid, name: p.name, value: x[1].total }, x[1].num);
          var wa = D.site.whatsapp ? "https://wa.me/" + encodeURIComponent(D.site.whatsapp) + "?text=" + encodeURIComponent("Bonjour, je viens de passer la commande " + x[1].num + " (" + p.name + ").") : "";
          box.innerHTML = '<div class="kv-done"><div style="font-size:48px;color:var(--kv-accent)">✓</div><h3>Merci, votre commande est enregistrée</h3><p>Numéro : <b>' + esc(x[1].num) + '</b></p><p>Nous vous appelons pour la confirmer avant l\'expédition.<br>Total à payer à la livraison : <b>' + fmt(x[1].total) + '</b></p>' + (wa ? '<p><a href="' + esc(wa) + '" target="_blank" rel="noopener">Nous écrire sur WhatsApp</a></p>' : "") + '</div>';
          box.scrollIntoView({ behavior: "smooth", block: "center" });
        }).catch(function () { b.disabled = false; b.textContent = "Confirmer la commande"; err("Connexion impossible, réessayez."); });
    });
    showVar(); window.kvTrack && kvTrack("view", { id: pid, name: p.name, value: +p.price });
  }).catch(function () { box.innerHTML = '<p class="kv-err">Le formulaire n\'a pas pu se charger. Rechargez la page.</p>'; });
})();
