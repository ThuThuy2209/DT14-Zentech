import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import { securityHeadersMiddleware } from './security-headers.middleware.js';

describe('securityHeadersMiddleware (NFR-SEC-05 / NFR-SEC-06)', () => {
  const originalEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  it('thiết lập đủ security headers OWASP và chống cache cho endpoint /api/v1', () => {
    const headers: Record<string, string> = {};
    const req = { originalUrl: '/api/v1/sales-invoices' } as Request;
    const res = {
      setHeader: vi.fn((key: string, val: string) => {
        headers[key] = val;
      }),
    } as unknown as Response;
    const next = vi.fn();

    securityHeadersMiddleware(req, res, next);

    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['Cache-Control']).toContain('no-store');
    expect(next).toHaveBeenCalledOnce();
  });

  it('bật Strict-Transport-Security khi chạy ở môi trường production', () => {
    process.env.NODE_ENV = 'production';
    const headers: Record<string, string> = {};
    const req = { originalUrl: '/api/v1/auth/me' } as Request;
    const res = {
      setHeader: vi.fn((key: string, val: string) => {
        headers[key] = val;
      }),
    } as unknown as Response;
    const next = vi.fn();

    securityHeadersMiddleware(req, res, next);

    expect(headers['Strict-Transport-Security']).toContain('max-age=31536000');
  });
});
