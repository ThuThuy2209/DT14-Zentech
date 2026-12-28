import * as XLSX from 'xlsx';
import { TaxDeclarationCalculationResult } from './tax-calculator.util.js';
import { formatVnDate } from '../../../common/utils/date-vn.util.js';

export class TaxExcelUtil {
  /**
   * Định dạng dấu phân cách hàng nghìn (#,##0) cho các ô số tiền trong sheet
   */
  private static formatCurrencyColumns(
    ws: XLSX.WorkSheet,
    columns: string[],
    startRow: number,
  ) {
    for (const key of Object.keys(ws)) {
      if (key.startsWith('!')) continue;
      const col = key.replace(/[0-9]/g, '');
      const row = Number(key.replace(/[A-Z]/g, ''));
      if (columns.includes(col) && row >= startRow && ws[key]?.t === 'n') {
        ws[key].z = '#,##0';
      }
    }
  }

  /**
   * Xuất tờ khai Mẫu 01/GTGT và Bảng kê đối chiếu ra buffer file Excel (.xlsx) gồm 4 sheet
   * (Tờ khai 01/GTGT, Mua vào hợp lệ, Hóa đơn bị loại trừ, Bảng kê bán ra)
   */
  static exportToBuffer(calc: TaxDeclarationCalculationResult): Buffer {
    const wb = XLSX.utils.book_new();

    // Sheet 1: Tờ khai Mẫu 01/GTGT (Thông tư 80/2021/TT-BTC) - chia đúng từng mục A, B, C, I..VI
    const indicatorRows = [
      ['', 'MẪU SỐ 01/GTGT - TỜ KHAI THUẾ GIÁ TRỊ GIA TĂNG'],
      ['', '(Ban hành kèm theo Thông tư số 80/2021/TT-BTC ngày 29/09/2021 của Bộ Tài chính)'],
      ['', `[01b] Kỳ tính thuế: ${calc.periodName}`],
      ['', `[04] Người nộp thuế: ${calc.company.name}`],
      ['', `[05] Mã số thuế: ${calc.company.taxCode}`],
      ['', `Địa chỉ: ${calc.company.address}`],
      ['', '', '', '', 'Đơn vị tiền: Đồng Việt Nam'],
      [
        'STT',
        'Chỉ tiêu',
        'Mã chỉ tiêu',
        'Giá trị HHDV (chưa có thuế GTGT)',
        'Thuế giá trị gia tăng',
      ],
      [
        'A',
        'Không phát sinh hoạt động mua, bán trong kỳ (đánh dấu "X")',
        '[21]',
        '',
        calc.indicators.item21_noTransactions ? 'X' : 'Không',
      ],
      [
        'B',
        'Thuế giá trị gia tăng còn được khấu trừ kỳ trước chuyển sang',
        '[22]',
        '',
        calc.indicators.item22_previousVatDeduction,
      ],
      [
        'C',
        'Kê khai thuế giá trị gia tăng phải nộp ngân sách nhà nước',
        '',
        '',
        '',
      ],
      ['I', 'Hàng hóa, dịch vụ mua vào trong kỳ', '', '', ''],
      [
        '1',
        'Giá trị và thuế giá trị gia tăng của hàng hóa, dịch vụ mua vào',
        '[23] / [24]',
        calc.indicators.item23_inputPreTaxAmount,
        calc.indicators.item24_inputTaxAmount,
      ],
      [
        '',
        'Trong đó: hàng hóa, dịch vụ nhập khẩu',
        '[23a] / [24a]',
        calc.indicators.item23a_importPreTaxAmount,
        calc.indicators.item24a_importTaxAmount,
      ],
      [
        '2',
        'Thuế giá trị gia tăng của hàng hóa, dịch vụ mua vào được khấu trừ kỳ này',
        '[25]',
        '',
        calc.indicators.item25_deductibleInputTax,
      ],
      ['II', 'Hàng hóa, dịch vụ bán ra trong kỳ', '', '', ''],
      [
        '1',
        'Hàng hóa, dịch vụ bán ra không chịu thuế giá trị gia tăng',
        '[26]',
        calc.indicators.item26_nonTaxableRevenue,
        '',
      ],
      [
        '2',
        'Hàng hóa, dịch vụ bán ra chịu thuế giá trị gia tăng ([27]=[29]+[30]+[32]+[32a]; [28]=[31]+[33])',
        '[27] / [28]',
        calc.indicators.item27_taxableRevenue,
        calc.indicators.item28_taxableOutputTax,
      ],
      [
        'a',
        'Hàng hóa, dịch vụ bán ra chịu thuế suất 0%',
        '[29]',
        calc.indicators.item29_zeroTaxRevenue,
        '',
      ],
      [
        'b',
        'Hàng hóa, dịch vụ bán ra chịu thuế suất 5%',
        '[30] / [31]',
        calc.indicators.item30_fivePercentRevenue,
        calc.indicators.item31_fivePercentTax,
      ],
      [
        'c',
        'Hàng hóa, dịch vụ bán ra chịu thuế suất 10%',
        '[32] / [33]',
        calc.indicators.item32_tenPercentRevenue,
        calc.indicators.item33_tenPercentTax,
      ],
      [
        'd',
        'Hàng hóa, dịch vụ bán ra không tính thuế',
        '[32a]',
        calc.indicators.item32a_notCalculatedTaxRevenue,
        '',
      ],
      [
        '3',
        'Tổng doanh thu và thuế giá trị gia tăng của hàng hóa, dịch vụ bán ra ([34]=[26]+[27]; [35]=[28])',
        '[34] / [35]',
        calc.indicators.item34_totalRevenue,
        calc.indicators.item35_totalOutputTax,
      ],
      [
        'III',
        'Thuế giá trị gia tăng phát sinh trong kỳ ([36]=[35]-[25])',
        '[36]',
        '',
        calc.indicators.item36_taxDifference,
      ],
      [
        'IV',
        'Điều chỉnh tăng, giảm thuế giá trị gia tăng còn được khấu trừ của các kỳ trước',
        '',
        '',
        '',
      ],
      [
        '1',
        'Điều chỉnh giảm',
        '[37]',
        '',
        calc.indicators.item37_decreaseAdjustment,
      ],
      [
        '2',
        'Điều chỉnh tăng',
        '[38]',
        '',
        calc.indicators.item38_increaseAdjustment,
      ],
      [
        'V',
        'Thuế giá trị gia tăng nhận bàn giao được khấu trừ trong kỳ',
        '[39a]',
        '',
        calc.indicators.item39a_transferredDeductibleTax,
      ],
      [
        'VI',
        'Xác định nghĩa vụ thuế giá trị gia tăng phải nộp trong kỳ:',
        '',
        '',
        '',
      ],
      [
        '1',
        'Thuế GTGT phải nộp của hoạt động sản xuất kinh doanh trong kỳ ([40a]=([36]-[22]+[37]-[38]-[39a]) >= 0)',
        '[40a]',
        '',
        calc.indicators.item40a_businessTaxPayable,
      ],
      [
        '2',
        'Thuế GTGT mua vào của dự án đầu tư được bù trừ với thuế GTGT còn phải nộp của HĐ SXKD ([40b] <= [40a])',
        '[40b]',
        '',
        calc.indicators.item40b_investmentOffsetTax,
      ],
      [
        '3',
        'Thuế giá trị gia tăng còn phải nộp trong kỳ ([40]=[40a]-[40b])',
        '[40]',
        '',
        calc.indicators.item40_taxPayable,
      ],
      [
        '4',
        'Thuế giá trị gia tăng chưa khấu trừ hết kỳ này ([41]=([36]-[22]+[37]-[38]-[39a]) <= 0)',
        '[41]',
        '',
        calc.indicators.item41_undeductedTax,
      ],
      [
        '4.1',
        'Thuế giá trị gia tăng đề nghị hoàn ([42] <= [41])',
        '[42]',
        '',
        calc.indicators.item42_refundRequestedTax,
      ],
      [
        '4.2',
        'Thuế giá trị gia tăng còn được khấu trừ chuyển kỳ sau ([43]=[41]-[42])',
        '[43]',
        '',
        calc.indicators.item43_taxCarriedForward,
      ],
    ];

    const ws1 = XLSX.utils.aoa_to_sheet(indicatorRows);
    ws1['!cols'] = [
      { wch: 8 },
      { wch: 78 },
      { wch: 16 },
      { wch: 28 },
      { wch: 24 },
    ];
    this.formatCurrencyColumns(ws1, ['D', 'E'], 9);
    XLSX.utils.book_append_sheet(wb, ws1, 'ToKhai_01_GTGT');

    // Sheet 2: Bảng kê mua vào hợp lệ (23 hóa đơn)
    const validRows = [
      ['BẢNG KÊ HÓA ĐƠN MUA VÀO HỢP LỆ (ĐƯỢC KHẤU TRỪ)'],
      [
        'STT',
        'Số hóa đơn',
        'Nhà cung cấp',
        'Mã số thuế',
        'Ngày HĐ',
        'Tiền trước thuế',
        'Tiền thuế VAT',
        'Tổng thanh toán',
      ],
      ...calc.inputInvoicesSummary.validInvoices.map(
        (inv: any, idx: number) => [
          idx + 1,
          inv.invoiceNumber,
          inv.supplierName,
          inv.sellerTaxCode,
          inv.invoiceDate ? formatVnDate(inv.invoiceDate, 'iso') : '',
          inv.preTaxAmount,
          inv.taxAmount,
          inv.totalAmount,
        ],
      ),
    ];
    const ws2 = XLSX.utils.aoa_to_sheet(validRows);
    ws2['!cols'] = [
      { wch: 6 },
      { wch: 16 },
      { wch: 42 },
      { wch: 16 },
      { wch: 14 },
      { wch: 18 },
      { wch: 18 },
      { wch: 20 },
    ];
    this.formatCurrencyColumns(ws2, ['F', 'G', 'H'], 3);
    XLSX.utils.book_append_sheet(wb, ws2, 'BangKe_MuaVao_HopLe');

    // Sheet 3: Bảng kê hóa đơn cảnh báo bị loại trừ (1 trùng + 1 sai MST)
    const invalidRows = [
      ['DANH SÁCH HÓA ĐƠN MUA VÀO BỊ LOẠI TRỪ (CẢNH BÁO KPI03)'],
      [
        'STT',
        'Số hóa đơn',
        'Nhà cung cấp',
        'MST Bán',
        'MST Mua',
        'Tổng tiền',
        'Lý do cảnh báo / loại trừ',
      ],
      ...calc.inputInvoicesSummary.invalidInvoices.map(
        (inv: any, idx: number) => [
          idx + 1,
          inv.invoiceNumber,
          inv.supplierName,
          inv.sellerTaxCode,
          inv.buyerTaxCode,
          inv.totalAmount,
          (inv.warnings || []).join('; '),
        ],
      ),
    ];
    const ws3 = XLSX.utils.aoa_to_sheet(invalidRows);
    ws3['!cols'] = [
      { wch: 6 },
      { wch: 16 },
      { wch: 42 },
      { wch: 16 },
      { wch: 16 },
      { wch: 18 },
      { wch: 55 },
    ];
    this.formatCurrencyColumns(ws3, ['F'], 3);
    XLSX.utils.book_append_sheet(wb, ws3, 'HoaDon_BiLoaiTru');

    // Sheet 4: Bảng kê hóa đơn bán ra (đầu ra)
    const salesRows = [
      ['BẢNG KÊ HÓA ĐƠN BÁN RA (ĐẦU RA)'],
      [
        'STT',
        'Số hóa đơn',
        'Khách hàng',
        'Ngày HĐ',
        'Doanh thu chưa thuế',
        'Thuế GTGT',
        'Tổng thanh toán',
      ],
      ...(calc.outputInvoicesSummary.salesInvoices || []).map(
        (inv: any, idx: number) => [
          idx + 1,
          inv.invoiceNumber || '',
          inv.customerName || 'Khách lẻ',
          inv.invoiceDate ? formatVnDate(inv.invoiceDate, 'iso') : '',
          Number(inv.subtotal || 0),
          Number(inv.taxAmount || 0),
          Number(inv.totalAmount || 0),
        ],
      ),
    ];
    const ws4 = XLSX.utils.aoa_to_sheet(salesRows);
    ws4['!cols'] = [
      { wch: 6 },
      { wch: 18 },
      { wch: 42 },
      { wch: 14 },
      { wch: 20 },
      { wch: 18 },
      { wch: 20 },
    ];
    this.formatCurrencyColumns(ws4, ['E', 'F', 'G'], 3);
    XLSX.utils.book_append_sheet(wb, ws4, 'BangKe_BanRa');

    return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  }
}
