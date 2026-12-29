import { CampaignProductEvent, getReportedCampaign } from '../../_src-lp/scripts/campaign';

const createOption = ({
  requested, applied, type, alias = 'ps', name = 'Product',
}) => ({
  getProduct: () => ({
    getRequestedCampaign: () => requested,
    getCampaign: () => applied,
    getCampaignType: () => type,
    getPlatformId: () => '1',
    getName: () => name,
    getAlias: () => alias,
    getCurrency: () => 'USD',
  }),
  getVerifoneProductId: () => '',
  getDevices: () => 5,
  getSubscription: () => 12,
  getPrice: () => 100,
  getDiscount: () => 50,
  getDiscountedPrice: () => 50,
});

describe('campaign.js', () => {
  it('reports the requested campaign, or else the applied one', () => {
    expect(getReportedCampaign('requested', 'applied')).toBe('requested');
    expect(getReportedCampaign(undefined, 'applied')).toBe('applied');
    expect(getReportedCampaign('', 'applied')).toBe('applied');
  });

  it.each([
    [{ requested: 'requested', applied: 'applied', type: 'def' }, 'def|requested'],
    [{ applied: 'applied', type: 'def' }, 'def|applied'],
    [{ requested: 'requested', applied: 'applied' }, 'requested'],
    [{}, ''],
  ])('sends %j as the discount coupon', (campaigns, discountCoupon) => {
    const { event, product } = new CampaignProductEvent(createOption(campaigns), 'info');

    expect(event).toBe('campaign product');
    expect(product.info[0]).toMatchObject({ ID: '1', basePrice: 100, discountCoupon });
  });

  it.each([
    ['us_f', 'Bitdefender Ultimate Security Family'],
    ['us_i', 'Bitdefender Ultimate Security Individual'],
  ])('names the %s product %s', (alias, name) => {
    const option = createOption({ alias, name: 'Bitdefender Ultimate Security Individual' });
    const { product } = new CampaignProductEvent(option, 'info');

    expect(product.info[0].name).toBe(name);
  });
});
