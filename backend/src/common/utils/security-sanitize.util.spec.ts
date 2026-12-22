import { describe, expect, it } from 'vitest';
import {
  sanitizeLogObject,
  sanitizeSensitiveText,
} from './security-sanitize.util.js';

describe('security-sanitize.util (NFR-SEC-09)', () => {
  it('che mật khẩu trong URL kết nối PostgreSQL / SMTP / IMAP', () => {
    const raw =
      'Error connecting to postgresql://postgres:SuperSecret123@localhost:5432/opc_smartoffice';
    const sanitized = sanitizeSensitiveText(raw);

    expect(sanitized).toContain('postgresql://postgres:[REDACTED]@localhost:5432');
    expect(sanitized).not.toContain('SuperSecret123');
  });

  it('che Bearer JWT và chuỗi JWT đứng độc lập', () => {
    const fakeJwt =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOjEsImNvbXBhbnlJZCI6MX0.signaturePart123';
    const sanitized = sanitizeSensitiveText(`Authorization: Bearer ${fakeJwt}`);

    expect(sanitized).toBe('Authorization: Bearer [REDACTED]');
    expect(sanitized).not.toContain('signaturePart123');

    const standalone = sanitizeSensitiveText(`token leaked ${fakeJwt}`);
    expect(standalone).toContain('[REDACTED_JWT]');
    expect(standalone).not.toContain('signaturePart123');
  });

  it('che các cặp key=value và JSON chứa password / secret / apiKey / smtpPass', () => {
    const raw =
      '{"password":"Minh@2026","jwt_secret":"my-secret","smtp_pass":"app-pass-16","email_encryption_key":"enc-key-99"}';
    const sanitized = sanitizeSensitiveText(raw);

    expect(sanitized).not.toContain('Minh@2026');
    expect(sanitized).not.toContain('my-secret');
    expect(sanitized).not.toContain('app-pass-16');
    expect(sanitized).not.toContain('enc-key-99');
    expect(sanitized).toContain('[REDACTED]');
  });

  it('che đệ quy object lồng nhau chứa trường nhạy cảm nhưng giữ nguyên dữ liệu nghiệp vụ', () => {
    const payload = {
      taxCode: '0319002001',
      password: 'Minh@2026',
      nested: {
        apiKey: 'AIzaSyFakeKey',
        accessToken: 'tok-123',
        companyName: 'Minh Software',
      },
      list: ['postgresql://user:Pass999@db:5432/app'],
    };

    const result = sanitizeLogObject(payload);

    expect(result.taxCode).toBe('0319002001');
    expect(result.password).toBe('[REDACTED]');
    expect(result.nested.apiKey).toBe('[REDACTED]');
    expect(result.nested.accessToken).toBe('[REDACTED]');
    expect(result.nested.companyName).toBe('Minh Software');
    expect(result.list[0]).toBe('postgresql://user:[REDACTED]@db:5432/app');
  });
});
