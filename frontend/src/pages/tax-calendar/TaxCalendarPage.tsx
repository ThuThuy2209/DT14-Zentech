// src/pages/tax-calendar/TaxCalendarPage.tsx
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ApprovalStatus } from "../../constants/status.constant";
import type { TaxPreviewTab } from "../../components/web/tax-calendar/TaxDeclarationPreviewModal";
import type { FilingHistoryItem } from "./tax.types";
import {
  buildMonthGridCells,
  formatVnDateTime,
  getQuarter,
  getTodayVnIso,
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
  createLegalObligationPeriod,
  deleteLegalObligation,
  deleteLegalObligationPeriod,
  getLegalObligationPeriods,
  getLegalObligations,
  getLegalObligationTypes,
  updateLegalObligation,
  updateLegalObligationPeriod,
  type CreateLegalObligationPayload,
  type CreateObligationPeriodPayload,
  type LegalObligationData,
  type LegalObligationPeriodData,
  type LegalObligationTypeItem,
  type UpdateLegalObligationPayload,
  type UpdateObligationPeriodPayload,
} from "../../services/legalService";
import { getDocuments, type DocumentItem } from "../../services/documentService";

const EMPTY_CREATE_LEGAL_FORM: CreateLegalObligationPayload = {
  obligationName: "",
  obligationTypeId: undefined,
  frequencyType: "MONTHLY",
  applicability: "APPLICABLE",
  legalBasis: "",
  description: "",
  sourceUrl: "",
  periodName: "",
  startDate: "",
  dueDate: "",
  note: "",
};

const EMPTY_ADD_PERIOD_FORM: CreateObligationPeriodPayload = {
  periodName: "",
  startDate: "",
  dueDate: "",
  note: "",
};

export interface CompleteLegalPeriodFormState {
  completedDate: string;
  evidenceDocumentId?: number;
  note: string;
}

const EMPTY_COMPLETE_PERIOD_FORM: CompleteLegalPeriodFormState = {
  completedDate: "",
  evidenceDocumentId: undefined,
  note: "",
};

interface TaxCalendarPageProps {
  initialMode?: "calendar" | "declarations";
  onNavigate?: (tab: string) => void;
}

interface PlannedPeriod {
  periodName: string;
  startDate?: string;
  dueDate: string;
  note?: string;
}

const buildClampedIsoDate = (
  year: number,
  month1Based: number,
  day: number,
): string => {
  const maxDay = new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
  const clampedDay = Math.min(Math.max(day, 1), maxDay);
  return `${year}-${String(month1Based).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
};

const buildYearlyPeriodsPlan = (
  frequencyType: string | undefined,
  dueDate: string,
  startDate: string,
  customPeriodName: string,
  note: string,
): PlannedPeriod[] => {
  const [yStr, mStr, dStr] = dueDate.split("-");
  const dueYear = Number(yStr);
  const dueMonth = Number(mStr);
  const dueDay = Number(dStr);
  if (!dueYear || !dueMonth || !dueDay) return [];

  let monthDiff = 0;
  let startDay = 0;
  if (startDate) {
    const [syStr, smStr, sdStr] = startDate.split("-");
    const sy = Number(syStr);
    const sm = Number(smStr);
    const sd = Number(sdStr);
    if (sy && sm && sd) {
      monthDiff = (dueYear - sy) * 12 + (dueMonth - sm);
      startDay = sd;
    }
  }

  const resolveStartDate = (
    targetYear: number,
    targetMonth: number,
    targetDue: string,
  ): string | undefined => {
    if (!startDay) return undefined;
    const shifted = new Date(
      Date.UTC(targetYear, targetMonth - 1 - monthDiff, 1),
    );
    const sYear = shifted.getUTCFullYear();
    const sMonth = shifted.getUTCMonth() + 1;
    const candidate = buildClampedIsoDate(sYear, sMonth, startDay);
    return candidate > targetDue ? targetDue : candidate;
  };

  if (frequencyType === "MONTHLY") {
    const items: PlannedPeriod[] = [];
    for (let m = 1; m <= 12; m += 1) {
      const pDue = buildClampedIsoDate(dueYear, m, dueDay);
      items.push({
        periodName:
          m === dueMonth && customPeriodName
            ? customPeriodName
            : `Tháng ${m}/${dueYear}`,
        startDate: resolveStartDate(dueYear, m, pDue),
        dueDate: pDue,
        note: note || undefined,
      });
    }
    return items;
  }

  if (frequencyType === "QUARTERLY") {
    const offset = ((dueMonth - 1) % 3) + 1;
    const months = [offset, offset + 3, offset + 6, offset + 9];
    return months.map((m, idx) => {
      const pDue = buildClampedIsoDate(dueYear, m, dueDay);
      return {
        periodName:
          m === dueMonth && customPeriodName
            ? customPeriodName
            : `Quý ${idx + 1}/${dueYear}`,
        startDate: resolveStartDate(dueYear, m, pDue),
        dueDate: pDue,
        note: note || undefined,
      };
    });
  }

  return [
    {
      periodName: customPeriodName || `Năm ${dueYear}`,
      startDate: startDate || undefined,
      dueDate,
      note: note || undefined,
    },
  ];
};

export const TaxCalendarPage: React.FC<TaxCalendarPageProps> = ({
  initialMode = "calendar",
  onNavigate,
}) => {
  const now = new Date();
  const [viewYear, setViewYear] = useState<number>(now.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(now.getMonth() + 1);
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);

  const calendarDays = buildMonthGridCells(viewYear, viewMonth, now);
  const currentMonthLabel = `Tháng ${viewMonth}, ${viewYear}`;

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
  const [obligationsList, setObligationsList] = useState<LegalObligationData[]>(
    [],
  );
  const [legalTypes, setLegalTypes] = useState<LegalObligationTypeItem[]>([]);
  const [legalFilterStatus, setLegalFilterStatus] = useState<string>("");
  const [legalApplicabilityFilter, setLegalApplicabilityFilter] =
    useState<string>("");
  const [legalTrackingFilter, setLegalTrackingFilter] = useState<string>("");
  const [legalLoading, setLegalLoading] = useState<boolean>(false);
  const [legalSubmitting, setLegalSubmitting] = useState<boolean>(false);
  const [documentsList, setDocumentsList] = useState<DocumentItem[]>([]);
  const [documentsLoading, setDocumentsLoading] = useState<boolean>(false);

  const [showCreateLegalModal, setShowCreateLegalModal] =
    useState<boolean>(false);
  const [createLegalForm, setCreateLegalForm] =
    useState<CreateLegalObligationPayload>(EMPTY_CREATE_LEGAL_FORM);
  const [autoGenerateYearPeriods, setAutoGenerateYearPeriods] =
    useState<boolean>(false);

  const [editingObligation, setEditingObligation] =
    useState<LegalObligationData | null>(null);
  const [editObligationForm, setEditObligationForm] =
    useState<UpdateLegalObligationPayload>({});

  const [addingPeriodForObligation, setAddingPeriodForObligation] =
    useState<LegalObligationData | null>(null);
  const [addPeriodForm, setAddPeriodForm] =
    useState<CreateObligationPeriodPayload>(EMPTY_ADD_PERIOD_FORM);

  const [editingLegalPeriod, setEditingLegalPeriod] =
    useState<LegalObligationPeriodData | null>(null);
  const [editLegalPeriodForm, setEditLegalPeriodForm] =
    useState<UpdateObligationPeriodPayload>({});

  const [completingPeriod, setCompletingPeriod] =
    useState<LegalObligationPeriodData | null>(null);
  const [completePeriodForm, setCompletePeriodForm] =
    useState<CompleteLegalPeriodFormState>(EMPTY_COMPLETE_PERIOD_FORM);

  const loadLegalData = useCallback(async () => {
    setLegalLoading(true);
    try {
      const [periodsRes, obligationsRes, typesRes] = await Promise.all([
        getLegalObligationPeriods({
          month: viewMonth,
          year: viewYear,
        }),
        getLegalObligations(),
        getLegalObligationTypes(),
      ]);
      if (periodsRes.success && Array.isArray(periodsRes.data)) {
        setLegalPeriods(periodsRes.data);
      }
      if (obligationsRes.success && Array.isArray(obligationsRes.data)) {
        setObligationsList(obligationsRes.data);
      }
      if (typesRes.success && Array.isArray(typesRes.data)) {
        setLegalTypes(typesRes.data);
      }
    } finally {
      setLegalLoading(false);
    }
  }, [viewMonth, viewYear]);

  const filteredLegalPeriods = legalFilterStatus
    ? legalPeriods.filter((p) => p.computedStatus === legalFilterStatus)
    : legalPeriods;

  // Nghĩa vụ mới tạo (id lớn hơn) nằm đầu; nghĩa vụ Ngừng theo dõi luôn nằm cuối
  const filteredObligations = obligationsList
    .filter((ob) => {
      if (
        legalApplicabilityFilter &&
        ob.applicability !== legalApplicabilityFilter
      ) {
        return false;
      }
      if (legalTrackingFilter && ob.status !== legalTrackingFilter) {
        return false;
      }
      return true;
    })
    .slice()
    .sort((a, b) => {
      const aInactive = a.status === "INACTIVE" ? 1 : 0;
      const bInactive = b.status === "INACTIVE" ? 1 : 0;
      if (aInactive !== bInactive) return aInactive - bInactive;
      return b.id - a.id;
    });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadLegalData();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadLegalData]);

  const loadDocumentsForEvidence = useCallback(async () => {
    setDocumentsLoading(true);
    try {
      const res = await getDocuments({ limit: 50 });
      if (res.success && Array.isArray(res.data?.items)) {
        setDocumentsList(res.data.items);
      }
    } catch {
      // Tài liệu bằng chứng là tùy chọn, không chặn luồng hoàn thành kỳ
    } finally {
      setDocumentsLoading(false);
    }
  }, []);

  const handleOpenCompleteLegalPeriod = (period: LegalObligationPeriodData) => {
    setCompletingPeriod(period);
    setCompletePeriodForm({
      completedDate: getTodayVnIso(),
      evidenceDocumentId: period.evidenceDocument?.id,
      note: period.note || "",
    });
    void loadDocumentsForEvidence();
  };

  const handleSubmitCompleteLegalPeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingPeriod) return;
    setLegalSubmitting(true);
    try {
      const res = await completeLegalObligationPeriod(completingPeriod.id, {
        completedDate: completePeriodForm.completedDate || undefined,
        evidenceDocumentId: completePeriodForm.evidenceDocumentId || undefined,
        note: completePeriodForm.note.trim() || undefined,
      });
      if (res.success) {
        setCompletingPeriod(null);
        setCompletePeriodForm(EMPTY_COMPLETE_PERIOD_FORM);
        void notifySuccess("Đã đánh dấu hoàn thành kỳ nghĩa vụ pháp lý!");
        refreshSidebarBadges();
        await loadLegalData();
      } else {
        void notifyError(res.message || "Không thể hoàn thành kỳ nghĩa vụ");
      }
    } finally {
      setLegalSubmitting(false);
    }
  };

  const handleOpenEditLegalPeriod = (period: LegalObligationPeriodData) => {
    setEditingLegalPeriod(period);
    setEditLegalPeriodForm({
      periodName: period.periodName,
      startDate: period.startDate ? period.startDate.slice(0, 10) : "",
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
    const startDate = editLegalPeriodForm.startDate?.trim() || "";
    const dueDate = editLegalPeriodForm.dueDate?.trim() || "";
    if (startDate && dueDate && startDate > dueDate) {
      void notifyError("Ngày bắt đầu kỳ không được lớn hơn hạn hoàn thành");
      return;
    }
    setLegalSubmitting(true);
    try {
      const res = await updateLegalObligationPeriod(editingLegalPeriod.id, {
        periodName: editLegalPeriodForm.periodName?.trim() || undefined,
        startDate: startDate || undefined,
        dueDate: dueDate || undefined,
        status: editLegalPeriodForm.status,
        note:
          editLegalPeriodForm.note !== undefined
            ? editLegalPeriodForm.note.trim()
            : undefined,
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

  const handleOpenEditObligation = (obligation: LegalObligationData) => {
    setEditingObligation(obligation);
    setEditObligationForm({
      obligationName: obligation.obligationName,
      obligationTypeId: obligation.obligationTypeId
        ? Number(obligation.obligationTypeId)
        : undefined,
      frequencyType: obligation.frequencyType || "MONTHLY",
      applicability: (obligation.applicability ||
        "APPLICABLE") as UpdateLegalObligationPayload["applicability"],
      status: (obligation.status === "INACTIVE"
        ? "INACTIVE"
        : "ACTIVE") as UpdateLegalObligationPayload["status"],
      legalBasis: obligation.legalBasis || "",
      sourceUrl: obligation.sourceUrl || "",
      description: obligation.description || "",
    });
  };

  const handleSubmitEditObligation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingObligation) return;
    if (!editObligationForm.obligationName?.trim()) {
      void notifyError("Vui lòng nhập tên nghĩa vụ pháp lý");
      return;
    }
    setLegalSubmitting(true);
    try {
      const payload: UpdateLegalObligationPayload = {
        obligationName: editObligationForm.obligationName.trim(),
        ...(editObligationForm.obligationTypeId
          ? { obligationTypeId: Number(editObligationForm.obligationTypeId) }
          : {}),
        frequencyType: editObligationForm.frequencyType || undefined,
        applicability: editObligationForm.applicability || undefined,
        status: editObligationForm.status || undefined,
        legalBasis: editObligationForm.legalBasis?.trim() ?? "",
        sourceUrl: editObligationForm.sourceUrl?.trim() ?? "",
        description: editObligationForm.description?.trim() ?? "",
      };
      const res = await updateLegalObligation(editingObligation.id, payload);
      if (res.success) {
        setEditingObligation(null);
        void notifySuccess("Đã cập nhật nghĩa vụ pháp lý!");
        refreshSidebarBadges();
        await loadLegalData();
      } else {
        void notifyError(res.message || "Không thể cập nhật nghĩa vụ pháp lý");
      }
    } finally {
      setLegalSubmitting(false);
    }
  };

  const handleDeleteLegalObligation = async (
    obligation: LegalObligationData,
  ) => {
    const periodCount = obligation.periods?.length ?? 0;
    const ok = await confirmAction({
      title: "Xóa nghĩa vụ pháp lý?",
      text:
        periodCount > 0
          ? `Sẽ xóa "${obligation.obligationName}" cùng toàn bộ ${periodCount} kỳ thực hiện liên quan. Hành động này không thể hoàn tác.`
          : `Sẽ xóa "${obligation.obligationName}". Hành động này không thể hoàn tác.`,
      confirmText: "Xóa nghĩa vụ",
    });
    if (!ok) return;

    setLegalSubmitting(true);
    try {
      const res = await deleteLegalObligation(obligation.id);
      if (res.success) {
        void notifySuccess("Đã xóa nghĩa vụ pháp lý!");
        refreshSidebarBadges();
        await loadLegalData();
      } else {
        void notifyError(res.message || "Không thể xóa nghĩa vụ pháp lý");
      }
    } finally {
      setLegalSubmitting(false);
    }
  };

  const handleDeleteLegalPeriod = async (period: LegalObligationPeriodData) => {
    const ok = await confirmAction({
      title: "Xóa kỳ thực hiện?",
      text: `Sẽ xóa kỳ "${period.periodName}" của "${period.obligation?.obligationName || "nghĩa vụ"}".`,
      confirmText: "Xóa kỳ",
    });
    if (!ok) return;

    setLegalSubmitting(true);
    try {
      const res = await deleteLegalObligationPeriod(period.id);
      if (res.success) {
        void notifySuccess("Đã xóa kỳ thực hiện!");
        refreshSidebarBadges();
        await loadLegalData();
      } else {
        void notifyError(res.message || "Không thể xóa kỳ thực hiện");
      }
    } finally {
      setLegalSubmitting(false);
    }
  };

  const handleOpenAddPeriod = (obligation: LegalObligationData) => {
    setAddingPeriodForObligation(obligation);
    setAddPeriodForm(EMPTY_ADD_PERIOD_FORM);
  };

  const handleSubmitAddPeriod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addingPeriodForObligation) return;
    const periodName = addPeriodForm.periodName.trim();
    const startDate = addPeriodForm.startDate?.trim() || "";
    const dueDate = addPeriodForm.dueDate.trim();
    if (!periodName) {
      void notifyError("Vui lòng nhập tên kỳ thực hiện");
      return;
    }
    if (!dueDate) {
      void notifyError("Vui lòng chọn hạn hoàn thành");
      return;
    }
    if (startDate && startDate > dueDate) {
      void notifyError("Ngày bắt đầu kỳ không được lớn hơn hạn hoàn thành");
      return;
    }
    setLegalSubmitting(true);
    try {
      const res = await createLegalObligationPeriod(
        addingPeriodForObligation.id,
        {
          periodName,
          startDate: startDate || undefined,
          dueDate,
          note: addPeriodForm.note?.trim() || undefined,
        },
      );
      if (res.success) {
        setAddingPeriodForObligation(null);
        setAddPeriodForm(EMPTY_ADD_PERIOD_FORM);
        void notifySuccess("Đã thêm kỳ thực hiện mới!");
        refreshSidebarBadges();
        await loadLegalData();
      } else {
        void notifyError(res.message || "Không thể thêm kỳ thực hiện");
      }
    } finally {
      setLegalSubmitting(false);
    }
  };

  const handleCreateLegalObligation = async (e: React.FormEvent) => {
    e.preventDefault();
    const obligationName = createLegalForm.obligationName.trim();
    const frequencyType = createLegalForm.frequencyType || "MONTHLY";
    const dueDate = createLegalForm.dueDate?.trim() || "";
    const shouldGenerateYear =
      autoGenerateYearPeriods &&
      (frequencyType === "MONTHLY" || frequencyType === "QUARTERLY");

    if (!obligationName) {
      void notifyError("Vui lòng nhập tên nghĩa vụ pháp lý");
      return;
    }
    if (shouldGenerateYear && !dueDate) {
      void notifyError(
        "Vui lòng chọn Hạn hoàn thành để tự động tạo các kỳ trong năm",
      );
      return;
    }

    const plan =
      shouldGenerateYear && dueDate
        ? buildYearlyPeriodsPlan(frequencyType, dueDate, "", "", "")
        : [];

    const firstPeriod =
      plan.find((item) => item.dueDate === dueDate) ?? plan[0] ?? null;
    const remainingPeriods = firstPeriod
      ? plan.filter((item) => item !== firstPeriod)
      : [];

    setLegalSubmitting(true);
    try {
      const payload: CreateLegalObligationPayload = {
        obligationName,
        obligationTypeId: createLegalForm.obligationTypeId || undefined,
        frequencyType,
        applicability: createLegalForm.applicability || undefined,
        legalBasis: createLegalForm.legalBasis?.trim() || undefined,
        description: createLegalForm.description?.trim() || undefined,
        sourceUrl: createLegalForm.sourceUrl?.trim() || undefined,
        ...(firstPeriod
          ? {
              periodName: firstPeriod.periodName,
              dueDate: firstPeriod.dueDate,
            }
          : {}),
      };

      const res = await createLegalObligation(payload);
      if (res.success && res.data) {
        let createdCount = firstPeriod ? 1 : 0;
        let failedCount = 0;

        for (const extra of remainingPeriods) {
          try {
            const periodRes = await createLegalObligationPeriod(
              res.data.id,
              extra,
            );
            if (periodRes.success) {
              createdCount += 1;
            } else {
              failedCount += 1;
            }
          } catch {
            failedCount += 1;
          }
        }

        setShowCreateLegalModal(false);
        setCreateLegalForm(EMPTY_CREATE_LEGAL_FORM);
        setAutoGenerateYearPeriods(false);

        if (plan.length === 0) {
          void notifySuccess(
            "Đã thêm nghĩa vụ vào Danh mục pháp lý (dùng nút + Thêm kỳ để thêm từng kỳ)!",
          );
        } else if (failedCount > 0) {
          void notifyError(
            `Đã tạo nghĩa vụ với ${createdCount}/${plan.length} kỳ (${failedCount} kỳ lỗi). Bạn có thể bổ sung ở Danh mục pháp lý.`,
          );
        } else {
          const planYear = dueDate.split("-")[0];
          void notifySuccess(
            `Đã thêm nghĩa vụ pháp lý kèm đủ ${createdCount} kỳ cho năm ${planYear}!`,
          );
        }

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
        'Vui lòng nhấn "Tạo bản nháp" hoặc chọn một bản nháp đã lưu để xuất Excel (.xlsx)',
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

  const handleChangeMonth = (delta: -1 | 1) => {
    const next = stepMonth(viewYear, viewMonth, delta);
    setViewYear(next.year);
    setViewMonth(next.month);
  };

  return (
    <TaxCalendarContent
      mode={initialMode}
      onNavigate={onNavigate}
      currentMonth={currentMonthLabel}
      viewYear={viewYear}
      viewMonth={viewMonth}
      todayDay={now.getDate()}
      todayMonth={now.getMonth() + 1}
      todayYear={now.getFullYear()}
      onPrevMonth={() => handleChangeMonth(-1)}
      onNextMonth={() => handleChangeMonth(1)}
      calendarDays={calendarDays}
      showHistoryModal={showHistoryModal}
      onOpenHistoryModal={() => setShowHistoryModal(true)}
      onCloseHistoryModal={() => setShowHistoryModal(false)}
      calendarLegalPeriods={filteredLegalPeriods}
      allMonthLegalPeriods={legalPeriods}
      obligationsList={filteredObligations}
      legalTypes={legalTypes}
      legalFilterStatus={legalFilterStatus}
      onChangeLegalFilterStatus={setLegalFilterStatus}
      legalApplicabilityFilter={legalApplicabilityFilter}
      onChangeLegalApplicabilityFilter={setLegalApplicabilityFilter}
      legalTrackingFilter={legalTrackingFilter}
      onChangeLegalTrackingFilter={setLegalTrackingFilter}
      legalLoading={legalLoading}
      legalSubmitting={legalSubmitting}
      documentsList={documentsList}
      documentsLoading={documentsLoading}
      showCreateLegalModal={showCreateLegalModal}
      onOpenCreateLegalModal={() => setShowCreateLegalModal(true)}
      onCloseCreateLegalModal={() => setShowCreateLegalModal(false)}
      createLegalForm={createLegalForm}
      onChangeCreateLegalForm={setCreateLegalForm}
      autoGenerateYearPeriods={autoGenerateYearPeriods}
      onChangeAutoGenerateYearPeriods={setAutoGenerateYearPeriods}
      onSubmitCreateLegal={handleCreateLegalObligation}
      editingObligation={editingObligation}
      editObligationForm={editObligationForm}
      onOpenEditObligation={handleOpenEditObligation}
      onCloseEditObligation={() => setEditingObligation(null)}
      onChangeEditObligationForm={setEditObligationForm}
      onSubmitEditObligation={handleSubmitEditObligation}
      addingPeriodForObligation={addingPeriodForObligation}
      addPeriodForm={addPeriodForm}
      onOpenAddPeriod={handleOpenAddPeriod}
      onCloseAddPeriod={() => setAddingPeriodForObligation(null)}
      onChangeAddPeriodForm={setAddPeriodForm}
      onSubmitAddPeriod={handleSubmitAddPeriod}
      editingLegalPeriod={editingLegalPeriod}
      editLegalPeriodForm={editLegalPeriodForm}
      onOpenEditLegalPeriod={handleOpenEditLegalPeriod}
      onCloseEditLegalPeriod={() => setEditingLegalPeriod(null)}
      onChangeEditLegalPeriodForm={setEditLegalPeriodForm}
      onSubmitEditLegalPeriod={handleSubmitEditLegalPeriod}
      completingPeriod={completingPeriod}
      completePeriodForm={completePeriodForm}
      onOpenCompleteLegalPeriod={handleOpenCompleteLegalPeriod}
      onCloseCompleteLegalPeriod={() => setCompletingPeriod(null)}
      onChangeCompletePeriodForm={setCompletePeriodForm}
      onSubmitCompleteLegalPeriod={handleSubmitCompleteLegalPeriod}
      onDeleteLegalObligation={(ob) => void handleDeleteLegalObligation(ob)}
      onDeleteLegalPeriod={(p) => void handleDeleteLegalPeriod(p)}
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
