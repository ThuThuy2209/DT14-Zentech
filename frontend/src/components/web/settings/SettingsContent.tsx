// src/components/web/settings/SettingsContent.tsx
import React from 'react';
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
          <h1 className="st-title">Nhật ký hoạt động</h1>
        </div>
      </div>

      <ActivityLogsTab {...logsTabProps} />
    </div>
  );
};
