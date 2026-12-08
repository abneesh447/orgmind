import type { ErrorRequestHandler } from 'express';
import multer from 'multer';
import { logger } from '../lib/logger.js';
import { UploadInputError } from '../modules/documents/document-storage.js';
import { DocumentBusyError } from '../modules/documents/documents.service.js';

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (error instanceof UploadInputError) {
    res.status(error.statusCode).json({ error: { code: error.code, message: error.message } });
    return;
  }
  if (error instanceof DocumentBusyError) {
    res.status(error.statusCode).json({ error: { code: error.code, message: error.message } });
    return;
  }
  if (error instanceof multer.MulterError) {
    const tooLarge = error.code === 'LIMIT_FILE_SIZE';
    const status = tooLarge ? 413 : 400;
    const code = tooLarge ? 'FILE_TOO_LARGE' : 'INVALID_UPLOAD';
    const message = tooLarge ? 'The document exceeds the configured upload limit.' : error.message;
    res.status(status).json({ error: { code, message } });
    return;
  }
  if (
    error instanceof Error &&
    (error.name === 'MongoTopologyClosedError' ||
      error.name === 'MongoServerSelectionError' ||
      error.name === 'MongoNetworkError')
  ) {
    res.status(503).json({
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'The database is not reachable right now. Try signing in again in a moment.',
        requestId: req.id,
      },
    });
    return;
  }
  logger.error({ err: error, requestId: req.id }, 'Unhandled request error');
  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred',
      requestId: req.id,
    },
  });
};
