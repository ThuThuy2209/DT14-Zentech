// src/components/web/approvals/ApprovalsContent.tsx
import React from 'react';
import { RefreshCw } from 'lucide-react';
import {
  Button,
  Modal,
  PageShell,
  SkeletonTableRows,
  type PageFilterOption,
} from '../../common';
import type { ApprovalRequestItem } from '../../../services/approvalService';
import type {
  TaxDeclarationCalculationResult,
  TaxDeclarationStatus,
} from '../../../services/taxService';
import {
  TaxDeclarationPreviewModal,
  type TaxPreviewTab,
} from '../tax-calendar/TaxDeclarationPreviewModal';
import type {
  ApprovalStatusFilter,
  ApprovalTypeFilter,
  EditApprovalForm,
  SendApprovalEmailForm,
} from '../../../pages/approvals/approvals.types';
import { formatVnDate, formatVnDateTime } from '../../../utils/dateVn';
import './ApprovalsContent.css';

interface ApprovalsContentProps {
  approvals: ApprovalRequestItem[];
  pendingCount: number;
  totalApprovals: number;
  approvalPage: number;
  approvalTotalPages: number;
  isLoadingApprovals: boolean;
  approvalSearch: string;
  onChangeApprovalSearch: (value: string) => void;
  statusFilter: ApprovalStatusFilter;
  onChangeStatusFilter: (value: ApprovalStatusFilter) => void;
  typeFilter: ApprovalTypeFilter;
  onChangeTypeFilter: (value: ApprovalTypeFilter) => void;
  onChangeApprovalPage: (page: number) => void;
  onRefreshApprovals?: () => void;
  processingId: number | null;
  sendingId: number | null;
  onApprove: (item: ApprovalRequestItem) => void;
  onSendEmailClick: (item: ApprovalRequestItem) => void;
  detailTarget: ApprovalRequestItem | null;
  taxDetailTab: TaxPreviewTab;
  onChangeTaxDetailTab: (tab: TaxPreviewTab) => void;
  onExportTaxExcel: (id?: number) => void;
  onOpenDetail: (item: ApprovalRequestItem) => void;
  onCloseDetail: () => void;

  editTarget: ApprovalRequestItem | null;
  editForm: EditApprovalForm;
  isUpdatingApproval: boolean;
  onOpenEdit: (item: ApprovalRequestItem) => void;
  onCloseEdit: () => void;
  onChangeEditForm: (form: EditApprovalForm) => void;
  onSubmitEdit: (e: React.FormEvent) => void;

  rejectTarget: ApprovalRequestItem | null;
  rejectionReason: string;
  isRejecting: boolean;
  onOpenReject: (item: ApprovalRequestItem) => void;
  onCloseReject: () => void;
  onChangeRejectionReason: (value: string) => void;
  onSubmitReject: (e: React.FormEvent) => void;

  // Chỉ mở khi bản đã duyệt chưa có sẵn email người nhận
  emailTarget: ApprovalRequestItem | null;
  emailForm: SendApprovalEmailForm;
  isSendingEmail: boolean;
  onCloseSendEmail: () => void;
  onChangeEmailForm: (form: SendApprovalEmailForm) => void;
  onSubmitSendEmail: (e: React.FormEvent) => void;
}

const STATUS_FILTERS: PageFilterOption[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'PENDING', label: 'Chờ duyệt' },
  { key: 'APPROVED', label: 'Đã duyệt' },
  { key: 'REJECTED', label: 'Đã từ chối' },
];

const getApprovalTypeLabel = (type: string): string => {
  switch (type) {
    case 'DEBT_REMINDER':
      return 'Nhắc công nợ';
    case 'PURCHASE_INVOICE':
      return 'Hóa đơn mua vào';
    case 'CONTRACT':
      return 'Hợp đồng';
    case 'TAX_DECLARATION':
      return 'Tờ khai thuế';
    default:
      return type;
  }
};

const getApprovalStatusMeta = (status: string) => {
  switch (status) {
    case 'APPROVED':
      return { label: 'Đã duyệt', cls: 'apr-badge apr-badge--emerald' };
    case 'REJECTED':
      return { label: 'Đã từ chối', cls: 'apr-badge apr-badge--rose' };
    default:
      return { label: 'Chờ duyệt', cls: 'apr-badge apr-badge--amber' };
  }
};

const getSendStatusLabel = (status?: string | null): string => {
  if (status === 'SENT') return 'Đã gửi';
  if (status === 'FAILED') return 'Gửi lỗi';
  return 'Chưa gửi';
};

const parseTaxCalculation = (raw?: string | null): TaxDeclarationCalculationResult | null => {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<TaxDeclarationCalculationResult>;
    if (
      parsed &&
      typeof parsed === 'object' &&
      parsed.company &&
      parsed.indicators &&
      parsed.inputInvoicesSummary &&
      parsed.outputInvoicesSummary
    ) {
      return parsed as TaxDeclarationCalculationResult;
    }
    return null;
  } catch {
    return null;
  }
};

export const ApprovalsContent: React.FC<ApprovalsContentProps> = ({
  approvals,
  pendingCount,
  totalApprovals,
  approvalPage,
  approvalTotalPages,
  isLoadingApprovals,
  approvalSearch,
  onChangeApprovalSearch,
  statusFilter,
  onChangeStatusFilter,
  typeFilter,
  onChangeTypeFilter,
  onChangeApprovalPage,
  onRefreshApprovals,
  processingId,
  sendingId,
  onApprove,
  onSendEmailClick,
  detailTarget,
  taxDetailTab,
  onChangeTaxDetailTab,
  onExportTaxExcel,
  onOpenDetail,
  onCloseDetail,
  editTarget,
  editForm,
  isUpdatingApproval,
  onOpenEdit,
  onCloseEdit,
  onChangeEditForm,
  onSubmitEdit,
  rejectTarget,
  rejectionReason,
  isRejecting,
  onOpenReject,
  onCloseReject,
  onChangeRejectionReason,
  onSubmitReject,
  emailTarget,
  emailForm,
  isSendingEmail,
  onCloseSendEmail,
  onChangeEmailForm,
  onSubmitSendEmail,
}) => {
  const approvedInPage = approvals.filter((a) => a.status === 'APPROVED').length;
  const detailEmailLog = detailTarget?.emailLogs?.[0];
  const isTaxDetail = detailTarget?.approvalType === 'TAX_DECLARATION';
  const detailTaxCalculation = isTaxDetail ? parseTaxCalculation(detailTarget?.content) : null;
  const editHasEmailFields = Boolean(
    editTarget &&
      (editTarget.approvalType === 'DEBT_REMINDER' || (editTarget.emailLogs?.length ?? 0) > 0)
  );

  return (
    <>
      <PageShell
        groupLabel="VẬN HÀNH"
        title="Phê duyệt"
        primaryAction={
          <>
            <select
              aria-label="Lọc theo nghiệp vụ"
              value={typeFilter}
              onChange={(e) => onChangeTypeFilter(e.target.value as ApprovalTypeFilter)}
              className="apr-type-select"
            >
              <option value="ALL">Tất cả nghiệp vụ</option>
              <option value="DEBT_REMINDER">Nhắc công nợ</option>
              <option value="PURCHASE_INVOICE">Hóa đơn mua vào</option>
              <option value="CONTRACT">Hợp đồng</option>
              <option value="TAX_DECLARATION">Tờ khai thuế</option>
            </select>
            {onRefreshApprovals && (
              <Button
                variant="secondary"
                onClick={onRefreshApprovals}
                disabled={isLoadingApprovals}
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isLoadingApprovals ? 'animate-spin' : ''}`}
                />
                <span>Làm mới</span>
              </Button>
            )}
          </>
        }
        kpis={[
          { label: 'Tổng yêu cầu', value: `${totalApprovals} hồ sơ`, accent: 'blue' },
          { label: 'Đang chờ duyệt', value: `${pendingCount} yêu cầu`, accent: 'amber' },
          { label: 'Đã duyệt (trang này)', value: `${approvedInPage} đã duyệt`, accent: 'green' },
        ]}
        isLoadingKpis={isLoadingApprovals && approvals.length === 0}
        searchValue={approvalSearch}
        onSearchChange={onChangeApprovalSearch}
        searchPlaceholder="Tìm theo tiêu đề yêu cầu..."
        filters={STATUS_FILTERS}
        activeFilter={statusFilter}
        onFilterChange={(key) => onChangeStatusFilter(key as ApprovalStatusFilter)}
      >
        <div className="opc-table-wrap">
          <table className="opc-table min-w-[780px]">
            <thead>
              <tr>
                <th className="opc-th-center">STT</th>
                <th>Loại nghiệp vụ</th>
                <th>Tiêu đề yêu cầu</th>
                <th>Ngày tạo</th>
                <th>Trạng thái</th>
                <th className="opc-th-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {isLoadingApprovals ? (
                <SkeletonTableRows rows={5} cols={6} />
              ) : approvals.length === 0 ? (
                <tr>
                  <td colSpan={6} className="apr-empty">
                    Không có yêu cầu phê duyệt nào phù hợp.
                  </td>
                </tr>
              ) : (
                approvals.map((item, idx) => {
                  const st = getApprovalStatusMeta(item.status);
                  const latestLog = item.emailLogs?.[0];
                  const isSent = item.emailLogs?.some((l) => l.sendStatus === 'SENT') ?? false;
                  const isFailed = !isSent && latestLog?.sendStatus === 'FAILED';
                  const isPending = item.status === 'PENDING';
                  const isApproved = item.status === 'APPROVED';
                  const canEdit = (isPending || isApproved) && !isSent;
                  const canSendEmail =
                    item.approvalType === 'DEBT_REMINDER' && isApproved && !isSent;

                  return (
                    <tr key={item.id}>
                      <td className="opc-stt" title={`ID hệ thống: #${item.id}`}>
                        {(approvalPage - 1) * 15 + idx + 1}
                      </td>
                      <td>
                        <span className="apr-badge apr-badge--brand">
                          {getApprovalTypeLabel(item.approvalType)}
                        </span>
                      </td>
                      <td>
                        <div className="apr-title-cell">{item.title}</div>
                        {latestLog?.recipient && (
                          <div className="apr-sub">Tới: {latestLog.recipient}</div>
                        )}
                        {item.rejectionReason && (
                          <div className="apr-sub apr-sub--error">
                            Lý do: {item.rejectionReason}
                          </div>
                        )}
                      </td>
                      <td className="opc-nowrap">{formatVnDate(item.createdAt) || '—'}</td>
                      <td>
                        <span className={st.cls}>{st.label}</span>
                        {isSent && <div className="apr-sub apr-sub--sent">Đã gửi mail</div>}
                        {isFailed && <div className="apr-sub apr-sub--error">Gửi mail lỗi</div>}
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

                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => onOpenEdit(item)}
                              className="opc-link opc-link--muted"
                            >
                              Sửa
                            </button>
                          )}

                          {isPending && (
                            <>
                              <button
                                type="button"
                                disabled={processingId === item.id}
                                onClick={() => onApprove(item)}
                                className="opc-link"
                              >
                                {processingId === item.id ? 'Đang duyệt...' : 'Duyệt'}
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenReject(item)}
                                className="opc-link opc-link--danger"
                              >
                                Từ chối
                              </button>
                            </>
                          )}

                          {canSendEmail && (
                            <button
                              type="button"
                              disabled={sendingId === item.id}
                              onClick={() => onSendEmailClick(item)}
                              className="opc-link"
                            >
                              {sendingId === item.id ? 'Đang gửi...' : 'Gửi email'}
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

        <div className="apr-pagination">
          <span>
            Trang <strong>{approvalPage}</strong> / <strong>{Math.max(1, approvalTotalPages)}</strong> • Tổng{' '}
            <strong>{totalApprovals}</strong> yêu cầu
          </span>
          <div className="apr-page-btns">
            <button
              type="button"
              disabled={approvalPage <= 1 || isLoadingApprovals}
              onClick={() => onChangeApprovalPage(approvalPage - 1)}
              className="apr-page-btn"
            >
              Trước
            </button>
            <button
              type="button"
              disabled={approvalPage >= approvalTotalPages || isLoadingApprovals}
              onClick={() => onChangeApprovalPage(approvalPage + 1)}
              className="apr-page-btn"
            >
              Sau
            </button>
          </div>
        </div>
      </PageShell>

      {/* Modal xem chi tiết: tờ khai thuế dùng Mẫu 01/GTGT, các loại khác hiện nội dung thường */}
      {isTaxDetail && detailTarget && detailTaxCalculation ? (
        <TaxDeclarationPreviewModal
          isOpen
          onClose={onCloseDetail}
          calculation={detailTaxCalculation}
          draftId={detailTarget.id}
          draftTitle={detailTarget.title}
          draftStatus={detailTarget.status as TaxDeclarationStatus}
          activeTab={taxDetailTab}
          onChangeTab={onChangeTaxDetailTab}
          isSubmitting={false}
          onGenerateDraft={() => {}}
          onExportExcel={onExportTaxExcel}
        />
      ) : (
        <Modal
          isOpen={!!detailTarget}
          onClose={onCloseDetail}
          title={detailTarget?.title || 'Chi tiết yêu cầu phê duyệt'}
          maxWidthClass="max-w-2xl"
        >
          {detailTarget && (
            <div className="apr-modal-form">
              <div className="apr-meta-grid">
                <div>
                  <div className="apr-meta-label">Loại nghiệp vụ</div>
                  <div className="apr-meta-value">
                    {getApprovalTypeLabel(detailTarget.approvalType)}
                  </div>
                </div>
                <div>
                  <div className="apr-meta-label">Ngày tạo</div>
                  <div className="apr-meta-value">
                    {formatVnDateTime(detailTarget.createdAt) || '—'}
                  </div>
                </div>
                {detailTarget.reviewer?.fullName && (
                  <div>
                    <div className="apr-meta-label">Người duyệt</div>
                    <div className="apr-meta-value">{detailTarget.reviewer.fullName}</div>
                  </div>
                )}
                {detailEmailLog?.recipient && (
                  <div>
                    <div className="apr-meta-label">Email người nhận</div>
                    <div className="apr-meta-value">
                      {detailEmailLog.recipient} ({getSendStatusLabel(detailEmailLog.sendStatus)})
                    </div>
                  </div>
                )}
                {detailEmailLog?.subject && (
                  <div className="sm:col-span-2">
                    <div className="apr-meta-label">Tiêu đề email</div>
                    <div className="apr-meta-value">{detailEmailLog.subject}</div>
                  </div>
                )}
              </div>

              <div>
                <div className="apr-field-label">Bản nháp / Nội dung</div>
                <div className="apr-detail-box">
                  {isTaxDetail
                    ? 'Không thể hiển thị biểu mẫu tờ khai thuế do dữ liệu bản nháp không đúng định dạng.'
                    : detailEmailLog?.content ||
                      detailTarget.content ||
                      'Không có nội dung chi tiết đính kèm.'}
                </div>
              </div>

              {detailTarget.rejectionReason && (
                <div className="text-xs text-rose-600 font-medium">
                  Lý do từ chối: {detailTarget.rejectionReason}
                </div>
              )}
              {detailEmailLog?.errorMessage && (
                <div className="text-xs text-rose-600 font-medium">
                  Lỗi gửi email: {detailEmailLog.errorMessage}
                </div>
              )}

              <div className="apr-modal-footer">
                <Button variant="secondary" onClick={onCloseDetail}>
                  Đóng
                </Button>
              </div>
            </div>
          )}
        </Modal>
      )}

      {/* Modal chỉnh sửa bản nháp */}
      <Modal
        isOpen={!!editTarget}
        onClose={onCloseEdit}
        title="Chỉnh sửa bản nháp"
        subtitle={
          editTarget?.status === 'APPROVED'
            ? 'Lưu thay đổi sau khi đã duyệt sẽ chuyển về Chờ duyệt lại.'
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={onSubmitEdit} className="apr-modal-form">
          <div>
            <label className="apr-field-label">Tiêu đề yêu cầu *</label>
            <input
              type="text"
              required
              value={editForm.title}
              onChange={(e) => onChangeEditForm({ ...editForm, title: e.target.value })}
              className="apr-input"
            />
          </div>

          {editHasEmailFields && (
            <div className="apr-meta-grid">
              <div>
                <label className="apr-field-label">Email người nhận</label>
                <input
                  type="email"
                  value={editForm.recipient}
                  onChange={(e) => onChangeEditForm({ ...editForm, recipient: e.target.value })}
                  placeholder="khachhang@doanhnghiep.vn"
                  className="apr-input"
                />
              </div>
              <div>
                <label className="apr-field-label">Tiêu đề email</label>
                <input
                  type="text"
                  value={editForm.subject}
                  onChange={(e) => onChangeEditForm({ ...editForm, subject: e.target.value })}
                  className="apr-input"
                />
              </div>
            </div>
          )}

          <div>
            <label className="apr-field-label">Nội dung</label>
            <textarea
              rows={12}
              value={editForm.content}
              onChange={(e) => onChangeEditForm({ ...editForm, content: e.target.value })}
              className="apr-textarea apr-textarea--draft"
            />
          </div>
          <div className="apr-modal-footer">
            <Button variant="secondary" onClick={onCloseEdit}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" isLoading={isUpdatingApproval}>
              {isUpdatingApproval ? 'Đang lưu...' : 'Lưu thay đổi'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal từ chối */}
      <Modal
        isOpen={!!rejectTarget}
        onClose={onCloseReject}
        title="Từ chối yêu cầu"
        subtitle={rejectTarget?.title}
      >
        <form onSubmit={onSubmitReject} className="apr-modal-form">
          <div>
            <label className="apr-field-label">Lý do từ chối *</label>
            <textarea
              rows={4}
              required
              placeholder="Nhập lý do từ chối..."
              value={rejectionReason}
              onChange={(e) => onChangeRejectionReason(e.target.value)}
              className="apr-textarea"
            />
          </div>
          <div className="apr-modal-footer">
            <Button variant="secondary" onClick={onCloseReject}>
              Hủy
            </Button>
            <Button type="submit" variant="danger" isLoading={isRejecting}>
              {isRejecting ? 'Đang xử lý...' : 'Từ chối'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Chỉ hiện khi yêu cầu đã duyệt CHƯA có sẵn email người nhận */}
      <Modal
        isOpen={!!emailTarget}
        onClose={onCloseSendEmail}
        title="Gửi email"
        subtitle={emailTarget?.title}
      >
        <form onSubmit={onSubmitSendEmail} className="apr-modal-form">
          <div>
            <label className="apr-field-label">Email người nhận *</label>
            <input
              type="email"
              required
              placeholder="khachhang@doanhnghiep.vn"
              value={emailForm.recipient}
              onChange={(e) => onChangeEmailForm({ recipient: e.target.value })}
              className="apr-input"
            />
          </div>
          <div className="apr-modal-footer">
            <Button variant="secondary" onClick={onCloseSendEmail}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" isLoading={isSendingEmail}>
              {isSendingEmail ? 'Đang gửi...' : 'Gửi email'}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
};
