import { readFile } from 'node:fs/promises';
import { Price, Product, Inventory, Setting } from './models.js';

const catalogUrl = new URL('./data/catalog.json', import.meta.url);
const customerPriceUrl = new URL('./data/customer_price.txt', import.meta.url);
const stockPriceUrl = new URL('./data/stock_price.txt', import.meta.url);

export async function readCatalog() {
  return JSON.parse(await readFile(catalogUrl, 'utf8'));
}

export function parsePriceFile(text, sourceName) {
  const prices = new Map();
  for (const [index, rawLine] of text.split(/\r?\n/).entries()) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split(/\s+/);
    if (!/^(?:pickle|podi)-\d{2}$/.test(parts[0])) continue;
    if (parts.length !== 3) {
      throw new Error(`${sourceName} line ${index + 1} must have productId, sizeGrams, and price.`);
    }

    const [productId, sizeText, priceText] = parts;
    const sizeGrams = Number(sizeText);
    const amount = Number(priceText);
    if (!Number.isInteger(sizeGrams) || sizeGrams < 1 || !Number.isFinite(amount) || amount < 0) {
      throw new Error(`${sourceName} line ${index + 1} has an invalid size or price.`);
    }
    const key = `${productId}:${sizeGrams}`;
    if (prices.has(key)) throw new Error(`${sourceName} contains a duplicate price for ${key}.`);
    prices.set(key, { productId, sizeGrams, amount });
  }
  return prices;
}

export async function loadPriceRecords() {
  const [catalog, customerText, stockText] = await Promise.all([
    readCatalog(),
    readFile(customerPriceUrl, 'utf8'),
    readFile(stockPriceUrl, 'utf8'),
  ]);
  const customerPrices = parsePriceFile(customerText, 'customer_price.txt');
  const stockPrices = parsePriceFile(stockText, 'stock_price.txt');
  const productIds = new Set(catalog.map((product) => product.id));
  const productsById = new Map(catalog.map((product) => [product.id, product]));
  const records = [];

  for (const [key, customerPrice] of customerPrices) {
    const product = productsById.get(customerPrice.productId);
    if (!productIds.has(customerPrice.productId)) throw new Error(`Unknown product ${customerPrice.productId} in customer_price.txt.`);
    if (product.category === 'pickle' && product.categoryId >= 10 && customerPrice.sizeGrams === 400) {
      throw new Error(`400g prices are not allowed for ${product.id}.`);
    }
    const stockPrice = stockPrices.get(key);
    if (!stockPrice) throw new Error(`Missing stock price for ${key}.`);
    records.push({
      productId: customerPrice.productId,
      sizeGrams: customerPrice.sizeGrams,
      customerPrice: customerPrice.amount,
      stockPrice: stockPrice.amount,
    });
  }
  for (const key of stockPrices.keys()) {
    if (!customerPrices.has(key)) throw new Error(`Missing customer price for ${key}.`);
  }

  if (records.length !== 37) throw new Error(`Expected 37 product-size prices, found ${records.length}.`);
  return { catalog, records };
}

export async function seedCatalogAndPrices() {
  const { catalog, records } = await loadPriceRecords();
  await Promise.all([
    Product.bulkWrite(catalog.map((product) => ({
      updateOne: {
        filter: { id: product.id },
        update: { $set: product },
        upsert: true,
      },
    }))),
    Price.bulkWrite(records.map((record) => ({
      updateOne: {
        filter: { productId: record.productId, sizeGrams: record.sizeGrams },
        update: { $set: record },
        upsert: true,
      },
    }))),
  ]);

  await Inventory.bulkWrite(records.map((record) => ({
    updateOne: {
      filter: { productId: record.productId, sizeGrams: record.sizeGrams },
      update: {
        $setOnInsert: {
          productId: record.productId,
          sizeGrams: record.sizeGrams,
          quantity: 0,
        },
      },
      upsert: true,
    },
  })));
  await Setting.updateOne(
    { key: 'lowStockThreshold' },
    { $setOnInsert: { value: 5 } },
    { upsert: true },
  );
  await Setting.updateOne(
    { key: 'weeklyTrendingLowStockThreshold' },
    { $setOnInsert: { value: 10 } },
    { upsert: true },
  );
  return { catalog, records };
}
