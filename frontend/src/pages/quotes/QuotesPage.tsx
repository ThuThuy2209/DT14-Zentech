// src/pages/quotes/QuotesPage.tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  convertQuoteToContract,
  createQuote,
  deleteQuote,
  getQuoteById,
  getQuoteHistory,
  getQuotes,
  sendQuoteEmail,
  updateQuote,
  updateQuoteStatus,
  type CreateQuotePayload,
  type QuotationItem,
  type QuoteHistoryEntry,
} from '../../services/quoteService';
import { getCustomers, type CustomerItem } from '../../services/customerService';
import { getCatalogServices, type CatalogServiceItem } from '../../services/serviceCatalogService';
import type { QuoteStatusType } from '../../constants/status.constant';
import { getTodayVnIso, toApiDate } from '../../utils/dateVn';
import {
  buildDefaultPaymentSchedule,
  resolveQuotePaymentSchedule,
  sumPaymentPercentages,
  toApiPaymentTerms,
} from '../../utils/paymentSchedule';
import { confirmAction, notifyError, notifySuccess } from '../../utils/notify';
import { refreshSidebarBadges } from '../../utils/sidebarEvents';
import { QuotesContent, type QuoteFilterKey } from '../../components/web/quotes/QuotesContent';
import {
  createEmptyLineItem,
  getQuoteStatusMeta,
  type QuoteFormState,
} from '../../components/web/quotes/quoteHelpers';
import type { PageFilterOption } from '../../components/common';

interface QuotesPageProps {
  onNavigate?: (tab: string) => void;
  pageTitle?: string;
  headerTabs?: PageFilterOption[];
  activeHeaderTab?: string;
  onHeaderTabChange?: (key: string) => void;
}

const createInitialQuoteForm = (): QuoteFormState => ({
  customerId: '',
  createdDate: getTodayVnIso(),
  validUntil: '',
  note: '',
  items: [createEmptyLineItem(0)],
  paymentSchedule: buildDefaultPaymentSchedule(1),
});

const STATUS_CONFIRM_COPY: Record<
  QuoteStatusType,
  { title: string; getText: (code: string) => string; confirmText: string; isDanger?: boolean }
> = {
  DRAFT: {
    title: 'Chuyển về bản nháp?',
    getText: (code) => `Báo giá ${code} sẽ quay lại trạng thái Bản nháp.`,
    confirmText: 'Chuyển bản nháp',
  },
  SENT: {
    title: 'Đánh dấu đã gửi email?',
    getText: (code) =>
      `Ghi nhận báo giá ${code} đã được trao đổi hoặc gửi email tới khách hàng (thao tác này chỉ đổi trạng thái, không gửi email; dùng nút "Gửi email" để gửi thật).`,
    confirmText: 'Đánh dấu đã gửi',
  },
  ACCEPTED: {
    title: 'Xác nhận khách đã đồng ý?',
    getText: (code) =>
      `Báo giá ${code} sẽ chuyển sang Khách đồng ý và sẵn sàng lập hợp đồng (không bắt buộc gửi email trước).`,
    confirmText: 'Khách đồng ý',
  },
  REJECTED: {
    title: 'Đánh dấu khách từ chối?',
    getText: (code) => `Báo giá ${code} sẽ chuyển sang trạng thái Khách từ chối.`,
    confirmText: 'Khách từ chối',
    isDanger: true,
  },
  EXPIRED: {
    title: 'Đánh dấu báo giá hết hạn?',
    getText: (code) => `Báo giá ${code} sẽ chuyển sang trạng thái Hết hạn.`,
    confirmText: 'Đánh dấu hết hạn',
    isDanger: true,
  },
};

const HAS_LETTER_REGEX = /\p{L}/u;

export const QuotesPage: React.FC<QuotesPageProps> = ({
  onNavigate,
  pageTitle,
  headerTabs,
  activeHeaderTab,
  onHeaderTabChange,
}) => {
  const [quotes, setQuotes] = useState<QuotationItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<QuoteFilterKey>('ALL');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingQuote, setEditingQuote] = useState<QuotationItem | null>(null);
  const [isLoadingEdit, setIsLoadingEdit] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<number | null>(null);
  const [sendingEmailId, setSendingEmailId] = useState<number | null>(null);

  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [catalogServices, setCatalogServices] = useState<CatalogServiceItem[]>([]);
  const [quoteForm, setQuoteForm] = useState<QuoteFormState>(createInitialQuoteForm);

  const [detailQuote, setDetailQuote] = useState<QuotationItem | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const [historyQuote, setHistoryQuote] = useState<QuotationItem | null>(null);
  const [historyEntries, setHistoryEntries] = useState<QuoteHistoryEntry[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const loadQuotes = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await getQuotes({ search: search.trim() || undefined, limit: 50 });
      if (res.success && res.data) {
        const list = Array.isArray(res.data) ? res.data : res.data.items || [];
        setQuotes(list);
      } else {
        void notifyError(res.message || 'Không thể tải danh sách báo giá.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi tải danh sách báo giá.');
    } finally {
      setIsLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadQuotes();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadQuotes]);

  useEffect(() => {
    void Promise.allSettled([
      getCustomers({ status: 'ACTIVE', limit: 50 }),
      getCatalogServices({ status: 'ACTIVE', limit: 50 }),
    ]).then(([custRes, svcRes]) => {
      if (custRes.status === 'fulfilled' && custRes.value.success && custRes.value.data) {
        setCustomers(custRes.value.data.items || []);
      }
      if (svcRes.status === 'fulfilled' && svcRes.value.success && svcRes.value.data) {
        setCatalogServices(svcRes.value.data.items || []);
      }
    });
  }, []);

  const handleOpenCreate = () => {
    setEditingQuote(null);
    setQuoteForm(createInitialQuoteForm());
    setIsLoadingEdit(false);
    setIsFormOpen(true);
  };

  const handleOpenEdit = async (q: QuotationItem) => {
    if (q.contract) {
      void notifyError(
        `Báo giá ${q.quotationCode} đã lập hợp đồng ${q.contract.contractCode}, không thể chỉnh sửa.`
      );
      return;
    }

    setEditingQuote(q);
    setIsFormOpen(true);
    setIsLoadingEdit(true);
    try {
      const res = await getQuoteById(q.id);
      if (!res.success || !res.data) {
        void notifyError(res.message || 'Không thể tải dữ liệu báo giá để chỉnh sửa.');
        setIsFormOpen(false);
        setEditingQuote(null);
        return;
      }

      const full = res.data;
      if (full.contract) {
        void notifyError(
          `Báo giá ${full.quotationCode} đã lập hợp đồng ${full.contract.contractCode}, không thể chỉnh sửa.`
        );
        setIsFormOpen(false);
        setEditingQuote(null);
        return;
      }

      setEditingQuote(full);
      setQuoteForm({
        customerId: String(full.customerId),
        createdDate: toApiDate(full.createdDate) || getTodayVnIso(),
        validUntil: toApiDate(full.validUntil) || '',
        note: full.note || '',
        paymentSchedule:
          resolveQuotePaymentSchedule(full) || buildDefaultPaymentSchedule(1),
        items:
          full.items && full.items.length > 0
            ? full.items.map((item, idx) => ({
                key: `edit-${item.id ?? idx}-${Date.now()}`,
                serviceId: item.serviceId ? String(item.serviceId) : '',
                description: item.description || item.service?.serviceName || '',
                quantity: String(Number(item.quantity) || 1),
                unitPrice: String(Number(item.unitPrice) || 0),
                discountAmount: String(Number(item.discountAmount ?? 0) || 0),
                taxRate:
                  item.taxRate !== null && item.taxRate !== undefined
                    ? String(Number(item.taxRate))
                    : '0',
              }))
            : [createEmptyLineItem(0)],
      });
    } catch {
      void notifyError('Lỗi kết nối khi tải thông tin báo giá.');
      setIsFormOpen(false);
      setEditingQuote(null);
    } finally {
      setIsLoadingEdit(false);
    }
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingQuote(null);
    setIsLoadingEdit(false);
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteForm.customerId) {
      void notifyError('Vui lòng chọn khách hàng.');
      return;
    }
    if (!quoteForm.createdDate || !quoteForm.validUntil) {
      void notifyError('Vui lòng nhập đầy đủ ngày lập và hạn hiệu lực.');
      return;
    }
    if (quoteForm.validUntil < quoteForm.createdDate) {
      void notifyError('Hạn hiệu lực báo giá phải bằng hoặc sau ngày lập báo giá.');
      return;
    }
    if (quoteForm.items.length === 0) {
      void notifyError('Báo giá phải có ít nhất 1 hạng mục dịch vụ.');
      return;
    }
    const scheduleTotalPct = sumPaymentPercentages(quoteForm.paymentSchedule.items);
    if (Math.abs(scheduleTotalPct - 100) >= 0.01) {
      void notifyError(
        `Tổng tỷ lệ các đợt thanh toán đang là ${scheduleTotalPct}%. Vui lòng điều chỉnh đủ 100%.`
      );
      return;
    }

    const itemsPayload: CreateQuotePayload['items'] = [];
    for (let i = 0; i < quoteForm.items.length; i += 1) {
      const row = quoteForm.items[i];
      const idx = i + 1;
      const desc = row.description.trim();
      const qty = Number(row.quantity);
      const unitPrice = Number(row.unitPrice);
      const discountAmount = Number(row.discountAmount || 0);
      const taxRate = row.taxRate === '' ? 0 : Number(row.taxRate);

      if (desc.length < 3 || !HAS_LETTER_REGEX.test(desc)) {
        void notifyError(`Mô tả hạng mục ${idx} phải có ít nhất 3 ký tự và chứa chữ cái.`);
        return;
      }
      if (!Number.isFinite(qty) || qty <= 0) {
        void notifyError(`Số lượng của hạng mục ${idx} phải lớn hơn 0.`);
        return;
      }
      if (!Number.isFinite(unitPrice) || unitPrice < 0) {
        void notifyError(`Đơn giá của hạng mục ${idx} không được âm.`);
        return;
      }
      const lineSubtotal = qty * unitPrice;
      if (!Number.isFinite(discountAmount) || discountAmount < 0) {
        void notifyError(`Chiết khấu của hạng mục ${idx} không được âm.`);
        return;
      }
      if (discountAmount > lineSubtotal) {
        void notifyError(
          `Chiết khấu của hạng mục ${idx} không được lớn hơn thành tiền (${lineSubtotal.toLocaleString('vi-VN')} đ).`
        );
        return;
      }
      if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) {
        void notifyError(`Thuế VAT của hạng mục ${idx} phải trong khoảng 0% - 100%.`);
        return;
      }

      itemsPayload.push({
        ...(row.serviceId ? { serviceId: Number(row.serviceId) } : {}),
        description: desc,
        quantity: qty,
        unitPrice,
        discountAmount,
        taxRate,
      });
    }

    const payload: CreateQuotePayload = {
      customerId: Number(quoteForm.customerId),
      createdDate: quoteForm.createdDate,
      validUntil: quoteForm.validUntil,
      note: quoteForm.note.trim() || undefined,
      items: itemsPayload,
      paymentTerms: toApiPaymentTerms(quoteForm.paymentSchedule),
    };

    setIsSubmitting(true);
    try {
      const res = editingQuote
        ? await updateQuote(editingQuote.id, payload)
        : await createQuote(payload);

      if (res.success) {
        void notifySuccess(
          editingQuote
            ? `Đã cập nhật báo giá ${editingQuote.quotationCode} thành công!`
            : 'Đã tạo báo giá mới thành công!'
        );
        const updatedId = editingQuote?.id;
        handleCloseForm();
        refreshSidebarBadges();
        await loadQuotes();
        if (updatedId && detailQuote?.id === updatedId) {
          const refreshed = await getQuoteById(updatedId);
          if (refreshed.success && refreshed.data) {
            setDetailQuote(refreshed.data);
          }
        }
      } else {
        void notifyError(
          res.message ||
            (editingQuote ? 'Không thể cập nhật báo giá.' : 'Không thể tạo báo giá mới.')
        );
      }
    } catch {
      void notifyError(
        editingQuote ? 'Lỗi kết nối khi cập nhật báo giá.' : 'Lỗi kết nối khi tạo báo giá.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenDetail = async (q: QuotationItem) => {
    setDetailQuote(q);
    setIsLoadingDetail(true);
    try {
      const detailRes = await getQuoteById(q.id);
      if (detailRes.success && detailRes.data) {
        setDetailQuote(detailRes.data);
      } else {
        void notifyError(detailRes.message || 'Không thể tải chi tiết báo giá.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi tải chi tiết báo giá.');
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleOpenHistory = async (q: QuotationItem) => {
    setHistoryQuote(q);
    setHistoryEntries([]);
    setIsLoadingHistory(true);
    try {
      const histRes = await getQuoteHistory(q.id);
      if (histRes.success && Array.isArray(histRes.data)) {
        setHistoryEntries(histRes.data);
      } else {
        void notifyError(histRes.message || 'Không thể tải lịch sử báo giá.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi tải lịch sử báo giá.');
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const handleUpdateStatus = async (q: QuotationItem, nextStatus: QuoteStatusType) => {
    const copy = STATUS_CONFIRM_COPY[nextStatus];
    const ok = await confirmAction({
      title: copy.title,
      text: copy.getText(q.quotationCode),
      confirmText: copy.confirmText,
      isDanger: copy.isDanger,
    });
    if (!ok) return;

    setUpdatingStatusId(q.id);
    try {
      const res = await updateQuoteStatus(q.id, nextStatus);
      if (res.success) {
        void notifySuccess(
          `Đã cập nhật ${q.quotationCode} sang trạng thái "${getQuoteStatusMeta(nextStatus).label}".`
        );
        refreshSidebarBadges();
        await loadQuotes();
        if (detailQuote?.id === q.id && res.data) {
          setDetailQuote((prev) => (prev ? { ...prev, status: res.data!.status } : prev));
        }
        if (historyQuote?.id === q.id) {
          const histRes = await getQuoteHistory(q.id);
          if (histRes.success && Array.isArray(histRes.data)) {
            setHistoryEntries(histRes.data);
          }
        }
      } else {
        void notifyError(res.message || 'Không thể cập nhật trạng thái báo giá.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi cập nhật trạng thái báo giá.');
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleSendEmail = async (q: QuotationItem) => {
    const recipient = q.customer?.email?.trim();
    if (!recipient) {
      void notifyError(
        `Khách hàng "${q.customer?.customerName || q.quotationCode}" chưa có email, vui lòng bổ sung email trước khi gửi.`
      );
      return;
    }

    const ok = await confirmAction({
      title: 'Gửi báo giá qua email?',
      text: `Hệ thống sẽ gửi email báo giá ${q.quotationCode} tới ${recipient}.`,
      confirmText: 'Gửi email',
    });
    if (!ok) return;

    setSendingEmailId(q.id);
    try {
      const res = await sendQuoteEmail(q.id);
      if (res.success) {
        void notifySuccess(
          res.message || `Đã gửi email báo giá ${q.quotationCode} tới ${recipient}.`
        );
        await loadQuotes();
        if (detailQuote?.id === q.id) {
          const refreshed = await getQuoteById(q.id);
          if (refreshed.success && refreshed.data) {
            setDetailQuote(refreshed.data);
          }
        }
        if (historyQuote?.id === q.id) {
          const histRes = await getQuoteHistory(q.id);
          if (histRes.success && Array.isArray(histRes.data)) {
            setHistoryEntries(histRes.data);
          }
        }
      } else {
        void notifyError(res.message || 'Không thể gửi email báo giá.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi gửi email báo giá.');
    } finally {
      setSendingEmailId(null);
    }
  };

  const [convertQuote, setConvertQuote] = useState<QuotationItem | null>(null);
  const [convertStartDate, setConvertStartDate] = useState<string>(() => getTodayVnIso());
  const [isConvertingContract, setIsConvertingContract] = useState<boolean>(false);

  const handleConvertToContract = (q: QuotationItem) => {
    setConvertQuote(q);
    setConvertStartDate(getTodayVnIso());
  };

  const handleCloseConvertModal = () => {
    if (isConvertingContract) return;
    setConvertQuote(null);
  };

  const handleConfirmConvertToContract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertQuote) return;
    const q = convertQuote;
    setIsConvertingContract(true);
    try {
      const res = await convertQuoteToContract(q.id, {
        startDate: convertStartDate || undefined,
      });
      if (res.success) {
        void notifySuccess(res.message || `Đã tạo hợp đồng mới từ báo giá ${q.quotationCode}!`);
        setConvertQuote(null);
        setDetailQuote(null);
        refreshSidebarBadges();
        await loadQuotes();
        onNavigate?.('contracts');
      } else {
        void notifyError(res.message || 'Không thể chuyển báo giá thành hợp đồng.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi chuyển đổi hợp đồng.');
    } finally {
      setIsConvertingContract(false);
    }
  };

  const handleDeleteQuote = async (q: QuotationItem) => {
    const ok = await confirmAction({
      title: 'Xóa báo giá?',
      text: `Bạn có chắc chắn muốn xóa báo giá ${q.quotationCode}? Thao tác này không thể hoàn tác.`,
      confirmText: 'Xóa báo giá',
      isDanger: true,
    });
    if (!ok) return;

    try {
      const res = await deleteQuote(q.id);
      if (res.success) {
        void notifySuccess(res.message || `Đã xóa báo giá ${q.quotationCode}.`);
        if (detailQuote?.id === q.id) setDetailQuote(null);
        if (historyQuote?.id === q.id) setHistoryQuote(null);
        refreshSidebarBadges();
        await loadQuotes();
      } else {
        void notifyError(res.message || 'Không thể xóa báo giá này.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi xóa báo giá.');
    }
  };

  const filteredQuotes = quotes.filter((q) => {
    const hasContract = Boolean(q.contract);
    switch (filter) {
      case 'DRAFT':
        return q.status === 'DRAFT' && !hasContract;
      case 'SENT':
        return q.status === 'SENT' && !hasContract;
      case 'ACCEPTED':
        return q.status === 'ACCEPTED' && !hasContract;
      case 'CONTRACTED':
        return hasContract;
      case 'CLOSED':
        return (q.status === 'REJECTED' || q.status === 'EXPIRED') && !hasContract;
      default:
        return true;
    }
  });

  return (
    <QuotesContent
      quotes={quotes}
      filteredQuotes={filteredQuotes}
      isLoading={isLoading}
      search={search}
      onChangeSearch={setSearch}
      filter={filter}
      onChangeFilter={setFilter}
      isFormOpen={isFormOpen}
      editingQuote={editingQuote}
      isLoadingEdit={isLoadingEdit}
      isSubmitting={isSubmitting}
      updatingStatusId={updatingStatusId}
      sendingEmailId={sendingEmailId}
      customers={customers}
      catalogServices={catalogServices}
      quoteForm={quoteForm}
      onChangeQuoteForm={setQuoteForm}
      onOpenCreate={handleOpenCreate}
      onOpenEdit={(q) => void handleOpenEdit(q)}
      onCloseForm={handleCloseForm}
      onSubmitForm={(e) => void handleSubmitForm(e)}
      onUpdateStatus={(q, status) => void handleUpdateStatus(q, status)}
      onSendEmail={(q) => void handleSendEmail(q)}
      onConvertToContract={handleConvertToContract}
      convertQuote={convertQuote}
      convertStartDate={convertStartDate}
      isConvertingContract={isConvertingContract}
      onChangeConvertStartDate={setConvertStartDate}
      onCloseConvertModal={handleCloseConvertModal}
      onConfirmConvertToContract={(e) => void handleConfirmConvertToContract(e)}
      onDeleteQuote={(q) => void handleDeleteQuote(q)}
      detailQuote={detailQuote}
      isLoadingDetail={isLoadingDetail}
      onOpenDetail={(q) => void handleOpenDetail(q)}
      onCloseDetail={() => setDetailQuote(null)}
      historyQuote={historyQuote}
      historyEntries={historyEntries}
      isLoadingHistory={isLoadingHistory}
      onOpenHistory={(q) => void handleOpenHistory(q)}
      onCloseHistory={() => setHistoryQuote(null)}
      pageTitle={pageTitle}
      headerTabs={headerTabs}
      activeHeaderTab={activeHeaderTab}
      onHeaderTabChange={onHeaderTabChange}
    />
  );
};
