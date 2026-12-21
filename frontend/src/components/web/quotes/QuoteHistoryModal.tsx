// src/components/web/quotes/QuoteHistoryModal.tsx
import React from 'react';
import { Clock, User } from 'lucide-react';
import { Button, LoadingState, Modal } from '../../common';
import type { QuotationItem, QuoteHistoryEntry } from '../../../services/quoteService';
import { formatVnDateTime } from '../../../utils/dateVn';
import { formatHistoryDescription, getHistoryActionMeta } from './quoteHelpers';

interface QuoteHistoryModalProps {
  quote: QuotationItem | null;
  history: QuoteHistoryEntry[];
  isLoading: boolean;
  onClose: () => void;
}

/**
 * Modal xem lịch sử thao tác / chỉnh sửa / đổi trạng thái báo giá (FR-37).
 */
export const QuoteHistoryModal: React.FC<QuoteHistoryModalProps> = ({
  quote,
  history,
  isLoading,
  onClose,
}) => {
  return (
    <Modal
      isOpen={!!quote}
      onClose={onClose}
      title={quote ? `Lịch sử báo giá ${quote.quotationCode}` : 'Lịch sử báo giá'}
      subtitle={
        quote?.customer?.customerName
          ? `Khách hàng: ${quote.customer.customerName}`
          : 'Nhật ký tạo, chỉnh sửa, đổi trạng thái và chuyển đổi hợp đồng.'
      }
      maxWidthClass="max-w-2xl"
    >
      {quote && (
        <div className="qt-history-wrap">
          {isLoading ? (
            <LoadingState message="Đang tải lịch sử báo giá..." />
          ) : history.length === 0 ? (
            <div className="qt-history-empty">
              Chưa có lịch sử thao tác nào được ghi nhận cho báo giá này.
            </div>
          ) : (
            <div className="qt-timeline">
              {history.map((entry) => {
                const actionMeta = getHistoryActionMeta(entry.action);
                const actorName =
                  entry.user?.fullName?.trim() ||
                  entry.user?.username?.trim() ||
                  'Hệ thống';
                return (
                  <div key={entry.id} className="qt-timeline-item">
                    <div className={`qt-timeline-dot qt-timeline-dot--${actionMeta.tone}`} />
                    <div className="qt-timeline-card">
                      <div className="qt-timeline-head">
                        <span className={`qt-badge qt-badge--${actionMeta.tone}`}>
                          {actionMeta.label}
                        </span>
                        <span className="qt-history-time">
                          <Clock className="w-3 h-3" />
                          {formatVnDateTime(entry.createdAt)}
                        </span>
                      </div>
                      <p className="qt-timeline-desc">
                        {formatHistoryDescription(entry.description)}
                      </p>
                      <div className="qt-timeline-actor">
                        <User className="w-3 h-3" />
                        <span>Thực hiện bởi: {actorName}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="qt-form-footer">
            <Button variant="secondary" onClick={onClose}>
              Đóng
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
};
