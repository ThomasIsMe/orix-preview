/* Orix AI — site interactions.
   Grown VERBATIM from viz/proxel-v2/app.js (the proven build) and extended for
   the multi-page site: Lenis smooth-scroll (catalog 046, inlined lerp), multi-page
   nav + hamburger (112/192), logo marquee (127), count-up stats (152), and THE Ori
   agent (the value proposition). Every catalog component keeps a static failsafe;
   everything degrades on reduced-motion / no-WebGL / mobile / no-JS.
   GSAP + ScrollTrigger + orix-components.js load before this. */
(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.remove("no-js");
  root.classList.add("js");

  var PC = window.ProxelComponents || null;
  var REDUCED = PC ? PC.prefersReduced : false;
  var FINE_POINTER = false;
  try { FINE_POINTER = window.matchMedia && window.matchMedia("(pointer: fine)").matches; } catch (e) {}
  var instances = [];

  /* ---- FAILSAFE ---- */
  function failsafe() {
    root.classList.add("reveal-failsafe");
    document.querySelectorAll(".reveal").forEach(function (el) { el.classList.add("is-in"); });
    document.querySelectorAll(".word").forEach(function (el) { el.classList.add("is-in"); });
    finishPreloader();
  }
  var armed = setTimeout(failsafe, 2500);

  function finishPreloader() {
    var pre = document.getElementById("preloader");
    if (pre && !pre.classList.contains("done")) {
      pre.classList.add("done");
      setTimeout(function () { if (pre.parentNode) pre.style.display = "none"; }, 700);
    }
  }

  function init() {
    try {
      schedulePreloader();

      if (!window.gsap || !window.ScrollTrigger) { failsafe(); }
      else {
        gsap.registerPlugin(ScrollTrigger);
        setupReveals();
        setupHeroEntrance();
        setupHeader();
        setupParallax();
      }

      // smooth scroll FIRST so ScrollTrigger ties to it
      setupLenis();

      // pass-2 catalog components (each guards its own capability)
      setupWarpGround();
      setupLiquidMetalLogos();
      setupGradientText();
      setupLiquidImages();
      setupTiltCards();
      setupCurveCarousel();
      setupTrustTicker();
      setupLogoMarquee();
      setupCountUp();
      setupHeroVideo();

      // multi-page chrome + the agent
      setupMobileNav();
      setupAgent();

      // pass-1 FAQ + contact
      setupFaq();
      setupContactForm();

      clearTimeout(armed);
    } catch (e) {
      console.error("init error", e);
      failsafe();
    }
  }

  /* ===================== preloader ===================== */
  function schedulePreloader() {
    var t = REDUCED ? 350 : 1400;
    setTimeout(finishPreloader, t);
    window.addEventListener("load", function () { setTimeout(finishPreloader, REDUCED ? 200 : 800); });
  }

  /* ===================== LENIS smooth-scroll (catalog 046, inlined lerp) =====================
     A lerp-based zero-dep wrapper. NEVER ship scroll-behavior:smooth alongside it
     (CSS gates native smooth behind html:not(.lenis)). Drives ScrollTrigger via its
     scroll callback. Skips on reduced-motion / coarse-pointer touch where native
     momentum is better. */
  function setupLenis() {
    if (REDUCED) return;
    // touch devices keep native momentum scroll (Lenis on touch fights it)
    var coarse = false;
    try { coarse = window.matchMedia("(pointer: coarse)").matches; } catch (e) {}
    if (coarse) return;

    var lerp = 0.1, target = window.scrollY, current = window.scrollY, rafId = null, running = false;
    root.classList.add("lenis", "lenis-smooth");

    function onWheel(e) {
      if (e.ctrlKey) return; // pinch-zoom
      target += e.deltaY;
      target = Math.max(0, Math.min(target, docHeight()));
      e.preventDefault();
      start();
    }
    function docHeight() { return Math.max(0, document.documentElement.scrollHeight - window.innerHeight); }
    function start() { if (!running) { running = true; rafId = requestAnimationFrame(tick); } }
    function tick() {
      current += (target - current) * lerp;
      if (Math.abs(target - current) < 0.5) { current = target; running = false; }
      window.scrollTo(0, current);
      if (window.ScrollTrigger) ScrollTrigger.update();
      if (running) rafId = requestAnimationFrame(tick);
    }
    // keep target synced when the user uses keyboard / scrollbar / anchor jumps
    function syncFromNative() { if (!running) { target = current = window.scrollY; } }
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", function () { if (!running) syncFromNative(); }, { passive: true });
    window.addEventListener("resize", syncFromNative, { passive: true });

    // anchor links: lerp to the target
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      var id = a.getAttribute("href");
      if (id.length < 2) return;
      a.addEventListener("click", function (e) {
        var el = document.querySelector(id);
        if (!el) return;
        e.preventDefault();
        var top = el.getBoundingClientRect().top + window.scrollY - 84;
        target = Math.max(0, Math.min(top, docHeight()));
        start();
      });
    });
  }

  /* ===================== reveals (pass 1, IO-driven) ===================== */
  function setupReveals() {
    document.querySelectorAll(".split").forEach(function (node) {
      var words = node.textContent.split(/\s+/).filter(Boolean);
      node.textContent = "";
      words.forEach(function (w, i) {
        var span = document.createElement("span");
        span.className = "word"; span.textContent = w;
        span.style.setProperty("--wdelay", (i * 0.05) + "s");
        node.appendChild(span);
        if (i < words.length - 1) { var sp = document.createElement("span"); sp.className = "word-space"; node.appendChild(sp); }
      });
    });

    function showEl(el) {
      if (el.classList.contains("is-in")) return;
      el.classList.add("is-in");
      el.querySelectorAll(".word").forEach(function (w) { w.classList.add("is-in"); });
    }
    var reveals = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) { showEl(e.target); io.unobserve(e.target); } });
      }, { root: null, rootMargin: "0px 0px -8% 0px", threshold: 0.01 });
      reveals.forEach(function (el) { io.observe(el); });
    } else { reveals.forEach(showEl); }

    function sweepVisible() {
      reveals.forEach(function (el) {
        if (el.classList.contains("is-in")) return;
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.96 && r.bottom > 0) showEl(el);
      });
    }
    requestAnimationFrame(sweepVisible);
    var sweepTO = null;
    function deferSweep() { if (sweepTO) return; sweepTO = setTimeout(function () { sweepTO = null; sweepVisible(); }, 120); }
    window.addEventListener("scroll", deferSweep, { passive: true });
    window.addEventListener("resize", deferSweep, { passive: true });
    window.addEventListener("load", function () { setTimeout(sweepVisible, 200); });
  }

  /* ===================== hero kinetic entrance ===================== */
  function setupHeroEntrance() {
    var hero = document.querySelector(".hero-type");
    if (!hero) return;
    var fire = function () { hero.classList.add("is-in"); };
    if (REDUCED) { fire(); return; }
    setTimeout(fire, 220);
  }

  /* ===================== header scrolled state ===================== */
  function setupHeader() {
    var head = document.getElementById("siteHead");
    if (!head) return;
    ScrollTrigger.create({ start: "top -40", end: 99999, onUpdate: function (self) { head.classList.toggle("scrolled", self.scroll() > 40); } });
  }

  /* ===================== subtle parallax on non-liquid photos ===================== */
  function setupParallax() {
    if (REDUCED) return;
    document.querySelectorAll("[data-parallax] img").forEach(function (img) {
      gsap.fromTo(img, { scale: 1.12, yPercent: -4 }, {
        scale: 1, yPercent: 4, ease: "none",
        scrollTrigger: { trigger: img, start: "top bottom", end: "bottom top", scrub: true }
      });
    });
  }

  /* ===================== WARP GROUND (catalog 002) ===================== */
  function setupWarpGround() {
    var canvas = document.getElementById("warpCanvas");
    var ground = document.getElementById("warpGround");
    if (!canvas || !ground || !PC) return;
    if (REDUCED || !PC.hasWebGL2() || PC.lowPower()) return;
    try {
      var w = new PC.WarpGradient(canvas, { speed: 24 });
      instances.push(w);
      root.classList.add("warp-on");
      document.addEventListener("visibilitychange", function () { w.setSpeed(document.hidden ? 0 : (w._baseSpeed != null ? w._baseSpeed : 1.5)); });
    } catch (e) { console.warn("warp ground fallback:", e); }
  }

  /* ===================== LIQUID METAL LOGOS (catalog 014) ===================== */
  function svgWordmark(text) {
    return '<svg width="600" height="150" viewBox="0 0 600 150" xmlns="http://www.w3.org/2000/svg">' +
      '<text x="50%" y="50%" dominant-baseline="central" text-anchor="middle" ' +
      'font-family="Geist Mono, ui-monospace, monospace" font-size="78" font-weight="600" ' +
      'letter-spacing="-1" fill="black">' + text + '</text></svg>';
  }
  function setupLiquidMetalLogos() {
    if (!PC || REDUCED || !PC.hasWebGL2()) return;
    document.querySelectorAll(".lm-logo-preloader").forEach(function (logo) {
      var canvas = logo.querySelector(".lm-canvas");
      var text = logo.getAttribute("data-lm-text") || "Orix AI";
      if (!canvas) return;
      try {
        var inst = new PC.LiquidMetal(canvas, {
          svg: svgWordmark(text),
          metalLo: PC.LM_METAL_LO, speed: 0.45,
          dispersion: 0.014, edge: 0.4, patternBlur: 0.004, liquify: 0.1,
          patternScale: 2, imgRatio: 4, maxSize: 600,
          onReady: function () { logo.classList.add("lm-on"); }
        });
        instances.push(inst);
      } catch (e) { console.warn("liquid-metal fallback:", e); }
    });
  }

  /* ===================== GRADIENT TEXT (catalog 313/175) ===================== */
  function setupGradientText() {
    if (REDUCED) return;
    document.querySelectorAll("[data-gtp]").forEach(function (el) { el.style.animation = "none"; el.classList.add("gtp-on"); });
  }

  /* ===================== LIQUID IMAGE (catalog 025) ===================== */
  function setupLiquidImages() {
    if (!PC || REDUCED || !PC.hasWebGL1() || PC.lowPower()) return;
    document.querySelectorAll("[data-liquid-img]").forEach(function (card) {
      var src = card.getAttribute("data-liquid-img");
      if (!src) return;
      try {
        var wrap = document.createElement("div"); wrap.className = "li-wrap";
        card.insertBefore(wrap, card.firstChild);
        var inst = new PC.LiquidImage(wrap, { src: src, strength: 0.16, speed: 0.18, fit: "cover" });
        instances.push(inst);
        card.classList.add("li-on");
      } catch (e) { console.warn("liquid-image fallback:", e); }
    });
  }

  /* ===================== TILT CARD (catalog 011) ===================== */
  function setupTiltCards() {
    if (!FINE_POINTER || REDUCED) return;
    document.querySelectorAll("[data-tilt]").forEach(function (card) {
      var glare = document.createElement("div");
      glare.className = "tilt-glare"; glare.setAttribute("aria-hidden", "true");
      card.appendChild(glare);
      var tiltFactor = 9, hoverScale = 1.03, hovered = false;
      card.addEventListener("mouseenter", function () { hovered = true; card.classList.add("is-tilting"); });
      card.addEventListener("mousemove", function (e) {
        if (!hovered) return;
        var rect = card.getBoundingClientRect();
        var normX = ((e.clientX - rect.left) / rect.width - 0.5) * 100;
        var normY = ((e.clientY - rect.top) / rect.height - 0.5) * 100;
        var tx = -(normY / 50) * tiltFactor, ty = (normX / 50) * tiltFactor;
        card.style.transform = "perspective(1100px) rotateX(" + tx + "deg) rotateY(" + ty + "deg) scale(" + hoverScale + ")";
        var gx = 50 + normX / 2, gy = 50 + normY / 2;
        glare.style.background = "radial-gradient(circle at " + gx + "% " + gy + "%, #ffffff80 0%, #ffffff00 80%)";
      });
      card.addEventListener("mouseleave", function () {
        hovered = false; card.style.transform = "";
        setTimeout(function () { if (!hovered) card.classList.remove("is-tilting"); }, 220);
      });
    });
  }

  /* ===================== CURVE CAROUSEL (catalog 301) ===================== */
  function setupCurveCarousel() {
    var carousel = document.getElementById("curveCarousel");
    var stage = document.getElementById("curveStage");
    var source = document.getElementById("curveSource");
    if (!carousel || !stage || !source) return;
    if (REDUCED) { renderCurveStatic(carousel, source); return; }

    var items = Array.prototype.slice.call(source.querySelectorAll(".type-card"));
    var total = items.length;
    if (!total) return;

    function params() {
      var mobile = window.innerWidth < 768;
      return { radius: mobile ? 760 : 1200, step: mobile ? 18 : 16, dec: mobile ? 0.1 : 0.06 };
    }
    var activeIndex = 0, renderCount = Math.max(total * 3, 9), cards = [];
    for (var j = 0; j < renderCount; j++) {
      var slot = document.createElement("div"); slot.className = "curve-card";
      var inner = items[((j % total) + total) % total].cloneNode(true);
      slot.appendChild(inner); stage.appendChild(slot); cards.push(slot);
    }
    function paint() {
      var p = params(), baseIndex = activeIndex - total;
      for (var k = 0; k < cards.length; k++) {
        var virtualIndex = baseIndex + k, idx = ((virtualIndex % total) + total) % total;
        var current = cards[k].firstChild;
        if (current && current.getAttribute("data-i") !== String(idx)) { cards[k].replaceChild(items[idx].cloneNode(true), current); }
        var diff = virtualIndex - activeIndex, absDiff = Math.abs(diff), isCenter = diff === 0;
        var angleRad = -diff * p.step * (Math.PI / 180);
        var tx = p.radius * Math.sin(angleRad), ty = p.radius - p.radius * Math.cos(angleRad);
        var rot = -diff * p.step, scale = 1 - absDiff * p.dec, zIndex = 50 - absDiff * 10;
        var opacity = isCenter ? 1 : (absDiff >= 3 ? 0 : 1 - absDiff * 0.4);
        cards[k].style.transform = "translate(calc(-50% + " + tx + "px), calc(-50% + " + ty + "px)) rotate(" + rot + "deg) scale(" + scale + ")";
        cards[k].style.zIndex = zIndex; cards[k].style.opacity = opacity;
        cards[k].classList.toggle("is-center", isCenter);
      }
    }
    function move(dir) { activeIndex += dir; paint(); resetAutoplay(); }
    var prev = document.getElementById("curvePrev"), next = document.getElementById("curveNext");
    function onArrow(dir) { return function (e) { e.preventDefault(); e.stopPropagation(); move(dir); }; }
    if (prev) prev.addEventListener("click", onArrow(-1));
    if (next) next.addEventListener("click", onArrow(1));
    var ctrl = carousel.querySelector(".curve-ctrl");
    function fromControl(target) { return ctrl && (target === ctrl || ctrl.contains(target)); }
    var dragging = false, startX = 0, captured = false;
    carousel.addEventListener("pointerdown", function (e) {
      if (fromControl(e.target)) return;
      dragging = true; startX = e.clientX; captured = false; clearAutoplay();
      carousel.classList.add("dragging");
      try { carousel.setPointerCapture(e.pointerId); } catch (er) {}
    });
    carousel.addEventListener("pointermove", function (e) {
      if (!dragging || captured) return;
      var d = e.clientX - startX;
      if (Math.abs(d) > 60) { captured = true; move(d < 0 ? 1 : -1); }
    });
    function endDrag() { if (!dragging) return; dragging = false; carousel.classList.remove("dragging"); resetAutoplay(); }
    carousel.addEventListener("pointerup", endDrag);
    carousel.addEventListener("pointercancel", endDrag);
    carousel.addEventListener("pointerleave", endDrag);
    var interval = null, inView = false;
    function clearAutoplay() { if (interval) { clearInterval(interval); interval = null; } }
    function startAutoplay() { if (!inView || total <= 1) return; clearAutoplay(); interval = setInterval(function () { activeIndex += 1; paint(); }, 3500); }
    function resetAutoplay() { clearAutoplay(); startAutoplay(); }
    var io = new IntersectionObserver(function (es) { inView = es[0].isIntersecting; if (inView) startAutoplay(); else clearAutoplay(); }, { threshold: 0.2 });
    io.observe(carousel);
    window.addEventListener("resize", paint);
    paint(); requestAnimationFrame(paint); [120, 400].forEach(function (t) { setTimeout(paint, t); });
  }
  function renderCurveStatic(carousel, source) {
    var stage = document.getElementById("curveStage");
    if (!stage) return;
    var ctrl = carousel.querySelector(".curve-ctrl");
    if (ctrl) ctrl.style.display = "none";
    carousel.style.cursor = "default";
    stage.style.cssText = "height:auto;display:grid;gap:var(--sp-3);width:100%;max-width:var(--maxw);margin:0 auto;padding:0 var(--gutter-outer);";
    stage.style.gridTemplateColumns = window.innerWidth >= 1280 ? "repeat(3,1fr)" : (window.innerWidth >= 768 ? "1fr 1fr" : "1fr");
    source.querySelectorAll(".type-card").forEach(function (c) {
      var card = c.cloneNode(true);
      card.style.cssText = "position:static;background:var(--surface-cream);border-radius:var(--r-card);padding:var(--sp-5);box-shadow:var(--shadow-tight);display:flex;flex-direction:column;gap:var(--sp-2);min-height:220px;";
      stage.appendChild(card);
    });
  }

  /* ===================== TRUST TICKER (catalog 091) ===================== */
  function setupTrustTicker() {
    document.querySelectorAll("[data-ticker]").forEach(function (rail) {
      var track = rail.querySelector(".trust-track");
      if (!track) return;
      if (REDUCED) { rail.classList.add("static"); return; }
      var originals = Array.prototype.slice.call(track.children), setCount = originals.length;
      for (var s = 0; s < 2; s++) originals.forEach(function (n) { track.appendChild(n.cloneNode(true)); });
      var speed = 42, hoverSpeed = 14, current = speed;
      var offset = 0, singleSetSize = 0, itemWidth = 0;
      var dragging = false, isSnapping = false, dragStartX = 0, dragStartOffset = 0, lastX = 0, lastT = 0, velocity = 0;
      var SNAP = "0.3s cubic-bezier(0.25,1,0.5,1)";
      function measure() {
        var first = track.children[0]; if (!first) return;
        var gap = parseFloat(getComputedStyle(track).gap) || 24;
        itemWidth = first.offsetWidth + gap; singleSetSize = (first.offsetWidth + gap) * setCount;
        offset = -singleSetSize; apply(offset);
      }
      function apply(v) { track.style.transform = "translate3d(" + v + "px,0,0)"; }
      var last = null;
      function tick(t) {
        if (last === null) { last = t; requestAnimationFrame(tick); return; }
        var dt = t - last; last = t;
        if (!dragging && !isSnapping) {
          var contentW = track.scrollWidth, containerW = rail.offsetWidth;
          if (contentW > containerW && singleSetSize > 0) {
            var movement = current * (dt / 1000), nf = offset - movement;
            if (Math.abs(nf) >= singleSetSize * 2) nf = nf + singleSetSize;
            else if (nf >= 0) nf = nf - singleSetSize;
            offset = nf; apply(nf);
          }
        }
        requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
      rail.addEventListener("mouseenter", function () { current = hoverSpeed; });
      rail.addEventListener("mouseleave", function () { current = speed; });
      rail.addEventListener("pointerdown", function (e) {
        dragging = true; dragStartX = e.clientX; dragStartOffset = offset; lastX = e.clientX; lastT = Date.now(); velocity = 0;
        rail.classList.add("dragging"); track.style.transition = "none";
        try { rail.setPointerCapture(e.pointerId); } catch (er) {}
      });
      rail.addEventListener("pointermove", function (e) {
        if (!dragging) return;
        var d = (e.clientX - dragStartX) * 0.6, now = Date.now(), td = now - lastT;
        if (td > 0) velocity = ((e.clientX - lastX) / td) * 16;
        lastX = e.clientX; lastT = now; offset = dragStartOffset + d; apply(offset);
      });
      function release() {
        if (!dragging) return; dragging = false; rail.classList.remove("dragging");
        if (itemWidth > 0) {
          isSnapping = true;
          var target = offset + velocity * 8, nearest = Math.round(target / itemWidth) * itemWidth;
          offset = nearest; track.style.transition = SNAP; apply(nearest);
          setTimeout(function () { isSnapping = false; track.style.transition = "none"; }, 340);
        }
      }
      rail.addEventListener("pointerup", release);
      rail.addEventListener("pointercancel", release);
      window.addEventListener("resize", measure);
      measure(); requestAnimationFrame(measure); setTimeout(measure, 300);
    });
  }

  /* ===================== LOGO MARQUEE (catalog 127) ===================== */
  function setupLogoMarquee() {
    document.querySelectorAll("[data-logo-rail]").forEach(function (rail) {
      var track = rail.querySelector(".logo-track");
      if (!track) return;
      if (REDUCED) return;
      var originals = Array.prototype.slice.call(track.children);
      for (var s = 0; s < 2; s++) originals.forEach(function (n) { track.appendChild(n.cloneNode(true)); });
      var speed = 36, offset = 0, single = 0, last = null;
      function measure() { var gap = parseFloat(getComputedStyle(track).gap) || 48; single = 0; originals.forEach(function (n) { single += n.offsetWidth + gap; }); offset = 0; }
      function tick(t) {
        if (last === null) { last = t; requestAnimationFrame(tick); return; }
        var dt = t - last; last = t;
        if (single > 0) { offset -= speed * (dt / 1000); if (Math.abs(offset) >= single) offset += single; track.style.transform = "translate3d(" + offset + "px,0,0)"; }
        requestAnimationFrame(tick);
      }
      measure(); requestAnimationFrame(tick); window.addEventListener("resize", measure); setTimeout(measure, 300);
    });
  }

  /* ===================== COUNT-UP STATS (catalog 152) ===================== */
  function setupCountUp() {
    var els = document.querySelectorAll("[data-count]");
    if (!els.length) return;
    function run(el) {
      var end = parseFloat(el.getAttribute("data-count")) || 0;
      var suffix = el.getAttribute("data-suffix") || "";
      var dur = 1400, t0 = null;
      if (REDUCED) { el.textContent = end + suffix; return; }
      function step(t) {
        if (!t0) t0 = t;
        var p = Math.min((t - t0) / dur, 1), eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(end * eased) + suffix;
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) { entries.forEach(function (e) { if (e.isIntersecting) { run(e.target); io.unobserve(e.target); } }); }, { threshold: 0.4 });
      els.forEach(function (el) { io.observe(el); });
    } else { els.forEach(run); }
  }

  /* ===================== HERO VIDEO (home only; reveals when ready) ===================== */
  function setupHeroVideo() {
    var v = document.getElementById("heroVideo");
    if (!v) return;
    if (REDUCED) { v.removeAttribute("autoplay"); return; }
    function ready() { v.classList.add("is-ready"); }
    if (v.readyState >= 2) ready(); else v.addEventListener("canplay", ready, { once: true });
    var p = v.play && v.play();
    if (p && p.catch) p.catch(function () {});
  }

  /* ===================== MOBILE NAV (catalog 112 + 192) ===================== */
  function setupMobileNav() {
    var burger = document.getElementById("burger");
    var nav = document.getElementById("mobileNav");
    if (!burger || !nav) return;
    var closeBtn = nav.querySelector(".mobile-nav-close");
    function open() { nav.classList.add("open"); burger.classList.add("open"); burger.setAttribute("aria-expanded", "true"); document.body.style.overflow = "hidden"; }
    function close() { nav.classList.remove("open"); burger.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); document.body.style.overflow = ""; }
    burger.addEventListener("click", function () { nav.classList.contains("open") ? close() : open(); });
    if (closeBtn) closeBtn.addEventListener("click", close);
    nav.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", close); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  }

  /* ===================== FAQ accordion (pass 1) ===================== */
  function setupFaq() {
    document.querySelectorAll(".faq-item").forEach(function (item) {
      var btn = item.querySelector(".faq-q");
      if (!btn) return;
      btn.addEventListener("click", function () {
        var open = item.classList.toggle("open");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
      });
    });
  }

  /* ===================== CONTACT FORM (no backend; honest local handoff) ===================== */
  function setupContactForm() {
    document.querySelectorAll("form[data-contact]").forEach(function (form) {
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var name = (form.querySelector("[name=name]") || {}).value || "there";
        var msg = (form.querySelector("[name=message]") || {}).value || "";
        form.classList.add("sent");
        // open a prefilled email so the submission actually goes somewhere (no server)
        var subject = encodeURIComponent("Orix enquiry from " + name);
        var body = encodeURIComponent(msg + "\n\n(" + name + ")");
        var mail = "mailto:ai@proxel.co.zw?subject=" + subject + "&body=" + body;
        setTimeout(function () { window.location.href = mail; }, 400);
      });
    });
  }

  /* =====================================================================
     THE Ori AGENT — the value proposition, live on the storefront.
     A scripted, deterministic lead-qualifying flow in EN / Shona / Ndebele.
     Branches on the visitor's answers, recommends the right Orix layer, and
     ends in a real consultation handoff (WhatsApp / email prefill). No backend,
     no API key, works offline. The production LLM-backed version is the sold
     engagement (research/value-prop.md).
     ===================================================================== */
  function setupAgent() {
    var FLOW = buildAgentFlow();
    var WA = "https://wa.me/2638688003334"; // honest handoff to the real number

    // mount any inline agent (the home agent section) + the floating FAB agent
    document.querySelectorAll("[data-agent]").forEach(function (el) { mountAgent(el, FLOW, WA); });
    setupAgentFab(FLOW, WA);
  }

  function setupAgentFab(FLOW, WA) {
    var fab = document.getElementById("agentFab");
    var pop = document.getElementById("agentPop");
    if (!fab || !pop) return;
    var mounted = false, closeBtn = pop.querySelector(".agent-pop-close");
    var device = pop.querySelector("[data-agent]");
    fab.addEventListener("click", function () {
      var open = pop.classList.toggle("open");
      fab.setAttribute("aria-expanded", open ? "true" : "false");
      if (open && !mounted && device) { mountAgent(device, FLOW, WA); mounted = true; }
    });
    if (closeBtn) closeBtn.addEventListener("click", function () { pop.classList.remove("open"); fab.setAttribute("aria-expanded", "false"); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { pop.classList.remove("open"); fab.setAttribute("aria-expanded", "false"); } });
    // any [data-open-agent] (e.g. the contact "Talk to Ori" link) opens the pop
    document.querySelectorAll("#contactAskOri, [data-open-agent]").forEach(function (link) {
      link.addEventListener("click", function (e) {
        e.preventDefault();
        if (!pop.classList.contains("open")) {
          pop.classList.add("open"); fab.setAttribute("aria-expanded", "true");
          if (!mounted && device) { mountAgent(device, FLOW, WA); mounted = true; }
        }
      });
    });
  }

  function mountAgent(el, FLOW, WA) {
    var log = el.querySelector(".agent-log");
    var langBtns = el.querySelectorAll(".agent-lang button");
    if (!log) return;
    var lang = "en";
    var state = { lead: {} };

    function t(key) { return (FLOW.copy[lang] && FLOW.copy[lang][key]) || FLOW.copy.en[key]; }

    function scrollDown() { log.scrollTop = log.scrollHeight; }
    function addMsg(who, text) {
      var d = document.createElement("div");
      d.className = "a-msg " + (who === "in" ? "a-in" : "a-out");
      d.textContent = text; log.appendChild(d); scrollDown();
      return d;
    }
    function typing() {
      var d = document.createElement("div");
      d.className = "a-typing"; d.innerHTML = "<span></span><span></span><span></span>";
      log.appendChild(d); scrollDown(); return d;
    }
    function clearControls() {
      var c = el.querySelector(".agent-controls");
      if (c) c.remove();
    }
    function botSay(lines, then) {
      // type each line with a typing indicator
      var i = 0;
      function next() {
        if (i >= lines.length) { if (then) then(); return; }
        var typ = typing();
        var delay = REDUCED ? 150 : 600 + Math.min(lines[i].length * 12, 700);
        setTimeout(function () { typ.remove(); addMsg("in", lines[i]); i++; next(); }, delay);
      }
      next();
    }
    function choices(opts, onPick) {
      clearControls();
      var wrap = document.createElement("div");
      wrap.className = "agent-controls agent-choices";
      opts.forEach(function (o) {
        var b = document.createElement("button");
        b.className = "agent-choice"; b.type = "button"; b.textContent = o.label;
        b.addEventListener("click", function () {
          addMsg("out", o.label);
          clearControls();
          onPick(o);
        });
        wrap.appendChild(b);
      });
      // el IS the .agent-screen; controls sit directly under the log
      log.after(wrap);
      scrollDown();
    }
    function finalHandoff(rec) {
      clearControls();
      var wrap = document.createElement("div");
      wrap.className = "agent-controls agent-cta-row";
      var summary = encodeURIComponent(
        "Hi Orix, I'm interested in " + rec.label + ". " +
        (state.lead.sector ? "We're in " + state.lead.sector + ". " : "") +
        (state.lead.pain ? "Biggest time-drain: " + state.lead.pain + ". " : "") +
        "Language: " + lang.toUpperCase() + ". Please book my free consultation."
      );
      var wa = document.createElement("a");
      wa.className = "btn btn-accent"; wa.href = WA + "?text=" + summary; wa.target = "_blank"; wa.rel = "noopener";
      wa.textContent = t("book");
      var em = document.createElement("a");
      em.className = "btn btn-glass"; em.href = "mailto:ai@proxel.co.zw?subject=" + encodeURIComponent("Free consultation: " + rec.label) + "&body=" + summary;
      em.textContent = t("email");
      wrap.appendChild(wa); wrap.appendChild(em);
      log.after(wrap);
      var restart = document.createElement("button");
      restart.className = "agent-restart"; restart.type = "button"; restart.textContent = t("restart");
      restart.addEventListener("click", function () { reset(); });
      wrap.after(restart);
      scrollDown();
    }

    function askSector() {
      botSay([t("q_sector")], function () {
        choices(FLOW.sectors[lang] || FLOW.sectors.en, function (o) {
          state.lead.sector = o.value;
          askPain();
        });
      });
    }
    function askPain() {
      botSay([t("q_pain")], function () {
        choices(FLOW.pains[lang] || FLOW.pains.en, function (o) {
          state.lead.pain = o.value;
          recommend(o.layer);
        });
      });
    }
    function recommend(layer) {
      var rec = FLOW.recs[layer];
      var recLine = (rec.copy[lang] || rec.copy.en);
      botSay([recLine, t("q_book")], function () {
        finalHandoff({ label: rec.label });
      });
    }

    function reset() {
      log.innerHTML = ""; clearControls();
      var existing = el.querySelectorAll(".agent-controls, .agent-restart");
      existing.forEach(function (n) { n.remove(); });
      botSay([t("greet"), t("greet2")], askSector);
    }

    // language switch re-runs the greeting in the chosen language
    langBtns.forEach(function (b) {
      b.addEventListener("click", function () {
        langBtns.forEach(function (x) { x.classList.remove("active"); });
        b.classList.add("active");
        lang = b.getAttribute("data-lang") || "en";
        reset();
      });
    });

    // boot
    reset();
  }

  /* the trilingual scripted flow (EN / Shona / Ndebele).
     Honest: the languages are real and the recommendation maps to Orix's four
     layers; the production version wires this to a real LLM (value-prop.md). */
  function buildAgentFlow() {
    return {
      copy: {
        en: {
          greet: "Hi, I'm Ori, the Orix AI agent. I'm a live demo of exactly what we build.",
          greet2: "Two quick questions and I'll point you to the right team. What do you do?",
          q_sector: "Pick the closest:",
          q_pain: "And what's eating the most time right now?",
          q_book: "Want a free 45-minute consultation on this? I'll hand the team your answers.",
          book: "Book on WhatsApp",
          email: "Email instead",
          restart: "Start over"
        },
        sn: {
          greet: "Mhoro, ndini Ori, agent yeOrix AI. Ndiri muenzaniso chaiwo wezvatinovaka.",
          greet2: "Mibvunzo miviri yeshoma uye ndinokutungamirira kuteam yakakodzera. Unoita basa rei?",
          q_sector: "Sarudza chiri pedyo:",
          q_pain: "Uye chii chiri kudya nguva yako zvakanyanya?",
          q_book: "Unoda kukurukurirana kwemahara kwemaminitsi 45? Ndichapa team mhinduro dzako.",
          book: "Bhuka paWhatsApp",
          email: "Tumira email",
          restart: "Tangazve"
        },
        nd: {
          greet: "Sawubona, nginguOri, i-agent ye-Orix AI. Ngiyisibonelo esiphilayo salokho esikwakhayo.",
          greet2: "Imibuzo emibili nje futhi ngizakukhombisa iqembu elifaneleyo. Wenzani?",
          q_sector: "Khetha okuseduze:",
          q_pain: "Yikuphi okudla isikhathi sakho kakhulu khathesi?",
          q_book: "Ufuna ukubonisana kwamahala kwemizuzu engu-45? Ngizanika iqembu izimpendulo zakho.",
          book: "Bhukha ku-WhatsApp",
          email: "Thumela i-email",
          restart: "Qala futhi"
        }
      },
      sectors: {
        en: [
          { label: "Retail / e-commerce", value: "retail" },
          { label: "Finance / services", value: "finance" },
          { label: "Healthcare / education", value: "health" },
          { label: "Something else", value: "other" }
        ],
        sn: [
          { label: "Retail / e-commerce", value: "retail" },
          { label: "Mari / masevhisi", value: "finance" },
          { label: "Hutano / dzidzo", value: "health" },
          { label: "Chimwe chinhu", value: "other" }
        ],
        nd: [
          { label: "Retail / e-commerce", value: "retail" },
          { label: "Imali / amasevisi", value: "finance" },
          { label: "Ezempilo / imfundo", value: "health" },
          { label: "Okunye", value: "other" }
        ]
      },
      pains: {
        en: [
          { label: "Slow replies to customers", value: "replies", layer: "automation" },
          { label: "Repetitive manual work", value: "manual", layer: "automation" },
          { label: "Hard to be found online", value: "visibility", layer: "visibility" },
          { label: "Site / app looks dated", value: "build", layer: "creative" },
          { label: "Team can't use AI yet", value: "skills", layer: "training" }
        ],
        sn: [
          { label: "Kunonoka kupindura vatengi", value: "replies", layer: "automation" },
          { label: "Basa rekudzokorora nemaoko", value: "manual", layer: "automation" },
          { label: "Zvakaoma kuwanikwa online", value: "visibility", layer: "visibility" },
          { label: "Site / app yakachembera", value: "build", layer: "creative" },
          { label: "Team haisati ichigona AI", value: "skills", layer: "training" }
        ],
        nd: [
          { label: "Ukuphendula amakhasimende kancane", value: "replies", layer: "automation" },
          { label: "Umsebenzi ophindaphindwayo", value: "manual", layer: "automation" },
          { label: "Kunzima ukutholakala ku-inthanethi", value: "visibility", layer: "visibility" },
          { label: "I-site / i-app indala", value: "build", layer: "creative" },
          { label: "Iqembu alikakwazi i-AI", value: "skills", layer: "training" }
        ]
      },
      recs: {
        automation: {
          label: "AI agents & automation",
          copy: {
            en: "That's our Automation layer. We build AI agents and chatbots that answer in seconds, 24/7, and cut that cost 40-70%.",
            sn: "Iyi ndiyo Automation layer yedu. Tinovaka maAI agents nemachatbots anopindura mumasekonzi, awa 24, achiderera mutengo ne40-70%.",
            nd: "Lo ngumkhandlu wethu we-Automation. Sakha ama-AI agents lama-chatbot aphendula ngemizuzwana, ihora 24, anciphisa izindleko ngo-40-70%."
          }
        },
        visibility: {
          label: "SEO, GEO & visibility",
          copy: {
            en: "That's our Visibility layer. SEO plus GEO so you show up on Google AND when people ask ChatGPT or Claude for the best in Zimbabwe.",
            sn: "Iyi ndiyo Visibility layer. SEO ne GEO kuti uoneke paGoogle UYE kana vanhu vachibvunza ChatGPT kana Claude vachida vakanaka muZimbabwe.",
            nd: "Lo ngumkhandlu we-Visibility. I-SEO le-GEO ukuze ubonakale ku-Google FUTHI nxa abantu bebuza i-ChatGPT noma i-Claude ngabahle e-Zimbabwe."
          }
        },
        creative: {
          label: "Web & app development",
          copy: {
            en: "That's our Creative layer. A fast, mobile-first site or app that converts, like this one, plus the content that fills it.",
            sn: "Iyi ndiyo Creative layer. Site kana app inokurumidza, mobile-first, inoshandura vatengi, sei iyi, pamwe nezvinyorwa.",
            nd: "Lo ngumkhandlu we-Creative. I-site noma i-app esheshayo, ye-mobile-first, eguqula amakhasimende, njengale, kanye lokuqukethwe."
          }
        },
        training: {
          label: "AI training & consulting",
          copy: {
            en: "That's our Intelligence layer. Practical AI training, no coding, so your team is productive with AI in days, not months.",
            sn: "Iyi ndiyo Intelligence layer. Dzidzo ye AI inoshanda, pasina coding, kuti team yako ishande ne AI mumazuva, kwete mwedzi.",
            nd: "Lo ngumkhandlu we-Intelligence. Ukuqeqeshwa kwe-AI okusebenzayo, ngaphandle kwe-coding, ukuze iqembu lakho lisebenze nge-AI ngezinsuku."
          }
        }
      }
    };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
