import {
  LegalApplicability,
  LegalPeriodStatus,
  RecordStatus,
} from '../../../common/constants/status.constant.js';
import { diffVnDaysFromToday } from '../../../common/utils/date-vn.util.js';

/**
 * Điều kiện Prisma dùng chung cho các truy vấn lịch, báo cáo, thông báo, AI và khớp kỳ thuế GTGT:
 * luôn lọc theo doanh nghiệp (multi-tenant) và chỉ lấy nghĩa vụ đang theo dõi (ACTIVE).
 */
export function buildActiveObligationWhere(companyId?: number) {
  return {
    status: RecordStatus.ACTIVE,
    ...(companyId ? { companyId } : {}),
  };
}

/**
 * Các trạng thái kỳ nghĩa vụ pháp lý dùng cho lọc báo cáo & hiển thị lịch
 * (bao gồm cả trạng thái tính toán runtime OVERDUE / UPCOMING)
 */
export const LEGAL_REPORT_STATUSES = [
  'OVERDUE',
  'UPCOMING',
  LegalPeriodStatus.PENDING,
  LegalPeriodStatus.IN_PROGRESS,
  LegalPeriodStatus.COMPLETED,
  LegalApplicability.NEEDS_VERIFICATION,
  LegalPeriodStatus.NOT_APPLICABLE,
] as const;

export type LegalComputedStatus = (typeof LEGAL_REPORT_STATUSES)[number];

/**
 * Tính số ngày còn lại đến hạn (theo GMT+7) và trạng thái thực tế của một kỳ nghĩa vụ pháp lý.
 * Dùng chung giữa LegalsService và DashboardReportsService để số liệu luôn khớp 100%.
 */
export function evaluateLegalPeriodStatus(
  period: {
    dueDate: Date | string;
    status: string;
  },
  applicability?: string | null,
): { daysRemaining: number; computedStatus: LegalComputedStatus } {
  const daysRemaining = diffVnDaysFromToday(period.dueDate);

  if (
    period.status === LegalPeriodStatus.COMPLETED ||
    period.status === LegalPeriodStatus.NOT_APPLICABLE
  ) {
    return { daysRemaining, computedStatus: period.status };
  }

  if (applicability === LegalApplicability.NOT_APPLICABLE) {
    return {
      daysRemaining,
      computedStatus: LegalPeriodStatus.NOT_APPLICABLE,
    };
  }

  if (applicability === LegalApplicability.NEEDS_VERIFICATION) {
    // Nghĩa vụ chưa xác minh: không coi hạn là hạn chính thức để tránh báo quá hạn/sắp hạn sai
    return {
      daysRemaining,
      computedStatus: LegalApplicability.NEEDS_VERIFICATION,
    };
  }

  if (daysRemaining < 0) {
    return { daysRemaining, computedStatus: 'OVERDUE' };
  }
  if (daysRemaining <= 7) {
    return { daysRemaining, computedStatus: 'UPCOMING' };
  }
  if (period.status === LegalPeriodStatus.IN_PROGRESS) {
    return { daysRemaining, computedStatus: LegalPeriodStatus.IN_PROGRESS };
  }

  return { daysRemaining, computedStatus: LegalPeriodStatus.PENDING };
}
