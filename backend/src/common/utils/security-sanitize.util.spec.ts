import { describe, expect, it } from 'vitest';
import {
  sanitizeLogObject,
  sanitizeSensitiveText,
} from './security-sanitize.util.js';

describe('security-sanitize.util (NFR-SEC-09)', () => {
  it('ẩn mật khẩu trong chuỗi kết nối PostgreSQL', () => {
    const raw =
      'Connection failed: postgresql://postgres:SuperSecret123@postgres:5432/opc_smartoffice';
    const sanitized = sanitizeSensitiveText(raw);

    expect(sanitized).not.toContain('SuperSecret123');
    expect(sanitized).toContain('postgresql://postgres:[REDACTED]@postgres:5432');
  });

  it('ẩn Bearer JWT token và JWT đứng độc lập', () => {
    const fakeJwt =
      'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOjEsInVzZXJuYW1lIjoiYWRtaW4ifQ.signaturePart123';
    const raw = `Auth header failed: Bearer ${fakeJwt}`;
    const sanitized = sanitizeSensitiveText(raw);

    expect(sanitized).not.toContain(fakeJwt);
    expect(sanitized).toContain('Bearer [REDACTED]');
  });

  it('ẩn các cặp key=value chứa password, apiKey, smtpPass', () => {
    const raw =
      'Payload: {"password":"MyPassword!1","smtp_pass":"AppPass999","username":"minh"}';
    const sanitized = sanitizeSensitiveText(raw);

    expect(sanitized).not.toContain('MyPassword!1');
    expect(sanitized).not.toContain('AppPass999');
    expect(sanitized).toContain('"username":"minh"');
  });

  it('ẩn đệ quy các trường nhạy cảm trong object nhưng giữ nguyên dữ liệu nghiệp vụ', () => {
    const cleaned = sanitizeLogObject({
      username: 'minh_owner',
      password: 'SecretPassword123',
      nested: {
        smtpPass: 'xyz-app-pass',
        accessToken: 'abc.def.ghi',
        invoiceNumber: 'HD-001',
      },
    });

    expect(cleaned.username).toBe('minh_owner');
    expect(cleaned.password).toBe('[REDACTED]');
    expect(cleaned.nested.smtpPass).toBe('[REDACTED]');
    expect(cleaned.nested.accessToken).toBe('[REDACTED]');
    expect(cleaned.nested.invoiceNumber).toBe('HD-001');
  });
});
