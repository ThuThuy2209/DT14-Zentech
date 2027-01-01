import { describe, expect, it } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { TaxCalculatorUtil } from './tax-calculator.util.js';
import { TaxPeriodType } from '../dto/generate-tax-declaration.dto.js';
import {
  BuyerTaxStatus,
  PurchaseDuplicateStatus,
  PurchaseOcrStatus,
  PurchasePaymentStatus,
} from '../../../common/constants/status.constant.js';

const COMPANY_INFO = {
  name: 'Công ty TNHH Một thành viên Minh Software',
  taxCode: '0319002001',
  address: 'Số 2 Võ Oanh, TP.HCM',
  representative: 'Nguyễn Văn Minh',
};

describe('TaxCalculatorUtil - Tờ khai thuế GTGT Mẫu 01/GTGT (AC-REP-01..05 & Chỉ tiêu [22])', () => {
  it('getPeriodDates tính đúng khoảng ngày theo Quý, Tháng, Năm và chặn kỳ sai', () => {
    const q4 = TaxCalculatorUtil.getPeriodDates(TaxPeriodType.QUARTER, 4, 2026);
    expect(q4.periodName).toBe('Quý 4/2026');
    expect(q4.startDate.toISOString().slice(0, 10)).toBe('2026-10-01');
    expect(q4.endDate.toISOString().slice(0, 10)).toBe('2026-12-31');

    const m2 = TaxCalculatorUtil.getPeriodDates(TaxPeriodType.MONTH, 2, 2026);
    expect(m2.periodName).toBe('Tháng 2/2026');
    expect(m2.startDate.toISOString().slice(0, 10)).toBe('2026-02-01');
    expect(m2.endDate.toISOString().slice(0, 10)).toBe('2026-02-28');

    const y2026 = TaxCalculatorUtil.getPeriodDates(TaxPeriodType.YEAR, 1, 2026);
    expect(y2026.periodName).toBe('Năm 2026');
    expect(y2026.startDate.toISOString().slice(0, 10)).toBe('2026-01-01');
    expect(y2026.endDate.toISOString().slice(0, 10)).toBe('2026-12-31');

    expect(() =>
      TaxCalculatorUtil.getPeriodDates(TaxPeriodType.QUARTER, 5, 2026),
    ).toThrow(BadRequestException);
    expect(() =>
      TaxCalculatorUtil.getPeriodDates(TaxPeriodType.MONTH, 13, 2026),
    ).toThrow(BadRequestException);
  });

  it('đánh dấu chỉ tiêu [21] = true khi không phát sinh mua vào/bán ra và vẫn bảo toàn [22] chuyển sang [43]', () => {
    const resZero = TaxCalculatorUtil.computeDeclaration(
      'Quý 1/2026',
      new Date('2026-01-01T00:00:00Z'),
      new Date('2026-03-31T00:00:00Z'),
      COMPANY_INFO,
      [],
      [],
      0,
    );

    expect(resZero.indicators.item21_noTransactions).toBe(true);
    expect(resZero.indicators.item22_previousVatDeduction).toBe(0);
    expect(resZero.indicators.item40_taxPayable).toBe(0);
    expect(resZero.indicators.item43_taxCarriedForward).toBe(0);

    // Không phát sinh trong kỳ nhưng có chỉ tiêu [22] kỳ trước chuyển sang
    const resWithItem22 = TaxCalculatorUtil.computeDeclaration(
      'Quý 2/2026',
      new Date('2026-04-01T00:00:00Z'),
      new Date('2026-06-30T00:00:00Z'),
      COMPANY_INFO,
      [],
      [],
      3_500_000,
    );

    expect(resWithItem22.indicators.item21_noTransactions).toBe(true);
    expect(resWithItem22.indicators.item22_previousVatDeduction).toBe(3_500_000);
    expect(resWithItem22.indicators.item40_taxPayable).toBe(0);
    expect(resWithItem22.indicators.item41_undeductedTax).toBe(3_500_000);
    expect(resWithItem22.indicators.item43_taxCarriedForward).toBe(3_500_000);
  });

  it('AC04: tự động loại trừ hóa đơn mua vào bị TRÙNG, SAI MST (MISMATCHED & INVALID), TỪ CHỐI và CHƯA XONG OCR', () => {
    const purchaseInvoices = [
      // Hợp lệ (có sẵn subtotal & taxAmount)
      {
        id: 1,
        invoiceNumber: '000001',
        supplierName: 'NCC A',
        sellerTaxCode: '9900000001',
        buyerTaxCode: '0319002001',
        invoiceDate: new Date('2026-10-10'),
        subtotal: 10_000_000,
        taxAmount: 1_000_000,
        totalAmount: 11_000_000,
        duplicateStatus: PurchaseDuplicateStatus.NORMAL,
        buyerTaxStatus: BuyerTaxStatus.MATCHED,
        paymentStatus: PurchasePaymentStatus.UNPAID,
        ocrStatus: PurchaseOcrStatus.COMPLETED,
      },
      // Trùng lặp -> phải bị loại
      {
        id: 2,
        invoiceNumber: '000001',
        supplierName: 'NCC A',
        sellerTaxCode: '9900000001',
        buyerTaxCode: '0319002001',
        invoiceDate: new Date('2026-10-10'),
        subtotal: 10_000_000,
        taxAmount: 1_000_000,
        totalAmount: 11_000_000,
        duplicateStatus: PurchaseDuplicateStatus.DUPLICATE,
        buyerTaxStatus: BuyerTaxStatus.MATCHED,
        paymentStatus: PurchasePaymentStatus.UNPAID,
        ocrStatus: PurchaseOcrStatus.COMPLETED,
      },
      // Sai MST người mua (MISMATCHED) -> phải bị loại
      {
        id: 3,
        invoiceNumber: '000025',
        supplierName: 'NCC B',
        sellerTaxCode: '9900000002',
        buyerTaxCode: '9999999999',
        invoiceDate: new Date('2026-10-12'),
        subtotal: 9_000_000,
        taxAmount: 900_000,
        totalAmount: 9_900_000,
        duplicateStatus: PurchaseDuplicateStatus.NORMAL,
        buyerTaxStatus: BuyerTaxStatus.MISMATCHED,
        paymentStatus: PurchasePaymentStatus.UNPAID,
        ocrStatus: PurchaseOcrStatus.COMPLETED,
      },
      // Sai MST người mua (legacy INVALID) -> phải bị loại
      {
        id: 6,
        invoiceNumber: '000028',
        supplierName: 'NCC Legacy',
        sellerTaxCode: '9900000006',
        buyerTaxCode: '8888888888',
        invoiceDate: new Date('2026-10-12'),
        subtotal: 2_000_000,
        taxAmount: 200_000,
        totalAmount: 2_200_000,
        duplicateStatus: PurchaseDuplicateStatus.NORMAL,
        buyerTaxStatus: 'INVALID',
        paymentStatus: PurchasePaymentStatus.UNPAID,
        ocrStatus: PurchaseOcrStatus.COMPLETED,
      },
      // Bị từ chối thanh toán -> phải bị loại
      {
        id: 4,
        invoiceNumber: '000026',
        supplierName: 'NCC C',
        sellerTaxCode: '9900000003',
        buyerTaxCode: '0319002001',
        invoiceDate: new Date('2026-10-13'),
        subtotal: 5_000_000,
        taxAmount: 500_000,
        totalAmount: 5_500_000,
        duplicateStatus: PurchaseDuplicateStatus.NORMAL,
        buyerTaxStatus: BuyerTaxStatus.MATCHED,
        paymentStatus: PurchasePaymentStatus.REJECTED,
        ocrStatus: PurchaseOcrStatus.COMPLETED,
      },
      // Chưa xong OCR -> phải bị loại
      {
        id: 5,
        invoiceNumber: '000027',
        supplierName: 'NCC D',
        sellerTaxCode: '9900000004',
        buyerTaxCode: '0319002001',
        invoiceDate: new Date('2026-10-14'),
        subtotal: 4_000_000,
        taxAmount: 400_000,
        totalAmount: 4_400_000,
        duplicateStatus: PurchaseDuplicateStatus.NORMAL,
        buyerTaxStatus: BuyerTaxStatus.MATCHED,
        paymentStatus: PurchasePaymentStatus.UNPAID,
        ocrStatus: PurchaseOcrStatus.PENDING,
      },
    ];

    const res = TaxCalculatorUtil.computeDeclaration(
      'Quý 4/2026',
      new Date('2026-10-01T00:00:00Z'),
      new Date('2026-12-31T00:00:00Z'),
      COMPANY_INFO,
      [],
      purchaseInvoices,
      0,
    );

    expect(res.inputInvoicesSummary.totalInvoicesCount).toBe(6);
    expect(res.inputInvoicesSummary.validInvoicesCount).toBe(1);
    expect(res.inputInvoicesSummary.invalidInvoicesCount).toBe(5);
    expect(res.indicators.item23_inputPreTaxAmount).toBe(10_000_000);
    expect(res.indicators.item24_inputTaxAmount).toBe(1_000_000);
    expect(res.indicators.item25_deductibleInputTax).toBe(1_000_000);
  });

  it('tính chính xác thuế phải nộp [40] khi thuế đầu ra [35] > đầu vào [25] + kỳ trước [22]', () => {
    const salesInvoices = [
      {
        id: 10,
        invoiceNumber: 'HD-202610-0001',
        invoiceDate: new Date('2026-10-15'),
        subtotal: 100_000_000,
        taxAmount: 10_000_000,
        totalAmount: 110_000_000,
        customer: { customerName: 'Công ty ABC', taxCode: '0311111111' },
      },
    ];
    const purchaseInvoices = [
      {
        id: 1,
        invoiceNumber: '000001',
        supplierName: 'NCC A',
        sellerTaxCode: '9900000001',
        buyerTaxCode: '0319002001',
        invoiceDate: new Date('2026-10-10'),
        subtotal: 30_000_000,
        taxAmount: 3_000_000,
        totalAmount: 33_000_000,
        duplicateStatus: PurchaseDuplicateStatus.NORMAL,
        buyerTaxStatus: BuyerTaxStatus.MATCHED,
        paymentStatus: PurchasePaymentStatus.UNPAID,
        ocrStatus: PurchaseOcrStatus.COMPLETED,
      },
    ];

    const res = TaxCalculatorUtil.computeDeclaration(
      'Quý 4/2026',
      new Date('2026-10-01T00:00:00Z'),
      new Date('2026-12-31T00:00:00Z'),
      COMPANY_INFO,
      salesInvoices,
      purchaseInvoices,
      2_000_000, // [22] kỳ trước chuyển sang
    );

    // [35] = 10tr, [25] = 3tr -> [36] = 7tr; trừ [22] 2tr -> [40] = 5tr
    expect(res.indicators.item22_previousVatDeduction).toBe(2_000_000);
    expect(res.indicators.item32_tenPercentRevenue).toBe(100_000_000);
    expect(res.indicators.item35_totalOutputTax).toBe(10_000_000);
    expect(res.indicators.item36_taxDifference).toBe(7_000_000);
    expect(res.indicators.item40a_businessTaxPayable).toBe(5_000_000);
    expect(res.indicators.item40_taxPayable).toBe(5_000_000);
    expect(res.indicators.item43_taxCarriedForward).toBe(0);
  });

  it('chỉ tiêu [22] kỳ trước lớn hơn thuế phát sinh [36] -> triệt tiêu [40]=0 và chuyển phần dư sang [41]/[43]', () => {
    const salesInvoices = [
      {
        id: 11,
        invoiceNumber: 'HD-202610-0002',
        invoiceDate: new Date('2026-10-18'),
        subtotal: 40_000_000,
        taxAmount: 2_000_000, // Thuế suất 5% -> [30], [31]
        totalAmount: 42_000_000,
        customer: { customerName: 'Công ty 5%', taxCode: '0311111112' },
      },
    ];
    const purchaseInvoices = [
      {
        id: 2,
        invoiceNumber: '000002',
        supplierName: 'NCC Chỉ có totalAmount',
        sellerTaxCode: '9900000002',
        buyerTaxCode: '0319002001',
        invoiceDate: new Date('2026-10-11'),
        totalAmount: 11_000_000, // Thiếu subtotal/taxAmount -> tách mặc định 10% (10tr + 1tr)
        duplicateStatus: PurchaseDuplicateStatus.NORMAL,
        buyerTaxStatus: BuyerTaxStatus.MATCHED,
        paymentStatus: PurchasePaymentStatus.UNPAID,
        ocrStatus: PurchaseOcrStatus.COMPLETED,
      },
    ];

    const res = TaxCalculatorUtil.computeDeclaration(
      'Quý 4/2026',
      new Date('2026-10-01T00:00:00Z'),
      new Date('2026-12-31T00:00:00Z'),
      COMPANY_INFO,
      salesInvoices,
      purchaseInvoices,
      4_000_000, // [22] = 4tr > [36] = (2tr - 1tr) = 1tr
    );

    expect(res.indicators.item23_inputPreTaxAmount).toBe(10_000_000);
    expect(res.indicators.item24_inputTaxAmount).toBe(1_000_000);
    expect(res.indicators.item30_fivePercentRevenue).toBe(40_000_000);
    expect(res.indicators.item31_fivePercentTax).toBe(2_000_000);
    expect(res.indicators.item36_taxDifference).toBe(1_000_000);
    expect(res.indicators.item40_taxPayable).toBe(0);
    expect(res.indicators.item41_undeductedTax).toBe(3_000_000);
    expect(res.indicators.item43_taxCarriedForward).toBe(3_000_000);
  });

  it('tính chính xác thuế khấu trừ chuyển kỳ sau [43] khi đầu vào lớn hơn đầu ra', () => {
    const purchaseInvoices = [
      {
        id: 1,
        invoiceNumber: '000001',
        supplierName: 'NCC A',
        sellerTaxCode: '9900000001',
        buyerTaxCode: '0319002001',
        invoiceDate: new Date('2026-10-10'),
        subtotal: 50_000_000,
        taxAmount: 5_000_000,
        totalAmount: 55_000_000,
        duplicateStatus: PurchaseDuplicateStatus.NORMAL,
        buyerTaxStatus: BuyerTaxStatus.MATCHED,
        paymentStatus: PurchasePaymentStatus.UNPAID,
        ocrStatus: PurchaseOcrStatus.COMPLETED,
      },
    ];

    const res = TaxCalculatorUtil.computeDeclaration(
      'Quý 4/2026',
      new Date('2026-10-01T00:00:00Z'),
      new Date('2026-12-31T00:00:00Z'),
      COMPANY_INFO,
      [],
      purchaseInvoices,
      1_500_000,
    );

    expect(res.indicators.item40_taxPayable).toBe(0);
    expect(res.indicators.item43_taxCarriedForward).toBe(6_500_000);
  });

  it('phân bổ tỷ lệ thuế đầu vào được khấu trừ [25] khi có cả doanh thu không chịu thuế [26] và chịu thuế [27]', () => {
    const salesInvoices = [
      {
        id: 1,
        invoiceNumber: 'HD-01',
        invoiceDate: new Date('2026-10-05'),
        subtotal: 30_000_000,
        taxAmount: 0, // Không chịu thuế [26]
        totalAmount: 30_000_000,
        customer: { customerName: 'KH Phần mềm', taxCode: '0311111111' },
      },
      {
        id: 2,
        invoiceNumber: 'HD-02',
        invoiceDate: new Date('2026-10-06'),
        subtotal: 70_000_000,
        taxAmount: 7_000_000, // Chịu thuế 10% [32]
        totalAmount: 77_000_000,
        customer: { customerName: 'KH Tư vấn', taxCode: '0322222222' },
      },
    ];
    const purchaseInvoices = [
      {
        id: 1,
        invoiceNumber: '000001',
        supplierName: 'NCC Chung',
        sellerTaxCode: '9900000001',
        buyerTaxCode: '0319002001',
        invoiceDate: new Date('2026-10-10'),
        subtotal: 100_000_000,
        taxAmount: 10_000_000,
        totalAmount: 110_000_000,
        duplicateStatus: PurchaseDuplicateStatus.NORMAL,
        buyerTaxStatus: BuyerTaxStatus.MATCHED,
        paymentStatus: PurchasePaymentStatus.UNPAID,
        ocrStatus: PurchaseOcrStatus.COMPLETED,
      },
    ];

    const res = TaxCalculatorUtil.computeDeclaration(
      'Quý 4/2026',
      new Date('2026-10-01T00:00:00Z'),
      new Date('2026-12-31T00:00:00Z'),
      COMPANY_INFO,
      salesInvoices,
      purchaseInvoices,
      0,
    );

    // Tỷ lệ doanh thu chịu thuế = 70tr / 100tr = 0.7 -> [25] = 10tr * 0.7 = 7tr
    expect(res.indicators.item26_nonTaxableRevenue).toBe(30_000_000);
    expect(res.indicators.item27_taxableRevenue).toBe(70_000_000);
    expect(res.indicators.item25_deductibleInputTax).toBe(7_000_000);
    expect(res.indicators.item40_taxPayable).toBe(0);
  });
});
