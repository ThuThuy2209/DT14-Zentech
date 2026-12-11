import {
  formatReportDate,
  labelReportStatus,
  type ReportSheetInput,
  type ReportSheetMeta,
} from './excel-workbook.util.js';

/**
 * Sheet Chi tiết hóa đơn bán ra (kèm khách hàng, hợp đồng, giao dịch thanh toán)
 */
export function buildSalesInvoicesSheet(
  meta: ReportSheetMeta,
  salesInvoices: Array<{
    invoiceNumber: string;
    invoiceDate: Date;
    dueDate: Date | null;
    subtotal: unknown;
    taxAmount: unknown;
    totalAmount: unknown;
    paidAmount: unknown;
    outstandingAmount: unknown;
    invoiceStatus: string;
    paymentStatus: string;
    customer?: { customerName: string; taxCode?: string | null } | null;
    contract?: { contractCode: string } | null;
    payments?: Array<{ paymentDate: Date; paymentMethod?: string | null }>;
  }>,
): ReportSheetInput {
  let totalSubtotal = 0;
  let totalTax = 0;
  let totalAmount = 0;
  let totalPaid = 0;
  let totalOutstanding = 0;

  const rows: (string | number)[][] = salesInvoices.map((inv, idx) => {
    const subtotal = Number(inv.subtotal);
    const tax = Number(inv.taxAmount);
    const total = Number(inv.totalAmount);
    const paid = Number(inv.paidAmount);
    const outstanding = Number(inv.outstandingAmount);
    const payments = inv.payments ?? [];
    const latestPayment = payments[0];

    totalSubtotal += subtotal;
    totalTax += tax;
    totalAmount += total;
    totalPaid += paid;
    totalOutstanding += outstanding;

    return [
      idx + 1,
      inv.invoiceNumber,
      inv.customer?.customerName ?? '',
      inv.customer?.taxCode ?? '',
      inv.contract?.contractCode ?? '',
      formatReportDate(inv.invoiceDate),
      formatReportDate(inv.dueDate),
      subtotal,
      tax,
      total,
      paid,
      outstanding,
      payments.length,
      latestPayment
        ? `${formatReportDate(latestPayment.paymentDate)}${latestPayment.paymentMethod ? ` (${latestPayment.paymentMethod})` : ''}`
        : '',
      labelReportStatus(inv.invoiceStatus),
      labelReportStatus(inv.paymentStatus),
    ];
  });

  if (rows.length > 0) {
    rows.push([
      '',
      'TỔNG CỘNG',
      `${salesInvoices.length} hóa đơn`,
      '',
      '',
      '',
      '',
      totalSubtotal,
      totalTax,
      totalAmount,
      totalPaid,
      totalOutstanding,
      '',
      '',
      '',
      '',
    ]);
  }

  return {
    sheetName: 'HoaDonBanRa',
    title: 'BẢNG KÊ CHI TIẾT HÓA ĐƠN BÁN RA',
    ...meta,
    headers: [
      'STT',
      'Số hóa đơn',
      'Khách hàng',
      'MST khách hàng',
      'Số hợp đồng',
      'Ngày hóa đơn',
      'Hạn thanh toán',
      'Trước thuế (VND)',
      'Thuế GTGT (VND)',
      'Tổng tiền (VND)',
      'Đã thu (VND)',
      'Còn nợ (VND)',
      'Số lần TT',
      'Thanh toán gần nhất',
      'Trạng thái HĐ',
      'Trạng thái TT',
    ],
    currencyCols: ['H', 'I', 'J', 'K', 'L'],
    colWidths: [6, 18, 30, 16, 18, 13, 13, 17, 15, 17, 17, 17, 10, 24, 16, 18],
    rows,
  };
}

/**
 * Sheet Chi tiết hóa đơn mua vào (kèm MST, phải trả, cảnh báo OCR/trùng/MST, chứng từ)
 */
export function buildPurchaseInvoicesSheet(
  meta: ReportSheetMeta,
  purchaseInvoices: Array<{
    invoiceNumber: string | null;
    supplierName: string;
    sellerTaxCode: string | null;
    buyerTaxCode: string | null;
    invoiceDate: Date | null;
    dueDate: Date | null;
    subtotal: unknown;
    taxAmount: unknown;
    totalAmount: unknown;
    paidAmount: unknown;
    outstandingAmount: unknown;
    duplicateStatus: string | null;
    buyerTaxStatus: string | null;
    ocrStatus: string | null;
    paymentStatus: string | null;
    document?: { documentName: string } | null;
  }>,
): ReportSheetInput {
  let totalSubtotal = 0;
  let totalTax = 0;
  let totalAmount = 0;
  let totalPaid = 0;
  let totalOutstanding = 0;

  const rows: (string | number)[][] = purchaseInvoices.map((inv, idx) => {
    const subtotal = Number(inv.subtotal ?? 0);
    const tax = Number(inv.taxAmount ?? 0);
    const total = Number(inv.totalAmount);
    const paid = Number(inv.paidAmount ?? 0);
    const outstanding = Number(inv.outstandingAmount ?? 0);

    totalSubtotal += subtotal;
    totalTax += tax;
    totalAmount += total;
    totalPaid += paid;
    totalOutstanding += outstanding;

    return [
      idx + 1,
      inv.invoiceNumber ?? '',
      inv.supplierName,
      inv.sellerTaxCode ?? '',
      inv.buyerTaxCode ?? '',
      formatReportDate(inv.invoiceDate),
      formatReportDate(inv.dueDate),
      subtotal,
      tax,
      total,
      paid,
      outstanding,
      labelReportStatus(inv.duplicateStatus),
      labelReportStatus(inv.buyerTaxStatus),
      labelReportStatus(inv.ocrStatus),
      labelReportStatus(inv.paymentStatus),
      inv.document?.documentName ?? '',
    ];
  });

  if (rows.length > 0) {
    rows.push([
      '',
      'TỔNG CỘNG',
      `${purchaseInvoices.length} hóa đơn`,
      '',
      '',
      '',
      '',
      totalSubtotal,
      totalTax,
      totalAmount,
      totalPaid,
      totalOutstanding,
      '',
      '',
      '',
      '',
      '',
    ]);
  }

  return {
    sheetName: 'HoaDonMuaVao',
    title: 'BẢNG KÊ CHI TIẾT HÓA ĐƠN MUA VÀO',
    ...meta,
    headers: [
      'STT',
      'Số hóa đơn',
      'Nhà cung cấp',
      'MST người bán',
      'MST người mua',
      'Ngày hóa đơn',
      'Hạn thanh toán',
      'Trước thuế (VND)',
      'Thuế GTGT (VND)',
      'Tổng tiền (VND)',
      'Đã trả (VND)',
      'Còn phải trả (VND)',
      'Kiểm tra trùng',
      'Đối chiếu MST',
      'Trạng thái OCR',
      'Trạng thái TT',
      'Chứng từ đính kèm',
    ],
    currencyCols: ['H', 'I', 'J', 'K', 'L'],
    colWidths: [6, 16, 30, 15, 15, 13, 13, 17, 15, 17, 17, 17, 15, 15, 15, 18, 28],
    rows,
  };
}
