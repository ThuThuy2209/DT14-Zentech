import { buildActiveObligationWhere } from '../../legals/utils/legal-period-status.util.js';

/**
 * Tiện ích chuẩn hóa & đối chiếu tên kỳ thuế GTGT giữa TaxDeclarationsService và ApprovalsService.
 * Tránh lỗi bỏ sót khi người dùng đặt tên kỳ kiểu "Q4/2026", "Quý 4 năm 2026", "T04/2026",
 * và tránh khớp nhầm kiểu chuỗi con ("1/2026" nằm trong "11/2026").
 */

interface ParsedPeriodKey {
  kind: 'QUARTER' | 'MONTH' | 'YEAR';
  value: number;
  year: number;
}

const stripDiacritics = (input: string): string =>
  input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

export function parseTaxPeriodKey(raw?: string | null): ParsedPeriodKey | null {
  if (!raw) return null;
  const s = stripDiacritics(raw);

  // Quý 4/2026, Quy 4 nam 2026, Q4/2026, Q4-2026, Q4 2026
  const quarterMatch = s.match(
    /(?:^|[^a-z0-9])(?:quy|q)\s*([1-4])(?:\s*\/\s*|\s*-\s*|\s+nam\s+|\s+)(\d{4})(?:$|[^a-z0-9])/,
  );
  if (quarterMatch) {
    return {
      kind: 'QUARTER',
      value: Number(quarterMatch[1]),
      year: Number(quarterMatch[2]),
    };
  }

  // Tháng 4/2026, Thang 04 nam 2026, T4/2026, T04-2026
  const monthMatch = s.match(
    /(?:^|[^a-z0-9])(?:thang|t)\s*(0?[1-9]|1[0-2])(?:\s*\/\s*|\s*-\s*|\s+nam\s+|\s+)(\d{4})(?:$|[^a-z0-9])/,
  );
  if (monthMatch) {
    return {
      kind: 'MONTH',
      value: Number(monthMatch[1]),
      year: Number(monthMatch[2]),
    };
  }

  // Dạng số thuần 04/2026 hoặc 4/2026
  const numericMonthMatch = s.match(
    /(?:^|[^a-z0-9])(0?[1-9]|1[0-2])\s*\/\s*(\d{4})(?:$|[^a-z0-9])/,
  );
  if (numericMonthMatch) {
    return {
      kind: 'MONTH',
      value: Number(numericMonthMatch[1]),
      year: Number(numericMonthMatch[2]),
    };
  }

  // Năm 2026, Nam 2026, 2026
  const yearMatch = s.match(/(?:^|[^a-z0-9])(?:nam\s*)?(\d{4})(?:$|[^a-z0-9])/);
  if (yearMatch) {
    return {
      kind: 'YEAR',
      value: 0,
      year: Number(yearMatch[1]),
    };
  }

  return null;
}

export function matchesTaxPeriodName(
  candidatePeriodName: string | null | undefined,
  targetPeriodName: string | null | undefined,
): boolean {
  if (!candidatePeriodName || !targetPeriodName) return false;
  const candidateNorm = stripDiacritics(candidatePeriodName);
  const targetNorm = stripDiacritics(targetPeriodName);
  if (candidateNorm === targetNorm) return true;

  const targetKey = parseTaxPeriodKey(targetPeriodName);
  const candidateKey = parseTaxPeriodKey(candidatePeriodName);
  if (!targetKey || !candidateKey) return false;

  return (
    candidateKey.kind === targetKey.kind &&
    candidateKey.value === targetKey.value &&
    candidateKey.year === targetKey.year
  );
}

export function extractPeriodNameFromContent(
  content: string | null | undefined,
): string | null {
  if (!content) return null;
  try {
    const parsed = JSON.parse(content) as { periodName?: unknown };
    return typeof parsed?.periodName === 'string' && parsed.periodName.trim()
      ? parsed.periodName.trim()
      : null;
  } catch {
    return null;
  }
}

export interface VatPeriodLookupClient {
  legalObligationPeriod?: {
    findFirst?: (args: any) => Promise<{ id: number; periodName?: string } | null>;
    findMany?: (args: any) => Promise<{ id: number; periodName: string }[]>;
  };
}

/**
 * Tìm kỳ nghĩa vụ pháp lý thuế GTGT tương ứng với `periodName` trong phạm vi công ty.
 * Ưu tiên exact/contains qua findFirst để tương thích mọi mock cũ, sau đó fallback findMany + matchesTaxPeriodName.
 */
export async function findMatchingVatObligationPeriodId(
  client: VatPeriodLookupClient,
  periodName: string,
  companyId?: number,
): Promise<number | null> {
  const repo = client.legalObligationPeriod;
  if (!repo) return null;

  const obligationFilter = {
    obligationName: { contains: 'GTGT', mode: 'insensitive' as const },
    ...buildActiveObligationWhere(companyId),
  };

  if (repo.findFirst) {
    const exact = await repo.findFirst({
      where: {
        periodName: { contains: periodName, mode: 'insensitive' },
        obligation: obligationFilter,
      },
    });
    if (
      exact?.id &&
      (!exact.periodName || matchesTaxPeriodName(exact.periodName, periodName))
    ) {
      return exact.id;
    }
  }

  if (repo.findMany) {
    const candidates = await repo.findMany({
      where: { obligation: obligationFilter },
      select: { id: true, periodName: true },
    });
    const matched = candidates.find((item) =>
      matchesTaxPeriodName(item.periodName, periodName),
    );
    if (matched?.id) return matched.id;
  }

  return null;
}
