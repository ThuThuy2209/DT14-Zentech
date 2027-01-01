// src/components/web/tax-calendar/OfficialVat01Form.tsx
import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { TaxDeclarationCalculationResult } from '../../../services/taxService';
import { getTodayVnIso } from '../../../utils/dateVn';
import './OfficialVat01Form.css';

const BUSINESS_ACTIVITY_OPTIONS = [
  'Hoạt động sản xuất kinh doanh thông thường',
  'Hoạt động xổ số kiến thiết, xổ số điện toán',
  'Hoạt động thăm dò khai thác dầu khí',
  'Dự án đầu tư cơ sở hạ tầng, nhà để chuyển nhượng khác địa bàn tỉnh nơi đóng trụ sở chính',
  'Nhà máy sản xuất điện khác địa bàn tỉnh nơi đóng trụ sở chính',
];

interface OfficialVat01FormProps {
  calculation: TaxDeclarationCalculationResult;
  sheetRef?: React.RefObject<HTMLDivElement | null>;
  variant?: 'page' | 'modal';
  editableItem22?: boolean;
  item22Input?: number;
  onChangeItem22Input?: (val: number) => void;
}

/** Tách địa danh tỉnh/thành phố từ địa chỉ doanh nghiệp cho dòng ngày ký */
const extractLocationFromAddress = (address?: string): string => {
  if (!address?.trim()) return '...';
  const parts = address
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  const last = parts[parts.length - 1] || '';
  if (!last) return '...';
  if (/^(tp\.?\s*hcm|hcm|tp\.?\s*hồ chí minh|hồ chí minh)$/i.test(last)) {
    return 'TP. Hồ Chí Minh';
  }
  return last;
};

/** Định dạng số tiền theo cột Đồng Việt Nam (không kèm ký hiệu đ) */
const formatVatAmount = (value?: number | null): string => {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0';
  return Math.round(num).toLocaleString('vi-VN');
};

/** Tách chuỗi MST thành 10 ô chính và 3 ô chi nhánh theo Mẫu 01/GTGT */
const splitTaxCodeDigits = (taxCode?: string): { main: string[]; branch: string[] } => {
  const digits = (taxCode || '').replace(/\D/g, '');
  const main = Array.from({ length: 10 }, (_, idx) => digits[idx] || '');
  const branch = Array.from({ length: 3 }, (_, idx) => digits[10 + idx] || '');
  return { main, branch };
};

/** Chuẩn hóa chuỗi kỳ tính thuế dạng "Quý 4/2026" -> "Quý 4 năm 2026" */
const formatOfficialPeriod = (periodName?: string): string => {
  if (!periodName) return 'Tháng ... năm ... / Quý ... năm ...';
  const quarterMatch = periodName.match(/Quý\s*(\d+)\s*\/\s*(\d{4})/i);
  if (quarterMatch) return `Quý ${quarterMatch[1]} năm ${quarterMatch[2]}`;
  const monthMatch = periodName.match(/Tháng\s*(\d+)\s*\/\s*(\d{4})/i);
  if (monthMatch) return `Tháng ${monthMatch[1]} năm ${monthMatch[2]}`;
  return periodName;
};

/** In trực tiếp tờ khai Mẫu 01/GTGT theo khổ A4 thông qua iframe ẩn */
export const printOfficialVat01Element = (
  element: HTMLElement | null,
  documentTitle = 'To-khai-thue-GTGT-Mau-01-GTGT'
): void => {
  if (!element) {
    window.print();
    return;
  }

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    window.print();
    return;
  }

  const printStyles = `
    @page { size: A4 portrait; margin: 12mm 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #000000;
      font-family: 'Times New Roman', Times, serif;
      font-size: 11pt;
      line-height: 1.38;
    }
    .vat01-sheet { max-width: 100%; border: none; box-shadow: none; padding: 0; }
    .vat01-top-row { display: flex; justify-content: flex-end; margin-bottom: 8px; }
    .vat01-form-box { width: 235px; border: 1px solid #000; padding: 5px 8px; text-align: center; font-size: 9.5pt; line-height: 1.3; }
    .vat01-form-box-code { font-weight: 700; font-size: 10pt; }
    .vat01-form-box-sub { font-style: italic; font-size: 9pt; }
    .vat01-header-center { text-align: center; margin-bottom: 10px; }
    .vat01-republic { font-weight: 700; font-size: 11.5pt; text-transform: uppercase; }
    .vat01-motto { display: inline-block; font-weight: 700; font-size: 11pt; padding-bottom: 2px; border-bottom: 1px solid #000; margin-bottom: 8px; }
    .vat01-doc-title { font-weight: 700; font-size: 13pt; text-transform: uppercase; margin: 0 0 2px; }
    .vat01-doc-subtitle { font-style: italic; font-size: 10pt; margin: 0 0 6px; }
    .vat01-center-meta { display: flex; flex-direction: column; align-items: center; gap: 3px; font-size: 10.5pt; }
    .vat01-center-meta-row { display: flex; justify-content: center; align-items: center; gap: 20px; }
    .vat01-check-box { display: inline-flex; align-items: center; justify-content: center; width: 13px; height: 13px; border: 1px solid #000; font-size: 9.5pt; font-weight: 700; margin-left: 4px; }
    .vat01-meta-list { display: flex; flex-direction: column; gap: 4px; margin-bottom: 6px; font-size: 10.5pt; }
    .vat01-meta-line { display: flex; align-items: baseline; gap: 6px; }
    .vat01-meta-line--mst { align-items: center; }
    .vat01-dotted-val { flex: 1; border-bottom: 1px dotted #000; padding: 0 4px; font-weight: 700; }
    .vat01-dotted-val--plain { font-weight: 400; }
    .vat01-mst-groups { display: inline-flex; align-items: center; gap: 12px; }
    .vat01-mst-block { display: inline-flex; }
    .vat01-mst-cell { width: 19px; height: 20px; border: 1px solid #000; margin-left: -1px; display: inline-flex; align-items: center; justify-content: center; font-weight: 700; font-size: 10pt; }
    .vat01-mst-cell:first-child { margin-left: 0; }
    .vat01-sub-address { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; padding-left: 14px; }
    .vat01-unit-note { text-align: right; font-style: italic; font-size: 10pt; margin: 4px 0; }
    .vat01-table-scroll { overflow: visible; }
    .vat01-table { width: 100%; border-collapse: collapse; border: 1px solid #000; font-size: 10pt; line-height: 1.3; }
    .vat01-table th, .vat01-table td { border: 1px solid #000; padding: 3px 5px; vertical-align: middle; }
    .vat01-table thead th { text-align: center; font-weight: 700; }
    .vat01-col-stt { width: 32px; text-align: center; }
    .vat01-col-code { width: 38px; text-align: center; font-weight: 700; white-space: nowrap; }
    .vat01-col-val { width: 112px; text-align: right; white-space: nowrap; }
    .vat01-col-val--center { text-align: center; font-weight: 700; }
    .vat01-bold { font-weight: 700; }
    .vat01-row--summary { background-color: transparent; }
    .vat01-screen-only { display: none !important; }
    .vat01-print-only { display: inline !important; }
    .vat01-notes-body--collapsed { display: block !important; }
    .vat01-notes-body { margin-top: 0; }
    .vat01-commitment { margin-top: 12px; text-indent: 24px; font-size: 10.5pt; page-break-inside: avoid; }
    .vat01-sig-grid { display: grid; grid-template-columns: 5fr 7fr; gap: 14px; margin-top: 10px; page-break-inside: avoid; }
    .vat01-sig-left { font-size: 10pt; line-height: 1.5; }
    .vat01-sig-right { text-align: center; font-size: 10pt; line-height: 1.4; }
    .vat01-sig-heading { font-weight: 700; text-transform: uppercase; }
    .vat01-sig-date { font-style: italic; margin-bottom: 2px; }
    .vat01-sig-note { font-style: italic; font-size: 9.5pt; }
    .vat01-sig-space { min-height: 52px; }
    .vat01-sig-name { font-weight: 700; font-size: 10.5pt; }
    .vat01-notes { margin-top: 16px; padding-top: 8px; border-top: 1px solid #000; font-size: 9.5pt; font-style: italic; line-height: 1.4; page-break-inside: avoid; }
    .vat01-notes-title { font-weight: 700; text-decoration: underline; margin-bottom: 3px; }
    .vat01-notes-list { margin: 0; padding-left: 16px; }
    .vat01-notes-list li { margin-bottom: 3px; }
    .vat01-notes-sub { margin: 2px 0 2px 12px; padding: 0; list-style: none; }
  `;

  doc.open();
  doc.write(`<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8" />
    <title>${documentTitle}</title>
    <style>${printStyles}</style>
  </head>
  <body>${element.outerHTML}</body>
</html>`);
  doc.close();

  const cleanup = () => {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  setTimeout(() => {
    const win = iframe.contentWindow;
    if (!win) {
      cleanup();
      return;
    }
    win.onafterprint = cleanup;
    win.focus();
    win.print();
    setTimeout(cleanup, 1500);
  }, 150);
};

export const OfficialVat01Form: React.FC<OfficialVat01FormProps> = ({
  calculation,
  sheetRef,
  variant = 'page',
  editableItem22 = false,
  item22Input = 0,
  onChangeItem22Input,
}) => {
  const [businessActivity, setBusinessActivity] = useState<string>(BUSINESS_ACTIVITY_OPTIONS[0]!);
  const [isSupplement, setIsSupplement] = useState<boolean>(false);
  const [supplementTimes, setSupplementTimes] = useState<number>(1);
  const [showNotes, setShowNotes] = useState<boolean>(false);

  const ind = calculation.indicators;
  const company = calculation.company;
  const taxDigits = splitTaxCodeDigits(company.taxCode);
  const emptyDigits = splitTaxCodeDigits('');
  const [todayYear, todayMonth, todayDay] = getTodayVnIso().split('-');
  const signatureLocation = extractLocationFromAddress(company.address);
  const item22DisplayVal = editableItem22 ? item22Input : ind.item22_previousVatDeduction;

  return (
    <div
      className={`vat01-paper-stage ${variant === 'modal' ? 'vat01-paper-stage--modal' : ''}`}
    >
      <div ref={sheetRef} className="vat01-sheet">
        {/* Khung Mẫu số 01/GTGT góc trên bên phải */}
        <div className="vat01-top-row">
          <div className="vat01-form-box">
            <div className="vat01-form-box-code">Mẫu số: 01/GTGT</div>
            <div className="vat01-form-box-sub">
              (Ban hành kèm theo Thông tư số 80/2021/TT-BTC ngày 29 tháng 9 năm 2021 của Bộ trưởng
              Bộ Tài chính)
            </div>
          </div>
        </div>

        {/* Quốc hiệu, Tiêu ngữ & Tiêu đề chính */}
        <div className="vat01-header-center">
          <div className="vat01-republic">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
          <div className="vat01-motto">Độc lập - Tự do - Hạnh phúc</div>

          <h2 className="vat01-doc-title">TỜ KHAI THUẾ GIÁ TRỊ GIA TĂNG</h2>
          <p className="vat01-doc-subtitle">
            (Áp dụng đối với người nộp thuế tính thuế theo phương pháp khấu trừ có hoạt động sản
            xuất kinh doanh)
          </p>

          <div className="vat01-center-meta">
            <div className="vat01-activity-line">
              <strong className="vat01-bold">[01a]</strong> Tên hoạt động sản xuất kinh doanh:{' '}
              {editableItem22 ? (
                <>
                  <select
                    value={businessActivity}
                    onChange={(e) => setBusinessActivity(e.target.value)}
                    title={businessActivity}
                    className="vat01-inline-select vat01-screen-only"
                    aria-label="Chỉ tiêu 01a - Tên hoạt động sản xuất kinh doanh"
                  >
                    {BUSINESS_ACTIVITY_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                  <strong className="vat01-print-only">{businessActivity}</strong>
                </>
              ) : (
                <strong>{businessActivity}</strong>
              )}
            </div>
            <div>
              <strong className="vat01-bold">[01b]</strong> Kỳ tính thuế:{' '}
              <strong>{formatOfficialPeriod(calculation.periodName)}</strong>
            </div>
            <div className="vat01-center-meta-row">
              {editableItem22 ? (
                <>
                  <button
                    type="button"
                    onClick={() => setIsSupplement(false)}
                    className="vat01-toggle-opt"
                  >
                    <strong className="vat01-bold">[02]</strong> Lần đầu:
                    <span className="vat01-check-box">{!isSupplement ? 'X' : ''}</span>
                  </button>
                  <span className="vat01-toggle-opt">
                    <button
                      type="button"
                      onClick={() => setIsSupplement(true)}
                      className="vat01-toggle-opt"
                    >
                      <strong className="vat01-bold">[03]</strong> Bổ sung lần thứ:
                    </button>
                    {isSupplement ? (
                      <>
                        <input
                          type="number"
                          min={1}
                          max={99}
                          value={supplementTimes}
                          onChange={(e) =>
                            setSupplementTimes(Math.max(1, Number(e.target.value) || 1))
                          }
                          className="vat01-supp-input vat01-screen-only"
                          aria-label="Số lần bổ sung tờ khai"
                        />
                        <strong className="vat01-print-only">{supplementTimes}</strong>
                      </>
                    ) : (
                      <span> ........</span>
                    )}
                  </span>
                </>
              ) : (
                <>
                  <span>
                    <strong className="vat01-bold">[02]</strong> Lần đầu:
                    <span className="vat01-check-box">{!isSupplement ? 'X' : ''}</span>
                  </span>
                  <span>
                    <strong className="vat01-bold">[03]</strong> Bổ sung lần thứ:{' '}
                    {isSupplement ? <strong>{supplementTimes}</strong> : '........'}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Thông tin người nộp thuế [04] -> [11] */}
        <div className="vat01-meta-list">
          <div className="vat01-meta-line">
            <span className="vat01-meta-label">
              <strong>[04]</strong> Tên người nộp thuế:
            </span>
            <span className="vat01-dotted-val">{company.name || '—'}</span>
          </div>

          <div className="vat01-meta-line vat01-meta-line--mst">
            <span className="vat01-meta-label">
              <strong>[05]</strong> Mã số thuế:
            </span>
            <span className="vat01-mst-groups">
              <span className="vat01-mst-block">
                {taxDigits.main.map((ch, idx) => (
                  <span key={`m-${idx}`} className="vat01-mst-cell">
                    {ch}
                  </span>
                ))}
              </span>
              <span className="vat01-mst-block">
                {taxDigits.branch.map((ch, idx) => (
                  <span key={`b-${idx}`} className="vat01-mst-cell">
                    {ch}
                  </span>
                ))}
              </span>
            </span>
          </div>

          <div className="vat01-meta-line">
            <span className="vat01-meta-label">
              <strong>[06]</strong> Tên đại lý thuế (nếu có):
            </span>
            <span className="vat01-dotted-val vat01-dotted-val--plain">&nbsp;</span>
          </div>

          <div className="vat01-meta-line vat01-meta-line--mst">
            <span className="vat01-meta-label">
              <strong>[07]</strong> Mã số thuế:
            </span>
            <span className="vat01-mst-groups">
              <span className="vat01-mst-block">
                {emptyDigits.main.map((_, idx) => (
                  <span key={`em-${idx}`} className="vat01-mst-cell">
                    &nbsp;
                  </span>
                ))}
              </span>
              <span className="vat01-mst-block">
                {emptyDigits.branch.map((_, idx) => (
                  <span key={`eb-${idx}`} className="vat01-mst-cell">
                    &nbsp;
                  </span>
                ))}
              </span>
            </span>
          </div>

          <div className="vat01-meta-line">
            <span className="vat01-meta-label">
              <strong>[08]</strong> Hợp đồng đại lý thuế: Số
            </span>
            <span className="vat01-dotted-val vat01-dotted-val--plain">&nbsp;</span>
            <span>ngày</span>
            <span className="vat01-dotted-val vat01-dotted-val--plain">&nbsp;</span>
          </div>

          <div className="vat01-meta-line">
            <span className="vat01-meta-label">
              <strong>[09]</strong> Tên đơn vị phụ thuộc/địa điểm kinh doanh của hoạt động sản xuất
              kinh doanh khác tỉnh nơi đóng trụ sở chính:
            </span>
            <span className="vat01-dotted-val vat01-dotted-val--plain">&nbsp;</span>
          </div>

          <div className="vat01-meta-line">
            <span className="vat01-meta-label">
              <strong>[10]</strong> Mã số thuế đơn vị phụ thuộc/Mã số địa điểm kinh doanh:
            </span>
            <span className="vat01-dotted-val vat01-dotted-val--plain">&nbsp;</span>
          </div>

          <div className="vat01-meta-line">
            <span className="vat01-meta-label">
              <strong>[11]</strong> Địa chỉ nơi có hoạt động sản xuất kinh doanh khác tỉnh nơi đóng
              trụ sở chính:
            </span>
          </div>
          <div className="vat01-sub-address">
            <div className="vat01-meta-line">
              <span>
                <strong>[11a]</strong> Phường/xã
              </span>
              <span className="vat01-dotted-val vat01-dotted-val--plain">&nbsp;</span>
            </div>
            <div className="vat01-meta-line">
              <span>
                <strong>[11b]</strong> Quận/Huyện
              </span>
              <span className="vat01-dotted-val vat01-dotted-val--plain">&nbsp;</span>
            </div>
            <div className="vat01-meta-line">
              <span>
                <strong>[11c]</strong> Tỉnh/Thành phố
              </span>
              <span className="vat01-dotted-val vat01-dotted-val--plain">&nbsp;</span>
            </div>
          </div>
        </div>

        <div className="vat01-unit-note">Đơn vị tiền: Đồng Việt Nam</div>

        {/* Bảng kê khai đủ 28 chỉ tiêu [21] -> [43] theo Mẫu 01/GTGT */}
        <div className="vat01-table-scroll">
          <table className="vat01-table">
            <thead>
              <tr>
                <th className="vat01-col-stt">STT</th>
                <th className="vat01-col-label" style={{ textAlign: 'center' }}>
                  Chỉ tiêu
                </th>
                <th colSpan={2}>
                  Giá trị hàng hóa, dịch vụ
                  <br />
                  (chưa có thuế giá trị gia tăng)
                </th>
                <th colSpan={2}>Thuế giá trị gia tăng</th>
              </tr>
            </thead>
            <tbody>
              {/* A */}
              <tr>
                <td className="vat01-col-stt vat01-bold">A</td>
                <td className="vat01-col-label vat01-bold">
                  Không phát sinh hoạt động mua, bán trong kỳ (đánh dấu &quot;X&quot;)
                </td>
                <td className="vat01-col-code">[21]</td>
                <td className="vat01-col-val vat01-col-val--center">
                  {ind.item21_noTransactions ? 'X' : ''}
                </td>
                <td colSpan={2} />
              </tr>

              {/* B */}
              <tr>
                <td className="vat01-col-stt vat01-bold">B</td>
                <td colSpan={3} className="vat01-col-label vat01-bold">
                  Thuế giá trị gia tăng còn được khấu trừ kỳ trước chuyển sang
                </td>
                <td className="vat01-col-code">[22]</td>
                <td className="vat01-col-val">
                  {editableItem22 && onChangeItem22Input ? (
                    <>
                      <input
                        type="number"
                        min={0}
                        value={item22Input}
                        onChange={(e) =>
                          onChangeItem22Input(Math.max(0, Number(e.target.value) || 0))
                        }
                        className="vat01-inline-input vat01-screen-only"
                        aria-label="Chỉ tiêu 22 - Thuế GTGT còn được khấu trừ kỳ trước chuyển sang"
                      />
                      <span className="vat01-print-only">{formatVatAmount(item22DisplayVal)}</span>
                    </>
                  ) : (
                    formatVatAmount(item22DisplayVal)
                  )}
                </td>
              </tr>

              {/* C */}
              <tr>
                <td className="vat01-col-stt vat01-bold">C</td>
                <td colSpan={5} className="vat01-col-label vat01-bold">
                  Kê khai thuế giá trị gia tăng phải nộp ngân sách nhà nước
                </td>
              </tr>

              {/* I */}
              <tr>
                <td className="vat01-col-stt vat01-bold">I</td>
                <td colSpan={5} className="vat01-col-label vat01-bold">
                  Hàng hóa, dịch vụ mua vào trong kỳ
                </td>
              </tr>
              <tr>
                <td className="vat01-col-stt vat01-bold">1</td>
                <td className="vat01-col-label">
                  Giá trị và thuế giá trị gia tăng của hàng hóa, dịch vụ mua vào
                </td>
                <td className="vat01-col-code">[23]</td>
                <td className="vat01-col-val">{formatVatAmount(ind.item23_inputPreTaxAmount)}</td>
                <td className="vat01-col-code">[24]</td>
                <td className="vat01-col-val">{formatVatAmount(ind.item24_inputTaxAmount)}</td>
              </tr>
              <tr>
                <td className="vat01-col-stt" />
                <td className="vat01-col-label">Trong đó: hàng hóa, dịch vụ nhập khẩu</td>
                <td className="vat01-col-code">[23a]</td>
                <td className="vat01-col-val">{formatVatAmount(ind.item23a_importPreTaxAmount)}</td>
                <td className="vat01-col-code">[24a]</td>
                <td className="vat01-col-val">{formatVatAmount(ind.item24a_importTaxAmount)}</td>
              </tr>
              <tr className="vat01-row--summary">
                <td className="vat01-col-stt vat01-bold">2</td>
                <td colSpan={3} className="vat01-col-label">
                  Thuế giá trị gia tăng của hàng hóa, dịch vụ mua vào được khấu trừ kỳ này
                </td>
                <td className="vat01-col-code">[25]</td>
                <td className="vat01-col-val vat01-bold">
                  {formatVatAmount(ind.item25_deductibleInputTax)}
                </td>
              </tr>

              {/* II */}
              <tr>
                <td className="vat01-col-stt vat01-bold">II</td>
                <td colSpan={5} className="vat01-col-label vat01-bold">
                  Hàng hóa, dịch vụ bán ra trong kỳ
                </td>
              </tr>
              <tr>
                <td className="vat01-col-stt vat01-bold">1</td>
                <td className="vat01-col-label vat01-bold">
                  Hàng hóa, dịch vụ bán ra không chịu thuế giá trị gia tăng
                </td>
                <td className="vat01-col-code">[26]</td>
                <td className="vat01-col-val">{formatVatAmount(ind.item26_nonTaxableRevenue)}</td>
                <td colSpan={2} />
              </tr>
              <tr>
                <td className="vat01-col-stt vat01-bold">2</td>
                <td className="vat01-col-label vat01-bold">
                  Hàng hóa, dịch vụ bán ra chịu thuế giá trị gia tăng ([27]=[29]+[30]+[32]+[32a];
                  [28]=[31]+[33])
                </td>
                <td className="vat01-col-code">[27]</td>
                <td className="vat01-col-val vat01-bold">
                  {formatVatAmount(ind.item27_taxableRevenue)}
                </td>
                <td className="vat01-col-code">[28]</td>
                <td className="vat01-col-val vat01-bold">
                  {formatVatAmount(ind.item28_taxableOutputTax)}
                </td>
              </tr>
              <tr>
                <td className="vat01-col-stt">a</td>
                <td className="vat01-col-label">Hàng hóa, dịch vụ bán ra chịu thuế suất 0%</td>
                <td className="vat01-col-code">[29]</td>
                <td className="vat01-col-val">{formatVatAmount(ind.item29_zeroTaxRevenue)}</td>
                <td colSpan={2} />
              </tr>
              <tr>
                <td className="vat01-col-stt">b</td>
                <td className="vat01-col-label">Hàng hóa, dịch vụ bán ra chịu thuế suất 5%</td>
                <td className="vat01-col-code">[30]</td>
                <td className="vat01-col-val">{formatVatAmount(ind.item30_fivePercentRevenue)}</td>
                <td className="vat01-col-code">[31]</td>
                <td className="vat01-col-val">{formatVatAmount(ind.item31_fivePercentTax)}</td>
              </tr>
              <tr>
                <td className="vat01-col-stt">c</td>
                <td className="vat01-col-label">Hàng hóa, dịch vụ bán ra chịu thuế suất 10%</td>
                <td className="vat01-col-code">[32]</td>
                <td className="vat01-col-val">{formatVatAmount(ind.item32_tenPercentRevenue)}</td>
                <td className="vat01-col-code">[33]</td>
                <td className="vat01-col-val">{formatVatAmount(ind.item33_tenPercentTax)}</td>
              </tr>
              <tr>
                <td className="vat01-col-stt">d</td>
                <td className="vat01-col-label">Hàng hóa, dịch vụ bán ra không tính thuế</td>
                <td className="vat01-col-code">[32a]</td>
                <td className="vat01-col-val">
                  {formatVatAmount(ind.item32a_notCalculatedTaxRevenue)}
                </td>
                <td colSpan={2} />
              </tr>
              <tr className="vat01-row--summary">
                <td className="vat01-col-stt vat01-bold">3</td>
                <td className="vat01-col-label vat01-bold">
                  Tổng doanh thu và thuế giá trị gia tăng của hàng hóa, dịch vụ bán ra
                  ([34]=[26]+[27]; [35]=[28])
                </td>
                <td className="vat01-col-code">[34]</td>
                <td className="vat01-col-val vat01-bold">
                  {formatVatAmount(ind.item34_totalRevenue)}
                </td>
                <td className="vat01-col-code">[35]</td>
                <td className="vat01-col-val vat01-bold">
                  {formatVatAmount(ind.item35_totalOutputTax)}
                </td>
              </tr>

              {/* III */}
              <tr>
                <td className="vat01-col-stt vat01-bold">III</td>
                <td colSpan={3} className="vat01-col-label vat01-bold">
                  Thuế giá trị gia tăng phát sinh trong kỳ ([36]=[35]-[25])
                </td>
                <td className="vat01-col-code">[36]</td>
                <td className="vat01-col-val vat01-bold">
                  {formatVatAmount(ind.item36_taxDifference)}
                </td>
              </tr>

              {/* IV */}
              <tr>
                <td className="vat01-col-stt vat01-bold">IV</td>
                <td colSpan={5} className="vat01-col-label vat01-bold">
                  Điều chỉnh tăng, giảm thuế giá trị gia tăng còn được khấu trừ của các kỳ trước
                </td>
              </tr>
              <tr>
                <td className="vat01-col-stt">1</td>
                <td colSpan={3} className="vat01-col-label">
                  Điều chỉnh giảm
                </td>
                <td className="vat01-col-code">[37]</td>
                <td className="vat01-col-val">{formatVatAmount(ind.item37_decreaseAdjustment)}</td>
              </tr>
              <tr>
                <td className="vat01-col-stt">2</td>
                <td colSpan={3} className="vat01-col-label">
                  Điều chỉnh tăng
                </td>
                <td className="vat01-col-code">[38]</td>
                <td className="vat01-col-val">{formatVatAmount(ind.item38_increaseAdjustment)}</td>
              </tr>

              {/* V */}
              <tr>
                <td className="vat01-col-stt vat01-bold">V</td>
                <td colSpan={3} className="vat01-col-label vat01-bold">
                  Thuế giá trị gia tăng nhận bàn giao được khấu trừ trong kỳ
                </td>
                <td className="vat01-col-code">[39a]</td>
                <td className="vat01-col-val">
                  {formatVatAmount(ind.item39a_transferredDeductibleTax)}
                </td>
              </tr>

              {/* VI */}
              <tr>
                <td className="vat01-col-stt vat01-bold">VI</td>
                <td colSpan={5} className="vat01-col-label vat01-bold">
                  Xác định nghĩa vụ thuế giá trị gia tăng phải nộp trong kỳ:
                </td>
              </tr>
              <tr>
                <td className="vat01-col-stt vat01-bold">1</td>
                <td colSpan={3} className="vat01-col-label vat01-bold">
                  Thuế giá trị gia tăng phải nộp của hoạt động sản xuất kinh doanh trong kỳ
                  &#123;[40a]=([36]-[22]+[37]-[38]-[39a]) &ge; 0&#125;
                </td>
                <td className="vat01-col-code">[40a]</td>
                <td className="vat01-col-val">
                  {formatVatAmount(ind.item40a_businessTaxPayable)}
                </td>
              </tr>
              <tr>
                <td className="vat01-col-stt vat01-bold">2</td>
                <td colSpan={3} className="vat01-col-label vat01-bold">
                  Thuế giá trị gia tăng mua vào của dự án đầu tư được bù trừ với thuế GTGT còn phải
                  nộp của hoạt động sản xuất kinh doanh cùng kỳ tính thuế ([40b]&le;[40a])
                </td>
                <td className="vat01-col-code">[40b]</td>
                <td className="vat01-col-val">
                  {formatVatAmount(ind.item40b_investmentOffsetTax)}
                </td>
              </tr>
              <tr className="vat01-row--summary">
                <td className="vat01-col-stt vat01-bold">3</td>
                <td colSpan={3} className="vat01-col-label vat01-bold">
                  Thuế giá trị gia tăng còn phải nộp trong kỳ ([40]=[40a]-[40b])
                </td>
                <td className="vat01-col-code">[40]</td>
                <td className="vat01-col-val vat01-bold">
                  {formatVatAmount(ind.item40_taxPayable)}
                </td>
              </tr>
              <tr>
                <td className="vat01-col-stt vat01-bold">4</td>
                <td colSpan={3} className="vat01-col-label vat01-bold">
                  Thuế giá trị gia tăng chưa khấu trừ hết kỳ này
                  &#123;[41]=([36]-[22]+[37]-[38]-[39a]) &le; 0&#125;
                </td>
                <td className="vat01-col-code">[41]</td>
                <td className="vat01-col-val">{formatVatAmount(ind.item41_undeductedTax)}</td>
              </tr>
              <tr>
                <td className="vat01-col-stt vat01-bold">4.1</td>
                <td colSpan={3} className="vat01-col-label vat01-bold">
                  Thuế giá trị gia tăng đề nghị hoàn ([42] &le; [41])
                </td>
                <td className="vat01-col-code">[42]</td>
                <td className="vat01-col-val">
                  {formatVatAmount(ind.item42_refundRequestedTax)}
                </td>
              </tr>
              <tr className="vat01-row--summary">
                <td className="vat01-col-stt vat01-bold">4.2</td>
                <td colSpan={3} className="vat01-col-label vat01-bold">
                  Thuế giá trị gia tăng còn được khấu trừ chuyển kỳ sau ([43]=[41]-[42])
                </td>
                <td className="vat01-col-code">[43]</td>
                <td className="vat01-col-val vat01-bold">
                  {formatVatAmount(ind.item43_taxCarriedForward)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Cam đoan & Khối ký tên */}
        <p className="vat01-commitment">
          Tôi cam đoan số liệu khai trên là đúng và chịu trách nhiệm trước pháp luật về số liệu đã
          khai./.
        </p>

        <div className="vat01-sig-grid">
          <div className="vat01-sig-left">
            <div className="vat01-sig-heading">NHÂN VIÊN ĐẠI LÝ THUẾ</div>
            <div>Họ và tên: ............................................</div>
            <div>Chứng chỉ hành nghề số: ........................</div>
          </div>

          <div className="vat01-sig-right">
            <div className="vat01-sig-date">
              {signatureLocation}, ngày {todayDay} tháng {todayMonth} năm {todayYear}
            </div>
            <div className="vat01-sig-heading">
              NGƯỜI NỘP THUẾ hoặc
              <br />
              ĐẠI DIỆN HỢP PHÁP CỦA NGƯỜI NỘP THUẾ
            </div>
            <div className="vat01-sig-note">
              (Chữ ký, ghi rõ họ tên; chức vụ và đóng dấu (nếu có)/Ký điện tử)
            </div>
            <div className="vat01-sig-space" />
            <div className="vat01-sig-name">{company.representative || ''}</div>
          </div>
        </div>

        {/* Ghi chú hướng dẫn (Trang 2 Thông tư 80/2021/TT-BTC) - thu gọn trên web, luôn in đủ A4 */}
        <div className="vat01-notes">
          <button
            type="button"
            onClick={() => setShowNotes((prev) => !prev)}
            className="vat01-notes-toggle vat01-screen-only"
          >
            {showNotes ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            <span>
              {showNotes
                ? 'Thu gọn ghi chú hướng dẫn TT 80/2021/TT-BTC'
                : 'Xem ghi chú hướng dẫn Thông tư 80/2021/TT-BTC (6 mục — tự động in đủ khi In A4)'}
            </span>
          </button>

          <div className={`vat01-notes-body ${showNotes ? '' : 'vat01-notes-body--collapsed'}`}>
            <div className="vat01-notes-title">Ghi chú:</div>
            <ol className="vat01-notes-list">
            <li>
              Chỉ tiêu [01a]: Người nộp thuế lựa chọn một trong các hoạt động sau:
              <ul className="vat01-notes-sub">
                <li>- Hoạt động sản xuất kinh doanh thông thường</li>
                <li>- Hoạt động xổ số kiến thiết, xổ số điện toán</li>
                <li>- Hoạt động thăm dò khai thác dầu khí</li>
                <li>
                  - Dự án đầu tư cơ sở hạ tầng, nhà để chuyển nhượng khác địa bàn tỉnh nơi đóng trụ
                  sở chính
                </li>
                <li>- Nhà máy sản xuất điện khác địa bàn tỉnh nơi đóng trụ sở chính.</li>
              </ul>
            </li>
            <li>
              Chỉ tiêu [09], [10], [11]: Khai thông tin của đơn vị phụ thuộc, địa điểm kinh doanh
              đóng tại địa phương khác tỉnh nơi đóng trụ sở chính đối với các trường hợp quy định
              tại điểm b, c khoản 1 Điều 11 Nghị định số 126/2020/NĐ-CP ngày 19/10/2020 của Chính
              phủ. Trường hợp có nhiều đơn vị phụ thuộc, địa điểm kinh doanh đóng trên nhiều huyện
              do Cục Thuế quản lý thì chọn 1 đơn vị đại diện để kê khai vào chỉ tiêu này. Trường hợp
              có nhiều đơn vị phụ thuộc, địa điểm kinh doanh đóng trên nhiều huyện do Chi cục Thuế
              khu vực quản lý thì chọn 1 đơn vị đại diện cho huyện do Chi cục Thuế khu vực quản lý
              để kê khai vào chỉ tiêu này.
            </li>
            <li>
              Chỉ tiêu [32a]: Khai giá trị hàng hóa, dịch vụ thuộc trường hợp không phải kê khai,
              tính nộp thuế giá trị gia tăng theo quy định của pháp luật thuế giá trị gia tăng.
            </li>
            <li>
              Chỉ tiêu [37] và [38]: Khai theo số thuế được khấu trừ điều chỉnh tăng/giảm tại chỉ
              tiêu II trên Tờ khai bổ sung. Riêng trường hợp cơ quan thuế, cơ quan có thẩm quyền đã
              ban hành kết luận, quyết định xử lý về thuế có điều chỉnh tương ứng các kỳ tính thuế
              trước thì khai vào hồ sơ khai thuế của kỳ tính thuế nhận được kết luận, quyết định xử
              lý về thuế (không phải khai bổ sung hồ sơ khai thuế).
            </li>
            <li>
              Chỉ tiêu [39a]: Khai số thuế GTGT còn được khấu trừ chưa đề nghị hoàn của dự án đầu tư
              chuyển cho người nộp thuế tiếp tục khấu trừ (là số thuế GTGT còn được khấu trừ, không
              đủ điều kiện hoàn, không hoàn mà người nộp thuế đã kê khai riêng tờ khai thuế dự án
              đầu tư) khi dự án đầu tư đi vào hoạt động hoặc số thuế GTGT còn được khấu trừ chưa đề
              nghị hoàn của hoạt động sản xuất kinh doanh của đơn vị phụ thuộc khi chấm dứt hoạt
              động,...
            </li>
            <li>
              Chỉ tiêu [40b]: Khai tổng số thuế đã khai tại chỉ tiêu [28a] và [28b] của các Tờ khai
              mẫu số 02/GTGT./.
            </li>
          </ol>
          </div>
        </div>
      </div>
    </div>
  );
};
