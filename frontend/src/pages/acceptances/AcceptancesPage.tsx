// src/pages/acceptances/AcceptancesPage.tsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createAcceptance,
  getAcceptances,
  uploadAcceptanceEvidence,
  type AcceptanceRecordItem,
} from '../../services/quoteService';
import { getContracts, type ContractItem } from '../../services/contractService';
import { createSalesInvoiceFromAcceptance } from '../../services/invoiceService';
import { AcceptanceResult } from '../../constants/status.constant';
import { getTodayVnIso } from '../../utils/dateVn';
import { confirmAction, notifyError, notifySuccess } from '../../utils/notify';
import {
  AcceptancesContent,
  type AcceptanceCreateFormState,
} from '../../components/web/acceptances/AcceptancesContent';

const createInitialForm = (defaultContractId = ''): AcceptanceCreateFormState => ({
  contractId: defaultContractId,
  acceptanceCode: '',
  acceptanceDate: getTodayVnIso(),
  content: '',
  result: AcceptanceResult.PASSED,
  issues: '',
  evidenceFile: null,
});

export const AcceptancesPage: React.FC = () => {
  const [acceptances, setAcceptances] = useState<AcceptanceRecordItem[]>([]);
  const [contracts, setContracts] = useState<ContractItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [resultFilter, setResultFilter] = useState('ALL');

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [form, setForm] = useState<AcceptanceCreateFormState>(createInitialForm);
  const [isSubmitting, setIsSubmitting] = useState(false);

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
        const items = res.data.items || [];
        // Ưu tiên hợp đồng đã ký lên đầu dropdown
        items.sort((a, b) => (a.status === 'SIGNED' ? -1 : 0) - (b.status === 'SIGNED' ? -1 : 0));
        setContracts(items);
      }
    } catch {
      // ignore until user opens create modal
    }
  }, []);

  useEffect(() => {
    void fetchAcceptances();
    void fetchContracts();
  }, [fetchAcceptances, fetchContracts]);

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
    const preferred = contracts.find((c) => c.status === 'SIGNED') || contracts[0];
    setForm(createInitialForm(preferred ? String(preferred.id) : ''));
    setIsCreateOpen(true);
  };

  const handleSubmitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.contractId) {
      void notifyError('Vui lòng chọn hợp đồng để lập biên bản nghiệm thu.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createAcceptance({
        contractId: Number(form.contractId),
        acceptanceCode: form.acceptanceCode.trim() || undefined,
        acceptanceDate: form.acceptanceDate || undefined,
        content: form.content.trim(),
        result: form.result,
        issues: form.issues.trim() || undefined,
      });

      if (res.success && res.data) {
        if (form.evidenceFile) {
          await uploadAcceptanceEvidence(res.data.id, form.evidenceFile);
        }
        void notifySuccess('Đã lập biên bản nghiệm thu thành công!');
        setIsCreateOpen(false);
        await fetchAcceptances();
      } else {
        void notifyError(res.message || 'Không thể lập biên bản nghiệm thu.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi lập biên bản nghiệm thu.');
    } finally {
      setIsSubmitting(false);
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

  const handleCreateInvoice = async (acceptance: AcceptanceRecordItem) => {
    const ok = await confirmAction({
      title: 'Xuất hóa đơn bán ra?',
      text: `Hệ thống sẽ lập hóa đơn bán ra từ biên bản nghiệm thu ${acceptance.acceptanceCode}.`,
      confirmText: 'Xuất hóa đơn',
    });
    if (!ok) return;

    try {
      const res = await createSalesInvoiceFromAcceptance(acceptance.id, { taxRate: 10 });
      if (res.success) {
        void notifySuccess(
          `Đã xuất hóa đơn bán ra ${res.data?.invoiceNumber || ''} từ nghiệm thu ${acceptance.acceptanceCode}!`
        );
        await fetchAcceptances();
      } else {
        void notifyError(res.message || 'Không thể xuất hóa đơn từ biên bản nghiệm thu.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi xuất hóa đơn bán ra.');
    }
  };

  return (
    <AcceptancesContent
      acceptances={acceptances}
      filteredAcceptances={filteredAcceptances}
      contracts={contracts}
      isLoading={isLoading}
      search={search}
      onChangeSearch={setSearch}
      resultFilter={resultFilter}
      onChangeResultFilter={setResultFilter}
      onRefresh={() => void fetchAcceptances()}
      onOpenCreate={handleOpenCreate}
      onUploadEvidence={(id, file) => void handleUploadEvidence(id, file)}
      onCreateInvoice={(acc) => void handleCreateInvoice(acc)}
      isCreateOpen={isCreateOpen}
      form={form}
      isSubmitting={isSubmitting}
      onChangeForm={setForm}
      onCloseCreate={() => setIsCreateOpen(false)}
      onSubmitCreate={(e) => void handleSubmitCreate(e)}
    />
  );
};
