// src/components/web/invoices/InvoiceDocument.tsx
import React from 'react';
import type { PurchaseInvoiceItem } from '../../../services/invoiceService';
import { getInvoiceItemInfo } from '../../../pages/invoices/invoices.data';
import { formatVND } from '../../../utils/format';
import './InvoiceDocument.css';

interface InvoiceDocumentProps {
  inv: PurchaseInvoiceItem;
}

const formatDate = (dateStr: string) => {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
};

export const InvoiceDocument: React.FC<InvoiceDocumentProps> = ({ inv }) => {
  const isDuplicate = inv.duplicateStatus === 'DUPLICATE';
  const isTaxMismatched = inv.buyerTaxStatus === 'MISMATCHED';
  const itemInfo = getInvoiceItemInfo(inv);

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 font-sans text-xs shadow-sm min-h-full leading-normal">
      {/* Header hóa đơn */}
      <div className="flex items-start justify-between mb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-9 h-9 rounded-lg bg-blue-700 flex items-center justify-center text-white font-extrabold text-sm shadow-xs">
              MS
            </div>
            <div>
              <p className="font-bold text-blue-800 text-xs leading-tight">CÔNG TY TNHH MTV</p>
              <p className="font-bold text-blue-800 text-xs leading-tight">MINH SOFTWARE</p>
            </div>
          </div>
        </div>
        <div className="text-right text-[11px] text-slate-500 leading-relaxed font-sans">
          <p>Mẫu số: <span className="font-semibold text-slate-800">01GTKT</span></p>
          <p>Ký hiệu: <span className="font-semibold text-slate-800">1C26TMS</span></p>
          <p>Số: <span className="font-bold text-blue-700">{inv.invoiceNumber}</span></p>
        </div>
      </div>

      <div className="text-center mb-4 border-t border-b border-slate-200 py-3">
        <h2 className="font-bold text-sm text-slate-900 uppercase tracking-wide">HÓA ĐƠN GIÁ TRỊ GIA TĂNG</h2>
        <p className="text-xs text-slate-500 mt-0.5">(Hóa đơn điện tử đầu vào)</p>
        <p className="text-xs text-slate-600 mt-1">Ngày lập: {formatDate(inv.invoiceDate)}</p>
      </div>

      {/* Thông tin đơn vị bán hàng */}
      <table className="w-full text-xs mb-3 font-sans">
        <tbody>
          <tr>
            <td className="text-slate-500 w-32 py-1">Đơn vị bán hàng:</td>
            <td className="font-bold text-slate-900">{inv.supplierName}</td>
          </tr>
          <tr>
            <td className="text-slate-500 py-1">Mã số thuế bán:</td>
            <td className="font-semibold text-slate-800">{inv.sellerTaxCode || 'Chưa có MST'}</td>
          </tr>
          <tr>
            <td className="text-slate-500 py-1">Địa chỉ người bán:</td>
            <td className="text-slate-700">{itemInfo.sellerAddress}</td>
          </tr>
          <tr>
            <td className="text-slate-500 py-1">Tài khoản ngân hàng:</td>
            <td className="text-slate-700 font-mono text-[11px]">{itemInfo.bankAccount}</td>
          </tr>
          <tr>
            <td className="text-slate-500 py-1">Hình thức TT:</td>
            <td className="text-slate-700">Chuyển khoản (TM/CK)</td>
          </tr>
        </tbody>
      </table>

      <div className="border-t border-dashed border-slate-200 my-2.5" />

      {/* Thông tin đơn vị mua hàng */}
      <table className="w-full text-xs mb-3 font-sans">
        <tbody>
          <tr>
            <td className="text-slate-500 w-32 py-1">Đơn vị mua hàng:</td>
            <td className={`font-bold ${isDuplicate ? 'text-rose-700' : 'text-slate-900'}`}>
              CÔNG TY TNHH MTV MINH SOFTWARE
            </td>
          </tr>
          <tr>
            <td className="text-slate-500 py-1">Mã số thuế mua:</td>
            <td className={`font-semibold ${isTaxMismatched ? 'text-rose-600 font-bold' : 'text-slate-800'}`}>
              {inv.buyerTaxCode || '0319002001'}
              {isTaxMismatched && <span className="ml-1.5 text-rose-500 text-[11px] font-bold">⚠ Không khớp 0319002001</span>}
            </td>
          </tr>
          <tr>
            <td className="text-slate-500 py-1">Địa chỉ:</td>
            <td className="text-slate-700">Số 2 Võ Oanh, P. Thạnh Mỹ Tây, TP.HCM</td>
          </tr>
        </tbody>
      </table>

      {/* Bảng chi tiết hàng hóa */}
      <table className="w-full text-xs border border-slate-300 mb-3 font-sans">
        <thead>
          <tr className="bg-slate-50 text-slate-700">
            <th className="border border-slate-300 p-1.5 text-center font-bold">STT</th>
            <th className="border border-slate-300 p-1.5 text-left font-bold">Tên hàng hóa, dịch vụ</th>
            <th className="border border-slate-300 p-1.5 text-center font-bold">ĐVT</th>
            <th className="border border-slate-300 p-1.5 text-center font-bold">SL</th>
            <th className="border border-slate-300 p-1.5 text-right font-bold">Đơn giá</th>
            <th className="border border-slate-300 p-1.5 text-right font-bold">Thành tiền</th>
          </tr>
        </thead>
        <tbody>
          <tr className="text-slate-800">
            <td className="border border-slate-300 p-1.5 text-center">1</td>
            <td className="border border-slate-300 p-1.5 font-medium">{itemInfo.name}</td>
            <td className="border border-slate-300 p-1.5 text-center">{itemInfo.unit}</td>
            <td className="border border-slate-300 p-1.5 text-center">{itemInfo.qty}</td>
            <td className="border border-slate-300 p-1.5 text-right">{itemInfo.unitPrice.toLocaleString('vi-VN')}</td>
            <td className="border border-slate-300 p-1.5 text-right font-semibold">{itemInfo.subtotal.toLocaleString('vi-VN')}</td>
          </tr>
        </tbody>
      </table>

      {/* Tổng cộng tài chính */}
      <div className="text-xs text-right space-y-1.5 mb-3 font-sans">
        <div className="flex justify-between">
          <span className="text-slate-500">Cộng tiền hàng (chưa có thuế GTGT):</span>
          <span className="font-semibold text-slate-800">{formatVND(itemInfo.subtotal)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-slate-500">Thuế suất GTGT 10% | Tiền thuế GTGT:</span>
          <span className="font-semibold text-slate-800">{formatVND(itemInfo.taxAmount)}</span>
        </div>
        <div className="flex justify-between font-bold text-blue-700 text-sm border-t border-slate-200 pt-2">
          <span>Tổng cộng tiền thanh toán:</span>
          <span>{formatVND(itemInfo.totalAmount)}</span>
        </div>
      </div>

      {/* Chữ ký điện tử */}
      <div className="mt-4 p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-sans">
        <p className="font-bold text-emerald-900">✓ KÝ BỞI: {inv.supplierName.toUpperCase()}</p>
        <p className="text-[11px] text-emerald-700 mt-0.5">Chứng thư số điện tử hợp chuẩn Tổng cục Thuế</p>
        <p className="text-[11px] text-emerald-700">Thời gian ký: {formatDate(inv.invoiceDate)} 09:15:00 GMT+7</p>
      </div>
    </div>
  );
};
