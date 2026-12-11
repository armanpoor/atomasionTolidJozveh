import zlib from 'node:zlib';
import type { NextFunction, Request, Response } from 'express';

const MIN_COMPRESS_BYTES = 1024;

function shouldCompressContentType(contentType: unknown): boolean {
  if (typeof contentType !== 'string') return false;
  const lower = contentType.toLowerCase();
  if (lower.includes('text/event-stream')) return false;
  return (
    lower.includes('application/json') ||
    lower.includes('text/plain') ||
    lower.includes('text/html') ||
    lower.includes('text/css') ||
    lower.includes('text/markdown') ||
    lower.includes('application/javascript') ||
    lower.includes('text/javascript') ||
    lower.includes('image/svg+xml')
  );
}

/**
 * Lightweight zero-dependency Express gzip compression middleware for JSON & text payloads.
 * Preserves binary downloads (.docx, .pdf) and Server-Sent Events (text/event-stream) untouched.
 */
export function createGzipApiMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const acceptEncoding = String(req.headers['accept-encoding'] || '').toLowerCase();
    if (!acceptEncoding.includes('gzip')) {
      next();
      return;
    }

    const originalJson = res.json.bind(res);
    const originalSend = res.send.bind(res);

    const sendCompressedBuffer = (rawBuffer: Buffer) => {
      if (
        res.headersSent ||
        res.hasHeader('Content-Encoding') ||
        rawBuffer.byteLength < MIN_COMPRESS_BYTES
      ) {
        originalSend(rawBuffer);
        return;
      }
      zlib.gzip(rawBuffer, { level: zlib.constants.Z_BEST_SPEED }, (err, compressed) => {
        if (err || !compressed || res.headersSent) {
          originalSend(rawBuffer);
          return;
        }
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.removeHeader('Content-Length');
        originalSend(compressed);
      });
    };

    res.json = ((body?: unknown) => {
      if (res.headersSent) {
        return originalJson(body);
      }
      const acceptEnc = String(req.headers['accept-encoding'] || '').toLowerCase();
      if (!acceptEnc.includes('gzip')) {
        return originalJson(body);
      }
      try {
        const jsonStr = JSON.stringify(body);
        if (!jsonStr || Buffer.byteLength(jsonStr, 'utf8') < MIN_COMPRESS_BYTES) {
          return originalJson(body);
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        sendCompressedBuffer(Buffer.from(jsonStr, 'utf8'));
        return res;
      } catch {
        return originalJson(body);
      }
    }) as Response['json'];

    res.send = ((body?: unknown) => {
      if (res.headersSent || res.hasHeader('Content-Encoding')) {
        return originalSend(body);
      }
      if (typeof body === 'string') {
        const ct = String(res.getHeader('Content-Type') || 'text/html; charset=utf-8');
        if (
          shouldCompressContentType(ct) &&
          Buffer.byteLength(body, 'utf8') >= MIN_COMPRESS_BYTES
        ) {
          sendCompressedBuffer(Buffer.from(body, 'utf8'));
          return res;
        }
      } else if (Buffer.isBuffer(body)) {
        const ct = res.getHeader('Content-Type');
        if (shouldCompressContentType(ct) && body.byteLength >= MIN_COMPRESS_BYTES) {
          sendCompressedBuffer(body);
          return res;
        }
      }
      return originalSend(body);
    }) as Response['send'];

    next();
  };
}
