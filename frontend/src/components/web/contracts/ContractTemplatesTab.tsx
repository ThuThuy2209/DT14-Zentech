// src/components/web/contracts/ContractTemplatesTab.tsx
import React from 'react';
import { Eye, FileText, Plus } from 'lucide-react';
import { Button, SkeletonCardList } from '../../common';
import type { ContractTemplateItem } from '../../../services/contractService';
import { stripHtmlToPreviewText } from './contractDocumentHelpers';

interface ContractTemplatesTabProps {
  templates: ContractTemplateItem[];
  isLoading: boolean;
  onCreateTemplate: () => void;
  onPreviewTemplate: (template: ContractTemplateItem) => void;
  onUseTemplate: (template: ContractTemplateItem) => void;
}

export const ContractTemplatesTab: React.FC<ContractTemplatesTabProps> = ({
  templates,
  isLoading,
  onCreateTemplate,
  onPreviewTemplate,
  onUseTemplate,
}) => {
  if (isLoading && templates.length === 0) {
    return (
      <div className="p-4">
        <SkeletonCardList count={2} cols={2} />
      </div>
    );
  }

  if (templates.length === 0) {
    return (
      <div className="ctr-empty-cell">
        <FileText className="w-9 h-9 mx-auto text-slate-300 mb-2" />
        <p className="text-sm font-semibold text-slate-600 mb-3">
          Chưa có mẫu hợp đồng nào trong hệ thống.
        </p>
        <Button variant="primary" onClick={onCreateTemplate}>
          <Plus className="w-4 h-4" />
          <span>Tạo mẫu mới</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="ctr-tpl-grid">
      {templates.map((tpl) => {
        const latestVer = tpl.versions?.[0];
        const previewText = stripHtmlToPreviewText(latestVer?.content || '', 260);
        return (
          <div key={tpl.id} className="ctr-tpl-card">
            <div>
              <div className="ctr-tpl-head">
                <h3 className="ctr-tpl-name">{tpl.templateName}</h3>
                {latestVer && (
                  <span className="ctr-badge ctr-badge--green">
                    v{latestVer.versionNumber}
                  </span>
                )}
              </div>
              {tpl.description && <p className="ctr-tpl-desc">{tpl.description}</p>}
            </div>

            {previewText && (
              <div className="ctr-tpl-snippet">{previewText}</div>
            )}

            <div className="ctr-tpl-foot">
              <Button variant="secondary" onClick={() => onPreviewTemplate(tpl)}>
                <Eye className="w-3.5 h-3.5" />
                <span>Xem mẫu</span>
              </Button>
              {latestVer && (
                <Button variant="primary" onClick={() => onUseTemplate(tpl)}>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Dùng mẫu này</span>
                </Button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
