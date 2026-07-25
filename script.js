(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const isPreview = ["localhost", "127.0.0.1", ""].includes(window.location.hostname) || window.location.protocol === "file:";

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
  let resendTimerId = null;
  let verified = false;

  const stepMeta = {
    1: ["About you", "25%"],
    2: ["Verify number", "50%"],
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

  const postJson = async (url, payload) => {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Requested-With": "XMLHttpRequest" },
      credentials: "same-origin",
      body: JSON.stringify(payload)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.ok) {
      throw new Error(data.message || "Something went wrong. Please try again.");
    }
    return data;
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
    verified = false;
    showStep(1);
    $("[data-phone-panel]").hidden = false;
    $("[data-otp-panel]").hidden = true;
    $("[data-show-result]").disabled = true;
    $("[data-form-status]").textContent = "";
    $$("[data-error-for]", bookingForm).forEach((node) => { node.textContent = ""; });
    if (resendTimerId) window.clearInterval(resendTimerId);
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

  const startResendTimer = () => {
    if (resendTimerId) window.clearInterval(resendTimerId);
    const resendButton = $("[data-resend-otp]");
    const timerOutput = $("[data-resend-timer]");
    let remaining = 30;
    resendButton.disabled = true;
    resendButton.innerHTML = `Resend code in <span data-resend-timer>${remaining}</span>s`;
    resendTimerId = window.setInterval(() => {
      remaining -= 1;
      const currentOutput = $("[data-resend-timer]");
      if (currentOutput) currentOutput.textContent = remaining;
      if (remaining <= 0) {
        window.clearInterval(resendTimerId);
        resendButton.disabled = false;
        resendButton.textContent = "Resend OTP";
      }
    }, 1000);
  };

  const sendOtp = async () => {
    const name = $('input[name="name"]', bookingForm).value.trim();
    const phoneInput = $('input[name="phone"]', bookingForm);
    const phone = phoneInput.value.replace(/\D/g, "");
    const consent = $('input[name="consent"]', bookingForm).checked;
    const button = $("[data-send-otp]");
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

    verified = false;
    setButtonLoading(button, true, "Sending code…");
    try {
      if (!isPreview) {
        await postJson("api/send-otp.php", { name, phone, consent: true });
      }
      $("[data-phone-display]").textContent = `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`;
      $("[data-phone-panel]").hidden = true;
      $("[data-otp-panel]").hidden = false;
      previewNote.hidden = !isPreview;
      $('input[name="otp"]', bookingForm).focus();
      startResendTimer();
    } catch (error) {
      showError("phone", error.message);
    } finally {
      setButtonLoading(button, false);
    }
  };

  const verifyOtp = async () => {
    const otp = $('input[name="otp"]', bookingForm).value.replace(/\D/g, "");
    const phone = $('input[name="phone"]', bookingForm).value.replace(/\D/g, "");
    const button = $("[data-verify-otp]");
    showError("otp");

    if (!/^\d{4,6}$/.test(otp)) {
      showError("otp", "Enter the OTP sent to your number.");
      return;
    }

    setButtonLoading(button, true, "Verifying…");
    try {
      if (isPreview) {
        await new Promise((resolve) => window.setTimeout(resolve, 450));
        if (otp !== "123456") throw new Error("For this local preview, use 123456.");
      } else {
        await postJson("api/verify-otp.php", { phone, otp });
      }
      verified = true;
      showStep(3);
    } catch (error) {
      showError("otp", error.message);
    } finally {
      setButtonLoading(button, false);
    }
  };

  const submitLead = async (event) => {
    event.preventDefault();
    const submitButton = $("[data-submit-lead]");
    const status = $("[data-form-status]");
    const name = $('input[name="name"]', bookingForm).value.trim();
    const phone = $('input[name="phone"]', bookingForm).value.replace(/\D/g, "");
    const range = $('input[name="investmentRange"]:checked', bookingForm)?.value;

    status.textContent = "";
    if (!verified || !range) {
      status.textContent = "Please complete the verification steps first.";
      return;
    }

    setButtonLoading(submitButton, true, "Submitting…");
    try {
      if (!isPreview) {
        await postJson("api/submit-lead.php", {
          name,
          phone,
          investmentRange: range,
          consent: true,
          source: window.location.href
        });
      } else {
        await new Promise((resolve) => window.setTimeout(resolve, 650));
      }
      $("[data-success-name]").textContent = name.split(/\s+/)[0];
      showStep("success");
    } catch (error) {
      status.textContent = error.message;
    } finally {
      setButtonLoading(submitButton, false);
    }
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

  $('input[name="otp"]', bookingForm).addEventListener("input", (event) => {
    event.target.value = event.target.value.replace(/\D/g, "").slice(0, 6);
    if (event.target.value.length === 6) showError("otp");
  });

  $("[data-send-otp]").addEventListener("click", sendOtp);
  $("[data-verify-otp]").addEventListener("click", verifyOtp);
  $("[data-edit-phone]").addEventListener("click", () => {
    $("[data-phone-panel]").hidden = false;
    $("[data-otp-panel]").hidden = true;
    $('input[name="phone"]', bookingForm).focus();
  });
  $("[data-resend-otp]").addEventListener("click", sendOtp);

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

  bookingForm.addEventListener("submit", submitLead);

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
