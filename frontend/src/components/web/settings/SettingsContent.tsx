// src/components/web/settings/SettingsContent.tsx
import React from 'react';
import { History } from 'lucide-react';
import { ActivityLogsTab, type ActivityLogsTabProps } from './ActivityLogsTab';
import './SettingsContent.css';

interface SettingsContentProps {
  logsTabProps: ActivityLogsTabProps;
}

export const SettingsContent: React.FC<SettingsContentProps> = ({ logsTabProps }) => {
  return (
    <div className="st-page">
      <div className="st-header">
        <div>
          <div className="text-xs font-semibold text-slate-400 mb-1">
            HỆ THỐNG / <span className="text-slate-700">Nhật ký hoạt động</span>
          </div>
          <div className="st-title-row">
            <div className="st-title-icon">
              <History className="w-4 h-4" />
            </div>
            <h1 className="st-title">Nhật ký hoạt động</h1>
          </div>
        </div>
      </div>

      <ActivityLogsTab {...logsTabProps} />
    </div>
  );
};
