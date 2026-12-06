import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import authRouter from './routes/auth.js';
import categoriesRouter from './routes/categories.js';
import transactionsRouter from './routes/transactions.js';
import budgetRouter from './routes/budget.js';
import remindersRouter from './routes/reminders.js';
import goalsRouter from './routes/goals.js';
import exportRouter from './routes/export.js';
import meRouter from './routes/me.js';
import ratesRouter from './routes/rates.js';
import internalRouter from './routes/internal.js';

export function createApp() {
  const app = express();

  const allowedOrigin = (process.env.CLIENT_URL || 'http://localhost:5173')
    .trim()
    .replace(/\/+$/, '');

  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigin,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '100kb' }));

  // Health check that actively verifies the MongoDB connection
  app.get('/health', async (_req, res) => {
    try {
      if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
        return res.status(503).json({ ok: false, database: 'disconnected' });
      }
      await mongoose.connection.db.admin().command({ ping: 1 });
      return res.json({ ok: true, database: 'connected' });
    } catch {
      return res.status(503).json({ ok: false, database: 'disconnected' });
    }
  });

  app.use('/api/auth', authRouter);
  app.use('/api/categories', categoriesRouter);
  app.use('/api/transactions', transactionsRouter);
  app.use('/api/budget', budgetRouter);
  app.use('/api/reminders', remindersRouter);
  app.use('/api/goals', goalsRouter);
  app.use('/api/export', exportRouter);
  app.use('/api/me', meRouter);
  app.use('/api/rates', ratesRouter);
  app.use('/internal', internalRouter);

  // Friendly fallback for unknown API routes
  app.use((_req, res) => {
    res.status(404).json({ error: 'Route not found.' });
  });

  return app;
}

export default createApp;
