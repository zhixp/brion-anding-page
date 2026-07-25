(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const header = $("[data-header]");
  const menuButton = $("[data-menu-button]");
  const navigation = $("[data-nav]");
  const booking = $("[data-booking]");
  const bookingForm = $("[data-booking-form]");
  const progressLabel = $("[data-progress-label]");
  const progressName = $("[data-progress-name]");
  const progressBar = $("[data-progress-bar]");
  const previewNote = $("[data-preview-note]");
  const firstField = $('input[name="name"]', bookingForm);
  let currentStep = 1;
  let lastFocusedElement = null;
  let codeStepComplete = false;

  const stepMeta = {
    1: ["About you", "25%"],
    2: ["Mobile number", "50%"],
    3: ["Capital range", "75%"],
    4: ["Your checklist", "100%"],
    success: ["Complete", "100%"]
  };

  const resultContent = {
    "below-50l": {
      title: "Start with the foundations.",
      summary: "At this stage, clarity on liquidity, goals and time horizon matters more than adding complexity.",
      list: [
        "Your primary financial objective",
        "A realistic investment horizon",
        "The emergency liquidity you want to preserve"
      ]
    },
    "50l-2cr": {
      title: "Review the whole allocation.",
      summary: "This range benefits from looking beyond individual products and checking how the complete allocation works together.",
      list: [
        "Your current asset allocation",
        "Near-term cash and liquidity needs",
        "Where you may be unintentionally concentrated"
      ]
    },
    "2cr-5cr": {
      title: "Plan across opportunity sets.",
      summary: "A larger capital base makes liquidity tiers, concentration and access to less-liquid opportunities more relevant.",
      list: [
        "Your liquid versus long-term capital split",
        "Concentrated business, equity or property exposure",
        "The role, if any, of private market opportunities"
      ]
    },
    "5cr-plus": {
      title: "Think at a portfolio-system level.",
      summary: "At this scale, governance, liquidity and risk ownership are as important as selecting opportunities.",
      list: [
        "Your family or entity-level capital structure",
        "Liquidity, concentration and succession priorities",
        "How decisions are made and reviewed today"
      ]
    }
  };

  const showError = (name, message = "") => {
    const output = $(`[data-error-for="${name}"]`, bookingForm);
    if (output) output.textContent = message;
  };

  const setButtonLoading = (button, loading, label) => {
    if (!button) return;
    if (loading) {
      button.dataset.originalLabel = button.innerHTML;
      button.textContent = label;
      button.disabled = true;
    } else {
      button.innerHTML = button.dataset.originalLabel || button.innerHTML;
      button.disabled = false;
    }
  };

  const updateProgress = (step) => {
    const meta = stepMeta[step];
    progressLabel.textContent = step === "success" ? "Complete" : `Step ${step} of 4`;
    progressName.textContent = meta[0];
    progressBar.style.width = meta[1];
  };

  const showStep = (step) => {
    currentStep = step;
    $$(".form-step", bookingForm).forEach((panel) => {
      panel.classList.toggle("is-active", panel.dataset.step === String(step));
    });
    updateProgress(step);
    const active = $(`.form-step[data-step="${step}"]`, bookingForm);
    const focusable = $("input:not([type=hidden]), button:not([disabled])", active);
    window.setTimeout(() => focusable?.focus(), 90);
  };

  const resetBooking = () => {
    bookingForm.reset();
    codeStepComplete = false;
    showStep(1);
    $("[data-phone-panel]").hidden = false;
    $("[data-code-panel]").hidden = true;
    $("[data-show-result]").disabled = true;
    $("[data-form-status]").textContent = "";
    $$("[data-error-for]", bookingForm).forEach((node) => { node.textContent = ""; });
  };

  const openBooking = () => {
    lastFocusedElement = document.activeElement;
    booking.removeAttribute("inert");
    booking.classList.add("is-open");
    booking.setAttribute("aria-hidden", "false");
    document.body.classList.add("booking-open");
    window.setTimeout(() => firstField.focus(), 120);
  };

  const closeBooking = () => {
    booking.classList.remove("is-open");
    booking.setAttribute("aria-hidden", "true");
    booking.setAttribute("inert", "");
    document.body.classList.remove("booking-open");
    lastFocusedElement?.focus();
    window.setTimeout(resetBooking, 300);
  };

  const showCodeStep = async () => {
    const phoneInput = $('input[name="phone"]', bookingForm);
    const phone = phoneInput.value.replace(/\D/g, "");
    const consent = $('input[name="consent"]', bookingForm).checked;
    const button = $("[data-show-code]");
    let valid = true;

    showError("phone");
    showError("consent");

    if (!/^[6-9]\d{9}$/.test(phone)) {
      showError("phone", "Enter a valid 10-digit Indian mobile number.");
      valid = false;
    }
    if (!consent) {
      showError("consent", "Please confirm that we may contact you about this enquiry.");
      valid = false;
    }
    if (!valid) return;

    codeStepComplete = false;
    setButtonLoading(button, true, "Opening demo step…");
    await new Promise((resolve) => window.setTimeout(resolve, 250));
    $("[data-phone-display]").textContent = `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`;
    $("[data-phone-panel]").hidden = true;
    $("[data-code-panel]").hidden = false;
    previewNote.hidden = false;
    $('input[name="code"]', bookingForm).focus();
    setButtonLoading(button, false);
  };

  const continueFromCode = async () => {
    const code = $('input[name="code"]', bookingForm).value.replace(/\D/g, "");
    const button = $("[data-continue-code]");
    showError("code");

    if (!/^\d{6}$/.test(code)) {
      showError("code", "Enter any six-digit number to continue the demo.");
      return;
    }

    setButtonLoading(button, true, "Continuing…");
    await new Promise((resolve) => window.setTimeout(resolve, 300));
    codeStepComplete = true;
    showStep(3);
    setButtonLoading(button, false);
  };

  const completeDemo = async (event) => {
    event.preventDefault();
    const submitButton = $("[data-complete-demo]");
    const status = $("[data-form-status]");
    const name = $('input[name="name"]', bookingForm).value.trim();
    const range = $('input[name="investmentRange"]:checked', bookingForm)?.value;

    status.textContent = "";
    if (!codeStepComplete || !range) {
      status.textContent = "Please complete the demo steps first.";
      return;
    }

    setButtonLoading(submitButton, true, "Completing demo…");
    await new Promise((resolve) => window.setTimeout(resolve, 650));
    $("[data-success-name]").textContent = name.split(/\s+/)[0];
    showStep("success");
    setButtonLoading(submitButton, false);
  };

  $$("[data-open-booking]").forEach((button) => button.addEventListener("click", openBooking));
  $$("[data-close-booking]").forEach((button) => button.addEventListener("click", closeBooking));

  $("[data-next-name]").addEventListener("click", () => {
    const name = $('input[name="name"]', bookingForm).value.trim();
    showError("name");
    if (name.length < 2 || !/[A-Za-z]/.test(name)) {
      showError("name", "Enter your full name.");
      return;
    }
    showStep(2);
  });

  firstField.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      $("[data-next-name]").click();
    }
  });

  $('input[name="phone"]', bookingForm).addEventListener("input", (event) => {
    event.target.value = event.target.value.replace(/\D/g, "").slice(0, 10);
  });

  $('input[name="code"]', bookingForm).addEventListener("input", (event) => {
    event.target.value = event.target.value.replace(/\D/g, "").slice(0, 6);
    if (event.target.value.length === 6) showError("code");
  });

  $("[data-show-code]").addEventListener("click", showCodeStep);
  $("[data-continue-code]").addEventListener("click", continueFromCode);
  $("[data-edit-phone]").addEventListener("click", () => {
    $("[data-phone-panel]").hidden = false;
    $("[data-code-panel]").hidden = true;
    $('input[name="phone"]', bookingForm).focus();
  });

  $$("[data-previous]", bookingForm).forEach((button) => {
    button.addEventListener("click", () => {
      if (currentStep === 4) showStep(3);
      else if (currentStep === 3) showStep(2);
      else showStep(1);
    });
  });

  $$('input[name="investmentRange"]', bookingForm).forEach((radio) => {
    radio.addEventListener("change", () => {
      $("[data-show-result]").disabled = false;
      showError("investmentRange");
    });
  });

  $("[data-show-result]").addEventListener("click", () => {
    const selected = $('input[name="investmentRange"]:checked', bookingForm)?.value;
    if (!selected) {
      showError("investmentRange", "Choose the range closest to what you are exploring.");
      return;
    }
    const content = resultContent[selected];
    $("[data-result-title]").textContent = content.title;
    $("[data-result-summary]").textContent = content.summary;
    $("[data-result-list]").innerHTML = content.list.map((item) => `<li>${item}</li>`).join("");
    showStep(4);
  });

  bookingForm.addEventListener("submit", completeDemo);

  booking.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeBooking();
    if (event.key !== "Tab") return;
    const focusable = $$('button:not([disabled]), a[href], input:not([disabled])', booking).filter((element) => element.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  $$("[data-accordion] .accordion-item > button").forEach((button) => {
    button.addEventListener("click", () => {
      const expanded = button.getAttribute("aria-expanded") === "true";
      button.setAttribute("aria-expanded", String(!expanded));
      button.nextElementSibling.hidden = expanded;
    });
  });

  menuButton.addEventListener("click", () => {
    const open = menuButton.getAttribute("aria-expanded") === "true";
    menuButton.setAttribute("aria-expanded", String(!open));
    navigation.classList.toggle("is-open", !open);
    document.body.classList.toggle("booking-open", !open);
  });

  $$("a", navigation).forEach((link) => {
    link.addEventListener("click", () => {
      menuButton.setAttribute("aria-expanded", "false");
      navigation.classList.remove("is-open");
      document.body.classList.remove("booking-open");
    });
  });

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: .12 });

  $$(".reveal").forEach((element) => revealObserver.observe(element));

  const updateHeader = () => header.classList.toggle("is-scrolled", window.scrollY > 16);
  window.addEventListener("scroll", updateHeader, { passive: true });
  updateHeader();

  $("[data-year]").textContent = new Date().getFullYear();
})();
