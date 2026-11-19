import api from '../api/api';

const GATEWAY_HOST = 'fawaterk.com';
const ID_RE = /^[0-9a-fA-F-]{36}$/;

export const CHECKOUT_PATHS = Object.freeze({
  order: (id) => `/api/payments/order/card/${encodeURIComponent(id)}`,
  repair: (id) => `/api/payments/repair/card/${encodeURIComponent(id)}`,
  subscription: () => '/api/payments/shop/subscription/card',
});

export const isGatewayUrl = (value) => {
  try {
    const u = new URL(String(value));
    const host = u.hostname.toLowerCase();
    return u.protocol === 'https:' && (host === GATEWAY_HOST || host.endsWith(`.${GATEWAY_HOST}`));
  } catch {
    return false;
  }
};

export const startCardCheckout = async (path, body) => {
  const { data } = await api.post(path, body ?? {});
  const url = data?.paymentURL || data?.paymentUrl || data?.url;
  if (!isGatewayUrl(url)) throw new Error('INVALID_PAYMENT_URL');
  return url;
};

export const redirectToGateway = (url) => {
  if (!isGatewayUrl(url)) throw new Error('INVALID_PAYMENT_URL');
  window.location.assign(url);
};

export const fetchPaymentStatus = async (paymentId, signal) => {
  if (!ID_RE.test(String(paymentId))) throw new Error('INVALID_PAYMENT_ID');
  const { data } = await api.get(`/api/payments/${paymentId}/status`, { signal });
  return data;
};