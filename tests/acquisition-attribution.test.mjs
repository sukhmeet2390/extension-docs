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
    contentOccurrences: [2, 1, 1],
  },
  {
    product: 'privacy-blur-whatsapp',
    article: 'hide-whatsapp-notifications-during-screen-share',
    content: 'hide-whatsapp-notifications-during-screen-share',
    campaign: 'privacy-blur-whatsapp_blog',
    storeId: 'ljenfgnidmhmjimiihhfobncapegfbal',
    storeCtaCount: 2,
    contentOccurrences: [1, 2, 1],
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

function attributionScripts(landingHtml) {
  return [...landingHtml.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(match => match[2].includes('chromewebstore.google.com/detail/') && match[2].includes('utm_content'));
}

function attributeNames(attributes) {
  return [...attributes.matchAll(/(?:^|[\s/])([^\s=/>]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/g)]
    .map(match => match[1].toLowerCase());
}

function forward(landingHtml, landingUrl, expectedStoreCtaCount) {
  const scripts = attributionScripts(landingHtml);
  assert.equal(scripts.length, 1, 'expected one attribution script on the built landing page');
  assert.equal(attributeNames(scripts[0][1]).some(name => name === 'src' || name === 'type'), false,
    'attribution must be a plain inline script');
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
      const selected = anchors.filter(anchor =>
        anchor.rawHref?.includes('chromewebstore.google.com/detail/'));
      assert.equal(selected.length, storeAnchors.length,
        'a store CTA will be skipped by the browser selector');
      return selected;
    },
  };
  runInNewContext(scripts[0][2], { document, window: { location }, URL, URLSearchParams });
  return storeAnchors.map(anchor => new URL(anchor.href));
}

test('rejects an attribution data block that the browser would not execute', () => {
  const html = builtPage('pinello');
  const script = attributionScripts(html)[0];
  assert.ok(script, 'expected the attribution script');
  for (const openingTag of ['<script type = "application/json">', '<script/type = "application/json">']) {
    const dataBlock = script[0].replace('<script>', openingTag);
    const changedHtml = html.replace(script[0], dataBlock);
    assert.throws(
      () => forward(changedHtml, `${origin}/pinello/`, cases[0].storeCtaCount),
      /plain inline script/,
    );
  }
});

test('rejects an external attribution script without a value', () => {
  const html = builtPage('pinello');
  const script = attributionScripts(html)[0];
  assert.ok(script, 'expected the attribution script');
  for (const openingTag of ['<script src>', '<script src/>', '<script/src>']) {
    const externalScript = script[0].replace('<script>', openingTag);
    const changedHtml = html.replace(script[0], externalScript);
    assert.throws(
      () => forward(changedHtml, `${origin}/pinello/`, cases[0].storeCtaCount),
      /plain inline script/,
    );
  }
});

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

test('rejects a store CTA that the browser selector skips', () => {
  const html = builtPage('pinello');
  const target = parseAnchors(html, `${origin}/pinello/`).filter(isStoreAnchor)[2];
  assert.ok(target, 'expected a third store CTA');
  const upperCaseHref = target.rawHref.replace('chromewebstore.google.com', 'CHROMEWEBSTORE.GOOGLE.COM');
  const changedAnchor = target.raw.replace(target.rawHref, upperCaseHref);
  const changedHtml = html.slice(0, target.index) + changedAnchor
    + html.slice(target.index + target.raw.length);
  assert.throws(
    () => forward(changedHtml, `${origin}/pinello/`, cases[0].storeCtaCount),
    /skipped by the browser selector/,
  );
});

test('rejects an attribution script placed before the store CTAs', () => {
  const html = builtPage('pinello');
  const script = attributionScripts(html)[0];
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
    const expectedContents = [
      example.content,
      `${example.content}-cta`,
      `${example.content}-related`,
    ];
    const contentCounts = new Map(expectedContents.map(content => [content, 0]));
    for (const href of relevantLinks) {
      const content = new URL(href).searchParams.get('utm_content');
      if (contentCounts.has(content)) {
        contentCounts.set(content, contentCounts.get(content) + 1);
      }
    }
    assert.deepEqual(
      [...contentCounts.values()],
      example.contentOccurrences,
      'expected every tagged article-to-product occurrence',
    );
    const distinctLinks = [...new Map(relevantLinks.map(href => [href, href])).values()];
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
