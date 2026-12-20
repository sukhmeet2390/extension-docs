import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const origin = 'https://amrita-labs.com';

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
  const result = forward(html, `${origin}/pinello/?utm_source=amrita-labs&utm_campaign=other`);
  assert.equal(result.at(-1).href, taggedStore);
});

function forward(landingHtml, landingUrl) {
  const scripts = [...landingHtml.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
    .filter(match => match[1].includes('chromewebstore.google.com/detail/') && match[1].includes('utm_content'));
  assert.equal(scripts.length, 1, 'expected one attribution script on the built landing page');
  const anchors = [...landingHtml.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)]
    .map(match => {
      const href = match[1].match(/\shref=(["'])(.*?)\1/i);
      return {
        href: href ? new URL(href[2].replaceAll('&amp;', '&'), landingUrl).href : null,
        label: match[2].replace(/<[^>]*>/g, ' '),
        index: match.index,
      };
    });
  const labelled = anchors.filter(anchor => /chrome web store/i.test(anchor.label));
  assert.ok(labelled.length >= 2, 'expected both Chrome Web Store CTAs');
  const storeAnchors = anchors.filter(anchor =>
    /chrome web store/i.test(anchor.label) || anchor.href?.includes('chromewebstore.google.com/detail/'));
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

test('rejects a store CTA that does not point to the store', () => {
  const html = builtPage('pinello').replace(
    /(<a\b[^>]*\shref=)(["'])[^"']*\2([^>]*>\s*Install on Chrome Web Store)/i,
    '$1"https://example.com/"$3',
  );
  assert.throws(() => forward(html, `${origin}/pinello/`), /invalid destination/);
});

test('rejects an attribution script placed before the store CTAs', () => {
  const html = builtPage('pinello');
  const script = [...html.matchAll(/<script\b[^>]*>[\s\S]*?<\/script>/gi)]
    .find(match => match[0].includes('chromewebstore.google.com/detail/') && match[0].includes('utm_content'));
  assert.ok(script, 'expected the attribution script');
  const moved = html.replace(script[0], '').replace('</head>', `${script[0]}</head>`);
  assert.throws(() => forward(moved, `${origin}/pinello/`), /after the attribution script/);
});

const cases = [
  {
    product: 'pinello',
    article: 'free-pinterest-chrome-extensions-creators',
    content: 'free-pinterest-chrome-extensions-creators',
    campaign: 'pinello_blog',
    storeId: 'kmelegdnljikegoemigfgnpcbllmkije',
  },
  {
    product: 'privacy-blur-whatsapp',
    article: 'hide-whatsapp-notifications-during-screen-share',
    content: 'hide-whatsapp-notifications-during-screen-share',
    campaign: 'privacy-blur-whatsapp_blog',
    storeId: 'ljenfgnidmhmjimiihhfobncapegfbal',
  },
];

for (const example of cases) {
  test(`${example.product}: published article tags reach the correct store links`, () => {
    const articleUrl = `${origin}/blog/${example.article}/`;
    const articleLinks = links(builtPage(`blog/${example.article}`), articleUrl);
    const landingUrl = articleLinks.find(href => {
      const url = new URL(href);
      return url.origin === origin && url.pathname === `/${example.product}/`
        && url.searchParams.get('utm_source') === 'amrita-labs'
        && url.searchParams.get('utm_medium') === 'owned-content'
        && url.searchParams.get('utm_campaign') === example.campaign
        && url.searchParams.get('utm_content') === example.content;
    });
    assert.ok(landingUrl, 'expected the actual tagged article link to the canonical landing page');

    for (const url of forward(builtPage(example.product), landingUrl)) {
      assert.equal(url.origin, 'https://chromewebstore.google.com');
      assert.equal(url.pathname.split('/').pop(), example.storeId);
      assert.equal(url.searchParams.get('utm_source'), 'amrita-labs');
      assert.equal(url.searchParams.get('utm_medium'), 'owned-content');
      assert.equal(url.searchParams.get('utm_campaign'), `${example.campaign}__${example.content}`);
      assert.equal(url.searchParams.has('utm_content'), false);
    }
  });

  test(`${example.product}: an untagged landing visit uses website attribution`, () => {
    for (const url of forward(builtPage(example.product), `${origin}/${example.product}/`)) {
      assert.equal(url.pathname.split('/').pop(), example.storeId);
      assert.equal(url.searchParams.get('utm_source'), 'amrita-labs');
      assert.equal(url.searchParams.get('utm_medium'), 'website');
      assert.equal(url.searchParams.get('utm_campaign'), example.product);
    }
  });
}
