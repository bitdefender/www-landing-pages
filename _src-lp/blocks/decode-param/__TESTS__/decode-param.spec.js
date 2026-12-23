import {
  afterEach, beforeEach, describe, expect, it, vi,
} from 'vitest';
import decorate from '../decode-param.js';

const encode = (value) => btoa(value).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

const CART_URL = 'https://store.bitdefender.com/order/checkout.php?PRODS=1&ORDERSTYLE=nLW45ZTPnLg=';

const UNSAFE_URLS = [
  "javascript:void(document.title='XSS')", // eslint-disable-line no-script-url
  "JaVaScRiPt:void(document.title='XSS')",
  "\tjava\nscript:void(document.title='XSS')",
  'data:text/html,<script>1</script>',
  'https://example.invalid/',
  '//example.invalid/',
  'https://bitdefender.com.example.invalid/',
  'https://notbitdefender.com/',
  'https://www.bitdefender.com@example.invalid/',
  'https://example.invalid\\@www.bitdefender.com/',
];

describe('decode-param', () => {
  const originalLocation = window.location;

  // a plain object records what the block assigns to location.href, without navigating
  const visit = (upgrade, extra = '') => {
    const search = `?upgrade=${encode(upgrade)}${extra}`;
    const href = `https://www.bitdefender.com/pages/consumer/en/limit-reached${search}`;
    Object.defineProperty(window, 'location', { configurable: true, value: { href, search } });
    return href;
  };

  const render = (sectionClass = '') => {
    document.body.innerHTML = `<main><div class="section ${sectionClass}">
      <div class="decode-param"><div><div><p><a href="#">Try Family for Free</a></p></div></div></div>
    </div></main>`;
    const block = document.querySelector('.decode-param');
    decorate(block);
    return block;
  };

  beforeEach(() => vi.useFakeTimers());

  afterEach(() => {
    vi.useRealTimers();
    Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
  });

  it('redirects to a Bitdefender cart URL after 10 seconds', () => {
    const start = visit(CART_URL);
    const block = render();
    expect(block.querySelector('.upgrade-loader')).not.toBeNull();
    vi.advanceTimersByTime(9999);
    expect(window.location.href).toBe(start);
    vi.advanceTimersByTime(1);
    expect(window.location.href).toBe(CART_URL);
  });

  it('forwards the page SRC to the cart URL', () => {
    visit(CART_URL, '&SRC=central');
    render();
    vi.advanceTimersByTime(10000);
    expect(window.location.href).toBe(`${CART_URL}&SRC=central`);
  });

  it.each(UNSAFE_URLS)('does not redirect to %j', (url) => {
    const start = visit(url, '&SRC=central');
    const block = render();
    vi.advanceTimersByTime(20000);
    expect(window.location.href).toBe(start);
    expect(block.querySelector('.upgrade-loader')).toBeNull();
  });

  it('superapp: puts the cart URL on the button and does not redirect', () => {
    const start = visit(CART_URL);
    const block = render('superapp');
    vi.advanceTimersByTime(20000);
    expect(block.querySelector('a').getAttribute('href')).toBe(CART_URL);
    expect(window.location.href).toBe(start);
  });

  it.each(UNSAFE_URLS)('superapp: does not put %j on the button', (url) => {
    visit(url);
    expect(render('superapp').querySelector('a').getAttribute('href')).toBe('#');
  });
});
