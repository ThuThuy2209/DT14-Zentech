import React from 'react';
import { Eye, Search } from 'lucide-react';
import type { ApprovalEmailLogItem } from '../../../services/approvalService';
import type { EmailSendStatusFilter } from '../../../pages/emails/emails.types';
import { formatVnDateTime } from '../../../utils/dateVn';
import { Button, Modal, SkeletonTableRows } from '../../common';

interface EmailSentLogsSectionProps {
  emailLogs: ApprovalEmailLogItem[];
  totalEmailLogs: number;
  emailLogPage: number;
  emailLogTotalPages: number;
  isLoadingLogs: boolean;
  logSearch: string;
  onChangeLogSearch: (value: string) => void;
  sendStatusFilter: EmailSendStatusFilter;
  onChangeSendStatusFilter: (value: EmailSendStatusFilter) => void;
  fromDate: string;
  toDate: string;
  onChangeFromDate: (value: string) => void;
  onChangeToDate: (value: string) => void;
  onChangeEmailLogPage: (page: number) => void;
  selectedLog: ApprovalEmailLogItem | null;
  onSelectLog: (item: ApprovalEmailLogItem) => void;
  onCloseLogDetail: () => void;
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

const getEmailStatusMeta = (status?: string) => {
  switch (status) {
    case 'SENT':
      return { label: 'Đã gửi thành công', cls: 'eml-badge eml-badge--green' };
    case 'FAILED':
      return { label: 'Gửi thất bại', cls: 'eml-badge eml-badge--rose' };
    default:
      return { label: 'Đang chờ gửi', cls: 'eml-badge eml-badge--amber' };
  }
};

export const EmailSentLogsSection: React.FC<EmailSentLogsSectionProps> = ({
  emailLogs,
  totalEmailLogs,
  emailLogPage,
  emailLogTotalPages,
  isLoadingLogs,
  logSearch,
  onChangeLogSearch,
  sendStatusFilter,
  onChangeSendStatusFilter,
  fromDate,
  toDate,
  onChangeFromDate,
  onChangeToDate,
  onChangeEmailLogPage,
  selectedLog,
  onSelectLog,
  onCloseLogDetail,
}) => {
  return (
    <>
      <section className="eml-panel">
        <div className="eml-toolbar">
          <div className="eml-filter-row">
            <div className="eml-search-wrap">
              <Search className="w-4 h-4 text-slate-400 eml-search-icon" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => onChangeLogSearch(e.target.value)}
                placeholder="Tìm theo email người nhận hoặc tiêu đề..."
                className="eml-search-input"
              />
            </div>

            <select
              value={sendStatusFilter}
              onChange={(e) => onChangeSendStatusFilter(e.target.value as EmailSendStatusFilter)}
              className="eml-filter-select"
              aria-label="Lọc theo trạng thái gửi email"
            >
              <option value="ALL">Tất cả trạng thái gửi</option>
              <option value="SENT">Đã gửi thành công</option>
              <option value="PENDING">Đang chờ gửi</option>
              <option value="FAILED">Gửi thất bại</option>
            </select>

            <input
              type="date"
              value={fromDate}
              onChange={(e) => onChangeFromDate(e.target.value)}
              className="eml-filter-date"
              title="Từ ngày"
            />
            <input
              type="date"
              value={toDate}
              onChange={(e) => onChangeToDate(e.target.value)}
              className="eml-filter-date"
              title="Đến ngày"
            />
          </div>
        </div>

        <div className="eml-logs-table-wrap">
          <table className="eml-logs-table">
            <thead>
              <tr>
                <th>STT</th>
                <th>Người nhận</th>
                <th>Tiêu đề Email</th>
                <th>Yêu cầu liên quan</th>
                <th>Trạng thái</th>
                <th>Thời gian gửi</th>
                <th className="text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody>
              {isLoadingLogs ? (
                <SkeletonTableRows rows={5} cols={7} />
              ) : emailLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="eml-logs-empty">
                    Chưa có nhật ký gửi email nào phù hợp.
                  </td>
                </tr>
              ) : (
                emailLogs.map((log, idx) => {
                  const st = getEmailStatusMeta(log.sendStatus);
                  return (
                    <tr key={log.id}>
                      <td
                        className="font-semibold text-slate-700 whitespace-nowrap"
                        title={`ID hệ thống: #${log.id}`}
                      >
                        #{(emailLogPage - 1) * 15 + idx + 1}
                      </td>
                      <td className="font-medium text-slate-900">{log.recipient || '—'}</td>
                      <td>{log.subject || '—'}</td>
                      <td>
                        {log.approvalRequest ? (
                          <span
                            className="eml-badge eml-badge--slate"
                            title={`Yêu cầu #${log.approvalRequest.id}`}
                          >
                            {getApprovalTypeLabel(log.approvalRequest.approvalType)}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <span className={st.cls}>{st.label}</span>
                      </td>
                      <td className="whitespace-nowrap">
                        {formatVnDateTime(log.sentAt || log.createdAt) || '—'}
                      </td>
                      <td className="text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectLog(log)}
                          className="eml-action-btn"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Xem nội dung</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="eml-pagination">
          <span>
            Trang {emailLogPage} / {emailLogTotalPages} • Tổng {totalEmailLogs} bản ghi
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={emailLogPage <= 1 || isLoadingLogs}
              onClick={() => onChangeEmailLogPage(emailLogPage - 1)}
              className="eml-page-btn"
            >
              Trang trước
            </button>
            <button
              type="button"
              disabled={emailLogPage >= emailLogTotalPages || isLoadingLogs}
              onClick={() => onChangeEmailLogPage(emailLogPage + 1)}
              className="eml-page-btn"
            >
              Trang sau
            </button>
          </div>
        </div>
      </section>

      <Modal
        isOpen={!!selectedLog}
        onClose={onCloseLogDetail}
        title={selectedLog?.subject || 'Nội dung Email đã gửi'}
        subtitle={selectedLog ? `Người nhận: ${selectedLog.recipient || '—'}` : undefined}
      >
        <div className="space-y-4">
          <div className="eml-logs-detail-box">
            {selectedLog?.content || 'Không có nội dung văn bản.'}
          </div>
          <div className="eml-modal-foot">
            <Button variant="secondary" onClick={onCloseLogDetail}>
              Đóng
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};
