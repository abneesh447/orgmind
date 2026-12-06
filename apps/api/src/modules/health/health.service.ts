import type { HealthResponse } from '@orgmind/shared';
import { env } from '../../config/env.js';
import { checkMongo, checkRedis } from '../../lib/connections.js';

export async function getHealth(): Promise<{ status: number; body: HealthResponse }> {
  const redisRequired = env.RATE_LIMIT_STORE === 'redis' || env.INGESTION_MODE === 'queue';
  const [mongodb, redis] = await Promise.all([
    checkMongo(),
    redisRequired ? checkRedis() : Promise.resolve(false),
  ]);
  const connected = mongodb && (!redisRequired || redis);
  return {
    status: connected ? 200 : 503,
    body: {
      status: connected ? 'ok' : 'degraded',
      services: {
        api: 'ok',
        mongodb: mongodb ? 'connected' : 'disconnected',
        redis: redis ? 'connected' : 'disconnected',
      },
      timestamp: new Date().toISOString(),
    },
  };
}
