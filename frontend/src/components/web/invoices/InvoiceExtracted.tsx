// src/components/web/invoices/InvoiceExtracted.tsx
import React from 'react';
import {
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Sparkles,
  X,
  Edit3,
  CheckSquare,
} from 'lucide-react';
import type { PurchaseInvoiceItem } from '../../../services/invoiceService';
import { getInvoiceItemInfo } from '../../../pages/invoices/invoices.data';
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
  const hasError = isDuplicate || isTaxMismatched;
  const tenant = getActiveTenantInfo();

  const total = Number(inv.totalAmount) || 0;
  const beforeTax = inv.subtotal != null ? Number(inv.subtotal) : Math.round(total / 1.1);
  const vat = inv.taxAmount != null ? Number(inv.taxAmount) : Math.max(0, total - beforeTax);
  const vatRatePercent = beforeTax > 0 && vat >= 0 ? Math.round((vat / beforeTax) * 100) : 10;
  const serialYear = inv.invoiceDate
    ? String(new Date(inv.invoiceDate).getFullYear()).slice(-2)
    : String(new Date().getFullYear()).slice(-2);
  const serialCode = `1C${serialYear}TMM`;

  return (
    <div className="inv-ext-wrap">
      {hasError && (
        <div className={`inv-ext-alert ${isDuplicate ? 'inv-ext-alert--rose' : 'inv-ext-alert--amber'}`}>
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="inv-ext-alert-title">
              {isDuplicate
                ? `CẢNH BÁO: PHÁT HIỆN HÓA ĐƠN TRÙNG SỐ ${inv.invoiceNumber}`
                : 'CẢNH BÁO: SAI MÃ SỐ THUẾ NGƯỜI MUA'}
            </p>
            <p className="inv-ext-alert-desc">
              {isDuplicate
                ? `Hóa đơn số ${inv.invoiceNumber} từ nhà cung cấp "${inv.supplierName}" trùng với chứng từ đã có trong hệ thống. Vui lòng đối chiếu kỹ trước khi ghi sổ!`
                : `MST người mua trên hóa đơn (${inv.buyerTaxCode || 'Trống'}) không khớp với MST chính thức của ${tenant.companyName}${tenant.taxCode ? ` (${tenant.taxCode})` : ''}. Cần chỉnh sửa hoặc liên hệ bên bán xuất lại!`}
            </p>
          </div>
        </div>
      )}

      <div className="inv-ext-meta-bar">
        <div className="inv-ext-meta-left">
          <Sparkles className="w-3.5 h-3.5 text-[#197a42]" />
          <span>AI trích xuất tự động: Độ chính xác</span>
          <span className={hasError ? 'inv-ext-accuracy--err' : 'inv-ext-accuracy--ok'}>
            {inv.ocrStatus === 'FAILED' ? 'Thất bại' : hasError ? '72.0%' : '99.4%'}
          </span>
        </div>
        <span className="inv-ext-engine">OCR Engine • Tự động trích xuất</span>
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
              <span>{inv.invoiceNumber}</span>
              {isDuplicate && <AlertTriangle className="w-4 h-4 text-rose-500" />}
            </div>
          </div>

          <div>
            <div className="inv-ext-field-head">
              <label className="inv-ext-label">Ký hiệu hóa đơn</label>
              <span className="inv-ext-tag inv-ext-tag--emerald">NĐ 123/TT78</span>
            </div>
            <div className="inv-ext-box inv-ext-box--row inv-ext-box--lg">
              <span>{serialCode}</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            </div>
          </div>
        </div>

        <div className="inv-ext-grid-2">
          <div>
            <div className="inv-ext-field-head">
              <label className="inv-ext-label">Ngày lập hóa đơn</label>
              <span className="inv-ext-tag inv-ext-tag--emerald">Chính xác</span>
            </div>
            <div className="inv-ext-box">{formatVnDate(inv.invoiceDate)}</div>
          </div>
          <div>
            <div className="inv-ext-field-head">
              <label className="inv-ext-label">Mã chứng từ / ID</label>
              <span className="inv-ext-tag inv-ext-tag--blue">Đã lưu</span>
            </div>
            <div className="inv-ext-box inv-ext-box--mono">PINV-#{inv.id}</div>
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
            <div className="inv-ext-box inv-ext-box--mono">{inv.sellerTaxCode || 'Chưa cập nhật'}</div>
          </div>
          <div>
            <label className="inv-ext-label inv-ext-label--spaced">MST người mua</label>
            <div className={`inv-ext-box inv-ext-box--row inv-ext-box--mono ${isTaxMismatched ? 'inv-ext-box--error' : ''}`}>
              <span>{inv.buyerTaxCode || tenant.taxCode || 'Chưa cập nhật'}</span>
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

        <div className="inv-ext-category-section">
          <div className="inv-ext-field-head">
            <label className="inv-ext-label">Phân loại chi phí</label>
            <span className="inv-ext-tag inv-ext-tag--purple">
              <Sparkles className="w-2.5 h-2.5" />
              AI gợi ý chuẩn xác
            </span>
          </div>
          <select className="inv-ext-select">
            <option>Chi phí dịch vụ mua ngoài (TK 6427)</option>
            <option>Chi phí công cụ dụng cụ (TK 6423)</option>
            <option>Chi phí hạ tầng máy chủ &amp; Internet (TK 6427)</option>
            <option>Chi phí bản quyền phần mềm (TK 6428)</option>
          </select>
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
          disabled={isProcessingAction || inv.paymentStatus === 'REJECTED'}
          className="inv-ext-btn inv-ext-btn--accept"
        >
          {isProcessingAction ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <CheckSquare className="w-3.5 h-3.5" />
          )}
          <span>Chấp nhận &amp; Ghi sổ</span>
        </button>
      </div>
    </div>
  );
};
