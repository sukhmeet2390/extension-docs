import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const source = readFileSync('src/pages/feedback/uninstall.astro', 'utf8');
const script = source.match(/<script>([\s\S]*?)<\/script>/)[1];

function page(query, fetchImpl = async () => ({ type: 'opaque' })) {
  const elements = new Map();
  const makeElement = (id = '') => {
    const classes = new Set(source.match(new RegExp(`id="${id}"[^>]*class="([^"]*)"`))?.[1].split(' ') || []);
    return {
      id, value: '', textContent: '', href: '', disabled: false, children: [], listeners: {},
      classList: {
        add(name) { classes.add(name); },
        remove(name) { classes.delete(name); },
        contains(name) { return classes.has(name); },
        toggle(name, force) { if (force ?? !classes.has(name)) classes.add(name); else classes.delete(name); },
      },
      addEventListener(event, callback) { this.listeners[event] = callback; },
      appendChild(child) { this.children.push(child); },
      getAttribute(name) { return this[name]; },
    };
  };
  const get = id => {
    if (!elements.has(id)) elements.set(id, makeElement(id));
    return elements.get(id);
  };
  const radios = ['not-working', 'slow-laggy', 'bug', 'confusing', 'too-expensive', 'found-alternative', 'privacy', 'just-testing', 'other'].map(value => ({ ...makeElement(), value }));
  const form = get('feedback-form');
  form.querySelector = () => radios.find(radio => radio.checked);
  const document = {
    documentElement: {},
    getElementById: get,
    querySelector: () => makeElement(),
    querySelectorAll(selector) {
      if (selector === 'input[name="reason"]') return radios;
      const attr = selector === '[data-i18n]' ? 'data-i18n' : 'data-extra';
      return [...source.matchAll(new RegExp(`${attr}="([^"]+)"`, 'g'))].map(match => ({ ...makeElement(), [attr]: match[1] }));
    },
    createElement: () => makeElement(),
  };
  runInNewContext(script, { document, window: { location: { search: query } }, URLSearchParams, fetch: fetchImpl, AbortController, setTimeout, clearTimeout, Date });
  return {
    get, document,
    choose(value) {
      for (const radio of radios) radio.checked = radio.value === value;
      const radio = radios.find(item => item.checked);
      radio.listeners.change({ target: radio });
    },
    submit() { return form.listeners.submit({ preventDefault() {}, target: form }); },
  };
}

test('all six products provide matching choices and help, with a safe generic fallback', () => {
  const products = {
    'privacy-blur-slack': [['blur', 'reveal'], 'cejmffebfhdnhbjkhiobaecdohheimkj'],
    'privacy-blur-whatsapp': [['blur', 'reveal'], 'ljenfgnidmhmjimiihhfobncapegfbal'],
    'privacy-blur-discord': [['blur', 'reveal'], 'jjgfgplekjnhopfgmhgdogodmbkkcgnb'],
    'privacy-blur-teams': [['blur', 'reveal'], 'goghfejahaadidgoloolbphebacikalp'],
    'gmail-subject-score': [['subject', 'rewrite'], 'dleffnbdjohkmmkbojehdpkgkmpofmgm'],
    pinello: [['pinScore', 'pinIdeas'], 'kmelegdnljikegoemigfgnpcbllmkije'],
  };
  for (const [product, [choices, storeId]] of Object.entries(products)) {
    const p = page(`?ext=${product}`);
    p.choose('not-working');
    assert.deepEqual(p.get('feature').children.map(option => option.value), ['', ...choices, 'other']);
    const outcomeValues = product.startsWith('privacy-blur-') ? ['stillVisible', 'wrongHidden'] : ['scoreMissing', 'scoreUnexpected'];
    assert.deepEqual(p.get('outcome').children.map(option => option.value), ['', ...outcomeValues, 'nothing', 'unexpected', 'other']);
    assert.equal(p.get('help-link').href, `/${product}/`);
    assert.equal(new URL(p.get('reinstall-link').href).pathname.split('/').pop(), storeId);
    assert.equal(p.get('reinstall-link').classList.contains('hidden'), false);
    assert.equal(p.get('conditional-help').classList.contains('hidden'), false);
    assert.equal(p.get('conditional-details').classList.contains('hidden'), false);
    p.choose('privacy');
    assert.equal(p.get('conditional-details').classList.contains('hidden'), true);
    assert.equal(p.get('conditional-help').classList.contains('hidden'), true);
  }
  for (const product of ['unknown', '__proto__']) {
    const p = page(`?ext=${product}`);
    p.choose('not-working');
    assert.deepEqual(p.get('feature').children.map(option => option.value), ['', 'genericFeature', 'other']);
    assert.deepEqual(p.get('outcome').children.map(option => option.value), ['', 'nothing', 'unexpected', 'other']);
    assert.equal(p.get('conditional-help').classList.contains('hidden'), true);
    assert.equal(p.get('reinstall-link').classList.contains('hidden'), true);
  }
});

test('new labels and choices exist in all supported locales', () => {
  const locales = ['en', 'es', 'fr', 'de', 'ja', 'ko', 'zh_CN', 'zh_TW', 'pt_BR', 'it', 'ru', 'ar', 'hi', 'nl', 'pl', 'tr', 'vi', 'th', 'id', 'ms', 'uk'];
  for (const locale of locales) {
    const p = page(`?ext=pinello&lang=${locale}`);
    assert.equal(p.document.documentElement.lang, locale.replace('_', '-'));
    assert.equal(p.document.documentElement.dir, locale === 'ar' ? 'rtl' : 'ltr');
    assert.ok(p.get('feature').children.every(option => option.textContent));
    assert.ok(p.get('outcome').children.every(option => option.textContent));
    assert.ok(p.get('label-feedback').textContent);
    assert.ok(p.get('feedback-tip').textContent);
    assert.ok(p.get('reinstall-link').textContent);
  }
  assert.equal(page('?lang=zh-cn').document.documentElement.lang, 'zh-CN');
});

test('submission preserves choices in the existing feedback field without claiming receipt', async () => {
  let request;
  const p = page('?ext=pinello&lang=en&v=1', async (url, options) => { request = { url, options }; return { type: 'opaque' }; });
  await p.submit();
  assert.match(p.get('submit-status').textContent, /Choose a reason/);
  assert.equal(request, undefined);
  p.choose('not-working');
  p.get('feature').value = 'pinScore';
  p.get('outcome').value = 'scoreMissing';
  p.get('feedback-text').value = 'My comment';
  p.get('feedback-email').value = 'person@example.test';
  await p.submit();
  const body = JSON.parse(request.options.body);
  assert.equal(request.options.mode, 'no-cors');
  assert.equal(body.feedback, 'My comment\n\n[feature: pinScore; outcome: scoreMissing]');
  assert.equal(body.email, 'person@example.test');
  assert.match(p.get('submit-status').textContent, /could not confirm receipt/);
  assert.equal(p.get('feedback-form').classList.contains('hidden'), false);
  assert.equal(p.get('btn-submit').disabled, false);

  p.choose('bug');
  await p.submit();
  assert.equal(JSON.parse(request.options.body).feedback, 'My comment');
});

test('network failure retains input and presents an actionable, uncertain result', async () => {
  const p = page('?ext=privacy-blur-slack', async () => { throw new Error('offline'); });
  p.choose('not-working');
  p.get('feedback-text').value = 'Keep this';
  await p.submit();
  assert.match(p.get('submit-status').textContent, /could not be completed/);
  assert.equal(p.get('feedback-text').value, 'Keep this');
  assert.equal(p.get('contact-link').classList.contains('hidden'), false);
  assert.equal(p.get('btn-submit').disabled, false);
});
