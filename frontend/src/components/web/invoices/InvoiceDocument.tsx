// src/components/web/invoices/InvoiceDocument.tsx
import React from 'react';
import type { PurchaseInvoiceItem } from '../../../services/invoiceService';
import { getInvoiceItemInfo } from '../../../pages/invoices/invoices.data';
import { formatVnDate } from '../../../utils/dateVn';
import { formatNumber, formatVND, getNameInitials } from '../../../utils/format';
import { getActiveTenantInfo } from '../../../utils/tenantContext';
import './InvoiceDocument.css';

interface InvoiceDocumentProps {
  inv: PurchaseInvoiceItem;
}

export const InvoiceDocument: React.FC<InvoiceDocumentProps> = ({ inv }) => {
  const isDuplicate = inv.duplicateStatus === 'DUPLICATE';
  const isTaxMismatched = inv.buyerTaxStatus === 'MISMATCHED';
  const itemInfo = getInvoiceItemInfo(inv);
  const tenant = getActiveTenantInfo();
  const logoInitials = getNameInitials(tenant.shortCompanyLabel, 'DN');
  const serialYear = inv.invoiceDate
    ? String(new Date(inv.invoiceDate).getFullYear()).slice(-2)
    : String(new Date().getFullYear()).slice(-2);
  const serialCode = `1C${serialYear}TMM`;

  return (
    <div className="inv-doc-paper">
      {/* Header hóa đơn */}
      <div className="inv-doc-header">
        <div className="inv-doc-brand">
          <div className="inv-doc-logo">{logoInitials}</div>
          <div>
            <p className="inv-doc-brand-text">{tenant.shortCompanyLabel.toUpperCase()}</p>
            <p className="inv-doc-brand-text text-[11px] opacity-80">CHỨNG TỪ ĐẦU VÀO</p>
          </div>
        </div>
        <div className="inv-doc-serial">
          <p>
            Mẫu số: <span className="inv-doc-serial-val">01GTKT</span>
          </p>
          <p>
            Ký hiệu: <span className="inv-doc-serial-val">{serialCode}</span>
          </p>
          <p>
            Số: <span className="inv-doc-serial-num">{inv.invoiceNumber}</span>
          </p>
        </div>
      </div>

      <div className="inv-doc-title-box">
        <h2 className="inv-doc-title">HÓA ĐƠN GIÁ TRỊ GIA TĂNG</h2>
        <p className="inv-doc-subtitle">(Hóa đơn điện tử đầu vào)</p>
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
          <tr>
            <td className="inv-doc-info-label">Hình thức TT:</td>
            <td className="inv-doc-info-val">Chuyển khoản (TM/CK)</td>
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
                isDuplicate ? 'inv-doc-info-val--danger' : ''
              }`}
            >
              {tenant.companyName.toUpperCase()}
            </td>
          </tr>
          <tr>
            <td className="inv-doc-info-label">Mã số thuế mua:</td>
            <td
              className={`inv-doc-info-val ${
                isTaxMismatched ? 'inv-doc-info-val--danger' : 'inv-doc-info-val--semi'
              }`}
            >
              {inv.buyerTaxCode || tenant.taxCode || 'Chưa cập nhật'}
              {isTaxMismatched && (
                <span className="inv-doc-warn-note">
                  ⚠ Không khớp {tenant.taxCode || 'MST doanh nghiệp'}
                </span>
              )}
            </td>
          </tr>
          <tr>
            <td className="inv-doc-info-label">Địa chỉ:</td>
            <td className="inv-doc-info-val">{tenant.address || 'Theo địa chỉ đăng ký doanh nghiệp'}</td>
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
          <span className="inv-doc-total-label">Thuế suất GTGT 10% | Tiền thuế GTGT:</span>
          <span className="inv-doc-cell-semi">{formatVND(itemInfo.taxAmount)}</span>
        </div>
        <div className="inv-doc-total-grand">
          <span>Tổng cộng tiền thanh toán:</span>
          <span>{formatVND(itemInfo.totalAmount)}</span>
        </div>
      </div>

      {/* Chữ ký điện tử */}
      <div className="inv-doc-sign-box">
        <p className="inv-doc-sign-title">✓ KÝ BỞI: {inv.supplierName.toUpperCase()}</p>
        <p className="inv-doc-sign-sub">Chứng thư số điện tử hợp chuẩn Tổng cục Thuế</p>
        <p className="inv-doc-sign-sub">
          Thời gian ký: {formatVnDate(inv.invoiceDate)} 09:15:00 GMT+7
        </p>
      </div>
    </div>
  );
};
