// src/components/web/quotes/QuotesContent.tsx
import React from 'react';
import { ChevronDown, Plus } from 'lucide-react';
import {
  Button,
  Modal,
  PageShell,
  SkeletonTableRows,
  type PageFilterOption,
} from '../../common';
import type { QuoteStatusType } from '../../../constants/status.constant';
import type { QuotationItem, QuoteHistoryEntry } from '../../../services/quoteService';
import type { CustomerItem } from '../../../services/customerService';
import type { CatalogServiceItem } from '../../../services/serviceCatalogService';
import { formatVnDate } from '../../../utils/dateVn';
import { formatVND } from '../../../utils/format';
import { QuoteDocumentPreview } from './QuoteDocumentPreview';
import { QuoteFormModal } from './QuoteFormModal';
import { QuoteHistoryModal } from './QuoteHistoryModal';
import {
  QUOTE_STATUS_OPTIONS,
  getQuoteStatusMeta,
  type QuoteFormState,
} from './quoteHelpers';
import './QuotesContent.css';

export type QuoteFilterKey =
  | 'ALL'
  | 'DRAFT'
  | 'SENT'
  | 'ACCEPTED'
  | 'CONTRACTED'
  | 'CLOSED';

interface QuotesContentProps {
  quotes: QuotationItem[];
  filteredQuotes: QuotationItem[];
  isLoading: boolean;
  search: string;
  onChangeSearch: (v: string) => void;
  filter: QuoteFilterKey;
  onChangeFilter: (f: QuoteFilterKey) => void;
  isFormOpen: boolean;
  editingQuote: QuotationItem | null;
  isLoadingEdit: boolean;
  isSubmitting: boolean;
  updatingStatusId: number | null;
  sendingEmailId: number | null;
  customers: CustomerItem[];
  catalogServices: CatalogServiceItem[];
  quoteForm: QuoteFormState;
  onChangeQuoteForm: (form: QuoteFormState) => void;
  onOpenCreate: () => void;
  onOpenEdit: (q: QuotationItem) => void;
  onCloseForm: () => void;
  onSubmitForm: (e: React.FormEvent) => void;
  onUpdateStatus: (q: QuotationItem, status: QuoteStatusType) => void;
  onSendEmail: (q: QuotationItem) => void;
  onConvertToContract: (q: QuotationItem) => void;
  convertQuote: QuotationItem | null;
  convertStartDate: string;
  isConvertingContract: boolean;
  onChangeConvertStartDate: (value: string) => void;
  onCloseConvertModal: () => void;
  onConfirmConvertToContract: (e: React.FormEvent) => void;
  onDeleteQuote: (q: QuotationItem) => void;
  detailQuote: QuotationItem | null;
  isLoadingDetail: boolean;
  onOpenDetail: (q: QuotationItem) => void;
  onCloseDetail: () => void;
  historyQuote: QuotationItem | null;
  historyEntries: QuoteHistoryEntry[];
  isLoadingHistory: boolean;
  onOpenHistory: (q: QuotationItem) => void;
  onCloseHistory: () => void;
  pageTitle?: string;
  headerTabs?: PageFilterOption[];
  activeHeaderTab?: string;
  onHeaderTabChange?: (key: string) => void;
}

const QUOTE_FILTER_OPTIONS: PageFilterOption[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'DRAFT', label: 'Bản nháp' },
  { key: 'SENT', label: 'Đã gửi email' },
  { key: 'ACCEPTED', label: 'Khách đồng ý' },
  { key: 'CONTRACTED', label: 'Đã lập HĐ' },
  { key: 'CLOSED', label: 'Từ chối / Hết hạn' },
];

export const QuotesContent: React.FC<QuotesContentProps> = ({
  quotes,
  filteredQuotes,
  isLoading,
  search,
  onChangeSearch,
  filter,
  onChangeFilter,
  isFormOpen,
  editingQuote,
  isLoadingEdit,
  isSubmitting,
  updatingStatusId,
  sendingEmailId,
  customers,
  catalogServices,
  quoteForm,
  onChangeQuoteForm,
  onOpenCreate,
  onOpenEdit,
  onCloseForm,
  onSubmitForm,
  onUpdateStatus,
  onSendEmail,
  onConvertToContract,
  convertQuote,
  convertStartDate,
  isConvertingContract,
  onChangeConvertStartDate,
  onCloseConvertModal,
  onConfirmConvertToContract,
  onDeleteQuote,
  detailQuote,
  isLoadingDetail,
  onOpenDetail,
  onCloseDetail,
  historyQuote,
  historyEntries,
  isLoadingHistory,
  onOpenHistory,
  onCloseHistory,
  pageTitle = 'Báo giá',
  headerTabs,
  activeHeaderTab,
  onHeaderTabChange,
}) => {
  const openCount = quotes.filter((q) => q.status === 'DRAFT' || q.status === 'SENT').length;
  const wonCount = quotes.filter((q) => q.status === 'ACCEPTED' || Boolean(q.contract)).length;

  return (
    <>
      <PageShell
        groupLabel="KINH DOANH"
        title={pageTitle}
        headerTabs={headerTabs}
        activeHeaderTab={activeHeaderTab}
        onHeaderTabChange={onHeaderTabChange}
        primaryAction={
          <Button variant="primary" onClick={onOpenCreate}>
            <Plus className="w-4 h-4" />
            <span>Tạo báo giá mới</span>
          </Button>
        }
        kpis={[
          { label: 'Tổng báo giá', value: `${quotes.length} báo giá`, accent: 'blue' },
          { label: 'Đang mở (Nháp / Đã gửi)', value: `${openCount} báo giá`, accent: 'amber' },
          { label: 'Đồng ý / Đã lập HĐ', value: `${wonCount} báo giá`, accent: 'green' },
        ]}
        isLoadingKpis={isLoading && quotes.length === 0}
        searchValue={search}
        onSearchChange={onChangeSearch}
        searchPlaceholder="Tìm kiếm theo mã báo giá, khách hàng..."
        filters={QUOTE_FILTER_OPTIONS}
        activeFilter={filter}
        onFilterChange={(k) => onChangeFilter(k as QuoteFilterKey)}
      >
        <div className="opc-table-wrap">
          <table className="opc-table min-w-[820px]">
            <thead>
              <tr>
                <th className="opc-th-center">STT</th>
                <th>Mã BG</th>
                <th>Khách hàng</th>
                <th>Ngày lập</th>
                <th>Hạn hiệu lực</th>
                <th className="opc-th-right">Tổng giá trị</th>
                <th>Trạng thái</th>
                <th className="opc-th-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <SkeletonTableRows rows={5} cols={8} />
              ) : filteredQuotes.length === 0 ? (
                <tr>
                  <td colSpan={8} className="qt-empty-cell">
                    Không có báo giá nào phù hợp.
                  </td>
                </tr>
              ) : (
                filteredQuotes.map((q, idx) => {
                  const hasContract = Boolean(q.contract);
                  const statusMeta = getQuoteStatusMeta(q.status);
                  const canConvert = q.status === 'ACCEPTED' && !hasContract;
                  const canEdit = !hasContract;
                  const canDelete = !hasContract;
                  const isUpdatingRow = updatingStatusId === q.id;
                  const canSendEmail =
                    !hasContract && (q.status === 'DRAFT' || q.status === 'SENT');
                  const isSendingEmail = sendingEmailId === q.id;

                  return (
                    <tr key={q.id}>
                      <td className="opc-stt" title={`ID hệ thống: #${q.id}`}>
                        {idx + 1}
                      </td>
                      <td>
                        <div className="opc-code">{q.quotationCode}</div>
                        {q.contract && (
                          <div className="qt-contract-tag">HĐ: {q.contract.contractCode}</div>
                        )}
                      </td>
                      <td className="qt-customer">
                        {q.customer?.customerName || `Khách hàng #${q.customerId}`}
                      </td>
                      <td className="qt-nowrap">
                        {formatVnDate(q.createdDate || q.createdAt)}
                      </td>
                      <td className="qt-nowrap">{formatVnDate(q.validUntil)}</td>
                      <td className="qt-amount qt-td-right">
                        {formatVND(Number(q.totalAmount))}
                      </td>
                      <td>
                        {hasContract ? (
                          <span
                            className="qt-badge qt-badge--brand"
                            title={`Đã lập hợp đồng ${q.contract?.contractCode}`}
                          >
                            Đã lập HĐ
                          </span>
                        ) : (
                          <div className="qt-status-select-wrap">
                            <select
                              aria-label={`Trạng thái báo giá ${q.quotationCode}`}
                              value={q.status}
                              disabled={isUpdatingRow}
                              onChange={(e) => {
                                const next = e.target.value as QuoteStatusType;
                                if (next !== q.status) {
                                  onUpdateStatus(q, next);
                                }
                              }}
                              className={`qt-status-select qt-status-select--${statusMeta.tone}`}
                            >
                              {QUOTE_STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="qt-status-chevron" aria-hidden="true" />
                          </div>
                        )}
                      </td>
                      <td className="opc-td-right">
                        <div className="opc-actions">
                          {canSendEmail && (
                            <button
                              type="button"
                              onClick={() => onSendEmail(q)}
                              disabled={isSendingEmail}
                              className="opc-link"
                              title={
                                isSendingEmail
                                  ? 'Đang gửi email...'
                                  : `Gửi email báo giá tới ${q.customer?.email || 'khách hàng'}`
                              }
                            >
                              {isSendingEmail ? 'Đang gửi...' : 'Gửi email'}
                            </button>
                          )}
                          {canConvert && (
                            <button
                              type="button"
                              onClick={() => onConvertToContract(q)}
                              className="opc-link"
                            >
                              Chuyển HĐ
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenDetail(q)}
                            className="opc-link opc-link--muted"
                          >
                            Chi tiết
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => onOpenEdit(q)}
                              className="opc-link opc-link--muted"
                            >
                              Sửa
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenHistory(q)}
                            className="opc-link opc-link--muted"
                          >
                            Lịch sử
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => onDeleteQuote(q)}
                              className="opc-link opc-link--danger"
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

      {/* Modal tạo mới / cập nhật báo giá */}
      <QuoteFormModal
        isOpen={isFormOpen}
        editingQuote={editingQuote}
        isLoadingEdit={isLoadingEdit}
        isSubmitting={isSubmitting}
        customers={customers}
        catalogServices={catalogServices}
        form={quoteForm}
        onChangeForm={onChangeQuoteForm}
        onClose={onCloseForm}
        onSubmit={onSubmitForm}
      />

      {/* Modal xem chi tiết mẫu báo giá đầy đủ (chỉ xem + tải về / in PDF) */}
      <QuoteDocumentPreview
        quote={detailQuote}
        isLoading={isLoadingDetail}
        onClose={onCloseDetail}
      />

      {/* Modal xem lịch sử báo giá riêng */}
      <QuoteHistoryModal
        quote={historyQuote}
        history={historyEntries}
        isLoading={isLoadingHistory}
        onClose={onCloseHistory}
      />

      {/* Modal chọn ngày bắt đầu khi chuyển báo giá thành hợp đồng */}
      <Modal
        isOpen={Boolean(convertQuote)}
        onClose={onCloseConvertModal}
        title={
          convertQuote
            ? `Chuyển báo giá ${convertQuote.quotationCode} thành hợp đồng`
            : 'Chuyển báo giá thành hợp đồng'
        }
        subtitle="Chọn ngày bắt đầu (ngày ký) hợp đồng trước khi tạo hợp đồng mới."
        maxWidthClass="max-w-md"
      >
        {convertQuote && (
          <form onSubmit={onConfirmConvertToContract} className="space-y-4">
            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded p-3 space-y-1">
              <div>
                Khách hàng:{' '}
                <strong className="text-slate-900">
                  {convertQuote.customer?.customerName || `Khách hàng #${convertQuote.customerId}`}
                </strong>
              </div>
              <div>
                Tổng giá trị:{' '}
                <strong className="text-slate-900">
                  {formatVND(Number(convertQuote.totalAmount))}
                </strong>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Ngày bắt đầu hợp đồng
              </label>
              <input
                type="date"
                value={convertStartDate}
                onChange={(e) => onChangeConvertStartDate(e.target.value)}
                className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded outline-none focus:border-[#197a42]"
              />
              <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                Các đợt thanh toán chưa có ngày hạn sẽ được tự động tính từ ngày này. Bỏ trống sẽ
                lấy ngày hôm nay.
              </p>
            </div>

            <div className="qt-form-footer">
              <Button
                type="button"
                variant="secondary"
                disabled={isConvertingContract}
                onClick={onCloseConvertModal}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                variant="primary"
                isLoading={isConvertingContract}
              >
                {isConvertingContract ? 'Đang chuyển đổi...' : 'Tạo hợp đồng'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </>
  );
};
