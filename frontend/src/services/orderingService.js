import { apiUrl } from './apiUrl.js';

export async function request(path, options = {}) {
  const response = await fetch(apiUrl(path), {
    credentials: 'same-origin',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'The server request failed.');
  return result;
}

export async function getProducts() {
  const result = await request('/api/products');
  return result.products;
}

export async function getStockOrders() {
  const result = await request('/api/stock-orders');
  return result.orders;
}

export async function createCustomerOrder(order) {
  return request('/api/orders', {
    method: 'POST',
    body: JSON.stringify(order),
  });
}

export async function createStockOrder(order) {
  return request('/api/stock-orders', {
    method: 'POST',
    body: JSON.stringify(order),
  });
}

export async function confirmStockArrival(orderId) {
  return request(`/api/stock-orders/${encodeURIComponent(orderId)}/arrive`, { method: 'PATCH' });
}
