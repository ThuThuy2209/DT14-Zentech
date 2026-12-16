import { BadRequestException, ConflictException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ContractsService } from './contracts.service.js';
import { AcceptanceService } from '../acceptance/acceptance.service.js';
import { ContractStatus } from '../../common/constants/status.constant.js';

describe('ContractsService & AcceptanceService (Validation Rules)', () => {
  it('ContractsService.update từ chối khi sửa endDate trước startDate hiện có', async () => {
    const mockPrisma = {
      contract: {
        findUnique: vi.fn().mockResolvedValue({
          id: 1,
          contractCode: 'HD-202612-0001',
          startDate: new Date('2026-12-10T00:00:00.000Z'),
          endDate: new Date('2026-12-30T00:00:00.000Z'),
          status: ContractStatus.DRAFT,
          customer: { id: 1 },
          signers: [],
          signatureRequests: [],
          acceptanceRecords: [],
          salesInvoices: [],
        }),
        update: vi.fn(),
      },
    };
    const service = new ContractsService(mockPrisma as any);

    await expect(
      service.update(1, { endDate: '2026-12-01' }, 1),
    ).rejects.toThrow(BadRequestException);
    expect(mockPrisma.contract.update).not.toHaveBeenCalled();
  });

  it('AcceptanceService.create từ chối hợp đồng chưa ký (chưa SIGNED) và từ chối trùng acceptanceCode', async () => {
    const mockPrisma = {
      contract: {
        findUnique: vi
          .fn()
          .mockResolvedValueOnce({
            id: 1,
            contractCode: 'HD-DRAFT',
            status: ContractStatus.DRAFT,
          })
          .mockResolvedValueOnce({
            id: 2,
            contractCode: 'HD-SIGNED',
            status: ContractStatus.SIGNED,
          }),
      },
      acceptanceRecord: {
        findUnique: vi.fn().mockResolvedValue({
          id: 9,
          acceptanceCode: 'NT-DUP-001',
        }),
        create: vi.fn(),
      },
    };
    const service = new AcceptanceService(mockPrisma as any);

    await expect(
      service.create(
        {
          contractId: 1,
          content: 'Nghiệm thu giai đoạn 1',
          result: 'PASSED',
        },
        1,
      ),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.create(
        {
          contractId: 2,
          acceptanceCode: 'NT-DUP-001',
          content: 'Nghiệm thu giai đoạn 1',
          result: 'PASSED',
        },
        1,
      ),
    ).rejects.toThrow(ConflictException);
  });
});
