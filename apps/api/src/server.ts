import './polyfill.js';
import { app } from './app.js';
import { env } from './config/env.js';
import { closeConnections } from './lib/connections.js';
import { logger } from './lib/logger.js';
import { shutdownTelemetry } from './lib/telemetry.js';
import {
  closeDocumentIngestionQueue,
  startDocumentIngestionWorker,
} from './modules/documents/document-ingestion.queue.js';

let closing = false;
const documentWorker = env.INGESTION_MODE === 'inline' ? undefined : startDocumentIngestionWorker();
const port = Number(process.env.PORT ?? env.API_PORT);
const server = app.listen(port, () => logger.info({ port }, 'OrgMind API listening'));

async function shutdown(signal: string): Promise<void> {
  if (closing) return;
  closing = true;
  logger.info({ signal }, 'Shutting down');
  server.close(async (error) => {
    if (error) logger.error({ err: error }, 'HTTP server close failed');
    await Promise.allSettled([
      documentWorker?.close() ?? Promise.resolve(),
      closeDocumentIngestionQueue(),
    ]);
    await shutdownTelemetry();
    await closeConnections();
    process.exit(error ? 1 : 0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
