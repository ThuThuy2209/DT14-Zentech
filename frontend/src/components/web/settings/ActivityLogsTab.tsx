// src/components/web/settings/ActivityLogsTab.tsx
import React from 'react';
import { History, RefreshCw } from 'lucide-react';
import { Button, Modal, SkeletonTableRows } from '../../common';
import type { ActivityLogItem } from '../../../services/activityLogService';
import { formatVnDateTime } from '../../../utils/dateVn';
import './ActivityLogsTab.css';

const ENTITY_TYPE_LABELS: Record<string, string> = {
  APPROVAL_REQUEST: 'Phê duyệt / Tờ khai',
  LEGAL_OBLIGATION: 'Nghĩa vụ pháp lý',
  LEGAL_OBLIGATION_PERIOD: 'Kỳ nghĩa vụ',
  BANK_RECONCILIATION: 'Đối chiếu ngân hàng',
  EXPENSE: 'Chi phí',
  PURCHASE_INVOICE: 'Hóa đơn đầu vào',
  SALES_INVOICE: 'Hóa đơn đầu ra',
};

const getEntityLabel = (entityType: string): string =>
  ENTITY_TYPE_LABELS[entityType] || entityType;

export interface ActivityLogsTabProps {
  logs: ActivityLogItem[];
  isLoading: boolean;
  errorMessage: string | null;
  search: string;
  onChangeSearch: (v: string) => void;
  entityType: string;
  onChangeEntityType: (v: string) => void;
  fromDate: string;
  onChangeFromDate: (v: string) => void;
  toDate: string;
  onChangeToDate: (v: string) => void;
  page: number;
  total: number;
  totalPages: number;
  onChangePage: (p: number) => void;
  onRefresh: () => void;
  selectedLog: ActivityLogItem | null;
  onSelectLog: (id: number) => void;
  onCloseDetail: () => void;
}

export const ActivityLogsTab: React.FC<ActivityLogsTabProps> = ({
  logs,
  isLoading,
  errorMessage,
  search,
  onChangeSearch,
  entityType,
  onChangeEntityType,
  fromDate,
  onChangeFromDate,
  toDate,
  onChangeToDate,
  page,
  total,
  totalPages,
  onChangePage,
  onRefresh,
  selectedLog,
  onSelectLog,
  onCloseDetail,
}) => {
  const formatTime = (iso: string) => formatVnDateTime(iso);

  return (
    <div className="logs-card">
      <div className="logs-header">
        <div className="logs-title-group">
          <div className="logs-icon-box">
            <History />
          </div>
          <div>
            <h3 className="logs-title">Nhật ký hoạt động hệ thống</h3>
            <p className="logs-subtitle">
              Theo dõi lịch sử thao tác duyệt hóa đơn, tờ khai thuế, nghĩa vụ pháp lý và giao dịch ({total} bản ghi)
            </p>
          </div>
        </div>

        <Button variant="secondary" isLoading={isLoading} onClick={onRefresh}>
          <RefreshCw className={isLoading ? 'logs-spin' : ''} />
          <span>Làm mới</span>
        </Button>
      </div>

      <div className="logs-filters">
        <input
          type="text"
          value={search}
          onChange={(e) => onChangeSearch(e.target.value)}
          placeholder="Tìm theo mô tả hoặc hành động..."
          className="logs-input"
        />
        <select
          value={entityType}
          onChange={(e) => onChangeEntityType(e.target.value)}
          className="logs-input"
        >
          <option value="">Tất cả đối tượng</option>
          <option value="APPROVAL_REQUEST">Phê duyệt / Tờ khai</option>
          <option value="LEGAL_OBLIGATION">Nghĩa vụ pháp lý</option>
          <option value="LEGAL_OBLIGATION_PERIOD">Kỳ nghĩa vụ</option>
          <option value="BANK_RECONCILIATION">Đối chiếu ngân hàng</option>
          <option value="EXPENSE">Chi phí</option>
          <option value="PURCHASE_INVOICE">Hóa đơn đầu vào</option>
          <option value="SALES_INVOICE">Hóa đơn đầu ra</option>
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => onChangeFromDate(e.target.value)}
          className="logs-input"
          title="Từ ngày"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => onChangeToDate(e.target.value)}
          className="logs-input"
          title="Đến ngày"
        />
      </div>

      {errorMessage && <div className="logs-error">{errorMessage}</div>}

      <div className="logs-table-wrap">
        <table className="logs-table">
          <thead>
            <tr>
              <th>Hành động</th>
              <th>Đối tượng</th>
              <th>Mô tả</th>
              <th>Người thực hiện</th>
              <th>Thời gian</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <SkeletonTableRows rows={6} cols={5} />
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="logs-empty">
                  Chưa có bản ghi nhật ký phù hợp bộ lọc.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id} onClick={() => onSelectLog(log.id)}>
                  <td>
                    <span className="logs-badge">{log.action}</span>
                  </td>
                  <td className="logs-entity">
                    {getEntityLabel(log.entityType)} #{log.entityId}
                  </td>
                  <td className="logs-desc">{log.description || '—'}</td>
                  <td>{log.user?.fullName || log.user?.username || 'Hệ thống'}</td>
                  <td className="logs-time">{formatTime(log.createdAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="logs-pagination">
        <span>
          Trang {page} / {Math.max(1, totalPages)}
        </span>
        <div className="logs-page-actions">
          <Button
            variant="secondary"
            disabled={page <= 1}
            onClick={() => onChangePage(page - 1)}
          >
            Trước
          </Button>
          <Button
            variant="secondary"
            disabled={page >= totalPages}
            onClick={() => onChangePage(page + 1)}
          >
            Sau
          </Button>
        </div>
      </div>

      <Modal
        isOpen={Boolean(selectedLog)}
        onClose={onCloseDetail}
        title={selectedLog ? `Chi tiết nhật ký #${selectedLog.id}` : ''}
        subtitle={selectedLog ? selectedLog.action : ''}
      >
        {selectedLog && (
          <div className="logs-detail-grid">
            <div className="logs-detail-row">
              <span className="logs-detail-label">Đối tượng:</span>
              <span className="logs-detail-value">
                {getEntityLabel(selectedLog.entityType)} #{selectedLog.entityId}
              </span>
            </div>
            <div className="logs-detail-row">
              <span className="logs-detail-label">Người thực hiện:</span>
              <span className="logs-detail-value">
                {selectedLog.user?.fullName || selectedLog.user?.username || 'Hệ thống'}
              </span>
            </div>
            <div className="logs-detail-row">
              <span className="logs-detail-label">Thời gian:</span>
              <span className="logs-detail-value">{formatTime(selectedLog.createdAt)}</span>
            </div>
            <div className="logs-detail-desc">
              {selectedLog.description || 'Không có mô tả chi tiết.'}
            </div>
            <div className="logs-detail-footer">
              <Button variant="secondary" onClick={onCloseDetail}>
                Đóng
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};