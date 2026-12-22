// src/components/web/acceptances/acceptanceDocumentHelpers.ts
import { AcceptanceResult } from '../../../constants/status.constant';
import type { AcceptanceRecordItem, QuotationItem } from '../../../services/quoteService';
import { formatVnDate, toApiDate } from '../../../utils/dateVn';
import { formatNumber } from '../../../utils/format';
import { escapeHtml } from '../../../utils/numberToVietnameseWords';
import type { ActiveTenantInfo } from '../../../utils/tenantContext';

const DOTS = '...............';

export const ACCEPTANCE_RESULT_META: Record<
  string,
  { label: string; docConclusion: string; badgeClass: string }
> = {
  [AcceptanceResult.PASSED]: {
    label: 'Đạt',
    docConclusion: 'Đạt yêu cầu',
    badgeClass: 'ctr-badge ctr-badge--green',
  },
  [AcceptanceResult.NEED_FIX]: {
    label: 'Cần sửa',
    docConclusion: 'Đạt yêu cầu có điều kiện khắc phục',
    badgeClass: 'ctr-badge ctr-badge--amber',
  },
  [AcceptanceResult.FAILED]: {
    label: 'Không đạt',
    docConclusion: 'Không đạt yêu cầu',
    badgeClass: 'ctr-badge ctr-badge--rose',
  },
};

export const getAcceptanceResultMeta = (result: string) =>
  ACCEPTANCE_RESULT_META[result] || {
    label: result,
    docConclusion: result,
    badgeClass: 'ctr-badge ctr-badge--slate',
  };

const extractLocation = (address?: string | null): string => {
  if (!address?.trim()) return DOTS;
  const parts = address
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  const last = parts[parts.length - 1] || '';
  if (!last) return DOTS;
  if (/^(tp\.?\s*hcm|hcm|tp\.?\s*hồ chí minh|hồ chí minh)$/i.test(last)) {
    return 'TP. Hồ Chí Minh';
  }
  if (/^(hà nội|hn|tp\.?\s*hà nội)$/i.test(last)) {
    return 'Hà Nội';
  }
  return last;
};

const resolveDateParts = (dateInput?: string | null) => {
  const iso = toApiDate(dateInput);
  if (!iso) return { day: '......', month: '......', year: '......', full: '—' };
  const [year, month, day] = iso.split('-');
  return {
    day: day || '......',
    month: month || '......',
    year: year || '......',
    full: `${day}/${month}/${year}`,
  };
};

/**
 * Dựng nội dung HTML cho Biên bản nghiệm thu phần mềm theo bố cục Phụ lục 03,
 * escape toàn bộ dữ liệu động chống XSS.
 */
export const buildAcceptanceDocumentInnerHtml = (
  acceptance: AcceptanceRecordItem,
  company: ActiveTenantInfo,
  quotation?: QuotationItem | null
): string => {
  const contract = acceptance.contract;
  const customer = contract?.customer;
  const resultMeta = getAcceptanceResultMeta(acceptance.result);
  const dateParts = resolveDateParts(acceptance.acceptanceDate || acceptance.createdAt);
  const location = extractLocation(company.address);
  const isPassed = acceptance.result === AcceptanceResult.PASSED;
  const issuesText = acceptance.issues?.trim() || 'Không có';
  const contractValueNum = Number(contract?.contractValue ?? 0);
  const contractCodeText = contract?.contractCode || `HĐ #${acceptance.contractId}`;
  const hasQuoteItems = Boolean(quotation?.items && quotation.items.length > 0);

  const tableRowsHtml = hasQuoteItems
    ? quotation!.items!
        .map((item, idx) => {
          const itemTitle =
            item.service?.serviceName || item.description || `Hạng mục #${idx + 1}`;
          const itemDesc =
            item.description &&
            item.service?.serviceName &&
            item.description.trim() !== item.service.serviceName.trim()
              ? item.description.trim()
              : '';
          const qty = formatNumber(Number(item.quantity) || 0);
          const unit = item.service?.unit || 'Gói';
          return `<tr>
            <td class="acc-center">${idx + 1}</td>
            <td><strong>${escapeHtml(itemTitle)}</strong>${
              itemDesc ? `<span class="acc-item-sub">(${escapeHtml(itemDesc)})</span>` : ''
            }</td>
            <td class="acc-center">${escapeHtml(qty)} ${escapeHtml(unit)}</td>
            <td class="acc-center"><strong>${escapeHtml(resultMeta.label)}</strong></td>
            <td>${idx === 0 ? escapeHtml(issuesText) : '—'}</td>
          </tr>`;
        })
        .join('')
    : `<tr>
        <td class="acc-center">1</td>
        <td><strong>${escapeHtml(acceptance.content)}</strong>${
          contract?.contractName
            ? `<span class="acc-item-sub">(Thuộc ${escapeHtml(contract.contractName)})</span>`
            : ''
        }</td>
        <td class="acc-center">1 Gói</td>
        <td class="acc-center"><strong>${escapeHtml(resultMeta.label)}</strong></td>
        <td>${escapeHtml(issuesText)}</td>
      </tr>`;

  const warrantyLine = isPassed
    ? `Thời điểm bắt đầu tính thời hạn bảo hành: ngày <strong>${escapeHtml(dateParts.full)}</strong>.`
    : `Thời điểm bắt đầu tính thời hạn bảo hành: <em>Chưa kích hoạt (chờ nghiệm thu đạt yêu cầu)</em>.`;

  const evidenceLine = acceptance.evidenceDocument
    ? `<p class="acc-para"><strong>Tài liệu minh chứng đính kèm:</strong> ${escapeHtml(
        acceptance.evidenceDocument.documentName
      )}.</p>`
    : '';

  const invoicesLine =
    acceptance.salesInvoices && acceptance.salesInvoices.length > 0
      ? `<p class="acc-para"><strong>Hóa đơn bán ra liên kết:</strong> ${escapeHtml(
          acceptance.salesInvoices.map((inv) => inv.invoiceNumber).join(', ')
        )}.</p>`
      : '';

  const contractValueInfo =
    contractValueNum > 0
      ? ` (Giá trị hợp đồng: <strong>${escapeHtml(formatNumber(contractValueNum))} đồng</strong>)`
      : '';

  const customerRep = customer?.contactPerson?.trim() || customer?.customerName || DOTS;

  return `
    <div class="acc-republic">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
    <div class="acc-motto">Độc lập - Tự do - Hạnh phúc</div>
    <div class="acc-ornament">o0o</div>

    <h1 class="acc-doc-title">BIÊN BẢN NGHIỆM THU PHẦN MỀM</h1>
    <p class="acc-doc-code">Số: ${escapeHtml(acceptance.acceptanceCode)} — Theo Hợp đồng số ${escapeHtml(contractCodeText)}</p>
    <p class="acc-doc-sub"><em>(Lập theo mẫu Phụ lục 03 đính kèm Hợp đồng cung cấp phần mềm)</em></p>

    <p class="acc-opening">
      Hôm nay, ngày ${escapeHtml(dateParts.day)} tháng ${escapeHtml(dateParts.month)} năm ${escapeHtml(dateParts.year)},
      tại ${escapeHtml(location)}, chúng tôi tiến hành nghiệm thu Phần Mềm theo Hợp đồng số
      <strong>${escapeHtml(contractCodeText)}</strong>${contractValueInfo}:
    </p>

    <div class="acc-party-block">
      <p class="acc-party-heading"><strong>1. Đại diện Bên Mua (Bên A):</strong> ${escapeHtml(customer?.customerName || `Khách hàng`)}</p>
      <p class="acc-party-line"><strong>Mã số thuế:</strong> ${escapeHtml(customer?.taxCode || DOTS)} &nbsp;|&nbsp; <strong>Địa chỉ:</strong> ${escapeHtml(customer?.address || DOTS)}</p>
      <p class="acc-party-line"><strong>Người đại diện:</strong> ${escapeHtml(customerRep)} &nbsp;|&nbsp; <strong>ĐT:</strong> ${escapeHtml(customer?.phone || DOTS)} &nbsp;|&nbsp; <strong>Email:</strong> ${escapeHtml(customer?.email || DOTS)}</p>
    </div>

    <div class="acc-party-block">
      <p class="acc-party-heading"><strong>2. Đại diện Bên Bán (Bên B):</strong> ${escapeHtml(company.companyName)}</p>
      <p class="acc-party-line"><strong>Mã số thuế:</strong> ${escapeHtml(company.taxCode || DOTS)} &nbsp;|&nbsp; <strong>Địa chỉ:</strong> ${escapeHtml(company.address || DOTS)}</p>
      <p class="acc-party-line"><strong>Người đại diện:</strong> ${escapeHtml(company.representative)} &nbsp;|&nbsp; <strong>Chức vụ:</strong> Giám đốc &nbsp;|&nbsp; <strong>ĐT:</strong> ${escapeHtml(company.phone || DOTS)}</p>
    </div>

    <h2 class="acc-section-title">3. Bảng kết quả kiểm tra, nghiệm thu</h2>
    <div class="acc-table-scroll">
      <table class="acc-table">
        <thead>
          <tr>
            <th class="acc-center acc-col-stt">STT</th>
            <th>Hạng mục / Nội dung nghiệm thu</th>
            <th class="acc-center acc-col-qty">SL / ĐVT</th>
            <th class="acc-center acc-col-result">Kết quả</th>
            <th class="acc-col-issues">Tồn đọng / Ghi chú</th>
          </tr>
        </thead>
        <tbody>${tableRowsHtml}</tbody>
      </table>
    </div>

    <h2 class="acc-section-title">4. Đánh giá chung</h2>
    <p class="acc-para">${escapeHtml(acceptance.content)}.</p>
    ${
      acceptance.issues?.trim()
        ? `<p class="acc-para"><strong>Các vấn đề / tồn đọng ghi nhận:</strong> ${escapeHtml(acceptance.issues.trim())}.</p>`
        : `<p class="acc-para"><strong>Các vấn đề / tồn đọng ghi nhận:</strong> Không có lỗi tồn đọng nghiêm trọng.</p>`
    }

    <h2 class="acc-section-title">5. Kết luận nghiệm thu</h2>
    <p class="acc-para">Kết luận: <strong>${escapeHtml(resultMeta.docConclusion)}</strong>.</p>
    <p class="acc-para">${warrantyLine}</p>
    ${evidenceLine}
    ${invoicesLine}

    <p class="acc-para acc-closing">
      Biên bản được lập thành 02 bản gốc có giá trị pháp lý như nhau, mỗi Bên giữ 01 bản
      và là căn cứ để thanh toán, xuất hóa đơn theo Hợp đồng đã ký kết.
    </p>

    <div class="acc-sign-grid">
      <div>
        <div class="acc-sign-title">ĐẠI DIỆN BÊN A</div>
        <div class="acc-sign-sub">(Ký, ghi rõ họ tên, đóng dấu)</div>
        <div class="acc-sign-space"></div>
        <div class="acc-sign-name">${customerRep !== DOTS ? escapeHtml(customerRep) : '&nbsp;'}</div>
      </div>
      <div>
        <div class="acc-sign-title">ĐẠI DIỆN BÊN B</div>
        <div class="acc-sign-sub">(Ký, ghi rõ họ tên, đóng dấu)</div>
        <div class="acc-sign-space"></div>
        <div class="acc-sign-name">${escapeHtml(company.representative)}</div>
      </div>
    </div>
  `;
};

export const ACCEPTANCE_DOCUMENT_CSS = `
  @page { size: A4 portrait; margin: 15mm 16mm; }
  * { box-sizing: border-box; }
  .acc-sheet {
    width: 100%;
    max-width: 794px;
    margin: 0 auto;
    padding: 32px 40px;
    background: #ffffff;
    color: #000000;
    border: 1px solid #94a3b8;
    border-radius: 0;
    font-family: 'Times New Roman', Times, Georgia, serif;
    font-size: 13.5px;
    line-height: 1.55;
    overflow-wrap: break-word;
  }
  .acc-republic { text-align: center; font-size: 13px; font-weight: 700; text-transform: uppercase; }
  .acc-motto { text-align: center; font-size: 13px; font-weight: 700; margin-bottom: 2px; }
  .acc-ornament {
    text-align: center;
    font-size: 11px;
    margin: 0 auto 14px;
    width: 150px;
    border-top: 1px solid #000000;
    padding-top: 2px;
  }
  .acc-doc-title {
    text-align: center;
    margin: 8px 0 4px;
    font-size: 18px;
    font-weight: 700;
    text-transform: uppercase;
  }
  .acc-doc-code { text-align: center; margin: 0 0 2px; font-size: 13px; font-weight: 700; }
  .acc-doc-sub { text-align: center; margin: 0 0 14px; font-size: 12px; color: #334155; }
  .acc-opening { margin: 8px 0 10px; text-align: justify; text-indent: 22px; }
  .acc-party-block { margin: 6px 0; }
  .acc-party-heading { margin: 4px 0 2px; }
  .acc-party-line { margin: 2px 0; padding-left: 16px; text-align: justify; font-size: 13px; }
  .acc-section-title {
    margin: 12px 0 6px;
    font-size: 13.5px;
    font-weight: 700;
    page-break-after: avoid;
    break-after: avoid;
  }
  .acc-para { margin: 4px 0; text-align: justify; text-indent: 20px; }
  .acc-closing { margin-top: 12px; }
  .acc-table-scroll {
    width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    margin: 8px 0 10px;
  }
  .acc-table {
    width: 100%;
    min-width: 500px;
    border-collapse: collapse;
    font-size: 12.5px;
    border-radius: 0;
  }
  .acc-table th, .acc-table td {
    border: 1px solid #000000;
    padding: 7px 8px;
    vertical-align: top;
    border-radius: 0;
  }
  .acc-table th { background: #f1f5f9; font-weight: 700; text-align: left; }
  .acc-table tr { page-break-inside: avoid; break-inside: avoid; }
  .acc-col-stt { width: 42px; }
  .acc-col-qty { width: 92px; }
  .acc-col-result { width: 92px; }
  .acc-col-issues { width: 150px; }
  .acc-center { text-align: center; }
  .acc-item-sub { display: block; font-size: 11.5px; font-style: italic; color: #334155; margin-top: 2px; }
  .acc-sign-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 24px;
    margin-top: 24px;
    text-align: center;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .acc-sign-title { font-size: 13px; font-weight: 700; text-transform: uppercase; }
  .acc-sign-sub { font-size: 12px; font-style: italic; margin-top: 2px; }
  .acc-sign-space { height: 76px; }
  .acc-sign-name { font-size: 13px; font-weight: 700; }
  @media (max-width: 639px) {
    .acc-sheet { padding: 18px 14px; font-size: 12.5px; }
    .acc-doc-title { font-size: 16px; }
    .acc-party-line { padding-left: 8px; font-size: 12px; }
    .acc-opening, .acc-para { text-indent: 14px; }
    .acc-sign-grid { grid-template-columns: 1fr; gap: 18px; }
  }
  @media print {
    .acc-sheet { border: none; padding: 0; max-width: 100%; font-size: 12.5pt; }
    .acc-table-scroll { overflow-x: visible; }
    .acc-table { min-width: 0; font-size: 11pt; }
  }
`;

export const printAcceptanceDocument = (
  element: HTMLElement | null,
  acceptanceCode = 'Bien-ban-nghiem-thu'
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

  const safeTitle = `BienBanNghiemThu-${acceptanceCode.replace(/[^\w-]/g, '_')}`;
  doc.open();
  doc.write(`<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(safeTitle)}</title>
  <style>
    body { margin: 0; padding: 0; background: #ffffff; color: #000000; }
    ${ACCEPTANCE_DOCUMENT_CSS}
  </style>
</head>
<body>${element.outerHTML}</body>
</html>`);
  doc.close();

  const cleanup = () => {
    if (document.body.contains(iframe)) document.body.removeChild(iframe);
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

export const downloadAcceptanceHtml = (
  acceptance: AcceptanceRecordItem,
  company: ActiveTenantInfo,
  quotation?: QuotationItem | null
): void => {
  const innerHtml = buildAcceptanceDocumentInnerHtml(acceptance, company, quotation);
  const safeFileCode = acceptance.acceptanceCode.replace(/[^\w-]/g, '_');

  const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Biên bản nghiệm thu ${escapeHtml(acceptance.acceptanceCode)}</title>
  <style>
    body { margin: 0; padding: 24px 12px; background: #e2e8f0; color: #000000; }
    ${ACCEPTANCE_DOCUMENT_CSS}
    @media (max-width: 639px) { body { padding: 8px; } }
    @media print { body { padding: 0; background: #ffffff; } }
  </style>
</head>
<body>
  <div class="acc-sheet">
    ${innerHtml}
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `BienBanNghiemThu_${safeFileCode}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const formatAcceptanceDate = formatVnDate;
