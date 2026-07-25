# Brion Enterprises landing-page demo

A dependency-free, static landing page and enquiry-flow demonstration that can run on GitHub Pages or any basic web host.

## What is included

- Responsive, accessible single-page site in plain HTML, CSS and JavaScript
- Four-step demo flow: name → phone → six-digit code → capital range → tailored call checklist
- Any six-digit number advances the demo
- No SMS is sent and no form data is transmitted or stored
- Apache security, privacy and caching headers for compatible shared hosts
- No framework, package manager, database, API or build step

## Local preview

Run any static server from the project folder:

```powershell
python -m http.server 8080
```

Then open `http://localhost:8080`. Enter any six-digit number at the code step.

## Publishing

Upload the files directly to GitHub Pages or to the document root of any static/shared host. No backend configuration is required.

## Content and compliance sign-off

The live Brion site currently states that Brion deploys proprietary capital, does not solicit or accept public funds, and does not provide advisory or portfolio-management services. This build preserves that position. The capital-range question demonstrates enquiry routing and a general conversation checklist.

Before connecting real data collection, the client or its compliance adviser should approve:

- the landing-page claims;
- the exact purpose of the introductory call;
- the consent and privacy wording;
- the capital-range routing;
- the final footer disclosure;
- the AP disclosure relating to Marwadi Shares and Finance Limited.

## Files

- `index.html` — page structure and booking dialog
- `styles.css` — all layouts, responsive rules and motion
- `script.js` — interactions, validation, demo code flow and tailored results
- `.htaccess` — optional Apache hardening and cache rules
