const STORAGE_KEY = 'daybook-business-data-v1';

export function createDemoData() {
  return {
    products: [
      { id: 'mango-pickle', name: 'Mango Pickle', category: 'Pickles', costPrice: 75, sellingPrice: 120, stock: 24, unit: 'jar', description: 'Homemade mango pickle, 500 g' },
      { id: 'lemon-pickle', name: 'Lemon Pickle', category: 'Pickles', costPrice: 68, sellingPrice: 110, stock: 18, unit: 'jar', description: 'Traditional lemon pickle, 500 g' },
      { id: 'garlic-pickle', name: 'Garlic Pickle', category: 'Pickles', costPrice: 82, sellingPrice: 135, stock: 12, unit: 'jar', description: '' },
      { id: 'chilli-powder', name: 'Chilli Powder', category: 'Spice powders', costPrice: 110, sellingPrice: 165, stock: 30, unit: 'packet', description: 'Ground red chilli, 500 g' },
      { id: 'turmeric-powder', name: 'Turmeric Powder', category: 'Spice powders', costPrice: 90, sellingPrice: 140, stock: 26, unit: 'packet', description: 'Ground turmeric, 500 g' },
      { id: 'coriander-powder', name: 'Coriander Powder', category: 'Spice powders', costPrice: 85, sellingPrice: 130, stock: 21, unit: 'packet', description: 'Ground coriander, 500 g' },
      { id: 'garam-masala', name: 'Garam Masala', category: 'Spice powders', costPrice: 125, sellingPrice: 190, stock: 15, unit: 'packet', description: 'House spice blend, 200 g' },
    ],
    transactions: [],
    preferences: { trendingDays: 30 },
  };
}

function isValidData(value) {
  return value
    && Array.isArray(value.products)
    && Array.isArray(value.transactions)
    && value.products.every((product) =>
      product
      && typeof product.id === 'string'
      && typeof product.name === 'string'
      && Number.isFinite(product.costPrice)
      && Number.isFinite(product.sellingPrice)
      && Number.isFinite(product.stock)
    )
    && value.transactions.every((transaction) =>
      transaction
      && typeof transaction.id === 'string'
      && typeof transaction.productName === 'string'
      && Number.isFinite(transaction.quantity)
      && Number.isFinite(transaction.costPerUnit)
      && Number.isFinite(transaction.sellingPricePerUnit)
    );
}

export function loadBusinessData() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw === null) {
    const data = createDemoData();
    saveBusinessData(data);
    return { data, warning: '' };
  }

  try {
    const parsed = JSON.parse(raw);
    if (!isValidData(parsed)) throw new Error('Stored data does not match the expected format.');
    return {
      data: {
        products: parsed.products.map((product) => ({
          category: 'Other',
          unit: 'item',
          description: '',
          ...product,
        })),
        transactions: parsed.transactions,
        preferences: { trendingDays: 30, ...parsed.preferences },
      },
      warning: '',
    };
  } catch (error) {
    console.error('Could not read saved business data.', error);
    return {
      data: createDemoData(),
      warning: 'Saved data could not be read. Your original browser data has been left untouched. Export or clear it from Settings if needed.',
    };
  }
}

export function saveBusinessData(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function exportBusinessData(data) {
  return JSON.stringify({
    format: 'daybook-business-data',
    version: 1,
    exportedAt: new Date().toISOString(),
    ...data,
  }, null, 2);
}

export function parseBusinessData(jsonText) {
  const parsed = JSON.parse(jsonText);
  if (parsed?.format !== 'daybook-business-data' || !isValidData(parsed)) {
    throw new Error('This file is not a valid Daybook backup.');
  }
  return {
    products: parsed.products,
    transactions: parsed.transactions,
    preferences: { trendingDays: 30, ...parsed.preferences },
  };
}

export function clearBusinessData() {
  localStorage.removeItem(STORAGE_KEY);
}
