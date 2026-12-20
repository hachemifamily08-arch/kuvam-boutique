/* Pixels Kuvam : Meta, TikTok, Snapchat, Google. Les identifiants viennent du tableau de bord (onglet Pixels). */
(function () {
  var P = window.KV_PX || {};
  try {
    var q = new URLSearchParams(location.search);
    ["fbclid", "ttclid", "gclid"].forEach(function (k) { var v = q.get(k); if (v) localStorage.setItem("kv_" + k, v); });
    var us = q.get("utm_source"); if (us) localStorage.setItem("kv_utm", us);
  } catch (e) {}

  if (P.meta) {
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s) }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    P.meta.split(",").forEach(function (id) { fbq('init', id.trim()); });
    fbq('track', 'PageView');
  }
  if (P.tiktok) {
    !function (w, d, t) {
      w.TiktokAnalyticsObject = t; var ttq = w[t] = w[t] || []; ttq.methods = ["page", "track", "identify", "instances", "debug", "on", "off", "once", "ready", "alias", "group", "enableCookie", "disableCookie", "holdConsent", "revokeConsent", "grantConsent"]; ttq.setAndDefer = function (t, e) { t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))) } }; for (var i = 0; i < ttq.methods.length; i++)ttq.setAndDefer(ttq, ttq.methods[i]); ttq.instance = function (t) { for (var e = ttq._i[t] || [], n = 0; n < ttq.methods.length; n++)ttq.setAndDefer(e, ttq.methods[n]); return e }; ttq.load = function (e, n) { var r = "https://analytics.tiktok.com/i18n/pixel/events.js"; ttq._i = ttq._i || {}, ttq._i[e] = [], ttq._i[e]._u = r, ttq._t = ttq._t || {}, ttq._t[e] = +new Date, ttq._o = ttq._o || {}, ttq._o[e] = n || {}; var s = document.createElement("script"); s.type = "text/javascript", s.async = !0, s.src = r + "?sdkid=" + e + "&lib=" + t; var a = document.getElementsByTagName("script")[0]; a.parentNode.insertBefore(s, a) };
      P.tiktok.split(",").forEach(function (id) { if (id.trim()) ttq.load(id.trim()); }); ttq.page();
    }(window, document, 'ttq');
  }
  if (P.snap) {
    (function (e, t, n) { if (e.snaptr) return; var a = e.snaptr = function () { a.handleRequest ? a.handleRequest.apply(a, arguments) : a.queue.push(arguments) }; a.queue = []; var s = 'script'; var r = t.createElement(s); r.async = !0; r.src = n; var u = t.getElementsByTagName(s)[0]; u.parentNode.insertBefore(r, u) })(window, document, 'https://sc-static.net/scevent.min.js');
    P.snap.split(",").forEach(function (id) { if (id.trim()) snaptr('init', id.trim(), {}); }); snaptr('track', 'PAGE_VIEW');
  }
  if (P.gtag) {
    var ids = P.gtag.split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    var g = document.createElement("script"); g.async = true; g.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(ids[0]); document.head.appendChild(g);
    window.dataLayer = window.dataLayer || []; window.gtag = function () { dataLayer.push(arguments); };
    gtag('js', new Date()); ids.forEach(function (id) { gtag('config', id); });
  }

  /* kvTrack("view" | "start" | "buy", {id, name, value}, idEvenement) */
  /* kvUser({phone, name, commune, wilaya}) : données client hachées (SHA-256) pour le ciblage avancé. */
  var norm = function (v) { return String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\u0600-\u06ff]/g, ""); };
  var sha = function (v) { return crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)).then(function (b) { return Array.prototype.map.call(new Uint8Array(b), function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); }); };
  window.kvUser = function (c) {
    try {
      if (!window.crypto || !crypto.subtle || !c || !c.phone) return Promise.resolve(null);
      var parts = String(c.name || "").trim().split(/\s+/), keys = [], vals = [];
      var add = function (k, v) { if (v) { keys.push(k); vals.push(sha(v)); } };
      add("ph", "213" + String(c.phone).slice(1)); add("external_id", String(c.phone)); add("country", "dz"); add("tt_ph", "+213" + String(c.phone).slice(1));
      add("fn", norm(parts[0])); if (parts.length > 1) add("ln", norm(parts.slice(1).join(""))); add("ct", norm(c.commune)); add("st", norm(c.wilaya));
      return Promise.all(vals).then(function (h) { var u = {}; keys.forEach(function (k, i) { u[k] = h[i]; }); return u; }).catch(function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  };
  window.kvTrack = function (ev, d, eid, user) {
    d = d || {};
    if (user) {
      try { if (window.fbq && P.meta) { var mu = {}; ["ph", "fn", "ln", "ct", "st", "country", "external_id"].forEach(function (k) { if (user[k]) mu[k] = user[k]; }); P.meta.split(",").forEach(function (id) { if (id.trim()) fbq("init", id.trim(), mu); }); } } catch (e) {}
      try { if (window.ttq && user.tt_ph) ttq.identify({ phone_number: user.tt_ph, external_id: user.external_id }); } catch (e) {}
    }
    try {
      if (window.fbq) fbq('track', { view: 'ViewContent', start: 'InitiateCheckout', buy: 'Purchase' }[ev], { value: d.value, currency: 'DZD', content_ids: d.id ? [d.id] : undefined, content_name: d.name, content_type: 'product' }, eid ? { eventID: eid } : undefined);
    } catch (e) {}
    try {
      if (window.ttq) ttq.track({ view: 'ViewContent', start: 'InitiateCheckout', buy: 'PlaceAnOrder' }[ev], { value: d.value, currency: 'DZD', content_id: d.id, content_type: 'product', content_name: d.name }, eid ? { event_id: eid } : undefined);
    } catch (e) {}
    try {
      if (window.snaptr) snaptr('track', { view: 'VIEW_CONTENT', start: 'START_CHECKOUT', buy: 'PURCHASE' }[ev], { price: d.value, currency: 'DZD', item_ids: d.id ? [d.id] : undefined, transaction_id: eid });
    } catch (e) {}
    try {
      if (window.gtag) {
        gtag('event', { view: 'view_item', start: 'begin_checkout', buy: 'purchase' }[ev], { value: d.value, currency: 'DZD', transaction_id: eid, items: [{ item_id: d.id, item_name: d.name }] });
        if (ev === 'buy' && P.gads) gtag('event', 'conversion', { send_to: P.gads, value: d.value, currency: 'DZD', transaction_id: eid });
      }
    } catch (e) {}
  };
  window.kvClick = function () { try { return { fbclid: localStorage.getItem("kv_fbclid") || "", ttclid: localStorage.getItem("kv_ttclid") || "", utm: localStorage.getItem("kv_utm") || "", gclid: localStorage.getItem("kv_gclid") || "" }; } catch (e) { return {}; } };

  /* Compteur de visiteurs : une visite par page et par jour, plus un signal "en ligne" toutes les minutes. */
  try {
    if (!/^#admin/.test(location.hash)) {
      var api = window.KV_API || "", ls = window.localStorage, q2 = new URLSearchParams(location.search);
      var vid = ls.getItem("kv_vid"); if (!vid) { vid = Math.random().toString(36).slice(2) + Date.now().toString(36); ls.setItem("kv_vid", vid); }
      var box = document.getElementById("kuvam-form"), lp = box && box.getAttribute("data-landing");
      var page = window.KV_PAGE || (lp ? "landing:" + lp : /^\/p\//.test(location.pathname) ? "landing:" + decodeURIComponent(location.pathname.slice(3)).replace(/\/$/, "") : /^\/merci\//.test(location.pathname) ? "" : api ? "externe:" + location.hostname : "site");
      var ref = ""; try { ref = document.referrer ? new URL(document.referrer).hostname : ""; } catch (e) {}
      var src = (q2.get("utm_source") || "").toLowerCase() || (q2.get("fbclid") ? "facebook" : q2.get("ttclid") ? "tiktok" : q2.get("gclid") ? "google" : q2.get("ScCid") ? "snapchat" : "") ||
        (/facebook|fb\.|messenger/.test(ref) ? "facebook" : /instagram/.test(ref) ? "instagram" : /tiktok/.test(ref) ? "tiktok" : /snapchat/.test(ref) ? "snapchat" : /google\./.test(ref) ? "google" : /youtube/.test(ref) ? "youtube" : ref && ref !== location.hostname ? "autre" : "direct");
      if (/^(fb|ig|an|msg)$/.test(src)) src = src === "ig" ? "instagram" : "facebook";
      var send = function (o) { var body = JSON.stringify(o); try { if (navigator.sendBeacon && navigator.sendBeacon(api + "/api/v", new Blob([body], { type: "text/plain" }))) return; } catch (e) {} fetch(api + "/api/v", { method: "POST", body: body, keepalive: true, headers: { "content-type": "text/plain" } }).catch(function () {}); };
      if (page) {
        var day = new Date(Date.now() + 3600e3).toISOString().slice(0, 10), uk = "kv_v_" + day + "_" + page, first = !ls.getItem(uk);
        if (first) ls.setItem(uk, "1");
        send({ p: page, s: src, u: first ? 1 : 0, vid: vid });
        // Parcours dans la page : jusqu'où le visiteur descend, s'il voit le formulaire, s'il commence à le remplir.
        var stepDone = {}, step = function (k) { if (stepDone[k]) return; stepDone[k] = 1; var key = "kv_s_" + day + "_" + page + "_" + k; try { if (ls.getItem(key)) return; ls.setItem(key, "1"); } catch (e) {} send({ p: page, st: k, vid: vid }); };
        window.kvStep = step;
        var depth = function () { var h = Math.max(document.documentElement.scrollHeight, document.body.scrollHeight) - innerHeight; if (h < 50) return; var r = (scrollY || pageYOffset) / h; if (r >= .25) step("d25"); if (r >= .5) step("d50"); if (r >= .75) step("d75"); if (r >= .95) step("bottom"); };
        addEventListener("scroll", function () { clearTimeout(window.__kvd); window.__kvd = setTimeout(depth, 200); }, { passive: true });
        var watchForm = function () { var f = document.getElementById("kuvam-form"); if (!f || !("IntersectionObserver" in window)) return; new IntersectionObserver(function (en) { if (en[0].isIntersecting) step("form_seen"); }, { threshold: .2 }).observe(f);
          f.addEventListener("input", function () { step("form_start"); }, true); f.addEventListener("change", function () { step("form_start"); }, true); f.addEventListener("click", function (e) { if (e.target.closest && e.target.closest(".kv-off,.kv-opt")) step("form_start"); }, true); };
        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watchForm); else watchForm();
        var beats = 0, hb = setInterval(function () { if (++beats > 10) return clearInterval(hb); if (document.visibilityState === "visible") send({ p: page, vid: vid, hb: 1, s: src }); }, 120000);
      }
    }
  } catch (e) {}
})();
