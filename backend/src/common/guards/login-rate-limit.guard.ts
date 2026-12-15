import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';

interface AttemptBucket {
  timestamps: number[];
}

/**
 * Guard giới hạn số lần thử đăng nhập (chống tấn công dò mật khẩu brute-force - NFR-SEC-01, NFR-SEC-06).
 * Mặc định: tối đa 10 lần / 15 phút theo cặp (IP + tài khoản).
 */
@Injectable()
export class LoginRateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, AttemptBucket>();

  private get maxAttempts(): number {
    const parsed = Number(process.env.LOGIN_RATE_LIMIT_MAX);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 10;
  }

  private get windowMs(): number {
    const parsed = Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MS);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 15 * 60 * 1000;
  }

  private buildKey(req: Request): string {
    const forwarded = req.headers['x-forwarded-for'];
    const rawIp = Array.isArray(forwarded)
      ? forwarded[0]
      : typeof forwarded === 'string'
        ? forwarded.split(',')[0]
        : req.ip || req.socket?.remoteAddress || 'unknown';
    const ip = rawIp.trim();
    const rawAccount = (req.body as Record<string, unknown> | undefined)
      ?.usernameOrEmail;
    const account =
      typeof rawAccount === 'string' ? rawAccount.trim().toLowerCase() : '';
    return `${ip}::${account || 'anonymous'}`;
  }

  private pruneExpired(now: number, windowMs: number) {
    // Dọn bucket cũ để tránh phình bộ nhớ khi chạy lâu dài
    if (this.buckets.size > 2000) {
      for (const [k, bucket] of this.buckets.entries()) {
        const recent = bucket.timestamps.filter((t) => now - t < windowMs);
        if (recent.length === 0) {
          this.buckets.delete(k);
        } else {
          bucket.timestamps = recent;
        }
      }
    }
  }

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const now = Date.now();
    const windowMs = this.windowMs;
    const maxAttempts = this.maxAttempts;

    this.pruneExpired(now, windowMs);

    const key = this.buildKey(req);
    const bucket = this.buckets.get(key) ?? { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);

    if (bucket.timestamps.length >= maxAttempts) {
      const oldest = bucket.timestamps[0];
      const retryAfterSec = Math.max(
        1,
        Math.ceil((windowMs - (now - oldest)) / 1000),
      );
      throw new HttpException(
        {
          errorCode: 'TOO_MANY_LOGIN_ATTEMPTS',
          message: `Bạn đã thử đăng nhập quá nhiều lần. Vui lòng thử lại sau ${retryAfterSec} giây.`,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    bucket.timestamps.push(now);
    this.buckets.set(key, bucket);
    return true;
  }

  /**
   * Xóa bộ đếm cho test hoặc quản trị
   */
  reset() {
    this.buckets.clear();
  }
}
