// src/components/web/tax-calendar/LegalObligationsSection.tsx
import React, { useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  FileCheck2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { Button, Modal, SkeletonCardList } from '../../common';
import {
  LegalPeriodComputedStatus,
  LegalPeriodStatus,
} from '../../../constants/status.constant';
import { formatVnDate } from '../../../utils/dateVn';
import type {
  CreateLegalObligationPayload,
  CreateObligationPeriodPayload,
  LegalObligationData,
  LegalObligationPeriodData,
  LegalObligationTypeItem,
  UpdateLegalObligationPayload,
  UpdateObligationPeriodPayload,
} from '../../../services/legalService';
import type { DocumentItem } from '../../../services/documentService';
import type { CompleteLegalPeriodFormState } from '../../../pages/tax-calendar/TaxCalendarPage';
import './LegalObligationsSection.css';

const STATUS_UI: Record<string, { label: string; badgeClass: string; cardClass: string; rowClass: string }> = {
  [LegalPeriodComputedStatus.OVERDUE]: {
    label: 'Quá hạn',
    badgeClass: 'legal-badge legal-badge--overdue',
    cardClass: 'legal-item legal-item--overdue',
    rowClass: 'legal-period-row legal-period-row--overdue',
  },
  [LegalPeriodComputedStatus.UPCOMING]: {
    label: 'Sắp đến hạn',
    badgeClass: 'legal-badge legal-badge--upcoming',
    cardClass: 'legal-item legal-item--upcoming',
    rowClass: 'legal-period-row legal-period-row--upcoming',
  },
  [LegalPeriodComputedStatus.COMPLETED]: {
    label: 'Đã hoàn thành',
    badgeClass: 'legal-badge legal-badge--completed',
    cardClass: 'legal-item legal-item--completed',
    rowClass: 'legal-period-row legal-period-row--completed',
  },
  [LegalPeriodComputedStatus.IN_PROGRESS]: {
    label: 'Đang thực hiện',
    badgeClass: 'legal-badge legal-badge--upcoming',
    cardClass: 'legal-item',
    rowClass: 'legal-period-row',
  },
  [LegalPeriodComputedStatus.NEEDS_VERIFICATION]: {
    label: 'Cần xác minh',
    badgeClass: 'legal-badge legal-badge--upcoming',
    cardClass: 'legal-item',
    rowClass: 'legal-period-row',
  },
  [LegalPeriodComputedStatus.NOT_APPLICABLE]: {
    label: 'Không áp dụng',
    badgeClass: 'legal-badge legal-badge--neutral',
    cardClass: 'legal-item',
    rowClass: 'legal-period-row',
  },
  [LegalPeriodComputedStatus.PENDING]: {
    label: 'Chưa đến hạn',
    badgeClass: 'legal-badge legal-badge--pending',
    cardClass: 'legal-item',
    rowClass: 'legal-period-row',
  },
};

const APPLICABILITY_UI: Record<string, { label: string; badgeClass: string }> = {
  APPLICABLE: { label: 'Đang áp dụng', badgeClass: 'legal-badge legal-badge--pending' },
  NEEDS_VERIFICATION: { label: 'Cần xác minh', badgeClass: 'legal-badge legal-badge--upcoming' },
  NOT_APPLICABLE: { label: 'Không áp dụng', badgeClass: 'legal-badge legal-badge--neutral' },
};

const FREQUENCY_LABEL: Record<string, string> = {
  DAILY: 'Hàng ngày',
  WEEKLY: 'Hàng tuần',
  MONTHLY: 'Hàng tháng',
  QUARTERLY: 'Hàng quý',
  SEMI_ANNUAL: '6 tháng/lần',
  SEMI_ANNUALLY: '6 tháng/lần',
  BIANNUAL: '6 tháng/lần',
  BIANNUALLY: '6 tháng/lần',
  YEARLY: 'Hàng năm',
  ANNUAL: 'Hàng năm',
  ANNUALLY: 'Hàng năm',
  PERIODIC: 'Định kỳ',
  EVERY_SECOND: 'Định kỳ 2 kỳ/lần',
  ONE_TIME: 'Một lần',
  EVENT_BASED: 'Theo sự kiện',
};

const getFrequencyLabel = (value?: string | null): string => {
  if (!value) return '';
  const key = value.trim().toUpperCase();
  return FREQUENCY_LABEL[key] || value;
};

const isSafeHttpUrl = (url?: string | null): boolean => {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
};

const PAGE_SIZE = 5;

interface LegalObligationsSectionProps {
  viewMonth: number;
  viewYear: number;
  obligations: LegalObligationData[];
  obligationTypes: LegalObligationTypeItem[];
  filterApplicability: string;
  onChangeFilterApplicability: (applicability: string) => void;
  filterTracking: string;
  onChangeFilterTracking: (tracking: string) => void;
  onOpenTaxDeclaration?: () => void;
  isLoading: boolean;
  isSubmitting: boolean;
  documents: DocumentItem[];
  documentsLoading: boolean;
  showCreateModal: boolean;
  onOpenCreateModal: () => void;
  onCloseCreateModal: () => void;
  createForm: CreateLegalObligationPayload;
  onChangeCreateForm: (next: CreateLegalObligationPayload) => void;
  autoGenerateYearPeriods: boolean;
  onChangeAutoGenerateYearPeriods: (next: boolean) => void;
  onSubmitCreate: (e: React.FormEvent) => void;
  editingObligation: LegalObligationData | null;
  editObligationForm: UpdateLegalObligationPayload;
  onOpenEditObligation: (obligation: LegalObligationData) => void;
  onCloseEditObligation: () => void;
  onChangeEditObligationForm: (next: UpdateLegalObligationPayload) => void;
  onSubmitEditObligation: (e: React.FormEvent) => void;
  addingPeriodForObligation: LegalObligationData | null;
  addPeriodForm: CreateObligationPeriodPayload;
  onOpenAddPeriod: (obligation: LegalObligationData) => void;
  onCloseAddPeriod: () => void;
  onChangeAddPeriodForm: (next: CreateObligationPeriodPayload) => void;
  onSubmitAddPeriod: (e: React.FormEvent) => void;
  editingPeriod: LegalObligationPeriodData | null;
  editPeriodForm: UpdateObligationPeriodPayload;
  onOpenEditPeriod: (period: LegalObligationPeriodData) => void;
  onCloseEditPeriod: () => void;
  onChangeEditPeriodForm: (next: UpdateObligationPeriodPayload) => void;
  onSubmitEditPeriod: (e: React.FormEvent) => void;
  completingPeriod: LegalObligationPeriodData | null;
  completePeriodForm: CompleteLegalPeriodFormState;
  onOpenCompletePeriod: (period: LegalObligationPeriodData) => void;
  onCloseCompletePeriod: () => void;
  onChangeCompletePeriodForm: (next: CompleteLegalPeriodFormState) => void;
  onSubmitCompletePeriod: (e: React.FormEvent) => void;
  onDeleteObligation: (obligation: LegalObligationData) => void;
  onDeletePeriod: (period: LegalObligationPeriodData) => void;
}

export const LegalObligationsSection: React.FC<LegalObligationsSectionProps> = ({
  viewMonth,
  viewYear,
  obligations,
  obligationTypes,
  filterApplicability,
  onChangeFilterApplicability,
  filterTracking,
  onChangeFilterTracking,
  onOpenTaxDeclaration,
  isLoading,
  isSubmitting,
  documents,
  documentsLoading,
  showCreateModal,
  onOpenCreateModal,
  onCloseCreateModal,
  createForm,
  onChangeCreateForm,
  autoGenerateYearPeriods,
  onChangeAutoGenerateYearPeriods,
  onSubmitCreate,
  editingObligation,
  editObligationForm,
  onOpenEditObligation,
  onCloseEditObligation,
  onChangeEditObligationForm,
  onSubmitEditObligation,
  addingPeriodForObligation,
  addPeriodForm,
  onOpenAddPeriod,
  onCloseAddPeriod,
  onChangeAddPeriodForm,
  onSubmitAddPeriod,
  editingPeriod,
  editPeriodForm,
  onOpenEditPeriod,
  onCloseEditPeriod,
  onChangeEditPeriodForm,
  onSubmitEditPeriod,
  completingPeriod,
  completePeriodForm,
  onOpenCompletePeriod,
  onCloseCompletePeriod,
  onChangeCompletePeriodForm,
  onSubmitCompletePeriod,
  onDeleteObligation,
  onDeletePeriod,
}) => {
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});
  const [currentPage, setCurrentPage] = useState<number>(1);

  const totalPages = Math.max(1, Math.ceil(obligations.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedObligations = obligations.slice(startIndex, startIndex + PAGE_SIZE);

  const toggleExpanded = (id: number) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };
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
          <h2 className="legal-title">Danh mục pháp lý</h2>
        </div>

        <div className="legal-controls">
          <select
            value={filterTracking}
            onChange={(e) => {
              onChangeFilterTracking(e.target.value);
              setCurrentPage(1);
            }}
            className="legal-select"
            aria-label="Lọc trạng thái theo dõi"
          >
            <option value="">Tất cả theo dõi</option>
            <option value="ACTIVE">Đang theo dõi</option>
            <option value="INACTIVE">Ngừng theo dõi</option>
          </select>

          <select
            value={filterApplicability}
            onChange={(e) => {
              onChangeFilterApplicability(e.target.value);
              setCurrentPage(1);
            }}
            className="legal-select"
            aria-label="Lọc tính áp dụng"
          >
            <option value="">Tất cả tính áp dụng</option>
            <option value="APPLICABLE">Đang áp dụng</option>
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
      ) : obligations.length === 0 ? (
        <div className="legal-empty">
          Chưa có nghĩa vụ pháp lý nào phù hợp bộ lọc. Bấm <strong>Thêm nghĩa vụ</strong> để tạo mới.
        </div>
      ) : (
        <>
          <div className="legal-registry-list">
            {paginatedObligations.map((ob) => {
            const appUi = APPLICABILITY_UI[ob.applicability || 'APPLICABLE'] || APPLICABILITY_UI.APPLICABLE;
            const obPeriods = ob.periods || [];
            const isInactive = ob.status === 'INACTIVE';
            const isExpanded = Boolean(expandedIds[ob.id]);

            return (
              <div
                key={ob.id}
                className={`legal-registry-card ${isInactive ? 'legal-registry-card--inactive' : ''}`}
              >
                <div className={`legal-registry-head ${isExpanded ? 'legal-registry-head--expanded' : ''}`}>
                  <div className="legal-registry-info">
                    <div className="legal-registry-title-row">
                      <h3 className="legal-item-name">{ob.obligationName}</h3>
                      <span className={appUi.badgeClass}>{appUi.label}</span>
                      {isInactive && (
                        <span className="legal-badge legal-badge--neutral">Ngừng theo dõi</span>
                      )}
                    </div>

                    <div className="legal-registry-meta">
                      {ob.obligationType?.typeName && <span>{ob.obligationType.typeName}</span>}
                      {ob.frequencyType && (
                        <span>
                          • {getFrequencyLabel(ob.frequencyType)}
                        </span>
                      )}
                      <span>• {obPeriods.length} kỳ thực hiện</span>
                      {ob.legalBasis && <span>• Căn cứ: {ob.legalBasis}</span>}
                    </div>
                  </div>

                  <div className="legal-registry-actions">
                    <Button
                      variant="ghost"
                      onClick={() => toggleExpanded(ob.id)}
                    >
                      {isExpanded ? <ChevronUp /> : <ChevronDown />}
                      <span>
                        {isExpanded
                          ? 'Thu gọn'
                          : obPeriods.length > 0
                            ? `Xem ${obPeriods.length} kỳ`
                            : 'Chi tiết'}
                      </span>
                    </Button>
                    {onOpenTaxDeclaration && /gtgt/i.test(ob.obligationName) && (
                      <Button variant="ghost" onClick={onOpenTaxDeclaration}>
                        <span>Mở tờ khai</span>
                      </Button>
                    )}
                    <Button
                      variant="ghost"
                      disabled={isSubmitting}
                      onClick={() => onOpenEditObligation(ob)}
                    >
                      <Pencil />
                      <span>Sửa</span>
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={isSubmitting}
                      onClick={() => onOpenAddPeriod(ob)}
                    >
                      <CalendarPlus />
                      <span>Thêm kỳ</span>
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={isSubmitting}
                      className="legal-btn-danger-ghost"
                      onClick={() => onDeleteObligation(ob)}
                    >
                      <Trash2 />
                      <span>Xóa</span>
                    </Button>
                  </div>
                </div>

                {isExpanded && (
                  <>
                    {(ob.description || ob.sourceUrl) && (
                      <div className="legal-registry-details">
                        {ob.description && <p className="legal-registry-desc">{ob.description}</p>}
                        {ob.sourceUrl &&
                          (isSafeHttpUrl(ob.sourceUrl) ? (
                            <a
                              href={ob.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="legal-source-link"
                            >
                              <ExternalLink className="w-3 h-3 inline mr-1" />
                              {ob.sourceUrl}
                            </a>
                          ) : (
                            <span className="legal-item-note">Nguồn: {ob.sourceUrl}</span>
                          ))}
                      </div>
                    )}

                    {obPeriods.length === 0 ? (
                      <div className="legal-registry-empty-periods">
                        Chưa có kỳ thực hiện nào. Bấm &quot;Thêm kỳ&quot; để lên lịch nhắc hạn.
                      </div>
                    ) : (
                      <div className="legal-registry-periods">
                        {obPeriods.map((p) => {
                          const ui = STATUS_UI[p.computedStatus] || STATUS_UI.PENDING;
                          // Gắn lại thông tin nghĩa vụ cha vì GET /legal-obligations không nhúng ngược period.obligation
                          const normalizedPeriod: LegalObligationPeriodData = {
                            ...p,
                            obligation: p.obligation || ob,
                          };
                          return (
                            <div key={p.id} className={ui.rowClass}>
                              <div className="legal-period-info">
                                <div className="legal-period-title">
                                  <span>{p.periodName}</span>
                                  <span className={ui.badgeClass}>{ui.label}</span>
                                </div>
                                <p className="legal-period-sub">
                                  {p.startDate ? `Bắt đầu: ${formatVnDate(p.startDate)} • ` : ''}
                                  Hạn chót: <strong>{formatVnDate(p.dueDate)}</strong> •{' '}
                                  {getRemainingLabel(normalizedPeriod)}
                                </p>
                                {p.note && <p className="legal-item-note">Ghi chú: {p.note}</p>}
                                {p.evidenceDocument?.documentName && (
                                  <p className="legal-evidence-tag">
                                    <FileCheck2 className="w-3 h-3 inline mr-1" />
                                    Chứng từ: {p.evidenceDocument.documentName}
                                  </p>
                                )}
                              </div>

                              <div className="legal-item-actions">
                                {p.computedStatus !== LegalPeriodStatus.COMPLETED && (
                                  <>
                                    <Button
                                      variant="ghost"
                                      disabled={isSubmitting}
                                      onClick={() => onOpenEditPeriod(normalizedPeriod)}
                                    >
                                      <Pencil />
                                      <span>Cập nhật</span>
                                    </Button>
                                    <Button
                                      variant="secondary"
                                      disabled={isSubmitting}
                                      onClick={() => onOpenCompletePeriod(normalizedPeriod)}
                                    >
                                      <CheckCircle2 />
                                      <span>Hoàn thành</span>
                                    </Button>
                                  </>
                                )}
                                <Button
                                  variant="ghost"
                                  disabled={isSubmitting}
                                  className="legal-btn-danger-ghost"
                                  onClick={() => onDeletePeriod(normalizedPeriod)}
                                >
                                  <Trash2 />
                                  <span>Xóa</span>
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            );
          })}
          </div>

          {totalPages > 1 && (
            <div className="legal-pagination">
              <span>
                Hiển thị {startIndex + 1}–{Math.min(startIndex + PAGE_SIZE, obligations.length)} / {obligations.length} nghĩa vụ
              </span>

              <div className="legal-pagination-controls">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage(safePage - 1)}
                  className="legal-page-btn"
                  aria-label="Trang trước"
                >
                  <ChevronLeft />
                  <span>Trước</span>
                </button>

                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    className={`legal-page-btn ${pageNum === safePage ? 'legal-page-btn--active' : ''}`}
                    aria-current={pageNum === safePage ? 'page' : undefined}
                  >
                    {pageNum}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage(safePage + 1)}
                  className="legal-page-btn"
                  aria-label="Trang sau"
                >
                  <span>Sau</span>
                  <ChevronRight />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Modal 1: Tạo nghĩa vụ pháp lý mới (mở đầy đủ thông tin + tùy chọn tự sinh kỳ) */}
      {(() => {
        const freq = createForm.frequencyType || 'MONTHLY';
        const supportsAutoGenerate = freq === 'MONTHLY' || freq === 'QUARTERLY';
        const willAutoGenerate = supportsAutoGenerate && autoGenerateYearPeriods;
        const dueParts = createForm.dueDate ? createForm.dueDate.split('-') : [];
        const previewYear = dueParts[0] || String(viewYear);
        const previewDay = dueParts[2] ? Number(dueParts[2]) : null;
        const submitLabel = willAutoGenerate
          ? freq === 'MONTHLY'
            ? 'Lưu & tạo 12 kỳ'
            : 'Lưu & tạo 4 kỳ'
          : 'Lưu nghĩa vụ';

        return (
          <Modal
            isOpen={showCreateModal}
            onClose={onCloseCreateModal}
            title="Thêm nghĩa vụ pháp lý mới"
            subtitle="Các mục có dấu * đỏ là bắt buộc nhập"
            maxWidthClass="max-w-2xl"
          >
            <form onSubmit={onSubmitCreate} className="legal-form">
              <div className="legal-field">
                <label className="legal-label">
                  Tên nghĩa vụ pháp lý
                  <span className="legal-required">*</span>
                </label>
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
                  <label className="legal-label">Tần suất hoạt động</label>
                  <select
                    value={freq}
                    onChange={(e) =>
                      onChangeCreateForm({ ...createForm, frequencyType: e.target.value })
                    }
                    className="legal-input"
                  >
                    <option value="MONTHLY">Hàng tháng</option>
                    <option value="QUARTERLY">Hàng quý</option>
                    <option value="YEARLY">Hàng năm</option>
                    <option value="EVENT_BASED">Theo sự kiện</option>
                  </select>
                </div>
              </div>

              <div className="legal-field-row">
                <div className="legal-field">
                  <label className="legal-label">Tính áp dụng</label>
                  <select
                    value={createForm.applicability || 'APPLICABLE'}
                    onChange={(e) =>
                      onChangeCreateForm({
                        ...createForm,
                        applicability: e.target.value as CreateLegalObligationPayload['applicability'],
                      })
                    }
                    className="legal-input"
                  >
                    <option value="APPLICABLE">Đang áp dụng</option>
                    <option value="NEEDS_VERIFICATION">Cần xác minh</option>
                    <option value="NOT_APPLICABLE">Không áp dụng</option>
                  </select>
                </div>

                <div className="legal-field">
                  <label className="legal-label">Căn cứ pháp lý</label>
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
              </div>

              <div className="legal-field">
                <label className="legal-label">Mô tả chi tiết</label>
                <textarea
                  value={createForm.description || ''}
                  onChange={(e) =>
                    onChangeCreateForm({ ...createForm, description: e.target.value })
                  }
                  placeholder="Mô tả phạm vi áp dụng, hồ sơ cần chuẩn bị..."
                  className="legal-textarea"
                />
              </div>

              <div className="legal-field">
                <label className="legal-label">Đường dẫn văn bản nguồn (URL)</label>
                <input
                  type="url"
                  value={createForm.sourceUrl || ''}
                  onChange={(e) =>
                    onChangeCreateForm({ ...createForm, sourceUrl: e.target.value })
                  }
                  placeholder="https://thuvienphapluat.vn/..."
                  className="legal-input"
                />
              </div>

              <div className="legal-divider-title">Tạo kỳ thực hiện tự động (tùy chọn)</div>

              {supportsAutoGenerate ? (
                <div className="legal-checkbox-card">
                  <label className="legal-checkbox-label">
                    <input
                      type="checkbox"
                      checked={autoGenerateYearPeriods}
                      onChange={(e) => onChangeAutoGenerateYearPeriods(e.target.checked)}
                      className="legal-checkbox"
                    />
                    <span>
                      {freq === 'MONTHLY'
                        ? `Tự động tạo đủ 12 kỳ / năm (Tháng 1 → Tháng 12/${previewYear})`
                        : `Tự động tạo đủ 4 kỳ / năm (Quý 1 → Quý 4/${previewYear})`}
                    </span>
                  </label>

                  {willAutoGenerate ? (
                    <div className="legal-field mt-2">
                      <label className="legal-label">
                        Hạn hoàn thành
                        <span className="legal-required">*</span>
                      </label>
                      <input
                        type="date"
                        required
                        value={createForm.dueDate || ''}
                        onChange={(e) =>
                          onChangeCreateForm({ ...createForm, dueDate: e.target.value })
                        }
                        className="legal-input"
                      />
                      <p className="legal-hint">
                        {previewDay
                          ? `Lấy ngày ${previewDay} của mỗi ${freq === 'MONTHLY' ? 'tháng' : 'quý'} năm ${previewYear} làm hạn chót (tự lùi về cuối tháng nếu thiếu ngày).`
                          : 'Chọn 1 ngày hạn chót mẫu để hệ thống tạo toàn bộ các kỳ trong năm.'}
                      </p>
                    </div>
                  ) : (
                    <p className="legal-hint">
                      Không tích: chỉ lưu nghĩa vụ, sau đó bạn bấm <strong>+ Thêm kỳ</strong> ở Danh mục pháp lý để tự nhập từng kỳ.
                    </p>
                  )}
                </div>
              ) : (
                <p className="legal-hint">
                  Sau khi lưu nghĩa vụ, bấm <strong>+ Thêm kỳ</strong> ở Danh mục pháp lý để tạo kỳ thực hiện cụ thể.
                </p>
              )}

              <div className="legal-form-actions">
                <Button variant="ghost" onClick={onCloseCreateModal}>
                  Hủy
                </Button>
                <Button type="submit" variant="primary" isLoading={isSubmitting}>
                  {submitLabel}
                </Button>
              </div>
            </form>
          </Modal>
        );
      })()}

      {/* Modal 2: Chỉnh sửa nghĩa vụ pháp lý (PATCH /legal-obligations/{id}) */}
      <Modal
        isOpen={Boolean(editingObligation)}
        onClose={onCloseEditObligation}
        title="Sửa nghĩa vụ pháp lý"
        subtitle={editingObligation?.obligationName}
      >
        <form onSubmit={onSubmitEditObligation} className="legal-form">
          <div className="legal-field">
            <label className="legal-label">
              Tên nghĩa vụ pháp lý
              <span className="legal-required">*</span>
            </label>
            <input
              type="text"
              required
              value={editObligationForm.obligationName || ''}
              onChange={(e) =>
                onChangeEditObligationForm({
                  ...editObligationForm,
                  obligationName: e.target.value,
                })
              }
              className="legal-input"
            />
          </div>

          <div className="legal-field-row">
            <div className="legal-field">
              <label className="legal-label">Loại nghĩa vụ</label>
              <select
                value={editObligationForm.obligationTypeId || ''}
                onChange={(e) =>
                  onChangeEditObligationForm({
                    ...editObligationForm,
                    obligationTypeId: e.target.value ? Number(e.target.value) : undefined,
                  })
                }
                className="legal-input"
              >
                <option value="">-- Giữ nguyên / Chưa chọn --</option>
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
                value={editObligationForm.frequencyType || 'MONTHLY'}
                onChange={(e) =>
                  onChangeEditObligationForm({
                    ...editObligationForm,
                    frequencyType: e.target.value,
                  })
                }
                className="legal-input"
              >
                <option value="MONTHLY">Hàng tháng</option>
                <option value="QUARTERLY">Hàng quý</option>
                <option value="YEARLY">Hàng năm</option>
                <option value="EVENT_BASED">Theo sự kiện</option>
              </select>
            </div>
          </div>

          <div className="legal-field-row">
            <div className="legal-field">
              <label className="legal-label">Tính áp dụng</label>
              <select
                value={editObligationForm.applicability || 'APPLICABLE'}
                onChange={(e) =>
                  onChangeEditObligationForm({
                    ...editObligationForm,
                    applicability: e.target.value as UpdateLegalObligationPayload['applicability'],
                  })
                }
                className="legal-input"
              >
                <option value="APPLICABLE">Đang áp dụng</option>
                <option value="NEEDS_VERIFICATION">Cần xác minh</option>
                <option value="NOT_APPLICABLE">Không áp dụng</option>
              </select>
            </div>

            <div className="legal-field">
              <label className="legal-label">Trạng thái theo dõi</label>
              <select
                value={editObligationForm.status || 'ACTIVE'}
                onChange={(e) =>
                  onChangeEditObligationForm({
                    ...editObligationForm,
                    status: e.target.value as UpdateLegalObligationPayload['status'],
                  })
                }
                className="legal-input"
              >
                <option value="ACTIVE">Đang theo dõi</option>
                <option value="INACTIVE">Ngừng theo dõi</option>
              </select>
            </div>
          </div>

          <div className="legal-field">
            <label className="legal-label">Căn cứ pháp lý</label>
            <input
              type="text"
              value={editObligationForm.legalBasis || ''}
              onChange={(e) =>
                onChangeEditObligationForm({
                  ...editObligationForm,
                  legalBasis: e.target.value,
                })
              }
              className="legal-input"
            />
          </div>

          <div className="legal-field">
            <label className="legal-label">Đường dẫn văn bản nguồn (URL)</label>
            <input
              type="url"
              value={editObligationForm.sourceUrl || ''}
              onChange={(e) =>
                onChangeEditObligationForm({
                  ...editObligationForm,
                  sourceUrl: e.target.value,
                })
              }
              placeholder="https://..."
              className="legal-input"
            />
          </div>

          <div className="legal-field">
            <label className="legal-label">Mô tả chi tiết</label>
            <textarea
              value={editObligationForm.description || ''}
              onChange={(e) =>
                onChangeEditObligationForm({
                  ...editObligationForm,
                  description: e.target.value,
                })
              }
              className="legal-textarea"
            />
          </div>

          <div className="legal-form-actions">
            <Button variant="ghost" onClick={onCloseEditObligation}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              Lưu thay đổi
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal 3: Thêm kỳ thực hiện mới cho một nghĩa vụ (POST /legal-obligations/{id}/periods) */}
      <Modal
        isOpen={Boolean(addingPeriodForObligation)}
        onClose={onCloseAddPeriod}
        title="Thêm kỳ thực hiện mới"
        subtitle={addingPeriodForObligation?.obligationName}
      >
        <form onSubmit={onSubmitAddPeriod} className="legal-form">
          <div className="legal-field">
            <label className="legal-label">
              Tên kỳ thực hiện
              <span className="legal-required">*</span>
            </label>
            <input
              type="text"
              required
              value={addPeriodForm.periodName}
              onChange={(e) =>
                onChangeAddPeriodForm({ ...addPeriodForm, periodName: e.target.value })
              }
              placeholder={`Ví dụ: Tháng ${viewMonth}/${viewYear} hoặc Quý 4/${viewYear}`}
              className="legal-input"
            />
          </div>

          <div className="legal-field-row">
            <div className="legal-field">
              <label className="legal-label">Ngày bắt đầu kỳ</label>
              <input
                type="date"
                value={addPeriodForm.startDate || ''}
                onChange={(e) =>
                  onChangeAddPeriodForm({ ...addPeriodForm, startDate: e.target.value })
                }
                className="legal-input"
              />
            </div>

            <div className="legal-field">
              <label className="legal-label">
                Hạn hoàn thành
                <span className="legal-required">*</span>
              </label>
              <input
                type="date"
                required
                value={addPeriodForm.dueDate}
                onChange={(e) =>
                  onChangeAddPeriodForm({ ...addPeriodForm, dueDate: e.target.value })
                }
                className="legal-input"
              />
            </div>
          </div>

          <div className="legal-field">
            <label className="legal-label">Ghi chú</label>
            <input
              type="text"
              value={addPeriodForm.note || ''}
              onChange={(e) =>
                onChangeAddPeriodForm({ ...addPeriodForm, note: e.target.value })
              }
              placeholder="Ví dụ: Nhắc kế toán tổng hợp kiểm tra trước 5 ngày"
              className="legal-input"
            />
          </div>

          <div className="legal-form-actions">
            <Button variant="ghost" onClick={onCloseAddPeriod}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              Thêm kỳ
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal 4: Cập nhật kỳ thực hiện (PATCH /legal-obligations/periods/{periodId}) */}
      <Modal
        isOpen={Boolean(editingPeriod)}
        onClose={onCloseEditPeriod}
        title="Cập nhật kỳ nghĩa vụ pháp lý"
        subtitle={editingPeriod?.obligation?.obligationName}
      >
        <form onSubmit={onSubmitEditPeriod} className="legal-form">
          <div className="legal-field">
            <label className="legal-label">
              Tên kỳ thực hiện
              <span className="legal-required">*</span>
            </label>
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

          <div className="legal-field-row">
            <div className="legal-field">
              <label className="legal-label">Ngày bắt đầu kỳ</label>
              <input
                type="date"
                value={editPeriodForm.startDate || ''}
                onChange={(e) =>
                  onChangeEditPeriodForm({ ...editPeriodForm, startDate: e.target.value })
                }
                className="legal-input"
              />
            </div>

            <div className="legal-field">
              <label className="legal-label">
                Hạn hoàn thành
                <span className="legal-required">*</span>
              </label>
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

      {/* Modal 5: Hoàn thành kỳ kèm tài liệu bằng chứng (PATCH /legal-obligations/periods/{periodId}/complete) */}
      <Modal
        isOpen={Boolean(completingPeriod)}
        onClose={onCloseCompletePeriod}
        title="Đánh dấu hoàn thành kỳ nghĩa vụ"
        subtitle={
          completingPeriod
            ? `${completingPeriod.obligation?.obligationName || ''} — ${completingPeriod.periodName}`
            : undefined
        }
      >
        <form onSubmit={onSubmitCompletePeriod} className="legal-form">
          <div className="legal-field">
            <label className="legal-label">Ngày hoàn thành</label>
            <input
              type="date"
              value={completePeriodForm.completedDate}
              onChange={(e) =>
                onChangeCompletePeriodForm({
                  ...completePeriodForm,
                  completedDate: e.target.value,
                })
              }
              className="legal-input"
            />
          </div>

          <div className="legal-field">
            <label className="legal-label">Tài liệu bằng chứng (tùy chọn)</label>
            <select
              value={completePeriodForm.evidenceDocumentId || ''}
              disabled={documentsLoading}
              onChange={(e) =>
                onChangeCompletePeriodForm({
                  ...completePeriodForm,
                  evidenceDocumentId: e.target.value ? Number(e.target.value) : undefined,
                })
              }
              className="legal-input"
            >
              <option value="">
                {documentsLoading ? 'Đang tải danh sách tài liệu...' : '-- Không đính kèm tài liệu --'}
              </option>
              {documents.map((doc) => (
                <option key={doc.id} value={doc.id}>
                  #{doc.id} — {doc.documentName}
                  {doc.documentType ? ` (${doc.documentType})` : ''}
                </option>
              ))}
            </select>
            <p className="legal-hint">
              Chọn chứng từ/biên lai đã tải lên mục Tài liệu để làm bằng chứng nộp.
            </p>
          </div>

          <div className="legal-field">
            <label className="legal-label">Ghi chú hoàn thành</label>
            <input
              type="text"
              value={completePeriodForm.note}
              onChange={(e) =>
                onChangeCompletePeriodForm({
                  ...completePeriodForm,
                  note: e.target.value,
                })
              }
              placeholder="Ví dụ: Đã nộp qua eTax, mã giao dịch..."
              className="legal-input"
            />
          </div>

          <div className="legal-form-actions">
            <Button variant="ghost" onClick={onCloseCompletePeriod}>
              Hủy
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting}>
              <CheckCircle2 />
              <span>Xác nhận hoàn thành</span>
            </Button>
          </div>
        </form>
      </Modal>
    </section>
  );
};
