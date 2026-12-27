export const LOW_STOCK_LIMIT = 5;

export function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

export function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDate(dateValue, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  return new Intl.DateTimeFormat('en-IN', options).format(new Date(dateValue));
}

export function formatTime(dateValue) {
  return new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' }).format(new Date(dateValue));
}

export function transactionDateKey(transaction) {
  return localDateKey(new Date(transaction.createdAt));
}

export function transactionTotals(transaction) {
  return {
    revenue: transaction.sellingPricePerUnit * transaction.quantity,
    cost: transaction.costPerUnit * transaction.quantity,
    profit: (transaction.sellingPricePerUnit - transaction.costPerUnit) * transaction.quantity,
  };
}

export function getWeekStart(date) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() - ((result.getDay() + 6) % 7));
  return result;
}

export function newId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
