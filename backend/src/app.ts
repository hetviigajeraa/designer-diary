import express, { type ErrorRequestHandler } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { ZodError } from 'zod';
import { config } from './config.js';
import { ApiError } from './lib/errors.js';
import { catalog } from './routes/catalog.js';
import { checkout } from './routes/checkout.js';
import { account } from './routes/account.js';
import { admin } from './routes/admin.js';

export const app = express();
app.set('trust proxy', config.TRUST_PROXY);
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: config.origins, allowedHeaders: ['Content-Type', 'Authorization', 'X-Order-Token'] }));
app.use(express.json({ limit: '100kb' }));
app.use('/api', rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false }));

app.get('/api/health', (_req, res) => { res.json({ ok: true }); });
app.use('/api/account', account);
app.use('/api/admin', admin);
app.use('/api', catalog);
app.use('/api', checkout);
app.use((_req, res) => { res.status(404).json({ error: 'Not found', code: 'NOT_FOUND' }); });

const onError: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    const fields = Object.fromEntries(err.issues.map((i) => [i.path.join('.'), i.message]));
    res.status(400).json({ error: err.issues[0]?.message ?? 'Invalid request', code: 'VALIDATION', fields });
  } else if (err instanceof ApiError) {
    res.status(err.status).json({ error: err.message, code: err.code });
  } else if (err instanceof multer.MulterError) {
    res.status(400).json({ error: 'Upload an image under 5 MB.', code: 'UPLOAD' });
  } else if (err?.type === 'entity.parse.failed' || err?.type === 'entity.too.large') {
    res.status(400).json({ error: 'Invalid request body', code: 'VALIDATION' });
  } else {
    console.error(err);
    res.status(500).json({ error: 'Something went wrong. Please try again.', code: 'SERVER' });
  }
};
app.use(onError);
