import mongoose from 'mongoose';
import { CustomerOrder, Inventory, Price, Product, StockOrder } from './models.js';
import { normalizePhone, validateCustomerDetails } from '../shared/customerValidation.js';
import { registerDashboardRoutes } from './dashboardApi.js';

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function validateOrderItems(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 50) {
    throw new HttpError(400, 'Choose between 1 and 50 order items.');
  }
  const seen = new Set();
  for (const item of items) {
    if (!item || typeof item.productId !== 'string'
      || !Number.isInteger(item.sizeGrams) || !Number.isInteger(item.quantity)
      || item.quantity < 1 || item.quantity > 999) {
      throw new HttpError(400, 'Each item needs a product, valid pack size, and quantity from 1 to 999.');
    }
    const pickle = /^pickle-(\d{2})$/.exec(item.productId);
    if (pickle && Number(pickle[1]) >= 9 && Number(pickle[1]) <= 15 && item.sizeGrams === 400) {
      throw new HttpError(400, 'Pickles 9–15 are only available in 200g packs.');
    }
    const key = `${item.productId}:${item.sizeGrams}`;
    if (seen.has(key)) throw new HttpError(400, 'An order cannot contain the same product and size twice.');
    seen.add(key);
  }
}

function respondError(res, error) {
  if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
  if (error?.name === 'ValidationError' || error?.name === 'CastError') {
    return res.status(400).json({ error: 'The submitted data is invalid.' });
  }
  console.error('A PickRush API request failed.');
  return res.status(500).json({ error: 'The server could not complete the request.' });
}

async function getPricedItems(items, priceField) {
  validateOrderItems(items);
  const productIds = [...new Set(items.map((item) => item.productId))];
  const [products, prices] = await Promise.all([
    Product.find({ id: { $in: productIds } }).lean(),
    Price.find({ productId: { $in: productIds } }).lean(),
  ]);
  const productsById = new Map(products.map((product) => [product.id, product]));
  const pricesByKey = new Map(prices.map((price) => [`${price.productId}:${price.sizeGrams}`, price]));

  return items.map((item) => {
    const product = productsById.get(item.productId);
    const price = pricesByKey.get(`${item.productId}:${item.sizeGrams}`);
    if (!product || !price) throw new HttpError(400, 'The product or pack size is not available.');
    if (product.category === 'pickle' && product.categoryId >= 9 && item.sizeGrams === 400) {
      throw new HttpError(400, 'Pickles 9–15 are only available in 200g packs.');
    }
    const unitPrice = price[priceField];
    return {
      productId: product.id,
      productName: product.englishName,
      teluguName: product.teluguName,
      sizeGrams: item.sizeGrams,
      quantity: item.quantity,
      customerPrice: price.customerPrice,
      stockPrice: price.stockPrice,
      lineTotal: unitPrice * item.quantity,
      lineProfit: (price.customerPrice - price.stockPrice) * item.quantity,
    };
  });
}

async function buildProductList() {
  const [products, prices, inventory] = await Promise.all([
    Product.find().sort({ gridIndex: 1 }).lean(),
    Price.find().lean(),
    Inventory.find().lean(),
  ]);
  const inventoryByKey = new Map(inventory.map((entry) => [`${entry.productId}:${entry.sizeGrams}`, entry.quantity]));
  const pricesByProduct = new Map();
  for (const price of prices) {
    const productPrices = pricesByProduct.get(price.productId) || [];
    productPrices.push({
      sizeGrams: price.sizeGrams,
      customerPrice: price.customerPrice,
      stockPrice: price.stockPrice,
      availableQuantity: inventoryByKey.get(`${price.productId}:${price.sizeGrams}`) || 0,
    });
    pricesByProduct.set(price.productId, productPrices);
  }
  return products.map((product) => ({
    ...product,
    variants: (pricesByProduct.get(product.id) || []).sort((a, b) => a.sizeGrams - b.sizeGrams),
  }));
}

export function registerApiRoutes(app) {
  app.get('/api/products', async (req, res) => {
    try {
      return res.json({ products: await buildProductList() });
    } catch (error) {
      return respondError(res, error);
    }
  });

  app.get('/api/inventory', async (req, res) => {
    try {
      return res.json({ products: await buildProductList() });
    } catch (error) {
      return respondError(res, error);
    }
  });

  app.post('/api/orders', async (req, res) => {
    const { customerName, phone, address, items } = req.body || {};
    const customerErrors = validateCustomerDetails({ name: customerName, phone, address });
    if (customerErrors.name || customerErrors.phone || customerErrors.address) {
      return res.status(400).json({
        error: customerErrors.name || customerErrors.phone || customerErrors.address,
        fields: customerErrors,
      });
    }

    const session = await mongoose.startSession();
    try {
      let savedOrder;
      await session.withTransaction(async () => {
        const lines = await getPricedItems(items, 'customerPrice');
        for (const line of lines) {
          const inventory = await Inventory.findOne({
            productId: line.productId,
            sizeGrams: line.sizeGrams,
          }).session(session);
          if (!inventory || inventory.quantity < line.quantity) {
            const available = inventory?.quantity || 0;
            throw new HttpError(409, `Not enough stock for ${line.productName} ${line.sizeGrams}g. Available: ${available}.`);
          }
          const update = await Inventory.updateOne(
            { productId: line.productId, sizeGrams: line.sizeGrams, quantity: { $gte: line.quantity } },
            { $inc: { quantity: -line.quantity } },
            { session },
          );
          if (update.modifiedCount !== 1) {
            throw new HttpError(409, `Stock changed while confirming ${line.productName}. Refresh and try again.`);
          }
        }

        const totalCustomerCost = lines.reduce((sum, line) => sum + line.lineTotal, 0);
        const totalProfit = lines.reduce((sum, line) => sum + line.lineProfit, 0);
        [savedOrder] = await CustomerOrder.create([{
          customerName: customerName.trim(),
          phone: normalizePhone(phone),
          address: address.trim(),
          items: lines,
          totalCustomerCost,
          totalProfit,
        }], { session });
      });
      return res.status(201).json({ order: savedOrder });
    } catch (error) {
      return respondError(res, error);
    } finally {
      await session.endSession();
    }
  });

  app.post('/api/stock-orders', async (req, res) => {
    const { items, expectedArrivalAt } = req.body || {};
    const arrival = typeof expectedArrivalAt === 'string' ? new Date(expectedArrivalAt) : null;
    if (!arrival || !Number.isFinite(arrival.getTime()) || arrival.getTime() <= Date.now()) {
      return res.status(400).json({ error: 'Choose a future expected arrival date and time.' });
    }

    const session = await mongoose.startSession();
    try {
      let savedOrder;
      await session.withTransaction(async () => {
        const lines = await getPricedItems(items, 'stockPrice');
        const stockLines = lines.map(({ productId, productName, teluguName, sizeGrams, quantity, stockPrice, lineTotal }) => ({
          productId, productName, teluguName, sizeGrams, quantity, stockPrice, lineTotal,
        }));
        const totalCost = stockLines.reduce((sum, line) => sum + line.lineTotal, 0);
        [savedOrder] = await StockOrder.create([{
          items: stockLines,
          totalCost,
          expectedArrivalAt: arrival,
          status: 'pending',
        }], { session });
      });
      return res.status(201).json({ order: savedOrder });
    } catch (error) {
      return respondError(res, error);
    } finally {
      await session.endSession();
    }
  });

  app.get('/api/stock-orders', async (req, res) => {
    try {
      const orders = await StockOrder.find({ status: 'pending' }).sort({ expectedArrivalAt: 1, createdAt: -1 }).lean();
      return res.json({ orders });
    } catch (error) {
      return respondError(res, error);
    }
  });

  app.patch('/api/stock-orders/:id/arrive', async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ error: 'Invalid stock order ID.' });
    }

    const session = await mongoose.startSession();
    try {
      let arrivedOrder;
      await session.withTransaction(async () => {
        const order = await StockOrder.findById(req.params.id).session(session);
        if (!order) throw new HttpError(404, 'Stock order not found.');
        if (order.status !== 'pending') throw new HttpError(409, 'This stock order has already been received.');
        if (order.expectedArrivalAt.getTime() > Date.now()) {
          throw new HttpError(409, 'This stock order has not reached its expected arrival time yet.');
        }

        for (const line of order.items) {
          const filter = { productId: line.productId, sizeGrams: line.sizeGrams };
          const update = await Inventory.updateOne(filter, { $inc: { quantity: line.quantity } }, { session });
          if (update.matchedCount === 0) {
            await Inventory.create([{
              ...filter,
              quantity: line.quantity,
            }], { session });
          }
        }
        order.status = 'arrived';
        order.arrivedAt = new Date();
        await order.save({ session });
        arrivedOrder = order;
      });
      return res.json({ order: arrivedOrder });
    } catch (error) {
      return respondError(res, error);
    } finally {
      await session.endSession();
    }
  });

  registerDashboardRoutes(app);
}
