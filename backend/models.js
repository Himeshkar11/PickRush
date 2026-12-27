import mongoose from 'mongoose';

const { Schema } = mongoose;

const productSchema = new Schema({
  id: { type: String, required: true, unique: true },
  category: { type: String, enum: ['pickle', 'podi'], required: true },
  categoryId: { type: Number, required: true, min: 1 },
  gridIndex: { type: Number, required: true, min: 1, max: 28 },
  englishName: { type: String, required: true },
  teluguName: { type: String, required: true },
  imagePath: { type: String, required: true },
}, { versionKey: false });

const priceSchema = new Schema({
  productId: { type: String, required: true },
  sizeGrams: { type: Number, required: true, min: 1 },
  customerPrice: { type: Number, required: true, min: 0 },
  stockPrice: { type: Number, required: true, min: 0 },
}, { versionKey: false });
priceSchema.index({ productId: 1, sizeGrams: 1 }, { unique: true });

const inventorySchema = new Schema({
  productId: { type: String, required: true },
  sizeGrams: { type: Number, required: true, min: 1 },
  quantity: { type: Number, required: true, min: 0, default: 0 },
}, { versionKey: false });
inventorySchema.index({ productId: 1, sizeGrams: 1 }, { unique: true });

const orderLineSchema = new Schema({
  productId: { type: String, required: true },
  productName: { type: String, required: true },
  teluguName: { type: String, required: true },
  sizeGrams: { type: Number, required: true, min: 1 },
  quantity: { type: Number, required: true, min: 1 },
  customerPrice: { type: Number, required: true, min: 0 },
  stockPrice: { type: Number, required: true, min: 0 },
  lineTotal: { type: Number, required: true, min: 0 },
  lineProfit: { type: Number, required: true },
}, { _id: false });

const customerOrderSchema = new Schema({
  customerName: { type: String, required: true, trim: true, maxlength: 100 },
  phone: { type: String, required: true },
  address: { type: String, required: true, trim: true, maxlength: 300 },
  deliveryStatus: { type: String, enum: ['pending', 'delivered'], default: 'pending', required: true },
  items: { type: [orderLineSchema], required: true, validate: (items) => items.length > 0 },
  totalCustomerCost: { type: Number, required: true, min: 0 },
  totalProfit: { type: Number, required: true },
}, { timestamps: { createdAt: true, updatedAt: false } });
customerOrderSchema.index({ createdAt: -1 });

const stockOrderLineSchema = new Schema({
  productId: { type: String, required: true },
  productName: { type: String, required: true },
  teluguName: { type: String, required: true },
  sizeGrams: { type: Number, required: true, min: 1 },
  quantity: { type: Number, required: true, min: 1 },
  stockPrice: { type: Number, required: true, min: 0 },
  lineTotal: { type: Number, required: true, min: 0 },
}, { _id: false });

const stockOrderSchema = new Schema({
  items: { type: [stockOrderLineSchema], required: true, validate: (items) => items.length > 0 },
  totalCost: { type: Number, required: true, min: 0 },
  expectedArrivalAt: { type: Date, required: true },
  status: { type: String, enum: ['pending', 'arrived'], default: 'pending', required: true },
  arrivedAt: { type: Date, default: null },
}, { timestamps: true });
stockOrderSchema.index({ status: 1, expectedArrivalAt: 1 });

const settingSchema = new Schema({
  key: { type: String, required: true, unique: true },
  value: { type: Schema.Types.Mixed, required: true },
}, { versionKey: false });

export const Product = mongoose.model('Product', productSchema, 'products');
export const Price = mongoose.model('Price', priceSchema, 'prices');
export const Inventory = mongoose.model('Inventory', inventorySchema, 'inventory');
export const CustomerOrder = mongoose.model('CustomerOrder', customerOrderSchema, 'customerOrders');
export const StockOrder = mongoose.model('StockOrder', stockOrderSchema, 'stockOrders');
export const Setting = mongoose.model('Setting', settingSchema, 'settings');
