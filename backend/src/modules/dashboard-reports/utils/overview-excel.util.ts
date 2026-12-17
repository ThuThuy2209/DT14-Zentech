import {
  formatReportDate,
  labelReportStatus,
  type ReportSheetInput,
  type ReportSheetMeta,
} from './excel-workbook.util.js';

/**
 * Sheet Tổng quan doanh nghiệp (Tài chính, Công nợ, Hóa đơn, Hợp đồng, Pháp lý, Hệ thống)
 */
export function buildOverviewSheet(
  meta: ReportSheetMeta,
  overview: {
    financial: {
      totalRevenue: number;
      totalCollected: number;
      totalPurchaseCost: number;
      totalOperatingExpense: number;
      totalExpense: number;
      estimatedProfit: number;
    };
    invoices: {
      salesCount: number;
      purchaseCount: number;
      duplicatePurchaseCount: number;
      mismatchedBuyerTaxCount: number;
    };
    receivables: {
      totalOutstanding: number;
      totalOverdue: number;
      overdueCount: number;
      dueSoonCount: number;
      paidCount: number;
    };
    contracts: {
      totalCount: number;
      totalValue: number;
      byStatus: Record<string, { count: number; totalValue: number }>;
    };
    legalObligations: {
      totalPeriods: number;
      overdueCount: number;
      upcomingCount: number;
      completedCount: number;
      needsVerificationCount: number;
    };
    system: {
      pendingApprovals: number;
      unreadNotifications: number;
    };
  },
): ReportSheetInput {
  // Object.entries chuyển các p tử -> các mảng
  // ["ACTIVE", { count: 5, totalValue: 50000000 }].map([status, stat])
  // status = active
  // stat = { count: 5, totalValue: 50000000 }
  const contractStatusRows = Object.entries(overview.contracts.byStatus).map(
    ([status, stat]) => [
      'Hợp đồng',
      `Hợp đồng - ${labelReportStatus(status)} (${stat.count} HĐ)`,
      stat.totalValue,
    ],
  );

  return {
    sheetName: 'TongQuan',
    title: 'BÁO CÁO TỔNG QUAN DOANH NGHIỆP',
    ...meta,
    headers: ['Nhóm chỉ số', 'Chỉ tiêu', 'Giá trị'],
    currencyCols: ['C'], // cột nào định dạng kiểu tiền tệ
    colWidths: [22, 44, 22], // độ rộng từng cột
    rows: [
      [
        'Tài chính',
        'Tổng doanh thu hóa đơn bán ra (VND)',
        overview.financial.totalRevenue,
      ],
      [
        'Tài chính',
        'Tổng tiền đã thu từ khách hàng (VND)',
        overview.financial.totalCollected,
      ],
      [
        'Tài chính',
        'Tổng chi phí hóa đơn mua vào (VND)',
        overview.financial.totalPurchaseCost,
      ],
      [
        'Tài chính',
        'Tổng chi phí vận hành (VND)',
        overview.financial.totalOperatingExpense,
      ],
      ['Tài chính', 'Tổng chi phí (VND)', overview.financial.totalExpense],
      [
        'Tài chính',
        'Lợi nhuận ước tính (VND)',
        overview.financial.estimatedProfit,
      ],
      [
        'Công nợ',
        'Tổng công nợ còn phải thu (VND)',
        overview.receivables.totalOutstanding,
      ],
      [
        'Công nợ',
        'Tổng công nợ quá hạn (VND)',
        overview.receivables.totalOverdue,
      ],
      ['Công nợ', 'Số hóa đơn quá hạn', overview.receivables.overdueCount],
      [
        'Công nợ',
        'Số hóa đơn sắp đến hạn (7 ngày)',
        overview.receivables.dueSoonCount,
      ],
      ['Công nợ', 'Số hóa đơn đã thu đủ', overview.receivables.paidCount],
      ['Hóa đơn', 'Số hóa đơn bán ra', overview.invoices.salesCount],
      ['Hóa đơn', 'Số hóa đơn mua vào', overview.invoices.purchaseCount],
      [
        'Hóa đơn',
        'Hóa đơn mua vào bị trùng',
        overview.invoices.duplicatePurchaseCount,
      ],
      [
        'Hóa đơn',
        'Hóa đơn mua vào sai MST người mua',
        overview.invoices.mismatchedBuyerTaxCount,
      ],
      ['Hợp đồng', 'Tổng số hợp đồng', overview.contracts.totalCount],
      [
        'Hợp đồng',
        'Tổng giá trị hợp đồng (VND)',
        overview.contracts.totalValue,
      ],
      ...contractStatusRows,
      [
        'Pháp lý',
        'Tổng kỳ nghĩa vụ pháp lý',
        overview.legalObligations.totalPeriods,
      ],
      ['Pháp lý', 'Nghĩa vụ quá hạn', overview.legalObligations.overdueCount],
      [
        'Pháp lý',
        'Nghĩa vụ sắp đến hạn (7 ngày)',
        overview.legalObligations.upcomingCount,
      ],
      [
        'Pháp lý',
        'Nghĩa vụ cần xác minh',
        overview.legalObligations.needsVerificationCount,
      ],
      [
        'Pháp lý',
        'Nghĩa vụ đã hoàn thành',
        overview.legalObligations.completedCount,
      ],
      [
        'Hệ thống',
        'Yêu cầu đang chờ phê duyệt',
        overview.system.pendingApprovals,
      ],
      ['Hệ thống', 'Thông báo chưa đọc', overview.system.unreadNotifications],
    ],
  };
}

/**
 * Sheet Chi tiết chi phí vận hành
 */
export function buildExpensesSheet(
  meta: ReportSheetMeta,
  expenses: Array<{
    category: string;
    description: string | null;
    expenseDate: Date;
    dueDate: Date | null;
    amount: unknown;
    status: string;
    document?: { documentName: string } | null;
  }>,
): ReportSheetInput {
  let totalAmount = 0;

  const rows: (string | number)[][] = expenses.map((exp, idx) => {
    const amount = Number(exp.amount);
    totalAmount += amount;

    return [
      idx + 1,
      exp.category,
      exp.description ?? '',
      formatReportDate(exp.expenseDate),
      formatReportDate(exp.dueDate),
      amount,
      labelReportStatus(exp.status),
      exp.document?.documentName ?? '',
    ];
  });

  if (rows.length > 0) {
    rows.push([
      '',
      'TỔNG CỘNG',
      `${expenses.length} khoản chi`,
      '',
      '',
      totalAmount,
      '',
      '',
    ]);
  }

  return {
    sheetName: 'ChiPhiVanHanh',
    title: 'BẢNG KÊ CHI TIẾT CHI PHÍ VẬN HÀNH',
    ...meta,
    headers: [
      'STT',
      'Nhóm chi phí',
      'Nội dung chi',
      'Ngày phát sinh',
      'Hạn thanh toán',
      'Số tiền (VND)',
      'Trạng thái',
      'Chứng từ đính kèm',
    ],
    currencyCols: ['F'],
    colWidths: [6, 24, 38, 14, 14, 18, 18, 28],
    rows,
  };
}
