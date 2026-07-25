# Brion Enterprises landing page

A dependency-free landing page and verified enquiry funnel designed for light Apache/PHP shared hosting.

## What is included

- Responsive, accessible single-page site in plain HTML, CSS and JavaScript
- Four-step enquiry flow: name → phone/OTP → capital range → tailored call checklist
- Local preview mode with OTP `123456`
- Server-side MSG91 OTP send and verification
- Server-side lead delivery through PHP `mail()` and/or an optional webhook
- Apache security, privacy and caching headers
- No framework, package manager, database or build step

## Local preview

Run any static server from the project folder:

```powershell
python -m http.server 8080
```

Then open `http://localhost:8080`. Localhost automatically uses preview mode; no SMS is sent, and the OTP is `123456`.

## Shared-hosting setup

1. Confirm the host runs PHP 8.1+ with cURL, sessions and `mail()` enabled.
2. Copy `api/config.example.php` to `api/config.php`.
3. Add a long random `app_secret`.
4. Add the MSG91 auth key and the approved OTP template ID.
5. Confirm `allowed_host`, the lead recipient and a same-domain `from` address.
6. Optionally add a CRM/Sheets automation URL under `webhook_url`.
7. Upload the entire project to the site document root.
8. Confirm HTTPS is active before accepting real enquiries.
9. Test a real OTP, an invalid OTP, resend throttling, mail/webhook delivery and the mobile layout.

For Indian SMS delivery, the client must complete the provider's current KYC, sender-ID/template and DLT requirements. Credentials stay only in `api/config.php`; never put them in `script.js`.

## Content and compliance sign-off

The live Brion site currently states that Brion deploys proprietary capital, does not solicit or accept public funds, and does not provide advisory or portfolio-management services. This build preserves that position. The capital-range question is framed only as enquiry routing and a general conversation checklist.

Before production, the client or its compliance adviser should approve:

- the landing-page claims;
- the exact purpose of the introductory call;
- the consent and privacy wording;
- the capital-range routing;
- the final footer disclosure;
- the AP disclosure relating to Marwadi Shares and Finance Limited.

## Files

- `index.html` — page structure and booking dialog
- `styles.css` — all layouts, responsive rules and motion
- `script.js` — interactions, validation, OTP flow and tailored results
- `api/send-otp.php` — OTP request through MSG91
- `api/verify-otp.php` — OTP verification through MSG91
- `api/submit-lead.php` — verified lead notification
- `api/config.example.php` — production configuration template
- `.htaccess` — Apache hardening and cache rules
