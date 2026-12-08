import './polyfill.js';
import { randomUUID } from 'node:crypto';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Request } from 'express';
import { toNodeHandler } from 'better-auth/node';
import { auth } from './auth/auth.js';
import { env } from './config/env.js';
import { logger } from './lib/logger.js';
import { ensureMongoConnected } from './lib/connections.js';
import { startTelemetry } from './lib/telemetry.js';
import { runMigrations } from './db/migrations/runner.js';
import { healthRouter } from './modules/health/health.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { googleDriveOAuthCallbackController } from './modules/integrations/google-drive.controller.js';
import { organizationsRouter } from './modules/organizations/organizations.routes.js';
import { errorHandler } from './middleware/errors.js';
import { rejectMongoOperatorKeys } from './middleware/reject-nosql-operators.js';
import {
  authRateLimiter,
  ensureRateLimitStore,
  registrationRateLimiter,
} from './middleware/rate-limit.js';

export const app = express();
app.disable('x-powered-by');
if (env.NODE_ENV === 'production') app.set('trust proxy', 1);
app.use((req, _res, next) => {
  req.id = randomUUID();
  next();
});
app.use(async (req, _res, next) => {
  if ((req.url ?? '').split('?')[0] === '/health') {
    next();
    return;
  }
  try {
    await ensureMongoConnected();
    next();
  } catch (error) {
    next(error);
  }
});
app.use((req, res, next) => {
  const callbackPath = '/integrations/google-drive/callback';
  if ((req.url ?? '').split('?')[0] === callbackPath) {
    const callbackUrl = new URL(req.url ?? callbackPath, 'http://localhost');
    res.locals.googleDriveOAuthQuery = {
      code: callbackUrl.searchParams.get('code'),
      state: callbackUrl.searchParams.get('state'),
      error: callbackUrl.searchParams.get('error'),
    };
    req.url = callbackPath;
    req.originalUrl = callbackPath;
  }
  next();
});
app.use(
  pinoHttp({
    logger,
    genReqId: (req) => (req as Request).id,
    autoLogging: {
      ignore: (req) => {
        if (env.NODE_ENV === 'production' || req.method !== 'GET') return false;
        const path = req.url?.split('?')[0] ?? '';
        return path === '/health' || /^\/organizations\/[^/]+\/documents(?:\/[^/]+)?$/.test(path);
      },
    },
  }),
);
app.use(
  (
    helmet as unknown as (_options: {
      contentSecurityPolicy?: unknown;
      frameguard?: unknown;
      referrerPolicy?: unknown;
    }) => express.RequestHandler
  )({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
    frameguard: { action: 'deny' },
    referrerPolicy: { policy: 'no-referrer' },
  }),
);
app.use(cors({ origin: env.WEB_ORIGIN, credentials: true }));
app.use('/api/auth/sign-in/email', ensureRateLimitStore, authRateLimiter);
app.use('/api/auth/sign-up/email', ensureRateLimitStore, registrationRateLimiter);
app.all('/api/auth/*splat', toNodeHandler(auth));
app.use(express.json({ limit: '1mb' }));
app.use(rejectMongoOperatorKeys);
app.use('/health', healthRouter);
app.use('/auth', authRouter);
app.get('/integrations/google-drive/callback', googleDriveOAuthCallbackController);
app.use('/organizations', organizationsRouter);
app.use((_req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
});
app.use(errorHandler);

export default app;

startTelemetry();
void bootstrapDatabase();

async function bootstrapDatabase(attempt = 1): Promise<void> {
  try {
    await ensureMongoConnected();
    await runMigrations();
    logger.info('Database indexes are ready');
  } catch (error) {
    if (attempt >= 5) {
      logger.warn(
        { err: error },
        'Database bootstrap unavailable; run pnpm db:migrate when MongoDB is ready',
      );
      return;
    }
    logger.warn({ err: error, attempt }, 'Database bootstrap failed; retrying');
    await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
    await bootstrapDatabase(attempt + 1);
  }
}
