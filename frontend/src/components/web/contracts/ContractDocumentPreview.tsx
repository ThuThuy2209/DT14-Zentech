// src/components/web/contracts/ContractDocumentPreview.tsx
import React, { useMemo, useRef } from 'react';
import { Download, Printer, Save } from 'lucide-react';
import { Button } from '../../common';
import type { ContractTemplateItem } from '../../../services/contractService';
import {
  buildContractDocumentInnerHtml,
  downloadContractHtml,
  fillContractTemplateHtml,
  printContractDocument,
  type ContractRenderContext,
} from './contractDocumentHelpers';

export const STANDARD_SOFTWARE_SOURCE_KEY = 'standard:software-1-18';
export const SAVED_CONTENT_SOURCE_KEY = 'saved:content';

export interface ContractDocumentPreviewProps {
  rawTemplate: string;
  renderContext: ContractRenderContext;
  templates?: ContractTemplateItem[];
  selectedSourceKey?: string;
  onChangeSourceKey?: (key: string) => void;
  showSavedOption?: boolean;
  canApplyToDraft?: boolean;
  isApplyingTemplate?: boolean;
  onApplyToDraft?: (filledPlainText: string, templateVersionId?: number) => void;
  hideExportActions?: boolean;
  maxStageHeightClass?: string;
}

/**
 * Khung văn bản hợp đồng chuẩn A4 vuông vức (border-radius: 0), responsive,
 * hỗ trợ chọn mẫu từ GET /api/v1/contracts/templates, tải về (.html) và in / lưu PDF qua iframe ẩn.
 */
export const ContractDocumentPreview: React.FC<ContractDocumentPreviewProps> = ({
  rawTemplate,
  renderContext,
  templates = [],
  selectedSourceKey,
  onChangeSourceKey,
  showSavedOption = false,
  canApplyToDraft = false,
  isApplyingTemplate = false,
  onApplyToDraft,
  hideExportActions = false,
  maxStageHeightClass = '',
}) => {
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const innerHtml = useMemo(
    () => buildContractDocumentInnerHtml(rawTemplate, renderContext),
    [rawTemplate, renderContext]
  );

  const selectedTemplateVersionId = useMemo(() => {
    if (!selectedSourceKey?.startsWith('tpl:')) return undefined;
    const idNum = Number(selectedSourceKey.slice(4));
    return Number.isFinite(idNum) && idNum > 0 ? idNum : undefined;
  }, [selectedSourceKey]);

  const showToolbar = Boolean(onChangeSourceKey) || !hideExportActions;

  return (
    <div className="ctd-wrap">
      {showToolbar && (
        <div className="ctd-toolbar ctr-no-print">
          {onChangeSourceKey ? (
            <div className="ctd-source-group">
              <label htmlFor="ctd-source-select" className="ctd-source-label">
                Nguồn mẫu hiển thị:
              </label>
              <select
                id="ctd-source-select"
                value={selectedSourceKey}
                onChange={(e) => onChangeSourceKey(e.target.value)}
                className="ctd-source-select"
              >
                {showSavedOption && (
                  <option value={SAVED_CONTENT_SOURCE_KEY}>
                    Nội dung đã lưu trên hệ thống
                  </option>
                )}
                <option value={STANDARD_SOFTWARE_SOURCE_KEY}>
                  Mẫu chuẩn HĐ Phần mềm (Điều 1–18, không Phụ lục)
                </option>
                {templates.map((tpl) => {
                  const latestVer = tpl.versions?.[0];
                  return latestVer ? (
                    <option key={latestVer.id} value={`tpl:${latestVer.id}`}>
                      {tpl.templateName} (v{latestVer.versionNumber})
                    </option>
                  ) : null;
                })}
              </select>
            </div>
          ) : (
            <div />
          )}

          {!hideExportActions && (
            <div className="ctd-toolbar-actions">
              {canApplyToDraft &&
                onApplyToDraft &&
                selectedSourceKey !== SAVED_CONTENT_SOURCE_KEY && (
                  <Button
                    type="button"
                    variant="secondary"
                    isLoading={isApplyingTemplate}
                    onClick={() =>
                      onApplyToDraft(
                        fillContractTemplateHtml(rawTemplate, renderContext),
                        selectedTemplateVersionId
                      )
                    }
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Áp dụng vào HĐ</span>
                  </Button>
                )}
              <Button
                type="button"
                variant="secondary"
                onClick={() => downloadContractHtml(rawTemplate, renderContext)}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải về (.html)</span>
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={() =>
                  printContractDocument(
                    sheetRef.current,
                    renderContext.contract.contractCode || 'Hop-dong'
                  )
                }
              >
                <Printer className="w-3.5 h-3.5" />
                <span>In / Lưu PDF</span>
              </Button>
            </div>
          )}
        </div>
      )}

      <div className={`ctd-stage ${maxStageHeightClass}`.trim()}>
        <div
          ref={sheetRef}
          className="ctd-sheet"
          // Nội dung đã được escapeHtml toàn bộ trong buildContractDocumentInnerHtml
          dangerouslySetInnerHTML={{ __html: innerHtml }}
        />
      </div>
    </div>
  );
};
