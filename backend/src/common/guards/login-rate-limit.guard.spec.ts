import { HttpException, HttpStatus } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginRateLimitGuard } from './login-rate-limit.guard.js';

describe('LoginRateLimitGuard (Multi-Tenant & Super Admin Brute-Force Protection)', () => {
  let guard: LoginRateLimitGuard;
  const originalMax = process.env.LOGIN_RATE_LIMIT_MAX;
  const originalWindow = process.env.LOGIN_RATE_LIMIT_WINDOW_MS;

  beforeEach(() => {
    process.env.LOGIN_RATE_LIMIT_MAX = '3';
    process.env.LOGIN_RATE_LIMIT_WINDOW_MS = '60000';
    guard = new LoginRateLimitGuard();
  });

  afterEach(() => {
    process.env.LOGIN_RATE_LIMIT_MAX = originalMax;
    process.env.LOGIN_RATE_LIMIT_WINDOW_MS = originalWindow;
    vi.useRealTimers();
  });

  function createContext(
    body: Record<string, unknown>,
    opts: { ip?: string; url?: string } = {},
  ) {
    const setHeader = vi.fn();
    const req = {
      ip: opts.ip ?? '127.0.0.1',
      headers: {},
      originalUrl: opts.url ?? '/api/v1/auth/login',
      body,
    };
    const res = { setHeader };
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => req,
        getResponse: () => res,
      }),
    } as any;
    return { ctx, setHeader };
  }

  it('chặn HTTP 429 và trả header Retry-After khi thử đăng nhập quá ngưỡng theo MST doanh nghiệp', () => {
    for (let i = 0; i < 3; i++) {
      const { ctx } = createContext({ taxCode: '0319002001' });
      expect(guard.canActivate(ctx)).toBe(true);
    }

    const { ctx, setHeader } = createContext({ taxCode: '0319002001' });
    try {
      guard.canActivate(ctx);
      expect.unreachable('Phải ném HttpException 429');
    } catch (err) {
      expect(err).toBeInstanceOf(HttpException);
      expect((err as HttpException).getStatus()).toBe(
        HttpStatus.TOO_MANY_REQUESTS,
      );
      expect(setHeader).toHaveBeenCalledWith('Retry-After', expect.any(String));
    }
  });

  it('cô lập bộ đếm giữa các doanh nghiệp khác nhau và cổng Super Admin', () => {
    for (let i = 0; i < 3; i++) {
      expect(
        guard.canActivate(createContext({ taxCode: '0319002001' }).ctx),
      ).toBe(true);
    }

    // Doanh nghiệp khác (0319002002) vẫn đăng nhập bình thường
    expect(
      guard.canActivate(createContext({ taxCode: '0319002002' }).ctx),
    ).toBe(true);

    // Cổng Super Admin (/api/v1/admin/auth/login) có bộ đếm riêng và cũng bị chặn sau 3 lần
    for (let i = 0; i < 3; i++) {
      expect(
        guard.canActivate(
          createContext(
            { username: 'admin' },
            { url: '/api/v1/admin/auth/login' },
          ).ctx,
        ),
      ).toBe(true);
    }

    expect(() =>
      guard.canActivate(
        createContext(
          { username: 'admin' },
          { url: '/api/v1/admin/auth/login' },
        ).ctx,
      ),
    ).toThrow(HttpException);
  });

  it('cho phép đăng nhập lại sau khi hết cửa sổ thời gian', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-22T00:00:00.000Z'));

    for (let i = 0; i < 3; i++) {
      expect(
        guard.canActivate(createContext({ taxCode: '0319002001' }).ctx),
      ).toBe(true);
    }

    vi.advanceTimersByTime(61_000);

    expect(
      guard.canActivate(createContext({ taxCode: '0319002001' }).ctx),
    ).toBe(true);
  });
});
