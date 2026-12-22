// src/components/web/acceptances/AcceptanceDocumentPreview.tsx
import React, { useMemo, useRef } from 'react';
import { Download, Paperclip, Printer } from 'lucide-react';
import { Button, LoadingState, Modal } from '../../common';
import type { AcceptanceRecordItem, QuotationItem } from '../../../services/quoteService';
import { getActiveTenantInfo } from '../../../utils/tenantContext';
import {
  buildAcceptanceDocumentInnerHtml,
  downloadAcceptanceHtml,
  printAcceptanceDocument,
} from './acceptanceDocumentHelpers';

interface AcceptanceDocumentPreviewProps {
  acceptance: AcceptanceRecordItem | null;
  quotation: QuotationItem | null;
  isLoading: boolean;
  onDownloadEvidence: (docId: number, docName: string) => void;
  onClose: () => void;
}

/**
 * Modal chỉ xem chi tiết Biên bản nghiệm thu phần mềm theo mẫu Phụ lục 03 (khổ A4, không bo góc).
 */
export const AcceptanceDocumentPreview: React.FC<AcceptanceDocumentPreviewProps> = ({
  acceptance,
  quotation,
  isLoading,
  onDownloadEvidence,
  onClose,
}) => {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const company = useMemo(() => getActiveTenantInfo(), []);

  const innerHtml = useMemo(
    () => (acceptance ? buildAcceptanceDocumentInnerHtml(acceptance, company, quotation) : ''),
    [acceptance, company, quotation]
  );

  return (
    <Modal
      isOpen={!!acceptance}
      onClose={onClose}
      title={
        acceptance
          ? `Biên bản nghiệm thu ${acceptance.acceptanceCode}`
          : 'Chi tiết biên bản nghiệm thu'
      }
      subtitle="Bản xem trước khổ A4 theo mẫu Phụ lục 03 — chỉ xem, hỗ trợ tải về và in / lưu PDF."
      maxWidthClass="max-w-4xl"
    >
      {acceptance && (
        <div className="acc-preview-wrap">
          {isLoading ? (
            <LoadingState message="Đang tải chi tiết biên bản nghiệm thu..." />
          ) : (
            <>
              <div className="acc-stage">
                <div
                  ref={sheetRef}
                  className="acc-sheet"
                  // Đã escapeHtml toàn bộ dữ liệu động trong buildAcceptanceDocumentInnerHtml
                  dangerouslySetInnerHTML={{ __html: innerHtml }}
                />
              </div>

              <div className="ctr-modal-footer">
                {acceptance.evidenceDocument && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      onDownloadEvidence(
                        acceptance.evidenceDocument!.id,
                        acceptance.evidenceDocument!.documentName
                      )
                    }
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>Tải minh chứng</span>
                  </Button>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => downloadAcceptanceHtml(acceptance, company, quotation)}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Tải về (.html)</span>
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() =>
                    printAcceptanceDocument(sheetRef.current, acceptance.acceptanceCode)
                  }
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>In / Lưu PDF</span>
                </Button>
                <Button type="button" variant="ghost" onClick={onClose}>
                  Đóng
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
  );
};
