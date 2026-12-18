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
  updateQuoteStatus,
  type QuotationItem,
  type QuoteHistoryEntry,
} from '../../services/quoteService';
import { getCustomers, type CustomerItem } from '../../services/customerService';
import { getCatalogServices, type CatalogServiceItem } from '../../services/serviceCatalogService';
import { getTodayVnIso } from '../../utils/dateVn';
import { confirmAction, notifyError, notifySuccess } from '../../utils/notify';
import {
  QuotesContent,
  type QuoteFormValues,
} from '../../components/web/quotes/QuotesContent';
import type { PageFilterOption } from '../../components/common';

interface QuotesPageProps {
  onNavigate?: (tab: string) => void;
  pageTitle?: string;
  headerTabs?: PageFilterOption[];
  activeHeaderTab?: string;
  onHeaderTabChange?: (key: string) => void;
}

const INITIAL_QUOTE_FORM: QuoteFormValues = {
  customerId: '',
  serviceId: '',
  quantity: '1',
  validUntil: '',
  notes: '',
};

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
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'DONE'>('ALL');

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [customers, setCustomers] = useState<CustomerItem[]>([]);
  const [catalogServices, setCatalogServices] = useState<CatalogServiceItem[]>([]);
  const [quoteForm, setQuoteForm] = useState<QuoteFormValues>(INITIAL_QUOTE_FORM);

  const [detailQuote, setDetailQuote] = useState<QuotationItem | null>(null);
  const [detailHistory, setDetailHistory] = useState<QuoteHistoryEntry[]>([]);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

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
    void loadQuotes();
  }, [loadQuotes]);

  useEffect(() => {
    void Promise.allSettled([
      getCustomers({ limit: 50 }),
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

  const handleCreateQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    const svc = catalogServices.find((s) => String(s.id) === quoteForm.serviceId);
    if (!quoteForm.customerId || !svc || !quoteForm.validUntil) return;

    if (quoteForm.validUntil < getTodayVnIso()) {
      void notifyError('Ngày hết hạn báo giá phải bằng hoặc sau ngày hôm nay.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createQuote({
        customerId: Number(quoteForm.customerId),
        validUntil: quoteForm.validUntil,
        note: quoteForm.notes.trim() || undefined,
        items: [
          {
            serviceId: svc.id,
            description: svc.serviceName,
            quantity: Number(quoteForm.quantity) || 1,
            unitPrice: Number(svc.unitPrice) || 0,
          },
        ],
      });

      if (res.success) {
        void notifySuccess('Đã tạo báo giá mới thành công!');
        setIsCreateOpen(false);
        setQuoteForm(INITIAL_QUOTE_FORM);
        await loadQuotes();
      } else {
        void notifyError(res.message || 'Không thể tạo báo giá mới.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi tạo báo giá.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenDetail = async (q: QuotationItem) => {
    setDetailQuote(q);
    setDetailHistory([]);
    setIsLoadingDetail(true);
    try {
      const [detailRes, histRes] = await Promise.allSettled([
        getQuoteById(q.id),
        getQuoteHistory(q.id),
      ]);
      if (detailRes.status === 'fulfilled' && detailRes.value.success && detailRes.value.data) {
        setDetailQuote(detailRes.value.data);
      }
      if (histRes.status === 'fulfilled' && histRes.value.success && Array.isArray(histRes.value.data)) {
        setDetailHistory(histRes.value.data);
      }
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleSendEmail = async (q: QuotationItem) => {
    const ok = await confirmAction({
      title: 'Gửi email báo giá?',
      text: `Hệ thống sẽ gửi báo giá ${q.quotationCode} tới email khách hàng.`,
      confirmText: 'Gửi email',
    });
    if (!ok) return;

    try {
      const res = await sendQuoteEmail(q.id);
      if (res.success) {
        void notifySuccess(res.message || `Đã gửi báo giá ${q.quotationCode} qua email!`);
        await loadQuotes();
      } else {
        void notifyError(res.message || 'Không thể gửi báo giá qua email.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi gửi email báo giá.');
    }
  };

  const handleUpdateStatus = async (q: QuotationItem, status: 'ACCEPTED' | 'REJECTED') => {
    const isAccept = status === 'ACCEPTED';
    const ok = await confirmAction({
      title: isAccept ? 'Xác nhận khách đã đồng ý?' : 'Đánh dấu báo giá bị từ chối?',
      text: isAccept
        ? `Báo giá ${q.quotationCode} sẽ sẵn sàng để chuyển sang hợp đồng.`
        : `Báo giá ${q.quotationCode} sẽ chuyển sang trạng thái Từ chối.`,
      confirmText: isAccept ? 'Xác nhận đồng ý' : 'Đánh dấu từ chối',
      isDanger: !isAccept,
    });
    if (!ok) return;

    try {
      const res = await updateQuoteStatus(q.id, status);
      if (res.success) {
        void notifySuccess(res.message || 'Đã cập nhật trạng thái báo giá!');
        await loadQuotes();
        if (detailQuote?.id === q.id && res.data) {
          setDetailQuote(res.data);
        }
      } else {
        void notifyError(res.message || 'Không thể cập nhật trạng thái báo giá.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi cập nhật trạng thái báo giá.');
    }
  };

  const handleConvertToContract = async (q: QuotationItem) => {
    const ok = await confirmAction({
      title: 'Chuyển báo giá thành hợp đồng?',
      text: `Hệ thống sẽ tạo hợp đồng mới từ báo giá ${q.quotationCode}.`,
      confirmText: 'Chuyển đổi',
    });
    if (!ok) return;

    try {
      const res = await convertQuoteToContract(q.id);
      if (res.success) {
        void notifySuccess(res.message || `Đã tạo hợp đồng mới từ báo giá ${q.quotationCode}!`);
        setDetailQuote(null);
        await loadQuotes();
        onNavigate?.('contracts');
      } else {
        void notifyError(res.message || 'Không thể chuyển báo giá thành hợp đồng.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi chuyển đổi hợp đồng.');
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
        await loadQuotes();
      } else {
        void notifyError(res.message || 'Không thể xóa báo giá này.');
      }
    } catch {
      void notifyError('Lỗi kết nối khi xóa báo giá.');
    }
  };

  const filteredQuotes = quotes.filter((q) => {
    if (filter === 'PENDING') return q.status === 'DRAFT' || q.status === 'SENT';
    if (filter === 'DONE') return q.status === 'ACCEPTED' || q.status === 'CONVERTED';
    return true;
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
      isCreateOpen={isCreateOpen}
      isSubmitting={isSubmitting}
      customers={customers}
      catalogServices={catalogServices}
      quoteForm={quoteForm}
      onChangeQuoteForm={setQuoteForm}
      onOpenCreate={() => setIsCreateOpen(true)}
      onCloseCreate={() => setIsCreateOpen(false)}
      onSubmitCreate={handleCreateQuote}
      onSendEmail={handleSendEmail}
      onUpdateStatus={handleUpdateStatus}
      onConvertToContract={handleConvertToContract}
      onDeleteQuote={handleDeleteQuote}
      detailQuote={detailQuote}
      detailHistory={detailHistory}
      isLoadingDetail={isLoadingDetail}
      onOpenDetail={(q) => void handleOpenDetail(q)}
      onCloseDetail={() => setDetailQuote(null)}
      pageTitle={pageTitle}
      headerTabs={headerTabs}
      activeHeaderTab={activeHeaderTab}
      onHeaderTabChange={onHeaderTabChange}
      onBackToDashboard={() => onNavigate?.('dashboard')}
    />
  );
};
