// src/components/web/quotes/QuotesContent.tsx
import React from 'react';
import { Plus } from 'lucide-react';
import { Button, LoadingState, Modal, PageShell, SkeletonTableRows, type PageFilterOption } from '../../common';
import type { QuotationItem, QuoteHistoryEntry } from '../../../services/quoteService';
import type { CustomerItem } from '../../../services/customerService';
import type { CatalogServiceItem } from '../../../services/serviceCatalogService';
import { formatVnDate, formatVnDateTime } from '../../../utils/dateVn';
import { formatVND } from '../../../utils/format';
import './QuotesContent.css';

export interface QuoteFormValues {
  customerId: string;
  serviceId: string;
  quantity: string;
  validUntil: string;
  notes: string;
}

interface QuotesContentProps {
  quotes: QuotationItem[];
  filteredQuotes: QuotationItem[];
  isLoading: boolean;
  search: string;
  onChangeSearch: (v: string) => void;
  filter: 'ALL' | 'PENDING' | 'DONE';
  onChangeFilter: (f: 'ALL' | 'PENDING' | 'DONE') => void;
  isCreateOpen: boolean;
  isSubmitting: boolean;
  customers: CustomerItem[];
  catalogServices: CatalogServiceItem[];
  quoteForm: QuoteFormValues;
  onChangeQuoteForm: (form: QuoteFormValues) => void;
  onOpenCreate: () => void;
  onCloseCreate: () => void;
  onSubmitCreate: (e: React.FormEvent) => void;
  onSendEmail: (q: QuotationItem) => void;
  onUpdateStatus: (q: QuotationItem, status: 'ACCEPTED' | 'REJECTED') => void;
  onConvertToContract: (q: QuotationItem) => void;
  onDeleteQuote: (q: QuotationItem) => void;
  detailQuote: QuotationItem | null;
  detailHistory: QuoteHistoryEntry[];
  isLoadingDetail: boolean;
  onOpenDetail: (q: QuotationItem) => void;
  onCloseDetail: () => void;
  pageTitle?: string;
  headerTabs?: PageFilterOption[];
  activeHeaderTab?: string;
  onHeaderTabChange?: (key: string) => void;
  onBackToDashboard?: () => void;
}

const QUOTE_STATUS_META: Record<string, { label: string; tone: string }> = {
  DRAFT: { label: 'Bản nháp', tone: 'slate' },
  SENT: { label: 'Đã gửi khách', tone: 'amber' },
  ACCEPTED: { label: 'Khách đồng ý', tone: 'green' },
  CONVERTED: { label: 'Đã lập HĐ', tone: 'brand' },
  REJECTED: { label: 'Từ chối', tone: 'rose' },
  EXPIRED: { label: 'Hết hạn', tone: 'slate' },
};

const getQuoteStatusMeta = (status: string) =>
  QUOTE_STATUS_META[status] || { label: status, tone: 'slate' };

export const QuotesContent: React.FC<QuotesContentProps> = ({
  quotes,
  filteredQuotes,
  isLoading,
  search,
  onChangeSearch,
  filter,
  onChangeFilter,
  isCreateOpen,
  isSubmitting,
  customers,
  catalogServices,
  quoteForm,
  onChangeQuoteForm,
  onOpenCreate,
  onCloseCreate,
  onSubmitCreate,
  onSendEmail,
  onUpdateStatus,
  onConvertToContract,
  onDeleteQuote,
  detailQuote,
  detailHistory,
  isLoadingDetail,
  onOpenDetail,
  onCloseDetail,
  pageTitle = 'Báo giá',
  headerTabs,
  activeHeaderTab,
  onHeaderTabChange,
  onBackToDashboard,
}) => {
  const sentCount = quotes.filter((q) => q.status === 'SENT').length;
  const convertedCount = quotes.filter(
    (q) => q.status === 'ACCEPTED' || q.status === 'CONVERTED'
  ).length;

  return (
    <>
      <PageShell
        groupLabel="KINH DOANH"
        title={pageTitle}
        headerTabs={headerTabs}
        activeHeaderTab={activeHeaderTab}
        onHeaderTabChange={onHeaderTabChange}
        onBackToDashboard={onBackToDashboard}
        primaryAction={
          <Button variant="primary" onClick={onOpenCreate}>
            <Plus className="w-4 h-4" />
            <span>Tạo báo giá mới</span>
          </Button>
        }
        kpis={[
          { label: 'Tổng báo giá', value: `${quotes.length} báo giá`, accent: 'blue' },
          { label: 'Chờ khách phản hồi', value: `${sentCount} đã gửi`, accent: 'amber' },
          { label: 'Đã chốt / Lập HĐ', value: `${convertedCount} thành công`, accent: 'green' },
        ]}
        isLoadingKpis={isLoading && quotes.length === 0}
        searchValue={search}
        onSearchChange={onChangeSearch}
        searchPlaceholder="Tìm kiếm theo mã báo giá, khách hàng..."
        filters={[
          { key: 'ALL', label: 'Tất cả' },
          { key: 'PENDING', label: 'Cần xử lý' },
          { key: 'DONE', label: 'Hoàn tất' },
        ]}
        activeFilter={filter}
        onFilterChange={(k) => onChangeFilter(k as 'ALL' | 'PENDING' | 'DONE')}
      >
        <div className="qt-table-wrap">
          <table className="qt-table">
            <thead>
              <tr>
                <th>Mã BG</th>
                <th>Khách hàng</th>
                <th>Hạn hiệu lực</th>
                <th>Tổng giá trị</th>
                <th>Trạng thái</th>
                <th className="qt-th-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <SkeletonTableRows rows={5} cols={6} />
              ) : filteredQuotes.length === 0 ? (
                <tr>
                  <td colSpan={6} className="qt-empty-cell">
                    Chưa có báo giá nào.
                  </td>
                </tr>
              ) : (
                filteredQuotes.map((q) => {
                  const statusMeta = getQuoteStatusMeta(q.status);
                  const canDelete = q.status !== 'CONVERTED' && !q.contract;

                  return (
                    <tr key={q.id}>
                      <td className="qt-code">{q.quotationCode}</td>
                      <td className="qt-customer">
                        {q.customer?.customerName || `Khách hàng #${q.customerId}`}
                      </td>
                      <td className="qt-nowrap">{formatVnDate(q.validUntil)}</td>
                      <td className="qt-amount">{formatVND(Number(q.totalAmount))}</td>
                      <td>
                        <span className={`qt-badge qt-badge--${statusMeta.tone}`}>
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="qt-td-right">
                        <div className="qt-action-group">
                          {q.status === 'DRAFT' && (
                            <button
                              type="button"
                              onClick={() => onSendEmail(q)}
                              className="qt-action-link"
                            >
                              Gửi email
                            </button>
                          )}
                          {q.status === 'SENT' && (
                            <button
                              type="button"
                              onClick={() => onUpdateStatus(q, 'ACCEPTED')}
                              className="qt-action-link"
                            >
                              Khách đồng ý
                            </button>
                          )}
                          {q.status === 'ACCEPTED' && (
                            <button
                              type="button"
                              onClick={() => onConvertToContract(q)}
                              className="qt-action-link"
                            >
                              Chuyển thành HĐ
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenDetail(q)}
                            className="qt-action-link qt-action-link--muted"
                          >
                            Chi tiết
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => onDeleteQuote(q)}
                              className="qt-action-link qt-action-link--danger"
                            >
                              Xóa
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </PageShell>

      {/* Modal tạo báo giá mới */}
      <Modal isOpen={isCreateOpen} onClose={onCloseCreate} title="Tạo báo giá mới">
        <form onSubmit={onSubmitCreate} className="qt-form">
          <div>
            <label className="qt-label">Khách hàng *</label>
            <select
              required
              value={quoteForm.customerId}
              onChange={(e) => onChangeQuoteForm({ ...quoteForm, customerId: e.target.value })}
              className="qt-input"
            >
              <option value="">-- Chọn khách hàng --</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.customerName}
                </option>
              ))}
            </select>
          </div>

          <div className="qt-form-grid-2">
            <div>
              <label className="qt-label">Dịch vụ *</label>
              <select
                required
                value={quoteForm.serviceId}
                onChange={(e) => onChangeQuoteForm({ ...quoteForm, serviceId: e.target.value })}
                className="qt-input"
              >
                <option value="">-- Chọn dịch vụ --</option>
                {catalogServices.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.serviceName} ({formatVND(Number(s.unitPrice))})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="qt-label">Số lượng</label>
              <input
                type="number"
                min={1}
                value={quoteForm.quantity}
                onChange={(e) => onChangeQuoteForm({ ...quoteForm, quantity: e.target.value })}
                className="qt-input"
              />
            </div>
          </div>

          <div>
            <label className="qt-label">Hạn hiệu lực *</label>
            <input
              type="date"
              required
              value={quoteForm.validUntil}
              onChange={(e) => onChangeQuoteForm({ ...quoteForm, validUntil: e.target.value })}
              className="qt-input"
            />
          </div>

          <div>
            <label className="qt-label">Ghi chú</label>
            <textarea
              rows={2}
              value={quoteForm.notes}
              onChange={(e) => onChangeQuoteForm({ ...quoteForm, notes: e.target.value })}
              className="qt-input"
            />
          </div>

          <div className="qt-form-footer">
            <Button type="button" variant="secondary" onClick={onCloseCreate}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              {isSubmitting ? 'Đang lưu...' : 'Lưu báo giá'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal xem chi tiết & lịch sử báo giá */}
      <Modal
        isOpen={!!detailQuote}
        onClose={onCloseDetail}
        title={detailQuote ? `Chi tiết báo giá ${detailQuote.quotationCode}` : 'Chi tiết báo giá'}
        maxWidthClass="max-w-2xl"
      >
        {detailQuote && (
          <div className="qt-detail">
            {isLoadingDetail ? (
              <LoadingState message="Đang tải chi tiết báo giá..." />
            ) : (
              <>
                <div className="qt-detail-grid">
                  <div>
                    <span className="qt-detail-label">Khách hàng</span>
                    <p className="qt-detail-val">
                      {detailQuote.customer?.customerName || `Khách hàng #${detailQuote.customerId}`}
                    </p>
                  </div>
                  <div>
                    <span className="qt-detail-label">Hạn hiệu lực</span>
                    <p className="qt-detail-val">{formatVnDate(detailQuote.validUntil)}</p>
                  </div>
                  <div>
                    <span className="qt-detail-label">Tổng giá trị</span>
                    <p className="qt-detail-val qt-detail-val--brand">
                      {formatVND(Number(detailQuote.totalAmount))}
                    </p>
                  </div>
                  <div>
                    <span className="qt-detail-label">Trạng thái</span>
                    <div>
                      <span
                        className={`qt-badge qt-badge--${getQuoteStatusMeta(detailQuote.status).tone}`}
                      >
                        {getQuoteStatusMeta(detailQuote.status).label}
                      </span>
                    </div>
                  </div>
                </div>

                {detailQuote.items && detailQuote.items.length > 0 && (
                  <div className="qt-detail-section">
                    <h4 className="qt-detail-heading">Hạng mục dịch vụ</h4>
                    <div className="qt-detail-list">
                      {detailQuote.items.map((item, idx) => (
                        <div key={item.id ?? idx} className="qt-detail-item-row">
                          <span>
                            {item.description || item.serviceName || `Hạng mục #${idx + 1}`} (x
                            {item.quantity})
                          </span>
                          <strong>{formatVND(Number(item.totalPrice || item.unitPrice * item.quantity))}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {detailHistory.length > 0 && (
                  <div className="qt-detail-section">
                    <h4 className="qt-detail-heading">Lịch sử thao tác</h4>
                    <div className="qt-detail-list">
                      {detailHistory.map((h) => (
                        <div key={h.id} className="qt-detail-item-row">
                          <span>{h.description || h.action || 'Cập nhật báo giá'}</span>
                          <span className="qt-history-time">{formatVnDateTime(h.createdAt)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="qt-form-footer">
                  {detailQuote.status === 'SENT' && (
                    <>
                      <Button
                        variant="danger"
                        onClick={() => onUpdateStatus(detailQuote, 'REJECTED')}
                      >
                        Khách từ chối
                      </Button>
                      <Button
                        variant="primary"
                        onClick={() => onUpdateStatus(detailQuote, 'ACCEPTED')}
                      >
                        Khách đồng ý
                      </Button>
                    </>
                  )}
                  {detailQuote.status === 'ACCEPTED' && (
                    <Button variant="primary" onClick={() => onConvertToContract(detailQuote)}>
                      Chuyển thành Hợp đồng
                    </Button>
                  )}
                  <Button variant="secondary" onClick={onCloseDetail}>
                    Đóng
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </>
  );
};
