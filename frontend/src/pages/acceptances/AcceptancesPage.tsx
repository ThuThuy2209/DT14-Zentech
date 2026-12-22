// src/pages/acceptances/AcceptancesPage.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createAcceptance,
  getAcceptanceById,
  getAcceptances,
  getQuoteById,
  updateAcceptance,
  uploadAcceptanceEvidence,
  type AcceptanceRecordItem,
  type QuotationItem,
} from '../../services/quoteService';
import { getContracts, type ContractItem } from '../../services/contractService';
import { downloadDocument } from '../../services/documentService';
import { createSalesInvoiceFromAcceptance } from '../../services/invoiceService';
import { AcceptanceResult, type AcceptanceResultType } from '../../constants/status.constant';
import { getTodayVnIso, toApiDate } from '../../utils/dateVn';
import { notifyError, notifySuccess } from '../../utils/notify';
import {
  AcceptancesContent,
  type AcceptanceFormState,
  type InvoiceFromAcceptanceFormState,
} from '../../components/web/acceptances/AcceptancesContent';

const HAS_LETTER_REGEX = /\p{L}/u;

const getPlusDaysVnIso = (days: number): string => {
  const [y, m, d] = getTodayVnIso().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
};

const createInitialForm = (defaultContractId = ''): AcceptanceFormState => ({
  contractId: defaultContractId,
  acceptanceCode: '',
  acceptanceDate: getTodayVnIso(),
  content: '',
  result: AcceptanceResult.PASSED,
  issues: '',
  evidenceFile: null,
});

const createInitialInvoiceForm = (): InvoiceFromAcceptanceFormState => ({
  taxRateMode: 'AUTO',
  taxRate: '10',
  dueDate: getPlusDaysVnIso(30),
});

export const AcceptancesPage: React.FC = () => {
  const [acceptances, setAcceptances] = useState<AcceptanceRecordItem[]>([]);
  const [contracts, setContracts] = useState<ContractItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [resultFilter, setResultFilter] = useState('ALL');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingAcceptance, setEditingAcceptance] = useState<AcceptanceRecordItem | null>(null);
  const [form, setForm] = useState<AcceptanceFormState>(createInitialForm);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [detailAcceptance, setDetailAcceptance] = useState<AcceptanceRecordItem | null>(null);
  const [detailQuotation, setDetailQuotation] = useState<QuotationItem | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const [invoiceTarget, setInvoiceTarget] = useState<AcceptanceRecordItem | null>(null);
  const [invoiceForm, setInvoiceForm] =
    useState<InvoiceFromAcceptanceFormState>(createInitialInvoiceForm);
  const [isSubmittingInvoice, setIsSubmittingInvoice] = useState(false);

  const fetchAcceptances = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getAcceptances({ page: 1, limit: 100 });
      if (res.success && res.data) {
        setAcceptances(res.data.items || []);
      } else {
        void notifyError(res.message || 'Không thể tải danh sách biên bản nghiệm thu.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi tải danh sách nghiệm thu.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const fetchContracts = useCallback(async () => {
    try {
      const res = await getContracts({ page: 1, limit: 100 });
      if (res.success && res.data) {
        setContracts(res.data.items || []);
      }
    } catch {
      // ignore until user opens create modal
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchAcceptances();
      void fetchContracts();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [fetchAcceptances, fetchContracts]);

  const signedContracts = useMemo(
    () => contracts.filter((c) => c.status === 'SIGNED'),
    [contracts]
  );

  const filteredAcceptances = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return acceptances.filter((acc) => {
      const matchFilter = resultFilter === 'ALL' || acc.result === resultFilter;
      if (!matchFilter) return false;
      if (!keyword) return true;
      return (
        acc.acceptanceCode.toLowerCase().includes(keyword) ||
        acc.content.toLowerCase().includes(keyword) ||
        (acc.contract?.contractCode || '').toLowerCase().includes(keyword) ||
        (acc.contract?.customer?.customerName || '').toLowerCase().includes(keyword)
      );
    });
  }, [acceptances, search, resultFilter]);

  const handleOpenCreate = () => {
    setEditingAcceptance(null);
    const preferred = signedContracts[0];
    setForm(createInitialForm(preferred ? String(preferred.id) : ''));
    setIsFormOpen(true);
  };

  const handleOpenEdit = (acc: AcceptanceRecordItem) => {
    setEditingAcceptance(acc);
    setForm({
      contractId: String(acc.contractId),
      acceptanceCode: acc.acceptanceCode,
      acceptanceDate: toApiDate(acc.acceptanceDate || acc.createdAt) || getTodayVnIso(),
      content: acc.content || '',
      result: (acc.result as AcceptanceResultType) || AcceptanceResult.PASSED,
      issues: acc.issues || '',
      evidenceFile: null,
    });
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingAcceptance(null);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedContent = form.content.trim();
    if (trimmedContent.length < 5 || !HAS_LETTER_REGEX.test(trimmedContent)) {
      void notifyError('Nội dung nghiệm thu phải có ít nhất 5 ký tự và chứa chữ cái.');
      return;
    }

    if (!editingAcceptance) {
      if (!form.contractId) {
        void notifyError('Vui lòng chọn hợp đồng đã ký (SIGNED) để lập biên bản.');
        return;
      }
      if (form.acceptanceCode.trim() && form.acceptanceCode.trim().length < 3) {
        void notifyError('Mã biên bản nghiệm thu phải có ít nhất 3 ký tự.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      if (editingAcceptance) {
        const res = await updateAcceptance(editingAcceptance.id, {
          acceptanceDate: form.acceptanceDate || undefined,
          content: trimmedContent,
          result: form.result,
          issues: form.issues.trim() || undefined,
        });

        if (res.success) {
          if (form.evidenceFile) {
            const upRes = await uploadAcceptanceEvidence(editingAcceptance.id, form.evidenceFile);
            if (!upRes.success) {
              void notifyError(upRes.message || 'Cập nhật xong nhưng tải minh chứng thất bại.');
            }
          }
          void notifySuccess(`Đã cập nhật biên bản ${editingAcceptance.acceptanceCode}!`);
          handleCloseForm();
          await fetchAcceptances();
        } else {
          void notifyError(res.message || 'Không thể cập nhật biên bản nghiệm thu.');
        }
      } else {
        const res = await createAcceptance({
          contractId: Number(form.contractId),
          acceptanceCode: form.acceptanceCode.trim() || undefined,
          acceptanceDate: form.acceptanceDate || undefined,
          content: trimmedContent,
          result: form.result,
          issues: form.issues.trim() || undefined,
        });

        if (res.success && res.data) {
          if (form.evidenceFile) {
            const upRes = await uploadAcceptanceEvidence(res.data.id, form.evidenceFile);
            if (!upRes.success) {
              void notifyError(upRes.message || 'Đã tạo biên bản nhưng tải minh chứng thất bại.');
            }
          }
          void notifySuccess('Đã lập biên bản nghiệm thu thành công!');
          handleCloseForm();
          await fetchAcceptances();
        } else {
          void notifyError(res.message || 'Không thể lập biên bản nghiệm thu.');
        }
      }
    } catch {
      void notifyError(
        editingAcceptance
          ? 'Lỗi kết nối khi cập nhật biên bản nghiệm thu.'
          : 'Lỗi kết nối khi lập biên bản nghiệm thu.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenDetail = async (acc: AcceptanceRecordItem) => {
    setDetailAcceptance(acc);
    setDetailQuotation(null);
    setIsLoadingDetail(true);
    try {
      const res = await getAcceptanceById(acc.id);
      let full = acc;
      if (res.success && res.data) {
        full = res.data;
        setDetailAcceptance(full);
      }
      const quotationId = full.contract?.quotationId;
      if (quotationId) {
        try {
          const qRes = await getQuoteById(quotationId);
          if (qRes.success && qRes.data) {
            setDetailQuotation(qRes.data);
          }
        } catch {
          // fallback single-row table
        }
      }
    } catch {
      void notifyError('Không thể tải chi tiết biên bản nghiệm thu.');
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleUploadEvidence = async (acceptanceId: number, file: File) => {
    try {
      const res = await uploadAcceptanceEvidence(acceptanceId, file);
      if (res.success) {
        void notifySuccess(`Đã đính kèm tệp minh chứng "${file.name}"!`);
        await fetchAcceptances();
      } else {
        void notifyError(res.message || 'Tải minh chứng thất bại.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi tải tệp minh chứng.');
    }
  };

  const handleDownloadEvidence = async (docId: number, docName: string) => {
    try {
      const res = await downloadDocument(docId, docName);
      if (!res.success) {
        void notifyError(res.message || 'Không thể tải tệp minh chứng.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi tải tệp minh chứng.');
    }
  };

  const handleOpenInvoiceModal = (acc: AcceptanceRecordItem) => {
    setInvoiceTarget(acc);
    setInvoiceForm(createInitialInvoiceForm());
  };

  const handleSubmitCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceTarget) return;

    const payload: { taxRate?: number; dueDate?: string } = {};
    if (invoiceForm.dueDate) payload.dueDate = invoiceForm.dueDate;
    if (invoiceForm.taxRateMode === 'CUSTOM') {
      const parsed = Number(invoiceForm.taxRate);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
        void notifyError('Thuế suất VAT phải trong khoảng 0% - 100%.');
        return;
      }
      payload.taxRate = parsed;
    }

    setIsSubmittingInvoice(true);
    try {
      const res = await createSalesInvoiceFromAcceptance(invoiceTarget.id, payload);
      if (res.success) {
        void notifySuccess(
          `Đã xuất hóa đơn bán ra ${res.data?.invoiceNumber || ''} từ nghiệm thu ${invoiceTarget.acceptanceCode}!`
        );
        setInvoiceTarget(null);
        await fetchAcceptances();
      } else {
        void notifyError(res.message || 'Không thể xuất hóa đơn từ biên bản nghiệm thu.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi xuất hóa đơn bán ra.');
    } finally {
      setIsSubmittingInvoice(false);
    }
  };

  return (
    <AcceptancesContent
      acceptances={acceptances}
      filteredAcceptances={filteredAcceptances}
      signedContracts={signedContracts}
      isLoading={isLoading}
      search={search}
      onChangeSearch={setSearch}
      resultFilter={resultFilter}
      onChangeResultFilter={setResultFilter}
      onRefresh={() => {
        void fetchAcceptances();
        void fetchContracts();
      }}
      onOpenCreate={handleOpenCreate}
      onOpenEdit={handleOpenEdit}
      onOpenDetail={(acc) => void handleOpenDetail(acc)}
      onUploadEvidence={(id, file) => void handleUploadEvidence(id, file)}
      onDownloadEvidence={(docId, docName) => void handleDownloadEvidence(docId, docName)}
      onOpenInvoiceModal={handleOpenInvoiceModal}
      isFormOpen={isFormOpen}
      editingAcceptance={editingAcceptance}
      form={form}
      isSubmitting={isSubmitting}
      onChangeForm={setForm}
      onCloseForm={handleCloseForm}
      onSubmitForm={(e) => void handleSubmitForm(e)}
      detailAcceptance={detailAcceptance}
      detailQuotation={detailQuotation}
      isLoadingDetail={isLoadingDetail}
      onCloseDetail={() => {
        setDetailAcceptance(null);
        setDetailQuotation(null);
      }}
      invoiceTarget={invoiceTarget}
      invoiceForm={invoiceForm}
      isSubmittingInvoice={isSubmittingInvoice}
      onChangeInvoiceForm={setInvoiceForm}
      onCloseInvoiceModal={() => setInvoiceTarget(null)}
      onSubmitCreateInvoice={(e) => void handleSubmitCreateInvoice(e)}
    />
  );
};
