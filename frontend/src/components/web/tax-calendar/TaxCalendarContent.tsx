// src/components/web/tax-calendar/TaxCalendarContent.tsx
import React, { useRef, useState } from 'react';
import { LegalObligationsSection } from './LegalObligationsSection';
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
import {
  Calendar as CalendarIcon,
  Download,
  History,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Sparkles,
  RefreshCw,
  Calculator,
  FileText,
  ChevronLeft,
  ChevronRight,
  Printer,
  Check,
  Eye,
  Pencil,
  ExternalLink,
  FileCheck2,
  Scale,
  StickyNote,
  Trash2,
} from 'lucide-react';
import type {
  CalendarDayCell,
  FilingHistoryItem,
} from '../../../pages/tax-calendar/tax.types';
import { formatVnDate, getTodayVnIso } from '../../../utils/dateVn';
import { formatVND } from '../../../utils/format';
import { TaxCalendarModals } from './TaxCalendarModals';
import {
  TaxDeclarationPreviewModal,
  type TaxPreviewTab,
} from './TaxDeclarationPreviewModal';
import { OfficialVat01Form, printOfficialVat01Element } from './OfficialVat01Form';
import { Button, Modal, SkeletonCardList, SkeletonTableRows } from '../../common';
import {
  ApprovalStatus,
  LegalPeriodComputedStatus,
  LegalPeriodStatus,
} from '../../../constants/status.constant';
import type {
  TaxDeclarationCalculationResult,
  TaxDeclarationStatus,
  TaxDeclarationSummary,
  TaxPeriodType,
} from '../../../services/taxService';
import './TaxCalendarContent.css';

const DRAFT_STATUS_UI: Record<TaxDeclarationStatus, { label: string; className: string }> = {
  [ApprovalStatus.APPROVED]: { label: 'Đã duyệt', className: 'tax-badge tax-badge--emerald' },
  [ApprovalStatus.REJECTED]: { label: 'Từ chối', className: 'tax-badge tax-badge--rose' },
  [ApprovalStatus.PENDING]: { label: 'Chờ duyệt', className: 'tax-badge tax-badge--amber' },
};

const PERIOD_CAL_STATUS_UI: Record<
  string,
  { label: string; chipClass: string; badgeClass: string }
> = {
  [LegalPeriodComputedStatus.OVERDUE]: {
    label: 'Quá hạn',
    chipClass: 'tax-cal-event-btn tax-cal-event-btn--overdue',
    badgeClass: 'tax-badge tax-badge--rose',
  },
  [LegalPeriodComputedStatus.UPCOMING]: {
    label: 'Sắp đến hạn',
    chipClass: 'tax-cal-event-btn tax-cal-event-btn--upcoming',
    badgeClass: 'tax-badge tax-badge--amber',
  },
  [LegalPeriodComputedStatus.IN_PROGRESS]: {
    label: 'Đang thực hiện',
    chipClass: 'tax-cal-event-btn tax-cal-event-btn--upcoming',
    badgeClass: 'tax-badge tax-badge--amber',
  },
  [LegalPeriodComputedStatus.NEEDS_VERIFICATION]: {
    label: 'Cần xác minh',
    chipClass: 'tax-cal-event-btn tax-cal-event-btn--upcoming',
    badgeClass: 'tax-badge tax-badge--amber',
  },
  [LegalPeriodComputedStatus.PENDING]: {
    label: 'Chưa đến hạn',
    chipClass: 'tax-cal-event-btn tax-cal-event-btn--pending',
    badgeClass: 'tax-badge tax-badge--purple',
  },
  [LegalPeriodComputedStatus.COMPLETED]: {
    label: 'Đã hoàn thành',
    chipClass: 'tax-cal-event-btn tax-cal-event-btn--completed',
    badgeClass: 'tax-badge tax-badge--emerald',
  },
  [LegalPeriodComputedStatus.NOT_APPLICABLE]: {
    label: 'Không áp dụng',
    chipClass: 'tax-cal-event-btn tax-cal-event-btn--neutral',
    badgeClass: 'tax-badge tax-badge--slate',
  },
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

const APPLICABILITY_LABEL: Record<string, string> = {
  APPLICABLE: 'Đang áp dụng',
  NEEDS_VERIFICATION: 'Cần xác minh',
  NOT_APPLICABLE: 'Không áp dụng',
};

const isSafeHttpUrl = (url?: string | null): boolean => {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
};

const MAX_EVENTS_PER_DAY = 2;

interface TaxCalendarContentProps {
  mode?: 'calendar' | 'declarations';
  onNavigate?: (tab: string) => void;
  currentMonth: string;
  viewYear: number;
  viewMonth: number;
  todayDay: number;
  todayMonth: number;
  todayYear: number;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  calendarDays: CalendarDayCell[];
  showHistoryModal: boolean;
  onOpenHistoryModal: () => void;
  onCloseHistoryModal: () => void;
  calendarLegalPeriods: LegalObligationPeriodData[];
  allMonthLegalPeriods: LegalObligationPeriodData[];
  obligationsList: LegalObligationData[];
  legalTypes: LegalObligationTypeItem[];
  legalFilterStatus: string;
  onChangeLegalFilterStatus: (status: string) => void;
  legalApplicabilityFilter: string;
  onChangeLegalApplicabilityFilter: (applicability: string) => void;
  legalTrackingFilter: string;
  onChangeLegalTrackingFilter: (tracking: string) => void;
  legalLoading: boolean;
  legalSubmitting: boolean;
  documentsList: DocumentItem[];
  documentsLoading: boolean;
  showCreateLegalModal: boolean;
  onOpenCreateLegalModal: () => void;
  onCloseCreateLegalModal: () => void;
  createLegalForm: CreateLegalObligationPayload;
  onChangeCreateLegalForm: (next: CreateLegalObligationPayload) => void;
  autoGenerateYearPeriods: boolean;
  onChangeAutoGenerateYearPeriods: (next: boolean) => void;
  onSubmitCreateLegal: (e: React.FormEvent) => void;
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
  editingLegalPeriod: LegalObligationPeriodData | null;
  editLegalPeriodForm: UpdateObligationPeriodPayload;
  onOpenEditLegalPeriod: (period: LegalObligationPeriodData) => void;
  onCloseEditLegalPeriod: () => void;
  onChangeEditLegalPeriodForm: (next: UpdateObligationPeriodPayload) => void;
  onSubmitEditLegalPeriod: (e: React.FormEvent) => void;
  completingPeriod: LegalObligationPeriodData | null;
  completePeriodForm: CompleteLegalPeriodFormState;
  onOpenCompleteLegalPeriod: (period: LegalObligationPeriodData) => void;
  onCloseCompleteLegalPeriod: () => void;
  onChangeCompletePeriodForm: (next: CompleteLegalPeriodFormState) => void;
  onSubmitCompleteLegalPeriod: (e: React.FormEvent) => void;
  onDeleteLegalObligation: (obligation: LegalObligationData) => void;
  onDeleteLegalPeriod: (period: LegalObligationPeriodData) => void;
  filingHistory: FilingHistoryItem[];
  taxPeriodType: TaxPeriodType;
  taxPeriodValue: number;
  taxYear: number;
  onChangeTaxPeriodType: (type: TaxPeriodType) => void;
  onChangeTaxPeriodValue: (val: number) => void;
  onChangeTaxYear: (year: number) => void;
  taxCalculation: TaxDeclarationCalculationResult | null;
  taxDrafts: TaxDeclarationSummary[];
  selectedDraftId: number | null;
  approvedDraftForPeriodId: number | null;
  selectedDraftTitle: string;
  selectedDraftStatus: TaxDeclarationStatus | null;
  selectedDraftRejectionReason: string;
  item22Input: number;
  onChangeItem22Input: (val: number) => void;
  showFormulaBox: boolean;
  onToggleFormulaBox: () => void;
  showTaxPreviewModal: boolean;
  onOpenTaxPreviewModal: () => void;
  onCloseTaxPreviewModal: () => void;
  taxPreviewTab: TaxPreviewTab;
  onChangeTaxPreviewTab: (tab: TaxPreviewTab) => void;
  rejectDraftId: number | null;
  onOpenRejectBox: (id: number | null) => void;
  rejectReasonText: string;
  onChangeRejectReasonText: (val: string) => void;
  taxLoading: boolean;
  taxSubmitting: boolean;
  onPreviewTax: () => void;
  onGenerateDraft: () => void;
  onSelectDraft: (id: number) => void;
  onPreviewDraft: (id: number) => void;
  onApproveDraft: (id: number, status: 'APPROVED' | 'REJECTED', rejectionReason?: string) => void;
  onExportTaxExcel: (id?: number) => void;
}

export const TaxCalendarContent: React.FC<TaxCalendarContentProps> = ({
  mode = 'calendar',
  onNavigate,
  currentMonth,
  viewYear,
  viewMonth,
  todayDay,
  todayMonth,
  todayYear,
  onPrevMonth,
  onNextMonth,
  calendarDays,
  showHistoryModal,
  onOpenHistoryModal,
  onCloseHistoryModal,
  calendarLegalPeriods,
  allMonthLegalPeriods,
  obligationsList,
  legalTypes,
  legalFilterStatus,
  onChangeLegalFilterStatus,
  legalApplicabilityFilter,
  onChangeLegalApplicabilityFilter,
  legalTrackingFilter,
  onChangeLegalTrackingFilter,
  legalLoading,
  legalSubmitting,
  documentsList,
  documentsLoading,
  showCreateLegalModal,
  onOpenCreateLegalModal,
  onCloseCreateLegalModal,
  createLegalForm,
  onChangeCreateLegalForm,
  autoGenerateYearPeriods,
  onChangeAutoGenerateYearPeriods,
  onSubmitCreateLegal,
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
  editingLegalPeriod,
  editLegalPeriodForm,
  onOpenEditLegalPeriod,
  onCloseEditLegalPeriod,
  onChangeEditLegalPeriodForm,
  onSubmitEditLegalPeriod,
  completingPeriod,
  completePeriodForm,
  onOpenCompleteLegalPeriod,
  onCloseCompleteLegalPeriod,
  onChangeCompletePeriodForm,
  onSubmitCompleteLegalPeriod,
  onDeleteLegalObligation,
  onDeleteLegalPeriod,
  filingHistory,
  taxPeriodType,
  taxPeriodValue,
  taxYear,
  onChangeTaxPeriodType,
  onChangeTaxPeriodValue,
  onChangeTaxYear,
  taxCalculation,
  taxDrafts,
  selectedDraftId,
  approvedDraftForPeriodId,
  selectedDraftTitle,
  selectedDraftStatus,
  selectedDraftRejectionReason,
  item22Input,
  onChangeItem22Input,
  showFormulaBox,
  onToggleFormulaBox,
  showTaxPreviewModal,
  onOpenTaxPreviewModal,
  onCloseTaxPreviewModal,
  taxPreviewTab,
  onChangeTaxPreviewTab,
  rejectDraftId,
  onOpenRejectBox,
  rejectReasonText,
  onChangeRejectReasonText,
  taxLoading,
  taxSubmitting,
  onPreviewTax,
  onGenerateDraft,
  onSelectDraft,
  onPreviewDraft,
  onApproveDraft,
  onExportTaxExcel,
}) => {
  const mainSheetRef = useRef<HTMLDivElement>(null);
  const ind = taxCalculation?.indicators;
  const inSummary = taxCalculation?.inputInvoicesSummary;
  const outSummary = taxCalculation?.outputInvoicesSummary;
  const totalInputCount = inSummary?.totalInvoicesCount ?? 0;
  const validInputCount = inSummary?.validInvoicesCount ?? 0;
  const invalidInputCount = inSummary?.invalidInvoicesCount ?? 0;
  const selectedStatusMeta = selectedDraftStatus ? DRAFT_STATUS_UI[selectedDraftStatus] : null;
  const [viewingPeriod, setViewingPeriod] = useState<LegalObligationPeriodData | null>(null);
  const [viewingDayOverflow, setViewingDayOverflow] = useState<{
    day: number;
    periods: LegalObligationPeriodData[];
  } | null>(null);

  const monthOverdueCount = allMonthLegalPeriods.filter(
    (p) => p.computedStatus === LegalPeriodComputedStatus.OVERDUE
  ).length;
  const monthUpcomingCount = allMonthLegalPeriods.filter(
    (p) =>
      p.computedStatus === LegalPeriodComputedStatus.UPCOMING ||
      p.computedStatus === LegalPeriodComputedStatus.IN_PROGRESS ||
      p.computedStatus === LegalPeriodComputedStatus.NEEDS_VERIFICATION
  ).length;
  const monthPendingCount = allMonthLegalPeriods.filter(
    (p) => p.computedStatus === LegalPeriodComputedStatus.PENDING
  ).length;
  const monthCompletedCount = allMonthLegalPeriods.filter(
    (p) => p.computedStatus === LegalPeriodComputedStatus.COMPLETED
  ).length;
  const monthNotApplicableCount = allMonthLegalPeriods.filter(
    (p) => p.computedStatus === LegalPeriodComputedStatus.NOT_APPLICABLE
  ).length;
  const nearestDuePeriods = allMonthLegalPeriods
    .filter(
      (p) =>
        p.computedStatus !== LegalPeriodComputedStatus.COMPLETED &&
        p.computedStatus !== LegalPeriodComputedStatus.NOT_APPLICABLE
    )
    .sort((a, b) => a.daysRemaining - b.daysRemaining)
    .slice(0, 4);

  const periodsByDay = new Map<number, LegalObligationPeriodData[]>();
  for (const period of calendarLegalPeriods) {
    if (!period.dueDate) continue;
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(period.dueDate)
      ? period.dueDate
      : getTodayVnIso(new Date(period.dueDate));
    const [yrStr, moStr, dayStr] = iso.split('-');
    if (Number(yrStr) === viewYear && Number(moStr) === viewMonth) {
      const dayNum = Number(dayStr);
      const list = periodsByDay.get(dayNum) ?? [];
      list.push(period);
      periodsByDay.set(dayNum, list);
    }
  }

  const getPeriodRemainingLabel = (p: LegalObligationPeriodData): string => {
    if (p.computedStatus === LegalPeriodStatus.COMPLETED) {
      return p.completedDate ? `Xong ngày ${formatVnDate(p.completedDate)}` : 'Đã hoàn thành';
    }
    if (p.daysRemaining < 0) return `Quá hạn ${Math.abs(p.daysRemaining)} ngày`;
    if (p.daysRemaining === 0) return 'Đến hạn hôm nay';
    return `Còn ${p.daysRemaining} ngày`;
  };

  return (
    <div className="tax-page">
      <div className="tax-header">
        <div>
          <h1 className="tax-title">
            {mode === 'declarations' ? 'Tờ khai thuế' : 'Lịch nghĩa vụ pháp lý'}
          </h1>
        </div>

        {mode === 'declarations' && (
          <div className="tax-header-actions">
            <Button variant="secondary" onClick={onOpenHistoryModal}>
              <History className="w-3.5 h-3.5 text-slate-500" />
              <span>Lịch sử nộp tờ khai</span>
            </Button>
            <Button variant="primary" onClick={() => onExportTaxExcel()}>
              <Download className="w-4 h-4" />
              <span>Xuất Excel (.xlsx)</span>
            </Button>
          </div>
        )}
      </div>

      {mode === 'calendar' && (
        <>
          <div className="tax-cal-top-grid">
            <div className="tax-card tax-cal-card">
              <div className="tax-cal-header">
                <div className="tax-card-header-left">
                  <div className="tax-icon-box tax-icon-box--blue">
                    <CalendarIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="tax-card-title">Lịch Thuế &amp; Nghĩa vụ pháp lý</h2>
                    <p className="tax-card-sub">
                      Bấm vào sự kiện để xem chi tiết • GMT+7
                    </p>
                  </div>
                </div>

                <div className="tax-cal-header-right">
                  <select
                    value={legalFilterStatus}
                    onChange={(e) => onChangeLegalFilterStatus(e.target.value)}
                    className="tax-cal-filter"
                    aria-label="Lọc trạng thái trên lịch"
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

                  <div className="tax-month-nav">
                    <button type="button" onClick={onPrevMonth} className="tax-month-btn" title="Tháng trước">
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="tax-month-label">{currentMonth}</span>
                    <button type="button" onClick={onNextMonth} className="tax-month-btn" title="Tháng sau">
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="tax-cal-board">
                {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => (
                  <div key={d} className="tax-cal-weekday">{d}</div>
                ))}
                {calendarDays.map((d, index) => {
                  const dayPeriods = d.isCurrentMonth ? periodsByDay.get(d.day) ?? [] : [];
                  const visiblePeriods = dayPeriods.slice(0, MAX_EVENTS_PER_DAY);
                  const hiddenCount = dayPeriods.length - visiblePeriods.length;

                  return (
                    <div
                      key={index}
                      className={`tax-cal-cell ${!d.isCurrentMonth ? 'tax-cal-cell--other' : ''} ${d.isToday ? 'tax-cal-cell--today' : ''}`}
                    >
                      <span className={`tax-cal-day-num ${d.isToday ? 'tax-cal-day-num--today' : ''}`}>
                        {d.day}
                      </span>

                      {dayPeriods.length > 0 && (
                        <button
                          type="button"
                          className="tax-cal-cell-mobile-tap"
                          aria-label={`Xem ${dayPeriods.length} nghĩa vụ ngày ${d.day}/${viewMonth}/${viewYear}`}
                          onClick={() => {
                            if (dayPeriods.length === 1) {
                              setViewingPeriod(dayPeriods[0]);
                            } else {
                              setViewingDayOverflow({ day: d.day, periods: dayPeriods });
                            }
                          }}
                        />
                      )}

                      {visiblePeriods.length > 0 && (
                        <div className="tax-cal-events">
                          {visiblePeriods.map((period) => {
                            const statusUi =
                              PERIOD_CAL_STATUS_UI[period.computedStatus] ||
                              PERIOD_CAL_STATUS_UI.PENDING;
                            return (
                              <button
                                key={period.id}
                                type="button"
                                onClick={() => setViewingPeriod(period)}
                                className={statusUi.chipClass}
                                title={`${period.obligation.obligationName} (${period.periodName}) — ${statusUi.label}`}
                              >
                                <span className="tax-cal-event-dot" />
                                <span className="tax-cal-event-text">
                                  {period.obligation.obligationName}
                                </span>
                              </button>
                            );
                          })}

                          {hiddenCount > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setViewingDayOverflow({ day: d.day, periods: dayPeriods })
                              }
                              className="tax-cal-more-btn"
                            >
                              +{hiddenCount} khác
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="tax-calendar-legend">
                <div className="tax-legend-item">
                  <span className="tax-legend-dot tax-legend-dot--rose" />
                  <span>Quá hạn</span>
                </div>
                <div className="tax-legend-item">
                  <span className="tax-legend-dot tax-legend-dot--amber" />
                  <span className="tax-legend-highlight">Sắp đến hạn / Đang xử lý</span>
                </div>
                <div className="tax-legend-item">
                  <span className="tax-legend-dot tax-legend-dot--purple" />
                  <span>Chưa đến hạn</span>
                </div>
                <div className="tax-legend-item">
                  <span className="tax-legend-dot tax-legend-dot--emerald" />
                  <span>Đã hoàn thành</span>
                </div>
                <div className="tax-legend-item">
                  <span className="tax-legend-dot tax-legend-dot--slate" />
                  <span>Không áp dụng</span>
                </div>
                <div className="tax-legend-item">
                  <span className="tax-legend-dot tax-legend-dot--blue" />
                  <span>Hôm nay ({todayDay}/{todayMonth}/{todayYear})</span>
                </div>
              </div>
            </div>

            <div className="tax-card tax-cal-progress-card tax-col-stack">
              <div className="tax-row-between">
                <h3 className="tax-progress-title">
                  Tổng quan hạn Tháng {viewMonth}/{viewYear}
                </h3>
                <span className="tax-badge tax-badge--slate">
                  {allMonthLegalPeriods.length} kỳ
                </span>
              </div>

              <div className="tax-overview-kpi-grid">
                <div className="tax-overview-kpi tax-overview-kpi--rose">
                  <span className="tax-overview-kpi-label">Quá hạn</span>
                  <span className="tax-overview-kpi-value">{monthOverdueCount}</span>
                </div>
                <div className="tax-overview-kpi tax-overview-kpi--amber">
                  <span className="tax-overview-kpi-label">Sắp đến hạn</span>
                  <span className="tax-overview-kpi-value">{monthUpcomingCount}</span>
                </div>
                <div className="tax-overview-kpi tax-overview-kpi--purple">
                  <span className="tax-overview-kpi-label">Chưa đến hạn</span>
                  <span className="tax-overview-kpi-value">{monthPendingCount}</span>
                </div>
                <div className="tax-overview-kpi tax-overview-kpi--emerald">
                  <span className="tax-overview-kpi-label">Hoàn thành</span>
                  <span className="tax-overview-kpi-value">{monthCompletedCount}</span>
                </div>
              </div>

              <div className="tax-overview-section-title">Việc sắp tới / cần xử lý</div>

              {nearestDuePeriods.length === 0 ? (
                <p className="tax-overview-empty">
                  Không còn kỳ nào chờ xử lý trong Tháng {viewMonth}/{viewYear}.
                </p>
              ) : (
                <div className="tax-overview-list">
                  {nearestDuePeriods.map((p) => {
                    const isOverdue = p.computedStatus === LegalPeriodComputedStatus.OVERDUE;
                    const isPending = p.computedStatus === LegalPeriodComputedStatus.PENDING;
                    const dotClass = isOverdue
                      ? 'tax-overview-item-dot tax-overview-item-dot--rose'
                      : isPending
                        ? 'tax-overview-item-dot tax-overview-item-dot--purple'
                        : 'tax-overview-item-dot tax-overview-item-dot--amber';
                    const badgeClass = isOverdue
                      ? 'tax-badge tax-badge--rose'
                      : isPending
                        ? 'tax-badge tax-badge--purple'
                        : 'tax-badge tax-badge--amber';
                    const shortLabel =
                      p.daysRemaining < 0
                        ? `Quá ${Math.abs(p.daysRemaining)}n`
                        : p.daysRemaining === 0
                          ? 'Hôm nay'
                          : `Còn ${p.daysRemaining}n`;

                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setViewingPeriod(p)}
                        className="tax-overview-item"
                      >
                        <div className="tax-overview-item-left">
                          <span className={dotClass} />
                          <div className="tax-overview-item-text">
                            <p className="tax-overview-item-name">{p.obligation.obligationName}</p>
                            <p className="tax-overview-item-sub">
                              {p.periodName} • {formatVnDate(p.dueDate)}
                            </p>
                          </div>
                        </div>
                        <span className={badgeClass}>{shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {monthNotApplicableCount > 0 && (
                <p className="tax-overview-footnote">
                  Không áp dụng: {monthNotApplicableCount} kỳ trong tháng này.
                </p>
              )}
            </div>
          </div>

          <LegalObligationsSection
            viewMonth={viewMonth}
            viewYear={viewYear}
            obligations={obligationsList}
            obligationTypes={legalTypes}
            filterApplicability={legalApplicabilityFilter}
            onChangeFilterApplicability={onChangeLegalApplicabilityFilter}
            filterTracking={legalTrackingFilter}
            onChangeFilterTracking={onChangeLegalTrackingFilter}
            onOpenTaxDeclaration={
              onNavigate ? () => onNavigate('tax-declarations') : undefined
            }
            isLoading={legalLoading}
            isSubmitting={legalSubmitting}
            documents={documentsList}
            documentsLoading={documentsLoading}
            showCreateModal={showCreateLegalModal}
            onOpenCreateModal={onOpenCreateLegalModal}
            onCloseCreateModal={onCloseCreateLegalModal}
            createForm={createLegalForm}
            onChangeCreateForm={onChangeCreateLegalForm}
            autoGenerateYearPeriods={autoGenerateYearPeriods}
            onChangeAutoGenerateYearPeriods={onChangeAutoGenerateYearPeriods}
            onSubmitCreate={onSubmitCreateLegal}
            editingObligation={editingObligation}
            editObligationForm={editObligationForm}
            onOpenEditObligation={onOpenEditObligation}
            onCloseEditObligation={onCloseEditObligation}
            onChangeEditObligationForm={onChangeEditObligationForm}
            onSubmitEditObligation={onSubmitEditObligation}
            addingPeriodForObligation={addingPeriodForObligation}
            addPeriodForm={addPeriodForm}
            onOpenAddPeriod={onOpenAddPeriod}
            onCloseAddPeriod={onCloseAddPeriod}
            onChangeAddPeriodForm={onChangeAddPeriodForm}
            onSubmitAddPeriod={onSubmitAddPeriod}
            editingPeriod={editingLegalPeriod}
            editPeriodForm={editLegalPeriodForm}
            onOpenEditPeriod={onOpenEditLegalPeriod}
            onCloseEditPeriod={onCloseEditLegalPeriod}
            onChangeEditPeriodForm={onChangeEditLegalPeriodForm}
            onSubmitEditPeriod={onSubmitEditLegalPeriod}
            completingPeriod={completingPeriod}
            completePeriodForm={completePeriodForm}
            onOpenCompletePeriod={onOpenCompleteLegalPeriod}
            onCloseCompletePeriod={onCloseCompleteLegalPeriod}
            onChangeCompletePeriodForm={onChangeCompletePeriodForm}
            onSubmitCompletePeriod={onSubmitCompleteLegalPeriod}
            onDeleteObligation={onDeleteLegalObligation}
            onDeletePeriod={onDeleteLegalPeriod}
          />

          <Modal
            isOpen={Boolean(viewingPeriod)}
            onClose={() => setViewingPeriod(null)}
            title={viewingPeriod?.obligation.obligationName || 'Chi tiết kỳ nghĩa vụ'}
            subtitle={viewingPeriod?.periodName}
          >
            {viewingPeriod && (() => {
              const statusUi =
                PERIOD_CAL_STATUS_UI[viewingPeriod.computedStatus] ||
                PERIOD_CAL_STATUS_UI.PENDING;
              const isCompleted = viewingPeriod.computedStatus === LegalPeriodStatus.COMPLETED;
              return (
                <div>
                  <div className="tax-detail-status-row">
                    <span className={statusUi.badgeClass}>{statusUi.label}</span>
                    <span className="tax-badge tax-badge--slate">
                      {getPeriodRemainingLabel(viewingPeriod)}
                    </span>
                    {viewingPeriod.obligation.applicability && (
                      <span className="tax-badge tax-badge--blue">
                        {APPLICABILITY_LABEL[viewingPeriod.obligation.applicability] ||
                          viewingPeriod.obligation.applicability}
                      </span>
                    )}
                  </div>

                  <div className="tax-detail-list">
                    <div className="tax-detail-row">
                      <Clock className="tax-detail-icon" />
                      <div>
                        <span className="tax-detail-label">Hạn hoàn thành: </span>
                        <span>{formatVnDate(viewingPeriod.dueDate)}</span>
                        {viewingPeriod.startDate && (
                          <span> • Bắt đầu: {formatVnDate(viewingPeriod.startDate)}</span>
                        )}
                      </div>
                    </div>

                    <div className="tax-detail-row">
                      <CalendarIcon className="tax-detail-icon" />
                      <div>
                        <span className="tax-detail-label">Phân loại: </span>
                        <span>
                          {viewingPeriod.obligation.obligationType?.typeName || 'Chưa phân loại'}
                          {viewingPeriod.obligation.frequencyType
                            ? ` • ${getFrequencyLabel(viewingPeriod.obligation.frequencyType)}`
                            : ''}
                        </span>
                      </div>
                    </div>

                    {viewingPeriod.obligation.legalBasis && (
                      <div className="tax-detail-row">
                        <Scale className="tax-detail-icon" />
                        <div>
                          <span className="tax-detail-label">Căn cứ pháp lý: </span>
                          <span>{viewingPeriod.obligation.legalBasis}</span>
                        </div>
                      </div>
                    )}

                    {viewingPeriod.obligation.description && (
                      <div className="tax-detail-row">
                        <FileText className="tax-detail-icon" />
                        <div>
                          <span className="tax-detail-label">Mô tả: </span>
                          <span>{viewingPeriod.obligation.description}</span>
                        </div>
                      </div>
                    )}

                    {viewingPeriod.obligation.sourceUrl && (
                      <div className="tax-detail-row">
                        <ExternalLink className="tax-detail-icon" />
                        <div>
                          <span className="tax-detail-label">Nguồn văn bản: </span>
                          {isSafeHttpUrl(viewingPeriod.obligation.sourceUrl) ? (
                            <a
                              href={viewingPeriod.obligation.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="tax-detail-link"
                            >
                              {viewingPeriod.obligation.sourceUrl}
                            </a>
                          ) : (
                            <span>{viewingPeriod.obligation.sourceUrl}</span>
                          )}
                        </div>
                      </div>
                    )}

                    {viewingPeriod.note && (
                      <div className="tax-detail-row">
                        <StickyNote className="tax-detail-icon" />
                        <div>
                          <span className="tax-detail-label">Ghi chú kỳ: </span>
                          <span>{viewingPeriod.note}</span>
                        </div>
                      </div>
                    )}

                    {viewingPeriod.evidenceDocument?.documentName && (
                      <div className="tax-detail-row">
                        <FileCheck2 className="tax-detail-icon text-emerald-600" />
                        <div>
                          <span className="tax-detail-label">Chứng từ bằng chứng: </span>
                          <span>{viewingPeriod.evidenceDocument.documentName}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="tax-detail-footer">
                    {onNavigate && /gtgt/i.test(viewingPeriod.obligation.obligationName) && (
                      <Button
                        variant="ghost"
                        onClick={() => {
                          setViewingPeriod(null);
                          onNavigate('tax-declarations');
                        }}
                      >
                        <FileText />
                        <span>Mở tờ khai GTGT</span>
                      </Button>
                    )}

                    {!isCompleted && (
                      <>
                        <Button
                          variant="ghost"
                          disabled={legalSubmitting}
                          onClick={() => {
                            const target = viewingPeriod;
                            setViewingPeriod(null);
                            onOpenEditLegalPeriod(target);
                          }}
                        >
                          <Pencil />
                          <span>Cập nhật</span>
                        </Button>
                        <Button
                          variant="primary"
                          disabled={legalSubmitting}
                          onClick={() => {
                            const target = viewingPeriod;
                            setViewingPeriod(null);
                            onOpenCompleteLegalPeriod(target);
                          }}
                        >
                          <CheckCircle2 />
                          <span>Hoàn thành</span>
                        </Button>
                      </>
                    )}

                    <Button
                      variant="ghost"
                      disabled={legalSubmitting}
                      className="tax-cal-delete-btn"
                      onClick={() => {
                        const target = viewingPeriod;
                        setViewingPeriod(null);
                        onDeleteLegalPeriod(target);
                      }}
                    >
                      <Trash2 />
                      <span>Xóa kỳ</span>
                    </Button>

                    <Button variant="secondary" onClick={() => setViewingPeriod(null)}>
                      Đóng
                    </Button>
                  </div>
                </div>
              );
            })()}
          </Modal>

          <Modal
            isOpen={Boolean(viewingDayOverflow)}
            onClose={() => setViewingDayOverflow(null)}
            title={
              viewingDayOverflow
                ? `Nghĩa vụ đến hạn ngày ${viewingDayOverflow.day}/${viewMonth}/${viewYear}`
                : ''
            }
            subtitle={
              viewingDayOverflow ? `${viewingDayOverflow.periods.length} kỳ thực hiện` : undefined
            }
          >
            {viewingDayOverflow && (
              <div className="tax-day-list">
                {viewingDayOverflow.periods.map((p) => {
                  const statusUi =
                    PERIOD_CAL_STATUS_UI[p.computedStatus] || PERIOD_CAL_STATUS_UI.PENDING;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      className="tax-day-list-item"
                      onClick={() => {
                        setViewingDayOverflow(null);
                        setViewingPeriod(p);
                      }}
                    >
                      <div className="tax-min-w-0">
                        <p className="tax-day-list-title">{p.obligation.obligationName}</p>
                        <p className="tax-day-list-sub">
                          {p.periodName} • {getPeriodRemainingLabel(p)}
                        </p>
                      </div>
                      <span className={statusUi.badgeClass}>{statusUi.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </Modal>
        </>
      )}

      {mode === 'declarations' && (
        <>
          <div className="tax-card-flush">
            <div className="tax-decl-header">
              <div className="tax-card-header-left">
                <div className="tax-icon-box tax-icon-box--blue-strong">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <div className="tax-row-inline tax-row-inline--wrap">
                    <h2 className="tax-card-title">
                      {!selectedDraftId
                        ? 'Bản xem trước Tờ khai thuế'
                        : selectedDraftStatus === ApprovalStatus.APPROVED
                          ? 'Tờ khai thuế'
                          : 'Bản nháp Tờ khai thuế'}{' '}
                      {taxCalculation?.periodName ||
                        (taxPeriodType === 'MONTH'
                          ? `Tháng ${taxPeriodValue}/${taxYear}`
                          : `Quý ${taxPeriodValue}/${taxYear}`)}
                    </h2>
                    {selectedStatusMeta && (
                      <span className={selectedStatusMeta.className}>{selectedStatusMeta.label}</span>
                    )}
                  </div>
                  <p className="tax-card-sub">
                    Mẫu số: 01/GTGT (Thông tư 80/2021/TT-BTC)
                    {selectedDraftRejectionReason ? ` • Lý do từ chối: ${selectedDraftRejectionReason}` : ''}
                  </p>
                </div>
              </div>

              <div className="tax-decl-actions">
                <div className="tax-period-picker" role="group" aria-label="Chọn kỳ tính thuế">
                  <select
                    value={taxPeriodType}
                    onChange={(e) => onChangeTaxPeriodType(e.target.value as TaxPeriodType)}
                    className="tax-period-select"
                    aria-label="Loại kỳ tính thuế"
                  >
                    <option value="QUARTER">Theo Quý</option>
                    <option value="MONTH">Theo Tháng</option>
                  </select>
                  <select
                    value={taxPeriodValue}
                    onChange={(e) => onChangeTaxPeriodValue(Number(e.target.value))}
                    className="tax-period-select"
                    aria-label="Giá trị kỳ tính thuế"
                  >
                    {taxPeriodType === 'QUARTER'
                      ? [1, 2, 3, 4].map((q) => (
                          <option key={q} value={q}>
                            Quý {q}
                          </option>
                        ))
                      : Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                          <option key={m} value={m}>
                            Tháng {m}
                          </option>
                        ))}
                  </select>
                  <select
                    value={taxYear}
                    onChange={(e) => onChangeTaxYear(Number(e.target.value))}
                    className="tax-period-select"
                    aria-label="Năm tính thuế"
                  >
                    {[todayYear - 2, todayYear - 1, todayYear, todayYear + 1].map((yr) => (
                      <option key={yr} value={yr}>
                        Năm {yr}
                      </option>
                    ))}
                  </select>
                </div>

                <Button variant="secondary" isLoading={taxLoading} onClick={onPreviewTax}>
                  <RefreshCw className={`w-3.5 h-3.5 ${taxLoading ? 'animate-spin' : ''}`} />
                  <span>{approvedDraftForPeriodId ? 'Đối chiếu HĐ hiện tại' : 'Tính lại số liệu'}</span>
                </Button>
                <Button variant="secondary" onClick={onToggleFormulaBox}>
                  <Calculator className="w-3.5 h-3.5" />
                  <span>Xem công thức</span>
                </Button>
                <Button variant="secondary" onClick={onOpenTaxPreviewModal} disabled={!taxCalculation}>
                  <Eye className="w-3.5 h-3.5" />
                  <span>Bảng kê HĐ &amp; Xem in</span>
                </Button>
                <Button
                  variant="secondary"
                  disabled={!taxCalculation}
                  onClick={() =>
                    printOfficialVat01Element(
                      mainSheetRef.current,
                      selectedDraftTitle || `To-khai-01-GTGT-${taxCalculation?.periodName || ''}`
                    )
                  }
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>In A4</span>
                </Button>
                <Button
                  variant="primary"
                  isLoading={taxSubmitting}
                  disabled={
                    selectedDraftStatus === ApprovalStatus.APPROVED ||
                    Boolean(approvedDraftForPeriodId)
                  }
                  onClick={onGenerateDraft}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {taxSubmitting
                      ? 'Đang tạo...'
                      : approvedDraftForPeriodId
                        ? 'Đã phê duyệt'
                        : 'Tạo bản nháp'}
                  </span>
                </Button>
              </div>
            </div>

            {showFormulaBox && (
              <div className="tax-formula-box">
                Công thức Mẫu 01/GTGT: <strong>[36] = [35] - [25]</strong>;{' '}
                <strong>[40] = Thuế phát sinh dương trừ [22]</strong> = {formatVND(ind?.item40_taxPayable)};{' '}
                <strong>[43] = Thuế chưa khấu trừ chuyển kỳ sau</strong> = {formatVND(ind?.item43_taxCarriedForward)}.
              </div>
            )}

            {taxLoading && !taxCalculation ? (
              <div className="tax-table-wrap">
                <table className="tax-table">
                  <thead>
                    <tr>
                      <th className="tax-th-code">Chỉ tiêu</th>
                      <th>Nội dung chỉ tiêu theo Mẫu 01/GTGT</th>
                      <th className="tax-text-center">Giá trị HHDV</th>
                      <th className="tax-text-right">Thuế GTGT (VND)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <SkeletonTableRows rows={8} cols={4} />
                  </tbody>
                </table>
              </div>
            ) : taxCalculation ? (
              <>
                <div className="tax-quick-strip">
                  <div className="tax-quick-strip-badges">
                    <span className="tax-badge tax-badge--blue">
                      1. Chọn kỳ &rarr; 2. Kiểm tra HĐ &rarr; 3. Tạo nháp &rarr; 4. Phê duyệt &amp; Xuất Excel
                    </span>
                    <span className="tax-badge tax-badge--emerald">
                      [25] Khấu trừ: {formatVND(ind?.item25_deductibleInputTax)} ({validInputCount} HĐ hợp lệ)
                    </span>
                    <span className="tax-badge tax-badge--slate">
                      [35] Đầu ra: {formatVND(ind?.item35_totalOutputTax)} ({outSummary?.totalInvoicesCount ?? 0} HĐ)
                    </span>
                    <span className="tax-status-pill">
                      {(ind?.item40_taxPayable || 0) > 0
                        ? `[40] Phải nộp: ${formatVND(ind?.item40_taxPayable)}`
                        : `[43] Chuyển kỳ sau: ${formatVND(ind?.item43_taxCarriedForward)}`}
                    </span>
                  </div>
                  <p className="tax-quick-strip-hint">
                    {selectedDraftId && selectedDraftStatus === ApprovalStatus.APPROVED ? (
                      <>
                        Kỳ này đã <strong>phê duyệt chính thức</strong> — số liệu in A4 và xuất
                        Excel đồng nhất theo bản đã chốt.
                      </>
                    ) : approvedDraftForPeriodId ? (
                      <>
                        Đang xem số liệu <strong>đối chiếu hóa đơn hiện tại</strong> (chưa lưu) — Kỳ
                        này đã chốt hồ sơ chính thức.{' '}
                        <button
                          type="button"
                          onClick={() => onSelectDraft(approvedDraftForPeriodId)}
                          className="tax-link-btn"
                        >
                          Quay lại bản đã duyệt
                        </button>
                      </>
                    ) : selectedDraftId ? (
                      <>
                        Đang xem bản nháp đã lưu — bấm <strong>Tính lại số liệu</strong> để cập
                        nhật theo hóa đơn mới nhất.
                      </>
                    ) : (
                      <>
                        Nhập trực tiếp chỉ tiêu <strong>[22]</strong> hoặc chọn{' '}
                        <strong>[01a] / [02] / [03]</strong> ngay trên tờ khai — số liệu tự động
                        cập nhật.
                      </>
                    )}
                  </p>
                </div>

                {taxCalculation.aiSummary?.executiveExplanation && (
                  <div className="tax-formula-box">
                    <div className="tax-row-inline tax-row-inline--wrap">
                      <Sparkles className="w-3.5 h-3.5 text-[#197a42] shrink-0" />
                      <strong>Giải trình AI Agent:</strong>
                      <span>{taxCalculation.aiSummary.executiveExplanation}</span>
                    </div>
                    {taxCalculation.aiSummary.warnings?.length > 0 && (
                      <div className="mt-1.5 space-y-0.5 text-rose-700">
                        {taxCalculation.aiSummary.warnings.map((w, i) => (
                          <div key={i}>• {w}</div>
                        ))}
                      </div>
                    )}
                    {taxCalculation.aiSummary.disclaimer && (
                      <div className="mt-1 text-slate-500">
                        {taxCalculation.aiSummary.disclaimer}
                      </div>
                    )}
                  </div>
                )}

                <OfficialVat01Form
                  calculation={taxCalculation}
                  sheetRef={mainSheetRef}
                  variant="page"
                  editableItem22={!selectedDraftId && !approvedDraftForPeriodId}
                  item22Input={item22Input}
                  onChangeItem22Input={onChangeItem22Input}
                />
              </>
            ) : (
              <div className="p-6 text-center text-xs text-slate-500">
                Chưa tải được dữ liệu tờ khai thuế. Bấm &quot;Tính lại số liệu&quot; để đồng bộ.
              </div>
            )}

            <div className="tax-drafts-section">
              <div className="tax-drafts-header">
                <h3 className="tax-drafts-heading">
                  Danh sách bản nháp Tờ khai năm {taxYear} ({taxDrafts.length})
                </h3>
              </div>

              {rejectDraftId && (
                <div className="tax-reject-box">
                  <input
                    type="text"
                    value={rejectReasonText}
                    onChange={(e) => onChangeRejectReasonText(e.target.value)}
                    placeholder="Nhập lý do từ chối bản nháp..."
                    className="tax-input-text"
                  />
                  <Button
                    variant="danger"
                    isLoading={taxSubmitting}
                    onClick={() => onApproveDraft(rejectDraftId, 'REJECTED', rejectReasonText)}
                  >
                    Xác nhận từ chối
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      onOpenRejectBox(null);
                      onChangeRejectReasonText('');
                    }}
                  >
                    Hủy
                  </Button>
                </div>
              )}

              {taxLoading && taxDrafts.length === 0 ? (
                <SkeletonCardList count={2} cols={2} />
              ) : taxDrafts.length === 0 ? (
                <p className="tax-drafts-empty">Chưa có bản nháp nào được lưu cho năm {taxYear}.</p>
              ) : (
                <div className="tax-drafts-grid">
                  {taxDrafts.map((draft, idx) => {
                    const draftMeta = DRAFT_STATUS_UI[draft.status];
                    return (
                      <div
                        key={draft.id}
                        onClick={() => onSelectDraft(draft.id)}
                        className={`tax-draft-card ${selectedDraftId === draft.id ? 'tax-draft-card--active' : ''}`}
                      >
                        <div className="tax-min-w-0">
                          <p className="tax-draft-title" title={`ID hệ thống: #${draft.id}`}>
                            {idx + 1} • {draft.title}
                          </p>
                          <p className="tax-draft-meta">
                            Phải nộp [40]: {formatVND(draft.item40_taxPayable)} • Khấu trừ [43]:{' '}
                            {formatVND(draft.item43_taxCarriedForward)} • Hợp lệ:{' '}
                            {draft.validInvoicesCount} • Loại: {draft.invalidInvoicesCount}
                          </p>
                        </div>
                        <div className="tax-draft-actions">
                          <span className={draftMeta.className}>{draftMeta.label}</span>
                          {draft.status === ApprovalStatus.PENDING && (
                            <>
                              <Button
                                variant="primary"
                                isLoading={taxSubmitting}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onApproveDraft(draft.id, 'APPROVED');
                                }}
                              >
                                Phê duyệt tờ khai
                              </Button>
                              <Button
                                variant="danger"
                                isLoading={taxSubmitting}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenRejectBox(draft.id);
                                }}
                              >
                                Từ chối
                              </Button>
                            </>
                          )}
                          <Button
                            variant="secondary"
                            onClick={(e) => {
                              e.stopPropagation();
                              onPreviewDraft(draft.id);
                            }}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Xem</span>
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={(e) => {
                              e.stopPropagation();
                              onExportTaxExcel(draft.id);
                            }}
                          >
                            Excel
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="tax-card">
            <div className="tax-audit-header">
              <div className="tax-row-inline">
                <ShieldCheck className="w-5 h-5 text-[#197a42]" />
                <h2 className="tax-card-title">Kiểm tra rủi ro hóa đơn trước khi nộp</h2>
              </div>
              <span className="tax-badge tax-badge--emerald">{validInputCount}/{totalInputCount} Hóa đơn hợp lệ</span>
            </div>

            <div className="tax-audit-grid">
              <div className="tax-audit-card tax-audit-card--ok">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="tax-audit-title">Đối soát hóa đơn đầu vào</p>
                  <p className="tax-audit-desc">
                    Đã đối soát <strong>{validInputCount}/{totalInputCount} hóa đơn đầu vào</strong> hợp lệ đưa vào khấu trừ kỳ này.
                  </p>
                </div>
              </div>

              <div className="tax-audit-card tax-audit-card--ok">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="tax-audit-title">Hóa đơn đầu ra ghi nhận</p>
                  <p className="tax-audit-desc">
                    Đã tổng hợp <strong>{outSummary?.totalInvoicesCount ?? 0} hóa đơn bán ra</strong> với tổng doanh thu {formatVND(ind?.item34_totalRevenue)}.
                  </p>
                </div>
              </div>

              {invalidInputCount > 0 ? (
                (inSummary?.invalidInvoices || []).slice(0, 2).map((inv) => (
                  <div key={inv.id} className="tax-audit-card tax-audit-card--warn">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div className="tax-flex-1">
                      <div className="tax-row-between">
                        <p className="tax-audit-warn-title">
                          HĐ #{inv.invoiceNumber} — {inv.supplierName}
                        </p>
                        <button type="button" onClick={() => onNavigate?.('invoices')} className="tax-link-danger">
                          Xử lý ngay
                        </button>
                      </div>
                      <p className="tax-audit-warn-desc">{inv.warnings?.join('; ')}</p>
                    </div>
                  </div>
                ))
              ) : (
                <div className="tax-audit-card tax-audit-card--ok tax-audit-card--span2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="tax-audit-title">Không phát hiện hóa đơn đầu vào bị loại trừ</p>
                    <p className="tax-audit-desc">
                      Không có hóa đơn trùng lặp, sai MST người mua hoặc bị từ chối thanh toán trong kỳ.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="tax-footer-banner">
            <div className="tax-footer-left">
              <div className="tax-icon-box tax-icon-box--blue-strong">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <p className="tax-footer-title">Tự động chuẩn hóa Tờ khai Mẫu 01/GTGT &amp; BHXH Việt Nam</p>
                <p className="tax-footer-desc">
                  Tương thích phần mềm HTKK, eTax thuedientu.gdt.gov.vn và cổng Dịch vụ công BHXH baohiemxahoi.gov.vn
                </p>
              </div>
            </div>

            <div className="tax-footer-actions">
              <button type="button" onClick={() => onNavigate?.('gemini')} className="tax-btn-gemini">
                <Sparkles className="w-3.5 h-3.5 text-[#197a42]" />
                <span>Phân tích số liệu cùng Gemini</span>
              </button>
            </div>
          </div>
        </>
      )}

      <TaxCalendarModals
        showHistoryModal={showHistoryModal}
        onCloseHistoryModal={onCloseHistoryModal}
        filingHistory={filingHistory}
      />

      <TaxDeclarationPreviewModal
        isOpen={showTaxPreviewModal}
        onClose={onCloseTaxPreviewModal}
        calculation={taxCalculation}
        draftId={selectedDraftId}
        approvedDraftForPeriodId={approvedDraftForPeriodId}
        draftTitle={selectedDraftTitle}
        draftStatus={selectedDraftStatus}
        activeTab={taxPreviewTab}
        onChangeTab={onChangeTaxPreviewTab}
        isSubmitting={taxSubmitting}
        onGenerateDraft={onGenerateDraft}
        onExportExcel={onExportTaxExcel}
      />
    </div>
  );
};