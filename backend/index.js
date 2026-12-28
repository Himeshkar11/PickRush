import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import dotenvExpand from 'dotenv-expand';
import express from 'express';
import mongoose from 'mongoose';
import { registerApiRoutes } from './api.js';
import { CustomerOrder } from './models.js';
import { seedCatalogAndPrices } from './pricing.js';

dotenvExpand.expand(dotenv.config({
  path: fileURLToPath(new URL('../.env', import.meta.url)),
}));

const app = express();
const port = Number(process.env.PORT || 3001);
const projectRoot = fileURLToPath(new URL('./', import.meta.url));
const production = process.env.NODE_ENV === 'production';
const configuredOrigins = (process.env.FRONTEND_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const allowedOrigins = new Set(configuredOrigins);

function safeErrorMessage(error) {
  const message = error instanceof Error
    ? `${error.name}: ${error.message}`
    : String(error);
  return message.replace(/mongodb(?:\+srv)?:\/\/\S+/gi, '[MongoDB URI redacted]');
}

if (!production) {
  allowedOrigins.add('http://localhost:5173');
  allowedOrigins.add('http://127.0.0.1:5173');
}

app.disable('x-powered-by');
app.use((req, res, next) => {
  const origin = req.get('Origin');
  if (!origin) return next();
  if (!allowedOrigins.has(origin)) {
    return res.status(403).json({ error: 'Origin is not allowed.' });
  }
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Max-Age', '600');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  return next();
});
app.use(express.json({ limit: '1mb' }));
app.use('/images', express.static(path.join(projectRoot, 'public', 'images')));
app.get('/', (_req, res) => res.send('PickRush backend is running'));
app.get('/health', (_req, res) => res.json({ status: 'ok' }));
app.get('/api/health', (_req, res) => {
  const ready = mongoose.connection.readyState === 1;
  return res.status(ready ? 200 : 503).json({ status: ready ? 'ok' : 'unavailable' });
});
registerApiRoutes(app);
app.use('/api', (_req, res) => res.status(404).json({ error: 'API endpoint not found.' }));

app.use((error, req, res, next) => {
  if (error instanceof SyntaxError && 'body' in error) {
    return res.status(400).json({ error: 'Request body must be valid JSON.' });
  }
  console.error('Unexpected server error.');
  return res.status(500).json({ error: 'The server could not complete the request.' });
});

let startupStage = 'configuration validation';
try {
  if (!process.env.MONGODB_URI) {
    throw new Error('Missing required environment variable: MONGODB_URI.');
  }
  if (production && allowedOrigins.size === 0) {
    throw new Error('Missing required environment variable: FRONTEND_ORIGINS must list the allowed frontend origin(s).');
  }

  startupStage = 'MongoDB connection';
  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: process.env.MONGODB_DB || 'daybook',
  });

  startupStage = 'catalog and price initialization';
  await seedCatalogAndPrices();

  startupStage = 'legacy customer-order migration';
  await CustomerOrder.updateMany(
    { $or: [{ address: { $exists: false } }, { address: null }, { address: '' }] },
    { $set: { address: 'Not recorded on legacy order' } },
  );

  startupStage = 'legacy delivery-status migration';
  await CustomerOrder.updateMany(
    { deliveryStatus: { $exists: false } },
    { $set: { deliveryStatus: 'pending' } },
  );

  startupStage = 'HTTP server startup';
  const server = await new Promise((resolve, reject) => {
    const listeningServer = app.listen(port, '0.0.0.0');
    listeningServer.once('error', reject);
    listeningServer.once('listening', () => resolve(listeningServer));
  });
  console.log(`PickRush API listening on port ${port}.`);

  let shuttingDown = false;
  async function shutdown() {
    if (shuttingDown) return;
    shuttingDown = true;
    try {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    } finally {
      await mongoose.disconnect();
    }
  }

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      shutdown().catch((error) => {
        console.error(`PickRush did not shut down cleanly: ${safeErrorMessage(error)}`);
        process.exitCode = 1;
      });
    });
  }
} catch (error) {
  console.error(`PickRush startup failed during ${startupStage}: ${safeErrorMessage(error)}`);
  try {
    await mongoose.disconnect();
  } catch (disconnectError) {
    console.error(`MongoDB cleanup after startup failure also failed: ${safeErrorMessage(disconnectError)}`);
  }
  process.exitCode = 1;
}
