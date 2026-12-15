// src/components/web/tax-calendar/LegalObligationsSection.tsx
import React from 'react';
import { CalendarCheck2, CheckCircle2, Pencil, Plus } from 'lucide-react';
import { Button, Modal, SkeletonCardList } from '../../common';
import {
  LegalPeriodComputedStatus,
  LegalPeriodStatus,
} from '../../../constants/status.constant';
import { formatVnDate } from '../../../utils/dateVn';
import type {
  CreateLegalObligationPayload,
  LegalObligationPeriodData,
  LegalObligationTypeItem,
  UpdateObligationPeriodPayload,
} from '../../../services/legalService';
import './LegalObligationsSection.css';

const STATUS_UI: Record<string, { label: string; badgeClass: string; cardClass: string }> = {
  [LegalPeriodComputedStatus.OVERDUE]: {
    label: 'Quá hạn',
    badgeClass: 'legal-badge legal-badge--overdue',
    cardClass: 'legal-item legal-item--overdue',
  },
  [LegalPeriodComputedStatus.UPCOMING]: {
    label: 'Sắp đến hạn',
    badgeClass: 'legal-badge legal-badge--upcoming',
    cardClass: 'legal-item legal-item--upcoming',
  },
  [LegalPeriodComputedStatus.COMPLETED]: {
    label: 'Đã hoàn thành',
    badgeClass: 'legal-badge legal-badge--completed',
    cardClass: 'legal-item legal-item--completed',
  },
  [LegalPeriodComputedStatus.IN_PROGRESS]: {
    label: 'Đang thực hiện',
    badgeClass: 'legal-badge legal-badge--upcoming',
    cardClass: 'legal-item',
  },
  [LegalPeriodComputedStatus.NEEDS_VERIFICATION]: {
    label: 'Cần xác minh',
    badgeClass: 'legal-badge legal-badge--upcoming',
    cardClass: 'legal-item',
  },
  [LegalPeriodComputedStatus.NOT_APPLICABLE]: {
    label: 'Không áp dụng',
    badgeClass: 'legal-badge legal-badge--pending',
    cardClass: 'legal-item',
  },
  [LegalPeriodComputedStatus.PENDING]: {
    label: 'Chưa đến hạn',
    badgeClass: 'legal-badge legal-badge--pending',
    cardClass: 'legal-item',
  },
};

interface LegalObligationsSectionProps {
  viewMonth: number;
  viewYear: number;
  periods: LegalObligationPeriodData[];
  obligationTypes: LegalObligationTypeItem[];
  filterStatus: string;
  onChangeFilterStatus: (status: string) => void;
  isLoading: boolean;
  isSubmitting: boolean;
  showCreateModal: boolean;
  onOpenCreateModal: () => void;
  onCloseCreateModal: () => void;
  createForm: CreateLegalObligationPayload;
  onChangeCreateForm: (next: CreateLegalObligationPayload) => void;
  onSubmitCreate: (e: React.FormEvent) => void;
  onCompletePeriod: (periodId: number) => void;
  editingPeriod: LegalObligationPeriodData | null;
  editPeriodForm: UpdateObligationPeriodPayload;
  onOpenEditPeriod: (period: LegalObligationPeriodData) => void;
  onCloseEditPeriod: () => void;
  onChangeEditPeriodForm: (next: UpdateObligationPeriodPayload) => void;
  onSubmitEditPeriod: (e: React.FormEvent) => void;
}

export const LegalObligationsSection: React.FC<LegalObligationsSectionProps> = ({
  viewMonth,
  viewYear,
  periods,
  obligationTypes,
  filterStatus,
  onChangeFilterStatus,
  isLoading,
  isSubmitting,
  showCreateModal,
  onOpenCreateModal,
  onCloseCreateModal,
  createForm,
  onChangeCreateForm,
  onSubmitCreate,
  onCompletePeriod,
  editingPeriod,
  editPeriodForm,
  onOpenEditPeriod,
  onCloseEditPeriod,
  onChangeEditPeriodForm,
  onSubmitEditPeriod,
}) => {
  const getRemainingLabel = (p: LegalObligationPeriodData) => {
    if (p.computedStatus === LegalPeriodStatus.COMPLETED) {
      return p.completedDate ? `Xong ngày ${formatVnDate(p.completedDate)}` : 'Đã hoàn thành';
    }
    if (p.daysRemaining < 0) return `Quá hạn ${Math.abs(p.daysRemaining)} ngày`;
    if (p.daysRemaining === 0) return 'Đến hạn hôm nay';
    return `Còn ${p.daysRemaining} ngày`;
  };

  return (
    <section className="legal-card">
      <div className="legal-header">
        <div className="legal-header-left">
          <div className="legal-icon-box">
            <CalendarCheck2 />
          </div>
          <div>
            <h2 className="legal-title">
              Nghĩa vụ pháp lý &amp; Kỳ hạn thực hiện Tháng {viewMonth}/{viewYear}
            </h2>
            <p className="legal-subtitle">
              Dữ liệu đồng bộ từ hệ thống quản lý nghĩa vụ pháp lý (Thuế, BHXH, Báo cáo định kỳ)
            </p>
          </div>
        </div>

        <div className="legal-controls">
          <select
            value={filterStatus}
            onChange={(e) => onChangeFilterStatus(e.target.value)}
            className="legal-select"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="OVERDUE">Quá hạn</option>
            <option value="UPCOMING">Sắp đến hạn</option>
            <option value="PENDING">Chưa đến hạn</option>
            <option value="COMPLETED">Đã hoàn thành</option>
            <option value="IN_PROGRESS">Đang thực hiện</option>
            <option value="NEEDS_VERIFICATION">Cần xác minh</option>
            <option value="NOT_APPLICABLE">Không áp dụng</option>
          </select>

          <Button variant="primary" onClick={onOpenCreateModal}>
            <Plus />
            <span>Thêm nghĩa vụ</span>
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div className="p-4">
          <SkeletonCardList count={4} cols={2} />
        </div>
      ) : periods.length === 0 ? (
        <div className="legal-empty">
          Không có kỳ nghĩa vụ pháp lý nào trong Tháng {viewMonth}/{viewYear}.
        </div>
      ) : (
        <div className="legal-list">
          {periods.map((item) => {
            const ui = STATUS_UI[item.computedStatus] || STATUS_UI.PENDING;
            return (
              <div key={item.id} className={ui.cardClass}>
                <div className="legal-item-top">
                  <div>
                    <h3 className="legal-item-name">{item.obligation.obligationName}</h3>
                    <p className="legal-item-type">
                      {item.periodName}
                      {item.obligation.obligationType?.typeName
                        ? ` • ${item.obligation.obligationType.typeName}`
                        : ''}
                    </p>
                    {item.note && <p className="legal-item-note">Ghi chú: {item.note}</p>}
                  </div>
                  <span className={ui.badgeClass}>{ui.label}</span>
                </div>

                <div className="legal-item-bottom">
                  <div className="legal-item-meta">
                    <span className="legal-item-due">Hạn chót: {formatVnDate(item.dueDate)}</span>
                    <span>{getRemainingLabel(item)}</span>
                  </div>

                  {item.computedStatus !== LegalPeriodStatus.COMPLETED && (
                    <div className="legal-item-actions">
                      <Button
                        variant="ghost"
                        disabled={isSubmitting}
                        onClick={() => onOpenEditPeriod(item)}
                      >
                        <Pencil />
                        <span>Cập nhật</span>
                      </Button>
                      <Button
                        variant="secondary"
                        isLoading={isSubmitting}
                        onClick={() => onCompletePeriod(item.id)}
                      >
                        <CheckCircle2 />
                        <span>Hoàn thành</span>
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={showCreateModal}
        onClose={onCloseCreateModal}
        title="Thêm nghĩa vụ pháp lý mới"
        subtitle="Tạo nghĩa vụ theo dõi định kỳ kèm kỳ hạn đầu tiên"
      >
        <form onSubmit={onSubmitCreate} className="legal-form">
          <div className="legal-field">
            <label className="legal-label">Tên nghĩa vụ pháp lý *</label>
            <input
              type="text"
              required
              value={createForm.obligationName}
              onChange={(e) =>
                onChangeCreateForm({ ...createForm, obligationName: e.target.value })
              }
              placeholder="Ví dụ: Nộp tiền BHXH định kỳ tháng"
              className="legal-input"
            />
          </div>

          <div className="legal-field-row">
            <div className="legal-field">
              <label className="legal-label">Loại nghĩa vụ</label>
              <select
                value={createForm.obligationTypeId || ''}
                onChange={(e) =>
                  onChangeCreateForm({
                    ...createForm,
                    obligationTypeId: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
                className="legal-input"
              >
                <option value="">-- Chọn loại --</option>
                {obligationTypes.map((t) => (
                  <option key={String(t.id)} value={String(t.id)}>
                    {t.typeName}
                  </option>
                ))}
              </select>
            </div>

            <div className="legal-field">
              <label className="legal-label">Tần suất</label>
              <select
                value={createForm.frequencyType || 'MONTHLY'}
                onChange={(e) =>
                  onChangeCreateForm({ ...createForm, frequencyType: e.target.value })
                }
                className="legal-input"
              >
                <option value="MONTHLY">Hàng tháng</option>
                <option value="QUARTERLY">Hàng quý</option>
                <option value="YEARLY">Hàng năm</option>
              </select>
            </div>
          </div>

          <div className="legal-field-row">
            <div className="legal-field">
              <label className="legal-label">Tên kỳ thực hiện</label>
              <input
                type="text"
                value={createForm.periodName || ''}
                onChange={(e) =>
                  onChangeCreateForm({ ...createForm, periodName: e.target.value })
                }
                placeholder={`Tháng ${viewMonth}/${viewYear}`}
                className="legal-input"
              />
            </div>

            <div className="legal-field">
              <label className="legal-label">Hạn hoàn thành</label>
              <input
                type="date"
                value={createForm.dueDate || ''}
                onChange={(e) =>
                  onChangeCreateForm({ ...createForm, dueDate: e.target.value })
                }
                className="legal-input"
              />
            </div>
          </div>

          <div className="legal-field">
            <label className="legal-label">Ghi chú / Căn cứ pháp lý</label>
            <input
              type="text"
              value={createForm.legalBasis || ''}
              onChange={(e) =>
                onChangeCreateForm({ ...createForm, legalBasis: e.target.value })
              }
              placeholder="Ví dụ: Thông tư 80/2021/TT-BTC"
              className="legal-input"
            />
          </div>

          <div className="legal-form-actions">
            <Button variant="ghost" onClick={onCloseCreateModal}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              Lưu nghĩa vụ
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(editingPeriod)}
        onClose={onCloseEditPeriod}
        title="Cập nhật kỳ nghĩa vụ pháp lý"
        subtitle={editingPeriod?.obligation.obligationName}
      >
        <form onSubmit={onSubmitEditPeriod} className="legal-form">
          <div className="legal-field-row">
            <div className="legal-field">
              <label className="legal-label">Tên kỳ thực hiện</label>
              <input
                type="text"
                required
                value={editPeriodForm.periodName || ''}
                onChange={(e) =>
                  onChangeEditPeriodForm({ ...editPeriodForm, periodName: e.target.value })
                }
                className="legal-input"
              />
            </div>

            <div className="legal-field">
              <label className="legal-label">Hạn hoàn thành</label>
              <input
                type="date"
                required
                value={editPeriodForm.dueDate || ''}
                onChange={(e) =>
                  onChangeEditPeriodForm({ ...editPeriodForm, dueDate: e.target.value })
                }
                className="legal-input"
              />
            </div>
          </div>

          <div className="legal-field">
            <label className="legal-label">Trạng thái xử lý</label>
            <select
              value={editPeriodForm.status || 'PENDING'}
              onChange={(e) =>
                onChangeEditPeriodForm({
                  ...editPeriodForm,
                  status: e.target.value as UpdateObligationPeriodPayload['status'],
                })
              }
              className="legal-input"
            >
              <option value="PENDING">Chờ thực hiện</option>
              <option value="IN_PROGRESS">Đang thực hiện</option>
              <option value="NOT_APPLICABLE">Không áp dụng</option>
            </select>
          </div>

          <div className="legal-field">
            <label className="legal-label">Ghi chú tiến độ</label>
            <input
              type="text"
              value={editPeriodForm.note || ''}
              onChange={(e) =>
                onChangeEditPeriodForm({ ...editPeriodForm, note: e.target.value })
              }
              placeholder="Ví dụ: Đã chuẩn bị hồ sơ, chờ ký duyệt"
              className="legal-input"
            />
          </div>

          <div className="legal-form-actions">
            <Button variant="ghost" onClick={onCloseEditPeriod}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              Lưu thay đổi
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
};