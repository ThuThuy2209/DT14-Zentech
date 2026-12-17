// src/components/web/tax-calendar/TaxDeclarationPreviewModal.tsx
import React, { useRef } from 'react';
import { Download, Printer, Check } from 'lucide-react';
import { Button, Modal } from '../../common';
import { ApprovalStatus } from '../../../constants/status.constant';
import { formatVnDate } from '../../../utils/dateVn';
import { formatVND } from '../../../utils/format';
import type {
  TaxDeclarationCalculationResult,
  TaxDeclarationStatus,
} from '../../../services/taxService';
import { OfficialVat01Form, printOfficialVat01Element } from './OfficialVat01Form';
import './TaxDeclarationPreviewModal.css';

export type TaxPreviewTab = 'indicators' | 'valid' | 'invalid' | 'sales';

interface TaxDeclarationPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  calculation: TaxDeclarationCalculationResult | null;
  draftId: number | null;
  approvedDraftForPeriodId?: number | null;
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
  approvedDraftForPeriodId = null,
  draftTitle,
  draftStatus,
  activeTab,
  onChangeTab,
  isSubmitting,
  onGenerateDraft,
  onExportExcel,
}) => {
  const modalSheetRef = useRef<HTMLDivElement>(null);

  if (!calculation) return null;

  const validInvoices = calculation.inputInvoicesSummary.validInvoices || [];
  const invalidInvoices = calculation.inputInvoicesSummary.invalidInvoices || [];
  const salesInvoices = calculation.outputInvoicesSummary.salesInvoices || [];

  const handlePrintA4 = () => {
    const printTitle = draftTitle || `To-khai-01-GTGT-${calculation.periodName}`;
    if (activeTab !== 'indicators') {
      onChangeTab('indicators');
      setTimeout(() => {
        printOfficialVat01Element(modalSheetRef.current, printTitle);
      }, 80);
      return;
    }
    printOfficialVat01Element(modalSheetRef.current, printTitle);
  };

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
      maxWidthClass="max-w-5xl"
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
            Mẫu 01/GTGT (Chuẩn TT80)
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
            <OfficialVat01Form
              calculation={calculation}
              sheetRef={modalSheetRef}
              variant="modal"
            />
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
            <Button variant="secondary" onClick={handlePrintA4}>
              <Printer className="w-3.5 h-3.5" />
              <span>In mẫu (A4)</span>
            </Button>
            {!draftId && !approvedDraftForPeriodId && (
              <Button variant="primary" isLoading={isSubmitting} onClick={onGenerateDraft}>
                <Check className="w-3.5 h-3.5" />
                <span>Lưu bản nháp</span>
              </Button>
            )}
            {(draftId || approvedDraftForPeriodId) && (
              <Button
                variant="primary"
                onClick={() => onExportExcel(draftId || approvedDraftForPeriodId || undefined)}
              >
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