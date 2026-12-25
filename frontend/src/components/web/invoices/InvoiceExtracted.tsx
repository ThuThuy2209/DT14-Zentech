// src/components/web/invoices/InvoiceExtracted.tsx
import React from 'react';
import {
  RefreshCw,
  AlertTriangle,
  Sparkles,
  X,
  Edit3,
  CheckSquare,
} from 'lucide-react';
import type { PurchaseInvoiceItem } from '../../../services/invoiceService';
import { getInvoiceItemInfo, isUnresolvedOcrFailure } from '../../../pages/invoices/invoices.data';
import { formatVnDate } from '../../../utils/dateVn';
import { formatVND } from '../../../utils/format';
import { getActiveTenantInfo } from '../../../utils/tenantContext';
import './InvoiceExtracted.css';

interface InvoiceExtractedProps {
  inv: PurchaseInvoiceItem;
  onAccept: () => void;
  onReject: () => void;
  onEdit: () => void;
  isProcessingAction: boolean;
}

export const InvoiceExtracted: React.FC<InvoiceExtractedProps> = ({
  inv,
  onAccept,
  onReject,
  onEdit,
  isProcessingAction,
}) => {
  const isDuplicate = inv.duplicateStatus === 'DUPLICATE';
  const isTaxMismatched = inv.buyerTaxStatus === 'MISMATCHED';
  const isOcrUnresolved = isUnresolvedOcrFailure(inv);
  const isRejected = inv.paymentStatus === 'REJECTED';
  const hasError = isDuplicate || isTaxMismatched || isOcrUnresolved;
  const showOcrBanner = isOcrUnresolved && !isDuplicate;
  const tenant = getActiveTenantInfo();

  const ocrStatusMeta = (() => {
    switch (inv.ocrStatus) {
      case 'COMPLETED':
      case 'SUCCESS':
        return { label: 'Đã bóc tách', cls: 'inv-ext-accuracy--ok' };
      case 'FAILED':
        return { label: 'Thất bại', cls: 'inv-ext-accuracy--err' };
      case 'PENDING':
        return { label: 'Đang xử lý', cls: 'inv-ext-accuracy--err' };
      default:
        return { label: 'Chưa xác định', cls: 'inv-ext-accuracy--err' };
    }
  })();

  const total = Number(inv.totalAmount) || 0;
  const beforeTax = inv.subtotal != null ? Number(inv.subtotal) : Math.round(total / 1.1);
  const vat = inv.taxAmount != null ? Number(inv.taxAmount) : Math.max(0, total - beforeTax);
  const vatRatePercent = beforeTax > 0 && vat >= 0 ? Math.round((vat / beforeTax) * 100) : 10;

  return (
    <div className="inv-ext-wrap">
      {hasError && (
        <div
          className={`inv-ext-alert ${
            isDuplicate || showOcrBanner ? 'inv-ext-alert--rose' : 'inv-ext-alert--amber'
          }`}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="inv-ext-alert-title">
              {showOcrBanner
                ? 'SỰ CỐ OCR: AI không phản hồi hoặc chưa đọc đủ dữ liệu hóa đơn'
                : isDuplicate
                  ? `CẢNH BÁO: PHÁT HIỆN HÓA ĐƠN TRÙNG SỐ ${inv.invoiceNumber}`
                  : 'CẢNH BÁO: SAI MÃ SỐ THUẾ NGƯỜI MUA'}
            </p>
            <p className="inv-ext-alert-desc">
              {showOcrBanner
                ? 'AI chưa trích xuất đầy đủ thông tin từ tệp này (số HĐ, tên nhà cung cấp, MST hoặc số tiền). Vui lòng bấm "Sửa dữ liệu" để nhập hoặc bổ sung tay trước khi xác nhận.'
                : isDuplicate
                  ? `Hóa đơn số ${inv.invoiceNumber} từ nhà cung cấp "${inv.supplierName}" trùng với chứng từ đã có trong hệ thống. Vui lòng đối chiếu kỹ trước khi ghi sổ!`
                  : `MST người mua trên hóa đơn (${inv.buyerTaxCode || 'Trống'}) không khớp với MST chính thức của ${tenant.companyName}${tenant.taxCode ? ` (${tenant.taxCode})` : ''}. Cần chỉnh sửa hoặc liên hệ bên bán xuất lại!`}
            </p>
          </div>
        </div>
      )}

      <div className="inv-ext-meta-bar">
        <div className="inv-ext-meta-left">
          <Sparkles className="w-3.5 h-3.5 text-[#197a42]" />
          <span>Trạng thái OCR:</span>
          <span className={ocrStatusMeta.cls}>{ocrStatusMeta.label}</span>
        </div>
        <span className="inv-ext-engine">
          {isRejected
            ? 'Đã từ chối'
            : showOcrBanner
              ? 'Cần nhập tay bổ sung'
              : hasError
                ? 'Cần kiểm tra'
                : 'Đủ điều kiện ghi sổ'}
        </span>
      </div>

      <div className="inv-ext-card">
        <div className="inv-ext-grid-2">
          <div>
            <div className="inv-ext-field-head">
              <label className="inv-ext-label">Số hóa đơn</label>
              <span className={`inv-ext-tag ${isDuplicate ? 'inv-ext-tag--rose' : 'inv-ext-tag--emerald'}`}>
                {isDuplicate ? 'Bị trùng lặp' : 'Hợp lệ'}
              </span>
            </div>
            <div className={`inv-ext-box inv-ext-box--row inv-ext-box--lg ${isDuplicate ? 'inv-ext-box--error' : ''}`}>
              <span>{inv.invoiceNumber || ''}</span>
              {isDuplicate && <AlertTriangle className="w-4 h-4 text-rose-500" />}
            </div>
          </div>

          <div>
            <div className="inv-ext-field-head">
              <label className="inv-ext-label">Hạn thanh toán</label>
            </div>
            <div className="inv-ext-box inv-ext-box--row inv-ext-box--lg">
              <span>{inv.dueDate ? formatVnDate(inv.dueDate) : ''}</span>
            </div>
          </div>
        </div>

        <div className="inv-ext-grid-2">
          <div>
            <div className="inv-ext-field-head">
              <label className="inv-ext-label">Ngày lập hóa đơn</label>
            </div>
            <div className="inv-ext-box">{formatVnDate(inv.invoiceDate)}</div>
          </div>
          <div>
            <div className="inv-ext-field-head">
              <label className="inv-ext-label">Tệp chứng từ gốc</label>
              <span className="inv-ext-tag inv-ext-tag--blue">Đã lưu</span>
            </div>
            <div className="inv-ext-box" title={`ID hệ thống: PINV-#${inv.id}`}>
              {inv.document?.documentName || `HĐ ${inv.invoiceNumber || 'mua vào'}`}
            </div>
          </div>
        </div>

        <div>
          <div className="inv-ext-field-head">
            <label className="inv-ext-label">Đơn vị bán hàng (Nhà cung cấp)</label>
            <span className="inv-ext-tag inv-ext-tag--blue">Bên xuất</span>
          </div>
          <div className="inv-ext-box">{inv.supplierName}</div>
        </div>

        <div>
          <div className="inv-ext-field-head">
            <label className="inv-ext-label">Hàng hóa, dịch vụ bóc tách</label>
            <span className="inv-ext-tag inv-ext-tag--purple">
              <Sparkles className="w-2.5 h-2.5" />
              Bóc tách OCR
            </span>
          </div>
          <div className="inv-ext-box">{getInvoiceItemInfo(inv).name}</div>
        </div>

        <div className="inv-ext-grid-2">
          <div>
            <label className="inv-ext-label inv-ext-label--spaced">MST người bán</label>
            <div className="inv-ext-box inv-ext-box--mono">{inv.sellerTaxCode || ''}</div>
          </div>
          <div>
            <label className="inv-ext-label inv-ext-label--spaced">MST người mua</label>
            <div className={`inv-ext-box inv-ext-box--row inv-ext-box--mono ${isTaxMismatched ? 'inv-ext-box--error' : ''}`}>
              <span>{inv.buyerTaxCode || ''}</span>
              {isTaxMismatched && <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />}
            </div>
          </div>
        </div>

        <div className="inv-ext-grid-2">
          <div>
            <label className="inv-ext-label inv-ext-label--spaced">Tiền trước thuế</label>
            <div className="inv-ext-box">{formatVND(beforeTax)}</div>
          </div>
          <div>
            <label className="inv-ext-label inv-ext-label--spaced">Thuế suất GTGT</label>
            <div className="inv-ext-box">{vatRatePercent}%</div>
          </div>
        </div>

        <div className="inv-ext-grid-2">
          <div>
            <label className="inv-ext-label inv-ext-label--spaced">Tiền thuế GTGT</label>
            <div className="inv-ext-box">{formatVND(vat)}</div>
          </div>
          <div>
            <label className="inv-ext-label inv-ext-label--spaced">Tổng tiền thanh toán</label>
            <div className="inv-ext-box inv-ext-box--total">
              {formatVND(total)}
              <span className="inv-ext-vat-sub">Đã bao gồm {vatRatePercent}% VAT</span>
            </div>
          </div>
        </div>
      </div>

      <div className="inv-ext-actions">
        <button
          type="button"
          onClick={onReject}
          disabled={isProcessingAction || inv.paymentStatus === 'REJECTED'}
          className="inv-ext-btn inv-ext-btn--reject"
        >
          <X className="w-3.5 h-3.5" />
          <span>{inv.paymentStatus === 'REJECTED' ? 'Đã từ chối' : 'Từ chối'}</span>
        </button>

        <button
          type="button"
          onClick={onEdit}
          disabled={isProcessingAction}
          className="inv-ext-btn inv-ext-btn--edit"
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span>Sửa dữ liệu</span>
        </button>

        <button
          type="button"
          onClick={onAccept}
          disabled={isProcessingAction || hasError}
          title={
            showOcrBanner
              ? 'Vui lòng bấm Sửa dữ liệu để nhập đầy đủ thông tin hóa đơn trước khi xác nhận'
              : hasError
                ? 'Vui lòng sửa lỗi trùng lặp hoặc sai MST người mua trước khi xác nhận'
                : isRejected
                  ? 'Khôi phục hóa đơn và chuyển sang mục Hợp lệ'
                  : undefined
          }
          className="inv-ext-btn inv-ext-btn--accept"
        >
          {isProcessingAction ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <CheckSquare className="w-3.5 h-3.5" />
          )}
          <span>
            {showOcrBanner
              ? 'Cần nhập dữ liệu'
              : hasError
                ? 'Cần sửa lỗi'
                : isRejected
                  ? 'Khôi phục & Hợp lệ'
                  : 'Xác nhận hợp lệ'}
          </span>
        </button>
      </div>
    </div>
  );
};
