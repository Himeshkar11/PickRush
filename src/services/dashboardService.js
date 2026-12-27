import { request } from './orderingService.js';

function queryString(values) {
  return new URLSearchParams(values).toString();
}

export async function getDashboardSummary(range) {
  return request(`/api/dashboard/summary?${queryString(range)}`);
}

export async function getSalesByDay(range) {
  return request(`/api/dashboard/sales-by-day?${queryString(range)}`);
}

export async function getTrendingProducts(range, category) {
  return request(`/api/dashboard/trending?${queryString({ ...range, category })}`);
}

export async function getCalendarMonth(month) {
  return request(`/api/dashboard/calendar?${queryString({ month })}`);
}

export async function getDashboardReminders() {
  return request('/api/dashboard/reminders');
}

export async function getLowStock() {
  return request('/api/dashboard/low-stock');
}

export async function getOrders({ from, to, page = 1, limit = 20 }) {
  return request(`/api/orders?${queryString({ from, to, page, limit })}`);
}

export async function getOrderDetails(orderId) {
  return request(`/api/orders/${encodeURIComponent(orderId)}`);
}

export async function markCustomerOrderDelivered(orderId) {
  return request(`/api/orders/${encodeURIComponent(orderId)}/delivered`, { method: 'PATCH' });
}
