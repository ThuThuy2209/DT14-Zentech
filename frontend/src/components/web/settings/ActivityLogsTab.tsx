// src/components/web/settings/ActivityLogsTab.tsx
import React from 'react';
import { Button, SkeletonTableRows } from '../../common';
import type { ActivityLogItem } from '../../../services/activityLogService';
import { formatVnDateTime } from '../../../utils/dateVn';
import {
  ENTITY_TYPE_LABELS,
  formatActivityDescription,
  getActionBadgeClass,
  getActionLabel,
  getEntityLabel,
} from './activityLogLabels';
import './ActivityLogsTab.css';

const ENTITY_FILTER_OPTIONS = Object.entries(ENTITY_TYPE_LABELS);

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
  onRefresh?: () => void;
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
}) => {
  const formatTime = (iso: string) => formatVnDateTime(iso);

  return (
    <div className="logs-card">
      <div className="logs-header">
        <div className="logs-title-group">
          <h3 className="logs-title">Nhật ký hoạt động hệ thống ({total})</h3>
        </div>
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
          {ENTITY_FILTER_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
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

      <div className="opc-table-wrap">
        <table className="opc-table min-w-[760px]">
          <thead>
            <tr>
              <th className="opc-th-center">STT</th>
              <th>Hành động</th>
              <th>Đối tượng</th>
              <th>Mô tả</th>
              <th>Người thực hiện</th>
              <th>Thời gian</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <SkeletonTableRows rows={6} cols={6} />
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={6} className="logs-empty">
                  Chưa có bản ghi nhật ký phù hợp bộ lọc.
                </td>
              </tr>
            ) : (
              logs.map((log, idx) => (
                <tr key={log.id}>
                  <td className="opc-stt" title={`ID hệ thống: #${log.id}`}>
                    #{(page - 1) * 15 + idx + 1}
                  </td>
                  <td>
                    <span className={getActionBadgeClass(log.action)}>
                      {getActionLabel(log.action)}
                    </span>
                  </td>
                  <td className="logs-entity">
                    {getEntityLabel(log.entityType)}
                  </td>
                  <td className="logs-desc">{formatActivityDescription(log.description)}</td>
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
    </div>
  );
};