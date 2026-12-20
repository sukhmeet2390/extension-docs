# Local acquisition link check

Run from the repository root after installing the locked dependencies:

```sh
npm run build
node --test tests/acquisition-attribution.test.mjs
```

The test reads built blog and product pages, takes one existing tagged article link
for Pinello and one for WhatsApp, and executes the built landing page's forwarding
script against its store links. It checks the destination extension ID, source,
medium, and `campaign__content` value, plus untagged landing-page defaults. It
does not click the store links, use analytics, or make network requests.

This is a local simulated-DOM check, not an actual browser or Chrome Web Store
integration test. For a release check, inspect the rendered link in a private
browser session before visiting the store; confirm consent and analytics settings
separately. Forwarded URL parameters alone do not prove a store visit, install,
activation, attribution in GA4, or payment.
