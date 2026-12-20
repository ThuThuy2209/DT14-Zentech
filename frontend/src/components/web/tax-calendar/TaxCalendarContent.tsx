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
} from 'lucide-react';
import type {
  CalendarDayCell,
  FilingHistoryItem,
  InsuranceConfig,
  InsuranceHistoryItem,
} from '../../../pages/tax-calendar/tax.types';
import { getDaysRemainingText } from '../../../utils/dateVn';
import { formatVND } from '../../../utils/format';
import { getActiveTenantInfo } from '../../../utils/tenantContext';
import { TaxCalendarModals } from './TaxCalendarModals';
import {
  TaxDeclarationPreviewModal,
  type TaxPreviewTab,
} from './TaxDeclarationPreviewModal';
import { OfficialVat01Form, printOfficialVat01Element } from './OfficialVat01Form';
import { Button, SkeletonCardList, SkeletonTableRows } from '../../common';
import { ApprovalStatus } from '../../../constants/status.constant';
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

  return (
    <div className="tax-page">
      <div className="tax-header">
        <div>
          <div className="text-xs font-semibold text-slate-400 mb-1">
            {mode === 'declarations' ? 'KẾ TOÁN / ' : 'PHÁP LÝ / '}
            <span className="text-slate-700">
              {mode === 'declarations' ? 'Tờ khai thuế' : 'Lịch nghĩa vụ pháp lý'}
            </span>
          </div>
          <h1 className="tax-title">
            {mode === 'declarations' ? 'Tờ khai thuế' : 'Lịch nghĩa vụ pháp lý'}
          </h1>
        </div>

        <div className="tax-header-actions">
          {onNavigate && (
            <Button variant="secondary" onClick={() => onNavigate('dashboard')}>
              ← Về Tổng quan
            </Button>
          )}
          {mode === 'calendar' ? (
            <button type="button" onClick={onOpenInsuranceModal} className="tax-btn-amber-outline">
              <HeartPulse className="w-3.5 h-3.5 text-amber-600" />
              <span>Nghĩa vụ Bảo hiểm (BHXH)</span>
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
                      <span className="tax-tag-urgent">CẢNH BÁO NGHĨA VỤ PHÁP LÝ ĐẾN HẠN</span>
                      <span className="tax-badge tax-badge--rose">
                        <Clock className="w-3 h-3" />
                        Còn {daysUntilInsurance} ngày nữa (Hạn chót: {insuranceConfig.deadlineDay}/{viewMonth}/{viewYear})
                      </span>
                      <span className="tax-badge tax-badge--amber">
                        Kích hoạt chu kỳ nhắc: Trước hạn {insuranceConfig.remindDaysBefore} ngày → Ngày hạn
                      </span>
                    </div>
                    <h2 className="tax-reminder-title">
                      Nhắc đóng Bảo hiểm Xã hội, Y tế &amp; Thất nghiệp (BHXH - BHYT - BHTN) Tháng {viewMonth}/{viewYear}
                    </h2>
                    <p className="tax-reminder-desc">
                      Đã bước vào khung giờ nhắc nhở trước hạn 3 ngày. Doanh nghiệp cần hoàn tất nộp tiền bảo hiểm bắt buộc số tiền{' '}
                      <strong>{totalInsuranceAmount.toLocaleString('vi-VN')} đ</strong> (cho {insuranceConfig.employeesCount} nhân sự/chủ OPC) về tài khoản{' '}
                      <strong>{insuranceConfig.agencyName}</strong> để không bị phạt lãi chậm đóng theo quy định.
                    </p>
                  </div>
                </div>

                <div className="tax-reminder-actions">
                  <button type="button" onClick={onOpenPaymentModal} className="tax-btn-amber-solid">
                    <CreditCard className="w-4 h-4" />
                    <span>Nộp tiền / Ủy nhiệm chi ngay</span>
                  </button>

                  <Button variant="secondary" onClick={onMarkAsPaid}>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Đã nộp</span>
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
                    Đã hoàn tất nghĩa vụ đóng BHXH, BHYT &amp; BHTN Tháng {viewMonth}/{viewYear} ({totalInsuranceAmount.toLocaleString('vi-VN')} đ)
                  </p>
                  <p className="tax-paid-meta">
                    Xác nhận nộp lúc {insuranceConfig.paidDate || '17/11/2026 10:30'} • Mã tham chiếu kho bạc: FT2632201991 • Doanh nghiệp tuân thủ pháp luật 100%.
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
                  Xem lịch sử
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
                    const dayStateClass = [
                      d.isUrgent
                        ? 'tax-calendar-day--urgent'
                        : d.isDue
                          ? 'tax-calendar-day--due'
                          : d.isInfo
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
                          {d.isUrgent && <span className="tax-dot tax-dot--rose" title="Hạn nộp thuế GTGT & TNCN" />}
                          {d.hasInsurance && <span className="tax-dot tax-dot--amber" title="Hạn đóng BHXH, BHYT (Trước hạn 3 ngày)" />}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="tax-calendar-legend">
                  <div className="tax-legend-item">
                    <span className="tax-legend-dot tax-legend-dot--rose" />
                    <span>Thuế GTGT, TNCN (20/{viewMonth})</span>
                  </div>
                  <div className="tax-legend-item">
                    <span className="tax-legend-dot tax-legend-dot--amber" />
                    <span className="tax-legend-highlight">Đóng BHXH, BHYT (Trước hạn 3 ngày)</span>
                  </div>
                  <div className="tax-legend-item">
                    <span className="tax-legend-dot tax-legend-dot--purple" />
                    <span>Tạm nộp TNDN (30/{viewMonth})</span>
                  </div>
                  <div className="tax-legend-item">
                    <span className="tax-legend-dot tax-legend-dot--blue" />
                    <span>Hôm nay ({todayDay}/{todayMonth}/{todayYear})</span>
                  </div>
                </div>
              </div>

              <div className="tax-col-stack">
                {selectedDay === 20 && (
                  <>
                    <div className={`tax-event-card ${insuranceConfig.isPaid ? 'tax-event-card--emerald' : 'tax-event-card--amber'}`}>
                      <div className={`tax-icon-box ${insuranceConfig.isPaid ? 'tax-icon-box--emerald-solid' : 'tax-icon-box--amber-solid'}`}>
                        <HeartPulse className="w-4 h-4" />
                      </div>
                      <div className="tax-flex-1">
                        <div className="tax-event-header">
                          <div className="tax-row-inline tax-row-inline--wrap">
                            <h3 className="tax-event-title">
                              Ngày 20/{viewMonth}/{viewYear}: Hạn đóng Bảo hiểm Xã hội, Y tế &amp; Thất nghiệp (BHXH - BHYT - BHTN)
                            </h3>
                            <span className="tax-badge tax-badge--amber">Mã ĐV: {insuranceConfig.unitCode}</span>
                          </div>
                          <span className={`tax-badge ${insuranceConfig.isPaid ? 'tax-badge--emerald' : 'tax-badge--rose'}`}>
                            {insuranceConfig.isPaid ? '✔ Đã hoàn thành' : getDaysRemainingText(viewYear, viewMonth, 20)}
                          </span>
                        </div>

                        <p className="tax-event-desc">
                          Căn cứ theo Luật BHXH và Quyết định 595/QĐ-BHXH. Doanh nghiệp cần đóng bảo hiểm cho {insuranceConfig.employeesCount} lao động/chủ OPC với mức lương căn cứ {insuranceConfig.baseSalary.toLocaleString('vi-VN')} đ.
                        </p>

                        <div className="tax-ins-breakdown">
                          <div className="tax-ins-box-grid">
                            <div className="tax-ins-box">
                              <span className="tax-ins-box-label">BHXH (25.5%)</span>
                              <span className="tax-ins-box-value">{Math.round(insuranceConfig.baseSalary * 0.255).toLocaleString('vi-VN')} đ</span>
                              <span className="tax-ins-box-sub">DN 17.5% + NLĐ 8%</span>
                            </div>
                            <div className="tax-ins-box">
                              <span className="tax-ins-box-label">BHYT (4.5%)</span>
                              <span className="tax-ins-box-value">{Math.round(insuranceConfig.baseSalary * 0.045).toLocaleString('vi-VN')} đ</span>
                              <span className="tax-ins-box-sub">DN 3% + NLĐ 1.5%</span>
                            </div>
                            <div className="tax-ins-box">
                              <span className="tax-ins-box-label">BHTN (2.0%)</span>
                              <span className="tax-ins-box-value">{Math.round(insuranceConfig.baseSalary * 0.02).toLocaleString('vi-VN')} đ</span>
                              <span className="tax-ins-box-sub">DN 1% + NLĐ 1%</span>
                            </div>
                            <div className="tax-ins-box--total">
                              <span className="tax-ins-box-label--total">Tổng nộp (32%)</span>
                              <span className="tax-ins-box-value--total">{totalInsuranceAmount.toLocaleString('vi-VN')} đ</span>
                              <span className="tax-ins-box-sub--total">
                                DN: {employerAmount.toLocaleString('vi-VN')} đ | NLĐ: {employeeAmount.toLocaleString('vi-VN')} đ
                              </span>
                            </div>
                          </div>

                          <div className="tax-ins-footer">
                            <span>
                              TK nhận: <span className="tax-ins-account">{insuranceConfig.bankAccount}</span> ({insuranceConfig.agencyName})
                            </span>
                            <div className="tax-row-inline">
                              {!insuranceConfig.isPaid ? (
                                <>
                                  <button type="button" onClick={onOpenPaymentModal} className="tax-btn-amber-sm">
                                    Tạo lệnh thanh toán
                                  </button>
                                  <Button variant="secondary" onClick={onMarkAsPaid}>
                                    Đánh dấu đã nộp
                                  </Button>
                                </>
                              ) : (
                                <span className="tax-ins-paid-text">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Đã nộp ngày {insuranceConfig.paidDate || '17/11/2026'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="tax-event-card tax-event-card--rose">
                      <div className="tax-icon-box tax-icon-box--rose-solid">!</div>
                      <div className="tax-flex-1">
                        <div className="tax-event-header">
                          <h3 className="tax-event-title">
                            Ngày 20/{viewMonth}/{viewYear}: Hạn nộp tờ khai &amp; tiền thuế GTGT, TNCN kỳ trước
                          </h3>
                          <span className="tax-badge tax-badge--rose">{getDaysRemainingText(viewYear, viewMonth, 20)}</span>
                        </div>
                        <p className="tax-event-desc">
                          Áp dụng cho kỳ khai thuế định kỳ tháng. Hệ thống tự động tạo mã nộp tiền điện tử vào Kho bạc Nhà nước.
                        </p>
                      </div>
                    </div>
                  </>
                )}

                {selectedDay === 30 && (
                  <div className="tax-event-card tax-event-card--purple">
                    <div className="tax-icon-box tax-icon-box--purple-solid">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div className="tax-flex-1">
                      <div className="tax-event-header">
                        <h3 className="tax-event-title">
                          Ngày 30/{viewMonth}/{viewYear}: Hạn tạm nộp thuế TNDN tạm tính Quý {currentQuarter}
                        </h3>
                        <span className="tax-badge tax-badge--purple">{getDaysRemainingText(viewYear, viewMonth, 30)}</span>
                      </div>
                      <p className="tax-event-desc">
                        Mức tạm nộp không được thấp hơn 80% tổng số thuế TNDN phải nộp cả năm quyết toán theo Nghị định 91/2022/NĐ-CP.
                      </p>
                    </div>
                  </div>
                )}

                {selectedDay === 15 && (
                  <div className="tax-event-card tax-event-card--blue">
                    <div className="tax-icon-box tax-icon-box--blue-solid">
                      <CalendarIcon className="w-4 h-4" />
                    </div>
                    <div className="tax-flex-1">
                      <div className="tax-event-header">
                        <h3 className="tax-event-title">
                          Ngày 15/{viewMonth}/{viewYear}: Đối soát định kỳ sao kê ngân hàng &amp; công nợ đối tác
                        </h3>
                        <span className="tax-badge tax-badge--blue">Định kỳ tháng</span>
                      </div>
                      <p className="tax-event-desc">
                        Kiểm tra đối soát hóa đơn đầu ra và sao kê tài khoản ngân hàng của {getActiveTenantInfo().shortCompanyLabel}.
                      </p>
                    </div>
                  </div>
                )}

                {selectedDay !== 20 && selectedDay !== 30 && selectedDay !== 15 && (
                  <div className="tax-event-card tax-event-card--emerald">
                    <div className="tax-icon-box tax-icon-box--emerald-solid">
                      <Check className="w-4 h-4" />
                    </div>
                    <div className="tax-flex-1">
                      <div className="tax-event-header">
                        <h3 className="tax-event-title">
                          Ngày {selectedDay}/{viewMonth}/{viewYear}: Không có nghĩa vụ thuế &amp; bảo hiểm đến hạn
                        </h3>
                        <span className="tax-badge tax-badge--emerald">An toàn</span>
                      </div>
                      <p className="tax-event-desc">
                        Doanh nghiệp tuân thủ tốt. Dữ liệu kế toán {getActiveTenantInfo().shortCompanyLabel} tiếp tục được hệ thống đối soát tự động.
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
                  <span className="tax-badge tax-badge--emerald">
                    <span className="tax-pulse-dot animate-pulse" />
                    eTax &amp; BHXH Điện tử Kết nối
                  </span>
                </div>

                <div className="tax-company-box">
                  <div className="tax-icon-box tax-icon-box--lg tax-icon-box--blue-strong">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div className="tax-min-w-0">
                    <h3 className="tax-company-name">
                      {taxCalculation?.company?.name || getActiveTenantInfo().companyName}
                    </h3>
                    <p className="tax-company-mst">
                      MST: {taxCalculation?.company?.taxCode || getActiveTenantInfo().taxCode || 'Chưa cập nhật'} • Mã BHXH: {insuranceConfig.unitCode}
                    </p>
                  </div>
                </div>

                <div className="tax-company-grid">
                  <div className="tax-info-tile">
                    <span className="tax-tile-label">Đại diện pháp luật</span>
                    <span className="tax-tile-value">
                      {taxCalculation?.company?.representative || `${getActiveTenantInfo().representative} (Giám đốc)`}
                    </span>
                  </div>
                  <div className="tax-info-tile">
                    <span className="tax-tile-label">Cơ quan quản lý BHXH</span>
                    <span className="tax-tile-value">{insuranceConfig.agencyName}</span>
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
                        Kỳ này đã <strong>phê duyệt chính thức (#{selectedDraftId})</strong> — số
                        liệu in A4 và xuất Excel đồng nhất theo bản đã chốt.
                      </>
                    ) : approvedDraftForPeriodId ? (
                      <>
                        Đang xem số liệu <strong>đối chiếu hóa đơn hiện tại</strong> (chưa lưu) — Kỳ
                        này đã chốt hồ sơ #{approvedDraftForPeriodId}.{' '}
                        <button
                          type="button"
                          onClick={() => onSelectDraft(approvedDraftForPeriodId)}
                          className="tax-link-btn"
                        >
                          Quay lại bản đã duyệt (#{approvedDraftForPeriodId})
                        </button>
                      </>
                    ) : selectedDraftId ? (
                      <>
                        Đang xem bản nháp đã lưu (#{selectedDraftId}) — bấm{' '}
                        <strong>Tính lại số liệu</strong> để cập nhật theo hóa đơn mới nhất.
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
                {selectedDraftId && selectedDraftStatus === ApprovalStatus.PENDING && (
                  <div className="tax-row-inline">
                    <Button
                      variant="primary"
                      isLoading={taxSubmitting}
                      onClick={() => onApproveDraft(selectedDraftId, 'APPROVED')}
                    >
                      Phê duyệt tờ khai
                    </Button>
                    <Button
                      variant="danger"
                      isLoading={taxSubmitting}
                      onClick={() => onOpenRejectBox(selectedDraftId)}
                    >
                      Từ chối
                    </Button>
                  </div>
                )}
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
                  {taxDrafts.map((draft) => {
                    const draftMeta = DRAFT_STATUS_UI[draft.status];
                    return (
                      <div
                        key={draft.id}
                        onClick={() => onSelectDraft(draft.id)}
                        className={`tax-draft-card ${selectedDraftId === draft.id ? 'tax-draft-card--active' : ''}`}
                      >
                        <div className="tax-min-w-0">
                          <p className="tax-draft-title">
                            #{draft.id} • {draft.title}
                          </p>
                          <p className="tax-draft-meta">
                            Phải nộp [40]: {formatVND(draft.item40_taxPayable)} • Khấu trừ [43]:{' '}
                            {formatVND(draft.item43_taxCarriedForward)} • Hợp lệ:{' '}
                            {draft.validInvoicesCount} • Loại: {draft.invalidInvoicesCount}
                          </p>
                        </div>
                        <div className="tax-draft-actions">
                          <span className={draftMeta.className}>{draftMeta.label}</span>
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