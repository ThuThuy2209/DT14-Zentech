// src/pages/tax-calendar/TaxCalendarPage.tsx
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ApprovalStatus } from "../../constants/status.constant";
import type { TaxPreviewTab } from "../../components/web/tax-calendar/TaxDeclarationPreviewModal";
import type {
  FilingHistoryItem,
  InsuranceConfig,
  InsuranceHistoryItem,
} from "./tax.types";
import {
  buildMonthGridCells,
  formatVnDateTime,
  getDaysInMonth,
  getQuarter,
  stepMonth,
} from "../../utils/dateVn";
import { formatVND } from "../../utils/format";
import { confirmAction, notifyError, notifySuccess } from "../../utils/notify";
import { refreshSidebarBadges } from "../../utils/sidebarEvents";
import { TaxCalendarContent } from "../../components/web/tax-calendar/TaxCalendarContent";
import {
  approveTaxDeclaration,
  exportTaxDeclarationExcel,
  generateTaxDeclaration,
  getTaxDeclarationById,
  getTaxDeclarations,
  previewTaxDeclaration,
  type TaxDeclarationCalculationResult,
  type TaxDeclarationStatus,
  type TaxDeclarationSummary,
  type TaxPeriodType,
} from "../../services/taxService";
import {
  completeLegalObligationPeriod,
  createLegalObligation,
  getLegalObligationPeriods,
  getLegalObligationTypes,
  updateLegalObligationPeriod,
  type CreateLegalObligationPayload,
  type LegalObligationPeriodData,
  type LegalObligationTypeItem,
  type UpdateObligationPeriodPayload,
} from "../../services/legalService";

interface TaxCalendarPageProps {
  initialMode?: "calendar" | "declarations";
  onNavigate?: (tab: string) => void;
}

const INSURANCE_HISTORY: InsuranceHistoryItem[] = [
  {
    id: "BH-10",
    period: "Tháng 10/2026",
    amount: "1.920.000 đ",
    payDate: "19/10/2026 10:15",
    bankRef: "FT2629391024",
    status: "Cơ quan BHXH đã ghi nhận",
    agency: "BHXH TP.HCM",
  },
  {
    id: "BH-09",
    period: "Tháng 09/2026",
    amount: "1.920.000 đ",
    payDate: "20/09/2026 09:30",
    bankRef: "FT2626490192",
    status: "Cơ quan BHXH đã ghi nhận",
    agency: "BHXH TP.HCM",
  },
  {
    id: "BH-08",
    period: "Tháng 08/2026",
    amount: "1.920.000 đ",
    payDate: "18/08/2026 14:05",
    bankRef: "FT2623110293",
    status: "Cơ quan BHXH đã ghi nhận",
    agency: "BHXH TP.HCM",
  },
];

export const TaxCalendarPage: React.FC<TaxCalendarPageProps> = ({
  initialMode = "calendar",
  onNavigate,
}) => {
  const now = new Date();
  const [viewYear, setViewYear] = useState<number>(now.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(now.getMonth() + 1);
  const [selectedDay, setSelectedDay] = useState<number>(now.getDate());
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);
  const [showInsuranceModal, setShowInsuranceModal] = useState<boolean>(false);
  const [showPaymentModal, setShowPaymentModal] = useState<boolean>(false);

  const calendarDays = buildMonthGridCells(viewYear, viewMonth, now);
  const currentMonthLabel = `Tháng ${viewMonth}, ${viewYear}`;
  const currentQuarter = getQuarter(viewMonth);

  const [taxPeriodType, setTaxPeriodType] = useState<TaxPeriodType>("QUARTER");
  const [taxPeriodValue, setTaxPeriodValue] = useState<number>(
    getQuarter(now.getMonth() + 1),
  );
  const [taxYear, setTaxYear] = useState<number>(now.getFullYear());
  const [taxCalculation, setTaxCalculation] =
    useState<TaxDeclarationCalculationResult | null>(null);
  const [taxDrafts, setTaxDrafts] = useState<TaxDeclarationSummary[]>([]);
  const [selectedDraftId, setSelectedDraftId] = useState<number | null>(null);
  const [selectedDraftTitle, setSelectedDraftTitle] = useState<string>("");
  const [selectedDraftStatus, setSelectedDraftStatus] =
    useState<TaxDeclarationStatus | null>(null);
  const [selectedDraftRejectionReason, setSelectedDraftRejectionReason] =
    useState<string>("");
  const [item22Input, setItem22Input] = useState<number>(0);
  // undefined = chưa nhập tay, để BE tự kế thừa chỉ tiêu [43] kỳ trước đã APPROVED
  const manualItem22Ref = useRef<number | undefined>(undefined);
  const item22DebounceRef = useRef<number | null>(null);
  const [showFormulaBox, setShowFormulaBox] = useState<boolean>(false);
  const [showTaxPreviewModal, setShowTaxPreviewModal] =
    useState<boolean>(false);
  const [taxPreviewTab, setTaxPreviewTab] =
    useState<TaxPreviewTab>("indicators");
  const [rejectDraftId, setRejectDraftId] = useState<number | null>(null);
  const [rejectReasonText, setRejectReasonText] = useState<string>("");
  const [taxLoading, setTaxLoading] = useState<boolean>(false);
  const [taxSubmitting, setTaxSubmitting] = useState<boolean>(false);

  const [legalPeriods, setLegalPeriods] = useState<LegalObligationPeriodData[]>(
    [],
  );
  const [legalTypes, setLegalTypes] = useState<LegalObligationTypeItem[]>([]);
  const [legalFilterStatus, setLegalFilterStatus] = useState<string>("");
  const [legalLoading, setLegalLoading] = useState<boolean>(false);
  const [legalSubmitting, setLegalSubmitting] = useState<boolean>(false);
  const [showCreateLegalModal, setShowCreateLegalModal] =
    useState<boolean>(false);
  const [createLegalForm, setCreateLegalForm] =
    useState<CreateLegalObligationPayload>({
      obligationName: "",
      frequencyType: "MONTHLY",
      periodName: "",
      dueDate: "",
      legalBasis: "",
    });
  const [editingLegalPeriod, setEditingLegalPeriod] =
    useState<LegalObligationPeriodData | null>(null);
  const [editLegalPeriodForm, setEditLegalPeriodForm] =
    useState<UpdateObligationPeriodPayload>({});

  const loadLegalData = useCallback(async () => {
    setLegalLoading(true);
    try {
      const [periodsRes, typesRes] = await Promise.all([
        getLegalObligationPeriods({
          month: viewMonth,
          year: viewYear,
          status: legalFilterStatus || undefined,
        }),
        getLegalObligationTypes(),
      ]);
      if (periodsRes.success && Array.isArray(periodsRes.data)) {
        setLegalPeriods(periodsRes.data);
      }
      if (typesRes.success && Array.isArray(typesRes.data)) {
        setLegalTypes(typesRes.data);
      }
    } finally {
      setLegalLoading(false);
    }
  }, [viewMonth, viewYear, legalFilterStatus]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadLegalData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadLegalData]);

  const handleCompleteLegalPeriod = async (periodId: number) => {
    const ok = await confirmAction({
      title: "Xác nhận hoàn thành nghĩa vụ?",
      text: "Đánh dấu kỳ nghĩa vụ pháp lý này đã hoàn tất đúng quy định.",
      confirmText: "Hoàn thành",
    });
    if (!ok) return;

    setLegalSubmitting(true);
    try {
      const res = await completeLegalObligationPeriod(periodId);
      if (res.success) {
        void notifySuccess("Đã đánh dấu hoàn thành kỳ nghĩa vụ pháp lý!");
        refreshSidebarBadges();
        await loadLegalData();
      } else {
        void notifyError(res.message || "Không thể cập nhật kỳ nghĩa vụ");
      }
    } finally {
      setLegalSubmitting(false);
    }
  };

  const handleOpenEditLegalPeriod = (period: LegalObligationPeriodData) => {
    setEditingLegalPeriod(period);
    setEditLegalPeriodForm({
      periodName: period.periodName,
      dueDate: period.dueDate ? period.dueDate.slice(0, 10) : "",
      status: (period.status === "IN_PROGRESS" ||
      period.status === "NOT_APPLICABLE"
        ? period.status
        : "PENDING") as UpdateObligationPeriodPayload["status"],
      note: period.note || "",
    });
  };

  const handleSubmitEditLegalPeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingLegalPeriod) return;
    setLegalSubmitting(true);
    try {
      const res = await updateLegalObligationPeriod(editingLegalPeriod.id, {
        periodName: editLegalPeriodForm.periodName?.trim() || undefined,
        dueDate: editLegalPeriodForm.dueDate || undefined,
        status: editLegalPeriodForm.status,
        note: editLegalPeriodForm.note?.trim() || undefined,
      });
      if (res.success) {
        setEditingLegalPeriod(null);
        void notifySuccess("Đã cập nhật kỳ nghĩa vụ pháp lý!");
        refreshSidebarBadges();
        await loadLegalData();
      } else {
        void notifyError(res.message || "Không thể cập nhật kỳ nghĩa vụ");
      }
    } finally {
      setLegalSubmitting(false);
    }
  };

  const handleCreateLegalObligation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createLegalForm.obligationName.trim()) {
      void notifyError("Vui lòng nhập tên nghĩa vụ pháp lý");
      return;
    }
    setLegalSubmitting(true);
    try {
      const payload: CreateLegalObligationPayload = {
        obligationName: createLegalForm.obligationName.trim(),
        obligationTypeId: createLegalForm.obligationTypeId || undefined,
        frequencyType: createLegalForm.frequencyType || undefined,
        periodName: createLegalForm.periodName?.trim() || undefined,
        dueDate: createLegalForm.dueDate?.trim() || undefined,
        legalBasis: createLegalForm.legalBasis?.trim() || undefined,
      };

      const res = await createLegalObligation(payload);
      if (res.success) {
        setShowCreateLegalModal(false);
        setCreateLegalForm({
          obligationName: "",
          frequencyType: "MONTHLY",
          periodName: "",
          dueDate: "",
          legalBasis: "",
        });
        void notifySuccess("Đã thêm nghĩa vụ pháp lý mới!");
        refreshSidebarBadges();
        await loadLegalData();
      } else {
        void notifyError(res.message || "Không thể tạo nghĩa vụ pháp lý");
      }
    } finally {
      setLegalSubmitting(false);
    }
  };

  const targetPeriodName =
    taxPeriodType === "MONTH"
      ? `Tháng ${taxPeriodValue}/${taxYear}`
      : `Quý ${taxPeriodValue}/${taxYear}`;

  const approvedDraftForPeriod =
    taxDrafts.find(
      (d) =>
        d.status === ApprovalStatus.APPROVED &&
        d.periodName === targetPeriodName,
    ) ?? null;

  const loadTaxDrafts = useCallback(async (year: number) => {
    const res = await getTaxDeclarations({ year });
    if (res.success && Array.isArray(res.data)) {
      setTaxDrafts(res.data);
    }
  }, []);

  const handleChangeTaxPeriodType = (nextType: TaxPeriodType) => {
    setTaxPeriodType(nextType);
    setTaxPeriodValue(
      nextType === "MONTH"
        ? now.getMonth() + 1
        : getQuarter(now.getMonth() + 1),
    );
  };

  const handlePreviewTax = useCallback(
    async (overrideItem22?: number) => {
      setTaxLoading(true);
      try {
        const effectiveItem22 =
          overrideItem22 !== undefined
            ? overrideItem22
            : manualItem22Ref.current;
        const res = await previewTaxDeclaration({
          periodType: taxPeriodType,
          periodValue: taxPeriodValue,
          year: taxYear,
          ...(effectiveItem22 !== undefined
            ? { item22PreviousDeduction: effectiveItem22 }
            : {}),
        });
        if (res.success && res.data) {
          setTaxCalculation(res.data);
          if (effectiveItem22 === undefined) {
            setItem22Input(res.data.indicators.item22_previousVatDeduction);
          }
          setSelectedDraftId(null);
          setSelectedDraftTitle("");
          setSelectedDraftStatus(null);
          setSelectedDraftRejectionReason("");
        } else {
          void notifyError(
            res.message || "Không thể tải số liệu tính thuế GTGT",
          );
        }
      } finally {
        setTaxLoading(false);
      }
    },
    [taxPeriodType, taxPeriodValue, taxYear],
  );

  // Đồng bộ kỳ tính thuế: ưu tiên tải bản Đã duyệt nếu kỳ này đã chốt để số liệu luôn nhất quán
  useEffect(() => {
    let cancelled = false;
    if (item22DebounceRef.current !== null) {
      window.clearTimeout(item22DebounceRef.current);
      item22DebounceRef.current = null;
    }
    manualItem22Ref.current = undefined;

    const syncTaxPeriod = async () => {
      setTaxLoading(true);
      try {
        const draftsRes = await getTaxDeclarations({ year: taxYear });
        const drafts =
          draftsRes.success && Array.isArray(draftsRes.data)
            ? draftsRes.data
            : [];
        if (cancelled) return;
        setTaxDrafts(drafts);

        const approvedMatch = drafts.find(
          (d) =>
            d.status === ApprovalStatus.APPROVED &&
            d.periodName === targetPeriodName,
        );

        if (approvedMatch) {
          const detailRes = await getTaxDeclarationById(approvedMatch.id);
          if (cancelled) return;
          if (detailRes.success && detailRes.data) {
            setSelectedDraftId(detailRes.data.id);
            setSelectedDraftTitle(detailRes.data.title);
            setSelectedDraftStatus(detailRes.data.status);
            setSelectedDraftRejectionReason(
              detailRes.data.rejectionReason || "",
            );
            setTaxCalculation(detailRes.data.calculation);
            setItem22Input(
              detailRes.data.calculation.indicators.item22_previousVatDeduction,
            );
            return;
          }
        }

        // Bỏ qua item22PreviousDeduction để BE tự kế thừa [43] kỳ trước đã APPROVED (không có thì BE dùng 0)
        const previewRes = await previewTaxDeclaration({
          periodType: taxPeriodType,
          periodValue: taxPeriodValue,
          year: taxYear,
        });
        if (cancelled) return;
        if (previewRes.success && previewRes.data) {
          setTaxCalculation(previewRes.data);
          setItem22Input(
            previewRes.data.indicators.item22_previousVatDeduction,
          );
          setSelectedDraftId(null);
          setSelectedDraftTitle("");
          setSelectedDraftStatus(null);
          setSelectedDraftRejectionReason("");
        } else {
          void notifyError(
            previewRes.message || "Không thể tải số liệu tính thuế GTGT",
          );
        }
      } finally {
        if (!cancelled) setTaxLoading(false);
      }
    };

    void syncTaxPeriod();
    return () => {
      cancelled = true;
    };
  }, [taxPeriodType, taxPeriodValue, taxYear, targetPeriodName]);

  useEffect(() => {
    return () => {
      if (item22DebounceRef.current !== null) {
        window.clearTimeout(item22DebounceRef.current);
      }
    };
  }, []);

  // Chỉ gửi item22PreviousDeduction khi người dùng chủ động nhập tay
  const handleChangeItem22Input = (nextValue: number) => {
    manualItem22Ref.current = nextValue;
    setItem22Input(nextValue);
    if (selectedDraftId !== null) return;
    if (item22DebounceRef.current !== null) {
      window.clearTimeout(item22DebounceRef.current);
    }
    item22DebounceRef.current = window.setTimeout(() => {
      void handlePreviewTax(nextValue);
    }, 300);
  };

  const handleGenerateDraft = async () => {
    if (approvedDraftForPeriod) {
      void notifyError(
        `Kỳ ${targetPeriodName} đã có bản tờ khai phê duyệt chính thức (#${approvedDraftForPeriod.id}), không thể lưu đè.`,
      );
      return;
    }
    setTaxSubmitting(true);
    try {
      const res = await generateTaxDeclaration({
        periodType: taxPeriodType,
        periodValue: taxPeriodValue,
        year: taxYear,
        ...(manualItem22Ref.current !== undefined
          ? { item22PreviousDeduction: manualItem22Ref.current }
          : {}),
      });
      if (res.success && res.data) {
        setTaxCalculation(res.data.calculation);
        setItem22Input(
          res.data.calculation.indicators.item22_previousVatDeduction,
        );
        setSelectedDraftId(res.data.id);
        setSelectedDraftTitle(res.data.title);
        setSelectedDraftStatus(res.data.status);
        setSelectedDraftRejectionReason("");
        setTaxPreviewTab("indicators");
        setShowTaxPreviewModal(true);
        void notifySuccess(
          `Đã tạo bản nháp "${res.data.title}" và đưa vào danh sách chờ duyệt!`,
        );
        refreshSidebarBadges();
        await loadTaxDrafts(taxYear);
      } else {
        void notifyError(res.message || "Không thể tạo bản nháp tờ khai");
      }
    } finally {
      setTaxSubmitting(false);
    }
  };

  const handleSelectDraft = async (id: number, openPreview = false) => {
    setTaxLoading(true);
    try {
      const res = await getTaxDeclarationById(id);
      if (res.success && res.data) {
        setSelectedDraftId(res.data.id);
        setSelectedDraftTitle(res.data.title);
        setSelectedDraftStatus(res.data.status);
        setSelectedDraftRejectionReason(res.data.rejectionReason || "");
        setTaxCalculation(res.data.calculation);
        if (openPreview) {
          setTaxPreviewTab("indicators");
          setShowTaxPreviewModal(true);
        }
      } else {
        void notifyError(res.message || "Không thể tải chi tiết bản nháp");
      }
    } finally {
      setTaxLoading(false);
    }
  };

  const handleApproveDraft = async (
    id: number,
    status: "APPROVED" | "REJECTED",
    rejectionReason?: string,
  ) => {
    if (status === "REJECTED" && !rejectionReason?.trim()) {
      void notifyError("Vui lòng nhập lý do từ chối tờ khai");
      return;
    }
    if (status === "APPROVED") {
      const ok = await confirmAction({
        title: "Phê duyệt tờ khai thuế GTGT?",
        text: "Sau khi phê duyệt, bản nháp tờ khai sẽ được chốt để xuất nộp cơ quan thuế.",
        confirmText: "Phê duyệt",
      });
      if (!ok) return;
    }
    setTaxSubmitting(true);
    try {
      const res = await approveTaxDeclaration(id, {
        status,
        rejectionReason:
          status === "REJECTED" ? rejectionReason?.trim() : undefined,
      });
      if (res.success) {
        setSelectedDraftStatus(status);
        setSelectedDraftRejectionReason(
          status === "REJECTED" ? rejectionReason?.trim() || "" : "",
        );
        setRejectDraftId(null);
        setRejectReasonText("");
        void notifySuccess(
          status === "APPROVED"
            ? "Đã phê duyệt bản nháp tờ khai thuế GTGT!"
            : "Đã từ chối bản nháp tờ khai thuế GTGT.",
        );
        refreshSidebarBadges();
        await loadTaxDrafts(taxYear);
      } else {
        void notifyError(
          res.message || "Không thể cập nhật trạng thái tờ khai",
        );
      }
    } finally {
      setTaxSubmitting(false);
    }
  };

  const handleExportTaxExcel = async (id?: number) => {
    const targetId =
      id || selectedDraftId || approvedDraftForPeriod?.id || null;
    if (!targetId) {
      void notifyError(
        'Vui lòng nhấn "Lưu bản nháp" hoặc chọn một bản nháp đã lưu để xuất Excel (.xlsx)',
      );
      return;
    }
    try {
      const blob = await exportTaxDeclarationExcel(targetId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const periodTag = `${taxPeriodType === "MONTH" ? "T" : "Q"}${taxPeriodValue}_${taxYear}`;
      link.href = url;
      link.download = `ToKhai_GTGT_${periodTag}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      void notifySuccess(`Đã xuất tờ khai ToKhai_GTGT_${periodTag}.xlsx!`);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Xuất file Excel thất bại";
      void notifyError(message);
    }
  };

  const filingHistory: FilingHistoryItem[] = taxDrafts.map((draft) => {
    const statusLabel =
      draft.status === "APPROVED"
        ? "Đã phê duyệt"
        : draft.status === "REJECTED"
          ? "Đã từ chối"
          : "Chờ phê duyệt";
    const statusColor =
      draft.status === "APPROVED"
        ? "text-emerald-700 bg-emerald-50 border-emerald-200"
        : draft.status === "REJECTED"
          ? "text-rose-700 bg-rose-50 border-rose-200"
          : "text-amber-700 bg-amber-50 border-amber-200";
    return {
      id: `TK-${draft.id}`,
      formName: draft.title || `Tờ khai thuế GTGT (${draft.periodName})`,
      period: `Kỳ ${draft.periodName}`,
      submitDate: draft.reviewedAt
        ? formatVnDateTime(draft.reviewedAt)
        : "Đã lưu trên hệ thống",
      txnCode: `TK-${String(draft.id).padStart(6, "0")}`,
      payableAmount: formatVND(draft.item40_taxPayable),
      status: statusLabel,
      statusColor,
    };
  });

  const [insuranceConfig, setInsuranceConfig] = useState<InsuranceConfig>({
    deadlineDay: 20,
    remindDaysBefore: 3,
    baseSalary: 6000000,
    employeesCount: 1,
    unitCode: "TZ0192A",
    agencyName: "Bảo hiểm Xã hội TP. Hồ Chí Minh",
    bankAccount: "0071000998877 - Vietcombank CN TP.HCM",
    isPaid: false,
    paidDate: "",
    autoRemindEnabled: true,
    notifyEmail: true,
    notifyInApp: true,
  });

  const totalInsuranceAmount = Math.round(
    insuranceConfig.baseSalary * 0.32 * insuranceConfig.employeesCount,
  );
  const employerAmount = Math.round(
    insuranceConfig.baseSalary * 0.215 * insuranceConfig.employeesCount,
  );
  const employeeAmount = Math.round(
    insuranceConfig.baseSalary * 0.105 * insuranceConfig.employeesCount,
  );

  const deadlineDate = new Date(
    viewYear,
    viewMonth - 1,
    insuranceConfig.deadlineDay,
  );
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysUntilInsurance = Math.round(
    (deadlineDate.getTime() - startToday.getTime()) / (1000 * 60 * 60 * 24),
  );

  const isInsuranceReminderActive =
    !insuranceConfig.isPaid &&
    insuranceConfig.autoRemindEnabled &&
    daysUntilInsurance >= 0 &&
    daysUntilInsurance <= insuranceConfig.remindDaysBefore;

  const handleChangeMonth = (delta: -1 | 1) => {
    const next = stepMonth(viewYear, viewMonth, delta);
    setViewYear(next.year);
    setViewMonth(next.month);
    const maxDay = getDaysInMonth(next.year, next.month);
    if (selectedDay > maxDay) setSelectedDay(maxDay);
  };

  const handleMarkAsPaid = () => {
    const d = `${String(now.getDate()).padStart(2, "0")}/${String(now.getMonth() + 1).padStart(2, "0")}/${now.getFullYear()} 10:30`;
    setInsuranceConfig((prev) => ({
      ...prev,
      isPaid: true,
      paidDate: d,
    }));
    setShowPaymentModal(false);
    void notifySuccess(
      `Đã xác nhận nộp thành công ${totalInsuranceAmount.toLocaleString("vi-VN")} đ tiền BHXH Tháng ${viewMonth}/${viewYear}!`,
    );
  };

  return (
    <TaxCalendarContent
      mode={initialMode}
      onNavigate={onNavigate}
      currentMonth={currentMonthLabel}
      viewYear={viewYear}
      viewMonth={viewMonth}
      currentQuarter={currentQuarter}
      todayDay={now.getDate()}
      todayMonth={now.getMonth() + 1}
      todayYear={now.getFullYear()}
      onPrevMonth={() => handleChangeMonth(-1)}
      onNextMonth={() => handleChangeMonth(1)}
      selectedDay={selectedDay}
      onSelectDay={setSelectedDay}
      calendarDays={calendarDays}
      insuranceConfig={insuranceConfig}
      onChangeInsuranceConfig={setInsuranceConfig}
      totalInsuranceAmount={totalInsuranceAmount}
      employerAmount={employerAmount}
      employeeAmount={employeeAmount}
      daysUntilInsurance={daysUntilInsurance}
      isInsuranceReminderActive={isInsuranceReminderActive}
      onMarkAsPaid={handleMarkAsPaid}
      showInsuranceModal={showInsuranceModal}
      onOpenInsuranceModal={() => setShowInsuranceModal(true)}
      onCloseInsuranceModal={() => setShowInsuranceModal(false)}
      showPaymentModal={showPaymentModal}
      onOpenPaymentModal={() => setShowPaymentModal(true)}
      onClosePaymentModal={() => setShowPaymentModal(false)}
      showHistoryModal={showHistoryModal}
      onOpenHistoryModal={() => setShowHistoryModal(true)}
      onCloseHistoryModal={() => setShowHistoryModal(false)}
      legalPeriods={legalPeriods}
      legalTypes={legalTypes}
      legalFilterStatus={legalFilterStatus}
      onChangeLegalFilterStatus={setLegalFilterStatus}
      legalLoading={legalLoading}
      legalSubmitting={legalSubmitting}
      showCreateLegalModal={showCreateLegalModal}
      onOpenCreateLegalModal={() => setShowCreateLegalModal(true)}
      onCloseCreateLegalModal={() => setShowCreateLegalModal(false)}
      createLegalForm={createLegalForm}
      onChangeCreateLegalForm={setCreateLegalForm}
      onSubmitCreateLegal={handleCreateLegalObligation}
      onCompleteLegalPeriod={handleCompleteLegalPeriod}
      editingLegalPeriod={editingLegalPeriod}
      editLegalPeriodForm={editLegalPeriodForm}
      onOpenEditLegalPeriod={handleOpenEditLegalPeriod}
      onCloseEditLegalPeriod={() => setEditingLegalPeriod(null)}
      onChangeEditLegalPeriodForm={setEditLegalPeriodForm}
      onSubmitEditLegalPeriod={handleSubmitEditLegalPeriod}
      insuranceHistory={INSURANCE_HISTORY}
      filingHistory={filingHistory}
      taxPeriodType={taxPeriodType}
      taxPeriodValue={taxPeriodValue}
      taxYear={taxYear}
      onChangeTaxPeriodType={handleChangeTaxPeriodType}
      onChangeTaxPeriodValue={setTaxPeriodValue}
      onChangeTaxYear={setTaxYear}
      taxCalculation={taxCalculation}
      taxDrafts={taxDrafts}
      selectedDraftId={selectedDraftId}
      approvedDraftForPeriodId={approvedDraftForPeriod?.id ?? null}
      selectedDraftTitle={selectedDraftTitle}
      selectedDraftStatus={selectedDraftStatus}
      selectedDraftRejectionReason={selectedDraftRejectionReason}
      item22Input={item22Input}
      onChangeItem22Input={handleChangeItem22Input}
      showFormulaBox={showFormulaBox}
      onToggleFormulaBox={() => setShowFormulaBox((prev) => !prev)}
      showTaxPreviewModal={showTaxPreviewModal}
      onOpenTaxPreviewModal={() => {
        setTaxPreviewTab("indicators");
        setShowTaxPreviewModal(true);
      }}
      onCloseTaxPreviewModal={() => setShowTaxPreviewModal(false)}
      taxPreviewTab={taxPreviewTab}
      onChangeTaxPreviewTab={setTaxPreviewTab}
      rejectDraftId={rejectDraftId}
      onOpenRejectBox={setRejectDraftId}
      rejectReasonText={rejectReasonText}
      onChangeRejectReasonText={setRejectReasonText}
      taxLoading={taxLoading}
      taxSubmitting={taxSubmitting}
      onPreviewTax={() => void handlePreviewTax()}
      onGenerateDraft={handleGenerateDraft}
      onSelectDraft={(id) => void handleSelectDraft(id, false)}
      onPreviewDraft={(id) => void handleSelectDraft(id, true)}
      onApproveDraft={handleApproveDraft}
      onExportTaxExcel={handleExportTaxExcel}
    />
  );
};
