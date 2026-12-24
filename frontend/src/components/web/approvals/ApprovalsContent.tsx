// src/components/web/approvals/ApprovalsContent.tsx
import React from 'react';
import {
  CheckCircle2,
  Eye,
  Pencil,
  Search,
  Send,
  XCircle,
} from 'lucide-react';
import { Button, Modal, Skeleton, SkeletonTableRows } from '../../common';
import type { ApprovalRequestItem } from '../../../services/approvalService';
import type {
  ApprovalStatusFilter,
  ApprovalTypeFilter,
  SendApprovalEmailForm,
} from '../../../pages/approvals/approvals.types';
import { formatVnDate } from '../../../utils/dateVn';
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
  onApprove: (item: ApprovalRequestItem) => void;
  detailTarget: ApprovalRequestItem | null;
  onOpenDetail: (item: ApprovalRequestItem) => void;
  onCloseDetail: () => void;

  editTarget: ApprovalRequestItem | null;
  editForm: { title: string; content: string };
  isUpdatingApproval: boolean;
  onOpenEdit: (item: ApprovalRequestItem) => void;
  onCloseEdit: () => void;
  onChangeEditForm: (form: { title: string; content: string }) => void;
  onSubmitEdit: (e: React.FormEvent) => void;

  rejectTarget: ApprovalRequestItem | null;
  rejectionReason: string;
  isRejecting: boolean;
  onOpenReject: (item: ApprovalRequestItem) => void;
  onCloseReject: () => void;
  onChangeRejectionReason: (value: string) => void;
  onSubmitReject: (e: React.FormEvent) => void;

  emailTarget: ApprovalRequestItem | null;
  emailForm: SendApprovalEmailForm;
  isSendingEmail: boolean;
  onOpenSendEmail: (item: ApprovalRequestItem) => void;
  onCloseSendEmail: () => void;
  onChangeEmailForm: (form: SendApprovalEmailForm) => void;
  onSubmitSendEmail: (e: React.FormEvent) => void;
}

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
      return { label: 'Đã phê duyệt', cls: 'apr-badge apr-badge--emerald' };
    case 'REJECTED':
      return { label: 'Đã từ chối', cls: 'apr-badge apr-badge--rose' };
    default:
      return { label: 'Chờ phê duyệt', cls: 'apr-badge apr-badge--amber' };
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
  processingId,
  onApprove,
  detailTarget,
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
  onOpenSendEmail,
  onCloseSendEmail,
  onChangeEmailForm,
  onSubmitSendEmail,
}) => {
  const approvedInPage = approvals.filter((a) => a.status === 'APPROVED').length;

  return (
    <div className="apr-page">
      <div className="apr-header">
        <div>
          <h1 className="apr-title">Trung tâm Phê duyệt</h1>
        </div>
      </div>

      <div className="apr-kpi-grid">
        <div className="apr-kpi-card apr-kpi-card--blue">
          <div className="apr-kpi-label">Tổng yêu cầu phê duyệt</div>
          <div className="apr-kpi-value">
            {isLoadingApprovals && approvals.length === 0 ? (
              <Skeleton width="55%" height={24} />
            ) : (
              `${totalApprovals} hồ sơ`
            )}
          </div>
        </div>
        <div className="apr-kpi-card apr-kpi-card--amber">
          <div className="apr-kpi-label">Đang chờ xử lý</div>
          <div className="apr-kpi-value">
            {isLoadingApprovals && approvals.length === 0 ? (
              <Skeleton width="55%" height={24} />
            ) : (
              `${pendingCount} yêu cầu`
            )}
          </div>
        </div>
        <div className="apr-kpi-card apr-kpi-card--green">
          <div className="apr-kpi-label">Đã duyệt (trang này)</div>
          <div className="apr-kpi-value">
            {isLoadingApprovals && approvals.length === 0 ? (
              <Skeleton width="55%" height={24} />
            ) : (
              `${approvedInPage} đã duyệt`
            )}
          </div>
        </div>
      </div>

      <div className="apr-panel">
          <div className="apr-toolbar">
            <div className="apr-search-box">
              <Search className="w-4 h-4 apr-search-icon" />
              <input
                type="text"
                value={approvalSearch}
                onChange={(e) => onChangeApprovalSearch(e.target.value)}
                placeholder="Tìm theo tiêu đề yêu cầu..."
                className="apr-search-input"
              />
            </div>

            <div className="apr-filter-group">
              <select
                value={statusFilter}
                onChange={(e) => onChangeStatusFilter(e.target.value as ApprovalStatusFilter)}
                className="apr-select"
              >
                <option value="ALL">Tất cả trạng thái</option>
                <option value="PENDING">Chờ phê duyệt</option>
                <option value="APPROVED">Đã phê duyệt</option>
                <option value="REJECTED">Đã từ chối</option>
              </select>

              <select
                value={typeFilter}
                onChange={(e) => onChangeTypeFilter(e.target.value as ApprovalTypeFilter)}
                className="apr-select"
              >
                <option value="ALL">Tất cả nghiệp vụ</option>
                <option value="DEBT_REMINDER">Nhắc công nợ</option>
                <option value="PURCHASE_INVOICE">Hóa đơn mua vào</option>
                <option value="CONTRACT">Hợp đồng</option>
                <option value="TAX_DECLARATION">Tờ khai thuế</option>
              </select>
            </div>
          </div>

          <div className="apr-table-wrap">
            <table className="apr-table">
              <thead>
                <tr>
                  <th>STT</th>
                  <th>Loại nghiệp vụ</th>
                  <th>Tiêu đề yêu cầu</th>
                  <th>Ngày tạo</th>
                  <th>Trạng thái</th>
                  <th className="text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {isLoadingApprovals ? (
                  <SkeletonTableRows rows={5} cols={6} />
                ) : approvals.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="apr-empty">
                      Không có yêu cầu phê duyệt nào phù hợp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  approvals.map((item, idx) => {
                    const st = getApprovalStatusMeta(item.status);
                    const isPending = item.status === 'PENDING';
                    const isApproved = item.status === 'APPROVED';

                    return (
                      <tr key={item.id}>
                        <td
                          className="font-semibold text-slate-700"
                          title={`ID hệ thống: #${item.id}`}
                        >
                          #{(approvalPage - 1) * 15 + idx + 1}
                        </td>
                        <td>
                          <span className="apr-badge apr-badge--blue">
                            {getApprovalTypeLabel(item.approvalType)}
                          </span>
                        </td>
                        <td>
                          <div className="font-semibold text-slate-900">{item.title}</div>
                          {item.rejectionReason && (
                            <div className="text-[11px] text-rose-600 mt-0.5">
                              Lý do từ chối: {item.rejectionReason}
                            </div>
                          )}
                        </td>
                        <td>{formatVnDate(item.createdAt) || '—'}</td>
                        <td>
                          <span className={st.cls}>{st.label}</span>
                        </td>
                        <td>
                          <div className="apr-row-actions">
                            <button
                              type="button"
                              onClick={() => onOpenDetail(item)}
                              className="apr-btn-xs"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Xem</span>
                            </button>

                            {(isPending || isApproved) && (
                              <button
                                type="button"
                                onClick={() => onOpenEdit(item)}
                                className="apr-btn-xs"
                                title="Chỉnh sửa bản nháp phê duyệt"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Sửa</span>
                              </button>
                            )}

                            {isPending && (
                              <>
                                <button
                                  type="button"
                                  disabled={processingId === item.id}
                                  onClick={() => onApprove(item)}
                                  className="apr-btn-xs apr-btn-xs--approve"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>{processingId === item.id ? 'Đang duyệt...' : 'Duyệt'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenReject(item)}
                                  className="apr-btn-xs apr-btn-xs--reject"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Từ chối</span>
                                </button>
                              </>
                            )}

                            {isApproved && (
                              <button
                                type="button"
                                onClick={() => onOpenSendEmail(item)}
                                className="apr-btn-xs apr-btn-xs--email"
                              >
                                <Send className="w-3.5 h-3.5" />
                                <span>Gửi Email</span>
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
              Trang {approvalPage} / {approvalTotalPages} • Tổng {totalApprovals} yêu cầu
            </span>
            <div className="apr-page-btns">
              <button
                type="button"
                disabled={approvalPage <= 1}
                onClick={() => onChangeApprovalPage(approvalPage - 1)}
                className="apr-page-btn"
              >
                Trang trước
              </button>
              <button
                type="button"
                disabled={approvalPage >= approvalTotalPages}
                onClick={() => onChangeApprovalPage(approvalPage + 1)}
                className="apr-page-btn"
              >
                Trang sau
              </button>
            </div>
          </div>
        </div>

      {/* Modal xem chi tiết phê duyệt */}
      <Modal
        isOpen={!!detailTarget}
        onClose={onCloseDetail}
        title={detailTarget?.title || 'Chi tiết yêu cầu phê duyệt'}
        subtitle={
          detailTarget
            ? `Loại: ${getApprovalTypeLabel(detailTarget.approvalType)} • Ngày tạo: ${formatVnDate(detailTarget.createdAt)}`
            : undefined
        }
      >
        <div className="apr-modal-form">
          <div className="apr-detail-box">
            {detailTarget?.content || 'Không có nội dung chi tiết đính kèm.'}
          </div>
          {detailTarget?.rejectionReason && (
            <div className="text-xs text-rose-600 font-medium">
              Lý do từ chối: {detailTarget.rejectionReason}
            </div>
          )}
          <div className="apr-modal-footer">
            <Button variant="secondary" onClick={onCloseDetail}>
              Đóng
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal chỉnh sửa bản nháp phê duyệt */}
      <Modal
        isOpen={!!editTarget}
        onClose={onCloseEdit}
        title="Chỉnh sửa bản nháp yêu cầu phê duyệt"
        subtitle={
          editTarget?.status === 'APPROVED'
            ? 'Lưu ý: Chỉnh sửa nội dung sau khi duyệt sẽ tự động chuyển trạng thái về Chờ phê duyệt lại.'
            : editTarget?.title
        }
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
          <div>
            <label className="apr-field-label">Nội dung chi tiết</label>
            <textarea
              rows={5}
              value={editForm.content}
              onChange={(e) => onChangeEditForm({ ...editForm, content: e.target.value })}
              className="apr-textarea"
            />
          </div>
          <div className="apr-modal-footer">
            <Button variant="secondary" onClick={onCloseEdit}>
              Hủy bỏ
            </Button>
            <Button type="submit" variant="primary" isLoading={isUpdatingApproval}>
              {isUpdatingApproval ? 'Đang lưu...' : 'Lưu thay đổi'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal nhập lý do từ chối */}
      <Modal
        isOpen={!!rejectTarget}
        onClose={onCloseReject}
        title="Từ chối yêu cầu phê duyệt"
        subtitle={rejectTarget?.title}
      >
        <form onSubmit={onSubmitReject} className="apr-modal-form">
          <div>
            <label className="apr-field-label">Lý do từ chối *</label>
            <textarea
              rows={4}
              required
              placeholder="Nhập rõ lý do cần điều chỉnh để bộ phận liên quan xử lý..."
              value={rejectionReason}
              onChange={(e) => onChangeRejectionReason(e.target.value)}
              className="apr-textarea"
            />
          </div>
          <div className="apr-modal-footer">
            <Button variant="secondary" onClick={onCloseReject}>
              Hủy bỏ
            </Button>
            <Button type="submit" variant="danger" isLoading={isRejecting}>
              {isRejecting ? 'Đang xử lý...' : 'Xác nhận từ chối'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal gửi Email thông báo từ yêu cầu đã duyệt */}
      <Modal
        isOpen={!!emailTarget}
        onClose={onCloseSendEmail}
        title="Gửi Email thông báo đã phê duyệt"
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
              onChange={(e) => onChangeEmailForm({ ...emailForm, recipient: e.target.value })}
              className="apr-input"
            />
          </div>
          <div>
            <label className="apr-field-label">Tiêu đề Email</label>
            <input
              type="text"
              value={emailForm.subject}
              onChange={(e) => onChangeEmailForm({ ...emailForm, subject: e.target.value })}
              className="apr-input"
            />
          </div>
          <div>
            <label className="apr-field-label">Nội dung Email</label>
            <textarea
              rows={5}
              value={emailForm.content}
              onChange={(e) => onChangeEmailForm({ ...emailForm, content: e.target.value })}
              className="apr-textarea"
            />
          </div>
          <div className="apr-modal-footer">
            <Button variant="secondary" onClick={onCloseSendEmail}>
              Hủy bỏ
            </Button>
            <Button type="submit" variant="primary" isLoading={isSendingEmail}>
              {isSendingEmail ? 'Đang gửi...' : 'Gửi Email ngay'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
