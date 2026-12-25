// src/components/web/quotes/QuoteDocumentPreview.tsx
import React, { useRef } from 'react';
import { Download, Printer } from 'lucide-react';
import { Button, LoadingState, Modal } from '../../common';
import { PaymentScheduleTable } from '../../common/PaymentScheduleEditor/PaymentScheduleEditor';
import type { QuotationItem } from '../../../services/quoteService';
import { formatVnDate } from '../../../utils/dateVn';
import { formatNumber } from '../../../utils/format';
import { resolveQuotePaymentSchedule } from '../../../utils/paymentSchedule';
import { getActiveTenantInfo } from '../../../utils/tenantContext';
import {
  downloadQuoteHtml,
  formatValidityClauseText,
  numberToVietnameseWords,
  printQuoteDocument,
  resolveLineTotal,
  resolveQuoteSummary,
} from './quoteHelpers';

interface QuoteDocumentPreviewProps {
  quote: QuotationItem | null;
  isLoading: boolean;
  onClose: () => void;
}

/**
 * Modal chỉ xem chi tiết báo giá theo đúng mẫu Bảng báo giá dịch vụ / phần mềm.
 * Không bo góc, responsive trên mọi màn hình, hỗ trợ tải về (.html) và in / lưu PDF.
 */
export const QuoteDocumentPreview: React.FC<QuoteDocumentPreviewProps> = ({
  quote,
  isLoading,
  onClose,
}) => {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const company = getActiveTenantInfo();

  const summary = quote ? resolveQuoteSummary(quote) : null;
  const items = quote?.items || [];
  const customer = quote?.customer;
  const paymentSchedule = quote ? resolveQuotePaymentSchedule(quote) : null;

  return (
    <Modal
      isOpen={!!quote}
      onClose={onClose}
      title={quote ? `Mẫu báo giá ${quote.quotationCode}` : 'Chi tiết báo giá'}
      subtitle="Bản xem trước đầy đủ — chỉ xem, hỗ trợ tải về hoặc in / lưu PDF."
      maxWidthClass="max-w-4xl"
    >
      {quote && (
        <div className="qt-preview-wrap">
          {isLoading ? (
            <LoadingState message="Đang tải đầy đủ thông tin báo giá..." />
          ) : (
            <>
              <div className="qdoc-stage">
                <div ref={sheetRef} className="qdoc-sheet">
                  {/* Phần đầu: Logo & thông tin công ty báo giá */}
                  <div className="qdoc-header">
                    <div className="qdoc-brand-row">
                      <div className="qdoc-logo-box" aria-label={`Logo ${company.companyName}`}>
                        {company.initials}
                      </div>
                      <span className="qdoc-brand-sep" aria-hidden="true">
                        —
                      </span>
                      <h1 className="qdoc-company-name">{company.companyName}</h1>
                    </div>
                    <div className="qdoc-inline-meta">
                      <span className="qdoc-meta-item">
                        <strong>Địa chỉ:</strong> {company.address || '...............'}
                      </span>
                      <span className="qdoc-meta-item">
                        <strong>MST:</strong> {company.taxCode || '...............'}
                      </span>
                      <span className="qdoc-meta-item">
                        <strong>Hotline:</strong> {company.phone || '...............'}
                      </span>
                    </div>
                  </div>

                  {/* Tiêu đề & số báo giá */}
                  <div className="qdoc-title-block">
                    <h2 className="qdoc-title">BẢNG BÁO GIÁ DỊCH VỤ / PHẦN MỀM</h2>
                    <div className="qdoc-inline-meta">
                      <span className="qdoc-meta-item">
                        <strong>Số:</strong> {quote.quotationCode}
                      </span>
                      <span className="qdoc-meta-item">
                        <strong>Ngày:</strong> {formatVnDate(quote.createdDate || quote.createdAt)}
                      </span>
                      <span className="qdoc-meta-item">
                        <strong>Hiệu lực đến:</strong>{' '}
                        {quote.validUntil ? formatVnDate(quote.validUntil) : '...............'}
                      </span>
                    </div>
                  </div>

                  {/* Thông tin khách hàng */}
                  <div className="qdoc-recipient-block">
                    <p className="qdoc-recipient-line">
                      <strong>Kính gửi:</strong>{' '}
                      {customer?.customerName || `Khách hàng #${quote.customerId}`}
                    </p>
                    <div className="qdoc-inline-meta qdoc-inline-meta--left">
                      <span className="qdoc-meta-item">
                        <strong>Địa chỉ:</strong> {customer?.address || '...............'}
                      </span>
                      <span className="qdoc-meta-item">
                        <strong>MST:</strong> {customer?.taxCode || '...............'}
                      </span>
                    </div>
                    <div className="qdoc-inline-meta qdoc-inline-meta--left">
                      <span className="qdoc-meta-item">
                        <strong>Người nhận:</strong> {customer?.contactPerson || '...............'}
                      </span>
                      <span className="qdoc-meta-item">
                        <strong>Email:</strong> {customer?.email || '...............'}
                      </span>
                    </div>
                  </div>

                  <p className="qdoc-intro">
                    Công ty chúng tôi trân trọng gửi đến Quý Khách hàng bảng báo giá chi tiết cho
                    giải pháp phần mềm theo nhu cầu trao đổi như sau:
                  </p>

                  {/* 1. Bảng kê chi tiết */}
                  <h3 className="qdoc-section-heading">1. Bảng kê chi tiết hạng mục &amp; chi phí</h3>
                  <div className="qdoc-table-scroll">
                    <table className="qdoc-table">
                      <thead>
                        <tr>
                          <th className="qdoc-center qdoc-col-stt">STT</th>
                          <th>Tên Phần Mềm / Hạng mục dịch vụ</th>
                          <th className="qdoc-center qdoc-col-unit">ĐVT</th>
                          <th className="qdoc-center qdoc-col-qty">SL</th>
                          <th className="qdoc-num qdoc-col-price">Đơn giá (chưa VAT)</th>
                          <th className="qdoc-center qdoc-col-tax">VAT</th>
                          <th className="qdoc-num qdoc-col-total">Thành tiền (đã VAT)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="qdoc-center qdoc-empty-row">
                              Chưa có hạng mục dịch vụ nào.
                            </td>
                          </tr>
                        ) : (
                          items.map((item, idx) => {
                            const title =
                              item.service?.serviceName ||
                              item.description ||
                              item.serviceName ||
                              `Hạng mục ${idx + 1}`;
                            const desc =
                              item.description &&
                              item.service?.serviceName &&
                              item.description.trim() !== item.service.serviceName.trim()
                                ? item.description.trim()
                                : '';
                            const discount = Number(item.discountAmount ?? 0) || 0;
                            const taxRate = Number(item.taxRate ?? 0) || 0;

                            return (
                              <tr key={item.id ?? idx}>
                                <td className="qdoc-center">{idx + 1}</td>
                                <td>
                                  <span className="qdoc-item-title">{title}</span>
                                  {desc && <span className="qdoc-item-sub">({desc})</span>}
                                  {discount > 0 && (
                                    <span className="qdoc-item-sub">
                                      Chiết khấu: -{formatNumber(discount)} đồng
                                    </span>
                                  )}
                                </td>
                                <td className="qdoc-center">{item.service?.unit || 'Gói'}</td>
                                <td className="qdoc-center">
                                  {formatNumber(Number(item.quantity))}
                                </td>
                                <td className="qdoc-num">
                                  {formatNumber(Number(item.unitPrice))}
                                </td>
                                <td className="qdoc-center">{taxRate}%</td>
                                <td className="qdoc-num">
                                  <strong>{formatNumber(resolveLineTotal(item))}</strong>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>

                  {/* Tổng hợp tiền */}
                  {summary && (
                    <ul className="qdoc-bullets">
                      <li>
                        <strong>Cộng tiền hàng (chưa VAT):</strong>{' '}
                        {formatNumber(summary.subtotal)} đồng
                      </li>
                      {summary.discountAmount > 0 && (
                        <li>
                          <strong>Tổng chiết khấu:</strong> -
                          {formatNumber(summary.discountAmount)} đồng
                        </li>
                      )}
                      <li>
                        <strong>Tiền thuế GTGT (VAT):</strong> {formatNumber(summary.taxAmount)}{' '}
                        đồng
                      </li>
                      <li>
                        <strong>Tổng cộng thanh toán (đã bao gồm VAT):</strong>{' '}
                        {formatNumber(summary.totalAmount)} đồng
                      </li>
                      <li className="qdoc-words-line">
                        (Bằng chữ: {numberToVietnameseWords(summary.totalAmount)}./.)
                      </li>
                    </ul>
                  )}

                  {/* 2. Phạm vi hỗ trợ & Điều khoản áp dụng */}
                  <h3 className="qdoc-section-heading">
                    2. Phạm vi hỗ trợ &amp; Điều khoản áp dụng
                  </h3>
                  <ul className="qdoc-bullets">
                    <li>
                      <strong>Thời gian triển khai dự kiến:</strong> 15 – 30 ngày làm việc kể từ
                      ngày ký hợp đồng và nhận tạm ứng (tùy theo phạm vi từng hạng mục).
                    </li>
                    <li>
                      <strong>Bảo hành &amp; Hỗ trợ kỹ thuật:</strong> Miễn phí bảo hành 12 tháng
                      kể từ ngày nghiệm thu bàn giao.
                    </li>
                    <li>
                      <strong>Phương thức thanh toán dự kiến:</strong> Chuyển khoản qua tài khoản
                      ngân hàng của Công ty
                      {paymentSchedule
                        ? ` theo tiến độ ${
                            paymentSchedule.installmentCount === 1
                              ? 'thanh toán toàn bộ 1 lần'
                              : `${paymentSchedule.installmentCount} đợt`
                          } dưới đây.`
                        : '; tiến độ thanh toán chi tiết sẽ được thống nhất cụ thể trong Hợp đồng kinh tế.'}
                    </li>
                    {paymentSchedule && summary && (
                      <li style={{ listStyle: 'none', marginLeft: '-14px' }}>
                        <PaymentScheduleTable
                          schedule={paymentSchedule}
                          totalAmount={summary.totalAmount}
                          variant="doc"
                        />
                      </li>
                    )}
                    <li>
                      <strong>Hiệu lực báo giá:</strong> {formatValidityClauseText(quote)}
                    </li>
                    {quote.note && (
                      <li>
                        <strong>Ghi chú thêm:</strong> {quote.note}
                      </li>
                    )}
                  </ul>

                  <p className="qdoc-closing">
                    Rất mong nhận được sự hợp tác từ Quý Khách hàng!
                  </p>

                  {/* Chữ ký */}
                  <div className="qdoc-sign-block">
                    <div className="qdoc-sign-box">
                      <div className="qdoc-sign-title">ĐẠI DIỆN BÊN BÁO GIÁ</div>
                      <div className="qdoc-sign-sub">(Ký, ghi rõ họ tên, đóng dấu)</div>
                      <div className="qdoc-sign-space" />
                      <div className="qdoc-sign-name">{company.representative}</div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="qt-form-footer qt-preview-footer">
                <Button variant="secondary" onClick={() => downloadQuoteHtml(quote, company)}>
                  <Download className="w-4 h-4" />
                  <span>Tải về (.html)</span>
                </Button>
                <Button
                  variant="primary"
                  onClick={() => printQuoteDocument(sheetRef.current, quote.quotationCode)}
                >
                  <Printer className="w-4 h-4" />
                  <span>In / Lưu PDF</span>
                </Button>
                <Button variant="ghost" onClick={onClose}>
                  Đóng
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
  );
};
