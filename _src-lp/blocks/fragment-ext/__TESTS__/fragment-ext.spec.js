import { describe, test, expect, vi } from 'vitest';

vi.mock('../../../scripts/scripts.js', () => ({ decorateMain: vi.fn() }));
vi.mock('../../../scripts/lib-franklin.js', () => ({ loadCSS: vi.fn() }));

const { resolveFragmentUrl } = await import('../fragment-ext.js');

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
