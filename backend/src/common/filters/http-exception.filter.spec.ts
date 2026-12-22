import { describe, expect, it, vi } from 'vitest';
import { AllExceptionsFilter } from './http-exception.filter.js';

describe('AllExceptionsFilter (NFR-SEC-09 Secret Sanitization)', () => {
  it('che mật khẩu DB trong lỗi hệ thống trước khi ghi log và trả về môi trường dev', () => {
    const filter = new AllExceptionsFilter(false);
    const loggerSpy = vi
      .spyOn((filter as any).logger, 'error')
      .mockImplementation(() => undefined);

    const json = vi.fn();
    const status = vi.fn().mockReturnValue({ json });
    const host = {
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'GET',
          url: '/api/v1/test?api_key=SecretApiKey99',
        }),
        getResponse: () => ({ status }),
      }),
    } as any;

    filter.catch(
      new Error('Failed: postgresql://postgres:DbSecret123@localhost:5432/opc'),
      host,
    );

    expect(status).toHaveBeenCalledWith(500);
    const payload = json.mock.calls[0][0];
    expect(payload.message).not.toContain('DbSecret123');
    expect(payload.message).toContain('[REDACTED]');

    const loggedText = String(loggerSpy.mock.calls[0][0]);
    expect(loggedText).not.toContain('DbSecret123');
    expect(loggedText).not.toContain('SecretApiKey99');
  });

  it('ẩn hoàn toàn chi tiết lỗi hệ thống ở môi trường production', () => {
    const filter = new AllExceptionsFilter(true);
    vi.spyOn((filter as any).logger, 'error').mockImplementation(
      () => undefined,
    );

    const json = vi.fn();
    const status = vi.fn().mockReturnValue({ json });
    const host = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'POST', url: '/api/v1/invoices' }),
        getResponse: () => ({ status }),
      }),
    } as any;

    filter.catch(new Error('Internal DB constraint details'), host);

    expect(status).toHaveBeenCalledWith(500);
    expect(json.mock.calls[0][0].message).toBe(
      'Đã có lỗi xảy ra trên hệ thống!',
    );
  });
});
