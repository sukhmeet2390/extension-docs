# Local acquisition link check

Run from the repository root after installing the locked dependencies:

```sh
npm run build
node --test tests/acquisition-attribution.test.mjs
```

The test reads built blog and product pages, takes every distinct tagged body, CTA,
and related-product link for the Pinello and WhatsApp articles, and executes the
built landing page's forwarding script against its store links. It checks every
store destination, extension ID, source, medium, and `campaign__content` value,
plus untagged landing-page defaults. It also keeps a structural count of store CTAs
so a broken destination cannot disappear from validation merely because its label
does not mention the Chrome Web Store, and checks that the forwarding script runs
after the CTAs. It does not click the store links, use analytics, or make network
requests.

This is a local simulated-DOM check, not an actual browser or Chrome Web Store
integration test. For a release check, inspect the rendered link in a private
browser session before visiting the store; confirm consent and analytics settings
separately. Forwarded URL parameters alone do not prove a store visit, install,
activation, attribution in GA4, or payment.
