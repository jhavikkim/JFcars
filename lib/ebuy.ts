export const sourceMarkets = ['Europe', 'China', 'Taiwan', 'Japan'] as const;
export const sourceCurrencies = [
  'EUR',
  'GBP',
  'CHF',
  'PLN',
  'SEK',
  'DKK',
  'NOK',
  'CNY',
  'TWD',
  'JPY',
  'USD',
  'XAF',
  'AOA',
] as const;
export const urgencies = ['flexible', 'soon', 'urgent'] as const;
export const ebuyStatuses = [
  'submitted',
  'unavailable',
  'quoted',
  'approved',
  'declined',
  'purchased',
  'shipped',
  'delivered',
  'cancelled',
] as const;
export type EBuyStatus = (typeof ebuyStatuses)[number];
export type EBuyRequest = {
  id: string;
  product_name: string;
  product_url: string;
  description: string;
  source_market: string;
  platform_id: string | null;
  platform_name: string | null;
  source_amount: number;
  source_currency: string;
  destination: string;
  urgency: string;
  status: EBuyStatus;
  quote_xaf: number | null;
  goods_xaf: number | null;
  shipping_xaf: number | null;
  quote_details: string | null;
  tracking_reference: string | null;
  last_event_id: string;
  created_at: string;
  events: { status: EBuyStatus; details: string | null; created_at: string }[];
  customer_email?: string;
  overdue?: 0 | 1;
};

export const ebuyPageSize = 50;
export type EBuyQueue = {
  awaiting_review: number;
  overdue: number;
  awaiting_customer: number;
  to_purchase: number;
  in_fulfillment: number;
};

export type EBuyPage = {
  requests: EBuyRequest[];
  hasNextPage: boolean;
  queue?: EBuyQueue;
};

export const adminTransitions: Partial<
  Record<EBuyStatus, readonly EBuyStatus[]>
> = {
  submitted: ['quoted', 'unavailable', 'cancelled'],
  quoted: ['quoted', 'cancelled'],
  declined: ['quoted', 'cancelled'],
  approved: ['purchased', 'cancelled'],
  purchased: ['shipped'],
  shipped: ['delivered'],
};

export function deliveryQuote(goods: unknown, shipping: unknown) {
  if (
    typeof goods !== 'number' ||
    typeof shipping !== 'number' ||
    !Number.isSafeInteger(goods) ||
    !Number.isSafeInteger(shipping) ||
    goods <= 0 ||
    shipping < 0 ||
    goods + shipping > 1_000_000_000
  )
    return null;
  return { goods, shipping, total: goods + shipping };
}

export function productUrl(value: string) {
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}
