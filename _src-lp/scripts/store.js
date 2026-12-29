import { Store } from '@repobit/dex-store';
import pagePromise from './page.js';
import { targetPromise } from './target.js';
import { getMetadata } from './lib-franklin.js';
import Constants from './constants.js';
import { getReportedCampaign } from './campaign.js';

const page = await pagePromise;
const target = await targetPromise;

const channel = page.getParamValue('channel') || 'LP';
const DEFAULT_TRIAL_CAMPAIGN = 'default';
const TRIAL_SUBSCRIPTION_MONTHS = 12;

/**
 * Locale column of triallinks.json (COM, UK, AU, FR, RO...)
 * @returns {string}
 */
const getTrialLocale = () => {
  let locale = (page.getParamValue('locale')?.split('-')[1] || page.country || 'com').toLowerCase();
  if (locale === 'gb') locale = 'uk';
  if (['en', 'us', 'de', 'nl'].includes(locale)) locale = 'com';
  return locale.toUpperCase();
};

/**
 * Builds the dex-store trialLinks config from triallinks.json:
 * productAlias -> 'default' -> `${devices}-12` -> '30 days' -> trial link
 */
const getTrialLinks = async () => {
  const trialLinksUrl = window.location.hostname === 'www.bitdefender.com'
    ? 'https://www.bitdefender.com/pages/triallinks.json'
    : '/triallinks.json';

  try {
    const response = await fetch(trialLinksUrl);
    if (!response.ok) return {};

    const { data = [] } = await response.json();
    const trialLocale = getTrialLocale();
    const locale = data.some((row) => row.locale?.toUpperCase() === trialLocale) ? trialLocale : 'COM';

    return data.reduce((acc, {
      product, devices, duration, locale: rowLocale, buy_link: trialLink,
    }) => {
      if (!product || !devices || !duration || !trialLink) return acc;
      if (rowLocale?.toUpperCase() !== locale) return acc;

      const variation = `${devices}-${TRIAL_SUBSCRIPTION_MONTHS}`;
      acc[product] ??= {};
      acc[product][DEFAULT_TRIAL_CAMPAIGN] ??= {};
      acc[product][DEFAULT_TRIAL_CAMPAIGN][variation] ??= {};
      acc[product][DEFAULT_TRIAL_CAMPAIGN][variation][duration] ??= trialLink;

      return acc;
    }, {});
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(error);
    return {};
  }
};

/**
 * Filled in the background so the page load is not blocked by triallinks.json.
 * The provider applies trial links only after resolving the campaign,
 * so the campaign resolver waits for them.
 */
const trialLinks = {};
const trialLinksPromise = getTrialLinks().then((links) => Object.assign(trialLinks, links));

/**
 * Same precedence the legacy price engine used:
 * Target promotion > vcampaign > pid > campaign param > bd-product campaign > pid metadata
 */
const resolveCampaign = async ({ campaign }) => {
  await trialLinksPromise;

  return (await target.configMbox)?.promotion
    || page.getParamValue('vcampaign')
    || getMetadata('vcampaign')
    || page.getParamValue('pid')
    || page.getParamValue('campaign')
    || campaign
    || getMetadata('pid')
    || undefined;
};

/**
 * Trial links always go to the 2checkout store (store.bitdefender.com). The de and nl buy links
 * are zuora ones, so their coupons are not the store's: like the legacy engine, the trial link
 * takes the coupon of the en-mt (EUR) store, for the campaign the page asks for.
 * @type {Map<string, Promise<{slots: number, months: number, coupon?: string}[]>>}
 */
const euroStoreOptions = new Map();
const getEuroStoreCoupon = async (product, option) => {
  const campaign = product.requestedCampaign;
  const key = `${product.id}|${campaign || ''}`;
  if (!euroStoreOptions.has(key)) {
    const url = `https://www.bitdefender.com/p-api/v1/products/${product.id}/locale/en-mt${campaign ? `/campaign/${encodeURIComponent(campaign)}` : ''}`;
    euroStoreOptions.set(key, fetch(url)
      .then((response) => (response.ok ? response.json() : {}))
      .then((data) => data?.product?.options || [])
      .catch((error) => {
        // eslint-disable-next-line no-console
        console.error(error);
        return [];
      }));
  }

  return (await euroStoreOptions.get(key))
    .find(({ slots, months }) => slots === option.devices && months === option.subscription)
    ?.coupon;
};

const setUsercentricsId = (url) => {
  if (window.UC_UI) {
    url.searchParams.set('ucControllerId', window.UC_UI.getControllerId());
  }
};

const store = new Store({
  campaign: resolveCampaign,
  locale: page.locale,
  provider: { name: 'vlaicu' },
  trialLinks,
  transformers: {
    buyLink: async ({ buyLink, product, option }) => {
      const products = (await target.configMbox)?.products;
      const monthsToYears = option.subscription / (option.subscription === 1 ? 1 : 12);
      const targetOverride = products?.[product.alias]?.[`${option.devices}-${monthsToYears}`];

      const buyLinkURL = new URL(targetOverride?.buyLink || buyLink);
      setUsercentricsId(buyLinkURL);
      buyLinkURL.searchParams.set('REF', `${channel}_${getReportedCampaign(product.requestedCampaign, product.campaign)}`);
      targetOverride?.extraParameters?.forEach(({ key, value }) => {
        buyLinkURL.searchParams.set(key, value);
      });

      // the store rebuilds this link on every option change,
      // so the visitor IDs have to be part of the link itself
      return target.appendVisitorIDsTo(buyLinkURL.href);
    },
    trialLink: async ({
      trialLink, buyLink, product, option,
    }) => {
      if (!trialLink) return undefined;

      const trialLinkURL = new URL(trialLink);
      const buyLinkURL = new URL(buyLink);
      ['LANG', 'CURRENCY', 'DCURRENCY', 'COUPON'].forEach((key) => {
        const value = buyLinkURL.searchParams.get(key);
        if (value) trialLinkURL.searchParams.set(key, value);
      });

      // zuora (de, nl) buy links carry no currency, the trial store expects EUR
      const isZuora = ['de', 'nl'].includes(page.country);
      if (isZuora) {
        trialLinkURL.searchParams.set('LANG', page.country);
        trialLinkURL.searchParams.set('CURRENCY', 'EUR');
        trialLinkURL.searchParams.set('DCURRENCY', 'EUR');
      } else if (!buyLinkURL.searchParams.has('CURRENCY') && product.currency) {
        // checkout.bitdefender.com (truesubs) buy links carry no currency either, the trial link
        // would keep the one of its triallinks.json row (e.g. USD for en-ca), which the coupon doesn't match
        trialLinkURL.searchParams.set('CURRENCY', product.currency);
        trialLinkURL.searchParams.set('DCURRENCY', product.currency);
      }

      const coupon = page.getParamValue('coupon')
        || getMetadata('coupon')
        || (isZuora && await getEuroStoreCoupon(product, option))
        || option.coupon;
      if (coupon) trialLinkURL.searchParams.set('COUPON', coupon);
      trialLinkURL.searchParams.set('SRC', window.location.origin + window.location.pathname);
      setUsercentricsId(trialLinkURL);

      return target.appendVisitorIDsTo(trialLinkURL.href);
    },
  },
});

/**
 * Content authors write products as `alias/devices/years`. The init-to-vlaicu mapping
 * sheet only covers some variations, so for the rest we convert years to months
 * the same way the legacy price engine did.
 */
const adapterKey = Object.getOwnPropertySymbols(Store.prototype)
  .find((symbol) => symbol.description === 'adapter');

store.adapter = store[adapterKey].then((adaptor) => {
  const adaptTo = adaptor.adaptTo.bind(adaptor);
  adaptor.adaptTo = async (param) => {
    const adapted = await adaptTo(param);
    const isUnmapped = adapted.devices === param.devices && adapted.subscription === param.subscription;
    const isYears = adapted.subscription >= 1 && adapted.subscription <= 3;

    if (isUnmapped && isYears && !Constants.MONTHLY_PRODUCTS.includes(param.id)) {
      adapted.subscription *= 12;
    }

    return adapted;
  };

  return adaptor;
});

export default store;
