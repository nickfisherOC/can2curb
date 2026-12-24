/* ==========================================================================
   CAN 2 CURB — landing.js
   Drives the ad landing pages (/airbnb-hosts/, /seniors-caregivers/) and
   /welcome/. Vanilla JS, no dependencies. Reuses the site's Growtheon form
   mechanism, then routes paid in-area leads to Stripe checkout.
   ========================================================================== */
(function () {
  "use strict";
  var CFG = window.CAN2CURB_LANDING || {};
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- UTM capture (persist for this session) --------------- */
  var UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid"];
  function captureUtms() {
    try {
      var params = new URLSearchParams(location.search);
      var stored = JSON.parse(sessionStorage.getItem("c2c_utms") || "{}");
      var changed = false;
      UTM_KEYS.forEach(function (k) {
        var v = params.get(k);
        if (v && !stored[k]) { stored[k] = v; changed = true; }
      });
      if (changed) sessionStorage.setItem("c2c_utms", JSON.stringify(stored));
      return stored;
    } catch (e) { return {}; }
  }
  function getUtms() { try { return JSON.parse(sessionStorage.getItem("c2c_utms") || "{}"); } catch (e) { return {}; } }

  /* ---------------- Meta Pixel ------------------------------------------- */
  var pixelReady = false;
  function initPixel() {
    var id = CFG.META_PIXEL_ID;
    if (!id) return; // no pixel configured (dev) — flow still works
    /* Standard Meta Pixel bootstrap */
    !function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = [];
      t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", id);
    window.fbq("track", "PageView");
    pixelReady = true;
  }
  function track(event, params) {
    try { if (pixelReady && window.fbq) window.fbq("track", event, params || undefined); } catch (e) {}
  }

  /* ---------------- Accessible signup modal ------------------------------ */
  var lastFocused = null;
  function openModal(modal, opener) {
    lastFocused = opener || document.activeElement;
    modal.hidden = false;
    void modal.offsetWidth;
    modal.classList.add("is-open");
    document.body.classList.add("lp-modal-open");
    var f = modal.querySelector("input, select, textarea, button");
    if (f) f.focus();
  }
  function closeModal(modal) {
    modal.classList.remove("is-open");
    document.body.classList.remove("lp-modal-open");
    var done = function () { modal.hidden = true; };
    reduceMotion ? done() : setTimeout(done, 220);
    if (lastFocused && lastFocused.focus) lastFocused.focus();
  }
  function wireModal() {
    var modal = document.querySelector("[data-signup-modal]");
    if (!modal) return;
    document.querySelectorAll("[data-open-signup]").forEach(function (btn) {
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        var plan = btn.getAttribute("data-plan");
        if (plan) {
          var radio = modal.querySelector('input[name="plan"][value="' + plan + '"]');
          if (radio) radio.checked = true;
        }
        openModal(modal, btn);
      });
    });
    modal.querySelectorAll("[data-close]").forEach(function (c) {
      c.addEventListener("click", function () { closeModal(modal); });
    });
    modal.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { closeModal(modal); return; }
      if (e.key !== "Tab") return;
      var items = Array.prototype.filter.call(
        modal.querySelectorAll('a[href],button:not([disabled]),input,select,textarea'),
        function (el) { return el.offsetParent !== null; });
      if (!items.length) return;
      var first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }

  /* ---------------- Signup form: save lead -> checkout ------------------- */
  function normalizePostalFSA(v) {
    return (v || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 3);
  }
  function inServiceArea(postal) {
    var fsa = normalizePostalFSA(postal);
    var list = CFG.SERVICE_POSTAL_PREFIXES || [];
    return list.some(function (p) { return fsa === String(p).toUpperCase(); });
  }
  function val(form, name) { var el = form.elements[name]; return el ? (el.value || "").trim() : ""; }

  function setFormLoading(form, on) {
    var btn = form.querySelector("[type=submit]");
    if (btn) { btn.classList.toggle("is-loading", on); btn.disabled = on; btn.setAttribute("aria-busy", String(on)); }
  }
  function showFormError(form, msg) {
    var box = form.querySelector("[data-form-error]");
    if (box) { box.textContent = msg; box.hidden = false; box.focus(); }
  }
  function hideFormError(form) {
    var box = form.querySelector("[data-form-error]");
    if (box) box.hidden = true;
  }

  function wireSignupForm() {
    var form = document.querySelector("[data-signup-form]");
    if (!form) return;
    var started = Date.now();

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      // Honeypot
      var hp = form.querySelector("[data-honeypot]");
      if (hp && hp.value) { return; }
      // Native validation (labels + required already on fields)
      if (!form.checkValidity()) { form.reportValidity(); return; }
      hideFormError(form);

      var name = val(form, "name");
      var email = val(form, "email");
      var phone = val(form, "phone");
      var address = val(form, "address");
      var postal = val(form, "postal");
      var plan = val(form, "plan") || "curbside";
      var forSomeoneElse = form.elements["for_someone_else"] && form.elements["for_someone_else"].checked;
      var recipient = val(form, "recipient_name");

      var area = inServiceArea(postal);
      var utms = getUtms();

      // Human-readable summary packed into the Growtheon message field.
      var lines = [];
      lines.push("AD SIGNUP — plan: " + plan + (plan === "curbside-clean" ? " ($69/mo)" : " ($49/mo)"));
      lines.push(area ? "IN SERVICE AREA (sent to checkout)" : "OUT OF AREA — WAITLIST");
      if (forSomeoneElse) lines.push("For someone else" + (recipient ? ": " + recipient : ""));
      lines.push("Source page: " + location.pathname);
      var utmStr = UTM_KEYS.filter(function (k) { return utms[k]; }).map(function (k) { return k + "=" + utms[k]; }).join(" | ");
      if (utmStr) lines.push("UTM: " + utmStr);

      var F = (CFG.GROWTHEON && CFG.GROWTHEON.fields) || {};
      var data = {};
      data[F.name] = name;
      data[F.email] = email;
      data[F.phone] = phone;
      data[F.address] = address;
      data[F.postal] = postal;
      data[F.message] = lines.join("\n");

      var payload = {
        formId: CFG.GROWTHEON.leadFormId,
        data: data,
        deviceType: window.matchMedia("(max-width: 768px)").matches ? "mobile" : "desktop",
        pageUrl: location.href,
        referrer: document.referrer,
        completionTimeSeconds: Math.round((Date.now() - started) / 1000)
      };

      setFormLoading(form, true);
      fetch(CFG.GROWTHEON.endpoint, {
        method: "POST",
        headers: {
          "apikey": CFG.GROWTHEON.key,
          "authorization": "Bearer " + CFG.GROWTHEON.key,
          "content-type": "application/json"
        },
        body: JSON.stringify(payload)
      })
        .then(function (res) { return res.json().catch(function () { return {}; }).then(function (j) { return { ok: res.ok, j: j }; }); })
        .then(function (r) {
          if (!(r.ok && r.j && r.j.success)) throw new Error((r.j && r.j.message) || "Submission failed");
          // Lead saved — fire Lead (no PII in params).
          track("Lead");
          var leadId = r.j.contact_id || r.j.submission_id || "";

          if (area) {
            // In area: go to Stripe. Only email + lead id in the URL.
            track("InitiateCheckout");
            var base = plan === "curbside-clean" ? CFG.STRIPE_LINK_CURBSIDE_CLEAN : CFG.STRIPE_LINK_CURBSIDE;
            var sep = base.indexOf("?") === -1 ? "?" : "&";
            var url = base + sep + "prefilled_email=" + encodeURIComponent(email) +
                      "&client_reference_id=" + encodeURIComponent(leadId);
            window.location.href = url;
          } else {
            // Out of area: waitlist confirmation, no checkout.
            showWaitlist(form);
          }
        })
        .catch(function () {
          setFormLoading(form, false);
          showFormError(form, "Sorry — we couldn't save your details just now. Please try again, or call us at " + (CFG.PHONE || "") + ".");
        });
    });
  }

  function showWaitlist(form) {
    setFormLoading(form, false);
    var fields = form.querySelector("[data-signup-fields]");
    var ok = document.querySelector("[data-waitlist-success]");
    if (fields) fields.hidden = true;
    if (ok) { ok.hidden = false; ok.setAttribute("tabindex", "-1"); ok.focus(); ok.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" }); }
  }

  /* ---------------- Sticky mobile CTA show/hide -------------------------- */
  function wireSticky() {
    var sticky = document.querySelector("[data-sticky-cta]");
    var hero = document.querySelector("[data-hero-cta]");
    if (!sticky || !hero || !("IntersectionObserver" in window)) { if (sticky) sticky.classList.add("is-visible"); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { sticky.classList.toggle("is-visible", !en.isIntersecting); });
    }, { threshold: 0 });
    io.observe(hero);
  }

  /* ---------------- /welcome/ : Subscribe once per session_id ------------ */
  function handleWelcome() {
    if (!document.querySelector("[data-welcome]")) return;
    var params = new URLSearchParams(location.search);
    var sid = params.get("session_id");
    if (!sid) return;
    var key = "c2c_sub_" + sid;
    try { if (localStorage.getItem(key)) return; } catch (e) {}
    var plan = params.get("plan") || "curbside";
    var value = (CFG.PLAN_PRICE && CFG.PLAN_PRICE[plan]) || 49;
    track("Subscribe", { value: value, currency: CFG.CURRENCY || "CAD" });
    try { localStorage.setItem(key, "1"); } catch (e) {}
  }

  /* ---------------- init ------------------------------------------------- */
  document.addEventListener("DOMContentLoaded", function () {
    captureUtms();
    initPixel();
    wireModal();
    wireSignupForm();
    wireSticky();
    handleWelcome();
    document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = new Date().getFullYear(); });
  });
})();
