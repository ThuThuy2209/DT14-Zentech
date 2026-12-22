const SENSITIVE_KEY_PATTERN =
  /pass(word)?|secret|token|authorization|apikey|api_key|credential|cookie|private_?key|encryption_?key/i;

/**
 * Ẩn thông tin nhạy cảm (mật khẩu, JWT, API key, chuỗi kết nối DB/SMTP/IMAP) trước khi ghi log (NFR-SEC-09)
 */
export function sanitizeSensitiveText(input: string): string {
  if (!input) return input;

  return (
    input
      // Ẩn mật khẩu trong URL kết nối PostgreSQL / SMTP / IMAP (vd: postgresql://user:pass@host)
      .replace(
        /([a-zA-Z][a-zA-Z0-9+.-]*:\/\/[^:\s/]+:)([^@\s/]+)(@)/g,
        '$1[REDACTED]$3',
      )
      // Ẩn Bearer JWT token
      .replace(
        /(Bearer\s+)[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+/gi,
        '$1[REDACTED]',
      )
      // Ẩn chuỗi JWT đứng độc lập
      .replace(
        /\beyJ[A-Za-z0-9\-_]+\.eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\b/g,
        '[REDACTED_JWT]',
      )
      // Ẩn cặp key=value hoặc "key":"value" nhạy cảm
      .replace(
        /("?(?:password|currentPassword|newPassword|passwordHash|jwt_?secret|api_?key|smtp_?pass(?:word)?|imap_?pass(?:word)?|mail_?password|email_?encryption_?key|access_?token|credential_?reference)"?\s*[:=]\s*"?)([^",\s}]+)("?)/gi,
        '$1[REDACTED]$3',
      )
  );
}

/**
 * Ẩn đệ quy các trường nhạy cảm trong object trước khi ghi log hoặc audit (NFR-SEC-09)
 */
export function sanitizeLogObject<T>(value: T): T {
  if (value === null || value === undefined) return value;

  if (typeof value === 'string') {
    return sanitizeSensitiveText(value) as unknown as T;
  }

  if (Array.isArray(value)) {
    return value.map((item) => sanitizeLogObject(item)) as unknown as T;
  }

  if (typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        result[key] = '[REDACTED]';
      } else {
        result[key] = sanitizeLogObject(val);
      }
    }
    return result as T;
  }

  return value;
}
