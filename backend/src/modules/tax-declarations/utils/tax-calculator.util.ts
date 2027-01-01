import { BadRequestException } from '@nestjs/common';
import { TaxPeriodType } from '../dto/generate-tax-declaration.dto.js';
import {
  BuyerTaxStatus,
  PurchaseDuplicateStatus,
  PurchaseOcrStatus,
  PurchasePaymentStatus,
} from '../../../common/constants/status.constant.js';
import { formatVnDate } from '../../../common/utils/date-vn.util.js';
import type { TaxDeclarationAiSummary } from './tax-ai-client.util.js';

export interface TaxDeclarationCalculationResult {
  periodName: string;
  startDate: string;
  endDate: string;
  company: {
    name: string;
    taxCode: string;
    address: string;
    representative: string;
  };
  // Các chỉ tiêu chính thức theo đúng Mẫu 01/GTGT (Thông tư 80/2021/TT-BTC)
  indicators: {
    item21_noTransactions: boolean; // [21] Không phát sinh hoạt động mua, bán trong kỳ
    item22_previousVatDeduction: number; // [22] Thuế GTGT còn được khấu trừ kỳ trước chuyển sang
    item23_inputPreTaxAmount: number; // [23] Giá trị HHDV mua vào chưa thuế
    item23a_importPreTaxAmount: number; // [23a] Trong đó: HHDV nhập khẩu chưa thuế
    item24_inputTaxAmount: number; // [24] Thuế GTGT của HHDV mua vào
    item24a_importTaxAmount: number; // [24a] Trong đó: Thuế GTGT của HHDV nhập khẩu
    item25_deductibleInputTax: number; // [25] Thuế GTGT của HHDV mua vào được khấu trừ kỳ này
    item26_nonTaxableRevenue: number; // [26] HHDV bán ra không chịu thuế GTGT (giáo dục, y tế, ...)
    item27_taxableRevenue: number; // [27] Giá trị HHDV bán ra chịu thuế GTGT ([29]+[30]+[32]+[32a])
    item28_taxableOutputTax: number; // [28] Thuế GTGT của HHDV bán ra chịu thuế GTGT ([31]+[33])
    item29_zeroTaxRevenue: number; // [29] HHDV bán ra chịu thuế suất 0%
    item30_fivePercentRevenue: number; // [30] HHDV bán ra chịu thuế suất 5%
    item31_fivePercentTax: number; // [31] Thuế GTGT của HHDV bán ra chịu thuế suất 5%
    item32_tenPercentRevenue: number; // [32] HHDV bán ra chịu thuế suất 10%
    item33_tenPercentTax: number; // [33] Thuế GTGT của HHDV bán ra chịu thuế suất 10%
    item32a_notCalculatedTaxRevenue: number; // [32a] HHDV bán ra không tính thuế
    item34_totalRevenue: number; // [34] Tổng doanh thu của HHDV bán ra ([26]+[27])
    item35_totalOutputTax: number; // [35] Tổng thuế GTGT của HHDV bán ra (= [28])
    item36_taxDifference: number; // [36] Thuế GTGT phát sinh trong kỳ ([35]-[25])
    item37_decreaseAdjustment: number; // [37] Điều chỉnh giảm thuế GTGT còn được khấu trừ các kỳ trước
    item38_increaseAdjustment: number; // [38] Điều chỉnh tăng thuế GTGT còn được khấu trừ các kỳ trước
    item39a_transferredDeductibleTax: number; // [39a] Thuế GTGT nhận bàn giao được khấu trừ trong kỳ
    item40a_businessTaxPayable: number; // [40a] Thuế GTGT phải nộp của HĐ SXKD trong kỳ
    item40b_investmentOffsetTax: number; // [40b] Thuế GTGT mua vào dự án đầu tư được bù trừ
    item40_taxPayable: number; // [40] Thuế GTGT còn phải nộp trong kỳ ([40a]-[40b])
    item41_undeductedTax: number; // [41] Thuế GTGT chưa khấu trừ hết kỳ này
    item42_refundRequestedTax: number; // [42] Thuế GTGT đề nghị hoàn
    item43_taxCarriedForward: number; // [43] Thuế GTGT còn được khấu trừ chuyển kỳ sau ([41]-[42])
  };
  // Bảng kê đối chiếu hóa đơn đầu vào
  inputInvoicesSummary: {
    totalInvoicesCount: number;
    validInvoicesCount: number;
    invalidInvoicesCount: number;
    validInvoices: any[];
    invalidInvoices: any[]; // Chứa các hóa đơn bị loại trừ (trùng, sai MST) kèm lý do
  };
  // Bảng kê đối chiếu hóa đơn đầu ra
  outputInvoicesSummary: {
    totalInvoicesCount: number;
    totalAmount: number;
    salesInvoices: any[];
  };
  // Phần giải trình & cảnh báo do AI Agent sinh thêm (nếu có)
  aiSummary?: TaxDeclarationAiSummary;
  // Mã bản ghi nhật ký ai_interactions liên kết với đề xuất lập bản nháp (nếu có)
  aiInteractionId?: number;
}

export class TaxCalculatorUtil {
  /**
   * Tính toán khoảng thời gian bắt đầu và kết thúc của kỳ tính thuế
   */

  static getPeriodDates(
    periodType: TaxPeriodType = TaxPeriodType.QUARTER,
    periodValue: number,
    year: number,
  ): { startDate: Date; endDate: Date; periodName: string } {
    let startDate: Date;
    let endDate: Date;
    let periodName: string;

    if (periodType === TaxPeriodType.QUARTER) {
      if (periodValue < 1 || periodValue > 4) {
        throw new BadRequestException('Quý phải nằm trong khoảng từ 1 đến 4');
      }
      periodName = `Quý ${periodValue}/${year}`;
      const startMonth = (periodValue - 1) * 3; // 0, 3, 6, 9
      startDate = new Date(Date.UTC(year, startMonth, 1));
      const endMonth = startMonth + 3;
      endDate = new Date(Date.UTC(year, endMonth, 0));
    } else if (periodType === TaxPeriodType.MONTH) {
      if (periodValue < 1 || periodValue > 12) {
        throw new BadRequestException(
          'Tháng phải nằm trong khoảng từ 1 đến 12',
        );
      }
      periodName = `Tháng ${periodValue}/${year}`;
      startDate = new Date(Date.UTC(year, periodValue - 1, 1));
      endDate = new Date(Date.UTC(year, periodValue, 0));
    } else {
      periodName = `Năm ${year}`;
      startDate = new Date(Date.UTC(year, 0, 1));
      endDate = new Date(Date.UTC(year, 11, 31));
    }

    return { startDate, endDate, periodName };
  }

  /**
   * Thuật toán phân loại hóa đơn và tính toán các chỉ tiêu Mẫu 01/GTGT
   */
  static computeDeclaration(
    periodName: string,
    startDate: Date,
    endDate: Date,
    companyInfo: {
      name: string;
      taxCode: string;
      address: string;
      representative: string;
    },
    salesInvoices: any[],
    purchaseInvoices: any[],
    previousVatDeduction = 0, // thuế chưa khấu trừ hết trước đó
  ): TaxDeclarationCalculationResult {
    // Phân loại Hóa đơn mua vào: Hợp lệ vs Bị loại trừ
    const validInvoices: any[] = [];
    const invalidInvoices: any[] = [];

    for (const inv of purchaseInvoices) {
      const isDuplicate =
        inv.duplicateStatus === PurchaseDuplicateStatus.DUPLICATE;
      const isInvalidTaxCode =
        inv.buyerTaxStatus === 'INVALID' ||
        inv.buyerTaxStatus === BuyerTaxStatus.MISMATCHED; // KQ đối chiếu mã số thuế (seed cũ dùng INVALID, chuẩn dùng MISMATCHED)
      const isRejected = inv.paymentStatus === PurchasePaymentStatus.REJECTED;
      // AC04: Không tự ý đưa hóa đơn chưa hoàn tất OCR / chưa sẵn sàng xác nhận vào tờ khai
      const isIncompleteOcr =
        inv.ocrStatus !== null &&
        inv.ocrStatus !== undefined &&
        inv.ocrStatus !== PurchaseOcrStatus.COMPLETED;

      if (isDuplicate || isInvalidTaxCode || isRejected || isIncompleteOcr) {
        const warnings: string[] = [];
        if (isDuplicate) {
          warnings.push('Hóa đơn trùng lặp (trùng số hóa đơn và nhà cung cấp)');
        }
        if (isInvalidTaxCode) {
          warnings.push(
            `Sai mã số thuế người mua (MST trên hóa đơn: ${inv.buyerTaxCode} khác MST doanh nghiệp: ${companyInfo.taxCode})`,
          );
        }
        if (isRejected) {
          warnings.push('Hóa đơn bị từ chối thanh toán');
        }
        if (isIncompleteOcr) {
          warnings.push(
            `Hóa đơn chưa hoàn tất trích xuất OCR (trạng thái: ${inv.ocrStatus})`,
          );
        }

        invalidInvoices.push({
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          supplierName: inv.supplierName,
          sellerTaxCode: inv.sellerTaxCode,
          buyerTaxCode: inv.buyerTaxCode,
          invoiceDate: inv.invoiceDate,
          totalAmount: Number(inv.totalAmount),
          warnings,
          duplicateStatus: inv.duplicateStatus,
          buyerTaxStatus: inv.buyerTaxStatus,
        });
      } else {
        const total = Number(inv.totalAmount || 0);
        // tiền trước thuế và thuế
        const hasTaxFields = inv.subtotal != null && inv.taxAmount != null;
        const preTax = hasTaxFields
          ? Math.round(Number(inv.subtotal))
          : Math.round(total / 1.1);
        const vat = hasTaxFields
          ? Math.round(Number(inv.taxAmount))
          : total - preTax;
        const taxRate = hasTaxFields
          ? preTax > 0
            ? Math.round((vat / preTax) * 100)
            : 0
          : 10;

        validInvoices.push({
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          supplierName: inv.supplierName,
          sellerTaxCode: inv.sellerTaxCode,
          invoiceDate: inv.invoiceDate,
          preTaxAmount: preTax,
          taxAmount: vat,
          totalAmount: total,
          taxRate,
        });
      }
    }

    // A - [21] Chỉ đánh dấu Có khi thực sự KHÔNG CÓ PHÁT SINH cả mua vào lẫn bán ra trong kỳ
    const item21 = salesInvoices.length === 0 && purchaseInvoices.length === 0;

    // B - [22] Thuế giá trị gia tăng còn được khấu trừ kỳ trước chuyển sang
    const item22 = Number(previousVatDeduction || 0);

    // C - Kê khai thuế giá trị gia tăng phải nộp ngân sách nhà nước
    // I - Hàng hoá, dịch vụ mua vào trong kỳ
    const item23 = validInvoices.reduce((sum, i) => sum + i.preTaxAmount, 0);
    const item23a = 0; // Hàng hóa, dịch vụ nhập khẩu chưa thuế
    const item24 = validInvoices.reduce((sum, i) => sum + i.taxAmount, 0);
    const item24a = 0; // Thuế GTGT của HHDV nhập khẩu

    // II. Hàng hoá, dịch vụ bán ra trong kỳ
    let item26 = 0; // [26] HHDV bán ra không chịu thuế GTGT
    // chỉ áp dụng cho hhdv xuất khẩu nước ngoài
    const item29 = 0; // [29] HHDV bán ra chịu thuế suất 0%
    let item30 = 0; // [30] HHDV bán ra chịu thuế suất 5%
    let item31 = 0; // [31] Thuế GTGT của HHDV bán ra chịu thuế suất 5%
    let item32 = 0; // [32] HHDV bán ra chịu thuế suất 10%
    let item33 = 0; // [33] Thuế GTGT của HHDV bán ra chịu thuế suất 10%
    const item32a = 0; // [32a] HHDV bán ra không tính thuế

    for (const inv of salesInvoices) {
      const sub = Number(inv.subtotal || 0);
      const tax = Number(inv.taxAmount || 0);

      // kiểm tra xem có phát sinh tiền hàng không ?
      if (sub !== 0) {
        const rate = Math.round((tax / sub) * 100);
        if (rate === 5) {
          item30 += sub;
          item31 += tax;
        } else if (rate === 10) {
          item32 += sub;
          item33 += tax;
        } else if (rate === 0) {
          // Doanh thu không phát sinh thuế VAT
          // (mặc định dịch vụ phần mềm nội địa không chịu thuế - [26])
          item26 += sub;
        } else {
          // Các trường hợp khác -> ghi nhận vào doanh thu và thuế thực tế
          item32 += sub;
          item33 += tax;
        }
      } else if (tax !== 0) {
        item33 += tax;
      }
    }

    const item27 = item29 + item30 + item32 + item32a; // [27] Giá trị HHDV bán ra chịu thuế GTGT
    const item28 = item31 + item33; // [28] Thuế GTGT của HHDV bán ra chịu thuế GTGT
    const item34 = item26 + item27; // [34] Tổng doanh thu của HHDV bán ra
    const item35 = item28; // [35] Tổng thuế GTGT của HHDV bán ra

    // Hóa đơn mua vào
    // [25] Thuế GTGT đầu vào được khấu trừ kỳ này:
    /* vd
     * thuê 1 cái mặt bằng 10tr thuế, để bán 2 món
     * cf(hàng chịu thuế) và sách(hàng k chịu thuế)
     * vấn đề:
     * cái mặt bằng này dùng chung cho cả 2 món, nên k biết chính xác tiền thuế
     * bao nhiêu mét vuông dùng bán cà phê, bao nhiêu mét vuông dùng bán sách
     * giải quyết:
     * tổng doanh thu cả quán 100tr
     * cf(chịu thuế) kiếm đc 70tr
     * sách(k chịu thuế) kiếm đc 30tr
     * --> cf chiếm 70%, tính: 70/100 = 0.7 (tỷ lệ)
     *
     * lấy tổng thuế 10tr x 0.7 = 7tr
     *
     * Tại sao chỉ dùng cái tiền kiếm đc từ
     * mặt hàng chịu thuế để chia tỷ lệ lấy ra cái phần
     * tiền đc khấu trừ mà k phải là cả 2 ?
     * VÌ
     * bản thân hóa đơn sau là mặt hàng chịu thuế gtgt
     * mấy cái hóa đơn mua vào có thể có như wifi, điện, nc
     * tổng tiền thuế đó là 3tr, từ tiền thuế 10tr
     *
     * tại sao nó lại dính với hàng không chịu thuế
     * vd: dùng wifi, điện(máy lạnh), nc để phục vụ bán sách
     * lúc này
     * Đầu vào -> tiền điện: Có đóng 1tr tiền thuế (item24).
     * Đầu ra -> bán sách -> Thu 0 đồng tiền thuế
     * (item35(tổng chịu thuế) = 0, doanh thu nằm hết ở item26(hhdv k chịu thuế)).
     * ==> kh thu thuế đầu ra, nên là tiền thuế đầu vào ấy cũng k đc khấu trừ
     */

    let item25 = 0;
    // TH bán hàng k chịu thuế và chịu thuế
    if (item26 > 0 && item34 > 0) {
      // Tính tỷ lệ doanh thu chịu thuế trên tổng doanh thu
      let taxableRatio = item27 / item34;

      if (taxableRatio < 0) {
        taxableRatio = 0;
      }
      if (taxableRatio > 1) {
        taxableRatio = 1;
      }

      // Lấy tổng thuế mua vào nhân với tỷ lệ vừa tính và làm tròn số nguyên
      item25 = Math.round(item24 * taxableRatio);
    } else {
      // TH chỉ bán hàng chịu thuế (item26 = 0)
      item25 = item24;
    }

    // III - [36] Thuế GTGT phát sinh trong kỳ (= [35] - [25])
    const item36 = item35 - item25;

    // IV - Chỉ tiêu kỳ trước chuyển sang & Điều chỉnh / Bàn giao
    const item37 = 0; // [37] Điều chỉnh giảm kỳ trước
    const item38 = 0; // [38] Điều chỉnh tăng kỳ trước

    // V - [39a] Thuế GTGT nhận bàn giao được khấu trừ trong kỳ
    const item39a = 0;

    // VI - Xác định nghĩa vụ thuế giá trị gia tăng phải nộp trong kỳ:
    const netObligation = item36 - item22 + item37 - item38 - item39a;

    let item40a = 0; // [40a] Thuế GTGT phải nộp của HĐ SXKD trong kỳ
    const item40b = 0; // [40b] Thuế GTGT mua vào dự án đầu tư được bù trừ
    let item40 = 0; // [40] Thuế GTGT còn phải nộp trong kỳ (= [40a] - [40b])
    let item41 = 0; // [41] Thuế GTGT chưa khấu trừ hết kỳ này
    const item42 = 0; // [42] Thuế GTGT đề nghị hoàn
    let item43 = 0; // [43] Thuế GTGT còn được khấu trừ chuyển kỳ sau (= [41] - [42])

    if (netObligation > 0) {
      item40a = netObligation;
      item40 = Math.max(0, item40a - item40b);
      item41 = 0;
      item43 = 0;
    } else {
      item40a = 0;
      item40 = 0;
      item41 = Math.abs(netObligation);
      item43 = Math.max(0, item41 - item42);
    }

    return {
      periodName,
      startDate: formatVnDate(startDate, 'iso'),
      endDate: formatVnDate(endDate, 'iso'),
      company: companyInfo,
      indicators: {
        item21_noTransactions: item21,
        item22_previousVatDeduction: Math.round(item22),
        item23_inputPreTaxAmount: Math.round(item23),
        item23a_importPreTaxAmount: Math.round(item23a),
        item24_inputTaxAmount: Math.round(item24),
        item24a_importTaxAmount: Math.round(item24a),
        item25_deductibleInputTax: Math.round(item25),
        item26_nonTaxableRevenue: Math.round(item26),
        item27_taxableRevenue: Math.round(item27),
        item28_taxableOutputTax: Math.round(item28),
        item29_zeroTaxRevenue: Math.round(item29),
        item30_fivePercentRevenue: Math.round(item30),
        item31_fivePercentTax: Math.round(item31),
        item32_tenPercentRevenue: Math.round(item32),
        item33_tenPercentTax: Math.round(item33),
        item32a_notCalculatedTaxRevenue: Math.round(item32a),
        item34_totalRevenue: Math.round(item34),
        item35_totalOutputTax: Math.round(item35),
        item36_taxDifference: Math.round(item36),
        item37_decreaseAdjustment: Math.round(item37),
        item38_increaseAdjustment: Math.round(item38),
        item39a_transferredDeductibleTax: Math.round(item39a),
        item40a_businessTaxPayable: Math.round(item40a),
        item40b_investmentOffsetTax: Math.round(item40b),
        item40_taxPayable: Math.round(item40),
        item41_undeductedTax: Math.round(item41),
        item42_refundRequestedTax: Math.round(item42),
        item43_taxCarriedForward: Math.round(item43),
      },
      inputInvoicesSummary: {
        totalInvoicesCount: purchaseInvoices.length,
        validInvoicesCount: validInvoices.length,
        invalidInvoicesCount: invalidInvoices.length,
        validInvoices,
        invalidInvoices,
      },
      outputInvoicesSummary: {
        totalInvoicesCount: salesInvoices.length,
        totalAmount: Math.round(
          salesInvoices.reduce((sum, i) => sum + Number(i.totalAmount || 0), 0),
        ),
        salesInvoices: salesInvoices.map((inv) => ({
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          customerName: inv.customer?.customerName,
          invoiceDate: inv.invoiceDate,
          subtotal: Number(inv.subtotal),
          taxAmount: Number(inv.taxAmount),
          totalAmount: Number(inv.totalAmount),
        })),
      },
    };
  }
}
