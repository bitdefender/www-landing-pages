import {
  describe, it, expect, afterEach,
} from 'vitest';
import { decorateSections } from '../../_src-lp/scripts/lib-franklin.js';

const BLOCK = '<div class="products-sideview"><div><div><p>Card</p><p><a href="https://www.bitdefender.com/buy">Buy</a></p></div></div></div>';

const V1_SECTION = `
  <div>
    ${BLOCK}
    <div class="section-metadata">
      <div><div>Style</div><div>custom_nav, top-blue</div></div>
      <div><div>Id</div><div>products</div></div>
      <div><div>only_label</div><div>Best value</div></div>
      <div><div>Radio Labels</div><div>Monthly, Yearly</div></div>
      <div><div>Save Text</div><div>Save 1,000 on 49,99</div></div>
      <div><div>Products</div><div>tsmd/5/1, is/3/1</div></div>
      <div><div>Hardcoded Link</div><div><a href="https://store.bitdefender.com/order/checkout.php?PRODS=1,2&amp;QTY=1">https://store.bitdefender.com/order/checkout.php?PRODS=1,2&amp;QTY=1</a></div></div>
      <div><div>Button Link</div><div><a href="/consumer/en/new/trial/">https://main--www-landing-pages--bitdefender.aem.page/consumer/en/new/trial/</a></div></div>
      <div><div>Background Image</div><div><picture><img src="./media_1a2b3c.png?width=750&amp;format=png&amp;optimize=medium" alt=""></picture></div></div>
      <div><div>Links open in new tab</div><div>true</div></div>
    </div>
  </div>`;

const V2_HOST = 'https://main--da-www-landing-pages--bitdefender.aem.page';

const V2_SECTION = `
  <div class="custom-nav top-blue" id="products" data-only_label="Best value" data-radio-labels="Monthly,Yearly"
    data-save-text="Save 1,000 on 49,99" data-products="tsmd/5/1,is/3/1"
    data-hardcoded-link="https://store.bitdefender.com/order/checkout.php?PRODS=1,2&#x26;QTY=1"
    data-button-link="${V2_HOST}/consumer/en/new/trial/"
    data-background-image="${V2_HOST}/consumer/en/new/media_1a2b3c.png?width=750&#x26;format=png&#x26;optimize=medium"
    data-links-open-in-new-tab="true">
    ${BLOCK}
  </div>`;

const decorate = (html) => {
  const main = document.createElement('main');
  main.innerHTML = html;
  decorateSections(main);
  return main.querySelector(':scope > div');
};

const shape = (section) => ({
  classes: [...section.classList].sort(),
  dataset: { ...section.dataset },
  html: section.innerHTML.replace(/>\s+</g, '><').trim(),
});

describe('section metadata on rendering version 1 and 2', () => {
  afterEach(() => {
    window.history.replaceState({}, '', '/');
  });

  it('gives a version 2 section the classes, dataset and content of the version 1 section', () => {
    window.history.replaceState({}, '', '/consumer/en/new/page');

    const v1 = decorate(V1_SECTION);
    const v2 = decorate(V2_SECTION);

    expect(shape(v2)).toEqual(shape(v1));
    expect(v1.dataset.id).toBe('products');
    expect(v2.id).toBe('products');
  });

  it('keeps the dataset keys and values blocks read', () => {
    window.history.replaceState({}, '', '/consumer/en/new/page');
    const v1 = decorate(V1_SECTION);
    const v2 = decorate(V2_SECTION);

    [v1, v2].forEach((section) => {
      expect(section.dataset).toMatchObject({
        id: 'products',
        onlyLabel: 'Best value',
        radioLabels: 'Monthly, Yearly',
        saveText: 'Save 1,000 on 49,99',
        products: 'tsmd/5/1, is/3/1',
        hardcodedLink: 'https://store.bitdefender.com/order/checkout.php?PRODS=1,2&QTY=1',
        buttonLink: 'http://localhost:3000/consumer/en/new/trial/',
        backgroundImage: 'http://localhost:3000/consumer/en/new/media_1a2b3c.png?width=750&format=png&optimize=medium',
        linksOpenInNewTab: 'true',
      });
      expect(section.classList.contains('custom-nav')).toBe(true);
      expect(section.querySelector('a').target).toBe('_blank');
    });
  });

  it('puts images next to the page and links on its origin under the /pages prefix', () => {
    window.history.replaceState({}, '', '/pages/consumer/en/new/page');
    const v1 = decorate(V1_SECTION);
    const v2 = decorate(V2_SECTION);

    expect(v2.dataset.backgroundImage).toBe('http://localhost:3000/pages/consumer/en/new/media_1a2b3c.png?width=750&format=png&optimize=medium');
    expect(v2.dataset.buttonLink).toBe('http://localhost:3000/consumer/en/new/trial/');
    expect(v2.dataset).toEqual(v1.dataset);
  });

  it('maps keys with underscores and trailing punctuation to the version 1 dataset key', () => {
    const section = decorate('<div data-trial_text="0 days" data-show-price-="per-month" data-template:config="a"><p>x</p></div>');

    expect({ ...section.dataset }).toMatchObject({ trialText: '0 days', showPrice: 'per-month', templateConfig: 'a' });
    expect(section.hasAttribute('data-trial_text')).toBe(false);
  });

  it('leaves media and links of other sites as they are', () => {
    window.history.replaceState({}, '', '/consumer/en/new/page');
    const external = 'https://www.bitdefender.com/en-us/consumer/media_1a2b3c.png?width=750';
    const root = 'https://www.bitdefender.com/media_1a2b3c.png';
    const section = decorate(`<div data-logo="${external}" data-icon="${root}" data-link="https://main--www-websites--bitdefender.aem.page/en-us/x"><p>x</p></div>`);

    expect(section.dataset.logo).toBe(external);
    expect(section.dataset.icon).toBe(root);
    expect(section.dataset.link).toBe('https://main--www-websites--bitdefender.aem.page/en-us/x');
  });

  it('leaves a version 1 section without metadata as it is', () => {
    const section = decorate(`<div>${BLOCK}</div>`);

    expect({ ...section.dataset }).toEqual({ sectionStatus: 'initialized' });
    expect(section.className).toBe('section');
    expect(section.id).toBe('');
  });
});
