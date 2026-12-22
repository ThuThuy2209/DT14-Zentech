import type { NextFunction, Request, Response } from 'express';

/**
 * Middleware bổ sung các HTTP Security Headers chuẩn OWASP nhằm bảo vệ dữ liệu tài chính Multi-Tenant (NFR-SEC-05, NFR-SEC-06)
 */
export function securityHeadersMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  // Ngăn trình duyệt tự đoán MIME type (chống XSS / file spoofing)
  res.setHeader('X-Content-Type-Options', 'nosniff');

  // Chống nhúng iframe (Clickjacking trên màn hình phê duyệt tài chính)
  res.setHeader('X-Frame-Options', 'DENY');

  // Hạn chế rò rỉ đường dẫn/URL nhạy cảm qua Referer
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Vô hiệu hóa quyền phần cứng không cần thiết
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=()',
  );

  // Không lưu cache trình duyệt/proxy cho dữ liệu JSON tài chính từ API
  if (req.originalUrl?.startsWith('/api/v1')) {
    res.setHeader(
      'Cache-Control',
      'no-store, no-cache, must-revalidate, private',
    );
    res.setHeader('Pragma', 'no-cache');
  }

  // Bật HSTS trên môi trường production (HTTPS)
  if (process.env.NODE_ENV === 'production') {
    res.setHeader(
      'Strict-Transport-Security',
      'max-age=31536000; includeSubDomains',
    );
  }

  next();
}
