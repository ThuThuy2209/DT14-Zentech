// src/components/web/tax-calendar/TaxCalendarContent.tsx
import React, { useRef } from 'react';
import { LegalObligationsSection } from './LegalObligationsSection';
import type {
  CreateLegalObligationPayload,
  LegalObligationPeriodData,
  LegalObligationTypeItem,
  UpdateObligationPeriodPayload,
} from '../../../services/legalService';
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
  Bell,
  HeartPulse,
  Settings,
  CreditCard,
  Check,
  Eye,
  Pencil,
} from 'lucide-react';
import type {
  CalendarDayCell,
  FilingHistoryItem,
  InsuranceConfig,
  InsuranceHistoryItem,
} from '../../../pages/tax-calendar/tax.types';
import { formatVnDate, getTodayVnIso } from '../../../utils/dateVn';
import { formatVND } from '../../../utils/format';
import { getActiveTenantInfo } from '../../../utils/tenantContext';
import { TaxCalendarModals } from './TaxCalendarModals';
import {
  TaxDeclarationPreviewModal,
  type TaxPreviewTab,
} from './TaxDeclarationPreviewModal';
import { OfficialVat01Form, printOfficialVat01Element } from './OfficialVat01Form';
import { Button, SkeletonCardList, SkeletonTableRows } from '../../common';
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

interface TaxCalendarContentProps {
  mode?: 'calendar' | 'declarations';
  onNavigate?: (tab: string) => void;
  currentMonth: string;
  viewYear: number;
  viewMonth: number;
  currentQuarter: number;
  todayDay: number;
  todayMonth: number;
  todayYear: number;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  calendarDays: CalendarDayCell[];
  insuranceConfig: InsuranceConfig;
  onChangeInsuranceConfig: React.Dispatch<React.SetStateAction<InsuranceConfig>>;
  totalInsuranceAmount: number;
  employerAmount: number;
  employeeAmount: number;
  daysUntilInsurance: number;
  isInsuranceReminderActive: boolean;
  onMarkAsPaid: () => void;
  showInsuranceModal: boolean;
  onOpenInsuranceModal: () => void;
  onCloseInsuranceModal: () => void;
  showPaymentModal: boolean;
  onOpenPaymentModal: () => void;
  onClosePaymentModal: () => void;
  showHistoryModal: boolean;
  onOpenHistoryModal: () => void;
  onCloseHistoryModal: () => void;
  legalPeriods: LegalObligationPeriodData[];
  calendarLegalPeriods: LegalObligationPeriodData[];
  legalTypes: LegalObligationTypeItem[];
  legalFilterStatus: string;
  onChangeLegalFilterStatus: (status: string) => void;
  legalLoading: boolean;
  legalSubmitting: boolean;
  showCreateLegalModal: boolean;
  onOpenCreateLegalModal: () => void;
  onCloseCreateLegalModal: () => void;
  createLegalForm: CreateLegalObligationPayload;
  onChangeCreateLegalForm: (next: CreateLegalObligationPayload) => void;
  onSubmitCreateLegal: (e: React.FormEvent) => void;
  onCompleteLegalPeriod: (periodId: number) => void;
  editingLegalPeriod: LegalObligationPeriodData | null;
  editLegalPeriodForm: UpdateObligationPeriodPayload;
  onOpenEditLegalPeriod: (period: LegalObligationPeriodData) => void;
  onCloseEditLegalPeriod: () => void;
  onChangeEditLegalPeriodForm: (next: UpdateObligationPeriodPayload) => void;
  onSubmitEditLegalPeriod: (e: React.FormEvent) => void;
  insuranceHistory: InsuranceHistoryItem[];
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
  currentQuarter,
  todayDay,
  todayMonth,
  todayYear,
  onPrevMonth,
  onNextMonth,
  selectedDay,
  onSelectDay,
  calendarDays,
  insuranceConfig,
  onChangeInsuranceConfig,
  totalInsuranceAmount,
  employerAmount,
  employeeAmount,
  daysUntilInsurance,
  isInsuranceReminderActive,
  onMarkAsPaid,
  showInsuranceModal,
  onOpenInsuranceModal,
  onCloseInsuranceModal,
  showPaymentModal,
  onOpenPaymentModal,
  onClosePaymentModal,
  showHistoryModal,
  onOpenHistoryModal,
  onCloseHistoryModal,
  legalPeriods,
  calendarLegalPeriods,
  legalTypes,
  legalFilterStatus,
  onChangeLegalFilterStatus,
  legalLoading,
  legalSubmitting,
  showCreateLegalModal,
  onOpenCreateLegalModal,
  onCloseCreateLegalModal,
  createLegalForm,
  onChangeCreateLegalForm,
  onSubmitCreateLegal,
  onCompleteLegalPeriod,
  editingLegalPeriod,
  editLegalPeriodForm,
  onOpenEditLegalPeriod,
  onCloseEditLegalPeriod,
  onChangeEditLegalPeriodForm,
  onSubmitEditLegalPeriod,
  insuranceHistory,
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
  const auditProgress =
    totalInputCount > 0 ? Math.round((validInputCount / totalInputCount) * 100) : 100;
  const selectedStatusMeta = selectedDraftStatus ? DRAFT_STATUS_UI[selectedDraftStatus] : null;
  const tenantInfo = getActiveTenantInfo();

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
  const selectedDayPeriods = periodsByDay.get(selectedDay) ?? [];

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

        <div className="tax-header-actions">
          {mode === 'calendar' ? (
            <button type="button" onClick={onOpenInsuranceModal} className="tax-btn-amber-outline">
              <HeartPulse className="w-3.5 h-3.5 text-amber-600" />
              <span>Ước tính BHXH</span>
            </button>
          ) : (
            <>
              <Button variant="secondary" onClick={onOpenHistoryModal}>
                <History className="w-3.5 h-3.5 text-slate-500" />
                <span>Lịch sử nộp tờ khai</span>
              </Button>
              <Button variant="primary" onClick={() => onExportTaxExcel()}>
                <Download className="w-4 h-4" />
                <span>Xuất Excel (.xlsx)</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {mode === 'calendar' && (
        <>
          {isInsuranceReminderActive ? (
            <div className="tax-reminder-banner">
              <div className="tax-reminder-row">
                <div className="tax-reminder-content">
                  <div className="tax-reminder-icon">
                    <Bell className="w-5 h-5 animate-bounce" />
                  </div>
                  <div>
                    <div className="tax-reminder-tags">
                      <span className="tax-tag-urgent">NHẮC NHỞ BHXH (CẤU HÌNH TẠM)</span>
                      <span className="tax-badge tax-badge--rose">
                        <Clock className="w-3 h-3" />
                        Còn {daysUntilInsurance} ngày nữa (Hạn: {insuranceConfig.deadlineDay}/{viewMonth}/{viewYear})
                      </span>
                      <span className="tax-badge tax-badge--amber">
                        Nhắc trước {insuranceConfig.remindDaysBefore} ngày
                      </span>
                    </div>
                    <h2 className="tax-reminder-title">
                      Ước tính đóng BHXH - BHYT - BHTN Tháng {viewMonth}/{viewYear}
                    </h2>
                    <p className="tax-reminder-desc">
                      Ước tính cho {insuranceConfig.employeesCount} lao động với số tiền{' '}
                      <strong>{totalInsuranceAmount.toLocaleString('vi-VN')} đ</strong>
                      {insuranceConfig.agencyName ? (
                        <>
                          {' '}tại <strong>{insuranceConfig.agencyName}</strong>
                        </>
                      ) : null}
                      . Thông số này chỉ lưu tạm trong phiên hiện tại.
                    </p>
                  </div>
                </div>

                <div className="tax-reminder-actions">
                  <button type="button" onClick={onOpenPaymentModal} className="tax-btn-amber-solid">
                    <CreditCard className="w-4 h-4" />
                    <span>Xem thông tin nộp tiền</span>
                  </button>

                  <Button variant="secondary" onClick={onMarkAsPaid}>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Đánh dấu đã nộp</span>
                  </Button>

                  <Button variant="secondary" onClick={onOpenInsuranceModal} title="Cài đặt thông số nhắc nhở" className="tax-btn-icon-pad">
                    <Settings className="w-4 h-4 text-slate-500" />
                  </Button>
                </div>
              </div>
            </div>
          ) : insuranceConfig.isPaid ? (
            <div className="tax-paid-banner">
              <div className="tax-notice-left">
                <div className="tax-icon-box tax-icon-box--emerald-soft">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <p className="tax-paid-title">
                    Đã đánh dấu tạm đã nộp BHXH Tháng {viewMonth}/{viewYear}
                    {totalInsuranceAmount > 0 ? ` (${totalInsuranceAmount.toLocaleString('vi-VN')} đ)` : ''}
                  </p>
                  <p className="tax-paid-meta">
                    {insuranceConfig.paidDate ? `Đánh dấu lúc ${insuranceConfig.paidDate} • ` : ''}
                    Trạng thái lưu tạm trên phiên làm việc hiện tại (chưa đồng bộ DB hoặc sổ quỹ).
                  </p>
                </div>
              </div>
              <div className="tax-row-inline">
                <button
                  type="button"
                  onClick={() => onChangeInsuranceConfig((prev) => ({ ...prev, isPaid: false }))}
                  className="tax-link-btn"
                >
                  Hủy đánh dấu
                </button>
                <Button variant="secondary" onClick={onOpenInsuranceModal}>
                  Cấu hình BHXH
                </Button>
              </div>
            </div>
          ) : null}

          <div className="tax-main-grid">
            <div className="tax-col-left tax-col-stack">
              <div className="tax-card">
                <div className="tax-card-header">
                  <div className="tax-card-header-left">
                    <div className="tax-icon-box tax-icon-box--blue">
                      <CalendarIcon className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="tax-card-title">Lịch Thuế &amp; Nghĩa vụ Bảo hiểm</h2>
                      <p className="tax-card-sub">Tháng {viewMonth} Năm {viewYear} • Giờ Hà Nội (GMT+7)</p>
                    </div>
                  </div>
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

                <div className="tax-calendar-grid">
                  {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => (
                    <div key={d} className="tax-calendar-weekday">{d}</div>
                  ))}
                  {calendarDays.map((d, index) => {
                    const isSelected = d.isCurrentMonth && selectedDay === d.day;
                    const dayPeriods = d.isCurrentMonth ? periodsByDay.get(d.day) ?? [] : [];
                    const hasOverdue = dayPeriods.some(
                      (p) => p.computedStatus === LegalPeriodComputedStatus.OVERDUE
                    );
                    const hasUpcoming = dayPeriods.some(
                      (p) =>
                        p.computedStatus === LegalPeriodComputedStatus.UPCOMING ||
                        p.computedStatus === LegalPeriodComputedStatus.IN_PROGRESS ||
                        p.computedStatus === LegalPeriodComputedStatus.NEEDS_VERIFICATION
                    );
                    const hasPending = dayPeriods.some(
                      (p) => p.computedStatus === LegalPeriodComputedStatus.PENDING
                    );
                    const hasCompleted = dayPeriods.some(
                      (p) => p.computedStatus === LegalPeriodComputedStatus.COMPLETED
                    );

                    const dayStateClass = [
                      hasOverdue
                        ? 'tax-calendar-day--urgent'
                        : hasPending
                          ? 'tax-calendar-day--due'
                          : hasUpcoming || hasCompleted
                            ? 'tax-calendar-day--info'
                            : d.isToday
                              ? 'tax-calendar-day--today'
                              : '',
                      isSelected ? 'tax-calendar-day--selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ');

                    return (
                      <button
                        key={index}
                        type="button"
                        disabled={!d.isCurrentMonth}
                        onClick={() => d.isCurrentMonth && onSelectDay(d.day)}
                        className={`tax-calendar-cell ${!d.isCurrentMonth ? 'tax-calendar-cell--disabled' : ''}`}
                      >
                        <span className={`tax-calendar-day ${dayStateClass}`}>{d.day}</span>
                        <div className="tax-calendar-dots">
                          {d.isToday && <span className="tax-dot tax-dot--blue" title="Hôm nay" />}
                          {hasOverdue && <span className="tax-dot tax-dot--rose" title="Có nghĩa vụ quá hạn" />}
                          {hasUpcoming && (
                            <span className="tax-dot tax-dot--amber" title="Sắp đến hạn / Đang thực hiện" />
                          )}
                          {hasPending && <span className="tax-dot tax-dot--purple" title="Chưa đến hạn" />}
                          {hasCompleted && (
                            <span className="tax-dot tax-dot--emerald" title="Đã hoàn thành" />
                          )}
                        </div>
                      </button>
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
                    <span className="tax-legend-dot tax-legend-dot--blue" />
                    <span>Hôm nay ({todayDay}/{todayMonth}/{todayYear})</span>
                  </div>
                </div>
              </div>

              <div className="tax-col-stack">
                {selectedDayPeriods.length > 0 ? (
                  selectedDayPeriods.map((period) => {
                    const isCompleted = period.computedStatus === LegalPeriodStatus.COMPLETED;
                    const isOverdue = period.computedStatus === LegalPeriodComputedStatus.OVERDUE;
                    const isUpcoming =
                      period.computedStatus === LegalPeriodComputedStatus.UPCOMING ||
                      period.computedStatus === LegalPeriodComputedStatus.IN_PROGRESS ||
                      period.computedStatus === LegalPeriodComputedStatus.NEEDS_VERIFICATION;

                    const cardTone = isCompleted
                      ? 'tax-event-card--emerald'
                      : isOverdue
                        ? 'tax-event-card--rose'
                        : isUpcoming
                          ? 'tax-event-card--amber'
                          : 'tax-event-card--purple';
                    const iconTone = isCompleted
                      ? 'tax-icon-box--emerald-solid'
                      : isOverdue
                        ? 'tax-icon-box--rose-solid'
                        : isUpcoming
                          ? 'tax-icon-box--amber-solid'
                          : 'tax-icon-box--purple-solid';
                    const badgeTone = isCompleted
                      ? 'tax-badge--emerald'
                      : isOverdue
                        ? 'tax-badge--rose'
                        : isUpcoming
                          ? 'tax-badge--amber'
                          : 'tax-badge--purple';

                    return (
                      <div key={period.id} className={`tax-event-card ${cardTone}`}>
                        <div className={`tax-icon-box ${iconTone}`}>
                          {isCompleted ? (
                            <Check className="w-4 h-4" />
                          ) : isOverdue ? (
                            <AlertTriangle className="w-4 h-4" />
                          ) : (
                            <Clock className="w-4 h-4" />
                          )}
                        </div>
                        <div className="tax-flex-1">
                          <div className="tax-event-header">
                            <div className="tax-row-inline tax-row-inline--wrap">
                              <h3 className="tax-event-title">{period.obligation.obligationName}</h3>
                              {period.obligation.obligationType?.typeName && (
                                <span className="tax-badge tax-badge--blue">
                                  {period.obligation.obligationType.typeName}
                                </span>
                              )}
                            </div>
                            <span className={`tax-badge ${badgeTone}`}>
                              {getPeriodRemainingLabel(period)}
                            </span>
                          </div>
                          <p className="tax-event-desc">
                            Kỳ: {period.periodName} • Hạn chót: {formatVnDate(period.dueDate)}
                            {period.obligation.legalBasis
                              ? ` • Căn cứ: ${period.obligation.legalBasis}`
                              : ''}
                          </p>
                          {period.note && (
                            <p className="tax-event-desc">Ghi chú: {period.note}</p>
                          )}
                          {!isCompleted && (
                            <div className="tax-row-inline mt-2">
                              <Button
                                variant="ghost"
                                disabled={legalSubmitting}
                                onClick={() => onOpenEditLegalPeriod(period)}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                                <span>Cập nhật</span>
                              </Button>
                              <Button
                                variant="secondary"
                                isLoading={legalSubmitting}
                                onClick={() => onCompleteLegalPeriod(period.id)}
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Hoàn thành</span>
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="tax-event-card tax-event-card--emerald">
                    <div className="tax-icon-box tax-icon-box--emerald-solid">
                      <Check className="w-4 h-4" />
                    </div>
                    <div className="tax-flex-1">
                      <div className="tax-event-header">
                        <h3 className="tax-event-title">
                          Ngày {selectedDay}/{viewMonth}/{viewYear}: Không có nghĩa vụ pháp lý nào đến hạn
                        </h3>
                        <span className="tax-badge tax-badge--emerald">Trống lịch</span>
                      </div>
                      <p className="tax-event-desc">
                        Chưa có kỳ nghĩa vụ pháp lý nào được ghi nhận đến hạn ngày này cho{' '}
                        {taxCalculation?.company?.name || tenantInfo.shortCompanyLabel}.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="tax-col-right tax-col-stack">
              <div className="tax-card tax-col-stack">
                <div className="tax-row-between">
                  <span className="tax-section-label">THÔNG TIN PHÁP LÝ DOANH NGHIỆP</span>
                </div>

                <div className="tax-company-box">
                  <div className="tax-icon-box tax-icon-box--lg tax-icon-box--blue-strong">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div className="tax-min-w-0">
                    <h3 className="tax-company-name">
                      {taxCalculation?.company?.name || tenantInfo.companyName}
                    </h3>
                    <p className="tax-company-mst">
                      MST: {taxCalculation?.company?.taxCode || tenantInfo.taxCode || 'Chưa cập nhật'}
                      {insuranceConfig.unitCode ? ` • Mã BHXH: ${insuranceConfig.unitCode}` : ''}
                    </p>
                  </div>
                </div>

                <div className="tax-company-grid">
                  <div className="tax-info-tile">
                    <span className="tax-tile-label">Đại diện pháp luật</span>
                    <span className="tax-tile-value">
                      {taxCalculation?.company?.representative || tenantInfo.representative || 'Chưa cập nhật'}
                    </span>
                  </div>
                  <div className="tax-info-tile">
                    <span className="tax-tile-label">Cơ quan quản lý BHXH</span>
                    <span className="tax-tile-value">
                      {insuranceConfig.agencyName || 'Chưa cấu hình'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="tax-card tax-col-stack">
                <div className="tax-row-between">
                  <h3 className="tax-progress-title">
                    Tiến độ hồ sơ {taxCalculation?.periodName || `Quý ${currentQuarter}/${viewYear}`}
                  </h3>
                  <span className="tax-progress-percent">{auditProgress}% Hợp lệ</span>
                </div>

                <div className="tax-progress-bar">
                  <div className="tax-progress-fill" style={{ width: `${auditProgress}%` }} />
                </div>

                <div className="tax-stats-3col">
                  <div className="tax-stat-box">
                    <span className="tax-stat-label">Đầu ra</span>
                    <span className="tax-stat-value tax-stat-value--emerald">{outSummary?.totalInvoicesCount ?? 0} HĐ</span>
                  </div>
                  <div className="tax-stat-box">
                    <span className="tax-stat-label">Đầu vào hợp lệ</span>
                    <span className="tax-stat-value tax-stat-value--blue">{validInputCount}/{totalInputCount} HĐ</span>
                  </div>
                  <div className="tax-stat-box">
                    <span className="tax-stat-label">Loại trừ</span>
                    <span className="tax-stat-value tax-stat-value--rose">{invalidInputCount} HĐ</span>
                  </div>
                </div>

                <div className="tax-ai-note">
                  <Sparkles className="w-4 h-4 text-[#197a42] shrink-0 mt-0.5" />
                  <p>
                    Hệ thống tự động đối soát {totalInputCount} hóa đơn đầu vào và {outSummary?.totalInvoicesCount ?? 0} hóa đơn bán ra để tổng hợp lên Tờ khai Mẫu 01/GTGT.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <LegalObligationsSection
            viewMonth={viewMonth}
            viewYear={viewYear}
            periods={legalPeriods}
            obligationTypes={legalTypes}
            filterStatus={legalFilterStatus}
            onChangeFilterStatus={onChangeLegalFilterStatus}
            isLoading={legalLoading}
            isSubmitting={legalSubmitting}
            showCreateModal={showCreateLegalModal}
            onOpenCreateModal={onOpenCreateLegalModal}
            onCloseCreateModal={onCloseCreateLegalModal}
            createForm={createLegalForm}
            onChangeCreateForm={onChangeCreateLegalForm}
            onSubmitCreate={onSubmitCreateLegal}
            onCompletePeriod={onCompleteLegalPeriod}
            editingPeriod={editingLegalPeriod}
            editPeriodForm={editLegalPeriodForm}
            onOpenEditPeriod={onOpenEditLegalPeriod}
            onCloseEditPeriod={onCloseEditLegalPeriod}
            onChangeEditPeriodForm={onChangeEditLegalPeriodForm}
            onSubmitEditPeriod={onSubmitEditLegalPeriod}
          />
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
                      Bản nháp Tờ khai thuế{' '}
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
                      ? 'Đang lưu...'
                      : approvedDraftForPeriodId
                        ? 'Đã phê duyệt'
                        : 'Lưu bản nháp'}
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

              <Button
                variant="secondary"
                onClick={() =>
                  printOfficialVat01Element(
                    mainSheetRef.current,
                    selectedDraftTitle || `To-khai-01-GTGT-${taxCalculation?.periodName || ''}`
                  )
                }
                disabled={!taxCalculation}
              >
                <Printer className="w-3.5 h-3.5 text-slate-500" />
                <span>In Mẫu 01/GTGT (A4)</span>
              </Button>

              <Button variant="primary" onClick={() => onExportTaxExcel()}>
                <Download className="w-4 h-4" />
                <span>Xuất Excel (.xlsx) Mẫu 01/GTGT</span>
              </Button>
            </div>
          </div>
        </>
      )}

      <TaxCalendarModals
        companyName={taxCalculation?.company.name}
        taxCode={taxCalculation?.company.taxCode}
        periodLabel={`${String(viewMonth).padStart(2, '0')}/${viewYear}`}
        showInsuranceModal={showInsuranceModal}
        onCloseInsuranceModal={onCloseInsuranceModal}
        insuranceConfig={insuranceConfig}
        onChangeInsuranceConfig={onChangeInsuranceConfig}
        totalInsuranceAmount={totalInsuranceAmount}
        employerAmount={employerAmount}
        employeeAmount={employeeAmount}
        insuranceHistory={insuranceHistory}
        showPaymentModal={showPaymentModal}
        onClosePaymentModal={onClosePaymentModal}
        onMarkAsPaid={onMarkAsPaid}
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