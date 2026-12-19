import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import crypto from 'node:crypto';

export function attachRequestId(req: Request, _res: Response, next: NextFunction): void {
  req.requestId = (req.headers['x-request-id'] as string) || `rr_${crypto.randomBytes(6).toString('hex')}`;
  next();
}

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    console.info(JSON.stringify({ id: req.requestId, method: req.method, path: req.originalUrl, status: res.statusCode, ms }));
  });
  next();
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation failed',
      code: 'VALIDATION_ERROR',
      requestId: req.requestId,
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
    return;
  }

  const message = err instanceof Error ? err.message : 'Unexpected server error';
  const status = /invalid status transition|not found|not permitted/i.test(message)
    ? 400
    : /forbidden|do not own|not assigned|verified provider profile required/i.test(message)
      ? 403
      : /unauthorized/i.test(message)
        ? 401
        : 500;

  if (status === 500) {
    console.error(`[${req.requestId}]`, err);
  }

  res.status(status).json({
    error: status === 500 ? 'Internal server error' : message,
    code: status === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR',
    requestId: req.requestId,
  });
}
