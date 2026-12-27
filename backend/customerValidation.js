export function normalizePhone(value) {
  const compact = String(value || '').trim().replace(/[\s-]/g, '');
  if (compact.startsWith('+91')) return compact.slice(3);
  if (compact.startsWith('0')) return compact.slice(1);
  return compact;
}

export function validateCustomerDetails({ name, phone, address }) {
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  const trimmedAddress = typeof address === 'string' ? address.trim() : '';
  const normalizedPhone = normalizePhone(phone);
  return {
    name: !trimmedName
      ? 'Enter the customer name.'
      : trimmedName.length > 100 ? 'Name must be 100 characters or fewer.' : '',
    phone: /^\d{10}$/.test(normalizedPhone)
      ? ''
      : 'Enter a 10-digit mobile number, optionally starting with +91 or 0.',
    address: !trimmedAddress
      ? 'Enter the delivery address.'
      : trimmedAddress.length > 300 ? 'Address must be 300 characters or fewer.' : '',
  };
}
