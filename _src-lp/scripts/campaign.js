import { ProductLoadedEvent } from '@repobit/dex-data-layer';

/**
 * The campaign landing pages report in buy links and analytics: the requested one, or else the
 * one the API applied. From @repobit/dex-store 2 on, `product.campaign` is always the applied one.
 * @param {string | undefined} requestedCampaign
 * @param {string | undefined} appliedCampaign
 * @returns {string | undefined}
 */
export const getReportedCampaign = (requestedCampaign, appliedCampaign) => requestedCampaign
  || appliedCampaign;

export class CampaignProductEvent extends ProductLoadedEvent {
  constructor(option, type) {
    super(option, type, 'campaign product');
  }

  getOptionInfo(option) {
    const product = option.getProduct();
    const campaign = getReportedCampaign(product.getRequestedCampaign(), product.getCampaign());
    const campaignType = product.getCampaignType();

    return {
      ...super.getOptionInfo(option),
      discountCoupon: campaignType ? `${campaignType}|${campaign}` : (campaign || ''),
    };
  }
}
