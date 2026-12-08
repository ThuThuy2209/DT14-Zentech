// src/components/web/tax-calendar/TaxDeclarationPreviewModal.tsx
import React from 'react';
import { Download, Printer, Check } from 'lucide-react';
import { Button, Modal } from '../../common';
import { ApprovalStatus } from '../../../constants/status.constant';
import { formatVnDate } from '../../../utils/dateVn';
import { formatVND } from '../../../utils/format';
import type {
  TaxDeclarationCalculationResult,
  TaxDeclarationStatus,
} from '../../../services/taxService';
import './TaxDeclarationPreviewModal.css';

export type TaxPreviewTab = 'indicators' | 'valid' | 'invalid' | 'sales';

interface TaxDeclarationPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  calculation: TaxDeclarationCalculationResult | null;
  draftId: number | null;
  draftTitle: string;
  draftStatus: TaxDeclarationStatus | null;
  activeTab: TaxPreviewTab;
  onChangeTab: (tab: TaxPreviewTab) => void;
  isSubmitting: boolean;
  onGenerateDraft: () => void;
  onExportExcel: (id?: number) => void;
}

export const TaxDeclarationPreviewModal: React.FC<TaxDeclarationPreviewModalProps> = ({
  isOpen,
  onClose,
  calculation,
  draftId,
  draftTitle,
  draftStatus,
  activeTab,
  onChangeTab,
  isSubmitting,
  onGenerateDraft,
  onExportExcel,
}) => {
  if (!calculation) return null;

  const ind = calculation.indicators;
  const validInvoices = calculation.inputInvoicesSummary.validInvoices || [];
  const invalidInvoices = calculation.inputInvoicesSummary.invalidInvoices || [];
  const salesInvoices = calculation.outputInvoicesSummary.salesInvoices || [];

  const indicatorRows = [
    { code: '[21]', label: 'Không phát sinh hoạt động mua, bán trong kỳ', text: ind.item21_noTransactions ? 'Có' : 'Không' },
    { code: '[22]', label: 'Thuế GTGT còn được khấu trừ kỳ trước chuyển sang', value: ind.item22_previousVatDeduction },
    { code: '[23]', label: 'Giá trị HHDV mua vào chưa thuế GTGT', value: ind.item23_inputPreTaxAmount },
    { code: '[24]', label: 'Thuế GTGT của HHDV mua vào', value: ind.item24_inputTaxAmount },
    { code: '[25]', label: 'Thuế GTGT mua vào được khấu trừ kỳ này', value: ind.item25_deductibleInputTax, highlight: true },
    { code: '[26]', label: 'HHDV bán ra không chịu thuế GTGT', value: ind.item26_nonTaxableRevenue },
    { code: '[27]', label: 'Giá trị HHDV bán ra chịu thuế GTGT', value: ind.item27_taxableRevenue },
    { code: '[28]', label: 'Thuế GTGT của HHDV bán ra chịu thuế GTGT', value: ind.item28_taxableOutputTax },
    { code: '[29]', label: 'HHDV bán ra chịu thuế suất 0%', value: ind.item29_zeroTaxRevenue },
    { code: '[30]', label: 'HHDV bán ra chịu thuế suất 5%', value: ind.item30_fivePercentRevenue },
    { code: '[31]', label: 'Thuế GTGT của HHDV bán ra chịu thuế suất 5%', value: ind.item31_fivePercentTax },
    { code: '[32]', label: 'HHDV bán ra chịu thuế suất 10%', value: ind.item32_tenPercentRevenue },
    { code: '[33]', label: 'Thuế GTGT của HHDV bán ra chịu thuế suất 10%', value: ind.item33_tenPercentTax },
    { code: '[34]', label: 'Tổng doanh thu HHDV bán ra ([26]+[27])', value: ind.item34_totalRevenue },
    { code: '[35]', label: 'Tổng thuế GTGT của HHDV bán ra', value: ind.item35_totalOutputTax },
    { code: '[36]', label: 'Thuế GTGT phát sinh trong kỳ ([35]-[25])', value: ind.item36_taxDifference },
    { code: '[40]', label: 'Thuế GTGT còn phải nộp trong kỳ', value: ind.item40_taxPayable, highlight: true },
    { code: '[41]', label: 'Thuế GTGT chưa khấu trừ hết kỳ này', value: ind.item41_undeductedTax },
    { code: '[43]', label: 'Thuế GTGT còn được khấu trừ chuyển kỳ sau', value: ind.item43_taxCarriedForward, highlight: true },
  ];

  const statusText =
    draftStatus === ApprovalStatus.APPROVED
      ? 'Đã duyệt'
      : draftStatus === ApprovalStatus.REJECTED
        ? 'Từ chối'
        : draftStatus === ApprovalStatus.PENDING
          ? 'Chờ duyệt'
          : 'Xem trước (Chưa lưu)';

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={draftTitle || `Xem trước Tờ khai thuế GTGT ${calculation.periodName} (Mẫu 01/GTGT)`}
      subtitle={`Kỳ tính thuế: ${calculation.periodName} (${formatVnDate(calculation.startDate)} → ${formatVnDate(calculation.endDate)}) • Trạng thái: ${statusText}`}
      maxWidthClass="max-w-4xl"
    >
      <div className="tax-preview-wrap">
        <div className="tax-preview-meta">
          <div>
            <span className="tax-preview-meta-label">Người nộp thuế:</span>
            <span className="tax-preview-meta-value">{calculation.company.name}</span>
          </div>
          <div>
            <span className="tax-preview-meta-label">Mã số thuế:</span>
            <span className="tax-preview-meta-value">{calculation.company.taxCode}</span>
          </div>
          <div>
            <span className="tax-preview-meta-label">Đại diện pháp luật:</span>
            <span className="tax-preview-meta-value">{calculation.company.representative}</span>
          </div>
          <div>
            <span className="tax-preview-meta-label">Địa chỉ:</span>
            <span className="tax-preview-meta-value">{calculation.company.address}</span>
          </div>
        </div>

        <div className="tax-preview-tabs">
          <button
            type="button"
            onClick={() => onChangeTab('indicators')}
            className={`tax-preview-tab ${activeTab === 'indicators' ? 'tax-preview-tab--active' : ''}`}
          >
            Chỉ tiêu Mẫu 01/GTGT ({indicatorRows.length})
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('valid')}
            className={`tax-preview-tab ${activeTab === 'valid' ? 'tax-preview-tab--active' : ''}`}
          >
            HĐ đầu vào hợp lệ ({validInvoices.length})
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('invalid')}
            className={`tax-preview-tab ${activeTab === 'invalid' ? 'tax-preview-tab--active' : ''}`}
          >
            HĐ bị loại trừ ({invalidInvoices.length})
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('sales')}
            className={`tax-preview-tab ${activeTab === 'sales' ? 'tax-preview-tab--active' : ''}`}
          >
            HĐ bán ra ({salesInvoices.length})
          </button>
        </div>

        <div className="tax-preview-scroll">
          {activeTab === 'indicators' && (
            <table className="tax-preview-table">
              <thead>
                <tr>
                  <th className="tax-preview-code">Mã</th>
                  <th>Chỉ tiêu theo Mẫu 01/GTGT (TT 80/2021/TT-BTC)</th>
                  <th className="tax-preview-num">Giá trị</th>
                </tr>
              </thead>
              <tbody>
                {indicatorRows.map((row) => (
                  <tr key={row.code} className={row.highlight ? 'tax-preview-row--highlight' : ''}>
                    <td className="tax-preview-code">{row.code}</td>
                    <td>{row.label}</td>
                    <td className="tax-preview-num">
                      {row.text !== undefined ? row.text : formatVND(row.value)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'valid' && (
            validInvoices.length === 0 ? (
              <div className="tax-preview-empty">Không có hóa đơn đầu vào hợp lệ trong kỳ.</div>
            ) : (
              <table className="tax-preview-table">
                <thead>
                  <tr>
                    <th>Số HĐ</th>
                    <th>Nhà cung cấp</th>
                    <th>MST bán</th>
                    <th className="tax-preview-num">Trước thuế</th>
                    <th className="tax-preview-num">Thuế GTGT</th>
                    <th className="tax-preview-num">Tổng tiền</th>
                  </tr>
                </thead>
                <tbody>
                  {validInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td>{inv.invoiceNumber}</td>
                      <td>{inv.supplierName}</td>
                      <td>{inv.sellerTaxCode}</td>
                      <td className="tax-preview-num">{formatVND(inv.preTaxAmount)}</td>
                      <td className="tax-preview-num">{formatVND(inv.taxAmount)}</td>
                      <td className="tax-preview-num">{formatVND(inv.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          )}

          {activeTab === 'invalid' && (
            invalidInvoices.length === 0 ? (
              <div className="tax-preview-empty">Không có hóa đơn đầu vào nào bị loại trừ.</div>
            ) : (
              <table className="tax-preview-table">
                <thead>
                  <tr>
                    <th>Số HĐ</th>
                    <th>Nhà cung cấp</th>
                    <th>MST mua</th>
                    <th className="tax-preview-num">Tổng tiền</th>
                    <th>Lý do loại trừ</th>
                  </tr>
                </thead>
                <tbody>
                  {invalidInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td>{inv.invoiceNumber}</td>
                      <td>{inv.supplierName}</td>
                      <td>{inv.buyerTaxCode}</td>
                      <td className="tax-preview-num">{formatVND(inv.totalAmount)}</td>
                      <td className="tax-preview-warn">{inv.warnings.join('; ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          )}

          {activeTab === 'sales' && (
            salesInvoices.length === 0 ? (
              <div className="tax-preview-empty">Chưa có hóa đơn bán ra trong kỳ {calculation.periodName}.</div>
            ) : (
              <table className="tax-preview-table">
                <thead>
                  <tr>
                    <th>Số HĐ</th>
                    <th>Khách hàng</th>
                    <th className="tax-preview-num">Trước thuế</th>
                    <th className="tax-preview-num">Thuế GTGT</th>
                    <th className="tax-preview-num">Tổng tiền</th>
                  </tr>
                </thead>
                <tbody>
                  {salesInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td>{inv.invoiceNumber}</td>
                      <td>{inv.customerName || 'Khách lẻ'}</td>
                      <td className="tax-preview-num">{formatVND(inv.subtotal)}</td>
                      <td className="tax-preview-num">{formatVND(inv.taxAmount)}</td>
                      <td className="tax-preview-num">{formatVND(inv.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )
          )}
        </div>

        <div className="tax-preview-footer">
          <Button variant="ghost" onClick={onClose}>
            Đóng
          </Button>
          <div className="tax-preview-footer-actions">
            <Button variant="secondary" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" />
              <span>In mẫu</span>
            </Button>
            {!draftId && (
              <Button variant="primary" isLoading={isSubmitting} onClick={onGenerateDraft}>
                <Check className="w-3.5 h-3.5" />
                <span>Lưu bản nháp</span>
              </Button>
            )}
            {draftId && (
              <Button variant="primary" onClick={() => onExportExcel(draftId)}>
                <Download className="w-3.5 h-3.5" />
                <span>Xuất Excel (.xlsx)</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};