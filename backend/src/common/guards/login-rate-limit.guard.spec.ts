import { afterEach, describe, expect, it } from 'vitest';
import { HttpException, HttpStatus, type ExecutionContext } from '@nestjs/common';
import { LoginRateLimitGuard } from './login-rate-limit.guard.js';

function createMockContext(ip: string, usernameOrEmail: string): ExecutionContext {
  const req = {
    ip,
    headers: {},
    body: { usernameOrEmail },
    socket: { remoteAddress: ip },
  };
  return {
    switchToHttp: () => ({
      getRequest: () => req,
    }),
  } as unknown as ExecutionContext;
}

describe('LoginRateLimitGuard (NFR-SEC-01 / NFR-SEC-06)', () => {
  const originalMax = process.env.LOGIN_RATE_LIMIT_MAX;
  const originalWindow = process.env.LOGIN_RATE_LIMIT_WINDOW_MS;

  afterEach(() => {
    if (originalMax === undefined) delete process.env.LOGIN_RATE_LIMIT_MAX;
    else process.env.LOGIN_RATE_LIMIT_MAX = originalMax;
    if (originalWindow === undefined) delete process.env.LOGIN_RATE_LIMIT_WINDOW_MS;
    else process.env.LOGIN_RATE_LIMIT_WINDOW_MS = originalWindow;
  });

  it('cho phép đăng nhập trong ngưỡng và chặn bằng HTTP 429 khi vượt quá số lần cho phép', () => {
    process.env.LOGIN_RATE_LIMIT_MAX = '3';
    process.env.LOGIN_RATE_LIMIT_WINDOW_MS = '60000';
    const guard = new LoginRateLimitGuard();
    const ctx = createMockContext('127.0.0.1', 'admin');

    expect(guard.canActivate(ctx)).toBe(true);
    expect(guard.canActivate(ctx)).toBe(true);
    expect(guard.canActivate(ctx)).toBe(true);

    try {
      guard.canActivate(ctx);
      expect.unreachable('Phải ném HttpException 429');
    } catch (err) {
      expect(err).toBeInstanceOf(HttpException);
      expect((err as HttpException).getStatus()).toBe(
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  });

  it('tách biệt bộ đếm theo tài khoản hoặc địa chỉ IP khác nhau', () => {
    process.env.LOGIN_RATE_LIMIT_MAX = '1';
    const guard = new LoginRateLimitGuard();

    expect(guard.canActivate(createMockContext('10.0.0.1', 'userA'))).toBe(true);
    expect(guard.canActivate(createMockContext('10.0.0.1', 'userB'))).toBe(true);
    expect(guard.canActivate(createMockContext('10.0.0.2', 'userA'))).toBe(true);
  });
});
