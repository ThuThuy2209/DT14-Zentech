// src/components/web/finance/DebtTab.tsx
import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import type {
  DebtDraftFormState,
  DebtPaymentFormState,
  DebtRecord,
  DebtTabType,
} from '../../../pages/finance/finance.types';
import type { ApprovalRequestItem } from '../../../services/approvalService';
import type {
  ReceivableInstallmentProgress,
  ReceivableItem,
  ReceivableSummary,
} from '../../../services/receivableService';
import { formatVnDate, formatVnDateTime } from '../../../utils/dateVn';
import { SkeletonTableRows } from '../../common';
import './DebtTab.css';

const FILTER_OPTIONS: { key: DebtTabType; label: string; activeClass: string }[] = [
  { key: 'ALL', label: 'Tất cả', activeClass: 'debt-filter-btn--active' },
  { key: 'OVERDUE', label: 'Quá hạn', activeClass: 'debt-filter-btn--overdue' },
  { key: 'DUE_SOON', label: 'Sắp đến hạn', activeClass: 'debt-filter-btn--duesoon' },
  { key: 'NOT_DUE', label: 'Chưa đến hạn', activeClass: 'debt-filter-btn--active' },
  { key: 'PAID', label: 'Đã thu đủ', activeClass: 'debt-filter-btn--paid' },
];

function getStatusDisplay(record: {
  isPaid: boolean;
  isOverdue: boolean;
  paidValue: number;
}): { label: string; cls: string } {
  if (record.isPaid) {
    return { label: 'Đã thu đủ', cls: 'debt-status-badge debt-status-badge--paid' };
  }
  if (record.isOverdue) {
    return { label: 'Quá hạn', cls: 'debt-status-badge debt-status-badge--overdue' };
  }
  if (record.paidValue > 0) {
    return { label: 'Thu một phần', cls: 'debt-status-badge debt-status-badge--partial' };
  }
  return { label: 'Chưa thu', cls: 'debt-status-badge debt-status-badge--unpaid' };
}

function getInstallmentStatusMeta(inst: ReceivableInstallmentProgress): {
  label: string;
  badgeCls: string;
  textCls: string;
  isOverdue: boolean;
} {
  if (inst.status === 'PAID' || inst.remainingAmount <= 0.01) {
    return {
      label: 'Đã thu đủ',
      badgeCls: 'debt-status-badge debt-status-badge--paid',
      textCls: 'text-emerald-700',
      isOverdue: false,
    };
  }
  if (inst.isOverdue) {
    const overdueLabel =
      (inst.overdueDays ?? 0) > 0 ? `Quá hạn (${inst.overdueDays} ngày)` : 'Quá hạn';
    return {
      label:
        inst.status === 'PARTIAL' ? `Thu một phần · ${overdueLabel}` : overdueLabel,
      badgeCls: 'debt-status-badge debt-status-badge--overdue',
      textCls: 'text-rose-600',
      isOverdue: true,
    };
  }
  if (inst.status === 'PARTIAL') {
    return {
      label: 'Thu một phần',
      badgeCls: 'debt-status-badge debt-status-badge--partial',
      textCls: 'text-amber-700',
      isOverdue: false,
    };
  }
  return {
    label: 'Chưa thu',
    badgeCls: 'debt-status-badge debt-status-badge--unpaid',
    textCls: 'text-slate-500',
    isOverdue: false,
  };
}

function getMethodLabel(method?: string | null): string {
  switch (method) {
    case 'BANK_TRANSFER':
      return 'Chuyển khoản';
    case 'CASH':
      return 'Tiền mặt';
    case 'CREDIT_CARD':
      return 'Thẻ tín dụng';
    case 'OTHER':
      return 'Khác';
    default:
      return method || '—';
  }
}

function getReminderStatusMeta(item: ApprovalRequestItem): {
  label: string;
  badgeCls: string;
  itemCls: string;
} {
  const sendStatus = item.emailLogs?.[0]?.sendStatus;
  if (item.status === 'PENDING') {
    return {
      label: 'Chờ duyệt',
      badgeCls: 'debt-status-badge debt-status-badge--partial',
      itemCls: 'debt-timeline-item debt-timeline-item--pending',
    };
  }
  if (item.status === 'REJECTED') {
    return {
      label: 'Đã từ chối',
      badgeCls: 'debt-status-badge debt-status-badge--unpaid',
      itemCls: 'debt-timeline-item',
    };
  }
  if (sendStatus === 'FAILED') {
    return {
      label: 'Gửi lỗi',
      badgeCls: 'debt-status-badge debt-status-badge--overdue',
      itemCls: 'debt-timeline-item debt-timeline-item--failed',
    };
  }
  return {
    label: 'Đã gửi',
    badgeCls: 'debt-status-badge debt-status-badge--paid',
    itemCls: 'debt-timeline-item debt-timeline-item--sent',
  };
}

function getLatestReminderHint(
  reminder?: DebtRecord['latestReminder']
): { text: string; cls: string } | null {
  if (!reminder) return null;
  if (reminder.status === 'PENDING') {
    return { text: 'Có nháp chờ duyệt', cls: 'debt-reminder-tag debt-reminder-tag--pending' };
  }
  if (reminder.sendStatus === 'FAILED') {
    return { text: 'Gửi nhắc lỗi', cls: 'debt-reminder-tag debt-reminder-tag--failed' };
  }
  if (reminder.status === 'APPROVED') {
    const dt = reminder.sentAt || reminder.reviewedAt;
    return {
      text: dt ? `Đã nhắc ${formatVnDate(dt)}` : 'Đã gửi nhắc',
      cls: 'debt-reminder-tag debt-reminder-tag--sent',
    };
  }
  return null;
}

interface DebtTabProps {
  debts: DebtRecord[];
  totalItems: number;
  page: number;
  totalPages: number;
  isLoading: boolean;
  summary: ReceivableSummary | null;
  debtTab: DebtTabType;
  search: string;
  onChangeSearch: (value: string) => void;
  onChangeDebtTab: (tab: DebtTabType) => void;
  onChangePage: (page: number) => void;
  onRefresh: () => void;

  // Modal chi tiết công nợ & lịch sử nhắc nợ
  detailItem: ReceivableItem | null;
  detailRecord: DebtRecord | null;
  reminderHistory: ApprovalRequestItem[];
  isLoadingDetail: boolean;
  isDetailOpen: boolean;
  onOpenDetail: (debt: DebtRecord) => void;
  onCloseDetail: () => void;

  // Modal email nhắc nợ AI (vuông vức không bo góc)
  selectedDebt: DebtRecord | null;
  showEmailModal: boolean;
  isCreatingDraft: boolean;
  emailDraft: DebtDraftFormState;
  onOpenEmailModal: (debt: DebtRecord, existingApproval?: ApprovalRequestItem) => void;
  onRetryDraft: () => void;
  onCloseEmailModal: () => void;

  // Modal ghi nhận thanh toán
  showPaymentModal: boolean;
  isSubmittingPayment: boolean;
  paymentForm: DebtPaymentFormState;
  onChangePaymentForm: (form: DebtPaymentFormState) => void;
  onOpenPaymentModal: (debt: DebtRecord) => void;
  onClosePaymentModal: () => void;
  onSubmitPayment: (e: React.FormEvent) => void;
  onDeletePendingPayment?: (paymentId: number) => void;

  formatVND: (num: number) => string;
}

export const DebtTab: React.FC<DebtTabProps> = ({
  debts,
  totalItems,
  page,
  totalPages,
  isLoading,
  summary,
  debtTab,
  search,
  onChangeSearch,
  onChangeDebtTab,
  onChangePage,
  detailItem,
  detailRecord,
  reminderHistory,
  isLoadingDetail,
  isDetailOpen,
  onOpenDetail,
  onCloseDetail,
  selectedDebt,
  showEmailModal,
  isCreatingDraft,
  emailDraft,
  onOpenEmailModal,
  onRetryDraft,
  onCloseEmailModal,
  showPaymentModal,
  isSubmittingPayment,
  paymentForm,
  onChangePaymentForm,
  onOpenPaymentModal,
  onClosePaymentModal,
  onSubmitPayment,
  onDeletePendingPayment,
  formatVND,
}) => {
  const getFilterCount = (key: DebtTabType): number | undefined => {
    if (!summary?.counts) return undefined;
    switch (key) {
      case 'ALL':
        return summary.counts.total;
      case 'OVERDUE':
        return summary.counts.overdueCount;
      case 'DUE_SOON':
        return summary.counts.dueSoonCount;
      case 'NOT_DUE':
        return summary.counts.normalCount;
      case 'PAID':
        return summary.counts.paidCount;
      default:
        return undefined;
    }
  };

  const detailStatus = detailRecord ? getStatusDisplay(detailRecord) : null;
  // Chỉ hiện lịch sử nhắc nợ đã xử lý (đã gửi / lỗi / từ chối), tránh lẫn các bản nháp chưa gửi
  const sentReminderHistory = reminderHistory.filter((r) => r.status !== 'PENDING');

  return (
    <>
      <div className="debt-card">
        <div className="debt-card-header">
          <div className="debt-header-top">
            <h2 className="debt-card-title">Danh sách công nợ phải thu</h2>
          </div>

          <div className="debt-toolbar">
            <div className="debt-search-wrap">
              <Search className="debt-search-icon" />
              <input
                type="text"
                value={search}
                onChange={(e) => onChangeSearch(e.target.value)}
                placeholder="Tìm số hóa đơn, tên khách hàng..."
                className="debt-search-input"
              />
            </div>

            <div className="debt-toolbar-right">
              <div className="debt-filter-group">
                {FILTER_OPTIONS.map((opt) => {
                  const count = getFilterCount(opt.key);
                  const isActive = debtTab === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => onChangeDebtTab(opt.key)}
                      className={`debt-filter-btn ${isActive ? opt.activeClass : ''}`}
                    >
                      {opt.label}
                      {count !== undefined ? ` (${count})` : ''}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="opc-table-wrap">
          <table className="opc-table min-w-[960px]">
            <thead>
              <tr>
                <th className="opc-th-center">STT</th>
                <th>Số hóa đơn</th>
                <th>Khách hàng</th>
                <th className="opc-th-right">Tổng tiền</th>
                <th className="opc-th-right">Đã thu</th>
                <th className="opc-th-right">Còn lại</th>
                <th>Hạn thanh toán</th>
                <th className="opc-th-center">Trạng thái</th>
                <th className="opc-th-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <SkeletonTableRows rows={5} cols={9} />
              ) : debts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center text-slate-400 py-10">
                    Không có hóa đơn công nợ phù hợp.
                  </td>
                </tr>
              ) : (
                debts.map((item, idx) => {
                  const statusMeta = getStatusDisplay(item);
                  const reminderHint = getLatestReminderHint(item.latestReminder);
                  const canRemind = !item.isPaid && (item.isOverdue || item.isDueSoon);

                  return (
                    <tr
                      key={item.id}
                      className={item.isOverdue ? 'debt-row-overdue' : ''}
                    >
                      <td
                        className="opc-stt"
                        title={item.salesInvoiceId ? `ID hệ thống: #${item.salesInvoiceId}` : undefined}
                      >
                        {(page - 1) * 10 + idx + 1}
                      </td>
                      <td>
                        <div className="opc-code">{item.invoiceNumber}</div>
                        {item.contractCode && item.contractCode !== item.invoiceNumber && (
                          <div className="debt-sub">{item.contractCode}</div>
                        )}
                      </td>
                      <td>
                        <div className="font-semibold text-slate-900">{item.companyName}</div>
                        <div className="debt-sub">
                          {item.recipientEmail || item.phone || 'Chưa có email'}
                        </div>
                      </td>
                      <td className="opc-td-right font-medium text-slate-800 tabular-nums opc-nowrap">
                        {formatVND(item.totalValue)}
                      </td>
                      <td className="opc-td-right font-medium text-slate-600 tabular-nums opc-nowrap">
                        {formatVND(item.paidValue)}
                      </td>
                      <td className="opc-td-right tabular-nums opc-nowrap">
                        <span
                          className={`font-bold ${
                            item.isPaid
                              ? 'text-emerald-700'
                              : item.isOverdue
                                ? 'text-rose-600'
                                : 'text-slate-900'
                          }`}
                        >
                          {formatVND(item.remainingDebt)}
                        </span>
                      </td>
                      <td className="opc-nowrap">
                        <div>
                          {item.effectiveDueDate || item.dueDate
                            ? formatVnDate(item.effectiveDueDate || item.dueDate)
                            : '—'}
                        </div>
                        {item.isOverdue && item.overdueDays > 0 && (
                          <div className="debt-due-overdue">
                            Quá hạn {item.overdueDays} ngày
                            {(item.installmentProgress?.length || 0) > 1 &&
                            item.overdueInstallmentNo
                              ? ` · Đợt ${item.overdueInstallmentNo}`
                              : ''}
                          </div>
                        )}
                        {!item.isPaid && !item.isOverdue && item.isDueSoon && (
                          <div className="debt-due-soon">Sắp đến hạn</div>
                        )}
                      </td>
                      <td className="opc-td-center">
                        <span className={statusMeta.cls}>{statusMeta.label}</span>
                        {reminderHint && <div className={reminderHint.cls}>{reminderHint.text}</div>}
                      </td>
                      <td className="opc-td-right">
                        <div className="opc-actions">
                          <button
                            type="button"
                            onClick={() => onOpenDetail(item)}
                            className="opc-link opc-link--muted"
                          >
                            Chi tiết
                          </button>
                          {!item.isPaid && item.salesInvoiceId && (
                            <button
                              type="button"
                              onClick={() => onOpenPaymentModal(item)}
                              className="opc-link"
                            >
                              Thu tiền
                            </button>
                          )}
                          {canRemind && item.salesInvoiceId && (
                            <button
                              type="button"
                              onClick={() => onOpenEmailModal(item)}
                              className={`opc-link ${
                                item.isOverdue ? 'opc-link--danger' : ''
                              }`}
                            >
                              AI soạn nhắc nợ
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

        <div className="debt-pagination">
          <span>
            Trang <strong>{page}</strong> / <strong>{Math.max(1, totalPages)}</strong> • Tổng{' '}
            <strong>{totalItems}</strong> hóa đơn
          </span>
          <div className="debt-page-controls">
            <button
              type="button"
              onClick={() => onChangePage(page - 1)}
              disabled={page <= 1 || isLoading}
              className="debt-page-btn"
            >
              <span className="inline-flex items-center gap-1">
                <ChevronLeft className="w-3.5 h-3.5" />
                Trước
              </span>
            </button>
            <button
              type="button"
              onClick={() => onChangePage(page + 1)}
              disabled={page >= totalPages || isLoading}
              className="debt-page-btn"
            >
              <span className="inline-flex items-center gap-1">
                Sau
                <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Drawer chi tiết công nợ & lịch sử nhắc nợ */}
      {isDetailOpen && (
        <div className="debt-drawer-backdrop" onClick={onCloseDetail}>
          <div className="debt-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="debt-drawer-head">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-slate-900">
                    {detailRecord ? `Hóa đơn ${detailRecord.invoiceNumber}` : 'Chi tiết công nợ'}
                  </h3>
                  {detailStatus && <span className={detailStatus.cls}>{detailStatus.label}</span>}
                </div>
                {detailRecord && (
                  <p className="text-xs text-slate-500 mt-0.5">{detailRecord.companyName}</p>
                )}
              </div>
              <button
                type="button"
                onClick={onCloseDetail}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="debt-drawer-body">
              {isLoadingDetail || !detailItem || !detailRecord ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#197a42]" />
                  Đang tải chi tiết công nợ...
                </div>
              ) : (
                <>
                  <div className="debt-drawer-kpis">
                    <div className="debt-drawer-kpi">
                      <div className="debt-detail-label">Tổng tiền</div>
                      <div className="text-sm font-bold text-slate-900 mt-1 tabular-nums">
                        {formatVND(detailRecord.totalValue)}
                      </div>
                    </div>
                    <div className="debt-drawer-kpi">
                      <div className="debt-detail-label">Đã thu</div>
                      <div className="text-sm font-bold text-emerald-700 mt-1 tabular-nums">
                        {formatVND(detailRecord.paidValue)}
                      </div>
                    </div>
                    <div className="debt-drawer-kpi">
                      <div className="debt-detail-label">Còn lại</div>
                      <div
                        className={`text-sm font-bold mt-1 tabular-nums ${
                          detailRecord.isOverdue ? 'text-rose-600' : 'text-slate-900'
                        }`}
                      >
                        {formatVND(detailRecord.remainingDebt)}
                      </div>
                    </div>
                    <div className="debt-drawer-kpi">
                      <div className="debt-detail-label">Đã nhắc</div>
                      <div className="text-sm font-bold text-slate-900 mt-1">
                        {sentReminderHistory.filter((r) => r.status === 'APPROVED' && r.emailLogs?.[0]?.sendStatus !== 'FAILED').length} lần
                      </div>
                    </div>
                  </div>

                  <div className="debt-detail-grid">
                    <div>
                      <div className="debt-detail-label">Email nhận nhắc nợ</div>
                      <div className="debt-detail-val">
                        {detailItem.customer?.email || 'Chưa cập nhật'}
                      </div>
                    </div>
                    <div>
                      <div className="debt-detail-label">Hợp đồng</div>
                      <div className="debt-detail-val">
                        {detailItem.contract?.contractCode || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="debt-detail-label">Ngày lập hóa đơn</div>
                      <div className="debt-detail-val">
                        {detailItem.invoiceDate ? formatVnDate(detailItem.invoiceDate) : '—'}
                      </div>
                    </div>
                    <div>
                      <div className="debt-detail-label">Hạn thanh toán</div>
                      {(() => {
                        const invoiceDueIso = detailItem.dueDate
                          ? detailItem.dueDate.slice(0, 10)
                          : '';
                        const effectiveDueIso = detailRecord.effectiveDueDate
                          ? detailRecord.effectiveDueDate.slice(0, 10)
                          : '';
                        const hasEarlierInstallmentDue =
                          Boolean(effectiveDueIso) &&
                          Boolean(invoiceDueIso) &&
                          effectiveDueIso !== invoiceDueIso;
                        return (
                          <div
                            className={`debt-detail-val ${
                              detailRecord.isOverdue && !hasEarlierInstallmentDue
                                ? 'text-rose-600'
                                : ''
                            }`}
                          >
                            {detailItem.dueDate ? formatVnDate(detailItem.dueDate) : '—'}
                            {!hasEarlierInstallmentDue &&
                            detailRecord.isOverdue &&
                            detailRecord.overdueDays > 0
                              ? ` (Quá hạn ${detailRecord.overdueDays} ngày)`
                              : ''}
                            {hasEarlierInstallmentDue && (
                              <div
                                className={`text-[11px] mt-0.5 ${
                                  detailRecord.isOverdue
                                    ? 'text-rose-600 font-semibold'
                                    : 'text-amber-700 font-medium'
                                }`}
                              >
                                {detailRecord.overdueInstallmentNo
                                  ? `Đợt ${detailRecord.overdueInstallmentNo}: `
                                  : 'Đợt gần nhất: '}
                                {formatVnDate(detailRecord.effectiveDueDate!)}
                                {detailRecord.isOverdue && detailRecord.overdueDays > 0
                                  ? ` (Quá hạn ${detailRecord.overdueDays} ngày)`
                                  : ''}
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                    {detailItem.customer?.phone && (
                      <div>
                        <div className="debt-detail-label">Điện thoại</div>
                        <div className="debt-detail-val">{detailItem.customer.phone}</div>
                      </div>
                    )}
                  </div>

                  {/* Tiến độ đợt / hạn thanh toán theo hợp đồng */}
                  {(() => {
                    const installments =
                      detailItem.installmentProgress && detailItem.installmentProgress.length > 0
                        ? detailItem.installmentProgress
                        : detailRecord.installmentProgress || [];
                    if (installments.length === 0) return null;
                    return (
                      <div>
                        <div className="debt-section-head">
                          <h4 className="debt-section-title">
                            Đợt &amp; hạn thanh toán ({installments.length === 1 ? 'Thanh toán 1 lần' : `${installments.length} đợt`})
                          </h4>
                        </div>
                        <div className="debt-pay-table-wrap">
                          <table className="debt-pay-table">
                            <thead>
                              <tr>
                                <th>Đợt</th>
                                <th className="text-center">Tỷ lệ</th>
                                <th className="whitespace-nowrap">Hạn thanh toán</th>
                                <th className="text-right whitespace-nowrap">Số tiền đợt</th>
                                <th className="text-right whitespace-nowrap">Đã thu</th>
                                <th className="text-right whitespace-nowrap">Còn lại</th>
                                <th className="text-center">Trạng thái</th>
                              </tr>
                            </thead>
                            <tbody>
                              {installments.map((inst) => {
                                const instStatus = getInstallmentStatusMeta(inst);
                                return (
                                  <tr key={inst.installment}>
                                    <td>
                                      <div className="font-semibold text-slate-900 whitespace-nowrap">
                                        {installments.length === 1
                                          ? 'Thanh toán toàn bộ (1 lần)'
                                          : `Đợt ${inst.installment}`}
                                      </div>
                                      {inst.description && (
                                        <div className="text-[11px] text-slate-500">
                                          {inst.description}
                                        </div>
                                      )}
                                    </td>
                                    <td className="text-center tabular-nums whitespace-nowrap">
                                      {inst.percentage}%
                                    </td>
                                    <td className="whitespace-nowrap tabular-nums">
                                      <span
                                        className={
                                          instStatus.isOverdue ? 'text-rose-600 font-semibold' : ''
                                        }
                                      >
                                        {inst.dueDate ? formatVnDate(inst.dueDate) : '—'}
                                      </span>
                                    </td>
                                    <td className="text-right font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                                      {formatVND(inst.expectedAmount)}
                                    </td>
                                    <td className="text-right font-semibold text-emerald-700 whitespace-nowrap tabular-nums">
                                      {formatVND(inst.paidAmount)}
                                    </td>
                                    <td className="text-right font-semibold text-slate-900 whitespace-nowrap tabular-nums">
                                      {formatVND(inst.remainingAmount)}
                                    </td>
                                    <td className="text-center">
                                      <span className={instStatus.badgeCls}>{instStatus.label}</span>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Lịch sử thanh toán */}
                  <div>
                    <div className="debt-section-head">
                      <h4 className="debt-section-title">
                        Lịch sử thanh toán ({detailItem.payments?.length || 0})
                      </h4>
                    </div>
                    {!detailItem.payments || detailItem.payments.length === 0 ? (
                      <div className="debt-empty-box">Chưa có khoản thanh toán nào.</div>
                    ) : (
                      <div className="debt-pay-table-wrap">
                        <table className="debt-pay-table">
                          <thead>
                            <tr>
                              <th>Ngày TT</th>
                              <th>Số tiền</th>
                              <th>Phương thức</th>
                              <th>Trạng thái</th>
                              <th>Mã GD / Ghi chú</th>
                            </tr>
                          </thead>
                          <tbody>
                            {detailItem.payments.map((p) => {
                              const isPending =
                                (p.paymentStatus || p.status) === 'PENDING';
                              return (
                                <tr key={p.id}>
                                  <td className="whitespace-nowrap">
                                    {formatVnDate(p.paymentDate)}
                                  </td>
                                  <td
                                    className={`font-bold whitespace-nowrap tabular-nums ${
                                      isPending ? 'text-amber-700' : 'text-emerald-700'
                                    }`}
                                  >
                                    {formatVND(Number(p.amount) || 0)}
                                  </td>
                                  <td className="whitespace-nowrap">
                                    {getMethodLabel(p.paymentMethod)}
                                  </td>
                                  <td className="whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1.5">
                                      <span
                                        className={
                                          isPending
                                            ? 'debt-status-badge debt-status-badge--partial'
                                            : 'debt-status-badge debt-status-badge--paid'
                                        }
                                      >
                                        {isPending ? 'Chờ sao kê' : 'Đã xác nhận'}
                                      </span>
                                      {isPending && onDeletePendingPayment && (
                                        <button
                                          type="button"
                                          onClick={() => onDeletePendingPayment(p.id)}
                                          className="opc-link opc-link--danger"
                                        >
                                          Hủy
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                  <td>
                                    {p.transactionReference && (
                                      <div className="font-mono text-[11px] font-semibold text-slate-800">
                                        {p.transactionReference}
                                      </div>
                                    )}
                                    {p.note && <div className="text-[11px] text-slate-500">{p.note}</div>}
                                    {!p.transactionReference && !p.note && '—'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Lịch sử nhắc nợ (chỉ các lần đã xử lý) */}
                  <div>
                    <div className="debt-section-head">
                      <h4 className="debt-section-title">
                        Lịch sử nhắc nợ ({sentReminderHistory.length})
                      </h4>
                    </div>
                    {sentReminderHistory.length === 0 ? (
                      <div className="debt-empty-box">Chưa gửi email nhắc nợ nào.</div>
                    ) : (
                      <div className="debt-timeline">
                        {sentReminderHistory.map((item) => {
                          const meta = getReminderStatusMeta(item);
                          const log = item.emailLogs?.[0];
                          const timeValue = log?.sentAt || item.reviewedAt || item.createdAt;
                          return (
                            <div key={item.id} className={meta.itemCls}>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className={meta.badgeCls}>{meta.label}</span>
                                <span className="text-[11px] text-slate-500">
                                  {formatVnDateTime(timeValue)}
                                </span>
                                {item.reviewer?.fullName && (
                                  <span className="text-[11px] text-slate-600">
                                    • {item.reviewer.fullName}
                                  </span>
                                )}
                              </div>
                              <div className="mt-1.5 text-[11px] text-slate-600 space-y-0.5">
                                {log?.recipient && (
                                  <div>
                                    Tới: <strong>{log.recipient}</strong>
                                  </div>
                                )}
                                <div className="font-semibold text-slate-800">
                                  {log?.subject || item.title}
                                </div>
                                {log?.errorMessage && (
                                  <div className="text-rose-600">{log.errorMessage}</div>
                                )}
                              </div>
                              {(log?.content || item.content) && (
                                <details className="mt-1.5">
                                  <summary className="text-[11px] font-semibold text-slate-500 cursor-pointer">
                                    Xem nội dung
                                  </summary>
                                  <div className="debt-timeline-content">
                                    {log?.content || item.content}
                                  </div>
                                </details>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="debt-drawer-foot">
              <button
                type="button"
                onClick={onCloseDetail}
                className="px-4 py-1.5 border border-slate-300 rounded text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Email Nhắc Nợ AI — không bo góc */}
      {showEmailModal && selectedDebt && (
        <div className="debt-modal-backdrop" onClick={onCloseEmailModal}>
          <div className="debt-email-modal" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between pb-3 border-b border-slate-300">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-base text-slate-900">
                  Bản nháp nhắc nợ — {selectedDebt.invoiceNumber}
                </h3>
                {emailDraft.approvalId && (
                  <span className="px-2 py-0.5 text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-300 rounded-none">
                    Chờ duyệt
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onCloseEmailModal}
                className="text-slate-500 hover:text-slate-800 p-1 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-3">
              {isCreatingDraft ? (
                <div className="py-12 text-center text-xs text-slate-600 border border-slate-200 bg-slate-50">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#197a42]" />
                  AI đang soạn bản nháp nhắc nợ...
                </div>
              ) : (
                <>
                  {emailDraft.errorMessage && (
                    <div className="debt-email-error">
                      <span>{emailDraft.errorMessage}</span>
                      <button
                        type="button"
                        onClick={onRetryDraft}
                        className="debt-email-btn"
                      >
                        Thử lại
                      </button>
                    </div>
                  )}

                  <div className="debt-email-meta">
                    <div>
                      <span className="debt-detail-label">Người nhận (To)</span>
                      <p className="font-bold text-slate-900 mt-0.5">
                        {emailDraft.recipient || (
                          <span className="text-rose-600 font-semibold">Chưa có email</span>
                        )}
                      </p>
                      <p className="text-[11px] text-slate-500">{selectedDebt.companyName}</p>
                    </div>
                    <div>
                      <span className="debt-detail-label">Còn phải thu</span>
                      <p className="font-bold text-rose-600 mt-0.5 tabular-nums">
                        {formatVND(selectedDebt.remainingDebt)}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Hạn:{' '}
                        {selectedDebt.effectiveDueDate || selectedDebt.dueDate
                          ? formatVnDate(selectedDebt.effectiveDueDate || selectedDebt.dueDate)
                          : '—'}
                        {selectedDebt.overdueDays > 0
                          ? ` • Quá hạn ${selectedDebt.overdueDays} ngày`
                          : ''}
                      </p>
                    </div>
                  </div>

                  <div>
                    <span className="debt-detail-label">Tiêu đề</span>
                    <div className="p-2.5 bg-slate-50 border border-slate-300 mt-1 text-xs font-bold text-slate-900">
                      {emailDraft.subject || '—'}
                    </div>
                  </div>

                  <div>
                    <span className="debt-detail-label">Bản nháp nhắc nợ</span>
                    <div className="debt-email-preview mt-1">{emailDraft.content || '—'}</div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Ghi nhận thanh toán */}
      {showPaymentModal && selectedDebt && (
        <div className="debt-modal-backdrop" onClick={onClosePaymentModal}>
          <form
            onSubmit={onSubmitPayment}
            onClick={(e) => e.stopPropagation()}
            className="debt-modal-box space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="font-bold text-sm text-slate-900">
                  Ghi nhận thanh toán — {selectedDebt.invoiceNumber}
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {selectedDebt.companyName} • Còn lại {formatVND(selectedDebt.remainingDebt)}
                </p>
              </div>
              <button
                type="button"
                onClick={onClosePaymentModal}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {selectedDebt.installmentProgress && selectedDebt.installmentProgress.length > 0 && (
                <div>
                  <div className="font-semibold text-slate-700 mb-1.5">
                    Chọn đợt thanh toán theo hợp đồng
                  </div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {selectedDebt.installmentProgress.map((inst) => {
                      const isPaidInst = inst.status === 'PAID' || inst.remainingAmount <= 0.01;
                      const isSelectedInst = paymentForm.installment === inst.installment;
                      const instStatus = getInstallmentStatusMeta(inst);
                      return (
                        <button
                          key={inst.installment}
                          type="button"
                          disabled={isPaidInst}
                          onClick={() =>
                            onChangePaymentForm({
                              ...paymentForm,
                              installment: inst.installment,
                              amount: String(
                                Math.min(inst.remainingAmount, selectedDebt.remainingDebt)
                              ),
                              note: `[Đợt ${inst.installment}] Thu tiền Đợt ${inst.installment} hóa đơn ${selectedDebt.invoiceNumber}`,
                            })
                          }
                          className={`w-full text-left px-3 py-2 rounded border transition-colors ${
                            isPaidInst
                              ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                              : isSelectedInst
                                ? 'border-[#197a42] bg-[#f0f9f4] cursor-pointer'
                                : instStatus.isOverdue
                                  ? 'border-rose-200 bg-rose-50/40 hover:border-rose-400 cursor-pointer'
                                  : 'border-slate-200 bg-white hover:border-[#197a42]/60 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900">
                              {selectedDebt.installmentProgress!.length === 1
                                ? 'Thanh toán toàn bộ (1 lần)'
                                : `Đợt ${inst.installment}`}{' '}
                              <span className="font-semibold text-slate-500">
                                ({inst.percentage}%)
                              </span>
                            </span>
                            <span className={`text-[11px] font-semibold ${instStatus.textCls}`}>
                              {instStatus.label}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 mt-0.5 text-[11px] text-slate-600 tabular-nums">
                            <span className={instStatus.isOverdue ? 'text-rose-600 font-semibold' : ''}>
                              Hạn: {inst.dueDate ? formatVnDate(inst.dueDate) : '—'}
                            </span>
                            <span>
                              Cần thu: <strong className="text-slate-900">{formatVND(inst.expectedAmount)}</strong>
                              {' • '}Đã thu: <strong className="text-emerald-700">{formatVND(inst.paidAmount)}</strong>
                              {' • '}Còn: <strong className="text-rose-600">{formatVND(inst.remainingAmount)}</strong>
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-700">Số tiền (VNĐ)</label>
                  <button
                    type="button"
                    onClick={() =>
                      onChangePaymentForm({
                        ...paymentForm,
                        amount: String(selectedDebt.remainingDebt),
                        installment: undefined,
                      })
                    }
                    className="text-[11px] font-semibold text-[#197a42] hover:underline cursor-pointer"
                  >
                    Thu đủ
                  </button>
                </div>
                <input
                  type="number"
                  min={1}
                  max={selectedDebt.remainingDebt}
                  step="any"
                  required
                  value={paymentForm.amount}
                  onChange={(e) =>
                    onChangePaymentForm({ ...paymentForm, amount: e.target.value })
                  }
                  className="debt-input"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Ngày thanh toán
                  </label>
                  <input
                    type="date"
                    required
                    value={paymentForm.paymentDate}
                    onChange={(e) =>
                      onChangePaymentForm({ ...paymentForm, paymentDate: e.target.value })
                    }
                    className="debt-input"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phương thức</label>
                  <select
                    value={paymentForm.paymentMethod}
                    onChange={(e) =>
                      onChangePaymentForm({
                        ...paymentForm,
                        paymentMethod: e.target.value as DebtPaymentFormState['paymentMethod'],
                      })
                    }
                    className="debt-input"
                  >
                    <option value="BANK_TRANSFER">Chuyển khoản</option>
                    <option value="CASH">Tiền mặt</option>
                    <option value="OTHER">Khác</option>
                  </select>
                </div>
              </div>

              {paymentForm.paymentMethod === 'BANK_TRANSFER' && (
                <div className="px-3 py-2 rounded border border-amber-200 bg-amber-50 text-[11px] text-amber-800">
                  Khoản <strong>Chuyển khoản</strong> sẽ ở trạng thái{' '}
                  <strong>Chờ sao kê</strong>, chưa trừ nợ và chưa cộng Tổng Thu cho đến khi đối chiếu sao kê ngân hàng.
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Mã giao dịch / Tham chiếu
                </label>
                <input
                  type="text"
                  placeholder="VD: FT26120912345"
                  value={paymentForm.transactionReference}
                  onChange={(e) =>
                    onChangePaymentForm({
                      ...paymentForm,
                      transactionReference: e.target.value,
                    })
                  }
                  className="debt-input"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Ghi chú</label>
                <input
                  type="text"
                  placeholder="Thanh toán đợt..."
                  value={paymentForm.note}
                  onChange={(e) =>
                    onChangePaymentForm({ ...paymentForm, note: e.target.value })
                  }
                  className="debt-input"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onClosePaymentModal}
                className="px-4 py-2 border border-slate-300 rounded text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isSubmittingPayment}
                className="px-4 py-2 bg-[#197a42] hover:bg-[#145a32] text-white rounded text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                {isSubmittingPayment ? 'Đang lưu...' : 'Lưu thanh toán'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};
