import mongoose from 'mongoose';
import { CustomerOrder, Inventory, Product, Setting, StockOrder } from './models.js';

const TIME_ZONE = 'Asia/Kolkata';
const DAY_FORMAT = '%Y-%m-%d';

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function isValidDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function addDays(dateOnly, days) {
  const date = new Date(`${dateOnly}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function istStartOfDay(dateOnly) {
  return new Date(`${dateOnly}T00:00:00.000+05:30`);
}

function dateInTimezone(value) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(value);
  const fields = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${fields.year}-${fields.month}-${fields.day}`;
}

function getDateRange(from, to) {
  if (!isValidDateOnly(from) || !isValidDateOnly(to)) {
    throw new RequestError(400, 'Provide valid from and to dates in YYYY-MM-DD format.');
  }
  if (from > to) throw new RequestError(400, 'The from date must not be after the to date.');
  return {
    start: istStartOfDay(from),
    end: istStartOfDay(addDays(to, 1)),
  };
}

function getMonthRange(month) {
  if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new RequestError(400, 'Provide a month in YYYY-MM format.');
  }
  const [year, monthNumber] = month.split('-').map(Number);
  const start = `${month}-01`;
  const nextMonth = new Date(Date.UTC(year, monthNumber, 1)).toISOString().slice(0, 10);
  return { start: istStartOfDay(start), end: istStartOfDay(nextMonth) };
}

function getCurrentIstWeekRange(now = new Date()) {
  const today = dateInTimezone(now);
  const weekday = new Date(`${today}T00:00:00.000Z`).getUTCDay();
  const monday = addDays(today, -((weekday + 6) % 7));
  return { start: istStartOfDay(monday), end: istStartOfDay(addDays(today, 1)) };
}

function errorResponse(res, error) {
  if (error instanceof RequestError) return res.status(error.status).json({ error: error.message });
  if (error?.name === 'CastError') return res.status(400).json({ error: 'The requested order ID is invalid.' });
  console.error('A PickRush dashboard request failed.');
  return res.status(500).json({ error: 'The server could not complete the request.' });
}

function dateMatch(range) {
  return { createdAt: { $gte: range.start, $lt: range.end } };
}

function rangeFromQuery(query) {
  return getDateRange(query.from, query.to);
}

export function registerDashboardRoutes(app) {
  app.get('/api/dashboard/summary', async (req, res) => {
    try {
      const range = rangeFromQuery(req.query);
      const [summary = { sales: 0, cost: 0, profit: 0, orderCount: 0 }] = await CustomerOrder.aggregate([
        { $match: dateMatch(range) },
        {
          $group: {
            _id: null,
            sales: { $sum: '$totalCustomerCost' },
            cost: { $sum: { $subtract: ['$totalCustomerCost', '$totalProfit'] } },
            profit: { $sum: '$totalProfit' },
            orderCount: { $sum: 1 },
          },
        },
        { $project: { _id: 0, sales: 1, cost: 1, profit: 1, orderCount: 1 } },
      ]);
      return res.json({ summary });
    } catch (error) {
      return errorResponse(res, error);
    }
  });

  app.get('/api/dashboard/sales-by-day', async (req, res) => {
    try {
      const range = rangeFromQuery(req.query);
      const days = await CustomerOrder.aggregate([
        { $match: dateMatch(range) },
        {
          $group: {
            _id: { $dateToString: { format: DAY_FORMAT, date: '$createdAt', timezone: TIME_ZONE } },
            sales: { $sum: '$totalCustomerCost' },
            profit: { $sum: '$totalProfit' },
          },
        },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, date: '$_id', sales: 1, profit: 1 } },
      ]);
      return res.json({ days });
    } catch (error) {
      return errorResponse(res, error);
    }
  });

  app.get('/api/dashboard/trending', async (req, res) => {
    try {
      const range = rangeFromQuery(req.query);
      const category = req.query.category || 'all';
      if (!['all', 'pickle', 'podi'].includes(category)) {
        throw new RequestError(400, 'Category must be all, pickle, or podi.');
      }
      const pipeline = [
        { $match: dateMatch(range) },
        { $unwind: '$items' },
        {
          $group: {
            _id: '$items.productId',
            quantitySold: { $sum: '$items.quantity' },
            revenue: { $sum: '$items.lineTotal' },
          },
        },
        {
          $lookup: {
            from: Product.collection.name,
            localField: '_id',
            foreignField: 'id',
            as: 'product',
          },
        },
        { $unwind: '$product' },
      ];
      if (category !== 'all') pipeline.push({ $match: { 'product.category': category } });
      pipeline.push(
        {
          $project: {
            _id: 0,
            productId: '$_id',
            name: '$product.englishName',
            teluguName: '$product.teluguName',
            category: '$product.category',
            quantitySold: 1,
            revenue: 1,
          },
        },
        { $sort: { quantitySold: -1, revenue: -1, name: 1 } },
        { $limit: 50 },
      );
      return res.json({ products: await CustomerOrder.aggregate(pipeline) });
    } catch (error) {
      return errorResponse(res, error);
    }
  });

  app.get('/api/dashboard/calendar', async (req, res) => {
    try {
      const range = getMonthRange(req.query.month);
      const orderMatch = { $match: dateMatch(range) };
      const [dailySales, productDays] = await Promise.all([
        CustomerOrder.aggregate([
          orderMatch,
          {
            $group: {
              _id: { $dateToString: { format: DAY_FORMAT, date: '$createdAt', timezone: TIME_ZONE } },
              sales: { $sum: '$totalCustomerCost' },
              orderCount: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ]),
        CustomerOrder.aggregate([
          orderMatch,
          { $unwind: '$items' },
          {
            $addFields: {
              dayKey: { $dateToString: { format: DAY_FORMAT, date: '$createdAt', timezone: TIME_ZONE } },
            },
          },
          {
            $group: {
              _id: { date: '$dayKey', productId: '$items.productId' },
              quantity: { $sum: '$items.quantity' },
            },
          },
          {
            $lookup: {
              from: Product.collection.name,
              localField: '_id.productId',
              foreignField: 'id',
              as: 'product',
            },
          },
          { $unwind: '$product' },
          {
            $project: {
              _id: 0,
              date: '$_id.date',
              productId: '$_id.productId',
              name: '$product.englishName',
              category: '$product.category',
              quantity: 1,
            },
          },
          { $sort: { quantity: -1, name: 1 } },
        ]),
      ]);

      const daysByDate = new Map(dailySales.map((day) => [day._id, {
        date: day._id,
        sales: day.sales,
        orderCount: day.orderCount,
        products: [],
      }]));
      for (const product of productDays) {
        const day = daysByDate.get(product.date);
        if (day) day.products.push(product);
      }
      return res.json({ month: req.query.month, days: [...daysByDate.values()] });
    } catch (error) {
      return errorResponse(res, error);
    }
  });

  app.get('/api/dashboard/reminders', async (_req, res) => {
    try {
      const now = new Date();
      const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      const [upcomingStockArrivals, overdueStock] = await Promise.all([
        StockOrder.find({
          status: 'pending',
          expectedArrivalAt: { $gte: now, $lte: nextWeek },
        }).sort({ expectedArrivalAt: 1 }).lean(),
        StockOrder.find({
          status: 'pending',
          expectedArrivalAt: { $lt: now },
        }).sort({ expectedArrivalAt: 1 }).lean(),
      ]);
      return res.json({ upcomingStockArrivals, overdueStock });
    } catch (error) {
      return errorResponse(res, error);
    }
  });

  app.get('/api/dashboard/low-stock', async (_req, res) => {
    try {
      const [baseSetting, trendingSetting] = await Promise.all([
        Setting.findOneAndUpdate(
          { key: 'lowStockThreshold' },
          { $setOnInsert: { value: 5 } },
          { upsert: true, new: true },
        ).lean(),
        Setting.findOneAndUpdate(
          { key: 'weeklyTrendingLowStockThreshold' },
          { $setOnInsert: { value: 10 } },
          { upsert: true, new: true },
        ).lean(),
      ]);
      const threshold = Number(baseSetting.value);
      const trendingThreshold = Number(trendingSetting.value);
      const week = getCurrentIstWeekRange();
      const weeklyTopProducts = await CustomerOrder.aggregate([
        { $match: { createdAt: { $gte: week.start, $lt: week.end } } },
        { $unwind: '$items' },
        { $group: { _id: '$items.productId', quantitySold: { $sum: '$items.quantity' } } },
        { $sort: { quantitySold: -1, _id: 1 } },
        { $limit: 5 },
      ]);
      const trendingProductIds = weeklyTopProducts.map((product) => product._id);
      const items = await Inventory.aggregate([
        {
          $lookup: {
            from: Product.collection.name,
            localField: 'productId',
            foreignField: 'id',
            as: 'product',
          },
        },
        { $unwind: '$product' },
        {
          $addFields: {
            alertThreshold: {
              $cond: [
                { $in: ['$productId', trendingProductIds] },
                trendingThreshold,
                threshold,
              ],
            },
          },
        },
        { $match: { $expr: { $lt: ['$quantity', '$alertThreshold'] } } },
        {
          $project: {
            _id: 0,
            productId: 1,
            productName: '$product.englishName',
            teluguName: '$product.teluguName',
            category: '$product.category',
            sizeGrams: 1,
            quantity: 1,
            alertThreshold: 1,
            isTrending: { $in: ['$productId', trendingProductIds] },
          },
        },
        { $sort: { quantity: 1, productName: 1, sizeGrams: 1 } },
      ]);
      return res.json({ threshold, trendingThreshold, items });
    } catch (error) {
      return errorResponse(res, error);
    }
  });

  app.get('/api/orders', async (req, res) => {
    try {
      const range = rangeFromQuery(req.query);
      const page = Number(req.query.page || 1);
      const limit = Number(req.query.limit || 20);
      if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new RequestError(400, 'Page must be positive and limit must be from 1 to 100.');
      }
      const [result = { orders: [], total: 0 }] = await CustomerOrder.aggregate([
        { $match: dateMatch(range) },
        { $sort: { createdAt: -1 } },
        {
          $facet: {
            orders: [
              { $skip: (page - 1) * limit },
              { $limit: limit },
              {
                $project: {
                  customerName: 1,
                  createdAt: 1,
                  deliveryStatus: 1,
                  itemCount: { $size: '$items' },
                  totalCustomerCost: 1,
                  totalProfit: 1,
                },
              },
            ],
            count: [{ $count: 'total' }],
          },
        },
        {
          $project: {
            orders: 1,
            total: { $ifNull: [{ $arrayElemAt: ['$count.total', 0] }, 0] },
          },
        },
      ]);
      return res.json({
        orders: result.orders,
        page,
        limit,
        total: result.total,
        pages: Math.max(1, Math.ceil(result.total / limit)),
      });
    } catch (error) {
      return errorResponse(res, error);
    }
  });

  app.get('/api/orders/:id', async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) throw new RequestError(400, 'The requested order ID is invalid.');
      const order = await CustomerOrder.findById(req.params.id).lean();
      if (!order) throw new RequestError(404, 'Order not found.');
      return res.json({ order });
    } catch (error) {
      return errorResponse(res, error);
    }
  });

  app.patch('/api/orders/:id/delivered', async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) throw new RequestError(400, 'The requested order ID is invalid.');
      const order = await CustomerOrder.findById(req.params.id);
      if (!order) throw new RequestError(404, 'Order not found.');
      if (order.deliveryStatus === 'delivered') throw new RequestError(409, 'This order is already marked as delivered.');
      order.deliveryStatus = 'delivered';
      await order.save();
      return res.json({ order: { _id: order._id, deliveryStatus: order.deliveryStatus } });
    } catch (error) {
      return errorResponse(res, error);
    }
  });
}

export const dashboardDateRange = getDateRange;
export const dashboardMonthRange = getMonthRange;
