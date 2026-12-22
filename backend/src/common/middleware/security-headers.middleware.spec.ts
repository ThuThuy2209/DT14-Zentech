import { afterEach, describe, expect, it, vi } from 'vitest';
import { securityHeadersMiddleware } from './security-headers.middleware.js';

describe('securityHeadersMiddleware (OWASP HTTP Security Headers)', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
  });

  function runMiddleware(originalUrl: string) {
    const headers: Record<string, string> = {};
    const req = { originalUrl } as any;
    const res = {
      setHeader: vi.fn((name: string, value: string) => {
        headers[name] = value;
      }),
    } as any;
    const next = vi.fn();

    securityHeadersMiddleware(req, res, next);
    return { headers, next };
  }

  it('gắn đầy đủ OWASP headers và tắt cache trình duyệt cho API /api/v1', () => {
    process.env.NODE_ENV = 'development';
    const { headers, next } = runMiddleware('/api/v1/invoices');

    expect(next).toHaveBeenCalledTimes(1);
    expect(headers['X-Content-Type-Options']).toBe('nosniff');
    expect(headers['X-Frame-Options']).toBe('DENY');
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['Permissions-Policy']).toBe(
      'camera=(), microphone=(), geolocation=()',
    );
    expect(headers['Cache-Control']).toBe(
      'no-store, no-cache, must-revalidate, private',
    );
    expect(headers['Pragma']).toBe('no-cache');
    expect(headers['Strict-Transport-Security']).toBeUndefined();
  });

  it('bật HSTS trên môi trường production và không ép no-store ngoài /api/v1', () => {
    process.env.NODE_ENV = 'production';
    const { headers, next } = runMiddleware('/api/docs');

    expect(next).toHaveBeenCalledTimes(1);
    expect(headers['Strict-Transport-Security']).toBe(
      'max-age=31536000; includeSubDomains',
    );
    expect(headers['Cache-Control']).toBeUndefined();
  });
});
