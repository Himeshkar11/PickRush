import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import dotenvExpand from 'dotenv-expand';
import express from 'express';
import mongoose from 'mongoose';
import { registerApiRoutes } from './api.js';
import { CustomerOrder } from './models.js';
import { seedCatalogAndPrices } from './pricing.js';

dotenvExpand.expand(dotenv.config());

const app = express();
const port = Number(process.env.PORT || 3001);
const projectRoot = fileURLToPath(new URL('../', import.meta.url));

if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI is required in the server environment.');
  process.exit(1);
}
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
app.use('/images', express.static(path.join(projectRoot, 'util', 'images')));
registerApiRoutes(app);

app.use((error, req, res, next) => {
  if (error instanceof SyntaxError && 'body' in error) {
    return res.status(400).json({ error: 'Request body must be valid JSON.' });
  }
  console.error('Unexpected server error.');
  return res.status(500).json({ error: 'The server could not complete the request.' });
});

try {
  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: process.env.MONGODB_DB || 'daybook',
  });
  await seedCatalogAndPrices();
  await CustomerOrder.updateMany(
    { $or: [{ address: { $exists: false } }, { address: null }, { address: '' }] },
    { $set: { address: 'Not recorded on legacy order' } },
  );
  await CustomerOrder.updateMany(
    { deliveryStatus: { $exists: false } },
    { $set: { deliveryStatus: 'pending' } },
  );
  app.listen(port, '127.0.0.1', () => {
    console.log(`PickRush API listening on port ${port}.`);
  });
} catch {
  console.error('PickRush could not connect to MongoDB or load its price data. Check the connection and price files.');
  process.exit(1);
}
