// src/components/web/quotes/QuotesContent.tsx
import React from 'react';
import { Plus } from 'lucide-react';
import { Button, Modal, PageShell, Toast } from '../../common';
import type { QuotationItem } from '../../../services/quoteService';
import type { CustomerItem } from '../../../services/customerService';
import type { CatalogServiceItem } from '../../../services/serviceCatalogService';
import { formatVnDate } from '../../../utils/dateVn';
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
  toast: string | null;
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
  onConvertToContract: (q: QuotationItem) => void;
  onBackToDashboard?: () => void;
}

export const QuotesContent: React.FC<QuotesContentProps> = ({
  quotes,
  filteredQuotes,
  isLoading,
  search,
  onChangeSearch,
  filter,
  onChangeFilter,
  toast,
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
  onConvertToContract,
  onBackToDashboard,
}) => {
  const sentCount = quotes.filter((q) => q.status === 'SENT').length;
  const convertedCount = quotes.filter(
    (q) => q.status === 'ACCEPTED' || q.status === 'CONVERTED'
  ).length;

  return (
    <>
      <Toast message={toast} type="success" />
      <PageShell
        groupLabel="KINH DOANH"
        title="Báo giá"
        subtitle="Lập báo giá, gửi email & chuyển thành hợp đồng"
        onBackToDashboard={onBackToDashboard}
        primaryAction={
          <Button variant="primary" onClick={onOpenCreate}>
            <Plus className="w-4 h-4 mr-1.5" />
            Tạo báo giá mới
          </Button>
        }
        kpis={[
          { label: 'Tổng báo giá', value: `${quotes.length} báo giá`, accent: 'blue' },
          { label: 'Chờ khách phản hồi', value: `${sentCount} đã gửi`, accent: 'amber' },
          { label: 'Đã chốt -> Hợp đồng', value: `${convertedCount} thành công`, accent: 'green' },
        ]}
        searchValue={search}
        onSearchChange={onChangeSearch}
        searchPlaceholder="Tìm kiếm trong báo giá..."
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
                <tr>
                  <td colSpan={6} className="qt-empty-cell">
                    Đang tải danh sách báo giá...
                  </td>
                </tr>
              ) : filteredQuotes.length === 0 ? (
                <tr>
                  <td colSpan={6} className="qt-empty-cell">
                    Chưa có báo giá nào.
                  </td>
                </tr>
              ) : (
                filteredQuotes.map((q) => (
                  <tr key={q.id}>
                    <td className="qt-code">{q.quotationCode}</td>
                    <td className="qt-customer">
                      {q.customer?.customerName || `Khách hàng #${q.customerId}`}
                    </td>
                    <td>{formatVnDate(q.validUntil)}</td>
                    <td className="qt-amount">{formatVND(Number(q.totalAmount))}</td>
                    <td>{q.status}</td>
                    <td className="qt-td-right">
                      <div className="qt-action-group">
                        {q.status === 'ACCEPTED' && (
                          <button
                            type="button"
                            onClick={() => onConvertToContract(q)}
                            className="qt-action-link"
                          >
                            Chuyển thành HĐ
                          </button>
                        )}
                        {q.status === 'DRAFT' && (
                          <button
                            type="button"
                            onClick={() => onSendEmail(q)}
                            className="qt-action-link"
                          >
                            Gửi email
                          </button>
                        )}
                        <span className="qt-sep">|</span>
                        <button
                          type="button"
                          onClick={() => onConvertToContract(q)}
                          className="qt-action-link qt-action-link--muted"
                        >
                          Chi tiết
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </PageShell>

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
            <Button type="submit" variant="primary" disabled={isSubmitting}>
              {isSubmitting ? 'Đang lưu...' : 'Lưu báo giá'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
};
