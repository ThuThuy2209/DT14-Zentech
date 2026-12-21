// src/components/web/invoices/InvoiceDocument.tsx
import React, { useEffect, useState } from 'react';
import { API_BASE_URL } from '../../../constants/api';
import type { PurchaseInvoiceItem } from '../../../services/invoiceService';
import { getInvoiceItemInfo } from '../../../pages/invoices/invoices.data';
import { getAccessToken } from '../../../utils/authStorage';
import { formatVnDate } from '../../../utils/dateVn';
import { formatNumber, formatVND } from '../../../utils/format';
import { getActiveTenantInfo } from '../../../utils/tenantContext';
import './InvoiceDocument.css';

interface InvoiceDocumentProps {
  inv: PurchaseInvoiceItem;
  preferOriginalFile?: boolean;
}

function resolvePreviewMime(inv: PurchaseInvoiceItem, blobType: string): string {
  const docMime = (inv.document?.fileType || '').toLowerCase();
  const docName = (inv.document?.documentName || inv.document?.filePath || '').toLowerCase();

  if (docMime.startsWith('image/') || blobType.startsWith('image/')) {
    return docMime.startsWith('image/') ? docMime : blobType;
  }
  if (docName.endsWith('.png')) return 'image/png';
  if (docName.endsWith('.jpg') || docName.endsWith('.jpeg')) return 'image/jpeg';
  if (docName.endsWith('.webp')) return 'image/webp';
  if (docMime === 'application/pdf' || blobType === 'application/pdf' || docName.endsWith('.pdf')) {
    return 'application/pdf';
  }
  return blobType || docMime;
}

export const InvoiceDocument: React.FC<InvoiceDocumentProps> = ({
  inv,
  preferOriginalFile = true,
}) => {
  const isDuplicate = inv.duplicateStatus === 'DUPLICATE';
  const isTaxMismatched = inv.buyerTaxStatus === 'MISMATCHED';
  const itemInfo = getInvoiceItemInfo(inv);
  const tenant = getActiveTenantInfo();

  const documentId = inv.document?.id ?? null;
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMime, setPreviewMime] = useState<string>('');
  const [isLoadingFile, setIsLoadingFile] = useState<boolean>(false);
  const [fileLoadFailed, setFileLoadFailed] = useState<boolean>(false);

  useEffect(() => {
    if (!preferOriginalFile || !documentId) {
      setPreviewUrl(null);
      setPreviewMime('');
      setFileLoadFailed(false);
      setIsLoadingFile(false);
      return;
    }

    let cancelled = false;
    let createdObjectUrl: string | null = null;
    const controller = new AbortController();

    async function loadOriginalFile() {
      setIsLoadingFile(true);
      setFileLoadFailed(false);
      setPreviewUrl(null);
      try {
        const token = getAccessToken();
        const headers: Record<string, string> = {};
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const res = await fetch(`${API_BASE_URL}/documents/${documentId}/download`, {
          method: 'GET',
          headers,
          signal: controller.signal,
        });

        if (!res.ok) {
          if (!cancelled) setFileLoadFailed(true);
          return;
        }

        const rawBlob = await res.blob();
        const mime = resolvePreviewMime(inv, rawBlob.type || '');
        const isSupported = mime.startsWith('image/') || mime === 'application/pdf';
        if (!isSupported) {
          if (!cancelled) setFileLoadFailed(true);
          return;
        }

        const typedBlob =
          rawBlob.type === mime ? rawBlob : new Blob([rawBlob], { type: mime });
        createdObjectUrl = URL.createObjectURL(typedBlob);

        if (!cancelled) {
          setPreviewMime(mime);
          setPreviewUrl(createdObjectUrl);
        } else {
          URL.revokeObjectURL(createdObjectUrl);
        }
      } catch {
        if (!cancelled) setFileLoadFailed(true);
      } finally {
        if (!cancelled) setIsLoadingFile(false);
      }
    }

    void loadOriginalFile();

    return () => {
      cancelled = true;
      controller.abort();
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [documentId, preferOriginalFile, inv.document?.fileType, inv.document?.filePath]);

  // 1. Ưu tiên hiển thị trực tiếp file gốc (ảnh / PDF) đã tải lên nếu có và tải được
  if (preferOriginalFile && documentId && isLoadingFile) {
    return (
      <div className="inv-doc-paper inv-doc-loading">
        Đang tải tệp hóa đơn gốc...
      </div>
    );
  }

  if (preferOriginalFile && previewUrl && !fileLoadFailed) {
    if (previewMime.startsWith('image/')) {
      return (
        <div className="inv-doc-raw-wrap">
          <img
            src={previewUrl}
            alt={inv.document?.documentName || `Hóa đơn ${inv.invoiceNumber}`}
            className="inv-doc-raw-img"
            onError={() => setFileLoadFailed(true)}
          />
        </div>
      );
    }

    if (previewMime === 'application/pdf') {
      return (
        <div className="inv-doc-raw-wrap">
          <iframe
            src={previewUrl}
            title={inv.document?.documentName || `Hóa đơn ${inv.invoiceNumber}`}
            className="inv-doc-raw-pdf"
          />
        </div>
      );
    }
  }

  // 2. Fallback: bản tóm tắt trung thực từ dữ liệu đã lưu trong DB (không gán cứng tên/địa chỉ công ty đang đăng nhập khi MST không khớp)
  const isBuyerMatchedToTenant =
    !isTaxMismatched &&
    Boolean(inv.buyerTaxCode) &&
    Boolean(tenant.taxCode) &&
    inv.buyerTaxCode === tenant.taxCode;

  const buyerNameDisplay = isTaxMismatched
    ? 'Không khớp công ty đang đăng nhập (chưa lưu tên bên mua)'
    : isBuyerMatchedToTenant
      ? tenant.companyName.toUpperCase()
      : 'Chưa có thông tin tên bên mua';

  const buyerAddressDisplay = isBuyerMatchedToTenant
    ? tenant.address || '—'
    : '—';

  const total = Number(inv.totalAmount) || 0;
  const beforeTax = inv.subtotal != null ? Number(inv.subtotal) : Math.round(total / 1.1);
  const taxAmount = inv.taxAmount != null ? Number(inv.taxAmount) : Math.max(0, total - beforeTax);
  const vatRatePercent =
    beforeTax > 0 && taxAmount >= 0 ? Math.round((taxAmount / beforeTax) * 100) : 10;

  return (
    <div className="inv-doc-paper">
      <div className="inv-doc-fallback-note">
        Bản tóm tắt từ dữ liệu đã lưu
        {fileLoadFailed ? ' (không tìm thấy tệp gốc để hiển thị trực tiếp)' : ''}.
      </div>

      {/* Header hóa đơn */}
      <div className="inv-doc-header">
        <div className="inv-doc-brand">
          <div className="inv-doc-logo">HĐ</div>
          <div>
            <p className="inv-doc-brand-text">HÓA ĐƠN ĐẦU VÀO</p>
            <p className="inv-doc-brand-text text-[11px] opacity-80">CHỨNG TỪ MUA VÀO</p>
          </div>
        </div>
        <div className="inv-doc-serial">
          <p>
            Mẫu số: <span className="inv-doc-serial-val">01GTKT</span>
          </p>
          <p>
            Ký hiệu: <span className="inv-doc-serial-val">—</span>
          </p>
          <p>
            Số: <span className="inv-doc-serial-num">{inv.invoiceNumber || '—'}</span>
          </p>
        </div>
      </div>

      <div className="inv-doc-title-box">
        <h2 className="inv-doc-title">HÓA ĐƠN GIÁ TRỊ GIA TĂNG</h2>
        <p className="inv-doc-subtitle">(Tóm tắt dữ liệu bóc tách)</p>
        <p className="inv-doc-date">Ngày lập: {formatVnDate(inv.invoiceDate)}</p>
      </div>

      {/* Thông tin đơn vị bán hàng */}
      <table className="inv-doc-info-table">
        <tbody>
          <tr>
            <td className="inv-doc-info-label">Đơn vị bán hàng:</td>
            <td className="inv-doc-info-val inv-doc-info-val--bold">{inv.supplierName}</td>
          </tr>
          <tr>
            <td className="inv-doc-info-label">Mã số thuế bán:</td>
            <td className="inv-doc-info-val inv-doc-info-val--semi">
              {inv.sellerTaxCode || 'Chưa có MST'}
            </td>
          </tr>
          <tr>
            <td className="inv-doc-info-label">Địa chỉ người bán:</td>
            <td className="inv-doc-info-val">{itemInfo.sellerAddress}</td>
          </tr>
          <tr>
            <td className="inv-doc-info-label">Tài khoản ngân hàng:</td>
            <td className="inv-doc-info-val inv-doc-info-val--mono">{itemInfo.bankAccount}</td>
          </tr>
        </tbody>
      </table>

      <div className="inv-doc-divider" />

      {/* Thông tin đơn vị mua hàng */}
      <table className="inv-doc-info-table">
        <tbody>
          <tr>
            <td className="inv-doc-info-label">Đơn vị mua hàng:</td>
            <td
              className={`inv-doc-info-val inv-doc-info-val--bold ${
                isDuplicate || isTaxMismatched ? 'inv-doc-info-val--danger' : ''
              }`}
            >
              {buyerNameDisplay}
            </td>
          </tr>
          <tr>
            <td className="inv-doc-info-label">Mã số thuế mua:</td>
            <td
              className={`inv-doc-info-val ${
                isTaxMismatched ? 'inv-doc-info-val--danger' : 'inv-doc-info-val--semi'
              }`}
            >
              {inv.buyerTaxCode || 'Chưa trích xuất'}
              {isTaxMismatched && (
                <span className="inv-doc-warn-note">
                  ⚠ Không khớp {tenant.taxCode || 'MST doanh nghiệp'}
                </span>
              )}
            </td>
          </tr>
          <tr>
            <td className="inv-doc-info-label">Địa chỉ:</td>
            <td className="inv-doc-info-val">{buyerAddressDisplay}</td>
          </tr>
        </tbody>
      </table>

      {/* Bảng chi tiết hàng hóa */}
      <table className="inv-doc-items-table">
        <thead>
          <tr>
            <th className="inv-doc-cell-center">STT</th>
            <th className="inv-doc-cell-left">Tên hàng hóa, dịch vụ</th>
            <th className="inv-doc-cell-center">ĐVT</th>
            <th className="inv-doc-cell-center">SL</th>
            <th className="inv-doc-cell-right">Đơn giá</th>
            <th className="inv-doc-cell-right">Thành tiền</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="inv-doc-cell-center">1</td>
            <td className="inv-doc-cell-medium">{itemInfo.name}</td>
            <td className="inv-doc-cell-center">{itemInfo.unit}</td>
            <td className="inv-doc-cell-center">{itemInfo.qty}</td>
            <td className="inv-doc-cell-right">{formatNumber(itemInfo.unitPrice)}</td>
            <td className="inv-doc-cell-right inv-doc-cell-semi">
              {formatNumber(itemInfo.subtotal)}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Tổng cộng tài chính */}
      <div className="inv-doc-totals">
        <div className="inv-doc-total-row">
          <span className="inv-doc-total-label">Cộng tiền hàng (chưa có thuế GTGT):</span>
          <span className="inv-doc-cell-semi">{formatVND(itemInfo.subtotal)}</span>
        </div>
        <div className="inv-doc-total-row">
          <span className="inv-doc-total-label">
            Thuế suất GTGT {vatRatePercent}% | Tiền thuế GTGT:
          </span>
          <span className="inv-doc-cell-semi">{formatVND(itemInfo.taxAmount)}</span>
        </div>
        <div className="inv-doc-total-grand">
          <span>Tổng cộng tiền thanh toán:</span>
          <span>{formatVND(itemInfo.totalAmount)}</span>
        </div>
      </div>

      {/* Chữ ký điện tử */}
      <div className="inv-doc-sign-box">
        <p className="inv-doc-sign-title">ĐƠN VỊ PHÁT HÀNH: {inv.supplierName.toUpperCase()}</p>
        <p className="inv-doc-sign-sub">Ngày hóa đơn: {formatVnDate(inv.invoiceDate)}</p>
      </div>
    </div>
  );
};
