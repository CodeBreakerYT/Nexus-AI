"use strict";

/* ===================================================================
   Entrance orchestration — total budget <= 500ms, runs after first
   paint via requestAnimationFrame so it never blocks TTI.
   =================================================================== */
requestAnimationFrame(() => {
  document.documentElement.classList.add("is-loaded");
});

/* ===================================================================
   Header scroll state
   =================================================================== */
(() => {
  const header = document.getElementById("siteHeader");
  if (!header) return;
  let ticking = false;
  const update = () => {
    header.classList.toggle("is-scrolled", window.scrollY > 8);
    ticking = false;
  };
  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        requestAnimationFrame(update);
        ticking = true;
      }
    },
    { passive: true }
  );
  update();
})();

/* ===================================================================
   Header offset sync — keeps the hero/mobile-drawer top inset in
   lockstep with the header's real measured height (promo bar +
   nav), so dismissing the promo bar never leaves a layout gap.
   =================================================================== */
const syncHeaderOffset = (() => {
  const header = document.getElementById("siteHeader");
  if (!header) return () => {};
  const apply = () => {
    document.documentElement.style.setProperty("--header-offset", `${header.offsetHeight}px`);
  };
  window.addEventListener("resize", apply, { passive: true });
  apply();
  return apply;
})();

/* ===================================================================
   Promo bar — dismissible, uses the x-mark SVG from the asset pack.
   =================================================================== */
(() => {
  const bar = document.getElementById("promoBar");
  const dismiss = document.getElementById("promoDismiss");
  if (!bar || !dismiss) return;

  dismiss.addEventListener("click", () => {
    bar.classList.add("is-dismissed");
    bar.addEventListener("transitionend", syncHeaderOffset, { once: true });
  });
})();

/* ===================================================================
   Back-to-top FAB — uses the chevron-up SVG from the asset pack.
   =================================================================== */
(() => {
  const fab = document.getElementById("backToTop");
  if (!fab) return;

  let ticking = false;
  const update = () => {
    fab.classList.toggle("is-visible", window.scrollY > window.innerHeight * 0.6);
    ticking = false;
  };
  window.addEventListener(
    "scroll",
    () => {
      if (!ticking) {
        requestAnimationFrame(update);
        ticking = true;
      }
    },
    { passive: true }
  );
  update();

  fab.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
})();

/* ===================================================================
   Mobile nav drawer
   =================================================================== */
(() => {
  const toggle = document.getElementById("navToggle");
  const drawer = document.getElementById("mobileDrawer");
  if (!toggle || !drawer) return;

  const close = () => {
    toggle.setAttribute("aria-expanded", "false");
    drawer.classList.remove("is-open");
  };

  toggle.addEventListener("click", () => {
    const isOpen = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!isOpen));
    drawer.classList.toggle("is-open", !isOpen);
  });

  drawer.querySelectorAll("a").forEach((a) => a.addEventListener("click", close));
  window.addEventListener("resize", () => {
    if (window.innerWidth > 860) close();
  });
})();

/* ===================================================================
   Scroll-reveal for section headings / cards (IntersectionObserver,
   native CSS transitions only — no animation engine dependency)
   =================================================================== */
(() => {
  const targets = document.querySelectorAll(
    ".section-heading, .feature-card, .price-card, .stat, .ring-card"
  );
  targets.forEach((el) => el.classList.add("observe-reveal"));

  if (!("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );

  targets.forEach((el) => io.observe(el));
})();

/* ===================================================================
   Animated stat counters — native rAF count-up, triggered once per
   element on scroll-into-view via IntersectionObserver.
   =================================================================== */
(() => {
  const counters = document.querySelectorAll(".stat strong[data-count], .ring-label strong[data-count]");
  if (!counters.length) return;

  function animateCounter(el) {
    const target = parseFloat(el.dataset.count);
    const decimals = parseInt(el.dataset.decimals || "0", 10);
    const suffix = el.dataset.suffix || "";
    const duration = 900;
    const start = performance.now();

    function tick(now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      const value = target * eased;
      el.textContent = `${value.toLocaleString("en-US", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      })}${suffix}`;
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  if (!("IntersectionObserver" in window)) {
    counters.forEach(animateCounter);
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animateCounter(entry.target);
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.4 }
  );
  counters.forEach((el) => io.observe(el));
})();

/* ===================================================================
   Metrics band — circular gauge rings fill in once on scroll-into-view,
   driven by a native CSS transition on stroke-dashoffset (no JS tween).
   =================================================================== */
(() => {
  const rings = document.querySelectorAll(".ring-progress");
  if (!rings.length) return;

  const CIRCUMFERENCE = 326.7; // 2 * PI * r(52), matches stroke-dasharray in CSS

  function fillRing(circle) {
    const pct = parseFloat(circle.dataset.pct);
    const offset = CIRCUMFERENCE * (1 - pct / 100);
    requestAnimationFrame(() => {
      circle.style.strokeDashoffset = String(offset);
    });
  }

  if (!("IntersectionObserver" in window)) {
    rings.forEach(fillRing);
    return;
  }

  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          fillRing(entry.target);
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.4 }
  );
  rings.forEach((el) => io.observe(el));
})();

/* ===================================================================
   FEATURE 1 — Matrix-driven pricing & performance-isolated currency
   switcher.

   Pricing is derived from a multi-dimensional configuration matrix:
   tier x currency x billing-cycle. Nothing is hardcoded per-UI-state;
   every displayed value is computed on demand. Updates write directly
   to the specific text nodes holding the price strings — the parent
   pricing grid and surrounding layout are never touched, so there is
   no component re-render and no layout reflow on toggle.
   =================================================================== */
(() => {
  const TIER_MATRIX = {
    starter: { label: "Starter", baseMonthlyUSD: 29 },
    pro: { label: "Pro", baseMonthlyUSD: 79 },
    enterprise: { label: "Enterprise", baseMonthlyUSD: 199 },
  };

  // Regional tariff variables simulate local market adjustments layered
  // on top of raw FX conversion (compliance/localization loading).
  const CURRENCY_MATRIX = {
    USD: { symbol: "$", fx: 1, tariff: 1.0, decimals: 0, locale: "en-US" },
    INR: { symbol: "₹", fx: 83.1, tariff: 1.06, decimals: 0, locale: "en-IN" },
    EUR: { symbol: "€", fx: 0.92, tariff: 1.04, decimals: 0, locale: "de-DE" },
  };

  const ANNUAL_DISCOUNT_MULTIPLIER = 0.8; // flat 20% off, applied to the annual monthly-equivalent rate

  function computeMonthlyEquivalent(tierKey, currencyKey, cycle) {
    const tier = TIER_MATRIX[tierKey];
    const currency = CURRENCY_MATRIX[currencyKey];
    const regional = tier.baseMonthlyUSD * currency.fx * currency.tariff;
    return cycle === "annual" ? regional * ANNUAL_DISCOUNT_MULTIPLIER : regional;
  }

  function formatAmount(value, currencyKey) {
    const { decimals, locale } = CURRENCY_MATRIX[currencyKey];
    return new Intl.NumberFormat(locale, {
      maximumFractionDigits: decimals,
      minimumFractionDigits: decimals,
    }).format(Math.round(value));
  }

  // Defaulting to INR since the primary audience for this build is India.
  const state = { cycle: "monthly", currency: "INR" };

  const priceCards = Array.from(document.querySelectorAll(".price-card[data-tier]"));

  // Cache direct references to the exact text nodes we are allowed to touch.
  const nodes = priceCards.map((card) => ({
    tier: card.dataset.tier,
    amountEl: card.querySelector("[data-price-node]"),
    periodEl: card.querySelector("[data-period-node]"),
    subEl: card.querySelector("[data-sub-node]"),
  }));

  function paintPrices() {
    const { cycle, currency } = state;
    const symbol = CURRENCY_MATRIX[currency].symbol;

    nodes.forEach(({ tier, amountEl, periodEl, subEl }) => {
      if (!amountEl) return;
      const monthlyEquivalent = computeMonthlyEquivalent(tier, currency, cycle);

      // Isolated DOM writes: only these text nodes change. Annual billing
      // displays the actual amount charged per year (/year), not a
      // monthly-equivalent figure mislabeled as "/mo".
      if (cycle === "annual") {
        const annualTotal = monthlyEquivalent * 12;
        amountEl.textContent = `${symbol}${formatAmount(annualTotal, currency)}`;
        periodEl.textContent = "/year";
        subEl.textContent = `${symbol}${formatAmount(monthlyEquivalent, currency)}/mo, billed annually`;
      } else {
        amountEl.textContent = `${symbol}${formatAmount(monthlyEquivalent, currency)}`;
        periodEl.textContent = "/mo";
        subEl.textContent = "Billed monthly, cancel anytime";
      }
    });
  }

  paintPrices();

  // --- Billing cycle toggle -------------------------------------------------
  // The thumb is positioned by measuring the actual pressed button's box
  // (not a naive 50/50 split) since "Annual" carries a Save-20% badge and
  // is wider than "Monthly" — a fixed-fraction thumb would drift off-label.
  const billingToggle = document.getElementById("billingToggle");
  if (billingToggle) {
    const thumb = billingToggle.querySelector(".thumb");

    const positionThumb = () => {
      const pressed = billingToggle.querySelector('button[aria-pressed="true"]');
      if (!pressed || !thumb) return;
      const toggleRect = billingToggle.getBoundingClientRect();
      const btnRect = pressed.getBoundingClientRect();
      billingToggle.style.setProperty("--thumb-left", `${btnRect.left - toggleRect.left}px`);
      billingToggle.style.setProperty("--thumb-width", `${btnRect.width}px`);
    };

    billingToggle.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-cycle-value]");
      if (!btn) return;
      const value = btn.dataset.cycleValue;
      if (value === state.cycle) return;

      state.cycle = value;
      billingToggle.dataset.cycle = value;
      billingToggle.querySelectorAll("button[data-cycle-value]").forEach((b) => {
        b.setAttribute("aria-pressed", String(b.dataset.cycleValue === value));
      });

      positionThumb();
      paintPrices();
    });

    // Re-measure on load and on resize (font/layout reflow can shift widths).
    requestAnimationFrame(positionThumb);
    window.addEventListener("resize", positionThumb, { passive: true });
  }

  // --- Currency selector -----------------------------------------------------
  const currencySelect = document.getElementById("currencySelect");
  const currencyBtn = document.getElementById("currencyBtn");
  const currencyMenu = document.getElementById("currencyMenu");
  const currencyLabel = document.getElementById("currencyLabel");

  if (currencySelect && currencyBtn && currencyMenu) {
    const closeMenu = () => {
      currencySelect.dataset.open = "false";
      currencyBtn.setAttribute("aria-expanded", "false");
    };
    const openMenu = () => {
      currencySelect.dataset.open = "true";
      currencyBtn.setAttribute("aria-expanded", "true");
    };

    currencyBtn.addEventListener("click", () => {
      const isOpen = currencySelect.dataset.open === "true";
      isOpen ? closeMenu() : openMenu();
    });

    currencyMenu.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-currency]");
      if (!btn) return;
      const value = btn.dataset.currency;

      if (value !== state.currency) {
        state.currency = value;
        currencyLabel.textContent = btn.textContent;
        currencyMenu.querySelectorAll("button[data-currency]").forEach((b) => {
          b.setAttribute("aria-selected", String(b.dataset.currency === value));
        });
        paintPrices();
      }
      closeMenu();
    });

    document.addEventListener("click", (e) => {
      if (!currencySelect.contains(e.target)) closeMenu();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeMenu();
    });
  }
})();

/* ===================================================================
   FEATURE 2 — Bento-to-Accordion wrapper with state persistence and
   the Context Lock Constraint: the active bento index (hover on
   desktop / open panel on mobile) survives a breakpoint crossing in
   either direction, written from scratch with native CSS transitions
   only (no animation library, no component framework).
   =================================================================== */
(() => {
  const grid = document.getElementById("featureGrid");
  if (!grid) return;

  const cards = Array.from(grid.querySelectorAll(".feature-card"));
  const mobileQuery = window.matchMedia("(max-width: 860px)");

  let activeIndex = null;
  let isMobile = mobileQuery.matches;

  function setDesktopActive(index) {
    cards.forEach((card, i) => {
      card.classList.toggle("is-active", i === index);
    });
  }

  function setMobileOpen(index) {
    cards.forEach((card, i) => {
      const isOpen = i === index;
      card.classList.toggle("is-open", isOpen);
      const header = card.querySelector(".feature-card-header");
      if (header) header.setAttribute("aria-expanded", String(isOpen));

      // Swap the accordion glyph itself (chevron-down <-> chevron-up-solid)
      // rather than relying on rotation alone — exercises both chevron
      // assets from the provided SVG pack.
      const chevron = card.querySelector(".accordion-chevron");
      if (chevron) {
        chevron.style.setProperty(
          "--icon",
          `url('/assets/svg/${isOpen ? "chevron-up-solid" : "chevron-down"}.svg')`
        );
      }
    });
  }

  function applyActiveIndex() {
    if (activeIndex === null) return;
    if (isMobile) {
      setMobileOpen(activeIndex);
    } else {
      setDesktopActive(activeIndex);
    }
  }

  cards.forEach((card, index) => {
    const header = card.querySelector(".feature-card-header");

    // Desktop: hovering a bento node sets the active index context.
    card.addEventListener("mouseenter", () => {
      if (!isMobile) {
        activeIndex = index;
        setDesktopActive(activeIndex);
      }
    });

    // Mobile: tapping the header drives accordion open/close + index context.
    // Desktop: clicking is a no-op beyond the hover state already applied.
    if (header) {
      header.addEventListener("click", () => {
        if (!isMobile) return;
        const alreadyOpen = card.classList.contains("is-open");
        activeIndex = alreadyOpen ? null : index;
        setMobileOpen(activeIndex);
      });
    }
  });

  // Context Lock Constraint: on breakpoint crossing, transfer whatever
  // index was active in the previous layout mode to the new one.
  mobileQuery.addEventListener("change", (e) => {
    isMobile = e.matches;
    applyActiveIndex();
  });
})();

/* ===================================================================
   Testimonial carousel — native CSS transform transitions, no
   external carousel library.
   =================================================================== */
(() => {
  const track = document.getElementById("testimonialTrack");
  const dotsWrap = document.getElementById("testimonialDots");
  const prevBtn = document.getElementById("testimonialPrev");
  const nextBtn = document.getElementById("testimonialNext");
  if (!track || !dotsWrap) return;

  const slides = Array.from(track.children);
  let index = 0;

  slides.forEach((_, i) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.setAttribute("role", "tab");
    dot.setAttribute("aria-label", `Go to testimonial ${i + 1}`);
    dot.addEventListener("click", () => goTo(i));
    dotsWrap.appendChild(dot);
  });
  const dots = Array.from(dotsWrap.children);

  function render() {
    track.style.transform = `translateX(-${index * 100}%)`;
    dots.forEach((dot, i) => dot.setAttribute("aria-current", String(i === index)));
  }

  function goTo(i) {
    index = (i + slides.length) % slides.length;
    render();
  }

  prevBtn && prevBtn.addEventListener("click", () => goTo(index - 1));
  nextBtn && nextBtn.addEventListener("click", () => goTo(index + 1));

  render();
})();
