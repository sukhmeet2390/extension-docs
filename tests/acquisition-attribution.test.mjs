import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { parse } from 'parse5';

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

function elements(html, tagName) {
  const document = parse(html, { sourceCodeLocationInfo: true });
  const found = [];
  function visit(node) {
    if (node.tagName === tagName) found.push(node);
    for (const child of node.childNodes ?? []) visit(child);
  }
  visit(document);
  return found;
}

function textContent(node) {
  if (node.nodeName === '#text') return node.value;
  return (node.childNodes ?? []).map(textContent).join(' ');
}

function links(html, base) {
  return elements(html, 'a')
    .map(anchor => anchor.attrs.find(attribute => attribute.name === 'href')?.value)
    .filter(Boolean)
    .map(href => new URL(href, base).href);
}

test('store links with an existing source retain their original attribution', () => {
  const taggedStore = 'https://chromewebstore.google.com/detail/example/kmelegdnljikegoemigfgnpcbllmkije?utm_source=partner&utm_campaign=original';
  const html = builtPage('pinello').replace('</footer>', `<a href="${taggedStore}">Example</a></footer>`);
  const result = forward(html, `${origin}/pinello/?utm_source=amrita-labs&utm_campaign=other`, 7);
  assert.equal(result.at(-1).href, taggedStore);
});

function parseAnchors(landingHtml, landingUrl) {
  return elements(landingHtml, 'a')
    .map(anchor => {
      const { startOffset, endOffset } = anchor.sourceCodeLocation;
      const raw = landingHtml.slice(startOffset, endOffset);
      const rawHref = raw.match(/\shref=(["'])(.*?)\1/i)?.[2];
      return {
        href: rawHref ? new URL(rawHref.replaceAll('&amp;', '&'), landingUrl).href : null,
        rawHref,
        raw,
        label: textContent(anchor),
        index: startOffset,
      };
    });
}

function isStoreAnchor(anchor) {
  if (!anchor.href) return false;
  const url = new URL(anchor.href);
  return url.origin === 'https://chromewebstore.google.com' && url.pathname.startsWith('/detail/');
}

function attributionScripts(landingHtml) {
  return elements(landingHtml, 'script')
    .map(script => ({
      attrs: script.attrs.map(attribute => attribute.name.toLowerCase()),
      body: textContent(script),
      index: script.sourceCodeLocation.startOffset,
      raw: landingHtml.slice(
        script.sourceCodeLocation.startOffset,
        script.sourceCodeLocation.endOffset,
      ),
    }))
    .filter(script =>
      script.body.includes('chromewebstore.google.com/detail/')
      && script.body.includes('utm_content'));
}

function forward(landingHtml, landingUrl, expectedStoreCtaCount) {
  const scripts = attributionScripts(landingHtml);
  assert.equal(scripts.length, 1, 'expected one attribution script on the built landing page');
  assert.equal(scripts[0].attrs.some(name => name === 'src' || name === 'type'), false,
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
  runInNewContext(scripts[0].body, { document, window: { location }, URL, URLSearchParams });
  return storeAnchors.map(anchor => {
    const url = new URL(anchor.href);
    assert.equal(url.origin, 'https://chromewebstore.google.com');
    assert.ok(url.pathname.startsWith('/detail/'), 'rewritten URL lost the store listing destination');
    return url;
  });
}

test('ignores attribution markup in comments and templates', () => {
  const html = builtPage('pinello');
  const script = attributionScripts(html)[0];
  const extraStore = 'https://chromewebstore.google.com/detail/ignored/example';
  const inactiveMarkup = `<!--${script.raw}--><template>${script.raw}<a href="${extraStore}">Ignored</a></template>`;
  const changedHtml = html.replace('</body>', `${inactiveMarkup}</body>`);
  assert.equal(forward(changedHtml, `${origin}/pinello/`, cases[0].storeCtaCount).length,
    cases[0].storeCtaCount);
});

test('rejects an attribution data block that the browser would not execute', () => {
  const html = builtPage('pinello');
  const script = attributionScripts(html)[0];
  assert.ok(script, 'expected the attribution script');
  for (const openingTag of ['<script type = "application/json">', '<script/type = "application/json">']) {
    const dataBlock = script.raw.replace('<script>', openingTag);
    const changedHtml = html.replace(script.raw, dataBlock);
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
    const externalScript = script.raw.replace('<script>', openingTag);
    const changedHtml = html.replace(script.raw, externalScript);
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
  const moved = html.replace(script.raw, '').replace('</head>', `${script.raw}</head>`);
  assert.throws(
    () => forward(moved, `${origin}/pinello/`, cases[0].storeCtaCount),
    /after the attribution script/,
  );
});

test('rejects a rewrite that drops the Chrome Web Store detail route', () => {
  const html = builtPage('pinello');
  const script = attributionScripts(html)[0];
  const badRewrite = `
document.querySelectorAll('a[href*="chromewebstore.google.com/detail/"]').forEach(link => {
  const url = new URL(link.href);
  url.pathname = '/' + url.pathname.split('/').at(-1);
  link.href = url.href;
});
`;
  const changedScript = script.raw.replace('</script>', `${badRewrite}</script>`);
  const changedHtml = html.replace(script.raw, changedScript);
  assert.throws(
    () => forward(changedHtml, `${origin}/pinello/`, cases[0].storeCtaCount),
    /store listing destination/,
  );
});

function distinctContentLinks(relevantLinks) {
  return [...new Map(relevantLinks.map(href => [
    new URL(href).searchParams.get('utm_content'),
    href,
  ])).values()];
}

function assertArticleAttributions(relevantLinks, example) {
  for (const href of relevantLinks) {
    const landing = new URL(href);
    assert.equal(landing.searchParams.get('utm_source'), 'amrita-labs');
    assert.equal(landing.searchParams.get('utm_medium'), 'owned-content');
    assert.equal(landing.searchParams.get('utm_campaign'), example.campaign);
  }
}

test('deduplicates equivalent article tags regardless of query parameter order', () => {
  const first = `${origin}/pinello/?utm_source=amrita-labs&utm_campaign=pinello_blog&utm_content=article`;
  const reordered = `${origin}/pinello/?utm_content=article&utm_campaign=pinello_blog&utm_source=amrita-labs`;
  assert.deepEqual(distinctContentLinks([first, reordered]), [reordered]);
});

test('rejects malformed attribution on a duplicate article link', () => {
  const first = `${origin}/pinello/?utm_source=amrita-labs&utm_medium=owned-content&utm_campaign=pinello_blog&utm_content=article`;
  const malformed = `${origin}/pinello/?utm_source=amrita-labs&utm_medium=referral&utm_campaign=pinello_blog&utm_content=article`;
  assert.throws(
    () => assertArticleAttributions([first, malformed], cases[0]),
    /owned-content/,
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
    const distinctLinks = distinctContentLinks(relevantLinks);
    assertArticleAttributions(relevantLinks, example);
    assert.deepEqual(
      distinctLinks.map(href => new URL(href).searchParams.get('utm_content')).sort(),
      expectedContents.toSorted(),
      'expected every distinct tagged article-to-product link',
    );

    for (const landingUrl of distinctLinks) {
      const landing = new URL(landingUrl);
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
