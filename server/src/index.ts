import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { attachRequestId, errorHandler, requestLogger } from './middleware/errorHandler.js';
import { publicRouter } from './routes/publicRoutes.js';
import { protectedRouter, webhookRouter } from './routes/protectedRoutes.js';

const app = express();

app.use(helmet());
app.use(cors({
  origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
  credentials: true,
}));
app.use(attachRequestId);
app.use(requestLogger);

// Capture rawBody strictly for webhook HMAC verification
app.use('/api/webhooks', express.json({
  limit: '1mb',
  verify: (req, _res, buf) => {
    (req as express.Request & { rawBody?: string }).rawBody = buf.toString('utf8');
  },
}), webhookRouter);

app.use(express.json({ limit: '8mb' }));

const generalLimiter = rateLimit({ windowMs: 60_000, max: 120, standardHeaders: true, legacyHeaders: false });
const diagnosisLimiter = rateLimit({ windowMs: 60_000, max: 20, standardHeaders: true, legacyHeaders: false });
const sosLimiter = rateLimit({ windowMs: 60_000, max: 15, standardHeaders: true, legacyHeaders: false });

app.use('/api', generalLimiter);
app.use('/api/diagnosis', diagnosisLimiter);
app.use('/api/requests', sosLimiter);

app.use('/api', publicRouter);
app.use('/api', protectedRouter);

app.use((_req, res) => {
  res.status(404).json({ error: 'API route not found', code: 'NOT_FOUND' });
});

app.use(errorHandler);

app.listen(env.PORT, () => {
  console.info(`RoadRescue AI API running on http://localhost:${env.PORT}`);
});
