import { describe, test, expect, vi } from 'vitest';

vi.mock('../../../scripts/scripts.js', () => ({ decorateMain: vi.fn() }));
vi.mock('../../../scripts/lib-franklin.js', () => ({ loadCSS: vi.fn() }));

const { loadCSS } = await import('../../../scripts/lib-franklin.js');
const { default: decorate, resolveFragmentUrl } = await import('../fragment-ext.js');

const PREVIEW = 'https://main--www-websites--bitdefender.aem.page/en-us/fragments/awards/trusted-experts';
const live = new URL('https://www.bitdefender.com/pages/consumer/en/new/lp-brand-4pr-individual-dlp-2/');

describe('resolveFragmentUrl', () => {
  test('loads www-websites preview links from the live origin on www.bitdefender.com', () => {
    expect(resolveFragmentUrl(PREVIEW, live))
      .toBe('https://www.bitdefender.com/en-us/fragments/awards/trusted-experts');
  });

  test.each([
    'https://main--www-websites--bitdefender.aem.live/en-us/fragments/x',
    'https://main--www-websites--bitdefender.hlx.page/en-us/fragments/x',
    'https://some-branch--www-websites--bitdefender.aem.page/en-us/fragments/x',
  ])('rewrites %s', (href) => {
    expect(resolveFragmentUrl(href, live)).toBe('https://www.bitdefender.com/en-us/fragments/x');
  });

  test.each([
    'https://main--www-landing-pages--bitdefender.aem.page/pages/x',
    'https://example.com/en-us/fragments/x',
  ])('leaves other hosts alone: %s', (href) => {
    expect(resolveFragmentUrl(href, live)).toBe(href);
  });

  test.each([
    'https://main--www-landing-pages--bitdefender.aem.page/consumer/en/new/lp/',
    'https://main--www-landing-pages--bitdefender.aem.live/consumer/en/new/lp/',
    'http://localhost:3000/consumer/en/new/lp/',
  ])('keeps the preview host when the page is on %s', (page) => {
    expect(resolveFragmentUrl(PREVIEW, new URL(page))).toBe(PREVIEW);
  });

  test('drops a trailing slash so .plain.html can be appended', () => {
    expect(resolveFragmentUrl(`${PREVIEW}/`, live))
      .toBe('https://www.bitdefender.com/en-us/fragments/awards/trusted-experts');
  });
});

describe('decorate', () => {
  const ORIGIN = 'https://www.bitdefender.com';
  const plain = (name) => `<div class="section"><div class="${name}-wrapper"><div class="${name} block" data-block-name="${name}"></div></div></div>`;

  const loadExternal = async (name) => {
    const seen = [];
    vi.doMock(`${ORIGIN}/_src/blocks/${name}/${name}.js`, () => ({
      default: () => { seen.push(window.hlx.codeBasePath); },
    }));
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, text: async () => plain(name) })));
    document.body.innerHTML = `<main><div class="section"><div class="fragment-ext-wrapper"><div class="fragment-ext block"><a href="${ORIGIN}/en-us/fragments/${name}">x</a></div></div></div></main>`;
    await decorate(document.querySelector('.fragment-ext'));
    return seen;
  };

  test('nested blocks of every external fragment load from the fragment\'s own code', async () => {
    loadCSS.mockImplementation((href, callback) => callback?.());
    window.hlx = { codeBasePath: '/_src-lp' };

    expect(await loadExternal('awards')).toEqual([`${ORIGIN}/_src`]);
    expect(window.hlx.codeBasePath).toBe('/_src-lp');
    expect(await loadExternal('tabs')).toEqual([`${ORIGIN}/_src`]);
    expect(window.hlx.codeBasePath).toBe('/_src-lp');
  });
});
