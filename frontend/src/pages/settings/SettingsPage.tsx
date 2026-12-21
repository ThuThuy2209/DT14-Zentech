// src/pages/settings/SettingsPage.tsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  getActivityLogById,
  getActivityLogs,
  type ActivityLogItem,
} from '../../services/activityLogService';
import type { SettingsTab } from './settings.types';
import { SettingsContent } from '../../components/web/settings/SettingsContent';
import { notifyError } from '../../utils/notify';

interface SettingsPageProps {
  initialTab?: SettingsTab;
}

export const SettingsPage: React.FC<SettingsPageProps> = () => {
  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [logsError, setLogsError] = useState<string | null>(null);
  const [logSearch, setLogSearch] = useState('');
  const [logEntityType, setLogEntityType] = useState('');
  const [logFromDate, setLogFromDate] = useState('');
  const [logToDate, setLogToDate] = useState('');
  const [logPage, setLogPage] = useState(1);
  const [totalLogs, setTotalLogs] = useState(0);
  const [totalLogPages, setTotalLogPages] = useState(1);
  const [selectedLog, setSelectedLog] = useState<ActivityLogItem | null>(null);

  const fetchActivityLogs = useCallback(async () => {
    setIsLoadingLogs(true);
    setLogsError(null);

    try {
      const res = await getActivityLogs({
        search: logSearch.trim() || undefined,
        entityType: logEntityType || undefined,
        fromDate: logFromDate || undefined,
        toDate: logToDate || undefined,
        page: logPage,
        limit: 15,
      });

      if (res.success && res.data) {
        setLogs(res.data.items || []);
        setTotalLogs(res.data.total || 0);
        setTotalLogPages(res.data.totalPages || 1);
      } else {
        setLogsError(res.message || 'Không thể tải nhật ký hoạt động');
      }
    } catch {
      setLogsError('Lỗi kết nối máy chủ khi tải nhật ký hoạt động.');
    } finally {
      setIsLoadingLogs(false);
    }
  }, [logSearch, logEntityType, logFromDate, logToDate, logPage]);

  useEffect(() => {
    void fetchActivityLogs();
  }, [fetchActivityLogs]);

  const handleSelectLog = async (id: number) => {
    try {
      const res = await getActivityLogById(id);

      if (res.success && res.data) {
        setSelectedLog(res.data);
      } else {
        void notifyError(res.message || 'Không thể tải chi tiết nhật ký.');
      }
    } catch {
      void notifyError('Lỗi kết nối máy chủ khi tải chi tiết nhật ký.');
    }
  };

  return (
    <SettingsContent
      logsTabProps={{
        logs,
        isLoading: isLoadingLogs,
        errorMessage: logsError,
        search: logSearch,
        onChangeSearch: (v) => {
          setLogSearch(v);
          setLogPage(1);
        },
        entityType: logEntityType,
        onChangeEntityType: (v) => {
          setLogEntityType(v);
          setLogPage(1);
        },
        fromDate: logFromDate,
        onChangeFromDate: (v) => {
          setLogFromDate(v);
          setLogPage(1);
        },
        toDate: logToDate,
        onChangeToDate: (v) => {
          setLogToDate(v);
          setLogPage(1);
        },
        page: logPage,
        total: totalLogs,
        totalPages: totalLogPages,
        onChangePage: setLogPage,
        onRefresh: () => void fetchActivityLogs(),
        selectedLog,
        onSelectLog: (id) => void handleSelectLog(id),
        onCloseDetail: () => setSelectedLog(null),
      }}
    />
  );
};
