import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const origin = 'https://amrita-labs.com';

const cases = [
  {
    product: 'pinello',
    article: 'free-pinterest-chrome-extensions-creators',
    content: 'free-pinterest-chrome-extensions-creators',
    campaign: 'pinello_blog',
    storeId: 'kmelegdnljikegoemigfgnpcbllmkije',
    storeCtaCount: 6,
  },
  {
    product: 'privacy-blur-whatsapp',
    article: 'hide-whatsapp-notifications-during-screen-share',
    content: 'hide-whatsapp-notifications-during-screen-share',
    campaign: 'privacy-blur-whatsapp_blog',
    storeId: 'ljenfgnidmhmjimiihhfobncapegfbal',
    storeCtaCount: 2,
  },
];

function builtPage(path) {
  return readFileSync(`dist/${path}/index.html`, 'utf8');
}

function links(html, base) {
  return [...html.matchAll(/<a\b[^>]*\shref=(["'])(.*?)\1/gi)]
    .map(match => new URL(match[2].replaceAll('&amp;', '&'), base).href);
}

test('store links with an existing source retain their original attribution', () => {
  const taggedStore = 'https://chromewebstore.google.com/detail/example/kmelegdnljikegoemigfgnpcbllmkije?utm_source=partner&utm_campaign=original';
  const html = builtPage('pinello').replace('</footer>', `<a href="${taggedStore}">Example</a></footer>`);
  const result = forward(html, `${origin}/pinello/?utm_source=amrita-labs&utm_campaign=other`, 7);
  assert.equal(result.at(-1).href, taggedStore);
});

function parseAnchors(landingHtml, landingUrl) {
  return [...landingHtml.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)]
    .map(match => {
      const href = match[1].match(/\shref=(["'])(.*?)\1/i);
      return {
        href: href ? new URL(href[2].replaceAll('&amp;', '&'), landingUrl).href : null,
        rawHref: href?.[2],
        raw: match[0],
        label: match[2].replace(/<[^>]*>/g, ' '),
        index: match.index,
      };
    });
}

function isStoreAnchor(anchor) {
  if (!anchor.href) return false;
  const url = new URL(anchor.href);
  return url.origin === 'https://chromewebstore.google.com' && url.pathname.startsWith('/detail/');
}

function forward(landingHtml, landingUrl, expectedStoreCtaCount) {
  const scripts = [...landingHtml.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
    .filter(match => match[1].includes('chromewebstore.google.com/detail/') && match[1].includes('utm_content'));
  assert.equal(scripts.length, 1, 'expected one attribution script on the built landing page');
  const anchors = parseAnchors(landingHtml, landingUrl);
  const storeAnchors = anchors.filter(isStoreAnchor);
  assert.equal(storeAnchors.length, expectedStoreCtaCount,
    'a store CTA is missing or points outside the Chrome Web Store');
  for (const anchor of storeAnchors) {
    assert.ok(anchor.href?.includes('chromewebstore.google.com/detail/'), 'store CTA has an invalid destination');
    assert.ok(anchor.index < scripts[0].index, 'store CTA appears after the attribution script');
  }
  const location = new URL(landingUrl);
  const document = {
    querySelectorAll(selector) {
      assert.equal(selector, 'a[href*="chromewebstore.google.com/detail/"]');
      return storeAnchors;
    },
  };
  runInNewContext(scripts[0][1], { document, window: { location }, URL, URLSearchParams });
  return storeAnchors.map(anchor => new URL(anchor.href));
}

test('rejects a differently labelled store CTA that does not point to the store', () => {
  const html = builtPage('pinello');
  const storeAnchors = parseAnchors(html, `${origin}/pinello/`).filter(isStoreAnchor);
  const target = storeAnchors[2];
  assert.ok(target, 'expected a third store CTA');
  assert.doesNotMatch(target.label, /chrome web store/i);
  const brokenAnchor = target.raw.replace(target.rawHref, 'https://example.com/');
  const brokenHtml = html.slice(0, target.index) + brokenAnchor
    + html.slice(target.index + target.raw.length);
  assert.throws(
    () => forward(brokenHtml, `${origin}/pinello/`, cases[0].storeCtaCount),
    /store CTA is missing or points outside the Chrome Web Store/,
  );
});

test('rejects an attribution script placed before the store CTAs', () => {
  const html = builtPage('pinello');
  const script = [...html.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/gi)]
    .find(match => match[0].includes('chromewebstore.google.com/detail/') && match[0].includes('utm_content'));
  assert.ok(script, 'expected the attribution script');
  const moved = html.replace(script[0], '').replace('</head>', `${script[0]}</head>`);
  assert.throws(
    () => forward(moved, `${origin}/pinello/`, cases[0].storeCtaCount),
    /after the attribution script/,
  );
});

for (const example of cases) {
  test(`${example.product}: every distinct article tag reaches the correct store links`, () => {
    const articleUrl = `${origin}/blog/${example.article}/`;
    const articleLinks = links(builtPage(`blog/${example.article}`), articleUrl);
    const relevantLinks = articleLinks.filter(href => {
      const url = new URL(href);
      return url.origin === origin && url.pathname === `/${example.product}/`
        && url.searchParams.has('utm_content');
    });
    assert.ok(relevantLinks.length >= 3, 'expected body, CTA, and related article links');
    const distinctLinks = [...new Map(relevantLinks.map(href => [href, href])).values()];
    const expectedContents = [
      example.content,
      `${example.content}-cta`,
      `${example.content}-related`,
    ];
    assert.deepEqual(
      distinctLinks.map(href => new URL(href).searchParams.get('utm_content')).sort(),
      expectedContents.toSorted(),
      'expected every distinct tagged article-to-product link',
    );

    for (const landingUrl of distinctLinks) {
      const landing = new URL(landingUrl);
      assert.equal(landing.searchParams.get('utm_source'), 'amrita-labs');
      assert.equal(landing.searchParams.get('utm_medium'), 'owned-content');
      assert.equal(landing.searchParams.get('utm_campaign'), example.campaign);
      for (const url of forward(builtPage(example.product), landingUrl, example.storeCtaCount)) {
        assert.equal(url.origin, 'https://chromewebstore.google.com');
        assert.equal(url.pathname.split('/').pop(), example.storeId);
        assert.equal(url.searchParams.get('utm_source'), 'amrita-labs');
        assert.equal(url.searchParams.get('utm_medium'), 'owned-content');
        assert.equal(
          url.searchParams.get('utm_campaign'),
          `${example.campaign}__${landing.searchParams.get('utm_content')}`,
        );
        assert.equal(url.searchParams.has('utm_content'), false);
      }
    }
  });

  test(`${example.product}: an untagged landing visit uses website attribution`, () => {
    for (const url of forward(
      builtPage(example.product),
      `${origin}/${example.product}/`,
      example.storeCtaCount,
    )) {
      assert.equal(url.pathname.split('/').pop(), example.storeId);
      assert.equal(url.searchParams.get('utm_source'), 'amrita-labs');
      assert.equal(url.searchParams.get('utm_medium'), 'website');
      assert.equal(url.searchParams.get('utm_campaign'), example.product);
    }
  });
}
